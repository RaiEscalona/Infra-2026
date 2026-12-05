"""Mercado inmobiliario por comuna: avalúos fiscales SII y permisos de edificación INE.

Uso (desde la raíz del repo):
    uv run --with pandas,pyarrow,openpyxl,xlrd,requests python -I scripts/urbano/mercado.py

Fuentes:
- SII, Estadísticas de Bienes Raíces por comuna (CSV por región, último semestre):
  https://www.sii.cl/sobre_el_sii/estadisticas/estadisticas_bienes_raices_por_comuna.html
  CSV: https://www.sii.cl/sobre_el_sii/estadisticas/csv/ebbrrc_{1..16}.csv
- INE, Permisos de edificación, "Base Edificación" anual (zip):
  https://www.ine.gob.cl/estadisticas-por-tema/industria-energia-y-construccion/permisos-de-edificacion
  (listado obtenido con POST .../getArchivos/ idFolder=f32ef3d8-4aa8-4b72-afa3-c13cde3defb6)

Los archivos descargados se guardan tal cual en data/urbano/mercado/raw/ y no se
vuelven a bajar si ya existen y son válidos.
"""
from __future__ import annotations

import os
import io
import re
import sys
import time
import unicodedata
import urllib.parse
import zipfile
from pathlib import Path

import pandas as pd
import requests

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "data" / "urbano" / "mercado"
RAW = OUT / "raw"
REF = ROOT / "data" / "urbano" / "deficit_cualitativo_comunal.parquet"
UA = {"User-Agent": "Mozilla/5.0 (hackathon data script)"}

SII_CSV = "https://www.sii.cl/sobre_el_sii/estadisticas/csv/ebbrrc_{r}.csv"
INE_PAGE = "https://www.ine.gob.cl/estadisticas-por-tema/industria-energia-y-construccion/permisos-de-edificacion"
INE_FOLDER = "f32ef3d8-4aa8-4b72-afa3-c13cde3defb6"
INE_ANIOS = range(2019, 2026)


# ---------------------------------------------------------------- utilidades
def norm(s: str) -> str:
    s = unicodedata.normalize("NFKD", str(s)).encode("ascii", "ignore").decode()
    s = re.sub(r"[^A-Za-z0-9 ]", " ", s).upper()
    return re.sub(r"\s+", " ", s).strip()


# Diferencias de escritura entre fuentes y la tabla de referencia
ALIAS = {
    "AISEN": "AYSEN",
    "COIHAIQUE": "COYHAIQUE",
    "LLAY LLAY": "LLAILLAY",
    "LLAILLAY": "LLAILLAY",
    "PAIHUANO": "PAIGUANO",
    "MARCHIGUE": "MARCHIHUE",
    "CABO DE HORNOS": "CABO DE HORNOS",
    "CABO DE HORNOS NAVARINO": "CABO DE HORNOS",
    "NAVARINO": "CABO DE HORNOS",
    "TREHUACO": "TREGUACO",
    "TREGUACO": "TREGUACO",
    "ANTARTICA": "ANTARTICA",
    "PEDRO AGUIRRE CERDA": "PEDRO AGUIRRE CERDA",
    "SAN PEDRO DE LA PAZ": "SAN PEDRO DE LA PAZ",
    "ALTO BIOBIO": "ALTO BIOBIO",
    "ALTO BIO BIO": "ALTO BIOBIO",
    "O HIGGINS": "O HIGGINS",
    "PUERTO NATALES": "NATALES",
    "PORVENIR": "PORVENIR",
    "LA CALERA": "CALERA",
    "CALERA": "CALERA",
    "TILTIL": "TIL TIL",
    "TIL TIL": "TIL TIL",
    "TENO": "TENO",
    "RANQUIL": "RANQUIL",
    "SAN JAVIER": "SAN JAVIER",
    "SAN VICENTE DE TAGUA TAGUA": "SAN VICENTE",
    "SAN VICENTE": "SAN VICENTE",
    "CON CON": "CONCON",
    "CONCON": "CONCON",
    "ISLA DE PASCUA": "ISLA DE PASCUA",
    "LOS ALAMOS": "LOS ALAMOS",
    "PUQUELDON": "PUQUELDON",
    "QUINTA DE TILCOCO": "QUINTA DE TILCOCO",
    "SAAVEDRA": "PUERTO SAAVEDRA",
    "PUERTO SAAVEDRA": "PUERTO SAAVEDRA",
    "RIO IBANEZ": "RIO IBANEZ",
    "OHIGGINS": "O HIGGINS",
}


def ref_comunas() -> pd.DataFrame:
    ref = pd.read_parquet(REF, columns=["cut", "comuna"]).copy()
    ref["cut"] = ref["cut"].astype(str).str.zfill(5)
    ref["key"] = ref["comuna"].map(norm)
    return ref


def a_cut(nombres: pd.Series, ref: pd.DataFrame) -> pd.Series:
    keys = dict(zip(ref["key"], ref["cut"]))
    # alias aplicados en ambos sentidos sobre la referencia
    for a, b in ALIAS.items():
        if b in keys and a not in keys:
            keys[a] = keys[b]
        if a in keys and b not in keys:
            keys[b] = keys[a]
    return nombres.map(lambda n: keys.get(ALIAS.get(norm(n), norm(n)), keys.get(norm(n))))


