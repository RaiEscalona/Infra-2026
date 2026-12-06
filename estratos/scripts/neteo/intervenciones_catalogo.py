"""Genera data/neteo/intervenciones.json: catálogo de tipologías de intervención biofílica para el generador de NETEO.

Uso: python3 scripts/neteo/intervenciones_catalogo.py
Sin dependencias. Los costos y efectos llevan fuente o la marca `estimado` con el método.
Fuentes numeradas en FUENTES (al final del JSON) y referenciadas por clave.
"""
import json
from pathlib import Path

RAIZ = Path(__file__).resolve().parents[2]
SALIDA = RAIZ / "data/neteo/intervenciones.json"

UF = 41474.35  # CLP, 05-12-2026, data/neteo/costos/raw/mindicador.json
USD = 1026.1   # CLP, dólar observado 04-12-2026, misma fuente

# --- Riego: método explícito (WUCOLS + ET0 de Santiago) -------------------------------------------
# riego (m3/m2/año) = (KL * ET0 - Pe) / 1000, con ET0 y Pe tomados de data/neteo/coeficientes.json.
ET0, PE = 1250, 143  # coeficientes.json: et0_anual_santiago_mm=1250; pp_anual 286,3 × precipitacion_efectiva_frac 0,5
KL = {"VL": (0.0, 0.1), "L": (0.1, 0.3), "M": (0.4, 0.6), "H": (0.7, 0.9)}


def riego(cat, factor=1.0):
    lo, hi = KL[cat]
    r = [max(0.0, (k * ET0 - PE) / 1000 * factor) for k in (lo, hi)]
    return [round(r[0], 2), round(r[1], 2)]


def costo(rango, unidad, fuente, estimado, metodo="", anio=2026):
    lo, hi = rango
    return {
        "moneda": "CLP", "unidad": unidad, "rango": [lo, hi], "central": round((lo + hi) / 2, -2),
        "rango_uf": [round(lo / UF, 3), round(hi / UF, 3)], "anio": anio,
        "fuente": fuente, "estimado": estimado, "metodo": metodo,
    }


def mat(nombre, hexa, rug=0.8, met=0.0):
    return {"nombre": nombre, "hex": hexa, "rugosidad": rug, "metalico": met}


M = {
    "hormigon": mat("hormigón visto claro", "#c9c4bb", 0.9),
    "madera": mat("madera (pino radiata termotratado / CLT)", "#9c7a54", 0.7),
    "ladrillo": mat("ladrillo artesanal", "#a0522d", 0.9),
    "piedra": mat("piedra de cantera gris rosada", "#b8a89a", 0.95),
    "bolon": mat("bolón de río", "#8f8a80", 0.85),
    "cobre_patina": mat("cobre con pátina", "#5e9c8a", 0.5, 0.8),
    "cobre": mat("cobre nuevo", "#b87333", 0.35, 1.0),
    "acero_inox": mat("cable de acero inoxidable", "#b9bec4", 0.3, 1.0),
    "corten": mat("acero corten", "#8a4b2a", 0.8, 0.6),
    "grava": mat("gravilla de río", "#a39b8b", 1.0),
    "maicillo": mat("maicillo compactado", "#c8b48a", 1.0),
    "sustrato": mat("sustrato mineral liviano", "#6b5440", 1.0),
    "agua": mat("lámina de agua", "#4f7f8c", 0.05),
    "pv": mat("módulo fotovoltaico", "#1d2a3a", 0.15, 0.3),
    "blanco_frio": mat("membrana o pintura de alta reflectancia", "#f1efe9", 0.6),
    "adoquin_perm": mat("adoquín de hormigón con junta abierta", "#a8a29a", 0.9),
    "vidrio": mat("vidrio", "#9fb7c0", 0.05, 0.1),
}

# Ids de especies: deben existir en data/neteo/especies.json (el script valida al final si el archivo está).
CASOS = "investigacion/neteo/arquitectura_biofilica.md"

I = []


def add(**kw):
    I.append(kw)


# ================================================================== FACHADA
add(
    id="fachada_trepadora_cables", nombre="Fachada verde de trepadoras sobre cables", categoria="fachada",
    descripcion="Trepadoras enraizadas en suelo o jardinera al pie, guiadas por una malla de cables de acero separada 10–20 cm del muro. "
                "La forma más barata y de menor agua de verde vertical; tarda 3–5 años en cubrir.",
    unidad="m2 de fachada cubierta",
    forma_3d={"geometria": "malla_cables", "parametros": {"separacion_muro_m": 0.15, "paso_cables_m": [0.3, 0.5], "altura_max_m": 15,
              "cobertura_objetivo": [0.4, 0.7], "patron": "bandas verticales alternadas con muro visible"},
              "materiales": [M["acero_inox"], M["corten"]],
              "vegetacion": {"estratos": ["trepadora"], "especies_sugeridas": ["soldadito", "clavel_del_campo", "voqui", "hardenbergia", "parthenocissus"],
                             "distribucion": "plantas cada 1–1,5 m al pie; crecimiento de abajo hacia arriba animado por años",
                             "densidad_follaje": 0.6},
              "animacion": "cobertura crece 25 %/año hasta el objetivo; Parthenocissus enrojece en abril y pierde hoja en junio"},
    costo=costo([45000, 120000], "m2", "estimado", True,
                "Estimado por partidas (cables inox, anclajes, plantas, jardinera al pie), sin cotización verificada; "
                "reemplazar con cotización chilena."),
    mantencion={"clp_m2_anio": [3000, 8000], "estimado": True, "tareas": "poda y guiado 2 veces al año desde plataforma"},
    agua={"wucols": "L", "riego_m3_m2_anio": riego("L", 0.5), "fuentes_permitidas": ["aguas_grises_tratadas", "lluvia", "potable"],
          "nota": "riego por goteo solo en el pie; factor 0,5 porque la superficie regada es la jardinera, no la fachada"},
    efectos_por_unidad={
        "dT_superficie_muro_C": [5, 15], "dT_aire_junto_muro_C": [0.5, 2.0],
        "ahorro_enfriamiento_interior": "bajo a medio, mayor en fachadas poniente",
        "co2e_kg_anio": None, "escorrentia_coef": None, "mp": "captura de MP en follaje; magnitud incierta",
        "biodiversidad": {"factor_biotopo": 0.5, "habitat": ["néctar para picaflor (Mutisia, Tropaeolum)", "refugio de insectos"]},
        "fuente": ["perez2014"], "confianza": "estimado",
    },
    mapeo_evaluador={"campo": "Edificio.fachadaVerdeM2", "valor": "área cubierta"},
    restricciones={"orientacion_preferida": ["poniente", "norte"], "sol_min_h_verano": 4, "altura_max_m": 15,
                   "carga_kg_m2": [5, 15], "requiere": "suelo o jardinera al pie (≥ 0,4 m de ancho)", "normativa": [
                       "OGUC: no invadir antejardín ni vereda más allá de lo permitido", "copropiedad: acuerdo de asamblea en edificios"]},
    compatibilidades={"combina_bien": ["calle_arbol_columnar", "techo_extensivo_sedum_nativas", "fachada_nidales_integrados", "agua_reuso_aguas_grises"],
                      "excluye": ["fachada_muro_vivo_modular"]},
    patrones_biofilicos=[1, 3, 6, 7, 9], casos=["Oasia Hotel (21 trepadoras)", "Medellín corredores verdes"],
)

add(
    id="fachada_medianero_ciego_verde", nombre="Muro medianero ciego reverdecido", categoria="fachada",
    descripcion="Los medianeros ciegos de torres en Santiago centro y Estación Central (muros sin ventanas de decenas de metros) se cubren con "
                "autoadherentes o cables. Es una superficie enorme que hoy solo calienta y no tiene otro uso.",
    unidad="m2 de muro",
    forma_3d={"geometria": "plano_vertical_con_textura", "parametros": {"cobertura_objetivo": [0.5, 0.9], "bordes": "irregulares, sin rectángulo perfecto",
              "altura_efectiva_m": [6, 25]},
              "materiales": [M["hormigon"]],
              "vegetacion": {"estratos": ["trepadora"], "especies_sugeridas": ["parthenocissus", "hardenbergia", "soldadito"],
                             "distribucion": "manchas desde el pie con alturas desiguales (silueta de 'llama')", "densidad_follaje": 0.75},
              "animacion": "rojo otoñal en Parthenocissus (mar–may), muro desnudo en invierno"},
    costo=costo([25000, 70000], "m2", "estimado", True,
                "Plantas autoadherentes al pie con jardinera; sin malla hasta ~10 m, con cables sobre eso. Estimado como 50–60 % de la fachada con cables."),
    mantencion={"clp_m2_anio": [1500, 5000], "estimado": True, "tareas": "poda de bordes de ventanas vecinas y canaletas"},
    agua={"wucols": "L", "riego_m3_m2_anio": riego("L", 0.3), "fuentes_permitidas": ["aguas_grises_tratadas", "lluvia", "potable"]},
    efectos_por_unidad={"dT_superficie_muro_C": [5, 15], "dT_aire_junto_muro_C": [0.5, 2.0], "co2e_kg_anio": None,
                        "biodiversidad": {"factor_biotopo": 0.5, "habitat": ["refugio de insectos y aves pequeñas"]},
                        "fuente": ["perez2014"], "confianza": "estimado"},
    mapeo_evaluador={"campo": "Edificio.fachadaVerdeM2", "valor": "área cubierta"},
    restricciones={"orientacion_preferida": ["poniente", "norte", "oriente"], "requiere": "muro sin vanos; autorización del propietario del muro",
                   "evitar": "autoadherentes sobre estuco deteriorado o patrimonio (CMN)", "normativa": ["Ley 17.288 si es inmueble protegido"]},
    compatibilidades={"combina_bien": ["parque_plaza_bolsillo", "suelo_despavimentacion"], "excluye": []},
    patrones_biofilicos=[1, 7], casos=["Medianeros de Santiago centro (oportunidad, sin caso piloto verificado)"],
)

add(
    id="fachada_jardineras_balcon", nombre="Jardineras lineales en antepechos", categoria="fachada",
    descripcion="Jardineras continuas de 40–60 cm en balcones o antepechos, cada piso o cada 2–3 pisos, con arbustos y colgantes. "
                "Rompe la verticalidad con bandas horizontales verdes (lógica del Bosco Verticale a escala de bolsillo).",
    unidad="m lineal",
    forma_3d={"geometria": "jardinera_lineal", "parametros": {"ancho_m": [0.4, 0.6], "alto_m": 0.5, "cada_n_pisos": [1, 3], "voladizo_m": [0, 0.3]},
              "materiales": [M["corten"], M["hormigon"], M["madera"]],
              "vegetacion": {"estratos": ["arbusto", "colgante", "herbacea"],
                             "especies_sugeridas": ["romerillo", "salvia_blanca", "tupa", "pata_de_guanaco", "soldadito", "alstroemeria"],
                             "distribucion": "manchas de 3–5 plantas por especie, colgantes en el borde exterior", "densidad_follaje": 0.7}},
    costo=costo([90000, 220000], "m lineal", "estimado", True,
                "Jardinera metálica o de hormigón prefabricado + sustrato + goteo + plantas; estimado por partidas (ver método en arquitectura_biofilica.md)."),
    mantencion={"clp_ml_anio": [5000, 15000], "estimado": True, "tareas": "por el residente; revisión de goteo y drenaje 2 veces al año"},
    agua={"wucols": "L", "riego_m3_ml_anio": riego("L", 0.5), "fuentes_permitidas": ["aguas_grises_tratadas", "lluvia", "potable"]},
    efectos_por_unidad={"dT_superficie_muro_C": [2, 8], "co2e_kg_anio": None,
                        "biodiversidad": {"factor_biotopo": 0.5, "habitat": ["corredor vertical de polinizadores"]},
                        "fuente": ["perez2014"], "confianza": "estimado"},
    mapeo_evaluador={"campo": "Edificio.fachadaVerdeM2", "valor": "m lineal × 0,8 m (franja verde equivalente)"},
    restricciones={"carga_kg_ml": [150, 300], "requiere": "verificación estructural del balcón", "altura_max_m": None,
                   "normativa": ["copropiedad", "OGUC: elementos salientes sobre línea oficial"]},
    compatibilidades={"combina_bien": ["fachada_trepadora_cables", "agua_reuso_aguas_grises", "techo_semiintensivo_pradera_nativa"], "excluye": []},
    patrones_biofilicos=[1, 2, 7, 10], casos=["Bosco Verticale", "Parkroyal Collection Pickering"],
)

add(
    id="fachada_muro_vivo_modular", nombre="Muro vivo modular (jardín vertical hidropónico o con sustrato)", categoria="fachada",
    descripcion="Módulos con sustrato o fieltro y riego automatizado que cubren el muro completo. Impacto visual máximo pero costo y agua altos: "
                "el generador lo usa solo como acento (accesos, plazas), nunca como cobertura masiva.",
    unidad="m2",
    forma_3d={"geometria": "panel_modular", "parametros": {"modulo_m": [0.5, 0.5], "espesor_m": 0.2, "area_max_por_edificio_m2": 120},
              "materiales": [M["corten"]],
              "vegetacion": {"estratos": ["herbacea", "cubresuelo", "arbusto_pequeno"],
                             "especies_sugeridas": ["pata_de_guanaco", "sedum", "frankenia", "tupa", "alstroemeria", "oxalis"],
                             "distribucion": "ondas diagonales de color (drifts), nunca cuadrícula", "densidad_follaje": 0.95}},
    costo=costo([350000, 900000], "m2", "estimado", True,
                "Rango de mercado de jardines verticales instalados; reemplazar con cotización chilena (ver arquitectura_biofilica.md, Parte C)."),
    mantencion={"clp_m2_anio": [30000, 80000], "estimado": True, "tareas": "mensual: riego, nutrientes, reposición 5–15 % de plantas/año"},
    agua={"wucols": "M", "riego_m3_m2_anio": riego("M", 1.2), "fuentes_permitidas": ["aguas_grises_tratadas", "lluvia"],
          "nota": "factor 1,2 por exposición vertical y bajo volumen de sustrato; prohibido con agua potable en el generador"},
    efectos_por_unidad={"dT_superficie_muro_C": [10, 17], "dT_aire_junto_muro_C": [1, 3], "co2e_kg_anio": None,
                        "biodiversidad": {"factor_biotopo": 0.5, "habitat": ["néctar"]}, "fuente": ["perez2014"], "confianza": "estimado"},
    mapeo_evaluador={"campo": "Edificio.fachadaVerdeM2", "valor": "área"},
    restricciones={"carga_kg_m2": [60, 120], "requiere": "agua no potable disponible y mantención contratada", "max_fraccion_verde_zona": 0.05},
    compatibilidades={"combina_bien": ["agua_reuso_aguas_grises", "agua_cosecha_lluvia", "parque_plaza_bolsillo"], "excluye": ["fachada_trepadora_cables"]},
    patrones_biofilicos=[1, 2, 7, 8], casos=["Jewel Changi (acento)", "muros vivos en Santiago (ver casos Chile)"],
)

add(
    id="fachada_celosia_trepadora", nombre="Doble piel de celosía de madera o cobre con trepadoras caducas", categoria="fachada",
    descripcion="Celosía exterior separada 0,6–1 m de la fachada poniente, con trepadoras caducas: sombra en verano y sol en invierno. "
                "Crea un pasillo de mantención y lectura arquitectónica fuerte (estructura recta, vegetación libre).",
    unidad="m2 de celosía",
    forma_3d={"geometria": "celosia", "parametros": {"separacion_m": [0.6, 1.0], "lamas_paso_m": 0.12, "lamas": "verticales", "pisos": [1, 6]},
              "materiales": [M["madera"], M["cobre_patina"]],
              "vegetacion": {"estratos": ["trepadora"], "especies_sugeridas": ["parthenocissus", "clavel_del_campo", "soldadito"],
                             "distribucion": "cada 1,2 m desde jardinera al pie", "densidad_follaje": 0.5}},
    costo=costo([180000, 400000], "m2", "estimado", True, "Estructura metálica + lamas de madera termotratada o cobre + plantas; estimado por partidas."),
    mantencion={"clp_m2_anio": [4000, 10000], "estimado": True},
    agua={"wucols": "L", "riego_m3_m2_anio": riego("L", 0.4), "fuentes_permitidas": ["aguas_grises_tratadas", "lluvia", "potable"]},
    efectos_por_unidad={"dT_superficie_muro_C": [8, 15], "ahorro_enfriamiento_interior": "medio a alto en poniente", "co2e_kg_anio": None,
                        "fuente": ["perez2014"], "confianza": "estimado"},
    mapeo_evaluador={"campo": "Edificio.fachadaVerdeM2 y Edificio.envolvente='mejorada'", "valor": "área"},
    restricciones={"orientacion_preferida": ["poniente", "norte"], "requiere": "fundación propia o anclaje a losas",
                   "normativa": ["OGUC: distanciamientos y rasantes si sobresale"]},
    compatibilidades={"combina_bien": ["edificio_reuso_adaptativo", "techo_biosolar"], "excluye": []},
    patrones_biofilicos=[1, 3, 6, 9, 12], casos=["Kampung Admiralty (lógica de sombra)", "WOHA en general"],
)

