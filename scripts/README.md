# Export reproductible des indices Sentinel

`export_indices.py` produit les NDVI et NDMI datés du suivi QGIS de Mallacoota.
Il écrit des PNG indexés avec transparence, un masque par scène, un
`manifest.js` directement lisible par le navigateur et un `report.json` pour
les contrôles détaillés.

Le script ne modifie ni `index.html`, ni `assets/`, ni les données de départ.
Il n’appelle aucune commande externe : les TIFF sont lus avec l’API GDAL, les
PNG sont écrits avec la bibliothèque standard Python et NumPy.

## Entrée attendue

Le dossier `Sentinel` est fourni en argument :

```text
<Sentinel>/
  Acquisitions/
    2019-02-13/NDVI.tif
    2019-02-13/NDMI.tif
    …
    2026-01-28/NDVI.tif
    2026-01-28/NDMI.tif
  Saisons/
    Commun_2019_2025.tif
    Commun_2019_2026.tif
```

Les dix dates sont : `2019-02-13`, `2019-11-21`, `2020-01-30`, `2021-01-24`,
`2022-02-13`, `2023-01-09`, `2023-01-14`, `2024-02-03`, `2025-02-02`,
`2026-01-28`.

## Usage

Depuis la racine du projet, avec le Python de QGIS :

```text
python scripts/export_indices.py "<Sentinel>" --out exports/indices
```

Pour exporter les acquisitions sans bloquer sur les masques saisonniers :

```text
python scripts/export_indices.py "<Sentinel>" --out exports/indices --seasonal-policy skip
```

Autres options :

```text
# Remplacer un export existant
python scripts/export_indices.py "<Sentinel>" --out exports/indices --overwrite
```

Par défaut, `--seasonal-policy fail` contrôle les masques saisonniers et bloque
l’export en cas d’écart de NoData, de codage ou de support. `skip` réserve
l’export aux acquisitions et laisse ces masques non examinés.

Le dossier de sortie doit être vide, sauf avec `--overwrite`. Le script ne
supprime pas les fichiers étrangers qu’il n’a pas produits.

## Sorties

```text
exports/indices/
  manifest.js
  report.json
  ndvi-2019-02-13.png
  ndmi-2019-02-13.png
  …
  masks/
    ndvi-2019-02-13.png
    ndmi-2019-02-13.png
    …
```

Chaque PNG d’indice est indexé 8 bits, 1 440 × 1 211, avec un index 0
transparent. Les pixels invalides sont strictement transparents ; les pixels
valides sont opaques. Les fichiers `.pgw` sont écrits à côté des PNG pour
conserver l’emprise et le pas de la grille publique.

Les masques de scène sont des PNG en niveaux de gris : `0` = invalide,
`255` = valide. Ils permettent de calculer indépendamment l’intersection de
deux acquisitions, sans imposer de points communs entre les scènes.

## Contrat public `manifest.js`

`manifest.js` est un script classique, sans module ni import. Il définit
`window.MALLACOOTA_INDICES` et se charge donc depuis un fichier local comme
depuis GitHub Pages. Exemple abrégé :

```js
window.MALLACOOTA_INDICES = {
  "scales": {
    "NDVI": {
      "min": -0.1,
      "max": 1.05,
      "stops": [[-0.1, "#ffffe5"], /* … */ [1.05, "#006837"]]
    },
    "NDMI": {
      "min": -0.65,
      "max": 0.65,
      "stops": [[-0.65, "#f7fbff"], /* … */ [0.65, "#08306b"]]
    }
  },
  "dates": {
    "2019-02-13": {
      "NDVI": {"file": "ndvi-2019-02-13.png", "validPixels": 1234567},
      "NDMI": {"file": "ndmi-2019-02-13.png", "validPixels": 1234567}
    },
    /* autres dates */
  },
  "studyPixels": 3637556
};
```

Les noms de fichiers sont relatifs au dossier du manifeste. Les palettes sont
séquentielles et strictement identiques d’une acquisition à l’autre :

- NDVI : jaune pâle à vert sombre ;
- NDMI : bleu très pâle à bleu sombre.

Les valeurs `validPixels` sont comptées sur la grille source 2 778 × 2 336,
pas sur la grille d’affichage.

## Échelles fixes et valeurs écrêtées

Les échelles sont fixes par indice :

| Indice | Minimum | Maximum |
|---|---:|---:|
| NDVI | -0,10 | 1,05 |
| NDMI | -0,65 | 0,65 |

L’encodage utilise 255 classes utiles et un index transparent :

```text
index = 0                                      si le pixel est invalide
index = 1 + floor(((v - vmin) / (vmax - vmin)) * 254 + 0.5)
```

