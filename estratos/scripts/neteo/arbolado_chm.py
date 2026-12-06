# Arbolado del Gran Santiago desde Meta/WRI High Resolution Canopy Height v1 (1 m, tile 210231031, EPSG:3857).
# Salidas en data/neteo/arbolado/:
#   copa_10m.tif  (banda 1: altura máxima de copa m; banda 2: fracción de copa >=2 m ×100), grilla nativa 3857 agregada ×8 (~9,6 m)
#   arboles_chm.parquet  (un punto por copa detectada: máximo local >=3 m en ventana de 5 px, con altura y radio de copa aprox.)
#   copa_por_comuna.parquet, copa_por_manzana.parquet
import numpy as np, rasterio, geopandas as gpd, pandas as pd, os
from rasterio.windows import from_bounds, Window
from rasterio.transform import Affine
from rasterio.features import rasterize
from scipy import ndimage
from pyproj import Transformer

SRC = 'data/neteo/arbolado/raw/210231031.tif'
OUT = 'data/neteo/arbolado'
BB = (-70.85, -33.65, -70.45, -33.30)
F = 8          # factor de agregación (1,194 m × 8 ≈ 9,55 m)
STRIP = 2048   # filas por franja (múltiplo de F)
PAD = 8

t = Transformer.from_crs(4326, 3857, always_xy=True)
x0, y0 = t.transform(BB[0], BB[1]); x1, y1 = t.transform(BB[2], BB[3])
s = rasterio.open(SRC)
w = from_bounds(x0, y0, x1, y1, s.transform).round_offsets().round_lengths()
W = Window(w.col_off, w.row_off, (w.width // F) * F, (w.height // F) * F)
tr = s.window_transform(W)
H, Wd = int(W.height), int(W.width)
hmax = np.zeros((H // F, Wd // F), np.uint8); frac = np.zeros((H // F, Wd // F), np.uint8)
trees = []
for r0 in range(0, H, STRIP):
    rr0 = max(0, r0 - PAD); rr1 = min(H, r0 + STRIP + PAD)
    a = s.read(1, window=Window(W.col_off, W.row_off + rr0, Wd, rr1 - rr0))
    core = a[r0 - rr0: r0 - rr0 + min(STRIP, H - r0)]
    b = core.reshape(core.shape[0] // F, F, Wd // F, F)
    hmax[r0 // F: r0 // F + b.shape[0]] = b.max(axis=(1, 3))
    frac[r0 // F: r0 // F + b.shape[0]] = ((b >= 2).mean(axis=(1, 3)) * 100).round().astype(np.uint8)
    sm = ndimage.gaussian_filter(a.astype(np.float32), 1.0)
    pk = (sm == ndimage.maximum_filter(sm, size=5)) & (sm >= 3)
    pk[: r0 - rr0] = False; pk[r0 - rr0 + core.shape[0]:] = False
    rows, cols = np.nonzero(pk)
    if rows.size:
        hh = a[rows, cols]
        # radio de copa aproximado por alometría urbana simple: r ≈ 0,25·h + 0,5 m (acotado 1–8 m); documentado como aproximación
        xs, ys = rasterio.transform.xy(tr, rows + rr0, cols, offset='center')
        trees.append(pd.DataFrame({'x': xs, 'y': ys, 'altura_m': hh}))
    print('franja', r0, '/', H, flush=True)

prof = dict(driver='GTiff', width=hmax.shape[1], height=hmax.shape[0], count=2, dtype='uint8', crs=s.crs,
            transform=tr * Affine.scale(F, F), compress='deflate', tiled=True, nodata=None)
with rasterio.open(f'{OUT}/copa_10m.tif', 'w', **prof) as d:
    d.write(hmax, 1); d.write(frac, 2)
    d.set_band_description(1, 'altura_max_copa_m'); d.set_band_description(2, 'fraccion_copa_ge2m_x100')

T = pd.concat(trees, ignore_index=True)
T = T[T.altura_m <= 45]  # descarta artefactos (torres, grúas) por sobre el árbol más alto plausible de Santiago
T['radio_copa_m'] = np.clip(0.25 * T.altura_m + 0.5, 1, 8).round(1)
g = gpd.GeoDataFrame(T[['altura_m', 'radio_copa_m']], geometry=gpd.points_from_xy(T.x, T.y), crs=3857).to_crs(4326)
# quitar copas sobre techos: un "árbol" dentro de una huella de edificio es casi siempre el edificio
b = gpd.read_parquet('data/base/edificios_santiago.parquet', columns=['geometry']).set_crs(4326, allow_override=True)
j = gpd.sjoin(g, b, how='left', predicate='within')
g = g.loc[j[j.index_right.isna()].index.unique()]
c = gpd.read_parquet('data/base/limites_comunas.parquet', columns=['cut', 'geometry']).to_crs(4326)
g = gpd.sjoin(g, c, how='left', predicate='within').drop(columns='index_right')
g.to_parquet(f'{OUT}/arboles_chm.parquet', compression='zstd')
print('árboles detectados (fuera de techos):', len(g))

# zonal por comuna y por manzana sobre la grilla agregada
def zonal(gdf, key, name):
    gg = gdf.to_crs(3857).reset_index(drop=True)
    ids = rasterize(((geom, i + 1) for i, geom in enumerate(gg.geometry)), out_shape=hmax.shape, transform=prof['transform'], dtype=np.int32)
    n = len(gg) + 1
    cnt = np.bincount(ids.ravel(), minlength=n)
    fr = np.bincount(ids.ravel(), weights=frac.ravel().astype(float), minlength=n)
    hm = np.bincount(ids.ravel(), weights=hmax.ravel().astype(float) * (frac.ravel() > 0), minlength=n)
    hc = np.bincount(ids.ravel(), weights=(frac.ravel() > 0).astype(float), minlength=n)
    out = pd.DataFrame({key: gg[key], 'pct_copa': (fr[1:] / np.maximum(cnt[1:], 1)).round(2),
                        'altura_copa_media_m': (hm[1:] / np.maximum(hc[1:], 1)).round(2), 'celdas': cnt[1:]})
    out = out[out.celdas > 0]
    out.to_parquet(f'{OUT}/{name}.parquet')
    return out

com = zonal(c, 'cut', 'copa_por_comuna')
narb = g.groupby('cut').size().rename('n_arboles_chm').reset_index()
com = com.merge(narb, on='cut', how='left'); com.to_parquet(f'{OUT}/copa_por_comuna.parquet')
print(com.sort_values('pct_copa').to_string())
m = gpd.read_parquet('data/base/manzanas_censo2024.parquet', columns=['manzent_str', 'cut', 'n_per', 'geometry']).to_crs(4326)
m = m.cx[BB[0]:BB[2], BB[1]:BB[3]].rename(columns={'manzent_str': 'manzent'})
zm = zonal(m, 'manzent', 'copa_por_manzana')
print('manzanas con copa calculada', len(zm))
