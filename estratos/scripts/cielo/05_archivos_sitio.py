"""Archivos públicos de observatorios (ESO, ALMA) y condiciones de sitio (Paranal, APEX).

Descargas (se omiten si el archivo ya existe en data/cielo/raw/archivos):
  - ESO TAP (https://archive.eso.org/tap_obs): cuadros crudos 2025 por telescopio/instrumento.
  - ALMA Science Archive TAP (https://almascience.eso.org/tap): observaciones por categoría científica y observaciones desde 2025.
  - ESO Astronomical Site Monitor: MASS-DIMM Paranal (seeing, tau0) y meteo APEX (PWV), últimos 30 días.
Salidas: data/cielo/sitio_paranal_seeing_diario.parquet, sitio_apex_pwv_diario.parquet, alma_objetivos_2025.parquet,
         web/condiciones_sitio.json, web/alma_objetivos_2025.json, web/eso_actividad_2025.json
Uso: python scripts/cielo/05_archivos_sitio.py
"""
import datetime as dt, json, time, urllib.parse, urllib.request
from pathlib import Path
import pandas as pd

ROOT = Path.home() / "proyectos/infra-futuro/data/cielo"
RAW = ROOT / "raw/archivos"; RAW.mkdir(parents=True, exist_ok=True)
WEB = ROOT / "web"
HOY = dt.date.today()
INI = HOY - dt.timedelta(days=30)


def fetch(url, params, dest, post=False):
    if dest.exists() and dest.stat().st_size > 100:
        return
    data = urllib.parse.urlencode(params).encode()
    req = urllib.request.Request(url if post else url + "?" + data.decode(), data=data if post else None,
                                 headers={"User-Agent": "infra-futuro-hackathon"})
    with urllib.request.urlopen(req, timeout=300) as r:
        dest.write_bytes(r.read())
    time.sleep(1)


def tap(url, q, dest):
    fetch(url, {"REQUEST": "doQuery", "LANG": "ADQL", "FORMAT": "csv", "QUERY": q}, dest)


tap("https://archive.eso.org/tap_obs/sync",
    "SELECT telescope, instrument, count(*) AS n FROM dbo.raw WHERE mjd_obs BETWEEN 60676 AND 61041 GROUP BY telescope, instrument ORDER BY n DESC",
    RAW / "eso_raw_2025_por_instrumento.csv")
tap("https://almascience.eso.org/tap/sync",
    "SELECT scientific_category, count(*) AS n, count(DISTINCT proposal_id) AS proyectos FROM ivoa.obscore GROUP BY scientific_category ORDER BY n DESC",
    RAW / "alma_por_categoria.csv")
tap("https://almascience.eso.org/tap/sync",
    "SELECT proposal_id, target_name, s_ra, s_dec, band_list, scientific_category, obs_release_date, t_min FROM ivoa.obscore WHERE t_min > 60676",
    RAW / "alma_obs_desde_2025.csv")
rng = f"{INI}..{HOY}"
fetch("https://archive.eso.org/wdb/wdb/asm/mass_paranal/query",
      {"wdbo": "csv", "start_date": rng, "tab_fwhm": "on", "tab_tau": "on", "max_rows_returned": 50000}, RAW / "paranal_massdimm_30d.csv")
# APEX: el formulario trunca (~2.700 filas por consulta) -> una consulta por día
apex_parts = []
for k in range(23, 30):  # últimos 7 días (el servicio tarda ~1 min por consulta)
    d0 = INI + dt.timedelta(days=k)
    f = RAW / f"apex_meteo_{d0}.csv"
    try:
        fetch("https://archive.eso.org/wdb/wdb/asm/meteo_apex/query",
              {"wdbo": "csv", "start_date": f"{d0}..{d0 + dt.timedelta(days=1)}", "tab_pwv": "on", "max_rows_returned": 5000}, f)
    except Exception as ex:  # el servicio corta respuestas a veces; seguimos con los días disponibles
        print("APEX", d0, "falló:", ex)
    apex_parts.append(f)

# --- Paranal seeing: mediana por noche (noche = fecha local de inicio; UTC-4 aprox -> restar 12 h) ---
s = pd.read_csv(RAW / "paranal_massdimm_30d.csv", comment="#", skip_blank_lines=True)
s["t"] = pd.to_datetime(s["Date time"], errors="coerce")
s = s.dropna(subset=["t"])
s["noche"] = (s.t - pd.Timedelta(hours=12)).dt.date.astype(str)
seeing = s.groupby("noche").agg(seeing_med_arcsec=('MASS-DIMM Seeing ["]', "median"),
                                tau0_med_ms=("MASS-DIMM Tau0 [s]", lambda x: x.median() * 1000),
                                n=("t", "size")).reset_index()
seeing.to_parquet(ROOT / "sitio_paranal_seeing_diario.parquet", index=False)

