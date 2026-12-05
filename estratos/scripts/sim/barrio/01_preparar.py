"""Módulo barrio: prepara capas compactas para el visor (data/sim/barrio/web/).

Uso: timeout 900 uv run --with duckdb,pyarrow python -I scripts/sim/barrio/01_preparar.py
Porta los tres análisis de scripts/movilidad/06_impacto_barrio.py (carga TP vs oferta, seguridad vial, quién llega y cómo)
a archivos que el navegador consulta en un radio, más servicios (colegios, salud, áreas verdes, comercio) y población 2024.

Salidas (todas en data/sim/barrio/web/):
  venas.geojson     líneas de Metro/tren (perfil de 48 medias horas por línea, desde subidas Bip! de sus estaciones) y
                    recorridos de bus (buses/h en punta AM del GTFS; perfil de 48 medias horas del sistema de buses).
  paradas.json      paraderos y estaciones: lon, lat, modo, subidas día, subidas punta AM, percentil en su modo, oferta/h, perfil 48.
  siniestros.json   siniestros RM 2020-2025 agregados a celdas de ~40 m; esquinas.json: cruces de calles con ≥3 siniestros.
  servicios.json    colegios (MINEDUC, con matrícula), salud (DEIS vigentes), áreas verdes públicas (OSM), comercio (Overture, celdas 100 m).
  poblacion.json    personas del Censo 2024 por celda de 100 m (centroides de manzana), para m²/hab.
  eod.geojson       zonas EOD 2012 con partición modal y top 5 comunas de origen de quienes llegan.
"""
import json, os
import duckdb

ROOT = os.path.expanduser("~/proyectos/infra-futuro")
D = f"{ROOT}/data"
M = f"{D}/movilidad"
OUT = f"{D}/sim/barrio/web"
os.makedirs(OUT, exist_ok=True)
BB = (-70.95, -33.75, -70.45, -33.25)  # Gran Santiago (igual que ciclovías en movilidad)
INB = lambda x, y: f"{x} BETWEEN {BB[0]} AND {BB[2]} AND {y} BETWEEN {BB[1]} AND {BB[3]}"

con = duckdb.connect()
con.execute("INSTALL spatial; LOAD spatial; SET geometry_always_xy = true;")
q = lambda s: con.sql(s).fetchall()


def dump(name, obj):
    p = f"{OUT}/{name}"
    with open(p, "w") as f:
        json.dump(obj, f, ensure_ascii=False, separators=(",", ":"))
    print(name, round(os.path.getsize(p) / 1e6, 2), "MB")


r5 = lambda v: round(float(v), 5)

# ------------------------------------------------------------------ paradas y estaciones con perfil de 48 medias horas
# percentil de subidas en punta AM dentro de su modo; para Metro se usa el percentil de carga por tren (metro_carga.07)
rows = q(f"""
WITH b AS (
  SELECT modo, simt, nombre, sub_laboral, sub_punta_am, perfil_laboral_48 p, ST_X(geom) x, ST_Y(geom) y,
         percent_rank() OVER (PARTITION BY modo ORDER BY sub_punta_am) pr
  FROM '{M}/bip_subidas_paradas.parquet' WHERE geom IS NOT NULL),
mc AS (SELECT nombre, lineas, trenes_h_punta_am, subidas_por_tren_punta_am, percentil_carga, geom FROM '{M}/metro_carga.parquet'),
tp AS (SELECT stop_id, veh_h_punta_am FROM '{M}/tp_paradas.parquet' WHERE modo='bus')
SELECT b.modo, b.simt, b.nombre, b.sub_laboral, b.sub_punta_am, b.pr, b.p, b.x, b.y,
  coalesce(tp.veh_h_punta_am, m.trenes_h_punta_am) oferta, m.lineas, m.subidas_por_tren_punta_am, m.percentil_carga
FROM b LEFT JOIN tp ON tp.stop_id = b.simt
LEFT JOIN mc m ON b.modo <> 'BUS' AND ST_Distance_Sphere(m.geom, ST_Point(b.x, b.y)) < 250
WHERE {INB('b.x', 'b.y')}
QUALIFY row_number() OVER (PARTITION BY b.modo, b.simt, b.nombre, b.x ORDER BY ST_Distance_Sphere(m.geom, ST_Point(b.x, b.y))) = 1
""")
par = []
for modo, simt, nom, sl, spa, pr, p, x, y, of, lin, spt, pc in rows:
    p = list(p or [0] * 48)
    mx = max(p) or 1
    par.append([r5(x), r5(y), {"BUS": 0, "Metro": 1, "Tren": 2}.get(modo, 0), simt, nom, round(sl or 0), round(spa or 0),
                round(pc if pc is not None else pr * 100), round(of or 0, 1), lin or "", round(spt or 0),
                [round(99 * v / mx) for v in p]])
