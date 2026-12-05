"""Cruces tierra <-> ciudad para data/territorio.

Uso: uv run --with geopandas,pyogrio,pyarrow,shapely scripts/territorio/cruces.py [relaves|suelo_urbano|agua]
 1. relaves: distancia de cada depósito de relaves a escuelas (MINEDUC) y población (manzanas Censo 2024 si cubren).
 2. suelo_urbano: suelo clase I-III (CIREN) convertido a Asentamientos 2001->2019 (CONAF) por comuna, RM y Valparaíso.
 3. agua: tabla hídrica por comuna (decretos de escasez, red DGA, APR, riego censal, derechos concedidos si existen).
Proyección métrica: EPSG:32719 (UTM 19S; error de escala <1% en Chile continental entre 66° y 76° O).
"""
import json
import sys
from pathlib import Path

import geopandas as gpd
import pandas as pd

ROOT = Path(__file__).resolve().parents[2]
T = ROOT / "data/territorio"
WEB = T / "web"
M = 32719


def relaves():
    r = gpd.read_parquet(T / "relaves.parquet").to_crs(M)
    e = gpd.read_parquet(ROOT / "data/social/servicios/mineduc_establecimientos.parquet")
    e = e[e.geometry.notna() & (e.get("con_matricula", 1) == 1)].to_crs(M)
    out = r[["id_relave", "instalacion", "faena", "estado", "recurso", "ton_autorizado", "comuna", "cut", "geometry"]].copy()
    for km in (1, 2, 5):
        j = gpd.sjoin(e[["rbd", "matricula_total", "geometry"]], gpd.GeoDataFrame(out[["id_relave"]], geometry=out.buffer(km * 1000), crs=M),
                      predicate="within")
        a = j.groupby("id_relave").agg(n=("rbd", "nunique"), mat=("matricula_total", "sum"))
        out[f"escuelas_{km}km"] = out["id_relave"].map(a["n"]).fillna(0).astype(int)
        out[f"matricula_{km}km"] = out["id_relave"].map(a["mat"]).fillna(0).astype(int)
    nn = gpd.sjoin_nearest(out[["id_relave", "geometry"]], e[["rbd", "nombre", "geometry"]], distance_col="dist_m")
    nn = nn[~nn.index.duplicated()]
    out["escuela_mas_cercana"] = nn["nombre"]
    out["dist_escuela_m"] = nn["dist_m"].round(0)
    # población: manzanas Censo 2024 (data/base) -> centroides
    mz_p = ROOT / "data/base/manzanas_censo2024.parquet"
    if mz_p.exists():
        mz = gpd.read_parquet(mz_p, columns=["manzent_str", "n_per", "geometry"])
        mz = gpd.GeoDataFrame(mz[["n_per"]], geometry=mz.to_crs(M).geometry.centroid, crs=M)
        for km in (2, 5):
            j = gpd.sjoin(mz, gpd.GeoDataFrame(out[["id_relave"]], geometry=out.buffer(km * 1000), crs=M), predicate="within")
            out[f"poblacion_manzanas_{km}km"] = out["id_relave"].map(j.groupby("id_relave")["n_per"].sum()).fillna(0).astype(int)
    out = out.to_crs(4326)
    out.to_parquet(T / "cruce_relaves_escuelas.parquet", index=False)
    out.to_file(WEB / "cruce_relaves_escuelas.geojson", driver="GeoJSON", engine="pyogrio", COORDINATE_PRECISION=5)
    # resumen
    s = {
        "relaves_total": int(len(out)),
        "relaves_con_escuela_a_1km": int((out.escuelas_1km > 0).sum()),
        "relaves_con_escuela_a_2km": int((out.escuelas_2km > 0).sum()),
        "relaves_con_escuela_a_5km": int((out.escuelas_5km > 0).sum()),
        "escuelas_distintas_a_2km": int(gpd.sjoin(e, gpd.GeoDataFrame(geometry=r.buffer(2000), crs=M), predicate="within").rbd.nunique()),
        "matricula_escuelas_a_2km": int(gpd.sjoin(e, gpd.GeoDataFrame(geometry=r.buffer(2000), crs=M), predicate="within")
                                       .drop_duplicates("rbd").matricula_total.sum()),
        "escuelas_distintas_a_5km": int(gpd.sjoin(e, gpd.GeoDataFrame(geometry=r.buffer(5000), crs=M), predicate="within").rbd.nunique()),
        "por_estado_escuela_2km": out[out.escuelas_2km > 0].estado.value_counts().to_dict(),
        # escuelas distintas a <2 km de algún relave, agrupadas por la comuna de la escuela (sin doble conteo)
        "top_comunas_escuelas_2km": gpd.sjoin(e, gpd.GeoDataFrame(geometry=r.buffer(2000), crs=M), predicate="within")
        .drop_duplicates("rbd").groupby(["cut", "comuna"]).agg(escuelas=("rbd", "nunique"), matricula=("matricula_total", "sum"))
        .sort_values("matricula", ascending=False).head(10).reset_index().to_dict("records"),
        "top_relaves": out.sort_values("matricula_2km", ascending=False).head(10)[["instalacion", "faena", "estado", "comuna", "escuelas_2km", "matricula_2km", "dist_escuela_m"]].to_dict("records"),
    }
    print(json.dumps(s, ensure_ascii=False, indent=1, default=str))
    (T / "cruce_relaves_escuelas_resumen.json").write_text(json.dumps(s, ensure_ascii=False, indent=1, default=str))


