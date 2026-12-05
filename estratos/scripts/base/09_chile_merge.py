"""Une los extractos regionales de edificios Overture (raw/overture_buildings_r*.parquet + ciudades), quita duplicados
por id y recorta a Chile con las comunas del Censo 2024 (centroide dentro de la comuna; asigna cut). Los extractos que
cruzan la frontera (Tacna, Mendoza, Bariloche, Río Gallegos...) quedan fuera.
Salida: raw/overture_buildings_chile.parquet (misma estructura que 01) -> luego 03_buildings_heights.py chile
"""
import pathlib, glob, duckdb, time
root = pathlib.Path(__file__).resolve().parents[2]
raw = root / "data/base/raw"
fl = sorted(glob.glob(str(raw / "overture_buildings_r*.parquet"))) + [str(raw / f"overture_buildings_{c}.parquet") for c in ("santiago", "valparaiso", "concepcion")]
fl = [f for f in fl if pathlib.Path(f).exists() and pathlib.Path(f).stat().st_size > 0]
con = duckdb.connect(); con.execute("INSTALL spatial; LOAD spatial; SET threads=16;")
t = time.time()
con.execute(f"CREATE TABLE b AS SELECT DISTINCT ON (id) * FROM read_parquet({fl}, union_by_name=true)")
con.execute(f"CREATE TABLE c AS SELECT cut, ST_Simplify(geometry, 0.0005) AS geometry FROM '{root}/data/base/limites_comunas.parquet'")
con.execute("""CREATE TABLE k AS SELECT b.id, any_value(c.cut) AS cut FROM b JOIN c
               ON ST_Intersects(c.geometry, ST_Centroid(b.geometry)) GROUP BY 1""")
con.execute(f"COPY (SELECT b.* FROM b SEMI JOIN k USING (id)) TO '{raw}/overture_buildings_chile.parquet' (FORMAT PARQUET, COMPRESSION ZSTD)")
print("archivos", len(fl), "| únicos", con.execute("SELECT count(*) FROM b").fetchone()[0],
      "| en Chile", con.execute("SELECT count(*) FROM k").fetchone()[0], f"| {time.time()-t:.0f}s")
print(con.execute("SELECT left(cut,2) reg, count(*) FROM k GROUP BY 1 ORDER BY 1").fetchall())
