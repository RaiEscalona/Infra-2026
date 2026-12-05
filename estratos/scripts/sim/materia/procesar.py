"""Módulo materia: stock construido -> masa de materiales, y fuentes de áridos/cemento/rellenos.

Uso (desde la raíz del repo):
  uv run --with duckdb --with pandas --with openpyxl python -I scripts/sim/materia/procesar.py

Entradas (solo lectura):
  data/base/edificios_santiago.parquet           edificios Overture + altura estimada (con cut)
  data/sim/materia/raw/MI_ranges_20230905.xlsx   RASMI (Fishman et al. 2024, Zenodo 10.5281/zenodo.10782341)
  data/sim/materia/raw/osm_materia.json          Overpass: landuse=quarry|landfill, plantas de hormigón/cemento (ODbL)
  data/territorio/raw/arcgis/instalaciones_mineras_2025.geojson  SERNAGEOMIN (carbonatos de calcio, puzolana: cemento)
  data/territorio/raw/arcgis/relaves_2026_pts.geojson            SERNAGEOMIN catastro de relaves 2026
Salidas: data/sim/materia/web/{mi.json, comunas.json, grilla.geojson, fuentes.geojson, fuentes_pol.geojson, resumen.json}
"""
import json
import math
from pathlib import Path

import duckdb
import pandas as pd

ROOT = Path(__file__).resolve().parents[3]
RAW = ROOT / 'data/sim/materia/raw'
WEB = ROOT / 'data/sim/materia/web'
WEB.mkdir(parents=True, exist_ok=True)

REGION = 'LAM_LAM-M'  # RASMI R32: Latinoamérica (resto, ingreso medio); no existe celda propia para Chile
MATS = ['concrete', 'brick', 'wood', 'steel', 'glass', 'plastics', 'aluminum', 'copper']
# Tipologías RASMI usadas (función-estructura). Regla de asignación en tipologia_sql().
TIPOS = {
    'RS_M': ('RS', 'M', 'Vivienda baja de albañilería (1-2 pisos)'),
    'RM_M': ('RM', 'M', 'Edificio bajo de albañilería (3-4 pisos)'),
    'RM_C': ('RM', 'C', 'Edificio residencial de hormigón armado (5+ pisos)'),
    'NR_C': ('NR', 'C', 'No residencial de hormigón (comercio, educación, salud)'),
    'NR_S': ('NR', 'S', 'Industrial / bodega de acero'),
}
ALTURA_PISO = 3.0  # m por piso para pasar altura -> pisos (supuesto; Overture usa 3,2)

# ----------------------------------------------------------------------------- 1. intensidades RASMI
x = pd.ExcelFile(RAW / 'MI_ranges_20230905.xlsx')
mi = {}
for t, (fn, st, nombre) in TIPOS.items():
    mi[t] = {'nombre': nombre, 'rasmi': f'{fn}-{st} {REGION}', 'mat': {}}
    for m in MATS:
        d = pd.read_excel(x, m)
        r = d[(d.function == fn) & (d.structure == st) & (d.R5_32 == REGION)].iloc[0]
        mi[t]['mat'][m] = {'p25': round(float(r.p_25), 1), 'p50': round(float(r.p_50), 1), 'p75': round(float(r.p_75), 1),
                           'n_datos_region': int(r.raw_HF_db_count)}
    for p in ('p25', 'p50', 'p75'):
        mi[t][p] = round(sum(v[p] for v in mi[t]['mat'].values()), 1)  # kg/m² de superficie construida (suma por material)
(WEB / 'mi.json').write_text(json.dumps({'region': REGION, 'unidad': 'kg/m² superficie construida', 'tipos': mi}, ensure_ascii=False, indent=1))
print({t: (v['p25'], v['p50'], v['p75']) for t, v in mi.items()})

