"""Aliviana capas de data/urbano y data/cielo para leerlas en el visor por punto (solo lectura de las fuentes).
- web/prc_lite.geojson: zonas PRC RM (MINVU IDE) con zona, nombre, usos, uso_simpl, decreto; coordenadas a 5 decimales (~1 m).
- web/altura_lite.geojson: normas numéricas OCUC/ECO ~2010 (altura, densidad, constructibilidad, ocupación).
- web/luminica_cut.json: zona de la norma lumínica DS 1/2022 por CUT (sin geometría).
"""
import json
from pathlib import Path
ROOT = Path(__file__).resolve().parents[3]; W = ROOT / 'data/sim/normativa/web'

def rnd(c):
    return [rnd(x) for x in c] if isinstance(c[0], list) else [round(c[0], 5), round(c[1], 5)]

def lite(src, keep, out):
    d = json.load(open(ROOT / src)); fs = []
    for f in d['features']:
        if not f.get('geometry'): continue
        g = f['geometry']; g = {'type': g['type'], 'coordinates': rnd(g['coordinates'])}
        p = {k: f['properties'].get(k) for k in keep}
        if isinstance(p.get('usos_permitidos'), str): p['usos_permitidos'] = p['usos_permitidos'][:400]
        if isinstance(p.get('usos_prohibidos'), str): p['usos_prohibidos'] = p['usos_prohibidos'][:400]
        fs.append({'type': 'Feature', 'properties': p, 'geometry': g})
    if out.endswith('/'):  # partido por comuna: web/prc/<cut>.geojson, el visor carga solo la comuna del punto
        (W / out).mkdir(exist_ok=True); by = {}
        for f in fs: by.setdefault(f['properties']['cut'], []).append(f)
        for c, ff in by.items(): (W / out / f'{c}.geojson').write_text(json.dumps({'type': 'FeatureCollection', 'features': ff}, ensure_ascii=False, separators=(',', ':')))
        print(out, len(fs), 'zonas en', len(by), 'comunas'); return
    (W / out).write_text(json.dumps({'type': 'FeatureCollection', 'features': fs}, ensure_ascii=False, separators=(',', ':')))
    print(out, len(fs), round((W / out).stat().st_size / 1e6, 1), 'MB')

lite('data/urbano/web/prc_rm_zonificacion.geojson', ['cut', 'comuna_cut', 'zona', 'nombre_zona', 'usos_permitidos', 'usos_prohibidos', 'uso_simpl', 'tipo_doc', 'num_doc', 'fecha_publicacion'], 'prc/')
lite('data/urbano/web/normativa_ams_densidad_altura.geojson', ['cut', 'comuna_cut', 'fuente', 'ano', 'cod_prc', 'uso_suelo', 'densidad_max_hab_ha', 'coef_constructibilidad_viv', 'coef_ocupacion_viv', 'altura_max_m', 'chequeo_vigencia'], 'altura_lite.geojson')
d = json.load(open(ROOT / 'data/cielo/web/norma_luminica_comunas.geojson'))
(W / 'luminica_cut.json').write_text(json.dumps({f['properties']['cut']: {k: f['properties'][k] for k in ('comuna', 'zona_norma', 'subzona', 'area_astronomica', 'fuente')} for f in d['features']}, ensure_ascii=False))
print('luminica', len(d['features']))
