"""Descarga capas de riesgo desde servicios ArcGIS REST (FeatureServer) a GeoJSON crudo.
uv run --with requests scripts/ambiente/riesgos_01_descarga_arcgis.py
"""
import json, sys, time, pathlib, requests

RAW = pathlib.Path.home() / "proyectos/infra-futuro/data/ambiente/raw/riesgos"
PGIOT = "https://services3.arcgis.com/cTnMkBRk4HWkUCRo/arcgis/rest/services/PGIOT_RIESGOS_RM_/FeatureServer"
CAPAS = {
    # dir/nombre: url capa
    "minvu/prms_riesgo_quebradas": f"{PGIOT}/0",
    "minvu/prms_riesgo_inundacion": f"{PGIOT}/1",
    "minvu/prms_riesgo_napas": f"{PGIOT}/2",
    "minvu/prms_riesgo_derrumbes": f"{PGIOT}/3",
    "minvu/prms_riesgo_remocion": f"{PGIOT}/4",
    "minvu/prms_riesgo_act_peligrosas": f"{PGIOT}/5",
    "sernageomin/amenaza_falla_san_ramon_anl": "https://services6.arcgis.com/pAwYMiMuuKmsliUU/arcgis/rest/services/AMENAZA_FALLA_SAN_RAMON_ANL/FeatureServer/0",
}

def descargar(url, dest, page=int(__import__("os").environ.get("PAGE", 1000))):
    feats, off = [], 0
    while True:
        r = requests.get(f"{url}/query", params={"where": "1=1", "outFields": "*", "outSR": 4326,
                         "f": "geojson", "resultOffset": off, "resultRecordCount": page}, timeout=120)
        r.raise_for_status()
        d = r.json()
        if "error" in d:
            raise RuntimeError(d["error"])
        fs = d.get("features", [])
        feats += fs
        if len(fs) < page and not d.get("properties", {}).get("exceededTransferLimit") and not d.get("exceededTransferLimit"):
            break
        if not fs:
            break
        off += len(fs)
        time.sleep(0.5)
    dest.parent.mkdir(parents=True, exist_ok=True)
    dest.write_text(json.dumps({"type": "FeatureCollection", "features": feats}))
    meta = requests.get(url, params={"f": "json"}, timeout=60).json()
    (dest.with_suffix(".meta.json")).write_text(json.dumps({"url": url, "name": meta.get("name"),
        "description": meta.get("description"), "copyrightText": meta.get("copyrightText"),
        "editingInfo": meta.get("editingInfo"), "fields": [f["name"] for f in meta.get("fields", [])]}, ensure_ascii=False, indent=1))
    return len(feats)

if __name__ == "__main__":
    sel = sys.argv[1:] or list(CAPAS)
    for k in sel:
        try:
            n = descargar(CAPAS[k], RAW / f"{k}.geojson")
            print(k, n)
        except Exception as e:
            print(k, "ERROR", e)
