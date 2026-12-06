"""Versiones web livianas de las capas de superficie: PNG RGBA en EPSG:3857 a ~60 m (fuente `image` de MapLibre) y
GeoTIFF float32 60 m EPSG:32719 (para análisis rápido en el navegador o el motor). Esquinas en web/superficie_imagenes.json.
Uso: uv run --with rasterio,numpy,matplotlib,pillow,pyproj scripts/neteo/superficie_web.py
"""
import json, os
import numpy as np, rasterio
from rasterio.warp import calculate_default_transform, reproject, Resampling
from rasterio.transform import array_bounds, from_origin
from matplotlib import colormaps
from PIL import Image
from pyproj import Transformer

D = "data/neteo/superficie/"
LAYERS = {  # archivo: (id, cmap, vmin, vmax, unidad, nodata extra)
    "albedo_s2_verano.tif": ("superficie_albedo", "cividis", 0.08, 0.30, "albedo (0-1)", None),
    "impermeable_10m.tif": ("superficie_impermeable", "magma_r", 0.0, 1.0, "fracción impermeable", 255),
    "ghsl_built_frac_2020_100m.tif": ("superficie_ghsl_2020", "magma_r", 0.0, 1.0, "fracción construida GHSL", None),
}
RES = 60
meta = {}
for f, (lid, cmap, vmin, vmax, unit, nd) in LAYERS.items():
    if not os.path.exists(D + f):
        continue
    with rasterio.open(D + f) as src:
        a = src.read(1).astype("float32")
        if nd is not None:
            a[a == nd] = np.nan
        st = src.transform
        # 1) GeoTIFF 60 m en UTM (promedio: el 0/1 impermeable pasa a fracción)
        w60, h60 = int(np.ceil(src.width * st.a / RES)), int(np.ceil(src.height * -st.e / RES))
        t60 = from_origin(st.c, st.f, RES, RES)
        g60 = np.full((h60, w60), np.nan, "float32")
        reproject(a, g60, src_transform=st, src_crs=src.crs, dst_transform=t60, dst_crs=src.crs,
                  resampling=Resampling.average, src_nodata=np.nan, dst_nodata=np.nan)
        with rasterio.open(D + f"web/{lid}_60m.tif", "w", driver="GTiff", width=w60, height=h60, count=1, dtype="float32",
                           crs=src.crs, transform=t60, nodata=np.nan, compress="DEFLATE", predictor=3, tiled=True) as o:
            o.write(g60, 1)
        # 2) PNG 3857
        l, b, r, tp = array_bounds(h60, w60, t60)
        tr, w, h = calculate_default_transform(src.crs, "EPSG:3857", w60, h60, l, b, r, tp)
        dst = np.full((h, w), np.nan, "float32")
        reproject(g60, dst, src_transform=t60, src_crs=src.crs, dst_transform=tr, dst_crs="EPSG:3857",
                  resampling=Resampling.bilinear, src_nodata=np.nan, dst_nodata=np.nan)
    norm = np.clip((dst - vmin) / (vmax - vmin), 0, 1)
    rgba = (colormaps[cmap](np.nan_to_num(norm)) * 255).astype("uint8")
    rgba[..., 3] = np.where(np.isfinite(dst), 225, 0)
    Image.fromarray(rgba, "RGBA").save(D + f"web/{lid}.png", optimize=True)
    t = Transformer.from_crs(3857, 4326, always_xy=True)
    l, b, r, tp = array_bounds(h, w, tr)
    meta[lid] = {"png": f"web/{lid}.png", "tif_60m": f"web/{lid}_60m.tif",
                 "coordinates": [[round(v, 6) for v in t.transform(x, y)] for x, y in ((l, tp), (r, tp), (r, b), (l, b))],
                 "cmap": cmap, "vmin": vmin, "vmax": vmax, "unidad": unit, "fuente_cog": f}
    print(lid, w, h, os.path.getsize(D + f"web/{lid}.png") // 1024, "KB")
json.dump(meta, open(D + "web/superficie_imagenes.json", "w"), indent=1, ensure_ascii=False)
