"""Completa alturas de edificios Overture y exporta GeoParquet + GeoJSONSeq para tippecanoe.
Jerarquía de height_src:
  overture  -> height de Overture (OSM height / fuentes con altura medida)
  pisos     -> num_floors (OSM building:levels vía Overture) * 3.0 m (+1 m si no es techo plano conocido)
  ghsl      -> GHSL Built-H ANBH 2018 (altura neta media construida, celda 3", ~90 m) en el centroide
  defecto   -> 1 piso ~ 4 m (house/garage/shed 3-4 m); otros 6 m
Uso: uv run --with duckdb,rasterio,numpy python scripts/base/03_buildings_heights.py <nombre>
"""
import sys, glob, zipfile, pathlib, time
import duckdb, numpy as np, rasterio
from rasterio.windows import from_bounds

name = sys.argv[1]
root = pathlib.Path(__file__).resolve().parents[2]
raw = root / "data/base/raw"
src = raw / f"overture_buildings_{name}.parquet"
out_pq = root / f"data/base/edificios_{name}.parquet"
out_geojsonl = raw / f"edificios_{name}.geojsonl"
FLOOR_M = 3.0

con = duckdb.connect()
con.execute("INSTALL spatial; LOAD spatial; SET threads=16; SET geometry_always_xy = true;")
t = time.time()
con.execute(f"""CREATE TABLE b AS SELECT *, ST_X(ST_Centroid(geometry)) cx, ST_Y(ST_Centroid(geometry)) cy FROM '{src}'""")
xmin, ymin, xmax, ymax = con.execute("SELECT min(cx), min(cy), max(cx), max(cy) FROM b").fetchone()
cx, cy = (np.asarray(a) for a in zip(*con.execute("SELECT cx, cy FROM b ORDER BY rowid").fetchall()))
ghsl = np.full(len(cx), np.nan, dtype="float32")

# Muestreo GHSL por centroide, tile por tile (zip -> tif via /vsizip/)
for z in sorted(glob.glob(str(raw / "ghsl/*.zip"))):
    try:
        tifs = [n for n in zipfile.ZipFile(z).namelist() if n.endswith(".tif")]
    except zipfile.BadZipFile:
        continue
    with rasterio.open(f"/vsizip/{z}/{tifs[0]}") as ds:
        L, B, R, T = ds.bounds
        m = (cx >= L) & (cx < R) & (cy > B) & (cy <= T) & np.isnan(ghsl)
        if not m.any():
            continue
        w = from_bounds(max(L, xmin), max(B, ymin), min(R, xmax), min(T, ymax), ds.transform).round_offsets().round_lengths()
        arr = ds.read(1, window=w, boundless=True, fill_value=0).astype("float32")
        tr = ds.window_transform(w)
        col = ((cx[m] - tr.c) / tr.a).astype(int).clip(0, arr.shape[1] - 1)
        row = ((cy[m] - tr.f) / tr.e).astype(int).clip(0, arr.shape[0] - 1)
        v = arr[row, col]
        if ds.nodata is not None:
            v[v == ds.nodata] = np.nan
        v[v <= 0] = np.nan
        ghsl[m] = v
        print(f"GHSL {pathlib.Path(z).name}: {m.sum()} centroides, {np.isfinite(v).sum()} con valor")

