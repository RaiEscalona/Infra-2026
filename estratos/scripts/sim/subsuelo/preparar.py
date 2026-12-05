"""Módulo subsuelo: prepara capas web (zonas de suelo sísmico, agua DGA, suelos CIREN) y edificios con índice de resonancia.

Uso: cd ~/proyectos/infra-futuro && uv run --with shapely,pyarrow,numpy python scripts/sim/subsuelo/preparar.py

Método (ver visor/src/sim/subsuelo/README.md):
- Unidades sísmicas de Leyton et al. (2011) asignadas desde la geología SERNAGEOMIN 1:1.000.000:
  Pl3t (secuencias volcánicas pleistocenas: Ignimbrita Pudahuel) -> Unidad VI (cenizas): T0 >= 0,5 s, Vs30 150-400 m/s.
  Q1/Qf (sedimentos cuaternarios) -> Unidad II (gravas): T0 < 0,5 s sin peak claro, Vs30 400-800 m/s;
     salvo donde el PRMS marca napa freática somera -> se trata como finos saturados (Unidad VII): T0 >= 0,5 s (ESTIMADO).
  Unidades pre-cuaternarias -> Unidad I (roca): sin amplificación de sitio relevante.
- Periodo del edificio T = 0,1 N (ASCE 7-16 ec. 12.8-8). Cociente q = T / clamp(T, 0,5, 2,0) en suelo blando.
  Posible resonancia si 0,8 <= q <= 1,25 (criterio del módulo).
"""
import json, math, os, subprocess, collections
import numpy as np
import pyarrow.parquet as pq
from shapely.geometry import shape, mapping, box, Point
from shapely.ops import unary_union
from shapely import wkb, STRtree, points as shp_points
import shapely

ROOT = os.path.expanduser('~/proyectos/infra-futuro')
D = f'{ROOT}/data'
OUT = f'{D}/sim/subsuelo/web'
TMP = os.path.expanduser('~/.cache/claude-tmp/subsuelo')
os.makedirs(OUT, exist_ok=True); os.makedirs(TMP, exist_ok=True)
BB = box(-70.95, -33.75, -70.35, -33.15)
T_MIN, T_MAX = 0.5, 2.0
NAVES = {'industrial', 'warehouse', 'manufacture', 'factory', 'hangar', 'parking', 'retail', 'commercial', 'supermarket', 'roof', 'greenhouse', 'barn', 'farm_auxiliary', 'garage', 'garages', 'shed', 'storage_tank', 'service', 'transportation', 'train_station', 'sports_hall', 'stadium'}  # Leyton et al. 2011, Tabla 1 y texto (rango 0,05-2 s)

