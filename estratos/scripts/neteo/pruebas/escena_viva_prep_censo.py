"""Insumo compacto para escena_viva.ts (agente Z): Censo 2024 por manzana de la RM con los campos que usa la escena
(censo2024_manzanas_rm.geojson del visor solo trae n_per, n_vp y hacinamiento, sin manzent ni dificultad) + estado de veredas
2011 (AccessChile) + copa NDVI por manzana. Geometría: anillo exterior del polígono mayor, en enteros 1e-5° con deltas.
Uso: uv run --with duckdb,pandas python scripts/neteo/pruebas/escena_viva_prep_censo.py
Salida: data/neteo/escena_viva/censo_manzanas_rm.json
"""
import json, os, duckdb
R = os.path.dirname(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))))
D = lambda *p: os.path.join(R, 'data', *p)
CAMPOS = ['n_per', 'n_hog', 'n_vp', 'n_edad_0_5', 'n_edad_60_mas', 'n_dificultad_mover', 'n_dificultad_ver', 'n_discapacidad',
          'n_tipo_viv_casa', 'n_tipo_viv_depto', 'n_viv_hacinadas']
c = duckdb.connect(); c.sql('install spatial; load spatial')
cv = D('accesschile', 'calidad_veredas_censo2024.parquet')
cp = D('neteo', 'arbolado', 'copa_ndvi_por_manzana.parquet')
copa_cols = [r[0] for r in c.sql(f"describe select * from read_parquet('{cp}')").fetchall()]
pct = 'pct_copa_ndvi' if 'pct_copa_ndvi' in copa_cols else None
rows = c.sql(f"""select m.manzent_str, m.cut, m.COMUNA, {', '.join('coalesce(m.'+k+',0)' for k in CAMPOS)}, v.veredas_estado, v.veredas_puntaje,
   {('k.' + pct) if pct else 'null'} copa, st_asgeojson(m.geometry) gj
   from read_parquet('{D('base','manzanas_censo2024.parquet')}') m
   left join read_parquet('{cv}') v on v.manzent = m.manzent_str
   {f"left join read_parquet('{cp}') k on k.manzent = m.manzent_str" if pct else ''}
   where m.cut like '13%'""").fetchall()
out = []
for r in rows:
    g = json.loads(r[-1])
    polys = [g['coordinates']] if g['type'] == 'Polygon' else g['coordinates']
    def a(ring):
        s = 0
        for i in range(len(ring) - 1): s += ring[i][0] * ring[i + 1][1] - ring[i + 1][0] * ring[i][1]
        return abs(s)
    ring = max((p[0] for p in polys), key=a)
    q = [(round(x * 1e5), round(y * 1e5)) for x, y in ring]
    flat = [q[0][0], q[0][1]]
    for i in range(1, len(q)):
        flat += [q[i][0] - q[i - 1][0], q[i][1] - q[i - 1][1]]
    vals = [int(round(v)) for v in r[3:3 + len(CAMPOS)]]
    out.append([r[0], r[1], r[2], vals, r[3 + len(CAMPOS)], r[4 + len(CAMPOS)], None if r[5 + len(CAMPOS)] is None else round(float(r[5 + len(CAMPOS)]), 1), flat])
os.makedirs(D('neteo', 'escena_viva'), exist_ok=True)
json.dump({'version': 'neteo-censo-viva/0.1', 'campos': CAMPOS,
           'columnas': ['manzent', 'cut', 'comuna', 'valores', 'veredas_estado_2011', 'veredas_puntaje_2011', 'pct_copa_ndvi', 'anillo_e5_delta'],
           'fuente': 'INE Censo 2024 por manzana (data/base/manzanas_censo2024.parquet); veredas 2011: data/accesschile/calidad_veredas_censo2024.parquet; copa: data/neteo/arbolado/copa_ndvi_por_manzana.parquet',
           'manzanas': out}, open(D('neteo', 'escena_viva', 'censo_manzanas_rm.json'), 'w'), separators=(',', ':'))
print(len(out), 'manzanas', os.path.getsize(D('neteo', 'escena_viva', 'censo_manzanas_rm.json')) // 1024, 'KB', 'copa:', pct)
