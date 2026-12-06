# Datos de coeficientes NETEO (lo ejecuta generar_coeficientes.py; c(id, valor, unidad, rango, indicador, fuente, doi_url,
# verificado, confianza, validez, nota)). Fuentes verificadas por los ayudantes del agente de métricas el 2026-12-05.
import json as _json
from pathlib import Path as _P

# ---------------- 1. CARBONO: incorporado ----------------
FICEM = "https://blog.ficem.org/wp-content/uploads/2025/11/Hoja-de-Ruta-2050-Chile_Revision-Final_1.pdf"
c("ef_clinker_cl", 963, "kgCO2/t clinker", [865, 985], "carbono", "FICEM/ICH 2025, Hoja de Ruta Net Zero Cemento y Hormigón Chile 2050 (línea base 2020, Tabla 1)", FICEM, True, "alta", "Chile 2020; 40 % nacional (930) y 60 % importado (985)")
c("ef_cemento_cl", 690, "kgCO2/t cemento", [480, 790], "carbono", "Derivado de FICEM/ICH 2025: factor clínker ponderado 0,71 × 963", FICEM, False, "media", "A1-A3 aproximado, sin electricidad", "cálculo propio, no es una DAP")
c("cemento_por_m3_hormigon_cl", 354, "kg/m3", [326, 354], "carbono", "FICEM/ICH 2025, Tabla 3 (promedio nacional 2020)", FICEM, True, "alta", "promedio de hormigones, no de una resistencia")
c("ef_hormigon_cl", 270, "kgCO2e/m3", [220, 330], "carbono", "Derivado: 354 kg cemento × 0,8 × 963 / 1000 (FICEM/ICH 2025) + áridos", FICEM, False, "media", "hormigón estructural típico H25-H30", "cálculo propio")
c("ahorro_cemento_bajo_carbono", 0.25, "fracción del EF del hormigón", [0.15, 0.40], "carbono", "Meta 2030 de la hoja de ruta FICEM/ICH: −25 % por m3 de hormigón", FICEM, True, "media", "reemplazo de clínker por puzolana/escoria")
WS = "https://worldsteel.org/wp-content/uploads/Sustainability-Indicators-2025.pdf"
c("ef_acero_bfbof", 2.34, "tCO2/t acero crudo", [2.33, 2.66], "carbono", "worldsteel 2025, Sustainability Indicators (datos 2024)", WS, False, "alta", "puerta de acería; barra laminada +0,1-0,3", "cifra vista en extracto del buscador")
c("ef_acero_eaf", 0.69, "tCO2/t acero crudo", [0.69, 0.71], "carbono", "worldsteel 2025 (horno eléctrico con chatarra)", WS, False, "alta", "depende de la red eléctrica")
c("ef_acero_promedio", 1.92, "tCO2/t", [0.69, 2.66], "carbono", "worldsteel 2025, promedio global", WS, False, "alta", "por defecto si la ruta es desconocida")
c("co2_biogenico_madera", 0.92, "tCO2/m3", [0.75, 0.95], "carbono", "EN 16449: densidad seca × 0,5 × 44/12 (500 kg/m3; pino radiata ~0,83)", "https://din.de/en/wdc-beuth:din21:191568489", False, "media", "carbono almacenado, se reporta aparte; no resta a la emisión fósil salvo que el usuario lo active")
FEL = "https://doi.org/10.3390/su14031249"
c("ei_m2_hormigon_cl", 167, "kgCO2e/m2", [167, 600], "carbono", "Felmer et al. 2022, Sustainability 14:1249 (edificio de hormigón, Chile central, A1-A5)", FEL, True, "media", "un caso de mediana altura; techo del rango = 600 promedio europeo (Le Den et al. 2022, usado por materia)", "materia usa central 420; NETEO usa el de materia si está disponible")
c("ei_m2_clt_cl", 101, "kgCO2e/m2", [80, 140], "carbono", "Felmer et al. 2022 (misma tipología en CLT, −42 %)", FEL, True, "media", "un caso", "no usar la cifra de biogénico del abstract (unidad errada)")
c("ei_m2_albanileria", 250, "kgCO2e/m2", [150, 400], "carbono", "Supuesto: entre CLT y hormigón; materia usa RASMI LAM-M para masas", "", False, "baja", "vivienda 1-2 pisos", "SUPUESTO, reemplazar por materia")
c("ei_m2_acero", 420, "kgCO2e/m2", [250, 650], "carbono", "Supuesto con el rango de Le Den et al. 2022 vía materia", "", False, "baja", "nave industrial / estructura metálica", "SUPUESTO")
c("frac_rehab_vs_nuevo", 0.50, "fracción del incorporado de obra nueva", [0.10, 0.96], "carbono", "Preservation Green Lab 2011, The Greenest Building; caso Kincaid Hall (IMT): rehabilitar ahorra 50-75 % típico (4-96 %)", "https://www.achp.gov/sites/default/files/2024-01/The_Greenest_Building.pdf", False, "baja", "rehabilitación profunda que conserva estructura", "el evaluador usa 1−0,5 = 0,5 del EF de obra nueva para 'rehabilitar'")
c("ei_demolicion", 20, "kgCO2e/m2 demolido", [10, 50], "carbono", "Supuesto (etapa C1-C4 de EN 15978, típicamente <5 % del total)", "", False, "baja", "", "SUPUESTO")
c("frac_incorporado_ciclo_vida", 0.22, "fracción", [0.20, 0.50], "carbono", "Röck et al. 2020, Applied Energy 258:114107 (238 casos)", "https://doi.org/10.1016/j.apenergy.2019.114107", True, "alta", "20-25 % típico; 45-50 % en edificios muy eficientes")
c("ei_techo_verde_extensivo", 25, "kgCO2e/m2 techo", [15, 45], "carbono", "Supuesto (sustrato + membrana + capa drenante)", "", False, "baja", "", "SUPUESTO; pedir al agente de catálogo")
c("ei_pv", 1500, "kgCO2e/kWp", [800, 2500], "carbono", "Supuesto (paneles c-Si fabricados en China)", "", False, "baja", "", "SUPUESTO")
c("ei_arbol_plantado", 50, "kgCO2e/árbol", [20, 150], "carbono", "Supuesto (vivero, transporte, plantación, tutor)", "", False, "baja", "", "SUPUESTO")

