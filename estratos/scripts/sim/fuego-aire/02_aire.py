# Corredores de aire: rugosidad aerodinámica de los edificios en grilla de 250 m (Gran Santiago).
#  - λp (fracción de planta) y λf (índice de área frontal para la dirección de viento predominante): Grimmond & Oke 1999,
#    J. Appl. Meteorol. 38:1262-1292, doi:10.1175/1520-0450(1999)038<1262:APOUAD>2.0.CO;2
#  - zd y z0 morfométricos: Macdonald, Griffiths & Hall 1998, Atmos. Environ. 32(11):1857-1864, doi:10.1016/S1352-2310(97)00403-2
#    (A = 4.43, β = 1.0 para arreglo escalonado; Cd = 1.2; κ = 0.4)
#  - Corredor de ventilación: celdas con z0 <= 0.5 m alineadas con el viento (Gál & Unger 2009, Build. Environ. 44:198-206,
#    doi:10.1016/j.buildenv.2008.02.008)
#  - Viento y capa de mezcla: ERA5 (Hersbach et al. 2020, doi:10.1002/qj.3803) vía Open-Meteo Historical API.
# Uso: uv run --with duckdb --with shapely --with pyproj --with numpy python -I scripts/sim/fuego-aire/02_aire.py
import json, math, os
import numpy as np, duckdb, shapely
from pyproj import Transformer

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '../../..'))
RAW = f'{ROOT}/data/sim/fuego-aire/raw'
WEB = f'{ROOT}/data/sim/fuego-aire/web'
os.makedirs(WEB, exist_ok=True)

