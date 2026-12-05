"""Procesa data/territorio/raw/* -> GeoParquet (EPSG:4326, cut 5 dígitos) + versión web (GeoJSON <15 MB o PMTiles).

Uso: uv run --with geopandas,pyogrio,pyarrow,shapely scripts/territorio/procesar.py [id ...]
Comunas de referencia: data/ambiente/comunas_ref.parquet (DPA, 346 comunas).
tippecanoe: binario compartido en ~/.cache/claude-tmp/infra-base/conda/bin (ver scripts/base/05_tiles.sh) o TIPPECANOE_BIN.
"""
import json
import os
import subprocess
import sys
from pathlib import Path

import geopandas as gpd
import pandas as pd

ROOT = Path(__file__).resolve().parents[2]
T = ROOT / "data/territorio"
RAW = T / "raw/arcgis"
WEB = T / "web"
WEB.mkdir(parents=True, exist_ok=True)
TIPPE = Path(os.environ.get("TIPPECANOE_BIN", Path.home() / ".cache/claude-tmp/infra-base/conda/bin")) / "tippecanoe"
_COM = None


def comunas():
    global _COM
    if _COM is None:
        _COM = gpd.read_parquet(ROOT / "data/ambiente/comunas_ref.parquet")[["cut", "comuna", "geometry"]].to_crs(4326)
    return _COM


def read(name):
    g = gpd.read_file(RAW / f"{name}.geojson", engine="pyogrio")
    g = g.set_crs(4326, allow_override=True)
    for c in g.columns:
        if g[c].dtype == object and c != "geometry":
            g[c] = g[c].map(lambda v: v.strip() if isinstance(v, str) else v)
    return g[g.geometry.notna() & ~g.geometry.is_empty].copy()


def add_cut(g, col=None):
    """cut desde columna propia (zfill 5) o por join espacial del punto representativo."""
    if col and col in g.columns:
        g["cut"] = g[col].astype("string").str.replace(r"\.0$", "", regex=True).str.zfill(5)
        g.loc[g[col].isna(), "cut"] = pd.NA
    miss = g["cut"].isna() if "cut" in g.columns else pd.Series(True, index=g.index)
    if miss.any():
        pts = gpd.GeoDataFrame(geometry=g.loc[miss].geometry.representative_point(), crs=4326)
        j = gpd.sjoin(pts, comunas()[["cut", "geometry"]], how="left", predicate="within")
        j = j[~j.index.duplicated()]
        g.loc[miss, "cut"] = j["cut"].values
    g["cut"] = g["cut"].astype("string")
    return g


def web(g, name, cols, kind="auto", minzoom=4, maxzoom=12):
    """GeoJSON si pesa <15 MB, si no PMTiles con tippecanoe."""
    w = g[[c for c in cols if c in g.columns] + ["geometry"]].copy()
    for c in w.columns:
        if c != "geometry" and str(w[c].dtype).startswith(("datetime", "date")):
            w[c] = w[c].astype(str)
    gj = WEB / f"{name}.geojson"
    w.to_file(gj, driver="GeoJSON", engine="pyogrio", COORDINATE_PRECISION=5)
    if kind == "geojson" or (kind == "auto" and gj.stat().st_size < 15e6):
        return gj.name
    pm = WEB / f"{name}.pmtiles"
    cmd = [str(TIPPE), "-q", "-f", "-o", str(pm), "-l", name, f"-Z{minzoom}", f"-z{maxzoom}",
           "--drop-densest-as-needed", "--coalesce-densest-as-needed", "--extend-zooms-if-still-dropping",
           "--simplification=4", str(gj)]
    subprocess.run(["timeout", "1800"] + cmd, check=True)
    gj.unlink()
    return pm.name


def save(g, name):
    g.to_parquet(T / f"{name}.parquet", index=False)
    print(f"ok {name}: {len(g)} filas, cut nulos={int(g['cut'].isna().sum()) if 'cut' in g else '-'}", flush=True)


MANIFEST = {}


def layer(id_, nombre, archivo, geom, color, unidades="", **kw):
    MANIFEST[id_] = dict(id=id_, nombre=nombre, archivo=f"web/{archivo}", tipo_geom=geom, campo_color=color,
                         unidades=unidades, **kw)


