"""El sector 2050 · descargador SINIM de presupuesto municipal (doc 17 de Grass, parte C §1; aplicado por G17).

Baja de datos.sinim.gov.cl (SUBDERE, CC BY 2.0 CL, sin login) 16 indicadores para las 52 comunas de la RM, 2023-2025,
y los deja en CSV largo en data/social/indicadores/sinim_presupuesto_rm.csv (cut, municipio, codigo, nombre, anio, valor).
generar.py lo lee para inversion_anual_ref_mclp (IADM22) y mantencion_anual_ref_mclp (ITER008, con MAVM de respaldo).

Uso: timeout 120 python3 -I scripts/sim/sector2050/sinim_presupuesto.py [dir_salida]
Camino: datos.sinim.gov.cl/datos_municipales.php -> botón "Excel" llama a
/datos_municipales/obtener_datos_municipales.php?area[]=..&subarea[]=..&variables[]=..&periodos[]=..&regiones[]=..&municipios[]=..&corrmon=0
Hace falta la cookie de sesión de la página (si no, responde HTML vacío). M$ nominales de cada año (corrmon=0).
Ids internos: región RM = 131; municipios RM = 477..528; periodos 24=2023, 25=2024, 26=2025.
"""
import csv, html, http.cookiejar, re, sys, urllib.request
from pathlib import Path

out = Path(sys.argv[1]) if len(sys.argv) > 1 else Path(__file__).resolve().parents[3] / 'data/social/indicadores'
out.mkdir(parents=True, exist_ok=True)
BASE = 'https://datos.sinim.gov.cl'
cj = http.cookiejar.CookieJar()
op = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(cj))
op.addheaders = [('User-Agent', 'Mozilla/5.0'), ('Referer', BASE + '/datos_municipales.php')]
op.open(BASE + '/datos_municipales.php', timeout=60).read()

# (area, subarea, id_dato)
VARS = [
    (1, 21, 1092),   # IADM10 Disponibilidad presupuestaria municipal por habitante (M$)
    (1, 22, 1093),   # IADM11 Gastos municipales (total devengado) M$
    (1, 170, 1103),  # IADM22 Inversión municipal M$ (subtítulo 31)
    (1, 170, 1095),  # IADM14 % inversión en gasto total
    (1, 170, 1096),  # IADM15 % inversión con recursos propios
    (1, 170, 1097),  # IADM16 % inversión con recursos externos
    (1, 370, 4040),  # IADM120 Servicios de mantención de jardines, total devengado M$
    (1, 370, 3917),  # BSMJSC mantención de jardines de la comunidad M$
    (1, 370, 3925),  # IADM93 mantención de alumbrado público M$
    (4, 41, 512),    # MAVM m² de áreas verdes con mantenimiento
    (4, 41, 3924),   # ITER008 servicios de mantención de jardines M$
    (4, 41, 759),    # ITER009 m² áreas verdes con mantenimiento por habitante
    (1, 485, 3883),  # RPMU11 PMU egresos registrados M$
    (1, 508, 4248),  # FCM001 FCM percibido M$
    (1, 22, 910),    # IADM39 aporte al FCM M$
    (6, 50, 571),    # ITPC población comunal estimada INE (denominador de IADM10 e ITER009)
]
areas = sorted({a for a, _, _ in VARS}); subs = sorted({s for _, s, _ in VARS})
q = '&'.join([
    'area[]=' + ','.join(map(str, areas)), 'subarea[]=' + ','.join(map(str, subs)),
    'variables[]=' + ','.join(str(v) for _, _, v in VARS), 'periodos[]=26,25,24', 'regiones[]=131',
    'municipios[]=' + ','.join(str(i) for i in range(477, 529)), 'corrmon=0'])
r = op.open(f'{BASE}/datos_municipales/obtener_datos_municipales.php?{q}', timeout=90)
raw = r.read().decode('utf-8', 'replace')
print('HTTP', r.status, r.headers.get('Content-Type'), len(raw), 'bytes')

rows = [[html.unescape(re.sub(r'<[^>]+>', '', c)).strip() for c in re.findall(r'<Cell[^>]*>(.*?)</Cell>', rw, re.S)]
        for rw in re.findall(r'<Row[^>]*>(.*?)</Row>', raw, re.S)]
hdr, yrs = rows[1], rows[2]
n = 0
with open(out / 'sinim_presupuesto_rm.csv', 'w', newline='') as f:
    w = csv.writer(f); w.writerow(['cut', 'municipio', 'codigo', 'nombre', 'anio', 'valor'])
    for rw in rows[3:]:
        for j in range(2, len(rw)):
            cod, _, nom = hdr[j].partition(' ')
            w.writerow([rw[0], rw[1], cod, nom, yrs[j], rw[j]]); n += 1
print('filas', len(rows) - 3, 'comunas;', n, 'valores')
