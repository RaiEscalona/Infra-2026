"""El sector 2050 · etapa ① · generador de la escena base con objetos e ID para todo Gran Santiago.

Diseño: investigacion/equipo/13_escena_base_diseno_grass.md (§3 modelo de objetos, §3.3 reglas de ID, §3.4 anclas, §7.1 archivos).
Uso:  uv run --with duckdb --with shapely --with numpy python scripts/sim/sector2050/generar.py
Sale: data/sim/sector2050/web/{snapshot.json, comunas.json, celdas/c<fila>_<col>.json.gz}

Formato de celda (claves cortas; el esquema completo va en snapshot.json → esquema): cada tipo es una lista de filas ordenadas por id.
Coordenadas: enteros en 1e-6 grados; anillos y líneas como lista plana [x0, y0, dx1, dy1, ...] (delta desde el vértice anterior).
Los hijos generados (sitio, luminaria generada, cable, receptores) NO se guardan: los genera el navegador desde el padre completo.
Determinismo: filas ordenadas, json sin espacios con orden de claves fijo, gzip con mtime=0 → mismos bytes en cada corrida.
"""
from __future__ import annotations

import gzip
import hashlib
import json
import math
import sys
import time
from collections import defaultdict
from pathlib import Path

import duckdb
import numpy as np
import shapely
from shapely import STRtree

RAIZ = Path(__file__).resolve().parents[3]
DATA = RAIZ / 'data'
OUT = DATA / 'sim' / 'sector2050' / 'web'
CELDAS = OUT / 'celdas'
P = json.loads((Path(__file__).parent / 'parametros.json').read_text())
VERSION = 'sector2050-gen/' + P['version']
BB = P['bbox']
Q = 1e6
T0 = time.time()


def log(*a):
    print(f'[{time.time() - T0:6.1f}s]', *a, flush=True)


# ---------------------------------------------------------------- UTM 19S (Krüger, mismo código que visor/src/sim/neteo/ifc/ubicar.ts)
_A, _F, _K0, _E0, _N0, _LON0 = 6378137.0, 1 / 298.257223563, 0.9996, 500000.0, 10000000.0, -69.0
_n = _F / (2 - _F)
_A_ = (_A / (1 + _n)) * (1 + _n ** 2 / 4 + _n ** 4 / 64)
_al = [_n / 2 - (2 * _n ** 2) / 3 + (5 * _n ** 3) / 16, (13 * _n ** 2) / 48 - (3 * _n ** 3) / 5, (61 * _n ** 3) / 240]


def utm(lon, lat):
    lon = np.asarray(lon, dtype=float); lat = np.asarray(lat, dtype=float)
    phi = np.radians(lat); lam = np.radians(lon - _LON0); e = math.sqrt(_F * (2 - _F))
    t = np.sinh(np.arctanh(np.sin(phi)) - e * np.arctanh(e * np.sin(phi)))
    xi = np.arctan2(t, np.cos(lam)); eta = np.arctanh(np.sin(lam) / np.sqrt(1 + t * t))
    x = eta.copy(); y = xi.copy()
    for j in range(1, 4):
        x = x + _al[j - 1] * np.cos(2 * j * xi) * np.sinh(2 * j * eta)
        y = y + _al[j - 1] * np.sin(2 * j * xi) * np.cosh(2 * j * eta)
    return _E0 + _K0 * _A_ * x, _N0 + _K0 * _A_ * y


_ce, _cn = utm([BB[0], BB[0], BB[2], BB[2]], [BB[1], BB[3], BB[1], BB[3]])
CEL = P['celda_m']
GX0, GY0 = int(math.floor(_ce.min() / CEL)), int(math.floor(_cn.min() / CEL))
GX1, GY1 = int(math.floor(_ce.max() / CEL)), int(math.floor(_cn.max() / CEL))

# metros locales equirectangulares (solo para distancias cortas: fachadas a 30 m, límites a 5 m; error < 0,3 % en el bbox)
LAT0 = (BB[1] + BB[3]) / 2
KX, KY = 111320.0 * math.cos(math.radians(LAT0)), 110574.0


def aloc(lon, lat):
    return (np.asarray(lon) - BB[0]) * KX, (np.asarray(lat) - BB[1]) * KY


def deloc(x, y):
    return np.asarray(x) / KX + BB[0], np.asarray(y) / KY + BB[1]


def celdas_de(lons, lats):
    """Celdas que toca el bbox de una geometría (índices de fila y columna)."""
    e, n = utm(lons, lats)
    c0, c1 = int(math.floor(e.min() / CEL)) - GX0, int(math.floor(e.max() / CEL)) - GX0
    f0, f1 = int(math.floor(n.min() / CEL)) - GY0, int(math.floor(n.max() / CEL)) - GY0
    return [(f, c) for f in range(f0, f1 + 1) for c in range(c0, c1 + 1)]


def qi(v):
    return int(round(float(v) * Q))


def plano(coords):
    """Lista de (lon, lat) → lista plana cuantizada con deltas; descarta vértices repetidos tras cuantizar."""
    out = []; px = py = None; prev = None
    for x, y in coords:
        X, Y = qi(x), qi(y)
        if prev == (X, Y):
            continue
        if px is None:
            out += [X, Y]
        else:
            out += [X - px, Y - py]
        px, py = X, Y; prev = (X, Y)
    return out


def desplano(f):
    pts = []; x = y = 0
    for i in range(0, len(f), 2):
        x += f[i]; y += f[i + 1]; pts.append((x / Q, y / Q))
    return pts