def get(url: str, dest: Path, timeout: int = 60, **kw) -> Path:
    if dest.exists() and dest.stat().st_size > 0:
        return dest
    dest.parent.mkdir(parents=True, exist_ok=True)
    r = requests.get(url, headers=UA, timeout=timeout, **kw)
    r.raise_for_status()
    tmp = dest.with_suffix(dest.suffix + ".part")
    tmp.write_bytes(r.content)
    tmp.rename(dest)
    time.sleep(0.6)
    return dest


def num(x) -> float:
    """'6.626.295.398' -> 6626295398 ; '74%' -> 74 ; '0,70%' -> 0.70"""
    if x is None or (isinstance(x, float) and pd.isna(x)):
        return float("nan")
    s = str(x).strip().replace("%", "").replace(".", "").replace(",", ".")
    try:
        return float(s)
    except ValueError:
        return float("nan")


# ---------------------------------------------------------------------- SII
SII_COLS = {
    "PREDIOS TOTALES": [
        "predios_total", "predios_exentos", "predios_afectos", "pct_predios_exentos",
        "avaluo_total_mm", "avaluo_promedio_mm", "avaluo_mediana_mm",
        "avaluo_exento_mm", "contribucion_total_mm",
    ],
    "PREDIOS AGRÍCOLAS": [
        "predios_agricola", "predios_exentos_agricola", "predios_afectos_agricola",
        "pct_predios_exentos_agricola", "avaluo_agricola_mm", "avaluo_promedio_agricola_mm",
        "avaluo_mediana_agricola_mm", "avaluo_exento_agricola_mm", "contribucion_agricola_mm",
    ],
    "PREDIOS NO AGRÍCOLAS": [
        "predios_no_agricola", "predios_exentos_no_agricola", "predios_afectos_no_agricola",
        "pct_predios_exentos_no_agricola", "avaluo_no_agricola_mm",
        "avaluo_promedio_no_agricola_mm", "avaluo_mediana_no_agricola_mm",
        "avaluo_exento_no_agricola_mm", "contribucion_neta_no_agricola_mm",
        "sobretasa_fiscal_no_agricola_mm", "sobretasa_sitios_no_edificados_mm",
        "contribucion_total_no_agricola_mm",
    ],
    "DERECHOS DE ASEO": ["derechos_aseo_mm"],
}


def parse_sii(path: Path) -> tuple[pd.DataFrame, str]:
    lines = path.read_bytes().decode("utf-8-sig").splitlines()
    periodo = lines[1].split(";")[0].strip()
    rows: dict[str, dict] = {}
    seccion = None
    for ln in lines:
        c = [x.strip() for x in ln.split(";")]
        if c[0] == "" and len(c) > 2 and c[2] in SII_COLS:
            seccion = c[2]
            continue
        if c[0] == "NOMBRE COMUNA":
            if c[2] in SII_COLS:  # derechos de aseo trae el título en la cabecera
                seccion = c[2]
            continue
        if seccion is None or not c[0]:
            continue
        up = c[0].upper()
        if up.startswith(("TOTAL", "%REGI", "FUENTE", "NOTAS", "(")):
            if up.startswith("FUENTE"):
                seccion = None
            continue
        cols = SII_COLS[seccion]
        vals = [num(v) for v in c[2:2 + len(cols)]]
        rows.setdefault(c[0], {"comuna_sii": c[0]}).update(dict(zip(cols, vals)))
    return pd.DataFrame(rows.values()), periodo


def sii(ref: pd.DataFrame) -> pd.DataFrame:
    frames = []
    for r in range(1, 17):
        p = get(SII_CSV.format(r=r), RAW / "sii" / f"ebbrrc_{r}.csv", timeout=30)
        df, periodo = parse_sii(p)
        df["region_sii"] = r
        frames.append(df)
    df = pd.concat(frames, ignore_index=True)
    m = re.search(r"(PRIMER|SEGUNDO) SEMESTRE (\d{4})", periodo.upper())
    df["anio"] = int(m.group(2)) if m else pd.NA
    df["semestre"] = (1 if m.group(1) == "PRIMER" else 2) if m else pd.NA
    df["cut"] = a_cut(df["comuna_sii"], ref)
    falt = df[df["cut"].isna()]["comuna_sii"].tolist()
    if falt:
        print("SII sin CUT:", falt, file=sys.stderr)
    df = df.merge(ref[["cut", "comuna"]], on="cut", how="left")
    lead = ["cut", "comuna", "comuna_sii", "anio", "semestre", "region_sii"]
    df = df[lead + [c for c in df.columns if c not in lead]]
    for c in df.columns:
        if c.startswith(("predios_",)):
            df[c] = df[c].astype("Int64")
    return df.sort_values("cut", na_position="last").reset_index(drop=True)


