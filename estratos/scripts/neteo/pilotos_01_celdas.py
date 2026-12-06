# Celdas de 400 m: LST media y densidad de población, para elegir la zona caliente y pobre.
import duckdb, numpy as np, rasterio
from pyproj import Transformer
c = duckdb.connect(); c.sql("install spatial; load spatial")
t = Transformer.from_crs(4326, 32719, always_xy=True)
lst = rasterio.open('data/ambiente/sat_lst_landsat_verano2026.tif'); L = lst.read(1)
nd = rasterio.open('data/ambiente/sat_ndvi_s2_2026-11.tif'); N = nd.read(1)
rows = c.sql("""select cut, COMUNA, n_per, st_x(st_centroid(geometry)), st_y(st_centroid(geometry))
  from 'data/base/manzanas_censo2024.parquet' where cut in ('13103','13128','13117','13124','13126') and n_per>0""").fetchall()
S = 400; agg = {}
for cut, com, n, lon, lat in rows:
    x, y = t.transform(lon, lat); k = (int(x // S), int(y // S))
    a = agg.setdefault(k, [0, com]); a[0] += n
out = []
for (i, j), (n, com) in agg.items():
    if n < 2500: continue
    w = lst.window(i*S, j*S, (i+1)*S, (j+1)*S); w = w.round_offsets().round_lengths()
    sub = L[w.row_off:w.row_off+w.height, w.col_off:w.col_off+w.width]
    w2 = nd.window(i*S, j*S, (i+1)*S, (j+1)*S).round_offsets().round_lengths()
    s2 = N[w2.row_off:w2.row_off+w2.height, w2.col_off:w2.col_off+w2.width]
    if sub.size == 0: continue
    lon, lat = Transformer.from_crs(32719, 4326, always_xy=True).transform(i*S+S/2, j*S+S/2)
    out.append((float(np.nanmean(sub)), n, com, round(lon,5), round(lat,5), float(np.nanmean(s2))))
out.sort(key=lambda z: -z[0])
for o in out[:12]: print([round(o[0],1), o[1], o[2], o[3], o[4], 'ndvi', round(o[5],2)])
