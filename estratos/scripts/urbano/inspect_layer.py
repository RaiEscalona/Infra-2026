"""Imprime campos, conteo y 1 fila de ejemplo de capas ArcGIS REST. Uso: inspect_layer.py URL [URL...]"""
import sys, time, requests
for u in sys.argv[1:]:
    try:
        m = requests.get(u, params={"f": "json"}, timeout=40).json()
        c = requests.get(u + "/query", params={"where": "1=1", "returnCountOnly": "true", "f": "json"}, timeout=40).json()
        s = requests.get(u + "/query", params={"where": "1=1", "outFields": "*", "returnGeometry": "false", "resultRecordCount": 1, "f": "json"}, timeout=40).json()
        print("####", u, "| count", c.get("count"), "| err", m.get("error"))
        print("  fields:", [f["name"] for f in m.get("fields", [])])
        for f in s.get("features", [])[:1]:
            print("  ej:", {k: (str(v)[:60] if v is not None else None) for k, v in f["attributes"].items()})
    except Exception as e:
        print("####", u, "ERR", e)
    time.sleep(0.5)
