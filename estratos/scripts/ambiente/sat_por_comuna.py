"""Une los indicadores satelitales por comuna (NDVI S2, LST y NDBI Landsat) en un solo GeoParquet + GeoJSON web.
Agrega frac_comuna_en_bbox: qué parte de la comuna cae dentro del bbox analizado (comunas periurbanas quedan parciales).
Uso: uv run --with geopandas,pyarrow scripts/ambiente/sat_por_comuna.py
"""
import os
import geopandas as gpd
from shapely.geometry import box
D = "data/ambiente/"
BBOX = (-70.85, -33.65, -70.45, -33.30)
base = None
for f in ("sat_por_comuna_ndvi.parquet", "sat_por_comuna_landsat_lst.parquet", "sat_por_comuna_landsat_ndbi.parquet"):
    if not os.path.exists(D + f):
        print("falta", f); continue
    g = gpd.read_parquet(D + f)
    if base is None:
        base = g
    else:
        cols = [c for c in g.columns if c not in base.columns]
        base = base.merge(g[["cut"] + cols], on="cut", how="outer")
u = base.to_crs(32719)
base["area_km2"] = u.area / 1e6
base["frac_comuna_en_bbox"] = (u.intersection(gpd.GeoSeries([box(*BBOX)], crs=4326).to_crs(32719).iloc[0]).area / u.area).round(3)
base = base.round(3)
base.to_parquet(D + "sat_por_comuna.parquet")
w = base.copy()
w["geometry"] = w.geometry.simplify(0.0003)
p = D + "web/sat_por_comuna.geojson"
if os.path.exists(p):
    os.remove(p)
w.drop(columns=["provincia", "region", "cod_region"], errors="ignore").to_file(p, driver="GeoJSON", COORDINATE_PRECISION=5)
print(len(base), base.columns.tolist(), os.path.getsize(p) // 1024, "KB")