add(
    id="fachada_nidales_integrados", nombre="Nidales y refugios integrados en fachada", categoria="fachada",
    descripcion="Ladrillos-nido y cajas para aves de cavidad (golondrina chilena, chercán), murciélagos insectívoros y abejas nativas solitarias, "
                "integrados en la albañilería. Barato, invisible si se hace bien, y la forma más directa de 'traer fauna'.",
    unidad="unidad",
    forma_3d={"geometria": "caja_empotrada", "parametros": {"tamano_m": [0.25, 0.25, 0.2], "altura_min_m": 3, "agrupacion": "3–6 juntas bajo alero"},
              "materiales": [M["ladrillo"], M["madera"]], "vegetacion": None},
    costo=costo([15000, 60000], "unidad", "estimado", True, "Rango de nidales comerciales y fabricación local; estimado."),
    mantencion={"clp_unidad_anio": [0, 5000], "estimado": True, "tareas": "limpieza anual fuera de temporada de nidificación"},
    agua={"wucols": None, "riego_m3_anio": 0},
    efectos_por_unidad={"biodiversidad": {"habitat": ["aves de cavidad", "murciélagos insectívoros (control de mosquitos)", "abejas solitarias"]},
                        "confianza": "estimado"},
    mapeo_evaluador={"campo": "biodiversidad (bonificación de hábitat)", "valor": "n unidades"},
    restricciones={"orientacion_preferida": ["oriente", "sur"], "evitar": "poniente expuesto (sobrecalentamiento)", "altura_min_m": 3},
    compatibilidades={"combina_bien": ["fachada_trepadora_cables", "parque_bosque_esclerofilo", "calle_luz_calida_rasante"], "excluye": []},
    patrones_biofilicos=[2, 7], casos=["Programas de nidales en Londres y Berlín (referencia general)"],
)

add(
    id="fachada_parasol_fotovoltaico", nombre="Parasoles fotovoltaicos en fachada", categoria="fachada",
    descripcion="Lamas horizontales con módulos FV sobre ventanas norte: sombra de verano y energía. Se combina con jardineras bajo cada lama.",
    unidad="kWp",
    forma_3d={"geometria": "lamas_horizontales", "parametros": {"profundidad_m": [0.6, 1.0], "inclinacion_grados": [15, 30], "cada_piso": True},
              "materiales": [M["pv"], M["acero_inox"]], "vegetacion": None},
    costo=costo([1100000, 1900000], "kWp", "estimado", True,
                "Estimado como FV en techo × 1,5–2 por estructura en voladizo; ver costo base de techo_solar_fv."),
    mantencion={"clp_kwp_anio": [10000, 25000], "estimado": True},
    agua={"riego_m3_anio": 0, "nota": "limpieza de módulos 2–4 veces al año"},
    efectos_por_unidad={"energia_kwh_kwp_anio": [1000, 1300], "co2e_kg_anio": "energia × factor_red (coeficientes.json)",
                        "fuente": ["pvgis_santiago"], "confianza": "modelado",
                        "nota": "rendimiento vertical/semi-vertical menor que en techo (1.552 kWh/kWp a 20°); 65–85 % estimado"},
    mapeo_evaluador={"campo": "Edificio.pvKWp", "valor": "kWp"},
    restricciones={"orientacion_preferida": ["norte"], "sol_min_h_invierno": 3},
    compatibilidades={"combina_bien": ["fachada_jardineras_balcon"], "excluye": ["fachada_celosia_trepadora"]},
    patrones_biofilicos=[6], casos=[],
)

# ================================================================== TECHO
add(
    id="techo_extensivo_sedum_nativas", nombre="Techo verde extensivo de suculentas y nativas", categoria="techo",
    descripcion="Sustrato mineral de 8–12 cm con Sedum, pata de guanaco, Frankenia y bulbos nativos. No transitable. Riego solo de establecimiento "
                "y de rescate en verano. Mosaico de manchas de color con caminos de grava de mantención.",
    unidad="m2",
    forma_3d={"geometria": "capa_sobre_losa", "parametros": {"espesor_sustrato_m": [0.08, 0.12], "borde_grava_m": 0.5, "pendiente_max_grados": 30},
              "materiales": [M["sustrato"], M["grava"]],
              "vegetacion": {"estratos": ["cubresuelo", "suculenta", "bulbo"], "especies_sugeridas": ["sedum", "pata_de_guanaco", "frankenia", "oxalis", "bulbine"],
                             "distribucion": "drifts de 4–10 m² por especie, 3 a 5 especies por techo", "densidad_follaje": 0.8},
              "animacion": "magenta de pata de guanaco (oct–dic), Sedum rojizo en verano seco"},
    costo=costo([45000, 90000], "m2", "estimado (pendiente fuente chilena)", True,
                "Rango típico de techo extensivo instalado (membrana antiraíz + drenaje + sustrato + plantas); ver arquitectura_biofilica.md, Parte C para cotizaciones locales."),
    mantencion={"clp_m2_anio": [2000, 6000], "estimado": True, "tareas": "2–4 visitas/año: deshierbe, fertilización ligera"},
    agua={"wucols": "VL", "riego_m3_m2_anio": [0.05, 0.15],
          "nota": "estimado: en Santiago hace falta riego de rescate en ene–feb; el sustrato mineral evita riego permanente",
          "fuentes_permitidas": ["lluvia", "aguas_grises_tratadas", "potable"]},
    efectos_por_unidad={"dT_superficie_techo_C": [15, 25], "dT_aire_C": [0.3, 3.0], "co2e_kg_m2_secuestro_2anios": 1.4,
                        "escorrentia_retenida_frac_anual": [0.5, 0.8], "escorrentia_coef": [0.3, 0.5],
                        "biodiversidad": {"factor_biotopo": 0.7, "habitat": ["abejas nativas", "insectos"]},
                        "fuente": ["epa_heat", "santamouris2014", "getter2009", "berndtsson2010"], "confianza": "estimado",
                        "nota": "secuestro de Getter et al. (Sedum, Michigan) ≈ 375 gC/m² en 2 años; es marginal frente al efecto térmico y de agua"},
    mapeo_evaluador={"campo": "Edificio.techo.tipo", "valor": "verde_extensivo"},
    restricciones={"carga_kg_m2_saturado": [80, 150], "pendiente_max_grados": 30, "requiere": "impermeabilización en buen estado; acceso para mantención",
                   "normativa": ["verificación estructural de losa existente"]},
    compatibilidades={"combina_bien": ["techo_biosolar", "fachada_trepadora_cables", "agua_cosecha_lluvia"], "excluye": ["techo_frio_alto_albedo"]},
    patrones_biofilicos=[1, 7], casos=["CopenHill (10.000 m²)", "techos verdes en Santiago"],
)

add(
    id="techo_semiintensivo_pradera_nativa", nombre="Techo pradera nativa (semi-intensivo)", categoria="techo",
    descripcion="Sustrato de 15–25 cm con gramíneas (coirón), alstroemerias, añañucas y arbustos bajos. Parcialmente transitable con terraza de madera. "
                "Se ve dorado y en movimiento en verano (patrón 'estímulos no rítmicos').",
    unidad="m2",
    forma_3d={"geometria": "capa_sobre_losa_con_montículos", "parametros": {"espesor_sustrato_m": [0.15, 0.25], "montículos_m": [0.2, 0.4],
              "fraccion_terraza": [0.15, 0.3]},
              "materiales": [M["sustrato"], M["madera"], M["grava"]],
              "vegetacion": {"estratos": ["gramineas", "herbacea", "arbusto_bajo"], "especies_sugeridas": ["coiron", "alstroemeria", "pata_de_guanaco", "romerillo", "salvia_blanca", "tupa"],
                             "distribucion": "matriz de coirón (60 %) con manchas de flor", "densidad_follaje": 0.75}},
    costo=costo([80000, 150000], "m2", "estimado", True, "Interpolado entre extensivo e intensivo; pendiente fuente chilena."),
    mantencion={"clp_m2_anio": [4000, 10000], "estimado": True},
    agua={"wucols": "L", "riego_m3_m2_anio": riego("L"), "fuentes_permitidas": ["lluvia", "aguas_grises_tratadas", "potable"]},
    efectos_por_unidad={"dT_superficie_techo_C": [15, 25], "dT_aire_C": [0.3, 3.0], "escorrentia_retenida_frac_anual": [0.6, 0.85],
                        "escorrentia_coef": [0.2, 0.4], "biodiversidad": {"factor_biotopo": 0.7, "habitat": ["abejas nativas", "mariposas", "aves granívoras"]},
                        "fuente": ["epa_heat", "santamouris2014", "berndtsson2010"], "confianza": "estimado"},
    mapeo_evaluador={"campo": "Edificio.techo.tipo", "valor": "verde_extensivo (sustrato > 15 cm: usar intensivo si el evaluador lo distingue)"},
    restricciones={"carga_kg_m2_saturado": [150, 300], "pendiente_max_grados": 10},
    compatibilidades={"combina_bien": ["fachada_jardineras_balcon", "agua_cosecha_lluvia", "techo_biosolar"], "excluye": []},
    patrones_biofilicos=[1, 3, 4, 7, 11], casos=["Parkroyal Pickering (terrazas)", "Biblioteca degli Alberi (praderas)"],
)

add(
    id="techo_intensivo_huerto", nombre="Techo huerto comunitario", categoria="techo",
    descripcion="Bancales elevados de 40–60 cm, compostera, invernadero liviano y zona de estar. Programa social: lo usan los vecinos del edificio.",
    unidad="m2",
    forma_3d={"geometria": "bancales", "parametros": {"alto_bancal_m": [0.4, 0.6], "ancho_bancal_m": 1.2, "pasillo_m": 0.8, "pergola": True},
              "materiales": [M["madera"], M["corten"], M["grava"]],
              "vegetacion": {"estratos": ["herbacea_comestible", "arbusto"], "especies_sugeridas": ["maqui", "boldo", "salvia_blanca"],
                             "distribucion": "bancales paralelos orientados norte-sur, borde perimetral de aromáticas", "densidad_follaje": 0.6}},
    costo=costo([120000, 250000], "m2", "estimado", True, "Bancales + impermeabilización + riego + baranda; estimado por partidas."),
    mantencion={"clp_m2_anio": [2000, 8000], "estimado": True, "tareas": "comunitaria; coordinación con junta de vecinos o comité"},
    agua={"wucols": "M", "riego_m3_m2_anio": riego("M"), "fuentes_permitidas": ["lluvia", "aguas_grises_tratadas", "potable"]},
    efectos_por_unidad={"dT_superficie_techo_C": [10, 25], "escorrentia_coef": [0.3, 0.5], "alimentos_kg_m2_anio": None,
                        "biodiversidad": {"factor_biotopo": 0.7, "habitat": ["polinizadores"]}, "fuente": ["epa_heat"], "confianza": "estimado"},
    mapeo_evaluador={"campo": "Edificio.techo.tipo", "valor": "verde_intensivo"},
    restricciones={"carga_kg_m2_saturado": [400, 700], "requiere": "acceso por escalera común, baranda 1,1 m", "pendiente_max_grados": 3},
    compatibilidades={"combina_bien": ["agua_cosecha_lluvia", "techo_solar_fv", "parque_huerto_comunitario"], "excluye": []},
    patrones_biofilicos=[1, 2, 7, 11], casos=["Kampung Admiralty (huerto comunitario en terraza)"],
)

add(
    id="techo_bosquete_podio", nombre="Bosquete sobre podio o estacionamiento subterráneo", categoria="techo",
    descripcion="Losas de podio y techos de estacionamientos subterráneos (muy comunes en Santiago) con 0,8–1,2 m de suelo y árboles pequeños "
                "nativos (boldo, maitén, litre, quillay joven): un parque elevado. Es intensivo y requiere estructura diseñada para eso.",
    unidad="m2",
    forma_3d={"geometria": "losa_con_montículos_y_arboles", "parametros": {"espesor_suelo_m": [0.8, 1.2], "arboles_cada_m2": [25, 50], "senderos": "curvos"},
              "materiales": [M["sustrato"], M["madera"], M["piedra"]],
              "vegetacion": {"estratos": ["arbol_pequeno", "arbusto", "gramineas", "cubresuelo"],
                             "especies_sugeridas": ["boldo", "maiten", "naranjillo", "quillay", "colliguay", "huingan", "coiron", "alstroemeria"],
                             "distribucion": "árboles en grupos de 3 sobre columnas; arbustos en borde", "densidad_follaje": 0.7}},
    costo=costo([250000, 500000], "m2", "estimado", True, "Rango de techo intensivo con árboles; sin refuerzo estructural (eso es aparte y caso a caso)."),
    mantencion={"clp_m2_anio": [6000, 15000], "estimado": True},
    agua={"wucols": "L", "riego_m3_m2_anio": riego("L"), "fuentes_permitidas": ["lluvia", "aguas_grises_tratadas", "potable"]},
    efectos_por_unidad={"dT_superficie_techo_C": [15, 30], "dT_aire_C": [0.5, 2.0], "co2e_kg_m2copa_anio": 1.03,
                        "escorrentia_coef": [0.1, 0.3], "biodiversidad": {"factor_biotopo": 0.7, "habitat": ["aves", "polinizadores"]},
                        "fuente": ["nowak2013", "epa_heat"], "confianza": "estimado"},
    mapeo_evaluador={"campo": "Edificio.techo.tipo='verde_intensivo' + Arbol[] sobre la losa", "valor": "área + árboles"},
    restricciones={"carga_kg_m2_saturado": [1000, 1500], "requiere": "diseño estructural (obra nueva) o refuerzo verificado", "pendiente_max_grados": 5},
    compatibilidades={"combina_bien": ["edificio_podio_escalonado", "agua_cosecha_lluvia", "parque_sendero_misterio"], "excluye": ["techo_solar_fv"]},
    patrones_biofilicos=[1, 4, 7, 10, 11, 12], casos=["Kampung Admiralty", "Gardens by the Bay (escala)"],
)

add(
    id="techo_frio_alto_albedo", nombre="Techo frío de alta reflectancia", categoria="techo",
    descripcion="Membrana o pintura blanca de alta reflectancia solar (albedo 0,6–0,8 frente a 0,1–0,2 de un techo oscuro). "
                "La alternativa barata donde la losa no soporta un techo verde. Se ve bien con un patrón de color claro, no blanco puro uniforme.",
    unidad="m2",
    forma_3d={"geometria": "capa_sobre_losa", "parametros": {"albedo": [0.6, 0.8]}, "materiales": [M["blanco_frio"]], "vegetacion": None},
    costo=costo([8000, 25000], "m2", "estimado", True, "Pintura elastomérica reflectante o membrana blanca aplicada; estimado de precios de retail de pinturas."),
    mantencion={"clp_m2_anio": [500, 2000], "estimado": True, "tareas": "lavado; la reflectancia cae con el polvo (Santiago: lavar 1 vez al año)"},
    agua={"riego_m3_anio": 0},
    efectos_por_unidad={"dT_superficie_techo_C": [20, 28], "dT_aire_C_por_0_1_albedo_ciudad": 0.3, "co2e_kg_anio": "ahorro de enfriamiento × factor red",
                        "escorrentia_coef": [0.9, 0.95], "biodiversidad": {"factor_biotopo": 0.0},
                        "fuente": ["epa_cool", "santamouris2014"], "confianza": "estimado",
                        "nota": "EPA: un techo frío puede estar > 50 °F (28 °C) más frío; Santamouris 2014: +0,1 de albedo urbano ≈ −0,3 °C de aire medio"},
    mapeo_evaluador={"campo": "Edificio.techo.tipo", "valor": "frio"},
    restricciones={"evitar": "techos visibles desde pisos altos vecinos (deslumbramiento)", "carga_kg_m2": [1, 3]},
    compatibilidades={"combina_bien": ["techo_solar_fv"], "excluye": ["techo_extensivo_sedum_nativas"]},
    patrones_biofilicos=[], casos=[],
)