# ---------------- 1. CARBONO: operacional ----------------
COCH = "https://www.cochilco.cl/web/download/991/2025/15305/emisiones-de-gases-de-efecto-invernadero-asociadas-a-la-mineria-del-cobre-al-ano-2024.pdf"
c("fe_sen_2024", 0.2017, "tCO2e/MWh", [0.18, 0.30], "carbono", "Cochilco 2025, Emisiones GEI minería del cobre 2024 (factor promedio anual SEN; serie 2018 0,4187 → 2024 0,2017)", COCH, True, "alta", "promedio anual, no marginal")
c("fe_sen_2050", 0.03, "tCO2e/MWh", [0.0, 0.08], "carbono", "Supuesto: descarbonización a carbono neutralidad (Ley 21.455 Marco de Cambio Climático, meta 2050)", "", False, "baja", "interpolación lineal 2024→2050", "SUPUESTO de trayectoria")
c("fe_gas_natural", 0.202, "kgCO2/kWh PCI", [0.198, 0.206], "carbono", "IPCC 2006 Vol.2 cap.1 Tabla 1.4 (56.100 kgCO2/TJ)", "https://www.ipcc-nggip.iges.or.jp/public/2006gl/pdf/2_Volume2/V2_1_Ch1_Introduction.pdf", False, "alta", "combustión", "valor estándar; PDF no abrió")
c("dem_calef_casa", 152, "kWh/m2·año", [80, 250], "carbono", "MINVU, folleto Calificación Energética de Viviendas 2.0 (vivienda de referencia)", "https://csustentable.minvu.gob.cl/wp-content/uploads/2018/08/Folleto-CEV-2.0-v2.pdf", False, "baja", "zona térmica no confirmada")
c("dem_calef_depto", 85, "kWh/m2·año", [40, 150], "carbono", "MINVU, folleto CEV 2.0", "https://csustentable.minvu.gob.cl/wp-content/uploads/2018/08/Folleto-CEV-2.0-v2.pdf", False, "baja", "zona térmica no confirmada")
c("dem_elec_no_residencial", 120, "kWh/m2·año", [70, 250], "carbono", "Supuesto (oficina/comercio Santiago, electricidad total)", "", False, "baja", "", "SUPUESTO")
c("ahorro_envolvente_mejorada", 0.35, "fracción de la demanda térmica", [0.2, 0.5], "carbono", "Supuesto (reacondicionamiento térmico tipo PDA Santiago)", "", False, "baja", "", "SUPUESTO")
c("ahorro_envolvente_pasiva", 0.70, "fracción de la demanda térmica", [0.5, 0.85], "carbono", "Supuesto (estándar Passivhaus ≤15 kWh/m2·año)", "https://passivehouse.com/", False, "baja", "", "SUPUESTO")
c("ahorro_techo_verde_energia", 0.05, "fracción de la energía del último piso", [0.0, 0.10], "carbono", "Fantozzi et al. 2021, Frontiers of Architectural Research (clima mediterráneo, 5-10 % y ≤0,72 kWh/m2 en verano)", "https://arpi.unipi.it/retrieve/e0d6c930-fdc3-fcf8-e053-d805fe0aa794/2021_FRofAR_green%20roofs.pdf", False, "baja", "sólo último piso; casi nulo con techo bien aislado")
c("ahorro_sombra_arbol_enfriamiento", 0.10, "fracción de la energía de enfriamiento del edificio sombreado", [0.0, 0.3], "carbono", "Sin fuente mediterránea verificada; orden de magnitud de estudios de EE.UU.", "", False, "baja", "", "NO VERIFICADO")
c("pv_rendimiento_santiago", 1500, "kWh/kWp·año", [1350, 1650], "carbono", "Supuesto; cotejar con Explorador Solar (Min. Energía/U. de Chile)", "https://solar.minenergia.cl/", False, "media", "techo sin sombra, inclinación óptima", "NO VERIFICADO; cielo-comun da sombra")

