# GeoJSON livianos de arbolado para el visor: copa por comuna (NDVI/WorldCover) y árboles OSM+CHM de las zonas piloto.
import geopandas as gpd, pandas as pd
c = gpd.read_parquet('data/base/limites_comunas.parquet', columns=['cut', 'geometry'])
r = pd.read_parquet('data/neteo/arbolado/copa_ndvi_por_comuna.parquet')
g = c.merge(r, on='cut'); g = g[g.celdas_10m > 20000]
g['geometry'] = g.geometry.simplify(0.0005)
g.to_file('data/neteo/arbolado/web/copa_por_comuna.geojson', driver='GeoJSON')
m = gpd.read_parquet('data/base/manzanas_censo2024.parquet', columns=['manzent_str', 'n_per', 'geometry']).rename(columns={'manzent_str': 'manzent'})
rm = pd.read_parquet('data/neteo/arbolado/copa_ndvi_por_manzana.parquet')
gm = m.merge(rm, on='manzent'); gm = gm[gm.n_per > 0][['manzent', 'n_per', 'pct_copa_ndvi', 'ndvi_medio', 'geometry']]
gm['geometry'] = gm.geometry.simplify(0.00005)
gm.to_file('data/neteo/arbolado/web/copa_por_manzana.geojson', driver='GeoJSON', COORDINATE_PRECISION=5)
print(len(g), len(gm))
