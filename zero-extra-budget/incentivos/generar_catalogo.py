"""Fuente editorial del catálogo de incentivos. Ejecutar para regenerar JSON y CSV."""
import csv
import json
from pathlib import Path

DATA = Path(__file__).resolve().parent.parent / "datos"
CUT_OFF = "2026-12-06"
BCN = "https://www.bcn.cl/leychile/navegar?idNorma="
MINVU = "https://www.minvu.gob.cl"
CORFO = "https://www.corfo.gob.cl/sites/cpp/convocatoria/"
sources = {}
records = []


def fuente(key, org, url, locator, quality="B"):
    sources[key] = {"organismo": org, "url": url, "localizador": locator,
                    "clase": quality, "fecha_consulta": CUT_OFF}
    return key


LGUC = fuente("lguc", "BCN", BCN + "13560", "DFL 458, arts. 63, 173, 183, 184 y 184 bis", "A")
APORTES = fuente("20958", "BCN", BCN + "1095541", "Ley 20.958, artículo primero", "A")
VIV_SOC = fuente("21450", "BCN", BCN + "1176603", "Ley 21.450, cambios de integración social y 184 bis", "A")
MODERN = fuente("21807", "BCN", BCN + "1221500", "Ley 21.807, art. quinto, numeral 38 y disposiciones transitorias", "A")
VALIDEZ = fuente("21078", "BCN", BCN + "1115067", "Ley 21.078, artículo quinto interpretativo", "A")
PROV = fuente("aguilucho_do", "Diario Oficial / Providencia",
              "https://providencia.cl/provi/site/docs/20220607/20220607114005/prcp_mod_7_publicacion_en_diario_oficial_29_may_25.pdf",
              "CVE 2650951, 29-05-2025, art. 4.2.28, pp. 5–8")
MAPA = fuente("aguilucho_plano", "Municipalidad de Providencia",
              "https://providencia.cl/provi/municipalidad/servicios/plan-regulador-comunal/modificacion-n-7-el-aguilucho-m7",
              "Plano de Detalle 03 y expediente")
DRAFT = fuente("aguilucho_anteproyecto", "Municipalidad de Providencia",
               "https://providencia.cl/provi/site/docs/20220607/20220607114005/texto_aprobatorio_anteproyecto_modificacion_n_7_barrio_el_aguilucho_1.pdf",
               "Texto de anteproyecto previo al Decreto Exento 701")
LB = fuente("lobarnechea", "Municipalidad de Lo Barnechea",
            "https://lobarnechea.cl/wp-content/uploads/2025/10/ORDENANZA-LOCAL_SIN-FIRMA.pdf",
            "Ordenanza Local, Incentivo 8 y cuadros de zona")
IPT = fuente("ipt", "MINVU", "https://portalipt.minvu.cl/instrumentos", "Buscador de instrumentos", "A")
CVS = fuente("cvs", "MINVU DITEC", MINVU + "/ditec/certificacion-vivienda-sustentable/", "Manual y proceso CVS")
CVS_26 = fuente("cvs_2026", "Diario Oficial",
                "https://www.diariooficial.interior.gob.cl/publicaciones/2026/06/05/44467/01/2818093.pdf",
                "Res. Ex. 796/2026, alternativa para confort térmico")
CEV = fuente("cev_ds5", "BCN", BCN + "1207208", "DS 5 (V. y U.) de 2022, arts. 4–6 y transitorio", "A")
CEV_LEY = fuente("21305", "BCN", BCN + "1155887", "Ley 21.305 art. 3 y art. cuarto transitorio", "A")
CEV_MAN = fuente("cev_manual", "BCN", BCN + "1217308", "Res. Ex. 1339/2025, transición técnica", "A")
CES = fuente("ces", "Instituto de la Construcción", "https://www.certificacionsustentable.cl/conoce-la-certificacion/", "Tipologías y proceso")
CES_MAN = fuente("ces_manual", "Instituto de la Construcción",
                 "https://www.certificacionsustentable.cl/wp-content/uploads/2025/12/Manual-CES-1.1_octubre2025.pdf",
                 "CES Uso Público v1.1, alcance en retrofit")
CES_OLD = fuente("ces_existentes", "Instituto de la Construcción",
                 "https://www.certificacionsustentable.cl/tag/ces-edificios-existentes/", "Información pública de CES Existentes")
ECO = fuente("eco_banco", "BancoEstado",
             "https://nwm.bancoestado.cl/content/bancoestado-public/cl/es/home/home/productos-/creditos/creditos-hipotecarios/financiamiento-eco-vivienda.html",
             "Nuevo Financiamiento EcoVivienda, tramos y condiciones")
ECO_PRO = fuente("eco_nov_26", "BancoEstado",
                 "https://nwm.bancoestado.cl/content/bancoestado-public/cl/es/home/inicio---bancoestado-corporativo/noticias/sala-de-prensa-2026---bancoestado-corporativo/noviembre---bancoestado-corporativo/bancoestado-presenta-oferta-hipotecaria-con-tasa-de-3-25--e-impu.html",
                 "Campaña Hipotecario PRO, noviembre 2026")
BCI = fuente("bci", "Bci", "https://www.bci.cl/personas/credito-hipotecario/credito-hipotecario-verde", "Hipotecario Verde")
SCOTIA = fuente("scotia", "Scotiabank Chile", "https://www.scotiabankchile.cl/credito-hipotecario/proyectos-sustentables", "Convenios y proyectos seleccionados")
CRED_MEJORAS = fuente("banco_retrofit", "Ministerio de Energía",
                      "https://pfinanciamiento.minenergia.cl/?financiamiento=credito-para-energias-limpias-y-eficiencia-energetica2", "Crédito para energías limpias y eficiencia energética")
CV_CORFO = fuente("corfo_verde", "CORFO", CORFO + "credito_verde/", "Ficha del Crédito Verde e intermediarios")
CORFO_FAQ = fuente("corfo_faq", "CORFO",
                   "https://www.corfo.gob.cl/sites/cpp/wp-content/uploads/2025/05/creditoverdepreguntasfrecuentes.pdf",
                   "Preguntas frecuentes, mayo 2025")
DS27 = fuente("ds27", "MINVU", MINVU + "/programa-de-mejoramiento-de-viviendas-y-barrios/", "D.S. 27 (V. y U.) de 2016, capítulos II–IV")
DS27_26 = fuente("ds27_2026", "MINVU",
                 MINVU + "/postulacion/llamado-nacional-en-condiciones-especiales-ano-2026-proyectos-de-eficiencia-energetica-y-acondicionamiento-termico-capitulo-iv-d-s-27/",
                 "Res. Ex. 1048/2026, CVE 2843719 y calendario")
DS27_II = fuente("ds27_ii", "MINVU",
                 MINVU + "/postulacion/llamado-nacional-en-condiciones-especiales-ano-2026-proyectos-para-la-vivienda-capitulo-ii-d-s-27/",
                 "Res. Ex. 1001/2026 y cuadro de intervenciones")
DS27_COND = fuente("ds27_cond", "MINVU",
                   MINVU + "/postulacion/llamado-nacional-en-condiciones-especiales-ano-2026-proyectos-de-mejoramiento-de-condominios-sociales-capitulo-iii-d-s-27/",
                   "Res. Ex. 1000/2026; art. 98 y ahorro adicional en PDA")
DS27_VALPO = fuente("ds27_valpo", "SERVIU Valparaíso",
                    "https://valpo.serviu.cl/portalep/wp-content/uploads/2026/01/2026.07.22-Llamados-DS27-2026-DPH-NACIONAL.pdf",
                    "Presentación oficial llamados 2026")
CASA = fuente("casasolar", "AgenciaSE", "https://plataforma.casasolar.cl/", "Cupos y estado de plataforma")
ESCO = fuente("esco", "Ministerio de Energía", "https://atencionciudadana.minenergia.cl/tramites/informacion/20", "Contrato de desempeño energético")
TSP = fuente("tsp2", "Ministerio de Energía", "https://energia.gob.cl/techosolarespublicos2", "Techos Solares Públicos 2.0, condiciones de edificios")
SEC = fuente("sec_gda", "SEC", "https://www.sec.cl/gda/", "Conexión, instalador, TE4 y valorización")
GDA = fuente("ds57", "BCN", BCN + "1149788", "DS 57 de 2019 de Energía, publicado en 2020", "A")
GDA_FAQ = fuente("gda_faq", "Ministerio de Energía", "https://generaciondistribuida.minenergia.cl/preguntas-frecuentes", "Potencia máxima y mecanismos")
SEC_26 = fuente("sec_2026", "SEC", "https://www.sec.cl/gda/marco-regulatorio/", "Protección AFCI exigible desde 2026 en inversores FV")
AG = fuente("21075", "BCN", BCN + "1115066", "Ley 21.075, arts. 3, 8, 9 y 12, texto consolidado", "A")
AG_DS = fuente("ds40", "BCN", BCN + "1203416", "DS 40 de 2022 (MINSAL), arts. 2, 11 y 34 y transitorios", "A")
AG_OG = fuente("ag_oguc", "BCN", BCN + "1153728", "DS 10 de 2019 (MINVU), OGUC 4.1.17", "A")
SST = fuente("20365", "BCN", BCN + "1005169", "Ley 20.365 modificada por 20.897; recepción y transición", "A")
SST_E = fuente("sst_energia", "Ministerio de Energía", "https://energia.gob.cl/node/142", "Franquicia 2015–2020 y subsidio histórico a viviendas sociales nuevas")
CEEC = fuente("ceec", "SII", "https://www.sii.cl/preguntas_frecuentes/impuestos_mensuales/001_130_5996.htm", "Término y formulario F29")
ACTIVO = fuente("activo_fijo", "SII", "https://www.sii.cl/contribuyentes/actividades_especiales/incentivos_a_inversion.htm", "Art. 33 bis LIR, verificar tramo y ley vigente")
SCE = fuente("sce", "MMA", "https://portalcompensaciones.mma.gob.cl/que-es-el-sce/", "Sistema de Compensación de Emisiones, Ley 20.780 art. 8, Ley 21.210, DS MMA 4/2023")