# ---------------- 1. CARBONO: secuestro ----------------
NOW13 = "https://doi.org/10.1016/j.envpol.2013.03.019"
c("seq_copa_kgC_m2", 0.28, "kgC/m2 copa·año", [0.14, 0.28], "carbono", "Nowak et al. 2013, Environ. Pollut. 178:229 (28 ciudades EE.UU.)", NOW13, True, "media", "secuestro bruto; para Santiago (seco, crecimiento lento) usar 0,5-1,0 × este valor", "rango bajo = descuento 50 % propuesto")
c("descuento_seq_santiago", 0.65, "multiplicador", [0.5, 1.0], "carbono", "Supuesto basado en crecimiento DAP 0,12-0,36 cm/año en Santiago (Escobedo et al. 2016, Forests 7:121)", "https://doi.org/10.3390/f7060121", False, "baja", "", "SUPUESTO informado")
c("stock_copa_kgC_m2", 7.69, "kgC/m2 copa", [5.0, 9.0], "carbono", "Nowak et al. 2013", NOW13, True, "media", "árbol completo, EE.UU.")
c("seq_suelo_cesped_tC_ha", 1.4, "tC/ha·año", [1.0, 1.7], "carbono", "Phillips et al. 2023, Sci. Total Environ. 858:159974 (meta-análisis, 5,3 MgCO2/ha·año; IC 3,7-6,2)", "https://par.nsf.gov/biblio/10438073", False, "media", "pasto <10 años; tiende a 0 a ~50 años", "cifra del resumen")
c("seq_suelo_jardin_nativo_tC_ha", 0.5, "tC/ha·año", [0.2, 1.0], "carbono", "Supuesto: menor que césped regado (sin riego ni fertilización)", "", False, "baja", "", "SUPUESTO")
c("c_a_co2", 3.667, "kgCO2/kgC", [3.667, 3.667], "carbono", "estequiometría 44/12", "", True, "alta")
c("alometria_udb", None, "", None, "carbono", "McPherson, van Doorn & Peper 2016, Urban Tree Database (365 ecuaciones, 171 especies)", "https://doi.org/10.2737/RDS-2016-0005", False, "alta", "EE.UU.; usar para copa(edad) por especie", "tabla externa")
c("factor_mantencion_cesped", 0.5, "fracción del secuestro anulada por corte y fertilización", [0.2, 1.0], "carbono", "Selhorst & Lal 2013 (el secuestro neto de prados se anula con la mantención)", "https://pubmed.ncbi.nlm.nih.gov/23124590/", False, "baja", "", "orden de magnitud")

