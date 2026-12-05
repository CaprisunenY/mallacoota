# Données et comparabilité — Atlas Mallacoota

**Objet.** Contrat de données public de la refonte de l’atlas. Il inventorie les jeux des vues principales, fixe les dates et les supports de comparaison, distingue les exercices statistiques et identifie les exports restant à produire.

**Auteur.** GALY Celyan · Master 1 Géomatique et Modélisation Spatiale · Aix-Marseille Université.

**Version.** 4 décembre 2026.

**Périmètre.** Vues « Reprise 2019–2025 », « Avant / après », « Couverture 2026 », « Sévérité », « Relief », « Végétation », « Feux actifs » et « Couches QGIS » de `index.html`.

**Publication.** Liens relatifs, fichiers statiques, aucun chemin personnel. `.nojekyll` et l’absence de build serveur sont conservés pour GitHub Pages.

## 1. Sources, actifs et statut

| Source ou actif | Apport | Référence |
|---|---|---|
| `index.html` | Vues, libellés, notes de carte, rubrique « Sources et méthode » | [`../index.html`](../index.html) |
| `assets/app.js` | Formules affichées, légendes, champs lus, comportement des vues | [`../assets/app.js`](../assets/app.js) |
| `assets/data.js` | Séries par maille, changements, couverture 2026, trajectoires, FIRMS, pluie, cellules | [`../assets/data.js`](../assets/data.js) |
| `assets/qgis/catalogue.js` | Projet `FireYaraUpper.qgz`, couches, légendes, tables attributaires | [`../assets/qgis/catalogue.js`](../assets/qgis/catalogue.js) |
| `assets/qgis/tables/*.csv` | Tables QGIS, dont la grille 1 km et les contrôles de seuils | [`../assets/qgis/tables/036.csv`](../assets/qgis/tables/036.csv) |
| `README.md` | Documentation d’entrée du dépôt | [`../README.md`](../README.md) |
| GeoTIFF NDVI et NDMI | 20 fichiers, 10 acquisitions, contrôlés avec GDAL | Chaîne source locale |
| Documentation de méthode et manifeste Sentinel | Références des contrôles de grille, de masque et de dates | Sources locales |

La chaîne locale conserve les GeoTIFF NDVI et NDMI ainsi que le manifeste Sentinel. Le dépôt publie les images par acquisition, le catalogue QGIS et les tables. Le NBR est consultable dans le catalogue QGIS.

## 2. Grille de référence

| Objet | Emprise et dimensions | Maille et CRS | Remarque |
|---|---|---|---|
| GeoTIFF NDVI et NDMI | 2 778 × 2 336 pixels ; origine `(707420, 5866020)` ; emprise exacte `[707420, 5819300, 762980, 5866020]` | 20 m, EPSG:32755 ; NoData `-9999` | 10 acquisitions × 2 indices = 20 fichiers contrôlés avec GDAL. C’est la grille d’analyse de référence. |
| Rendu web et catalogue QGIS | 1 440 × 1 211 pixels ; emprise `[707420, 5819297.79, 762980, 5866022.21]` | EPSG:32755 | Emprise d’affichage. Ne pas la confondre avec la grille exacte des GeoTIFF. |
| Support commun 2019–2025 | 3 142 251 pixels | 20 m, EPSG:32755 | Support des trois produits de changement vérifiés ; 3 142 251 × 400 m² = 125 690,04 ha. |
| Emprise 2026 | 3 637 556 pixels | 20 m, EPSG:32755 | Emprise de référence 2026. |
| Validité 2026 pour les trois indices | 1 165 632 pixels | 20 m, EPSG:32755 | 32,044 % de l’emprise 2026 ; 46 625,28 ha. |
| Support fixe de la série 2019–2026 | 1 060 084 pixels | 20 m, EPSG:32755 | Comptage distinct de la validité 2026. |

Les 20 GeoTIFF NDVI et NDMI partagent la même origine, la même résolution, le même CRS et le même NoData. L’export web conserve le masque de validité propre à chaque GeoTIFF. Un contrôle indépendant a confirmé la transparence des pixels invalides dans chacun des 20 rendus.

