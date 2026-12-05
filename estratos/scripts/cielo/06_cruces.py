"""Cruces cielo <-> ciudad (base para el informe).

1. Luz artificial dentro de 50/100/200 km de cada gran observatorio, 2014-2024 (raster simVIIRS), y qué comunas aportan.
2. Crecimiento de luz por zona de la norma lumínica (DS 43/2012 -> DS 1/2022): regiones con protección astronómica vs resto.
3. Luz por habitante (SOL/1.000 hab) vs población: dónde se ilumina más de lo que se habita (minería, puertos, agro).
Salidas: data/cielo/cruce_luz_observatorios.parquet (+ web/cruce_luz_observatorios.json),
         data/cielo/cruce_norma_crecimiento.csv, data/cielo/cruce_luz_por_habitante.csv
"""
from pathlib import Path
import json
import numpy as np
import pandas as pd
import geopandas as gpd
import rasterio
from rasterio.features import geometry_mask

ROOT = Path.home() / "proyectos/infra-futuro/data/cielo"
YEARS = list(range(2014, 2025))
MAYORES = ["paranal_vlt", "elt_armazones", "cta_sur", "la_silla", "alma", "rubin", "ctio", "las_campanas", "gmt", "gemini_sur"]

obs = gpd.read_parquet(ROOT / "observatorios.parquet")
obs = obs[obs.id.isin(MAYORES)]
com = gpd.read_parquet(ROOT / "ntl_comunas_2014_2024.parquet")

# ---------- 1. Luz alrededor de observatorios ----------
rows = []
with rasterio.open(ROOT / "ntl_chile_2014_2024.tif") as r:
    st = r.read().astype(np.float32)
    st[st < 7] = 0
    tr, shp = r.transform, (r.height, r.width)
    for _, o in obs.iterrows():
        p = gpd.GeoSeries([o.geometry], crs=4326).to_crs(32719)
        for km in (50, 100, 200):
            buf = p.buffer(km * 1000).to_crs(4326).iloc[0]
            m = geometry_mask([buf], out_shape=shp, transform=tr, invert=True)
            vals = st[:, m].sum(axis=1)
            for y, v in zip(YEARS, vals):
                rows.append((o.id, o.nombre, km, y, float(v)))
luz = pd.DataFrame(rows, columns=["observatorio_id", "nombre", "radio_km", "anio", "sol_dn"])
nat = com[[f"sol_{y}" for y in YEARS]].sum().to_numpy()
luz["sol_relativo_pais"] = luz.apply(lambda x: x.sol_dn / nat[x.anio - 2014], axis=1)
luz.to_parquet(ROOT / "cruce_luz_observatorios.parquet", index=False)
piv = luz[luz.radio_km == 100].pivot(index="observatorio_id", columns="anio", values="sol_dn")
res1 = pd.DataFrame({"sol_100km_2014_15": piv[[2014, 2015]].mean(axis=1), "sol_100km_2023_24": piv[[2023, 2024]].mean(axis=1)})
res1["crec_pct"] = (res1.sol_100km_2023_24 / res1.sol_100km_2014_15 - 1) * 100
res1["crec_nacional_pct"] = ((nat[-2:].mean() / nat[:2].mean()) - 1) * 100
print("\n[1] Luz artificial (DN>=7) a <100 km de cada observatorio\n", res1.round(1).sort_values("crec_pct", ascending=False).to_string())

# distancia de cada comuna (centroide) al gran observatorio más cercano
c_utm = com.to_crs(32719)
o_utm = obs.to_crs(32719)
cent = c_utm.geometry.representative_point()
d = np.array([[pt.distance(og) for og in o_utm.geometry] for pt in cent]) / 1000
com["dist_obs_km"] = d.min(1)
com["obs_cercano"] = o_utm.id.to_numpy()[d.argmin(1)]
cerca = com[com.dist_obs_km <= 150].sort_values("sol_2024", ascending=False)
print("\nComunas a <=150 km de un gran observatorio, por luz 2024:\n",
      cerca[["cut", "comuna", "obs_cercano", "dist_obs_km", "sol_2014", "sol_2024", "crec_pct_2014_2024", "crec_relativo_pais_pct"]].head(12).round(1).to_string())
web = {"meta": {"fuente": "Harmonized NTL simVIIRS (Li et al. 2020, figshare 9828827) + catálogo observatorios",
                "unidad": "suma de DN (0-63) de píxeles >=7 dentro del radio", "nota": "series nacionales con saltos por cambio de procesamiento VIIRS; comparar relativo al país"},
       "series": {f"{o}|{k}": g.set_index("anio").sol_dn.round(0).to_dict()
                  for (o, k), g in luz.groupby(["observatorio_id", "radio_km"])},
       "comunas_cercanas": cerca[["cut", "comuna", "obs_cercano", "dist_obs_km", "sol_2014", "sol_2024", "crec_pct_2014_2024"]].round(1).to_dict("records")}
(ROOT / "web/cruce_luz_observatorios.json").write_text(json.dumps(web, ensure_ascii=False))

# ---------- 2. Norma lumínica vs crecimiento ----------
nor_p = ROOT / "norma/norma_luminica_comunas.parquet"
if nor_p.exists():
    nor = pd.read_parquet(nor_p, columns=["cut", "zona_ds43_2012", "area_astronomica"])
    z = com.merge(nor, on="cut", how="left")
    zona = z.area_astronomica.map({True: "area_astronomica (29 comunas, DS 2/2023 MinCiencia)", False: "resto_pais"})
else:
    z = com.copy()
    zona = np.where(z.cut.str[:2].isin(["02", "03", "04"]), "area_proteccion_astronomica", "resto_pais")
z["zona"] = zona
agg = z.groupby("zona")[[f"sol_{y}" for y in YEARS]].sum()
agg["crec_pct_2014_15_a_2023_24"] = ((agg[["sol_2023", "sol_2024"]].mean(axis=1) / agg[["sol_2014", "sol_2015"]].mean(axis=1)) - 1) * 100
agg["cuota_pais_2014_pct"] = agg.sol_2014 / agg.sol_2014.sum() * 100
agg["cuota_pais_2024_pct"] = agg.sol_2024 / agg.sol_2024.sum() * 100
agg.round(2).to_csv(ROOT / "cruce_norma_crecimiento.csv")
print("\n[2] Crecimiento por zona de norma\n", agg[["sol_2014", "sol_2024", "crec_pct_2014_15_a_2023_24", "cuota_pais_2014_pct", "cuota_pais_2024_pct"]].round(1).to_string())

# ---------- 3. Luz por habitante ----------
h = com[com.poblacion_censo2024 > 0].copy()
h["sol_por_1000hab_2024"] = h.sol_2024 / h.poblacion_censo2024 * 1000
med = h.sol_por_1000hab_2024.median()
h["veces_mediana"] = h.sol_por_1000hab_2024 / med
h = h.sort_values("sol_por_1000hab_2024", ascending=False)
h[["cut", "comuna", "region", "poblacion_censo2024", "sol_2024", "sol_por_1000hab_2024", "veces_mediana", "dist_obs_km", "obs_cercano"]].round(2) \
    .to_csv(ROOT / "cruce_luz_por_habitante.csv", index=False)
print("\n[3] Luz por habitante (mediana nacional %.1f DN/1000 hab)\n" % med,
      h[["cut", "comuna", "poblacion_censo2024", "sol_2024", "sol_por_1000hab_2024", "veces_mediana", "dist_obs_km"]].head(12).round(1).to_string())
com.drop(columns="geometry").to_parquet(ROOT / "ntl_comunas_indicadores_obs.parquet", index=False)
