"""Extrae una manzana real (Censo 2024) con sus edificios (Overture + alturas de data/base) y calles cercanas
a un JSON de escena base en metros locales (UTM 19S relativo al centroide) + lon/lat.
Uso: uv run --with duckdb python scripts/neteo/prototipo/extraer_manzana.py [MANZENT] [salida]
"""
import sys, json, duckdb
MZ = sys.argv[1] if len(sys.argv) > 1 else "13101021005024"
OUT = sys.argv[2] if len(sys.argv) > 2 else f"data/neteo/escena_base_{MZ}.json"
c = duckdb.connect(); c.sql("INSTALL spatial; LOAD spatial")
U = "st_transform({g}, 'OGC:CRS84', 'EPSG:32719', always_xy:=true)"
mz = c.sql(f"""select manzent_str, cut, COMUNA, n_per, n_hog, n_tipo_viv_depto, n_tipo_viv_casa,
  st_asgeojson(geometry) gj, st_asgeojson({U.format(g='geometry')}) gu,
  st_x(st_centroid({U.format(g='geometry')})) cx, st_y(st_centroid({U.format(g='geometry')})) cy,
  st_area({U.format(g='geometry')}) area
  from 'data/base/manzanas_censo2024.parquet' where manzent_str='{MZ}'""").fetchall()
mz = mz[0] if mz else None
assert mz, "manzana no encontrada"
(mzid, cut, comuna, n_per, n_hog, n_depto, n_casa, gj, gu, cx, cy, area) = mz
def local(geo):
    g = json.loads(geo)
    def tx(ring): return [[round(x - cx, 2), round(y - cy, 2)] for x, y in ring]
    if g["type"] == "Polygon": return [tx(r) for r in g["coordinates"]]
    if g["type"] == "MultiPolygon": return [tx(r) for r in max(g["coordinates"], key=lambda p: len(p[0]))]
    if g["type"] == "LineString": return tx(g["coordinates"])
    return None
eds = c.sql(f"""select id, class, num_floors, height, height_src, st_asgeojson({U.format(g='geometry')}) gu,
  st_area({U.format(g='geometry')}) a from 'data/base/edificios_santiago.parquet' where manzent='{MZ}'""").fetchall()
calles = c.sql(f"""with m as (select geometry g from 'data/base/manzanas_censo2024.parquet' where manzent_str='{MZ}')
  select v.id, v.class, v.name, st_asgeojson({U.format(g='v.geometry')}) gu from 'data/base/vialidad_santiago.parquet' v, m
  where st_intersects(v.geometry, st_buffer(m.g, 0.0008)) and v.subtype='road'""").fetchall()
escena = {
  "version": "neteo-escena/0.1", "origen": {"manzent": mzid, "cut": cut, "comuna": comuna,
  "crs_local": "EPSG:32719 relativo a origen_utm", "origen_utm": [round(cx, 2), round(cy, 2)]},
  "censo": {"n_per": n_per, "n_hog": n_hog, "n_viv_depto": n_depto, "n_viv_casa": n_casa},
  "parcelas": [{"id": f"mz-{mzid}", "tipo": "manzana", "poligono": local(gu), "area_m2": round(area, 1)}],
  "edificios": [], "calles": [],
}
for (i, cl, nf, h, hs, g, a) in eds:
    h = float(h or 6)
    escena["edificios"].append({"id": i, "clase": cl, "huella": local(g), "area_m2": round(a, 1), "altura_m": round(h, 1),
      "pisos": int(nf) if nf else max(1, round(h / 3.0)), "altura_fuente": hs, "techo": {"tipo": "plano"},
      "fachadas": [], "intervenciones": []})
for (i, cl, nm, g) in calles:
    escena["calles"].append({"id": i, "clase": cl, "nombre": nm, "eje": local(g), "bloqueada": True})
open(OUT, "w").write(json.dumps(escena, ensure_ascii=False))
print(f"{OUT}: {len(escena['edificios'])} edificios, {len(escena['calles'])} calles, manzana {area:.0f} m2, {comuna}")