# ---------------------------------------------------------------- viento ERA5
def rosa(path):
    d = json.load(open(path))['hourly']
    t = d['time']; ws = d['wind_speed_10m']; wd = d['wind_direction_10m']; blh = d['boundary_layer_height']
    sect = np.zeros(16); vel = np.zeros(16); n = 0
    u = v = 0.0
    for i in range(len(t)):
        if ws[i] is None or wd[i] is None: continue
        k = int(((wd[i] + 11.25) % 360) // 22.5); sect[k] += 1; vel[k] += ws[i]; n += 1
        # vector medio ponderado por velocidad (dirección desde donde sopla)
        u += ws[i] * math.sin(math.radians(wd[i])); v += ws[i] * math.cos(math.radians(wd[i]))
    tarde = [wd[i] for i in range(len(t)) if wd[i] is not None and 12 <= int(t[i][11:13]) <= 18]
    st = np.zeros(16)
    for x in tarde: st[int(((x + 11.25) % 360) // 22.5)] += 1
    def blh_q(meses, horas):
        xs = [blh[i] for i in range(len(t)) if blh[i] is not None and int(t[i][5:7]) in meses and int(t[i][11:13]) in horas]
        return (round(float(np.median(xs))), len(xs)) if xs else (None, 0)
    inv_noche, n1 = blh_q((5, 6, 7, 8), range(0, 7))
    ver_tarde, n2 = blh_q((12, 1, 2), range(13, 18))
    inv_tarde, n3 = blh_q((5, 6, 7, 8), range(13, 18))
    return {
        'frecuencia': [round(x / n, 4) for x in sect], 'vel_media_kmh': [round(vel[k] / max(sect[k], 1), 1) for k in range(16)],
        'dir_predominante': float(np.argmax(sect) * 22.5), 'dir_tarde': float(np.argmax(st) * 22.5),
        'dir_vector_medio': round((math.degrees(math.atan2(u, v)) + 360) % 360, 1), 'n_horas': n,
        'blh_invierno_noche_m': inv_noche, 'blh_invierno_tarde_m': inv_tarde, 'blh_verano_tarde_m': ver_tarde, 'n_blh': [n1, n3, n2],
        'lat': json.load(open(path))['latitude'], 'lon': json.load(open(path))['longitude'],
    }

viento = {'stgo': rosa(f'{RAW}/era5_stgo_2024.json'), 'valpo': rosa(f'{RAW}/era5_valpo_2024.json')}
print(json.dumps({k: {kk: vv for kk, vv in v.items() if kk not in ('frecuencia', 'vel_media_kmh')} for k, v in viento.items()}, indent=1))
# Dirección de diseño: la de la tarde (12-18 h), cuando la ventilación importa y el viento del valle es más estable.
THETA = viento['stgo']['dir_tarde']

# ---------------------------------------------------------------- edificios
BB = (-70.85, -33.65, -70.45, -33.30)
CELL = 250.0
lat0 = (BB[1] + BB[3]) / 2
DLAT = CELL / 111320.0
DLON = CELL / (111320.0 * math.cos(math.radians(lat0)))
NX = int(math.ceil((BB[2] - BB[0]) / DLON)); NY = int(math.ceil((BB[3] - BB[1]) / DLAT))

con = duckdb.connect(); con.sql('install spatial; load spatial')
q = f"""select coalesce(height, 6.4) h, ST_AsWKB(geometry) g from '{ROOT}/data/base/edificios_santiago.parquet'
        where ST_X(ST_Centroid(geometry)) between {BB[0]} and {BB[2]} and ST_Y(ST_Centroid(geometry)) between {BB[1]} and {BB[3]}"""
rows = con.sql(q).fetchnumpy()
H = np.asarray(rows['h'], dtype=float)
G = shapely.from_wkb(np.asarray([bytes(x) for x in rows['g']], dtype=object))
print('edificios', len(G))
tr = Transformer.from_crs('EPSG:4326', 'EPSG:32719', always_xy=True)
cen = shapely.centroid(G)
clon, clat = shapely.get_x(cen), shapely.get_y(cen)
coords, idx = shapely.get_coordinates(G, return_index=True)
X, Y = tr.transform(coords[:, 0], coords[:, 1])
Gm = shapely.polygons if False else None
# área de planta en m²: reconstruir en UTM
Gu = shapely.transform(G, lambda c: np.column_stack(tr.transform(c[:, 0], c[:, 1])))
AP = shapely.area(Gu)
# ancho proyectado perpendicular a la dirección del viento
th = math.radians(THETA)
proj = X * math.cos(th) - Y * math.sin(th)  # eje perpendicular a (sin θ, cos θ)
starts = np.r_[0, np.flatnonzero(np.diff(idx)) + 1]
W = np.maximum.reduceat(proj, starts) - np.minimum.reduceat(proj, starts)
ids = idx[starts]
width = np.zeros(len(G)); width[ids] = W
AF = width * H

ix = ((clon - BB[0]) / DLON).astype(int); iy = ((clat - BB[1]) / DLAT).astype(int)
ok = (ix >= 0) & (ix < NX) & (iy >= 0) & (iy < NY)
k = iy[ok] * NX + ix[ok]
N = NX * NY
sAP = np.bincount(k, AP[ok], N); sAF = np.bincount(k, AF[ok], N); sAH = np.bincount(k, (AP * H)[ok], N); nB = np.bincount(k, minlength=N)
ACELL = CELL * CELL
lp = sAP / ACELL; lf = sAF / ACELL
zH = np.where(sAP > 0, sAH / np.maximum(sAP, 1e-9), 0)

def macdonald(zH, lp, lf, A=4.43, beta=1.0, Cd=1.2, kappa=0.4):
    zd = zH * (1 + A ** (-lp) * (lp - 1))
    r = 1 - np.where(zH > 0, zd / np.maximum(zH, 1e-9), 0)
    with np.errstate(divide='ignore', invalid='ignore'):
        z0 = zH * r * np.exp(-1 / np.sqrt(0.5 * beta * Cd / kappa ** 2 * r * lf))
    return zd, np.nan_to_num(z0)

zd, z0 = macdonald(zH, lp, lf)
Z0_ABIERTO = 0.1  # celdas sin edificios: terreno abierto con vegetación baja (clase Davenport "roughly open"), supuesto
z0f = np.where(nB > 0, z0, Z0_ABIERTO)
# clases: 0 sin edificios, 1 canal (z0<=0.5 en tramo >=1 km alineado con el viento), 2 abierto corto, 3 transición (0.5-1), 4 bloqueo (>1)
Z = z0f.reshape(NY, NX)
low = Z <= 0.5
# tramo alineado: recorre la celda en la dirección del viento (hacia sotavento y barlovento) contando celdas bajas consecutivas
dx, dy = math.sin(th), math.cos(th)
run = np.zeros_like(Z)
for j in range(NY):
    for i in range(NX):
        if not low[j, i]: continue
        c = 1
        for sgn in (1, -1):
            for s in range(1, 12):
                ii = int(round(i + sgn * s * dx)); jj = int(round(j + sgn * s * dy))
                if ii < 0 or jj < 0 or ii >= NX or jj >= NY or not low[jj, ii]: break
                c += 1
        run[j, i] = c
clase = np.where(Z > 1.0, 4, np.where(Z > 0.5, 3, np.where(run >= 4, 1, 2)))
clase = np.where((nB.reshape(NY, NX) == 0) & (Z <= 0.5), np.where(run >= 4, 1, 0), clase)
print('clases', {c: int((clase == c).sum()) for c in range(5)})

grid = {
    'bbox': BB, 'nx': NX, 'ny': NY, 'dlon': DLON, 'dlat': DLAT, 'celda_m': CELL, 'theta': THETA,
    'z0_abierto': Z0_ABIERTO,
    'ap': [round(float(x)) for x in sAP], 'af': [round(float(x)) for x in sAF], 'ah': [round(float(x)) for x in sAH], 'nb': nB.tolist(),
    'z0': [round(float(x), 3) for x in z0f], 'zd': [round(float(x), 2) for x in zd], 'clase': clase.ravel().tolist(),
    'viento': viento,
}
json.dump(grid, open(f'{WEB}/aire_grid.json', 'w'), separators=(',', ':'))
print('ok', NX, NY, os.path.getsize(f'{WEB}/aire_grid.json') / 1e6, 'MB')
