"""Albedo de banda ancha (Bonafoni & Sekertekin 2020, Sentinel-2) a 20 m, mediana de verano 2025-26, Gran Santiago.
albedo = 0.2266*B2 + 0.1236*B3 + 0.1573*B4 + 0.3417*B8 + 0.1170*B11 + 0.0338*B12 (reflectancias BOA 0-1).
Fuente: Sentinel-2 L2A COGs de Element84 earth-search (lectura por ventana, sin bajar escenas).
Grilla: la del NDVI (data/ambiente/sat_ndvi_s2_2026-11.tif, EPSG:32719, origen 327750,6314520) a 20 m: 1890 x 1971
(la última fila sobresale 10 m al sur porque el alto del NDVI, 39410 m, no es múltiplo de 20).
Bandas de 10 m (B2,B3,B4,B8) se leen del primer overview del COG (20 m, generado por Element84); B11,B12,SCL a 20 m nativos.
Los tiles S2 (19HCC, 19HCD) están en EPSG:32719 y su origen es múltiplo de 20 m respecto de la grilla: se lee por ventana
directa (boundless), sin reproyectar ni remuestrear.
Offset: todas las escenas tienen earthsearch:boa_offset_applied=True (baseline 05.11/05.12): los DN ya traen el -0.1
aplicado, así que se usa reflectancia = DN*scale (sin sumar offset otra vez). Si una escena no lo tuviera, se aplica el offset.
Máscara: SCL válidas {4 vegetación, 5 suelo, 6 agua, 7 sin clasificar, 11 nieve}; nubes, sombras, cirros y saturados fuera.
Uso: uv run --with rasterio,pystac-client,pyproj,numpy scripts/neteo/superficie_albedo_s2.py
"""
import sys, json
from concurrent.futures import ThreadPoolExecutor
import numpy as np
from rasterio.transform import from_origin
from rasterio.enums import Resampling
sys.path.insert(0, "scripts/ambiente")
from sat_common import open_stac, scale_offset, write_cog, STAC_E84, BBOX

OUT = "data/neteo/superficie/"
FECHAS = ["2025-12-18", "2025-12-23", "2026-01-17", "2026-02-11", "2026-02-21"]  # ambos tiles (19HCC, 19HCD) con <0.2 % nubes
W = {"blue": 0.2266, "green": 0.1236, "red": 0.1573, "nir": 0.3417, "swir16": 0.1170, "swir22": 0.0338}
RES = 20
transform = from_origin(327750.0, 6314520.0, RES, RES)
w, h = 1890, 1971
VALID_SCL = [4, 5, 6, 7, 11]

cat = open_stac(STAC_E84)
items = []
for d in FECHAS:
    its = list(cat.search(collections=["sentinel-2-l2a"], bbox=BBOX, datetime=d, query={"eo:cloud_cover": {"lt": 3}}).items())
    seen = set()
    for i in sorted(its, key=lambda i: i.properties.get("s2:processing_baseline", ""), reverse=True):
        t = i.id.split("_")[1]  # tile MGRS (la propiedad s2:mgrs_tile no viene en earth-search)
        if t not in seen:  # un ítem por tile (evita reprocesos duplicados)
            seen.add(t); items.append(i)
print(len(items), "items", [i.id for i in items], flush=True)


def read20(href, ovr):
    import rasterio
    from rasterio.windows import from_bounds
    kw = {"overview_level": 0} if ovr else {}
    for k in range(4):
        try:
            with rasterio.open(href, **kw) as src:
                assert abs(src.transform.a - RES) < 1e-6, src.transform
                win = from_bounds(327750.0, 6314520.0 - h * RES, 327750.0 + w * RES, 6314520.0, src.transform).round_offsets().round_lengths()
                a = src.read(1, window=win, boundless=True, fill_value=0).astype("float32")
            a[a == 0] = np.nan  # nodata S2 L2A = 0
            return a
        except Exception as e:
            print("reintento", href[-40:], k, str(e)[:100], flush=True)
    raise RuntimeError("no se pudo leer " + href)


def _one(item):
    scl = read20(item.assets["scl"].href, False)
    ok = np.isin(np.nan_to_num(scl, nan=0).astype(int), VALID_SCL)
    alb = np.zeros((h, w), "float32")
    applied = bool(item.properties.get("earthsearch:boa_offset_applied"))
    for k, wt in W.items():
        a = read20(item.assets[k].href, k in ("blue", "green", "red", "nir"))
        s, o = scale_offset(item, k)
        r = a * s + (0.0 if applied else o)
        ok &= np.isfinite(r) & (r > 0)
        alb += wt * np.nan_to_num(r)
    alb = np.where(ok & (alb < 1.0), alb, np.nan).astype("float32")
    print("ok", item.id, f"cobertura {np.isfinite(alb).mean():.1%}", f"mediana {np.nanmedian(alb):.3f}", flush=True)
    return alb


def one(item):
    for k in range(3):
        try:
            return _one(item)
        except Exception as e:
            print("reintento", item.id, k, str(e)[:120], flush=True)
    return None


with ThreadPoolExecutor(4) as ex:
    res = [r for r in ex.map(one, items) if r is not None]
stack = np.stack(res)
alb = np.nanmedian(stack, axis=0).astype("float32")
nobs = np.isfinite(stack).sum(0)
del stack
print("cobertura", np.isfinite(alb).mean(), "p1/50/99", np.nanpercentile(alb, [1, 50, 99]), flush=True)
write_cog(OUT + "albedo_s2_verano.tif", alb, transform)
json.dump({"items": [i.id for i in items], "fechas": FECHAS, "grilla": [w, h], "origen": [327750.0, 6314520.0], "res_m": RES,
           "crs": "EPSG:32719", "formula": "Bonafoni & Sekertekin 2020", "pesos": W, "boa_offset_applied": [bool(i.properties.get("earthsearch:boa_offset_applied")) for i in items],
           "obs_validas_min_mediana": [int(nobs.min()), float(np.median(nobs))],
           "p1_p50_p99": [float(x) for x in np.nanpercentile(alb, [1, 50, 99])], "media": float(np.nanmean(alb))},
          open(OUT + "raw/albedo_s2_items.json", "w"), indent=1)
