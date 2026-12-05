# Rendus signés et légendes des écarts

**Mission 4.** Ce lot ajoute uniquement `scripts/export_ecarts.py` et
`scripts/ecarts.md`. Il ne modifie ni `index.html`, ni `assets/`, ni
`data.js`. Les PNG sont écrits dans un dossier de sortie ; Codex les contrôle
puis les intègre après validation.

Le script est autonome : Python, GDAL et NumPy via leur API. Il n’appelle
aucune commande externe et ne publie aucun chemin local absolu.

## 1. Entrée et sortie

Entrée : dossier `Resultats` du suivi QGIS, avec les six GeoTIFF communs.

```text
<Resultats>/
  NDVI_Perte_2019_2020_commun.tif
  NDMI_Perte_2019_2020_commun.tif
  NDVI_Gain_2020_2025_commun.tif
  NDMI_Gain_2020_2025_commun.tif
  NDVI_Ecart_2025_2019_commun.tif
  NDMI_Ecart_2025_2019_commun.tif
```

Sortie : six PNG indexés et un manifeste.

```text
<sortie>/
  commun-perte-2020-ndvi.png
  commun-perte-2020-ndmi.png
  commun-reprise-2025-ndvi.png
  commun-reprise-2025-ndmi.png
  commun-ecart-2025-ndvi.png
  commun-ecart-2025-ndmi.png
  manifeste-ecarts.json
```

Usage, avec le Python de QGIS :

```text
python scripts/export_ecarts.py "<Resultats>" --out exports/ecarts
```

Le dossier de sortie doit être vide, sauf avec `--overwrite`. Le script
n’efface pas les fichiers étrangers qu’il n’a pas produits. Si un des six
fichiers sources manque, il liste les absents et s’arrête avant toute écriture.

## 2. Sources, formules et sens

Les formules et les dates reprennent `docs/donnees-et-comparaisons.md` §4.

| Produit | Source | Formule | Signe positif | Signe négatif |
|---|---|---|---|---|
| Perte 2020 | `{NDVI,NDMI}_Perte_2019_2020_commun.tif` | `I(2019-02-13) − I(2020-01-30)` | perte | gain |
| Reprise 2025 | `{NDVI,NDMI}_Gain_2020_2025_commun.tif` | `I(2025-02-02) − I(2020-01-30)` | reprise | perte |
| Écart 2025 | `{NDVI,NDMI}_Ecart_2025_2019_commun.tif` | `I(2025-02-02) − I(2019-02-13)` | indice supérieur à 2019 | indice inférieur à 2019 |

La perte est donc une différence positive `février 2019 − janvier 2020`. Son
rendu inverse l’ordre des cinq couleurs pour que la perte positive apparaisse
rouge. Les deux autres produits gardent l’ordre « rouge = négatif, vert =
positif ».

## 3. Grille et cadrage

| Objet | Valeur |
|---|---|
| Grille source | 2 778 × 2 336 pixels |
| Origine | `(707420, 5866020)` au coin nord-ouest |
| Maille source | 20 m |
| CRS | EPSG:32755 — WGS 84 / UTM zone 55S |
| Emprise source | `[707420, 5819300, 762980, 5866020]` |
| Rendu public | 1 440 × 1 211 pixels |
| Rééchantillonnage | plus proche voisin, sans moyenne ni interpolation |

Le script vérifie la taille, la géotransformation nord en haut, l’absence de
rotation et la projection de chaque source. Le cadrage public reprend
l’emprise source et échantillonne le pixel source le plus proche du centre de
chaque pixel public. Les indices de lignes et de colonnes doivent rester
monotones et couvrir les extrémités `0` et `2777` / `0` et `2335`.

Les PNG ne portent pas de fichier monde `.pgw` : l’emprise et le pas sont
décrits dans `manifeste-ecarts.json`. Si l’intégration web exige un
géoréférencement séparé, Codex peut ajouter des `.pgw` sans modifier les PNG.

La présence de `assets/image-2019-02-13.png` est contrôlée en lecture seule :
ses dimensions doivent être 1 440 × 1 211. L’image n’est pas modifiée. Si elle
est absente, le contrôle est signalé comme absent.

## 4. Support commun et NoData

Le support attendu est **3 142 251 pixels** à la résolution source de 20 m,
soit **125 690,04 ha** (`docs/donnees-et-comparaisons.md` §2). Le script :

1. lit le NoData de chaque source, sans supposer `-9999` ;
2. applique le masque de bande s’il existe ;
3. compte les pixels valides de chacune des six sources ;
4. calcule l’intersection des six masques ;
5. s’arrête avant toute écriture si un compte ou l’intersection diffère de
   3 142 251.

Le nombre de pixels valides du PNG 1 440 × 1 211 est nécessairement différent
du support source ; il est enregistré séparément dans le manifeste. C’est le
support source qui fait foi pour la vérification des 3 142 251 pixels.