def r1(v, nd=1):
    if v is None or (isinstance(v, float) and not math.isfinite(v)):
        return None
    return round(float(v), nd)


def huella_fuente(path: Path) -> str:
    """Huella barata y estable de una fuente: tamaño + sha256 del primer y último MB."""
    if not path.exists():
        return 'ausente'
    h = hashlib.sha256(); s = path.stat().st_size; h.update(str(s).encode())
    with path.open('rb') as f:
        h.update(f.read(1 << 20))
        if s > 2 << 20:
            f.seek(-(1 << 20), 2); h.update(f.read())
    return h.hexdigest()[:16]


con = duckdb.connect()
con.execute('INSTALL spatial; LOAD spatial;')
con.execute("SET memory_limit='6GB'")
BBW = f'ST_MakeEnvelope({BB[0]}, {BB[1]}, {BB[2]}, {BB[3]})'

FUENTES = {
    'overture_buildings': DATA / 'base/edificios_santiago.parquet',
    'overture_transportation': DATA / 'base/vialidad_santiago.parquet',
    'ine_censo2024_manzanas': DATA / 'base/manzanas_censo2024.parquet',
    'limites_comunas': DATA / 'base/limites_comunas.parquet',
    'osm_arbolado': DATA / 'ambiente/arbolado_osm.parquet',
    'osm_luminarias': DATA / 'extra/web/osm_luminarias_chile.geojson',
    'osm_parking': DATA / 'sim/sector2050/raw/osm_parking.geojson',
    'prc': DATA / 'sim/normativa/web/prc',
    'altura_ocuc': DATA / 'sim/normativa/web/altura_lite.geojson',
    'zch': DATA / 'urbano/web/ipt_patrimonio_zch.geojson',
    'monumentos': DATA / 'urbano/web/cmn_monumentos_poligonos.geojson',
    'luminica_ds1': DATA / 'sim/normativa/web/luminica_cut.json',
    'sinim2024': DATA / 'social/indicadores/sinim.parquet',
    'sinim_presupuesto': DATA / 'social/indicadores/sinim_presupuesto_rm.csv',
    'google25d': DATA / 'sim/sector2050/alturas_google25d.parquet',
}

# ================================================================ comunas
log('comunas')
com = con.execute(f"""SELECT cut, nombre, ST_AsWKB(geometry) g FROM '{FUENTES['limites_comunas']}'
  WHERE ST_Intersects(geometry, {BBW}) ORDER BY cut""").fetchall()
COM_CUT = [r[0] for r in com]; COM_NOM = {r[0]: r[1] for r in com}
COM_G = shapely.from_wkb([bytes(r[2]) for r in com])
COM_TREE = STRtree(COM_G)


def cut_de(lons, lats):
    """Comuna que contiene cada punto (por ancla). Puntos fuera de toda comuna → None."""
    pts = shapely.points(np.asarray(lons), np.asarray(lats))
    idx_p, idx_c = COM_TREE.query(pts, predicate='within')
    out = [None] * len(pts)
    # determinista: si un punto cae en dos (borde), gana el cut menor
    for p, c in sorted(zip(idx_p.tolist(), idx_c.tolist())):
        if out[p] is None:
            out[p] = COM_CUT[c]
    return out


# límites comunales en metros locales (para tramos compartidos)
def a_local(g):
    return shapely.transform(g, lambda xy: np.column_stack(aloc(xy[:, 0], xy[:, 1])))


COM_BORDE_LOC = [a_local(shapely.boundary(g)) for g in COM_G]
bordes = shapely.union_all(COM_BORDE_LOC)
# índice por segmentos del borde para filtrar rápido
_seg = []
for g in shapely.get_parts(bordes):
    c = shapely.get_coordinates(g)
    for i in range(len(c) - 1):
        _seg.append(shapely.linestrings([c[i], c[i + 1]]))
BORDE_SEG = np.array(_seg); BORDE_TREE = STRtree(BORDE_SEG)
COM_LOC = [a_local(g) for g in COM_G]; COM_LOC_TREE = STRtree(COM_LOC)
log('comunas', len(COM_CUT), 'segmentos de borde', len(_seg))

# ================================================================ normativa por punto
def cargar_poligonos(path: Path, props):
    if not path.exists():
        return [], []
    fc = json.loads(path.read_text())
    gs, ps = [], []
    for f in fc['features']:
        if not f.get('geometry'):
            continue
        g = shapely.from_geojson(json.dumps(f['geometry']))
        if g is None or g.is_empty:
            continue
        gs.append(shapely.make_valid(g)); ps.append({k: f['properties'].get(k) for k in props})
    return gs, ps


def asignar(pts_lon, pts_lat, gs):
    """Primer polígono (por índice) que contiene cada punto; -1 si ninguno."""
    out = np.full(len(pts_lon), -1, dtype=np.int64)
    if not gs:
        return out
    tree = STRtree(gs)
    ip, ig = tree.query(shapely.points(pts_lon, pts_lat), predicate='within')
    order = np.lexsort((ig, ip))
    for p, g in zip(ip[order], ig[order]):
        if out[p] == -1:
            out[p] = g
    return out


log('normativa')
PRC_G, PRC_P = [], []
for f in sorted(FUENTES['prc'].glob('*.geojson')):
    g, p = cargar_poligonos(f, ['cut', 'zona', 'nombre_zona', 'uso_simpl', 'usos_permitidos', 'usos_prohibidos'])
    PRC_G += g; PRC_P += p