def campo(name, value=True, op="eq"):
    return {"campo": name, "op": op, "valor": value}


def todos(*terms):
    return {"todos": list(terms)}


def alguno(*terms):
    return {"alguno": list(terms)}


def periodo(state, begin=None, end=None):
    return {"desde": begin, "hasta": end, "estado": state}


def numerico(value, units, note):
    return {"tipo": "valor_referencial", "valor": value, "unidad": units, "nota": note}


def formula(description):
    return {"tipo": "formula_o_cotizacion", "detalle": description}


def no_aplica(description):
    return {"tipo": "sin_transferencia_directa", "detalle": description}


def prc(known=None, **relative):
    values = {"tipo": "parametros_prc"}
    if known:
        values["por_zona"] = known
    if relative:
        values["variaciones"] = {k: {"incremento_relativo": v} for k, v in relative.items()}
    return values


def beneficio(key, name, category, status, law, sources_ids, beneficiary, works, rule, amount, *,
              cuts=None, scope="Chile", periods=(), compatibility="Confirmar alcance, titular y reglas del instrumento.",
              cash=(), note=None, applicability="Obra nueva y edificios existentes, sujeto al alcance de la regla."):
    records.append({
        "id": key, "nombre": name, "categoria": category, "estado": status,
        "ubicacion": {"ambito": scope, "cut": cuts or []}, "aplicabilidad": applicability,
        "normativa": law, "periodos": list(periods), "beneficiarios": beneficiary,
        "modificaciones_arquitectonicas": works, "monto": amount, "regla": rule,
        "compatibilidad": {"nota": compatibility, "pares": []},
        "flujos_permitidos": list(cash), "fuentes": sources_ids,
        "fecha_verificacion": CUT_OFF, "nota": note,
    })


RES = campo("edificio.destino", "residencial")
NEW = campo("edificio.tipo", "nuevo")
OLD = campo("edificio.tipo", "existente")
PERMIT = campo("edificio.tramite_dom", "nuevo_o_modificacion_aplicable")
ZONES = ["E5 (C+A)", "E3", "EA3", "EA5", "EA5/pa", "EA7/pa"]
BLOCK = todos(campo("predio.cut", "13123"), campo("predio.poligono_aguilucho_verificado"),
              campo("predio.zona", ZONES, "en"), PERMIT, campo("diseno.plano_detalle_03_verificado"))
AGUI = {"cuts": ["13123"], "scope": "Providencia, polígono Plano de Detalle 03, barrio El Aguilucho",
        "periods": [periodo("vigente", "2025-05-29")], "cash": ["ingreso_adicional"]}

beneficio("lguc_184", "Marco habilitante de incentivos urbanísticos", "marco_normativo", "vigente",
          "DFL 458, art. 184 y 184 bis; leyes 20.958, 21.078, 21.450 y 21.807",
          [LGUC, APORTES, VALIDEZ, VIV_SOC, MODERN], "Titulares de proyectos sujetos a un IPT aplicable.",
          "Proyectar el aporte vigente, ejecutarlo y acreditarlo para la recepción, también por etapa cuando corresponda.",
          todos(campo("predio.zona_con_incentivo_184_verificado"), PERMIT),
          no_aplica("La magnitud proviene de la ordenanza y la zona aplicables."),
          compatibility="El art. 184 excluye los arts. 63, 107, 108 y 109 en el área respectiva, incluso si un proyecto no se acoge. Revisar regla local y el régimen de patrimonio.",
          note="Incluye desde 2026 equipamiento y obras de cuidado ambiental o eficiencia energética. No crea un bono uniforme.")
beneficio("lguc_63_fusion", "Aumento de constructibilidad por fusión predial", "urbanistico_general", "vigente",
          "LGUC art. 63, condicionado por art. 184", [LGUC, MODERN], "Titular de predios fusionados.",
          "Verificar fusión, superficie y bases ante DOM.", todos(PERMIT, campo("predio.fusion_inscrita"),
          campo("predio.zona_con_incentivo_184_verificado", False)), prc(constructibilidad=0.30),
          cash=["ingreso_adicional"])
beneficio("aguilucho_cvs", "El Aguilucho – certificación CVS", "bonificacion_urbanistica", "vigente",
          "Decreto Ex. 701/2025, Ordenanza Local art. 4.2.28 a)", [PROV, MAPA, CVS, LGUC],
          "Titulares de proyectos residenciales dentro del polígono. El propietario mantiene las condiciones a perpetuidad.",
          "Diseñar conforme al Plano de Detalle 03 y manual CVS; integrar confort, agua, energía, materiales y residuos según proyecto.",
          todos(BLOCK, NEW, RES, campo("documentos.cvs_precertificado_minvu"),
                alguno(campo("documentos.cvs_final"), campo("documentos.declaracion_jurada_acredita_cvs_obtenido"))),
          prc(constructibilidad=0.30), **AGUI,
          compatibility="Art. 4.2.28 desplaza arts. 3.3.04 y 3.3.05 locales. Confirmar acumulación con letras b) y c) en DOM.",
          note="En diseño, si falta certificado final, la oportunidad queda pendiente. Se presenta precertificación al permiso y CVS nivel Certificado o superior, o declaración jurada de obtención efectiva, a recepción.")
ANTEJARDIN = campo("diseno.antejardin_perpetuo_permeable_y_reglamentario")
beneficio("aguilucho_vegetal", "El Aguilucho – superficie vegetal", "bonificacion_urbanistica", "vigente",
          "Decreto Ex. 701/2025, Ordenanza Local art. 4.2.28 b)", [PROV, MAPA],
          "Titulares de proyectos en el polígono; mantenimiento a perpetuidad a cargo del propietario.",
          "Cubierta conforme NCh 3626, suelo natural con flora adaptada y riego, o antejardín accesible y a nivel. En E3/EA aplicar restricciones de estacionamientos, rampas, subterráneos, medidores y pavimentos.",
          todos(BLOCK, alguno(
              todos(campo("predio.zona", "E5 (C+A)"), alguno(
                  todos(campo("diseno.fraccion_cubierta_verde", 0.50, "min"), campo("diseno.nch3626")),
                  todos(campo("diseno.fraccion_area_libre_plantada", 0.20, "min"), campo("diseno.plantacion_natural_y_riego")),
                  todos(ANTEJARDIN, campo("documentos.dom_confirma_antejardin_e5")))),
              todos(campo("predio.zona", ZONES[1:], "en"), ANTEJARDIN))),
          prc(densidad=0.20), **AGUI,
          note="E5 tiene alternativa de antejardín en la tabla con asterisco y una norma de zona sin antejardín; requiere confirmación predial.")
beneficio("aguilucho_integracion", "El Aguilucho – integración social", "bonificacion_urbanistica", "vigente",
          "Decreto Ex. 701/2025, Ordenanza Local art. 4.2.28 c)", [PROV, MAPA, LGUC],
          "Titular que destina al menos 20% de viviendas a programas MINVU de interés público.",
          "Incorporar viviendas de interés público; singularizarlas en permisos y recepciones. Revisar estacionamientos de estas unidades.",
          todos(BLOCK, RES, campo("diseno.fraccion_vip_minvu", 0.20, "min"),
                campo("diseno.incrementos_destinados_exclusivamente_vip")),
          prc(constructibilidad=0.30, densidad=0.30), **AGUI,
          note="Aumentos exclusivos para vivienda de interés público; no monetizar como superficie vendible libre.")
beneficio("aguilucho_borrador", "Anteproyecto El Aguilucho", "antecedente", "anteproyecto",
          "Texto previo a publicación del Decreto Ex. 701/2025", [DRAFT, PROV], "Consulta histórica.",
          "Consultar la versión publicada para diseñar.", BLOCK, no_aplica("Documento de tramitación."),
          cuts=["13123"], scope="Providencia, barrio El Aguilucho")

LB_DO = fuente("lobarnechea_do", "BCN", BCN + "1218016", "Decreto Alcaldicio 970, vigencia 30-10-2025", "A")
LB_MUN = fuente("lobarnechea_web", "Municipalidad de Lo Barnechea",
                "https://lobarnechea.cl/municipalidad/plan-regulador/plan-regulador-comunal-vigente/", "Expediente vigente")
