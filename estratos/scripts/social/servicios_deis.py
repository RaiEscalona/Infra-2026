"""Establecimientos de salud (DEIS/MINSAL, datos.gob.cl 'establecimientos-de-salud-vigentes', corte 2026-12-01).
Descarga (timeout 120 curl -sSL -O):
 https://datos.gob.cl/dataset/3bf4cf7c-f638-4735-9a01-f65faae4beca/resource/2c44d782-3365-44e3-aefb-2c8b8363a1bc/download/establecimientos_20261201.csv
 -> data/social/raw/servicios/deis/
uv run --with duckdb,geopandas,pyarrow,pandas scripts/social/servicios_deis.py
"""
import pathlib, glob
import pandas as pd, geopandas as gpd

ROOT = pathlib.Path(__file__).resolve().parents[2]
csv = sorted(glob.glob(str(ROOT / "data/social/raw/servicios/deis/establecimientos_*.csv")))[-1]
ref = pd.read_csv(ROOT / "data/social/ref/comunas_cut.csv", dtype=str)
d = pd.read_csv(csv, sep=";", dtype=str)
import unicodedata
def norm(x):
    return "".join(ch for ch in unicodedata.normalize("NFKD", str(x).lower().strip()) if not unicodedata.combining(ch))
d["cut"] = d["ComunaCodigo"].str.strip().str.split(".").str[0].str.zfill(5)
by_name = dict(zip(ref["comuna"].map(norm), ref["cut"]))
falta = ~d["cut"].isin(ref["cut"])  # sin código: respaldo por nombre normalizado
d.loc[falta, "cut"] = d.loc[falta, "ComunaGlosa"].map(norm).map(by_name)
print("cut asignado por nombre:", falta.sum())
m = d["cut"].isin(ref["cut"])
print(f"filas={len(d)} cut_match={m.sum()} ({m.mean():.4%})")
print("no match:", d.loc[~m, ["ComunaCodigo", "ComunaGlosa"]].drop_duplicates().to_dict("records"))
for c in ["Latitud", "Longitud"]:
    d[c] = pd.to_numeric(d[c].str.replace(",", ".", regex=False), errors="coerce")

APS = {"Posta de Salud Rural (PSR)", "Centro de Salud Familiar (CESFAM)",
       "Centro Comunitario de Salud Familiar (CECOSF)", "Servicio de Atención Primaria de Urgencia (SAPU)",
       "Servicio de Atención Primaria de Urgencia de Alta Resolutividad (SAR)", "Servicio de Urgencia Rural (SUR)",
       "Consultorio General Rural (CGR)", "Consultorio General Urbano (CGU)"}
vig = d["EstadoFuncionamiento"].str.lower().str.startswith("vigente")
out = pd.DataFrame({
    "codigo": d["EstablecimientoCodigo"].str.strip(), "codigo_antiguo": d["EstablecimientoCodigoAntiguo"].str.strip(),
    "nombre": d["EstablecimientoGlosa"].str.strip(), "cut": d["cut"], "comuna": d["ComunaGlosa"].str.strip(),
    "region_cod": d["RegionCodigo"].str.strip(), "servicio_salud": d["SeremiSaludGlosa_ServicioDeSaludGlosa"].str.strip(),
    "tipo": d["TipoEstablecimientoGlosa"].str.replace(r"\s+", " ", regex=True).str.strip(),
    "nivel_atencion": d["NivelAtencionEstabglosa"].str.strip(),
    "nivel_complejidad": d["NivelComplejidadEstabGlosa"].str.strip(),
    "dependencia": d["DependenciaAdministrativa"].str.strip(), "sistema": d["TipoSistemaSaludGlosa"].str.strip(),
    "ambito": d["AmbitoFuncionamiento"].str.strip(), "tipo_atencion": d["TipoAtencionEstabGlosa"].str.strip(),
    "urgencia": d["TieneServicioUrgencia"].str.strip(), "tipo_urgencia": d["TipoUrgencia"].str.strip(),
    "estado": d["EstadoFuncionamiento"].str.strip(), "vigente": vig,
    "es_aps": d["TipoEstablecimientoGlosa"].isin(APS) & d["NivelAtencionEstabglosa"].eq("Primer Nivel"),
    "fecha_cierre": d["FechaCierre"].str.strip(),
    "lat": d["Latitud"], "lon": d["Longitud"],
})
ok = out["lat"].between(-56, -17.4) & out["lon"].between(-110, -66)
print(f"con coordenadas válidas: {ok.sum()} de {len(out)}; vigentes con coord: {(ok & vig).sum()} de {vig.sum()}; aps vigentes={(out.es_aps & vig).sum()}")
g = gpd.GeoDataFrame(out[ok].copy(), geometry=gpd.points_from_xy(out.loc[ok, "lon"], out.loc[ok, "lat"]), crs="EPSG:4326")
g.to_parquet(ROOT / "data/social/servicios/deis_establecimientos_salud.parquet", index=False)
g[g["vigente"]][["codigo", "nombre", "cut", "comuna", "tipo", "nivel_atencion", "dependencia", "sistema", "es_aps", "urgencia", "geometry"]] \
    .to_file(ROOT / "data/social/web/deis_establecimientos_salud.geojson", driver="GeoJSON", COORDINATE_PRECISION=5)