ALT_G, ALT_P = cargar_poligonos(FUENTES['altura_ocuc'], ['cut', 'cod_prc', 'altura_max_m', 'fuente', 'ano'])
ZCH_G, ZCH_P = cargar_poligonos(FUENTES['zch'], ['nombre', 'NOMBRE', 'tipo'])
MH_G, MH_P = cargar_poligonos(FUENTES['monumentos'], ['nombre', 'NOMBRE', 'categoria', 'CATEGORIA'])
log('prc', len(PRC_G), 'altura', len(ALT_G), 'zch', len(ZCH_G), 'mh', len(MH_G))
PRC_ZONAS = {}  # 'cut|zona' → textos (van a comunas.json)
for p in PRC_P:
    k = f"{p['cut']}|{p['zona']}"
    PRC_ZONAS.setdefault(k, {'cut': p['cut'], 'zona': p['zona'], 'nombre': p['nombre_zona'], 'uso_simpl': p['uso_simpl'],
                             'usos_permitidos': p['usos_permitidos'], 'usos_prohibidos': p['usos_prohibidos']})

# ================================================================ celdas
CEL_OBJ: dict[tuple[int, int], dict[str, list]] = defaultdict(lambda: defaultdict(list))


def guardar(tipo, fila, lons, lats):
    for fc in celdas_de(lons, lats):
        CEL_OBJ[fc][tipo].append(fila)


# ================================================================ manzanas (población)
log('manzanas')
mz = con.execute(f"""SELECT manzent_str, cut, COALESCE(n_per,0), COALESCE(n_edad_60_mas,0), COALESCE(n_vp,0), COALESCE(n_viv_hacinadas,0),
    COALESCE(n_dificultad_mover,0), COALESCE(n_discapacidad,0), ST_X(ST_PointOnSurface(geometry)) ax, ST_Y(ST_PointOnSurface(geometry)) ay,
    ST_AsWKB(geometry) g
  FROM '{FUENTES['ine_censo2024_manzanas']}' WHERE ST_Intersects(geometry, {BBW})""").fetchall()
mz = [r for r in mz if BB[0] <= r[8] <= BB[2] and BB[1] <= r[9] <= BB[3]]
MZ = {r[0]: r for r in mz}
log('manzanas en bbox', len(mz))

# ================================================================ edificios
log('edificios: lectura')
cols = 'id, class, num_floors, height, height_src, manzent'
ed = con.execute(f"""SELECT {cols}, ST_X(ST_PointOnSurface(geometry)) ax, ST_Y(ST_PointOnSurface(geometry)) ay, ST_AsWKB(geometry) g
  FROM '{FUENTES['overture_buildings']}' WHERE ST_Intersects(geometry, {BBW})""").fetchall()
ed = [r for r in ed if BB[0] <= r[6] <= BB[2] and BB[1] <= r[7] <= BB[3]]
ed.sort(key=lambda r: r[0])
log('edificios en bbox', len(ed))
google = {}
if FUENTES['google25d'].exists():
    for bid, hg in con.execute(f"SELECT bld_id, h_google2023 FROM '{FUENTES['google25d']}' WHERE h_google2023 IS NOT NULL").fetchall():
        google[bid] = hg
    log('alturas google 2.5D', len(google))
CONF_H = {'overture': 'B', 'pisos': 'B', 'google25d': 'B', 'censo_deptos': 'C', 'ghsl_censo': 'C', 'ghsl': 'C', 'defecto': 'S'}

geoms = shapely.from_wkb([bytes(r[8]) for r in ed])
ed_ax = np.array([r[6] for r in ed]); ed_ay = np.array([r[7] for r in ed])
ed_cut = cut_de(ed_ax, ed_ay)
i_prc = asignar(ed_ax, ed_ay, PRC_G); i_alt = asignar(ed_ax, ed_ay, ALT_G)
i_zch = asignar(ed_ax, ed_ay, ZCH_G); i_mh = asignar(ed_ax, ed_ay, MH_G)
log('edificios: normativa asignada')

# anillo exterior mayor, cuantizado (la geometría que se guarda es la que define aristas y fachadas)
anillos = []
for g in geoms:
    if g.geom_type == 'MultiPolygon':
        g = max(g.geoms, key=lambda q: q.area)
    c = list(g.exterior.coords) if g.geom_type == 'Polygon' else []
    anillos.append(plano(c))

# área, volumen, orientación del eje mayor (en metros locales)
area = np.zeros(len(ed)); orient = np.zeros(len(ed), dtype=np.int64); perim = np.zeros(len(ed))
loc_rings = []
for i, f in enumerate(anillos):
    pts = desplano(f)
    if len(pts) < 3:
        loc_rings.append(None); continue
    x, y = aloc([p[0] for p in pts], [p[1] for p in pts])
    loc_rings.append((x, y))
    s = np.sum(x[:-1] * y[1:] - x[1:] * y[:-1]); area[i] = abs(s) / 2
    dx, dy = np.diff(x), np.diff(y); L = np.hypot(dx, dy); perim[i] = L.sum()
    k = int(np.argmax(L)) if len(L) else 0
    orient[i] = int(round(math.degrees(math.atan2(dx[k], dy[k])) % 180)) if len(L) else 0

h = np.zeros(len(ed)); hsrc = []
for i, r in enumerate(ed):
    src = r[4] or 'defecto'; hv = r[3]
    if src not in ('overture', 'pisos') and r[0] in google:
        hv, src = google[r[0]], 'google25d'
    if hv is None or not math.isfinite(hv) or hv <= 0:
        hv, src = 6.0, 'defecto'
    h[i] = hv; hsrc.append(src)