PAP = fuente("papudo", "BCN", BCN + "1190551", "Decreto Alcaldicio 405/2023, Ordenanza PRC, zona Z2b", "A")
PAP_ORD = fuente("papudo_ordenanza", "Municipalidad de Papudo",
                  "https://munipapudo.cl/images/PlanReguladorComunal/ORDENANZA/PRC_Papudo_2.%20Ordenanza.pdf",
                  "Ordenanza Local, pp. 15–16, 18–19 y 20–23")
PAP_MOD = fuente("papudo_mod", "Municipalidad de Papudo",
                 "https://munipapudo.cl/municipalidad/accesos-directos/plan-regulador-comunal", "Expediente vigente y modificación en EAE")
DDU = fuente("ddu540", "MINVU", MINVU + "/wp-content/uploads/2019/06/DDU-540.pdf", "DDU 540, Ley 21.807, incentivos y procedimiento")
records[0]["fuentes"].append(DDU)


def params(density, coverage, constructibility):
    return {k: {"base": a, "final": b} for k, (a, b) in
            zip(("densidad", "ocupacion_suelo", "constructibilidad"), (density, coverage, constructibility))}


lb_values = {
    "ZHE-2-DC1": params((10, 12), (0.10, 0.12), (0.20, 0.24)),
    "ZHE-2-DC2": params((10, 12), (0.10, 0.12), (0.20, 0.24)),
    "ZHE-2-DC3": params((8, 10), (0.10, 0.12), (0.10, 0.12)),
    "ZHE-2.1": params((40, 60), (0.35, 0.40), (0.40, 0.45)),
    "ZEE-3c": params((40, 60), (0.35, 0.40), (0.40, 0.45)),
}
beneficio("lobarnechea_cvs", "Lo Barnechea – Incentivo 8 CVS", "bonificacion_urbanistica", "vigente",
          "Decreto Alcaldicio 970/2025, Incentivo 8 de Ordenanza Local", [LB, LB_DO, LB_MUN, CVS],
          "Titular de proyecto de vivienda nueva en zona con Incentivo 8.",
          "Incorporar medidas de certificación y verificar envolvente, uso y cuadros de zona con DOM.",
          todos(campo("predio.cut", "13115"), campo("predio.zona", list(lb_values), "en"), NEW, RES, PERMIT,
                campo("documentos.asesor_cvs_permiso"), campo("documentos.cvs_final"),
                campo("documentos.dom_zona_incentivo_8_confirmada")),
          prc(lb_values), cuts=["13115"], scope="Lo Barnechea, cinco zonas tabuladas",
          periods=[periodo("vigente", "2025-10-30")], cash=["ingreso_adicional"],
          note="Cobertura parcial del Incentivo 8. La ausencia de otra zona en esta regla no determina su situación en el PRC.")
beneficio("papudo_z2b", "Papudo – mitigación y sustentabilidad Z2b", "bonificacion_urbanistica", "vigente",
          "Decreto Alcaldicio 405/2023, zona Z2b", [PAP, PAP_ORD], "Titular de proyecto en zona Z2b.",
          "Evaluar pasivo energético, tratamiento de aguas grises, cubierta vegetal y exigencias de prevención de maremoto.",
          todos(campo("predio.cut", "05403"), campo("predio.zona", "Z2b"), PERMIT,
                campo("diseno.sistemas_pasivos_energia"), campo("diseno.fraccion_aguas_grises_tratadas", 1, "min"),
                campo("diseno.riego_tecnificado_aguas_tratadas"),
                campo("diseno.cubierta_verde_fraccion_ocupacion_suelo", 0.80, "min"),
                campo("diseno.cesion_evacuacion_fraccion_ocupacion_admitida", 0.50, "min"),
                campo("documentos.dom_confirma_condiciones_y_bono_z2b")),
          prc({"Z2b": {**params((72, 180), (0.20, 0.20), (0.40, 0.80)),
                        "altura_m": {"base": 7, "final": 14}, "pisos": {"base": 2, "final": 4}}}),
          cuts=["05403"], scope="Papudo, zona Z2b", periods=[periodo("vigente", "2023-03-23")],
          cash=["ingreso_adicional"], note="Verificar restricciones AR1, permisos sanitarios y cesión con DOM.")
beneficio("papudo_modificacion", "Papudo – modificación en evaluación ambiental", "antecedente", "futuro",
          "Inicio de EAE, Decreto Alcaldicio 591", [PAP_MOD], "Consulta de planificación.",
          "Seguir expediente y publicación.", campo("predio.cut", "05403"),
          no_aplica("Proceso de planificación."), cuts=["05403"], scope="Comuna de Papudo")

beneficio("cvs_nueva", "Certificación de Vivienda Sustentable", "certificacion", "vigente",
          "Manual CVS MINVU, Res. Ex. 1827/2025 y 796/2026", [CVS, CVS_26],
          "Titular de vivienda nueva individual o colectiva.",
          "Evaluar categorías del manual y coordinar asesor CVS, diseño, obra y evidencias de recepción.",
          todos(NEW, RES, campo("documentos.asesor_cvs_designado"), campo("diseno.obligatorios_manual_cvs_verificados")),
          no_aplica("Costos de asesoría y certificación por cotizar."),
          compatibility="Puede acreditar PRC que exige CVS. CEV y CVS cumplen funciones distintas. Confirmar versión y etapas del manual.")
beneficio("cev_privada_nueva", "CEV – vivienda nueva privada", "requisito_regulatorio", "vigente",
          "Ley 21.305 art. 3 y DS 5/2022 MINVU; Res. Ex. 1339/2025", [CEV_LEY, CEV, CEV_MAN],
          "Empresas constructoras e inmobiliarias; consultar régimen SERVIU en reglamento habitacional respectivo.",
          "Evaluar envolvente, orientación, infiltración, calefacción, iluminación y ACS según manual; publicar etiqueta y aportar CEV a recepción.",
          todos(NEW, RES, campo("solicitante.tipo", ["constructora", "inmobiliaria"], "en"),
                alguno(campo("edificio.fecha_ingreso_anteproyecto_o_permiso_aplicable", "2025-10-06", "desde"),
                       campo("documentos.reingreso_dom_por_cambio_destino_sujeto_cev"))),
          no_aplica("Requisito de información y recepción. El costo del evaluador se incorpora al presupuesto."),
          periods=[periodo("vigente", "2025-10-05")],
          note="Para nuevos ingresos, el transitorio dice con posterioridad a la entrada en vigencia. La regla usa el 6 de octubre, día siguiente al 5; confirmar deslindes en DOM y casos de cambio de destino.")
beneficio("cev_existente", "CEV – evaluación voluntaria de vivienda existente", "certificacion", "vigente",
          "DS 5/2022 MINVU y Res. Ex. 1339/2025", [CEV, CEV_MAN],
          "Propietario de vivienda existente, evaluador del registro.",
          "Levantar características reales y recalificar si cambian significativamente; diagnosticar la mejora térmica.",
          todos(OLD, RES, campo("documentos.recepcion_final"), campo("documentos.evaluador_cev_registrado"),
                campo("documentos.procedimiento_cev_existente_confirmado")),
          no_aplica("Sin transferencia directa."), compatibility="Confirmar si el producto bancario admite vivienda usada.")
beneficio("ces_nuevo_retrofit", "CES Uso Público – nueva y remodelación mayor", "certificacion", "vigente",
          "Manual CES Uso Público v1.1", [CES, CES_MAN],
          "Mandantes de edificios de uso público compatibles con la versión.",
          "Modelar desempeño interior, envolvente, energía, agua y construcción; verificar superficies de ocupación regular.",
          todos(campo("edificio.tipologia_ces_uso_publico"), campo("documentos.asesor_ces"),
                alguno(NEW, todos(OLD, campo("diseno.fraccion_remodelada_superficie_regularmente_ocupada", 0.50, "min")))),
          no_aplica("Costos de inscripción, evaluación y asesoría por cotizar."),
          compatibility="Hospitales, aeropuertos e inmobiliario tienen versiones específicas; verificar bases de licitación o financiamiento.")
beneficio("ces_existente_operacion", "CES Edificios Existentes", "certificacion", "por_verificar",
          "Versión CES Edificios Existentes, confirmar manual habilitado con operador", [CES, CES_OLD, CES_MAN],
          "Mandantes de edificios existentes interesados en certificar mejoras.",
          "Levantar línea base y medir desempeño; la herramienta de Uso Público remite a esta vía para intervenciones menores a 50%.",
          todos(OLD, campo("documentos.asesor_ces"), campo("documentos.ruta_ces_existente_confirmada")),
          no_aplica("Sin transferencia; aranceles y protocolo aplicable por confirmar."),
          note="La evidencia pública de pilotos no permite fijar un umbral universal de ahorro para admisión.")

BUY = todos(NEW, RES, campo("operacion.primera_venta"), campo("solicitante.tipo", "persona_natural"),
            campo("finanzas.banco_aprueba"))
