"""Límites administrativos oficiales y manzanas del Censo 2024 (INE).
Fuente: https://storage.googleapis.com/bktdescargascenso2024/Cartografia/GEOPARQUET/Cartografía_censo2024_RXX.zip
Para no bajar ~800 MB, se leen por HTTP range (fsspec + zipfile) solo las capas Regional/Provincial/Comunal/Limite_Urbano
de cada región; las Manzanas (pesadas, con ~250 indicadores censales) se toman de las regiones descargadas completas en raw/censo/RXX.
Salida: data/base/limites_{regiones,provincias,comunas,limite_urbano}.parquet, data/base/manzanas_censo2024.parquet
        y GeoJSONSeq livianos en data/base/raw para tippecanoe.
Uso: uv run --with duckdb,fsspec,aiohttp,requests python scripts/base/04_limites.py [todo|limites|manzanas]
"""
import pathlib, zipfile, glob, urllib.parse, sys
import duckdb, fsspec
ROOT = pathlib.Path(__file__).resolve().parents[2]
RAW = ROOT / "data/base/raw/censo"
CAPAS = ["Regional", "Provincial", "Comunal", "Limite_Urbano"]
BASE = "https://storage.googleapis.com/bktdescargascenso2024/Cartografia/GEOPARQUET/"
regs = [f"R{i:02d}" for i in range(1, 17)]
MODO = sys.argv[1] if len(sys.argv) > 1 else "todo"   # todo | limites | manzanas

for r in (regs if MODO not in ("manzanas", "local") else []):   # local = no descarga, usa lo que hay en raw/censo
    dest = RAW / r
    have = all(glob.glob(str(dest / f"*_{c}.parquet")) for c in CAPAS)
    if have:
        continue
    url = BASE + urllib.parse.quote(f"Cartografía_censo2024_{r}.zip")
    with fsspec.open(url, "rb", block_size=1 << 20) as f:
        z = zipfile.ZipFile(f)
        for n in z.namelist():
            if any(n.endswith(f"_{c}.parquet") for c in CAPAS):
                z.extract(n, dest)
                print(r, n, flush=True)

con = duckdb.connect()
con.execute("INSTALL spatial; LOAD spatial; SET geometry_always_xy = true;")
def files(capa):
    ok = []
    for f in sorted(glob.glob(str(RAW / "R*" / "**" / f"*_{capa}.parquet"), recursive=True)):
        try:
            con.execute(f"SELECT count(*) FROM parquet_metadata('{f}')")
            ok.append(f)
        except duckdb.Error:
            print("omitido (incompleto):", f)
    return ok

# SIRGAS 2000 (EPSG:4674) ≈ WGS84 a nivel sub-métrico: se reetiqueta como 4326 sin transformar.
out = ROOT / "data/base"
q = {
 "regiones":  "SELECT lpad(COD_REGION::VARCHAR,2,'0') AS cod_region, REGION AS nombre, SHAPE AS geometry",
 "provincias":"SELECT lpad(COD_PROVINCIA::VARCHAR,3,'0') AS cod_provincia, PROVINCIA AS nombre, lpad(COD_REGION::VARCHAR,2,'0') AS cod_region, SHAPE AS geometry",
 "comunas":   "SELECT lpad(CUT::VARCHAR,5,'0') AS cut, COMUNA AS nombre, lpad(COD_PROVINCIA::VARCHAR,3,'0') AS cod_provincia, PROVINCIA AS provincia, lpad(COD_REGION::VARCHAR,2,'0') AS cod_region, REGION AS region, SHAPE AS geometry",
 "limite_urbano": "SELECT *",
}
src = {"regiones": "Regional", "provincias": "Provincial", "comunas": "Comunal", "limite_urbano": "Limite_Urbano"}
for k, sel in (q.items() if MODO != "manzanas" else []):
    fl = files(src[k])
    con.execute(f"CREATE OR REPLACE TABLE t AS {sel} FROM read_parquet({fl}, union_by_name=true)")
    cols = [c[0] for c in con.execute("DESCRIBE t").fetchall()]
    if k == "limite_urbano":
        geo = "SHAPE"; keep = [c for c in cols if c in ("CUT", "COMUNA", "URBANO", "NOMBRE", "COD_URBANO", "LOCALIDAD", "ENTIDAD")]
        sel2 = ", ".join(keep) + (", " if keep else "") + "lpad(CUT::VARCHAR,5,'0') AS cut, " if "CUT" in cols else ", ".join(keep)
        con.execute(f"CREATE OR REPLACE TABLE t AS SELECT * EXCLUDE (SHAPE, SHAPE_bbox) , ST_MakeValid(SHAPE::GEOMETRY) AS geometry FROM t" if "SHAPE_bbox" in cols else "CREATE OR REPLACE TABLE t AS SELECT * EXCLUDE (SHAPE), ST_MakeValid(SHAPE::GEOMETRY) AS geometry FROM t")
    else:
        con.execute("CREATE OR REPLACE TABLE t AS SELECT * EXCLUDE (geometry), ST_MakeValid(geometry::GEOMETRY) AS geometry FROM t")
    con.execute(f"COPY t TO '{out}/limites_{k}.parquet' (FORMAT PARQUET, COMPRESSION ZSTD)")
    simp = {"regiones": 0.002, "provincias": 0.001, "comunas": 0.0003, "limite_urbano": 0.0001}[k]
    props = {"regiones": "cod_region, nombre", "provincias": "cod_provincia, nombre, cod_region",
             "comunas": "cut, nombre, cod_provincia, cod_region, region", "limite_urbano": "* EXCLUDE (geometry)"}[k]
    con.execute(f"""COPY (SELECT {props}, ST_SimplifyPreserveTopology(geometry, {simp}) AS geometry FROM t)
        TO '{ROOT}/data/base/raw/{k}.geojsonl' WITH (FORMAT GDAL, DRIVER 'GeoJSONSeq')""")
    print(k, con.execute("SELECT count(*) FROM t").fetchone()[0], "desde", len(fl), "archivos")

