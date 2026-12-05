"""Convierte los COG satelitales (UTM 19S, float) en versiones web:
- PNG RGBA coloreado en EPSG:3857 (máx 2048 px de lado) + esquinas para una fuente `image` de MapLibre.
- GeoTIFF RGBA EPSG:3857 en raw/sat/ (insumo para PMTiles raster con rio-pmtiles).
Uso: uv run --with rasterio,numpy,matplotlib,pillow scripts/ambiente/sat_web.py
"""
import json, os
import numpy as np, rasterio
from rasterio.warp import calculate_default_transform, reproject, Resampling
from rasterio.transform import array_bounds
from matplotlib import colormaps
from PIL import Image

LAYERS = {
    # archivo: (id web, cmap, vmin, vmax, unidad)
    "sat_ndvi_s2_2026-11.tif": ("sat_ndvi_s2", "RdYlGn", -0.1, 0.8, "NDVI"),
    "sat_lst_landsat_verano2026.tif": ("sat_lst_verano", "inferno", 25, 55, "°C"),
    "sat_ndbi_cambio_2017_2025.tif": ("sat_ndbi_cambio", "PuOr_r", -0.2, 0.2, "ΔNDBI"),
    "sat_ndbi_landsat_verano2025.tif": ("sat_ndbi_2025", "magma", -0.4, 0.2, "NDBI"),
}
D = "data/ambiente/"
meta = {}
for f, (lid, cmap, vmin, vmax, unit) in LAYERS.items():
    if not os.path.exists(D + f):
        continue
    with rasterio.open(D + f) as src:
        tr, w, h = calculate_default_transform(src.crs, "EPSG:3857", src.width, src.height, *src.bounds)
        dst = np.full((h, w), np.nan, "float32")
        reproject(rasterio.band(src, 1), dst, dst_transform=tr, dst_crs="EPSG:3857", resampling=Resampling.bilinear,
                  src_nodata=np.nan, dst_nodata=np.nan)
    norm = np.clip((dst - vmin) / (vmax - vmin), 0, 1)
    rgba = (colormaps[cmap](np.nan_to_num(norm)) * 255).astype("uint8")
    rgba[..., 3] = np.where(np.isfinite(dst), 230, 0)
    # GeoTIFF RGBA 3857 (para PMTiles)
    prof = dict(driver="GTiff", width=w, height=h, count=4, dtype="uint8", crs="EPSG:3857", transform=tr,
                compress="DEFLATE", tiled=True, photometric="RGB", alpha="YES")
    with rasterio.open(D + f"raw/sat/{lid}_rgba_3857.tif", "w", **prof) as o:
        o.write(np.moveaxis(rgba, -1, 0))
    img = Image.fromarray(rgba, "RGBA")
    s = 2048 / max(w, h)
    if s < 1:
        img = img.resize((int(w * s), int(h * s)), Image.LANCZOS)
    img.save(D + f"web/{lid}.png", optimize=True)
    # esquinas en lon/lat para MapLibre image source: [TL, TR, BR, BL]
    from pyproj import Transformer
    t = Transformer.from_crs(3857, 4326, always_xy=True)
    l, b, r, tp = array_bounds(h, w, tr)
    corners = [list(t.transform(x, y)) for x, y in ((l, tp), (r, tp), (r, b), (l, b))]
    meta[lid] = {"png": f"web/{lid}.png", "coordinates": [[round(a, 6) for a in c] for c in corners],
                 "cmap": cmap, "vmin": vmin, "vmax": vmax, "unidad": unit, "fuente_cog": f}
    print(lid, w, h, os.path.getsize(D + f"web/{lid}.png") // 1024, "KB")
json.dump(meta, open(D + "web/sat_imagenes.json", "w"), indent=1, ensure_ascii=False)
