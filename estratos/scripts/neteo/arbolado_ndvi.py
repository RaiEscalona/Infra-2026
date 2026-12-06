# Cobertura arbórea a 10 m sin altura (respaldo local de la copa de Meta): árbol = WorldCover clase 10 o NDVI >= 0,5 fuera de pastos.
# Salidas: data/neteo/arbolado/copa_ndvi_10m.tif (0/1), copa_ndvi_por_manzana.parquet, copa_ndvi_por_comuna.parquet
import numpy as np, rasterio, geopandas as gpd, pandas as pd
from rasterio.warp import reproject, Resampling
from rasterio.features import rasterize
nd = rasterio.open('data/ambiente/sat_ndvi_s2_2026-11.tif'); N = nd.read(1); tr = nd.transform; sh = N.shape
wc = rasterio.open('data/sim/fuego-aire/raw/worldcover_stgo.tif')
W = np.zeros(sh, np.uint8)
reproject(wc.read(1), W, src_transform=wc.transform, src_crs=wc.crs, dst_transform=tr, dst_crs=nd.crs, resampling=Resampling.nearest)
copa = ((W == 10) | ((N >= 0.5) & ~np.isin(W, [30, 40]))).astype(np.uint8)
p = nd.profile.copy(); p.update(dtype='uint8', nodata=None, compress='deflate', count=1)
with rasterio.open('data/neteo/arbolado/copa_ndvi_10m.tif', 'w', **p) as d: d.write(copa, 1)
def zonal(g, key, name):
    g = g.to_crs(nd.crs).reset_index(drop=True)
    ids = rasterize(((geom, i + 1) for i, geom in enumerate(g.geometry)), out_shape=sh, transform=tr, dtype=np.int32)
    n = len(g) + 1
    cnt = np.bincount(ids.ravel(), minlength=n); cc = np.bincount(ids.ravel(), weights=copa.ravel(), minlength=n)
    nv = np.bincount(ids.ravel(), weights=np.nan_to_num(N).ravel(), minlength=n)
    out = pd.DataFrame({key: g[key], 'pct_copa_ndvi': (100 * cc[1:] / np.maximum(cnt[1:], 1)).round(1),
                        'ndvi_medio': (nv[1:] / np.maximum(cnt[1:], 1)).round(3), 'celdas_10m': cnt[1:]})
    out = out[out.celdas_10m > 0]; out.to_parquet(f'data/neteo/arbolado/{name}.parquet'); return out
c = gpd.read_parquet('data/base/limites_comunas.parquet', columns=['cut', 'geometry'])
oc = zonal(c, 'cut', 'copa_ndvi_por_comuna')
m = gpd.read_parquet('data/base/manzanas_censo2024.parquet', columns=['manzent_str', 'cut', 'n_per', 'geometry'])
m = m.cx[-70.85:-70.45, -33.65:-33.30].rename(columns={'manzent_str': 'manzent'})
om = zonal(m, 'manzent', 'copa_ndvi_por_manzana')
print('ciudad', round(100 * copa.mean(), 1), '% copa; manzanas', len(om))
print(oc.merge(c.drop(columns='geometry'), on='cut').sort_values('pct_copa_ndvi').head(6).to_string())