def load(p): return json.load(open(p))
def fc(feats): return {'type': 'FeatureCollection', 'features': feats}
def dump(obj, name):
    json.dump(obj, open(f'{OUT}/{name}', 'w'), ensure_ascii=False, separators=(',', ':'))
    print('ok', name, os.path.getsize(f'{OUT}/{name}') // 1024, 'KB')

# ---------------------------------------------------------------- 1. zonas sísmicas desde geología
geo = load(f'{D}/territorio/raw/arcgis/geologia_chile_1m.geojson')
napas = unary_union([shape(f['geometry']).buffer(0) for f in load(f'{D}/ambiente/web/riesgos_prms_napas.geojson')['features']])
feats = []
for f in geo['features']:
    g = shape(f['geometry'])
    if not g.intersects(BB): continue
    g = g.buffer(0).intersection(BB)
    if g.is_empty: continue
    p = f['properties']; cod = p['geo']
    base = {'geo': cod, 'epoca': p['epoca'], 'composicion': p['composicio']}
    if cod == 'Pl3t':
        parts = [(g, dict(base, zona='ceniza', unidad='VI', t_min=T_MIN, t_max=T_MAX, vs_min=150, vs_max=400, conf='estimado'))]
    elif cod in ('Q1', 'Qf'):
        blando = g.intersection(napas); duro = g.difference(napas)
        parts = [(duro, dict(base, zona='grava', unidad='II', t_min=0.05, t_max=0.5, vs_min=400, vs_max=800, conf='estimado')),
                 (blando, dict(base, zona='finos', unidad='VII', t_min=T_MIN, t_max=T_MAX, vs_min=150, vs_max=400, conf='estimado'))]
    elif cod.startswith('PPl') or cod.startswith('Q'):
        parts = [(g, dict(base, zona='sedimento', unidad='—', conf='estimado'))]
    else:
        parts = [(g, dict(base, zona='roca', unidad='I', conf='estimado'))]
    for gg, pr in parts:
        if gg.is_empty or gg.area < 1e-7: continue
        gg = gg.simplify(0.0004, preserve_topology=True)
        feats.append({'type': 'Feature', 'properties': pr, 'geometry': mapping(gg)})
dump(fc(feats), 'zonas_suelo.geojson')
zonas = [(shape(f['geometry']), f['properties']) for f in feats]

# ---------------------------------------------------------------- 2. agua: DGA
ar = load(f'{D}/territorio/raw/arcgis/dga_areas_de_restriccion_y_zonas_de_prohibicion.geojson')
shac = []
for f in ar['features']:
    p = f['properties']
    if p['COD_REG'] != '13': continue
    g = shape(f['geometry']).buffer(0)
    if not g.intersects(BB): continue
    shac.append({'type': 'Feature', 'geometry': mapping(g.simplify(0.0005, preserve_topology=True)),
                 'properties': {'shac': p['SHAC'], 'acuifero': p['NOM_ACUIF'], 'tipo': p['TIPO_LIMIT'], 'res_dga': p['RES_DGA'],
                                'anio_res': (None if not p['F_RES_DGA'] else int(1970 + p['F_RES_DGA'] / 3.15576e10))}})
dump(fc(shac), 'agua_shac_dga.geojson')

# decretos de escasez: ver scripts/sim/subsuelo/escasez.py
red = load(f'{D}/territorio/raw/arcgis/dga_red_hidrometrica.geojson')
pozos = [{'type': 'Feature', 'geometry': f['geometry'],
          'properties': {'nombre': f['properties']['NOM_ESTACION'], 'vigencia': f['properties']['VIGENCIA'], 'comuna': f['properties']['COMUNA'],
                         'altitud': f['properties']['ALTITUD']}}
         for f in red['features'] if f['properties']['TIPO_ESTACION'] == 'Control de Nivel' and shape(f['geometry']).within(BB)]
dump(fc(pozos), 'agua_pozos_nivel_dga.geojson')

# ---------------------------------------------------------------- 3. suelo: capacidad de uso CIREN (RM)
cus = load(f'{D}/territorio/raw/arcgis/cus_ciren_13_metropolitana.geojson')
cf = []
for f in cus['features']:
    g = shape(f['geometry'])
    if not g.intersects(BB): continue
    g = g.buffer(0).intersection(BB).simplify(0.0003, preserve_topology=True)
    if g.is_empty: continue
    cf.append({'type': 'Feature', 'geometry': mapping(g), 'properties': {'clase': f['properties']['textcaus']}})
dump(fc(cf), 'suelo_cus_ciren.geojson')

# ---------------------------------------------------------------- 4. edificios en suelo blando con índice de resonancia
blandos = [(g, p) for g, p in zonas if p['zona'] in ('ceniza', 'finos')]
union_blando = unary_union([g for g, _ in blandos]); shapely.prepare(union_blando)
tree = STRtree([g for g, _ in blandos])
pf = pq.ParquetFile(f'{D}/base/edificios_santiago.parquet')
out = open(f'{TMP}/edif_res.geojsonl', 'w'); n_in = n_res = 0
for batch in pf.iter_batches(batch_size=100_000, columns=['geometry', 'height', 'min_height', 'num_floors', 'class', 'height_src']):
    t = batch.to_pydict()
    geoms = shapely.from_wkb(t['geometry'])
    cents = shapely.centroid(geoms)
    inside = shapely.contains_xy(union_blando, shapely.get_x(cents), shapely.get_y(cents))
    for i in np.nonzero(inside)[0]:
        h = float(t['height'][i] or 0); nf = t['num_floors'][i]
        # naves y galpones sin pisos declarados: la altura no son pisos (T = 0,1 N no aplica) -> se excluyen
        cls = (t['class'][i] or '').lower()
        a_m2 = shapely.area(geoms[i]) * (111320 * math.cos(math.radians(-33.45))) * 110570
        src = t['height_src'][i] or ''
        # GHSL (satélite, 100 m) y altura por defecto no permiten contar pisos de un edificio individual -> se excluyen
        nave = not (nf and nf > 0) and (cls in NAVES or a_m2 > 2500 or src in ('ghsl', 'ghsl_censo', 'defecto'))
        N = int(nf) if nf and nf > 0 else max(1, round(h / 3.2))
        T = 0.1 * N
        q = T / min(max(T, T_MIN), T_MAX)
        res = 0 if nave else (1 if 0.8 <= q <= 1.25 else 0)
        idx = 0.0 if nave else max(0.0, 1 - abs(math.log(q)) / math.log(2.5))  # 1 en resonancia, 0 a factor 2,5 de distancia
        if nave: N = 0
        n_in += 1; n_res += res
        j = tree.query(cents[i], predicate='intersects')
        zona = blandos[j[0]][1]['zona'] if len(j) else 'finos'
        out.write(json.dumps({'type': 'Feature', 'geometry': mapping(geoms[i]),
                              'properties': {'h': round(h, 1), 'b': round(float(t['min_height'][i] or 0), 1), 'n': N,
                                             't': round(T, 2), 'q': round(q, 2), 'r': res, 'i': round(idx, 2), 'z': zona}}) + '\n')
out.close()
print('edificios en suelo blando', n_in, 'en posible resonancia', n_res)
TB = os.path.expanduser('~/.cache/claude-tmp/infra-base/conda/bin/tippecanoe')
subprocess.run(['timeout', '1500', TB, '-q', '-f', '-o', f'{OUT}/edificios_resonancia.pmtiles', '-l', 'edif', '-Z13', '-z16',
                '--simplification=2', '--drop-smallest-as-needed', '--maximum-tile-bytes=1500000', '-P', f'{TMP}/edif_res.geojsonl'], check=True)
print('ok pmtiles', os.path.getsize(f'{OUT}/edificios_resonancia.pmtiles') // 1024, 'KB')
json.dump({'edificios_suelo_blando': n_in, 'edificios_posible_resonancia': n_res}, open(f'{OUT}/resumen.json', 'w'))