# ---------------- 2. ISLA DE CALOR (modelo local + literatura) ----------------
_icu = _P(__file__).resolve().parents[2] / "data/neteo/icu_calibracion.json"
if _icu.exists():
    _m = _json.loads(_icu.read_text())["urbano_90m"]
    for _k, _u in [("ndvi", "°C LST por unidad de NDVI"), ("lambda_p", "°C LST por unidad de fracción construida"),
                   ("f_vial", "°C LST por unidad de fracción de calzada"), ("svf_proxy", "°C LST por unidad de SVF")]:
        _v = _m["coeficientes"][_k]
        c(f"icu_b_{_k}", round(_v["valor"], 3), _u, [round(x, 3) for x in _v["ic95"]], "calor",
          "Calibración propia NETEO: OLS LST Landsat verano 2025-26 ~ NDVI S2 + λp + f_vial + vol + SVF + elev + x + y, tejido urbano Gran Santiago, 90 m",
          "data/neteo/icu_calibracion.json", True, "media",
          f"R2 CV por bloques {_m['r2_cv_bloques']:.2f}, RMSE {_m['rmse_cv_bloques_c']:.1f} °C; rango {_m['rangos_entrenamiento'][_k]}",
          "rango = IC95 bootstrap por bloques de 3 km; efecto sobre LST (superficie), no aire")
c("icu_lst_a_taire", 0.35, "°C aire / °C LST", [0.2, 0.5], "calor", "Supuesto: la diferencia de temperatura del aire es una fracción de la de superficie de día", "", False, "baja", "", "SUPUESTO; ver metricas.md")

# ---------------- 5. BIODIVERSIDAD ----------------
SI = "https://www.cbd.int/authorities/doc/Singapore-Index-User-Manual-20140730-en.pdf"
c("si_copa_umbrales", [10.5, 19.2, 29.1, 59.7], "% copa → 1,2,3,4 pts", [0, 100], "biodiversidad", "Chan et al. 2014, Singapore Index User's Manual, indicador 12", SI, True, "alta", "ciudad completa; aplicado a zona como proxy")
c("si_permeable_umbrales", [33.1, 39.8, 64.3, 75.0], "% permeable → 1,2,3,4 pts", [0, 100], "biodiversidad", "Singapore Index, indicador 11", SI, True, "alta")
c("si_natural_umbrales", [1.0, 7.0, 14.0, 20.0], "% área natural → 1,2,3,4 pts", [0, 100], "biodiversidad", "Singapore Index, indicador 1", SI, True, "alta")
c("si_meff_umbrales_ha", [200, 500, 1000, 1500], "ha → 1,2,3,4 pts", [0, 1e5], "biodiversidad", "Singapore Index, indicador 2 (effective mesh size, Jaeger 2000 doi:10.1023/A:1008129329289); parches a <100 m se consideran unidos", SI, True, "alta", "escala ciudad; en zona usar Δm_eff relativo")
c("si_invasoras_max_pct", 1.0, "% especies invasoras para 4 pts (0 pts si >30 %)", [1, 30], "biodiversidad", "Singapore Index, indicador 10", SI, True, "alta")
BAF = "https://berlin.de/sen/uvk/en/nature-and-green/landscape-planning/baf-biotope-area-factor/calculating-the-baf"
for _id, _v, _ok in [("sellado", 0.0, True), ("parcialmente_sellado", 0.3, False), ("semiabierto", 0.5, False),
                     ("veg_sin_suelo_menos_80cm", 0.5, False), ("veg_sin_suelo_mas_80cm", 0.7, False),
                     ("veg_conectada_suelo", 1.0, True), ("infiltracion_lluvia_techo", 0.2, True), ("cuerpo_agua", 0.5, True),
                     ("techo_verde_extensivo", 0.5, True), ("techo_verde_semiintensivo", 0.7, True), ("techo_verde_intensivo", 0.8, True),
                     ("muro_verde", 0.7, True)]:
    c(f"baf_{_id}", _v, "peso por m2", [0, 1], "biodiversidad", "Senado de Berlín, Biotope Area Factor (BAF)", BAF, False, "media" if _ok else "baja", "", "valor visto en extracto oficial" if _ok else "valor clásico de memoria, NO VERIFICADO")