# población por edificio (§5.3): peso = volumen si residencial probable; pob_e = pob_mz × peso / Σ peso
NORES = set(P['clases_no_residenciales'])
peso = np.zeros(len(ed))
for i, r in enumerate(ed):
    cl, mzid = r[1], r[5]
    m = MZ.get(mzid)
    res = (cl is not None and cl not in NORES) or (cl is None and m is not None and m[4] > 0)
    if res and m is not None:
        peso[i] = area[i] * h[i]
suma_mz = defaultdict(float)
for i, r in enumerate(ed):
    if peso[i] > 0:
        suma_mz[r[5]] += peso[i]
pob = np.zeros(len(ed)); pob60 = np.zeros(len(ed))
for i, r in enumerate(ed):
    if peso[i] > 0:
        m = MZ[r[5]]; f = peso[i] / suma_mz[r[5]]
        pob[i] = m[2] * f; pob60[i] = m[3] * f
pob_mz_sin_edificio = sum(m[2] for k, m in MZ.items() if k not in suma_mz)
log('población asignada', round(pob.sum()), 'de', round(sum(m[2] for m in MZ.values())), '; sin edificio residencial', round(pob_mz_sin_edificio))

FISC = set(P['clases_fiscal_otro']); MUNI = set(P['clases_fiscal_municipal']); COPRO = set(P['clases_copropiedad']); PRIV = set(P['clases_privado'])


def dominio_de(cl):
    if cl in MUNI: return 'fiscal_municipal'
    if cl in FISC: return 'fiscal_otro'
    if cl in COPRO: return 'copropiedad'
    if cl in PRIV: return 'privado'
    return 'desconocido'


# ================================================================ tramos
log('tramos')
tr = con.execute(f"""SELECT id, class, name, surface, ST_AsWKB(geometry) g FROM '{FUENTES['overture_transportation']}'
  WHERE subtype = 'road' AND ST_Intersects(geometry, {BBW}) ORDER BY id""").fetchall()
tr_g = shapely.from_wkb([bytes(r[4]) for r in tr])
tr_loc = np.array([a_local(g) for g in tr_g])
tr_len = shapely.length(tr_loc)
mid_loc = shapely.line_interpolate_point(tr_loc, 0.5, normalized=True)
mx, my = deloc(shapely.get_x(mid_loc), shapely.get_y(mid_loc))
tr_cut = cut_de(mx, my)
# compartido: eje a < 5 m del límite comunal en más del 50 % del largo
cand_l, _ = BORDE_TREE.query(tr_loc, predicate='dwithin', distance=P['compartido_dist_m'])
cand = np.unique(cand_l)
compart = {}
for i in cand.tolist():
    g = tr_loc[i]
    if tr_len[i] <= 0: continue
    segs = BORDE_SEG[BORDE_TREE.query(g, predicate='dwithin', distance=P['compartido_dist_m'])]
    buf = shapely.union_all(shapely.buffer(segs, P['compartido_dist_m']))
    L = shapely.length(shapely.intersection(g, buf))
    if L / tr_len[i] > P['compartido_frac_min']:
        cs = sorted({COM_CUT[j] for j in COM_LOC_TREE.query(g, predicate='dwithin', distance=P['compartido_dist_m'] + 1)})
        if len(cs) >= 2:
            compart[i] = cs
log('tramos', len(tr), 'compartidos', len(compart))

# veredas: lados L/R respecto del sentido de digitalización; ancla = punto medio desplazado (calzada/2 + ancho/2)
VER = P['vereda_ancho_m']; CAL = P['calzada_ancho_m']
lado_pts = []  # (i, lado, lon, lat)
tang = []
for i, g in enumerate(tr_loc):
    cl = tr[i][1]
    if cl not in VER or tr_len[i] < 1:
        continue
    d = shapely.line_locate_point(g, mid_loc[i])
    a = shapely.line_interpolate_point(g, max(0, d - 0.5)); b = shapely.line_interpolate_point(g, min(tr_len[i], d + 0.5))
    tx, ty = b.x - a.x, b.y - a.y; n = math.hypot(tx, ty) or 1
    nx, ny = -ty / n, tx / n  # normal a la izquierda
    off = CAL[cl] / 2 + VER[cl] / 2
    for lado, s in (('L', 1), ('R', -1)):
        lo, la = deloc(mid_loc[i].x + s * nx * off, mid_loc[i].y + s * ny * off)
        lado_pts.append((i, lado, float(lo), float(la)))
lc = cut_de([p[2] for p in lado_pts], [p[3] for p in lado_pts])
vereda_cut = {(p[0], p[1]): (lc[k], p[2], p[3]) for k, p in enumerate(lado_pts)}

# ================================================================ fachadas (arista que enfrenta un tramo a < 30 m)
log('fachadas')
DMAX = P['fachada_dist_max_m']; LMIN = P['fachada_largo_min_m']; CMIN = P['fachada_coseno_min']
e_b, e_k, e_mx, e_my, e_nx, e_ny = [], [], [], [], [], []
for i, lr in enumerate(loc_rings):
    if lr is None: continue
    x, y = lr
    s = np.sum(x[:-1] * y[1:] - x[1:] * y[:-1])
    sg = 1.0 if s > 0 else -1.0   # antihorario: exterior a la derecha
    dx, dy = np.diff(x), np.diff(y); L = np.hypot(dx, dy)
    for k in np.nonzero(L >= LMIN)[0].tolist():
        e_b.append(i); e_k.append(k); e_mx.append((x[k] + x[k + 1]) / 2); e_my.append((y[k] + y[k + 1]) / 2)
        e_nx.append(sg * dy[k] / L[k]); e_ny.append(-sg * dx[k] / L[k])