# Respaldo para regiones cuya capa INE no se pudo bajar (R12 Magallanes pesa 279 MB): comunas desde
# data/ambiente/raw/dpa/fcortes_comunas.geojson (derivado de BCN, 346 comunas) y regiones por disolución de comunas.
if MODO != "manzanas":
    fb = ROOT / "data/ambiente/raw/dpa/fcortes_comunas.geojson"
    con.execute(f"CREATE OR REPLACE TABLE com AS SELECT * REPLACE (ST_GeomFromWKB(ST_AsWKB(geometry)) AS geometry), 'INE Censo 2024' AS fuente FROM '{out}/limites_comunas.parquet'")
    falt = [r[0] for r in con.execute("SELECT DISTINCT lpad(codregion::VARCHAR,2,'0') FROM ST_Read(?) EXCEPT SELECT DISTINCT cod_region FROM com", [str(fb)]).fetchall()] if fb.exists() else []
    if falt:
        con.execute(f"""INSERT INTO com BY NAME SELECT lpad(cod_comuna::VARCHAR,5,'0') AS cut, upper(Comuna) AS nombre,
              lpad(codregion::VARCHAR,2,'0') AS cod_region, Region AS region, Provincia AS provincia,
              ST_GeomFromWKB(ST_AsWKB(ST_MakeValid(geom))) AS geometry, 'BCN (respaldo fcortes)' AS fuente
            FROM ST_Read('{fb}') WHERE lpad(codregion::VARCHAR,2,'0') IN {tuple(falt) + ('',)}""")
        con.execute(f"COPY com TO '{out}/limites_comunas.parquet' (FORMAT PARQUET, COMPRESSION ZSTD)")
        con.execute(f"""COPY (SELECT cut, nombre, cod_provincia, cod_region, region, fuente, ST_SimplifyPreserveTopology(geometry, 0.0003) AS geometry FROM com)
            TO '{ROOT}/data/base/raw/comunas.geojsonl' WITH (FORMAT GDAL, DRIVER 'GeoJSONSeq')""")
        print("comunas de respaldo para regiones", falt)
    con.execute(f"CREATE OR REPLACE TABLE reg AS SELECT * REPLACE (ST_GeomFromWKB(ST_AsWKB(geometry)) AS geometry) FROM '{out}/limites_regiones.parquet'")
    falt_r = [r[0] for r in con.execute("SELECT DISTINCT cod_region FROM com EXCEPT SELECT cod_region FROM reg").fetchall()]
    if falt_r:
        con.execute(f"""INSERT INTO reg BY NAME SELECT cod_region, any_value(region) AS nombre, ST_Union_Agg(ST_Buffer(geometry, 0)) AS geometry
            FROM com WHERE cod_region IN {tuple(falt_r) + ('',)} GROUP BY 1""")
        con.execute(f"COPY reg TO '{out}/limites_regiones.parquet' (FORMAT PARQUET, COMPRESSION ZSTD)")
        con.execute(f"""COPY (SELECT cod_region, nombre, ST_SimplifyPreserveTopology(geometry, 0.002) AS geometry FROM reg)
            TO '{ROOT}/data/base/raw/regiones.geojsonl' WITH (FORMAT GDAL, DRIVER 'GeoJSONSeq')""")
        print("regiones por disolución de comunas", falt_r)
if MODO == "limites": sys.exit(0)
# Manzanas: código de manzana (MANZENT, 14 dígitos = CUT(5)+distrito(2)+área(1)+zona(3)+manzana(3)) + indicadores clave
mf = files("Manzanas")
con.execute(f"""CREATE OR REPLACE TABLE m AS SELECT lpad(CAST(CAST(MANZENT AS BIGINT) AS VARCHAR), 14, '0') AS manzent_str, lpad(CUT::VARCHAR, 5, '0') AS cut,
    * EXCLUDE (SHAPE, SHAPE_bbox, CUT), ST_MakeValid(SHAPE::GEOMETRY) AS geometry FROM read_parquet({mf}, union_by_name=true)""")
con.execute(f"COPY m TO '{out}/manzanas_censo2024.parquet' (FORMAT PARQUET, COMPRESSION ZSTD)")
con.execute(f"""COPY (SELECT manzent_str AS manzent, cut, n_per::INT AS n_per, n_vp::INT AS n_viv,
        round(n_per / nullif(ST_Area_Spheroid(geometry) / 10000, 0), 1) AS dens_hab_ha,
        ST_SimplifyPreserveTopology(geometry, 0.00003) AS geometry FROM m)
    TO '{ROOT}/data/base/raw/manzanas.geojsonl' WITH (FORMAT GDAL, DRIVER 'GeoJSONSeq')""")
print("manzanas", con.execute("SELECT count(*), count(DISTINCT cut) FROM m").fetchone(), "desde", [pathlib.Path(f).parent.name for f in mf])
