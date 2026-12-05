# Bóveda + Luz que delata — preparación offline.
# uv run --with rasterio,numpy,pandas,pyarrow,shapely,scipy python -I scripts/sim/boveda/build.py
#
# Método (ver visor/src/sim/boveda/README.md):
#  1. Luz: serie armonizada Li et al. 2020 (simVIIRS, DN 7..63, 30") 2014-2024, recortada a Chile por el agente de cielo.
#  2. Emisión en "habitantes equivalentes": DN de cada pixel × (población Censo 2024 / Σ DN de Chile 2024).
#  3. Brillo artificial (Walker 1977): I = 0.01 · P · d^-2.5  (I = fracción sobre el natural a 45° de altura hacia la fuente,
#     P habitantes, d km). Suma sobre pixeles.
#  4. Contraste con Globe at Night (SQM, cielo despejado, 2014-2025): I_obs = 10^(-0.4 (SQM - 22.0)) - 1.
#  5. Tendencia por comuna (MCO lineal de Σ DN 2014-2024) para proyectar 2025-2040.
#  6. Luz que delata: luz por habitante por comuna vs indicadores sociales (Pearson sobre log y Spearman), con n y p.
import json, math, sys
from pathlib import Path
import numpy as np, pandas as pd, rasterio
from rasterio import features
from shapely import wkb
from shapely.geometry import mapping
from scipy import stats

ROOT = Path.home() / 'proyectos/infra-futuro'
OUT = ROOT / 'data/sim/boveda/web'; OUT.mkdir(parents=True, exist_ok=True)
YEARS = list(range(2014, 2025))
R_EARTH = 6371.0088
NAT_MAG = 22.0  # brillo natural de referencia (Falchi et al. 2016 usan 174 µcd/m² ≈ 22,0 mag/arcsec²)

# ---------------------------------------------------------------- luz
src = rasterio.open(ROOT / 'data/cielo/ntl_chile_2014_2024.tif')
dn = src.read().astype(np.float32)  # (11, H, W)
DN_MIN = 10  # el piso del producto es 7; 7-9 es mayormente ruido de fondo aislado (p. ej. pixeles sueltos junto a ALMA)
dn[dn < DN_MIN] = 0
T = src.transform
H, W = dn.shape[1:]

com = pd.read_parquet(ROOT / 'data/social/comunas.parquet')
com['geom'] = com.geometry.apply(lambda g: wkb.loads(bytes(g)) if g is not None else None)
com = com[com.geom.notna()].reset_index(drop=True)
com['idx'] = np.arange(1, len(com) + 1)
cut_raster = features.rasterize(((mapping(g), i) for g, i in zip(com.geom, com.idx)), out_shape=(H, W), transform=T, fill=0, dtype='int32')

lit = (dn.max(axis=0) > 0)
rr, cc = np.nonzero(lit)
lon = T.c + (cc + 0.5) * T.a
lat = T.f + (rr + 0.5) * T.e
pdn = dn[:, rr, cc].T  # (n, 11)
pcom = cut_raster[rr, cc]
print('pixeles iluminados', len(rr), 'saturados 2024', int((pdn[:, -1] >= 63).sum()))

P_TOTAL = float(com.poblacion_censo2024.sum())
K_HAB = P_TOTAL / float(pdn[pcom > 0, -1].sum())  # hab-eq por DN (solo pixeles dentro de comunas chilenas; Argentina emite con el mismo factor)
print('población', P_TOTAL, 'hab-eq por DN', K_HAB)
pe = pdn * K_HAB  # (n, 11) hab-eq

# ---------------------------------------------------------------- tendencia por comuna
cut_of = dict(zip(com.idx, com.cut))
yrs = np.array(YEARS, dtype=float)
trend = {}
rows = []
for i, c in zip(com.idx, com.cut):
    m = pcom == i
    s = pdn[m].sum(axis=0) if m.any() else np.zeros(11)
    if s[-1] > 0:
        b, a = np.polyfit(yrs, s, 1)
        fit24 = a + b * 2024
        g = b / fit24 if fit24 > 0 else 0.0
        r_lin = np.corrcoef(yrs, s)[0, 1] if s.std() > 0 else 0
    else:
        g, r_lin = 0.0, 0
    trend[i] = g
    rows.append((c, s, g, r_lin))
