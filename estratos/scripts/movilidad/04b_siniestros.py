"""Siniestros de tránsito geolocalizados (CONASET/Carabineros 2020-2025) -> GeoParquet + GeoJSON liviano.

Uso: uv run --with duckdb,pyarrow python -I scripts/movilidad/04b_siniestros.py
Entrada: raw/siniestros/<region>/page_*.json (04a_siniestros_descarga.py)
CUT: unión espacial con comunas Censo 2024 (data/base/raw/censo, si existen; si no, caracena_13 RM). Si cae fuera, se asigna por nombre de comuna normalizado.
Salidas:
  siniestros.parquet        todos los registros con geometría (EPSG:4326), CUT, fecha, severidad.
  web/siniestros_rm.geojson puntos RM 2024-2025, campos mínimos (para el visor; <20 MB).
  siniestros_zona_eod.parquet / web/siniestros_zona_eod.geojson: conteo por zona EOD 2012 (2020-2025): siniestros,
      fallecidos, graves, atropellos, con bicicleta, por km2.
"""
import glob, os
import duckdb

ROOT = os.path.expanduser("~/proyectos/infra-futuro")
M = f"{ROOT}/data/movilidad"
files = sorted(glob.glob(f"{M}/raw/siniestros/*/page_*.json"))
con = duckdb.connect()
con.execute("INSTALL spatial; LOAD spatial; SET geometry_always_xy = true;")
censo = sorted(glob.glob(f"{ROOT}/data/base/raw/censo/R*/*_Comunal.parquet"))
if censo:  # cartografía comunal Censo 2024 (INE) preparada por la categoría base; EPSG:4674 ~ WGS84
    con.execute("CREATE TABLE comunas AS " + " UNION ALL ".join(
        f"SELECT lpad(CUT::VARCHAR,5,'0') cut, COMUNA comuna, ST_SetCRS(SHAPE, 'OGC:CRS84') geom FROM '{f}'" for f in censo))
else:
    con.execute(f"""CREATE TABLE comunas AS SELECT lpad(cod_comuna::VARCHAR,5,'0') cut, Comuna comuna, geom
      FROM ST_Read('{M}/raw/ref/caracena_13.geojson')""")
con.execute("CREATE MACRO nrm(x) AS regexp_replace(upper(strip_accents(x)), '[^A-Z]', '', 'g')")
con.execute(f"CREATE TABLE raw AS SELECT * FROM read_json({files}, format='array', union_by_name=true)")
con.execute("""
CREATE TABLE s AS
SELECT ID id, "AÑO" anio, to_timestamp(FECHA/1000)::DATE fecha, Dia_semana dia_semana, Hora hora, REGION region,
  COMUNA comuna_nombre, TIPO__CONA tipo, ZONA zona_urb, CAUSA_NUEV causa, trim(Calle_Uno) calle_1, trim(Calle_Dos) calle_2,
  FALLECIDOS::INT fallecidos, GRAVES::INT graves, MENOS_GRAV::INT menos_graves, LEVES::INT leves, TOTAL_LESI::INT lesionados,
  Atropello::INT atropello, Bicicleta::INT bicicleta, Motociclet::INT moto,
  CASE WHEN FALLECIDOS>0 THEN 'fatal' WHEN GRAVES>0 THEN 'grave' WHEN TOTAL_LESI>0 THEN 'con_lesionados' ELSE 'solo_danos' END severidad,
  ST_SetCRS(ST_Point(longitud, Latitud), 'OGC:CRS84') geom
FROM raw WHERE Latitud BETWEEN -56 AND -17 AND longitud BETWEEN -110 AND -66
""")
con.execute("""
CREATE TABLE s2 AS
SELECT s.*, coalesce(c.cut, cn.cut) cut FROM s LEFT JOIN comunas c ON ST_Intersects(c.geom, s.geom)
LEFT JOIN (SELECT nrm(comuna) k, any_value(cut) cut FROM comunas GROUP BY 1) cn ON c.cut IS NULL AND cn.k = nrm(s.comuna_nombre)
""")
con.execute(f"COPY s2 TO '{M}/siniestros.parquet' (FORMAT parquet, COMPRESSION zstd)")
print(con.sql("SELECT region, count(*), count(cut), sum(fallecidos), min(anio), max(anio) FROM s2 GROUP BY 1"))
print(con.sql("SELECT anio, count(*) FROM s2 GROUP BY 1 ORDER BY 1"))
con.execute(f"""COPY (SELECT anio, fecha::VARCHAR fecha, hora, tipo, severidad, fallecidos, graves, lesionados, atropello, bicicleta, moto, cut, geom
  FROM s2 WHERE region LIKE 'Metropolitana%' AND anio >= 2024)
  TO '{M}/web/siniestros_rm.geojson' WITH (FORMAT gdal, DRIVER 'GeoJSON', LAYER_CREATION_OPTIONS 'COORDINATE_PRECISION=5')""")
con.execute(f"""
CREATE TABLE zs AS
SELECT z.zona, z.cut, z.comuna, count(s.id) siniestros, coalesce(sum(s.fallecidos),0)::INT fallecidos, coalesce(sum(s.graves),0)::INT graves,
  coalesce(sum(s.atropello),0)::INT atropellos, coalesce(sum(s.bicicleta),0)::INT con_bicicleta,
  round(count(s.id) / (ST_Area_Spheroid(any_value(z.geom))/1e6), 1) siniestros_km2, any_value(z.geom) geom
FROM (SELECT * REPLACE (ST_SetCRS(geom, 'OGC:CRS84') AS geom) FROM '{M}/eod2012_zonas.parquet') z LEFT JOIN s2 s ON ST_Intersects(z.geom, s.geom)
GROUP BY 1,2,3
""")
con.execute(f"COPY zs TO '{M}/siniestros_zona_eod.parquet' (FORMAT parquet, COMPRESSION zstd)")
con.execute(f"""COPY (SELECT * REPLACE (ST_SimplifyPreserveTopology(geom, 0.0001) AS geom) FROM zs)
  TO '{M}/web/siniestros_zona_eod.geojson' WITH (FORMAT gdal, DRIVER 'GeoJSON', LAYER_CREATION_OPTIONS 'COORDINATE_PRECISION=5')""")
print(con.sql("SELECT comuna, zona, siniestros, fallecidos, atropellos FROM zs ORDER BY siniestros DESC LIMIT 5"))
