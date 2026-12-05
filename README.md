# Mallacoota après le feu

Carte interactive du secteur de Mallacoota (Victoria, Australie) consacrée au suivi de la végétation après les incendies de 2019–2020.

GALY Celyan · Master 1 Géomatique et Modélisation Spatiale · Aix-Marseille Université.

L’atlas compare dix acquisitions Sentinel-2 en couleurs naturelles, en NDVI et en NDMI. Il présente aussi les écarts et les trajectoires sur le support commun 2019–2025, la couverture partielle de janvier 2026, la chronologie des détections thermiques et le catalogue QGIS. Le bouton de partage sur la carte restitue la vue, les dates, l’indice et la maille.

## Documentation

- [Données et comparabilité](docs/donnees-et-comparaisons.md) — inventaire des jeux, dates, supports et formules.
- [Reproduire l’export des indices](scripts/README.md) avec GDAL et NumPy.
- [Reproduire les cartes d’écart](scripts/ecarts.md) et contrôler leurs palettes.

Contains modified Copernicus Sentinel data (2019–2026). [Notice d’utilisation des données Sentinel](https://ewds.climate.copernicus.eu/licences/ec-sentinel).

Pour ouvrir la carte localement, garder `index.html` et le dossier `assets` au même emplacement.
