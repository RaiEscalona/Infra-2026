"""Descarga la red peatonal OSM (Overpass) alrededor de cada escena NETEO.

Uso: python3 descargar_osm.py  -> data/neteo/accesibilidad/raw/osm_<escena>.json
Caja: bbox del piloto + 1.000 m (cubre CESFAM a 800 m del borde).
"""
import json, math, pathlib, subprocess, sys, urllib.parse

RAIZ = pathlib.Path(__file__).resolve().parents[3]
OUT = RAIZ / "data/neteo/accesibilidad/raw"
BUF_M = 1000

def caja(escena):
    d = json.load(open(RAIZ / f"data/neteo/pilotos/{escena}.geojson"))
    w, s, e, n = d["neteo"]["bbox_4326"]
    dlat = BUF_M / 111320
    dlon = BUF_M / (111320 * math.cos(math.radians((s + n) / 2)))
    return s - dlat, w - dlon, n + dlat, e + dlon

Q = """[out:json][timeout:120];
(
  way["highway"~"^(footway|pedestrian|path|steps|living_street|residential|tertiary|tertiary_link|secondary|secondary_link|primary|primary_link|unclassified|service|corridor|cycleway|track|trunk|trunk_link)$"]({b});
  node["kerb"]({b}); node["highway"="crossing"]({b}); node["barrier"]({b}); node["highway"="traffic_signals"]({b});
);
out body; >; out skel qt;"""

for escena in sys.argv[1:] or ["cerro-navia", "santiago-centro"]:
    b = ",".join(f"{x:.6f}" for x in caja(escena))
    q = Q.format(b=b)
    dest = OUT / f"osm_{escena}.json"
    for url in ["https://overpass-api.de/api/interpreter", "https://overpass.kumi.systems/api/interpreter"]:
        r = subprocess.run(["timeout", "200", "curl", "-sS", "-A", "neteo-hackathon/0.1", "--data-urlencode", f"data={q}", "-o", str(dest), url])
        try:
            n = len(json.load(open(dest))["elements"]); print(escena, url, n, "elementos"); break
        except Exception as ex:
            print(escena, url, "falló", ex)
