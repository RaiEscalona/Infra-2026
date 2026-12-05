"""Utilidades comunes para leer COGs públicos por ventana a una grilla fija (sin bajar escenas completas)."""
import os
import numpy as np
import rasterio
from rasterio.vrt import WarpedVRT
from rasterio.enums import Resampling
from rasterio.transform import from_origin
from pyproj import Transformer

os.environ.setdefault("GDAL_DISABLE_READDIR_ON_OPEN", "EMPTY_DIR")
os.environ.setdefault("AWS_NO_SIGN_REQUEST", "YES")
os.environ.setdefault("GDAL_HTTP_MERGE_CONSECUTIVE_RANGES", "YES")
os.environ.setdefault("CPL_VSIL_CURL_ALLOWED_EXTENSIONS", ".tif,.TIF,.tiff")
os.environ.setdefault("GDAL_HTTP_TIMEOUT", "300")
os.environ.setdefault("GDAL_HTTP_MAX_RETRY", "6")
os.environ.setdefault("GDAL_HTTP_RETRY_DELAY", "2")

BBOX = (-70.85, -33.65, -70.45, -33.30)  # Gran Santiago (lon/lat)
CRS = "EPSG:32719"
STAC_E84 = "https://earth-search.aws.element84.com/v1"
STAC_PC = "https://planetarycomputer.microsoft.com/api/stac/v1"


def target_grid(res):
    """Grilla UTM 19S que cubre el bbox, alineada a múltiplos de res."""
    t = Transformer.from_crs("EPSG:4326", CRS, always_xy=True)
    xs, ys = t.transform([BBOX[0], BBOX[2], BBOX[0], BBOX[2]], [BBOX[1], BBOX[1], BBOX[3], BBOX[3]])
    x0, x1 = np.floor(min(xs) / res) * res, np.ceil(max(xs) / res) * res
    y0, y1 = np.floor(min(ys) / res) * res, np.ceil(max(ys) / res) * res
    w, h = int((x1 - x0) / res), int((y1 - y0) / res)
    return from_origin(x0, y1, res, res), w, h


def read_to_grid(href, transform, w, h, resampling=Resampling.nearest, band=1, tries=3, nblk=6):
    """Lee solo la ventana necesaria del COG reproyectada a la grilla destino, por bloques (nblk x nblk)
    con reintentos por bloque: la red compartida corta lecturas largas (TIFFFillTile read error).
    Devuelve float32 con nodata->nan."""
    import time
    from rasterio.windows import Window
    out = np.full((h, w), np.nan, "float32")
    bw, bh = -(-w // nblk), -(-h // nblk)
    with rasterio.open(href) as src:
        nod = src.nodata
        with WarpedVRT(src, crs=CRS, transform=transform, width=w, height=h,
                       resampling=resampling, src_nodata=nod, nodata=nod) as vrt:
            for r0 in range(0, h, bh):
                for c0 in range(0, w, bw):
                    win = Window(c0, r0, min(bw, w - c0), min(bh, h - r0))
                    for k in range(tries):
                        try:
                            a = vrt.read(band, window=win).astype("float32")
                            break
                        except Exception as e:
                            print("reintento bloque", href.split("?")[0][-30:], r0, c0, k, flush=True)
                            time.sleep(2 * (k + 1))
                    else:
                        # bloque irrecuperable: queda NaN; la mediana multi-escena lo rellena con otras fechas
                        print("BLOQUE_NAN", href.split("?")[0][-40:], r0, c0, flush=True)
                        continue
                    if nod is not None:
                        a[a == nod] = np.nan
                    out[r0:r0 + a.shape[0], c0:c0 + a.shape[1]] = a
    return out


def open_stac(url, tries=5):
    import time
    from pystac_client import Client
    for k in range(tries):
        try:
            return Client.open(url)
        except Exception as e:
            print("reintento STAC", k, str(e)[:80], flush=True)
            time.sleep(5 * (k + 1))
    raise RuntimeError("STAC no responde: " + url)


def scale_offset(item, key):
    rb = (item.assets[key].extra_fields.get("raster:bands") or [{}])[0]
    return rb.get("scale", 1.0), rb.get("offset", 0.0)


def write_cog(path, arr, transform, dtype="float32", nodata=np.nan, crs=CRS):
    arr = arr.astype(dtype)
    prof = dict(driver="COG", width=arr.shape[-1], height=arr.shape[-2], count=1 if arr.ndim == 2 else arr.shape[0],
                dtype=dtype, crs=crs, transform=transform, nodata=nodata, compress="DEFLATE", predictor=2 if dtype.startswith("int") or dtype.startswith("uint") else 3,
                overview_resampling="average", blocksize=512)
    with rasterio.open(path, "w", **prof) as dst:
        if arr.ndim == 2:
            dst.write(arr, 1)
        else:
            dst.write(arr)


def comuna_zones(transform, w, h, comunas_path="data/ambiente/comunas_ref.parquet"):
    """Rasteriza comunas (las que tocan el bbox) a la grilla: devuelve (zonas int, gdf con idx)."""
    import geopandas as gpd
    from rasterio.features import rasterize
    from shapely.geometry import box
    g = gpd.read_parquet(comunas_path)
    g = g[g.intersects(box(*BBOX))].reset_index(drop=True).to_crs(CRS)
    g["zid"] = np.arange(1, len(g) + 1)
    z = rasterize(zip(g.geometry, g.zid), out_shape=(h, w), transform=transform, fill=0, dtype="int32")
    return z, g


def zonal(z, arr, nz, func="mean"):
    m = np.isfinite(arr) & (z > 0)
    cnt = np.bincount(z[m], minlength=nz + 1).astype(float)
    s = np.bincount(z[m], weights=arr[m], minlength=nz + 1)
    with np.errstate(invalid="ignore", divide="ignore"):
        return s / cnt, cnt
