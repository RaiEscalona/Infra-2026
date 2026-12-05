"""Satelites sobre el cielo de Chile: Starlink por hora sobre 5 sitios (incluido Cerro Pachon / Rubin), pasos de la ISS,
snapshot de posiciones sub-satelitales de Starlink.
TLE: CelesTrak (stations, visual) y Starlink desde CelesTrak si existe tle_starlink.txt; si no, espejo tle.ivanstanojevic.me.
Propagacion SGP4 vectorizada (sgp4.SatrecArray), TEME->ECEF por rotacion GMST (sin movimiento polar: error << 1 grado en elevacion).
uv run --with skyfield,sgp4,numpy,pandas,geopandas,pyarrow,shapely scripts/cielo/espacio_02_satelites.py
"""
import json, pathlib, datetime as dt
import numpy as np, pandas as pd, geopandas as gpd
from sgp4.api import Satrec, SatrecArray, jday
from skyfield.api import Loader, wgs84, EarthSatellite

ROOT = pathlib.Path(__file__).resolve().parents[2]
RAW = ROOT / "data/cielo/raw/espacio"; OUT = ROOT / "data/cielo/espacio"; WEB = ROOT / "data/cielo/web"
SITIOS = {  # nombre: (lat, lon, altura m)
    "Santiago": (-33.4489, -70.6693, 570), "La Serena": (-29.9027, -71.2519, 30),
    "Antofagasta": (-23.6509, -70.3975, 40), "San Pedro de Atacama": (-22.9087, -68.1997, 2408),
    "Cerro Pachon (Rubin)": (-30.2444, -70.7494, 2663),
}
ELEV_MIN = 30.0
T0 = dt.datetime.now(dt.timezone.utc).replace(second=0, microsecond=0)
PASO_MIN = 2; N_T = 24 * 60 // PASO_MIN
TZ_CL = dt.timezone(dt.timedelta(hours=-3))  # horario de verano de Chile continental (dic)

def leer_tle_txt(p):
    L = [l.rstrip() for l in open(p) if l.strip()]
    return [(L[i].strip(), L[i + 1], L[i + 2]) for i in range(0, len(L) - 2, 3) if L[i + 1].startswith("1 ")]

p_cel = RAW / "tle_starlink.txt"
if p_cel.exists() and p_cel.stat().st_size > 1000:
    starlink = leer_tle_txt(p_cel); fuente_sl = "CelesTrak GP GROUP=starlink"
else:
    mm = json.loads((RAW / "tle_starlink_mirror.json").read_text())
    lim = T0 - dt.timedelta(days=10)
    starlink = [(m["name"], m["line1"], m["line2"]) for m in mm
                if m["name"].upper().startswith("STARLINK") and dt.datetime.fromisoformat(m["date"]) > lim]
    fuente_sl = f"espejo tle.ivanstanojevic.me (TLE CelesTrak), epoca < 10 dias; {len(mm)} registros descargados de un total declarado por el espejo"
starlink = list({l1[2:7]: (n, l1, l2) for n, l1, l2 in starlink}.values())
print(len(starlink), "Starlink |", fuente_sl)

# ---------- tiempos ----------
load = Loader(str(RAW))  # de421.bsp en raw (bajado con curl por red lenta)
ts = load.timescale()
fechas = [T0 + dt.timedelta(minutes=PASO_MIN * k) for k in range(N_T)]
jd = np.empty(N_T); fr = np.empty(N_T)
for k, f in enumerate(fechas):
    jd[k], fr[k] = jday(f.year, f.month, f.day, f.hour, f.minute, f.second)
t_sky = ts.from_datetimes(fechas)
gmst = t_sky.gmst * np.pi / 12.0  # rad
cg, sg = np.cos(gmst), np.sin(gmst)
HORA = np.array([f.replace(minute=0).strftime("%Y-%m-%dT%H:%MZ") for f in fechas])

def teme_a_ecef(r):  # r: (..., T, 3) km
    x = cg * r[..., 0] + sg * r[..., 1]; y = -sg * r[..., 0] + cg * r[..., 1]
    return np.stack([x, y, r[..., 2]], -1)

# sol: direccion en ECEF y altura del sol en cada sitio
eph = load("de421.bsp")
earth, sun = eph["earth"], eph["sun"]
sun_gcrs = earth.at(t_sky).observe(sun).position.km.T  # (T,3) ~TEME para sombra
sun_dir = sun_gcrs / np.linalg.norm(sun_gcrs, axis=1)[:, None]

sitios = {}
for n, (la, lo, h) in SITIOS.items():
    gp = wgs84.latlon(la, lo, h)
    ecef = gp.itrs_xyz.km
    up = np.array([np.cos(np.radians(la)) * np.cos(np.radians(lo)), np.cos(np.radians(la)) * np.sin(np.radians(lo)), np.sin(np.radians(la))])
    sun_alt = (earth + gp).at(t_sky).observe(sun).apparent().altaz()[0].degrees
    sitios[n] = dict(ecef=ecef, up=up, sun_alt=sun_alt, n30=np.zeros(N_T, int), n30_luz=np.zeros(N_T, int), n0=np.zeros(N_T, int), distintos_h={})