e_b = np.array(e_b); e_k = np.array(e_k); e_mx = np.array(e_mx); e_my = np.array(e_my); e_nx = np.array(e_nx); e_ny = np.array(e_ny)
log('aristas candidatas', len(e_b))
TR_TREE = STRtree(tr_loc)
# solo tramos vehiculares o peatonales con frente (no autopistas)
pts = shapely.points(e_mx, e_my)
ie, it = TR_TREE.query_nearest(pts, max_distance=DMAX, all_matches=False)
near = shapely.line_interpolate_point(tr_loc[it], shapely.line_locate_point(tr_loc[it], pts[ie]))
vx, vy = shapely.get_x(near) - e_mx[ie], shapely.get_y(near) - e_my[ie]
vn = np.hypot(vx, vy); vn[vn == 0] = 1e-9
cos = (vx * e_nx[ie] + vy * e_ny[ie]) / vn
ok = (cos >= CMIN) & np.array([tr[j][1] != 'motorway' for j in it])
ie, it = ie[ok], it[ok]
pos_tr = shapely.line_locate_point(tr_loc[it], pts[ie])
fach = defaultdict(list)  # bld idx → [(k, seg_id, pos)]
for a, t, ps in zip(ie.tolist(), it.tolist(), pos_tr.tolist()):
    fach[int(e_b[a])].append((int(e_k[a]), tr[t][0], ps))
nf = 0
fach_out = {}
for b, lst in fach.items():
    por = defaultdict(list)
    for k, sid, ps in lst:
        por[sid].append((ps, k))
    out = []
    for sid in sorted(por):
        v = sorted(por[sid])
        for n, (ps, k) in enumerate(v, 1):
            out.append([k, sid, n if len(v) > 1 else 0])
    out.sort(key=lambda q: (q[1], q[2]))
    fach_out[b] = out; nf += len(out)
log('fachadas', nf)

# ================================================================ escribir edificios (con techo y fachadas embebidos)
for i, r in enumerate(ed):
    if len(anillos[i]) < 6:
        continue
    pz = PRC_P[i_prc[i]] if i_prc[i] >= 0 else None
    al = ALT_P[i_alt[i]] if i_alt[i] >= 0 else None
    fila = [r[0], qi(ed_ax[i]), qi(ed_ay[i]), anillos[i], r1(h[i]), hsrc[i], r[1], r[2], ed_cut[i], r[5],
            r1(pob[i], 1), r1(pob60[i], 1), dominio_de(r[1]),
            f"{pz['cut']}|{pz['zona']}" if pz else None, r1(al['altura_max_m']) if al and al['altura_max_m'] is not None else None,
            1 if i_zch[i] >= 0 else 0, 1 if i_mh[i] >= 0 else 0, r1(area[i]), int(orient[i]), fach_out.get(i, [])]
    pts = desplano(anillos[i])
    guardar('edificio', fila, [p[0] for p in pts], [p[1] for p in pts])
del geoms
log('edificios escritos')

lum0 = json.loads(FUENTES['osm_luminarias'].read_text())['features']
lum0 = [f['geometry']['coordinates'] for f in lum0 if f.get('geometry') and BB[0] <= f['geometry']['coordinates'][0] <= BB[2] and BB[1] <= f['geometry']['coordinates'][1] <= BB[3]]
con_lum = set()
if lum0:
    lx, ly = aloc([q[0] for q in lum0], [q[1] for q in lum0])
    _, itl = TR_TREE.query(shapely.points(lx, ly), predicate='dwithin', distance=20)
    con_lum = set(itl.tolist())
for i, r in enumerate(tr):
    c = shapely.get_coordinates(tr_g[i])
    f = plano(c.tolist())
    if len(f) < 4:
        continue
    cl = r[1]
    ver = None
    if (i, 'L') in vereda_cut:
        ver = [VER[cl], vereda_cut[(i, 'L')][0], VER[cl], vereda_cut[(i, 'R')][0]]
    fila = [r[0], qi(mx[i]), qi(my[i]), f, cl, r[2], r[3], 'compartido' if i in compart else tr_cut[i], compart.get(i), r1(tr_len[i]), ver, 1 if i in con_lum else 0]
    guardar('tramo', fila, c[:, 0], c[:, 1])
log('tramos escritos')

# ================================================================ árboles OSM, luminarias OSM, estacionamientos, manzanas
ar = con.execute(f"""SELECT osm_id, lon, lat, especie, genero FROM '{FUENTES['osm_arbolado']}'
  WHERE lon BETWEEN {BB[0]} AND {BB[2]} AND lat BETWEEN {BB[1]} AND {BB[3]} ORDER BY osm_id""").fetchall()
acut = cut_de([r[1] for r in ar], [r[2] for r in ar])
for k, r in enumerate(ar):
    guardar('arbol', [f'tree:osm:{r[0]}', qi(r[1]), qi(r[2]), r[3] or r[4], acut[k]], [r[1]], [r[2]])
log('árboles', len(ar))

lum = json.loads(FUENTES['osm_luminarias'].read_text())['features']
lum = [f for f in lum if f.get('geometry') and BB[0] <= f['geometry']['coordinates'][0] <= BB[2] and BB[1] <= f['geometry']['coordinates'][1] <= BB[3]]
lum.sort(key=lambda f: str(f['properties']['osm_id']))
lcut = cut_de([f['geometry']['coordinates'][0] for f in lum], [f['geometry']['coordinates'][1] for f in lum])
for k, f in enumerate(lum):
    x, y = f['geometry']['coordinates']; p = f['properties']
    guardar('luminaria', [f"lamp:osm:{p['osm_id']}", qi(x), qi(y), p.get('tecnologia'), p.get('color_luz'), p.get('tipo'), lcut[k]], [x], [y])
