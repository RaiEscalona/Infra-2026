"""Decretos de escasez hídrica DGA (2008-2022) en la RM como polígonos simplificados (para contar años con decreto en un punto)."""
import json, os
from shapely.geometry import shape, mapping, box
D = os.path.expanduser('~/proyectos/infra-futuro/data'); BB = box(-70.95, -33.75, -70.35, -33.15)
esc = json.load(open(f'{D}/territorio/raw/arcgis/dga_decretos_escasez_hidrica.geojson'))
out = []
for f in esc['features']:
    p = f['properties']
    if p['COD_REG'] != '13': continue
    g = shape(f['geometry']).buffer(0)
    if not g.intersects(BB): continue
    out.append({'type': 'Feature', 'geometry': mapping(g.intersection(BB).simplify(0.001, preserve_topology=True)),
                'properties': {'territorio': p['NOM_TERRITORIO'], 'anio': p['ANO_DECRETO'], 'decreto': p['NUM_DECRETO'], 'fecha': p['FT_DECRETO'], 'vigente': p['VIGENTE']}})
json.dump({'type': 'FeatureCollection', 'features': out}, open(f'{D}/sim/subsuelo/web/agua_escasez_dga.geojson', 'w'), ensure_ascii=False, separators=(',', ':'))
print(len(out), sorted(set(x['properties']['anio'] for x in out)))
