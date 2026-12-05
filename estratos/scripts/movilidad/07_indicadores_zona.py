"""Indicadores de movilidad por zona EOD (866 zonas Gran Santiago) en una sola capa para el visor.

Uso: uv run --with duckdb,pyarrow python -I scripts/movilidad/07_indicadores_zona.py  (después de 01..05 y 04b)
Salida: movilidad_zona.parquet + web/movilidad_zona.geojson con, por zona:
  EOD 2012 (viajes generados/atraídos, partición modal, tiempo medio), subidas Bip! abril 2026 (bus, metro/tren),
  oferta de buses en punta AM (veh/h sumados en paraderos), estaciones de metro/tren, siniestros 2020-2025,
  km de ciclovías, estaciones de bicicleta pública, e índice de oferta TP (0-100, percentil de buses/h + metro).
"""
import os
import duckdb

ROOT = os.path.expanduser("~/proyectos/infra-futuro")
M = f"{ROOT}/data/movilidad"
con = duckdb.connect()
con.execute("INSTALL spatial; LOAD spatial; SET geometry_always_xy = true;")
# las capas vienen con CRS declarado distinto (EPSG:4326 vs OGC:CRS84, ambas lon/lat): se normaliza a CRS84
for t in ["eod2012_zonas", "bip_subidas_paradas", "tp_paradas", "ciclovias", "bike_estaciones"]:
    con.execute(f"CREATE VIEW {t} AS SELECT * REPLACE (ST_SetCRS(geom, 'OGC:CRS84') AS geom) FROM '{M}/{t}.parquet'")
con.execute("CREATE TABLE z AS SELECT * FROM eod2012_zonas")
con.execute(f"""
CREATE TABLE out AS
WITH bip AS (SELECT z.zona, sum(b.sub_laboral) FILTER (b.modo='BUS') sub_bus, sum(b.sub_laboral) FILTER (b.modo<>'BUS') sub_riel,
               count(*) FILTER (b.modo<>'BUS') n_estaciones
             FROM z JOIN bip_subidas_paradas b ON ST_Intersects(z.geom, b.geom) GROUP BY 1),
tp AS (SELECT z.zona, sum(p.veh_h_punta_am) FILTER (p.modo='bus') buses_h
       FROM z JOIN tp_paradas p ON ST_Intersects(z.geom, p.geom) GROUP BY 1),
sin AS (SELECT zona, siniestros, fallecidos, graves, atropellos FROM '{M}/siniestros_zona_eod.parquet'),
cic AS (SELECT z.zona, sum(ST_Length_Spheroid(ST_Intersection(c.geom, z.geom)))/1000 km
        FROM z JOIN ciclovias c ON ST_Intersects(z.geom, c.geom) GROUP BY 1),
bk AS (SELECT z.zona, count(*) n FROM z JOIN bike_estaciones b ON ST_Intersects(z.geom, b.geom) GROUP BY 1)
SELECT z.zona, z.cut, z.comuna, z.viajes_generados, z.viajes_atraidos, z.atraidos_punta_am, z.pct_tp, z.pct_auto,
  z.pct_caminata, z.pct_bici, z.tiempo_medio_min,
  round(coalesce(bip.sub_bus,0)) subidas_bus_dia, round(coalesce(bip.sub_riel,0)) subidas_metro_tren_dia,
  coalesce(bip.n_estaciones,0) estaciones_metro_tren, round(coalesce(tp.buses_h,0)) buses_h_punta_am,
  coalesce(sin.siniestros,0) siniestros_2020_2025, coalesce(sin.fallecidos,0) fallecidos, coalesce(sin.atropellos,0) atropellos,
  round(coalesce(cic.km,0),2) ciclovias_km, coalesce(bk.n,0) estaciones_bici,
  round(100 * (0.6 * percent_rank() OVER (ORDER BY coalesce(tp.buses_h,0) / (ST_Area_Spheroid(z.geom)/1e6))
             + 0.4 * (coalesce(bip.n_estaciones,0) > 0)::INT)) indice_oferta_tp,
  z.geom
FROM z LEFT JOIN bip USING (zona) LEFT JOIN tp USING (zona) LEFT JOIN sin USING (zona) LEFT JOIN cic USING (zona) LEFT JOIN bk USING (zona)
""")
con.execute(f"COPY out TO '{M}/movilidad_zona.parquet' (FORMAT parquet, COMPRESSION zstd)")
con.execute(f"""COPY (SELECT * REPLACE (ST_SimplifyPreserveTopology(geom, 0.0001) AS geom) FROM out)
  TO '{M}/web/movilidad_zona.geojson' WITH (FORMAT gdal, DRIVER 'GeoJSON', LAYER_CREATION_OPTIONS 'COORDINATE_PRECISION=5')""")
print(con.sql("SELECT count(*), round(sum(subidas_bus_dia)), round(sum(subidas_metro_tren_dia)), sum(siniestros_2020_2025), round(sum(ciclovias_km)) FROM out"))
print(con.sql("SELECT comuna, zona, subidas_metro_tren_dia, buses_h_punta_am, indice_oferta_tp FROM out ORDER BY subidas_bus_dia+subidas_metro_tren_dia DESC LIMIT 5"))

# ---- Carga relativa de estaciones de Metro: subidas en punta AM (06:30-08:30) por tren que pasa (07-09, ambos sentidos)
con.execute(f"""
CREATE TABLE metro_carga AS
SELECT e.estacion_id, e.nombre, e.lineas, e.cut, b.sub_laboral, b.sub_punta_am, e.trenes_h_punta_am,
  round(b.sub_punta_am / nullif(e.trenes_h_punta_am * 2, 0), 1) subidas_por_tren_punta_am,
  round(100 * percent_rank() OVER (ORDER BY b.sub_punta_am / nullif(e.trenes_h_punta_am * 2, 0))) percentil_carga, e.geom
FROM '{M}/metro_estaciones.parquet' e
JOIN (SELECT * FROM '{M}/bip_subidas_paradas.parquet' WHERE modo = 'Metro') b ON b.nombre = e.nombre
""")
con.execute(f"COPY metro_carga TO '{M}/metro_carga.parquet' (FORMAT parquet, COMPRESSION zstd)")
con.execute(f"""COPY metro_carga TO '{M}/web/metro_carga.geojson'
  WITH (FORMAT gdal, DRIVER 'GeoJSON', LAYER_CREATION_OPTIONS 'COORDINATE_PRECISION=5')""")
print(con.sql("SELECT nombre, lineas, sub_punta_am, trenes_h_punta_am, subidas_por_tren_punta_am FROM metro_carga ORDER BY 5 DESC LIMIT 8"))
