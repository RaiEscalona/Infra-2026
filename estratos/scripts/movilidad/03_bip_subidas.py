"""Subidas Bip! por paradero / estación de Metro y Metrotren y media hora (DTPM, abril 2026).

Uso: uv run --with duckdb,openpyxl,pandas,pyarrow python -I scripts/movilidad/03_bip_subidas.py
Entrada: data/movilidad/raw/dtpm_bip/Subidas_Paradero_Estacion_2026.04_v3.xlsx
   (https://www.dtpm.cl/descargas/modelos_y_matrices/Subidas_Paradero_Estacion_2026.04_v3.xlsx)
   data/movilidad/tp_paradas.parquet, metro_estaciones.parquet (salida de 01_gtfs_dtpm.py)
Salida:
  - bip_subidas_media_hora.parquet  (tabla larga sin geometría: tipo_dia, modo, paradero, simt, comuna, media_hora, subidas)
  - bip_subidas_paradas.parquet / web/bip_subidas_paradas.geojson  (puntos con subidas laboral día, punta AM 6:30-8:30,
    punta PM 17:30-19:30, sábado, domingo, perfil horario laboral de 48 medias horas como lista)
"""
import os, re, unicodedata
import duckdb, openpyxl, pandas as pd

ROOT = os.path.expanduser("~/proyectos/infra-futuro")
M = f"{ROOT}/data/movilidad"
X = f"{M}/raw/dtpm_bip/Subidas_Paradero_Estacion_2026.04_v3.xlsx"
long_pq = f"{M}/bip_subidas_media_hora.parquet"

if not os.path.exists(long_pq):
    wb = openpyxl.load_workbook(X, read_only=True)
    ws = wb["SUBIDAS_2026_04"]
    rows = ws.iter_rows(values_only=True)
    next(rows)
    df = pd.DataFrame(rows, columns=["tipo_dia", "modo", "paradero", "simt", "comuna_nombre", "media_hora", "subidas"])
    df["media_hora"] = df["media_hora"].map(lambda t: f"{t.hour:02d}:{t.minute:02d}" if t is not None else None)
    df.to_parquet(long_pq, index=False)


ALIAS = {"PLAZAMAIPU": "PLAZADEMAIPU", "CALYCANTO": "PUENTECALYCANTO", "RONDIZONNI": "RONDIZZONI",
         "PDTEPEDROAGUIRRECERDA": "PRESIDENTEPEDROAGUIRRECERDA", "ALAMEDA": "CENTRAL"}


def norm(s):
    s = unicodedata.normalize("NFKD", str(s)).encode("ascii", "ignore").decode().upper()
    s = re.sub(r"\(ANDEN\d\)", "", s)
    s = re.sub(r"^ESTACION ", "", s.strip())
    s = re.sub(r"[^A-Z0-9]", "", s)
    return ALIAS.get(s, s)


con = duckdb.connect()
con.execute("INSTALL spatial; LOAD spatial; SET geometry_always_xy = true;")
con.create_function("norm", norm, ["VARCHAR"], "VARCHAR")
con.execute(f"CREATE TABLE s AS SELECT * FROM '{long_pq}'")
print(con.sql("SELECT modo, tipo_dia, count(*), round(sum(subidas)) FROM s GROUP BY ALL ORDER BY 1,2"))
print(con.sql("SELECT * FROM s WHERE modo<>'BUS' LIMIT 5"))

con.execute(f"""
CREATE TABLE agg AS
SELECT modo, paradero, any_value(simt) simt, any_value(comuna_nombre) comuna_nombre,
  sum(subidas) FILTER (tipo_dia='LABORAL') sub_laboral,
  sum(subidas) FILTER (tipo_dia='LABORAL' AND media_hora BETWEEN '06:30' AND '08:00') sub_punta_am,
  sum(subidas) FILTER (tipo_dia='LABORAL' AND media_hora BETWEEN '17:30' AND '19:00') sub_punta_pm,
  sum(subidas) FILTER (tipo_dia='SABADO') sub_sabado,
  sum(subidas) FILTER (tipo_dia='DOMINGO') sub_domingo,
  map(list(media_hora) FILTER (tipo_dia='LABORAL'), list(subidas) FILTER (tipo_dia='LABORAL')) perfil_map
FROM s GROUP BY 1, 2
""")
# geometría: buses por stop_id GTFS (= Paradero Usuario / SIMT); metro/tren por nombre de estación normalizado
con.execute(f"CREATE TABLE p AS SELECT * FROM '{M}/tp_paradas.parquet'")
con.execute(f"CREATE TABLE e AS SELECT * FROM '{M}/metro_estaciones.parquet'")
con.execute("""
CREATE TABLE est AS
SELECT norm(nombre) k, any_value(nombre) nombre, any_value(cut) cut, any_value(comuna) comuna, any_value(geom) geom, 'METRO' src FROM e GROUP BY 1
UNION ALL
SELECT norm(nombre) k, any_value(regexp_replace(nombre, ' \(Anden\d\)', '')), any_value(cut), any_value(comuna), ST_Centroid(ST_Collect(list(geom))), 'TREN'
FROM p WHERE modo='tren' GROUP BY 1
""")
con.execute("""
CREATE TABLE out AS
SELECT a.modo, a.paradero, a.simt, coalesce(p.nombre, est.nombre) AS nombre, coalesce(p.cut, est.cut) AS cut,
  a.comuna_nombre, round(a.sub_laboral) sub_laboral, round(a.sub_punta_am) sub_punta_am, round(a.sub_punta_pm) sub_punta_pm,
  round(a.sub_sabado) sub_sabado, round(a.sub_domingo) sub_domingo, list_transform(range(48), lambda i: round(coalesce(a.perfil_map[lpad((i//2)::VARCHAR,2,'0') || CASE WHEN i%2=0 THEN ':00' ELSE ':30' END], 0))::INT) AS perfil_laboral_48,
  coalesce(p.geom, est.geom) geom
FROM agg a
LEFT JOIN p ON a.modo='BUS' AND p.stop_id = a.simt
LEFT JOIN est ON a.modo<>'BUS' AND est.src = upper(a.modo) AND est.k = norm(a.paradero)
""")
print(con.sql("SELECT modo, count(*), count(geom), round(sum(sub_laboral)), round(sum(sub_laboral) FILTER (geom IS NULL)) FROM out GROUP BY 1"))
print(con.sql("SELECT paradero, sub_laboral FROM out WHERE modo<>'BUS' AND geom IS NULL ORDER BY 2 DESC LIMIT 30"))
con.execute(f"COPY (SELECT * FROM out WHERE geom IS NOT NULL) TO '{M}/bip_subidas_paradas.parquet' (FORMAT parquet, COMPRESSION zstd)")
con.execute(f"""COPY (SELECT modo, paradero, simt, nombre, cut, sub_laboral, sub_punta_am, sub_punta_pm, sub_sabado, sub_domingo,
    perfil_laboral_48::VARCHAR AS perfil_laboral_48, geom FROM out WHERE geom IS NOT NULL)
  TO '{M}/web/bip_subidas_paradas.geojson' WITH (FORMAT gdal, DRIVER 'GeoJSON', LAYER_CREATION_OPTIONS 'COORDINATE_PRECISION=5')""")
print(con.sql("SELECT modo, nombre, sub_laboral, sub_punta_am FROM out ORDER BY sub_laboral DESC LIMIT 10"))
