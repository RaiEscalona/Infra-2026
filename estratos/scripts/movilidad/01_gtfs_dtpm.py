"""GTFS DTPM (Red, Metro, EFE/Metrotren, buses aeropuerto) -> capas de movilidad.

Uso:  uv run --with duckdb,pyarrow scripts/movilidad/01_gtfs_dtpm.py
Entrada: data/movilidad/raw/gtfs_dtpm/gtfs/*.txt (descomprimido de dtpm.cl/descargas/gtfs/GTFS_*.zip)
         data/movilidad/raw/ref/caracena_*.geojson (comunas con cod_comuna = CUT)
Salida (GeoParquet EPSG:4326 en data/movilidad/, GeoJSON en data/movilidad/web/):
  - tp_paradas: paraderos y estaciones con frecuencia (vehiculos/hora) en punta mañana día laboral y CUT.
  - tp_rutas: recorridos (shapes) con frecuencia en punta mañana (07:00-09:00) y fuera de punta (10:00-12:00).
  - metro_estaciones: estaciones de Metro y Metrotren (location_type=1 o route_type 0/1).

Frecuencia: día laboral lunes-jueves = servicios L + LJ (ver calendar.txt).
  - Viajes en frequencies.txt: veh/h = sum(3600/headway * traslape_con_ventana)/largo_ventana.
  - Viajes con horario (Metro/EFE): veh/h = nº de viajes que inician en la ventana / horas.
  La frecuencia del viaje se suma a cada parada que visita (aprox: no ajusta por tiempo de recorrido).
"""
import duckdb, os, glob

ROOT = os.path.expanduser("~/proyectos/infra-futuro")
G = f"{ROOT}/data/movilidad/raw/gtfs_dtpm/gtfs"
OUT = f"{ROOT}/data/movilidad"
os.makedirs(f"{OUT}/web", exist_ok=True)

con = duckdb.connect()
con.execute("INSTALL spatial; LOAD spatial; SET geometry_always_xy = true;")
for t in ["routes", "trips", "stops", "frequencies", "stop_times", "shapes", "agency"]:
    con.execute(f"CREATE TABLE {t} AS SELECT * FROM read_csv('{G}/{t}.txt', header=true, all_varchar=true)")

# comunas (CUT)
files = [f"{ROOT}/data/movilidad/raw/ref/caracena_13.geojson"]  # GTFS DTPM cubre solo la RM
con.execute("CREATE TABLE comunas AS " + " UNION ALL ".join(
    f"SELECT lpad(cod_comuna::VARCHAR,5,'0') AS cut, Comuna AS comuna, geom FROM ST_Read('{f}')" for f in files))

con.execute("""
CREATE MACRO secs(t) AS (split_part(t,':',1)::INT*3600 + split_part(t,':',2)::INT*60 + split_part(t,':',3)::INT);
""")

# frecuencia por viaje en dos ventanas
con.execute("""
CREATE TABLE trip_freq AS
WITH tr AS (SELECT * FROM trips WHERE service_id IN ('L','LJ')),
fq AS (
  SELECT f.trip_id, secs(f.start_time) s, secs(f.end_time) e, f.headway_secs::DOUBLE h FROM frequencies f),
fbased AS (
  SELECT tr.trip_id,
    sum(greatest(0, least(e, 9*3600) - greatest(s, 7*3600)) * 3600.0/h) / (2*3600) AS f_am,
    sum(greatest(0, least(e, 12*3600) - greatest(s, 10*3600)) * 3600.0/h) / (2*3600) AS f_valle
  FROM tr JOIN fq USING (trip_id) GROUP BY 1),
first_dep AS (
  SELECT st.trip_id, min(secs(st.departure_time)) d FROM stop_times st
  WHERE st.trip_id IN (SELECT trip_id FROM tr) AND st.trip_id NOT IN (SELECT trip_id FROM fq)
  GROUP BY 1),
sbased AS (
  SELECT trip_id, (d >= 7*3600 AND d < 9*3600)::INT / 2.0 AS f_am,
                  (d >= 10*3600 AND d < 12*3600)::INT / 2.0 AS f_valle FROM first_dep)
SELECT tr.trip_id, tr.route_id, tr.direction_id, tr.shape_id, tr.service_id,
       coalesce(fb.f_am, sb.f_am, 0) f_am, coalesce(fb.f_valle, sb.f_valle, 0) f_valle
FROM tr LEFT JOIN fbased fb USING (trip_id) LEFT JOIN sbased sb USING (trip_id)
""")
# L y LJ son alternativos el mismo día? L=lun-vie, LJ=lun-jue: ambos corren lun-jue -> se suman.