# ----------------------------------------------------------------------------- 2. stock construido
con = duckdb.connect()
con.sql("INSTALL spatial; LOAD spatial;")
NR_C = "('commercial','retail','office','school','university','college','kindergarten','hospital','clinic','civic','government','public','hotel','supermarket','service','religious','church','train_station','transportation')"
NR_S = "('industrial','warehouse','manufacture','factory')"
tipo_sql = f"""CASE WHEN class IN {NR_S} THEN 'NR_S' WHEN class IN {NR_C} THEN 'NR_C'
  WHEN pisos <= 2 THEN 'RS_M' WHEN pisos <= 4 THEN 'RM_M' ELSE 'RM_C' END"""
ci = lambda t, p: mi[t][p]
mi_case = lambda p: 'CASE tipo ' + ' '.join(f"WHEN '{t}' THEN {ci(t, p)}" for t in TIPOS) + ' END'
mat_case = lambda m: 'CASE tipo ' + ' '.join(f"WHEN '{t}' THEN {mi[t]['mat'][m]['p50']}" for t in TIPOS) + ' END'
con.sql(f"""
CREATE TABLE b AS
WITH g AS (
  SELECT cut, class, COALESCE(height, 3.0) AS h,
         ST_Transform(geometry, 'EPSG:4326', 'EPSG:32719', always_xy := true) AS gu
  FROM read_parquet('{ROOT}/data/base/edificios_santiago.parquet')
  WHERE class IS NULL OR class NOT IN ('roof','garage','garages','shed','carport','parking')
), h AS (
  SELECT cut, class, h, ST_Area(gu) AS huella, ST_X(ST_Centroid(gu)) AS x, ST_Y(ST_Centroid(gu)) AS y,
         GREATEST(1, ROUND(h / {ALTURA_PISO}))::INT AS pisos FROM g
)
SELECT *, {tipo_sql} AS tipo, huella * pisos AS sup FROM h WHERE huella > 4
""")
con.sql(f"""CREATE TABLE b2 AS SELECT *, sup * {mi_case('p25')} / 1000 AS t25, sup * {mi_case('p50')} / 1000 AS t50,
  sup * {mi_case('p75')} / 1000 AS t75, sup * {mat_case('concrete')} / 1000 AS hormigon, sup * {mat_case('steel')} / 1000 AS acero,
  sup * {mat_case('brick')} / 1000 AS ladrillo FROM b""")
print(con.sql("SELECT tipo, count(*), round(sum(sup)/1e6,1) Mm2, round(sum(t50)/1e6,1) Mt FROM b2 GROUP BY 1 ORDER BY 1"))

com = con.sql("""SELECT cut, count(*) n, sum(huella) huella, sum(sup) sup, sum(huella*h) vol, sum(t25) t25, sum(t50) t50, sum(t75) t75,
  sum(hormigon) hormigon, sum(acero) acero, sum(ladrillo) ladrillo,
  sum(CASE WHEN tipo='RS_M' THEN sup END) s_rsm, sum(CASE WHEN tipo='RM_M' THEN sup END) s_rmm, sum(CASE WHEN tipo='RM_C' THEN sup END) s_rmc,
  sum(CASE WHEN tipo='NR_C' THEN sup END) s_nrc, sum(CASE WHEN tipo='NR_S' THEN sup END) s_nrs
  FROM b2 WHERE cut IS NOT NULL GROUP BY cut""").df().fillna(0)
comunas = {r.cut: {k: (int(r[k]) if k == 'n' else round(float(r[k]))) for k in com.columns if k != 'cut'} for _, r in com.iterrows()}
(WEB / 'comunas.json').write_text(json.dumps(comunas))

# Grilla de 500 m (UTM 19S) con masa por celda: para columnas a escala ciudad y para sumar zonas dibujadas.
CEL = 500
grid = con.sql(f"""SELECT floor(x/{CEL})::INT gx, floor(y/{CEL})::INT gy, sum(sup) sup, sum(t50) t50, sum(t25) t25, sum(t75) t75,
  sum(hormigon) hormigon, count(*) n FROM b2 GROUP BY 1, 2 HAVING sum(t50) > 50""").df()
con.sql("CREATE TABLE gc AS SELECT * FROM grid")
pts = con.sql(f"""SELECT gx, gy, ST_X(p) lon, ST_Y(p) lat FROM (
  SELECT gx, gy, ST_Transform(ST_Point(gx*{CEL}, gy*{CEL}), 'EPSG:32719', 'EPSG:4326', always_xy := true) p FROM gc)""").df()