GRADE_C = campo("documentos.cev_letra", ["A+", "A", "B", "C"], "en")
GRADE_D = campo("documentos.cev_letra", ["A+", "A", "B", "C", "D"], "en")
DEBT = ["desembolso_financiero", "servicio_deuda"]
beneficio("ecovivienda_bancoestado", "BancoEstado EcoVivienda – línea propia", "financiamiento", "comercial",
          "Condiciones de producto BancoEstado", [ECO, ECO_PRO], "Comprador persona natural de vivienda nueva.",
          "Acreditar CEV. En zona indicada por BancoEstado entre O’Higgins y Aysén, verificar nivel C o superior.",
          todos(BUY, alguno(todos(campo("predio.ecovivienda_zona_exige_c"), GRADE_C),
                           todos(campo("predio.ecovivienda_zona_exige_c", False), GRADE_D))),
          formula("Cotizar tasa, CAE, LTV, seguros y vigencia. Ficha propia sin tope de valor; campañas y tramos subsidiados tienen otros límites."),
          cash=DEBT, compatibility="Separar alternativas propias, BEI y FOGAES. Un crédito del comprador corresponde al comprador.")
beneficio("ecovivienda_bei", "BancoEstado EcoVivienda – línea BEI", "financiamiento", "comercial",
          "Condiciones de producto BancoEstado y BEI", [ECO], "Comprador de primera vivienda en proyecto elegible.",
          "Acreditar CEV C o mejor del proyecto y de la vivienda, zona urbana residencial y situación ambiental.",
          todos(BUY, GRADE_C, campo("documentos.proyecto_cev_c_o_mejor"), campo("predio.urbano_residencial"),
                campo("documentos.proyecto_requiere_o_requirio_eia", False), campo("operacion.primera_vivienda"),
                campo("operacion.valor_uf", 4000, "max"), campo("operacion.recepcion_dentro_de_12_meses_escritura")),
          formula("Valor de vivienda hasta 4.000 UF; tasa y monto de crédito sujetos a cotización."),
          cash=DEBT)
beneficio("bci_verde", "Bci Hipotecario Verde", "financiamiento", "comercial", "Condiciones de producto Bci",
          [BCI], "Comprador de vivienda en proyecto aprobado por Bci.",
          "Mejorar desempeño según CEV y comprobar aceptación del proyecto por el banco.",
          todos(BUY, campo("documentos.cev_letra", ["A", "B"], "en"), campo("finanzas.proyecto_aprobado_bci")),
          formula("Descuento de tasa y condiciones según aprobación y cotización."), cash=DEBT)
beneficio("scotia_verde", "Scotiabank – proyectos sustentables", "financiamiento", "comercial",
          "Condiciones de convenio Scotiabank", [SCOTIA], "Comprador en proyecto seleccionado.",
          "Acreditar CEV y convenio por proyecto.", todos(BUY, campo("finanzas.proyecto_convenio_scotia"),
          campo("documentos.cev_emitida")), formula("Tasa, gastos o gracia según proyecto y campaña."), cash=DEBT)
beneficio("bancoestado_retrofit", "BancoEstado – energías limpias y eficiencia energética", "financiamiento", "comercial",
          "Condiciones publicadas en plataforma de financiamiento de Energía", [CRED_MEJORAS],
          "Titular elegible de proyecto de mejoramiento, sujeto a evaluación comercial.",
          "Instalar medida validada, como aislación, solar, bomba de calor o equipos eficientes.",
          todos(OLD, campo("finanzas.banco_aprueba"), campo("documentos.agenciase_valida_medida")),
          formula("Hasta 100% según ficha, hasta 60 meses; verificar disponibilidad y cotización."),
          cash=DEBT)
beneficio("corfo_credito_verde", "CORFO Crédito Verde", "financiamiento", "vigente",
          "Programa Crédito Verde y normas del intermediario", [CV_CORFO, CORFO_FAQ],
          "Empresas privadas productoras de bienes o prestadoras de servicios, incluidas emergentes según ficha.",
          "Definir inversión ERNC, eficiencia energética, circularidad u otra línea admisible; documentar ahorro y costos.",
          todos(campo("solicitante.empresa_privada_productiva"), campo("finanzas.intermediario_corfo_aprueba"),
                campo("finanzas.intermediario_confirma_condiciones_credito_verde")),
          {"tipo": "tope_financiero", "max_credito_fraccion": 0.90, "max_leasing_fraccion": 1,
           "max_inversion_financiada_usd_por_empresa": 30000000, "plazo_max_anios": 15,
           "plazo_reprogramado_max_anios": 20},
          cash=DEBT, note="La ficha actual dice sin tope de ventas; la FAQ de 2025 menciona 600.000 UF. Se exige confirmación del intermediario.")
for key, name, path, threshold in [
    ("corfo_proinversion", "CORFO Garantía Pro-Inversión", "garantia_pro_inversion/", 600000),
    ("corfo_fogain", "CORFO FOGAIN", "fogain/", 100000),
]:
    ref = fuente(key, "CORFO", CORFO + path, "Reglamento y ficha de garantía")
    beneficio(key, name, "garantia", "vigente", "Reglamento CORFO y reglas de intermediación", [ref],
              "Empresa elegible por ventas y política del intermediario.",
              "Justificar activo o inversión según destino y producto.",
              todos(campo("solicitante.empresa_privada_productiva"), campo("solicitante.ventas_anuales_uf", threshold, "max"),
                    campo("finanzas.intermediario_aprueba_garantia")),
              no_aplica("Garantía parcial del crédito. Registrar costo/comisión y términos en la financiación subyacente."),
              compatibility="Proveedor debe confirmar aplicación al Crédito Verde y cobertura de la misma operación.")

DS27_BASE = todos(OLD, RES, campo("edificio.superficie_m2", 140, "max"),
                  campo("predio.localidad_urbana_poblacion", 5000, "mayor"), campo("documentos.recepcion_final"),
                  alguno(campo("edificio.vivienda_social_o_serviu"),
                         todos(campo("predio.region_cut", "12"), campo("edificio.avaluo_fiscal_uf", 1500, "max")),
                         todos(campo("predio.region_cut", ["01", "02", "03", "04", "05", "06", "07", "08", "09",
                               "10", "11", "13", "14", "15", "16"], "en"), campo("edificio.avaluo_fiscal_uf", 1375, "max"))),
                  campo("solicitante.propietario_o_asignatario"), campo("solicitante.numero_viviendas", 1),
                  campo("solicitante.edad", 18, "min"), campo("solicitante.rsh_y_domicilio_validos"),
                  campo("documentos.ep_crat_e_informe_confirmados"), campo("documentos.constructora_idonea"),
                  campo("documentos.identidad_vigente"), campo("diseno.factibilidad_estructural_y_habitabilidad"),
                  campo("documentos.no_subsidio_previo_pendiente_pago"), campo("documentos.cumple_bases_linea_ds27"),
                  alguno(todos(campo("solicitante.adulto_mayor"), campo("finanzas.ahorro_acreditado_uf", 1, "min")),
                         campo("finanzas.ahorro_acreditado_uf", 3, "min")))
DS_PERIOD = [periodo("vigente", "2026-08-10", "2026-08-31"), periodo("cerrado", "2026-09-01")]
for key, title, work, extra, amount in [
    ("termico", "acondicionamiento térmico", "Aislación, ventanas, infiltraciones, ventilación y puentes térmicos según expediente.",
     todos(campo("edificio.antiguedad_anios", 5, "mayor"), campo("documentos.permiso_previo_corte_linea_termica")),
     {"tipo": "tabla_uf", "columna": "predio.grupo_termico_ds27_2026", "por_grupo": {
         "D_RM_Valparaiso_OHiggins": {"base_uf": 151, "maximo_uf": 349},
         "D_Maule": {"base_uf": 164, "maximo_uf": 362},
         "E_F": {"base_uf": 176, "maximo_uf": 445},
         "G": {"base_uf": 201, "maximo_uf": 483},
         "H_I": {"base_uf": 251, "maximo_uf": 578},
     }, "nota": "SERVIU 2026, montos en UF. Constitución y Cauquenes figuran en Zona E. El máximo requiere incrementos admisibles."}),
    ("fv", "solar fotovoltaico", "Verificar cubierta, anclajes, orientación, tablero y SEC.",
     campo("diseno.fv_potencia_kw", 2, "min"), numerico(75, "UF", "Base referencial del llamado 2026; confirmar resolución y adjudicación.")),
    ("sst", "solar térmico", "Verificar cubierta, soportes y adecuar redes de agua caliente.",
     campo("diseno.solar_termico_cumple_bases"), numerico(59, "UF", "Base referencial del llamado 2026; confirmar resolución y adjudicación.")),
]:
    beneficio("ds27_iv_2026_" + key, "DS27 IV 2026 – " + title, "subsidio", "cerrado",
              "DS 27/2016 capítulo IV; Res. Ex. 1048/2026", [DS27, DS27_26, DS27_VALPO],
              "Propietarios o asignatarios de vivienda elegible, con Entidad Patrocinante.",
              work, todos(DS27_BASE, extra), amount, periods=DS_PERIOD, cash=["subsidio"],
              compatibility="Revisar partida, línea y bases con SERVIU. Un subsidio DS27/DS255 anterior debe estar totalmente pagado.",
              note="Postulación cerrada. Habilitación y calificación de carpetas son etapas distintas de una adjudicación.")
