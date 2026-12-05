"""Descarga capas ArcGIS REST (FeatureServer/MapServer) a GeoJSON crudo (EPSG:4326) para data/territorio.

Uso: uv run --with requests scripts/territorio/arcgis_dl.py scripts/territorio/capas.json [id1 id2 ...]
capas.json: lista de {"id", "url", "where"?, "offset"? (generalización en grados), "fields"?}
Pagina por objectIds, ~2 req/s, reintentos. Salida: data/territorio/raw/arcgis/<id>.geojson (se omite si existe).
"""
import json
import sys
import time
from pathlib import Path

import requests

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "data/territorio/raw/arcgis"
OUT.mkdir(parents=True, exist_ok=True)
S = requests.Session()
S.headers["User-Agent"] = "infra-futuro-hackathon/1.0 (datos abiertos)"


def call(url, data, tries=4):
    for i in range(tries):
        try:
            time.sleep(0.5)
            r = S.post(url, data=data, timeout=180)
            r.raise_for_status()
            j = r.json()
            if "error" in j:
                raise RuntimeError(j["error"])
            return j
        except Exception as e:  # noqa: BLE001
            print(f"   retry {i+1} {url}: {str(e)[:200]}", flush=True)
            time.sleep(3 * (i + 1))
    raise RuntimeError(f"falló {url}")


def _ring_area(r):
    return sum(r[i][0] * r[i + 1][1] - r[i + 1][0] * r[i][1] for i in range(len(r) - 1)) / 2


def esri_to_geojson(j):
    """Convierte respuesta f=json (servidores ArcGIS < 10.4 sin f=geojson) a features GeoJSON."""
    out = []
    for f in j.get("features", []):
        g = f.get("geometry") or {}
        geom = None
        if "x" in g:
            geom = {"type": "Point", "coordinates": [g["x"], g["y"]]}
        elif "paths" in g:
            geom = {"type": "MultiLineString", "coordinates": g["paths"]}
        elif "rings" in g:
            polys = []
            for r in g["rings"]:
                if _ring_area(r) <= 0 or not polys:  # Esri: exterior horario (area negativa)
                    polys.append([r])
                else:
                    polys[-1].append(r)
            geom = {"type": "MultiPolygon", "coordinates": polys}
        out.append({"type": "Feature", "properties": f.get("attributes", {}), "geometry": geom})
    return out


def download(item):
    dest = OUT / f"{item['id']}.geojson"
    if dest.exists():
        print("skip", dest.name)
        return
    url = item["url"].rstrip("/")
    meta = call(url, {"f": "json"})
    chunk = min(int(meta.get("maxRecordCount") or 1000), item.get("chunk", 1000))
    ids = call(url + "/query", {"where": item.get("where", "1=1"), "returnIdsOnly": "true", "f": "json"})
    oids = sorted(ids.get("objectIds") or [])
    print(f"{item['id']}: {len(oids)} features (chunk {chunk})", flush=True)
    feats = []
    for k in range(0, len(oids), chunk):
        q = {
            "objectIds": ",".join(map(str, oids[k : k + chunk])),
            "outFields": item.get("fields", "*"),
            "outSR": "4326",
            "returnGeometry": "true",
            "geometryPrecision": "6",
            "f": "geojson",
        }
        if item.get("offset"):
            q["maxAllowableOffset"] = item["offset"]
        if item.get("esrijson"):
            q["f"] = "json"
            feats.extend(esri_to_geojson(call(url + "/query", q)))
        else:
            feats.extend(call(url + "/query", q).get("features", []))
        if (k // chunk) % 10 == 0:
            print(f"   {len(feats)}/{len(oids)}", flush=True)
    tmp = dest.with_suffix(".part")
    tmp.write_text(json.dumps({"type": "FeatureCollection", "features": feats}))
    tmp.rename(dest)
    print(f"ok {dest.name} {len(feats)}", flush=True)


if __name__ == "__main__":
    capas = json.loads(Path(sys.argv[1]).read_text())
    want = set(sys.argv[2:])
    for it in capas:
        if want and it["id"] not in want:
            continue
        try:
            download(it)
        except Exception as e:  # noqa: BLE001
            print("ERROR", it["id"], e, flush=True)
