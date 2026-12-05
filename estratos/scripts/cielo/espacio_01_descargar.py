"""Descarga crudos de la subcategoria 'espacio' (data/cielo/raw/espacio).
CelesTrak bloquea descargas repetidas (1 por grupo cada 2 h): por eso solo se descarga si el archivo no existe o esta vacio.
Starlink: si CelesTrak devuelve 403 (otro proceso ya lo bajo), se usa el espejo tle.ivanstanojevic.me (TLE de CelesTrak), paginado a <=2 req/s.
uv run --with requests scripts/cielo/espacio_01_descargar.py
"""
import json, sys, time, pathlib, requests
SOLO_STARLINK = "--solo-starlink" in sys.argv
RAW = pathlib.Path(__file__).resolve().parents[2] / "data/cielo/raw/espacio"
RAW.mkdir(parents=True, exist_ok=True)
UA = {"User-Agent": "infra-futuro-hackathon"}

def get(url, out, binary=False):
    p = RAW / out
    if p.exists() and p.stat().st_size > 500:
        print("ya existe", out); return p
    r = requests.get(url, headers=UA, timeout=90)
    print(r.status_code, url, len(r.content))
    if r.ok:
        p.write_bytes(r.content)
    time.sleep(0.6)
    return p

for g in ([] if SOLO_STARLINK else ["starlink", "active", "stations", "visual"]):
    get(f"https://celestrak.org/NORAD/elements/gp.php?GROUP={g}&FORMAT=tle", f"tle_{g}.txt")

# espejo Starlink (reanudable; el espejo responde 508 si se le pide rapido: backoff)
mirror = RAW / "tle_starlink_mirror.json"
members = json.loads(mirror.read_text()) if mirror.exists() else []
if (RAW / "tle_starlink.txt").stat().st_size < 500:
    page, fallos, total = len(members) // 100 + 1, 0, None
    members = members[: (page - 1) * 100]
    while fallos < 15:
        try:
            r = requests.get("https://tle.ivanstanojevic.me/api/tle/", params={"search": "STARLINK", "page-size": 100, "page": page, "sort": "id", "sort-dir": "asc"}, headers=UA, timeout=60)
        except requests.RequestException as e:
            fallos += 1; print("error red", page, e, flush=True); time.sleep(5 * fallos); continue
        if r.status_code != 200:
            fallos += 1; print("fallo pagina", page, r.status_code, flush=True); time.sleep(5 * fallos); continue
        fallos = 0; d = r.json(); members += d["member"]; total = d["totalItems"]
        mirror.write_text(json.dumps(members))
        print("pagina", page, len(members), "/", total, flush=True)
        if len(members) >= total or not d["member"]: break
        page += 1; time.sleep(1.2)

if SOLO_STARLINK: sys.exit(0)
# NOAA SWPC
for url, out in [
    ("https://services.swpc.noaa.gov/products/noaa-planetary-k-index.json", "swpc_kp_7d.json"),
    ("https://services.swpc.noaa.gov/json/planetary_k_index_1m.json", "swpc_kp_1m.json"),
    ("https://services.swpc.noaa.gov/products/kyoto-dst.json", "swpc_dst.json"),
    ("https://services.swpc.noaa.gov/products/alerts.json", "swpc_alerts.json"),
    ("https://services.swpc.noaa.gov/json/ovation_aurora_latest.json", "swpc_ovation.json"),
    ("https://services.swpc.noaa.gov/products/noaa-planetary-k-index-forecast.json", "swpc_kp_forecast.json"),
    ("https://services.swpc.noaa.gov/text/daily-geomagnetic-indices.txt", "swpc_daily_geomag_30d.txt"),
]:
    get(url, out)

# Meteoritos NASA
get("https://data.nasa.gov/resource/gh4g-9sfh.json?$limit=50000", "nasa_meteorite_landings.json")