beneficio("ds27_iv_pagos_adjudicados", "DS27 IV – desembolso de subsidio adjudicado", "subsidio", "vigente",
          "DS 27/2016 Capítulo IV, resolución de adjudicación y condiciones de pago", [DS27, DS27_26],
          "Beneficiario con subsidio adjudicado y derecho de pago verificado.",
          "Ejecutar y acreditar las partidas adjudicadas según condiciones SERVIU.",
          todos(OLD, RES, campo("documentos.ds27_adjudicacion_vigente"),
                campo("documentos.ds27_pago_certificado_por_serviu")),
          formula("Usar monto y fecha de pago acreditados por SERVIU; varían por adjudicación."),
          cash=["subsidio"], note="Ruta de cobro de una adjudicación; no representa un llamado abierto.")
beneficio("ds27_ii_2026", "DS27 II 2026 – proyectos para la vivienda", "subsidio", "cerrado",
          "DS 27/2016 capítulo II; Res. Ex. 1001/2026", [DS27, DS27_II],
          "Propietarios de vivienda elegible mediante Entidad Patrocinante.",
          "Resolver habitabilidad, seguridad, accesibilidad, conservación o ampliación en las partidas adjudicables.",
          todos(OLD, RES, campo("documentos.cumple_bases_ds27_ii_2026")),
          formula("Tope base por tipología y partida según cuadro del llamado."),
          cash=["subsidio"], compatibility="Es una vía complementaria de rehabilitación. Verificar partidas para evitar duplicidad con otras líneas.")
beneficio("ds27_iii_2026", "DS27 III 2026 – condominios sociales", "subsidio", "cerrado",
          "DS 27/2016 capítulo III art. 98; Res. Ex. 1000/2026", [DS27, DS27_COND],
          "Comunidades de condominios sociales mediante Entidad Patrocinante.",
          "Mejorar bienes comunes; con incremento por eficiencia térmica, energética o hídrica en PDA, verificar ahorro adicional y obras.",
          todos(OLD, campo("edificio.condominio_social"), campo("documentos.acuerdo_y_bases_condominio_social")),
          formula("Monto por tipología de obra. Ahorro adicional de 0,5 UF por postulante y tipo cuando corresponde al incremento art. 98."),
          cash=["subsidio"], note="Postulación 2026 cerrada. Ver calendario para futuros llamados.")
beneficio("ds27_futuro", "DS27 – futuros llamados de eficiencia", "subsidio", "por_verificar",
          "DS 27/2016. Fecha y requisitos definidos por resolución de cada llamado.", [DS27],
          "Propietarios, asignatarios o condominios según línea.",
          "Conservar diagnóstico, situación de dominio y medidas elegibles para postular a la línea aplicable.",
          OLD, formula("Pendiente de bases y región."), note="Programa vigente; un próximo llamado específico requiere publicación.")
beneficio("casa_solar", "Casa Solar – compras agregadas", "subsidio", "cerrado",
          "Bases territoriales Ministerio de Energía y AgenciaSE", [CASA], "Propietarios participantes de las ediciones territoriales.",
          "Instalar FV residencial con antecedentes eléctricos, cubierta y conexión aprobados.",
          todos(OLD, RES, campo("documentos.casa_solar_cupo_y_bases")),
          formula("Copago, ahorro por agregación y eventual cofinanciamiento según edición."), cash=["subsidio"])
FOMENTO = fuente("fomento_ahorro", "AgenciaSE", "https://www.agenciase.org/fomento-al-ahorro/", "Edición visible 2024")
beneficio("fomento_2024", "Fomento al Ahorro Energético – edición 2024", "subsidio", "cerrado",
          "Bases AgenciaSE del concurso 2024", [FOMENTO], "Micro y pequeñas empresas elegibles.",
          "Implementar medidas y acreditar ahorro según bases.", campo("solicitante.mipe"),
          formula("Topes históricos de 4.000.000 CLP para micro y 7.500.000 CLP para pequeñas; porcentaje según retorno, sujeto a bases."),
          cash=["subsidio"])

beneficio("esco_desempeno", "ESCO – contrato de desempeño energético", "financiamiento", "contractual",
          "Contrato de desempeño; exigencias de compras y presupuesto para mandantes públicos", [ESCO, TSP],
          "Propietarios, operadores públicos y privados, o comunidad con atribuciones y contraparte solvente.",
          "Diagnóstico y línea base normalizada; iluminación, envolvente, climatización o generación; plan de medición y verificación.",
          todos(campo("finanzas.esco_contrato_firmado"), campo("documentos.linea_base_y_mv_acordadas"),
                campo("finanzas.asignacion_riesgos_y_costos_confirmada")),
          formula("Capital de tercero, leasing o PPA y pagos según contrato. Ahorro residual = ahorro verificado – O&M incremental – pagos atribuibles."),
          cash=DEBT + ["ahorro_operacional"], compatibility="Repartir atributos, incentivos, ahorros y excedentes entre ESCO y mandante por contrato.")
beneficio("techos_solares_publicos_2", "Techos Solares Públicos 2.0", "financiamiento", "cerrado",
          "Ministerio de Energía, bases de convocatoria y contrato de venta de energía", [TSP],
          "Titulares de edificios del sector público seleccionados.",
          "Cubierta de al menos 350 m² y condiciones técnicas compatibles con FV.",
          todos(campo("solicitante.organismo_publico"), campo("diseno.cubierta_disponible_m2", 350, "min"),
                campo("finanzas.factura_electrica_anual_clp", 12000000, "min"),
                campo("documentos.cumple_bases_techos_solares_publicos")),
          formula("PPA sin desembolso inicial del mandante conforme al contrato de cada sitio."),
          cash=["ahorro_operacional"])
beneficio("net_billing", "Net Billing – autogeneración y excedentes", "ingreso_y_ahorro_operacional", "vigente",
          "Ley 20.571 y Ley 21.118, LGSE arts. 149 bis y siguientes, DS 57 y reglas SEC", [SEC, GDA, GDA_FAQ, SEC_26],
          "Cliente regulado con proyecto individual o de propiedad conjunta admisible.",
          "Dimensionar ERNC o cogeneración eficiente, revisar cubierta y red, protecciones, TE4, medición y contrato según corresponda.",
          todos(campo("energia.cliente_regulado"), campo("energia.fuente", ["ernc", "cogeneracion_eficiente"], "en"),
                campo("energia.potencia_kw", 0, "mayor"), campo("energia.potencia_kw", 300, "max"),
                campo("documentos.sec_te4_y_distribuidora_conexion"),
                campo("documentos.reglas_sec_equipo_y_copropiedad_confirmadas")),
          formula("Autoconsumo kWh × costo marginal evitado. Inyección kWh × precio regulado publicado por distribuidora. Restar O&M; reglas de saldo o pago según modalidad."),
          cash=["ingreso_adicional", "ahorro_operacional"], compatibility="Asignar excedentes y ahorros al titular contractual y no valorar un kWh en ambos flujos.")
beneficio("aguas_grises", "Reutilización de aguas grises", "ahorro_operacional", "vigente",
          "Ley 21.075 consolidada, DS 40/2022 MINSAL, OGUC 4.1.17 y RIDAA", [AG, AG_DS, AG_OG],
          "Propietario, comunidad o titular del sistema, según uso y escala.",
          "Separar redes, tratar, almacenar y distribuir a usos habilitados; prever rebalse, mantención y monitoreo; verificar espacio y acceso técnico.",
          todos(campo("agua.destino_autorizable"), campo("documentos.aprobacion_y_funcionamiento_sanitario_o_excepcion_acreditada"),
                campo("documentos.concesion_y_copropiedad_si_corresponde"), campo("diseno.factibilidad_aguas_grises")),
          formula("m³ efectivamente sustituidos × costo variable evitable de agua/saneamiento – energía, insumos, monitoreo y mantención."),
          periods=[periodo("vigente", "2024-11-06")], cash=["ahorro_operacional"],
          compatibility="Separar obra obligatoria OGUC de una mejora adicional. La Ley 21.770 contempla excepción de bajo riesgo según reglamento y procedimiento del Código Sanitario.")

OGUC_AG = fuente("oguc_417", "BCN",
                 BCN + "8201&idParte=100008883&idVersion=2026-06-22",
                 "OGUC art. 4.1.17, tipologías, superficie y cargas", "A")
GRUPO_NORTE = ["15", "01", "02", "03", "04", "05"]
GRUPO_SUR = ["13", "06", "07", "16", "08", "09", "14", "10", "11", "12"]
cargas = []
for region_set, thresholds in [(GRUPO_NORTE, (100, 500, 250)), (GRUPO_SUR, (250, 1000, 500))]:
    for destinations, threshold in zip((["hospedaje", "servicios"], ["educacion"], ["comercio"]), thresholds):
        cargas.append(todos(campo("predio.urbano"), campo("predio.region_cut", region_set, "en"),
                            campo("edificio.destino", destinations, "en"),
                            campo("edificio.carga_ocupacion_personas", threshold, "mayor")))