pts2 = con.sql(f"""SELECT gx, gy, ST_X(p) lon, ST_Y(p) lat FROM (
  SELECT gx, gy, ST_Transform(ST_Point((gx+1)*{CEL}, (gy+1)*{CEL}), 'EPSG:32719', 'EPSG:4326', always_xy := true) p FROM gc)""").df()
g = grid.merge(pts, on=['gx', 'gy']).merge(pts2, on=['gx', 'gy'], suffixes=('', '_2'))
feats = []
for r in g.itertuples():
    a, b, c, d = round(r.lon, 5), round(r.lat, 5), round(r.lon_2, 5), round(r.lat_2, 5)
    feats.append({'type': 'Feature', 'properties': {'t': round(r.t50), 't25': round(r.t25), 't75': round(r.t75), 's': round(r.sup), 'hor': round(r.hormigon), 'n': int(r.n)},
                  'geometry': {'type': 'Polygon', 'coordinates': [[[a, b], [c, b], [c, d], [a, d], [a, b]]]}})
(WEB / 'grilla.geojson').write_text(json.dumps({'type': 'FeatureCollection', 'features': feats}, separators=(',', ':')))
tot = con.sql("SELECT count(*) n, sum(sup) sup, sum(t25) t25, sum(t50) t50, sum(t75) t75, sum(hormigon) hor FROM b2").df().iloc[0]
print('celdas', len(feats), 'total Mt', tot.t50 / 1e6)

# ----------------------------------------------------------------------------- 3. fuentes de material y destinos
osm = json.loads((RAW / 'osm_materia.json').read_text())['elements']


def centro(e):
    if e['type'] == 'node':
        return e['lon'], e['lat']
    b = e.get('bounds')
    return ((b['minlon'] + b['maxlon']) / 2, (b['minlat'] + b['maxlat']) / 2) if b else None


def area_m2(ring):
    if len(ring) < 4:
        return 0.0
    lat0 = math.radians(sum(p[1] for p in ring) / len(ring))
    kx, ky = 111320 * math.cos(lat0), 110540
    s = 0.0
    for (x1, y1), (x2, y2) in zip(ring, ring[1:]):
        s += (x1 * kx) * (y2 * ky) - (x2 * kx) * (y1 * ky)
    return abs(s) / 2


def anillos(e):
    if e['type'] == 'way' and 'geometry' in e:
        r = [[round(p['lon'], 6), round(p['lat'], 6)] for p in e['geometry']]
        return [r] if len(r) >= 4 and r[0] == r[-1] else []
    if e['type'] == 'relation':
        out = []
        for m in e.get('members', []):
            if m.get('role') == 'outer' and 'geometry' in m:
                r = [[round(p['lon'], 6), round(p['lat'], 6)] for p in m['geometry']]
                if len(r) >= 4 and r[0] == r[-1]:
                    out.append(r)
        return out
    return []


def clasificar(t):
    lu, mm, ind = t.get('landuse'), t.get('man_made'), (t.get('industrial') or '').lower()
    nom = (t.get('name') or '').lower()
    res = (t.get('resource') or '').lower()
    if lu == 'cemetery' or 'cementerio' in nom:
        return None
    if lu == 'quarry':
        if any(k in res for k in ('copper', 'molyb', 'gold')) or 'rajo' in nom:
            return 'mina'
        return 'aridos'
    if lu == 'landfill':
        if mm in ('tailings_pond',) or 'relave' in nom or 'tranque' in nom:
            return 'relave'
        if mm == 'spoil_heap' or 'lastre' in nom:
            return 'esteril'
        return 'relleno'
    if 'cement' in ind or 'cemento' in nom or 'cement' in nom:
        return 'cemento'
    if 'concrete' in ind or 'hormig' in nom or (t.get('product') or '').lower().find('concrete') >= 0:
        return 'hormigon'
    if 'árido' in nom or 'arido' in nom or 'pétreo' in nom or 'petreo' in nom or 'aggregate' in ind:
        return 'aridos'
    if ind == 'mining':
        return 'mina'
    return None


