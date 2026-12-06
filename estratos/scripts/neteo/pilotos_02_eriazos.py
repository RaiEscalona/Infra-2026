# Detecta sitios eriazos grandes dentro del límite urbano: WorldCover suelo desnudo/pastizal, NDVI bajo, sin edificios ni calles.
import duckdb, numpy as np, rasterio, geopandas as gpd, shapely
from rasterio.features import rasterize, shapes
from scipy import ndimage
c = duckdb.connect(); c.sql("install spatial; load spatial")
nd = rasterio.open('data/ambiente/sat_ndvi_s2_2026-11.tif'); N = nd.read(1); tr = nd.transform; sh = N.shape
wc = rasterio.open('data/sim/fuego-aire/raw/worldcover_stgo.tif')
from rasterio.warp import reproject, Resampling
W = np.zeros(sh, np.uint8); reproject(wc.read(1), W, src_transform=wc.transform, src_crs=wc.crs, dst_transform=tr, dst_crs=nd.crs, resampling=Resampling.nearest)
b = gpd.read_parquet('data/base/edificios_santiago.parquet', columns=['geometry']).set_crs(4326, allow_override=True).to_crs(32719)
B = rasterize(((g, 1) for g in b.geometry.buffer(5)), out_shape=sh, transform=tr, dtype=np.uint8)
r = gpd.read_parquet('data/base/vialidad_santiago.parquet', columns=['geometry','subtype']); r = r[r.subtype=='road'].set_crs(4326, allow_override=True).to_crs(32719)
R = rasterize(((g, 1) for g in r.geometry.buffer(6)), out_shape=sh, transform=tr, dtype=np.uint8)
v = gpd.read_parquet('data/ambiente/areas_verdes_osm.parquet', columns=['geometry']).to_crs(32719)
V = rasterize(((g, 1) for g in v.geometry), out_shape=sh, transform=tr, dtype=np.uint8)
lu = gpd.read_parquet('data/urbano/limite_urbano_prms.parquet').to_crs(32719)
U = rasterize(((g, 1) for g in lu.geometry), out_shape=sh, transform=tr, dtype=np.uint8)
m = np.isin(W, [30, 60]) & (N < 0.25) & (B == 0) & (R == 0) & (V == 0) & (U == 1)
m = ndimage.binary_opening(m, iterations=2)
lab, n = ndimage.label(m); sizes = ndimage.sum(m, lab, range(1, n+1)) * 100 / 1e4  # ha
big = [i+1 for i in np.argsort(-sizes)[:15]]
geoms = []
for i in big:
    for g, val in shapes((lab == i).astype(np.uint8), mask=(lab == i), transform=tr):
        geoms.append((i, sizes[i-1], shapely.geometry.shape(g)))
g = gpd.GeoDataFrame([{'id': i, 'ha': round(float(h),1)} for i, h, _ in geoms], geometry=[x for *_, x in geoms], crs=32719).dissolve('id', aggfunc='first').reset_index().to_crs(4326)
g['lon'] = g.geometry.centroid.x; g['lat'] = g.geometry.centroid.y
g = g.sort_values('ha', ascending=False)
print(g[['id','ha','lon','lat']].to_string())
g.to_parquet('data/neteo/pilotos/raw/eriazos_candidatos.parquet')