beneficio("aguas_grises_oguc_exigencia", "Aguas grises exigidas por OGUC 4.1.17", "requisito_regulatorio", "vigente",
          "OGUC art. 4.1.17 y régimen transitorio del DS 10; Ley 21.075", [OGUC_AG, AG, AG_DS],
          "Titular de un proyecto que entra en el ámbito obligatorio de OGUC 4.1.17.",
          "Integrar el sistema exigido en el proyecto base, desde arquitectura hasta especialidad sanitaria.",
          todos(campo("documentos.regimen_oguc_417_aplicable_al_permiso"),
                alguno(todos(campo("edificio.destino_no_vivienda_verificado"),
                             campo("edificio.superficie_edificada_m2", 5000, "min")),
                       todos(campo("edificio.destino", "terminal_transporte"),
                             campo("edificio.sala_espera_carga_personas", 500, "mayor")), *cargas)),
          no_aplica("El costo normativo se incorpora a ambas variantes."),
          note="Para usos mixtos y fecha de exigibilidad usar revisión predial del expediente. Los umbrales de carga son estrictos.")

beneficio("solar_termico_20365", "Franquicia solar térmica Ley 20.365", "tributario", "vencido",
          "Ley 20.365 y Ley 20.897; régimen transitorio de recepción", [SST, SST_E],
          "Constructoras de viviendas nuevas con sistema solar térmico y recepción admisible.",
          "Instalación y acreditación de sistemas solares térmicos conforme al reglamento histórico.",
          todos(NEW, RES, campo("solicitante.tipo", "constructora"), campo("diseno.solar_termico_historico_ley20365"),
                campo("documentos.recepcion_fecha", "2020-12-31", "hasta")),
          formula("Crédito histórico parcial o total sobre sistema e instalación según tabla y periodo."),
          periods=[periodo("vigente", "2015-01-01", "2020-12-31"), periodo("vencido", "2021-01-01")],
          cash=["credito_tributario"], note="Consultar transición de solicitudes históricas en la ley. No usar en obras 2026.")
beneficio("ceec_transicion", "CEEC – transición tributaria de constructoras", "tributario_general", "transitorio",
          "DL 910 art. 21 y disposiciones transitorias de Ley 21.420, modificadas", [CEEC],
          "Constructora sujeta al régimen transitorio aplicable al hito y tipo de operación.",
          "Documentar destino habitacional, permiso, contrato/inicio de obra, subsidio y otras condiciones pertinentes.",
          todos(RES, campo("solicitante.tipo", "constructora"), campo("documentos.regimen_ceec_y_monto_validados")),
          formula("Monto por tramo y régimen. Registrar únicamente el crédito efectivo atribuible al titular y a la variante."),
          periods=[periodo("transitorio", "2022-02-04", "2026-12-31"), periodo("vencido", "2027-01-01")],
          cash=["credito_tributario"], note="Calendario general. Validar derechos transitorios por operación y cambios legales posteriores.")
beneficio("activo_fijo_33bis", "Crédito por activo fijo, art. 33 bis LIR", "tributario_general", "vigente",
          "DL 824 art. 33 bis y resoluciones SII", [ACTIVO],
          "Contribuyente de primera categoría bajo régimen aplicable, titular de activo elegible.",
          "Individualizar equipos nuevos y su contabilización; evaluar exclusión de bienes utilizables para fines habitacionales.",
          todos(campo("solicitante.primera_categoria"), campo("documentos.activo_y_tramo_33bis_validados")),
          formula("Aplicar tasa y tope SII del contribuyente sobre activos admisibles y crédito efectivamente utilizable."),
          cash=["credito_tributario"], note="Vía general de inversión sin requisito ambiental. No imputar por defecto a vivienda.")
beneficio("sce_reducciones", "Sistema de Compensación de Emisiones", "ingreso_adicional", "vigente",
          "Ley 20.780 art. 8, Ley 21.210, DS 4/2023 MMA", [SCE],
          "Titular de proyecto nacional de reducción con metodología y verificación; contraparte compradora elegible.",
          "Evaluar línea base, adicionalidad, monitoreo y verificación de mejoras energéticas u otras medidas admitidas.",
          todos(campo("documentos.sce_metodologia_y_adicionalidad_aprobadas"),
                campo("documentos.sce_certificados_emitidos"), campo("finanzas.sce_compraventa_acreditada")),
          formula("Unidades certificadas y comercializables × precio de contrato menos verificación y transacción."),
          cash=["ingreso_adicional"], compatibility="Revisar titularidad, metodología, doble contabilidad y adicionalidad con otros apoyos.")

SUB_TASA = fuente("21748", "BCN", BCN + "1213759", "Ley 21.748, texto actualizado al 17-08-2026, subsidio y FOGAES", "A")
beneficio("subsidio_tasa_21748", "Subsidio hipotecario a la tasa y garantía FOGAES", "subsidio_financiero_general", "transitorio",
          "Ley 21.748 actualizada por Ley 21.836; DS y bases operativas Hacienda", [SUB_TASA, fuente("21836", "BCN", BCN + "1227071", "Aumenta a 6.000 UF y extiende a mayo de 2028", "A"), ECO_PRO],
          "Comprador persona natural de vivienda nueva, sujeto a cupos y aprobación.",
          "Acreditar primera venta, valor, promesa, declaraciones y tramo. Para tramo MINVU, verificar primera vivienda y subsidio habilitante.",
          todos(BUY, campo("operacion.valor_uf", 6000, "max"), campo("finanzas.cupo_21748_y_fogaes_confirmado"),
                campo("documentos.promesa_y_tramo_21748_validados")),
          numerico(60, "puntos base de tasa", "Máximo legal. Beneficio del comprador, condicionado al crédito y los cupos."),
          periods=[periodo("transitorio", "2026-08-17", "2028-05-31"), periodo("vencido", "2028-06-01")],
          cash=["rebaja_servicio_deuda"], compatibility="La Ley 21.748 prevé compatibilidad con los subsidios habitacionales que señala. Confirmar tramo del producto EcoVivienda.")
IVA_21850 = fuente("21850", "BCN", BCN + "1229250&idParte=10613958&idVersion=2026-10-17", "Ley 21.850, art. cuarto transitorio", "A")
beneficio("iva_vivienda_21850", "Exención transitoria IVA – primera venta vivienda nueva", "tributario_general", "transitorio",
          "Ley 21.850 art. cuarto transitorio", [IVA_21850, fuente("sii_circ46", "SII",
              "https://www.sii.cl/normativa_legislacion/circulares/2026/circu46.pdf", "Circular 46/2026, vigencia y aplicación")],
          "Vendedor contribuyente de IVA que opta y cumple requisitos de la norma.",
          "Acreditar primera venta, recepción y documentación de la operación; cuantificar efecto neto y verificar uso del crédito fiscal de IVA soportado.",
          todos(NEW, RES, campo("operacion.primera_venta"), campo("documentos.tributario_art_4_21850_validado")),
          formula("Exención en la operación bajo condiciones; cuantificar incidencia tributaria y contractual."),
          periods=[periodo("transitorio", "2026-12-01", "2027-12-01"), periodo("vencido", "2027-12-02")],
          cash=["credito_tributario"], note="Vía general ajena a la certificación ambiental. Promesas protocolizadas, escrituraciones posteriores y devolución histórica requieren evaluación tributaria específica.")

DDU_HIST = fuente("21558", "BCN", "https://www.bcn.cl/leychile/navegar?idLey=21558", "Ley 21.558, modificaciones relacionadas con vivienda de interés público", "A")
records[0]["fuentes"].append(DDU_HIST)
MAIPU = fuente("maipu_mod4", "Diario Oficial",
               "https://www.diariooficial.interior.gob.cl/publicaciones/2024/09/13/43950/01/2545334.pdf",
               "CVE 2545334, Decreto 5.664/2024, art. 51")
MAIPU_MUN = fuente("maipu_web", "Municipalidad de Maipú",
                     "https://planregulador.municipalidadmaipu.cl/documentos/documentos/proyecto",
                     "Expediente del proyecto, copia de la publicación oficial y texto aprobatorio")
MAIPU_PARTES = {
    "vip": ("diseno.maipu_fraccion_vip", 0.15, 0.30),
    "equipamiento": ("diseno.maipu_clases_equipamiento_primer_piso_aptas", 1, 2),
    "espacio_publico": ("diseno.maipu_espacio_publico_adicional_aprobado_m2", 250, 500),
    "libre_transito": ("diseno.maipu_fraccion_cesion_libre_transito_aprobada", 0.15, 0.30),
    "areas_verdes": ("diseno.maipu_area_verde_adicional_m2_por_habitante", 4.5, 9),
}
beneficio("maipu_espacio_publico", "Maipú – puntaje por integración, espacio público y áreas verdes", "bonificacion_urbanistica", "vigente",
          "Modificación 4 PRC Maipú, art. 51, Decreto 5.664/2024", [MAIPU, MAIPU_MUN],
          "Titular de un proyecto en ZC2, ZC3, ZC4 o ZH8.",
          "Incorporar VIP, clases aptas de equipamiento en primer piso o aportes adicionales de espacio público, libre tránsito o áreas verdes. Obtener aprobación de Asesoría Urbana cuando corresponda y acreditar al recibir.",
          todos(campo("predio.cut", "13119"), campo("predio.zona", ["ZC2", "ZC3", "ZC4", "ZH8"], "en"), PERMIT,
                campo("documentos.dom_zona_y_aporte_maipu_confirmados"),
                alguno(*(campo(path, minimum, "min") for path, minimum, _ in MAIPU_PARTES.values()))),
          {"tipo": "puntajes_prc",
           "partidas": {k: {"campo": path, "min_2": minimum, "min_4": upper}
                        for k, (path, minimum, upper) in MAIPU_PARTES.items()},
           "pisos_por_puntaje_expreso": {"0": 0, "4": 1, "8": 2}},
          cuts=["13119"], scope="Maipú, ZC2, ZC3, ZC4 y ZH8",
          periods=[periodo("vigente", "2024-09-13")], cash=["ingreso_adicional"],
          note="La Tabla 2 expresa solamente 0, 4 y 8 puntos. Campos de aportes deben consignar 0 si no se usan. Para sumas no tabuladas o combinación entre subletras c), pedir pronunciamiento DOM.")