add(
    id="techo_solar_fv", nombre="Techo solar fotovoltaico", categoria="techo",
    descripcion="Módulos FV inclinados a 20° hacia el norte. En Santiago es la intervención que más netea carbono operacional por peso invertido.",
    unidad="kWp (≈ 5–6 m² de techo por kWp)",
    forma_3d={"geometria": "filas_de_modulos", "parametros": {"inclinacion_grados": 20, "azimut": "norte", "separacion_filas_m": [1.5, 2.5], "m2_por_kwp": [5, 6]},
              "materiales": [M["pv"], M["acero_inox"]], "vegetacion": None},
    costo=costo([700000, 1100000], "kWp", "estimado (pendiente fuente chilena)", True,
                "Rango de mercado de sistemas residenciales/comerciales on-grid instalados en Chile; ver arquitectura_biofilica.md, Parte C."),
    mantencion={"clp_kwp_anio": [8000, 20000], "estimado": True, "tareas": "limpieza 2–4 veces al año (polvo de Santiago), inversor a 10–12 años"},
    agua={"riego_m3_anio": 0, "nota": "agua de limpieza ~ marginal"},
    efectos_por_unidad={"energia_kwh_kwp_anio": 1552, "co2e_kg_anio": "1552 × factor_red_kgCO2_kWh (coeficientes.json)",
                        "fuente": ["pvgis_santiago"], "confianza": "modelado"},
    mapeo_evaluador={"campo": "Edificio.techo.tipo='solar_pv' y Edificio.pvKWp", "valor": "kWp"},
    restricciones={"sol_min_h_invierno": 4, "sombra_max_frac": 0.1, "carga_kg_m2": [15, 25], "normativa": ["Ley 21.118 Net Billing (generación distribuida)"]},
    compatibilidades={"combina_bien": ["techo_biosolar", "techo_frio_alto_albedo", "techo_intensivo_huerto"], "excluye": ["techo_bosquete_podio"]},
    patrones_biofilicos=[], casos=["CopenHill (energía)", "Gardens by the Bay (Supertrees con FV)"],
)

add(
    id="techo_biosolar", nombre="Techo biosolar (FV elevada sobre techo verde nativo)", categoria="techo",
    descripcion="Módulos FV elevados 40–80 cm sobre un techo extensivo: la vegetación enfría los módulos (más rendimiento) y la sombra parcial "
                "permite especies que no aguantarían el sol pleno de enero. La combinación es mejor que cada parte por separado.",
    unidad="m2 de techo",
    forma_3d={"geometria": "filas_de_modulos_elevados_sobre_capa", "parametros": {"altura_modulos_m": [0.4, 0.8], "cobertura_fv": [0.4, 0.6], "espesor_sustrato_m": [0.08, 0.15]},
              "materiales": [M["pv"], M["sustrato"], M["grava"]],
              "vegetacion": {"estratos": ["cubresuelo", "suculenta", "herbacea"], "especies_sugeridas": ["sedum", "pata_de_guanaco", "oxalis", "frankenia", "alstroemeria"],
                             "distribucion": "especies de sombra bajo módulos, de sol entre filas", "densidad_follaje": 0.75}},
    costo=costo([110000, 190000], "m2", "estimado", True, "Suma de techo extensivo + FV (≈ 0,1 kWp/m² con cobertura 50 %) + sobrecosto de estructura elevada ~10–20 %."),
    mantencion={"clp_m2_anio": [3000, 8000], "estimado": True},
    agua={"wucols": "VL", "riego_m3_m2_anio": [0.03, 0.12], "fuentes_permitidas": ["lluvia", "aguas_grises_tratadas", "potable"]},
    efectos_por_unidad={"energia_kwh_m2_anio": [140, 170], "ganancia_rendimiento_fv_frac": [0.01, 0.08], "dT_superficie_techo_C": [15, 25],
                        "escorrentia_coef": [0.3, 0.5], "biodiversidad": {"factor_biotopo": 0.7, "habitat": ["insectos", "abejas nativas"]},
                        "fuente": ["pvgis_santiago", "biosolar_lit"], "confianza": "estimado",
                        "nota": "energía = 0,1 kWp/m² × 1.552 × (1 + ganancia); la ganancia por enfriamiento varía mucho en la literatura"},
    mapeo_evaluador={"campo": "Edificio.techo.tipo", "valor": "verde_solar"},
    restricciones={"carga_kg_m2_saturado": [100, 180], "sol_min_h_invierno": 4, "pendiente_max_grados": 10},
    compatibilidades={"combina_bien": ["techo_extensivo_sedum_nativas", "agua_cosecha_lluvia", "fachada_trepadora_cables"], "excluye": ["techo_frio_alto_albedo"]},
    patrones_biofilicos=[1, 7], casos=["Gardens by the Bay (integración energía-verde)"],
)

add(
    id="techo_habitat_arido", nombre="Techo hábitat árido (grava, piedra y troncos)", categoria="techo",
    descripcion="'Brown roof': sustrato pobre, piedras, troncos y arena con colonización espontánea y semillas nativas. Sin riego. "
                "Imita los cerros islas de Santiago (San Cristóbal, Renca): hábitat de reptiles (lagartija), abejas nativas que anidan en suelo y aves.",
    unidad="m2",
    forma_3d={"geometria": "capa_irregular", "parametros": {"espesor_m": [0.05, 0.15], "piedras_por_10m2": [3, 8], "troncos_por_20m2": [1, 2]},
              "materiales": [M["grava"], M["piedra"], M["madera"]],
              "vegetacion": {"estratos": ["cubresuelo", "herbacea_anual"], "especies_sugeridas": ["pata_de_guanaco", "oxalis", "coiron", "chagual"],
                             "distribucion": "dispersa, 30–60 % de cobertura", "densidad_follaje": 0.4}},
    costo=costo([25000, 55000], "m2", "estimado", True, "Membrana + drenaje + sustrato mineral reciclado; más barato que el extensivo porque casi no lleva plantas."),
    mantencion={"clp_m2_anio": [500, 2000], "estimado": True},
    agua={"wucols": "VL", "riego_m3_m2_anio": [0.0, 0.02], "fuentes_permitidas": ["lluvia"]},
    efectos_por_unidad={"dT_superficie_techo_C": [5, 15], "escorrentia_coef": [0.4, 0.6], "biodiversidad": {"factor_biotopo": 0.7,
                        "habitat": ["lagartijas", "abejas nativas de suelo", "aves de matorral"]}, "confianza": "estimado"},
    mapeo_evaluador={"campo": "Edificio.techo.tipo", "valor": "verde_extensivo"},
    restricciones={"carga_kg_m2_saturado": [60, 150], "pendiente_max_grados": 5},
    compatibilidades={"combina_bien": ["techo_biosolar", "fachada_nidales_integrados"], "excluye": []},
    patrones_biofilicos=[7, 9, 13], casos=["Brown roofs de Londres y Basilea (referencia general)"],
)

add(
    id="techo_azul_retencion", nombre="Techo azul de retención temporal", categoria="techo",
    descripcion="Losa con restrictores de descarga que retienen 30–80 mm de lluvia y la sueltan lento (o la mandan a un estanque). "
                "En Santiago la lluvia llega en tormentas de invierno que colapsan colectores: el techo azul baja el caudal pico.",
    unidad="m2",
    forma_3d={"geometria": "capa_sobre_losa_con_lamina_agua", "parametros": {"lamina_max_mm": [30, 80], "visible_en_lluvia": True},
              "materiales": [M["grava"], M["agua"]], "vegetacion": None},
    costo=costo([30000, 70000], "m2", "estimado", True, "Restrictores + impermeabilización reforzada + bordes; estimado."),
    mantencion={"clp_m2_anio": [500, 2000], "estimado": True},
    agua={"riego_m3_anio": 0},
    efectos_por_unidad={"caudal_pico_reduccion_frac": [0.5, 0.9], "escorrentia_coef": [0.8, 0.95], "nota": "reduce pico, no volumen (salvo si alimenta un estanque)",
                        "confianza": "estimado"},
    mapeo_evaluador={"campo": "agua (caudal pico)", "valor": "área con retención"},
    restricciones={"carga_kg_m2": [30, 80], "pendiente_max_grados": 2, "requiere": "impermeabilización nueva"},
    compatibilidades={"combina_bien": ["agua_cosecha_lluvia", "techo_biosolar"], "excluye": ["techo_frio_alto_albedo"]},
    patrones_biofilicos=[5], casos=[],
)

# ================================================================== EDIFICIO NUEVO
add(
    id="edificio_reuso_adaptativo", nombre="Rehabilitación y reuso adaptativo (no demoler)", categoria="edificio_nuevo",
    descripcion="Conservar estructura y losas del edificio existente y cambiar uso, envolvente y techo. Es la decisión que más carbono evita: "
                "el carbono incorporado de la estructura ya está emitido. El generador la prefiere por defecto sobre demoler y reconstruir.",
    unidad="m2 construido",
    forma_3d={"geometria": "edificio_existente", "parametros": {"conserva": ["estructura", "volumen"], "cambia": ["fachada", "techo", "primer_piso"]},
              "materiales": [M["ladrillo"], M["madera"], M["vidrio"]], "vegetacion": None},
    costo=costo([int(15 * UF), int(30 * UF)], "m2", "estimado", True,
                "15–30 UF/m² de rehabilitación profunda (orden de magnitud; varía mucho con el estado del edificio). Pendiente fuente CChC."),
    mantencion={"nota": "igual que el edificio base"},
    agua={"riego_m3_anio": 0},
    efectos_por_unidad={"co2e_incorporado_evitado": "fracción de estructura × EF_estructura (coeficientes.json, módulo materia)",
                        "confianza": "estimado"},
    mapeo_evaluador={"campo": "Edificio.accion", "valor": "rehabilitar"},
    restricciones={"requiere": "estructura sana (evaluación sísmica NCh433)", "normativa": ["Ley 17.288 / ZCH: suele ser la única opción permitida"]},
    compatibilidades={"combina_bien": ["fachada_celosia_trepadora", "techo_biosolar", "edificio_primer_piso_permeable"], "excluye": ["edificio_madera_masiva"]},
    patrones_biofilicos=[9], casos=["Elemental (incrementalidad)", "Biblioteca degli Alberi (Porta Nuova)"],
)

add(
    id="edificio_madera_masiva", nombre="Edificio de madera masiva (CLT) de mediana altura", categoria="edificio_nuevo",
    descripcion="Estructura de madera contralaminada y vigas laminadas, 4–8 pisos, con núcleo de hormigón bajo en carbono. Madera visible en interior y "
                "bajo aleros. Coherente con la política de construcción en madera del MINVU y la industria forestal chilena.",
    unidad="m2 construido",
    forma_3d={"geometria": "volumen_prismatico", "parametros": {"pisos": [4, 8], "altura_piso_m": 3.0, "aleros_m": [0.6, 1.2], "balcones": "continuos"},
              "materiales": [M["madera"], M["hormigon"], M["vidrio"]], "vegetacion": None},
    costo=costo([int(35 * UF), int(55 * UF)], "m2", "estimado", True, "Rango de edificación residencial en altura en Santiago; prima de madera 0–15 % según la literatura; verificar con CChC."),
    mantencion={"nota": "protección UV de madera exterior cada 5–8 años"},
    agua={"riego_m3_anio": 0},
    efectos_por_unidad={"co2e_incorporado_reduccion_frac_vs_hormigon": [0.2, 0.4], "carbono_almacenado": "madera ≈ 50 % C en masa seca",
                        "fuente": ["materia (módulo del visor)"], "confianza": "estimado"},
    mapeo_evaluador={"campo": "Edificio.estructura", "valor": "madera_clt o mixta_madera_hormigon"},
    restricciones={"pisos_max": 8, "normativa": ["OGUC Título 4 (resistencia al fuego)", "NCh433 sísmica", "PRC: altura y constructibilidad"]},
    compatibilidades={"combina_bien": ["techo_biosolar", "fachada_jardineras_balcon", "edificio_patio_bioclimatico"], "excluye": ["edificio_reuso_adaptativo"]},
    patrones_biofilicos=[9, 6], casos=["Edificios de madera en Chile (ver casos Chile)"],
)

add(
    id="edificio_terrazas_cielo", nombre="Torre con terrazas del cielo cada 4–5 pisos", categoria="edificio_nuevo",
    descripcion="Torre con vacíos verdes de doble altura cada 4–5 pisos (sky terraces), árboles nativos en jardineras profundas y ventilación "
                "cruzada. Lógica de Oasia Hotel y Parkroyal Pickering: la torre se lee como estratos de suelo apilados.",
    unidad="m2 de terraza",
    forma_3d={"geometria": "torre_con_vacios", "parametros": {"cada_n_pisos": [4, 5], "doble_altura": True, "profundidad_terraza_m": [4, 8],
              "fraccion_fachada_abierta": [0.2, 0.35], "jardinera_profundidad_m": [0.8, 1.2]},
              "materiales": [M["hormigon"], M["madera"], M["cobre_patina"]],
              "vegetacion": {"estratos": ["arbol_pequeno", "arbusto", "trepadora", "cubresuelo"], "especies_sugeridas": ["maiten", "boldo", "arrayan", "maqui", "clavel_del_campo", "pata_de_guanaco"],
                             "distribucion": "árbol en esquina de cada terraza, trepadoras colgando hacia el piso inferior", "densidad_follaje": 0.7}},
    costo=costo([int(20 * UF), int(45 * UF)], "m2 de terraza", "estimado", True, "Sobrecosto de terraza (estructura en voladizo + jardinera + riego + vegetación) respecto de m² vendible; estimado."),
    mantencion={"clp_m2_anio": [8000, 20000], "estimado": True},
    agua={"wucols": "L", "riego_m3_m2_anio": riego("L"), "fuentes_permitidas": ["aguas_grises_tratadas", "lluvia"]},
    efectos_por_unidad={"green_plot_ratio_aporte": "área de terraza × LAI (ver LUSH)", "dT_aire_terraza_C": [1, 3], "co2e_kg_m2copa_anio": 1.03,
                        "biodiversidad": {"factor_biotopo": 0.7, "habitat": ["aves de paso", "polinizadores en altura"]},
                        "fuente": ["nowak2013", "lush"], "confianza": "estimado"},
    mapeo_evaluador={"campo": "Edificio.fachadaVerdeM2 + Arbol[] en altura", "valor": "área"},
    restricciones={"pisos_min": 8, "normativa": ["OGUC: terrazas abiertas no computan en constructibilidad según su definición (verificar art. 1.1.2)", "PRC: altura"],
                   "viento": "árboles en altura requieren anclaje de cepellón"},
    compatibilidades={"combina_bien": ["agua_reuso_aguas_grises", "techo_biosolar", "edificio_primer_piso_permeable"], "excluye": []},
    patrones_biofilicos=[1, 4, 6, 10, 11, 12, 14], casos=["Oasia Hotel", "Parkroyal Pickering", "Bosco Verticale"],
)

add(
    id="edificio_podio_escalonado", nombre="Edificio escalonado con parque comunitario en podio", categoria="edificio_nuevo",
    descripcion="Volumen que baja en terrazas hacia el sur o hacia la calle (sin quitar sol al vecino) y un parque público en el techo del podio: "
                "lógica 'club sándwich' de Kampung Admiralty (servicios abajo, parque al medio, vivienda arriba).",
    unidad="m2 de terraza/parque",
    forma_3d={"geometria": "volumen_escalonado", "parametros": {"retranqueo_por_nivel_m": [2, 4], "niveles": [3, 6], "podio_pisos": [1, 3]},
              "materiales": [M["ladrillo"], M["hormigon"], M["madera"]],
              "vegetacion": {"estratos": ["arbol_pequeno", "arbusto", "gramineas", "trepadora"], "especies_sugeridas": ["quillay", "boldo", "maiten", "colliguay", "coiron", "soldadito"],
                             "distribucion": "cada terraza con borde de colgantes que cae al nivel inferior (cascada verde)", "densidad_follaje": 0.7}},
    costo=costo([int(8 * UF), int(16 * UF)], "m2 de terraza", "estimado", True, "Sobrecosto de terraza ajardinada sobre losa; estimado."),
    mantencion={"clp_m2_anio": [6000, 15000], "estimado": True},
    agua={"wucols": "L", "riego_m3_m2_anio": riego("L"), "fuentes_permitidas": ["aguas_grises_tratadas", "lluvia"]},
    efectos_por_unidad={"sol_invierno_vecino": "mejor que torre de igual superficie (verificar con cielo-comun/calc.ts)", "co2e_kg_m2copa_anio": 1.03,
                        "biodiversidad": {"factor_biotopo": 0.7}, "fuente": ["nowak2013"], "confianza": "estimado"},
    mapeo_evaluador={"campo": "Edificio nuevo + techo verde_intensivo en podio", "valor": "volumetría"},
    restricciones={"normativa": ["rasantes OGUC (favorecen el escalonamiento)", "PRC: altura, ocupación de suelo"]},
    compatibilidades={"combina_bien": ["techo_bosquete_podio", "techo_intensivo_huerto", "edificio_primer_piso_permeable"], "excluye": []},
    patrones_biofilicos=[1, 4, 10, 11, 12, 14], casos=["Kampung Admiralty"],
)