def suelo_urbano():
    s = gpd.read_parquet(T / "suelos_capacidad_uso_ciren.parquet")
    s = s[s.agricola_I_III & s.estudio.isin(["13_metropolitana", "05_valparaiso"])].to_crs(M)
    c = gpd.read_parquet(T / "uso_suelo_conaf_2001_2019.parquet")
    c = c[c.nuevo_urbano | (c.uso_ipcc19 == "Asentamientos")].to_crs(M)
    s["geometry"] = s.geometry.buffer(0)
    c["geometry"] = c.geometry.buffer(0)
    x = gpd.overlay(c[["cut", "nuevo_urbano", "agro_a_urbano", "uso_ipcc01", "geometry"]], s[["clase", "geometry"]], how="intersection", keep_geom_type=True)
    x["ha"] = x.area / 1e4
    tot = s.assign(ha=s.area / 1e4)
    sc = gpd.sjoin(gpd.GeoDataFrame(tot[["ha"]], geometry=tot.representative_point(), crs=M),
                   gpd.read_parquet(ROOT / "data/ambiente/comunas_ref.parquet").to_crs(M)[["cut", "comuna", "geometry"]], predicate="within")
    base = sc.groupby(["cut", "comuna"]).ha.sum().rename("ha_I_III_estudio")
    t = pd.DataFrame({
        "ha_I_III_urbano_2019": x.groupby("cut").ha.sum(),
        "ha_I_III_urbanizado_2001_2019": x[x.nuevo_urbano].groupby("cut").ha.sum(),
        "ha_I_III_cultivo_a_urbano_2001_2019": x[x.agro_a_urbano].groupby("cut").ha.sum(),
    }).fillna(0)
    t = base.reset_index().merge(t.reset_index().rename(columns={"index": "cut"}), on="cut", how="outer").fillna({"ha_I_III_urbano_2019": 0, "ha_I_III_urbanizado_2001_2019": 0, "ha_I_III_cultivo_a_urbano_2001_2019": 0})
    t["pct_I_III_perdido_2001_2019"] = (100 * t.ha_I_III_urbanizado_2001_2019 / (t.ha_I_III_estudio + 1e-9)).round(2)
    t = t.sort_values("ha_I_III_urbanizado_2001_2019", ascending=False)
    t.to_parquet(T / "cruce_suelo_agricola_urbanizado_por_comuna.parquet", index=False)
    xw = x[x.nuevo_urbano].to_crs(4326)
    xw["geometry"] = xw.geometry.simplify(0.00005)
    xw[["cut", "clase", "uso_ipcc01", "ha", "geometry"]].to_file(WEB / "cruce_suelo_I_III_urbanizado_2001_2019.geojson", driver="GeoJSON",
                                                              engine="pyogrio", COORDINATE_PRECISION=5)
    xw[["cut", "clase", "uso_ipcc01", "ha", "geometry"]].to_parquet(T / "cruce_suelo_I_III_urbanizado_2001_2019.parquet", index=False)
    rm = t[t.cut.str.startswith("13")]
    s = {"rm_ha_I_III_urbanizado_2001_2019": round(float(rm.ha_I_III_urbanizado_2001_2019.sum()), 1),
         "rm_ha_I_III_urbano_2019": round(float(rm.ha_I_III_urbano_2019.sum()), 1),
         "rm_ha_I_III_total_estudio": round(float(rm.ha_I_III_estudio.sum()), 1),
         "valpo_ha_I_III_urbanizado_2001_2019": round(float(t[t.cut.str.startswith("05")].ha_I_III_urbanizado_2001_2019.sum()), 1),
         "top10": t.head(10).round(1).to_dict("records")}
    print(json.dumps(s, ensure_ascii=False, indent=1, default=str))
    (T / "cruce_suelo_agricola_urbanizado_resumen.json").write_text(json.dumps(s, ensure_ascii=False, indent=1, default=str))


