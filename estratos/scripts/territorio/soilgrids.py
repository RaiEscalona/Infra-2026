"""Recorta SoilGrids 2.0 (ISRIC, CC BY 4.0) agregado a 1 km para Chile continental y lo guarda como COG EPSG:4326.

Uso: uv run --with rasterio,numpy scripts/territorio/soilgrids.py
Lee por /vsicurl solo la ventana (en la proyección nativa Homolosine) que cubre Chile, en franjas de filas
con reintentos por franja: las lecturas grandes fallaban con "TIFFFillTile: Read error ... got N bytes".
Después reproyecta en local. Si /vsicurl falla igual (files.isric.org entrega ~10 KB/s y corta), usa el WCS de
ISRIC (maps.isric.org, recorte y remuestreo a ~1 km en el servidor desde el producto de 250 m) con curl. Propiedades 0-5 cm: soc (dg/kg), clay/sand (g/kg), phh2o (pH*10).
Salida: data/territorio/raw/soilgrids/<prop>_0-5cm_1km.tif  y  data/territorio/soilgrids_<prop>_0-5cm.tif (COG)
"""
import os
import subprocess
import time
from pathlib import Path

import numpy as np
import rasterio
from rasterio.enums import Resampling
from rasterio.io import MemoryFile
from rasterio.shutil import copy as rio_copy
from rasterio.vrt import WarpedVRT
from rasterio.warp import transform_bounds
from rasterio.windows import Window, from_bounds

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "data/territorio"
(OUT / "raw/soilgrids").mkdir(parents=True, exist_ok=True)
BBOX = (-76.0, -56.0, -66.0, -17.4)
RES = 0.01  # ~1 km
PROPS = ["soc", "clay", "sand", "phh2o"]
FRANJA = 256  # filas por lectura
REINTENTOS = 8
USAR_VSICURL = os.environ.get("SOILGRIDS_VSICURL") == "1"  # files.isric.org va a ~10 KB/s: WCS por defecto


def leer_ventana(src, win):
    """Lee la ventana en franjas de FRANJA filas, reintentando cada franja con espera creciente."""
    win = win.round_offsets().round_lengths()
    arr = np.empty((int(win.height), int(win.width)), dtype=src.dtypes[0])
    for r0 in range(0, int(win.height), FRANJA):
        h = min(FRANJA, int(win.height) - r0)
        sub = Window(win.col_off, win.row_off + r0, win.width, h)
        for intento in range(REINTENTOS):
            try:
                arr[r0:r0 + h] = src.read(1, window=sub)
                break
            except rasterio.errors.RasterioIOError as e:
                print(f"  franja {r0} intento {intento + 1}: {str(e)[:80]}", flush=True)
                time.sleep(2 * (intento + 1))
        else:
            raise RuntimeError(f"franja {r0} falló {REINTENTOS} veces")
    return arr, win


def bajar_wcs(p):
    """Recorte de Chile por WCS 2.0.1 en EPSG:4326 a la grilla de 0.01 grados; reanuda si ya está bajado."""
    f = OUT / "raw/soilgrids" / f"{p}_0-5cm_wcs.tif"
    if f.exists():
        return f
    w = int((BBOX[2] - BBOX[0]) / RES)
    h = int((BBOX[3] - BBOX[1]) / RES)
    epsg = "http://www.opengis.net/def/crs/EPSG/0/4326"
    q = (f"https://maps.isric.org/mapserv?map=/map/{p}.map&SERVICE=WCS&VERSION=2.0.1&REQUEST=GetCoverage"
         f"&COVERAGEID={p}_0-5cm_mean&FORMAT=image/tiff&SUBSET=long({BBOX[0]},{BBOX[2]})"
         f"&SUBSET=lat({BBOX[1]},{BBOX[3]})&SUBSETTINGCRS={epsg}&OUTPUTCRS={epsg}&SCALESIZE=long({w}),lat({h})")
    part = f.with_suffix(".part")
    for intento in range(3):
        r = subprocess.run(["timeout", "600", "curl", "-sSf", "-A", "infra-futuro-hackathon/1.0", "-o", str(part), q])
        if r.returncode == 0:
            part.rename(f)
            return f
        print(f"  wcs {p} intento {intento + 1} falló (rc={r.returncode})", flush=True)
    raise RuntimeError(f"WCS {p} falló")


def desde_vsicurl(url, tr, w, h):
    with rasterio.open(url) as src:
        nodata = src.nodata if src.nodata is not None else 0
        b = transform_bounds("EPSG:4326", src.crs, *BBOX, densify_pts=101)
        win = from_bounds(*b, transform=src.transform)
        win = Window(win.col_off - 4, win.row_off - 4, win.width + 8, win.height + 8)
        win = win.intersection(Window(0, 0, src.width, src.height))
        sub, win = leer_ventana(src, win)
        sub_prof = dict(driver="GTiff", dtype=sub.dtype, count=1, width=sub.shape[1], height=sub.shape[0],
                        crs=src.crs, transform=src.window_transform(win), nodata=nodata)
    with MemoryFile() as mem:
        with mem.open(**sub_prof) as m:
            m.write(sub, 1)
        with mem.open() as m, WarpedVRT(m, crs="EPSG:4326", transform=tr, width=w, height=h,
                                        resampling=Resampling.nearest) as vrt:
            return vrt.read(1), nodata


def desde_wcs(p, tr, w, h):
    with rasterio.open(bajar_wcs(p)) as m, WarpedVRT(m, crs="EPSG:4326", transform=tr, width=w, height=h,
                                                    src_nodata=0, nodata=-32768,  # el WCS marca mar y sin dato con 0
                                                    resampling=Resampling.nearest) as vrt:
        return vrt.read(1), -32768


env = rasterio.Env(GDAL_HTTP_TIMEOUT="60", GDAL_HTTP_MAX_RETRY="5", GDAL_HTTP_RETRY_DELAY="3",
                   GDAL_DISABLE_READDIR_ON_OPEN="EMPTY_DIR", CPL_VSIL_CURL_ALLOWED_EXTENSIONS=".tif",
                   GDAL_HTTP_USERAGENT="infra-futuro-hackathon/1.0")
with env:
    for p in PROPS:
        dst = OUT / f"soilgrids_{p}_0-5cm.tif"
        if dst.exists():
            print("skip", dst.name)
            continue
        url = f"/vsicurl/https://files.isric.org/soilgrids/latest/data_aggregated/1000m/{p}/{p}_0-5cm_mean_1000.tif"
        w = int((BBOX[2] - BBOX[0]) / RES)
        h = int((BBOX[3] - BBOX[1]) / RES)
        tr = rasterio.transform.from_origin(BBOX[0], BBOX[3], RES, RES)
        try:
            if not USAR_VSICURL:
                raise RuntimeError("vsicurl desactivado")
            arr, nodata = desde_vsicurl(url, tr, w, h)
        except (RuntimeError, rasterio.errors.RasterioIOError) as e:
            print(f"  {p}: /vsicurl falló ({str(e)[:60]}); uso WCS", flush=True)
            arr, nodata = desde_wcs(p, tr, w, h)
        prof = dict(driver="GTiff", dtype=arr.dtype, count=1, width=w, height=h, crs="EPSG:4326",
                    transform=tr, nodata=nodata, compress="deflate")
        tmp = OUT / "raw/soilgrids" / f"{p}_0-5cm_1km.tif"
        with rasterio.open(tmp, "w", **prof) as d:
            d.write(arr, 1)
        rio_copy(tmp, dst, driver="COG", compress="DEFLATE")
        print("ok", dst.name, arr.shape, flush=True)
