"""Genera public/fallback/comunas.geojson (liviano) e índice de búsqueda desde data/ambiente/raw/dpa (solo lectura)."""
import json, pathlib
root = pathlib.Path(__file__).resolve().parents[2]
src = root / "data/ambiente/raw/dpa/fcortes_comunas.geojson"
out = pathlib.Path(__file__).resolve().parents[1] / "public/fallback"
d = json.load(open(src))
def rnd(c):
    if isinstance(c[0], (int, float)): return [round(c[0], 5), round(c[1], 5)]
    return [rnd(x) for x in c]
def bbox(c, b):
    if isinstance(c[0], (int, float)):
        b[0]=min(b[0],c[0]); b[1]=min(b[1],c[1]); b[2]=max(b[2],c[0]); b[3]=max(b[3],c[1]); return
    for x in c: bbox(x, b)
feats, idx = [], []
for f in d["features"]:
    p = f["properties"]; cut = str(p["cod_comuna"]).zfill(5)
    g = f["geometry"]; g["coordinates"] = rnd(g["coordinates"])
    b = [999, 999, -999, -999]; bbox(g["coordinates"], b)
    feats.append({"type": "Feature", "id": int(cut), "properties": {"cut": cut, "nombre": p["Comuna"], "region": p["Region"], "provincia": p["Provincia"]}, "geometry": g})
    idx.append({"cut": cut, "nombre": p["Comuna"], "region": p["Region"], "bbox": [round(v, 4) for v in b]})
json.dump({"type": "FeatureCollection", "features": feats}, open(out / "comunas.geojson", "w"), separators=(",", ":"), ensure_ascii=False)
json.dump(idx, open(out / "comunas_index.json", "w"), ensure_ascii=False, separators=(",", ":"))
print(len(feats), "comunas")
