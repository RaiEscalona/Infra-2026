"""Verifica web/roads.pmtiles: un tile z8 del centro de Chile y uno z14 de Providencia deben traer capas roads/rail con class y name.
Uso: uv run -q --with pmtiles,mapbox-vector-tile python scripts/base/11_verificar_roads.py [archivo.pmtiles]
"""
import sys, gzip, math, pathlib, collections
from pmtiles.reader import Reader, MmapSource
import mapbox_vector_tile as mvt

root = pathlib.Path(__file__).resolve().parents[2]
path = sys.argv[1] if len(sys.argv) > 1 else root / "data/base/web/roads.pmtiles"

def xy(lon, lat, z):
    n = 2 ** z; r = math.radians(lat)
    return int((lon + 180) / 360 * n), int((1 - math.asinh(math.tan(r)) / math.pi) / 2 * n)

fallos = 0
with open(path, "rb") as f:
    rd = Reader(MmapSource(f))
    print("header:", {k: v for k, v in rd.header().items() if k in ("min_zoom", "max_zoom", "min_lon_e7", "min_lat_e7", "max_lon_e7", "max_lat_e7")})
    for etiqueta, lon, lat, z, capas in (("centro de Chile (Talca) z8", -71.65, -35.43, 8, ("roads", "rail")),
                                         ("Providencia z14", -70.6065, -33.4175, 14, ("roads", "rail"))):
        x, y = xy(lon, lat, z)
        data = rd.get(z, x, y)
        if data is None:
            print(f"FALLA {etiqueta}: sin tile {z}/{x}/{y}"); fallos += 1; continue
        if data[:2] == b"\x1f\x8b":
            data = gzip.decompress(data)
        t = mvt.decode(data)
        print(f"{etiqueta} {z}/{x}/{y}: {len(data)} B")
        for capa in capas:
            feats = t.get(capa, {}).get("features", [])
            clases = collections.Counter(ft["properties"].get("class") for ft in feats)
            con_nombre = sum(1 for ft in feats if ft["properties"].get("name"))
            ok = feats and all(ft["properties"].get("class") for ft in feats) and con_nombre > 0
            fallos += not ok
            print(f"  {'OK ' if ok else 'FALLA'} {capa}: {len(feats)} features, {con_nombre} con name, clases {dict(clases.most_common(8))}")
            if feats:
                print("     ej:", next((ft["properties"] for ft in feats if ft["properties"].get("name")), feats[0]["properties"]))
sys.exit(1 if fallos else 0)
