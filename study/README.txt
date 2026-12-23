MALLACOOTA AFTER THE FIRE
Celyan Galy · Master 1 GMS · Aix-Marseille Université

Open index.html in a current desktop browser. Follow Next through nine chapters. The method below each chapter links to external sources. The standalone version embeds all map data. Internet access is needed for external references.
The report begins with the fire sequence (pp. 2–7), then examines Sentinel-2 change, the longer MODIS record and uncertainty. References are on pp. 25–26 and on the relevant plates.

CONTEXT AND PROJECTION
WGS 84 / UTM 55S (EPSG:32755). The projected grid uses 20 m cells with bounds 707420, 5819300, 762980, 5866020 m. Outside the analysis boundary the background is a muted Copernicus Sentinel-2 T55HGU true-colour composite, 21 November 2019. It remains constant across dates. It must not be interpreted as contemporaneous with the thematic data. The Australia locator uses Natural Earth 1:110m. Tilted views are for orientation. Return to the top view for spatial comparisons.

HISTORY.CSV
ERA5 via Open-Meteo. Annual precipitation (mm) and annual mean of daily maximum air temperature (°C), 1981–2025. All 16,436 local days are present. Requested point 37.55 S, 149.65 E. Returned grid point 37.50 S, 149.75 E. The 2019 total includes the last days of the year. It describes the calendar year and cannot establish the fuel state on the day of ignition.
Terra MOD13Q1 v061, 2001–2026. A local 25 × 25 subset near 37.55 S, 149.65 E. Per pixel, take the median NDVI over three 16-day composites beginning on days 017, 033 and 049. Scale by 0.0001 and retain −0.2 to 1.0. Take the spatial median, requiring at least 313 pixels. The primary series uses reliability 0. The comparison includes reliability 1. Blank fields are unavailable. The fixed-support check uses 567 pixels with good observations in all 26 summers.
Example request https://modis.ornl.gov/rst/api/v1/MOD13Q1/subset?latitude=-37.55&longitude=149.65&startDate=A2020017&endDate=A2020049&kmAboveBelow=3&kmLeftRight=3

WEATHER.CSV
Hourly ERA5 air temperature, relative humidity at 2 m and wind at 10 m, 29 December 2019 to 5 January 2020. Wind bearings are meteorological directions of origin. Map arrows point downwind. One model grid point cannot resolve local gusts.

FIRES.CSV
FIRMS VIIRS C2 and MODIS C6.1. In-area type 0 observations in the nominal or high confidence categories of the project database. Local dates in AEDT, UTC+11. The last day ends at 10:59. Repeated observations count separately. A zero denotes no detections in this sample. Compare the platforms separately. They do not have equivalent pixel sizes or observation times.

BURN_DATES.CSV
Terra and Aqua MCD64A1 v061, December 2019 through February 2020. The 6,780 native pixel centres inside the displayed boundary include 294 excluded centres (QA bits 0 and 1 must indicate valid land for all months). Of the 6,486 retained centres, 5,721 have a positive date. Use the earliest positive date and its uncertainty. A native MODIS date is not a local satellite overpass time.
Source https://modis.ornl.gov/rst/api/v1/MCD64A1/subset?latitude=-37.55&longitude=149.65&startDate=A2019335&endDate=A2020032&kmAboveBelow=32&kmLeftRight=76

CELLS.CSV
1,308 cells, 1 km grid. At least 50 ha observed on the common seven-summer Sentinel-2 support. Import the first column as text to preserve leading zeroes. Change is the 2025 mean minus the 2019 mean. Mapped burned percentage is relative to classified pixels. Count cells with delta_NDVI at least +0.020 and delta_NDMI at most −0.020. The answer is 10. Changing the cut-off to 0.010 yields 44. Study-wide results give equal weight to all 3,142,251 valid pixels on the common support. They cannot be recovered by averaging the selected cells.

GRAPHIC DESIGN
Jacques Bertin, Sémiologie graphique. Les diagrammes, les réseaux, les cartes. Éditions de l’EHESS, ISBN 978-2-7132-2417-1.
https://catalogue.bnf.fr/ark:/12148/cb43630956n
Cynthia Brewer, ColorBrewer, scheme types
https://colorbrewer2.org/learnmore/schemes.html
The PDF change maps use brown for negative differences and teal for positive differences. Identical limits support comparisons. In the last chapter, select a class to isolate its distribution.

Contains modified Copernicus Sentinel data (2019–2026). ERA5 via Open-Meteo (CC BY 4.0). NASA FIRMS and ORNL DAAC. State of Victoria. Natural Earth. Chakra Petch typeface under the SIL Open Font License.
