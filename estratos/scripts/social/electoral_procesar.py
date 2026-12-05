"""Resultados electorales SERVEL por comuna (CUT) para Infra Futuro.

Uso:
  uv run --with duckdb,pandas,pyarrow,openpyxl,xlrd scripts/social/electoral_procesar.py

Lee los archivos crudos de data/social/raw/electoral/ (descargados con
scripts/social/electoral_descargar.sh), agrega por comuna (y por local de votación),
empareja con data/social/ref/comunas_cut.csv por nombre normalizado dentro de la región,
y escribe:
  data/social/electoral/<eleccion>.parquet          (una fila por comuna x opción, formato largo)
  data/social/electoral/<eleccion>_locales.parquet  (una fila por local de votación x opción)
  data/social/electoral/electoral_comunas.parquet   (ancha, 346 comunas de referencia)
  data/social/electoral/cut_match_report.csv        (nombres SERVEL sin match)
Solo votos emitidos en Chile (el voto en el extranjero no tiene comuna).
"""
from __future__ import annotations

import re
import sys
import unicodedata
from pathlib import Path

import pandas as pd

ROOT = Path(__file__).resolve().parents[2]
RAW = ROOT / "data/social/raw/electoral"
OUT = ROOT / "data/social/electoral"
REF = ROOT / "data/social/ref/comunas_cut.csv"
CACHE = RAW / "_cache"


def norm(s) -> str:
    s = str(s or "").strip().lower()
    s = unicodedata.normalize("NFKD", s)
    s = "".join(c for c in s if not unicodedata.combining(c))
    s = s.replace("'", "").replace("’", "")
    s = re.sub(r"[^a-z0-9]+", " ", s).strip()
    return s


# Variantes SERVEL -> nombre normalizado de la tabla de referencia
ALIAS = {
    "aisen": "aysen",
    "llaillay": "llay llay",
    "paiguano": "paihuano",
    "trehuaco": "treguaco",
    "coihaique": "coyhaique",
    "cabo de hornos": "cabo de hornos",
    "cabo de hornos ex navarino": "cabo de hornos",
    "navarino": "cabo de hornos",
    "antartica": "antartica",
    "antartica chilena": "antartica",
    "la calera": "calera",
    "calera": "calera",
    "ohiggins": "ohiggins",
    "marchigue": "marchigue",
    "marchihue": "marchigue",
    "san juan de la costa": "san juan de la costa",
    "til til": "tiltil",
    "tiltil": "tiltil",
    "los alamos": "los alamos",
    "la ligua": "la ligua",
    "padre las casas": "padre las casas",
    "puerto natales": "natales",
    "isla de pascua": "isla de pascua",
    "juan fernandez": "juan fernandez",
}

# Región SERVEL (nombre) -> cut_region. Se resuelve por nombre normalizado con palabras clave.
REGION_KEYS = [
    ("arica", "15"), ("tarapaca", "01"), ("antofagasta", "02"), ("atacama", "03"),
    ("coquimbo", "04"), ("valparaiso", "05"), ("metropolitana", "13"), ("higgins", "06"),
    ("libertador", "06"), ("maule", "07"), ("nuble", "16"), ("biobio", "08"), ("bio bio", "08"),
    ("araucania", "09"), ("los rios", "14"), ("los lagos", "10"), ("aysen", "11"), ("aisen", "11"),
    ("magallanes", "12"),
]


def region_code(name) -> str | None:
    n = norm(name)
    if re.fullmatch(r"\d+", n):
        return f"{int(n):02d}"
    for k, c in REGION_KEYS:
        if k in n:
            return c
    return None


def load_ref() -> pd.DataFrame:
    ref = pd.read_csv(REF, dtype={"cut": str, "cut_region": str, "cut_provincia": str})
    ref["key"] = ref["comuna"].map(norm).map(lambda x: ALIAS.get(x, x))
    return ref


