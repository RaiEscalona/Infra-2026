"""Descarga alturas de Google Open Buildings 2.5D Temporal (2023) para Gran Santiago, en teselas,
sin Drive (getDownloadURL, <32 MB por tesela). Uso no comercial de Earth Engine (gratis).
Uso: .venv/bin/python descargar.py <proyecto_gcp_de_earth_engine>
"""
import sys, os, time, urllib.request, ee
PROY = sys.argv[1]
ee.Initialize(project=PROY)
OUT = os.path.expanduser('~/proyectos/infra-futuro/data/base/raw/google_25d')
os.makedirs(OUT, exist_ok=True)
W, S, E, N = -70.855, -33.654, -70.445, -33.296
col = ee.ImageCollection('GOOGLE/Research/open-buildings-temporal/v1')
img = (col.filterDate('2023-01-01', '2024-01-01').mosaic())
alt = img.select('building_height').updateMask(img.select('building_presence').gt(0.5))
alt = alt.multiply(10).round().toUint16()  # decímetros
nx, ny = 8, 8
dx, dy = (E - W) / nx, (N - S) / ny
for i in range(nx):
    for j in range(ny):
        f = f'{OUT}/h_{i}_{j}.tif'
        if os.path.exists(f) and os.path.getsize(f) > 1000:
            continue
        reg = ee.Geometry.Rectangle([W + i*dx, S + j*dy, W + (i+1)*dx, S + (j+1)*dy])
        for intento in range(3):
            try:
                url = alt.getDownloadURL({'region': reg, 'scale': 4, 'crs': 'EPSG:32719', 'format': 'GEO_TIFF'})
                urllib.request.urlretrieve(url, f)
                print('ok', f, os.path.getsize(f)); break
            except Exception as e:
                print('reintento', i, j, e); time.sleep(5)
print('listo')
