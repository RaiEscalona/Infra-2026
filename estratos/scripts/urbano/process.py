"""Procesa crudos de data/urbano/raw a GeoParquet (EPSG:4326) + GeoJSON web, con CUT de comuna.

Uso: uv run --with geopandas,pyarrow,pyogrio,pandas,openpyxl,xlrd scripts/urbano/process.py [solo_id ...]
"""
import json
import re
import sys
import unicodedata
from pathlib import Path

import geopandas as gpd
import pandas as pd

ROOT = Path(__file__).resolve().parents[2]
RAW = ROOT / "data/urbano/raw/arcgis"
OUT = ROOT / "data/urbano"
WEB = OUT / "web"
WEB.mkdir(parents=True, exist_ok=True)
STATS = {}


def norm(s):
    s = unicodedata.normalize("NFKD", str(s or "")).encode("ascii", "ignore").decode().lower()
    return re.sub(r"[^a-z0-9]+", " ", s).strip()


def read(name):
    gdf = gpd.read_file(RAW / f"{name}.geojson")
    if gdf.crs is None:
        gdf = gdf.set_crs(4326)
    return gdf


# ---------- referencia de comunas (MINVU, 345 comunas con CUT_COM) ----------
_com = read("deficit_cualitativo_comunal")
COMUNAS = _com[["CUT_COM", "COM", "geometry"]].rename(columns={"CUT_COM": "cut", "COM": "comuna"})
COMUNAS["cut"] = COMUNAS["cut"].astype(str).str.zfill(5)
NAME2CUT = {norm(n): c for n, c in zip(COMUNAS.comuna, COMUNAS.cut)}
NAME2CUT.update({"nunoa": "13120", "estacion central": "13106", "aysen": "11201", "marchihue": "06204",
                 "llay llay": "05703", "llaillay": "05703", "san jose de maipo": "13203", "o higgins": "11302",
                 "cabo de hornos": "12201", "padre las casas": "09112", "calera de tango": "13403",
                 "til til": "13603", "tiltil": "13603", "la calera": "05502", "calera": "05502"})


def add_cut(gdf, code_col=None, name_col=None):
    """Asigna cut (5 dígitos) + comuna. Prioridad: código > nombre > punto representativo dentro de comuna."""
    g = gdf.copy()
    g["cut"] = None
    if code_col and code_col in g:
        c = pd.to_numeric(g[code_col], errors="coerce")
        g["cut"] = c.map(lambda v: None if pd.isna(v) or v <= 0 else str(int(v)).zfill(5))
    if name_col and name_col in g:
        miss = g["cut"].isna()
        g.loc[miss, "cut"] = g.loc[miss, name_col].map(lambda n: NAME2CUT.get(norm(n)))
    miss = g["cut"].isna() & g.geometry.notna() & ~g.geometry.is_empty
    if miss.any():
        pts = gpd.GeoDataFrame(geometry=g.loc[miss].geometry.representative_point(), crs=4326)
        j = gpd.sjoin(pts, COMUNAS[["cut", "geometry"]], how="left", predicate="within")
        j = j[~j.index.duplicated()]
        g.loc[miss, "cut"] = j["cut"]
    g = g.merge(COMUNAS[["cut", "comuna"]].rename(columns={"comuna": "comuna_cut"}), on="cut", how="left")
    return g


def clean_cols(g, drop=()):
    drop = set(drop) | {"Shape__Area", "Shape__Length", "Shape_Leng", "Shape_Area", "OBJECTID_1", "FID", "GlobalID"}
    return g[[c for c in g.columns if c not in drop]]


def save(g, did, web=True, tol=None, web_cols=None, keep_web=True):
    g = gpd.GeoDataFrame(g, geometry="geometry", crs=4326) if "geometry" in g else g
    if isinstance(g, gpd.GeoDataFrame):
        g = g[g.geometry.notna()]
        g.to_parquet(OUT / f"{did}.parquet", index=False)
    else:
        g.to_parquet(OUT / f"{did}.parquet", index=False)
    info = {"filas": len(g), "cols": list(g.columns)}
    if web and isinstance(g, gpd.GeoDataFrame):
        w = g[(web_cols or [c for c in g.columns if c != "geometry"]) + ["geometry"]].copy()
        if tol:
            w["geometry"] = w.geometry.simplify(tol, preserve_topology=True)
        p = WEB / f"{did}.geojson"
        p.write_text(w.to_json(drop_id=True, to_wgs84=False))
        info["web_mb"] = round(p.stat().st_size / 1e6, 2)
    STATS[did] = info
    print(did, info.get("filas"), info.get("web_mb"), flush=True)


