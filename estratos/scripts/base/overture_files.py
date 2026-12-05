"""Selecciona los archivos de un release Overture que tocan un bbox usando el índice STAC
(https://stac.overturemaps.org/<release>/collections.parquet) para no leer los footers de cientos de archivos."""
import pathlib, duckdb
RELEASE = "2026-11-18.0"
ROOT = pathlib.Path(__file__).resolve().parents[2]
STAC = ROOT / "data/base/raw/overture_stac_items.parquet"

def files(collection, xmin, ymin, xmax, ymax):
    c = duckdb.connect()
    rows = c.execute(f"""SELECT assets.aws.alternate.s3.href FROM '{STAC}'
        WHERE collection = '{collection}' AND bbox.xmin < {xmax} AND bbox.xmax > {xmin}
          AND bbox.ymin < {ymax} AND bbox.ymax > {ymin}""").fetchall()
    return [r[0] for r in rows]

def connect():
    con = duckdb.connect()
    for s in ["INSTALL httpfs; LOAD httpfs;", "INSTALL spatial; LOAD spatial;", "SET s3_region='us-west-2';",
              "SET threads=8;", "SET http_timeout=300000;", "SET http_retries=10;", "SET http_retry_wait_ms=2000;",
              "SET enable_http_metadata_cache=true;"]:
        con.execute(s)
    return con
