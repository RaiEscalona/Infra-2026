"""OSM (Overpass) amenity=police|fire_station|library|marketplace en Región Metropolitana.
Descarga (una sola consulta, 2026-12-05):
  Q='[out:json][timeout:120];area["ISO3166-2"="CL-RM"]->.a;(nwr["amenity"~"^(police|fire_station|library|marketplace)$"](area.a););out center tags;'
  timeout 150 curl -sS --data-urlencode "data=$Q" https://overpass-api.de/api/interpreter -o data/social/raw/servicios/osm/osm_rm_servicios.json
CUT: point-in-polygon contra data/social/comunas.parquet (polígonos comunales del equipo social).
uv run --with geopandas,pyarrow,pandas scripts/social/servicios_osm.py
"""
import json, pathlib
import pandas as pd, geopandas as gpd

ROOT = pathlib.Path(__file__).resolve().parents[2]
js = json.load(open(ROOT / "data/social/raw/servicios/osm/osm_rm_servicios.json"))
GR = {"police": "seguridad", "fire_station": "bomberos", "library": "biblioteca", "marketplace": "feria_mercado"}
rows = []
for e in js["elements"]:
    lat = e.get("lat", e.get("center", {}).get("lat")); lon = e.get("lon", e.get("center", {}).get("lon"))
    t = e.get("tags", {})
    if lat is None:
        continue
    rows.append({"osm_id": f"{e['type']}/{e['id']}", "nombre": t.get("name"), "amenity": t.get("amenity"),
                 "grupo": GR.get(t.get("amenity")), "operador": t.get("operator"),
                 "police_tipo": t.get("police"), "lat": lat, "lon": lon})
df = pd.DataFrame(rows)
g = gpd.GeoDataFrame(df, geometry=gpd.points_from_xy(df.lon, df.lat), crs="EPSG:4326")
com = gpd.read_parquet(ROOT / "data/social/comunas.parquet")[["cut", "geometry"]].to_crs("EPSG:4326")
g = gpd.sjoin(g, com, how="left", predicate="within").drop(columns="index_right")
g = g[~g.index.duplicated()]
print(f"filas={len(g)} cut_match={g.cut.notna().sum()} ({g.cut.notna().mean():.2%})")
print(g.amenity.value_counts().to_dict())
g.to_parquet(ROOT / "data/social/servicios/osm_rm_servicios_publicos.parquet", index=False)
g[["osm_id", "nombre", "amenity", "grupo", "cut", "geometry"]].to_file(
    ROOT / "data/social/web/osm_rm_servicios_publicos.geojson", driver="GeoJSON", COORDINATE_PRECISION=5)
