"""Procesa respuestas crudas PVGIS 5.2 + NASA POWER (data/neteo/solar/raw) -> solar_santiago.json, web/solar_mensual.json, tmy_santiago.csv.
Uso: uv run python -I scripts/neteo/solar_procesar.py"""
import json, csv, pathlib, datetime
R = pathlib.Path("data/neteo/solar"); raw = R / "raw"
M = ["ene","feb","mar","abr","may","jun","jul","ago","sep","oct","nov","dic"]
DIAS = [31,28,31,30,31,30,31,31,30,31,30,31]
tmy = json.load(open(raw / "pvgis_tmy.json"))
rows = tmy["outputs"]["tmy_hourly"]
with open(R / "tmy_santiago.csv", "w", newline="") as f:
    w = csv.writer(f); w.writerow(["time_utc","ghi_wm2","dni_wm2","dhi_wm2","t2m_c","rh_pct","ws10m_ms"])
    for r in rows: w.writerow([r["time(UTC)"], r["G(h)"], r["Gb(n)"], r["Gd(h)"], r["T2m"], r["RH"], r["WS10m"]])
# resumen mensual del TMY (kWh/m2/mes) y temperatura media
agg = {m: {"ghi":0.0,"dni":0.0,"dhi":0.0,"t":[]} for m in range(12)}
for r in rows:
    m = int(r["time(UTC)"][4:6]) - 1
    agg[m]["ghi"] += r["G(h)"]/1000; agg[m]["dni"] += r["Gb(n)"]/1000; agg[m]["dhi"] += r["Gd(h)"]/1000; agg[m]["t"].append(r["T2m"])
mr = json.load(open(raw / "pvgis_mrcalc.json"))["outputs"]["monthly"]
nasa = json.load(open(raw / "nasa_power_climatology.json"))["properties"]["parameter"]
NK = ["JAN","FEB","MAR","APR","MAY","JUN","JUL","AUG","SEP","OCT","NOV","DEC"]
mensual = []
for i in range(12):
    lt = [x for x in mr if x["month"] == i+1]
    mensual.append({
        "mes": i+1, "mes_nombre": M[i],
        "tmy_ghi_kwh_m2": round(agg[i]["ghi"],1), "tmy_dni_kwh_m2": round(agg[i]["dni"],1), "tmy_dhi_kwh_m2": round(agg[i]["dhi"],1),
        "tmy_t2m_media_c": round(sum(agg[i]["t"])/len(agg[i]["t"]),1),
        "pvgis_2005_2020_ghi_kwh_m2": round(sum(x["H(h)_m"] for x in lt)/len(lt),1),
        "pvgis_2005_2020_inclinado_opt31N_kwh_m2": round(sum(x["H(i_opt)_m"] for x in lt)/len(lt),1),
        "pvgis_2005_2020_dni_kwh_m2": round(sum(x["Hb(n)_m"] for x in lt)/len(lt),1),
        "pvgis_2005_2020_t2m_c": round(sum(x["T2m"] for x in lt)/len(lt),1),
        "nasa_power_ghi_kwh_m2_dia": nasa["ALLSKY_SFC_SW_DWN"][NK[i]],
        "nasa_power_ghi_kwh_m2_mes": round(nasa["ALLSKY_SFC_SW_DWN"][NK[i]]*DIAS[i],1),
        "nasa_power_t2m_c": nasa["T2M"][NK[i]],
    })
orient = {}
for f in sorted(raw.glob("pvgis_pvcalc_*.json")):
    d = json.load(open(f)); fx = d["outputs"]["totals"]["fixed"]
    key = f.stem.replace("pvgis_pvcalc_","")
    orient[key] = {"inclinacion_deg": d["inputs"]["mounting_system"]["fixed"]["slope"]["value"],
                   "azimut_pvgis_deg": d["inputs"]["mounting_system"]["fixed"]["azimuth"]["value"],
                   "kwh_kwp_anio": fx["E_y"], "irradiacion_plano_kwh_m2_anio": fx["H(i)_y"],
                   "perdidas_totales_pct": fx["l_total"], "kwh_kwp_mensual": [x["E_m"] for x in d["outputs"]["monthly"]["fixed"]]}
out = {
  "ubicacion": {"lat": -33.45, "lon": -70.66, "nombre": "Santiago centro", "elevacion_pvgis_m": tmy["inputs"]["location"]["elevation"]},
  "fuentes": {
    "pvgis": {"nombre": "PVGIS 5.2 (JRC, Comisión Europea), base PVGIS-ERA5 2005-2020", "url": "https://re.jrc.ec.europa.eu/api/v5_2/", "licencia": "uso libre con cita (JRC/CE)"},
    "nasa_power": {"nombre": "NASA POWER climatology (CERES/MERRA-2), comunidad RE", "url": "https://power.larc.nasa.gov/api/temporal/climatology/point", "licencia": "dominio público NASA, citar"},
    "explorador_solar": {"nombre": "Explorador Solar Ministerio de Energía", "url": "https://solar.minenergia.cl/", "estado": "no usado: app web sin API pública documentada; no se scrapeó"}},
  "supuestos_pv": "PVcalc: 1 kWp cristalino, pérdidas sistema 14 %, montaje libre (free), horizonte DEM. Azimut PVGIS: 0=sur, 180=norte, -90=este, 90=oeste. 'plano_0' = horizontal (techo plano sin inclinación).",
  "resumen_anual": {"tmy_ghi_kwh_m2_anio": round(sum(agg[i]["ghi"] for i in range(12)),0),
                     "tmy_dni_kwh_m2_anio": round(sum(agg[i]["dni"] for i in range(12)),0),
                     "nasa_power_ghi_kwh_m2_dia_anual": nasa["ALLSKY_SFC_SW_DWN"]["ANN"],
                     "pvgis_inclinacion_optima_deg": 31},
  "pv_kwh_kwp_por_orientacion": orient,
  "mensual": mensual,
  "notas_calidad": ["ERA5 (reanálisis ~30 km) tiende a sobreestimar levemente GHI en zonas con nubosidad baja costera; para diseño fino usar Explorador Solar (CR2/U. de Chile, satelital ~90 m).",
                    "NASA POWER usa celda 0,5°x0,625° con elevación media 1154 m (incluye precordillera): temperaturas de NASA más bajas que Quinta Normal; usar DMC para temperatura.",
                    "El TMY de PVGIS mezcla meses de distintos años 2005-2020 (months_selected en raw)."],
  "generado": datetime.date.today().isoformat()}
json.dump(out, open(R / "solar_santiago.json","w"), ensure_ascii=False, indent=1)
web = {"fuente": "PVGIS 5.2 ERA5 TMY + PVcalc", "unidades": {"ghi":"kWh/m2/mes","t":"°C","pv":"kWh/kWp/año"},
       "meses": [{"m": x["mes_nombre"], "ghi": x["tmy_ghi_kwh_m2"], "dni": x["tmy_dni_kwh_m2"], "t": x["tmy_t2m_media_c"]} for x in mensual],
       "pv": {k: v["kwh_kwp_anio"] for k, v in orient.items()}}
json.dump(web, open(R / "web/solar_mensual.json","w"), ensure_ascii=False, separators=(",",":"))
print(json.dumps(out["resumen_anual"]), {k: v["kwh_kwp_anio"] for k,v in orient.items()})
for x in mensual: print(x["mes_nombre"], x["tmy_ghi_kwh_m2"], x["pvgis_2005_2020_ghi_kwh_m2"], x["nasa_power_ghi_kwh_m2_mes"], x["tmy_t2m_media_c"])