Les pixels invalides sont rendus avec l’index `0`, transparent (`tRNS`). Les
pixels valides utilisent les index `1` à `255`, opaques. GDAL écrit chaque PNG
comme une image indexée avec table de couleurs et alpha ; le script relit
chaque PNG avec GDAL et vérifie la taille, la table de couleurs, l’alpha de
l’entrée `0`, l’opacité des entrées `1` à `255` et l’égalité exacte des indices.

## 5. Palettes et saturation

Rampe divergente à cinq arrêts, valeurs `-0,65`, `-0,325`, `0`, `+0,325`,
`+0,65`.

| Valeur | Évolution signée : reprise et écart | Perte 2020 (ordre inversé) |
|---:|---|---|
| `-0,65` | `#8d3d35` rouge | `#2d6448` vert |
| `-0,325` | `#d99172` saumon | `#8da879` vert clair |
| `0` | `#f1eddd` neutre | `#f1eddd` neutre |
| `+0,325` | `#8da879` vert clair | `#d99172` saumon |
| `+0,65` | `#2d6448` vert | `#8d3d35` rouge |

Les couleurs neutres restent autour de zéro : l’arrêt `0` est exactement
`#f1eddd`, et la transition centrale reste dans les tons neutres avant de se
saturer vers les extrémités. Les valeurs `<= -0,65` prennent la couleur
extrême basse ; les valeurs `>= +0,65` prennent la couleur extrême haute. Le
manifeste déclare cette saturation et compte, pour chaque produit, les pixels
écrêtés en source et après cadrage.

Encodage : `index = 0` si le pixel est invalide, sinon
`index = 1 + floor(((v + 0,65) / 1,30) × 254 + 0,5)`, avec `v` écrêté dans
`[-0,65; +0,65]`. La valeur restituée est
`-0,65 + (index − 1) / 254 × 1,30`. L’erreur maximale vaut au plus
`1,30 / 508 = 0,002559055…`, soit une demi-classe. L’index `128` correspond
exactement à zéro et à `#f1eddd`.

Contrôles de palette exécutés par le script :

- **zéro** : la rampe et l’entrée `128` donnent `#f1eddd` ;
- **signe négatif** : l’extrémité basse et l’arrêt `-0,325` concordent avec la
  palette ; pour la perte, le négatif est vert (gain), pour les autres le
  négatif est rouge (perte ou indice inférieur) ;
- **signe positif** : l’extrémité haute et l’arrêt `+0,325` concordent ; pour la
  perte, le positif est rouge (perte), pour les autres le positif est vert
  (reprise ou indice supérieur) ;
- **saturation** : les valeurs hors bornes tombent sur les index `1` et `255`,
  aux couleurs extrêmes ;
- **cohérence produit/palette** : le produit `perte` utilise la palette
  inversée et les produits `reprise` / `ecart` la palette d’évolution.

## 6. Manifeste

`manifeste-ecarts.json` est le manifeste des palettes et des contrôles. Il
contient notamment :

- `contract` : grille source, grille publique, emprise, pas, EPSG, support
  attendu, surface, politique de transparence et règle des points de contrôle ;
- `palette` : valeurs, neutre, formule d’encodage, palettes `evolution` et
  `loss`, arrêts, couleurs quantifiées et contrôles zéro / négatif / positif /
  saturation ; chaque arrêt donne la couleur exacte (`color`) et l’entrée
  quantifiée (`entry`, `entry_color`) ;
- `support` : compte par source, intersection et surface ;
- `sources` : chemins relatifs au dossier `Resultats`, empreinte SHA-256,
  dimensions, type, NoData, présence d’un masque de bande, échelle, décalage,
  nombre de pixels valides, minimum, maximum, moyenne et écart type ;
- `products` : source relative, formule, sens, palette, support source et
  public, statistiques, quantification, saturation, points de contrôle et
  vérification PNG ;
- `files` : les six PNG avec chemin relatif, poids, SHA-256 et dimensions ;
- `checks` : contrôles bloquants et résultats agrégés ;
- `reference_framing`, `missing`, `provenance` et `limits`.

Aucun chemin local absolu n’est écrit. Les sources sont désignées par leur nom
relatif dans `Resultats`, les PNG par leur nom relatif dans le dossier de
sortie.

## 7. Points de contrôle

Chaque produit contient trois points valides et un point NoData :

- `V1`, `V2`, `V3` : 25 %, 50 % et 75 % des pixels valides publics, en ordre
  raster déterministe ;
- `N1` : pixel invalide médian en ordre raster, donc un vrai NoData après
  échantillonnage.

Chaque point donne :

```json
{
  "output_pixel": {"col": 0, "row": 0},
  "source_pixel": {"col": 0, "row": 0},
  "source_map_xy": {"x": 0, "y": 0},
  "map_xy": {"x": 0, "y": 0},
  "value": 0.0,
  "class_index": 128,
  "decoded_value": 0.0,
  "color": "#f1eddd",
  "alpha": 255
}
```

