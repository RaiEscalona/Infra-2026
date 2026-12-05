"""Cruces por comuna: satélite (LST, NDVI, construido) × verde OSM/SINIM × pobreza (CASEN SAE 2024) × MP2.5 × riesgos.
Solo comunas con >=75 % de su superficie dentro del bbox analizado (urbanas del Gran Santiago).
Salida: data/ambiente/cruces_por_comuna.parquet (+ web GeoJSON) e impresión de correlaciones de Spearman.
Uso: uv run --with geopandas,pyarrow,pandas,scipy scripts/ambiente/cruces.py
"""
import os
import geopandas as gpd, pandas as pd
from scipy.stats import spearmanr

D = "data/ambiente/"
sat = gpd.read_parquet(D + "sat_por_comuna.parquet")
g = sat[sat.frac_comuna_en_bbox >= 0.75].copy()
va = pd.read_parquet(D + "verde_aire_por_comuna.parquet")
va = va[[c for c in va.columns if c not in ("geometry", "comuna")]]
g = g.merge(va, on="cut", how="left", suffixes=("", "_va"))
ri = pd.read_parquet(D + "riesgos_por_comuna.parquet")
ri = ri[[c for c in ri.columns if c not in ("geometry", "comuna", "region", "cod_region", "provincia")]]
g = g.merge(ri, on="cut", how="left", suffixes=("", "_ri"))
soc = pd.read_parquet("data/social/indicadores/indicadores_comunales.parquet")[
    ["cut", "pobreza_ingresos_2024_pct", "pobreza_multidimensional_2024_pct", "m2_areas_verdes_por_hab_2024",
     "ingresos_propios_permanentes_per_capita_2024_mclp"]]
g = g.merge(soc, on="cut", how="left")
g["pobreza_ingresos_2024_pct"] = g["pobreza_ingresos_2024_pct"] * (100 if g["pobreza_ingresos_2024_pct"].max() <= 1 else 1)
g.to_parquet(D + "cruces_por_comuna.parquet")
p = D + "web/cruces_por_comuna.geojson"
if os.path.exists(p):
    os.remove(p)
w = g.copy(); w["geometry"] = w.geometry.simplify(0.0003)
w.select_dtypes(exclude=["datetime", "datetimetz"]).to_file(p, driver="GeoJSON", COORDINATE_PRECISION=5)

pairs = [("lst_verano_c", "pobreza_ingresos_2024_pct"), ("lst_verano_c", "ingresos_propios_permanentes_per_capita_2024_mclp"),
         ("ndvi_medio", "pobreza_ingresos_2024_pct"), ("lst_verano_c", "ndvi_medio"), ("lst_verano_c", "m2_verde_hab"),
         ("m2_verde_hab", "pobreza_ingresos_2024_pct"), ("m2_areas_verdes_por_hab_2024", "m2_verde_hab"),
         ("mp25_promedio_anual", "pobreza_ingresos_2024_pct"), ("pct_nuevo_construido_2017_2025", "pobreza_ingresos_2024_pct"),
         ("lst_verano_c", "tmax_media_verano")]
print("n comunas:", len(g))
for a, b in pairs:
    if a in g and b in g:
        s = g[[a, b]].dropna()
        r, pv = spearmanr(s[a], s[b])
        print(f"{a:35s} vs {b:45s} rho={r:+.2f} p={pv:.3g} n={len(s)}")
cols = [c for c in ["comuna", "lst_verano_c", "ndvi_medio", "pct_verde_ndvi03", "m2_verde_hab", "pobreza_ingresos_2024_pct",
                    "mp25_promedio_anual", "pct_nuevo_construido_2017_2025"] if c in g]
print(g[cols].sort_values("lst_verano_c", ascending=False).round(2).to_string())
