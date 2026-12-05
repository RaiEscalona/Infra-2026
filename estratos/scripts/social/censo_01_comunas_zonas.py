"""Censo 2024 (INE): indicadores por zona censal/localidad y por comuna (CUT) desde Base_zona_localidad_CPV24.

Entrada: data/social/raw/censo2024/zona/Base_zona_localidad_CPV24.csv (unzip de Base_zona_localidad_CPV24.zip).
Salidas:
  data/social/censo/censo2024_zonas.parquet    una fila por zona urbana / localidad rural (tabla, sin geometría),
                                               con ID_ZONA para unir a la capa de zonas de la cartografía.
  data/social/censo/censo2024_comunas.parquet  suma por CUT con indicadores derivados.
Si existe la cartografía de la RM (data/base/raw/censo/R13.zip, capa de zonas), además:
  data/social/censo/censo2024_zonas_rm.parquet (GeoParquet) y data/social/web/censo2024_zonas_rm.geojson.

Uso: uv run --with duckdb,geopandas,pyarrow python -I scripts/social/censo_01_comunas_zonas.py
Fuente: INE, Censo de Población y Vivienda 2024 (CC BY-SA 4.0).
"""
from pathlib import Path

import duckdb

RAIZ = Path(__file__).resolve().parents[2]
CSV = RAIZ / "data/social/raw/censo2024/zona/Base_zona_localidad_CPV24.csv"
OUT = RAIZ / "data/social/censo"
OUT.mkdir(parents=True, exist_ok=True)

con = duckdb.connect()
# Todo como texto: '*' marca valores suprimidos por el INE (quedan NULL); decimales con coma.
con.execute(f"create table crudo as select * from read_csv('{CSV}', delim=';', header=true, all_varchar=true)")
cols = [r[0] for r in con.execute("describe crudo").fetchall()]
conteos = [c for c in cols if c.startswith("n_")]
proms = [c for c in cols if c.startswith("prom_")]
texto = [c for c in cols if c not in conteos and c not in proms]
con.execute(f"""create table z as select {', '.join(texto)},
    {', '.join(f'try_cast({c} as bigint) as {c}' for c in conteos)},
    {', '.join(f"try_cast(replace({c}, ',', '.') as double) as {c}" for c in proms)} from crudo""")


def indicadores(t):
    """Indicadores derivados (porcentajes) a partir de conteos; t = alias de la tabla."""
    p = lambda num, den: f"round(100.0 * {num} / nullif({den}, 0), 2)"
    return f"""
    {p('n_edad_60_mas', 'n_per')} as pct_60_mas,
    {p('n_edad_0_5 + n_edad_6_13', 'n_per')} as pct_0_13,
    {p('n_inmigrantes', 'n_per')} as pct_inmigrantes,
    {p('n_pueblos_orig', 'n_per')} as pct_pueblos_originarios,
    {p('n_discapacidad', 'n_per')} as pct_discapacidad,
    {p('n_cine_terciaria_maestria_doctorado', 'n_per - n_edad_0_5 - n_edad_6_13 - n_edad_14_17')} as pct_terciaria_18mas,
    {p('n_desocupado', 'n_ocupado + n_desocupado')} as tasa_desocupacion,
    {p('n_transporte_publico', 'n_ocupado')} as pct_ocupados_transporte_publico,
    {p('n_transporte_auto', 'n_ocupado')} as pct_ocupados_auto,
    {p('n_transporte_camina + n_transporte_bicicleta', 'n_ocupado')} as pct_ocupados_camina_bici,
    {p('n_internet', 'n_hog')} as pct_hogares_internet,
    {p('n_tenencia_arrendada_contrato + n_tenencia_arrendada_sin_contrato', 'n_hog')} as pct_hogares_arriendo,
    {p('n_tipo_viv_depto', 'n_vp_ocupada')} as pct_viv_departamento,
    {p('n_viv_hacinadas', 'n_vp_ocupada')} as pct_viv_hacinadas,
    {p('n_viv_irrecuperables', 'n_vp_ocupada')} as pct_viv_irrecuperables,
    {p('n_comb_calefaccion_lena', 'n_hog')} as pct_hogares_calefaccion_lena,
    round(n_per::double / nullif(n_hog, 0), 2) as personas_por_hogar
    """


# Zonas/localidades: conteos tal cual + derivados. La CUT viene sin cero a la izquierda.
con.execute(f"""
copy (select lpad(CUT::varchar, 5, '0') as cut, COMUNA as comuna, COD_REGION as cod_region, AREA_C as area_c,
             DISTRITO as distrito, LOCALIDAD as localidad, ID_ZONA as id_zona, ID_LOCALIDAD as id_localidad,
             {', '.join(conteos)}, prom_edad, prom_escolaridad18, {indicadores('z')}
      from z) to '{OUT}/censo2024_zonas.parquet' (format parquet, compression zstd)
""")

# Comunas: suma de conteos; promedios ponderados aproximados (edad por n_per, escolaridad por pob. 18+).
sumas = ", ".join(f"sum({c})::bigint as {c}" for c in conteos)
con.execute(f"""
create table c as select lpad(CUT::varchar, 5, '0') as cut, {sumas},
   round(sum(prom_edad * n_per) / nullif(sum(case when prom_edad is not null then n_per end), 0), 2) as prom_edad,
   round(sum(prom_escolaridad18 * (n_edad_18_24 + n_edad_25_44 + n_edad_45_59 + n_edad_60_mas))
         / nullif(sum(case when prom_escolaridad18 is not null then n_edad_18_24 + n_edad_25_44 + n_edad_45_59 + n_edad_60_mas end), 0), 2) as prom_escolaridad18,
   count(*) as n_zonas_localidades
from z group by 1
""")
con.execute(f"copy (select *, {indicadores('c')} from c order by cut) to '{OUT}/censo2024_comunas.parquet' (format parquet, compression zstd)")
print(con.execute(f"select count(*), sum(n_per), sum(n_hog), sum(n_vp) from '{OUT}/censo2024_comunas.parquet'").fetchall())
print(con.execute(f"select cut, n_per, pct_viv_hacinadas, pct_inmigrantes, prom_edad from '{OUT}/censo2024_comunas.parquet' where cut in ('13101','13114','13132','13123')").fetchall())