import pyarrow as pa
# NaN -> NULL: en DuckDB NaN no es NULL y greatest/least lo tratan como el mayor valor (daba 60 m)
con.register("g", pa.table({"rid": np.arange(len(cx)), "ghsl_h": pa.array(ghsl, from_pandas=True)}))
con.execute(f"""
CREATE TABLE e AS
WITH bb AS (SELECT *, row_number() OVER (ORDER BY rowid) - 1 AS rid FROM b)
SELECT bb.id, bb.name, bb.class, bb.subtype, bb.num_floors, bb.roof_shape, bb.sources_ds,
  coalesce(bb.min_height, CASE WHEN bb.min_floor IS NOT NULL THEN bb.min_floor * {FLOOR_M} END, 0)::FLOAT AS min_height,
  round(CASE
    WHEN bb.height IS NOT NULL AND bb.height > 0 AND bb.height < 400 THEN bb.height
    WHEN bb.num_floors IS NOT NULL AND bb.num_floors > 0 AND bb.num_floors < 120 THEN bb.num_floors * {FLOOR_M} + CASE WHEN bb.roof_shape IS NULL OR bb.roof_shape = 'flat' THEN 0.5 ELSE 1.5 END
    WHEN g.ghsl_h IS NOT NULL THEN least(greatest(g.ghsl_h, 3.0), 60.0)
    WHEN bb.class IN ('garage','garages','shed','carport','hut','kiosk') THEN 3.0
    WHEN bb.class IN ('house','detached','semidetached_house','residential','bungalow','terrace') THEN 4.0
    ELSE 6.0 END, 1)::FLOAT AS height,
  CASE
    WHEN bb.height IS NOT NULL AND bb.height > 0 AND bb.height < 400 THEN 'overture'
    WHEN bb.num_floors IS NOT NULL AND bb.num_floors > 0 AND bb.num_floors < 120 THEN 'pisos'
    WHEN g.ghsl_h IS NOT NULL THEN 'ghsl'
    ELSE 'defecto' END AS height_src,
  g.ghsl_h::FLOAT AS ghsl_h,
  bb.geometry
FROM bb JOIN g USING (rid)
WHERE NOT coalesce(bb.is_underground, false)
""")
# Refinamiento con Censo 2024: edificios estimados (ghsl/defecto) dentro de manzanas donde el censo no registra
# departamentos (solo casas) se acotan a 2 pisos (7 m); se agrega el código de manzana (manzent) y la comuna (cut).
mz = root / "data/base/manzanas_censo2024.parquet"
if mz.exists():
    con.execute(f"""CREATE TABLE mz AS SELECT manzent_str AS manzent, cut, n_vp, n_tipo_viv_casa, n_tipo_viv_depto, geometry
                    FROM '{mz}' WHERE ST_Intersects(geometry, ST_MakeEnvelope({xmin}, {ymin}, {xmax}, {ymax}))""")
    con.execute("""CREATE TABLE j AS SELECT e.id, mz.manzent, mz.cut, mz.n_vp, mz.n_tipo_viv_depto
                   FROM e JOIN mz ON ST_Intersects(mz.geometry, ST_Centroid(e.geometry))""")
    con.execute("""CREATE TABLE e2 AS SELECT e.* REPLACE (
          CASE WHEN e.height_src IN ('ghsl','defecto') AND j.n_vp > 0 AND coalesce(j.n_tipo_viv_depto,0) = 0 AND e.height > 7
               THEN 7.0::FLOAT ELSE e.height END AS height,
          CASE WHEN e.height_src IN ('ghsl','defecto') AND j.n_vp > 0 AND coalesce(j.n_tipo_viv_depto,0) = 0 AND e.height > 7
               THEN 'ghsl_censo' ELSE e.height_src END AS height_src),
        j.manzent, j.cut
        FROM e LEFT JOIN (SELECT DISTINCT ON (id) * FROM j) j USING (id)""")
    con.execute("DROP TABLE e; ALTER TABLE e2 RENAME TO e")
    # Manzanas con departamentos: la superficie habitable que exige el censo (n_depto * 65 m2) repartida sobre la huella
    # de los edificios grandes (>= 250 m2) sin altura medida da un número de pisos de la manzana. Se usa solo si supera a
    # GHSL (que promedia en 100 m y aplana las torres), con tope de 45 pisos y 2,8 m por piso.
    con.execute("""CREATE TABLE fp AS SELECT id, manzent, ST_Area_Spheroid(geometry) AS area FROM e""")
    con.execute("""CREATE TABLE est AS
        WITH big AS (SELECT manzent, sum(area) AS a FROM fp JOIN e USING (id, manzent)
                     WHERE area >= 250 AND e.height_src IN ('ghsl','defecto') GROUP BY 1)
        SELECT mz.manzent, least(45, (mz.n_tipo_viv_depto * 65.0) / big.a) AS pisos_est
        FROM mz JOIN big USING (manzent) WHERE mz.n_tipo_viv_depto >= 20""")
    con.execute("""CREATE TABLE e3 AS SELECT e.* REPLACE (
          CASE WHEN x.upd THEN round(x.pisos_est * 2.8 + 0.5, 1)::FLOAT ELSE e.height END AS height,
          CASE WHEN x.upd THEN 'censo_deptos' ELSE e.height_src END AS height_src)
        FROM e LEFT JOIN (
          SELECT e.id, true AS upd, est.pisos_est FROM e JOIN fp USING (id) JOIN est ON est.manzent = e.manzent
          WHERE fp.area >= 250 AND e.height_src IN ('ghsl','defecto') AND est.pisos_est * 2.8 + 0.5 > e.height) x USING (id)""")
    con.execute("DROP TABLE e; ALTER TABLE e3 RENAME TO e")
    print("manzanas asignadas:", con.execute("SELECT count(manzent), count(*) FROM e").fetchone())
con.execute(f"COPY e TO '{out_pq}' (FORMAT PARQUET, COMPRESSION ZSTD)")
# GeoJSONSeq mínimo para tippecanoe
con.execute(f"""COPY (SELECT height, min_height, coalesce(class, subtype) AS class, height_src, geometry FROM e)
  TO '{out_geojsonl}' WITH (FORMAT GDAL, DRIVER 'GeoJSONSeq')""")
print(con.execute("SELECT height_src, count(*), round(100.0*count(*)/sum(count(*)) OVER (),1) pct, round(avg(height),1) h_media FROM e GROUP BY 1 ORDER BY 2 DESC").fetchall())
print(f"{name}: listo en {time.time()-t:.0f}s -> {out_pq}")
