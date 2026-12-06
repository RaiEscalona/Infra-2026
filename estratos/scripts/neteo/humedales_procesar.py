"""Humedales urbanos declarados (Ley 21.202) -> GeoParquet + GeoJSON web.

Fuente: capa ArcGIS Online "VF Humedales Urbanos Declarados Septiembre 2025" (UdeC/CEDEUS),
compilación de los polígonos oficiales declarados por el MMA (campos MMA_*). El servidor
oficial arcgis.mma.gob.cl (SIMBIO_HUMEDALES/MapServer/1) respondía 503 al descargar.

Uso: uv run --with duckdb,geopandas,shapely,pyarrow scripts/neteo/humedales_procesar.py
(descarga raw si no existe)
"""
import subprocess
from pathlib import Path

import geopandas as gpd
import pandas as pd

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "data/neteo/humedales"
RAW = OUT / "raw/humedales_urbanos_udec_sep2025.geojson"
URL = ("https://services7.arcgis.com/E3jtTJdOystZPWd6/arcgis/rest/services/"
       "VF_Humedales_Urbanos_Declarados_Septiembre_2025/FeatureServer/0/query"
       "?where=1%3D1&outFields=*&outSR=4326&f=geojson")

if not RAW.exists():
    RAW.parent.mkdir(parents=True, exist_ok=True)
    subprocess.run(["curl", "-s", "--max-time", "110", URL, "-o", str(RAW)], check=True)

g = gpd.read_file(RAW).to_crs(4326)
g["geometry"] = g.geometry.force_2d().make_valid()

def fecha(col):
    return pd.to_datetime(g[col], unit="ms", errors="coerce").dt.date

def limpia(s):
    return s.astype("string").str.replace(r"\s+", " ", regex=True).str.strip()

hum = gpd.GeoDataFrame({
    "id": limpia(g["Cod_Hu"]).replace("", pd.NA),
    "nombre": limpia(g["Nombre"]),
    "nombre_mma": limpia(g["MMA_Nombre"]),
    "comuna": limpia(g["Comuna"]),
    "region": limpia(g["Región"]),
    "fecha_declaracion": fecha("MMA_Fecha"),          # fecha resolución de declaración MMA
    "anio_declaracion": g["Año_0"].astype("Int64"),
    "fecha_estado": fecha("MMA_Fecha_"),              # fecha del último estado (p. ej. tras fallo judicial)
    "tipo_declaracion": limpia(g["MMA_Declar"]),      # Reconocido / Reconocido - Judicializado
    "origen_solicitud": limpia(g["MMA_Tipo_P"]),      # Municipal / De oficio
    "estado_vigencia": limpia(g["MMA_Esta_1"]),       # Vigente / Anulada / Anulada parcialmente
    "tribunal": limpia(g["Tribunal"]),
    "superficie_ha_declarada": g["MMA_Superf"].round(3),
    "superficie_ha_vigente": g["MMA_Supe_1"].round(3),
}, geometry=g.geometry, crs=4326)
hum["superficie_ha"] = (hum.to_crs(32719).area / 1e4).round(3)  # área del polígono publicado

# CUT: comuna con mayor intersección; cuts = todas las que toca (>1% del humedal)
com = gpd.read_parquet(ROOT / "data/base/limites_comunas.parquet")[["cut", "nombre", "geometry"]].to_crs(32719)
h = hum[["geometry"]].to_crs(32719).reset_index(names="i")
h["a_tot"] = h.area
x = gpd.overlay(h, com, how="intersection", keep_geom_type=True)
x["frac"] = x.area / x["a_tot"]
x = x[x["frac"] > 0.01].sort_values(["i", "frac"], ascending=[True, False])
hum["cut"] = x.groupby("i")["cut"].first().reindex(hum.index)
hum["comuna_ine"] = x.groupby("i")["nombre"].first().reindex(hum.index)
hum["cuts"] = x.groupby("i")["cut"].agg(lambda s: ",".join(s)).reindex(hum.index)
hum["en_rm"] = hum["cut"].str.startswith("13")
hum["fuente"] = "MMA (declaraciones Ley 21.202) vía compilación UdeC-CEDEUS sep-2025"

hum = hum.sort_values(["cut", "nombre"]).reset_index(drop=True)
hum.to_parquet(OUT / "humedales_urbanos.parquet", index=False)

web = hum.copy()
web["geometry"] = web.to_crs(32719).simplify(5).to_crs(4326).make_valid()
for c in ["fecha_declaracion", "fecha_estado"]:
    web[c] = web[c].astype("string")
(OUT / "web").mkdir(exist_ok=True)
web.to_file(OUT / "web/humedales_urbanos.geojson", driver="GeoJSON", COORDINATE_PRECISION=6)

print(len(hum), "humedales;", int(hum.en_rm.sum()), "en RM; sin cut:", int(hum.cut.isna().sum()))
print(hum[hum.en_rm][["nombre", "cut", "comuna_ine", "cuts", "fecha_declaracion", "superficie_ha", "estado_vigencia"]].to_string())
