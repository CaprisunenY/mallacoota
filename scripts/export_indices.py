#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Export NDVI/NDMI Sentinel de Mallacoota.

Entrée : dossier `Sentinel` du suivi QGIS.
Sortie : PNG indexés avec transparence, masques de scène, `manifest.js`
(classique, lisible en local et sur GitHub Pages) et `report.json`.

GDAL et NumPy sont utilisés via leur API Python. Aucune commande externe.
Aucun chemin local n'est publié.
"""

from __future__ import annotations

import argparse
import hashlib
import json
import math
import struct
import sys
import zlib
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

import numpy as np
from osgeo import gdal, osr

gdal.UseExceptions()

DATES = (
    "2019-02-13", "2019-11-21", "2020-01-30", "2021-01-24", "2022-02-13",
    "2023-01-09", "2023-01-14", "2024-02-03", "2025-02-02", "2026-01-28",
)
INDEXES = ("NDVI", "NDMI")
INDEX_FILES = {"NDVI": "NDVI.tif", "NDMI": "NDMI.tif"}

SRC_W, SRC_H, SRC_PIX = 2778, 2336, 20.0
X0, Y0 = 707420.0, 5866020.0
NODATA, EPSG = -9999.0, 32755
GT = (X0, SRC_PIX, 0.0, Y0, 0.0, -SRC_PIX)
EXTENT = (X0, Y0 - SRC_H * SRC_PIX, X0 + SRC_W * SRC_PIX, Y0)
PUB_W, PUB_H = 1440, 1211
STUDY_PIXELS = 3637556

SCALES = {"NDVI": (-0.10, 1.05), "NDMI": (-0.65, 0.65)}
STOPS = {
    "NDVI": ("#ffffe5", "#f7fcb9", "#d9f0a3", "#addd8e", "#78c679", "#31a354", "#006837"),
    "NDMI": ("#f7fbff", "#deebf7", "#c6dbef", "#9ecae1", "#6baed6", "#3182bd", "#08306b"),
}
SEASONAL = {
    "Commun_2019_2025": (Path("Saisons") / "Commun_2019_2025.tif", 3142251),
    "Commun_2019_2026": (Path("Saisons") / "Commun_2019_2026.tif", 1060084),
}
SEASONAL_NODATA = 255.0
PARTIAL = {"2026-01-28"}


class ExportError(RuntimeError):
    pass


def sha_file(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        for block in iter(lambda: f.read(1 << 20), b""):
            h.update(block)
    return h.hexdigest()


def png_chunk(tag: bytes, data: bytes) -> bytes:
    return struct.pack(">I", len(data)) + tag + data + struct.pack(
        ">I", zlib.crc32(tag + data) & 0xFFFFFFFF
    )


def write_png(path: Path, w: int, h: int, color_type: int, rows: np.ndarray,
              palette: bytes | None = None, trns: bytes | None = None) -> None:
    if rows.dtype != np.uint8 or rows.shape != (h, w):
        raise ExportError("Tampon PNG incohérent")
    raw = np.zeros((h, w + 1), dtype=np.uint8)
    raw[:, 1:] = rows
    chunks = [
        png_chunk(b"IHDR", struct.pack(">IIBBBBB", w, h, 8, color_type, 0, 0, 0)),
    ]
    if palette is not None:
        chunks.append(png_chunk(b"PLTE", palette))
    if trns is not None:
        chunks.append(png_chunk(b"tRNS", trns))
    chunks.append(png_chunk(b"IDAT", zlib.compress(raw.tobytes(), 9)))
    chunks.append(png_chunk(b"IEND", b""))
    path.write_bytes(b"\x89PNG\r\n\x1a\n" + b"".join(chunks))


def write_indexed(path: Path, indices: np.ndarray, palette: list[tuple[int, int, int]],
                  alpha: list[int]) -> None:
    if len(palette) != 256 or len(alpha) != 256:
        raise ExportError("Palette PNG incomplète")
    h, w = indices.shape
    write_png(path, w, h, 3, indices, b"".join(bytes(c) for c in palette), bytes(alpha))


def write_mask(path: Path, mask: np.ndarray) -> None:
    h, w = mask.shape
    write_png(path, w, h, 0, mask.astype(np.uint8, copy=False))


def write_world(path: Path, xres: float, yres: float) -> None:
    text = (
        f"{xres:.10f}\n0.0\n0.0\n{-yres:.10f}\n"
        f"{EXTENT[0] + xres / 2:.6f}\n{EXTENT[3] - yres / 2:.6f}\n"
    )
    path.write_bytes(text.encode("ascii"))


def png_size(path: Path) -> tuple[int, int]:
    with path.open("rb") as f:
        head = f.read(24)
    if len(head) < 24 or head[:8] != b"\x89PNG\r\n\x1a\n" or head[12:16] != b"IHDR":
        raise ExportError(f"En-tête PNG illisible: {path.name}")
    return struct.unpack(">II", head[16:24])


def file_info(path: Path, out: Path, role: str) -> dict[str, Any]:
    return {
        "path": path.relative_to(out).as_posix(),
        "role": role,
        "bytes": path.stat().st_size,
        "sha256": sha_file(path),
    }


def hex_rgb(value: str) -> tuple[int, int, int]:
    value = value.lstrip("#")
    return tuple(int(value[i:i + 2], 16) for i in (0, 2, 4))


def palette_for(index: str) -> tuple[list[tuple[int, int, int]], list[int]]:
    colors = np.array([hex_rgb(c) for c in STOPS[index]], dtype=float)
    positions = np.linspace(0.0, 1.0, len(colors))
    targets = np.linspace(0.0, 1.0, 255)
    rgb = np.stack(
        [np.interp(targets, positions, colors[:, channel]) for channel in range(3)],
        axis=1,
    )
    return [(0, 0, 0)] + [
        tuple(int(round(v)) for v in row) for row in rgb
    ], [0] + [255] * 255


def public_scales() -> dict[str, Any]:
    result = {}
    for index in INDEXES:
        vmin, vmax = SCALES[index]
        colors = STOPS[index]
        result[index] = {
            "min": vmin,
            "max": vmax,
            "stops": [
                [round(vmin + i / (len(colors) - 1) * (vmax - vmin), 6), color]
                for i, color in enumerate(colors)
            ],
        }
    return result


def inspect_source(path: Path, rel: Path) -> dict[str, Any]:
    try:
        ds = gdal.Open(str(path), gdal.GA_ReadOnly)
    except Exception as exc:
        raise ExportError(f"{rel}: ouverture GDAL impossible ({exc})") from exc
    if ds is None:
        raise ExportError(f"{rel}: ouverture GDAL impossible")
    try:
        if (ds.RasterXSize, ds.RasterYSize) != (SRC_W, SRC_H):
            raise ExportError(f"{rel}: grille {ds.RasterXSize}×{ds.RasterYSize}, attendu {SRC_W}×{SRC_H}")
        gt = ds.GetGeoTransform()
        if gt is None or any(
            not math.isclose(float(a), float(b), rel_tol=0, abs_tol=1e-6)
            for a, b in zip(gt, GT)
        ):
            raise ExportError(f"{rel}: géotransformation {gt!r}, attendu {GT!r}")
        if not (gt[1] > 0 and gt[5] < 0 and gt[2] == 0 and gt[4] == 0):
            raise ExportError(f"{rel}: axe inversé ou rotation")

        wkt = ds.GetProjection()
        if not wkt:
            raise ExportError(f"{rel}: projection absente")
        srs = osr.SpatialReference()
        srs.ImportFromWkt(wkt)
        expected = osr.SpatialReference()
        expected.ImportFromEPSG(EPSG)
        if srs.IsSame(expected) != 1:
            srs.AutoIdentifyEPSG()
            if srs.GetAuthorityCode(None) != str(EPSG):
                raise ExportError(f"{rel}: projection différente de EPSG:{EPSG}")

        band = ds.GetRasterBand(1)
        if band is None:
            raise ExportError(f"{rel}: bande 1 absente")
        nodata = band.GetNoDataValue()
        if nodata is None or not math.isclose(
            float(nodata), NODATA, rel_tol=0, abs_tol=1e-9
        ):
            raise ExportError(f"{rel}: NoData={nodata!r}, attendu {NODATA}")
        if band.DataType not in (
            gdal.GDT_Byte, gdal.GDT_Int16, gdal.GDT_UInt16, gdal.GDT_Int32,
            gdal.GDT_UInt32, gdal.GDT_Float32, gdal.GDT_Float64,
        ):
            raise ExportError(f"{rel}: type {gdal.GetDataTypeName(band.DataType)} non géré")
        return {
            "path": rel.as_posix(),
            "bytes": path.stat().st_size,
            "sha256": sha_file(path),
            "width": SRC_W,
            "height": SRC_H,
            "data_type": gdal.GetDataTypeName(band.DataType),
            "nodata": NODATA,
        }
    finally:
        ds = None


def read_source(path: Path) -> tuple[np.ndarray, np.ndarray]:
    try:
        ds = gdal.Open(str(path), gdal.GA_ReadOnly)
    except Exception as exc:
        raise ExportError(f"Lecture impossible de {path.name}: {exc}") from exc
    if ds is None:
        raise ExportError(f"Lecture impossible de {path.name}")
    try:
        band = ds.GetRasterBand(1)
        if band is None:
            raise ExportError(f"Bande 1 absente dans {path.name}")
        array = band.ReadAsArray()
        if array is None:
            raise ExportError(f"Lecture de la bande 1 impossible dans {path.name}")
        array = np.asarray(array)
        valid = np.isfinite(array)
        nodata = band.GetNoDataValue()
        if nodata is not None:
            valid &= array != nodata
        if (band.GetMaskFlags() & gdal.GMF_ALL_VALID) == 0:
            mask_band = band.GetMaskBand()
            if mask_band is not None:
                mask_array = mask_band.ReadAsArray()
                if mask_array is not None:
                    valid &= np.asarray(mask_array) != 0
        return array, valid
    finally:
        ds = None


def mapping() -> tuple[np.ndarray, np.ndarray, float, float]:
    xmin, ymin, xmax, ymax = EXTENT
    xres, yres = (xmax - xmin) / PUB_W, (ymax - ymin) / PUB_H
    cols = np.floor(((np.arange(PUB_W) + 0.5) * xres) / SRC_PIX).astype(np.int64)
    rows = np.floor(((np.arange(PUB_H) + 0.5) * yres) / SRC_PIX).astype(np.int64)
    cols = np.clip(cols, 0, SRC_W - 1)
    rows = np.clip(rows, 0, SRC_H - 1)
    if not np.all(np.diff(cols) >= 0) or not np.all(np.diff(rows) >= 0):
        raise ExportError("Cadrage: indices non monotones, miroir d'axe possible")
    if (cols[0], cols[-1]) != (0, SRC_W - 1) or (rows[0], rows[-1]) != (0, SRC_H - 1):
        raise ExportError("Cadrage: les extrêmes ne couvrent pas la source")
    if abs(((xmax - xmin) / (ymax - ymin)) / (PUB_W / PUB_H) - 1) > 1e-3:
        raise ExportError("Cadrage: rapport d'aspect incompatible")
    return rows, cols, xres, yres


def reference_check() -> dict[str, Any]:
    root = Path(__file__).resolve().parent.parent
    rel = f"assets/image-{DATES[0]}.png"
    path = root / rel
    if not path.is_file():
        return {"status": "absent", "path": rel, "detail": "image de référence absente"}
    size = png_size(path)
    if size != (PUB_W, PUB_H):
        raise ExportError(f"Cadrage: {rel} mesure {size[0]}×{size[1]}, attendu {PUB_W}×{PUB_H}")
    return {"status": "ok", "path": rel, "width": size[0], "height": size[1]}


def audit_seasonal(sentinel: Path, policy: str) -> dict[str, Any]:
    records, errors, missing = [], [], []
    if policy == "skip":
        for name, (rel, expected) in SEASONAL.items():
            exists = (sentinel / rel).is_file()
            records.append({
                "name": name, "path": rel.as_posix(), "expected_support": expected,
                "status": "non examiné" if exists else "absent",
            })
            if not exists:
                missing.append(rel.as_posix())
        return {
            "status": "skip", "coding": "0 = hors support; 1 = support commun; 255 = hors emprise",
            "files": records, "missing": missing, "errors": [],
        }

    for name, (rel, expected) in SEASONAL.items():
        path = sentinel / rel
        if not path.is_file():
            records.append({"name": name, "path": rel.as_posix(), "status": "absent"})
            missing.append(rel.as_posix())
            continue
        try:
            ds = gdal.Open(str(path), gdal.GA_ReadOnly)
        except Exception as exc:
            raise ExportError(f"{rel}: ouverture GDAL impossible ({exc})") from exc
        if ds is None:
            raise ExportError(f"{rel}: ouverture GDAL impossible")
        try:
            band = ds.GetRasterBand(1)
            if band is None:
                raise ExportError(f"{rel}: bande 1 absente")
            nodata = band.GetNoDataValue()
            raw = band.ReadAsArray()
            if raw is None:
                raise ExportError(f"{rel}: lecture impossible")
            array = np.asarray(raw)
            support = int(np.count_nonzero(array == 1))
            zero = int(np.count_nonzero(array == 0))
            outside = int(np.count_nonzero(array == 255))
            other = int(array.size - support - zero - outside)
            nodata_ok = nodata is not None and math.isclose(
                float(nodata), SEASONAL_NODATA, rel_tol=0, abs_tol=1e-9
            )
            ok = nodata_ok and support == expected and other == 0
            records.append({
                "name": name, "path": rel.as_posix(), "nodata": nodata,
                "counts": {"support_1": support, "outside_support_0": zero,
                           "outside_footprint_255": outside, "other": other},
                "expected_support": expected, "status": "ok" if ok else "échec",
            })
            if not nodata_ok:
                errors.append(f"{rel}: NoData={nodata!r}, attendu {SEASONAL_NODATA}")
            if support != expected:
                errors.append(f"{rel}: support 1={support}, attendu {expected}")
            if other:
                errors.append(f"{rel}: {other} pixels hors codage 0/1/255")
        finally:
            ds = None

    if errors:
        raise ExportError("Masques saisonniers: ÉCHEC.\n" + "\n".join(f"- {e}" for e in errors))
    return {
        "status": "ok" if not missing else "partiel",
        "coding": "0 = hors support; 1 = support commun; 255 = hors emprise",
        "files": records, "missing": missing, "errors": errors,
    }


def three_points(valid: np.ndarray) -> list[tuple[int, int]]:
    flat = np.flatnonzero(valid.ravel())
    if flat.size < 3:
        raise ExportError("Moins de trois pixels valides")
    positions = (flat.size // 4, flat.size // 2, (3 * flat.size) // 4)
    return [divmod(int(flat[p]), PUB_W) for p in positions]


def process_product(sentinel: Path, out: Path, date: str, index: str,
                    info: dict[str, Any], palette: list[tuple[int, int, int]],
                    alpha: list[int], rows: np.ndarray, cols: np.ndarray,
                    xres: float, yres: float) -> dict[str, Any]:
    array, valid = read_source(sentinel / info["path"])
    values = array[np.ix_(rows, cols)]
    valid_out = valid[np.ix_(rows, cols)]
    valid_source = int(np.count_nonzero(valid))
    valid_public = int(np.count_nonzero(valid_out))
    if valid_source == 0 or valid_public < 3:
        raise ExportError(f"{index} {date}: moins de trois pixels valides")
    vmin, vmax = SCALES[index]
    span = vmax - vmin

    low = valid_out & (values < vmin)
    high = valid_out & (values > vmax)
    clipped = low | high
    in_range = valid_out & ~clipped
    clamped = np.clip(values, vmin, vmax)
    normalized = np.zeros(values.shape, dtype=np.float64)
    normalized[valid_out] = (clamped[valid_out].astype(np.float64) - vmin) / span
    indices = np.zeros(values.shape, dtype=np.uint8)
    indices[valid_out] = 1 + np.floor(normalized[valid_out] * 254 + 0.5).astype(np.uint8)
    decoded = vmin + (indices.astype(np.float64) - 1) / 254 * span

    errors = np.abs(decoded[in_range] - values[in_range].astype(np.float64))
    max_error = float(errors.max()) if errors.size else 0.0
    if max_error > span / 508 + 1e-9:
        raise ExportError(f"{index} {date}: quantification hors tolérance")
    if (np.any((indices > 0) != valid_out) or np.any(indices[~valid_out]) or
            np.any(indices[valid_out] == 0)):
        raise ExportError(f"{index} {date}: masque altéré par la quantification")

    image_name = f"{index.lower()}-{date}.png"
    image_path = out / image_name
    mask_path = out / "masks" / image_name
    mask_path.parent.mkdir(parents=True, exist_ok=True)
    write_indexed(image_path, indices, palette, alpha)
    expected_mask = np.where(valid_out, 255, 0).astype(np.uint8)
    write_mask(mask_path, expected_mask)
    write_world(image_path.with_suffix(".pgw"), xres, yres)
    write_world(mask_path.with_suffix(".pgw"), xres, yres)

    try:
        ds_mask = gdal.Open(str(mask_path), gdal.GA_ReadOnly)
        published_mask = ds_mask.GetRasterBand(1).ReadAsArray()
    except Exception as exc:
        raise ExportError(f"{index} {date}: masque publié illisible ({exc})") from exc
    finally:
        ds_mask = None
    if published_mask is None or published_mask.shape != expected_mask.shape:
        raise ExportError(f"{index} {date}: dimensions du masque publié incohérentes")
    mask_mismatch = int(np.count_nonzero(published_mask != expected_mask))
    if mask_mismatch:
        raise ExportError(f"{index} {date}: masque publié différent du masque source")

    values_source = array[valid].astype(np.float64, copy=False)
    source_low = int(np.count_nonzero(values_source < vmin))
    source_high = int(np.count_nonzero(values_source > vmax))

    points = []
    for number, (out_row, out_col) in enumerate(three_points(valid_out), 1):
        source_row, source_col = int(rows[out_row]), int(cols[out_col])
        points.append({
            "id": f"P{number}",
            "output_pixel": [int(out_col), int(out_row)],
            "source_pixel": [source_col, source_row],
            "map_xy": [
                round(EXTENT[0] + (source_col + 0.5) * SRC_PIX, 6),
                round(Y0 - (source_row + 0.5) * SRC_PIX, 6),
            ],
            "value": round(float(array[source_row, source_col]), 9),
            "class_index": int(indices[out_row, out_col]),
            "decoded_value": round(float(decoded[out_row, out_col]), 9),
            "alpha": 255,
        })

    def edges(mask: np.ndarray) -> dict[str, int]:
        return {
            "haut": int(np.count_nonzero(mask[0, :])),
            "bas": int(np.count_nonzero(mask[-1, :])),
            "gauche": int(np.count_nonzero(mask[:, 0])),
            "droite": int(np.count_nonzero(mask[:, -1])),
        }

    return {
        "date": date,
        "index": index,
        "kind": "acquisition",
        "support": "partiel" if date in PARTIAL else "complet",
        "source": info,
        "image": {
            **file_info(image_path, out, "image indexée PNG"),
            "width": PUB_W, "height": PUB_H, "transparentIndex": 0,
        },
        "mask": {
            **file_info(mask_path, out, "masque de validité PNG"),
            "encoding": "0 = invalide, 255 = valide",
        },
        "validPixels": valid_source,
        "validPixelsPublic": valid_public,
        "sourceRange": {
            "min": round(float(values_source.min()), 9),
            "max": round(float(values_source.max()), 9),
            "lowOutOfScale": source_low,
            "highOutOfScale": source_high,
        },
        "nodata": {
            "value": NODATA,
            "sourcePixels": int(valid.size - valid_source),
            "transparentPixels": int(valid_out.size - valid_public),
            "maskRoundtripMismatch": mask_mismatch,
        },
        "clip": {
            "low": int(np.count_nonzero(low)),
            "high": int(np.count_nonzero(high)),
            "total": int(np.count_nonzero(clipped)),
            "fraction": round(float(np.count_nonzero(clipped)) / max(valid_public, 1), 9),
        },
        "quantization": {
            "vmin": vmin, "vmax": vmax,
            "maxAbsErrorInRange": round(max_error, 12),
            "halfStepAllowed": round(span / 508, 12),
        },
        "edges": {"source": edges(valid), "public": edges(valid_out)},
        "controlPoints": points,
    }


def run(args: argparse.Namespace) -> int:
    sentinel = Path(args.sentinel_dir).expanduser().resolve()
    out = Path(args.out).expanduser().resolve()
    if not sentinel.is_dir():
        raise ExportError(f"Dossier Sentinel introuvable: {args.sentinel_dir}")

    infos: dict[tuple[str, str], dict[str, Any]] = {}
    errors = []
    for date in DATES:
        for index in INDEXES:
            rel = Path("Acquisitions") / date / INDEX_FILES[index]
            path = sentinel / rel
            if not path.is_file():
                errors.append(f"{rel.as_posix()}: fichier absent")
                continue
            try:
                infos[(date, index)] = inspect_source(path, rel)
            except ExportError as exc:
                errors.append(str(exc))
    if errors:
        raise ExportError(
            "Précontrôle des rasters: ÉCHEC. Aucun produit généré.\n"
            + "\n".join(f"- {e}" for e in errors)
        )

    reference = reference_check()
    seasonal = audit_seasonal(sentinel, args.seasonal_policy)
    if out.exists():
        if not out.is_dir():
            raise ExportError(f"Le chemin de sortie n'est pas un dossier: {args.out}")
        if any(out.iterdir()) and not args.overwrite:
            raise ExportError(
                f"Le dossier de sortie n'est pas vide: {args.out}. "
                "Utiliser --overwrite ou choisir un autre --out."
            )
    out.mkdir(parents=True, exist_ok=True)

    rows, cols, xres, yres = mapping()
    palettes = {index: palette_for(index) for index in INDEXES}
    scales = public_scales()
    dates_js: dict[str, dict[str, Any]] = {}
    products = []

    for date in DATES:
        dates_js[date] = {}
        for index in INDEXES:
            palette, alpha = palettes[index]
            product = process_product(
                sentinel, out, date, index, infos[(date, index)],
                palette, alpha, rows, cols, xres, yres,
            )
            products.append(product)
            dates_js[date][index] = {
                "file": product["image"]["path"],
                "validPixels": product["validPixels"],
            }

    manifest_path = out / "manifest.js"
    manifest_path.write_text(
        "window.MALLACOOTA_INDICES = " + json.dumps(
            {"scales": scales, "dates": dates_js, "studyPixels": STUDY_PIXELS},
            ensure_ascii=False, indent=2, allow_nan=False,
        ) + ";\n",
        encoding="utf-8",
    )

    checks = {
        "preflight": "20/20 rasters: 2778×2336, origine (707420, 5866020), 20 m, EPSG:32755, NoData -9999",
        "framing": "PNG 1440×1211, emprise conservée, indices source monotones, aucun miroir",
        "reference": reference["status"],
        "nodata": "NoData -9999 contrôlé; pixels invalides transparents et masqués",
        "mask": "masque publié relu par GDAL et comparé exactement au masque source échantillonné",
        "points": "trois points valides déterministes par date et indice",
        "quantization": "erreur <= demi-classe dans l'échelle; écrêtage documenté",
        "seasonalMasks": seasonal["status"],
        "dates2023": "2023-01-09 et 2023-01-14 sont deux acquisitions distinctes",
        "partial2026": "2026-01-28 marqué support partiel",
    }

    report = {
        "schema": "mallacoota-index-report/2",
        "generatedAtUtc": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "generator": {
            "script": "scripts/export_indices.py",
            "gdal": gdal.VersionInfo("RELEASE_NAME"),
            "numpy": np.__version__,
            "externalCommands": "aucune",
        },
        "publicContract": {
            "manifest": "manifest.js",
            "global": "window.MALLACOOTA_INDICES",
            "studyPixels": STUDY_PIXELS,
            "relativeTo": "dossier du manifeste",
        },
        "grid": {
            "source": {
                "width": SRC_W, "height": SRC_H, "origin": [X0, Y0],
                "pixelSize": SRC_PIX, "extent": list(EXTENT), "epsg": EPSG,
                "nodata": NODATA,
            },
            "public": {
                "width": PUB_W, "height": PUB_H, "extent": list(EXTENT),
                "pixelSize": [round(xres, 9), round(yres, 9)],
            },
        },
        "resampling": "plus proche voisin, sans moyenne ni interpolation",
        "scales": scales,
        "studyPixels": STUDY_PIXELS,
        "rasterPixels": SRC_W * SRC_H,
        "dates": [
            {"date": d, "kind": "acquisition",
             "support": "partiel" if d in PARTIAL else "complet"}
            for d in DATES
        ],
        "dateSemantics": {
            "sameYear2023": ["2023-01-09", "2023-01-14"],
            "note": "Deux acquisitions distinctes; aucun agrégat 'composite 2023'.",
            "partial2026": "2026-01-28 ne doit pas être présenté comme une couverture complète.",
        },
        "controlPointMethod": (
            "trois pixels valides aux quantiles 25/50/75 de la liste row-major "
            "de chaque produit; aucun point commun imposé entre acquisitions"
        ),
        "products": products,
        "seasonalMasks": seasonal,
        "checks": checks,
        "missing": seasonal["missing"] + ([reference["path"]] if reference["status"] == "absent" else []),
        "limits": {
            "clippedValues": "Les valeurs hors échelle sont écrêtées; comptes dans products[].clip.",
            "pairIntersection": "Les masques par scène permettent de calculer toute intersection de paire.",
            "seasonalMasks": "Documentés à part; non exportés comme images d'indice.",
        },
        "provenance": {
            "dataset": "Sentinel-2 L2A",
            "indices": "NDVI (végétation) et NDMI (humidité spectrale)",
            "provider": "Copernicus / ESA",
            "crs": "EPSG:32755 — WGS 84 / UTM zone 55S",
            "tileReference": "T56HKD (mentionnée pour 2026 dans index.html)",
            "source": "Rasters d'indices du suivi QGIS fournis en argument; chemins locaux non publiés.",
            "attribution": "Copernicus Sentinel-2 L2A; voir index.html § Sources et méthode.",
        },
        "files": [
            {
                "path": manifest_path.name, "role": "manifeste public JS",
                "bytes": manifest_path.stat().st_size, "sha256": sha_file(manifest_path),
            }
        ] + [p["image"] for p in products] + [p["mask"] for p in products],
    }
    report_path = out / "report.json"
    report_path.write_text(
        json.dumps(report, ensure_ascii=False, indent=2, allow_nan=False) + "\n",
        encoding="utf-8",
    )

    print(f"Export terminé: {len(products)} images, {len(products)} masques.")
    print("Manifeste public: manifest.js")
    print("Rapport de contrôle: report.json")
    return 0


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(
        description="Export reproductible NDVI/NDMI, manifest.js et rapport de contrôle."
    )
    parser.add_argument("sentinel_dir", type=Path, help="dossier Sentinel du suivi QGIS")
    parser.add_argument("--out", type=Path, default=Path("exports/indices"))
    parser.add_argument("--seasonal-policy", choices=("fail", "skip"), default="fail")
    parser.add_argument("--overwrite", action="store_true")
    args = parser.parse_args(argv)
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
