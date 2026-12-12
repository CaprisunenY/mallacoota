# Mallacoota after the fire

Celyan Galy · M1 Géomatique et Modélisation Spatiale · Aix-Marseille Université

An interactive coastal atlas of Mallacoota, eastern Victoria, Australia. By 2025, had vegetation returned to its pre-fire greenness?

## Open the atlas

Extract the entire archive and open `index.html` in a recent browser. Keep the `assets` directory beside it. There is no build step, local server or network requirement. The sources listed under **Methods** are links to external reference material.

1. **Before & after** opens on 21 November 2019 and 30 January 2020. Drag the divider or use its arrow keys. Select either date to change it. True colour, NDVI and NDMI are available for ten Sentinel-2 scenes.
2. **Indices** compares the same valid pixels over seven summers. The summer baseline is 13 February 2019. The 2020 loss layer uses the earlier value minus the later value. The other layers use the later value minus the earlier value.
3. **Grid cell** shows the selected 1 km cell, the shared area and annual values. Select a location or choose a cell ID. On a phone, the strip next to the map opens the full statistics. Choose **Locate** to zoom to the selection.

Use **Layers** for fire severity, partial January 2026 coverage, terrain, vegetation, fire detections and QGIS layers. The original table fields, values and CSV files are retained. The plus and minus keys zoom the focused map, arrow keys pan while zoomed, and Home resets the extent. Escape closes a dialog.

**Exports** downloads the nine original PNGs used in the report. When opened from disk, local browsers can restrict image downloads. The files under `assets/offline` contain the same PNG bytes, encoded for this use only. They load on request. **Share** retains the original URL parameters for mode, dates, index, period and cell. A file address refers to the current computer.

## Interpretation

NDVI tracks greenness. NDMI is sensitive to canopy moisture. A change in either index cannot establish cause, fire intensity or ecological recovery. A dash means no value. Data for 28 January 2026 are partial and separate from the 2019–2025 series.

The coastal background is a visual reference. The town marker is near Allan Street. The shoreline is generalised from Sentinel-2 and Natural Earth. Offshore bands are decorative. The locator is derived from Natural Earth via QGIS. Contextual rivers are simplified from Vicmap Hydro, State of Victoria. Turn the background off under Layers to inspect the study boundary alone.

## Original technical documentation in French

- [Data and comparability](docs/donnees-et-comparaisons.md)
- [Index export with GDAL and NumPy](scripts/README.md)
- [Change maps and palettes](scripts/ecarts.md)

Contains modified Copernicus Sentinel data (2019–2026). [Sentinel licence](https://ewds.climate.copernicus.eu/licences/ec-sentinel).