def match_cut(df: pd.DataFrame, ref: pd.DataFrame, eleccion: str, report: list) -> pd.DataFrame:
    """df con columnas region, comuna -> agrega cut. Empareja dentro de la región, con respaldo nacional."""
    combos = df[["region", "comuna"]].drop_duplicates().copy()
    combos["cut_region"] = combos["region"].map(region_code)
    combos["key"] = combos["comuna"].map(norm).map(lambda x: ALIAS.get(x, x))
    by_reg = {(r.cut_region, r.key): r.cut for r in ref.itertuples()}
    by_name = ref.groupby("key")["cut"].agg(list).to_dict()
    cuts = []
    for r in combos.itertuples():
        c = by_reg.get((r.cut_region, r.key))
        if c is None and len(by_name.get(r.key, [])) == 1:
            c = by_name[r.key][0]  # región SERVEL distinta (ej. Ñuble antes de 2018)
        if c is None:
            report.append({"eleccion": eleccion, "region": r.region, "comuna": r.comuna, "key": r.key})
        cuts.append(c)
    combos["cut"] = cuts
    return df.merge(combos[["region", "comuna", "cut"]], on=["region", "comuna"], how="left")


def read_sheet(path: Path, sheet) -> pd.DataFrame:
    CACHE.mkdir(exist_ok=True)
    cp = CACHE / (re.sub(r"\W+", "_", f"{path.parent.name}_{path.stem}_{sheet}") + ".parquet")
    if cp.exists() and cp.stat().st_mtime > path.stat().st_mtime:
        return pd.read_parquet(cp)
    print(f"  leyendo {path.name}[{sheet}] ...", flush=True)
    d = pd.read_excel(path, sheet_name=sheet, engine="openpyxl")
    d = d.loc[:, [c for c in d.columns if not str(c).startswith("Unnamed")]]
    for c in d.columns:
        if d[c].dtype == object:
            d[c] = d[c].map(lambda v: None if v is None or (isinstance(v, float) and v != v) else str(v))
    d.to_parquet(cp, index=False)
    return d


def pick(cols, *cands):
    low = {norm(c): c for c in cols}
    for cand in cands:
        if norm(cand) in low:
            return low[norm(cand)]
    raise KeyError(f"ninguna de {cands} en {list(cols)}")


def standardize(d: pd.DataFrame) -> pd.DataFrame:
    """Lleva una tabla por mesa x opción al esquema: region, comuna, local, mesa_id, electores, nro, opcion, votos."""
    cols = d.columns
    out = pd.DataFrame({
        "region": d[pick(cols, "Región", "region", "Nro. Región")],
        "comuna": d[pick(cols, "Comuna", "comuna")],
        "local": d[pick(cols, "Local", "local_votacion")],
        "electores": pd.to_numeric(d[pick(cols, "Electores", "electores")], errors="coerce"),
        "nro": pd.to_numeric(d[pick(cols, "Nro. en Voto", "Nro.voto", "nro_en_voto", "Nro. Voto")], errors="coerce"),
        "opcion": d[pick(cols, "Opción", "Opción Constitución Política", "Opción Tipo Organo", "nombre_candidato", "Candidato")],
        "votos": pd.to_numeric(d[pick(cols, "Votos TRICEL", "votos_preliminares", "Votos", "Votos TER")], errors="coerce").fillna(0),
    })
    mcol = [c for c in cols if norm(c) in ("cod mesa",)]
    if mcol:
        out["mesa_id"] = d[mcol[0]].map(str)
    else:
        parts = [pick(cols, "Comuna", "comuna"), pick(cols, "Local", "local_votacion"), pick(cols, "Mesa", "mesa")]
        tm = [c for c in cols if norm(c) == "tipo mesa"]
        out["mesa_id"] = d[parts + tm].apply(lambda col: col.map(str)).agg("|".join, axis=1)
    return out