a = pd.concat([pd.read_csv(f, comment="#") for f in sorted(RAW.glob("apex_meteo_20*.csv")) if f.stat().st_size > 200]).drop_duplicates("Date time")
a["t"] = pd.to_datetime(a["Date time"], errors="coerce")
a = a.dropna(subset=["t"])
a["dia"] = a.t.dt.date.astype(str)
pwv = a.groupby("dia").agg(pwv_med_mm=("Precipitable Water Vapor [mm]", "median"),
                           temp_med_c=("Temperature [C]", "median"), viento_med_ms=("Wind Speed [m/s]", "median"),
                           n=("t", "size")).reset_index()
pwv.to_parquet(ROOT / "sitio_apex_pwv_diario.parquet", index=False)

cond = {"generado": str(HOY),
        "paranal": {"lat": -24.6275, "lon": -70.4044, "fuente": "ESO ASM MASS-DIMM https://archive.eso.org/wdb/wdb/asm/mass_paranal/form",
                    "seeing_mediana_periodo_arcsec": round(float(s['MASS-DIMM Seeing ["]'].median()), 3),
                    "serie": seeing.round(3).to_dict("records")},
        "apex_chajnantor": {"lat": -23.0058, "lon": -67.7592, "fuente": "ESO ASM APEX meteo https://archive.eso.org/wdb/wdb/asm/meteo_apex/form",
                            "pwv_mediana_periodo_mm": round(float(a["Precipitable Water Vapor [mm]"].median()), 3),
                            "nota": "datos minutales; la consulta puede venir truncada, ver rango de fechas",
                            "rango": [str(a.t.min()), str(a.t.max())],
                            "serie": pwv.round(2).to_dict("records")}}
WEB.mkdir(exist_ok=True)
(WEB / "condiciones_sitio.json").write_text(json.dumps(cond, ensure_ascii=False))

# --- ALMA: objetivos observados desde 2025 (coordenadas celestes) ---
al = pd.read_csv(RAW / "alma_obs_desde_2025.csv")
obj = (al.groupby(["proposal_id", "target_name"]).agg(ra=("s_ra", "first"), dec=("s_dec", "first"), bandas=("band_list", "first"),
                                                     categoria=("scientific_category", "first"),
                                                     liberacion=("obs_release_date", "first"), n_obs=("t_min", "size"),
                                                     mjd=("t_min", "min")).reset_index())
obj["fecha_obs"] = pd.to_datetime("1858-11-17") + pd.to_timedelta(obj.mjd, unit="D")
obj["fecha_obs"] = obj.fecha_obs.dt.date.astype(str)
obj = obj.drop(columns="mjd")
obj.to_parquet(ROOT / "alma_objetivos_2025.parquet", index=False)
(WEB / "alma_objetivos_2025.json").write_text(json.dumps({
    "meta": {"fuente": "ALMA Science Archive TAP ivoa.obscore (t_min > MJD 60676 = 2025-01-01)", "nota": "ra/dec en grados J2000 (cielo)",
             "n": len(obj), "por_categoria_historico": pd.read_csv(RAW / "alma_por_categoria.csv").to_dict("records")},
    "objetivos": obj.round({"ra": 4, "dec": 4}).to_dict("records")}, ensure_ascii=False))

# --- ESO: actividad 2025 por telescopio/instrumento, mapeada a sitio ---
e = pd.read_csv(RAW / "eso_raw_2025_por_instrumento.csv")
def sitio(t):
    t = str(t)
    if t.startswith(("ESO-VLT", "ESO-VST", "ESO-VISTA", "Tel name")) or "VLTI" in t: return "paranal_vlt"
    if t.startswith(("ESO-3P6", "ESO-NTT", "MPI-2.2", "TRAPPIST", "DK", "ESO-1M", "BlackGEM")): return "la_silla"
    if "SPECULOOS" in t: return "paranal_vlt"
    if t.startswith("APEX"): return "apex"
    return "otro"
e["observatorio_id"] = e.telescope.map(sitio)
(WEB / "eso_actividad_2025.json").write_text(json.dumps({
    "meta": {"fuente": "ESO Science Archive TAP dbo.raw, cuadros crudos con mjd_obs en 2025", "total_cuadros": int(e.n.sum())},
    "por_sitio": e.groupby("observatorio_id").n.sum().to_dict(),
    "por_instrumento": e.fillna("").to_dict("records")}, ensure_ascii=False))
print("seeing noches", len(seeing), "mediana", cond["paranal"]["seeing_mediana_periodo_arcsec"], "| PWV", cond["apex_chajnantor"]["pwv_mediana_periodo_mm"],
      cond["apex_chajnantor"]["rango"], "| ALMA objetivos", len(obj), "| ESO cuadros 2025", int(e.n.sum()), e.groupby("observatorio_id").n.sum().to_dict())
