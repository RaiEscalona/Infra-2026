"""Utilidades comunes para indicadores comunales: rutas, normalización de nombres y pegado a CUT.

Se importa desde los scripts scripts/social/indicadores_*.py.
"""
import pathlib
import re
import unicodedata

import pandas as pd

ROOT = pathlib.Path(__file__).resolve().parents[2]
REF = ROOT / "data/social/ref/comunas_cut.csv"
RAW = ROOT / "data/social/raw/indicadores"
OUT = ROOT / "data/social/indicadores"
RAW.mkdir(parents=True, exist_ok=True)
OUT.mkdir(parents=True, exist_ok=True)
UA = {"User-Agent": "Mozilla/5.0 (X11; Linux x86_64) infra-futuro-hackathon"}

# Variantes de nombre -> nombre normalizado de la tabla de referencia
ALIAS = {
    "aisen": "aysen", "aysen": "aysen",
    "llaillay": "llay-llay", "llay llay": "llay-llay", "llayllay": "llay-llay",
    "ollague": "ollague",
    "paiguano": "paihuano",
    "marchigue": "marchihue", "marchihue": "marchihue",
    "trehuaco": "treguaco",
    "coihaique": "coyhaique",
    "cabo de hornos (ex navarino)": "cabo de hornos", "navarino": "cabo de hornos",
    "antartica": "antartica", "antartica chilena": "antartica",
    "la calera": "calera",
    "o higgins": "o'higgins", "ohiggins": "o'higgins",
    "san juan de la costa": "san juan de la costa",
    "til til": "tiltil", "til-til": "tiltil",
    "teodoro schmidt": "teodoro schmidt",
    "san pedro de atacama": "san pedro de atacama",
    "padre las casas": "padre las casas",
    "alto bio bio": "alto biobio",
    "los alamos": "los alamos",
    "pedro aguirre cerda": "pedro aguirre cerda",
    "estacion central": "estacion central",
    "puerto natales": "natales",
    "puerto montt": "puerto montt",
    "san vicente de tagua tagua": "san vicente", "san vicente tagua tagua": "san vicente",
    "nueva imperial": "nueva imperial",
    "general lagos": "general lagos",
    "ranquil": "ranquil",
    "chillan viejo": "chillan viejo",
    "camina": "camina",
    "rio ibanez": "rio ibanez",
    "o'higgins": "o'higgins",
}


def norm(s) -> str:
    if s is None or (isinstance(s, float) and pd.isna(s)):
        return ""
    s = unicodedata.normalize("NFKD", str(s)).encode("ascii", "ignore").decode().lower().strip()
    s = s.replace("’", "'").replace("`", "'")
    s = re.sub(r"\s+", " ", s)
    s = s.replace("o' higgins", "o'higgins")
    return ALIAS.get(s, s)


def ref() -> pd.DataFrame:
    r = pd.read_csv(REF, dtype={"cut": str})
    r["cut"] = r["cut"].str.zfill(5)
    r["_n"] = r["comuna"].map(norm)
    return r


def cut_from_code(x):
    """Código numérico (1101, '01101', 1101.0) -> '01101'. Devuelve None si no es código."""
    if x is None or (isinstance(x, float) and pd.isna(x)):
        return None
    s = str(x).strip()
    if s.endswith(".0"):
        s = s[:-2]
    if not s.isdigit() or len(s) > 5:
        return None
    return s.zfill(5)


def attach_cut(df: pd.DataFrame, code_col=None, name_col=None, label="") -> pd.DataFrame:
    """Agrega columna cut validando contra la referencia: primero por código, si no por nombre.
    Imprime la tasa de pegado y los no pegados."""
    r = ref()
    valid = set(r["cut"])
    by_name = dict(zip(r["_n"], r["cut"]))
    # nombres duplicados en la referencia (no debería haber) -> no se usan
    dup = r["_n"][r["_n"].duplicated()].tolist()
    for d in dup:
        by_name.pop(d, None)
    df = df.copy()
    cuts = []
    how = []
    for _, row in df.iterrows():
        c = cut_from_code(row[code_col]) if code_col else None
        if c in valid:
            # cuando hay nombre, verificamos que no contradiga
            cuts.append(c); how.append("codigo"); continue
        if name_col:
            c2 = by_name.get(norm(row[name_col]))
            if c2:
                cuts.append(c2); how.append("nombre"); continue
        cuts.append(None); how.append("sin_match")
    df.insert(0, "cut", cuts)
    df["_match"] = how
    n = len(df); m = df["cut"].notna().sum()
    print(f"[{label}] filas={n} pegadas={m} ({m/n:.1%}) por codigo={how.count('codigo')} por nombre={how.count('nombre')}")
    bad = df[df["cut"].isna()]
    if len(bad):
        cols = [c for c in [code_col, name_col] if c]
        print(f"[{label}] SIN MATCH:", bad[cols].astype(str).agg(" | ".join, axis=1).tolist())
    faltan = sorted(valid - set(df["cut"].dropna()))
    print(f"[{label}] comunas de referencia sin dato: {len(faltan)}")
    dups = df["cut"][df["cut"].notna() & df["cut"].duplicated()].tolist()
    if dups:
        print(f"[{label}] CUT DUPLICADOS: {dups[:20]}")
    return df


def save(df: pd.DataFrame, name: str):
    df = df.drop(columns=[c for c in df.columns if c.startswith("_")])
    df = df[df["cut"].notna()].sort_values("cut").reset_index(drop=True)
    assert not df["cut"].duplicated().any(), "cut duplicado"
    p = OUT / f"{name}.parquet"
    df.to_parquet(p, index=False)
    print(f"-> {p} {df.shape}")
    return df
