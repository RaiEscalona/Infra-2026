"""Directorio Oficial de Establecimientos Educacionales 2026 (MINEDUC) -> GeoParquet + GeoJSON.
Descarga: https://datosabiertos.mineduc.cl/wp-content/uploads/2026/12/Directorio-EE-oficial-2026.rar
  (bsdtar -xf ... -C data/social/raw/servicios/mineduc/x)
uv run --with duckdb,geopandas,pyarrow,pandas scripts/social/servicios_mineduc.py
"""
import pathlib, glob
import pandas as pd, geopandas as gpd

ROOT = pathlib.Path(__file__).resolve().parents[2]
RAW = ROOT / "data/social/raw/servicios/mineduc/x"
REF = ROOT / "data/social/ref/comunas_cut.csv"
csv = sorted(glob.glob(str(RAW / "*Directorio_Oficial_EE_2026*.csv")))[0]

df = pd.read_csv(csv, sep=";", encoding="utf-8-sig", dtype=str)
df.columns = [c.strip() for c in df.columns]
for c in ["LATITUD", "LONGITUD"]:
    df[c] = pd.to_numeric(df[c].str.strip().str.replace(",", ".", regex=False), errors="coerce")
num = ["RBD", "COD_DEPE", "COD_DEPE2", "RURAL_RBD", "MAT_TOTAL", "MATRICULA", "ESTADO_ESTAB", "COD_REG_RBD"]
for c in num:
    df[c] = pd.to_numeric(df[c].str.strip(), errors="coerce")

ref = pd.read_csv(REF, dtype=str)
df["cut"] = df["COD_COM_RBD"].str.strip().str.zfill(5)
n_tot = len(df)
match = df["cut"].isin(ref["cut"])
print(f"filas={n_tot} cut_match={match.sum()} ({match.mean():.4%})")
print("no match:", df.loc[~match, ["COD_COM_RBD", "NOM_COM_RBD"]].drop_duplicates().to_dict("records"))

DEP2 = {1: "Municipal", 2: "Particular Subvencionado", 3: "Particular Pagado",
        4: "Corp. Administración Delegada", 5: "Servicio Local de Educación"}
EST = {1: "Funcionando", 2: "En receso", 3: "Cerrado", 4: "Autorizado sin matrícula"}
out = pd.DataFrame({
    "rbd": df["RBD"].astype("Int64"), "dgv_rbd": df["DGV_RBD"].str.strip(),
    "nombre": df["NOM_RBD"].str.strip(), "cut": df["cut"],
    "comuna": df["NOM_COM_RBD"].str.strip(), "cod_region": df["COD_REG_RBD"].astype("Int64"),
    "cod_depe2": df["COD_DEPE2"].astype("Int64"), "dependencia": df["COD_DEPE2"].map(DEP2),
    "rural": df["RURAL_RBD"].astype("Int64"), "slep": df["NOMBRE_SLEP"].str.strip().replace("", None),
    "matricula_total": df["MAT_TOTAL"].astype("Int64"), "con_matricula": df["MATRICULA"].astype("Int64"),
    "estado_cod": df["ESTADO_ESTAB"].astype("Int64"), "estado": df["ESTADO_ESTAB"].map(EST),
    "pago_mensual": df["PAGO_MENSUAL"].str.strip(),
    "lat": df["LATITUD"], "lon": df["LONGITUD"],
})
# Coordenadas válidas dentro del bbox de Chile (incluye islas: lon hasta -110)
ok = out["lat"].between(-56, -17.4) & out["lon"].between(-110, -66)
print(f"con coordenadas válidas: {ok.sum()} de {len(out)}")
g = gpd.GeoDataFrame(out[ok].copy(), geometry=gpd.points_from_xy(out.loc[ok, "lon"], out.loc[ok, "lat"]), crs="EPSG:4326")
g.to_parquet(ROOT / "data/social/servicios/mineduc_establecimientos.parquet", index=False)
print("funcionando:", (g["estado_cod"] == 1).sum())
web = g[g["estado_cod"] == 1][["rbd", "nombre", "cut", "comuna", "dependencia", "rural", "matricula_total", "geometry"]]
web.to_file(ROOT / "data/social/web/mineduc_establecimientos.geojson", driver="GeoJSON", COORDINATE_PRECISION=5)