fuentes, poligonos = [], []
for e in osm:
    t = e.get('tags', {})
    k = clasificar(t)
    if not k:
        continue
    c = centro(e)
    if not c:
        continue
    rs = anillos(e)
    a = sum(area_m2(r) for r in rs)
    p = {'tipo': k, 'nombre': t.get('name') or '', 'area_ha': round(a / 1e4, 1), 'fuente': f"OSM {e['type']}/{e['id']}", 'conf': 'medido'}
    fuentes.append({'type': 'Feature', 'properties': p, 'geometry': {'type': 'Point', 'coordinates': [round(c[0], 5), round(c[1], 5)]}})
    for r in rs:
        poligonos.append({'type': 'Feature', 'properties': {'tipo': k, 'nombre': p['nombre']}, 'geometry': {'type': 'Polygon', 'coordinates': [r]}})

# SERNAGEOMIN: materias primas del cemento en la RM y alrededores (carbonatos de calcio, puzolana) activas.
inst = json.loads((ROOT / 'data/territorio/raw/arcgis/instalaciones_mineras_2025.geojson').read_text())['features']
vistos = set()
for f in inst:
    q = f['properties']
    rec = (q.get('RecursoPrimarioInstalacion') or '').strip()
    if rec not in ('CARBONATOS DE CALCIO', 'PUMICITA', 'PUZOLANA') or (q.get('Estado') or '').strip() != 'ACTIVA':
        continue
    lon, lat = q.get('Longitud'), q.get('Latitud')
    if not lon or not (-34.6 < lat < -32.4 and -71.8 < lon < -69.8):
        continue
    key = (q.get('NombreFaena') or '').strip()
    if key in vistos:
        continue
    vistos.add(key)
    fuentes.append({'type': 'Feature', 'properties': {'tipo': 'caliza', 'nombre': f"{key.title()} ({rec.lower()})", 'area_ha': 0,
                    'empresa': (q.get('NombreEmpresa') or '').strip().title(), 'fuente': 'SERNAGEOMIN instalaciones mineras 2025', 'conf': 'medido'},
                    'geometry': {'type': 'Point', 'coordinates': [round(lon, 5), round(lat, 5)]}})

# Relaves (contexto): depósitos de la RM del catastro 2026.
rel = json.loads((ROOT / 'data/territorio/raw/arcgis/relaves_2026_pts.geojson').read_text())['features']
for f in rel:
    q = f['properties']
    if q.get('CUT_REG') != '13':
        continue
    fuentes.append({'type': 'Feature', 'properties': {'tipo': 'relave', 'nombre': f"{(q.get('NOMBRE_INSTALACION') or '').strip().title()} · {(q.get('NOMBRE_FAENA') or '').strip().title()}",
                    'area_ha': 0, 'ton_aut': q.get('TONELAJE_AUTORIZADO') or 0, 'estado': q.get('ESTADO_INSTALACION_2026'),
                    'fuente': 'SERNAGEOMIN catastro de depósitos de relaves 2026', 'conf': 'medido'},
                    'geometry': {'type': 'Point', 'coordinates': [round(q['LONGITUD'], 5), round(q['LATITUD'], 5)]}})

(WEB / 'fuentes.geojson').write_text(json.dumps({'type': 'FeatureCollection', 'features': fuentes}, ensure_ascii=False, separators=(',', ':')))
(WEB / 'fuentes_pol.geojson').write_text(json.dumps({'type': 'FeatureCollection', 'features': poligonos}, ensure_ascii=False, separators=(',', ':')))
from collections import Counter
cnt = Counter(f['properties']['tipo'] for f in fuentes)
print(cnt, 'poligonos', len(poligonos))
(WEB / 'resumen.json').write_text(json.dumps({
    'edificios': int(tot.n), 'sup_m2': round(float(tot.sup)), 't25': round(float(tot.t25)), 't50': round(float(tot.t50)), 't75': round(float(tot.t75)),
    'hormigon_t': round(float(tot.hor)), 'celda_m': CEL, 'altura_piso_m': ALTURA_PISO, 'fuentes': dict(cnt),
}, ensure_ascii=False, indent=1))