# ---------------------------------------------------------------- datasets
def comunas_deficit():
    g = read("deficit_cualitativo_comunal")
    g["cut"] = g["CUT_COM"].astype(str).str.zfill(5)
    g = g.rename(columns={"COM": "comuna", "VIV": "viviendas", "TOTAL_REQ": "deficit_cualitativo_viv", "PER_COM": "deficit_cualitativo_pct"})
    save(clean_cols(g, ["CUT_1", "OBJECTID"]), "deficit_cualitativo_comunal", tol=0.002)


def prc_rm():
    files = sorted(RAW.glob("prc_rm__*.geojson"))
    zon, rest, lim = [], [], []
    for f in files:
        g = gpd.read_file(f)
        if g.empty:
            continue
        capa = f.stem.split("__")[-1]
        g["capa"] = capa
        g = g[g.geometry.notna()]
        if "limite_urbano" in capa:
            lim.append(g)
        elif any(k in capa for k in ("riesgo", "restriccion", "zne", "_ap", "zch", "patrimonio")):
            rest.append(g[g.geom_type.isin(["Polygon", "MultiPolygon"])])
        else:
            zon.append(g)
    z = pd.concat(zon, ignore_index=True)
    z = gpd.GeoDataFrame(z, geometry="geometry", crs=4326)
    z = add_cut(z, name_col="COM")
    z = z.rename(columns={"COM": "comuna_prc", "ZONA": "zona", "NOM": "nombre_zona", "UPERM": "usos_permitidos",
                          "UPROH": "usos_prohibidos", "P_DO": "fecha_publicacion", "N_DOC": "num_doc", "T_DO": "tipo_doc", "OBS": "obs"})
    z = clean_cols(z, ["OBJECTID", "REG", "LOC", "N_DO"])
    # tipo de uso simplificado para colorear
    def tipo(r):
        u = norm(r.get("usos_permitidos")) + " " + norm(r.get("zona")) + " " + norm(r.get("nombre_zona"))
        if "area verde" in u and "residencial" not in u:
            return "area_verde"
        if "productiv" in u and "residencial" not in u:
            return "productivo"
        if "residencial" in u or "vivienda" in u or u.startswith("zh") or " zh" in u:
            return "residencial_mixto"
        if "equipamiento" in u:
            return "equipamiento"
        if "infraestructura" in u:
            return "infraestructura"
        return "otro"
    z["uso_simpl"] = z.apply(tipo, axis=1)
    save(z, "prc_rm_zonificacion", tol=0.00003,
         web_cols=["cut", "comuna_cut", "zona", "nombre_zona", "usos_permitidos", "usos_prohibidos", "uso_simpl", "tipo_doc", "num_doc", "fecha_publicacion"])
    r = gpd.GeoDataFrame(pd.concat(rest, ignore_index=True), geometry="geometry", crs=4326)
    r = add_cut(r, name_col="COM")
    save(clean_cols(r, ["OBJECTID"]), "prc_rm_riesgo_restriccion", tol=0.00003)
    l = gpd.GeoDataFrame(pd.concat(lim, ignore_index=True), geometry="geometry", crs=4326)
    l = add_cut(l, name_col="COM")
    save(clean_cols(l, ["OBJECTID"]), "prc_rm_limite_urbano", tol=0.00005)


def prms():
    g = add_cut(read("prms__prms_uso_suelo"), name_col="COMUNA")
    g = g.rename(columns={"UPREF": "uso_preferente", "UPERM": "usos_permitidos", "UPROH": "usos_prohibidos", "NOMBRE": "nombre", "ZONA": "zona", "NORMA": "norma"})
    save(clean_cols(g, ["OBJECTID", "HA"]), "prms_uso_suelo", tol=0.00005,
         web_cols=["cut", "comuna_cut", "zona", "nombre", "uso_preferente", "usos_permitidos", "norma", "PRMS", "SUP_HA"])
    for k in ["riesgo", "rural", "lu", "resguardo_poligono", "resguardo_linea", "riesgo_quebradas"]:
        g = read(f"prms__prms_{k}")
        g = add_cut(g, name_col="COMUNA" if "COMUNA" in g else None)
        save(clean_cols(g), f"prms_{k}", tol=0.00005)


