#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Export des six rendus d'écarts NDVI/NDMI de Mallacoota.

Entrée : dossier ``Resultats`` du suivi QGIS (six GeoTIFF communs).
Sortie : six PNG indexés 1 440 × 1 211 avec transparence, plus
``manifeste-ecarts.json`` (palettes, contrôles, sources relatives, points).

GDAL et NumPy via leur API Python ; aucune commande externe, aucun chemin
local absolu dans le manifeste.
"""

from __future__ import annotations

import argparse
import hashlib
import json
import math
import sys
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

import numpy as np
from osgeo import gdal, osr

gdal.UseExceptions()

# ---------------------------------------------------------------------------
# Contrat
# ---------------------------------------------------------------------------

W, H = 2778, 2336
PIXEL, X0, Y0, EPSG = 20.0, 707420.0, 5866020.0, 32755
GT = (X0, PIXEL, 0.0, Y0, 0.0, -PIXEL)
EXTENT = (X0, Y0 - H * PIXEL, X0 + W * PIXEL, Y0)
PW, PH = 1440, 1211
SUPPORT = 3_142_251
SUPPORT_HA = 125_690.04

VMIN, VMAX = -0.65, 0.65
STOPS = (-0.65, -0.325, 0.0, 0.325, 0.65)
COLORS = ("#8d3d35", "#d99172", "#f1eddd", "#8da879", "#2d6448")
NEUTRAL = "#f1eddd"

PRODUCTS = (
    {
        "kind": "perte", "stem": "Perte_2019_2020",
        "output": "commun-perte-2020-{index}.png",
        "start": "2019-02-13", "end": "2020-01-30",
        "invert": True, "label": "Perte saisonnière 2020",
        "positive": "perte", "negative": "gain",
    },
    {
        "kind": "reprise", "stem": "Gain_2020_2025",
        "output": "commun-reprise-2025-{index}.png",
        "start": "2020-01-30", "end": "2025-02-02",
        "invert": False, "label": "Reprise 2025",
        "positive": "reprise", "negative": "perte",
    },
    {
        "kind": "ecart", "stem": "Ecart_2025_2019",
        "output": "commun-ecart-2025-{index}.png",
        "start": "2025-02-02", "end": "2019-02-13",
        "invert": False, "label": "Écart 2025 − 2019",
        "positive": "indice supérieur à 2019",
        "negative": "indice inférieur à 2019",
    },
)
PALETTES = {
    # La perte est I(2019-02-13) - I(2020-01-30) : palette inversée,
    # pour que la perte positive (rouge) ne soit pas confondue avec la reprise.
    "evolution": {
        "colors": COLORS, "inverted": False,
        "directions": {
            "negative": "perte / indice inférieur à la référence (rouge)",
            "zero": "neutre (#f1eddd)",
            "positive": "reprise / indice supérieur à la référence (vert)",
        },
    },
    "loss": {
        "colors": tuple(reversed(COLORS)), "inverted": True,
        "directions": {
            "negative": "gain (vert)",
            "zero": "neutre (#f1eddd)",
            "positive": "perte (rouge)",
        },
    },
}


class ExportError(RuntimeError):
    """Erreur de contrôle ou d'export."""


# ---------------------------------------------------------------------------
# Petits utilitaires
# ---------------------------------------------------------------------------


