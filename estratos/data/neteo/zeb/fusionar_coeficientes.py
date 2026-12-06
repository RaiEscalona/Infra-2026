#!/usr/bin/env python3
"""Fusiona los parches ZEB-A (coeficientes_parche.json) y ZEB-B (coeficientes_impacto_parche.json) en
data/neteo/coeficientes.json. Guarda la versión anterior como coeficientes.v1.json (solo si no existe, para que el script
sea idempotente: siempre parte de v1). Las decisiones donde A y B discrepan están en DECISIONES.md y en DECIDIDO abajo.
Uso: python3 data/neteo/zeb/fusionar_coeficientes.py"""
import json, copy, shutil, pathlib, datetime

AQUI = pathlib.Path(__file__).resolve().parent
NETEO = AQUI.parent
V1 = NETEO / 'coeficientes.v1.json'
ACTUAL = NETEO / 'coeficientes.json'
if not V1.exists():
    shutil.copyfile(ACTUAL, V1)
base = json.load(open(V1))
A = json.load(open(AQUI / 'coeficientes_parche.json'))['coeficientes']
B = json.load(open(AQUI / 'coeficientes_impacto_parche.json'))['cambios']

CAMPOS = ['id', 'valor', 'unidad', 'rango', 'indicador', 'fuente', 'doi_url', 'verificado', 'confianza', 'validez', 'nota']
def limpio(x):
    return {k: x[k] for k in CAMPOS if k in x}

propuestas = {}   # id -> {'A': coef, 'B': coef}
for x in A:
    propuestas.setdefault(x['id'], {})['A'] = (limpio(x), {'informe': x.get('informe_zeb'), 'veredicto': x.get('veredicto'), 'accion': x.get('accion')})
for x in B:
    d = x.get('despues')
    if not d:
        continue
    propuestas.setdefault(x['id'], {})['B'] = (limpio(d), {'informe': x.get('fuente_zeb'), 'veredicto': x.get('accion'), 'accion': x.get('accion')})

# Decisiones explícitas cuando A y B traen el mismo id con valor o rango distinto (ver DECISIONES.md).
DECIDIDO = {
    'pv_rendimiento_santiago': dict(origen='B', valor=1730, rango=[1510, 1830], nota_extra=(
        'Decisión ZEB (M6): 1.730 kWh/kWp·año entregados. Los paneles del render van a 20° al norte y nuestro PVGIS '
        '(data/neteo/solar, 14 % de pérdidas de sistema, ya es energía entregada) da 1.763 a 20° N y 1.587 en plano. '
        '1.510 (Explorador Solar, Z06) queda como p-bajo; 1.830 (PVGIS óptimo) como p-alto.')),
    'fe_sen_2024': dict(origen='A', rango=[0.2017, 0.2468]),
    'ef_hormigon_cl': dict(origen='A', rango=[272, 365], nota_extra=(
        'Decisión ZEB (M6): rango de A; el 179 de B es la DAP de hormigón bajo carbono, que va en ef_hormigon_dap_bajo_carbono.')),
    'co2_biogenico_madera': dict(origen='A', rango=[0.75, 0.92]),
    'precipitacion_efectiva_frac': dict(origen='B', rango=[0.25, 0.65]),
    'baf_parcialmente_sellado': dict(origen='B'),
    'ahorro_sombra_arbol_enfriamiento': dict(origen='B', rango=[0.026, 0.18], nota_extra=(
        'Decisión ZEB (M6): central 0,06 (Tsiros 2010, medido); techo 0,18 (A: árbol de 30 años al poniente).')),
    'baf_veg_sin_suelo_menos_80cm': dict(origen='B'),
    'et0_anual_santiago_mm': dict(origen='B'), 'et0_enero_santiago_mm_dia': dict(origen='B'),
    'ei_pv': dict(origen='A'), 'baf_cesped_cortado': dict(origen='B'),
}
# Ids que no se agregan porque duplican otro id (el concepto queda en el id elegido).
DESCARTADOS = {
    'baf_permeable_sin_vegetacion': 'duplica baf_pavimento_permeable_sin_veg (B); se usa el de B',
    'ef_acero_barra_cl_eaf': 'duplica ef_acero_eaf, que ahora vale 0,287 (barra chilena con EPD AZA)',
}

lista = base['coeficientes']
idx = {c['id']: i for i, c in enumerate(lista)}
registro = []
for cid, p in propuestas.items():
    if cid in DESCARTADOS:
        registro.append((cid, 'descartado', DESCARTADOS[cid])); continue
    d = DECIDIDO.get(cid, {})
    origen = d.get('origen') or ('A' if 'A' in p else 'B')
    if origen not in p:
        origen = 'A' if 'A' in p else 'B'
    nuevo, prov = copy.deepcopy(p[origen][0]), p[origen][1]
    if 'valor' in d: nuevo['valor'] = d['valor']
    if 'rango' in d: nuevo['rango'] = d['rango']
    if d.get('nota_extra'): nuevo['nota'] = (nuevo.get('nota', '') + ' ' + d['nota_extra']).strip()
    anterior = lista[idx[cid]] if cid in idx else None
    nuevo['zeb'] = {'origen': origen, 'informe': prov['informe'], 'veredicto': prov['veredicto'],
                    'valor_v1': anterior['valor'] if anterior else None, 'ambos': sorted(p.keys())}
    if anterior:
        for k in CAMPOS:
            if k not in nuevo and k in anterior: nuevo[k] = anterior[k]
        lista[idx[cid]] = nuevo
    else:
        idx[cid] = len(lista); lista.append(nuevo)
    registro.append((cid, 'reemplaza' if anterior else 'nuevo', f"{anterior['valor'] if anterior else '—'} → {nuevo['valor'] if not isinstance(nuevo['valor'], dict) else 'tabla anual'} ({origen})"))

base['version'] = 'neteo-coeficientes/0.2'
base['zeb'] = {'fusionado': datetime.date.today().isoformat(), 'por': 'data/neteo/zeb/fusionar_coeficientes.py',
               'anterior': 'data/neteo/coeficientes.v1.json', 'decisiones': 'data/neteo/zeb/DECISIONES.md',
               'n_cambios': len([r for r in registro if r[1] != 'descartado'])}
json.dump(base, open(ACTUAL, 'w'), ensure_ascii=False, indent=1)
for r in sorted(registro): print(*r, sep=' | ')
print(len(registro), 'ids procesados;', len(lista), 'coeficientes')
