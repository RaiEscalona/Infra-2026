"""Agregado por comuna de la población de agentes de What If Chile (sin LLM, solo lectura).

Lee los Parquet regionales de agentes (1 agente = ~10 personas de 14+ años del Censo 2024, con
Casen y CEP imputados) y escribe un resumen ponderado por `representa` (personas) por CUT.

Uso:
    uv run --with duckdb,pyarrow python -I scripts/social/whatif_agentes_por_comuna.py \
        [~/japs/venture-what-if/what-if-chile/backend/data/agentes] [data/social/whatif_agentes_por_comuna.parquet]

Notas de codificación (backend/contexto/muestra/etiquetas_*.csv del repo What If):
- posicion_politica 1..10 (1 izquierda, 10 derecha); -8/-9 no sabe/no contesta; NULL = menor de 18 (sin CEP).
- confianza_* 1 mucha, 2 bastante, 3 poca, 4 nada; -8/-9 ns/nc.
- aprueba_gobierno 1 aprueba, 2 desaprueba, 3 ni; voto_segunda_vuelta_2025 1 Jara, 2 Kast, 3 blanco, 4 nulo.
- quintil_ingreso / decil_ingreso imputados de Casen 2024 (donante similar). area 1 urbano, 2 rural.
"""
import sys
from pathlib import Path

import duckdb

src = Path(sys.argv[1] if len(sys.argv) > 1 else Path.home() / "japs/venture-what-if/what-if-chile/backend/data/agentes").expanduser()
raiz = Path(__file__).resolve().parents[2]
out = Path(sys.argv[2]) if len(sys.argv) > 2 else raiz / "data/social/whatif_agentes_por_comuna.parquet"
ref = raiz / "data/social/ref/comunas_cut.csv"

W = "representa"


def wavg(expr, cond="true"):
    """Media ponderada por personas de `expr` sobre filas que cumplen `cond`."""
    return f"sum(case when {cond} then ({expr}) * {W} end) / nullif(sum(case when {cond} then {W} end), 0)"


def wpct(cond_num, cond_den="true"):
    return f"100.0 * sum(case when ({cond_den}) and ({cond_num}) then {W} else 0 end) / nullif(sum(case when {cond_den} then {W} end), 0)"


adulto_cep = "posicion_politica is not null"
pol_valida = "posicion_politica between 1 and 10"
conf = lambda c: f"{c} between 1 and 4"

sql = f"""
copy (
with a as (select * from read_parquet('{src.as_posix()}/region_*.parquet')),
g as (
  select lpad(comuna::varchar, 5, '0') as cut,
    count(*) as n_agentes,
    count(representa_100) as n_agentes_1en100,
    count(representa_1000) as n_agentes_1en1000,
    count(representa_10000) as n_agentes_1en10000,
    sum({W})::bigint as personas_14mas,
    round({wavg('edad')}, 2) as edad_media,
    round({wpct('sexo = 2')}, 2) as pct_mujeres,
    round({wpct('area = 2')}, 2) as pct_rural,
    round({wpct('p27_nacionalidad = 3', 'p27_nacionalidad > 0')}, 2) as pct_extranjeros,
    round({wavg('escolaridad', 'escolaridad between 0 and 30')}, 2) as escolaridad_media,
    round({wpct('cine11 between 8 and 11', 'cine11 >= 0')}, 2) as pct_educ_superior,
    round({wavg('quintil_ingreso', 'quintil_ingreso between 1 and 5')}, 3) as nse_quintil_medio,
    round({wavg('decil_ingreso', 'decil_ingreso between 1 and 10')}, 3) as nse_decil_medio,
    round({wpct('quintil_ingreso = 1', 'quintil_ingreso between 1 and 5')}, 2) as pct_quintil_1,
    round({wpct('quintil_ingreso = 5', 'quintil_ingreso between 1 and 5')}, 2) as pct_quintil_5,
    round({wpct('pobreza_ingresos in (1, 2)', 'pobreza_ingresos >= 1')}, 2) as pct_pobreza_ingresos,
    round({wpct('prevision_salud = 2', 'prevision_salud >= 0')}, 2) as pct_isapre,
    round({wpct('p12_tenencia_viv in (1, 2)', 'p12_tenencia_viv > 0')}, 2) as pct_vivienda_propia,
    round({wpct('tiene_vehiculo = 1', 'tiene_vehiculo is not null')}, 2) as pct_hogar_con_vehiculo,
    round({wavg('tiempo_traslado_min', 'tiempo_traslado_min between 0 and 300')}, 1) as traslado_trabajo_min_medio,
    sum(case when {adulto_cep} then {W} else 0 end)::bigint as personas_18mas_con_opinion,
    round({wavg('posicion_politica', pol_valida)}, 3) as politica_media_1a10,
    round({wpct('posicion_politica between 1 and 4', adulto_cep)}, 2) as pct_izquierda,
    round({wpct('posicion_politica between 5 and 6', adulto_cep)}, 2) as pct_centro,
    round({wpct('posicion_politica between 7 and 10', adulto_cep)}, 2) as pct_derecha,
    round({wpct('not (' + pol_valida + ')', adulto_cep)}, 2) as pct_no_se_ubica,
    round({wpct('aprueba_gobierno = 1', adulto_cep + ' and aprueba_gobierno > 0')}, 2) as pct_aprueba_gobierno,
    round({wpct('voto_segunda_vuelta_2025 = 1', 'voto_segunda_vuelta_2025 in (1, 2)')}, 2) as pct_jara_sobre_validos,
    round({wpct('voto_segunda_vuelta_2025 = 2', 'voto_segunda_vuelta_2025 in (1, 2)')}, 2) as pct_kast_sobre_validos,
    round({wpct('confianza_gobierno in (1, 2)', conf('confianza_gobierno'))}, 2) as pct_confia_gobierno,
    round({wpct('confianza_municipalidades in (1, 2)', conf('confianza_municipalidades'))}, 2) as pct_confia_municipalidad,
    round({wpct('confianza_carabineros in (1, 2)', conf('confianza_carabineros'))}, 2) as pct_confia_carabineros,
    round({wpct('confianza_congreso in (1, 2)', conf('confianza_congreso'))}, 2) as pct_confia_congreso,
    round({wavg('5 - confianza_gobierno', conf('confianza_gobierno'))}, 3) as confianza_gobierno_1a4,
    round({wavg('clase_subjetiva', 'clase_subjetiva between 1 and 10')}, 3) as clase_subjetiva_1a10,
    round({wpct('participa_organizacion = 1', 'participa_organizacion >= 0')}, 2) as pct_participa_organizacion
  from a group by 1
)
select r.cut, r.comuna, r.cut_region, r.region, g.* exclude (cut)
from read_csv('{ref.as_posix()}', all_varchar=true) r left join g using (cut)
order by r.cut
) to '{out.as_posix()}' (format parquet, compression zstd)
"""
duckdb.sql(sql)
print(duckdb.sql(f"select count(*) filas, count(n_agentes) con_agentes, sum(n_agentes) agentes, sum(personas_14mas) personas from '{out.as_posix()}'"))
print(duckdb.sql(f"select cut, comuna, n_agentes, edad_media, nse_quintil_medio, politica_media_1a10, pct_confia_gobierno from '{out.as_posix()}' where cut like '13%' order by n_agentes desc limit 5"))
