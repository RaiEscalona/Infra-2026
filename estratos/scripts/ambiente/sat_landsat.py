"""Landsat 8/9 Collection 2 Level-2 (Planetary Computer, firma SAS anónima) para el Gran Santiago.
- LST (temperatura superficial, °C) mediana de escenas de verano con pocas nubes -> islas de calor.
- NDBI y NDVI medianos de verano 2017 y verano 2025 -> cambio de suelo construido.
Lee solo la ventana del bbox de cada COG (grilla UTM 19S a 30 m).
Uso: uv run --with rasterio,pystac-client,pyproj,numpy,geopandas,pyarrow,requests scripts/ambiente/sat_landsat.py [lst|ndbi|all]
"""
import sys, json
from concurrent.futures import ThreadPoolExecutor
import numpy as np, requests
from pystac_client import Client
sys.path.insert(0, "scripts/ambiente")
from sat_common import *

mode = sys.argv[1] if len(sys.argv) > 1 else "all"
cat = open_stac(STAC_PC)
_tok = {}


def sign(href):
    if "landsat" not in _tok:
        _tok["landsat"] = requests.get("https://planetarycomputer.microsoft.com/api/sas/v1/token/landsat-c2-l2", timeout=60).json()["token"]
    return href + "?" + _tok["landsat"]


def search(dt, max_cloud=10, platforms=("landsat-8", "landsat-9")):
    its = list(cat.search(collections=["landsat-c2-l2"], bbox=BBOX, datetime=dt,
                          query={"eo:cloud_cover": {"lt": max_cloud}, "platform": {"in": list(platforms)}}).items())
    # solo path/row que cubre Santiago completo (233/083) para no mezclar bordes
    its = [i for i in its if i.properties.get("landsat:wrs_path") == "233" and i.properties.get("landsat:wrs_row") == "083"] or its
    return its


transform, w, h = target_grid(30)


def clear_mask(item):
    qa = read_to_grid(sign(item.assets["qa_pixel"].href), transform, w, h)
    q = np.nan_to_num(qa, nan=1).astype(np.uint16)
    # bits: 0 fill, 1 dilated cloud, 3 cloud, 4 shadow, 5 snow
    bad = (q & (1 | 2 | 8 | 16)) > 0
    return ~bad


def band(item, key):
    a = read_to_grid(sign(item.assets[key].href), transform, w, h)
    s, o = scale_offset(item, key)
    return a * s + o


def lst_item(item):
    ok = clear_mask(item)
    st = band(item, "lwir11") - 273.15
    st = np.where(ok & (st > -20) & (st < 80), st, np.nan).astype("float32")
    print("lst", item.id, item.properties["eo:cloud_cover"], f"{np.isfinite(st).mean():.1%}", f"{np.nanmedian(st):.1f}C", flush=True)
    return st


def idx_item(item):
    ok = clear_mask(item)
    red, nir, sw = band(item, "red"), band(item, "nir08"), band(item, "swir16")
    ok &= (nir > 0) & (sw > 0) & (red > 0)
    ndbi = np.where(ok, (sw - nir) / (sw + nir), np.nan).astype("float32")
    ndvi = np.where(ok, (nir - red) / (nir + red), np.nan).astype("float32")
    print("idx", item.id, f"{np.isfinite(ndbi).mean():.1%}", flush=True)
    return ndbi, ndvi


z, g = comuna_zones(transform, w, h)
nz = len(g)
log = {}

if mode in ("lst", "all"):
    items = search("2025-12-01/2026-03-15", 10)
    items = sorted(items, key=lambda i: i.properties["eo:cloud_cover"])[:6]
    print("LST escenas", [i.id for i in items])
    with ThreadPoolExecutor(2) as ex:
        lst = np.nanmedian(np.stack(list(ex.map(lst_item, items))), axis=0).astype("float32")
    write_cog("data/ambiente/sat_lst_landsat_verano2026.tif", lst, transform)
    m, _ = zonal(z, lst, nz)
    gm = np.nanmean(lst[z > 0])
    g["lst_verano_c"] = m[g.zid]
    g["lst_anomalia_c"] = g["lst_verano_c"] - gm  # vs promedio del área urbana analizada
    hot = np.where(np.isfinite(lst), (lst > np.nanpercentile(lst[z > 0], 90)).astype("float32"), np.nan)
    hm, _ = zonal(z, hot, nz)
    g["pct_area_lst_p90"] = 100 * hm[g.zid]
    log["lst"] = {"items": [i.id for i in items], "media_area_c": float(gm)}

if mode in ("ndbi", "all"):
    out = {}
    for tag, dt in (("2017", "2017-01-01/2017-03-31"), ("2025", "2025-01-01/2025-03-31")):
        items = sorted(search(dt, 10, ("landsat-8",) if tag == "2017" else ("landsat-8", "landsat-9")),
                       key=lambda i: i.properties["eo:cloud_cover"])[:3]
        print("NDBI", tag, [i.id for i in items])
        with ThreadPoolExecutor(2) as ex:
            res = list(ex.map(idx_item, items))
        ndbi = np.nanmedian(np.stack([r[0] for r in res]), axis=0).astype("float32")
        ndvi = np.nanmedian(np.stack([r[1] for r in res]), axis=0).astype("float32")
        out[tag] = (ndbi, ndvi)
        log[f"ndbi_{tag}"] = [i.id for i in items]
        write_cog(f"data/ambiente/sat_ndbi_landsat_verano{tag}.tif", ndbi, transform)
    # construido = NDBI > 0 y NDVI < 0.2 (proxy simple, sensible a suelo desnudo)
    built = {t: np.where(np.isfinite(out[t][0]) & np.isfinite(out[t][1]),
                         ((out[t][0] > 0) & (out[t][1] < 0.2)).astype("float32"), np.nan) for t in out}
    d = (out["2025"][0] - out["2017"][0]).astype("float32")
    write_cog("data/ambiente/sat_ndbi_cambio_2017_2025.tif", d, transform)
    newb = np.where(np.isfinite(built["2017"]) & np.isfinite(built["2025"]),
                    ((built["2025"] == 1) & (built["2017"] == 0)).astype("float32"), np.nan)
    for t in out:
        m, _ = zonal(z, built[t], nz); g[f"pct_construido_{t}"] = 100 * m[g.zid]
        m, _ = zonal(z, out[t][0], nz); g[f"ndbi_medio_{t}"] = m[g.zid]
    m, _ = zonal(z, newb, nz); g["pct_nuevo_construido_2017_2025"] = 100 * m[g.zid]
    g["delta_pct_construido"] = g["pct_construido_2025"] - g["pct_construido_2017"]

res = g.drop(columns=["zid"]).to_crs(4326)
res.to_parquet(f"data/ambiente/sat_por_comuna_landsat_{mode}.parquet")
json.dump(log, open(f"data/ambiente/raw/sat/landsat_{mode}_items.json", "w"), indent=1)
print(res.drop(columns="geometry").round(2).to_string())
