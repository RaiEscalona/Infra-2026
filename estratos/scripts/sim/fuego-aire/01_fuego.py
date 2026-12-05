# Interfaz urbano-forestal (WUI) según Radeloff et al. 2005 (Ecol. Appl. 15(3):799-805, doi:10.1890/04-1413) y
# Radeloff et al. 2018 (PNAS 115(13):3314-3319, doi:10.1073/pnas.1718850115):
#   WUI = densidad de viviendas >= 6,17 viv/km² y
#     intermix:  vegetación silvestre > 50 % en la unidad
#     interface: vegetación <= 50 % pero a <= 2,4 km de una mancha >= 5 km² con > 75 % de vegetación silvestre
# Unidades: manzanas (urbano) y entidades (rural) del Censo 2024 (INE, cartografía con n_vp y n_per).
# Vegetación silvestre: ESA WorldCover 10 m 2021 v200 (Zanaga et al. 2022, doi:10.5281/zenodo.7254221), clases
#   10 árboles, 20 matorral, 30 pastizal, 90 humedal herbáceo (cultivos 40 y suelo desnudo 60 no cuentan, como en Radeloff).
# Pendiente: Copernicus DEM GLO-30 (ESA 2021, doi:10.5270/ESA-c5d3d65).
# Focos: NASA FIRMS VIIRS 375 m (Schroeder et al. 2014, doi:10.1016/j.rse.2013.12.008).
# Uso: uv run --with duckdb --with shapely --with pyproj --with numpy --with scipy --with rasterio python -I scripts/sim/fuego-aire/01_fuego.py
import json, math, os, sys
import numpy as np, duckdb, shapely, rasterio
from rasterio.features import rasterize, shapes
from rasterio.warp import reproject, Resampling
from rasterio.transform import from_origin
from scipy import ndimage
from pyproj import Transformer

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '../../..'))
RAW = f'{ROOT}/data/sim/fuego-aire/raw'
WEB = f'{ROOT}/data/sim/fuego-aire/web'
CEN = f'{ROOT}/data/base/raw/censo'
AREAS = {
    'stgo': {'bb': (-70.85, -33.65, -70.40, -33.30), 'reg': 'R13', 'nombre': 'Gran Santiago'},
    'valpo': {'bb': (-71.75, -33.15, -71.35, -32.95), 'reg': 'R05', 'nombre': 'Valparaíso – Viña del Mar'},
}
RES = 100.0
UMBRAL_DENS = 6.17
VEG_CLASES = (10, 20, 30, 90)
to_utm = Transformer.from_crs('EPSG:4326', 'EPSG:32719', always_xy=True)
to_geo = Transformer.from_crs('EPSG:32719', 'EPSG:4326', always_xy=True)
con = duckdb.connect(); con.sql('install spatial; load spatial')

def utm(g): return shapely.transform(g, lambda c: np.column_stack(to_utm.transform(c[:, 0], c[:, 1])))
def geo(g): return shapely.transform(g, lambda c: np.column_stack(to_geo.transform(c[:, 0], c[:, 1])))

def rnd(gj, nd=5):
    def r(c): return [round(c[0], nd), round(c[1], nd)] if isinstance(c[0], (int, float)) else [r(x) for x in c]
    gj['coordinates'] = r(gj['coordinates']); return gj

