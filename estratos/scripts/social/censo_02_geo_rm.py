"""Censo 2024 con geometría para la Región Metropolitana: zonas censales/localidades y manzanas.

La cartografía GeoParquet del INE ya trae los conteos de la base agregada en cada polígono. Se lee el zip de la RM
que baja la categoría base (data/base/raw/censo/R13.zip, extraído a data/social/raw/censo2024/carto_R13/).
EPSG:4674 (SIRGAS-Chile) se declara como 4326: la diferencia es submétrica.

Salidas:
  data/social/censo/censo2024_zonas_rm.parquet      GeoParquet: zonas urbanas (1.865) + localidades rurales (444)
  data/social/censo/censo2024_manzanas_rm.parquet   GeoParquet: 66.873 manzanas/entidades con todos los conteos
  data/social/web/censo2024_zonas_rm.geojson        zonas+localidades con indicadores derivados
  data/social/web/censo2024_manzanas_rm.geojson     manzanas, pocas columnas, geometría simplificada
Valores suprimidos por el INE vienen como NULL o negativos y se dejan NULL.

Uso: uv run --with duckdb,geopandas,pyarrow,pandas python -I scripts/social/censo_02_geo_rm.py
"""
from pathlib import Path

import geopandas as gpd
import numpy as np
import pandas as pd

R = Path(__file__).resolve().parents[2] / "data/social"
C = R / "raw/censo2024/carto_R13"
(R / "censo").mkdir(exist_ok=True)
(R / "web").mkdir(exist_ok=True)


def leer(nombre):
    g = gpd.read_parquet(next(C.glob(f"*_{nombre}.parquet")))
    g = g.set_crs(4326, allow_override=True)
    num = [c for c in g.columns if c.startswith("n_") or c.startswith("prom_")]
    g[num] = g[num].where(g[num] >= 0)  # negativos = suprimido/no aplica
    g["cut"] = g["CUT"].astype(int).astype(str).str.zfill(5)
    return g


def derivados(g):
    d = lambda a, b: (100 * a / b.replace(0, np.nan)).round(2)
    g["pct_60_mas"] = d(g.n_edad_60_mas, g.n_per)
    g["pct_0_13"] = d(g.n_edad_0_5 + g.n_edad_6_13, g.n_per)
    g["pct_inmigrantes"] = d(g.n_inmigrantes, g.n_per)
    g["pct_terciaria_18mas"] = d(g.n_cine_terciaria_maestria_doctorado, g.n_per - g.n_edad_0_5 - g.n_edad_6_13 - g.n_edad_14_17)
    g["tasa_desocupacion"] = d(g.n_desocupado, g.n_ocupado + g.n_desocupado)
    g["pct_ocupados_transporte_publico"] = d(g.n_transporte_publico, g.n_ocupado)
    g["pct_hogares_internet"] = d(g.n_internet, g.n_hog)
    g["pct_hogares_arriendo"] = d(g.n_tenencia_arrendada_contrato + g.n_tenencia_arrendada_sin_contrato, g.n_hog)
    g["pct_viv_departamento"] = d(g.n_tipo_viv_depto, g.n_vp_ocupada)
    g["pct_viv_hacinadas"] = d(g.n_viv_hacinadas, g.n_vp_ocupada)
    g["personas_por_hogar"] = (g.n_per / g.n_hog.replace(0, np.nan)).round(2)
    return g


zon = leer("Zonal")
zon["tipo"] = "zona_urbana"
zon["id_zona"] = zon["ID_ZONA"].astype("Int64").astype(str)
loc = leer("Localidades")
loc["tipo"] = "localidad_rural"
loc["id_zona"] = "L" + loc["ID_LOCALIDAD"].astype("Int64").astype(str)
zonas = derivados(pd.concat([zon, loc], ignore_index=True))
zonas = gpd.GeoDataFrame(zonas, geometry="SHAPE", crs=4326).rename_geometry("geometry")
zonas["area_km2"] = (zonas.to_crs(32719).area / 1e6).round(4)
zonas["densidad_hab_km2"] = (zonas.n_per / zonas.area_km2.replace(0, np.nan)).round(1)
zonas = zonas.drop(columns=[c for c in ("SHAPE_bbox", "OBJECTID") if c in zonas.columns])
zonas.to_parquet(R / "censo/censo2024_zonas_rm.parquet")
web_cols = ["cut", "COMUNA", "tipo", "id_zona", "DISTRITO", "LOCALIDAD", "n_per", "n_hog", "n_vp", "prom_edad", "prom_escolaridad18",
            "area_km2", "densidad_hab_km2", "pct_60_mas", "pct_0_13", "pct_inmigrantes", "pct_terciaria_18mas", "tasa_desocupacion",
            "pct_ocupados_transporte_publico", "pct_hogares_internet", "pct_hogares_arriendo", "pct_viv_departamento",
            "pct_viv_hacinadas", "personas_por_hogar", "geometry"]
zw = zonas[[c for c in web_cols if c in zonas.columns]].copy()
zw["geometry"] = zw.geometry.simplify(0.00005, preserve_topology=True)
zw.to_file(R / "web/censo2024_zonas_rm.geojson", driver="GeoJSON", COORDINATE_PRECISION=6)

mz = leer("Manzanas")
mz = gpd.GeoDataFrame(mz, geometry="SHAPE", crs=4326).rename_geometry("geometry")
mz["manzent"] = mz["MANZENT"].astype("Int64").astype(str)
mz = derivados(mz.drop(columns=[c for c in ("SHAPE_bbox", "OBJECTID") if c in mz.columns]))
mz.to_parquet(R / "censo/censo2024_manzanas_rm.parquet")
mw = mz[["cut", "manzent", "id_zona_num" if False else "ID_ZONA", "TIPO_MZ", "n_per", "n_hog", "n_vp", "prom_edad",
         "pct_60_mas", "pct_viv_hacinadas", "pct_viv_departamento", "geometry"]].rename(columns={"ID_ZONA": "id_zona"})
mw = mw[mw.n_per.fillna(0) > 0].copy()
mw["id_zona"] = mw["id_zona"].astype("Int64").astype(str)
mw["geometry"] = mw.geometry.simplify(0.00002, preserve_topology=True)
mw.to_file(R / "web/censo2024_manzanas_rm.geojson", driver="GeoJSON", COORDINATE_PRECISION=6)

for f in ("censo/censo2024_zonas_rm.parquet", "censo/censo2024_manzanas_rm.parquet", "web/censo2024_zonas_rm.geojson", "web/censo2024_manzanas_rm.geojson"):
    print(f, round((R / f).stat().st_size / 1e6, 1), "MB")
print("zonas", len(zonas), "pob", int(zonas.n_per.sum()), "| manzanas", len(mz), "pob", int(mz.n_per.sum()), "web mz", len(mw))