## 3. Règles de comparabilité

1. **Produit.** Sentinel-2 L2A, correction radiométrique par produit, masque SCL. Chaque indice est une différence normalisée `(A − B) / (A + B)`. Bandes A et B : B08 et B04 pour le NDVI, B8A et B11 pour le NDMI, B8A et B12 pour le NBR.
2. **Dates de référence.** 13 février 2019 pour la référence estivale ; 30 janvier 2020 pour le post-feu. Le 21 novembre 2019 est réservé aux produits QGIS ou à la comparaison photographique qui l’utilisent explicitement.
3. **Support.** Les comparaisons 2019–2025 utilisent les mêmes pixels valides. 2026 possède son propre support et ne se raccorde pas à 2025 comme si la grille et les pixels valides étaient identiques.
4. **Signe.** Chaque produit a son propre sens : une différence est `indice(date finale) − indice(date de référence)`, mais positif peut signifier une perte, une reprise ou un écart au-dessus de la référence selon le produit.
5. **Unités.** Indices et écarts sans unité ; surfaces en hectares ; parts en pourcentage ; pluie en millimètres ; FIRMS en nombre de détections, jamais en surface brûlée.
6. **Statistiques.** Maille de 1 km, trajectoire par sévérité, témoin apparié et bloc de test ne sont pas des unités interchangeables.
7. **Référence et terrain.** Les blocs de test comparent une détection à la carte de sévérité du Victoria. Ils ne mesurent pas une validation terrain.

## 4. Dates, formules et signes

| Produit | Formule | Dates | Signe positif | Signe négatif |
|---|---|---|---|---|
| Perte saisonnière 2020 — raster web `perte-2020` | `I(2019-02-13) − I(2020-01-30)` | 13 février 2019 → 30 janvier 2020 | Perte | Gain |
| Reprise 2025 — raster web `reprise-2025` | `I(2025-02-02) − I(2020-01-30)` | 30 janvier 2020 → 2 février 2025 | Reprise | Perte |
| Écart 2025 — raster web `ecart-2025` | `I(2025-02-02) − I(2019-02-13)` | 13 février 2019 → 2 février 2025 | Indice supérieur à 2019 | Indice inférieur à 2019 |
| Écart à la référence saisonnière | `I(date suivie) − I(2019-02-13)` | 13 février 2019 → date suivie | Indice supérieur à février 2019 | Indice inférieur à février 2019 |
| Perte novembre — produit QGIS ou comparaison photo | `I(2019-11-21) − I(2020-01-30)` | 21 novembre 2019 → 30 janvier 2020 | Perte | Gain |

Le produit web « Perte saisonnière » correspond au calcul `2019-02-13 − 2020-01-30`. La référence de novembre est utilisée dans certains produits du catalogue QGIS et dans la paire photographique d’impact.

Le 9 et le 14 janvier 2023 restent deux acquisitions distinctes dans la comparaison visuelle et le catalogue QGIS. Le libellé `2023-01-09_14` désigne le composite analytique utilisé dans la série, pas un troisième raster de comparaison.

### 4.1 Contrôles numériques

| Contrôle | NDVI | NDMI | Support |
|---|---:|---:|---|
| Erreur absolue maximale des trois produits de changement, après recalcul | 0 | 0 | 3 142 251 pixels, soit 125 690,04 ha |
| Écart moyen 2025 − 2019 | −0,004771 | −0,021585 | Support commun 2019–2025 |
| Reprise moyenne 2025 − 2020 | +0,682212 | +0,360491 | Même support commun |

Les trois produits de changement web — perte saisonnière, reprise et écart — ont été vérifiés par recalcul pour NDVI et NDMI. L’erreur absolue maximale est nulle sur les 3 142 251 pixels du support commun.

### 4.2 Sens des légendes