pg = np.array([trend.get(i, 0.0) for i in pcom])
# pixeles fuera de comuna (mar/frontera): usa la tendencia nacional
nat = pdn.sum(axis=0); bn, an = np.polyfit(yrs, nat, 1); g_nat = bn / (an + bn * 2024)
pg[pcom == 0] = g_nat
print('crecimiento nacional Σ DN 2014→2024 %.1f %%' % (100 * (nat[-1] / nat[0] - 1)), 'tendencia %.2f %%/año' % (100 * g_nat))

# ---------------------------------------------------------------- Walker
def hav(lon1, lat1, lon2, lat2):
    p1, p2 = np.radians(lat1), np.radians(lat2)
    dphi = p2 - p1; dl = np.radians(lon2 - lon1)
    a = np.sin(dphi / 2) ** 2 + np.cos(p1) * np.cos(p2) * np.sin(dl / 2) ** 2
    return 2 * R_EARTH * np.arcsin(np.sqrt(a))

DMIN = 1.0
def walker(lo, la, e, dmax=400.0):
    d = hav(lo, la, lon, lat)
    m = d < dmax
    return 0.01 * (e[m] * np.maximum(d[m], DMIN) ** -2.5).sum(axis=0) if m.any() else 0.0

# ---------------------------------------------------------------- Globe at Night (contraste/calibración)
gan = pd.read_parquet(ROOT / 'data/extra/globeatnight_chile.parquet')
gan['y'] = pd.to_datetime(gan.fecha, errors='coerce').dt.year
g = gan[(gan.y >= 2014) & gan.sqm_mag_arcsec2.notna() & (gan.nubosidad == 'clear') & gan.sqm_mag_arcsec2.between(15, 23)].copy()
mod = []
for _, r0 in g.iterrows():
    yi = min(int(r0.y), 2024) - 2014
    mod.append(walker(r0.lon, r0.lat, pe[:, yi]))
g['I_mod'] = mod
g['I_obs'] = 10 ** (-0.4 * (g.sqm_mag_arcsec2 - NAT_MAG)) - 1
rho, p_rho = stats.spearmanr(g.I_mod, g.sqm_mag_arcsec2)
ok = (g.I_obs > 0.1) & (g.I_mod > 0.1)
ratio = (g.I_obs[ok] / g.I_mod[ok])
C_med = float(np.median(ratio)); q25, q75 = np.percentile(ratio, [25, 75])
# subconjunto lejos de ciudades (cielo oscuro, más parecido a un observatorio): I_mod < 1
far = g[g.I_mod < 1.0]
rho_far, p_far = (stats.spearmanr(far.I_mod, far.sqm_mag_arcsec2) if len(far) > 8 else (float('nan'), float('nan')))
cal = {
    'n_mediciones_sqm': int(len(g)), 'anios': [int(g.y.min()), int(g.y.max())],
    'spearman_modelo_vs_sqm': round(float(rho), 3), 'p_valor': float(p_rho),
    'n_pares_razon': int(ok.sum()), 'C_mediana_obs_sobre_modelo': round(C_med, 3), 'C_iqr': [round(float(q25), 3), round(float(q75), 3)],
    'n_cielo_oscuro_Imod_lt_1': int(len(far)), 'spearman_cielo_oscuro': None if math.isnan(rho_far) else round(float(rho_far), 3),
    'p_cielo_oscuro': None if math.isnan(p_far) else float(p_far),
    'nota': 'SQM mide el cenit; Walker da 45° hacia la fuente. Rho negativo esperado (más brillo modelado → SQM menor).',
    'puntos': [[round(a, 4), round(b, 4), round(float(c), 3), round(float(d), 2), int(y)] for a, b, c, d, y in zip(g.lon, g.lat, g.I_mod, g.sqm_mag_arcsec2, g.y)],
}
print('GaN', {k: v for k, v in cal.items() if k != 'puntos'})