add(
    id="edificio_patio_bioclimatico", nombre="Bloque perimetral con patio arbolado", categoria="edificio_nuevo",
    descripcion="Tipología de manzana chilena tradicional (casa patio, cité) actualizada: bloque de 4–6 pisos en el borde y patio interior con "
                "árbol grande, suelo permeable y agua. Ventilación cruzada nocturna y sombra en verano.",
    unidad="m2 de patio",
    forma_3d={"geometria": "bloque_perimetral", "parametros": {"profundidad_bloque_m": [10, 14], "relacion_patio_alto": [1.0, 1.5], "pisos": [4, 6]},
              "materiales": [M["ladrillo"], M["madera"], M["piedra"]],
              "vegetacion": {"estratos": ["arbol", "arbusto", "cubresuelo", "trepadora"], "especies_sugeridas": ["peumo", "quillay", "patagua", "arrayan", "maqui", "voqui", "oxalis"],
                             "distribucion": "1 árbol mayor centrado + bosquete en esquina sur", "densidad_follaje": 0.7}},
    costo=costo([30000, 90000], "m2 de patio", "estimado", True, "Paisajismo de patio permeable; el costo del bloque es el de edificación normal."),
    mantencion={"clp_m2_anio": [3000, 8000], "estimado": True},
    agua={"wucols": "L", "riego_m3_m2_anio": riego("L"), "fuentes_permitidas": ["aguas_grises_tratadas", "lluvia", "potable"]},
    efectos_por_unidad={"dT_aire_patio_C": [1, 3], "escorrentia_coef": [0.1, 0.3], "co2e_kg_m2copa_anio": 1.03, "fuente": ["nowak2013", "bowler2010"], "confianza": "estimado"},
    mapeo_evaluador={"campo": "Superficie.tipo='jardin_seco_nativo' o 'pradera_nativa' + Arbol[]", "valor": "patio"},
    restricciones={"normativa": ["PRC: ocupación de suelo y agrupamiento continuo"]},
    compatibilidades={"combina_bien": ["agua_jardin_lluvia", "edificio_madera_masiva", "fachada_nidales_integrados"], "excluye": []},
    patrones_biofilicos=[1, 4, 5, 10, 12, 13], casos=["Casas patio de Santiago", "Elemental Quinta Monroy (vacío como espacio)"],
)

add(
    id="edificio_hormigon_bajo_carbono", nombre="Hormigón bajo en clínker", categoria="edificio_nuevo",
    descripcion="Reemplazo de 30–50 % del clínker por escoria, puzolana natural (abundante en Chile) o arcilla calcinada. Invisible en el render "
                "pero central para netear el carbono incorporado de cualquier obra nueva.",
    unidad="m3 de hormigón",
    forma_3d={"geometria": None, "parametros": {}, "materiales": [M["hormigon"]], "vegetacion": None},
    costo=costo([0, 15000], "m3 (sobrecosto)", "estimado", True, "Sobrecosto marginal o nulo según disponibilidad de adiciones; estimado."),
    mantencion={},
    agua={"riego_m3_anio": 0},
    efectos_por_unidad={"co2e_reduccion_frac_cemento": [0.2, 0.45], "confianza": "estimado", "nota": "valor fino en coeficientes.json (materia)"},
    mapeo_evaluador={"campo": "Edificio.cementoBajoCarbono", "valor": True},
    restricciones={"normativa": ["NCh170 (hormigón), resistencia de diseño"]},
    compatibilidades={"combina_bien": ["edificio_terrazas_cielo", "edificio_podio_escalonado", "edificio_madera_masiva"], "excluye": []},
    patrones_biofilicos=[], casos=[],
)

add(
    id="edificio_primer_piso_permeable", nombre="Primer piso permeable con galería-jardín", categoria="edificio_nuevo",
    descripcion="Planta baja abierta (pilotis o galería) que deja pasar a peatones, viento y vegetación entre la calle y el patio. Continuidad verde a través "
                "de la manzana, como los conectores de Singapur y los pasajes de Santiago centro.",
    unidad="m2",
    forma_3d={"geometria": "galeria_pilotis", "parametros": {"altura_libre_m": [4, 6], "ancho_paso_m": [4, 10]},
              "materiales": [M["hormigon"], M["madera"], M["piedra"]],
              "vegetacion": {"estratos": ["arbusto_sombra", "cubresuelo", "trepadora"], "especies_sugeridas": ["copihue", "voqui", "mitique", "oxalis"],
                             "distribucion": "jardineras de sombra entre pilares", "densidad_follaje": 0.5}},
    costo=costo([60000, 150000], "m2", "estimado", True, "Paisajismo de sombra + pavimento; la estructura es parte del edificio."),
    mantencion={"clp_m2_anio": [3000, 8000], "estimado": True},
    agua={"wucols": "M", "riego_m3_m2_anio": riego("M", 0.5), "fuentes_permitidas": ["aguas_grises_tratadas", "lluvia", "potable"]},
    efectos_por_unidad={"continuidad_verde": "conecta polígonos verdes a ambos lados", "confianza": "estimado"},
    mapeo_evaluador={"campo": "biodiversidad.conectividad", "valor": "enlace entre polígonos"},
    restricciones={"normativa": ["OGUC: superficie común; PRC puede incentivarlo (art. 184 LGUC)"]},
    compatibilidades={"combina_bien": ["edificio_patio_bioclimatico", "calle_superilla_pacificada", "edificio_reuso_adaptativo"], "excluye": []},
    patrones_biofilicos=[1, 4, 12, 13], casos=["Kampung Admiralty (plaza pública cubierta)"],
)

# ================================================================== CALLE
add(
    id="calle_arbol_copa_grande", nombre="Arbolado de calle de copa grande nativa", categoria="calle",
    descripcion="Alineación de árboles de copa amplia (peumo, quillay, algarrobo, maitén, pimiento) en veredas ≥ 3 m y bandejones, "
                "alternando 2–3 especies (A-B-A-C) a 6–10 m. El elemento que más enfría la calle y más se ve.",
    unidad="árbol",
    forma_3d={"geometria": "arbol_procedural", "parametros": {"distancia_m": [6, 10], "secuencia": "A-B-A-C", "alcorque_m": [1.2, 2.0]},
              "materiales": [M["piedra"], M["corten"]],
              "vegetacion": {"estratos": ["arbol", "cubresuelo"], "especies_sugeridas": ["peumo", "quillay", "algarrobo", "maiten", "pimiento", "belloto_norte", "jacaranda"],
                             "distribucion": "alineación con cubresuelo nativo en alcorque", "densidad_follaje": 0.7}},
    costo=costo([150000, 450000], "árbol plantado", "estimado (pendiente Mercado Público)", True,
                "Árbol de vivero 2–3 m + tutores + alcorque + riego de establecimiento 2–3 años; ver arquitectura_biofilica.md, Parte C para licitaciones municipales."),
    mantencion={"clp_arbol_anio": [15000, 40000], "estimado": True, "tareas": "riego de establecimiento 3 años, poda de formación"},
    agua={"wucols": "L", "riego_m3_arbol_anio": [0.5, 3.0], "nota": "estimado: KL·ET0 sobre el área de alcorque/raíz efectiva (2–10 m²); nativas establecidas casi sin riego",
          "fuentes_permitidas": ["lluvia", "aguas_grises_tratadas", "potable"]},
    efectos_por_unidad={"dT_superficie_bajo_copa_C": [11, 25], "dT_aire_C": [1, 5], "radio_efecto_m": "≈ radio de copa",
                        "co2e_kg_m2copa_anio": 1.03, "co2e_kg_arbol_adulto_anio": "≈ 1,03 × área de copa (p. ej. copa 50 m² → ~50 kg)",
                        "escorrentia_intercepcion": "intercepta parte de la lluvia; depende de LAI",
                        "biodiversidad": {"factor_biotopo": None, "habitat": ["aves", "polinizadores (quillay melífero)"]},
                        "fuente": ["epa_trees", "nowak2013"], "confianza": "estimado"},
    mapeo_evaluador={"campo": "Arbol[]", "valor": "especieId y edadAnios"},
    restricciones={"ancho_vereda_min_m": 3.0, "distancia_fachada_min_m": "≥ radio copa adulta × 0,6", "interferencias": ["redes aéreas", "luminarias", "accesos vehiculares"],
                   "hw_max": 1.0, "aviso": "en cañones con H/W > 1 los árboles de copa densa pueden atrapar NO2 (Janhäll 2015): usar calle_arbol_columnar",
                   "normativa": ["Ordenanza municipal de arbolado", "Ley 20.256 / Manual de vialidad urbana (REDEVU) para visibilidad en cruces"]},
    compatibilidades={"combina_bien": ["calle_suelo_estructural", "calle_biozanja", "calle_pavimento_permeable", "calle_luz_calida_rasante"], "excluye": ["calle_arbol_columnar"]},
    patrones_biofilicos=[1, 3, 4, 6, 7, 12], casos=["Medellín corredores verdes", "arbolado de Providencia y Vitacura"],
)

add(
    id="calle_arbol_columnar", nombre="Arbolado de copa estrecha para cañones urbanos", categoria="calle",
    descripcion="En calles angostas con edificios altos (H/W > 1, Santiago centro) se usan árboles de copa estrecha o pequeña y caducos "
                "(sol de invierno), que no tapan la ventilación: palqui no; sí maitén joven formado, arrayán, ceibo podado o espino.",
    unidad="árbol",
    forma_3d={"geometria": "arbol_procedural", "parametros": {"distancia_m": [5, 8], "copa_max_m": 5, "silueta": ["columnar", "globosa_pequena"]},
              "materiales": [M["piedra"]],
              "vegetacion": {"estratos": ["arbol_pequeno", "cubresuelo"], "especies_sugeridas": ["espino", "maiten", "arrayan", "ceibo", "boldo"],
                             "distribucion": "alineación en un solo lado (el que da sombra al peatón en la tarde)", "densidad_follaje": 0.5}},
    costo=costo([150000, 400000], "árbol plantado", "estimado", True, "Igual que calle_arbol_copa_grande."),
    mantencion={"clp_arbol_anio": [15000, 40000], "estimado": True},
    agua={"wucols": "L", "riego_m3_arbol_anio": [0.3, 2.0], "fuentes_permitidas": ["lluvia", "aguas_grises_tratadas", "potable"]},
    efectos_por_unidad={"dT_superficie_bajo_copa_C": [11, 25], "co2e_kg_m2copa_anio": 1.03, "fuente": ["epa_trees", "nowak2013", "janhall2015"], "confianza": "estimado"},
    mapeo_evaluador={"campo": "Arbol[]", "valor": "especieId"},
    restricciones={"ancho_vereda_min_m": 2.0, "hw_min": 1.0},
    compatibilidades={"combina_bien": ["fachada_trepadora_cables", "fachada_medianero_ciego_verde", "calle_pavimento_permeable"], "excluye": ["calle_arbol_copa_grande"]},
    patrones_biofilicos=[1, 3, 6], casos=[],
)

add(
    id="calle_suelo_estructural", nombre="Alcorque ampliado con suelo estructural", categoria="calle",
    descripcion="Celdas de suelo (soil cells) o 'suelo estructural' bajo la vereda que dan 10–30 m³ de suelo útil a cada árbol, conectados entre sí "
                "y alimentados por la escorrentía de la vereda (sistema 'Estocolmo'). Sin esto los árboles de vereda de Santiago no llegan a copa adulta.",
    unidad="árbol",
    forma_3d={"geometria": "subterraneo", "parametros": {"volumen_suelo_m3_por_arbol": [10, 30], "visible": "rejilla de alcorque y sumidero"},
              "materiales": [M["corten"], M["adoquin_perm"]], "vegetacion": None},
    costo=costo([800000, 2500000], "árbol", "estimado", True, "Rango internacional de sistemas de celdas de suelo convertido a CLP; sin licitación chilena verificada."),
    mantencion={"clp_arbol_anio": [2000, 8000], "estimado": True},
    agua={"riego_m3_arbol_anio": [0, 0.5], "nota": "recibe escorrentía de vereda: baja el riego del árbol"},
    efectos_por_unidad={"supervivencia_arbol": "alta (habilitador)", "escorrentia_retenida_m3_evento": [1, 5], "confianza": "estimado",
                        "nota": "multiplica la vida y el tamaño adulto de calle_arbol_copa_grande; el generador lo exige en veredas selladas"},
    mapeo_evaluador={"campo": "Arbol[].edadAnios alcanzable / Superficie biofiltro_suds", "valor": "habilitador"},
    restricciones={"interferencias": ["redes subterráneas de agua, gas y electricidad"], "ancho_vereda_min_m": 2.5},
    compatibilidades={"combina_bien": ["calle_arbol_copa_grande", "calle_pavimento_permeable"], "excluye": []},
    patrones_biofilicos=[7], casos=["Estocolmo (método de plantación)"],
)

add(
    id="calle_bandejon_miyawaki", nombre="Bandejón bosque denso de nativas (método Miyawaki adaptado)", categoria="calle",
    descripcion="Bandejones y franjas residuales ≥ 4 m plantados densamente (2–3 plantas/m²) con mezcla de 15–30 especies del bosque esclerófilo, "
                "suelo mejorado con compost y mulch. Bosque cerrado en 3–5 años. Adaptado a Santiago: especies de bajo riego y riego por goteo solo 2–3 años.",
    unidad="m2",
    forma_3d={"geometria": "masa_boscosa", "parametros": {"densidad_plantas_m2": [2, 3], "ancho_min_m": 4, "borde": "irregular, con claros"},
              "materiales": [M["maicillo"]],
              "vegetacion": {"estratos": ["arbol", "arbol_pequeno", "arbusto", "cubresuelo"],
                             "especies_sugeridas": ["quillay", "peumo", "corontillo", "boldo", "maiten", "molle", "espino", "colliguay", "tevo", "huingan", "guayacan", "maqui", "romerillo"],
                             "distribucion": "aleatoria sin repetir especie contigua; 30 % dosel, 40 % sotodosel, 30 % arbustos", "densidad_follaje": 0.9}},
    costo=costo([25000, 60000], "m2", "estimado", True, "Plantas pequeñas (bolsa 1–3 L) × 3/m² + compost + mulch + goteo temporal; estimado."),
    mantencion={"clp_m2_anio": [1500, 5000], "estimado": True, "tareas": "deshierbe y riego años 1–3; después casi nula"},
    agua={"wucols": "L", "riego_m3_m2_anio": riego("L"), "nota": "solo años 1–3; luego ~0", "fuentes_permitidas": ["lluvia", "aguas_grises_tratadas", "potable"]},
    efectos_por_unidad={"dT_aire_C": [0.5, 2.0], "co2e_kg_m2_anio": [0.5, 1.5], "escorrentia_coef": [0.05, 0.2],
                        "biodiversidad": {"factor_biotopo": 1.0, "habitat": ["aves de matorral", "polinizadores", "microfauna de suelo"]},
                        "fuente": ["nowak2013", "miyawaki_critica"], "confianza": "estimado",
                        "nota": "las afirmaciones de crecimiento 10× no tienen respaldo sólido (ver casos); usamos tasas de copa normales"},
    mapeo_evaluador={"campo": "Superficie.tipo='pradera_nativa' + Arbol[] en grupo (n)", "valor": "área"},
    restricciones={"ancho_min_m": 4, "visibilidad_cruces": "dejar 15 m libres de arbustos altos antes de cruces", "normativa": ["REDEVU: visibilidad"]},
    compatibilidades={"combina_bien": ["calle_biozanja", "calle_ciclovia_sombreada", "suelo_muro_piedra_seca"], "excluye": []},
    patrones_biofilicos=[1, 3, 7, 10, 13], casos=["bosques Miyawaki (evidencia y críticas)"],
)