# ---------- Starlink: conteo por instante ----------
sats = [Satrec.twoline2rv(l1, l2) for _, l1, l2 in starlink]
RE = 6378.137
for i0 in range(0, len(sats), 1000):
    arr = SatrecArray(sats[i0:i0 + 1000])
    e, r, v = arr.sgp4(jd, fr)  # (S,T,3) TEME
    ok = e == 0
    # iluminado: fuera de sombra cilindrica de la Tierra
    proj = np.einsum("stk,tk->st", r, sun_dir)
    perp = np.linalg.norm(r - proj[..., None] * sun_dir[None], axis=-1)
    luz = (proj > 0) | (perp > RE)
    x = teme_a_ecef(r)
    for s in sitios.values():
        d = x - s["ecef"]; el = np.degrees(np.arcsin(np.einsum("stk,k->st", d, s["up"]) / np.linalg.norm(d, axis=-1)))
        s["n30"] += ((el > ELEV_MIN) & ok).sum(0); s["n0"] += ((el > 0) & ok).sum(0)
        s["n30_luz"] += ((el > ELEV_MIN) & ok & luz).sum(0)
        m30 = (el > ELEV_MIN) & ok
        for hh in np.unique(HORA):  # satelites distintos que cruzan >30 grados en cada hora
            s["distintos_h"][hh] = s["distintos_h"].get(hh, 0) + int(m30[:, HORA == hh].any(1).sum())

filas = []
for n, s in sitios.items():
    for k, f in enumerate(fechas):
        filas.append(dict(sitio=n, lat=SITIOS[n][0], lon=SITIOS[n][1], t_utc=f, n_sobre_30=int(s["n30"][k]), n_sobre_horizonte=int(s["n0"][k]),
                          n_sobre_30_iluminados=int(s["n30_luz"][k]), sol_alt_deg=round(float(s["sun_alt"][k]), 2)))
df = pd.DataFrame(filas)
df["noche_astronomica"] = df.sol_alt_deg < -18
# satelite iluminado sobre 30 grados con cielo oscuro = rastro potencial en imagen astronomica
df["n_rastros_potenciales"] = np.where(df.noche_astronomica, df.n_sobre_30_iluminados, 0)
df["hora_utc"] = df.t_utc.dt.floor("h")
h = df.groupby(["sitio", "lat", "lon", "hora_utc"]).agg(
    starlink_sobre_30_prom=("n_sobre_30", "mean"), starlink_sobre_30_max=("n_sobre_30", "max"),
    starlink_sobre_horizonte_prom=("n_sobre_horizonte", "mean"),
    starlink_iluminados_sobre_30_prom=("n_sobre_30_iluminados", "mean"),
    min_noche_astronomica=("noche_astronomica", lambda x: int(x.sum() * PASO_MIN)),
    rastros_potenciales_prom=("n_rastros_potenciales", "mean"), sol_alt_deg_prom=("sol_alt_deg", "mean")).reset_index()
h[h.select_dtypes("number").columns] = h.select_dtypes("number").round(2)
h["starlink_distintos_sobre_30_en_la_hora"] = [sitios[r.sitio]["distintos_h"][r.hora_utc.strftime("%Y-%m-%dT%H:%MZ")] for r in h.itertuples()]
h["hora_local_cl"] = h.hora_utc.dt.tz_convert(TZ_CL).dt.strftime("%Y-%m-%d %H:%M")
h["hora_utc"] = h.hora_utc.dt.strftime("%Y-%m-%dT%H:%MZ")
h.to_parquet(OUT / "starlink_por_hora_sitios.parquet"); h.to_csv(OUT / "starlink_por_hora_sitios.csv", index=False)
df.assign(t_utc=df.t_utc.dt.strftime("%Y-%m-%dT%H:%MZ"), hora_utc=df.hora_utc.dt.strftime("%Y-%m-%dT%H:%MZ")).to_parquet(OUT / "starlink_por_minuto_sitios.parquet")
res = df.groupby("sitio").agg(prom_sobre_30=("n_sobre_30", "mean"), max_sobre_30=("n_sobre_30", "max"), prom_horizonte=("n_sobre_horizonte", "mean")).round(1)
res_noche = df[df.noche_astronomica].groupby("sitio").agg(prom_iluminados_sobre_30_noche_astro=("n_sobre_30_iluminados", "mean"),
                                                          minutos_noche_astro=("n_sobre_30", lambda x: len(x) * PASO_MIN)).round(1)
res = res.join(res_noche).join(h[h.min_noche_astronomica >= 0].groupby("sitio").agg(distintos_por_hora_prom=("starlink_distintos_sobre_30_en_la_hora", "mean")).round(1)); print(res.to_string())