| Produit | Lecture attendue | Contrôle |
|---|---|---|
| `perte-2020` | Positif = perte | Vert pour les valeurs négatives, rouge pour les valeurs positives. |
| `reprise-2025` | Positif = reprise | Le vert peut rester associé à la reprise. |
| `ecart-2025` | Positif = au-dessus de 2019 | Le vert peut rester associé à un indice supérieur à la référence. |
| Sévérité | Classes de la carte du Victoria | La légende web utilise « Très forte », alors que `classes` utilise « Canopée brûlée » pour le code 6 et que la légende QGIS utilise « Non ligneux · non classé ». La nomenclature doit être arrêtée. |
| Couverture 2026 | Vert = indices valides ; orange = observation invalide ; hachures = hors tuile | Ne pas confondre couverture brute, validité des trois indices et support fixe de la série. |
| Feux actifs | Points = détections | Les points ne forment pas un périmètre de feu. |

## 5. Couverture 2026

| Indicateur | Valeur | Lecture |
|---|---:|---|
| Emprise 2026 | 3 637 556 pixels | Emprise de référence pour les pourcentages 2026. |
| Tuile couvrante | 41,959 % de l’emprise | Couverture brute de la tuile. Ce n’est pas la part valide. |
| Pixels valides pour les trois indices | 1 165 632 pixels | 32,044 % de l’emprise, soit 46 625,28 ha. |
| Support fixe de la série 2019–2026 | 1 060 084 pixels | Comptage distinct de la validité 2026 ; il ne doit pas être présenté comme le nombre de pixels valides à la date 2026. |
| Date | 2026-01-28 | Une seule date. |
| Tuile 2026 | `T56HKD` | Support propre à 2026. |
| Tuiles 2019–2025 | `T55HGU` | Le changement de tuile interdit de traiter 2026 comme la simple année suivante de 2025. |

La grille et le CRS sont identiques à ceux de 2019–2025 ; c’est la couverture effective qui diffère. **Règles de lecture.** Ne pas utiliser 41,96 % comme proportion valide : la part valide des trois indices est 32,04 %. Ne pas confondre les trois comptages du tableau ci-dessus : emprise, validité 2026 et support fixe de la série. La série 2026 ne se raccorde pas à 2025.

Les pourcentages et la surface proviennent de `data.coverage` ; les trois comptages de pixels proviennent du contrôle de la chaîne source.

## 6. Inventaire des vues

### 6.1 Indices et scènes

| Jeu | Rôle | Dates | Support et unité | Actifs | Export ou contrôle restant | Interprétation |
|---|---|---|---|---|---|---|
| NDVI 2019–2025 | Végétation verte, reprise, courbes, trajectoires | 2019-02-13, 2020-01-30, 2021-01-24, 2022-02-13, 2023-01-09 + 2023-01-14 (composite `2023-01-09_14`), 2024-02-03, 2025-02-02 | Pixels valides communs 2019–2025 ; maille 1 km ; indice sans unité | 10 GeoTIFF NDVI ; `data.js` (`series`, `cells`, `changes`, `trajectories`) ; PNG `reprise-*`, `commun-*` ; couches QGIS | Rendus web NDVI par date à générer | Verdure du couvert. Un retour à la valeur d’indice ne prouve pas la restauration de la structure forestière. |
| NDMI 2019–2025 | Humidité spectrale, reprise, courbes, trajectoires | Mêmes dates que le NDVI | Mêmes pixels communs ; indice sans unité | 10 GeoTIFF NDMI ; `data.js` ; PNG `commun-*` ; couches QGIS | Rendus web NDMI par date à générer | Humidité de surface vue par le satellite. Ce n’est pas une mesure d’humidité du sol. |
| NBR, dNBR et baisse QGIS | Lecture de combustion et de sévérité dans QGIS | 2019-11-21, 2020-01-30, 2023-01-09, 2023-01-14, 2024-02-03, 2025-02-02 selon les couches | Couches raster QGIS ; indice sans unité | Couches QGIS `011`, `012`, `017`, `020`, `026`, `084`, `090` | Export web NBR par date non publié ; décision éditoriale à prendre | Le NBR est sensible à la combustion et à la sénescence. Il ne remplace pas le NDVI ou le NDMI. |
| Scènes en couleurs naturelles | Vue « Avant / après » | 2019-02-13, 2019-11-21, 2020-01-30, 2021-01-24, 2022-02-13, 2023-01-09, 2023-01-14, 2024-02-03, 2025-02-02, 2026-01-28 | Rendu PNG sur l’emprise web | `data.photos` ; `assets/image-*.png` | Vérification des masques et de l’emprise | Lecture visuelle. Une scène ne quantifie pas un indice. |

