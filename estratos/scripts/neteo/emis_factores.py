"""Arma data/neteo/emisiones/factores.json con valores transcritos de los crudos (raw/) y fuentes citadas.
Uso: uv run python -I scripts/neteo/emis_factores.py"""
import json, pathlib, datetime
E = pathlib.Path("data/neteo/emisiones")
COCH = "https://www.cochilco.cl/web/download/991/2025/15305/emisiones-de-gases-de-efecto-invernadero-asociadas-a-la-mineria-del-cobre-al-ano-2024.pdf"
CDT = "https://www.energia.gob.cl/sites/default/files/documentos/resumen_ejecutivo_caracterizacion_residencial_2018.pdf"
SISS = "https://research.csiro.au/gestionrapel/wp-content/uploads/sites/79/2016/11/SISS-da-a-conocer-nivel-de-consumo-de-agua-potable-en-el-pa%C3%ADs-2009.pdf"
IPCC = "https://www.ipcc-nggip.iges.or.jp/public/2006gl/pdf/2_Volume2/V2_2_Ch2_Stationary_Combustion.pdf"
def f(valor, unidad, anio, fuente, url, calidad, **kw): return dict(valor=valor, unidad=unidad, anio=anio, fuente=fuente, url=url, nota_calidad=calidad, **kw)
sen_hist = {2018: 0.4187, 2019: 0.4056, 2020: 0.3834, 2021: 0.3907, 2022: 0.3006, 2023: 0.2421, 2024: 0.2017}
GWP = {"CH4": 28, "N2O": 265}  # IPCC AR5 100 años (convención inventario Chile/UNFCCC)
def comb(co2, ch4, n2o):  # kg/TJ -> kgCO2e/kWh (1 TJ = 277777.8 kWh)
    return round((co2 + ch4*GWP["CH4"] + n2o*GWP["N2O"]) / 277777.8, 4)