def patrimonio():
    for k in ["zch", "ich"]:
        p = RAW / f"patrimonio_{k}.geojson"
        if p.exists():
            g = add_cut(read(f"patrimonio_{k}"), name_col="COM")
            save(clean_cols(g), f"ipt_patrimonio_{k}", tol=0.00002)
    g = read("cmn_monumentos_poligonos")
    g = add_cut(g, name_col="COMUNA")
    for c in ["URL_DEC", "URL_PLANO", "URL_IMAGEN"]:
        g[c] = g[c].astype(str).str.extract(r"href=\"?([^\" >]+)")[0]
    g["FCH_DEC"] = pd.to_datetime(pd.to_numeric(g["FCH_DEC"], errors="coerce"), unit="ms", errors="coerce").dt.date.astype(str)
    save(clean_cols(g, ["OBJECTID"]), "cmn_monumentos_poligonos", tol=0.00002,
         web_cols=["cut", "comuna_cut", "CODIGO", "NOMBRE", "CATEGORIA", "TIP_MON", "NUM_DEC", "FCH_DEC", "URL_DEC"])
    g = read("cmn_monumentos_puntos")
    g = g.explode(index_parts=False).reset_index(drop=True)  # multipoint -> point
    g = add_cut(g, name_col="COMUNA")
    for c in ["URL_DEC", "URL_PLANO", "URL_IMAGEN"]:
        g[c] = g[c].astype(str).str.extract(r"href=\"?([^\" >]+)")[0]
    g["FCH_DEC"] = pd.to_datetime(pd.to_numeric(g["FCH_DEC"], errors="coerce"), unit="ms", errors="coerce").dt.date.astype(str)
    save(clean_cols(g, ["OBJECTID", "PUB_DEC"]), "cmn_monumentos_puntos",
         web_cols=["cut", "comuna_cut", "CODIGO", "NOMBRE", "CATEGORIA", "TIP_MON", "FCH_DEC", "URL_DEC"])


def campamentos():
    for y in ["2026", "2024"]:
        p = RAW / f"campamentos_{y}.geojson"
        if not p.exists():
            continue
        g = add_cut(read(f"campamentos_{y}"), name_col="COM")
        save(clean_cols(g), f"campamentos_{y}", tol=0.00002)


def permisos():
    g = read("ocuc_permisos_edificacion_2010_2018")
    g = add_cut(g, code_col="COD_COMUNA")
    g = g.rename(columns={"AÑO": "anio", "CANTIDAD_U": "unidades", "GLOSA_DEST": "destino", "USO_DESTIN": "uso", "NUM_PISOS": "pisos", "SUPERFICIE": "superficie_m2"})
    g = clean_cols(g, ["GLOSA_REGI", "COD_REGION"])
    save(g, "permisos_edificacion_2010_2018", web=False)
    rm = g[g.cut.str.startswith("13", na=False)]
    save(rm, "permisos_edificacion_2010_2018_rm", web_cols=["cut", "anio", "unidades", "destino", "uso", "pisos", "superficie_m2"])
    if (RAW / "geoinmob_permisos_edificacion_jun2022.geojson").exists():
        g = read("geoinmob_permisos_edificacion_jun2022")
        ren = {"Hoja1__Tok": "id_permiso", "Hoja1__Rol": "rol_sii", "Hoja1__Idc": "cod_comuna", "Hoja1__Com": "comuna_txt", "Hoja1__Inm": "titular",
               "Hoja1__Mes": "mes", "Hoja1__Añ": "anio", "Hoja1__Dir": "direccion", "Hoja1__M2_": "m2_terreno", "Hoja1__M21": "m2_construidos",
               "Hoja1__M_1": "m2_util", "Hoja1__Viv": "viviendas", "Hoja1__C_1": "locales", "Hoja1__Ofi": "oficinas", "Hoja1__Est": "estacionamientos",
               "Hoja1__Pis": "pisos", "Hoja1__Des": "destino1", "Hoja1__D_1": "destino2", "Hoja1__T_1": "tipo"}
        g = g.rename(columns=ren)
        g = add_cut(g, code_col="cod_comuna", name_col="comuna_txt")
        g = g[[c for c in list(ren.values()) + ["cut", "comuna_cut", "geometry"] if c in g]]
        save(g, "permisos_edificacion_grandes_2015_2022", tol=0.00001)


