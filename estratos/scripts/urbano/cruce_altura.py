"""Cruce demostrativo: permisos de edificación RM 2010-2018 (pisos) vs altura máxima normativa (OCUC/ECO ~2010).
Altura estimada del permiso = pisos * 2.6 m. Salida: data/urbano/cruce_permisos_vs_altura_normativa.parquet"""
import geopandas as gpd, pandas as pd
from pathlib import Path
O = Path(__file__).resolve().parents[2] / "data/urbano"
p = gpd.read_parquet(O / "permisos_edificacion_2010_2018_rm.parquet")
n = gpd.read_parquet(O / "normativa_ams_densidad_altura.parquet")[["cod_prc", "altura_max_m", "densidad_max_hab_ha", "coef_constructibilidad_viv", "geometry"]]
n = n[n.altura_max_m > 0]
j = gpd.sjoin(p[p.pisos > 0], n, predicate="within", how="inner")
j = j[~j.index.duplicated()]
j["altura_est_m"] = j.pisos * 2.6
j["excede"] = j.altura_est_m > j.altura_max_m + 1
j.drop(columns=["index_right"]).to_parquet(O / "cruce_permisos_vs_altura_normativa.parquet", index=False)
print("permisos con zona normada:", len(j), "| exceden altura (posible altura libre/conjunto armónico/norma desactualizada):", int(j.excede.sum()), f"({j.excede.mean():.1%})")
print(j.groupby("comuna_cut").agg(n=("excede", "size"), pct_excede=("excede", "mean"), pisos_max=("pisos", "max")).sort_values("n", ascending=False).head(10).round(2))
