"""Descarga edificios Overture Maps (release fijo) para un bbox -> GeoParquet en data/base/raw.
Uso: uv run --with duckdb python scripts/base/01_overture_buildings.py <nombre> xmin ymin xmax ymax
"""
import sys, time, duckdb, pathlib
sys.path.insert(0, str(pathlib.Path(__file__).parent))
from overture_files import files, connect
RELEASE = "2026-11-18.0"
name, xmin, ymin, xmax, ymax = sys.argv[1], *map(float, sys.argv[2:6])
root = pathlib.Path(__file__).resolve().parents[2]
out = root / f"data/base/raw/overture_buildings_{name}.parquet"
con = connect()
fl = files('building', xmin, ymin, xmax, ymax); print(len(fl), 'archivos', flush=True)
t = time.time()
con.execute(f"""
COPY (
  SELECT id, names.primary AS name, class, subtype, height, num_floors, min_height, min_floor,
         roof_shape, roof_height, is_underground, has_parts,
         list_transform(sources, lambda s: s.dataset) AS sources_ds,
         sources[1].record_id AS src_record,
         geometry
  FROM read_parquet({fl})
  WHERE bbox.xmin < {xmax} AND bbox.xmax > {xmin} AND bbox.ymin < {ymax} AND bbox.ymax > {ymin}
) TO '{out}' (FORMAT PARQUET, COMPRESSION ZSTD);
""")
n = con.execute(f"SELECT count(*), count(height), count(num_floors) FROM '{out}'").fetchone()
print(f"{name}: {n[0]} edificios, con height={n[1]}, con num_floors={n[2]} en {time.time()-t:.0f}s -> {out}")
