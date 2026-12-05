"""Descarga capas ArcGIS REST (FeatureServer/MapServer) completas a GeoJSON crudo (EPSG:4326).

Uso: uv run --with requests scripts/urbano/arcgis_dl.py capas.json
capas.json: lista de {"id": "...", "url": "https://.../FeatureServer/N", "where": "1=1"}
Pagina por objectIds (robusto ante servidores sin paginación), máx ~2 req/s, reintentos.
Salida: data/urbano/raw/arcgis/<id>.geojson  (se omite si ya existe)
"""
import json
import sys
import time
from pathlib import Path

import requests

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "data/urbano/raw/arcgis"
OUT.mkdir(parents=True, exist_ok=True)
S = requests.Session()
S.headers["User-Agent"] = "infra-futuro-hackathon/1.0 (datos abiertos)"
CHUNK = 500


def call(url, data, tries=4):
    for i in range(tries):
        try:
            time.sleep(0.5)
            r = S.post(url, data=data, timeout=120)
            r.raise_for_status()
            j = r.json()
            if "error" in j:
                raise RuntimeError(j["error"])
            return j
        except Exception as e:  # noqa: BLE001
            print(f"   retry {i+1} {url}: {e}", flush=True)
            time.sleep(3 * (i + 1))
    raise RuntimeError(f"falló {url}")


def download(item):
    dest = OUT / f"{item['id']}.geojson"
    if dest.exists():
        print("skip", dest.name)
        return
    url = item["url"].rstrip("/")
    where = item.get("where", "1=1")
    ids = call(url + "/query", {"where": where, "returnIdsOnly": "true", "f": "json"})
    oids = sorted(ids.get("objectIds") or [])
    print(f"{item['id']}: {len(oids)} features", flush=True)
    feats = []
    step = item.get("chunk", CHUNK)
    for k in range(0, len(oids), step):
        chunk = oids[k : k + step]
        j = call(
            url + "/query",
            {
                "objectIds": ",".join(map(str, chunk)),
                "outFields": "*",
                "outSR": "4326",
                "returnGeometry": "true" if item.get("geom", True) else "false",
                "geometryPrecision": "6",
                "f": "geojson",
                **({"maxAllowableOffset": str(item["offset"])} if item.get("offset") else {}),
            },
        )
        feats.extend(j.get("features", []))
        print(f"   {len(feats)}/{len(oids)}", flush=True)
    tmp = dest.with_suffix(".part")
    tmp.write_text(json.dumps({"type": "FeatureCollection", "features": feats}, ensure_ascii=False))
    tmp.rename(dest)


if __name__ == "__main__":
    items = json.loads(Path(sys.argv[1]).read_text())
    for it in items:
        try:
            download(it)
        except Exception as e:  # noqa: BLE001
            print("ERROR", it["id"], e, flush=True)