def aggregate(m: pd.DataFrame, ref, eleccion, report, slug_map=None):
    """m estandarizado -> (comunas_largo, locales_largo)."""
    m = m[m["comuna"].notna()].copy()
    m = match_cut(m, ref, eleccion, report)
    m["opcion"] = m["opcion"].astype(str).str.strip()
    kind = m["nro"].map(lambda n: "nulos" if n == 900 else "blancos" if n == 901 else ("total" if n is not None and n >= 902 else "opcion"))
    m = m[kind != "total"].assign(kind=kind[kind != "total"])
    out = {}
    for level, keys in (("comuna", ["cut", "region", "comuna"]), ("local", ["cut", "region", "comuna", "local"])):
        inscritos = m.drop_duplicates("mesa_id").groupby(keys, dropna=False)["electores"].sum().rename("inscritos")
        mesas = m.groupby(keys, dropna=False)["mesa_id"].nunique().rename("mesas")
        tot = m.pivot_table(index=keys, columns="kind", values="votos", aggfunc="sum", fill_value=0)
        tot = tot.rename(columns={"opcion": "validos"})
        opt = m[m.kind == "opcion"].groupby(keys + ["nro", "opcion"], dropna=False)["votos"].sum().reset_index()
        g = opt.merge(tot.reset_index(), on=keys).merge(inscritos.reset_index(), on=keys).merge(mesas.reset_index(), on=keys)
        g["emitidos"] = g["validos"] + g["nulos"] + g["blancos"]
        g["pct_validos"] = 100 * g["votos"] / g["validos"].where(g["validos"] > 0)
        g["participacion_pct"] = 100 * g["emitidos"] / g["inscritos"].where(g["inscritos"] > 0)
        g["opcion_slug"] = g["opcion"].map(lambda s: (slug_map or {}).get(s, norm(s).replace(" ", "_")))
        g.insert(0, "eleccion", eleccion)
        out[level] = g
    return out["comuna"], out["local"]


def _sheet_rows(wb, name, header_first):
    rows, hdr = [], None
    for r in wb[name].iter_rows(values_only=True):
        if hdr is None:
            if r and r[0] == header_first:
                hdr = list(r)
            continue
        if any(v is not None for v in r):
            rows.append(r)
    return pd.DataFrame(rows, columns=hdr)


def pleb2023(paths, ref, report, wide, fecha):
    """Plebiscito 2023: archivo SERVEL 'DatosPlebiscito' (vía repo bastianolea) con hojas formateadas.
    Votos por comuna desde 'Votación comunal en Chile'; inscritos/votantes por mesa desde 'Participación en Chile'.
    Respaldo: agregado comunal ya procesado por bastianolea (sin inscritos)."""
    eid = "pleb2023"
    slugs = {"A FAVOR": "afavor", "EN CONTRA": "encontra"}
    try:
        import openpyxl
        wb = openpyxl.load_workbook(paths[0], read_only=True)
        v = _sheet_rows(wb, "Votación comunal en Chile", "Nro Región")
        p = _sheet_rows(wb, "Participación en Chile", "Nro.Región")
        p = p[p["Comuna"].notna()]
        ins = p.groupby(["Región", "Comuna"]).agg(inscritos=("Inscritos", "sum"), votantes=("Votantes", "sum"),
                                                 mesas=("Mesa", "count")).reset_index()
        loc = p.groupby(["Región", "Comuna", "Local"]).agg(inscritos=("Inscritos", "sum"), votantes=("Votantes", "sum"),
                                                          mesas=("Mesa", "count")).reset_index()
        v = v[v["Comuna"].notna()].merge(ins, on=["Región", "Comuna"], how="left")
        m = pd.DataFrame({"region": v["Región"], "comuna": v["Comuna"], "local": "(agregado comunal)",
                          "mesa_id": v["Región"].astype(str) + "|" + v["Comuna"].astype(str),
                          "electores": pd.to_numeric(v["inscritos"], errors="coerce"),
                          "nro": v["Opciones"].map({"A FAVOR": 1, "EN CONTRA": 2, "VOTOS NULOS": 900, "VOTOS EN BLANCO": 901}),
                          "opcion": v["Opciones"], "votos": pd.to_numeric(v["Votos"], errors="coerce").fillna(0)})
        com, _ = aggregate(m, ref, eid, report, slugs)
        com = com.drop(columns=["mesas"]).merge(
            match_cut(ins.rename(columns={"Región": "region", "Comuna": "comuna"}), ref, eid + "_part", report)[["cut", "votantes", "mesas"]],
            on="cut", how="left")
        com["participacion_pct"] = 100 * com["votantes"] / com["inscritos"]
        loc = match_cut(loc.rename(columns={"Región": "region", "Comuna": "comuna", "Local": "local"}), ref, eid + "_loc", report)
        loc["participacion_pct"] = 100 * loc["votantes"] / loc["inscritos"]
        loc.to_parquet(OUT / f"{eid}_locales.parquet", index=False)
        url = "https://github.com/bastianolea/plebiscitos_chile/raw/main/datos/originales/2023_PlebiscitoConstitucional_DatosPlebiscito.xlsx"
        cols = ["inscritos", "validos", "nulos", "blancos", "emitidos", "participacion_pct"]
        print(f"[{eid}] hoja comunal + participación por mesa: mesas={len(p)}")
    except Exception as e:  # noqa: BLE001
        print(f"[{eid}] archivo completo no disponible ({e!r}); uso respaldo parquet")
        g = pd.read_parquet(RAW / "gh_bastianolea_plebiscito_2023_comunas.parquet")
        g = g[g["comuna"].notna()].copy()
        m = pd.DataFrame({"region": g["region"], "comuna": g["comuna"], "local": "(sin dato)",
                          "mesa_id": g["region"].astype(str) + "|" + g["comuna"].astype(str), "electores": float("nan"),
                          "nro": g["opciones"].map({"A Favor": 1, "En Contra": 2, "Votos Nulos": 900, "Votos En Blanco": 901}),
                          "opcion": g["opciones"].str.upper(), "votos": g["votos"].fillna(0)})
        com, _ = aggregate(m, ref, eid, report, slugs)
        com = com.drop(columns=["inscritos", "mesas", "participacion_pct"])
        url = "https://github.com/bastianolea/plebiscitos_chile/raw/main/datos/plebiscito_2023_comunas.parquet"
        cols = ["validos", "nulos", "blancos", "emitidos"]
    com["fecha"], com["fuente_url"] = fecha, url
    com.to_parquet(OUT / f"{eid}.parquet", index=False)
    c = com[com["cut"].notna()]
    base = c.drop_duplicates("cut").set_index("cut")[cols]
    base.columns = [f"{eid}_{k}" for k in base.columns]
    pct = c.pivot_table(index="cut", columns="opcion_slug", values="pct_validos", aggfunc="first")
    pct.columns = [f"{eid}_{k}_pct" for k in pct.columns]
    print(f"[{eid}] comunas con cut={c['cut'].nunique()}; filas={len(com)}")
    return wide.merge(base.join(pct).reset_index(), on="cut", how="left")