def proyectos():
    g = read("seia_aprobados_1996_2024_andesdelsur")
    g = add_cut(g, name_col="COMUNAS")
    g["fecha_calificacion"] = pd.to_datetime(pd.to_numeric(g["CALIFICA"], errors="coerce"), unit="ms", errors="coerce").dt.date.astype(str)
    g = g.rename(columns={"INVERSION": "inversion_musd"})
    save(clean_cols(g, ["CALIFICA"]), "seia_proyectos_aprobados")
    g = add_cut(read("mop_rca_concesiones_pol"), code_col="COMUNA")
    save(clean_cols(g), "mop_concesiones_rca_poligonos", tol=0.0001)


def indicadores():
    g = read("icvu_2023")
    g = add_cut(g, code_col="COD_COMUNA")
    save(clean_cols(g, ["OBJECTID"]), "icvu_2023", tol=0.0005)
    g = add_cut(read("icvu_2011_2020_auc"), code_col="CUT")
    save(clean_cols(g, ["FID_", "FID_ICVU_F", "COM", "CUT_1", "CUT"]), "icvu_2011_2020", tol=0.0005)
    t = pd.DataFrame(json.loads((RAW / "siedu_consolidado_tabla.geojson").read_text())["features"])
    t = pd.json_normalize(t["properties"])
    t["cut"] = pd.to_numeric(t["COMUNA"], errors="coerce").map(lambda v: None if pd.isna(v) else str(int(v)).zfill(5))
    t = t.drop(columns=[c for c in t.columns if c.startswith("Shape") or c == "OBJECTID"])
    t.to_parquet(OUT / "siedu_indicadores_largo.parquet", index=False)
    STATS["siedu_indicadores_largo"] = {"filas": len(t), "cols": list(t.columns), "indicadores": int(t.COD_INDICADOR.nunique())}
    last = t.sort_values("ANO_INDICADOR").groupby(["cut", "COD_INDICADOR"]).tail(1)
    w = last.pivot_table(index="cut", columns="COD_INDICADOR", values="VALOR_INDICADOR", aggfunc="first").reset_index()
    w = COMUNAS.merge(w, on="cut", how="inner")
    save(w, "siedu_indicadores_comuna", tol=0.0005)
    (OUT / "siedu_diccionario.json").write_text(json.dumps(
        t.drop_duplicates("COD_INDICADOR").set_index("COD_INDICADOR")["NOM_INDICADOR"].to_dict(), ensure_ascii=False, indent=1))


def mop_tablas():
    """Concesiones MOP (DGC, CC0): una tabla por hoja relevante; Contratos es la principal."""
    d = ROOT / "data/urbano/raw/mop"
    x = pd.read_excel(d / "dgc_contratos_adjudicados_2026.xlsx", sheet_name=None)
    for k, df in x.items():
        if k.startswith("Contratos") or k in ("Mandantes", "Modificaciones_a 20260109"):
            name = "mop_concesiones_" + ("contratos" if k.startswith("Contratos") else "mandantes" if k == "Mandantes" else "modificaciones")
            df.columns = [str(c).strip() for c in df.columns]
            df.astype(str).to_parquet(OUT / f"{name}.parquet", index=False)
            STATS[name] = {"filas": len(df), "cols": list(df.columns), "hoja": k}
            print(name, len(df), list(df.columns)[:14])