c("baf_meta_residencial", 0.6, "BAF", [0.3, 0.6], "biodiversidad", "Senado de Berlín, BAF: meta residencial/pública 0,6; comercial 0,3", BAF, False, "media")
c("regla_10_20_30", [0.10, 0.20, 0.30], "fracción máx. por especie, género, familia", None, "biodiversidad", "Santamour 1990, METRIA 7 (sin DOI); evaluada por Kendal, Dobbs & Lohr 2014, UFUG 13", "https://doi.org/10.1016/j.ufug.2014.04.004", True, "alta", "Kendal: a nivel especie casi ninguna ciudad cumple", "Santamour original no verificado")
c("castigo_monocultivo", 0.5, "multiplicador del puntaje de biodiversidad si se viola 10-20-30", [0.3, 0.7], "biodiversidad", "Decisión de diseño NETEO (no compensable)", "", False, "baja", "", "parámetro de política, no científico")
c("meta_frac_nativas", 0.7, "fracción de individuos nativos", [0.5, 1.0], "biodiversidad", "Decisión de diseño NETEO (Singapore Index indicadores 3-8 valoran especies nativas)", SI, False, "baja", "", "parámetro de política")

# ---------------- 6. CONFORT Y SALUD ----------------
c("utci_categorias", [9, 26, 32, 38, 46], "°C: límites sin estrés / moderado / fuerte / muy fuerte / extremo", None, "confort", "Bröde et al. 2012, Int J Biometeorol 56:481", "https://doi.org/10.1007/s00484-011-0454-1", True, "alta")
c("dtmrt_sombra_arbol", -30, "K Tmrt bajo copa vs sol (10-16 h, ola de calor)", [-39, -15], "confort", "Lee, Mayer & Chen 2016, Landsc. Urban Plan. 148 (Friburgo, ENVI-met): hasta −39,1 K Tmrt, −17,4 K PET", "https://doi.org/10.1016/j.landurbplan.2015.12.004", False, "media", "día despejado de verano", "cifras de resumen secundario")
c("dutci_sombra_arbol", -6, "°C UTCI bajo copa vs sol", [-10, -3], "confort", "Derivado: ΔUTCI ≈ 0,2 × ΔTmrt (pendiente típica del polinomio UTCI a 30-35 °C con viento bajo)", "", False, "baja", "", "SUPUESTO informado")
c("regla_3_30_300", [3, 0.30, 300], "árboles visibles / fracción de copa / m a verde", None, "confort", "Konijnendijk 2023, J. Forestry Research", "https://doi.org/10.1007/s11676-022-01523-z", True, "alta")
c("oms_verde_min_ha", 0.5, "ha de verde público a ≤300 m", [0.5, 1.0], "confort", "WHO Europe 2016, Urban green spaces and health; Egorov et al. 2016 usa 1 ha", "https://www.who.int/europe/publications/i/item/who-euro-2016-3352-43111-60341", False, "media")
c("copa30_enfriamiento", 0.4, "°C aire (promedio ciudad) al llevar copa a 30 %", [0.0, 1.3], "confort", "Iungman et al. 2023, Lancet 401:577 (93 ciudades europeas)", "https://doi.org/10.1016/S0140-6736(22)02585-5", True, "alta", "Europa; extrapolar a Santiago es supuesto")
c("copa30_mortalidad_evitada", 0.0184, "fracción de muertes de verano evitadas", [0.017, 0.020], "confort", "Iungman et al. 2023", "https://doi.org/10.1016/S0140-6736(22)02585-5", True, "alta", "Europa")
c("gvi_definicion", None, "fracción de píxeles verdes en vistas de calle", [0, 1], "confort", "Li et al. 2015, UFUG 14:675", "https://doi.org/10.1016/j.ufug.2015.06.006", True, "alta", "en el visor se calcula con render 3D desde la calle")

