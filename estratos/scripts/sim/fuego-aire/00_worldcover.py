# Recorta ESA WorldCover 10 m v200 (2021) para las áreas de estudio leyendo ventanas de los COG públicos (mosaico de teselas 3°).
# Zanaga et al. 2022, ESA WorldCover 10 m 2021 v200, doi:10.5281/zenodo.7254221
import rasterio, sys
from rasterio.merge import merge
URL = 'https://esa-worldcover.s3.eu-central-1.amazonaws.com/v200/2021/map/ESA_WorldCover_10m_2021_v200_{t}_Map.tif'
OUT = sys.argv[1]
AREAS = {'stgo': ((-70.90, -33.70, -70.35, -33.25), ['S36W072']), 'valpo': ((-71.80, -33.20, -71.30, -32.92), ['S36W072', 'S33W072'])}
pedidas = sys.argv[2:] or list(AREAS)
with rasterio.Env(GDAL_HTTP_MAX_RETRY=25, GDAL_HTTP_RETRY_DELAY=3, GDAL_HTTP_TIMEOUT=120, GDAL_DISABLE_READDIR_ON_OPEN='EMPTY_DIR'):
    for k, (b, tiles) in AREAS.items():
        if k not in pedidas: continue
        srcs = [rasterio.open(URL.format(t=t)) for t in tiles]
        a, tr = merge(srcs, bounds=b, nodata=0)
        p = srcs[0].profile.copy(); p.update(width=a.shape[2], height=a.shape[1], transform=tr, compress='deflate', tiled=True, blockxsize=512, blockysize=512, nodata=0)
        with rasterio.open(f'{OUT}/worldcover_{k}.tif', 'w', **p) as d: d.write(a[0], 1)
        print(k, a.shape, flush=True)