Les valeurs situées sous le minimum ou au-dessus du maximum sont écrêtées au
bord de l’échelle. Le `report.json` indique, pour chaque date et chaque indice,
les comptes `clip.low`, `clip.high`, `clip.total` et `clip.fraction`, ainsi que
`sourceRange.lowOutOfScale` et `sourceRange.highOutOfScale` calculés sur la
grille source. Aucun écrêtage n’est masqué.

L’erreur de quantification des valeurs dans l’échelle est contrôlée et doit
rester inférieure ou égale à une demi-classe. Le masque n’est pas concerné par
l’échelle : il reste strictement binaire.

## Masques, NoData et contrôle exact

Les vingt rasters sont validés avant tout produit : grille 2 778 × 2 336,
origine `(707420, 5866020)`, pixels de 20 m, EPSG:32755, NoData `-9999`,
géotransformation nord en haut sans rotation ni miroir.

Pour chaque produit :

- le NoData `-9999` est contrôlé ;
- les pixels invalides sont transparents et reçoivent l’index 0 ;
- le masque source est échantillonné au plus proche voisin, sans moyenne ni
  interpolation ;
- le masque PNG publié est relu avec GDAL et comparé exactement au masque
  source échantillonné. Toute différence fait échouer l’export.

L’échantillonnage utilise les centres de pixels publics vers la grille source.
Les indices de colonnes et de lignes sont monotones, ce qui vérifie l’absence
de miroir d’axe.

## Trois points de contrôle par produit

`report.json` contient, pour chaque date et chaque indice, trois points valides
déterministes (`P1`, `P2`, `P3`). Ils sont choisis dans la liste ordonnée des
pixels valides du produit, aux positions 25 %, 50 % et 75 %. Aucun point commun
n’est imposé entre acquisitions : des scènes complémentaires peuvent avoir des
points différents.

Pour chaque point sont fournis :

- `output_pixel` : colonne et ligne dans le PNG public ;
- `source_pixel` : colonne et ligne dans le TIFF source ;
- `map_xy` : centre du pixel source en EPSG:32755 ;
- `value` : valeur source ;
- `class_index` : index de palette ;
- `decoded_value` : valeur restituée par l’échelle ;
- `alpha` : `255`.

Contrôle indépendant possible avec GDAL :

```text
# Valeur au pixel source (colonne, ligne)
gdallocationinfo -valonly "<Sentinel>/Acquisitions/2019-02-13/NDVI.tif" <colonne> <ligne>

# Valeur aux coordonnées cartographiques
gdallocationinfo -geoloc -valonly "<Sentinel>/Acquisitions/2019-02-13/NDVI.tif" <x> <y>
```

Comparer avec `report.json`, puis vérifier que le masque vaut `255` au pixel
correspondant et que le PNG est opaque. Les comptes `edges.source` et
`edges.public` décrivent la couverture des quatre bords.

## Masques saisonniers, documentés à part

`Saisons/Commun_2019_2025.tif` et `Saisons/Commun_2019_2026.tif` ne sont pas
exportés comme images d’indice. Leur codage vérifié est :

- `0` = pixel de l’emprise hors support commun ;
- `1` = support commun ;
- `255` = hors emprise (NoData).

Les supports attendus sont respectivement **3 142 251** et **1 060 084** pixels.
Le script contrôle le NoData `255`, le codage `0/1/255` et ces deux comptes. Le
résultat est dans `report.json`, section `seasonalMasks`. Avec
`--seasonal-policy skip`, ces masques ne sont pas lus et restent documentés
comme non examinés ; l’export des acquisitions n’est pas bloqué.

## Dates 2023 et support 2026

Les deux dates `2023-01-09` et `2023-01-14` restent deux acquisitions distinctes.
Le script ne fabrique aucun agrégat « composite 2023 ».

Le `2026-01-28` est marqué `support: "partiel"` dans `report.json`. Sa couverture
ne doit pas être présentée comme complète ; ses comptes de pixels valides et ses
bords sont reportés séparément.

## Limites et points à contrôler

- Les valeurs hors échelle sont écrêtées ; consulter les comptes du rapport.
- Les masques saisonniers sont documentés à part et ne font pas partie du
  contrat public `manifest.js`.
- La tuile `T56HKD` est mentionnée pour 2026 dans `index.html` ; vérifier la
  tuile de chaque date avant de l’affirmer.
- Si `assets/image-2019-02-13.png` est absente, le contrôle de cadrage est
  limité aux dimensions publiques.
- Conserver l’attribution Copernicus Sentinel-2 L2A et la rubrique « Sources et
  méthode » de `index.html`.

## Fichiers de cette mission

- `scripts/export_indices.py` : export, masques, manifeste et rapport.
- `scripts/README.md` : ce document.

Aucun autre fichier du dépôt n’est modifié.
