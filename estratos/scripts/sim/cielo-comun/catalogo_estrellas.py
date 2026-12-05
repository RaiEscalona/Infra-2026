"""Cielo Común: catálogo estelar compacto para el visor.

Entrada (data/sim/cielo-comun/raw/):
  - bsc5-short.json: Yale Bright Star Catalogue, 5th rev. (Hoffleit & Warren 1991, VizieR V/50), versión JSON de
    github.com/brettonw/YaleBrightStarCatalog (campos HR, RA, Dec J2000, V, K temperatura, B Bayer, F Flamsteed, C constelación, N nombre).
  - hygdata_v40.csv.gz: HYG Database v4 (astronexus, CC BY-SA 4.0), solo para cruzar HR -> HIP.
  - modern_index.json: figuras de constelaciones "modern" de Stellarium (líneas entre estrellas HIP; GPL-2).
Salida (data/sim/cielo-comun/web/):
  - estrellas.json: {campos, estrellas: [[ra°, dec°, V, temp_K, etiqueta, con], ...], lineas: {con: [[i, j], ...]}}

Uso: uv run --with pandas python scripts/sim/cielo-comun/catalogo_estrellas.py
"""
import gzip, json, re, sys, zlib
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
RAW = ROOT / "data/sim/cielo-comun/raw"
WEB = ROOT / "data/sim/cielo-comun/web"
WEB.mkdir(parents=True, exist_ok=True)



def sexa(s: str, ra: bool) -> float:
    nums = [float(x) for x in re.findall(r"[\d.]+", s)]
    v = nums[0] + nums[1] / 60 + nums[2] / 3600
    if ra:
        return v * 15
    return -v if s.strip().startswith("-") else v


bsc = json.load(open(RAW / "bsc5-short.json"))
stars, hr_idx = [], {}
for s in bsc:
    try:
        v = float(s["V"])
    except (KeyError, ValueError):
        continue
    if v > 6.5:
        continue
    lab = s.get("N") or (f"{s['B']} {s['C']}" if s.get("B") and s.get("C") else "")
    hr_idx[int(s["HR"])] = len(stars)
    stars.append([round(sexa(s["RA"], True), 4), round(sexa(s["Dec"], False), 4), v,
                  int(float(s.get("K") or 0)), lab, s.get("C", "")])

# HR -> HIP desde HYG (tolera archivo truncado: lee lo que alcance)
hip_to_i = {}
hyg = RAW / "hygdata_v40.csv.gz"
completo = False
if hyg.exists():
    raw = hyg.read_bytes()
    d = zlib.decompressobj(16 + zlib.MAX_WBITS)
    txt = d.decompress(raw).decode("utf-8", "replace")
    completo = d.eof
    lines = txt.splitlines()
    head = [h.strip('"') for h in lines[0].split(",")]
    ih, ir = head.index("hip"), head.index("hr")
    for ln in lines[1:]:
        c = ln.split(",")
        if len(c) <= max(ih, ir):
            continue
        try:
            hip, hr = int(float(c[ih] or 0)), int(float(c[ir] or 0))
        except ValueError:
            continue
        if hip and hr and hr in hr_idx:
            hip_to_i[hip] = hr_idx[hr]

idx = json.load(open(RAW / "modern_index.json"))
lineas, nombres = {}, {}
for c in idx["constellations"]:
    ab = c["id"].split()[-1]
    nombres[ab] = c.get("common_name", {}).get("native", ab)
    segs = []
    for poly in c.get("lines", []):
        ids = [h for h in poly if isinstance(h, int)]
        for a, b in zip(ids, ids[1:]):
            if a in hip_to_i and b in hip_to_i:
                segs.append([hip_to_i[a], hip_to_i[b]])
    if segs:
        lineas[ab] = segs

out = {
    "fuente": "Yale Bright Star Catalogue 5th rev. (Hoffleit & Warren 1991); figuras Stellarium 'modern'; cruce HR-HIP HYG v4",
    "campos": ["ra_deg_J2000", "dec_deg_J2000", "V", "temp_K", "etiqueta", "con"],
    "estrellas": stars, "lineas": lineas, "nombres_con": nombres, "hyg_completo": completo,
}
json.dump(out, open(WEB / "estrellas.json", "w"), ensure_ascii=False, separators=(",", ":"))
print(f"{len(stars)} estrellas V<=6.5, {sum(map(len, lineas.values()))} segmentos en {len(lineas)} constelaciones, HYG completo={completo}",
      file=sys.stderr)