log('luminarias OSM', len(lum))

n_park = 0
if FUENTES['osm_parking'].exists():
    fc = json.loads(FUENTES['osm_parking'].read_text())['features']
    fs = []
    for f in fc:
        if not f.get('geometry'): continue
        if (f['properties'].get('parking') or '') in ('rooftop', 'sheds', 'multi-storey', 'underground'): continue
        g = shapely.make_valid(shapely.from_geojson(json.dumps(f['geometry'])))
        polys = [q for q in shapely.get_parts(g) if q.geom_type == 'Polygon']
        if not polys: continue
        g = max(polys, key=lambda q: q.area)
        a = g.representative_point()
        if not (BB[0] <= a.x <= BB[2] and BB[1] <= a.y <= BB[3]): continue
        fs.append((str(f['properties'].get('osm_id')), g, a, f['properties']))
    fs.sort(key=lambda q: q[0])
    pc = cut_de([q[2].x for q in fs], [q[2].y for q in fs])
    for k, (oid, g, a, p) in enumerate(fs):
        ring = list(g.exterior.coords); x, y = aloc([q[0] for q in ring], [q[1] for q in ring])
        ar_m2 = abs(np.sum(x[:-1] * y[1:] - x[1:] * y[:-1])) / 2
        acc = (p.get('access') or '').lower(); op = (p.get('operator') or '').lower()
        dom = 'fiscal_municipal' if 'municipal' in op else ('privado' if acc in ('private', 'customers', 'permissive') else ('bnup' if acc in ('yes', 'public') else 'desconocido'))
        guardar('estacionamiento', [f'park:osm:{oid}', qi(a.x), qi(a.y), plano(ring), r1(ar_m2), pc[k], dom, p.get('access'), p.get('operator')],
                [q[0] for q in ring], [q[1] for q in ring])
        n_park += 1
log('estacionamientos', n_park)

for r in sorted(mz, key=lambda r: r[0]):
    g = shapely.from_wkb(bytes(r[10]))
    if g.geom_type == 'MultiPolygon':
        g = max(g.geoms, key=lambda q: q.area)
    ring = list(g.exterior.coords)
    guardar('manzana', [f'mz:{r[0]}', qi(r[8]), qi(r[9]), plano(ring), r[1], r1(r[2], 0), r1(r[3], 0), r1(r[4], 0), r1(r[5], 0), r1(r[6], 0), r1(r[7], 0)],
            [q[0] for q in ring], [q[1] for q in ring])
log('manzanas escritas')

# ================================================================ comunas.json (entradas por comuna §5.6)
sin = {r[0]: r for r in con.execute(f"""SELECT cut, disponibilidad_presupuestaria_por_hab_2024_mclp, gastos_municipales_total_2024_mclp,
   superficie_parques_urbanos_2024_m2, superficie_plazas_2024_m2 FROM '{FUENTES['sinim2024']}'""").fetchall()}
pobc = {r[0]: r for r in con.execute(f"""SELECT cut, sum(n_per), sum(n_edad_60_mas) FROM '{FUENTES['ine_censo2024_manzanas']}' GROUP BY cut""").fetchall()}
lumi = json.loads(FUENTES['luminica_ds1'].read_text())
# SINIM presupuesto 2023-2025 (doc 17 C §1; bajar con sinim_presupuesto.py). Inversión = IADM22 (subt. 31, devengado) × IADM15
# (% con recursos propios): los fondos externos (PMU, EP) van aparte en fondos.json y no se cuentan dos veces.
# Mantención = ITER008 (22.08.003 jardines, devengado); si falta o el CLP/m² sobre MAVM sale de 500-20.000, MAVM × mediana.
SP = {}
if FUENTES['sinim_presupuesto'].is_file():
    for cut_, iadm22, prop, iter008, mavm in con.execute(f"""WITH s AS (SELECT cut, anio, codigo, try_cast(valor AS DOUBLE) v
        FROM read_csv('{FUENTES['sinim_presupuesto']}', all_varchar=true) WHERE anio IN ('2023','2024','2025'))
      SELECT cut, list(v ORDER BY anio) FILTER (codigo='IADM22'), list(v ORDER BY anio) FILTER (codigo='IADM15'),
             list(v ORDER BY anio) FILTER (codigo='ITER008'), list(v ORDER BY anio) FILTER (codigo='MAVM') FROM s GROUP BY cut""").fetchall():
        SP[cut_] = {'IADM22': iadm22 or [], 'IADM15': prop or [], 'ITER008': iter008 or [], 'MAVM': mavm or []}


def inv_sinim(c):
    """Inversión municipal con recursos propios, promedio 2023-2025, en millones CLP/año (None si SINIM no la trae)."""
    d = SP.get(c)
    if not d:
        return None
    v = [i * p / 100 / 1000 for i, p in zip(d['IADM22'], d['IADM15']) if i is not None and p is not None]
    return sum(v) / len(v) if v else None


def mant_sinim(c):
    """(millones CLP/año, m² mantenidos) desde ITER008/MAVM, promedio de los años con CLP/m² plausible (500-20.000)."""
    d = SP.get(c)
    if not d:
        return None, None
    ok = [(j / 1000, m) for j, m in zip(d['ITER008'], d['MAVM']) if j and m and 500 <= j * 1000 / m <= 20000]
    mv = [m for m in d['MAVM'] if m]
    return (sum(j for j, _ in ok) / len(ok) if ok else None), (sum(mv) / len(mv) if mv else None)


