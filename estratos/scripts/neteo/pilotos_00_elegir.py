# Elige zonas piloto: manzana más caliente con población en Cerro Navia/Renca y sitio eriazo grande.
import duckdb, numpy as np, rasterio
from pyproj import Transformer
c = duckdb.connect(); c.sql("install spatial; load spatial")
t = Transformer.from_crs(4326, 32719, always_xy=True)
lst = rasterio.open('data/ambiente/sat_lst_landsat_verano2026.tif'); L = lst.read(1)
ndvi = rasterio.open('data/ambiente/sat_ndvi_s2_2026-11.tif'); N = ndvi.read(1)
def samp(ds, A, lon, lat):
    x, y = t.transform(lon, lat); r, cc = ds.index(x, y)
    return A[r, cc] if 0 <= r < A.shape[0] and 0 <= cc < A.shape[1] else np.nan
rows = c.sql("""select manzent_str, cut, COMUNA, n_per, st_x(st_centroid(geometry)) lon, st_y(st_centroid(geometry)) lat
  from 'data/base/manzanas_censo2024.parquet' where cut in ('13103','13128','13124','13112','13126') and n_per>50""").fetchall()
res = sorted([(samp(lst, L, r[4], r[5]), r) for r in rows], key=lambda z: -np.nan_to_num(z[0]))
print('manzanas mas calientes (LST verano):')
for v, r in res[:15]: print(round(float(v),1), r[:4], round(r[4],5), round(r[5],5), 'ndvi', round(float(samp(ndvi,N,r[4],r[5])),2))
