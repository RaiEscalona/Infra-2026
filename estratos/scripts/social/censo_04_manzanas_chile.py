"""Censo 2024: base por manzana/entidad de todo Chile (tabla, sin geometría) a Parquet con `cut` y `manzent`.

Entrada: data/social/raw/censo2024/manzana/Base_manzana_entidad_CPV24.csv (unzip de Base_manzana_entidad_CPV24.zip).
Salida: data/social/censo/censo2024_manzanas_chile.parquet. Une a la capa _Manzanas de la cartografía de cada región
por MANZENT. '*' (suprimido) queda NULL.
Uso: uv run --with duckdb python -I scripts/social/censo_04_manzanas_chile.py
"""
from pathlib import Path

import duckdb

R = Path(__file__).resolve().parents[2] / "data/social"
CSV = R / "raw/censo2024/manzana/Base_manzana_entidad_CPV24.csv"
con = duckdb.connect()
con.execute(f"create table crudo as select * from read_csv('{CSV}', delim=';', header=true, all_varchar=true)")
cols = [r[0] for r in con.execute("describe crudo").fetchall()]
conteos = [c for c in cols if c.startswith("n_")]
proms = [c for c in cols if c.startswith("prom_")]
texto = [c for c in cols if c not in conteos and c not in proms and c not in ("CUT", "MANZENT")]
con.execute(f"""copy (select lpad(CUT, 5, '0') as cut, MANZENT as manzent, {', '.join(texto)},
    {', '.join(f'try_cast({c} as bigint) as {c}' for c in conteos)},
    {', '.join(f"try_cast(replace({c}, ',', '.') as double) as {c}" for c in proms)}
    from crudo) to '{R}/censo/censo2024_manzanas_chile.parquet' (format parquet, compression zstd)""")
print(con.execute(f"select count(*), count(distinct cut), sum(n_per) from '{R}/censo/censo2024_manzanas_chile.parquet'").fetchall())