# ---------------------------------------------------------------- minería
def relaves():
    p = read("relaves_2026_pts")
    ren = {"NOMBRE_EMPRESA_O_PRODUCTOR_MINE": "empresa", "NOMBRE_FAENA": "faena", "NOMBRE_INSTALACION": "instalacion",
           "TIPO_DEPOSITO": "tipo_deposito", "RECURSO": "recurso", "TIPO_MINERIA": "tipo_mineria",
           "ESTADO_INSTALACION_2026": "estado", "METODO_CONSTRUCTIVO_MURO": "metodo_muro", "VOL_AUTORIZADO": "vol_autorizado_m3",
           "TONELAJE_AUTORIZADO": "ton_autorizado", "COMUNA": "comuna", "REGION": "region", "ID": "id_relave",
           "CANTIDAD_MUROS__CONTENCION_": "n_muros", "FECHA_RES_APRUEBA": "fecha_res_aprueba"}
    p = add_cut(p.rename(columns=ren), "CUT_COM")
    keep = list(ren.values()) + ["cut", "geometry"]
    p = p[keep]
    save(p, "relaves")
    layer("relaves", "Depósitos de relaves (SERNAGEOMIN 2026)", web(p, "relaves", ["id_relave", "empresa", "faena", "instalacion",
          "tipo_deposito", "recurso", "estado", "ton_autorizado", "comuna", "cut"], "geojson"), "Point", "estado", "categoría")
    q = add_cut(read("relaves_2026_pol").rename(columns=ren), "CUT_COM")
    q = q[[c for c in keep if c in q.columns]]
    save(q, "relaves_poligonos")
    layer("relaves_poligonos", "Huella de depósitos de relaves", web(q, "relaves_poligonos", ["id_relave", "instalacion", "estado", "recurso", "cut"], "geojson"),
          "Polygon", "estado", "categoría")
    gq = add_cut(read("relaves_geoquimica_unificada"))
    gq.columns = [c.lower() if c != "geometry" else c for c in gq.columns]
    gq = gq.drop(columns=[c for c in ["ogc_fid", "fid", "objectid_1", "object_id_", "field71", "prof", "lugar"] if c in gq.columns])
    save(gq, "relaves_geoquimica")
    layer("relaves_geoquimica", "Geoquímica de relaves (55 elementos)", web(gq, "relaves_geoquimica", ["nombre_ins", "nombre_fae", "estado_ins",
          "recurso", "con_as", "con_cu", "con_pb", "con_zn", "con_cd", "con_hg", "con_mo", "cut"], "geojson"), "Point", "con_as", "ppm (g/t)")