# ---------------------------------------------------------------- observatorios (sitios)
obs = pd.read_parquet(ROOT / 'data/cielo/observatorios.parquet')
SITIOS = [
    ('paranal', 'VLT · Paranal', ['paranal_vlt', 'cta_sur'], True),
    ('armazones', 'ELT · Armazones', ['elt_armazones', 'oca_armazones'], True),
    ('chajnantor', 'ALMA · Chajnantor', ['alma', 'apex', 'fyst_ccat', 'tao', 'simons_obs', 'aste', 'nanten2'], True),
    ('pachon', 'Rubin · Pachón', ['rubin', 'gemini_sur', 'soar'], True),
    ('tololo', 'Cerro Tololo', ['ctio'], True),
    ('lasilla', 'La Silla', ['la_silla'], True),
    ('campanas', 'Las Campanas · GMT', ['las_campanas', 'gmt'], True),
    ('elsauce', 'El Sauce', ['el_sauce'], False),
    ('ckoirama', 'Ckoirama', ['ckoirama'], False),
    ('mamalluca', 'Mamalluca', ['mamalluca'], False),
    ('collowara', 'Collowara', ['collowara'], False),
    ('calan', 'Cerro Calán', ['cerro_calan'], False),
    ('santamartina', 'Santa Martina', ['santa_martina'], False),
]
sitios = []
for sid, nombre, ids, prof in SITIOS:
    o = obs[obs.id == ids[0]].iloc[0]
    lo, la = float(o.lon), float(o.lat)
    d = hav(lo, la, lon, lat)
    serie = {str(y): round(float(walker(lo, la, pe[:, k])) * 100, 3) for k, y in enumerate(YEARS)}
    # aporte por comuna (2024)
    m = d < 400
    contrib = 0.01 * pe[m, -1] * np.maximum(d[m], DMIN) ** -2.5
    by = pd.Series(contrib).groupby(pcom[m]).sum().sort_values(ascending=False)
    tot = by.sum()
    top = [{'cut': cut_of.get(int(i), '00000'), 'comuna': (com.loc[com.idx == i, 'comuna'].iloc[0] if i in cut_of else 'Argentina u otra zona fuera de comuna'),
            'pct_del_total': round(float(v / tot * 100), 1)} for i, v in by.head(6).items()]
    sitios.append({'id': sid, 'nombre': nombre, 'lon': lo, 'lat': la, 'alt_m': int(o.altitud_m), 'miembros': ids, 'profesional': prof,
                   'pct_natural_walker': serie, 'aporte_comunas_2024': top})
    print(f"{nombre:22s} 2014 {serie['2014']:7.3f} %  2024 {serie['2024']:7.3f} %  principal: {top[0]['comuna'] if top else '-'}")

# ---------------------------------------------------------------- celdas hexagonales (Web Mercator, ~3 km)
def merc(lo, la):
    x = np.radians(lo) * 6378137.0
    y = np.log(np.tan(np.pi / 4 + np.radians(la) / 2)) * 6378137.0
    return x, y
def inv(x, y):
    return np.degrees(x / 6378137.0), np.degrees(2 * np.arctan(np.exp(y / 6378137.0)) - np.pi / 2)
S = 3300.0  # radio del hexágono en metros Mercator
x, y = merc(lon, lat)
q = (math.sqrt(3) / 3 * x - 1 / 3 * y) / S
r_ = (2 / 3 * y) / S
# redondeo cúbico
cx_, cz_ = q, r_; cy_ = -cx_ - cz_
rx, ry, rz = np.round(cx_), np.round(cy_), np.round(cz_)
dx, dy, dz = np.abs(rx - cx_), np.abs(ry - cy_), np.abs(rz - cz_)
c1 = (dx > dy) & (dx > dz); c2 = (~c1) & (dy > dz)
rx = np.where(c1, -ry - rz, rx); rz = np.where((~c1) & (~c2), -rx - ry, rz)
key = rx.astype(np.int64) * 1_000_000 + rz.astype(np.int64)
df = pd.DataFrame({'k': key, 'q': rx, 'r': rz, 'com': pcom, 'g': pg})
for j, yv in enumerate(YEARS): df[f'e{yv % 100}'] = pe[:, j]
agg = df.groupby('k').agg({**{f'e{yv % 100}': 'sum' for yv in YEARS}, 'q': 'first', 'r': 'first'})
# comuna dominante y tendencia ponderada por luz 2024
df['w'] = df.e24
dom = df.sort_values('w', ascending=False).drop_duplicates('k').set_index('k')['com']
gw = (df.g * df.w).groupby(df.k).sum() / df.w.groupby(df.k).sum().replace(0, np.nan)
agg['com'] = dom; agg['g'] = gw.fillna(g_nat)
agg = agg[agg.e24 >= 150]  # descarta celdas con menos de ~50 hab-eq en 2024 (ruido de borde)
print('celdas', len(agg))
feats = []
for k, a in agg.iterrows():
    cxm = S * (math.sqrt(3) * a.q + math.sqrt(3) / 2 * a.r); cym = S * 1.5 * a.r
    ring = []
    for i in range(6):
        ang = math.radians(60 * i - 30)
        lo2, la2 = inv(cxm + S * 0.93 * math.cos(ang), cym + S * 0.93 * math.sin(ang))
        ring.append([round(float(lo2), 5), round(float(la2), 5)])
    ring.append(ring[0])
    clo, cla = inv(cxm, cym)
    props = {f'e{yv % 100}': int(round(a[f'e{yv % 100}'])) for yv in YEARS}
    props.update({'cut': cut_of.get(int(a.com), ''), 'g': round(float(a.g), 4), 'x': round(float(clo), 4), 'y': round(float(cla), 4)})
    feats.append({'type': 'Feature', 'properties': props, 'geometry': {'type': 'Polygon', 'coordinates': [ring]}})