# ---------------------------------------------------------------------- INE
def ine_urls() -> dict[int, str]:
    r = requests.post(f"{INE_PAGE}/getArchivos/", data={"idFolder": INE_FOLDER},
                      headers=UA, timeout=60)
    r.raise_for_status()
    out = {}
    for d in r.json().get("documento") or []:
        y = int(d["Titulo"].strip()[-4:])
        if y in INE_ANIOS:
            u = d["Url"].replace("http://", "https://")
            out[y] = urllib.parse.quote(u, safe=":/?=&_.-%")
    return out


def zip_ok(p: Path) -> bool:
    try:
        with zipfile.ZipFile(p) as z:
            return z.testzip() is None
    except Exception:
        return False


def leer_base_ine(zp: Path) -> pd.DataFrame:
    with zipfile.ZipFile(zp) as z:
        nombres = [n for n in z.namelist() if re.search(r"\.(csv|xlsx?|txt)$", n, re.I)]
        datos = [n for n in nombres if not re.search(r"(diccionario|manual|metodolog)", n, re.I)]
        n = max(datos, key=lambda n: z.getinfo(n).file_size)
        b = z.read(n)
    if n.lower().endswith((".xlsx", ".xls")):
        xl = pd.ExcelFile(io.BytesIO(b))
        hoja = next(h for h in xl.sheet_names if norm(h).startswith("EDIFIC"))
        return xl.parse(hoja)
    for enc in ("utf-8-sig", "latin1"):
        try:
            txt = b.decode(enc)
            break
        except UnicodeDecodeError:
            continue
    sep = ";" if txt[:2000].count(";") > txt[:2000].count(",") else ","
    return pd.read_csv(io.StringIO(txt), sep=sep, low_memory=False)


def ine(ref: pd.DataFrame) -> pd.DataFrame:
    urls = None
    frames = []
    for y in INE_ANIOS:
        zp = RAW / "ine" / f"base_edificacion_{y}.zip"
        if not zip_ok(zp):
            if os.environ.get("MERCADO_SIN_RED"):  # usar solo bases ya descargadas
                continue
            urls = urls or ine_urls()
            if y not in urls:
                print(f"INE {y}: no publicado", file=sys.stderr)
                continue
            if zp.exists():
                zp.unlink()
            try:
                get(urls[y], zp, timeout=900)
            except Exception as e:  # red lenta del INE
                print(f"INE {y}: falló descarga ({e})", file=sys.stderr)
                continue
        frames.append(agrega_ine(leer_base_ine(zp), y))
    df = pd.concat(frames, ignore_index=True)
    df = df.merge(ref[["cut", "comuna"]], on="cut", how="left")
    lead = ["cut", "comuna", "anio"]
    return df[lead + [c for c in df.columns if c not in lead]].sort_values(["cut", "anio"]).reset_index(drop=True)


def agrega_ine(raw: pd.DataFrame, anio: int) -> pd.DataFrame:
    """Base lineal INE: una fila por destino dentro de un permiso (Cod_comuna, folio).
    cod_destino 1xx = vivienda (habitacional)."""
    d = raw.rename(columns=str.lower)
    d = d[pd.to_numeric(d["cod_comuna"], errors="coerce").notna()].copy()
    d["cut"] = d["cod_comuna"].astype(int).astype(str).str.zfill(5)
    d["sup"] = pd.to_numeric(d["suma_total"], errors="coerce")
    d["und"] = pd.to_numeric(d["cantidad_unidad"], errors="coerce")
    hab = pd.to_numeric(d["cod_destino"], errors="coerce").between(100, 199)
    d["viv"] = d["und"].where(hab, 0)
    d["sup_hab"] = d["sup"].where(hab, 0)
    d["permiso"] = d["cut"] + "-" + d["folio"].astype(str) + "-" + d["mes"].astype(str)
    obra_nueva = d["tipo_permiso"].astype(str).str.upper().str.contains("NUEVA")
    d["permiso_nueva"] = d["permiso"].where(obra_nueva)
    out = d.groupby("cut", as_index=False).agg(
        n_permisos=("permiso", "nunique"), n_permisos_obra_nueva=("permiso_nueva", "nunique"),
        unidades=("und", "sum"), viviendas=("viv", "sum"),
        superficie_m2=("sup", "sum"), superficie_habitacional_m2=("sup_hab", "sum"))
    out.insert(1, "anio", anio)
    return out


def main() -> None:
    ref = ref_comunas()
    s = sii(ref)
    s.to_parquet(OUT / "sii_avaluos_comuna.parquet", index=False)
    print(f"SII: {len(s)} filas, {s['cut'].notna().sum()} con CUT, período {s['anio'].iloc[0]}-S{s['semestre'].iloc[0]}")
    try:
        i = ine(ref)
        i.to_parquet(OUT / "ine_permisos_comuna.parquet", index=False)
        print(f"INE: {len(i)} filas, {i['cut'].nunique()} comunas, años {sorted(i['anio'].unique())}")
    except Exception as e:
        print(f"INE no procesado: {e}", file=sys.stderr)


if __name__ == "__main__":
    main()