def mineria():
    g = add_cut(read("instalaciones_mineras_2025"))
    ren = {"NombreEmpresa": "empresa", "NombreFaena": "faena", "CategoriaFaena": "categoria_faena", "NombreInstalacion": "instalacion",
           "TipoInstalacion": "tipo_instalacion", "RecursoPrimarioInstalacion": "recurso", "TipoRecursoInstalacion": "tipo_recurso",
           "Estado": "estado", "IdInstalacion": "id_instalacion", "IdFaena": "id_faena", "ComunaInstalacion": "comuna", "Cota": "cota"}
    g = g.rename(columns=ren)[list(ren.values()) + ["cut", "geometry"]]
    save(g, "instalaciones_mineras")
    layer("instalaciones_mineras", "Instalaciones mineras catastradas (SERNAGEOMIN nov-2025)",
          web(g, "instalaciones_mineras", ["faena", "instalacion", "tipo_instalacion", "recurso", "estado", "categoria_faena", "cut"]),
          "Point", "tipo_instalacion", "categoría")
    p = add_cut(read("pasivos_ambientales_mineros"), "CUT_COMUNA")
    p.columns = [c.lower() if c != "geometry" else c for c in p.columns]
    p = p.drop(columns=[c for c in ["ogc_fid", "objectid", "globalid", "inspeccion"] if c in p.columns])
    save(p, "pasivos_ambientales_mineros")
    layer("pasivos_ambientales_mineros", "Pasivos ambientales mineros (riesgo AHP)", web(p, "pasivos_ambientales_mineros",
          ["nombre_fae", "nombre_ins", "tipo_insta", "recurso_pr", "estado", "nivel_riesgo", "pct_riesgo_normalizado",
           "localidad_mas_cercana", "distancia_a_localidad", "cut"], "geojson"), "Point", "nivel_riesgo", "categoría")
    m = add_cut(read("minerales_criticos_depositos"))
    m = m.drop(columns=[c for c in ["OGC_FID", "OBJECTID"] if c in m.columns])
    save(m, "minerales_criticos_depositos")
    layer("minerales_criticos_depositos", "Depósitos de minerales críticos (litio, cobalto, tierras raras…)",
          web(m, "minerales_criticos_depositos", ["NOMBRE_DEPOSITO", "MINERALES_CRITICOS", "ESTADO_DEPOSITO", "MODELO_DEPOSITO", "cut"], "geojson"),
          "Point", "ESTADO_DEPOSITO", "categoría")
    f = add_cut(read("comunas_fondo_mineras_2026"))
    f = f.drop(columns=[c for c in ["OGC_FID", "OBJECTID"] if c in f.columns])
    save(f, "comunas_fondo_mineras")
    layer("comunas_fondo_mineras", "Comunas del Fondo de Comunas Mineras (indicador actividad minera 2025)",
          web(f, "comunas_fondo_mineras", ["COMUNA", "N_REL", "N_YAC", "SUBIN_IMP_REL", "SUBIN_IMP_EM", "cut"], "geojson"),
          "Polygon", "N_REL", "n° relaves")
    pm = add_cut(read("propiedad_minera_2025"))
    ren = {"pdad_roldv": "rol", "pdad_nmcon": "concesion", "pdad_nomtt": "titular", "pdad_cahec": "hectareas", "pdad_strol": "estado_rol",
           "pdad_origen": "origen", "Habilitado_Rebaja": "habilitado_rebaja", "Operador_Minero": "operador_minero"}
    pm = pm.rename(columns=ren)[list(ren.values()) + ["cut", "geometry"]]
    save(pm, "propiedad_minera")
    layer("propiedad_minera", "Concesiones mineras (Propiedad Minera abr-2025)", web(pm, "propiedad_minera",
          ["rol", "concesion", "titular", "hectareas", "estado_rol"], "pmtiles", 5, 13), "Polygon", "estado_rol", "categoría")


# ---------------------------------------------------------------- geología
def geologia():
    g = read("geologia_chile_1m")
    g = g.drop(columns=[c for c in ["FID"] if c in g.columns])
    g["area_ha"] = g.to_crs(32719).area / 1e4
    g = add_cut(g)  # cut del punto representativo (referencial: una unidad puede cruzar varias comunas)
    save(g, "geologia_1m")
    layer("geologia_1m", "Mapa geológico de Chile 1:1.000.000", web(g, "geologia_1m", ["geo", "epoca", "composicio", "era", "periodo"],
          "pmtiles", 3, 11), "Polygon", "composicio", "categoría")
    s = add_cut(read("geologia_hoja_santiago"))
    save(s, "geologia_hoja_santiago")
    layer("geologia_hoja_santiago", "Geología Hoja Santiago (detalle)", web(s, "geologia_hoja_santiago", [c for c in s.columns if c not in ("geometry",)][:8],
          "geojson"), "Polygon", s.columns[1], "categoría")
    k = add_cut(read("geologia_10k_sngm"))
    save(k, "geologia_10k_sngm")
    layer("geologia_10k_sngm", "Geología 1:10.000 SERNAGEOMIN (sector cubierto)", web(k, "geologia_10k_sngm", ["UNIDAD", "Cod", "cut"], "geojson"),
          "Polygon", "UNIDAD", "categoría")


# ---------------------------------------------------------------- suelos
CLASES = {"I": 1, "II": 2, "III": 3, "IV": 4, "V": 5, "VI": 6, "VII": 7, "VIII": 8}


