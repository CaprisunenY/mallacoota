# Mallacoota after the Fire

[Open the interactive atlas](https://caprisuneny.github.io/mallacoota/) · [Scientific article, 20 pages](https://caprisuneny.github.io/mallacoota/study/Mallacoota.pdf)

Celyan Galy · Master 1 GMS · Aix-Marseille Université

Twelve linked chapters follow the Black Summer fires in East Gippsland, from the dry conditions of 2019 and the ignition at Banana Track to satellite evidence of vegetation change. The maps compare active-fire observations with estimated burn dates and their uncertainty. The regional MODIS series spans 2001–2026. Each 1 km summary can be checked against the data guide. The burn-date view includes the native grid and its uncertainty. The regional ERA5 series covers 1981–2025.

The [MODIS pixel viewer](https://caprisuneny.github.io/mallacoota/#masks) compares four daily masks and provides 376 cell records. These daily summaries cannot reconstruct each satellite pass. Each map has a method note. Open **Sources, methods & downloads** to download twenty-five CSV tables. The [Himawari viewer](https://caprisuneny.github.io/mallacoota/#himawari) in chapter 4 adds two more tables under **Method, sources & downloads**. It compares 22 JMA infrared scenes with 11 NASA acquisition windows across the local day of 31 December 2019 and includes a comparison scan from 1 January. See [the data guide](study/README.txt) for definitions, filters, coverage and reproducible checks. The report includes the summer baseline, spatial validation and sensitivity to the thresholds used for local comparisons.

## Files

The published page uses index.html, study/ and imagery from assets/. Serve the repository over HTTP. The standalone reading edition embeds the map data for offline use. The earlier atlas files and French technical notes in docs/ and scripts/ document the original Sentinel-2 project.

Contains modified Copernicus Sentinel data (2019–2026). NASA FIRMS and ORNL DAAC, ERA5 via Open-Meteo, State of Victoria and Natural Earth. Chakra Petch is distributed under the [SIL Open Font License](study/OFL.txt).

Following the fire

The twelve chapters follow drought, ignition, the wind shift, thermal detections, estimated burn dates, immediate impact, severity, terrain, unburned patches, regrowth, field evidence and the incomplete January 2026 view. Appendices A–C contain matching, later weather and threshold sensitivity. Old links #12, #11 and #9 still open these analyses. Use #terrain, #patches and #six-years for the new maps.

The run to Mallacoota · Chapter 4 and pages 4–7

passes.csv groups qualifying in-area FIRMS detections by satellite and AEDT minute. The 185 rows describe timestamps with detections. They do not form a schedule of satellite coverage. For each group measure straight-line UTM 55S distance from each centre to the atlas town locator (149.7569 E, 37.5603 S). The two illustrative radii, 5 and 10 km, do not outline the settlement. Use unrounded distances for counts. Distances are approximate because the marker is representative, the instruments sample finite footprints, and centre locations are rounded. On 31 December 2019, no retained centre lay within 5 km, but five lay within 10 km. Only centres in the mapped area are considered. Counts cannot locate ignition, prove absence of fire or trace the front. The independent account places impact around 08:00 AEDT.
https://connectsci.au/es/article/72/2/139/73985/Meteorological-drivers-of-the-eastern-Victorian
https://firms.modaps.eosdis.nasa.gov/

Severity definitions · Victoria DELWP, section 2.2
https://www.delwp.vic.gov.au/__data/assets/pdf_file/0023/542156/Summary_Report_May_2021_-_Accessible_Version_002.pdf#page=15

Fire analysis · 2019–2026

terrain.csv · All rates use eligible 20 m centre counts. High damage means severity classes 5 and 6 divided by classes 3–6. Unburned means class 2 divided by classes 2–6. Exclude class 0, unclassified and missing pixels. Initial damage and patches use the full mapped footprint. The 2019–2025 trajectories require both indices in all seven summers. Missing elevation excludes 241 burned pixels and missing slope excludes 2,169. Forest means modelled 2005 Lowland Forest (EVC 16). EVC 29 is Damp Forest. Slope intervals in degrees are [0,5), [5,15), ≥15. Elevation intervals in metres are [0,50), [50,150), ≥150. Stream distance intervals are ≤100, >100 to 500, >500 m from the project watercourse grid. Exclude invalid terrain. Patches use four-neighbour connectivity on class 2. They describe the mapped mask, not verified biological refuges.

Aspect is the azimuth of steepest descent, clockwise from grid north, derived from the Vicmap DEM with central differences. Wind bearings are regional ERA5 directions of origin at 04:00 and 07:00 AEDT on 31 December 2019. The 45° half-width sectors ignore small true/grid north differences. Only use slopes ≥5° with defined gradients. The full fire severity footprint is static. This comparison cannot reconstruct the moving flame front.
https://doi.org/10.1111/gcb.14735

firegrid.csv · EPSG:32755 upper-left corners of 1 km squares. A blank means fewer than 250 eligible pixels. Columns for severe, unburned and facing use burn_n, classified_n and aspect_n. For 2026, severe combines classes 5–6, canopy means class 6 and low means class 3. Counts refer to pixels observed in the relevant mask. Means are 2026 minus 2019. Every map uses a muted Sentinel-2 backdrop for context.

legacy.csv · Rows correspond to severity classes 2 to 6. Original count is the seven-summer mask. Observed count additionally requires both indices on 28 January 2026. All changes use 13 February 2019 as baseline and identical observed pixels within each row. Fractions below −0.05 are descriptive. Neither greenness nor moisture sensitivity establishes ecosystem recovery.

within.csv · For each eligible 1 km square, subtract mean low severity change from mean canopy burn change. Use equal weight per square and require the stated minimum number of pixels per class. Lower canopy change counts negative differences. Repeat within lowland forest.

endpoints.csv · Alternative mask requiring both indices on the two endpoint dates only. The canopy burn group increases to 149,750 pixels. Use ≥50 per class within each 1, 2 or 5 km square. Resample whole eligible squares with replacement 4,000 times at each grid size using NumPy default_rng(20261223), in increasing size order. The p025 and p975 columns give percentile limits of the resampled mean differences. These sensitivity ranges do not correct spatial dependence between squares, missing areas or the mismatch in acquisition dates.

Chapter 11 · Fieldwork / field.csv

Local botanical surveys documented resprouting Banksia croajingolensis in October 2021 and seed regeneration of Spyridium cinereum in January–April 2022. The 13 February 2022 scene overlaps only the latter. These observations provide ecological context. Targeted samples do not measure canopy cover at each pixel or validate species composition in 2025.
https://www.swifft.net.au/cb_pages/team_east_gippslands_range_restricted_flora.php

In EPSG:32755 select 20 m centres on the seven-summer common mask within radius_m of the segment from Shipwreck Creek campground (738103,5830167) to Bastion Point (744135,5837992) for Coast or the first endpoint for Creek. The segment crosses water and is independent of the survey route. Both samples include unburned land. Creek is nested in Coast for each radius. Retain finite values in both indices for all seven dates. For 2023 fill gaps on 9 January with 14 January. Compute unweighted pixel means and round to five decimals. Area equals pixels × 0.04 ha. No minimum cell threshold applies. Repeat for 1 and 2 km. There are 28 rows.
https://www.bushtrackerownersgroup.asn.au/places/78487/vic%2Bshipwreck-creek-campground
https://mapcarta.com/16757010

Appendix B · Weather before the images

windows.csv · ERA5 rainfall totals (mm) and mean daily maximum temperature (°C) in the preceding 30, 90, 180 and 365 local days. Exclude the image day. For 2023 use the first scene date before filling gaps. Normals average the same windows ending before the same calendar date in 1991–2020. The weather grid represents regional conditions. https://open-meteo.com/en/docs/historical-weather-api

contrast.csv · Compare all common Sentinel-2 pixels in the 1 km Coast sector with the remainder of the original study area and with the nested Creek sector. Differences use unrounded inputs. A negative change of any size counts towards pct_lower. Neither the 80 m display mask nor its class breaks affect these means. The display starts at 732000 E, 5841000 N in UTM 55S. Use 4 × 4 pixel blocks with at least eight shared observations, and assign exact breaks to the higher class.

A separate check intersects the 16,174 coastal pixels with valid 28 January 2026 pixels (14,551 for each index). NDVI 2022/25/26 = 0.77718/0.72293/0.70257 and NDMI = 0.35852/0.28349/0.32772. For the unrounded 2025 NDMI see the image data. This subset has different coverage from Fieldwork. The 10 January 2026 visit was qualitative. No matched 2025 soil moisture or vegetation census is available here.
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

Appendix A · Matched vegetation

State of Victoria, NV2005_EVCBCS (CC BY 4.0), modelled 2005 vegetation class at pixel centre. This is a historical proxy, with no assurance of unchanged vegetation in 2019. Source https://discover.data.vic.gov.au/dataset/native-vegetation-modelled-2005-ecological-vegetation-classes-with-bioregional-conservation-sta
State of Victoria, Major fires 2019–20 severity v1. https://discover.data.vic.gov.au/en_AU/dataset/fire-severity-map-of-the-major-fires-in-gippsland-and-north-east-victoria-in-2019-20-version-1-

mix.csv · Full common support, all fire classes. EVC 0 = unmapped, 1 = coastal dune scrub / coastal dune grassland mosaic, 7 = clay heathland, 10 = estuarine wetland, 14 = Banksia woodland, 16 = lowland forest, 17 = riparian scrub / swampy riparian woodland complex, 18 = riparian forest, 21 = shrubby dry forest, 32 = warm temperate rainforest. For each index, weight outside class means by coast_n / 16174. Call this R*. With C the coastal mean change and R the outside mean, report (R* − R) / (C − R). The choice of reference matters. These shares are descriptive, not causal.

pairs.csv · Each row links 20 m centres in EPSG:32755. Pair identifiers restart in each design. Never pool designs. Subtract February 2022 from February 2025, then subtract control change from burned change. All pair weights equal. Use full precision before rounding. Fire classes 3–6 within 1 km of the Fieldwork segment are eligible as burned. Use pixels with nonnegative elevation and slope and baseline NDVI ≥0.50. Require the same EVC (excluding 0), separation ≤3000 m, height difference ≤20 m, slope difference ≤5 degrees and absolute difference ≤0.05 in each February 2019 index. Sort candidate edges by the sum of squared differences divided by their respective squared limits. Break ties in row-major order by control then burned index. Accept each pair if neither pixel has been used.

Design 0 uses class 2 controls within 3 km of the segment. Design 1 narrows this buffer to 1 km. Design 2 replaces class 2 with candidate class 0 outside the mapped Snowy Complex, at least five grid steps in Euclidean distance from the rasterised perimeter, 2019 to January 2020 NBR loss <0.10 and NDVI loss ≤0.15. Design 3 tightens both 2019 tolerances to 0.03. Design 4 restricts class 2 controls to NDVI losses ≤0.15. Each change is relative to design 0. Screening on a post-fire outcome can introduce selection bias. No design independently verifies absence of burning. In design 0 the 297 controls occupy 17 UTM kilometre squares. Omitting one such square at a time gives mean contrasts from −0.0186 to −0.0085 for NDVI and −0.0361 to −0.0229 for NDMI. These ranges are sensitivity checks, not confidence intervals.

## January acquisition check

Of 3,004,918 pixels mapped as burned, 2,054,127 show high damage or canopy burn (68.36%). Restricting this estimate to the seven-summer sample gives 1,834,717 / 2,760,467 (66.46%). The sample retains proportionally fewer canopy-burn pixels. Class 2 occupies 81,796 / 3,086,714 classified pixels (2.65%).

Copernicus Sentinel-2 L2A, tile 55HGU. Earth Search catalogue https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a
S2B_55HGU_20191226_1_L2A, S2B_55HGU_20200125_1_L2A, S2A_55HGU_20200130_1_L2A, S2B_55HGU_20200204_1_L2A, S2A_55HGU_20200320_1_L2A.

fuel.csv groups 26 December indices by later severity. pregrid.csv gives mean NDMI by 1 km square. The map requires 250 eligible pixels. NDMI alone cannot establish flammability.
scenes.csv and spectra.csv document the three-date comparison (26 December, 30 January, 20 March) and spectral checks. bracket.csv requires the same pixels on all five dates. Keep scene classes 4 and 5 and positive reflectances for the indices. Average 2 × 2 red and near-infrared samples (B04 and B08) for NDVI. Use B8A and B11 for NDMI at 20 m. The stricter overlap retains 17,992 class 2 pixels. Of these, 17,248 show lower NDVI on 30 January than on both 25 January and 4 February. Residual haze, surface change and classification uncertainty cannot be separated from this result alone.

patchgrid.csv gives January minus December NDVI by group and March minus January for class 2. Retain at least 25 pixels per group in the three-date sample. Subtract class 2 change from burned change using the rounded CSV values. The difference is negative in 315/340 squares. Group these equally weighted differences into 5 km blocks from the north-west grid origin, retaining occupied blocks. In 40/45 blocks the mean is negative. Shift the origin through all 25 whole-kilometre offsets before grouping. The negative share ranges from 88.37% to 97.56%. This tests spatial aggregation sensitivity. It cannot establish causation or provide independent field validation.

