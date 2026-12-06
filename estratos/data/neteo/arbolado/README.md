# Arbolado
- `raw/chm_<zona>.tif`: Meta & WRI High Resolution Canopy Height v1 (CC BY 4.0), tile 210231031, recortado a las zonas piloto por lectura remota (`scripts/neteo/arbolado_chm_pilotos.py`). Altura de copa en m, 1 m, EPSG:3857, imágenes ~2018-2020.
- `copa_ndvi_10m.tif`, `copa_ndvi_por_manzana.parquet` y `copa_ndvi_por_comuna.parquet`: árbol = WorldCover 2021 clase 10 o NDVI S2 ≥ 0,5 fuera de pastizal y cultivo (`arbolado_ndvi.py`). Versión web: `arbolado_web.py`.
- Pendiente: copa de Meta para todo Santiago. Bajar con `arbolado_bajar_chm.py` (rangos en paralelo) y correr `arbolado_chm.py` (que da `copa_10m.tif`, `arboles_chm.parquet` y la copa por comuna y manzana). La red de la sesión no alcanzó para los 332 MB.
- `arboles_osm` sigue en `data/ambiente/arbolado_osm.parquet`: 77.628 puntos, especie en el 9,6 %, ninguno en Cerro Navia.