CG_PAC = fuente("pac_cgr", "Contraloría", "https://www.contraloria.cl/pdfbuscador/dictamenes/D293N26/html",
                "D293/2026, actualización PRC y reclamación")
beneficio("pac_incentivos", "Pedro Aguirre Cerda – inventario de incentivos art. 1.10", "bonificacion_urbanistica", "por_verificar",
          "Decreto Alcaldicio 4.751/2025, art. 1.10; revisar reclamación Rol 83-2025", [CG_PAC, IPT],
          "Titular en área aplicable según texto y estado judicial verificado.",
          "Consultar condiciones, destino y cuadro de parámetros con DOM.",
          todos(campo("predio.cut", "13121"), PERMIT, campo("documentos.dom_y_estado_judicial_pac_confirmados")),
          formula("Pendiente de lectura de tablas y alcance judicial."),
          cuts=["13121"], scope="Pedro Aguirre Cerda")
CG_ANT = fuente("antofagasta_cgr", "Contraloría", "https://www.contraloria.cl/pdfbuscador/dictamenes/E123808N21/html",
                "E123808/2021, exigencia de Estudio de Impacto Urbano")
beneficio("antofagasta_estudio_2021", "Antofagasta – antecedente de incentivo objetado", "antecedente", "historico",
          "Dictamen E123808/2021", [CG_ANT], "Referencia jurídica del incentivo objetado.",
          "Consultar el expediente vigente; identificar condiciones permitidas en el nivel del instrumento.",
          campo("predio.cut", "02101"), no_aplica("Antecedente jurídico sin monto disponible."),
          cuts=["02101"], scope="Antofagasta")
PAP_PERIOD = [periodo("vigente", "2023-03-23")]
for zone, changes in {
    "Z3c": {**params((8, 16), (0.08, 0.15), (0.08, 0.15)), "subdivision_min_m2": {"base": 5000, "final": 2500}},
    "Z3d-1": {**params((4, 16), (0.05, 0.10), (0.05, 0.10)), "subdivision_min_m2": {"base": 10000, "final": 3500}},
}.items():
    key = zone.lower().replace("-", "_")
    beneficio("papudo_" + key, "Papudo – recuperación vegetal " + zone, "bonificacion_urbanistica", "vigente",
              "Decreto Alcaldicio 405/2023, Ordenanza PRC, zona " + zone, [PAP, PAP_ORD],
              "Titular de proyecto de construcción o urbanización en la zona.",
              "Resguardar vegetación nativa, limitar área intervenida y revegetar áreas libres con riego eficiente.",
              todos(campo("predio.cut", "05403"), campo("predio.zona", zone), PERMIT,
                    campo("diseno.fraccion_predio_intervenida", 0.20, "max"),
                    campo("diseno.area_libre_multiplo_superficie_utilizada", 4, "min"),
                    campo("diseno.fraccion_area_libre_en_predio", 0.80, "max"),
                    campo("diseno.plantacion_un_nativo_cada_500m2_verificada"),
                    campo("diseno.riego_eficiente_y_nativos_existentes_resguardados"),
                    campo("documentos.dom_confirma_aportes_reforestacion_papudo")),
              prc({zone: changes}), cuts=["05403"], scope="Papudo, zona " + zone,
              periods=PAP_PERIOD, cash=["ingreso_adicional"],
              note="El cálculo de área intervenida incluye vialidad interna y estacionamientos superficiales según el artículo.")
beneficio("papudo_z3b_integracion", "Papudo – integración residencial Z3b", "bonificacion_urbanistica", "vigente",
          "Decreto Alcaldicio 405/2023, Ordenanza PRC, zona Z3b", [PAP, PAP_ORD],
          "Titular de proyecto habitacional de integración social.",
          "Distribuir unidades VIP y acreditarlas para programas de subsidio según tramos RSH exigidos.",
          todos(campo("predio.cut", "05403"), campo("predio.zona", "Z3b"), PERMIT, RES,
                campo("diseno.fraccion_vip_rsh90", 0.50, "min"),
                campo("diseno.fraccion_de_vip_para_rsh40", 0.20, "min"),
                campo("documentos.dom_valida_vip_papudo")),
          prc({"Z3b": {**params((100, 320), (0.60, 0.70), (0.80, 1)),
                        "altura_m": {"base": 7, "final": 14}, "pisos": {"base": 2, "final": 4},
                        "subdivision_min_m2": {"base": 350, "final": 180}}}),
          cuts=["05403"], scope="Papudo, zona Z3b", periods=PAP_PERIOD, cash=["ingreso_adicional"])

lb_slopes = {
    "ZHE-2-DC1": params((10, 16), (0.10, 0.20), (0.20, 0.40)),
    "ZHE-2-DC2": params((10, 16), (0.10, 0.20), (0.20, 0.40)),
    "ZHE-2-DC3": params((8, 12), (0.10, 0.20), (0.10, 0.20)),
}
lb_combo = {
    "ZHE-2-DC1": params((10, 19), (0.10, 0.24), (0.20, 0.48)),
    "ZHE-2-DC2": params((10, 19), (0.10, 0.24), (0.20, 0.48)),
    "ZHE-2-DC3": params((8, 14), (0.10, 0.24), (0.10, 0.24)),
}
LB_RULE = todos(campo("predio.cut", "13115"), campo("predio.zona", list(lb_slopes), "en"), PERMIT,
                campo("diseno.fraccion_suelo_ocupado_incluye_estacionamientos", 0.20, "max"),
                campo("documentos.dom_aprueba_manejo_ladera"))
LB_ARGS = {"cuts": ["13115"], "scope": "Lo Barnechea, ZHE-2-DC1/DC2/DC3",
           "periods": [periodo("vigente", "2025-10-30")], "cash": ["ingreso_adicional"]}
beneficio("lobarnechea_laderas", "Lo Barnechea – Incentivo 5 manejo de laderas", "bonificacion_urbanistica", "vigente",
          "Decreto Alcaldicio 970/2025, art. 1.5.1 e) y cuadros, pp. 18, 22, 25, 27",
          [LB, LB_DO], "Titular en zona con tabla aplicable.",
          "Concentrar obras y estacionamientos de superficie en 20% del predio; acreditar paisajismo y manejo de ladera.",
          LB_RULE, prc(lb_slopes), **LB_ARGS)
beneficio("lobarnechea_laderas_cvs", "Lo Barnechea – sumatoria publicada de incentivos 5+8", "bonificacion_urbanistica", "vigente",
          "Decreto Alcaldicio 970/2025, arts. 1.5.1 e) y h) y cuadros de sumatoria", [LB, LB_DO, CVS],
          "Titular de proyectos residenciales que cumplen ambos requisitos en tres zonas publicadas.",
          "Concentrar obras, verificar paisajismo y manejo de ladera, y obtener CVS.",
          todos(LB_RULE, NEW, RES, campo("documentos.asesor_cvs_permiso"), campo("documentos.cvs_final")),
          prc(lb_combo), **LB_ARGS, note="Usar los valores del cuadro conjunto. La columna de ocupación combinada no elimina por sí misma la condición del Incentivo 5; confirmar la lectura con DOM.")

by_id = {r["id"]: r for r in records}
by_id["aguilucho_cvs"]["regla_permiso"] = todos(
    BLOCK, NEW, RES, campo("documentos.cvs_precertificado_minvu"))
by_id["lobarnechea_cvs"]["regla_permiso"] = todos(
    campo("predio.cut", "13115"), campo("predio.zona", list(lb_values), "en"), NEW, RES, PERMIT,
    campo("documentos.asesor_cvs_permiso"), campo("documentos.dom_zona_incentivo_8_confirmada"))


def compat(a, b, state, note):
    by_id[a]["compatibilidad"]["pares"].append({"id": b, "estado": state, "nota": note})


for item in records:
    if item["categoria"] in {"bonificacion_urbanistica", "marco_normativo"}:
        compat(item["id"], "lguc_63_fusion", "incompatible", "Art. 184: exclusión territorial del art. 63.")
