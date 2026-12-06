"""Descarga capas ArcGIS (GORE RM y MINVU) de accesibilidad peatonal a data/accesschile/raw/.

Uso: uv run --with requests python data/accesschile/scripts/01_descargar_arcgis.py
Pagina con resultOffset (maxRecordCount 2000) y pide GeoJSON en EPSG:4326.
"""
import json
import sys
import time
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import requests

RAIZ = Path(__file__).resolve().parents[1]
RAW = RAIZ / "raw"
RAW.mkdir(exist_ok=True)

GORE = "https://geo.gobiernosantiago.cl/server/rest/services/Hosted"
CAPAS = {
    "gore_cruces_uoct": f"{GORE}/MOV_cruces_semaforizados_uoct/FeatureServer/0",
    "gore_bip_veredas": f"{GORE}/Veredas/FeatureServer/0",
    "gore_veredas_y_calzadas": f"{GORE}/Veredas_y_calzadas/FeatureServer/0",
    "gore_calidad_veredas": f"{GORE}/BAS_calidad_veredas/FeatureServer/0",
    "minvu_parques_urbanos": "https://geoide.minvu.cl/server/rest/services/Catastros/Catastro_de_parques_urbanos/FeatureServer/1",
}
PAGINA = 2000


def bajar(nombre: str, url: str) -> None:
    destino = RAW / f"{nombre}.geojson"
    if destino.exists():
        print(f"{nombre}: ya existe, se omite")
        return
    total = requests.get(f"{url}/query", params={"where": "1=1", "returnCountOnly": "true", "f": "json"}, timeout=60).json()["count"]
    def pagina(offset: int) -> list:
        params = {
            "where": "1=1", "outFields": "*", "outSR": 4326, "f": "geojson", "geometryPrecision": 6,
            "resultOffset": offset, "resultRecordCount": PAGINA,
        }
        for intento in range(3):
            try:
                r = requests.get(f"{url}/query", params=params, timeout=180)
                r.raise_for_status()
                feats_pag = r.json()["features"]
                print(f"  {nombre}: offset {offset} -> {len(feats_pag)}", flush=True)
                return feats_pag
            except Exception as e:  # reintento espaciado
                print(f"  {nombre} offset {offset}: {e}; reintento {intento + 1}", file=sys.stderr, flush=True)
                time.sleep(10)
        raise RuntimeError(f"{nombre}: falló offset {offset}")

    # El servidor del GORE tarda ~50 s por página de 2.000 polígonos: 6 páginas en paralelo.
    with ThreadPoolExecutor(max_workers=6) as ex:
        paginas = list(ex.map(pagina, range(0, total, PAGINA)))
    feats = [f for p in paginas for f in p]
    if len(feats) != total:
        print(f"ADVERTENCIA {nombre}: {len(feats)} de {total}", file=sys.stderr)
    destino.write_text(json.dumps({"type": "FeatureCollection", "features": feats}, ensure_ascii=False))
    print(f"{nombre}: {len(feats)} features -> {destino}")


if __name__ == "__main__":
    for n, u in CAPAS.items():
        bajar(n, u)