# ---- rutas
con.execute("""
CREATE TABLE tp_rutas AS
WITH sh AS (
  SELECT shape_id, ST_MakeLine(list(ST_Point(shape_pt_lon::DOUBLE, shape_pt_lat::DOUBLE)
         ORDER BY shape_pt_sequence::INT)) geom FROM shapes GROUP BY 1),
fr AS (SELECT route_id, direction_id, shape_id, sum(f_am) f_am, sum(f_valle) f_valle FROM trip_freq GROUP BY ALL)
SELECT fr.shape_id, fr.route_id, r.route_short_name AS nombre, r.route_long_name AS descripcion,
  r.agency_id AS operador,
  CASE r.route_type WHEN '1' THEN 'metro' WHEN '0' THEN 'tren' ELSE 'bus' END AS modo,
  '#' || r.route_color AS color, fr.direction_id::INT AS sentido,
  round(fr.f_am,1) AS veh_h_punta_am, round(fr.f_valle,1) AS veh_h_valle,
  round(ST_Length_Spheroid(sh.geom)/1000,2) AS largo_km,
  sh.geom
FROM fr JOIN routes r USING (route_id) JOIN sh USING (shape_id)
""")

# ---- paradas
con.execute("""
CREATE TABLE stop_agg AS
SELECT st.stop_id, sum(tf.f_am) f_am, sum(tf.f_valle) f_valle,
       count(DISTINCT tf.route_id) n_rutas,
       string_agg(DISTINCT r.route_short_name, ' ' ORDER BY r.route_short_name) rutas,
       max(CASE r.route_type WHEN '1' THEN 3 WHEN '0' THEN 2 ELSE 1 END) modo_rank
FROM stop_times st JOIN trip_freq tf USING (trip_id) JOIN routes r USING (route_id)
GROUP BY 1
""")
con.execute("""
CREATE TABLE tp_paradas AS
WITH s AS (
  SELECT s.stop_id, s.stop_name, s.location_type, s.parent_station,
         ST_Point(s.stop_lon::DOUBLE, s.stop_lat::DOUBLE) geom FROM stops s
  WHERE coalesce(s.location_type,'0') = '0')
SELECT s.stop_id, s.stop_name AS nombre,
  CASE a.modo_rank WHEN 3 THEN 'metro' WHEN 2 THEN 'tren' ELSE 'bus' END AS modo,
  s.parent_station, a.n_rutas, a.rutas,
  round(a.f_am,1) AS veh_h_punta_am, round(a.f_valle,1) AS veh_h_valle,
  c.cut, c.comuna, s.geom
FROM s JOIN stop_agg a USING (stop_id)
LEFT JOIN comunas c ON ST_Intersects(c.geom, s.geom)
""")

# ---- estaciones (metro/tren): agregamos andenes al parent_station
con.execute("""
CREATE TABLE metro_estaciones AS
WITH st AS (SELECT * FROM stops WHERE location_type = '1'),
child AS (
  SELECT p.parent_station AS station_id, max(p.modo) modo, sum(p.veh_h_punta_am) veh_h_punta_am,
         sum(p.veh_h_valle) veh_h_valle, string_agg(DISTINCT p.rutas, ' ') lineas
  FROM tp_paradas p WHERE p.parent_station IS NOT NULL AND p.modo IN ('metro','tren') GROUP BY 1)
SELECT st.stop_id AS estacion_id, st.stop_name AS nombre, ch.modo, ch.lineas,
  ch.veh_h_punta_am AS trenes_h_punta_am, ch.veh_h_valle AS trenes_h_valle,
  c.cut, c.comuna, ST_Point(st.stop_lon::DOUBLE, st.stop_lat::DOUBLE) geom
FROM st JOIN child ch ON ch.station_id = st.stop_id
LEFT JOIN comunas c ON ST_Intersects(c.geom, ST_Point(st.stop_lon::DOUBLE, st.stop_lat::DOUBLE))
""")

for t in ["tp_paradas", "tp_rutas", "metro_estaciones"]:
    n = con.execute(f"SELECT count(*) FROM {t}").fetchone()[0]
    con.execute(f"COPY {t} TO '{OUT}/{t}.parquet' (FORMAT parquet, COMPRESSION zstd)")
    print(t, n)

# web
con.execute(f"""COPY (SELECT stop_id, nombre, modo, n_rutas, veh_h_punta_am, veh_h_valle, cut, geom FROM tp_paradas)
  TO '{OUT}/web/tp_paradas.geojson' WITH (FORMAT gdal, DRIVER 'GeoJSON', LAYER_CREATION_OPTIONS 'COORDINATE_PRECISION=5')""")
con.execute(f"""COPY (SELECT shape_id, route_id, nombre, descripcion, modo, color, sentido, veh_h_punta_am, veh_h_valle,
  ST_SimplifyPreserveTopology(geom, 0.00005) geom FROM tp_rutas)
  TO '{OUT}/web/tp_rutas.geojson' WITH (FORMAT gdal, DRIVER 'GeoJSON', LAYER_CREATION_OPTIONS 'COORDINATE_PRECISION=5')""")
con.execute(f"""COPY (SELECT * FROM metro_estaciones)
  TO '{OUT}/web/metro_estaciones.geojson' WITH (FORMAT gdal, DRIVER 'GeoJSON', LAYER_CREATION_OPTIONS 'COORDINATE_PRECISION=5')""")
print(con.execute("SELECT modo, count(*), round(sum(veh_h_punta_am)) FROM tp_rutas GROUP BY 1").fetchall())
print(con.execute("SELECT * EXCLUDE geom FROM metro_estaciones ORDER BY trenes_h_punta_am DESC LIMIT 5").fetchall())
print(con.execute("SELECT count(*) FILTER (cut IS NULL) FROM tp_paradas").fetchall())