# ---------- ISS: pasos 24 h ----------
st = leer_tle_txt(RAW / "tle_stations.txt")
iss_t = [x for x in st if x[0].startswith("ISS (ZARYA)")][0]
iss = EarthSatellite(iss_t[1], iss_t[2], iss_t[0], ts)
t1 = ts.from_datetime(T0 + dt.timedelta(hours=24)); t0 = ts.from_datetime(T0)
pasos = []
for n, (la, lo, hm) in SITIOS.items():
    gp = wgs84.latlon(la, lo, hm)
    tt, ev = iss.find_events(gp, t0, t1, altitude_degrees=10.0)
    cur = {}
    for ti, e in zip(tt, ev):
        if e == 0: cur = {"sitio": n, "inicio_utc": ti.utc_iso()}
        elif e == 1 and cur:
            alt = (iss - gp).at(ti).altaz()[0].degrees
            sol = (earth + gp).at(ti).observe(sun).apparent().altaz()[0].degrees
            cur.update(culmina_utc=ti.utc_iso(), elev_max_deg=round(alt, 1), iluminada=bool(iss.at(ti).is_sunlit(eph)), sol_alt_deg=round(sol, 1))
        elif e == 2 and "culmina_utc" in cur:
            cur["fin_utc"] = ti.utc_iso(); cur["visible_a_simple_vista"] = cur["iluminada"] and cur["sol_alt_deg"] < -6
            pasos.append(cur); cur = {}
pi = pd.DataFrame(pasos); pi.to_csv(OUT / "iss_pasos_24h.csv", index=False)
print(pi.to_string())

# ---------- snapshot sub-satelital ----------
jd0, fr0 = jday(T0.year, T0.month, T0.day, T0.hour, T0.minute, 0)
arr = SatrecArray(sats); e, r, v = arr.sgp4(np.array([jd0]), np.array([fr0]))
g0 = ts.from_datetime(T0).gmst * np.pi / 12
r = r[:, 0, :]; x = np.cos(g0) * r[:, 0] + np.sin(g0) * r[:, 1]; y = -np.sin(g0) * r[:, 0] + np.cos(g0) * r[:, 1]; z = r[:, 2]
lon = np.degrees(np.arctan2(y, x)); rr = np.linalg.norm(r, axis=1)
lat = np.degrees(np.arcsin(z / rr))  # geocentrica (dif. < 0.2 grados con geodesica)
alt = rr - RE
snap = gpd.GeoDataFrame({"nombre": [s[0] for s in starlink], "norad": [int(s[1][2:7]) for s in starlink],
                         "lat": lat.round(3), "lon": lon.round(3), "alt_km": alt.round(1), "t_utc": T0.strftime("%Y-%m-%dT%H:%MZ")},
                        geometry=gpd.points_from_xy(lon, lat), crs="EPSG:4326")[(e[:, 0] == 0)]
com = gpd.read_file(ROOT / "data/ambiente/raw/dpa/fcortes_comunas.geojson").to_crs("EPSG:4326")
com["geometry"] = com.geometry.make_valid()
dentro = gpd.sjoin(snap[["geometry"]], com[["geometry"]], how="inner", predicate="within").index.unique()
snap["sobre_chile"] = snap.index.isin(dentro)
# visibles (>0 y >30 grados) desde algun punto: Santiago y Pachon
for n in ["Santiago", "Cerro Pachon (Rubin)"]:
    s = sitios[n]; d = np.stack([x, y, z], 1) - s["ecef"]
    el = np.degrees(np.arcsin(d @ s["up"] / np.linalg.norm(d, axis=1)))[(e[:, 0] == 0)]
    snap[f"elev_{'stgo' if n == 'Santiago' else 'pachon'}_deg"] = el.round(1)
snap.to_parquet(OUT / "starlink_snapshot.parquet")
snap.to_file(WEB / "espacio_starlink_snapshot.geojson", driver="GeoJSON")
# bbox amplio del cielo chileno (lo que se ve desde Chile llega ~ +-20 grados del territorio a 550 km con elev 0)
resumen = {"t_utc": T0.isoformat(), "fuente_tle_starlink": fuente_sl, "n_starlink": int(len(snap)),
           "sobre_territorio_chile": int(snap.sobre_chile.sum()),
           "sobre_horizonte_pachon": int((snap.elev_pachon_deg > 0).sum()), "sobre_30_pachon": int((snap.elev_pachon_deg > 30).sum()),
           "sobre_horizonte_stgo": int((snap.elev_stgo_deg > 0).sum()), "sobre_30_stgo": int((snap.elev_stgo_deg > 30).sum()),
           "resumen_24h": json.loads(res.reset_index().to_json(orient="records")),
           "iss_pasos_visibles": int(pi.get("visible_a_simple_vista", pd.Series(dtype=bool)).sum())}
json.dump(resumen, open(OUT / "satelites_resumen.json", "w"), indent=1, ensure_ascii=False)
# web: conteo horario por sitio + ISS
json.dump({"generado_utc": T0.isoformat(), "fuente": fuente_sl, "elev_min_deg": ELEV_MIN, "por_hora": json.loads(h.to_json(orient="records")),
           "iss_pasos": json.loads(pi.to_json(orient="records")), "resumen": resumen}, open(WEB / "espacio_satelites_cielo_chile.json", "w"), ensure_ascii=False)
print(json.dumps({k: v for k, v in resumen.items() if k != "resumen_24h"}, indent=1))
