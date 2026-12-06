"""Superficie por comuna (comunas de data/base/limites_comunas.parquet que tocan el bbox -70.85,-33.65,-70.45,-33.30):
albedo medio (20 m), fracción impermeable propia (10 m), % de cada clase ESA WorldCover 2021 (10 m), GHSL 2020 (si existe)
y fracción de la comuna dentro del bbox (los promedios solo cubren la parte dentro del bbox).
Salida: data/neteo/superficie/superficie_por_comuna.parquet (GeoParquet EPSG:4326) y web/superficie_por_comuna.geojson
Uso: uv run --with rasterio,numpy,geopandas,pyarrow,shapely scripts/neteo/superficie_por_comuna.py
"""
import os, sys
import numpy as np, rasterio, geopandas as gpd
from rasterio.features import rasterize
from rasterio.vrt import WarpedVRT
from shapely.geometry import box
sys.path.insert(0, "scripts/ambiente")
from sat_common import BBOX, CRS

D = "data/neteo/superficie/"
WCN = {10: "arboles", 20: "matorral", 30: "pastizal", 40: "cultivo", 50: "construido", 60: "suelo_desnudo", 70: "nieve_hielo",
       80: "agua", 90: "humedal", 95: "manglar", 100: "musgo_liquen"}

g = gpd.read_parquet("data/base/limites_comunas.parquet")
if g.crs is None:
    g = g.set_crs(4326)
g = g[g.intersects(box(*BBOX))].reset_index(drop=True)
gb = gpd.GeoSeries([box(*BBOX)], crs=4326).to_crs(CRS).iloc[0]
gu = g.to_crs(CRS)
g["frac_comuna_en_bbox"] = (gu.intersection(gb).area / gu.area).round(3).values
g["zid"] = np.arange(1, len(g) + 1)
n = len(g)


def zones(src):
    return rasterize(zip(gu.geometry, g.zid), out_shape=(src.height, src.width), transform=src.transform, fill=0, dtype="int32")


def zmean(z, a):
    m = np.isfinite(a) & (z > 0)
    c = np.bincount(z[m], minlength=n + 1).astype(float)
    s = np.bincount(z[m], weights=a[m].astype("float64"), minlength=n + 1)
    with np.errstate(invalid="ignore", divide="ignore"):
        return (s / c)[g.zid], c[g.zid]


with rasterio.open(D + "albedo_s2_verano.tif") as s:
    alb = s.read(1); z20 = zones(s)
g["albedo_medio"], c = zmean(z20, alb)
g["albedo_p10"] = [np.nanpercentile(alb[z20 == i], 10) if (z20 == i).any() and np.isfinite(alb[z20 == i]).any() else np.nan for i in g.zid]
g["albedo_p90"] = [np.nanpercentile(alb[z20 == i], 90) if (z20 == i).any() and np.isfinite(alb[z20 == i]).any() else np.nan for i in g.zid]

with rasterio.open(D + "impermeable_10m.tif") as s:
    imp = s.read(1).astype("float32"); z10 = zones(s); T, w, h = s.transform, s.width, s.height
imp[imp == 255] = np.nan
g["frac_impermeable"], c10 = zmean(z10, imp)
g["km2_en_bbox"] = c10 * 100 / 1e6

wcp = os.path.expanduser("~/.cache/claude-tmp/neteo-superficie/wc10.npy")
if os.path.exists(wcp):
    wc = np.load(wcp)
else:
    with rasterio.open("data/sim/fuego-aire/raw/worldcover_stgo.tif") as src, WarpedVRT(src, crs=CRS, transform=T, width=w, height=h) as v:
        wc = v.read(1)
m = (wc > 0) & (z10 > 0)
tot = np.bincount(z10[m], minlength=n + 1).astype(float)
for k, name in WCN.items():
    cnt = np.bincount(z10[m & (wc == k)], minlength=n + 1)
    with np.errstate(invalid="ignore", divide="ignore"):
        g[f"pct_wc_{name}"] = (100 * cnt / tot)[g.zid].round(2)
g = g.drop(columns=[c for c in g.columns if c.startswith("pct_wc_") and g[c].fillna(0).max() == 0])

if os.path.exists(D + "ghsl_built_frac_2020_100m.tif"):
    with rasterio.open(D + "ghsl_built_frac_2020_100m.tif") as s:
        gh = s.read(1); zg = zones(s)
    g["ghsl_frac_construida_2020"], _ = zmean(zg, gh)

for col in ("albedo_medio", "albedo_p10", "albedo_p90", "frac_impermeable", "ghsl_frac_construida_2020"):
    if col in g:
        g[col] = g[col].astype(float).round(4)
g["km2_en_bbox"] = g["km2_en_bbox"].round(2)
g = g.drop(columns=["zid"])
g.to_parquet(D + "superficie_por_comuna.parquet")
gw = g.copy(); gw["geometry"] = gw.simplify(0.0003)
gw.to_file(D + "web/superficie_por_comuna.geojson", driver="GeoJSON")
print(len(g), "comunas")
print(g.drop(columns="geometry").sort_values("albedo_medio")[["cut", "nombre", "frac_comuna_en_bbox", "albedo_medio", "frac_impermeable", "pct_wc_construido", "pct_wc_arboles"]].to_string())