comunas = {}
for k, c in enumerate(COM_CUT):
    s = sin.get(c); pc = pobc.get(c)
    pobcom = float(pc[1]) if pc and pc[1] else None
    disp = s[1] if s else None
    m2v = ((s[3] or 0) + (s[4] or 0)) if s else None
    inv = inv_sinim(c)
    if inv is not None:
        inv_src, inv_conf = 'SINIM IADM22 (subt. 31, devengado) × IADM15 (% recursos propios), promedio 2023-2025, M$ nominales', 'A'
    else:  # respaldo: disponibilidad en miles CLP/hab × pob × f_inv (mediana Gran Santiago) → millones CLP
        inv = disp * pobcom * P['f_inv'] / 1000 if disp is not None and pobcom else None
        inv_src, inv_conf = f"sinim2024 disponibilidad × pob × f_inv={P['f_inv']} (mediana Gran Santiago 2023-2025, SINIM IADM22)", 'B'
    mant, mavm = mant_sinim(c)
    if mant is not None:
        mant_src, mant_conf = 'SINIM ITER008 (22.08.003 mantención de jardines, devengado), promedio 2023-2025 con CLP/m² en 500-20.000', 'A'
    else:  # respaldo: m² mantenidos (MAVM o parques+plazas) × mediana Gran Santiago
        base_m2 = mavm or m2v
        mant = base_m2 * P['mant_clp_m2_anio'] / 1e6 if base_m2 else None
        mant_src, mant_conf = f"SINIM {'MAVM' if mavm else 'parques+plazas 2024'} × {P['mant_clp_m2_anio']} CLP/m²·año (mediana Gran Santiago 2024, ITER008/MAVM)", 'B'
    simp = shapely.simplify(COM_G[k], 0.0001)
    comunas[c] = {
        'cut': c, 'nombre': COM_NOM[c], 'pob': pobcom, 'pob_60': float(pc[2]) if pc and pc[2] else None,
        'disponibilidad_por_hab_mclp': disp, 'gasto_total_mclp': s[2] if s else None, 'm2_parques_plazas': m2v,
        'inversion_anual_ref_mclp': r1(inv, 1), 'inversion_src': inv_src, 'inversion_conf': inv_conf,
        'mantencion_anual_ref_mclp': r1(mant, 1), 'mantencion_src': mant_src, 'mantencion_conf': mant_conf,
        'zona_luminica': (lumi.get(c) or {}).get('zona_norma'), 'zona_luminica_sub': (lumi.get(c) or {}).get('subzona'),
        'aporte_min_ep_pct': P['aporte_min_espacio_publico_pct'].get(c),
        'ruido_mapa_mma': None,
        'geom': json.loads(shapely.to_geojson(shapely.set_precision(simp, 1e-6))),
    }
prc_por_cut = defaultdict(dict)
for k, v in sorted(PRC_ZONAS.items()):
    prc_por_cut[v['cut']][k] = v

# ================================================================ escribir celdas
log('escribiendo celdas', len(CEL_OBJ))
CELDAS.mkdir(parents=True, exist_ok=True)
for f in CELDAS.glob('c*.json.gz'):
    f.unlink()   # solo archivos generados por este script
total = 0; tam = {}
idx = {}
RING_COL = {'edificio': 3, 'tramo': 3, 'estacionamiento': 3, 'manzana': 3}
for (fi, co) in sorted(CEL_OBJ):
    d = CEL_OBJ[(fi, co)]
    cid = f'c{fi}_{co}'
    doc = {'celda': cid, 'formato': 'columnas'}
    cnt = {}
    for t in sorted(d):
        # orden espacial estable (edificios por manzana y luego id): mejora la compresión sin perder determinismo
        rows = sorted(d[t], key=(lambda q: (q[9] or '', q[0])) if t == 'edificio' else (lambda q: q[0]))
        rc = RING_COL.get(t)
        if t == 'edificio':
            segs = sorted({f[1] for q in rows for f in q[19]}); ix = {sg: i for i, sg in enumerate(segs)}
            doc['segs'] = segs
        out = []
        for q in rows:
            q = list(q)
            if rc is not None and len(q[rc]) >= 2:   # primer vértice relativo al ancla
                q[rc] = [q[rc][0] - q[1], q[rc][1] - q[2]] + q[rc][2:]
            if t == 'edificio':
                q[19] = [[f[0], ix[f[1]], f[2]] for f in q[19]]
            out.append(q)
        doc[t] = [list(c) for c in zip(*out)] if out else []
        cnt[t] = len(rows)
    b = gzip.compress(json.dumps(doc, separators=(',', ':'), ensure_ascii=False).encode(), compresslevel=9, mtime=0)
    (CELDAS / f'{cid}.json.gz').write_bytes(b)
    total += len(b); idx[cid] = cnt
log('peso celdas MB', round(total / 1e6, 1))

