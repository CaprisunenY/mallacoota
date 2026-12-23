MALLACOOTA AFTER THE FIRE
Celyan Galy · Master 1 GMS · Aix-Marseille Université

Open index.html in a current desktop browser. Follow Next through twelve chapters. The method below each chapter links to external sources. The standalone version embeds all map data. Internet access is needed for external references.
The abstract and study map come first (pp. 2–3), followed by the fire sequence (pp. 4–9). The analytical core tests Sentinel-2 change, the longer regional MODIS record and uncertainty. References appear on pp. 25–26 and on the relevant plates.

CONTEXT AND PROJECTION
WGS 84 / UTM 55S (EPSG:32755). The projected grid uses 20 m cells with bounds 707420, 5819300, 762980, 5866020 m. Outside the analysis boundary the background is a muted Copernicus Sentinel-2 T55HGU true-colour composite, 21 November 2019. It remains constant across dates. It must not be interpreted as contemporaneous with the thematic data. The Australia locator uses Natural Earth 1:110m. Tilted views are for orientation. Return to the top view for spatial comparisons.

HISTORY.CSV
ERA5 via Open-Meteo. Annual precipitation (mm) and annual mean of daily maximum air temperature (°C), 1981–2025. All 16,436 local days are present. Requested point 37.55 S, 149.65 E. Returned grid point 37.50 S, 149.75 E. The 2019 total includes the last days of the year. It describes the calendar year and cannot establish the fuel state on the day of ignition.
Terra MOD13Q1 v061, 2001–2026. A regional subset from ORNL DAAC covers the study boundary. Convert the native sinusoidal centres to UTM 55S. Use the same display outline for the two MODIS products. 27,100 centres fall inside. For each centre take the median NDVI over the good observations in three 16-day composites beginning on days 017, 033 and 049. These windows extend into March. Scale by 0.0001 and retain −0.2 to 1.0. Take the spatial median, requiring at least half the candidate centres. The primary series uses reliability 0. The comparison includes reliability 1. Blank fields are unavailable. The fixed-support check uses 24,065 centres with good observations in all 26 summers. This footprint includes unburned land.
Example request https://modis.ornl.gov/rst/api/v1/MOD13Q1/subset?latitude=-37.55&longitude=149.65&band=250m_16_days_NDVI&startDate=A2020017&endDate=A2020049&kmAboveBelow=32&kmLeftRight=76
Use the same request for band 250m_16_days_pixel_reliability.

GRID_NDVI.CSV
Regional 1 km UTM squares. West and north coordinates in metres identify the upper left corner. Each column gives the median of the per-centre values in that square for one year, rounded to four decimals. Require five good centres. Empty fields denote insufficient data. Omit squares with no estimate in any year. The chart uses the individual centres before spatial aggregation. Aggregated maps should not be used to recompute the regional median.

GRID_BURN.CSV
Anchored at 707420 E, 5866020 N. The grid contains 1,514 squares intersecting at least one MCD64A1 centre. All six eligible categories take part in the vote, including no date. A class needs more than half of the eligible centres. Counts are not surface estimates, especially along the boundary.
Class 0 fewer than three eligible centres, 1 December, 2 January 1–5, 3 January 6–15, 4 January 16–31, 5 February, 6 no mapped date, 7 no strict majority. Counts by class are 126, 551, 208, 242, 3, 27, 140 and 217. No smoothing or date interpolation. Use the source grid and uncertainty selector to inspect individual MODIS estimates. Oblique shapes result from transforming the sinusoidal grid into UTM, not motion of the fire.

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

Chapter 10 · Fieldwork / field.csv

Local botanical surveys documented resprouting Banksia croajingolensis in October 2021 and seed regeneration of Spyridium cinereum in January–April 2022. The 13 February 2022 scene overlaps only the latter. These observations provide ecological context. Targeted samples do not measure canopy cover at each pixel or validate species composition in 2025.
https://www.swifft.net.au/cb_pages/team_east_gippslands_range_restricted_flora.php

In EPSG:32755 select 20 m centres on the chapter 9 common mask within radius_m of the segment from Shipwreck Creek campground (738103,5830167) to Bastion Point (744135,5837992) for Coast or the first endpoint for Creek. The segment crosses water and is independent of the survey route. Both samples include unburned land. Creek is nested in Coast for each radius. Retain finite values in both indices for all seven dates. For 2023 fill gaps on 9 January with 14 January. Compute unweighted pixel means and round to five decimals. Area equals pixels × 0.04 ha. No minimum cell threshold applies. Repeat for 1 and 2 km. There are 28 rows.
https://www.bushtrackerownersgroup.asn.au/places/78487/vic%2Bshipwreck-creek-campground
https://mapcarta.com/16757010

Chapter 11 · Weather before the images

windows.csv · ERA5 rainfall totals (mm) and mean daily maximum temperature (°C) in the preceding 30, 90, 180 and 365 local days. Exclude the image day. For 2023 use the first scene date before filling gaps. Normals average the same windows ending before the same calendar date in 1991–2020. The weather grid represents regional conditions. https://open-meteo.com/en/docs/historical-weather-api