(OUT / 'celdas_luz.geojson').write_text(json.dumps({'type': 'FeatureCollection', 'features': feats}, separators=(',', ':')))

# ---------------------------------------------------------------- comunas: luz, crecimiento, social
ind = com.set_index('cut')
nat_cl = pdn[pcom > 0].sum(axis=0)  # luz total de Chile por año (para la cuota)
crow = []
for c, s, g_, rl in rows:
    p = float(ind.loc[c, 'poblacion_censo2024'] or 0)
    geom = ind.loc[c, 'geom']; ce = geom.representative_point()
    crow.append({'cut': c, 'comuna': ind.loc[c, 'comuna'], 'region': ind.loc[c, 'region'], 'pob': int(p),
                 'lon': round(ce.x, 4), 'lat': round(ce.y, 4),
                 'sol': {str(y): int(v) for y, v in zip(YEARS, s)}, 'hab_eq_2024': int(s[-1] * K_HAB),
                 'crec_pct': (round(float(s[-1] / s[0] * 100 - 100), 1) if s[0] > 0 else None),
                 'crec_rel_pct': (round(float((s[-1] / nat_cl[-1]) / (s[0] / nat_cl[0]) * 100 - 100), 1) if s[0] > 0 else None),
                 'tend_pct_anio': round(float(g_ * 100), 2), 'r_tend': round(float(rl), 2)})
cdf = pd.DataFrame(crow).set_index('cut')
cdf['luz_hab'] = [r['sol']['2024'] / r['pob'] * 1000 if r['pob'] > 0 else np.nan for r in crow]

VARS = [
    ('pobreza_ingresos_2024_pct', 'Pobreza por ingresos (%)', 'Casen 2024 SAE (MDSF)'),
    ('pobreza_multidimensional_2024_pct', 'Pobreza multidimensional (%)', 'Casen 2024 SAE (MDSF)'),
    ('ingresos_propios_permanentes_per_capita_2024_mclp', 'Ingresos municipales propios por hab. (M$)', 'SINIM 2024'),
    ('censo_prom_escolaridad18', 'Escolaridad promedio 18+ (años)', 'Censo 2024 (INE)'),
    ('censo_pct_hogares_internet', 'Hogares con internet (%)', 'Censo 2024 (INE)'),
    ('censo_densidad_hab_km2', 'Densidad (hab/km²)', 'Censo 2024 (INE)'),
]
cor = []
lx = np.log10(cdf.luz_hab)
for col, nom, fu in VARS:
    v = pd.to_numeric(ind[col], errors='coerce').reindex(cdf.index)
    m = lx.notna() & np.isfinite(lx) & v.notna()
    if col in ('ingresos_propios_permanentes_per_capita_2024_mclp', 'censo_densidad_hab_km2'):
        m &= v > 0; vv = np.log10(v[m]); tr = 'log10'
    else:
        vv = v[m]; tr = 'lineal'
    pr, pp = stats.pearsonr(lx[m], vv); sr, sp = stats.spearmanr(lx[m], vv)
    cor.append({'var': col, 'nombre': nom, 'fuente': fu, 'n': int(m.sum()), 'transformacion_y': tr,
                'pearson_r_log_luz': round(float(pr), 3), 'p_pearson': float(pp), 'r2': round(float(pr ** 2), 3),
                'spearman_rho': round(float(sr), 3), 'p_spearman': float(sp)})
    cdf[col] = v
