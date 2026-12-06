"""Procesa las capas crudas de data/accesschile/raw/ a GeoParquet + GeoJSON web + manifest.

Uso (desde la raíz del repo):
  uv run --with duckdb python data/accesschile/scripts/02_procesar.py

Salidas:
  calidad_veredas_manzana_2011.parquet   polígonos Precenso 2011 (GORE), cut, estado y puntaje 0-4
  calidad_veredas_censo2024.parquet      cada manzana Censo 2024 RM con el estado 2011 (por punto interior)
  cruces_uoct.parquet                    3.291 cruces semaforizados con código UOCT
  bip_veredas.parquet                    133 proyectos BIP de veredas con costo y magnitud
  veredas_y_calzadas_comuna.parquet      52 comunas, campos pav_/repav_ (semántica no documentada)
  parques_minvu.parquet                  1.705 parques con RUTA_ACCES, BAÑO_DISC, JUEGOS_ACC
  web/*.geojson                          versiones livianas para el visor
"""
import json
from pathlib import Path

import duckdb

RAIZ = Path(__file__).resolve().parents[1]          # data/accesschile
REPO = RAIZ.parents[1]                               # infra-futuro
RAW = RAIZ / "raw"
WEB = RAIZ / "web"
WEB.mkdir(exist_ok=True)
CENSO = REPO / "data/social/censo/censo2024_manzanas_rm.parquet"

c = duckdb.connect()
c.sql("INSTALL spatial; LOAD spatial; SET geometry_always_xy = true;")


def leer(nombre: str) -> None:
    c.sql(f"CREATE OR REPLACE TABLE {nombre} AS SELECT * FROM ST_Read('{RAW / (nombre + '.geojson')}')")


def exportar(tabla: str, archivo: str, web_sql: str | None = None, precision: int = 6) -> None:
    c.sql(f"COPY (SELECT * FROM {tabla}) TO '{RAIZ / archivo}.parquet' (FORMAT parquet)")
    sql = web_sql or f"SELECT * FROM {tabla}"
    destino = WEB / f"{archivo}.geojson"
    destino.unlink(missing_ok=True)
    c.sql(f"COPY ({sql}) TO '{destino}' WITH (FORMAT gdal, DRIVER 'GeoJSON', LAYER_CREATION_OPTIONS 'COORDINATE_PRECISION={precision}')")
    n = c.sql(f"SELECT count(*) FROM {tabla}").fetchall()[0][0]
    print(f"{archivo}: {n} filas, web {destino.stat().st_size / 1e6:.1f} MB")


# 1. Calidad de veredas por manzana (Precenso INE 2011, publicado por el GORE RM)
leer("gore_calidad_veredas")
c.sql("""
CREATE OR REPLACE TABLE veredas AS
SELECT DISTINCT ON (objectid)
  lpad(cod_comuna, 5, '0')                       AS cut,
  nom_comuna                                     AS comuna,
  CAST(round(manzent) AS BIGINT)::VARCHAR        AS manzent_2011,
  CAST(tot_viv AS INTEGER)                       AS viviendas_2011,
  coalesce(veredas, 'SIN DATO')                  AS veredas_estado,
  CASE veredas WHEN 'EXCELENTE' THEN 4 WHEN 'BUENO' THEN 3 WHEN 'REGULAR' THEN 2
               WHEN 'MALO' THEN 1 WHEN 'NO EXISTE' THEN 0 END AS veredas_puntaje,
  2011 AS anio_dato,
  geom
FROM gore_calidad_veredas
""")
exportar("veredas", "calidad_veredas_manzana_2011",
         "SELECT cut, veredas_puntaje AS p, ST_SimplifyPreserveTopology(geom, 0.00004) AS geom FROM veredas",
         precision=5)

# 2. Traspaso a manzanas Censo 2024 (la clave del resto del proyecto): punto interior de la manzana 2024 dentro del polígono 2011
c.sql(f"""
CREATE OR REPLACE TABLE mz24 AS
SELECT lpad(CAST(CUT AS VARCHAR), 5, '0') AS cut, CAST(CAST(MANZENT AS BIGINT) AS VARCHAR) AS manzent, n_per,
       geometry AS geom
FROM '{CENSO}'
""")
c.sql("""
CREATE OR REPLACE TABLE veredas_mz24 AS
SELECT m.cut, m.manzent, m.n_per, v.manzent_2011, coalesce(v.veredas_estado, 'SIN COBERTURA 2011') AS veredas_estado,
       v.veredas_puntaje, m.geom
FROM mz24 m
LEFT JOIN veredas v ON ST_Intersects(v.geom, ST_PointOnSurface(m.geom))
QUALIFY row_number() OVER (PARTITION BY m.manzent ORDER BY v.veredas_puntaje DESC NULLS LAST) = 1
""")
c.sql(f"COPY (SELECT * EXCLUDE geom FROM veredas_mz24) TO '{RAIZ / 'calidad_veredas_censo2024.parquet'}' (FORMAT parquet)")
print(c.sql("SELECT veredas_estado, count(*) n, sum(n_per)::BIGINT personas FROM veredas_mz24 GROUP BY 1 ORDER BY 2 DESC"))

# 3. Cruces semaforizados UOCT
leer("gore_cruces_uoct")
c.sql("""
CREATE OR REPLACE TABLE cruces AS
SELECT lpad(cod_comuna, 5, '0') AS cut, nom_comuna AS comuna, name AS codigo_uoct, acceso_1, acceso_2,
       mantenedor, tipo_conex, NULL::VARCHAR AS semaforo_sonoro, geom
FROM gore_cruces_uoct
""")
exportar("cruces", "cruces_uoct")

# 4. Proyectos BIP de veredas (GORE): costo total y magnitudes -> costo unitario
leer("gore_bip_veredas")
c.sql("""
CREATE OR REPLACE TABLE bip AS
SELECT "códigobip" AS codigo_bip, nombre_ini AS nombre, comuna, etapa, "tipología" AS tipologia,
       costo_tota AS costo_total, magnitud, unidad, magnitud_2, unidad_2, magnitud_t, unidad_t,
       -- costo_tota viene en CLP (rango 13,6 MM a 7.306 MM) y la magnitud en km de vereda
       CASE WHEN lower(trim(unidad)) = 'km' AND magnitud > 0 THEN costo_tota / (magnitud * 1000) END AS costo_clp_por_m_lineal,
       geom
FROM gore_bip_veredas
""")
exportar("bip", "bip_veredas")

# 5. Veredas y calzadas por comuna (GORE; campos pav_/repav_ sin diccionario)
leer("gore_veredas_y_calzadas")
c.sql("""
CREATE OR REPLACE TABLE vyc AS
SELECT lpad(cut_com, 5, '0') AS cut, comuna, superficie, pav_aceras, pav_calle, repav_acer, repav_call,
       ST_SimplifyPreserveTopology(geom, 0.0003) AS geom
FROM gore_veredas_y_calzadas
""")
exportar("vyc", "veredas_y_calzadas_comuna")

# 6. Parques urbanos MINVU con atributos de accesibilidad
leer("minvu_parques_urbanos")
cols = [r[0] for r in c.sql("DESCRIBE minvu_parques_urbanos").fetchall()]
print("parques cols:", cols)
c.sql("CREATE OR REPLACE TABLE parques AS SELECT * FROM minvu_parques_urbanos")
exportar("parques", "parques_minvu")
