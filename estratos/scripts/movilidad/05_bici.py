"""Ciclovías (OSM vía Overpass) y estaciones de bicicletas públicas (GBFS Bike Santiago) para Gran Santiago.

Uso: uv run --with duckdb,pyarrow python -I scripts/movilidad/05_bici.py
Entradas:
  raw/osm/ciclovias_stgo.json  Overpass (bbox -33.75,-70.95,-33.25,-70.45): highway=cycleway y cycleway[:left|:right|:both]=lane|track
      (consulta en el docstring de CATALOGO.md). OSM © colaboradores, ODbL.
  raw/gbfs/bikes_snapshot.geojson  salida de proxy_tiempo_real.py /bikes (o se descarga directo del GBFS si falta).
Salidas: ciclovias.parquet + web/ciclovias.geojson ; bike_estaciones.parquet + web/bike_estaciones.geojson (con CUT)
"""
import json, os, urllib.request
import duckdb

ROOT = os.path.expanduser("~/proyectos/infra-futuro")
M = f"{ROOT}/data/movilidad"
osm = json.load(open(f"{M}/raw/osm/ciclovias_stgo.json"))
feats = []
for el in osm["elements"]:
    if el.get("type") != "way" or "geometry" not in el:
        continue
    t = el.get("tags", {})
    if t.get("highway") == "cycleway":
        tipo = "ciclovia_segregada"
    elif any(t.get(k) == "track" for k in ("cycleway", "cycleway:left", "cycleway:right", "cycleway:both")):
        tipo = "ciclovia_en_calzada_segregada"
    else:
        tipo = "ciclobanda"
    feats.append({"type": "Feature", "properties": {"osm_id": el["id"], "tipo": tipo, "nombre": t.get("name"),
                  "superficie": t.get("surface"), "segregacion": t.get("segregated")},
                  "geometry": {"type": "LineString", "coordinates": [[p["lon"], p["lat"]] for p in el["geometry"]]}})
tmp = f"{M}/raw/osm/ciclovias_stgo.geojson"
json.dump({"type": "FeatureCollection", "features": feats}, open(tmp, "w"))

snap = f"{M}/raw/gbfs/bikes_snapshot.geojson"
if not os.path.exists(snap):
    raise SystemExit("falta snapshot GBFS: corre proxy_tiempo_real.py y guarda /bikes")

con = duckdb.connect()
con.execute("INSTALL spatial; LOAD spatial; SET geometry_always_xy = true;")
con.execute(f"""CREATE TABLE comunas AS SELECT lpad(cod_comuna::VARCHAR,5,'0') cut, Comuna comuna, geom
  FROM ST_Read('{M}/raw/ref/caracena_13.geojson')""")
con.execute(f"""
CREATE TABLE ciclo AS
SELECT c.osm_id, c.tipo, c.nombre, c.superficie, round(ST_Length_Spheroid(c.geom)) largo_m, k.cut, k.comuna, c.geom
FROM ST_Read('{tmp}') c LEFT JOIN comunas k ON ST_Intersects(k.geom, ST_Centroid(c.geom))
""")
con.execute(f"""
CREATE TABLE bike AS
SELECT b.station_id, b.nombre, b.capacidad, b.bicis_disponibles, b.anclajes_disponibles, b.actualizado, k.cut, k.comuna, b.geom
FROM ST_Read('{snap}') b LEFT JOIN comunas k ON ST_Intersects(k.geom, b.geom)
""")
for t, name in [("ciclo", "ciclovias"), ("bike", "bike_estaciones")]:
    con.execute(f"COPY {t} TO '{M}/{name}.parquet' (FORMAT parquet, COMPRESSION zstd)")
    con.execute(f"""COPY (SELECT * EXCLUDE (comuna) FROM {t}) TO '{M}/web/{name}.geojson'
      WITH (FORMAT gdal, DRIVER 'GeoJSON', LAYER_CREATION_OPTIONS 'COORDINATE_PRECISION=5')""")
print(con.sql("SELECT tipo, count(*), round(sum(largo_m)/1000) km FROM ciclo GROUP BY 1"))
print(con.sql("SELECT comuna, round(sum(largo_m)/1000) km FROM ciclo GROUP BY 1 ORDER BY 2 DESC LIMIT 8"))
print(con.sql("SELECT count(*), sum(capacidad), count(cut) FROM bike"))