# luz ~ población (log-log): elasticidad y residuo = "luz que delata"
m = (cdf.pob > 0) & (cdf.sol.apply(lambda s: s['2024']) > 0)
ls = np.log10(cdf.sol.apply(lambda s: s['2024'])[m].astype(float)); lp = np.log10(cdf.pob[m].astype(float))
fit = stats.linregress(lp, ls)
cdf['resid'] = np.nan
cdf.loc[m, 'resid'] = ls - (fit.intercept + fit.slope * lp)
rv = pd.to_numeric(ind['pobreza_ingresos_2024_pct'], errors='coerce').reindex(cdf.index)
mm = cdf.resid.notna() & rv.notna()
rr_, rp_ = stats.spearmanr(cdf.resid[mm], rv[mm])
urb = (pd.to_numeric(ind['censo_densidad_hab_km2'], errors='coerce').reindex(cdf.index) >= 1000) & np.isfinite(lx) & rv.notna()
ur, up = stats.spearmanr(lx[urb], rv[urb])
luz_pob = {'spearman_luzhab_pobreza_urbanas': round(float(ur), 3), 'p_urbanas': float(up), 'n_urbanas': int(urb.sum()), 'pendiente_log_log': round(float(fit.slope), 3), 'intercepto': round(float(fit.intercept), 3), 'r2': round(float(fit.rvalue ** 2), 3), 'n': int(m.sum()),
           'p': float(fit.pvalue), 'spearman_residuo_vs_pobreza': round(float(rr_), 3), 'p_residuo_pobreza': float(rp_)}
print('luz~pob', luz_pob)
for c in cor: print(c['nombre'], c['n'], 'r', c['pearson_r_log_luz'], 'rho', c['spearman_rho'], 'p', '%.1e' % c['p_spearman'])

out_c = []
for c, r in cdf.iterrows():
    d = {'cut': c, 'comuna': r.comuna, 'region': r.region, 'pob': int(r.pob), 'lon': r.lon, 'lat': r.lat, 'sol': r.sol,
         'hab_eq_2024': int(r.hab_eq_2024), 'crec_pct': r.crec_pct, 'crec_rel_pct': r.crec_rel_pct, 'tend_pct_anio': r.tend_pct_anio, 'r_tend': r.r_tend,
         'luz_hab': None if not np.isfinite(r.luz_hab) else round(float(r.luz_hab), 2),
         'resid': None if not np.isfinite(r.resid) else round(float(r.resid), 3)}
    for col, _, _ in VARS:
        vv = r[col]; d[col] = None if vv is None or not np.isfinite(vv) else round(float(vv), 3)
    out_c.append(d)

def limpio(o):
    if isinstance(o, dict): return {k: limpio(v) for k, v in o.items()}
    if isinstance(o, list): return [limpio(v) for v in o]
    if isinstance(o, float) and not math.isfinite(o): return None
    if isinstance(o, (np.floating,)): return limpio(float(o))
    if isinstance(o, (np.integer,)): return int(o)
    return o

meta = {
    'generado': pd.Timestamp.now().isoformat(timespec='minutes'), 'anios_medidos': YEARS, 'hab_eq_por_dn': K_HAB, 'poblacion_total': P_TOTAL,
    'crec_nacional_pct_2014_2024': round(float(nat[-1] / nat[0] * 100 - 100), 1), 'tend_nacional_pct_anio': round(float(g_nat * 100), 2),
    'dn_min': DN_MIN, 'hex_radio_m_mercator': S, 'pix_saturados_2024': int((pdn[:, -1] >= 63).sum()), 'pix_iluminados': int(len(rr)),
    'walker': {'formula': 'I = 0.01 · P · d^-2.5 (d en km, I fracción sobre el natural a 45° de altura)', 'dmin_km': DMIN, 'dmax_km': 400},
    'calibracion_gan': cal, 'luz_vs_poblacion': luz_pob, 'correlaciones': cor,
}
(OUT / 'sitios.json').write_text(json.dumps(limpio(sitios), ensure_ascii=False, allow_nan=False))
(OUT / 'comunas_luz.json').write_text(json.dumps(limpio(out_c), ensure_ascii=False, allow_nan=False, separators=(',', ':')))
(OUT / 'meta.json').write_text(json.dumps(limpio(meta), ensure_ascii=False, indent=1, allow_nan=False))
for f in OUT.iterdir(): print(f.name, f.stat().st_size // 1024, 'KB')