dump("paradas.json", {"campos": ["lon", "lat", "modo(0 bus,1 metro,2 tren)", "simt", "nombre", "sub_laboral", "sub_punta_am",
                                  "percentil", "oferta_veh_h_punta_am", "lineas", "subidas_por_tren_punta_am", "perfil48_rel"],
                      "fuente": "DTPM subidas Bip! abril 2026 (promedio laboral) + GTFS DTPM 14-11-2026", "p": par})

# perfil del sistema por modo (48 medias horas, subidas totales)
perf_modo = {}
for modo, mh, s in q(f"""SELECT modo, media_hora, sum(subidas) FROM '{M}/bip_subidas_media_hora.parquet'
                        WHERE tipo_dia ILIKE '%labor%' GROUP BY 1,2 ORDER BY 1,2"""):
    h, m = map(int, mh.split(":"))
    perf_modo.setdefault(modo, [0] * 48)[h * 2 + m // 30] += s
print("modos perfil", {k: round(sum(v)) for k, v in perf_modo.items()})

# perfil por línea de Metro: suma de perfiles de sus estaciones (estaciones de combinación se reparten en partes iguales)
linea_p = {}
for x, y, modo, simt, nom, sl, spa, pc, of, lin, spt, p in par:
    if modo != 1 or not lin:
        continue
    ls = lin.split()
    for l in ls:
        acc = linea_p.setdefault(l, [0.0] * 48)
        for i, v in enumerate(p):
            acc[i] += v / 99 * sl / len(ls)  # perfil relativo × subidas del día → forma ponderada por volumen
gmax = max(max(v) for v in linea_p.values()) if linea_p else 1
bus = perf_modo.get("BUS") or next(iter(perf_modo.values()))
bmax = max(bus) or 1

feats = []
for rid, nom, modo, color, veh, wkt in q(f"""
  SELECT route_id, nombre, modo, color, veh_h_punta_am, ST_AsGeoJSON(ST_SimplifyPreserveTopology(geom, 0.00012))
  FROM '{M}/tp_rutas.parquet' WHERE sentido = 0 AND (modo <> 'bus' OR veh_h_punta_am >= 4)
  QUALIFY row_number() OVER (PARTITION BY route_id ORDER BY largo_km DESC) = 1"""):
    g = json.loads(wkt)
    g["coordinates"] = [[r5(a), r5(b)] for a, b in g["coordinates"]] if g["type"] == "LineString" else g["coordinates"]
    if modo == "bus":
        pr = [round(v / bmax, 3) for v in bus]
    else:
        lp = linea_p.get(rid)
        pr = [round(v / gmax, 3) for v in lp] if lp else [round(v / bmax, 3) for v in bus]
    feats.append({"type": "Feature", "geometry": g, "properties": {"id": rid, "nombre": nom, "modo": modo, "color": color or "#e5e7eb",
                                                                   "veh": round(veh or 0, 1), "perfil": pr}})
with open(f"{OUT}/venas.geojson", "w") as f:
    json.dump({"type": "FeatureCollection", "features": feats}, f, separators=(",", ":"))
print("venas", len(feats), round(os.path.getsize(f"{OUT}/venas.geojson") / 1e6, 2), "MB")

# ------------------------------------------------------------------ siniestros (celdas ~40 m) y esquinas críticas
C = 0.0004
sin = q(f"""SELECT round(ST_X(geom)/{C})::BIGINT gx, round(ST_Y(geom)/{C})::BIGINT gy, count(*), sum(fallecidos), sum(graves),
  sum(atropello), sum(bicicleta), sum(lesionados)
  FROM '{M}/siniestros.parquet' WHERE geom IS NOT NULL AND {INB('ST_X(geom)', 'ST_Y(geom)')} GROUP BY 1,2""")
anios = q(f"SELECT min(anio), max(anio) FROM '{M}/siniestros.parquet'")[0]
dump("siniestros.json", {"celda_grados": C, "anios": anios, "campos": ["lon", "lat", "n", "fallecidos", "graves", "atropellos", "bici", "lesionados"],
                         "c": [[r5(gx * C), r5(gy * C), n, f or 0, g or 0, a or 0, b or 0, l or 0] for gx, gy, n, f, g, a, b, l in sin]})
esq = q(f"""SELECT least(calle_1, calle_2) c1, greatest(calle_1, calle_2) c2, count(*) n, sum(fallecidos), sum(graves), sum(lesionados),
   sum(atropello), median(ST_X(geom)), median(ST_Y(geom))
  FROM '{M}/siniestros.parquet' WHERE geom IS NOT NULL AND calle_1 <> '' AND calle_2 <> '' AND {INB('ST_X(geom)', 'ST_Y(geom)')}
  GROUP BY 1,2 HAVING count(*) >= 3""")
dump("esquinas.json", {"campos": ["calle_1", "calle_2", "n", "fallecidos", "graves", "lesionados", "atropellos", "lon", "lat"],
                       "e": [[a, b, n, f or 0, g or 0, l or 0, at or 0, r5(x), r5(y)] for a, b, n, f, g, l, at, x, y in esq]})

# ------------------------------------------------------------------ servicios
S = f"{D}/social/servicios"
col = q(f"""SELECT lon, lat, nombre, matricula_total, dependencia FROM '{S}/mineduc_establecimientos.parquet'
  WHERE estado='Funcionando' AND coalesce(matricula_total,0) > 0 AND lon IS NOT NULL AND {INB('lon', 'lat')}""")
sal = q(f"""SELECT lon, lat, nombre, tipo, es_aps, urgencia FROM '{S}/deis_establecimientos_salud.parquet'
  WHERE vigente AND lon IS NOT NULL AND {INB('lon', 'lat')}""")
ver = q(f"""SELECT ST_X(ST_Centroid(geometry)) x, ST_Y(ST_Centroid(geometry)) y, nombre, valor, area_m2
  FROM '{D}/ambiente/areas_verdes_osm.parquet' WHERE publico AND area_m2 >= 100 AND {INB('ST_X(ST_Centroid(geometry))', 'ST_Y(ST_Centroid(geometry))')}""")
CC = 0.001
com = q(f"""SELECT round(lon/{CC})::BIGINT, round(lat/{CC})::BIGINT, count(*) FROM '{S}/overture_places_chile.parquet'
  WHERE grupo IN ('comercio','feria_mercado') AND coalesce(operating_status,'open')='open' AND {INB('lon', 'lat')} GROUP BY 1,2""")
dump("servicios.json", {
    "colegios": [[r5(x), r5(y), n, m, d] for x, y, n, m, d in col],
    "salud": [[r5(x), r5(y), n, t, int(bool(a)), u or ""] for x, y, n, t, a, u in sal],
    "verdes": [[r5(x), r5(y), n or "", v, round(a)] for x, y, n, v, a in ver],
    "comercio_celda": CC, "comercio": [[r5(gx * CC), r5(gy * CC), n] for gx, gy, n in com],
    "fuentes": {"colegios": "MINEDUC directorio oficial + matrícula", "salud": "DEIS MINSAL establecimientos vigentes",
                "verdes": "OpenStreetMap (leisure=park/playground/garden, landuse=recreation_ground/village_green) públicos",
                "comercio": "Overture Maps Places (grupo comercio y ferias)"}})

# ------------------------------------------------------------------ población 2024 (celdas 100 m)
pob = q(f"""WITH m AS (SELECT n_per, ST_Centroid(geometry) c FROM '{D}/social/censo/censo2024_manzanas_rm.parquet' WHERE n_per > 0)
  SELECT round(ST_X(c)/{CC})::BIGINT, round(ST_Y(c)/{CC})::BIGINT, sum(n_per) FROM m WHERE {INB('ST_X(c)', 'ST_Y(c)')} GROUP BY 1,2""")
dump("poblacion.json", {"celda": CC, "fuente": "INE Censo 2024, personas por manzana (centroide)",
                        "c": [[r5(gx * CC), r5(gy * CC), round(n)] for gx, gy, n in pob]})

# ------------------------------------------------------------------ EOD 2012: zonas + quién llega
od = q(f"""WITH t AS (SELECT o.zona_d, c.comuna, sum(o.viajes) v, sum(o.viajes_punta_am) vp FROM '{M}/eod2012_od_zona.parquet' o
     JOIN '{M}/eod2012_zonas.parquet' c ON c.zona = o.zona_o GROUP BY 1,2)
  SELECT zona_d, list(struct_pack(comuna := comuna, v := round(v), vp := round(vp)) ORDER BY v DESC)[1:6], sum(v) FROM t GROUP BY 1""")
odm = {z: (lst, tot) for z, lst, tot in od}
fz = []
for z, comu, va, vg, apa, ptp, pau, pca, pbi, tm, gj in q(f"""SELECT zona, comuna, viajes_atraidos, viajes_generados, atraidos_punta_am,
     pct_tp, pct_auto, pct_caminata, pct_bici, tiempo_medio_min, ST_AsGeoJSON(ST_SimplifyPreserveTopology(geom, 0.0002)) FROM '{M}/eod2012_zonas.parquet'"""):
    lst, tot = odm.get(z, ([], 0))
    fz.append({"type": "Feature", "geometry": json.loads(gj), "properties": {
        "zona": z, "comuna": comu, "atraidos": round(va or 0), "generados": round(vg or 0), "atraidos_am": round(apa or 0),
        "pct_tp": ptp, "pct_auto": pau, "pct_caminata": pca, "pct_bici": pbi, "tiempo_min": tm,
        "origen": [{"comuna": d["comuna"], "pct": round(100 * d["v"] / tot, 1) if tot else 0, "v": d["v"]} for d in lst]}})
with open(f"{OUT}/eod.geojson", "w") as f:
    json.dump({"type": "FeatureCollection", "features": fz}, f, ensure_ascii=False, separators=(",", ":"))
print("eod", len(fz), round(os.path.getsize(f"{OUT}/eod.geojson") / 1e6, 2), "MB")
dump("perfil_modos.json", {k: [round(x) for x in v] for k, v in perf_modo.items()})
