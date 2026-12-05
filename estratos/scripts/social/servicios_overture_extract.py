"""Extrae POIs (esquema con taxonomy/basic_category) de Overture Maps places (release 2026-11-18.0) para el bbox de Chile.
Salida cruda: data/social/raw/servicios/overture/places_chile.parquet
uv run --with duckdb scripts/social/servicios_overture_extract.py
"""
import duckdb, pathlib
ROOT = pathlib.Path(__file__).resolve().parents[2]
OUT = ROOT / "data/social/raw/servicios/overture/places_chile.parquet"
REL = "2026-11-18.0"
con = duckdb.connect()
con.execute("INSTALL httpfs; LOAD httpfs; INSTALL spatial; LOAD spatial;")
con.execute("SET s3_region='us-west-2';")
con.execute(f"""
COPY (
  SELECT id, names.primary AS nombre, taxonomy.primary AS cat_primary,
         array_to_string(taxonomy.hierarchy, '>') AS cat_hierarchy, basic_category,
         operating_status, confidence,
         addresses[1].locality AS localidad, addresses[1].region AS region_addr,
         addresses[1].country AS pais,
         ST_X(geometry) AS lon, ST_Y(geometry) AS lat
  FROM read_parquet('s3://overturemaps-us-west-2/release/{REL}/theme=places/type=place/*', hive_partitioning=1)
  WHERE bbox.xmin BETWEEN -76 AND -66 AND bbox.ymin BETWEEN -56 AND -17.4
) TO '{OUT}' (FORMAT parquet);
""")
print(con.execute(f"SELECT count(*) FROM '{OUT}'").fetchone())
