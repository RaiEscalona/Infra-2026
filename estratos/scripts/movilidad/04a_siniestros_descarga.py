"""Descarga siniestros de tránsito individuales 2020-2025 (CONASET, base Carabineros) desde ArcGIS FeatureServer.

Fuente: https://mapas-conaset.opendata.arcgis.com  ->
  https://services3.arcgis.com/vaJl1B5HEzZj7154/arcgis/rest/services/Base_SINIESTROS_2020_2025/FeatureServer/0
Uso: python3 -I scripts/movilidad/04a_siniestros_descarga.py ["Metropolitana de Santiago" | TODAS]
Pagina de a 2000 registros, ~1 req/s, gzip. Salida: data/movilidad/raw/siniestros/<region>/page_XXXX.json (reanudable).
"""
import json, os, sys, time, urllib.parse, urllib.request, gzip

S = "https://services3.arcgis.com/vaJl1B5HEzZj7154/arcgis/rest/services/Base_SINIESTROS_2020_2025/FeatureServer/0/query"
FIELDS = ("ID,AÑO,FECHA,Dia_semana,Hora,REGION,COMUNA,TIPO__CONA,ZONA,CAUSA_NUEV,Calle_Uno,Calle_Dos,FALLECIDOS,"
          "TOTAL_LESI,GRAVES,MENOS_GRAV,LEVES,Latitud,longitud,Atropello,Bicicleta,Motociclet")
OUT = os.path.expanduser("~/proyectos/infra-futuro/data/movilidad/raw/siniestros")
region = sys.argv[1] if len(sys.argv) > 1 else "Metropolitana de Santiago"
where = "1=1" if region == "TODAS" else "REGION='" + region.replace("'", "''") + "'"
d = f"{OUT}/{'todas' if region == 'TODAS' else region.replace(' ', '_')}"
os.makedirs(d, exist_ok=True)


def get(params):
    url = S + "?" + urllib.parse.urlencode(params)
    req = urllib.request.Request(url, headers={"Accept-Encoding": "gzip", "User-Agent": "infra-futuro-hackathon"})
    for intento in range(4):
        try:
            with urllib.request.urlopen(req, timeout=60) as r:
                b = r.read()
                return json.loads(gzip.decompress(b) if r.headers.get("Content-Encoding") == "gzip" else b)
        except Exception as e:
            print("reintento", intento, e, flush=True)
            time.sleep(3 * (intento + 1))
    raise RuntimeError("fallo " + url)


n = get({"where": where, "returnCountOnly": "true", "f": "json"})["count"]
print(region, n, flush=True)
for off in range(0, n, 2000):
    f = f"{d}/page_{off // 2000:04d}.json"
    if os.path.exists(f):
        continue
    js = get({"where": where, "outFields": FIELDS, "returnGeometry": "false", "orderByFields": "FID",
              "resultOffset": off, "resultRecordCount": 2000, "f": "json"})
    rows = [ft["attributes"] for ft in js["features"]]
    json.dump(rows, open(f, "w"), ensure_ascii=False)
    print(off, len(rows), flush=True)
    time.sleep(0.7)
print("listo", flush=True)
