"""Descarga segmentos de transporte Overture (carreteras + rieles) para un bbox -> GeoParquet en data/base/raw.
Uso: uv run --with duckdb python scripts/base/02_overture_transport.py <nombre> xmin ymin xmax ymax [solo_principales]
solo_principales=1 descarta class in (footway, path, steps, cycleway, track, service, pedestrian, unknown) para cobertura país.
"""
import sys, time, duckdb, pathlib
sys.path.insert(0, str(pathlib.Path(__file__).parent))
from overture_files import files, connect
RELEASE = "2026-11-18.0"
name, xmin, ymin, xmax, ymax = sys.argv[1], *map(float, sys.argv[2:6])
principal = len(sys.argv) > 6 and sys.argv[6] == "1"
root = pathlib.Path(__file__).resolve().parents[2]
out = root / f"data/base/raw/overture_segments_{name}.parquet"
con = connect()
fl = files('segment', xmin, ymin, xmax, ymax); print(len(fl), 'archivos', flush=True)
filt = ("AND (subtype <> 'road' OR class IN ('motorway','trunk','primary','secondary','tertiary','residential','unclassified','living_street'))"
        if principal else "")
t = time.time()
con.execute(f"""
COPY (
  SELECT id, subtype, class, subclass, names.primary AS name,
         array_to_string(flatten(list_transform(rail_flags, lambda r: r."values")), ',') AS rail_flags,
         road_surface[1].value AS surface, routes[1].name AS route_name, routes[1].ref AS route_ref,
         level_rules[1].value AS level,
         list_transform(sources, lambda s: s.dataset)[1] AS source_ds,
         geometry
  FROM read_parquet({fl})
  WHERE bbox.xmin < {xmax} AND bbox.xmax > {xmin} AND bbox.ymin < {ymax} AND bbox.ymax > {ymin}
    AND subtype IN ('road','rail') {filt}
) TO '{out}' (FORMAT PARQUET, COMPRESSION ZSTD);
""")
print(name, con.execute(f"SELECT subtype, class, count(*) FROM '{out}' GROUP BY ALL ORDER BY 3 DESC").fetchall(), f"{time.time()-t:.0f}s")