Les 10 GeoTIFF NDVI/NDMI couvrent les dix acquisitions listées ci-dessus. La série de reprise n’en utilise que les sept étés 2019–2025 ; les autres acquisitions servent à la comparaison, à la perte QGIS ou à l’observation 2026.

### 6.2 Couches de contexte

| Jeu | Rôle | Dates | Support et unité | Actifs | Export ou contrôle restant | Interprétation |
|---|---|---|---|---|---|---|
| Sévérité officielle du feu | Vue « Sévérité », référence des trajectoires et des blocs de test | Saison 2019–2020 | Carte du Victoria ; classes 2 à 6 | `assets/severite.png` ; couche QGIS `010` ; `data.js` (`severite_dom`, `part_brulee_pct`) | Version et métadonnées exactes ; nomenclature des classes | Référence cartographique, pas une observation terrain. |
| Relief et pentes | Vue « Relief » et strates | Date non affichée | Raster ; pente en degrés ; altitude en mètres | `assets/pente.png`, `assets/fond-relief.png` ; couches QGIS `027`–`029`, `070`–`072` | Version et résolution du DEM | Topographie et pente. Le relief ne prouve pas une cause de reprise. |
| Végétation EVC 2005 | Vue « Végétation » | EVC modélisée en 2005 | 11 groupes cartographiques | `assets/vegetation-evc-2005.png` ; `data.vegetation.legend` | Version et table de correspondance complète | Végétation cartographiée en 2005, pas l’état après le feu. |
| Hydrographie | Fond de contexte | Date non affichée | Cours d’eau et plans d’eau ; vecteur | `assets/hydrographie.png` | Date et version Vicmap Hydro | Contexte hydrographique, pas un masque de pixels valides. |
| Détections FIRMS | Vue « Feux actifs » et chronologie | 2019-12-15 à 2020-02-29 ; 77 jours UTC ; événements à partir du 2019-12-29 | Détections de chaleur ; UTC ; pas une surface | `data.firms` ; tables QGIS `037`, `038`, `040`, `041` | Version exacte du produit ; décision sur les quatre plateformes | Détections satellitaires. Un secteur peut être détecté plusieurs fois ; ce n’est pas un périmètre. |
| Pluie de janvier (AGCD) | Volet « Pluie de janvier » | Janvier 2019 à janvier 2026 | Grille 0,05° ; cumul du mois entier ; mm | `data.rainfall` ; tables QGIS `042`, `043` | Statut définitif de janvier 2026 | Cumul mensuel moyen, pas un épisode pluvieux. |
| Catalogue QGIS | Vue « Couches QGIS » | Selon les couches, 2019–2026 | Projet `FireYaraUpper.qgz`, EPSG:32755 ; 9 groupes | `assets/qgis/catalogue.js`, `couches/*.png`, `tables/*.csv` | Projet source et styles ; choix des couches à exposer | Catalogue compagnon ; toutes les couches ne sont pas des vues principales. |

### 6.3 Statistiques

| Niveau | Unité | Effectif ou support | Ce que cela mesure | Ce que cela ne mesure pas |
|---|---|---|---|---|
| Statistiques par maille | Maille de 1 km | 1 491 mailles ; support commun 3 142 251 pixels | Moyennes et parts de surface par maille | Des échantillons indépendants ; une validation terrain |
| Trajectoires par sévérité | Classe de sévérité | Moyennes sur les pixels brûlés et la classe 2 | Évolution descriptive depuis 2019 | Un contrôle apparié ; une relation causale |
| Témoins appariés | Pixel apparié | 2 095 pixels par groupe ; 54 strates de relief et de milieu | Contrôle de méthode entre groupes comparables | La série actuellement affichée ; une validation terrain |
| Blocs de test | Bloc spatial de 5 km | 71 blocs, calibrage et validation | Accord avec la carte de sévérité | Une exactitude de terrain |

