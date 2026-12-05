"""NDVI a 10 m del Gran Santiago con Sentinel-2 L2A (Element84 earth-search, COGs públicos).
Mosaico mediana de escenas recientes con pocas nubes, enmascarando con SCL. Lee solo la ventana del bbox.
Salidas: data/ambiente/sat_ndvi_s2_<periodo>.tif (COG float32 EPSG:32719), stats por comuna en sat_por_comuna_ndvi.parquet.
Uso: uv run --with rasterio,pystac-client,pyproj,numpy,geopandas,pyarrow scripts/ambiente/sat_ndvi_s2.py [inicio] [fin]
"""
import sys, json
from concurrent.futures import ThreadPoolExecutor
import numpy as np
from pystac_client import Client
sys.path.insert(0, "scripts/ambiente")
from sat_common import *

start = sys.argv[1] if len(sys.argv) > 1 else "2026-11-01"
end = sys.argv[2] if len(sys.argv) > 2 else "2026-12-04"
tag = start[:7]
cat = open_stac(STAC_E84)
items = list(cat.search(collections=["sentinel-2-l2a"], bbox=BBOX, datetime=f"{start}/{end}",
                        query={"eo:cloud_cover": {"lt": 5}}).items())
print(len(items), "escenas", [i.id for i in items])
transform, w, h = target_grid(10)
print("grilla", w, h)
VALID_SCL = {4, 5, 6, 7, 11}  # veg, suelo, agua, sin clasificar, nieve (cordillera)


def one(item):
    for k in range(3):
        try:
            return _one(item)
        except Exception as e:
            print("reintento", item.id, k, str(e)[:120], flush=True)
    return None


def _one(item):
    red = read_to_grid(item.assets["red"].href, transform, w, h)
    nir = read_to_grid(item.assets["nir"].href, transform, w, h)
    scl = read_to_grid(item.assets["scl"].href, transform, w, h)
    sr, orr = scale_offset(item, "red"); sn, on = scale_offset(item, "nir")
    # earth-search: si earthsearch:boa_offset_applied=True los DN ya vienen corregidos; restar -0.1 otra vez
    # dejaba la vegetación densa con rojo negativo (enmascarada) y sesgaba el NDVI urbano hacia arriba.
    if item.properties.get("earthsearch:boa_offset_applied"):
        orr = on = 0.0
    red = red * sr + orr; nir = nir * sn + on
    ok = np.isin(np.nan_to_num(scl, nan=0).astype(int), list(VALID_SCL)) & (red > 0) & (nir > 0)
    ndvi = np.where(ok, (nir - red) / (nir + red), np.nan).astype("float32")
    print("ok", item.id, f"{np.isfinite(ndvi).mean():.2%}", flush=True)
    return ndvi


with ThreadPoolExecutor(2) as ex:
    res = [r for r in ex.map(one, items) if r is not None]
print(len(res), "escenas leídas de", len(items))
stack = np.stack(res)
ndvi = np.nanmedian(stack, axis=0).astype("float32")
del stack
print("cobertura", np.isfinite(ndvi).mean(), "rango", np.nanpercentile(ndvi, [1, 50, 99]))
out = f"data/ambiente/sat_ndvi_s2_{tag}.tif"
write_cog(out, ndvi, transform)

z, g = comuna_zones(transform, w, h)
nz = len(g)
mean, cnt = zonal(z, ndvi, nz)
green, _ = zonal(z, np.where(np.isfinite(ndvi), (ndvi > 0.3).astype("float32"), np.nan), nz)
dense, _ = zonal(z, np.where(np.isfinite(ndvi), (ndvi > 0.5).astype("float32"), np.nan), nz)
g["ndvi_medio"] = mean[g.zid]
g["pct_verde_ndvi03"] = 100 * green[g.zid]
g["pct_verde_denso_ndvi05"] = 100 * dense[g.zid]
g["km2_cubiertos"] = cnt[g.zid] * 100 / 1e6
g["ndvi_periodo"] = f"{start}/{end}"
res = g.drop(columns=["zid"]).to_crs(4326)
res.to_parquet(f"data/ambiente/sat_por_comuna_ndvi.parquet")
json.dump({"items": [i.id for i in items], "periodo": [start, end], "grilla": [w, h], "crs": CRS, "res_m": 10},
          open(f"data/ambiente/raw/sat/ndvi_s2_{tag}_items.json", "w"), indent=1)
print(res[["cut", "comuna", "ndvi_medio", "pct_verde_ndvi03", "km2_cubiertos"]].sort_values("ndvi_medio").to_string())