def suelos():
    parts = []
    for f in sorted(RAW.glob("cus_ciren_*.geojson")):
        g = read(f.stem)
        g["estudio"] = f.stem.replace("cus_ciren_", "")
        parts.append(g)
    g = gpd.GeoDataFrame(pd.concat(parts, ignore_index=True), crs=4326)
    g["clase"] = g["textcaus"].astype("string").str.strip().str.upper()
    g["clase_num"] = g["clase"].map(lambda c: CLASES.get(str(c).split("-")[0].strip(), None) if c is not pd.NA else None)
    g["agricola_I_III"] = g["clase_num"].between(1, 3)
    g["area_ha"] = g.to_crs(32719).area / 1e4
    g = add_cut(g)
    g = g[["mslink", "clase", "clase_num", "agricola_I_III", "area_ha", "estudio", "cut", "geometry"]]
    save(g, "suelos_capacidad_uso_ciren")
    layer("suelos_capacidad_uso_ciren", "Capacidad de uso del suelo (CIREN, clases I-VIII)", web(g, "suelos_capacidad_uso_ciren",
          ["clase", "clase_num", "cut"], "pmtiles", 6, 13), "Polygon", "clase_num", "clase (1=mejor, 8=sin uso agrícola)")
    r = g.groupby(["cut", "clase"], dropna=False)["area_ha"].sum().unstack(fill_value=0)
    r.columns = [f"ha_clase_{c}" for c in r.columns]
    r["ha_I_III"] = g[g.agricola_I_III].groupby("cut")["area_ha"].sum().reindex(r.index).fillna(0)
    r.reset_index().to_parquet(T / "suelos_capacidad_uso_por_comuna.parquet", index=False)


# ---------------------------------------------------------------- agro / uso de suelo
def conaf():
    parts = []
    for f in sorted(RAW.glob("conaf_cambio_uso_*.geojson")):
        parts.append(read(f.stem))
    g = gpd.GeoDataFrame(pd.concat(parts, ignore_index=True), crs=4326)
    g = add_cut(g, "cod_com")
    g["agro_a_urbano"] = (g["uso_ipcc01"] == "Tierras de Cultivo") & (g["uso_ipcc19"] == "Asentamientos")
    g["nuevo_urbano"] = (g["uso_ipcc01"] != "Asentamientos") & (g["uso_ipcc19"] == "Asentamientos")
    g = g.drop(columns=[c for c in ["objectid"] if c in g.columns])
    save(g, "uso_suelo_conaf_2001_2019")
    layer("uso_suelo_conaf_2001_2019", "Uso de suelo CONAF 2001→2019 (RM y Valparaíso)", web(g, "uso_suelo_conaf_2001_2019",
          ["uso_ipcc01", "uso_ipcc19", "agro_a_urbano", "nuevo_urbano", "cut"], "pmtiles", 7, 13), "Polygon", "uso_ipcc19", "categoría IPCC")


def censoagro():
    tabs = []
    for f in sorted(RAW.glob("censoagro_distrito_*.geojson")):
        g = gpd.read_file(f, engine="pyogrio", ignore_geometry=True)
        tema = f.stem.replace("censoagro_distrito_", "")
        num = [c for c in g.columns if pd.api.types.is_numeric_dtype(g[c]) and c not in ("objectid", "shape_area", "shape_leng")]
        a = g.groupby("codcom")[num].sum()
        a.columns = [f"{tema}__{c}" for c in a.columns]
        tabs.append(a)
    if not tabs:
        return
    t = pd.concat(tabs, axis=1).reset_index().rename(columns={"codcom": "cut"})
    t["cut"] = t["cut"].astype(str).str.zfill(5)
    t.to_parquet(T / "censo_agropecuario_2021_por_comuna.parquet", index=False)
    w = comunas().merge(t, on="cut", how="left")
    w["geometry"] = w.geometry.simplify(0.002)
    keep = ["cut", "comuna"] + [c for c in t.columns if c.endswith(("sup_riego", "goteo", "tot_bovino")) or c.startswith(("frutales_mayores__", "vinas__", "hortalizas__"))][:12]
    layer("censo_agropecuario_comuna", "Censo Agropecuario 2021 por comuna", web(w, "censo_agropecuario_comuna", keep, "geojson"),
          "Polygon", "riego__sup_riego", "ha regadas")
    print("ok censo agro", t.shape)