add(
    id="calle_biozanja", nombre="Biozanja / jardín de lluvia lineal en vereda", categoria="calle",
    descripcion="Franja deprimida 20–40 cm con suelo filtrante, piedras y especies que toleran inundación breve y sequía larga. Recibe el agua de la calzada "
                "por cortes en la solera. En verano es un jardín seco de piedra; en invierno corre agua.",
    unidad="m2",
    forma_3d={"geometria": "zanja_lineal", "parametros": {"profundidad_m": [0.2, 0.4], "ancho_m": [1.0, 2.5], "pendiente_long_max": 0.05, "cortes_solera_cada_m": [5, 10]},
              "materiales": [M["bolon"], M["grava"], M["piedra"]],
              "vegetacion": {"estratos": ["gramineas", "arbusto_bajo", "herbacea"], "especies_sugeridas": ["coiron", "chilca", "tupa", "alstroemeria", "lippia"],
                             "distribucion": "especies húmedas al fondo, secas en taludes", "densidad_follaje": 0.6}},
    costo=costo([60000, 150000], "m2", "estimado", True, "Excavación + suelo filtrante + bolones + plantas + cortes de solera; estimado por partidas."),
    mantencion={"clp_m2_anio": [2000, 6000], "estimado": True, "tareas": "retiro de sedimentos y basura antes del invierno"},
    agua={"wucols": "L", "riego_m3_m2_anio": riego("L", 0.7), "fuentes_permitidas": ["lluvia", "escorrentia"]},
    efectos_por_unidad={"area_drenada_por_m2": [5, 20], "escorrentia_retenida_frac_anual": [0.4, 0.9], "escorrentia_coef": [0.0, 0.2],
                        "biodiversidad": {"factor_biotopo": 1.0}, "calidad_agua": "retiene sedimentos y metales", "confianza": "estimado",
                        "fuente": ["suds_lit"]},
    mapeo_evaluador={"campo": "Superficie.tipo", "valor": "biofiltro_suds"},
    restricciones={"napa_min_m": 1.0, "pendiente_max_grados": 5, "evitar": "suelos contaminados o arcillosos sin drenaje",
                   "normativa": ["Ley 19.525 (aguas lluvias, MOP/MINVU)", "Guía de diseño SUDS del MINVU"]},
    compatibilidades={"combina_bien": ["calle_arbol_copa_grande", "calle_pavimento_permeable", "calle_bandejon_miyawaki", "agua_lecho_seco_piedra"], "excluye": []},
    patrones_biofilicos=[5, 7, 8], casos=["Cours Oasis (desellado)", "Superilles"],
)

add(
    id="calle_pavimento_permeable", nombre="Pavimento permeable de junta abierta", categoria="calle",
    descripcion="Adoquines con junta abierta, ladrillo recuperado o hormigón poroso en veredas, estacionamientos y calles de baja velocidad. "
                "Infiltra lluvia y alimenta las raíces de los árboles.",
    unidad="m2",
    forma_3d={"geometria": "pavimento", "parametros": {"patron": ["espiga", "hilada", "orgánico con junta verde"], "junta_mm": [8, 25]},
              "materiales": [M["adoquin_perm"], M["ladrillo"], M["grava"]], "vegetacion": {"estratos": ["cubresuelo"], "especies_sugeridas": ["lippia", "dichondra"],
                             "distribucion": "solo en juntas anchas de baja circulación", "densidad_follaje": 0.15}},
    costo=costo([35000, 80000], "m2", "estimado", True, "Rango de adoquín permeable instalado con base granular; pendiente fuente ONDAC/licitaciones."),
    mantencion={"clp_m2_anio": [300, 1500], "estimado": True, "tareas": "aspirado de juntas 1 vez al año"},
    agua={"riego_m3_anio": 0},
    efectos_por_unidad={"escorrentia_coef": [0.1, 0.5], "escorrentia_reduccion_frac": [0.5, 0.9], "dT_superficie_C": [0, 5],
                        "fuente": ["ahiablame2012"], "confianza": "estimado"},
    mapeo_evaluador={"campo": "Superficie.tipo", "valor": "adoquin_permeable"},
    restricciones={"trafico": "liviano o peatonal", "napa_min_m": 1.0, "pendiente_max_grados": 5},
    compatibilidades={"combina_bien": ["calle_arbol_copa_grande", "calle_suelo_estructural", "calle_superilla_pacificada"], "excluye": []},
    patrones_biofilicos=[9], casos=["Superilles", "Cours Oasis"],
)

add(
    id="calle_superilla_pacificada", nombre="Supermanzana pacificada con intersección verde", categoria="calle",
    descripcion="Calles interiores de un grupo de manzanas a 10 km/h, sin tránsito de paso, con la intersección convertida en plaza con árboles, "
                "bancas y juego. Libera calzada para verde sin perder acceso. Requiere el candado 'calles' abierto.",
    unidad="m2 de calzada recuperada",
    forma_3d={"geometria": "plaza_interseccion", "parametros": {"calzada_recuperada_frac": [0.3, 0.7], "mobiliario": ["bancas", "juego", "mesas"]},
              "materiales": [M["adoquin_perm"], M["madera"], M["corten"]],
              "vegetacion": {"estratos": ["arbol", "arbusto", "cubresuelo"], "especies_sugeridas": ["quillay", "jacaranda", "maiten", "romerillo", "pata_de_guanaco"],
                             "distribucion": "macetones grandes primero (táctica), luego suelo", "densidad_follaje": 0.5}},
    costo=costo([60000, 250000], "m2", "estimado", True, "Desde urbanismo táctico (pintura + macetones, barato) a obra definitiva (repavimentación); estimado."),
    mantencion={"clp_m2_anio": [2000, 6000], "estimado": True},
    agua={"wucols": "L", "riego_m3_m2_anio": riego("L", 0.4), "fuentes_permitidas": ["lluvia", "aguas_grises_tratadas", "potable"]},
    efectos_por_unidad={"salud": "Barcelona: modelo de 503 supermanzanas → 667 muertes prematuras evitables/año (Mueller et al. 2020)",
                        "no2": "reducción local esperada por menos tránsito", "fuente": ["mueller2020"], "confianza": "modelado (Barcelona)"},
    mapeo_evaluador={"campo": "Superficie esCalzada=false → adoquin_permeable / jardin_seco_nativo", "valor": "área recuperada"},
    restricciones={"requiere": "candado 'calles' abierto; plan de tránsito municipal", "normativa": ["Ley de Tránsito; decreto municipal de zona 30/10"]},
    compatibilidades={"combina_bien": ["calle_arbol_copa_grande", "parque_plaza_bolsillo", "calle_pavimento_permeable", "edificio_primer_piso_permeable"], "excluye": []},
    patrones_biofilicos=[1, 4, 12], casos=["Superilles de Barcelona"],
)

add(
    id="calle_ciclovia_sombreada", nombre="Corredor verde activo (ciclovía y vereda bajo dosel)", categoria="calle",
    descripcion="Ciclovía bidireccional y vereda bajo una doble hilera de árboles con franja de biozanja: corredor ecológico y de movilidad. "
                "Lógica de los corredores verdes de Medellín.",
    unidad="m lineal",
    forma_3d={"geometria": "perfil_calle", "parametros": {"ancho_ciclovia_m": 2.5, "hileras_arboles": 2, "franja_verde_m": [1.5, 3.0]},
              "materiales": [M["maicillo"], M["adoquin_perm"]],
              "vegetacion": {"estratos": ["arbol", "arbusto", "gramineas"], "especies_sugeridas": ["quillay", "peumo", "pimiento", "maiten", "coiron", "romerillo"],
                             "distribucion": "doble hilera tresbolillo", "densidad_follaje": 0.7}},
    costo=costo([600000, 1800000], "m lineal", "estimado", True, "Ciclovía + árboles + franja verde; estimado por partidas; pendiente licitación MINVU/GORE."),
    mantencion={"clp_ml_anio": [10000, 30000], "estimado": True},
    agua={"wucols": "L", "riego_m3_ml_anio": [0.5, 1.5], "fuentes_permitidas": ["lluvia", "aguas_grises_tratadas", "potable"]},
    efectos_por_unidad={"dT_aire_C": [1, 2], "nota": "Medellín reporta −2 °C (no verificado en estudio primario)", "fuente": ["medellin_ashden"],
                        "confianza": "estimado"},
    mapeo_evaluador={"campo": "Arbol[] + Superficie", "valor": "perfil"},
    restricciones={"ancho_faja_min_m": 6, "normativa": ["Manual de Vialidad Ciclo-inclusiva MINVU"]},
    compatibilidades={"combina_bien": ["calle_bandejon_miyawaki", "calle_biozanja", "calle_luz_calida_rasante"], "excluye": []},
    patrones_biofilicos=[1, 3, 4, 7, 13], casos=["Medellín corredores verdes"],
)

add(
    id="calle_pergola_sombra", nombre="Pérgola con trepadoras sobre vereda o paradero", categoria="calle",
    descripcion="Pérgola de madera o acero con trepadoras caducas donde no caben árboles (veredas angostas, paraderos, sobre redes subterráneas). "
                "Sombra inmediata desde el año 2, a diferencia de un árbol.",
    unidad="m2 cubierto",
    forma_3d={"geometria": "pergola", "parametros": {"altura_m": [2.8, 3.5], "vigas_paso_m": 0.5, "forma": "ortogonal; ramificada solo en hitos"},
              "materiales": [M["madera"], M["corten"]],
              "vegetacion": {"estratos": ["trepadora"], "especies_sugeridas": ["parthenocissus", "clavel_del_campo", "soldadito", "hardenbergia"],
                             "distribucion": "1 planta por pilar", "densidad_follaje": 0.6}},
    costo=costo([120000, 300000], "m2", "estimado", True, "Estructura + fundaciones + plantas; estimado por partidas."),
    mantencion={"clp_m2_anio": [3000, 8000], "estimado": True},
    agua={"wucols": "L", "riego_m3_m2_anio": riego("L", 0.3), "fuentes_permitidas": ["lluvia", "aguas_grises_tratadas", "potable"]},
    efectos_por_unidad={"dT_superficie_bajo_C": [10, 20], "confianza": "estimado", "fuente": ["epa_trees"]},
    mapeo_evaluador={"campo": "confort.fracSombraPeatonal", "valor": "área sombreada"},
    restricciones={"ancho_vereda_min_m": 2.0, "altura_libre_min_m": 2.5},
    compatibilidades={"combina_bien": ["calle_arbol_columnar", "calle_pavimento_permeable"], "excluye": []},
    patrones_biofilicos=[1, 6, 12], casos=[],
)

add(
    id="calle_luz_calida_rasante", nombre="Iluminación cálida, baja y sin flujo al cielo", categoria="calle",
    descripcion="Luminarias ≤ 2.700 K (≤ 2.200 K en áreas de protección especial), 0 lm al hemisferio superior, balizas bajas en senderos y "
                "bañadores de fachada de arriba hacia abajo. Ornamental apagado de 00:00 a 07:00. Cumple el DS 1/2022 MMA y protege fauna nocturna.",
    unidad="luminaria",
    forma_3d={"geometria": "luminaria", "parametros": {"cct_k": 2700, "cct_k_proteccion_especial": 2200, "flujo_superior_lm": 0,
              "altura_m": [0.8, 4.5], "luminancia_fachada_max_cd_m2": 10, "color_hex": "#ffb46b", "horario_ornamental": "18:00–00:00"},
              "materiales": [M["cobre_patina"], M["corten"]], "vegetacion": None},
    costo=costo([300000, 1200000], "luminaria", "estimado", True, "Luminaria LED peatonal + poste + instalación; estimado; pendiente licitaciones municipales de recambio LED."),
    mantencion={"clp_unidad_anio": [5000, 20000], "estimado": True},
    agua={"riego_m3_anio": 0},
    efectos_por_unidad={"cumple_norma_luminica": True, "fauna": "menos atracción de insectos y desorientación de aves", "fuente": ["ds1_2022"], "confianza": "medido (norma)"},
    mapeo_evaluador={"campo": "cielo (puntaje de noche)", "valor": "n luminarias y CCT"},
    restricciones={"normativa": ["DS 1/2022 MMA art. 5 y 6"]},
    compatibilidades={"combina_bien": ["calle_arbol_copa_grande", "parque_bosque_esclerofilo", "fachada_nidales_integrados"], "excluye": []},
    patrones_biofilicos=[6, 12], casos=["Norma Lumínica de Chile"],
)

# ================================================================== PARQUE
add(
    id="parque_plaza_bolsillo", nombre="Plaza de bolsillo en sitio eriazo o esquina", categoria="parque",
    descripcion="Sitio eriazo, estacionamiento en superficie o esquina residual de 200–1.500 m² convertido en plaza con un árbol mayor, "
                "bosquete, jardín seco, agua evocada y bancas. Cubre la regla 3-30-300 (300 m a un área verde).",
    unidad="m2",
    forma_3d={"geometria": "plaza", "parametros": {"area_m2": [200, 1500], "fraccion_verde": [0.55, 0.7], "fraccion_estancia": [0.3, 0.45]},
              "materiales": [M["maicillo"], M["madera"], M["piedra"], M["ladrillo"]],
              "vegetacion": {"estratos": ["arbol", "arbusto", "gramineas", "cubresuelo"], "especies_sugeridas": ["peumo", "quillay", "jacaranda", "colliguay", "coiron", "pata_de_guanaco", "alstroemeria"],
                             "distribucion": "árbol mayor al norte del área de estar (sombra de verano), bosquete en borde sur", "densidad_follaje": 0.6}},
    costo=costo([60000, 180000], "m2", "estimado (pendiente MINVU)", True, "Rango de espacios públicos de escala barrial; ver arquitectura_biofilica.md, Parte C (Programa Espacios Públicos MINVU)."),
    mantencion={"clp_m2_anio": [3000, 10000], "estimado": True, "nota": "mantención municipal de áreas verdes, ver licitaciones"},
    agua={"wucols": "L", "riego_m3_m2_anio": riego("L", 0.8), "fuentes_permitidas": ["lluvia", "aguas_grises_tratadas", "potable"]},
    efectos_por_unidad={"dT_aire_C": [0.5, 1.0], "nota": "parques ≈ 0,94 °C más frescos de día (meta-análisis Bowler 2010); efecto menor en parques pequeños",
                        "escorrentia_coef": [0.1, 0.3], "biodiversidad": {"factor_biotopo": 1.0}, "fuente": ["bowler2010"], "confianza": "estimado"},
    mapeo_evaluador={"campo": "Superficie.tipo='jardin_seco_nativo' + Arbol[]", "valor": "área"},
    restricciones={"area_min_m2": 200, "normativa": ["PRC: uso área verde", "OGUC art. 2.1.30 (áreas verdes)"]},
    compatibilidades={"combina_bien": ["fachada_medianero_ciego_verde", "agua_jardin_lluvia", "suelo_despavimentacion", "calle_superilla_pacificada"], "excluye": []},
    patrones_biofilicos=[1, 2, 4, 5, 10, 11, 12], casos=["Superilles (plazas de intersección)"],
)

add(
    id="parque_bosque_esclerofilo", nombre="Bosque esclerófilo urbano restaurado", categoria="parque",
    descripcion="Parque de escala barrial o mayor (≥ 0,5 ha) que restaura el bosque esclerófilo de Chile central (quillay, litre, peumo, boldo, "
                "espino, algarrobo) con claros, senderos que doblan, muros de piedra seca y un mirador. Es la 'Bishan' santiaguina en seco.",
    unidad="m2",
    forma_3d={"geometria": "parque_paisaje", "parametros": {"fraccion_bosque": [0.5, 0.7], "fraccion_claros": [0.15, 0.3], "senderos": "sinuosos", "mirador": True},
              "materiales": [M["maicillo"], M["piedra"], M["madera"]],
              "vegetacion": {"estratos": ["arbol", "arbol_pequeno", "arbusto", "gramineas", "cubresuelo", "trepadora"],
                             "especies_sugeridas": ["quillay", "litre", "peumo", "boldo", "espino", "algarrobo", "maiten", "molle", "colliguay", "tevo", "guayacan", "chagual", "coiron", "alstroemeria", "clavel_del_campo"],
                             "distribucion": "espino-algarrobo en solanas (laderas norte), peumo-boldo en umbrías (laderas sur) y quebradas", "densidad_follaje": 0.75}},
    costo=costo([25000, 80000], "m2", "estimado (pendiente MINVU Parques Urbanos)", True, "Parque con alto porcentaje de plantación nativa y poca obra dura; ver casos Kaukari y Parque de la Familia."),
    mantencion={"clp_m2_anio": [1000, 4000], "estimado": True},
    agua={"wucols": "VL", "riego_m3_m2_anio": riego("L", 0.5), "nota": "riego solo de establecimiento años 1–3", "fuentes_permitidas": ["lluvia", "aguas_grises_tratadas", "potable"]},
    efectos_por_unidad={"dT_aire_C": [0.9, 2.0], "co2e_kg_m2copa_anio": 1.03, "escorrentia_coef": [0.05, 0.15],
                        "biodiversidad": {"factor_biotopo": 1.0, "habitat": ["aves nativas (tenca, diuca, chincol, picaflor)", "zorro culpeo en bordes de cerro", "reptiles"]},
                        "fuente": ["bowler2010", "nowak2013"], "confianza": "estimado"},
    mapeo_evaluador={"campo": "Superficie.tipo='pradera_nativa' + Arbol[]", "valor": "área"},
    restricciones={"area_min_m2": 5000},
    compatibilidades={"combina_bien": ["suelo_muro_piedra_seca", "agua_lecho_seco_piedra", "calle_luz_calida_rasante", "parque_jardin_polinizadores"], "excluye": []},
    patrones_biofilicos=[1, 2, 3, 4, 7, 10, 11, 12, 13], casos=["Parque Metropolitano", "Bishan-Ang Mo Kio (lógica)"],
)

