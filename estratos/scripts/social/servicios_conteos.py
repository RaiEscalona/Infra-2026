"""Conteos de servicios por comuna (cut) -> data/social/servicios/conteos_por_comuna.parquet
Fuentes: mineduc_establecimientos (ESTADO_ESTAB=1), deis_establecimientos_salud (vigentes),
osm_rm_servicios_publicos (solo RM), overture_places_chile (confidence>=0.5, si existe).
uv run --with geopandas,pyarrow,pandas scripts/social/servicios_conteos.py
"""
import pathlib
import pandas as pd, geopandas as gpd

ROOT = pathlib.Path(__file__).resolve().parents[2]
S = ROOT / "data/social/servicios"
ref = pd.read_csv(ROOT / "data/social/ref/comunas_cut.csv", dtype=str)[["cut", "comuna", "cut_region", "poblacion_censo2024"]]
out = ref.copy()

def add(series, name):
    global out
    out = out.merge(series.rename(name).reset_index(), on="cut", how="left")

ed = pd.read_parquet(S / "mineduc_establecimientos.parquet", columns=["cut", "estado_cod", "matricula_total", "cod_depe2"])
ed = ed[ed.estado_cod == 1]
add(ed.groupby("cut").size(), "n_colegios")
add(ed[ed.cod_depe2.isin([1, 5])].groupby("cut").size(), "n_colegios_publicos")
add(ed.groupby("cut").matricula_total.sum(), "n_matricula")

sa = pd.read_parquet(S / "deis_establecimientos_salud.parquet", columns=["cut", "vigente", "es_aps", "nivel_atencion", "tipo"])
sa = sa[sa.vigente]
add(sa.groupby("cut").size(), "n_salud")
add(sa[sa.es_aps].groupby("cut").size(), "n_aps")
add(sa[sa.tipo.eq("Hospital")].groupby("cut").size(), "n_hospitales")

osm = pd.read_parquet(S / "osm_rm_servicios_publicos.parquet", columns=["cut", "grupo"])
for grp, col in [("seguridad", "n_policia_osm"), ("bomberos", "n_bomberos_osm"), ("biblioteca", "n_bibliotecas_osm"), ("feria_mercado", "n_ferias_osm")]:
    add(osm[osm.grupo == grp].groupby("cut").size(), col)

ov_path = S / "overture_places_chile.parquet"
if ov_path.exists():
    ov = pd.read_parquet(ov_path, columns=["cut", "grupo", "confidence"])
    ov = ov[ov.confidence >= 0.5]
    pv = ov.pivot_table(index="cut", columns="grupo", aggfunc="size", fill_value=0)
    pv.columns = [f"n_{c}_ov" for c in pv.columns]
    out = out.merge(pv.reset_index(), on="cut", how="left")

num = [c for c in out.columns if c.startswith("n_")]
out[num] = out[num].fillna(0).astype("int64")
# columnas OSM solo válidas en RM
for c in [c for c in num if c.endswith("_osm")]:
    out.loc[out.cut_region != "13", c] = pd.NA
out["poblacion_censo2024"] = pd.to_numeric(out["poblacion_censo2024"])
out["colegios_x10k"] = (out.n_colegios / out.poblacion_censo2024 * 1e4).round(2)
out["salud_x10k"] = (out.n_salud / out.poblacion_censo2024 * 1e4).round(2)
out.to_parquet(S / "conteos_por_comuna.parquet", index=False)
print(out.shape); print(out[num].sum().to_dict())