F = {
 "electricidad_sen_2024": f(0.2017, "tCO2e/MWh", 2024, "Cochilco (2025), Emisiones de GEI asociadas a la minería del cobre al año 2024, Tabla 1 (factor SEN, basado en Energía Abierta/CNE)", COCH,
     "alta: valor oficial reportado por organismo público; es factor promedio de generación (location-based), no marginal. Tendencia fuerte a la baja: para proyecciones 2030+ usar escenarios PELP.", raw="raw/cochilco_emisiones_gei_mineria_cobre_2024.pdf"),
 "electricidad_sen_historico": f(sen_hist, "tCO2e/MWh", "2018-2024", "Cochilco (2025) Tabla 1; 2018 coincide con Ministerio de Energía, Indicadores Ambientales (418,70 kgCO2e/MWh)", COCH,
     "alta", url_alt="https://energia.gob.cl/node/20185", raw="raw/minenergia_factor_sen_node20185.html"),
 "residencial_energia_por_vivienda_nacional": f(8083, "kWh/vivienda/año (energía final, todos los energéticos)", 2018, "CDT/IN-DATA para Ministerio de Energía (2019), Usos finales y curva de oferta de conservación de la energía en el sector residencial, Resumen ejecutivo", CDT,
     "alta a nivel nacional (3.500 encuestas, 6,28 M viviendas, total 50.763 GWh). No es por m² ni específico de RM.", raw="raw/cdt_resumen_ejecutivo_caracterizacion_residencial_2018.pdf"),
 "residencial_distribucion_usos_finales": f({"calefaccion_climatizacion": 0.53, "agua_caliente_sanitaria": 0.20, "refrigeracion": 0.05, "coccion": 0.05, "aseo_ropa": 0.03, "iluminacion": 0.04, "television": 0.04, "stand_by": 0.02, "hervidor": 0.01, "aspiradora": 0.01, "varios": 0.02}, "fracción del consumo energético residencial", 2018, "CDT 2018 resumen ejecutivo", CDT, "alta (nacional)"),
 "residencial_mix_energeticos": f({"lena": 0.396, "gas_glp_gn": 0.314, "electricidad": 0.257}, "fracción", 2018, "CDT 2018 resumen ejecutivo", CDT, "alta (nacional); en RM la leña está restringida (PPDA) y el mix es más eléctrico/gas"),
 "residencial_consumo_por_vivienda_usuaria_por_energetico": f({"electricidad": 2074, "gas_natural": 6593, "glp": 1917, "lena": 10054}, "kWh/vivienda/año (viviendas que usan ese energético)", 2018, "CDT 2018 resumen ejecutivo", CDT, "alta (nacional); interpretación: el resumen da consumo por vivienda de cada energético, se asume promedio sobre viviendas usuarias (leña 10.054 > promedio total 8.083)"),
 "residencial_consumo_por_nse": f({"C1": 9273, "C3": 7511}, "kWh/vivienda/año", 2018, "CDT 2018 resumen ejecutivo", CDT, "alta (nacional); el resumen solo da extremos"),
 "residencial_kwh_m2_zona_termica_3_santiago": f(None, "kWh/m²/año", None, "CDT 2018 Informe final (tablas por zona térmica)", "https://www.energia.gob.cl/sites/default/files/documentos/informe_final_caracterizacion_residencial_2018.pdf",
     "VACÍO: el informe final (16 MB) no se pudo descargar completo en el plazo (servidor lento, sin rangos). Santiago = ZT3 (MINVU 2000). Completar desde ese PDF."),
 "agua_residencial_aguas_andinas_l_hab_dia": f(150, "L/habitante/día (verano 186, invierno 121)", "2007-2008", "SISS (2009), Estudio 'Consumo de agua potable 2007-2008', nota de prensa con resultados por empresa", SISS,
     "media: dato antiguo, previo a megasequía y campañas de ahorro; Aguas Andinas cubre la mayor parte del Gran Santiago.", raw="raw/siss_consumo_agua_potable_2009.pdf", estacional={"verano": 186, "invierno": 121}),
 "agua_residencial_aguas_cordillera_l_hab_dia": f(405, "L/habitante/día (verano 531, invierno 276)", "2007-2008", "SISS (2009), idem", SISS, "media: comunas oriente de alto ingreso (Las Condes, Vitacura, Lo Barnechea) con jardines y piscinas", estacional={"verano": 531, "invierno": 276}),
 "agua_cuenta_promedio_santiago_m3_mes": f(15, "m³/cliente/mes", 2025, "SISS citada en prensa (The Clinic, 29-09-2025)", "https://www.theclinic.cl/2025/09/29/cuentas-del-agua-en-santiago-subiran-durante-el-verano-por-nuevo-limite-de-sobreconsumo-hogares-con-jardin-o-piscina-seran-los-mas-afectados/amp/", "baja: fuente secundaria de prensa; por cliente, no por persona"),
 "agua_residencial_por_m2": f(None, "L/m²/día", None, None, None, "VACÍO: no se encontró fuente pública chilena de consumo de agua por m² construido."),
 "combustion_gas_natural": f(comb(56100, 5, 0.1), "kgCO2e/kWh (PCI)", 2006, "IPCC 2006 Guidelines Vol.2 Cap.2, Tablas 1.4 y 2.5 (residencial): CO2 56.100 kg/TJ, CH4 5 kg/TJ, N2O 0,1 kg/TJ; GWP AR5", IPCC,
     "alta como default IPCC; valores transcritos (el PDF del IPCC bloquea descarga automatizada, verificar). Excluye fugas aguas arriba.", componentes_kg_TJ={"CO2": 56100, "CH4": 5, "N2O": 0.1}),
 "combustion_glp": f(comb(63100, 5, 0.1), "kgCO2e/kWh (PCI)", 2006, "IPCC 2006 Vol.2 Cap.2 Tabla 2.5: CO2 63.100, CH4 5, N2O 0,1 kg/TJ; GWP AR5", IPCC, "alta como default IPCC; transcrito, verificar", componentes_kg_TJ={"CO2": 63100, "CH4": 5, "N2O": 0.1}),
 "combustion_lena_no_co2": f(comb(0, 300, 4), "kgCO2e/kWh (PCI), solo CH4+N2O", 2006, "IPCC 2006 Vol.2 Cap.2 Tabla 2.5 (madera, residencial): CH4 300, N2O 4 kg/TJ; CO2 biogénico 112.000 kg/TJ se reporta aparte", IPCC,
     "media: default IPCC; la leña en Chile tiene humedad alta y su impacto principal es MP2,5 (no GEI). CO2 biogénico neutro solo si la leña es de manejo sostenible.", componentes_kg_TJ={"CO2_biogenico": 112000, "CH4": 300, "N2O": 4}),
}
out = {"factores": F, "gwp": {"base": "IPCC AR5, 100 años", **GWP}, "explorado_no_usado": {"energia_abierta": "https://energiaabierta.cl (no consultado directamente; valores SEN vía Cochilco)", "huellachile": "PDFs de factores bloquean descarga automatizada (devuelven HTML)", "balance_nacional_energia": "no descargado en el plazo"},
       "generado": datetime.date.today().isoformat()}
json.dump(out, open(E / "factores.json", "w"), ensure_ascii=False, indent=1)
for k, v in F.items(): print(k, v["valor"], v["unidad"])