add(
    id="parque_jardin_polinizadores", nombre="Corredor de polinizadores", categoria="parque",
    descripcion="Franjas de flores nativas con floración escalonada todo el año, hoteles de abejas solitarias y suelo desnudo para abejas que anidan en tierra. "
                "Se diseña con la tabla de floración por mes de especies.json para que siempre haya algo en flor.",
    unidad="m2",
    forma_3d={"geometria": "franja_floral", "parametros": {"ancho_m": [1.5, 4], "especies_min": 8, "meses_con_flor_min": 10},
              "materiales": [M["grava"], M["madera"]],
              "vegetacion": {"estratos": ["herbacea", "arbusto_bajo", "bulbo"], "especies_sugeridas": ["salvia_blanca", "tupa", "alstroemeria", "pata_de_guanaco", "clavel_del_campo", "romerillo", "chagual", "quillay"],
                             "distribucion": "drifts de 5–15 plantas por especie", "densidad_follaje": 0.7}},
    costo=costo([20000, 50000], "m2", "estimado", True, "Plantas en bolsa de 1–3 L a 4–6/m² + mulch; estimado."),
    mantencion={"clp_m2_anio": [2000, 5000], "estimado": True},
    agua={"wucols": "L", "riego_m3_m2_anio": riego("L"), "fuentes_permitidas": ["lluvia", "aguas_grises_tratadas", "potable"]},
    efectos_por_unidad={"biodiversidad": {"factor_biotopo": 1.0, "habitat": ["abejas nativas (Chile tiene ~450 especies de abejas nativas [no verificado])", "picaflor chico", "mariposas"]},
                        "confianza": "estimado"},
    mapeo_evaluador={"campo": "Superficie.tipo", "valor": "pradera_nativa"},
    restricciones={"sol_min_h_verano": 6},
    compatibilidades={"combina_bien": ["parque_bosque_esclerofilo", "techo_semiintensivo_pradera_nativa", "fachada_nidales_integrados"], "excluye": []},
    patrones_biofilicos=[1, 2, 3, 7], casos=[],
)

add(
    id="parque_huerto_comunitario", nombre="Huerto comunitario de barrio", categoria="parque",
    descripcion="Huerto en terreno municipal o sitio eriazo, con compostaje de residuos orgánicos del barrio, frutales y gestión vecinal.",
    unidad="m2",
    forma_3d={"geometria": "bancales_suelo", "parametros": {"bancal_m": [1.2, 4], "invernadero": "opcional", "compostera": True},
              "materiales": [M["madera"], M["maicillo"]],
              "vegetacion": {"estratos": ["arbol_frutal", "herbacea_comestible", "arbusto"], "especies_sugeridas": ["maqui", "boldo", "olivo", "chanar"],
                             "distribucion": "bancales + borde de frutales", "densidad_follaje": 0.5}},
    costo=costo([15000, 50000], "m2", "estimado", True, "Bancales + riego + cierre + compostera; estimado."),
    mantencion={"clp_m2_anio": [0, 3000], "estimado": True, "nota": "mayoritariamente voluntaria"},
    agua={"wucols": "M", "riego_m3_m2_anio": riego("M"), "fuentes_permitidas": ["lluvia", "aguas_grises_tratadas", "potable"]},
    efectos_por_unidad={"residuos_organicos_desviados": "compostaje local", "biodiversidad": {"factor_biotopo": 0.7}, "confianza": "estimado"},
    mapeo_evaluador={"campo": "Superficie.tipo", "valor": "pradera_nativa (aprox.)"},
    restricciones={"suelo": "verificar contaminación (sitios ex-industriales)", "sol_min_h_verano": 6},
    compatibilidades={"combina_bien": ["agua_cosecha_lluvia", "parque_plaza_bolsillo"], "excluye": []},
    patrones_biofilicos=[2, 7], casos=["Kampung Admiralty"],
)

add(
    id="parque_patio_escolar_oasis", nombre="Patio escolar oasis", categoria="parque",
    descripcion="Patio de colegio o jardín infantil desellado: asfalto reemplazado por suelo, árboles, montículos de juego, agua y sombra. "
                "Abierto al barrio fuera de horario como refugio climático. Lógica de los Cours Oasis de París.",
    unidad="m2",
    forma_3d={"geometria": "patio", "parametros": {"fraccion_desellada": [0.4, 0.7], "montículos_m": [0.5, 1.5], "sombra_objetivo_frac": [0.3, 0.5]},
              "materiales": [M["maicillo"], M["madera"], M["adoquin_perm"]],
              "vegetacion": {"estratos": ["arbol", "arbusto", "cubresuelo"], "especies_sugeridas": ["peumo", "quillay", "jacaranda", "maqui", "romerillo", "lippia"],
                             "distribucion": "árboles en borde norte de canchas, bosquete de juego", "densidad_follaje": 0.6}},
    costo=costo([50000, 150000], "m2", "estimado", True, "Desellado + suelo + plantación + juego natural; estimado."),
    mantencion={"clp_m2_anio": [2000, 6000], "estimado": True},
    agua={"wucols": "L", "riego_m3_m2_anio": riego("L", 0.7), "fuentes_permitidas": ["lluvia", "aguas_grises_tratadas", "potable"]},
    efectos_por_unidad={"dT_superficie_C": [10, 25], "escorrentia_coef": [0.1, 0.4], "fuente": ["epa_trees"], "confianza": "estimado",
                        "nota": "ΔT medido en París no verificado (ver casos)"},
    mapeo_evaluador={"campo": "Superficie asfalto → maicillo / pradera_nativa + Arbol[]", "valor": "área"},
    restricciones={"requiere": "acuerdo con sostenedor y MINEDUC; seguridad de juego"},
    compatibilidades={"combina_bien": ["suelo_despavimentacion", "agua_jardin_lluvia", "techo_solar_fv"], "excluye": []},
    patrones_biofilicos=[1, 3, 4, 5, 12, 14], casos=["Cours Oasis de París"],
)

add(
    id="parque_sendero_misterio", nombre="Sendero elevado entre copas y mirador", categoria="parque",
    descripcion="Pasarela de madera 2–6 m sobre el suelo que atraviesa un bosquete y remata en un mirador a la cordillera. Activa los patrones "
                "de prospecto, misterio y riesgo controlado; es lo que convierte un parque en destino (turismo).",
    unidad="m lineal",
    forma_3d={"geometria": "pasarela", "parametros": {"altura_m": [2, 6], "ancho_m": [1.8, 2.5], "trazado": "curvo con 2–3 quiebres", "mirador_m2": [15, 40]},
              "materiales": [M["madera"], M["corten"], M["cobre_patina"]], "vegetacion": None},
    costo=costo([1500000, 4000000], "m lineal", "estimado", True, "Pasarela de madera/acero accesible; estimado por partidas."),
    mantencion={"clp_ml_anio": [20000, 60000], "estimado": True},
    agua={"riego_m3_anio": 0},
    efectos_por_unidad={"atractivo": "alto (patrones 11, 13, 14)", "confianza": "estimado"},
    mapeo_evaluador={"campo": "atractivo.preferenciaVisual", "valor": "bonificación"},
    restricciones={"requiere": "bosque o cerro existente; accesibilidad universal (OGUC 4.1.7)"},
    compatibilidades={"combina_bien": ["parque_bosque_esclerofilo", "techo_bosquete_podio"], "excluye": []},
    patrones_biofilicos=[11, 13, 14], casos=["Gardens by the Bay (OCBC Skyway)", "Jewel Changi"],
)

# ================================================================== AGUA
add(
    id="agua_jardin_lluvia", nombre="Jardín de lluvia", categoria="agua",
    descripcion="Depresión ajardinada que recibe el agua de techos y patios (5–20 % del área impermeable que drena). Piedra, coirón, chilca, alstroemeria.",
    unidad="m2",
    forma_3d={"geometria": "depresion_organica", "parametros": {"profundidad_m": [0.15, 0.3], "fraccion_area_drenada": [0.05, 0.2], "forma": "riñón u oval, borde de bolones"},
              "materiales": [M["bolon"], M["grava"]],
              "vegetacion": {"estratos": ["gramineas", "herbacea", "arbusto_bajo"], "especies_sugeridas": ["chilca", "coiron", "tupa", "alstroemeria", "lippia"],
                             "distribucion": "especies húmedas al centro", "densidad_follaje": 0.6}},
    costo=costo([40000, 100000], "m2", "estimado", True, "Excavación + suelo filtrante + plantas + bolones; estimado."),
    mantencion={"clp_m2_anio": [2000, 5000], "estimado": True},
    agua={"wucols": "L", "riego_m3_m2_anio": riego("L", 0.6), "fuentes_permitidas": ["lluvia", "escorrentia"]},
    efectos_por_unidad={"area_drenada_por_m2": [5, 20], "escorrentia_retenida_frac_anual": [0.5, 0.9], "escorrentia_coef": [0.0, 0.15],
                        "biodiversidad": {"factor_biotopo": 1.0}, "fuente": ["suds_lit"], "confianza": "estimado"},
    mapeo_evaluador={"campo": "Superficie.tipo", "valor": "biofiltro_suds"},
    restricciones={"napa_min_m": 1.0, "distancia_fundacion_min_m": 3, "pendiente_max_grados": 8},
    compatibilidades={"combina_bien": ["agua_cosecha_lluvia", "parque_plaza_bolsillo", "edificio_patio_bioclimatico"], "excluye": []},
    patrones_biofilicos=[5, 7, 8], casos=[],
)

add(
    id="agua_humedal_urbano", nombre="Humedal urbano construido", categoria="agua",
    descripcion="Humedal de flujo superficial o subsuperficial que trata aguas grises o de canal y crea hábitat (totora, junquillo, sauce chileno). "
                "Donde ya existe un humedal se protege y amplía (Ley 21.202 de Humedales Urbanos).",
    unidad="m2",
    forma_3d={"geometria": "humedal", "parametros": {"profundidad_m": [0.3, 1.0], "islas": True, "pasarela": True, "borde": "irregular con playas de grava"},
              "materiales": [M["agua"], M["bolon"], M["madera"]],
              "vegetacion": {"estratos": ["acuatica", "ribereña", "arbol_riberano"], "especies_sugeridas": ["sauce_chileno", "patagua", "chilca", "canelo"],
                             "distribucion": "anillos concéntricos por profundidad", "densidad_follaje": 0.7}},
    costo=costo([60000, 200000], "m2", "estimado", True, "Movimiento de tierra + impermeabilización o sustrato + plantas acuáticas; estimado."),
    mantencion={"clp_m2_anio": [2000, 8000], "estimado": True, "tareas": "control de mosquitos con fauna (peces nativos, aves), poda de totora"},
    agua={"wucols": "H", "consumo_m3_m2_anio": [0.8, 1.2], "nota": "evaporación ≈ ET0; solo con aguas grises tratadas, de canal o napa; nunca potable",
          "fuentes_permitidas": ["aguas_grises_tratadas", "canal", "napa", "lluvia"]},
    efectos_por_unidad={"dT_aire_C": [1, 3], "biodiversidad": {"factor_biotopo": 1.0, "habitat": ["aves acuáticas (tagua, garza)", "anfibios (sapito de cuatro ojos)", "insectos acuáticos"]},
                        "tratamiento_aguas_grises": True, "confianza": "estimado"},
    mapeo_evaluador={"campo": "CuerpoAgua.tipo / Superficie.tipo", "valor": "humedal"},
    restricciones={"requiere": "fuente de agua no potable permanente", "normativa": ["Ley 21.202 Humedales Urbanos", "Ley 21.075 aguas grises"]},
    compatibilidades={"combina_bien": ["agua_reuso_aguas_grises", "agua_renaturalizacion_cauce", "parque_bosque_esclerofilo"], "excluye": []},
    patrones_biofilicos=[1, 2, 5, 7, 13], casos=["Humedales urbanos de Chile", "Bishan-Ang Mo Kio"],
)

add(
    id="agua_renaturalizacion_cauce", nombre="Renaturalización de canal o cauce", categoria="agua",
    descripcion="Canal revestido o entubado (Zanjón de la Aguada, canales San Carlos, Las Perdices, Santa Marta) convertido en cauce con "
                "bordes blandos, terrazas inundables y bosque ribereño. Lógica de Bishan-Ang Mo Kio, Cheonggyecheon, Kaukari y Mapocho 42K.",
    unidad="m lineal",
    forma_3d={"geometria": "cauce_terrazas", "parametros": {"ancho_m": [15, 60], "terrazas_inundables": [2, 3], "borde": "gaviones vegetados y bolones"},
              "materiales": [M["bolon"], M["piedra"], M["agua"], M["madera"]],
              "vegetacion": {"estratos": ["arbol_riberano", "arbusto", "gramineas", "acuatica"], "especies_sugeridas": ["sauce_chileno", "patagua", "maiten", "chilca", "maqui", "canelo"],
                             "distribucion": "gradiente húmedo-seco desde el eje", "densidad_follaje": 0.7}},
    costo=costo([5000000, 30000000], "m lineal", "estimado", True, "Orden de magnitud desde Cheonggyecheon (~US$380 M / 5,8 km) y Kaukari; muy dependiente de expropiaciones; ver casos."),
    mantencion={"clp_ml_anio": [50000, 200000], "estimado": True},
    agua={"nota": "usa el caudal del canal; no consume agua potable"},
    efectos_por_unidad={"dT_aire_C": [3.3, 5.9], "nota": "Cheonggyecheon: 3,3–5,9 °C menos junto al arroyo que en vía paralela",
                        "biodiversidad": {"factor_biotopo": 1.0, "nota": "Cheonggyecheon: especies de plantas 62 → 308"}, "fuente": ["lps_cheonggyecheon"], "confianza": "medido (Seúl)"},
    mapeo_evaluador={"campo": "CuerpoAgua.tipo='canal' + Superficie humedal/pradera + Arbol[]", "valor": "tramo"},
    restricciones={"requiere": "candado 'calles' abierto si hay vía sobre el canal; DGA/DOH", "normativa": ["Código de Aguas", "Ley 21.202", "DOH (cauces)"],
                   "riesgo": "crecidas: diseño hidráulico obligatorio"},
    compatibilidades={"combina_bien": ["agua_humedal_urbano", "parque_bosque_esclerofilo", "calle_ciclovia_sombreada", "suelo_muro_piedra_seca"], "excluye": []},
    patrones_biofilicos=[1, 2, 3, 4, 5, 7, 11, 13, 14], casos=["Cheonggyecheon", "Bishan-Ang Mo Kio", "Parque Kaukari", "Mapocho 42K"],
)

add(
    id="agua_cosecha_lluvia", nombre="Cosecha de aguas lluvia en estanque", categoria="agua",
    descripcion="Estanque enterrado o visible (torre de agua de madera o cobre como hito) que capta la lluvia de techos para riego. "
                "En Santiago la lluvia cae en invierno y el riego se necesita en verano: dimensionar con realismo (cubre primavera, no todo el verano).",
    unidad="m3 de estanque",
    forma_3d={"geometria": "estanque", "parametros": {"volumen_m3": [2, 50], "visible": "opcional como hito"}, "materiales": [M["madera"], M["cobre_patina"], M["hormigon"]], "vegetacion": None},
    costo=costo([150000, 500000], "m3", "estimado (pendiente fuente chilena)", True, "Estanque de polietileno o hormigón + filtros + bomba; estimado."),
    mantencion={"clp_m3_anio": [3000, 10000], "estimado": True},
    agua={"aporte_m3_por_m2_techo_anio": [0.15, 0.25], "nota": "≈ lluvia anual (~0,28 m) × coef. captación 0,8 × eficiencia; estimado"},
    efectos_por_unidad={"agua_potable_evitada_m3_anio": "min(captado, demanda de riego en meses con stock)", "caudal_pico_reduccion": "bajo", "confianza": "estimado"},
    mapeo_evaluador={"campo": "agua.riegoM3Anio (descuento de potable)", "valor": "m3 captados"},
    restricciones={"normativa": ["sin restricción especial para riego; consumo humano requiere tratamiento"]},
    compatibilidades={"combina_bien": ["techo_semiintensivo_pradera_nativa", "techo_intensivo_huerto", "agua_jardin_lluvia", "fachada_muro_vivo_modular"], "excluye": []},
    patrones_biofilicos=[5], casos=[],
)

