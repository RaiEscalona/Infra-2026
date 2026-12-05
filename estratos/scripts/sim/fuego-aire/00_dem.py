# Recorta Copernicus DEM GLO-30 (COG público) por ventana para las áreas de estudio. doi:10.5270/ESA-c5d3d65
import rasterio, sys
from rasterio.windows import from_bounds, Window
OUT = sys.argv[1]
T = 'https://copernicus-dem-30m.s3.amazonaws.com/Copernicus_DSM_COG_10_{t}_00_DEM/Copernicus_DSM_COG_10_{t}_00_DEM.tif'
JOBS = [('valpo_s', 'S34_00_W072', (-71.80, -33.20, -71.30, -33.0)), ('valpo_n', 'S33_00_W072', (-71.80, -33.0, -71.30, -32.92)),
        ('stgo', 'S34_00_W071', (-70.90, -33.70, -70.35, -33.25))]
with rasterio.Env(GDAL_HTTP_MAX_RETRY=25, GDAL_HTTP_RETRY_DELAY=3, GDAL_HTTP_TIMEOUT=120, GDAL_DISABLE_READDIR_ON_OPEN='EMPTY_DIR'):
    for k, t, b in JOBS:
        with rasterio.open(T.format(t=t)) as s:
            w = from_bounds(*b, transform=s.transform).round_offsets().round_lengths().intersection(Window(0, 0, s.width, s.height))
            a = s.read(1, window=w)
            p = s.profile.copy(); p.update(width=a.shape[1], height=a.shape[0], transform=s.window_transform(w), compress='deflate', tiled=True, blockxsize=256, blockysize=256)
            with rasterio.open(f'{OUT}/dem_{k}.tif', 'w', **p) as d: d.write(a, 1)
            print(k, a.shape, flush=True)