contrast.csv · Compare all common Sentinel-2 pixels in the 1 km Coast sector with the remainder of the original study area and with the nested Creek sector. Differences use unrounded inputs. A negative change of any size counts towards pct_lower. Neither the 80 m display mask nor its class breaks affect these means. The display starts at 732000 E, 5841000 N in UTM 55S. Use 4 × 4 pixel blocks with at least eight shared observations, and assign exact breaks to the higher class.

A separate check intersects the 16,174 coastal pixels with valid 28 January 2026 pixels (14,551 for each index). NDVI 2022/25/26 = 0.77718/0.72293/0.70257 and NDMI = 0.35852/0.28349/0.32772. For the unrounded 2025 NDMI see the image data. This subset has different coverage from chapter 10. The 10 January 2026 visit was qualitative. No matched 2025 soil moisture or vegetation census is available here.
https://anpsa.org.au/wp-content/uploads/banksiaSG33.pdf#page=12
Regional ecological context only (Greater Blue Mountains) https://doi.org/10.1111/gcb.71057

station.csv · Bureau of Meteorology monthly climate summaries, Mallacoota row, rainfall in mm. Sum six calendar months from August through January. These are separate from the preceding 180-day windows.
https://www.bom.gov.au/climate/current/month/vic/archive/202108.summary.shtml
https://www.bom.gov.au/climate/current/month/vic/archive/202109.summary.shtml
https://www.bom.gov.au/climate/current/month/vic/archive/202110.summary.shtml
https://www.bom.gov.au/climate/current/month/vic/archive/202111.summary.shtml
https://www.bom.gov.au/climate/current/month/vic/archive/202112.summary.shtml
https://www.bom.gov.au/climate/current/month/vic/archive/202201.summary.shtml
https://www.bom.gov.au/climate/current/month/vic/archive/202408.summary.shtml
https://www.bom.gov.au/climate/current/month/vic/archive/202409.summary.shtml
https://www.bom.gov.au/climate/current/month/vic/archive/202410.summary.shtml
https://www.bom.gov.au/climate/current/month/vic/archive/202411.summary.shtml
https://www.bom.gov.au/climate/current/month/vic/archive/202412.summary.shtml
https://www.bom.gov.au/climate/current/month/vic/archive/202501.summary.shtml

Chapter 12 · Matched vegetation

State of Victoria, NV2005_EVCBCS (CC BY 4.0), modelled 2005 vegetation class at pixel centre. This is a historical proxy, with no assurance of unchanged vegetation in 2019. Source https://discover.data.vic.gov.au/dataset/native-vegetation-modelled-2005-ecological-vegetation-classes-with-bioregional-conservation-sta
State of Victoria, Major fires 2019–20 severity v1. https://discover.data.vic.gov.au/en_AU/dataset/fire-severity-map-of-the-major-fires-in-gippsland-and-north-east-victoria-in-2019-20-version-1-

mix.csv · Full common support, all fire classes. EVC 0 = unmapped, 1 = coastal dune scrub / coastal dune grassland mosaic, 7 = clay heathland, 10 = estuarine wetland, 14 = Banksia woodland, 16 = lowland forest, 17 = riparian scrub / swampy riparian woodland complex, 18 = riparian forest, 21 = shrubby dry forest, 32 = warm temperate rainforest. For each index, weight outside class means by coast_n / 16174. Call this R*. With C the coastal mean change and R the outside mean, report (R* − R) / (C − R). The choice of reference matters. These shares are descriptive, not causal.

pairs.csv · Each row links 20 m centres in EPSG:32755. Pair identifiers restart in each design. Never pool designs. Subtract February 2022 from February 2025, then subtract control change from burned change. All pair weights equal. Use full precision before rounding. Fire classes 3–6 within 1 km of the chapter 10 segment are eligible as burned. Use pixels with nonnegative elevation and slope and baseline NDVI ≥0.50. Require the same EVC (excluding 0), separation ≤3000 m, height difference ≤20 m, slope difference ≤5 degrees and absolute difference ≤0.05 in each February 2019 index. Sort candidate edges by the sum of squared differences divided by their respective squared limits. Break ties in row-major order by control then burned index. Accept each pair if neither pixel has been used.

Design 0 uses class 2 controls within 3 km of the segment. Design 1 narrows this buffer to 1 km. Design 2 replaces class 2 with candidate class 0 outside the mapped Snowy Complex, at least five grid steps in Euclidean distance from the rasterised perimeter, 2019 to January 2020 NBR loss <0.10 and NDVI loss ≤0.15. Design 3 tightens both 2019 tolerances to 0.03. Design 4 restricts class 2 controls to NDVI losses ≤0.15. Each change is relative to design 0. Screening on a post-fire outcome can introduce selection bias. No design independently verifies absence of burning. In design 0 the 297 controls occupy 17 UTM kilometre squares. Omitting one such square at a time gives mean contrasts from −0.0186 to −0.0085 for NDVI and −0.0361 to −0.0229 for NDMI. These ranges are sensitivity checks, not confidence intervals.