add(
    id="agua_reuso_aguas_grises", nombre="Reúso de aguas grises para riego", categoria="agua",
    descripcion="Aguas de duchas y lavamanos tratadas (filtro + humedal o biorreactor) para riego subsuperficial de fachadas y techos. "
                "Fuente de agua constante todo el año, justo lo que falta en el verano de Santiago. Regulado por la Ley 21.075.",
    unidad="vivienda conectada",
    forma_3d={"geometria": "sistema_tecnico", "parametros": {"visible": "humedal de tratamiento opcional"}, "materiales": [], "vegetacion": None},
    costo=costo([600000, 2000000], "vivienda (en obra nueva, menor)", "estimado", True, "Red dual + tratamiento; estimado; mucho más barato en obra nueva que en retrofit."),
    mantencion={"clp_vivienda_anio": [20000, 60000], "estimado": True},
    agua={"aporte_m3_vivienda_anio": [15, 40], "nota": "estimado: 40–110 L/día de aguas grises por vivienda; ver coeficientes.json",
          "fuentes_permitidas": ["aguas_grises"]},
    efectos_por_unidad={"agua_potable_evitada_m3_anio": [15, 40], "confianza": "estimado"},
    mapeo_evaluador={"campo": "agua.riegoM3Anio (descuento de potable)", "valor": "m3"},
    restricciones={"normativa": ["Ley 21.075 (aguas grises) y su reglamento", "autorización sanitaria SEREMI de Salud"], "requiere": "red dual de desagüe"},
    compatibilidades={"combina_bien": ["fachada_trepadora_cables", "fachada_jardineras_balcon", "edificio_terrazas_cielo", "agua_humedal_urbano"], "excluye": []},
    patrones_biofilicos=[], casos=[],
)

add(
    id="agua_lecho_seco_piedra", nombre="Lecho seco de piedra (agua evocada)", categoria="agua",
    descripcion="Canal de bolones y lajas que en verano es un río seco escultórico y en invierno conduce la lluvia a un jardín de lluvia. "
                "La presencia de agua sin gastar agua: la respuesta santiaguina a la 'fuente decorativa'.",
    unidad="m lineal",
    forma_3d={"geometria": "canal_organico", "parametros": {"ancho_m": [0.6, 2.0], "profundidad_m": [0.1, 0.3], "trazado": "meandro suave"},
              "materiales": [M["bolon"], M["piedra"], M["cobre_patina"]],
              "vegetacion": {"estratos": ["gramineas", "suculenta"], "especies_sugeridas": ["coiron", "chagual", "pata_de_guanaco"], "distribucion": "en bordes", "densidad_follaje": 0.3}},
    costo=costo([40000, 120000], "m lineal", "estimado", True, "Excavación + geotextil + bolones; estimado."),
    mantencion={"clp_ml_anio": [1000, 3000], "estimado": True},
    agua={"riego_m3_anio": 0},
    efectos_por_unidad={"conduccion_escorrentia": True, "confianza": "estimado"},
    mapeo_evaluador={"campo": "Superficie.tipo", "valor": "biofiltro_suds"},
    restricciones={"pendiente_min": 0.005},
    compatibilidades={"combina_bien": ["agua_jardin_lluvia", "calle_biozanja", "parque_bosque_esclerofilo", "suelo_jardin_seco_xerofito"], "excluye": []},
    patrones_biofilicos=[5, 8, 9, 13], casos=[],
)

# ================================================================== SUELO
add(
    id="suelo_despavimentacion", nombre="Desellado (despavimentar patios y estacionamientos)", categoria="suelo",
    descripcion="Retirar asfalto u hormigón que no cumple función (estacionamientos sobredimensionados, patios, platabandas) y devolver suelo vivo con compost. "
                "Es el paso previo de casi toda intervención de suelo y lo que más baja la temperatura superficial por peso.",
    unidad="m2",
    forma_3d={"geometria": "cambio_de_superficie", "parametros": {"profundidad_retiro_m": [0.1, 0.3], "compost_cm": [5, 10]}, "materiales": [M["maicillo"]], "vegetacion": None},
    costo=costo([12000, 35000], "m2", "estimado", True, "Rotura + retiro a botadero + compost; estimado por partidas."),
    mantencion={},
    agua={"riego_m3_anio": 0},
    efectos_por_unidad={"escorrentia_coef_antes_despues": [0.9, 0.3], "dT_superficie_C": [10, 20], "co2e_residuo": "escombro reciclable como base granular",
                        "confianza": "estimado"},
    mapeo_evaluador={"campo": "Superficie.tipo asfalto/hormigon → suelo_desnudo/maicillo/jardin_seco_nativo", "valor": "área"},
    restricciones={"requiere": "candado 'calles' para calzada; libre en patios privados con acuerdo"},
    compatibilidades={"combina_bien": ["suelo_jardin_seco_xerofito", "parque_plaza_bolsillo", "parque_patio_escolar_oasis", "agua_jardin_lluvia"], "excluye": []},
    patrones_biofilicos=[7], casos=["Cours Oasis", "programas Depave (Portland)"],
)

add(
    id="suelo_jardin_seco_xerofito", nombre="Jardín seco xerófito de alta textura", categoria="suelo",
    descripcion="Gravilla, lajas y rocas con suculentas, chaguales, coirón y arbustos de matorral. Floración intensa en primavera y textura todo el año. "
                "Reemplaza el césped de platabandas y antejardines con 70–90 % menos riego.",
    unidad="m2",
    forma_3d={"geometria": "jardin_rocalla", "parametros": {"rocas_por_10m2": [2, 5], "cobertura_vegetal": [0.4, 0.7], "mulch": "gravilla 5 cm"},
              "materiales": [M["grava"], M["piedra"], M["bolon"]],
              "vegetacion": {"estratos": ["suculenta", "gramineas", "arbusto_bajo", "bulbo"], "especies_sugeridas": ["chagual", "pata_de_guanaco", "coiron", "romerillo", "frankenia", "bulbine", "alstroemeria"],
                             "distribucion": "grupos impares alrededor de rocas", "densidad_follaje": 0.5}},
    costo=costo([18000, 45000], "m2", "estimado", True, "Gravilla + rocas + plantas + goteo; estimado."),
    mantencion={"clp_m2_anio": [800, 3000], "estimado": True},
    agua={"wucols": "VL", "riego_m3_m2_anio": riego("VL") if riego("VL")[1] > 0 else [0.0, 0.05], "fuentes_permitidas": ["lluvia", "aguas_grises_tratadas", "potable"],
          "comparacion": f"césped (WUCOLS H) ≈ {riego('H')} m3/m2/año con el mismo método"},
    efectos_por_unidad={"escorrentia_coef": [0.2, 0.4], "dT_superficie_C": [5, 15], "biodiversidad": {"factor_biotopo": 0.7, "habitat": ["abejas nativas", "lagartijas"]},
                        "confianza": "estimado"},
    mapeo_evaluador={"campo": "Superficie.tipo", "valor": "jardin_seco_nativo"},
    restricciones={"sol_min_h_verano": 5},
    compatibilidades={"combina_bien": ["agua_lecho_seco_piedra", "suelo_muro_piedra_seca", "suelo_despavimentacion"], "excluye": ["suelo_pradera_nativa"]},
    patrones_biofilicos=[1, 8, 9], casos=[],
)

add(
    id="suelo_pradera_nativa", nombre="Pradera nativa en reemplazo de césped", categoria="suelo",
    descripcion="Mezcla de gramíneas nativas, anuales de primavera (añañuca, alstroemeria) y cubresuelos transitables (Phyla, Dichondra) donde hoy hay césped. "
                "Se corta 2 veces al año; verde en invierno-primavera, dorado en verano (aceptar el dorado es parte de la estética).",
    unidad="m2",
    forma_3d={"geometria": "cubierta_baja", "parametros": {"altura_m": [0.1, 0.5], "senderos_cortados": True},
              "materiales": [M["maicillo"]],
              "vegetacion": {"estratos": ["gramineas", "herbacea", "cubresuelo"], "especies_sugeridas": ["coiron", "lippia", "dichondra", "alstroemeria", "oxalis"],
                             "distribucion": "matriz + manchas", "densidad_follaje": 0.8}},
    costo=costo([8000, 25000], "m2", "estimado", True, "Preparación de suelo + semillas/plántulas; estimado."),
    mantencion={"clp_m2_anio": [500, 2500], "estimado": True},
    agua={"wucols": "L", "riego_m3_m2_anio": riego("L"), "fuentes_permitidas": ["lluvia", "aguas_grises_tratadas", "potable"],
          "comparacion": f"césped ≈ {riego('H')} m3/m2/año"},
    efectos_por_unidad={"escorrentia_coef": [0.1, 0.25], "biodiversidad": {"factor_biotopo": 1.0}, "confianza": "estimado"},
    mapeo_evaluador={"campo": "Superficie.tipo", "valor": "pradera_nativa"},
    restricciones={},
    compatibilidades={"combina_bien": ["parque_bosque_esclerofilo", "parque_jardin_polinizadores"], "excluye": ["suelo_jardin_seco_xerofito"]},
    patrones_biofilicos=[1, 3, 7], casos=[],
)

add(
    id="suelo_muro_piedra_seca", nombre="Muro de piedra seca y gaviones vegetados", categoria="suelo",
    descripcion="Muros bajos de piedra sin mortero (pircas, tradición rural chilena) para terrazas, bancas y bordes: hábitat de reptiles e insectos, "
                "masa térmica y cero cemento.",
    unidad="m lineal (h ≈ 0,6–1,0 m)",
    forma_3d={"geometria": "muro_pirca", "parametros": {"altura_m": [0.4, 1.0], "ancho_m": [0.5, 0.8], "trazado": "curvas de nivel"},
              "materiales": [M["piedra"], M["bolon"]],
              "vegetacion": {"estratos": ["cubresuelo", "suculenta"], "especies_sugeridas": ["pata_de_guanaco", "sedum", "oxalis"], "distribucion": "en juntas y coronamiento", "densidad_follaje": 0.2}},
    costo=costo([80000, 200000], "m lineal", "estimado", True, "Piedra + mano de obra especializada; estimado."),
    mantencion={"clp_ml_anio": [0, 2000], "estimado": True},
    agua={"riego_m3_anio": 0},
    efectos_por_unidad={"biodiversidad": {"habitat": ["lagartijas (Liolaemus)", "insectos", "abejas"]}, "co2e_incorporado": "≈ 0 (sin cemento)", "confianza": "estimado"},
    mapeo_evaluador={"campo": "biodiversidad (bonificación de hábitat)", "valor": "m lineal"},
    restricciones={"altura_max_m": 1.2},
    compatibilidades={"combina_bien": ["parque_bosque_esclerofilo", "suelo_jardin_seco_xerofito", "calle_bandejon_miyawaki", "agua_renaturalizacion_cauce"], "excluye": []},
    patrones_biofilicos=[8, 9, 12], casos=["pircas del Valle Central"],
)

FUENTES = {
    "perez2014": "Pérez, G., Coma, J., Martorell, I., Cabeza, L. F. (2014). Vertical Greenery Systems (VGS) for energy saving in buildings: a review. Renewable and Sustainable Energy Reviews 39: 139–165.",
    "epa_heat": "US EPA. Using Green Roofs to Reduce Heat Islands. https://www.epa.gov/heatislands/using-green-roofs-reduce-heat-islands",
    "epa_cool": "US EPA. Using Cool Roofs to Reduce Heat Islands. https://www.epa.gov/heatislands/using-cool-roofs-reduce-heat-islands",
    "epa_trees": "US EPA. Using Trees and Vegetation to Reduce Heat Islands (superficies sombreadas 11–25 °C más frías; ET + sombra −1 a −5 °C en picos). https://www.epa.gov/heatislands/using-trees-and-vegetation-reduce-heat-islands",
    "santamouris2014": "Santamouris, M. (2014). Cooling the cities – A review of reflective and green roof mitigation technologies to fight heat island and improve comfort in urban environments. Solar Energy 103: 682–703.",
    "getter2009": "Getter, K. L., Rowe, D. B., Robertson, G. P., Cregg, B. M., Andresen, J. A. (2009). Carbon sequestration potential of extensive green roofs. Environmental Science & Technology 43(19): 7564–7570.",
    "berndtsson2010": "Berndtsson, J. C. (2010). Green roof performance towards management of runoff water quantity and quality: A review. Ecological Engineering 36(4): 351–360.",
    "nowak2013": "Nowak, D. J., Greenfield, E. J., Hoehn, R. E., Lapoint, E. (2013). Carbon storage and sequestration by trees in urban and community areas of the United States. Environmental Pollution 178: 229–236 (0,28 kgC/m² de copa/año ≈ 1,03 kgCO2/m²/año).",
    "bowler2010": "Bowler, D. E., Buyung-Ali, L., Knight, T. M., Pullin, A. S. (2010). Urban greening to cool towns and cities: A systematic review of the empirical evidence. Landscape and Urban Planning 97(3): 147–155.",
    "ahiablame2012": "Ahiablame, L. M., Engel, B. A., Chaubey, I. (2012). Effectiveness of low impact development practices: literature review and suggestions for future research. Water, Air, & Soil Pollution 223: 4253–4273.",
    "janhall2015": "Janhäll, S. (2015). Review on urban vegetation and particle air pollution – Deposition and dispersion. Atmospheric Environment 105: 130–137.",
    "mueller2020": "Mueller, N. et al. (2020). Changing the urban design of cities for health: The superblock model. Environment International 134: 105132.",
    "pvgis_santiago": "PVGIS (JRC), Santiago −33,45/−70,66, 20°: 1.551,5 kWh/kWp/año. data/neteo/solar/raw/pvgis_pvcalc_E_20.json",
    "ds1_2022": "DS 1/2022 MMA, Norma de emisión para la regulación de la contaminación lumínica, art. 6 (texto en data/sim/normativa/raw/cl__leychile__norm__v1/a36ec643a5aa6f10.json).",
    "lps_cheonggyecheon": "Landscape Architecture Foundation, Landscape Performance Series: Cheonggyecheon Stream Restoration. https://www.landscapeperformance.org/case-study-briefs/cheonggyecheon-stream-restoration",
    "lush": "URA Singapur, LUSH Programme (Landscaping for Urban Spaces and High-Rises). https://www.ura.gov.sg/Corporate/Guidelines/Circulars/dc17-06",
    "medellin_ashden": "Ashden Awards 2019, Medellín Green Corridors (−2 °C reportado). https://ashden.org/awards/winners/medellin-city-council/",
    "miyawaki_critica": "Ver investigacion/neteo/arquitectura_biofilica.md, sección Miyawaki (evidencia parcial; Schirone et al. 2011).",
    "suds_lit": "Rango de literatura SUDS / LID para biorretención (Ahiablame 2012; guías de diseño de jardines de lluvia); estimado.",
    "biosolar_lit": "Literatura de techos biosolares (p. ej. Hui & Chan 2011; Chemisana & Lamnatou 2014): ganancia de rendimiento FV variable, 1–8 % [no verificado en detalle].",
}