# ---------------------------------------------------------------- agua
def agua():
    specs = [("dga_decretos_escasez_hidrica", "dga_escasez_hidrica", "Decretos de escasez hídrica (DGA)", "COD_COM", ["NUM_DECRETO", "FECHA_DECRETO", "VIGENTE", "COMUNA", "NOM_CUEN", "cut"], "VIGENTE"),
             ("dga_red_hidrometrica", "dga_red_hidrometrica", "Red hidrométrica DGA (fluviométricas, pozos, meteo…)", "COD_COM", ["NOM_ESTACION", "TIPO_ESTACION", "VIGENCIA", "COD_BNA", "NOM_CUEN", "cut"], "TIPO_ESTACION"),
             ("dga_declaracion_de_agotamiento", "dga_agotamiento", "Declaraciones de agotamiento de cauces (DGA)", None, None, None),
             ("dga_areas_de_restriccion_y_zonas_de_prohibicion", "dga_restriccion_prohibicion", "Áreas de restricción y zonas de prohibición de acuíferos (DGA)", None, None, None),
             ("dga_acuiferos_protegidos", "dga_acuiferos_protegidos", "Acuíferos protegidos (humedales altoandinos, DGA)", None, None, None),
             ("dga_decretos_caudales_de_reserva", "dga_caudales_reserva", "Decretos de caudales de reserva (DGA)", None, None, None),
             ("doh_apr", "apr", "Agua Potable Rural (APR, DOH)", None, None, None),
             ("doh_embalses", "embalses", "Catastro de embalses (DOH)", None, None, None)]
    for raw, name, nombre, cutcol, cols, color in specs:
        if not (RAW / f"{raw}.geojson").exists():
            print("falta", raw)
            continue
        g = read(raw)
        for c in list(g.columns):
            if c.upper() in ("SHAPE", "OGC_FID", "SHAPE_LENGTH", "SHAPE_AREA", "SHAPE_STAREA__", "SHAPE_STLENGTH__"):
                g = g.drop(columns=c)
            elif c.upper().startswith("FECHA") and pd.api.types.is_numeric_dtype(g[c]):
                g[c] = pd.to_datetime(g[c], unit="ms", errors="coerce").dt.date.astype("string")
        g = add_cut(g, cutcol)
        save(g, name)
        if cols is None:
            cols = [c for c in g.columns if c != "geometry"][:10] + ["cut"]
            color = cols[1] if len(cols) > 1 else "cut"
        gt = g.geom_type.iloc[0].replace("Multi", "")
        if gt == "Polygon":
            g = g.copy()
            g["geometry"] = g.geometry.simplify(0.0005)
        layer(name, nombre, web(g, name, cols, "auto", 4, 12), gt, color, "categoría")


# ---------------------------------------------------------------- energía (OSM)
def _num(v):
    import re
    m = re.match(r"\s*([\d.]+)\s*(MW|kW|GW)?", str(v or ""), re.I)
    if not m:
        return None
    x = float(m.group(1))
    u = (m.group(2) or "MW").upper()
    return x / 1000 if u == "KW" else x * 1000 if u == "GW" else x


def energia():
    from shapely.geometry import LineString, Point
    O = T / "raw/osm"
    if (O / "plantas.json").exists():
        el = json.loads((O / "plantas.json").read_text())["elements"]
        rows = []
        for e in el:
            c = (e["lat"], e["lon"]) if "lat" in e else (e.get("center", {}).get("lat"), e.get("center", {}).get("lon"))
            if c[0] is None:
                continue
            t = e.get("tags", {})
            rows.append({"osm_id": f"{e['type'][0]}{e['id']}", "name": t.get("name"), "plant_source": t.get("plant:source"),
                         "plant_method": t.get("plant:method"), "plant_output_mw": _num(t.get("plant:output:electricity")),
                         "operator": t.get("operator"), "start_date": t.get("start_date"), "geometry": Point(c[1], c[0])})
        g = add_cut(gpd.GeoDataFrame(rows, crs=4326))
        save(g, "energia_plantas_osm")
        layer("energia_plantas_osm", "Centrales de generación (OSM)", web(g, "energia_plantas_osm", ["name", "plant_source", "plant_output_mw", "operator", "cut"], "geojson"),
              "Point", "plant_source", "fuente")
    if (O / "lineas.json").exists() and (O / "lineas.json").stat().st_size > 5000:
        el = json.loads((O / "lineas.json").read_text())["elements"]
        rows = []
        for e in el:
            if "geometry" not in e:
                continue
            t = e.get("tags", {})
            v = str(t.get("voltage", "")).split(";")[0]
            rows.append({"osm_id": f"w{e['id']}", "voltage_kv": float(v) / 1000 if v.replace(".", "").isdigit() else None,
                         "operator": t.get("operator"), "name": t.get("name"),
                         "geometry": LineString([(p["lon"], p["lat"]) for p in e["geometry"]])})
        g = gpd.GeoDataFrame(rows, crs=4326)
        g["cut"] = pd.NA
        g = add_cut(g)
        save(g, "energia_lineas_osm")
        layer("energia_lineas_osm", "Líneas de transmisión >=66 kV (OSM)", web(g, "energia_lineas_osm", ["voltage_kv", "operator", "name"], "auto", 4, 11),
              "LineString", "voltage_kv", "kV")