# ---------------- 7. ATRACTIVO ----------------
c("valor_arbol_calle_usd", 8870, "USD por casa con árbol de calle al frente", [7020, 8870], "atractivo", "Donovan & Butry 2010, Landsc. Urban Plan. 94:77 (Portland)", "https://doi.org/10.1016/j.landurbplan.2009.07.019", True, "media", "EE.UU.; en Chile usar como % (~3 % del precio)")
c("valor_arbol_calle_pct", 0.03, "fracción del precio de venta", [0.01, 0.05], "atractivo", "Derivado de Donovan & Butry 2010 (8870 / precio mediano ~ 270 mil USD)", "https://doi.org/10.1016/j.landurbplan.2009.07.019", False, "baja", "", "conversión propia")
c("visitas_flickr_proxy", None, "fotos geolocalizadas ~ visitas", None, "atractivo", "Wood et al. 2013, Sci. Rep. 3:2976 (836 sitios)", "https://doi.org/10.1038/srep02976", True, "alta", "proxy de visitas a parques")
c("meta_hedonica_parques", None, "", None, "atractivo", "Brander & Koetse 2011, J. Environ. Manage. 92:2763", "https://doi.org/10.1016/j.jenvman.2011.06.019", True, "media", "parques urbanos se valoran más con densidad", "coeficiente no extraído")

# ---------------- 2. ISLA DE CALOR: literatura ----------------
SAN14 = "https://doi.org/10.1016/j.solener.2012.07.003"
c("dt_albedo_ciudad_por_0_1", -0.3, "K aire medio por +0,1 de albedo urbano", [-0.9, -0.1], "calor", "Santamouris 2014, Solar Energy 103:682 'Cooling the cities' (pico ~−0,9 K)", SAN14, True, "alta", "aumento de albedo a escala ciudad (simulaciones)")
c("dt_albedo_techos_por_0_1", -0.2, "K aire por +0,1 de albedo de techos", [-0.33, -0.1], "calor", "Santamouris 2014", SAN14, True, "alta", "techos fríos a escala ciudad")
c("dt_techo_verde_ciudad", -0.3, "K aire medio (cubrir los techos de la ciudad)", [-3.0, -0.3], "calor", "Santamouris 2014", SAN14, True, "media", "simulaciones a escala ciudad; con riego")
c("dt_parque_dia", -0.94, "°C aire parque vs entorno, de día", [-1.5, -0.5], "calor", "Bowler et al. 2010, Landsc. Urban Plan. 97:147 (meta-análisis); Knight et al. 2021 actualiza a −0,8", "https://doi.org/10.1016/j.landurbplan.2010.05.006", True, "media")
c("umbral_copa_40", 0.40, "fracción de copa sobre la que el enfriamiento se acelera", [0.3, 0.5], "calor", "Ziter et al. 2019, PNAS 116:7575 (Madison; escala 60-90 m; poco efecto nocturno)", "https://doi.org/10.1073/pnas.1817561116", True, "alta", "clima continental")
c("dt_agua_urbana", -2.5, "K aire cerca de cuerpos de agua (meses cálidos)", [-3.2, -1.9], "calor", "Völker et al. 2013, Erdkunde 67(4) (27 estudios)", "https://doi.org/10.3112/erdkunde.2013.04.05", True, "media", "alcance ~30-100 m del borde; hemisferio norte")
c("dt_mitigacion_pico", -2.0, "K temperatura pico (media −0,74)", [-4.0, -0.5], "calor", "Santamouris et al. 2017, Solar Energy 154:14 (~220 proyectos reales)", "https://doi.org/10.1016/j.solener.2016.12.006", True, "alta", "techo empírico: 90 % de proyectos <4 K")
c("dt_fachada_verde_superficie", -10, "K temperatura de superficie de fachada", [-15, -5], "calor", "Sin fuente abierta verificada (valor típico de muros verdes en verano)", "", False, "baja", "efecto en el aire de calle <0,5 K", "NO VERIFICADO")

