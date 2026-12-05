"""Tabla maestra social por comuna (CUT): une todos los indicadores de data/social a la geometría comunal.

Geometría: DPA BCN derivada (fcortes/Chile-GeoJSON nacional simplificado + caracena/chile-geojson para la RM),
copiada en data/social/raw/dpa/. Si data/base publica una capa oficial de comunas, reemplazar aquí.

Entradas opcionales (se unen si existen, todas con columna `cut`):
  data/social/censo/censo2024_comunas.parquet          (prefijo censo_)
  data/social/whatif_agentes_por_comuna.parquet        (prefijo whatif_)
  data/social/indicadores/indicadores_comunales.parquet
  data/social/electoral/electoral_comunas.parquet
  data/social/servicios/conteos_por_comuna.parquet
Salidas:
  data/social/comunas.parquet       GeoParquet EPSG:4326, una fila por CUT (346)
  data/social/web/comunas.geojson   versión liviana (geometría simplificada, columnas seleccionadas + todas numéricas redondeadas)

Uso: uv run --with duckdb,geopandas,pyarrow,pandas python -I scripts/social/tabla_maestra_comunas.py
"""
from pathlib import Path

import geopandas as gpd
import pandas as pd

R = Path(__file__).resolve().parents[2] / "data/social"


def geometria():
    def norm(g):
        g = g.copy()
        g["cut"] = g["cod_comuna"].astype(int).astype(str).str.zfill(5)
        return g[["cut", "geometry"]].to_crs(4326)
    nac = norm(gpd.read_file(R / "raw/dpa/fcortes_comunas.geojson"))
    ine = list((R / "raw/censo2024/carto_R13").glob("*_Comunal.parquet"))
    if ine:  # RM con la cartografía oficial del Censo 2024 (EPSG:4674 ~ 4326)
        rm = gpd.read_parquet(ine[0]).set_crs(4326, allow_override=True).rename_geometry("geometry")
        rm["cut"] = rm["CUT"].astype(int).astype(str).str.zfill(5)
        rm = rm[["cut", "geometry"]]
    else:
        rm = norm(gpd.read_file(R / "raw/dpa/caracena_13.geojson"))
    g = pd.concat([nac[~nac.cut.str.startswith("13")], rm], ignore_index=True)
    g["geometry"] = g.geometry.make_valid()
    return gpd.GeoDataFrame(g.dissolve(by="cut").reset_index(), crs=4326)


ref = pd.read_csv(R / "ref/comunas_cut.csv", dtype=str)[["cut", "comuna", "cut_provincia", "provincia", "cut_region", "region"]]
df = ref.copy()
fuentes = [
    ("censo/censo2024_comunas.parquet", "censo_", None),
    ("whatif_agentes_por_comuna.parquet", "whatif_", ["comuna", "cut_region", "region"]),
    ("indicadores/indicadores_comunales.parquet", "", None),
    ("electoral/electoral_comunas.parquet", "", None),
    ("servicios/conteos_por_comuna.parquet", "", None),
]
usadas = []
for ruta, prefijo, quitar in fuentes:
    p = R / ruta
    if not p.exists():
        print("falta", ruta)
        continue
    t = pd.read_parquet(p)
    if "geometry" in t.columns:
        t = t.drop(columns="geometry")
    t["cut"] = t["cut"].astype(str).str.zfill(5)
    t = t.drop(columns=[c for c in (quitar or []) if c in t.columns])
    # No repetir columnas descriptivas que ya están en la referencia.
    t = t.drop(columns=[c for c in t.columns if c != "cut" and (c in df.columns or c in ref.columns)])
    if prefijo:
        t = t.rename(columns={c: prefijo + c for c in t.columns if c != "cut"})
    t = t.drop_duplicates("cut")
    df = df.merge(t, on="cut", how="left")
    usadas.append((ruta, t.shape[1] - 1, int(t.cut.isin(ref.cut).sum())))

# Densidad con área geodésica aproximada (UTM 19S).
g = geometria()
g["area_km2"] = (g.to_crs(32719).area / 1e6).round(2)
gdf = gpd.GeoDataFrame(df.merge(g, on="cut", how="left"), geometry="geometry", crs=4326)
if "censo_n_per" in gdf:
    gdf["censo_densidad_hab_km2"] = (gdf["censo_n_per"] / gdf["area_km2"]).round(1)
gdf.to_parquet(R / "comunas.parquet")

web = gdf.copy()
web["geometry"] = web.geometry.simplify(0.002, preserve_topology=True)
num = web.select_dtypes("number").columns
web[num] = web[num].round(2)
# Para la web se dejan fuera los conteos crudos del censo (n_*) salvo los principales: los porcentajes los resumen.
mantener_n = {"censo_n_per", "censo_n_hog", "censo_n_vp", "censo_n_viv_hacinadas", "censo_n_deficit_cuantitativo", "censo_n_inmigrantes"}
web = web[[c for c in web.columns if not (c.startswith("censo_n_") and c not in mantener_n)]]
(R / "web").mkdir(exist_ok=True)
web.to_file(R / "web/comunas.geojson", driver="GeoJSON")
print("fuentes:", usadas)
print(gdf.shape, "sin geometría:", int(gdf.geometry.isna().sum()), "| web cols:", web.shape[1], "|", round((R / "web/comunas.geojson").stat().st_size / 1e6, 2), "MB")
