"""Fracción impermeable del Gran Santiago.
(b) Propia a 10 m en la grilla del NDVI (data/ambiente/sat_ndvi_s2_2026-11.tif, EPSG:32719):
    impermeable = WorldCover==50 (construido)  OR  (NDVI<0.2 AND WorldCover no en {80 agua, 60 suelo desnudo, 70 nieve/hielo})
    -> impermeable_10m.tif (uint8 0/1, 255 = sin dato) e impermeable_frac_100m.tif (float32 0-1, promedio de los 10x10 px válidos).
    La grilla de 100 m comparte origen (327750, 6314520) y tiene 378 x 395 celdas (la última fila cubre 90 m reales).
(a) GHSL GHS_BUILT_S R2023A (tile R14_C12, Mollweide) recortado y reproyectado a la misma grilla:
    ghsl_built_frac_2018_10m.tif (m² construidos / 100 m², época 2018, única época a 10 m) y
    ghsl_built_frac_2020_100m.tif (m² construidos / 10 000 m², época 2020).
Uso: uv run --with rasterio,numpy scripts/neteo/superficie_impermeable.py <dir_ghsl_10m> <dir_ghsl_100m>
"""
import sys, glob, os, json
import numpy as np, rasterio
from rasterio.vrt import WarpedVRT
from rasterio.enums import Resampling
from rasterio.transform import from_origin
sys.path.insert(0, "scripts/ambiente")
from sat_common import write_cog, CRS

OUT = "data/neteo/superficie/"
NDVI = "data/ambiente/sat_ndvi_s2_2026-11.tif"
WC = "data/sim/fuego-aire/raw/worldcover_stgo.tif"

with rasterio.open(NDVI) as s:
    ndvi = s.read(1); T, w, h = s.transform, s.width, s.height


def warp(path, transform, width, height, resampling=Resampling.nearest):
    with rasterio.open(path) as src, WarpedVRT(src, crs=CRS, transform=transform, width=width, height=height, resampling=resampling) as v:
        return v.read(1)


wc = warp(WC, T, w, h)  # clases ESA WorldCover (0 = sin dato)
np.save(os.path.expanduser("~/.cache/claude-tmp/neteo-superficie/wc10.npy"), wc)
valid = np.isfinite(ndvi) & (wc > 0)
imp = (wc == 50) | ((ndvi < 0.2) & ~np.isin(wc, [60, 70, 80]))
imp10 = np.where(valid, imp, 255).astype("uint8")
write_cog(OUT + "impermeable_10m.tif", imp10, T, dtype="uint8", nodata=255)
print("impermeable 10 m: % sobre válidos", 100 * imp[valid].mean(), "| solo WC50", 100 * (wc[valid] == 50).mean(), flush=True)

# fracción 100 m (bloques 10x10, padding al sur)
H100, W100 = -(-h // 10), w // 10
pad = np.full((H100 * 10, W100 * 10), np.nan, "float32")
pad[:h] = np.where(valid, imp, np.nan)[:, :W100 * 10]
blk = pad.reshape(H100, 10, W100, 10)
with np.errstate(invalid="ignore"):
    frac = np.nanmean(blk, axis=(1, 3)).astype("float32")
T100 = from_origin(T.c, T.f, 100, 100)
write_cog(OUT + "impermeable_frac_100m.tif", frac, T100)
print("frac 100 m media", np.nanmean(frac), flush=True)

# GHSL
res = {}
for d, name, tr, ww, hh, div in [(sys.argv[1] if len(sys.argv) > 1 else None, "ghsl_built_frac_2018_10m.tif", T, w, h, 100.0),
                                  (sys.argv[2] if len(sys.argv) > 2 else None, "ghsl_built_frac_2020_100m.tif", T100, W100, H100, 10000.0)]:
    tifs = glob.glob(os.path.join(d, "*.tif")) if d else []
    if not tifs:
        print("sin GHSL para", name); continue
    with rasterio.open(tifs[0]) as s:
        nod = s.nodata
    a = warp(tifs[0], tr, ww, hh, Resampling.nearest if div == 100.0 else Resampling.bilinear).astype("float32")
    if nod is not None:
        a[a == nod] = np.nan
    a = np.clip(a / div, 0, 1).astype("float32")
    write_cog(OUT + name, a, tr)
    res[name] = float(np.nanmean(a))
    print(name, "media", res[name], flush=True)

json.dump({"impermeable_pct_bbox": float(100 * imp[valid].mean()), "wc50_pct_bbox": float(100 * (wc[valid] == 50).mean()),
           "frac100_media": float(np.nanmean(frac)), "ghsl_medias": res}, open(OUT + "raw/impermeable_stats.json", "w"), indent=1)
