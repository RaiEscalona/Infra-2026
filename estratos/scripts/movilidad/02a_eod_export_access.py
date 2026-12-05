"""Exporta tablas de la EOD 2012 Santiago (Access .accdb, SECTRA) a Parquet crudo.

Uso: uv run --with access-parser,pandas,pyarrow python -I scripts/movilidad/02a_eod_export_access.py
Entrada: data/movilidad/raw/eod/x/base_datos_eodStgo_2012.accdb
  (SECTRA, https://www.sectra.gob.cl/info-territorial/region-metropolitana-de-santiago/ -> "Base de Datos",
   Google Drive id 193675NwL6QNDs6VJFHU0mXiX5-6SdBPJ)
Salida: data/movilidad/raw/eod/tablas/<Tabla>.parquet
"""
import os, sys
import pandas as pd
from access_parser import AccessParser

ROOT = os.path.expanduser("~/proyectos/infra-futuro/data/movilidad/raw/eod")
os.makedirs(f"{ROOT}/tablas", exist_ok=True)
db = AccessParser(f"{ROOT}/x/base_datos_eodStgo_2012.accdb")
skip = lambda t: t.startswith("MSys") or t.startswith("f_")
tables = sys.argv[1:] or [t for t in db.catalog if not skip(t)]
for t in tables:
    try:
        d = db.parse_table(t)
        df = pd.DataFrame({k: pd.Series(v) for k, v in d.items()})
        for c in df.columns:
            if df[c].dtype == object:
                df[c] = df[c].astype("string")
        df.to_parquet(f"{ROOT}/tablas/{t.replace(' ', '_')}.parquet", index=False)
        print(t, df.shape, flush=True)
    except Exception as e:  # tabla rara: seguimos
        print("ERROR", t, e, flush=True)
