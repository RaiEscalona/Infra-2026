# Recorta la altura de copa Meta/WRI (1 m) solo en las ventanas de las zonas piloto, leyendo el GeoTIFF remoto por rangos
# (la red no alcanzó para bajar el tile completo de 332 MB). Guarda data/neteo/arbolado/raw/chm_<id>.tif en EPSG:3857.
import os, sys, rasterio, geopandas as gpd
from rasterio.windows import from_bounds
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import importlib; G = importlib.import_module('pilotos_10_gemelo')
os.environ.update(GDAL_HTTP_MERGE_CONSECUTIVE_RANGES='YES', GDAL_HTTP_TIMEOUT='120', GDAL_HTTP_MAX_RETRY='5', GDAL_HTTP_RETRY_DELAY='3',
                  CPL_VSIL_CURL_CHUNK_SIZE='4194304', GDAL_DISABLE_READDIR_ON_OPEN='EMPTY_DIR')
URL = '/vsicurl/https://dataforgood-fb-data.s3.amazonaws.com/forests/v1/alsgedi_global_v6_float/chm/210231031.tif'
solo = sys.argv[1:]
with rasterio.open(URL) as s:
    for z in G.ZONAS:
        if solo and z['id'] not in solo: continue
        out = G.D('neteo', 'arbolado', 'raw', f"chm_{z['id']}.tif")
        if os.path.exists(out): continue
        x0, y0, x1, y1 = G.zona_bbox_utm(z)
        b = gpd.GeoSeries.from_xy([x0, x1], [y0, y1], crs=G.UTM).to_crs(3857)
        w = from_bounds(b.x.min() - 20, b.y.min() - 20, b.x.max() + 20, b.y.max() + 20, s.transform).round_offsets().round_lengths()
        a = s.read(1, window=w)
        p = s.profile.copy(); p.update(width=a.shape[1], height=a.shape[0], transform=s.window_transform(w), compress='deflate', tiled=True, blockxsize=256, blockysize=256)
        with rasterio.open(out + '.tmp', 'w', driver='GTiff', **{k: v for k, v in p.items() if k != 'driver'}) as d: d.write(a, 1)
        os.replace(out + '.tmp', out)
        print(z['id'], a.shape, int((a >= 2).mean() * 100), '% copa', flush=True)