def agua():
    com = gpd.read_parquet(ROOT / "data/ambiente/comunas_ref.parquet")
    t = com[["cut", "comuna", "region"]].copy().set_index("cut")
    esc = pd.read_parquet(T / "dga_escasez_hidrica.parquet")
    t["decretos_escasez_total"] = esc.groupby("cut").size()
    t["decreto_escasez_vigente"] = esc[esc.VIGENTE.astype(str).str.upper().str.startswith(("S", "V", "1"))].groupby("cut").size() > 0
    t["decreto_escasez_vigente"] = t["decreto_escasez_vigente"].fillna(False).astype(bool)
    t["anio_primer_decreto"] = esc.groupby("cut").ANO_DECRETO.min()
    red = pd.read_parquet(T / "dga_red_hidrometrica.parquet")
    t["estaciones_dga_vigentes"] = red[red.VIGENCIA.astype(str).str.startswith("Vigente")].groupby("cut").size()
    for f, col in [("apr", "n_apr"), ("ssr_ley20998", "n_ssr")]:
        p = T / f"{f}.parquet"
        if p.exists():
            t[col] = pd.read_parquet(p).groupby("cut").size()
    p = T / "censo_agropecuario_2021_por_comuna.parquet"
    if p.exists():
        ca = pd.read_parquet(p).set_index("cut")
        if "riego__sup_riego" in ca:
            t["ha_riego_censo2021"] = ca["riego__sup_riego"]
    p = T / "derechos_agua.parquet"
    if p.exists():
        d = pd.read_parquet(p)
        t["derechos_n"] = d.groupby("cut").size()
        if "caudal_ls" in d:
            t["derechos_caudal_ls"] = d.groupby("cut").caudal_ls.sum()
            t["derechos_caudal_subterraneo_ls"] = d[d.naturaleza.astype(str).str.upper().str.startswith("SUBT")].groupby("cut").caudal_ls.sum()
    pob = ROOT / "data/social/ref/comunas_cut.csv"
    if pob.exists():
        pp = pd.read_csv(pob, dtype={"cut": str}).set_index("cut")
        t["poblacion_censo2024"] = pp["poblacion_censo2024"]
    t = t.reset_index()
    for c in t.columns:
        if c.startswith(("decretos_", "estaciones_", "n_", "derechos_n")):
            t[c] = t[c].fillna(0).astype(int)
    t.to_parquet(T / "agua_por_comuna.parquet", index=False)
    w = com[["cut", "geometry"]].merge(t, on="cut")
    w["geometry"] = w.geometry.simplify(0.002)
    w.to_file(WEB / "agua_por_comuna.geojson", driver="GeoJSON", engine="pyogrio", COORDINATE_PRECISION=4)
    v = t[t.decretos_escasez_total > 0]
    s = {"comunas_con_algún_decreto": int(len(v)), "comunas_decreto_vigente": int(t.decreto_escasez_vigente.sum()),
         "poblacion_en_comunas_con_decreto_vigente": int(t[t.decreto_escasez_vigente].get("poblacion_censo2024", pd.Series(dtype=float)).sum()),
         "top_decretos": t.sort_values("decretos_escasez_total", ascending=False).head(10)[["comuna", "decretos_escasez_total", "anio_primer_decreto"] + [c for c in ("n_apr", "ha_riego_censo2021") if c in t]].to_dict("records")}
    print(json.dumps(s, ensure_ascii=False, indent=1, default=str))
    (T / "agua_por_comuna_resumen.json").write_text(json.dumps(s, ensure_ascii=False, indent=1, default=str))


if __name__ == "__main__":
    for s in (sys.argv[1:] or ["relaves", "suelo_urbano", "agua"]):
        globals()[s]()