ESQUEMA = {
    'edificio': ['id', 'ax', 'ay', 'anillo', 'altura_m', 'altura_src', 'clase', 'pisos', 'cut', 'manzent', 'pob', 'pob_60', 'dominio',
                 'prc_zona', 'altura_ocuc_m', 'zch', 'mh', 'area_m2', 'orient_deg', 'fachadas[[arista, seg_id, n]]'],
    'tramo': ['id', 'ax', 'ay', 'linea', 'clase', 'nombre', 'superficie', 'cut', 'comunas', 'largo_m', 'vereda[anchoL, cutL, anchoR, cutR]', 'lum_osm_20m'],
    'arbol': ['id', 'x', 'y', 'especie', 'cut'],
    'luminaria': ['id', 'x', 'y', 'tecnologia', 'color_luz', 'tipo', 'cut'],
    'estacionamiento': ['id', 'ax', 'ay', 'anillo', 'area_m2', 'cut', 'dominio', 'access', 'operator'],
    'manzana': ['id', 'ax', 'ay', 'anillo', 'cut', 'n_per', 'n_60', 'n_vp', 'n_viv_hacinadas', 'n_dificultad_mover', 'n_discapacidad'],
}
fuentes = {k: {'ruta': str(v.relative_to(RAIZ)), 'huella': huella_fuente(v) if v.is_file() else ('dir' if v.exists() else 'ausente')} for k, v in FUENTES.items()}
fuentes['overture_buildings']['release'] = '2026-11-18 (Overture, vía data/base; ver data/base/manifest.json)'
FUENTES_DESC = {
    'overture_buildings': 'Overture Maps buildings 2026-11-18 (edificios_santiago.parquet), height_src de Estratos',
    'overture_transportation': 'Overture Maps transportation segments (vialidad_santiago.parquet)',
    'ine_censo2024_manzanas': 'INE Censo 2024 por manzana',
    'osm_arbolado': 'OpenStreetMap natural=tree (arbolado_osm.parquet)', 'osm_luminarias': 'OpenStreetMap highway=street_lamp',
    'osm_parking': 'OpenStreetMap amenity=parking de superficie (Overpass)', 'prc': 'PRC por comuna (data/sim/normativa)',
    'altura_ocuc': 'Altura máxima normativa (OCUC / PRMS 2010, altura_lite)', 'zch': 'IPT Zonas de Conservación Histórica', 'monumentos': 'CMN monumentos (polígonos)',
    'luminica_ds1': 'DS 1/2022 MMA zona lumínica por comuna', 'sinim2024': 'SINIM 2024', 'sinim_presupuesto': 'SINIM datos municipales 2023-2025, RM (IADM22, IADM15, ITER008, MAVM…), SUBDERE, CC BY 2.0 CL', 'google25d': 'Google Open Buildings 2.5D Temporal 2023 (CC BY 4.0)',
    'limites_comunas': 'Límites comunales (data/base)', 'parametros': 'scripts/sim/sector2050/parametros.json (supuestos editables, confianza S)',
    'geometria': 'derivado geométrico de la huella o del eje', 'regla': 'regla de generación determinista (sector2050-gen)',
}
for k, v in FUENTES_DESC.items():
    fuentes.setdefault(k, {})['desc'] = v
base_id = json.dumps({'fuentes': {k: v.get('huella') for k, v in fuentes.items()}, 'gen': VERSION, 'params': P}, sort_keys=True)
snapshot_id = 's2050-' + hashlib.sha256(base_id.encode()).hexdigest()[:16]

(OUT / 'comunas.json').write_text(json.dumps({'snapshot_id': snapshot_id, 'comunas': comunas, 'prc_zonas': prc_por_cut}, separators=(',', ':'), ensure_ascii=False, sort_keys=True))
snapshot = {
    'version': 'sector2050-snapshot/0.1', 'snapshot_id': snapshot_id, 'generador': VERSION, 'parametros': P,
    'grilla': {'crs': 'EPSG:32719', 'paso_m': CEL, 'gx0': GX0, 'gy0': GY0, 'filas': GY1 - GY0 + 1, 'columnas': GX1 - GX0 + 1,
               'id': 'c<fila>_<col> con fila = floor(N/500) - gy0, col = floor(E/500) - gx0 (desde la esquina suroeste)'},
    'cuantizacion': 1e-6, 'esquema': ESQUEMA, 'formato_celda': 'columnas: cada tipo es una lista de columnas en el orden de esquema; anillo/linea con el primer vértice relativo al ancla (ax, ay); edificio.fachadas[][1] es índice en segs', 'fuentes': fuentes,
    'conf_altura': CONF_H,
    'conteos': {t: sum(c.get(t, 0) for c in idx.values()) for t in ESQUEMA},
    'conteos_unicos': {'edificio': len(ed), 'tramo': len(tr), 'fachada': nf, 'arbol': len(ar), 'luminaria_osm': len(lum), 'estacionamiento': n_park, 'manzana': len(mz), 'tramos_compartidos': len(compart)},
    'poblacion': {'censo_bbox': round(sum(m[2] for m in MZ.values())), 'asignada_a_edificios': round(float(pob.sum())), 'manzanas_sin_edificio_residencial': round(pob_mz_sin_edificio)},
    'peso_celdas_bytes': total, 'celdas': idx,
    'pendientes': [
        'SII detalle catastral (§0.2): sin acceso; dominio y material quedan C desde class de Overture',
        'Google Open Buildings 2.5D (§0.1): ' + ('integrado' if google else 'sin raster aún; se usa height_src de Estratos'),
        'SINIM inversión y mantención (§5.4): ' + ('IADM22×IADM15 e ITER008 por comuna (doc 17 C §1); respaldo B con f_inv y mant_clp_m2_anio' if SP else 'sin sinim_presupuesto_rm.csv: respaldo B con f_inv y mant_clp_m2_anio (correr sinim_presupuesto.py)'),
        'Mapa de ruido MMA (§4): sin descarga; ruido_mapa_mma = null',
        'Copas NDVI (§3.2): no implementadas; solo árboles OSM',
    ],
}
(OUT / 'snapshot.json').write_text(json.dumps(snapshot, separators=(',', ':'), ensure_ascii=False, sort_keys=True))
log('listo', snapshot_id, 'celdas', len(idx), 'MB', round(total / 1e6, 1))
