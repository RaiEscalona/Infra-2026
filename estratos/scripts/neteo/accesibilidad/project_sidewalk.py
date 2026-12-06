"""Descarga (si falta) y limpia Project Sidewalk Santiago -> data/neteo/accesibilidad/project_sidewalk.geojson.

API pública CC0: https://sidewalk-santiago.cs.washington.edu/v3/api/labelClusters?filetype=geojson
Se quita el campo `users` (identificadores de quienes etiquetaron). Uso: python3 project_sidewalk.py
"""
import json, pathlib, subprocess, collections
RAIZ = pathlib.Path(__file__).resolve().parents[3]
RAW = RAIZ / "data/neteo/accesibilidad/raw/labelClusters_raw.geojson"
URL = "https://sidewalk-santiago.cs.washington.edu/v3/api/labelClusters?filetype=geojson"
if not RAW.exists():
    subprocess.run(["timeout", "300", "curl", "-sS", "-L", "-o", str(RAW), URL], check=True)
d = json.load(open(RAW))
for f in d["features"]:
    f["properties"].pop("users", None)
d["fuente"] = {"url": URL, "licencia": "CC0 (Project Sidewalk, University of Washington)", "descargado": "2026-12-05", "nota": "campo users eliminado"}
out = RAIZ / "data/neteo/accesibilidad/project_sidewalk.geojson"
out.write_text(json.dumps(d, ensure_ascii=False))
print(len(d["features"]), collections.Counter(f["properties"]["label_type"] for f in d["features"]))