Les 1 491 mailles et les 71 blocs proviennent des tables QGIS `036.csv` et `052.csv`. Les trajectoires de `data.trajectories` sont des moyennes par classe sur des millions de pixels (`2 760 467` pixels pour « Brûlé selon la référence », `79 871` pour la classe 2 en 2019). Elles ne sont pas le contrôle apparié à 2 095 pixels par groupe et 54 strates.

La table QGIS `036.csv` donne pour la maille `001-014` `ndvi_2019 = 0,675936` et `baisse_19_20 = 0,534568`. La série web donne `0,782126` et `0,640758`. La table est cohérente avec le produit QGIS à référence novembre ; la série web relève de la perte saisonnière. Les libellés doivent rendre cette différence explicite.

## 7. Rendus et limites

- **Rendus web par date.** Les dix acquisitions sont disponibles en couleurs naturelles, NDVI et NDMI. Les deux indices sont rendus sur une grille d’affichage de 1 440 × 1 211 pixels, avec une échelle fixe par indice et un masque transparent propre à chaque scène. Le [script d’export](../scripts/README.md) décrit le rééchantillonnage, l’écrêtage et les contrôles.
- **Perte saisonnière.** L’interface désigne ainsi le produit `2019-02-13 − 2020-01-30`. La comparaison visuelle de l’impact immédiat part du 21 novembre 2019.
- **Légendes des écarts.** Les six rendus issus des GeoTIFF utilisent le rouge pour une baisse, le vert pour une hausse et une teinte neutre autour de zéro. Dans la perte saisonnière, la rampe suit cette convention avec des pertes positives.
- **2026.** Vérifier la série par maille sans confondre emprise, validité des trois indices et support fixe de la série (voir §5).
- **NBR et FIRMS.** Décider si le NBR et les quatre plateformes FIRMS doivent être exposés dans les vues web ; le catalogue QGIS les contient déjà.
- **Témoins appariés.** Décider si le contrôle à 2 095 pixels par groupe et 54 strates est publié ; sinon, ne pas le confondre avec les trajectoires.
- **Métadonnées.** Documenter la version AGCD de janvier 2026, le fuseau des dates Sentinel et la nomenclature de sévérité.

## 8. Sources ouvertes

- Copernicus Sentinel-2 L2A : <https://sentiwiki.copernicus.eu/web/s2-products>
- Rendus et indices Sentinel-2 : *Contains modified Copernicus Sentinel data (2019–2026)*. [Notice d’utilisation des données Sentinel](https://ewds.climate.copernicus.eu/licences/ec-sentinel).
- Carte de sévérité des feux 2019–2020 du Victoria : <https://discover.data.vic.gov.au/dataset/fire-severity-map-of-the-major-fires-in-gippsland-and-north-east-victoria-in-2019-20-version-1->
- NASA FIRMS : <https://firms2.modaps.eosdis.nasa.gov/download/>
- Végétation EVC modélisée en 2005 : <https://www.environment.vic.gov.au/biodiversity/spatial-data-foundation>
- Vicmap Hydro : <https://discover.data.vic.gov.au/dataset/vicmap-hydro>
- Bureau of Meteorology, AGCD mensuel : <https://www.bom.gov.au/climate/austmaps/metadata-monthly-rainfall.shtml>

Les contrôles de grille, de dimensions, de NoData, de masque SCL, de dates et de formules proviennent des GeoTIFF, de la documentation locale de méthode et du manifeste Sentinel. Les liens ci-dessus sont ceux de la rubrique « Sources et méthode » de `index.html`, complétés par le catalogue QGIS.

## 9. Points réellement en suspens

1. Vérifier la série 2026 par maille sans confondre les trois comptages du §5.
2. Préciser la nomenclature de sévérité et les choix d’exposition du NBR, des quatre plateformes FIRMS et des témoins appariés à 2 095 pixels par groupe et 54 strates.
3. Vérifier le statut définitif AGCD de janvier 2026 et documenter le fuseau des dates Sentinel.
