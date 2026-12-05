"""Lista capas de servicios ArcGIS REST (id, nombre, tipo geom, conteo). Uso: python arcgis_ls.py URL_SERVICIO [...]"""
import json, sys, time, urllib.request, urllib.parse
UA = {"User-Agent": "infra-futuro-hackathon/1.0 (datos abiertos)"}
def get(u, **p):
    p["f"] = "json"
    req = urllib.request.Request(u + "?" + urllib.parse.urlencode(p), headers=UA)
    time.sleep(0.5)
    return json.load(urllib.request.urlopen(req, timeout=40))
for svc in sys.argv[1:]:
    try:
        j = get(svc)
    except Exception as e:
        print("ERR", svc, e); continue
    print("==", svc, "|", (j.get("serviceDescription") or j.get("description") or "")[:120].replace("\n", " "))
    for l in j.get("layers", []) + j.get("tables", []):
        if l.get("subLayerIds"):
            print(f"  [{l['id']}] {l['name']} (grupo)"); continue
        n = "?"
        if "--count" in sys.argv[0:0] or True:
            try:
                n = get(f"{svc}/{l['id']}/query", where="1=1", returnCountOnly="true").get("count")
            except Exception as e:
                n = f"err"
        print(f"  [{l['id']}] {l['name']} {l.get('geometryType','')} n={n}")
