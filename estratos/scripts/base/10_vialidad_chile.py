"""Une los extractos regionales de calles principales + rieles (08_vialidad_por_regiones.sh) con el extracto completo de
Gran Santiago, deduplica por id y recorta a Chile (punto sobre la línea dentro de una comuna). Agrega la columna cut.
Solo usa los extractos regionales cuya descarga terminó (ver log_seg_<nombre>.txt).
Uso: uv run -q --with duckdb python scripts/base/10_vialidad_chile.py
Salida: data/base/raw/overture_segments_chile.parquet  (luego: 06_roads.py chile && 05_tiles.sh roads chile)
"""
import pathlib, duckdb

root = pathlib.Path(__file__).resolve().parents[2]
base = root / "data/base"; raw = base / "raw"

# Un extracto regional se usa solo si su log trae la línea final de 02_overture_transport.py ("<nombre> [...] <n>s"):
# así se ignoran los que siguen descargándose (archivo de 0 bytes o a medio escribir).
files = []
for f in sorted(raw.glob("overture_segments_r*.parquet")):
    nm = f.stem.removeprefix("overture_segments_")
    lg = raw / f"log_seg_{nm}.txt"
    if f.stat().st_size > 0 and lg.exists() and any(l.startswith(f"{nm} [") for l in lg.read_text().splitlines()):
        files.append(f)
files.append(raw / "overture_segments_santiago.parquet")
print("extractos:", [f.name for f in files])

con = duckdb.connect()
con.execute("INSTALL spatial; LOAD spatial; SET geometry_always_xy = true;")
cols = "id, subtype, class, subclass, name, rail_flags, surface, route_name, route_ref, level, source_ds, geometry"
union = " UNION ALL ".join(f"SELECT {cols} FROM '{f}'" for f in files)
con.execute(f"CREATE TABLE s AS SELECT DISTINCT ON (id) * FROM ({union}) ORDER BY id")
con.execute(f"CREATE TABLE c AS SELECT cut, ST_Simplify(geometry, 0.0005) AS g FROM '{base}/limites_comunas.parquet'")
# Punto sobre la línea (no el centroide, que en curvas puede caer fuera) para asignar comuna; una comuna por segmento.
con.execute("""
CREATE TABLE out AS
SELECT s.*, c.cut FROM (SELECT *, ST_PointOnSurface(geometry) AS p FROM s) s
JOIN c ON ST_Intersects(c.g, s.p)
QUALIFY row_number() OVER (PARTITION BY s.id ORDER BY c.cut) = 1
""")
# Las comunas simplificadas dejan rendijas justo en sus bordes, que muchas veces son calles; también la costa. Los que no
# cayeron en ninguna comuna se asignan a la más cercana si está a menos de ~1 km (0.01°); el resto (Argentina, Bolivia, Perú) se descarta.
con.execute("""
INSERT INTO out
SELECT s.*, c.cut FROM (SELECT *, ST_PointOnSurface(geometry) AS p FROM s WHERE id NOT IN (SELECT id FROM out)) s
JOIN c ON ST_DWithin(c.g, s.p, 0.01)
QUALIFY row_number() OVER (PARTITION BY s.id ORDER BY ST_Distance(c.g, s.p), c.cut) = 1
""")
n_in = con.execute("SELECT count(*) FROM s").fetchone()[0]
n_out = con.execute("SELECT count(*) FROM out").fetchone()[0]
print(f"únicos {n_in}  dentro de Chile {n_out}  descartados {n_in - n_out}")
# rail_flags viene repetido por regla (p. ej. "is_bridge,is_bridge,..."); se deja cada bandera una vez.
con.execute("UPDATE out SET rail_flags = NULLIF(array_to_string(list_sort(list_distinct(string_split(rail_flags, ','))), ','), '')")
con.execute(f"COPY (SELECT {cols}, cut FROM out ORDER BY cut, id) TO '{raw}/overture_segments_chile.parquet' (FORMAT PARQUET, COMPRESSION ZSTD)")
for r in con.execute("SELECT subtype, class, count(*) n FROM out GROUP BY ALL ORDER BY subtype, n DESC").fetchall():
    print(*r)