RES_PATH = f'{WEB}/fuego_resumen.json'
resumen = json.load(open(RES_PATH)) if os.path.exists(RES_PATH) else {}
pedidas = sys.argv[1:] or list(AREAS)
for key, A in AREAS.items():
    if key not in pedidas: continue
    if not os.path.exists(f'{RAW}/worldcover_{key}.tif'): print('falta worldcover', key); continue
    bb = A['bb']
    # grilla UTM de 100 m con margen de 3 km para el buffer de 2,4 km
    x0, y0 = to_utm.transform(bb[0], bb[1]); x1, y1 = to_utm.transform(bb[2], bb[3])
    x0 -= 3000; y0 -= 3000; x1 += 3000; y1 += 3000
    W = int((x1 - x0) / RES); Hh = int((y1 - y0) / RES)
    T = from_origin(x0, y1, RES, RES)
    # -------- vegetación: fracción silvestre por celda de 100 m (promedio de píxeles de 10 m)
    with rasterio.open(f'{RAW}/worldcover_{key}.tif') as s:
        wc = s.read(1)
        veg10 = np.isin(wc, VEG_CLASES).astype(np.float32)
        tree10 = (wc == 10).astype(np.float32)
        veg = np.zeros((Hh, W), np.float32); tree = np.zeros((Hh, W), np.float32)
        reproject(veg10, veg, src_transform=s.transform, src_crs=s.crs, dst_transform=T, dst_crs='EPSG:32719', resampling=Resampling.average)
        reproject(tree10, tree, src_transform=s.transform, src_crs=s.crs, dst_transform=T, dst_crs='EPSG:32719', resampling=Resampling.average)
    # -------- manchas silvestres >= 5 km² con > 75 % de vegetación
    dense = veg > 0.75
    lab, nlab = ndimage.label(dense, structure=np.ones((3, 3)))
    sizes = ndimage.sum(dense, lab, range(1, nlab + 1)) * RES * RES / 1e6
    big_ids = np.flatnonzero(sizes >= 5.0) + 1
    big = np.isin(lab, big_ids)
    dist = ndimage.distance_transform_edt(~big) * RES  # m a la mancha grande más cercana
    # -------- pendiente
    dem = np.full((Hh, W), np.nan, np.float32)
    for f in sorted(os.listdir(RAW)):
        if f.startswith('dem_') and f.endswith('.tif'):
            with rasterio.open(f'{RAW}/{f}') as s:
                tmp = np.full((Hh, W), np.nan, np.float32)
                reproject(rasterio.band(s, 1), tmp, dst_transform=T, dst_crs='EPSG:32719', resampling=Resampling.bilinear, dst_nodata=np.nan)
                dem = np.where(np.isnan(dem), tmp, dem)
    gy, gx = np.gradient(dem, RES)
    slope = np.degrees(np.arctan(np.hypot(gx, gy)))  # NaN donde no hay DEM descargado
    tiene_dem = bool(np.isfinite(slope).any())
    # -------- unidades censales
    reg = A['reg']
    q = lambda f: f"""select CUT::varchar cut, COMUNA comuna, coalesce(n_vp,0) viv, coalesce(n_per,0) per, ST_AsWKB(SHAPE) g, '{f}' tipo
        from '{CEN}/{reg}/Cartografía_censo2024_{reg}_{f}.parquet'
        where ST_Intersects(SHAPE, ST_MakeEnvelope({bb[0]},{bb[1]},{bb[2]},{bb[3]}))"""
    rows = con.sql(q('Manzanas') + ' union all ' + q('Entidades')).fetchnumpy()
    G = shapely.from_wkb(np.asarray([bytes(x) for x in rows['g']], dtype=object))
    Gu = utm(G)
    area_km2 = shapely.area(Gu) / 1e6
    viv = np.asarray(rows['viv'], float); per = np.asarray(rows['per'], float)
    dens = viv / np.maximum(area_km2, 1e-6)
    n = len(G)
    ids = rasterize(((g, i + 1) for i, g in enumerate(Gu)), out_shape=(Hh, W), transform=T, fill=0, dtype='int32')
    cnt = np.bincount(ids.ravel(), minlength=n + 1)
    def zmean(a):
        a2 = np.nan_to_num(a)
        return np.bincount(ids.ravel(), a2.ravel(), minlength=n + 1)[1:] / np.maximum(cnt[1:], 1)
    vegm, slm, dmin = zmean(veg), zmean(slope), np.full(n, np.inf)
    # distancia mínima: por celda y por centroide (para unidades más chicas que una celda)
    np.minimum.at(dmin, ids.ravel()[ids.ravel() > 0] - 1, dist.ravel()[ids.ravel() > 0])
    c = shapely.centroid(Gu); cx, cy = shapely.get_x(c), shapely.get_y(c)
    ci = np.clip(((cx - x0) / RES).astype(int), 0, W - 1); cj = np.clip(((y1 - cy) / RES).astype(int), 0, Hh - 1)
    small = cnt[1:] == 0
    vegm[small] = veg[cj[small], ci[small]]; slm[small] = np.nan_to_num(slope[cj[small], ci[small]])
    dmin = np.minimum(dmin, dist[cj, ci])
    wui = np.where(dens < UMBRAL_DENS, 0, np.where(vegm > 0.5, 2, np.where(dmin <= 2400, 1, 0)))  # 1 interface, 2 intermix
    # -------- salida de manzanas WUI
    feats = []
    Gs = shapely.simplify(G, 0.00003)
    for i in np.flatnonzero(wui > 0):
        if viv[i] <= 0: continue
        feats.append({'type': 'Feature', 'geometry': rnd(json.loads(shapely.to_geojson(Gs[i]))),
                      'properties': {'c': int(wui[i]), 'viv': int(viv[i]), 'per': int(per[i]), 'dens': round(float(dens[i])),
                                     'veg': round(float(vegm[i]), 2), 'pend': round(float(slm[i]), 1) if tiene_dem else None, 'dist': round(float(min(dmin[i], 9999))),
                                     'cut': str(rows['cut'][i]).zfill(5), 'comuna': str(rows['comuna'][i]).title()}})
    json.dump({'type': 'FeatureCollection', 'features': feats}, open(f'{WEB}/wui_{key}.geojson', 'w'), separators=(',', ':'))
    # -------- borde ciudad-bosque: contorno de las manchas silvestres grandes a <= 600 m de manzanas WUI habitadas
    wui_ids = np.isin(ids, np.flatnonzero((wui > 0) & (viv > 0)) + 1)
    near_wui = ndimage.distance_transform_edt(~wui_ids) * RES <= 600
    bigs = ndimage.binary_opening(big, iterations=1)
    polys = [shapely.geometry.shape(gj) for gj, v in shapes(bigs.astype(np.uint8), mask=bigs, transform=T) if v == 1]
    union = shapely.union_all(polys).buffer(60).buffer(-60).simplify(40)
    near_polys = [shapely.geometry.shape(gj) for gj, v in shapes(near_wui.astype(np.uint8), mask=near_wui, transform=T) if v == 1]
    near_u = shapely.union_all(near_polys).buffer(50)
    edge = shapely.intersection(union.boundary, near_u)
    edge = shapely.line_merge(edge) if edge.geom_type == 'MultiLineString' else edge
    edge_g = geo(edge)
    parts = list(edge_g.geoms) if hasattr(edge_g, 'geoms') else [edge_g]
    ef = [{'type': 'Feature', 'geometry': rnd(json.loads(shapely.to_geojson(p))), 'properties': {'len': round(shapely.length(utm(p)))}}
          for p in parts if p.geom_type == 'LineString' and shapely.length(utm(p)) > 150]
    json.dump({'type': 'FeatureCollection', 'features': ef}, open(f'{WEB}/borde_{key}.geojson', 'w'), separators=(',', ':'))
    # -------- FIRMS en el área
    fx = json.load(open(f'{ROOT}/data/extra/web/firms_viirs_chile_2023_2025.geojson'))['features']
    pts = [f for f in fx if bb[0] - .05 <= f['geometry']['coordinates'][0] <= bb[2] + .05 and bb[1] - .05 <= f['geometry']['coordinates'][1] <= bb[3] + .05]
    # huella de detecciones VIIRS (píxel 375 m) por evento: unión de cuadrados de 375 m
    def huella(desde, hasta):
        sel = [f for f in pts if desde <= f['properties']['fecha'] <= hasta]
        if not sel: return None, sel
        xy = np.array([f['geometry']['coordinates'] for f in sel]); X, Y = to_utm.transform(xy[:, 0], xy[:, 1])
        sq = shapely.box(X - 187.5, Y - 187.5, X + 187.5, Y + 187.5)
        return shapely.union_all(sq), sel
    out_ev = {}
    if key == 'valpo':
        hu, sel = huella('2024-02-02', '2024-02-06')
        if hu is not None:
            inter = shapely.intersects(Gu, hu)
            out_ev = {'evento': 'Incendio Valparaíso – Viña del Mar, 2 al 6 de febrero de 2024', 'detecciones': len(sel),
                      'huella_ha': round(hu.area / 1e4), 'viv_en_huella': int(viv[inter].sum()), 'per_en_huella': int(per[inter].sum()),
                      'viv_en_huella_wui': int(viv[inter & (wui > 0)].sum()),
                      'pct_viv_huella_clasificadas_wui': float(round(100 * viv[inter & (wui > 0)].sum() / max(viv[inter].sum(), 1), 1)),
                      # prueba más exigente: ¿la primera línea (<= 500 m de la mancha) o la mezcla concentran lo quemado más que el resto del área?
                      'pct_viv_huella_primera_linea': float(round(100 * viv[inter & (wui > 0) & ((dmin <= 500) | (wui == 2))].sum() / max(viv[inter].sum(), 1), 1)),
                      'pct_viv_area_primera_linea': float(round(100 * viv[(wui > 0) & ((dmin <= 500) | (wui == 2))].sum() / max(viv.sum(), 1), 1))}
            json.dump({'type': 'FeatureCollection', 'features': [{'type': 'Feature', 'properties': out_ev,
                       'geometry': rnd(json.loads(shapely.to_geojson(geo(hu.simplify(20)))))}]},
                      open(f'{WEB}/huella_vina2024.geojson', 'w'), separators=(',', ':'))
    # -------- resumen por comuna
    com = {}
    for i in range(n):
        cut = str(rows['cut'][i]).zfill(5)
        d = com.setdefault(cut, {'comuna': str(rows['comuna'][i]).title(), 'viv': 0, 'per': 0, 'viv_interface': 0, 'viv_intermix': 0, 'per_wui': 0, 'viv_500m': 0})
        d['viv'] += int(viv[i]); d['per'] += int(per[i])
        if wui[i] == 1: d['viv_interface'] += int(viv[i])
        if wui[i] == 2: d['viv_intermix'] += int(viv[i])
        if wui[i] > 0: d['per_wui'] += int(per[i])
        if wui[i] > 0 and dmin[i] <= 500: d['viv_500m'] += int(viv[i])
    resumen[key] = {'nombre': A['nombre'], 'pendiente_dem': tiene_dem, 'bbox': bb, 'manchas_grandes_km2': round(float(big.sum() * RES * RES / 1e6), 1),
                    'viv_wui': int(viv[wui > 0].sum()), 'viv_intermix': int(viv[wui == 2].sum()), 'viv_500m': int(viv[(wui > 0) & (dmin <= 500)].sum()), 'per_wui': int(per[wui > 0].sum()), 'viv_total': int(viv.sum()),
                    'comunas': com, 'evento': out_ev, 'n_focos_2023_2025': len(pts)}
    # FIRMS del área para el visor (puntos con fecha y FRP)
    json.dump({'type': 'FeatureCollection', 'features': [{'type': 'Feature', 'geometry': f['geometry'],
              'properties': {'f': f['properties']['fecha'], 'frp': f['properties']['frp_mw']}} for f in pts]},
              open(f'{WEB}/firms_{key}.geojson', 'w'), separators=(',', ':'))
    print(key, {k: v for k, v in resumen[key].items() if k != 'comunas'}, 'feats', len(feats), 'borde', len(ef), flush=True)

json.dump(resumen, open(RES_PATH, 'w'), ensure_ascii=False, indent=1)