def ocuc():
    """Normativa PRC/PRMS con densidad, constructibilidad, ocupación y altura (base ECO/OCUC ~2010)."""
    g = read("ocuc_normativa_prc_ams_densidad_altura")
    num = ["dmin", "dmax", "dmin_1", "dmax_1", "spminv", "cc_viv", "cc_equ", "cc_ind", "cc_inf", "cc_fin",
           "co_viv", "co_equ", "co_ind", "co_inf", "alt_viv", "alt_equ", "alt_ind", "alt_inf", "alt_1"]
    for c in num:
        if c in g:
            v = pd.to_numeric(g[c], errors="coerce")
            g[c] = v.where(v >= 0)  # -99 = sin norma
    g = add_cut(g, name_col="comuna")
    keep = ["cut", "comuna_cut", "comuna", "fuente", "ano", "cod_prc", "categoria2", "uso_suelo", "descrip_1", "dmin", "dmax",
            "spminv", "cc_viv", "cc_equ", "cc_fin", "co_viv", "co_equ", "alt_viv", "alt_equ", "alt_1", "cheq_ccfin", "geometry"]
    g = g[[c for c in keep if c in g]].rename(columns={
        "dmax": "densidad_max_hab_ha", "dmin": "densidad_min_hab_ha", "spminv": "subdiv_predial_min_m2",
        "cc_viv": "coef_constructibilidad_viv", "cc_equ": "coef_constructibilidad_equ", "co_viv": "coef_ocupacion_viv",
        "co_equ": "coef_ocupacion_equ", "alt_viv": "altura_max_viv_m", "alt_equ": "altura_max_equ_m", "alt_1": "altura_max_m",
        "cheq_ccfin": "chequeo_vigencia"})
    save(g, "normativa_ams_densidad_altura", tol=0.00003)
    for k, tol in [("ocuc_prms_2010", 0.00005), ("ocuc_vivienda_social_1936_2013", None),
                   ("ocuc_quiero_mi_barrio_gran_santiago", 0.00002), ("ocuc_densidad_viviendas_ams_2016", 0.00003)]:
        if (RAW / f"{k}.geojson").exists():
            g = read(k)
            namec = next((c for c in g.columns if c.lower() in ("comuna", "nom_comuna", "com", "nombre_com")), None)
            codec = next((c for c in g.columns if c.lower() in ("cut", "cod_comuna", "cod_com", "comuna_cod")), None)
            g = add_cut(g, code_col=codec, name_col=namec)
            if k == "ocuc_densidad_viviendas_ams_2016":  # manzanas censales: web liviana con código de manzana INE
                g = g.rename(columns={"manzent": "manzana_ine"})
                save(clean_cols(g), k.replace("ocuc_", ""), tol=0.00002, web_cols=["cut", "manzana_ine", "total_viv", "dens_viv"])
                continue
            save(clean_cols(g), k.replace("ocuc_", ""), tol=tol)


def minvu_extra():
    for k, tol in [("limite_urbano_prc", 0.00005), ("limite_urbano_prms", 0.00005), ("ipt_area_riesgo_prc", 0.00003), ("areas_verdes_ipt", 0.00002),
                   ("condominios_sociales", 0.00001), ("viviendas_sociales_catastro", 0.00001), ("barrios_historicos_pqmb", 0.00002)]:
        if (RAW / f"{k}.geojson").exists():
            g = read(k)
            codec = "CUT" if "CUT" in g else ("COM" if k == "condominios_sociales" else None)
            namec = next((c for c in g.columns if c.upper() in ("COM", "COMUNA") and c != codec), None)
            g = add_cut(g, code_col=codec, name_col=namec)
            save(clean_cols(g), k, tol=tol)


STEPS = {"minvu_extra": minvu_extra, "ocuc": ocuc,"comunas": comunas_deficit, "prc": prc_rm, "prms": prms, "patrimonio": patrimonio, "campamentos": campamentos,
         "permisos": permisos, "proyectos": proyectos, "indicadores": indicadores, "mop": mop_tablas}

if __name__ == "__main__":
    sel = sys.argv[1:] or list(STEPS)
    for s in sel:
        try:
            STEPS[s]()
        except Exception as e:  # noqa: BLE001
            import traceback
            traceback.print_exc()
            print("ERROR paso", s, e)
    sp = OUT / "raw/process_stats.json"
    prev = json.loads(sp.read_text()) if sp.exists() else {}
    prev.update(STATS)
    sp.write_text(json.dumps(prev, ensure_ascii=False, indent=1, default=str))