# ---------------------------------------------------------------- derechos de agua DGA
def _norm(x):
    import unicodedata
    return unicodedata.normalize("NFKD", str(x)).encode("ascii", "ignore").decode().strip().upper()


def derechos():
    """Une los xls regionales de Derechos Concedidos (DGA). UTM por huso/datum -> WGS84; cut por punto o por nombre de comuna."""
    import numpy as np
    from pyproj import Transformer
    parts = []
    for f in sorted((T / "raw/dga_derechos").glob("Derechos_Concedidos_*_Region.xls")):
        try:
            d = pd.read_excel(f, header=6, engine="xlrd").dropna(axis=1, how="all")
        except Exception as e:  # noqa: BLE001  (archivo incompleto)
            print("salta", f.name, e)
            continue
        d.columns = [" ".join(str(c).split()) for c in d.columns]
        d["archivo"] = f.stem
        parts.append(d)
    d = pd.concat(parts, ignore_index=True)
    col = {c.lower(): c for c in d.columns}
    def C(prefix):
        return next(v for k, v in col.items() if k.startswith(prefix.lower()))
    out = pd.DataFrame({
        "expediente": d[C("Código de Expediente")].astype(str).str.strip(),
        "region": d[C("Región")].astype(str).str.strip(), "comuna": d[C("Comuna")].astype(str).str.strip(),
        "solicitante": d[C("Nombre Solicitante")].astype(str).str.strip(),
        "fecha_resolucion": d[C("Fecha de Resolución")].astype(str).str.strip(),
        "tipo_derecho": d[C("Tipo Derecho")].astype(str).str.strip(), "naturaleza": d[C("Naturaleza del Agua")].astype(str).str.strip(),
        "uso": d[C("Uso del Agua")].astype(str).str.strip(), "ejercicio": d[C("Ejercicio del Derecho")].astype(str).str.strip(),
        "cuenca": d[C("Cuenca")].astype(str).str.strip(),
        "caudal": pd.to_numeric(d[C("Caudal Anual Prom")].astype(str).str.strip().str.replace(",", "."), errors="coerce"),
        "unidad": d[C("Unidad de Caudal")].astype(str).str.strip(),
        "norte": pd.to_numeric(d[C("UTM Norte Captación")], errors="coerce"), "este": pd.to_numeric(d[C("UTM Este Captación")], errors="coerce"),
        "huso": pd.to_numeric(d[C("Huso")], errors="coerce"), "datum": pd.to_numeric(d[C("Datum")], errors="coerce"),
    })
    f = {"LT/S": 1, "L/S": 1, "M3/S": 1000, "LT/MIN": 1 / 60, "M3/H": 1000 / 3600, "M3/DIA": 1000 / 86400, "LT/H": 1 / 3600, "M3/AÑO": 1000 / 31536000}
    out["caudal_ls"] = out.caudal * out.unidad.str.upper().map(f)
    epsg = {(1984, 18): 32718, (1984, 19): 32719, (1956, 18): 24878, (1956, 19): 24879, (1969, 18): 29188, (1969, 19): 29189}
    lon = np.full(len(out), np.nan); lat = np.full(len(out), np.nan)
    ok = out.norte.between(3.5e6, 8.1e6) & out.este.between(1e5, 9e5)
    for (dat, hu), code in epsg.items():
        m = (ok & (out.datum == dat) & (out.huso == hu)).values
        if m.any():
            tr = Transformer.from_crs(code, 4326, always_xy=True)
            lon[m], lat[m] = tr.transform(out.este.values[m], out.norte.values[m])
    out["coord_ok"] = ~np.isnan(lon)
    g = gpd.GeoDataFrame(out, geometry=gpd.points_from_xy(lon, lat), crs=4326)
    g.loc[~g.coord_ok, "geometry"] = None
    g["cut"] = pd.NA
    has = g.coord_ok
    j = gpd.sjoin(g.loc[has, ["geometry"]], comunas()[["cut", "geometry"]], how="left", predicate="within")
    j = j[~j.index.duplicated()]
    g.loc[has, "cut"] = j["cut"]
    nm = dict(zip(comunas().comuna.map(_norm), comunas().cut))
    miss = g.cut.isna()
    g.loc[miss, "cut"] = g.loc[miss, "comuna"].map(_norm).map(nm)
    g["cut"] = g["cut"].astype("string")
    g = g.drop(columns=["norte", "este"])
    save(g, "derechos_agua")
    w = g[g.coord_ok]
    layer("derechos_agua", "Derechos de aprovechamiento de aguas concedidos (DGA, puntos de captación)",
          web(w, "derechos_agua", ["naturaleza", "uso", "tipo_derecho", "caudal_ls", "fecha_resolucion", "cut"], "auto", 5, 13),
          "Point", "naturaleza", "l/s (caudal_ls)", regiones=sorted(g.region.unique().tolist()))
    print("coord_ok", int(g.coord_ok.sum()), "de", len(g), "| unidades:", g.unidad.value_counts().head(6).to_dict())


