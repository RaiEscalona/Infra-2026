#!/usr/bin/env python3
"""Arma data/neteo/zeb/normas_zeb.json: las cifras de las restricciones duras nuevas (M6) en un archivo chico que el Worker
puede cargar. Fuentes: ZEB-B §3 (Z08), data/neteo/humedales (Ley 21.202) y data/cielo/web/norma_luminica_comunas.geojson (DS 1/2022).
Uso: python3 data/neteo/zeb/preparar_normas.py"""
import json, pathlib
R = pathlib.Path(__file__).resolve().parents[3]
hum = json.load(open(R / 'data/neteo/humedales/web/humedales_urbanos.geojson'))
lum = json.load(open(R / 'data/cielo/web/norma_luminica_comunas.geojson'))
def anillos(g):
    polys = [g['coordinates']] if g['type'] == 'Polygon' else g['coordinates']
    return [[[round(x, 6), round(y, 6)] for x, y in p[0]] for p in polys]   # solo anillo exterior (los agujeros no cambian "dentro del humedal" a esta escala)
humedales = [{'nombre': f['properties']['nombre'], 'cut': f['properties']['cut'], 'cuts': f['properties'].get('cuts'),
              'estado': f['properties']['estado_vigencia'], 'fecha': f['properties'].get('fecha_declaracion'), 'poligonos': anillos(f['geometry'])}
             for f in hum['features'] if f['properties'].get('en_rm') and f['properties'].get('estado_vigencia') != 'Anulada']
prot = {f['properties']['cut']: f['properties']['zona_norma'] for f in lum['features'] if f['properties']['zona_norma'] != 'resto_pais'}
out = {
  'version': 'neteo-normas-zeb/0.1', 'generado_por': 'data/neteo/zeb/preparar_normas.py',
  'termica_ds15': {
    'norma': 'OGUC 4.1.10 (DS 15/2024 MINVU), permisos ingresados desde el 28-11-2025', 'zona': 'D',
    'zona_nota': 'Santiago y las comunas del valle de la RM caen en la zona D (NCh 1079:2019, Z06 §2.1). Verificar el PPDA de la RM antes del pitch (Z06).',
    'u_max_w_m2k': {'techo': 0.38, 'muro': 0.80, 'piso_ventilado': 0.60, 'puerta': 1.70},
    'vidrio_max_frac': {'N': 0.80, 'O': 0.57, 'E': 0.57, 'S': 0.44}, 'vidrio_nota': 'ventanas con U ≤ 3,2 W/m²K; O y P (oriente y poniente) 57 %; OGT 33 % (no aplica por orientación)',
    'aplica': 'modos 2 y 3; modo 1 solo si la propuesta toca fachadas', 'fuente': 'ZEB-B §3 (Z08 §1); OGUC 4.1.10, DS 15/2024',
  },
  'humedales': {'norma': 'Ley 21.202 (humedales urbanos): obra que altere un humedal urbano entra al SEIA sin umbral', 'fuente': 'data/neteo/humedales (UdeC-CEDEUS sep-2025, MMA)',
                'nota': 'solo RM y declaraciones no anuladas totalmente; anillo exterior simplificado a 5 m', 'lista': humedales},
  'luminica': {'norma': 'DS 1/2022 MMA (Norma Lumínica)', 'k_max': 2700, 'k_max_protegida': 2200, 'flujo_hemisferio_superior': 0,
               'comunas_protegidas': prot, 'fuente': 'data/cielo/web/norma_luminica_comunas.geojson; cifras de intervenciones.json (calle_luz_calida_rasante), verificar contra el texto del DS'},
  'seia': {'norma': 'DS 40/2012 art. 3 g) y h)', 'umbral_viviendas': 80, 'umbral_viviendas_sociales': 160, 'umbral_zona_saturada_viviendas': 300,
           'umbral_equipamiento_m2': 5000, 'umbral_estacionamientos': 200, 'fuente': 'ZEB-B §3 (Z08)', 'tipo': 'alerta, no restricción'},
}
json.dump(out, open(R / 'data/neteo/zeb/normas_zeb.json', 'w'), ensure_ascii=False, separators=(',', ':'))
print(len(humedales), 'humedales;', len(prot), 'comunas protegidas')