def sha256(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as handle:
        for chunk in iter(lambda: handle.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()


def rnd(value: float, digits: int = 9) -> float:
    return round(float(value), digits)


def json_default(value: Any) -> Any:
    if isinstance(value, np.integer):
        return int(value)
    if isinstance(value, np.floating):
        return float(value)
    if isinstance(value, (np.bool_, bool)):
        return bool(value)
    if isinstance(value, np.ndarray):
        return value.tolist()
    if isinstance(value, Path):
        return value.as_posix()
    raise TypeError(f"Objet non sérialisable en JSON: {type(value)!r}")


def hex_rgb(value: str) -> tuple[int, int, int]:
    value = value.lstrip("#")
    if len(value) != 6:
        raise ExportError(f"Couleur CSS invalide: {value!r}")
    return tuple(int(value[i:i + 2], 16) for i in (0, 2, 4))


def rgb_hex(rgb: tuple[int, int, int]) -> str:
    return "#{:02x}{:02x}{:02x}".format(*(int(round(c)) for c in rgb))


def is_red(value: str) -> bool:
    red, green, blue = hex_rgb(value)
    return red > green and red > blue


def is_green(value: str) -> bool:
    red, green, blue = hex_rgb(value)
    return green > red and green > blue


def ramp(value: float, colors: tuple[str, ...]) -> tuple[int, int, int]:
    """Rampe linéaire à cinq arrêts, écrêtée aux extrémités."""
    current = min(max(float(value), VMIN), VMAX)
    for pos in range(4):
        lower, upper = STOPS[pos], STOPS[pos + 1]
        if current <= upper or pos == 3:
            ratio = (current - lower) / (upper - lower)
            start, end = hex_rgb(colors[pos]), hex_rgb(colors[pos + 1])
            return tuple(
                int(round(start[c] + ratio * (end[c] - start[c]))) for c in range(3)
            )
    raise ExportError("Rampe de couleurs incohérente")


def decoded(index: int) -> float:
    return VMIN + (float(index) - 1.0) / 254.0 * (VMAX - VMIN)


def class_index(value: float) -> int:
    value = min(max(float(value), VMIN), VMAX)
    return 1 + int(math.floor((value - VMIN) / (VMAX - VMIN) * 254.0 + 0.5))


def palette_entries(colors: tuple[str, ...]) -> list[tuple[int, int, int, int]]:
    entries = [(0, 0, 0, 0)]
    for index in range(1, 256):
        entries.append((*ramp(decoded(index), colors), 255))
    return entries


def palette_record(name: str) -> dict[str, Any]:
    colors = PALETTES[name]["colors"]
    entries = palette_entries(colors)
    zero = class_index(0.0)
    checks = {
        "zero_neutral": (
            rgb_hex(ramp(0.0, colors)) == NEUTRAL
            and rgb_hex(entries[zero][:3]) == NEUTRAL
        ),
        "negative_sign": (
            (is_green(colors[0]) if name == "loss" else is_red(colors[0]))
            and rgb_hex(ramp(VMIN, colors)) == colors[0]
        ),
        "negative_mid": rgb_hex(ramp(STOPS[1], colors)) == colors[1],
        "positive_sign": (
            (is_red(colors[4]) if name == "loss" else is_green(colors[4]))
            and rgb_hex(ramp(VMAX, colors)) == colors[4]
        ),
        "positive_mid": rgb_hex(ramp(STOPS[3], colors)) == colors[3],
        "saturation": (
            class_index(VMIN - 1.0) == 1
            and class_index(VMAX + 1.0) == 255
            and rgb_hex(entries[1][:3]) == colors[0]
            and rgb_hex(entries[255][:3]) == colors[4]
        ),
    }
    return {
        "colors": list(colors),
        "values": list(STOPS),
        "inverted": PALETTES[name]["inverted"],
        "directions": PALETTES[name]["directions"],
        "anchors": [
            {
                "value": stop,
                "color": color,
                "entry": class_index(stop),
                "entry_color": rgb_hex(entries[class_index(stop)][:3]),
                "continuous_match": rgb_hex(ramp(stop, colors)) == color,
            }
            for stop, color in zip(STOPS, colors)
        ],
        "checks": checks,
        "ok": all(checks.values()),
    }


# ---------------------------------------------------------------------------
# Sources
# ---------------------------------------------------------------------------


def check_grid(ds: gdal.Dataset, name: str) -> None:
    if (ds.RasterXSize, ds.RasterYSize) != (W, H):
        raise ExportError(
            f"{name}: grille {ds.RasterXSize}×{ds.RasterYSize}, attendu {W}×{H}"
        )
    gt = ds.GetGeoTransform()
    if gt is None or any(
        not math.isclose(float(a), float(b), rel_tol=0.0, abs_tol=1e-6)
        for a, b in zip(gt, GT)
    ):
        raise ExportError(f"{name}: géotransformation {gt!r}, attendu {GT!r}")
    if not (gt[1] > 0 and gt[5] < 0 and gt[2] == 0 and gt[4] == 0):
        raise ExportError(f"{name}: axe inversé ou rotation")

    wkt = ds.GetProjection()
    if not wkt:
        raise ExportError(f"{name}: projection absente")
    srs = osr.SpatialReference()
    srs.ImportFromWkt(wkt)
    expected = osr.SpatialReference()
    expected.ImportFromEPSG(EPSG)
    if srs.IsSame(expected) != 1:
        srs.AutoIdentifyEPSG()
        if srs.GetAuthorityCode(None) != str(EPSG):
            raise ExportError(f"{name}: projection différente de EPSG:{EPSG}")


def read_source(path: Path, name: str) -> dict[str, Any]:
    try:
        ds = gdal.Open(str(path), gdal.GA_ReadOnly)
    except Exception as exc:
        raise ExportError(f"{name}: ouverture GDAL impossible ({exc})") from exc
    if ds is None:
        raise ExportError(f"{name}: ouverture GDAL impossible")
    try:
        check_grid(ds, name)
        band = ds.GetRasterBand(1)
        if band is None:
            raise ExportError(f"{name}: bande 1 absente")
        nodata = band.GetNoDataValue()
        if nodata is None:
            raise ExportError(f"{name}: NoData absent; transparence non garantie")
        nodata = float(nodata)
        nodata_json = nodata if math.isfinite(nodata) else None
        nodata_repr = "NaN" if math.isnan(nodata) else str(nodata)

        try:
            array = band.ReadAsArray()
        except Exception as exc:
            raise ExportError(f"{name}: lecture de la bande 1 impossible ({exc})") from exc
        if array is None:
            raise ExportError(f"{name}: lecture de la bande 1 impossible")
        raw = np.asarray(array)
        valid = np.isfinite(raw)
        if not math.isnan(nodata):
            valid &= raw != nodata
        mask_used = False
        if (band.GetMaskFlags() & gdal.GMF_ALL_VALID) == 0:
            mask = band.GetMaskBand()
            if mask is not None:
                try:
                    mask_array = mask.ReadAsArray()
                except Exception as exc:
                    raise ExportError(f"{name}: lecture du masque impossible ({exc})") from exc
                if mask_array is not None:
                    valid &= np.asarray(mask_array) != 0
                    mask_used = True

        scale = band.GetScale()
        offset = band.GetOffset()
        scale = 1.0 if scale is None else float(scale)
        offset = 0.0 if offset is None else float(offset)
        values = raw.astype(np.float64) * scale + offset
        valid &= np.isfinite(values)
        if not valid.any():
            raise ExportError(f"{name}: aucun pixel valide")

        source_values = values[valid]
        info = {
            "path": name,
            "bytes": path.stat().st_size,
            "sha256": sha256(path),
            "width": ds.RasterXSize,
            "height": ds.RasterYSize,
            "data_type": gdal.GetDataTypeName(band.DataType),
            "nodata": nodata_json,
            "nodata_repr": nodata_repr,
            "mask_band": mask_used,
            "scale": scale,
            "offset": offset,
            "valid_pixels": int(np.count_nonzero(valid)),
            "nodata_pixels": int(valid.size - np.count_nonzero(valid)),
            "total_pixels": int(valid.size),
            "min": rnd(source_values.min()),
            "max": rnd(source_values.max()),
            "mean": rnd(source_values.mean()),
            "std": rnd(source_values.std()),
        }
        return {"values": values, "valid": valid, "info": info, "nodata": nodata}
    finally:
        ds = None


def check_support(sources: dict[str, dict[str, Any]]) -> dict[str, Any]:
    per_source = {name: int(np.count_nonzero(s["valid"])) for name, s in sources.items()}
    common = int(np.count_nonzero(np.logical_and.reduce([s["valid"] for s in sources.values()])))
    errors = [
        f"{name}: {count} pixels valides, attendu {SUPPORT}"
        for name, count in per_source.items()
        if count != SUPPORT
    ]
    if common != SUPPORT:
        errors.append(f"intersection des six masques: {common}, attendu {SUPPORT}")
    if errors:
        raise ExportError(
            "Support commun: ÉCHEC. Aucun PNG généré.\n"
            + "\n".join(f"- {message}" for message in errors)
        )
    return {
        "expected": SUPPORT,
        "per_source": per_source,
        "intersection": common,
        "area_ha": SUPPORT_HA,
        "ok": True,
        "note": "3 142 251 pixels × 400 m² = 125 690,04 ha; docs/donnees-et-comparaisons.md §2.",
    }


# ---------------------------------------------------------------------------
# Cadrage et PNG
# ---------------------------------------------------------------------------


def build_mapping() -> tuple[np.ndarray, np.ndarray, float, float]:
    xmin, ymin, xmax, ymax = EXTENT
    xres, yres = (xmax - xmin) / PW, (ymax - ymin) / PH
    cols = np.floor(((np.arange(PW) + 0.5) * xres) / PIXEL).astype(np.int64)
    rows = np.floor(((np.arange(PH) + 0.5) * yres) / PIXEL).astype(np.int64)
    cols = np.clip(cols, 0, W - 1)
    rows = np.clip(rows, 0, H - 1)
    if not np.all(np.diff(cols) >= 0) or not np.all(np.diff(rows) >= 0):
        raise ExportError("Cadrage: indices source non monotones")
    if (int(cols[0]), int(cols[-1])) != (0, W - 1):
        raise ExportError("Cadrage: colonnes extrêmes incomplètes")
    if (int(rows[0]), int(rows[-1])) != (0, H - 1):
        raise ExportError("Cadrage: lignes extrêmes incomplètes")
    if abs(((xmax - xmin) / (ymax - ymin)) / (PW / PH) - 1.0) > 1e-3:
        raise ExportError("Cadrage: rapport d'aspect incompatible")
    return rows, cols, xres, yres


def check_reference() -> dict[str, Any]:
    relative = "assets/image-2019-02-13.png"
    path = Path(__file__).resolve().parent.parent / relative
    if not path.is_file():
        return {"status": "absent", "path": relative,
                "detail": "référence absente; contrôle limité aux dimensions publiques"}
    try:
        ds = gdal.Open(str(path), gdal.GA_ReadOnly)
    except Exception:
        ds = None
    if ds is None:
        return {"status": "illisible", "path": relative,
                "detail": "référence présente mais illisible avec GDAL"}
    try:
        width, height = ds.RasterXSize, ds.RasterYSize
    finally:
        ds = None
    if (width, height) != (PW, PH):
        raise ExportError(
            f"Cadrage: {relative} mesure {width}×{height}, attendu {PW}×{PH}"
        )
    return {"status": "ok", "path": relative, "width": width, "height": height,
            "detail": "dimensions identiques à la grille publique; image non modifiée"}


def write_png(path: Path, indices: np.ndarray,
              entries: list[tuple[int, int, int, int]]) -> None:
    if indices.dtype != np.uint8 or indices.shape != (PH, PW):
        raise ExportError("Tampon PNG incohérent")
    path.parent.mkdir(parents=True, exist_ok=True)
    if path.exists():
        path.unlink()

    mem_driver = gdal.GetDriverByName("MEM")
    if mem_driver is None:
        raise ExportError("Pilote GDAL MEM indisponible")
    memory = mem_driver.Create("", PW, PH, 1, gdal.GDT_Byte)
    if memory is None:
        raise ExportError("Création du tampon MEM impossible")
    try:
        band = memory.GetRasterBand(1)
        if band is None:
            raise ExportError(f"Bande MEM absente: {path.name}")
        band.WriteArray(indices)
        table = gdal.ColorTable()
        for position, (red, green, blue, alpha) in enumerate(entries):
            table.SetColorEntry(position, (red, green, blue, alpha))
        band.SetColorTable(table)
        band.SetColorInterpretation(gdal.GCI_PaletteIndex)
        band.SetNoDataValue(0)

        driver = gdal.GetDriverByName("PNG")
        if driver is None:
            raise ExportError("Pilote GDAL PNG indisponible")
        try:
            output = driver.CreateCopy(str(path), memory, 0, ["ZLEVEL=9"])
        except Exception as exc:
            raise ExportError(f"Écriture PNG impossible: {path.name} ({exc})") from exc
        if output is None:
            raise ExportError(f"Écriture PNG impossible: {path.name}")
        output = None
        for extra in (
            path.with_name(path.name + ".aux.xml"),
            path.with_suffix(".wld"),
            path.with_suffix(".pgw"),
        ):
            if extra.exists():
                extra.unlink()
    finally:
        memory = None


def verify_png(path: Path, indices: np.ndarray,
               entries: list[tuple[int, int, int, int]]) -> dict[str, Any]:
    try:
        ds = gdal.Open(str(path), gdal.GA_ReadOnly)
    except Exception as exc:
        raise ExportError(f"PNG illisible: {path.name} ({exc})") from exc
    if ds is None:
        raise ExportError(f"PNG illisible: {path.name}")
    try:
        if (ds.RasterXSize, ds.RasterYSize) != (PW, PH) or ds.RasterCount != 1:
            raise ExportError(f"{path.name}: dimensions ou bandes incorrectes")
        band = ds.GetRasterBand(1)
        if band is None:
            raise ExportError(f"{path.name}: bande 1 absente")
        if band.DataType != gdal.GDT_Byte:
            raise ExportError(f"{path.name}: type non Byte")
        if band.GetColorInterpretation() != gdal.GCI_PaletteIndex:
            raise ExportError(f"{path.name}: PNG non indexé")
        table = band.GetColorTable()
        if table is None or table.GetCount() != 256:
            raise ExportError(f"{path.name}: table de couleurs incomplète")
        alpha_zero = int(table.GetColorEntry(0)[3])
        if alpha_zero != 0:
            raise ExportError(f"{path.name}: entrée 0 non transparente")
        for position in range(1, 256):
            if int(table.GetColorEntry(position)[3]) != 255:
                raise ExportError(f"{path.name}: entrée {position} non opaque")
            if tuple(int(c) for c in table.GetColorEntry(position)[:3]) != tuple(entries[position][:3]):
                raise ExportError(f"{path.name}: couleur {position} altérée")
        try:
            published = np.asarray(band.ReadAsArray())
        except Exception as exc:
            raise ExportError(f"{path.name}: relecture des indices impossible ({exc})") from exc
        if published.shape != indices.shape:
            raise ExportError(f"{path.name}: forme relue incohérente")
        mismatches = int(np.count_nonzero(published != indices))
        if mismatches:
            raise ExportError(f"{path.name}: {mismatches} pixels diffèrent du tampon")
        return {"ok": True, "width": PW, "height": PH, "bands": 1,
                "color_table_entries": 256, "transparent_entry": 0,
                "transparent_alpha": alpha_zero, "pixel_mismatches": 0}
    finally:
        ds = None


def file_record(path: Path, out_dir: Path, role: str) -> dict[str, Any]:
    return {
        "path": path.relative_to(out_dir).as_posix(),
        "role": role,
        "bytes": path.stat().st_size,
        "sha256": sha256(path),
        "width": PW,
        "height": PH,
    }


# ---------------------------------------------------------------------------
# Produit
# ---------------------------------------------------------------------------


def control_points(values: np.ndarray, valid: np.ndarray, rows: np.ndarray,
                   cols: np.ndarray, entries: list[tuple[int, int, int, int]],
                   nodata: float, xres: float, yres: float) -> list[dict[str, Any]]:
    flat_valid = np.flatnonzero(valid.ravel())
    if flat_valid.size < 3:
        raise ExportError("Moins de trois pixels valides")
    points = []
    for number, fraction in enumerate((0.25, 0.5, 0.75), start=1):
        position = int(round(fraction * (flat_valid.size - 1)))
        row, col = divmod(int(flat_valid[position]), PW)
        source_row, source_col = int(rows[row]), int(cols[col])
        value = float(values[source_row, source_col])
        index = class_index(value)
        decoded_value = decoded(index)
        points.append({
            "id": f"V{number}",
            "kind": "valid",
            "output_pixel": {"col": int(col), "row": int(row)},
            "source_pixel": {"col": source_col, "row": source_row},
            "source_map_xy": {
                "x": rnd(X0 + (source_col + 0.5) * PIXEL, 6),
                "y": rnd(Y0 - (source_row + 0.5) * PIXEL, 6),
            },
            "map_xy": {
                "x": rnd(EXTENT[0] + (col + 0.5) * xres, 6),
                "y": rnd(EXTENT[3] - (row + 0.5) * yres, 6),
            },
            "value": rnd(value),
            "class_index": index,
            "decoded_value": rnd(decoded_value),
            "color": rgb_hex(entries[index][:3]),
            "alpha": 255,
            "quantization_error": rnd(abs(decoded_value - value)),
        })

    flat_invalid = np.flatnonzero((~valid).ravel())
    if flat_invalid.size == 0:
        raise ExportError("Aucun pixel NoData après échantillonnage")
    row, col = divmod(int(flat_invalid[flat_invalid.size // 2]), PW)
    source_row, source_col = int(rows[row]), int(cols[col])
    points.append({
        "id": "N1",
        "kind": "nodata",
        "output_pixel": {"col": int(col), "row": int(row)},
        "source_pixel": {"col": source_col, "row": source_row},
        "source_map_xy": {
            "x": rnd(X0 + (source_col + 0.5) * PIXEL, 6),
            "y": rnd(Y0 - (source_row + 0.5) * PIXEL, 6),
        },
        "map_xy": {
            "x": rnd(EXTENT[0] + (col + 0.5) * xres, 6),
            "y": rnd(EXTENT[3] - (row + 0.5) * yres, 6),
        },
        "value": None,
        "source_nodata": rnd(nodata) if math.isfinite(nodata) else None,
        "source_nodata_repr": "NaN" if math.isnan(nodata) else str(nodata),
        "class_index": 0,
        "decoded_value": None,
        "color": None,
        "alpha": 0,
    })
    return points


def process(spec: dict[str, Any], index: str, source: dict[str, Any],
            relative: str, out_dir: Path, rows: np.ndarray, cols: np.ndarray,
            xres: float, yres: float) -> dict[str, Any]:
    values, valid = source["values"], source["valid"]
    palette_name = "loss" if spec["invert"] else "evolution"
    colors = PALETTES[palette_name]["colors"]
    entries = palette_entries(colors)

    values_out = values[np.ix_(rows, cols)]
    valid_out = valid[np.ix_(rows, cols)]
    if not valid_out.any():
        raise ExportError(f"{index} {spec['kind']}: aucun pixel valide après cadrage")
    below_src, above_src = valid & (values < VMIN), valid & (values > VMAX)
    below_pub, above_pub = valid_out & (values_out < VMIN), valid_out & (values_out > VMAX)

    normalized = np.zeros(values_out.shape, dtype=np.float64)
    normalized[valid_out] = (np.clip(values_out[valid_out], VMIN, VMAX) - VMIN) / (VMAX - VMIN)
    indices = np.zeros(values_out.shape, dtype=np.uint8)
    indices[valid_out] = (
        1 + np.floor(normalized[valid_out] * 254.0 + 0.5)
    ).astype(np.uint8)

    decoded_values = np.full(values_out.shape, np.nan, dtype=np.float64)
    decoded_values[valid_out] = (
        VMIN + (indices[valid_out].astype(np.float64) - 1.0) / 254.0 * (VMAX - VMIN)
    )
    in_range = valid_out & ~(below_pub | above_pub)
    errors = np.abs(decoded_values[in_range] - values_out[in_range])
    max_error = float(errors.max()) if errors.size else 0.0
    half_step = (VMAX - VMIN) / 508.0
    mask_mismatch = int(np.count_nonzero((indices > 0) != valid_out))
    transparent_invalid = int(np.count_nonzero(indices[~valid_out]))
    opaque_valid = int(np.count_nonzero(indices[valid_out] == 0))
    if max_error > half_step + 1e-9 or mask_mismatch or transparent_invalid or opaque_valid:
        raise ExportError(f"{index} {spec['kind']}: quantification ou masque altéré")

    output_name = spec["output"].format(index=index.lower())
    png_path = out_dir / output_name
    write_png(png_path, indices, entries)
    png_check = verify_png(png_path, indices, entries)

    source_valid = values[valid]
    valid_source_count = int(np.count_nonzero(valid))
    valid_public_count = int(np.count_nonzero(valid_out))
    clip_low = int(np.count_nonzero(below_src))
    clip_high = int(np.count_nonzero(above_src))
    public_clip_low = int(np.count_nonzero(below_pub))
    public_clip_high = int(np.count_nonzero(above_pub))
    return {
        "kind": spec["kind"],
        "index": index,
        "label": spec["label"],
        "formula": f"{index}({spec['start']}) - {index}({spec['end']})",
        "positive_meaning": spec["positive"],
        "negative_meaning": spec["negative"],
        "source": relative,
        "palette": palette_name,
        "png": file_record(png_path, out_dir, "PNG indexé avec transparence"),
        "png_check": png_check,
        "support": {
            "valid_pixels_source": valid_source_count,
            "nodata_pixels_source": int(valid.size - valid_source_count),
            "total_pixels_source": int(valid.size),
            "valid_pixels_public": valid_public_count,
            "nodata_pixels_public": int(valid_out.size - valid_public_count),
            "total_pixels_public": int(valid_out.size),
        },
        "stats": {
            "source_min": rnd(source_valid.min()),
            "source_max": rnd(source_valid.max()),
            "source_mean": rnd(source_valid.mean()),
            "public_min": rnd(values_out[valid_out].min()),
            "public_max": rnd(values_out[valid_out].max()),
            "public_mean": rnd(values_out[valid_out].mean()),
        },
        "quantization": {
            "vmin": VMIN, "vmax": VMAX,
            "max_abs_error_in_range": rnd(max_error, 12),
            "half_step_allowed": rnd(half_step, 12),
            "mask_mismatch_pixels": mask_mismatch,
            "transparent_invalid_pixels": transparent_invalid,
            "opaque_valid_pixels": opaque_valid,
            "ok": True,
        },
        "saturation": {
            "low_value": VMIN, "high_value": VMAX,
            "low_color": colors[0], "high_color": colors[4],
            "source_clip_low_pixels": clip_low,
            "source_clip_high_pixels": clip_high,
            "source_clip_total_pixels": clip_low + clip_high,
            "source_clip_fraction": rnd((clip_low + clip_high) / max(valid_source_count, 1)),
            "public_clip_low_pixels": public_clip_low,
            "public_clip_high_pixels": public_clip_high,
            "public_clip_total_pixels": public_clip_low + public_clip_high,
            "note": "Valeurs <= -0,65 et >= +0,65 rendues aux couleurs extrêmes.",
        },
        "control_points": control_points(
            values, valid_out, rows, cols, entries, source["nodata"], xres, yres
        ),
    }


# ---------------------------------------------------------------------------
# Exécution
# ---------------------------------------------------------------------------


def parser() -> argparse.ArgumentParser:
    p = argparse.ArgumentParser(description="Exporte les six PNG d'écarts et leur manifeste.")
    p.add_argument("resultats", type=Path, help="dossier Resultats du suivi QGIS")
    p.add_argument("--out", type=Path, default=Path("exports/ecarts"),
                   help="dossier de sortie (défaut: exports/ecarts)")
    p.add_argument("--overwrite", action="store_true",
                   help="accepte un dossier de sortie non vide")
    return p


def run(args: argparse.Namespace) -> int:
    resultats = Path(args.resultats).expanduser().resolve()
    out_dir = Path(args.out).expanduser().resolve()
    if not resultats.is_dir():
        raise ExportError(f"Dossier Resultats introuvable: {args.resultats}")

    expected = [
        f"{index}_{spec['stem']}_commun.tif"
        for spec in PRODUCTS for index in ("NDVI", "NDMI")
    ]
    missing = [name for name in expected if not (resultats / name).is_file()]
    if missing:
        raise ExportError(
            "Fichiers sources absents. Aucun PNG généré.\n"
            + "\n".join(f"- {name}" for name in missing)
        )

    sources = {name: read_source(resultats / name, name) for name in expected}
    support = check_support(sources)
    rows, cols, xres, yres = build_mapping()
    reference = check_reference()

    palettes = {name: palette_record(name) for name in PALETTES}
    for name, palette in palettes.items():
        if not palette["ok"]:
            raise ExportError(f"Palette {name}: contrôle en échec")

    if out_dir.exists():
        if not out_dir.is_dir():
            raise ExportError(f"Le chemin de sortie n'est pas un dossier: {args.out}")
        if any(out_dir.iterdir()) and not args.overwrite:
            raise ExportError(
                f"Le dossier de sortie n'est pas vide: {args.out}. "
                "Utiliser --overwrite ou choisir un autre --out."
            )
    out_dir.mkdir(parents=True, exist_ok=True)

    products = []
    for spec in PRODUCTS:
        for index in ("NDVI", "NDMI"):
            relative = f"{index}_{spec['stem']}_commun.tif"
            products.append(process(
                spec, index, sources[relative], relative, out_dir,
                rows, cols, xres, yres,
            ))
    if len(products) != 6:
        raise ExportError(f"Six PNG attendus, {len(products)} produits générés")

    source_records = []
    for spec in PRODUCTS:
        for index in ("NDVI", "NDMI"):
            relative = f"{index}_{spec['stem']}_commun.tif"
            record = dict(sources[relative]["info"])
            record.update({
                "index": index,
                "kind": spec["kind"],
                "formula": f"{index}({spec['start']}) - {index}({spec['end']})",
            })
            source_records.append(record)

    palette_ok = all(p["ok"] for p in palettes.values())
    product_palette_ok = all(
        (
            p["kind"] == "perte"
            and p["palette"] == "loss"
            and p["positive_meaning"] == "perte"
        )
        or (
            p["kind"] in ("reprise", "ecart")
            and p["palette"] == "evolution"
        )
        for p in products
    )
    png_ok = all(p["png_check"]["ok"] for p in products)
    quantization_ok = all(p["quantization"]["ok"] for p in products)
    nodata_ok = all(
        p["quantization"]["transparent_invalid_pixels"] == 0
        and p["quantization"]["opaque_valid_pixels"] == 0
        and p["quantization"]["mask_mismatch_pixels"] == 0
        for p in products
    )
    points_ok = all(
        len(p["control_points"]) >= 4
        and any(point["kind"] == "nodata" for point in p["control_points"])
        for p in products
    )

    checks = [
        {"id": "six_sources", "ok": True,
         "detail": "6/6 GeoTIFF communs présents et lisibles avec GDAL"},
        {"id": "source_grid", "ok": True,
         "detail": "2 778×2 336, origine (707420, 5866020), pixel 20 m, EPSG:32755"},
        {"id": "support_common", "ok": support["ok"],
         "detail": f"6 sources à {SUPPORT} pixels valides; intersection = {support['intersection']}"},
        {"id": "public_framing", "ok": True,
         "detail": "PNG 1 440×1 211, emprise conservée, plus proche voisin"},
        {"id": "palette_contract", "ok": palette_ok and product_palette_ok,
         "detail": "zéro neutre, signes négatif/positif concordants, saturation déclarée; perte inversée"},
        {"id": "nodata_transparency", "ok": nodata_ok,
         "detail": "index 0 transparent; aucun pixel valide transparent ou invalide coloré"},
        {"id": "png_roundtrip", "ok": png_ok,
         "detail": "PNG relus par GDAL: dimensions, palette, alpha et indices exacts"},
        {"id": "quantization", "ok": quantization_ok,
         "detail": "erreur <= demi-classe sur les valeurs dans l'échelle; masque exact"},
        {"id": "control_points", "ok": points_ok,
         "detail": "trois points valides et un point NoData par produit"},
        {"id": "reference_framing", "ok": reference["status"] in ("ok", "absent"),
         "detail": reference["detail"]},
    ]

    manifest = {
        "schema": "mallacoota-ecarts/1",
        "manifest": "manifeste-ecarts.json",
        "generated_at_utc": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "generator": {
            "script": "scripts/export_ecarts.py",
            "gdal": gdal.VersionInfo("RELEASE_NAME"),
            "numpy": np.__version__,
            "external_commands": "aucune",
        },
        "contract": {
            "expected_support": SUPPORT,
            "support_area_ha": SUPPORT_HA,
            "source_grid": {
                "width": W, "height": H,
                "origin": [X0, Y0], "pixel_size": [PIXEL, PIXEL],
                "extent": list(EXTENT), "epsg": EPSG,
                "nodata_policy": "lu dans chaque source; pixels invalides transparents",
            },
            "public_grid": {
                "width": PW, "height": PH, "extent": list(EXTENT),
                "origin": [X0, Y0], "epsg": EPSG,
                "pixel_size": [rnd(xres), rnd(yres)],
            },
            "resampling": "plus proche voisin",
            "transparency": "index 0 transparent (tRNS); indices 1–255 opaques",
            "control_points": (
                "V1–V3: 25/50/75 % des pixels valides publics; "
                "N1: pixel invalide médian en ordre raster."
            ),
        },
        "palette": {
            "values": list(STOPS), "neutral": NEUTRAL,
            "transparent_index": 0, "opaque_indices": "1–255",
            "saturation": "valeurs <= -0,65 et >= +0,65 rendues aux couleurs extrêmes",
            "encoding": {
                "valid_index": "1 + floor(((v + 0.65) / 1.30) * 254 + 0.5)",
                "decoded_value": "-0.65 + (index - 1) / 254 * 1.30",
                "zero_index": class_index(0.0),
                "max_abs_error": rnd((VMAX - VMIN) / 508.0, 12),
            },
            **palettes,
        },
        "support": support,
        "sources": source_records,
        "products": products,
        "files": [p["png"] for p in products],
        "checks": checks,
        "reference_framing": reference,
        "missing": [reference["path"]] if reference["status"] != "ok" else [],
        "provenance": {
            "dataset": "Sentinel-2 L2A",
            "indices": "NDVI (végétation) et NDMI (humidité spectrale)",
            "provider": "Copernicus / ESA",
            "crs": "EPSG:32755 — WGS 84 / UTM zone 55S",
            "sources": "GeoTIFF communs du suivi QGIS fournis en argument; chemins relatifs uniquement.",
            "attribution": "Copernicus Sentinel-2 L2A; voir index.html § Sources et méthode.",
        },
        "limits": [
            "Saturation aux extrémités: les valeurs hors [-0,65; +0,65] prennent la couleur extrême; comptes dans products[].saturation.",
            "Le support de 3 142 251 pixels est vérifié à la résolution source de 20 m; le nombre de pixels valides du PNG 1 440×1 211 est indiqué séparément.",
            "Les PNG ne portent pas de géoréférencement; l'emprise et le pas sont décrits dans le manifeste.",
            "Aucune interprétation causale; les produits décrivent des différences d'indices sans unité.",
        ],
    }

    manifest_path = out_dir / "manifeste-ecarts.json"
    manifest_path.write_text(
        json.dumps(manifest, ensure_ascii=False, indent=2, allow_nan=False,
                   default=json_default) + "\n",
        encoding="utf-8",
    )
    print(f"Export terminé: {len(products)} PNG.")
    print(f"Support commun vérifié: {SUPPORT} pixels.")
    print(f"Manifeste: {manifest_path.name}")
    return 0


def main(argv: list[str] | None = None) -> int:
    args = parser().parse_args(argv)
    try:
        return run(args)
    except ExportError as exc:
        print(f"ERREUR: {exc}", file=sys.stderr)
        return 2
    except KeyboardInterrupt:
        print("Interrompu.", file=sys.stderr)
        return 130
    except Exception as exc:
        print(f"ERREUR INATTENDUE: {exc}", file=sys.stderr)
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