ELECCIONES = [
    # id, archivo, hoja, fecha, url
    ("pleb2020", "Resultados-Plebiscito-Constitucion-Politica-2020.xlsx", "Chile", "2020-10-25",
     "https://www.servel.cl/wp-content/uploads/2022/12/Resultados-Plebiscito-Constitucion-Politica-2020.xlsx",
     {"APRUEBO": "apruebo", "RECHAZO": "rechazo"}),
    ("pleb2020_organo", "org2020/Resultados Plebiscito Tipo Organo 2020.xlsx", "Chile", "2020-10-25",
     "https://www.servel.cl/wp-content/uploads/2022/12/Resultados_Plebiscito_Tipo_Organo_2020.zip",
     {"CONVENCIÓN MIXTA CONSTITUCIONAL": "mixta", "CONVENCIÓN CONSTITUCIONAL": "constitucional"}),
    ("pleb2022", "Resultados-Plebiscito-Constitucional-2022.xlsx", "Chile", "2022-09-04",
     "https://www.servel.cl/wp-content/uploads/2023/01/Resultados-Plebiscito-Constitucional-2022.xlsx",
     {"APRUEBO": "apruebo", "RECHAZO": "rechazo"}),
    ("pleb2023", "2023_PlebiscitoConstitucional_DatosPlebiscito.xlsx", None, "2023-12-17",
     "https://github.com/bastianolea/plebiscitos_chile/raw/main/datos/originales/2023_PlebiscitoConstitucional_DatosPlebiscito.xlsx",
     {"A FAVOR": "afavor", "EN CONTRA": "encontra"}),
    ("pres2025_v1", "pres2025_v1/**/*En_Chile*.xlsx", None, "2025-11-16",
     "https://www.servel.cl/wp-content/uploads/2025/11/PRELIMINARES_PRESIDENTE_DE_LA_REPUBLICA.zip", None),
    ("pres2025_v2", "segvot2025/Datos_SegundaVotacion/PRELIMINARES_PRESIDENTE_DE_LA_REPUBLICA_En_Chile.xlsx", None, "2025-12-14",
     "https://www.servel.cl/wp-content/uploads/2025/12/Datos_SegundaVotacion-1.zip", None),
]


