# Mallacoota after the Fire

[Open the interactive atlas](https://caprisuneny.github.io/mallacoota/) · [Scientific article, 29 pages](https://caprisuneny.github.io/mallacoota/study/Mallacoota.pdf)

Celyan Galy · Master 1 GMS · Aix-Marseille Université

Twelve linked chapters follow the Black Summer fires in East Gippsland, from the dry conditions of 2019 and the ignition at Banana Track to satellite evidence of vegetation change. The maps compare active-fire observations with estimated burn dates and their uncertainty. The regional MODIS series spans 2001–2026. Each 1 km summary can be checked against the data guide. The burn-date view includes the native grid and its uncertainty. The regional ERA5 series covers 1981–2025.

Each map has a method note. Open **Sources & data** to download thirteen CSV tables. See [the data guide](study/README.txt) for definitions, filters, coverage and reproducible checks. The report includes the summer baseline, spatial validation and sensitivity to the thresholds used for local comparisons.

## Files

The published page uses index.html, study/ and imagery from assets/. Serve the repository over HTTP. The standalone reading edition embeds the map data for offline use. The earlier atlas files and French technical notes in docs/ and scripts/ document the original Sentinel-2 project.

Contains modified Copernicus Sentinel data (2019–2026). NASA FIRMS and ORNL DAAC, ERA5 via Open-Meteo, State of Victoria and Natural Earth. Chakra Petch is distributed under the [SIL Open Font License](study/OFL.txt).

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