for a, b in [("aguilucho_cvs", "aguilucho_vegetal"), ("aguilucho_cvs", "aguilucho_integracion"),
             ("aguilucho_vegetal", "aguilucho_integracion")]:
    compat(a, b, "requiere_verificacion", "Sin suma automática; confirmar aplicación conjunta, parámetro y destino con DOM.")
for a, b in [("lobarnechea_cvs", "lobarnechea_laderas"),
             ("lobarnechea_cvs", "lobarnechea_laderas_cvs"), ("lobarnechea_laderas", "lobarnechea_laderas_cvs")]:
    compat(a, b, "incompatible", "Usar solo la fila conjunta publicada 5+8 para calcular el escenario acumulado, evitando repetir componentes.")
compat("ecovivienda_bancoestado", "ecovivienda_bei", "incompatible", "Líneas alternativas para una misma hipoteca.")
compat("net_billing", "esco_desempeno", "requiere_verificacion", "Derechos y pagos dependen de contrato ESCO y conexión.")
compat("aguilucho_cvs", "cvs_nueva", "compatible", "La CVS aporta la evidencia exigida por la letra a).")
compat("aguilucho_cvs", "cev_privada_nueva", "compatible", "La CEV de vivienda nueva y la CVS pueden coexistir.")
compat("corfo_credito_verde", "corfo_proinversion", "requiere_verificacion", "Verificar con el intermediario la combinación y su operación.")
compat("corfo_credito_verde", "corfo_fogain", "requiere_verificacion", "Verificar con el intermediario la combinación y su operación.")
compat("ds27_iv_pagos_adjudicados", "net_billing", "requiere_verificacion", "Confirmar bases FV, conexión y destino de excedentes.")
compat("ecovivienda_bancoestado", "subsidio_tasa_21748", "requiere_verificacion", "Aplicar tramo cotizado y cupo; evitar duplicar la rebaja de tasa.")

CASES = [
    ("hospital_valdivia_2017", "Hospital Base Valdivia", "14101", 2017,
     "Sustitución de calderas de carbón, iluminación LED y regulación térmica y de control.",
     [{"indicador": "ahorro_energia_anual", "valor": 10639035, "unidad": "kWh/año"},
      {"indicador": "ahorro_energia_relativo", "valor": 41, "unidad": "%"}],
     "declarado_oficial", "Comunicado de inauguración; sin informe de medición disponible en la fuente. No usar para dimensionar caja.",
     "Ministerio de Energía", "https://energia.gob.cl/noticias/nacional/inauguran-moderno-proyecto-de-eficiencia-energetica-en-hospital-base-de-valdivia"),
    ("hospital_uc_2019", "Hospital Clínico RED UC", "13101", 2019,
     "Recambio por calderas de condensación y modernización de central térmica mediante contrato ESCO de ahorros garantizados.",
     [{"indicador": "reduccion_costos_operacionales_estimada", "valor": 40, "unidad": "%", "tipo": "proyectado"},
      {"indicador": "ahorro_minimo_en_consumo_combustible_garantizado", "valor": 15, "unidad": "%", "tipo": "garantia_contractual_declarada"}],
     "proyectado_y_garantizado", "Ahorro esperado y garantía contractual según comunicado. No se publica verificación ex post.",
     "Ministerio de Energía", "https://www.energia.gob.cl/noticias/nacional/subsecretario-de-energia-inaugura-proyecto-de-eficiencia-energetica-que-permitira-un-ahorro-de-40-en-costos-operacionales-hospital-clinico-red-uc"),
    ("teleton_santiago", "Edificio Teletón Santiago", "13101", None,
     "Implementación de central térmica.",
     [{"indicador": "ahorro_electrico_esperado", "valor": 542399, "unidad": "kWhe"}],
     "proyectado", "La página publica ahorro esperado; validar periodo y base antes de extrapolar.",
     "AgenciaSE", "https://www.agenciase.org/programa-de-eficiencia-energetica-en-edificios-publicos/"),
    ("barros_arana_temuco", "Condominio Barros Arana, Temuco", "09101", 2013,
     "Aislación térmica exterior y cambios de ventanas de vidrio simple.",
     [{"indicador": "temperatura_interior_sin_calefaccion_en_observacion", "valor": 17, "unidad": "°C"},
      {"indicador": "temperatura_exterior_en_observacion", "valor": 13.6, "unidad": "°C"}],
     "medido_estudio", "Observación de un día y muestra acotada; se observaron puentes térmicos, humedad y CO₂. Mantener guardas de calidad del aire.",
     "Universidad Central / ENCAC", "https://boletin-faup.ucentral.cl/publicaciones_labbio/encac_2013_re-acondicionamiento_termico_en_temuco_padre_las_casas.pdf"),
    ("temuco_expost", "Evaluación de aislación residencial en Temuco", "09101", 2021,
     "Evaluación ex post del programa de aislación residencial.",
     [], "evaluacion_expost", "El estudio no detecta reducción significativa de consumo y comunica mejora en confort percibido.",
     "ANID DataCiencia / Mardones", "https://dataciencia.anid.gob.cl/article/259091"),
    ("mi_barrio_hidrico", "Mi Barrio Hídrico, Independencia", "13108", None,
     "Tratamiento de aguas grises de departamentos en dos bloques y riego por goteo mediante sistema piloto.",
     [{"indicador": "caudal_medio", "valor": 1328, "unidad": "L/día"},
      {"indicador": "balance_economico_estimado", "valor": -80000, "unidad": "CLP/año"},
      {"indicador": "superficie_verde_intervenida", "valor": 130, "unidad": "m²"}],
     "piloto_fuente_primaria", "Caudal y balance corresponden a indicadores distintos. El balance es estimado y negativo en el dossier.",
     "FONDEF / equipo ejecutor", "https://fondefsis.conicyt.cl/cgi-bin/files/SUC240130/resultados/resultado_008/DOSSIER_1.pdf"),
    ("bci_santiago_agua", "Griferías y WC, edificios Bci", "13101", 2023,
     "Renovación de artefactos sanitarios eficientes en edificios existentes.",
     [{"indicador": "reduccion_consumo_huerfanos_1134", "valor": 12, "unidad": "%"},
      {"indicador": "reduccion_consumo_bandera_250", "valor": 20, "unidad": "%"}],
     "declarado_por_operador", "Resultados reportados por Bci para primera etapa. Sin protocolo de verificación independiente publicado en la ficha.",
     "Bci / Pacto Global Chile", "https://conecta.pactoglobal.cl/casos-de-empresas/eficiencia-hidrica-en-servicios-sanitarios-en-edificios-bci/"),
]


def escribir_dataset(name, title, rows, fields, **other):
    envelope = {"dataset": name, "version": "1.0", "generado": CUT_OFF,
                "agente": "ZeroDelta / Opus y Sonnet / implementación Codex", "descripcion": title,
                "campos": fields, "registros": rows, **other}
    path = DATA / f"{name}.json"
    path.write_text(json.dumps(envelope, ensure_ascii=False, indent=2, allow_nan=False) + "\n", encoding="utf-8")
    with path.with_suffix(".csv").open("w", encoding="utf-8", newline="") as handle:
        keys = list(dict.fromkeys(key for row in rows for key in row))
        writer = csv.DictWriter(handle, fieldnames=keys, lineterminator="\n")
        writer.writeheader()
        writer.writerows({key: json.dumps(value, ensure_ascii=False, separators=(",", ":"))
                          if isinstance(value, (dict, list)) else value
                          for key, value in row.items()} for row in rows)


def generar():
    escribir_dataset("incentivos_edificios_cl", "Instrumentos ambientales, económicos y jurídicos aplicables a edificios de Chile.",
                     records, {
                         "id": "Clave estable del instrumento o variante.",
                         "estado": "Estado al corte, con periodos cuando se verificó su delimitación.",
                         "periodos": "Ventanas inclusivas en el calendario civil con estado por ventana.",
                         "regla": "Árbol trivalente de requisitos y comprobaciones documentales.",
                         "monto": "Magnitud urbanística, techo, fórmula o cotización según el instrumento.",
                         "compatibilidad": "Notas y pares verificados o pendientes. Ausencia de par implica revisión.",
                         "fuentes": "Claves del registro de fuentes y localizadores primarios de este archivo.",
                         "flujos_permitidos": "Categorías admisibles para flujos financieros vinculados.",
                     }, fuentes=sources)
    cases = [{"id": key, "nombre": name, "cut": cut, "anio_dato": year, "medidas": works,
              "resultados": results, "tipo_evidencia": quality, "supuestos": note,
              "fuente": org, "url": url, "fecha_consulta": CUT_OFF}
             for key, name, cut, year, works, results, quality, note, org, url in CASES]
    escribir_dataset("incentivos_casos_rehabilitacion_cl", "Intervenciones reales de edificios existentes y evidencia de resultados.",
                     cases, {"cut": "Código único territorial de comuna.", "anio_dato": "Año del caso, si publicado.",
                             "resultados": "Indicadores con valor y unidad.", "tipo_evidencia": "Medición, proyección o declaración.",
                             "supuestos": "Límites de uso de la evidencia."})
    print(f"{len(records)} fichas y {len(cases)} casos.")


if __name__ == "__main__":
    generar()