doc = {
    "version": "1.0",
    "generado_por": "scripts/neteo/intervenciones_catalogo.py",
    "descripcion": "Catálogo de tipologías de intervención biofílica para el generador procedural de NETEO (Santiago de Chile). "
                   "Cada tipología trae su forma 3D paramétrica, costo, mantención, agua, efectos por unidad, mapeo al evaluador "
                   "(investigacion/neteo/evaluador_diseno.md), restricciones y compatibilidades. El valor está en combinarlas: ver reglas_combinacion.",
    "moneda": {"CLP_por_UF": UF, "CLP_por_USD": USD, "fecha": "2026-12-05", "fuente": "data/neteo/costos/raw/mindicador.json"},
    "metodo_riego": {"formula": "riego_m3_m2_anio = (KL·ET0 − Pe)/1000", "ET0_mm_anio": ET0, "Pe_mm_anio": PE, "KL_WUCOLS": KL,
                      "fuente": "data/neteo/coeficientes.json (et0_anual_santiago_mm, pp_anual_santiago_mm, precipitacion_efectiva_frac)", "nota": "KL por categoría WUCOLS IV (UC ANR); el evaluador usa ctx.clima y wucols_ks cuando existan."},
    "nota_costos": "Todos los costos con estimado=true son órdenes de magnitud por partidas o conversión de rangos internacionales; "
                   "se reemplazaron por los de investigacion/neteo/arquitectura_biofilica.md (Parte C) cuando hay fuente chilena (campo fuente).",
    "nota_efectos": "Los efectos son por unidad y con rango. El evaluador usa coeficientes.json por id; estos valores son la referencia del catálogo "
                    "y sirven al generador para preseleccionar, no reemplazan al evaluador.",
    "categorias": ["fachada", "techo", "edificio_nuevo", "calle", "parque", "agua", "suelo"],
    "patrones_biofilicos": {str(i + 1): n for i, n in enumerate([
        "Conexión visual con la naturaleza", "Conexión no visual", "Estímulos sensoriales no rítmicos", "Variabilidad térmica y de aire",
        "Presencia de agua", "Luz dinámica y difusa", "Conexión con sistemas naturales", "Formas biomórficas", "Conexión con materiales",
        "Complejidad y orden", "Prospecto", "Refugio", "Misterio", "Riesgo/peligro"])},
    "reglas_combinacion": {
        "min_tipologias_por_zona": 4, "max_fraccion_area_una_tipologia": 0.5, "min_categorias_distintas": 3,
        "min_estratos_por_manzana": 4, "min_fraccion_nativas": 0.7, "regla_santamour": {"especie": 0.10, "genero": 0.20, "familia": 0.30},
        "min_patrones_biofilicos": 9, "luz_cct_max_k": 2700, "prohibido": ["césped en bandejones", "agua potable ornamental sin recirculación", "especies invasoras"],
        "continuidad": "cada intervención verde debe tocar o estar a ≤ 30 m de otra (red, no parches)",
        "fuente": "investigacion/neteo/estetica.md",
    },
    "recetas": {
        "canon_centro_HW_mayor_1_5": ["fachada_trepadora_cables", "fachada_medianero_ciego_verde", "fachada_jardineras_balcon", "techo_biosolar",
                                       "calle_arbol_columnar", "calle_pavimento_permeable", "calle_luz_calida_rasante", "fachada_nidales_integrados"],
        "avenida_periferia_HW_menor_0_5": ["calle_bandejon_miyawaki", "calle_biozanja", "calle_arbol_copa_grande", "calle_suelo_estructural",
                                            "calle_ciclovia_sombreada", "parque_plaza_bolsillo", "suelo_despavimentacion"],
        "torre_obra_nueva": ["edificio_terrazas_cielo", "edificio_hormigon_bajo_carbono", "techo_intensivo_huerto", "agua_reuso_aguas_grises",
                             "agua_cosecha_lluvia", "edificio_primer_piso_permeable", "techo_solar_fv"],
        "manzana_media_altura_obra_nueva": ["edificio_madera_masiva", "edificio_patio_bioclimatico", "agua_jardin_lluvia", "techo_biosolar", "fachada_nidales_integrados"],
        "ribera_o_canal": ["agua_renaturalizacion_cauce", "agua_humedal_urbano", "parque_bosque_esclerofilo", "suelo_muro_piedra_seca", "parque_sendero_misterio"],
        "barrio_sin_tocar_edificios": ["techo_extensivo_sedum_nativas", "fachada_trepadora_cables", "calle_arbol_copa_grande", "calle_suelo_estructural",
                                       "calle_biozanja", "parque_patio_escolar_oasis", "parque_jardin_polinizadores", "suelo_jardin_seco_xerofito"],
    },
    "fuentes": FUENTES,
    "intervenciones": I,
}

# --- costos con fuente (investigacion/neteo/arquitectura_biofilica.md, Parte C, referencias [Cn]) --
CC = "investigacion/neteo/arquitectura_biofilica.md, Parte C"
OVERRIDES = {
    "techo_extensivo_sedum_nativas": costo([100000, 205000], "m2", f"{CC} [C43][C44][C45]", True,
        "Conversión desde EE. UU. (USD 10–20/ft²); no hay precio chileno publicado. Baja con la escala (MPCA [C45]). Mantención: 1.000–20.000 CLP/m²/año [C43][C45]."),
    "techo_semiintensivo_pradera_nativa": costo([150000, 300000], "m2", f"{CC} [C43][C44]", True, "Interpolado entre extensivo e intensivo convertidos desde EE. UU."),
    "techo_intensivo_huerto": costo([205000, 410000], "m2", f"{CC} [C43][C44]", True, "Techo intensivo convertido desde EE. UU. (USD 20–40/ft²)."),
    "techo_bosquete_podio": costo([300000, 500000], "m2", f"{CC} [C43][C44]", True, "Tramo alto de techo intensivo (árboles); sin refuerzo estructural."),
    "techo_biosolar": costo([200000, 350000], "m2", f"{CC} [C43][C57][C58]", True, "Techo extensivo (100–205 mil) + 0,1 kWp/m² × 1,0–1,5 M CLP/kWp + estructura elevada."),
    "fachada_muro_vivo_modular": costo([88000, 495000], "m2", f"{CC} [C46]", True, "Conversión desde España (80–450 €/m²); en Chile solo hay paneles artificiales en retail."),
    "techo_solar_fv": costo([1000000, 2000000], "kWp", f"{CC} [C57][C58][C59]", False,
        "Casa Solar (compra agregada) 1.256.520 CLP/kWp [C57]; estudio MinEnergía-GIZ hasta USD 2.668/kWp en 1–5 kWp; sistemas residenciales pequeños pueden llegar a 4 M/kWp [C59]."),
    "fachada_parasol_fotovoltaico": costo([1500000, 3500000], "kWp", f"{CC} [C57][C58]", True, "FV en techo × 1,5–2 por estructura en voladizo."),
    "parque_plaza_bolsillo": costo([166000, 228000], "m2", f"{CC} [C51][C52]", False, "Estándar de calidad de la convocatoria Espacios Públicos MINVU RM: 4–5,5 UF/m² (2025)."),
    "parque_bosque_esclerofilo": costo([129500, 221000], "m2", f"{CC} [C11][C14][C22]", False,
        "Parques reales en Chile (Parque de la Familia, Parque Fluvial Constitución, Parque Mapocho Río), cálculo propio del ayudante. Un bosque con poca obra dura debería quedar bajo este rango (estimado)."),
    "calle_biozanja": costo([31000, 150000], "m2", f"{CC} [C55][C56]", True, "Conversión desde EE. UU. (Chicago USD 3–4/ft² simple; con estructuras más)."),
    "agua_jardin_lluvia": costo([31000, 100000], "m2", f"{CC} [C55][C56]", True, "Conversión desde EE. UU. (jardín de lluvia simple)."),
    "agua_cosecha_lluvia": costo([140000, 400000], "m3", f"{CC} [C60]", True, "Estanque tricapa 1 m³ 100–160 mil en retail [C60] + canaletas, filtro y bomba (estimado)."),
}
MANT_AREAS_VERDES = {"clp_m2_anio": [1625, 2700], "fuente": f"{CC} [C49][C50]", "estimado": False,
                     "nota": "Promedio nacional 1.625 CLP/m²/año (Políticas Públicas UC) y ~224 CLP/m²/mes en La Serena; Santiago probablemente más alto [no verificado]"}
for x in I:
    if x["id"] in OVERRIDES:
        x["costo"] = OVERRIDES[x["id"]]
    if x["id"] in ("parque_plaza_bolsillo", "parque_bosque_esclerofilo", "suelo_pradera_nativa", "parque_jardin_polinizadores"):
        x["mantencion"] = MANT_AREAS_VERDES
    if x["id"] == "techo_extensivo_sedum_nativas":
        x["mantencion"] = {"clp_m2_anio": [1000, 20000], "fuente": f"{CC} [C43][C45]", "estimado": True, "tareas": "2–4 visitas/año"}
    if x["id"] == "calle_bandejon_miyawaki":
        x["costo"]["metodo"] += " Referencia: peumo o quillay de 30 cm a ~4.100 CLP en retail (Sodimac) [C48]; CONAF entrega plantas gratis a municipios [C35]."
    if x["id"] == "calle_ciclovia_sombreada":
        x["costo"]["metodo"] += " Referencia: Mapocho 42K, tramo Vitacura, ~1.490 MM CLP/km ≈ 1,49 M CLP/m lineal [C6][C7]."

doc["precio_agua"] = {"agua_potable_clp_m3": [1200, 1470], "central": 1300, "fuente": f"{CC} [C61][C62]", "estimado": True,
                      "nota": "Valor implícito de una boleta típica; el oficial está en el Decreto 47/2025 (no extraído)."}
doc["costo_riego_goteo_clp_m2"] = {"rango": [2000, 4000], "fuente": f"{CC} [C53][C54]"}

# --- referencias a data/neteo/coeficientes.json (manda sobre los valores de referencia de este catálogo) ---
COEF_REF = {
 "fachada_trepadora_cables": ["dt_fachada_verde_superficie", "baf_muro_verde"],
 "fachada_medianero_ciego_verde": ["dt_fachada_verde_superficie", "baf_muro_verde"],
 "fachada_jardineras_balcon": ["dt_fachada_verde_superficie", "baf_veg_sin_suelo_menos_80cm"],
 "fachada_muro_vivo_modular": ["dt_fachada_verde_superficie", "baf_muro_verde"],
 "fachada_celosia_trepadora": ["dt_fachada_verde_superficie", "ahorro_envolvente_mejorada", "baf_muro_verde"],
 "fachada_parasol_fotovoltaico": ["pv_rendimiento_santiago", "fe_sen_2024", "fe_sen_2050", "ei_pv"],
 "techo_extensivo_sedum_nativas": ["ei_techo_verde_extensivo", "ahorro_techo_verde_energia", "retencion_techo_verde_ext", "c_escorrentia_techo_verde_ext", "dt_techo_verde_ciudad", "baf_techo_verde_extensivo"],
 "techo_semiintensivo_pradera_nativa": ["ahorro_techo_verde_energia", "baf_techo_verde_semiintensivo", "dt_techo_verde_ciudad"],
 "techo_intensivo_huerto": ["ahorro_techo_verde_energia", "baf_techo_verde_intensivo"],
 "techo_bosquete_podio": ["baf_techo_verde_intensivo", "seq_copa_kgC_m2", "descuento_seq_santiago", "c_a_co2"],
 "techo_frio_alto_albedo": ["dt_albedo_techos_por_0_1", "dt_albedo_ciudad_por_0_1"],
 "techo_solar_fv": ["pv_rendimiento_santiago", "fe_sen_2024", "fe_sen_2050", "ei_pv"],
 "techo_biosolar": ["pv_rendimiento_santiago", "fe_sen_2024", "ei_pv", "ei_techo_verde_extensivo", "baf_techo_verde_extensivo"],
 "techo_habitat_arido": ["baf_techo_verde_extensivo"],
 "techo_azul_retencion": ["baf_infiltracion_lluvia_techo", "pd10_santiago_mm", "cd1_t10"],
 "edificio_reuso_adaptativo": ["frac_rehab_vs_nuevo", "ei_demolicion", "ei_m2_hormigon_cl"],
 "edificio_madera_masiva": ["ei_m2_clt_cl", "co2_biogenico_madera", "ei_m2_hormigon_cl"],
 "edificio_terrazas_cielo": ["seq_copa_kgC_m2", "baf_veg_sin_suelo_mas_80cm"],
 "edificio_podio_escalonado": ["baf_veg_sin_suelo_mas_80cm", "seq_copa_kgC_m2"],
 "edificio_patio_bioclimatico": ["baf_veg_conectada_suelo", "seq_copa_kgC_m2", "dutci_sombra_arbol"],
 "edificio_hormigon_bajo_carbono": ["ahorro_cemento_bajo_carbono", "ef_hormigon_cl"],
 "edificio_primer_piso_permeable": ["baf_semiabierto"],
 "calle_arbol_copa_grande": ["seq_copa_kgC_m2", "descuento_seq_santiago", "ei_arbol_plantado", "dutci_sombra_arbol", "dtmrt_sombra_arbol", "remocion_pm25_g_m2", "regla_canon_hw", "valor_arbol_calle_pct", "copa30_enfriamiento"],
 "calle_arbol_columnar": ["seq_copa_kgC_m2", "dutci_sombra_arbol", "regla_canon_hw", "remocion_pm25_g_m2"],
 "calle_suelo_estructural": ["c_escorrentia_jardin_lluvia"],
 "calle_bandejon_miyawaki": ["seq_copa_kgC_m2", "seq_suelo_jardin_nativo_tC_ha", "baf_veg_conectada_suelo"],
 "calle_biozanja": ["c_escorrentia_jardin_lluvia", "baf_veg_conectada_suelo"],
 "calle_pavimento_permeable": ["c_escorrentia_adoquin_permeable", "baf_semiabierto"],
 "calle_superilla_pacificada": ["c_escorrentia_adoquin_permeable"],
 "calle_ciclovia_sombreada": ["seq_copa_kgC_m2", "dutci_sombra_arbol", "dt_mitigacion_pico"],
 "calle_pergola_sombra": ["dutci_sombra_arbol"],
 "parque_plaza_bolsillo": ["dt_parque_dia", "c_escorrentia_parque_plaza", "regla_3_30_300", "oms_verde_min_ha"],
 "parque_bosque_esclerofilo": ["dt_parque_dia", "seq_copa_kgC_m2", "seq_suelo_jardin_nativo_tC_ha", "baf_veg_conectada_suelo", "c_escorrentia_parque_plaza"],
 "parque_jardin_polinizadores": ["baf_veg_conectada_suelo", "seq_suelo_jardin_nativo_tC_ha"],
 "parque_huerto_comunitario": ["baf_veg_conectada_suelo"],
 "parque_patio_escolar_oasis": ["dutci_sombra_arbol", "c_escorrentia_maicillo", "baf_veg_conectada_suelo"],
 "parque_sendero_misterio": [],
 "agua_jardin_lluvia": ["c_escorrentia_jardin_lluvia", "baf_veg_conectada_suelo"],
 "agua_humedal_urbano": ["dt_agua_urbana", "baf_cuerpo_agua"],
 "agua_renaturalizacion_cauce": ["dt_agua_urbana", "baf_cuerpo_agua", "baf_veg_conectada_suelo"],
 "agua_cosecha_lluvia": ["pp_anual_santiago_mm"],
 "agua_reuso_aguas_grises": [],
 "agua_lecho_seco_piedra": ["c_escorrentia_jardin_lluvia"],
 "suelo_despavimentacion": ["c_escorrentia_asfalto", "c_escorrentia_suelo_desnudo", "c_escorrentia_maicillo"],
 "suelo_jardin_seco_xerofito": ["seq_suelo_jardin_nativo_tC_ha", "baf_veg_conectada_suelo", "wucols_ks"],
 "suelo_pradera_nativa": ["seq_suelo_jardin_nativo_tC_ha", "seq_suelo_cesped_tC_ha", "factor_mantencion_cesped", "wucols_ks"],
 "suelo_muro_piedra_seca": [],
 "calle_luz_calida_rasante": [],
 "fachada_nidales_integrados": [],
}
coef_path = RAIZ / "data/neteo/coeficientes.json"
coef_ids = set()
if coef_path.exists():
    coef_ids = {c["id"] for c in json.load(open(coef_path))["coeficientes"]}
for x in I:
    refs = COEF_REF.get(x["id"], [])
    x["coef_ref"] = [r for r in refs if not coef_ids or r in coef_ids]
    falt = [r for r in refs if coef_ids and r not in coef_ids]
    if falt:
        print("aviso: coeficientes inexistentes", x["id"], falt)
doc["nota_coeficientes"] = ("coef_ref lista los ids de data/neteo/coeficientes.json que el evaluador usa para esa tipología. "
                            "Si un valor de efectos_por_unidad difiere del coeficiente (p. ej. escorrentía del adoquín permeable 0,6 o retención del techo extensivo 0,45), manda coeficientes.json.")

# --- validaciones -------------------------------------------------------------------------------
ids = [x["id"] for x in I]
assert len(ids) == len(set(ids)), "ids duplicados"
for x in I:
    assert x["categoria"] in doc["categorias"], x["id"]
    for k in ("combina_bien", "excluye"):
        for o in x["compatibilidades"].get(k, []):
            assert o in ids, f"{x['id']} → {o} no existe"
    for f in (x["efectos_por_unidad"].get("fuente") or []):
        if f not in FUENTES and not f.startswith("materia"):
            raise AssertionError(f"{x['id']}: fuente {f} sin definir")
for r, lista in doc["recetas"].items():
    for o in lista:
        assert o in ids, f"receta {r} → {o}"

esp_path = RAIZ / "data/neteo/especies.json"
faltan = set()
if esp_path.exists():
    try:
        esp_ids = {e["id"] for e in json.load(open(esp_path))["especies"]}
        for x in I:
            veg = (x.get("forma_3d") or {}).get("vegetacion") or {}
            for s in veg.get("especies_sugeridas", []):
                if s not in esp_ids:
                    faltan.add(s)
    except Exception as e:  # el archivo puede estar a medio escribir por otro agente
        print("aviso: no se pudo leer especies.json:", e)
doc["especies_no_encontradas_en_catalogo"] = sorted(faltan)

SALIDA.write_text(json.dumps(doc, ensure_ascii=False, indent=1))
print(f"{len(I)} intervenciones → {SALIDA}")
from collections import Counter
print(Counter(x["categoria"] for x in I))
if faltan:
    print("especies sugeridas que no están en especies.json:", sorted(faltan))
