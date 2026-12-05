"""Calles y rieles: GeoParquet procesado + GeoJSONSeq con minzoom por clase (miembro 'tippecanoe') para la web.
Uso: uv run --with duckdb python scripts/base/06_roads.py <nombre>   (lee raw/overture_segments_<nombre>.parquet)
"""
import sys, json, pathlib, duckdb
name = sys.argv[1]
root = pathlib.Path(__file__).resolve().parents[2]
raw = root / "data/base/raw"
con = duckdb.connect(); con.execute("INSTALL spatial; LOAD spatial; SET geometry_always_xy = true;")
MZ = {"motorway": 5, "trunk": 6, "primary": 7, "secondary": 9, "tertiary": 10, "unclassified": 11, "residential": 12,
      "living_street": 13, "service": 14, "pedestrian": 14, "footway": 14, "cycleway": 13, "path": 14, "steps": 15,
      "track": 13, "bridleway": 15, "unknown": 13}
con.execute(f"CREATE TABLE s AS SELECT * FROM '{raw}/overture_segments_{name}.parquet'")
con.execute(f"COPY (SELECT * FROM s) TO '{root}/data/base/vialidad_{name}.parquet' (FORMAT PARQUET, COMPRESSION ZSTD)")
for sub, fn in (("road", f"roads_{name}.geojsonl"), ("rail", f"rail_{name}.geojsonl")):
    cur = con.execute(f"SELECT class, subclass, name, rail_flags, route_ref, route_name, level, ST_AsGeoJSON(geometry) FROM s WHERE subtype = '{sub}'")
    n = 0
    with open(raw / fn, "w") as f:
        while rows := cur.fetchmany(50000):
            for cl, sc, nm, rf, rr, rn, lv, g in rows:
                props = {k: v for k, v in (("class", cl), ("subclass", sc), ("name", nm), ("rail_flags", rf or None),
                                            ("route_ref", rr), ("route_name", rn), ("level", lv)) if v not in (None, "")}
                mz = MZ.get(cl, 12) if sub == "road" else (8 if cl in ("standard_gauge", "subway", "light_rail", "tram") else 11)
                f.write(json.dumps({"type": "Feature", "tippecanoe": {"minzoom": mz}, "properties": props, "geometry": json.loads(g)}, separators=(",", ":")) + "\n")
                n += 1
    print(sub, n, "->", fn)
