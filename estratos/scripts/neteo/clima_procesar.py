"""Normales DMC Quinta Normal (RE3006 crudo) + ET0 Hargreaves derivada + respaldo NASA POWER -> data/neteo/clima/normales.json, idf_santiago.json
Uso: uv run python -I scripts/neteo/clima_procesar.py"""
import re, html, json, math, pathlib, datetime
C = pathlib.Path("data/neteo/clima"); raw = C / "raw"
t = open(raw / "dmc_RE3006_normales_330020.html", encoding="utf-8").read()
t = re.sub(r"<script.*?</script>|<style.*?</style>", "", t, flags=re.S)
t = re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", " ", t)))
MES = ["Enero","Febrero","Marzo","Abril","Mayo","Junio","Julio","Agosto","Septiembre","Octubre","Noviembre","Diciembre"]
sec = t[t.find("Normales Mensuales Definidas"):t.find("Normales Anuales Definidas")]
def serie(var, periodo="5° Normal 1991 - 2020"):
    i = sec.find(var); assert i >= 0, var
    j = sec.find(periodo, i); blk = sec[j:j+400]
    vals = [float(re.search(m + r" (-?[\d.]+)", blk).group(1)) for m in MES]
    return vals
tmed = serie("NORMAL TEMPERATURA MEDIA"); tmin = serie("NORMAL TEMPERATURA MÍNIMA MEDIA"); tmax = serie("NORMAL TEMPERATURA MÁXIMA MEDIA")
pp = serie("NORMAL PRECIPITACIÓN en mm"); sol = serie("NORMAL HORAS DE SOL")
# ET0 Hargreaves-Samani (FAO-56 ec. 52), Ra extraterrestre (FAO-56 ec. 21) a lat -33.45, día medio del mes
lat = math.radians(-33.45); DIAS=[31,28,31,30,31,30,31,31,30,31,30,31]; JMED=[17,47,75,105,135,162,198,228,258,288,318,344]
et0 = []
for k in range(12):
    J = JMED[k]; dr = 1 + 0.033*math.cos(2*math.pi*J/365); d = 0.409*math.sin(2*math.pi*J/365 - 1.39)
    ws = math.acos(-math.tan(lat)*math.tan(d))
    Ra = 24*60/math.pi*0.082*dr*(ws*math.sin(lat)*math.sin(d) + math.cos(lat)*math.cos(d)*math.sin(ws))  # MJ/m2/d
    e = 0.0023*(tmed[k]+17.8)*math.sqrt(tmax[k]-tmin[k])*0.408*Ra
    et0.append(round(e*DIAS[k],1))
nasa = json.load(open(pathlib.Path("data/neteo/solar/raw/nasa_power_climatology.json")))["properties"]["parameter"]
NK=["JAN","FEB","MAR","APR","MAY","JUN","JUL","AUG","SEP","OCT","NOV","DEC"]
URL = "https://climatologia.meteochile.gob.cl/application/requerimiento/producto/RE3006 (formulario, código 330020)"
mens = [{"mes": k+1, "precip_mm": pp[k], "t_media_c": tmed[k], "t_max_media_c": tmax[k], "t_min_media_c": tmin[k],
         "horas_sol_mes_h": sol[k], "et0_hargreaves_mm": et0[k], "deficit_hidrico_mm": round(et0[k]-pp[k],1),
         "nasa_power_precip_mm": round(nasa["PRECTOTCORR"][NK[k]]*DIAS[k],1), "nasa_power_t2m_c": nasa["T2M"][NK[k]]} for k in range(12)]
out = {"estacion": {"nombre": "Quinta Normal, Santiago", "codigo_nacional": "330020", "operador": "Dirección Meteorológica de Chile (DMC)", "lat": -33.445, "lon": -70.683, "nota_coord": "coordenadas aproximadas de la estación (Av. Portales 3450, Estación Central); verificar en ficha DMC"},
  "periodo": "Normal climatológica 1991-2020 (5ª normal DMC)",
  "anual": {"precip_mm": 286.3, "precip_mm_suma_mensual": round(sum(pp),1), "t_media_c": round(sum(tmed)/12,1), "et0_hargreaves_mm": round(sum(et0),0),
            "precip_mm_normal_1981_2010": 341.8, "precip_mm_normal_1931_1960": 330.2, "precip_mm_normal_1961_1990": 312.5},
  "mensual": mens,
  "fuentes": {
    "precip_mm,t_media_c,t_max_media_c,t_min_media_c,horas_sol_mes_h": {"fuente": "DMC, Servicios Climáticos, producto RE3006 'Datos Normales y Promedios Históricos'", "url": URL, "licencia": "acceso y uso público, citar a la DMC", "descargado": datetime.date.today().isoformat()},
    "et0_hargreaves_mm": {"fuente": "Cálculo propio: Hargreaves-Samani (FAO-56, Allen et al. 1998, ec. 52) con Tmax/Tmin/Tmedia normales DMC y Ra a lat -33,45", "url": "https://www.fao.org/4/x0490e/x0490e00.htm", "calidad": "estimación; Hargreaves suele sobreestimar ET0 en clima semiárido con viento bajo; para diseño de riego preferir ET0 Penman-Monteith de estaciones agrometeorológicas INIA/DMC (agrometeorologia.cl)"},
    "nasa_power_*": {"fuente": "NASA POWER climatology", "url": "https://power.larc.nasa.gov/api/temporal/climatology/point?latitude=-33.45&longitude=-70.66", "calidad": "respaldo; celda gruesa con elevación 1154 m"}},
  "notas": ["Suma de normales mensuales = %.1f mm; total anual normal DMC 1991-2020 = 286,3 mm." % sum(pp),
            "Las normales 1981-2010 y 1961-1990 están en el HTML crudo para análisis de tendencia (megasequía)."]}
json.dump(out, open(C / "normales.json", "w"), ensure_ascii=False, indent=1)
for m in mens: print(m)
print(out["anual"])