# ---------------- 3. AIRE ----------------
N13 = "https://doi.org/10.1016/j.envpol.2013.03.050"
N14 = "https://doi.org/10.1016/j.envpol.2014.05.028"
N06 = "https://doi.org/10.1016/j.ufug.2006.01.007"
c("vd_pm25_3ms", 0.15, "cm/s por unidad de LAI", [0.018, 0.285], "aire", "Nowak et al. 2013, Environ. Pollut. 178:395, Tabla 3 (viento 3 m/s)", N13, True, "alta", "1 m/s: 0,03; 6 m/s: 0,20; 0 m/s: 0")
c("resusp_pm25_3ms", 0.045, "fracción/h del material depositado", [0.015, 0.09], "aire", "Nowak et al. 2013, Tabla 3", N13, True, "alta")
c("vd_no2_dia", 0.36, "cm/s", [0.29, 0.44], "aire", "Nowak et al. 2006, UFUG 4:115", N06, True, "alta", "de día con hojas")
c("remocion_pm25_g_m2", 0.28, "g/m2 copa·año", [0.13, 0.5], "aire", "Nowak et al. 2014, Environ. Pollut. 193:119, Tabla 5 (urbano EE.UU.)", N14, True, "alta", "escalar por C_local/C_EEUU (~8 µg/m3): en Santiago MP2,5 ~25 µg/m3 → ×3")
c("remocion_no2_g_m2", 0.70, "g/m2 copa·año", [0.3, 1.2], "aire", "Nowak et al. 2014, Tabla 5", N14, True, "alta")
c("remocion_total_g_m2", 10.8, "g/m2 copa·año (todos)", [6.2, 23.1], "aire", "Nowak et al. 2006 (55 ciudades)", N06, True, "alta")
c("efecto_concentracion_pm25", 0.00127, "fracción de reducción de concentración", [0.0005, 0.01], "aire", "Nowak et al. 2014", N14, True, "alta", "el efecto en la concentración es <1 %: se comunica como tal")
c("c_pm25_eeuu_ref", 8.0, "µg/m3", [6, 10], "aire", "Supuesto: media urbana EE.UU. ~2010 para escalar la remoción", "", False, "baja", "", "SUPUESTO")
c("regla_canon_hw", 0.5, "H/W sobre el cual árboles altos de copa densa en calzada empeoran el aire a nivel de vereda", [0.5, 1.0], "aire", "Janhäll 2015, Atmos. Environ. 105:130; Abhijith et al. 2017, Atmos. Environ. 162:71 (cualitativo)", "https://doi.org/10.1016/j.atmosenv.2015.01.052", True, "media", "umbral numérico es decisión de diseño; los papers dan la regla cualitativa", "umbral NO VERIFICADO")

# ---------------- 4. AGUA ----------------
MPALL = "https://pavimentacion.metropolitana.minvu.cl/doc/MPALL/mpall3docs/Cap%205%20Diseno%20elementos%20Urbanos%20de%20Infraestructura%20de%20Aguas%20Lluvias.pdf"
for _id, _v, _r in [("asfalto", 0.82, [0.70, 0.95]), ("hormigon", 0.87, [0.80, 0.95]), ("adoquin_permeable", 0.60, [0.50, 0.70]),
                    ("maicillo", 0.40, [0.30, 0.50]), ("techo_metalico", 0.90, [0.85, 0.95]), ("techo_teja", 0.80, [0.70, 0.90]),
                    ("suelo_desnudo", 0.60, [0.50, 0.70]), ("pasto_arenoso", 0.12, [0.05, 0.20]), ("pasto_arcilloso", 0.25, [0.15, 0.35]),
                    ("parque_plaza", 0.17, [0.10, 0.25])]:
    c(f"c_escorrentia_{_id}", _v, "adimensional", _r, "agua", "SERVIU RM/MINVU, Manual de Pavimentación y Aguas Lluvias, cap. 5, Tablas 5.4-5 y 5.4-6", MPALL, True, "alta", "Región Metropolitana, método racional")