`source_map_xy` est le centre du pixel source ; `map_xy` est le centre du
pixel public 1 440 × 1 211. Les deux sont en EPSG:32755. `value` est la valeur
source ; `decoded_value` est la valeur restituée par l’index PNG. Pour les
points valides, `quantization_error` donne l’écart absolu entre les deux.

Pour `N1`, `value`, `decoded_value` et `color` sont `null`, `class_index`
vaut `0`, `alpha` vaut `0`, et `source_nodata` donne le NoData lu dans la
source (`source_nodata_repr` en donne la représentation, notamment `NaN`).
L’ordre des pixels est `col, row`.

## 8. Contrôles indépendants pour Codex

Vérifier la grille et le NoData d’une source :

```text
gdalinfo -json "<Resultats>/NDVI_Perte_2019_2020_commun.tif"
```

Vérifier les six supports avec GDAL et NumPy :

```python
import numpy as np
from osgeo import gdal

noms = [
    "NDVI_Perte_2019_2020_commun.tif",
    "NDMI_Perte_2019_2020_commun.tif",
    "NDVI_Gain_2020_2025_commun.tif",
    "NDMI_Gain_2020_2025_commun.tif",
    "NDVI_Ecart_2025_2019_commun.tif",
    "NDMI_Ecart_2025_2019_commun.tif",
]
masques = []
for nom in noms:
    ds = gdal.Open(nom)
    bande = ds.GetRasterBand(1)
    arr = bande.ReadAsArray()
    nodata = bande.GetNoDataValue()
    valide = np.isfinite(arr) & (arr != nodata)
    if (bande.GetMaskFlags() & gdal.GMF_ALL_VALID) == 0:
        valide &= bande.GetMaskBand().ReadAsArray() != 0
    masques.append(valide)
    print(nom, int(valide.sum()))
print("intersection", int(np.logical_and.reduce(masques).sum()))
```

Vérifier un PNG indexé et la transparence :

```python
from osgeo import gdal

ds = gdal.Open("exports/ecarts/commun-perte-2020-ndvi.png")
bande = ds.GetRasterBand(1)
table = bande.GetColorTable()
print(ds.RasterXSize, ds.RasterYSize, bande.GetColorInterpretation())
print("alpha entrée 0", table.GetColorEntry(0)[3])
arr = bande.ReadAsArray()
print("pixels transparents", int((arr == 0).sum()))
```

Comparer ensuite les points de `products[].control_points` avec
`gdallocationinfo -valonly` sur le GeoTIFF source, puis vérifier que le pixel
public correspondant est transparent pour `N1`.

## 9. Limites et points à contrôler

- **Support** : le script est bloquant si une source n’a pas 3 142 251 pixels
  valides ou si l’intersection des six masques diffère. Un écart doit être
  expliqué avant l’intégration.
- **NoData** : le script exige un NoData explicite dans chaque source. Sans
  NoData, il s’arrête : la transparence ne peut pas être garantie.
- **Saturation** : les valeurs hors `[-0,65; +0,65]` sont écrêtées et
  comptées. Les comptes sont descriptifs, pas une correction des données.
- **Moyennes de référence** : le manifeste enregistre les moyennes calculées,
  mais le script ne vérifie pas les valeurs de `docs/donnees-et-comparaisons.md`
  §4.1 (écart moyen et reprise moyenne). Elles restent à comparer lors du
  contrôle indépendant.
- **Géoréférencement des PNG** : aucun `.pgw` n’est écrit. L’emprise est dans
  le manifeste ; si le rendu web en a besoin, ajouter des `.pgw` sans modifier
  les PNG.
- **Référence de cadrage** : `assets/image-2019-02-13.png` est lue uniquement
  pour vérifier 1 440 × 1 211. Aucune scène publiée n’est modifiée.
- **Interprétation** : les produits décrivent des différences d’indices sans
  unité. Aucune causalité, aucune validation terrain n’est ajoutée.

## 10. Attribution et GitHub Pages

Les fichiers produits sont statiques, nommés relativement et compatibles avec
GitHub Pages : aucun build serveur, aucun chemin personnel, `.nojekyll` reste
inchangé. L’attribution Copernicus Sentinel-2 L2A et la rubrique
« Sources et méthode » de `index.html` sont conservées. Les PNG ne sont pas
publiés dans `assets/` par ce lot : Codex les contrôle puis les intègre.

Source ouverte de référence : Copernicus Sentinel-2 L2A,
<https://sentiwiki.copernicus.eu/web/s2-products>.

## 11. Fichiers de cette mission

- `scripts/export_ecarts.py` : export GDAL/NumPy et manifeste.
- `scripts/ecarts.md` : ce document.

Aucun autre fichier du dépôt n’est modifié.
