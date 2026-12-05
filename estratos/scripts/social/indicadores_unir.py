"""Une todos los indicadores por fuente sobre las 346 comunas de la referencia (una fila por cut).

uv run --with duckdb,pandas,pyarrow,openpyxl,xlrd scripts/social/indicadores_unir.py
"""
import sys, pathlib
sys.path.insert(0, str(pathlib.Path(__file__).parent))
import pandas as pd
from indicadores_comun import OUT, ref

FUENTES = ["casen_sae_pobreza", "sinim", "cead_delitos"]
base = ref()[["cut", "comuna", "cut_region", "region", "poblacion_censo2024"]]
for f in FUENTES:
    p = OUT / f"{f}.parquet"
    if not p.exists():
        print("falta", p); continue
    d = pd.read_parquet(p)
    assert not d["cut"].duplicated().any()
    base = base.merge(d, on="cut", how="left")
    print(f, "cobertura:", base[d.columns[1]].notna().sum(), "/", len(base))
assert len(base) == 346 and not base["cut"].duplicated().any()
base.to_parquet(OUT / "indicadores_comunales.parquet", index=False)
print("->", OUT / "indicadores_comunales.parquet", base.shape)