c("c_escorrentia_techo_verde_ext", 0.50, "adimensional", [0.3, 0.7], "agua", "Supuesto coherente con retención anual 45 % (Mentens et al. 2006)", "https://doi.org/10.1016/j.landurbplan.2005.02.010", False, "baja", "", "NO VERIFICADO")
c("c_escorrentia_jardin_lluvia", 0.10, "adimensional", [0.0, 0.2], "agua", "Supuesto (biofiltro dimensionado para T=2)", "", False, "baja", "", "SUPUESTO")
c("cf_t10", 1.00, "coef. de frecuencia T=10", [1.0, 1.0], "agua", "MPALL cap. 5, Tabla 5.4-1 (T=2: 0,64; T=5: 0,86; T=100: 1,45)", MPALL, True, "alta")
c("cd1_t10", 0.17, "lluvia 1 h / lluvia diaria", [0.17, 0.19], "agua", "MPALL cap. 5, Tabla 5.4-2", MPALL, True, "alta")
c("pd10_santiago_mm", 80, "mm (lluvia diaria T=10)", [65, 95], "agua", "Mapa de isoyetas DGA en MPALL Fig. 5.4-1 (no leído)", MPALL, False, "baja", "Santiago centro", "NO VERIFICADO")
c("pp_anual_santiago_mm", 286.3, "mm/año", [150, 450], "agua", "DMC, ficha estación Quinta Normal 330020 (normal anual)", "https://climatologia.meteochile.gob.cl/application/informacion/fichaDeEstacion/330020", True, "media", "alta variabilidad interanual; megasequía 2010-")
c("et0_anual_santiago_mm", 1250, "mm/año", [1100, 1400], "agua", "Valor típico de Santiago (Penman-Monteith)", "", False, "baja", "", "NO VERIFICADO; calcular desde ERA5/Open-Meteo et0_fao_evapotranspiration")
c("et0_enero_santiago_mm_dia", 5.5, "mm/día", [5.0, 6.5], "agua", "Valor típico de Santiago en enero", "", False, "baja", "", "NO VERIFICADO; Open-Meteo lo entrega")
c("wucols_ks", {"muy_bajo": 0.1, "bajo": 0.2, "medio": 0.5, "alto": 0.8}, "coef. de especie (ETL = ks·kd·kmc·ET0)", [0.0, 0.9], "agua", "Costello & Jones, WUCOLS IV (UC Davis): muy bajo <0,1; bajo 0,1-0,3; medio 0,4-0,6; alto 0,7-0,9", "https://ccuh.ucdavis.edu/wucols", False, "media", "Región 4-5 de California es análoga a Santiago (mediterráneo)", "sitio devolvió 403")
c("eficiencia_riego_goteo", 0.9, "fracción", [0.85, 0.95], "agua", "Supuesto estándar", "", False, "media", "aspersión 0,7")
c("retencion_techo_verde_ext", 0.45, "fracción de la lluvia anual retenida", [0.25, 0.6], "agua", "Mentens, Raes & Hermy 2006, Landsc. Urban Plan. 77:217", "https://doi.org/10.1016/j.landurbplan.2005.02.010", False, "media", "climas húmedos; en Santiago (lluvia invernal concentrada) puede ser menor", "cifra de cita secundaria")
c("precipitacion_efectiva_frac", 0.5, "fracción de la lluvia que cuenta para riego", [0.3, 0.7], "agua", "Supuesto: lluvia invernal fuera de la temporada de riego", "", False, "baja", "", "SUPUESTO")