def cand_slug(name: str) -> str:
    """'JOSE ANTONIO KAST RIST' -> 'kast'. Usa el penúltimo token (primer apellido)."""
    n = norm(name)
    for k, v in (("kaiser", "kaiser"), ("mayne", "mayne_nicholls"), ("enriquez", "enriquez_ominami")):
        if k in n.split():
            return v
    t = n.split()
    return t[-2] if len(t) >= 3 else (t[-1] if t else "x")


def main(only=None):
    OUT.mkdir(parents=True, exist_ok=True)
    ref = load_ref()
    report = []
    wide = ref[["cut", "comuna", "region"]].copy()
    resumen = []
    for eid, fname, sheet, fecha, url, slugs in ELECCIONES:
        if only and eid not in only:
            continue
        paths = sorted(RAW.glob(fname))
        if eid == "pleb2023":
            wide = pleb2023(paths, ref, report, wide, fecha)
            continue
        import zipfile
        if paths and not zipfile.is_zipfile(paths[0]):
            print(f"[{eid}] {paths[0].name} incompleto o corrupto, se ignora")
            paths = []
        if not paths:
            print(f"[{eid}] falta {fname}, se omite")
            continue
        path = paths[0]
        try:
            if sheet is None:
                import openpyxl
                wb = openpyxl.load_workbook(path, read_only=True)
                names = wb.sheetnames
                wb.close()
                sheet = next((s for s in names if "chile" in norm(s)), names[0])
            d = read_sheet(path, sheet)
            m = standardize(d)
        except Exception as e:  # noqa: BLE001
            print(f"[{eid}] ERROR {e!r}")
            continue
        if slugs is None:
            slugs = {o: cand_slug(o) for o in m.loc[m["nro"] < 900, "opcion"].astype(str).str.strip().unique()}
        com, loc = aggregate(m, ref, eid, report, slugs)
        com["fecha"] = fecha
        com["fuente_url"] = url
        com.to_parquet(OUT / f"{eid}.parquet", index=False)
        loc.to_parquet(OUT / f"{eid}_locales.parquet", index=False)
        n_com = com[["region", "comuna"]].drop_duplicates()
        n_ok = com.loc[com["cut"].notna(), "cut"].nunique()
        print(f"[{eid}] comunas SERVEL={len(n_com)} con cut={n_ok}; filas={len(com)}; locales={loc['local'].nunique()}")
        # ancha
        c = com[com["cut"].notna()]
        base = c.drop_duplicates("cut").set_index("cut")[["inscritos", "validos", "nulos", "blancos", "emitidos", "participacion_pct"]]
        base.columns = [f"{eid}_{k}" for k in base.columns]
        pct = c.pivot_table(index="cut", columns="opcion_slug", values="pct_validos", aggfunc="first")
        pct.columns = [f"{eid}_{k}_pct" for k in pct.columns]
        wide = wide.merge(base.join(pct).reset_index(), on="cut", how="left")
        resumen.append((eid, len(com), n_ok, len(n_com)))
    if only is None and (RAW / "Locales_Plebiscito_2023.xlsx").exists():
        lo = pd.read_excel(RAW / "Locales_Plebiscito_2023.xlsx", sheet_name="resumen Chile")
        lo.columns = ["nro_region", "region", "junta_electoral", "comuna", "circ_electoral", "local", "direccion", "mesas"]
        lo = lo[lo["comuna"].notna()]
        lo = match_cut(lo, ref, "locales2023", report)
        lo["fuente_url"] = "https://www.servel.cl/wp-content/uploads/2023/11/Locales_Plebiscito_2023.xlsx"
        lo.to_parquet(OUT / "locales_votacion_2023.parquet", index=False)
        print(f"[locales2023] filas={len(lo)} con cut={lo['cut'].notna().sum()}")
    if only is None:
        wide.to_parquet(OUT / "electoral_comunas.parquet", index=False)
        pd.DataFrame(report).to_csv(OUT / "cut_match_report.csv", index=False)
        print("ancha:", wide.shape, "sin match:", len(report))
        for r in report:
            print("  sin match:", r)


if __name__ == "__main__":
    main(set(sys.argv[1:]) or None)