def cuencas():
    for z, name, nombre in [("Cuencas_BNA.zip", "cuencas_bna", "Cuencas BNA (DGA)"), ("SubcuencasBNA.zip", "subcuencas_bna", "Subcuencas BNA (DGA)"),
                          ("Inventario-Publico-de-Glaciares-2022-v2.zip", "glaciares_2022", "Inventario Público de Glaciares 2022 (DGA)")]:
        p = T / "raw/dga_zip" / z
        if not p.exists():
            continue
        import zipfile
        try:
            names = zipfile.ZipFile(p).namelist()
        except zipfile.BadZipFile:
            print("zip incompleto", z)
            continue
        shps = [n for n in names if n.endswith(".shp")]
        print(z, shps[:5])
        shp = next((n for n in shps if "glac" in n.lower()), shps[0])
        g = gpd.read_file(f"/vsizip/{p}/{shp}", engine="pyogrio").to_crs(4326)
        g["geometry"] = g.geometry.make_valid()
        g["cut"] = pd.NA
        g = add_cut(g)
        save(g, name)
        g2 = g.copy(); g2["geometry"] = g2.geometry.simplify(0.002)
        cols = [c for c in g.columns if c != "geometry"][:6]
        layer(name, nombre, web(g2, name, cols, "geojson"), "Polygon", cols[0], "categoría")


def guardar_manifest():
    mf = T / "manifest.json"
    old = json.loads(mf.read_text()) if mf.exists() else {"categoria": "territorio", "capas": []}
    capas = {c["id"]: c for c in old.get("capas", [])}
    capas.update(MANIFEST)
    old["capas"] = list(capas.values())
    mf.write_text(json.dumps(old, ensure_ascii=False, indent=1))


STEPS = {"relaves": relaves, "mineria": mineria, "geologia": geologia, "suelos": suelos, "conaf": conaf,
         "censoagro": censoagro, "agua": agua, "energia": energia, "derechos": derechos, "cuencas": cuencas}

if __name__ == "__main__":
    for s in (sys.argv[1:] or STEPS):
        try:
            STEPS[s]()
        except Exception as e:  # noqa: BLE001
            import traceback
            traceback.print_exc()
            print("ERROR paso", s, e, flush=True)
        guardar_manifest()
