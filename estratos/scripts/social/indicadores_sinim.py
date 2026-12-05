"""SINIM (SUBDERE) indicadores municipales 2024, exportación oficial de datos.sinim.gov.cl.

uv run --with duckdb,pandas,pyarrow,openpyxl,xlrd scripts/social/indicadores_sinim.py
"""
import sys, pathlib, time, urllib.request, http.cookiejar
import xml.etree.ElementTree as ET
sys.path.insert(0, str(pathlib.Path(__file__).parent))
import pandas as pd
from indicadores_comun import RAW, UA, attach_cut, save, ref

ANIO, PERIODO = 2024, 25  # periodo 25 = Año 2024 en el selector de SINIM
# id_dato SINIM -> (nombre columna, código SINIM)
VARS = {
    1110: ("ingresos_municipales_total_2024_mclp", "IADM01"),
    1093: ("gastos_municipales_total_2024_mclp", "IADM11"),
    1092: ("disponibilidad_presupuestaria_por_hab_2024_mclp", "IADM10"),
    1262: ("ingresos_propios_permanentes_per_capita_2024_mclp", "IADM74"),
    1272: ("dependencia_fcm_sobre_ingresos_propios_2024_pct", "IADM75"),
    1087: ("participacion_fcm_ingreso_total_2024_pct", "IADM03"),
    1086: ("participacion_ipp_ingreso_total_2024_pct", "IADM02"),
    4239: ("participacion_programas_sociales_gasto_2024_pct", "IADM132"),
    4010: ("predios_exentos_2024_pct", "ITER21"),
    4038: ("parques_urbanos_2024_n", "MPQC"),
    4039: ("superficie_parques_urbanos_2024_m2", "MMPQC"),
    4037: ("superficie_plazas_2024_m2", "MMPZC"),
}
URL = ("https://datos.sinim.gov.cl/datos_municipales/obtener_datos_municipales.php?"
       "area[]=1,4&subarea[]=21,22,191,172,376,300&variables[]=" + ",".join(map(str, VARS)) +
       f"&periodos[]={PERIODO}&regiones[]=T&municipios[]=T&corrmon=0")
RAWF = RAW / f"sinim_{ANIO}.xls"

if not RAWF.exists():
    cj = http.cookiejar.CookieJar()
    op = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(cj))
    op.addheaders = list(UA.items()) + [("Referer", "https://datos.sinim.gov.cl/datos_municipales.php")]
    op.open("https://datos.sinim.gov.cl/datos_municipales.php", timeout=60).read(); time.sleep(1)
    RAWF.write_bytes(op.open(URL, timeout=120).read())

NS = {"ss": "urn:schemas-microsoft-com:office:spreadsheet"}
root = ET.fromstring(RAWF.read_bytes().strip())
rows = []
for r in root.iter("{urn:schemas-microsoft-com:office:spreadsheet}Row"):
    rows.append([(c.find("ss:Data", NS).text if c.find("ss:Data", NS) is not None else None)
                 for c in r.findall("ss:Cell", NS)])
hdr, years = rows[1], rows[2]
code2col = {code: col for col, code in VARS.values()}
names = ["codigo", "municipio"]
for h, y in zip(hdr[2:], years[2:]):
    assert str(y) == str(ANIO), (h, y)
    names.append(code2col[h.split()[0]])
d = pd.DataFrame([r for r in rows[3:] if r and r[0] and r[0].isdigit()], columns=names)
for c in names[2:]:
    d[c] = pd.to_numeric(d[c], errors="coerce")  # "No Aplica" / vacío -> NaN
d = attach_cut(d, "codigo", "municipio", "sinim")
# derivado: m2 de áreas verdes (parques + plazas SINIM) por habitante del Censo 2024
pop = ref().set_index("cut")["poblacion_censo2024"]
av = d["superficie_parques_urbanos_2024_m2"].fillna(0) + d["superficie_plazas_2024_m2"].fillna(0)
av[d["superficie_parques_urbanos_2024_m2"].isna() & d["superficie_plazas_2024_m2"].isna()] = float("nan")
d["m2_areas_verdes_por_hab_2024"] = av / d["cut"].map(pop)
# >1000 m2/hab son errores de unidad en el reporte municipal (p.ej. Quilicura 808 km2 de plazas): se marcan y se anulan
d["areas_verdes_dato_sospechoso"] = d["m2_areas_verdes_por_hab_2024"] > 1000
d.loc[d["areas_verdes_dato_sospechoso"], "m2_areas_verdes_por_hab_2024"] = float("nan")
save(d.drop(columns=["codigo", "municipio"]), "sinim")
