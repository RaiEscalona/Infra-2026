#!/usr/bin/env python3
"""Zero Extra Budget · catálogo de partidas, factores de emisión, precios y sustituciones (data/zeb/catalogo.json).

Uso: uv run scripts/zeb/catalogo.py

Los valores salen del dataset verificado del agente Z01 (zero-extra-budget/datos/materials_lowcarbon.json) por id de registro,
con su fuente, tipo y confianza. Lo que el dataset no trae va como 'supuesto' o 'ilustrativo' (prototipo Z10) y lo dice.
El mismo catálogo lo leen procesar.py (Python) y el visor (sim/zeb), así que las reglas de clasificación usan regex
compatibles con JavaScript.

Convenciones: costo en CLP por unidad (sin IVA salvo que la fuente diga otra cosa), carbono kgCO2e A1-A3 por unidad.
Viabilidad (Z13 arquitectura, Z14 estructura, Z15 tramitación):
  automatico  especificación equivalente: misma norma y desempeño, sin firmas nuevas (la ITO lo verifica)
  revision    un profesional debe validarlo (calculista, arquitecto o especialista), sin trámite municipal
  tramite     cambia el proyecto aprobado: modificación de proyecto ante la DOM (OGUC 5.1.17), 0,75 % del presupuesto afectado
"""
import json, pathlib, datetime

RAIZ = pathlib.Path(__file__).resolve().parents[2]          # estratos/
Z01 = RAIZ.parent / "zero-extra-budget" / "datos" / "materials_lowcarbon.json"
SALIDA = RAIZ / "data" / "zeb" / "catalogo.json"
UF = 40798.57  # CLP por UF, tabla MINVU usada por Z01

reg = {r["id"]: r for r in json.load(open(Z01))["registros"]}


def clp(o):
    if o is None or o.get("valor") is None:
        return None
    return round(o["valor_clp_equiv"] if o.get("valor_clp_equiv") else (o["valor"] * UF if o.get("moneda") == "UF" else o["valor"]), 1)


def dato(valor, unidad, fuente, tipo, confianza, url=None, nota=None, registro=None):
    return {"valor": valor, "unidad": unidad, "fuente": fuente, "tipo": tipo, "confianza": confianza, "url": url, "nota": nota, "registro": registro}


def de_z01(rid, lado, campo, factor=1.0, unidad=None):
    """lado: 'conv' | 'alt'; campo: 'ef' | 'precio'. factor convierte unidad (p. ej. kgCO2e/t -> kgCO2e/kg)."""
    o = reg[rid][f"{campo}_{lado}"]
    v = clp(o) if campo == "precio" else o.get("valor")
    return dato(None if v is None else round(v * factor, 4), unidad or o.get("unidad"), o.get("fuente"), o.get("tipo"), o.get("confianza"),
                o.get("url"), o.get("nota") or o.get("supuestos"), rid)


def opcion(id, nombre, costo, co2, viab, aprueba, motivo, qty=1.0, nota=None):
    return {"id": id, "nombre": nombre, "costo": costo, "co2": co2, "qty_mult": qty,
            "viabilidad": {"nivel": viab, "aprueba": aprueba, "motivo": motivo}, "nota": nota}


ILU = "Z10, catálogo ilustrativo (no es dato chileno verificado)"
FUENTE_VIAB = "research-zeb Z13 (arquitectura), Z14 (estructura), Z15 (tramitación)"

hb = de_z01("Z01-008", "conv", "ef")                      # 320 línea base nacional
eco = de_z01("Z01-008", "alt", "ef")                      # 179 DAP Polpaico
p_g25 = de_z01("Z01-003", "alt", "precio")                # HN25 121.730
def relativo(base, rid, campo):
    r = reg[rid]; c, a = (clp(r[f"{campo}_conv"]), clp(r[f"{campo}_alt"])) if campo == "precio" else (r["ef_conv"]["valor"], r["ef_alt"]["valor"])
    o = r[f"{campo}_alt"]
    return dato(round(base["valor"] * a / c, 2), base["unidad"], f"{base['fuente']} × variación {rid} ({(a / c - 1) * 100:+.2f} %)", o.get("tipo"), "baja", o.get("url"), registro=rid)


sup_eco = dato(round(p_g25["valor"] * 1.03, 1), "CLP/m3", "Supuesto: +3 % sobre HN25 (Polpaico no publica precio de HormiEco; cotizar)", "supuesto", "baja", nota="Z01-008: precio indeterminado")

PARTIDAS = {
    "hormigon_estructural": {
        "nombre": "Hormigón premezclado en muros, losas, vigas, pilares y fundaciones", "unidad": "m3", "estructural": True,
        "costo": p_g25, "co2": hb,
        "opciones": [
            opcion("hormigon_bajo_carbono", "Hormigón con DAP de bajo carbono (Polpaico HormiEco, 179 kgCO2e/m³)", sup_eco, eco,
                   "revision", "Ingeniero calculista y proveedor", "Misma resistencia especificada; verificar resistencia temprana, plazos de descimbre y DS 60"),
            opcion("grado_menor", "Bajar un grado donde está sobreespecificado (G30 → G25)", relativo(p_g25, "Z01-003", "precio"), relativo(hb, "Z01-003", "ef"),
                   "tramite", "Ingeniero calculista (memoria modificada) y revisor de cálculo si aplica",
                   "Cambia la especificación estructural; límite axial 0,35·f'c·Ag (DS 60) puede impedirlo",
                   nota="Variación relativa del par G30→G25 de Z01-003 (precio −2,36 %, carbono −5,26 %) aplicada sobre la base"),
        ]},
    "acero_armadura": {
        "nombre": "Barras de refuerzo A630-420H", "unidad": "kg", "estructural": True,
        "costo": de_z01("Z01-012", "conv", "precio"), "co2": de_z01("Z01-012", "conv", "ef", 0.001, "kgCO2e/kg"),
        "cantidad_desde": {"partida": "hormigon_estructural", "kg_por_m3": 80,
                           "fuente": "Supuesto: cuantía media 80 kg de acero por m³ de hormigón (el IFC no trae la armadura); ajustar con la cubicación real"},
        "opciones": [
            opcion("acero_eaf_aza", "Barras AZA de horno eléctrico con chatarra (EPD 287 kgCO2e/t)", de_z01("Z01-012", "alt", "precio"),
                   de_z01("Z01-012", "alt", "ef", 0.001, "kgCO2e/kg"), "automatico", "ITO (especificación técnica)",
                   "Misma norma NCh 204 y grado A630-420H; solo cambia el origen del acero"),
        ]},
    "albanileria_ladrillo": {
        "nombre": "Albañilería armada de ladrillo cerámico", "unidad": "m2", "estructural": True,
        "costo": de_z01("Z01-020", "conv", "precio"), "co2": de_z01("Z01-020", "conv", "ef"),
        "opciones": [
            opcion("bloque_hormigon", "Albañilería armada de bloque de hormigón 15 cm", de_z01("Z01-020", "alt", "precio"), de_z01("Z01-020", "alt", "ef"),
                   "tramite", "Arquitecto y calculista (modificación de proyecto)", "Cambia material estructural y apariencia del muro"),
        ]},
    "albanileria_bloque": {
        "nombre": "Albañilería de bloque de hormigón", "unidad": "m2", "estructural": True,
        "costo": de_z01("Z01-021", "conv", "precio"), "co2": de_z01("Z01-021", "conv", "ef"),
        "opciones": [
            opcion("bloque_15", "Bloque 15 cm en vez de 20 cm donde el cálculo lo permite", de_z01("Z01-021", "alt", "precio"), de_z01("Z01-021", "alt", "ef"),
                   "tramite", "Calculista y arquitecto", "Cambia espesor de muro estructural"),
        ]},
    "albanileria_bloque_14": {
        "nombre": "Albañilería de bloqueta de hormigón 39×19×14 cm", "unidad": "m2", "estructural": True,
        "costo": de_z01("Z01-021", "alt", "precio"), "co2": de_z01("Z01-021", "alt", "ef"),
        "opciones": []},
    "cubierta_zinc": {
        "nombre": "Cubierta de plancha zinc-alum 0,40 mm", "unidad": "m2", "estructural": False,
        "costo": de_z01("Z01-016", "conv", "precio"), "co2": de_z01("Z01-016", "conv", "ef"),
        "opciones": [
            opcion("zinc_035", "Plancha zinc-alum 0,35 mm donde el viento y las costaneras lo permiten", de_z01("Z01-016", "alt", "precio"), de_z01("Z01-016", "alt", "ef"),
                   "revision", "Arquitecto o calculista (viento, NCh 432, y distancia entre costaneras)", "Menor espesor de plancha: verificar luz entre costaneras y succión de viento"),
        ]},
    "techumbre_acero": {
        "nombre": "Estructura de techumbre con perfiles de acero galvanizado (Metalcon)", "unidad": "m2", "estructural": True,
        "costo": de_z01("Z01-014", "conv", "precio"), "co2": de_z01("Z01-014", "conv", "ef"),
        "opciones": [
            opcion("techumbre_pino", "Estructura de techumbre en pino 2\"x6\"", de_z01("Z01-014", "alt", "precio"), de_z01("Z01-014", "alt", "ef"),
                   "revision", "Ingeniero calculista (luces, cargas de techo y viento) y arquitecto (fuego)", "Cambia el material de la estructura de techo",
                   nota="Z01 marcó el −78 % de precio de este par como posiblemente anómalo: validar con cotización"),
        ]},
    "ventana_pvc": {
        "nombre": "Ventanas de PVC con termopanel", "unidad": "m2", "estructural": False,
        "costo": de_z01("Z01-029", "alt", "precio"), "co2": de_z01("Z01-029", "alt", "ef"), "opciones": []},
    "aislacion_eps": {
        "nombre": "Aislación exterior EIFS (poliestireno expandido 50 mm con estuco)", "unidad": "m2", "estructural": False,
        "costo": de_z01("Z01-026", "alt", "precio"), "co2": de_z01("Z01-026", "alt", "ef"), "opciones": []},
    "ventana_madera": {
        "nombre": "Ventanas de marco de pino con vidrio simple", "unidad": "m2", "estructural": False,
        "costo": dato(60000, "CLP/m2", "Supuesto (sin precio chileno verificado de ventana de pino)", "supuesto", "baja"),
        "co2": dato(45, "kgCO2e/m2", "Supuesto: vidrio simple 4 mm ~10 kg/m² × 1,44 (ICE v3) + marco de pino", "supuesto", "baja"),
        "opciones": []},
    "aislacion": {
        "nombre": "Aislación térmica (a resistencia térmica R equivalente)", "unidad": "m2", "estructural": False,
        "costo": de_z01("Z01-024", "conv", "precio"), "co2": de_z01("Z01-024", "conv", "ef"),
        "opciones": [
            opcion("lana_vidrio", "Lana de vidrio a igual R (Volcán Aislanglass, EPD)", de_z01("Z01-024", "alt", "precio"), de_z01("Z01-024", "alt", "ef"),
                   "automatico", "ITO (especificación técnica)", "Misma R y clase de reacción al fuego A1; cumple DS 15 igual que la base"),
            opcion("eps", "Poliestireno expandido a igual R", de_z01("Z01-026", "alt", "precio"), de_z01("Z01-026", "alt", "ef"),
                   "revision", "Arquitecto (comportamiento al fuego)", "Combustible: revisar exigencias de resistencia al fuego de la OGUC"),
        ]},
    "tabique_estructura": {
        "nombre": "Estructura de tabiques (perfiles metálicos galvanizados)", "unidad": "m2", "estructural": False,
        "costo": de_z01("Z01-013", "conv", "precio"), "co2": de_z01("Z01-013", "conv", "ef"),
        "opciones": [
            opcion("tabique_pino", "Estructura de tabique en pino 2\"x3\"", de_z01("Z01-013", "alt", "precio"), de_z01("Z01-013", "alt", "ef"),
                   "revision", "Arquitecto (resistencia al fuego y acústica)", "No portante; verificar clase de resistencia al fuego exigida por la OGUC"),
        ]},
    "ventana": {
        "nombre": "Ventanas de aluminio con termopanel", "unidad": "m2", "estructural": False,
        "costo": de_z01("Z01-029", "conv", "precio"), "co2": de_z01("Z01-029", "conv", "ef"),
        "opciones": [
            opcion("ventana_pvc", "Ventanas de PVC con termopanel (mismas dimensiones)", de_z01("Z01-029", "alt", "precio"), de_z01("Z01-029", "alt", "ef"),
                   "revision", "Arquitecto (cambia el marco visible)", "Mismo vano y U igual o mejor; el precio instalado puede subir (Z01-030: +18 %)"),
        ]},
    "yeso_carton": {
        "nombre": "Planchas de yeso-cartón", "unidad": "m2", "estructural": False,
        "costo": dato(6800, "CLP/m2", ILU, "ilustrativo", "baja"), "co2": dato(4.0, "kgCO2e/m2", "~10 kg/m² × 0,39 kgCO2e/kg (ICE v2 vía IStructE 2020)", "literatura", "baja"),
        "opciones": []},
    "puerta": {
        "nombre": "Puertas (hoja y marco)", "unidad": "m2", "estructural": False,
        "costo": dato(85000, "CLP/m2", ILU, "ilustrativo", "baja"), "co2": dato(25, "kgCO2e/m2", ILU, "ilustrativo", "baja"),
        "opciones": []},
    "madera": {
        "nombre": "Madera estructural y revestimientos de madera", "unidad": "m3", "estructural": False,
        "costo": dato(450000, "CLP/m3", ILU, "ilustrativo", "baja"), "co2": dato(131.5, "kgCO2e/m3", "0,263 kgCO2e/kg × 500 kg/m³ (ICE v3 vía IStructE 2020; sin biogénico)", "literatura", "baja"),
        "opciones": []},
    "acero_estructural": {
        "nombre": "Perfiles de acero estructural", "unidad": "kg", "estructural": True,
        "costo": dato(2800, "CLP/kg", ILU, "ilustrativo", "baja"), "co2": dato(1.55, "kgCO2e/kg", "Perfiles, promedio mundial ICE v3 vía IStructE 2020", "literatura", "baja"),
        "opciones": []},
}

# Reglas: el primer patrón que calza con 'material' (nombre de la capa o material) o con 'clase' gana. Regex JS/Python compatibles,
# sin banderas en línea (se evalúan sin distinguir mayúsculas). base: volumen | area | area_ventana | masa_acero.
REGLAS = [
    {"campo": "material", "patron": "air|aire|cavity|c[aá]mara", "partida": None, "motivo": "capa de aire"},
    {"campo": "material", "patron": "pvc", "partida": "ventana_pvc", "base": "area_ventana", "solo_clases": "IFCWINDOW"},
    {"campo": "material", "patron": "membrana|impermeab|asfalt", "partida": None, "motivo": "impermeabilización: fuera del catálogo"},
    {"campo": "material", "patron": "eifs|poliestireno|aislapol", "partida": "aislacion_eps", "base": "area"},
    {"campo": "material", "patron": "pino|madera|wood", "partida": "ventana_madera", "base": "area_ventana", "solo_clases": "IFCWINDOW"},
    {"campo": "material", "patron": "puerta|door|madera|wood", "partida": "puerta", "base": "area_ventana", "solo_clases": "IFCDOOR"},
    {"campo": "material", "patron": "zinc|plancha met|calamina", "partida": "cubierta_zinc", "base": "area"},
    {"campo": "material", "patron": "bloqueta|bloque.*14", "partida": "albanileria_bloque_14", "base": "area"},
    {"campo": "material", "patron": "insulat|aislan|aislaci|lana|wool|poliestireno|aislapol|eps|xps|rigid|d[aä]mm", "partida": "aislacion", "base": "area"},
    {"campo": "material", "patron": "techumbre.*(metalcon|acero)|metalcon.*techo|viga techo", "partida": "techumbre_acero", "base": "area"},
    {"campo": "material", "patron": "osb|terciado", "partida": "madera", "base": "volumen"},
    {"campo": "material", "patron": "stud|metalcon|volcometal|perfil galv", "partida": "tabique_estructura", "base": "area"},
    {"campo": "material", "patron": "plaster|gypsum|yeso|drywall|volcanita", "partida": "yeso_carton", "base": "area"},
    {"campo": "material", "patron": "brick|ladrillo|ziegel", "partida": "albanileria_ladrillo", "base": "area"},
    {"campo": "material", "patron": "block|bloque", "partida": "albanileria_bloque", "base": "area"},
    {"campo": "material", "patron": "concrete|hormig|cement|beton", "partida": "hormigon_estructural", "base": "volumen"},
    {"campo": "material", "patron": "steel|acero|metal", "partida": "acero_estructural", "base": "masa_acero", "solo_clases": "IFCBEAM|IFCCOLUMN|IFCMEMBER"},
    {"campo": "material", "patron": "dimensional lumber|joist|entramado|framing", "partida": "madera", "base": "volumen", "fraccion": 0.12,
     "nota": "capa de entramado: el IFC trae el volumen de la cavidad; se toma 12 % como madera sólida (supuesto)"},
    {"campo": "material", "patron": "wood|madera|timber|lumber|pino|holz", "partida": "madera", "base": "volumen"},
    {"campo": "clase", "patron": "IFCWINDOW", "partida": "ventana", "base": "area_ventana"},
    {"campo": "clase", "patron": "IFCDOOR", "partida": "puerta", "base": "area_ventana"},
    {"campo": "clase", "patron": "IFCFOOTING|IFCPILE", "partida": "hormigon_estructural", "base": "volumen", "inferido": True},
    {"campo": "clase", "patron": "IFCWALL|IFCSLAB|IFCCOLUMN|IFCBEAM", "partida": "hormigon_estructural", "base": "volumen", "inferido": True,
     "nota": "sin material en el IFC: se supone hormigón (tipología chilena dominante); confianza baja"},
]

# Medidas de diseño (Z06, simulación propia en la zona térmica D, Santiago). Son partidas "delta": base 0 y la cantidad se toma de otra
# partida del modelo (m² de ventana, de fachada o de azotea). 'operacion' es el ahorro de demanda de calefacción + enfriamiento en kWh por m²
# de superficie útil al año; el visor lo convierte a carbono con la red eléctrica que se descarboniza (no paga nada del presupuesto).
Z06 = "https://climate.onebuilding.org/WMO_Region_3_South_America/CHL_Chile/index.html"
CERO = lambda u: dato(0, u, "Partida delta: el costo y el carbono están en cada medida", "supuesto", "alta")
UFv = lambda uf: round(uf * UF, 1)
def op_z06(kwh, rid, escala, conf="media"):
    return {"kwh_m2_anio": kwh, "escala": escala, "fuente": f"Z06, simulación de bloque de 4 pisos en zona D (registro {rid}); supuesto: demanda atendida con electricidad", "tipo": "estimado", "confianza": conf, "url": Z06}
PARTIDAS.update({
    "diseno_vidrio": {
        "nombre": "Vidrio de fachada (proporción y orientación)", "unidad": "m2", "estructural": False, "diseno": True,
        "costo": CERO("CLP/m2"), "co2": CERO("kgCO2e/m2"), "cantidad_desde": {"partida": "ventana_pvc", "factor": 1, "fuente": "m² de ventana del modelo"},
        "opciones": [
            opcion("vidrio_norte", "Redistribuir el vidrio hacia el norte (−13 % de vidrio total)", dato(UFv(-0.13 * 1.33), "CLP/m2", "Z06: cada m² de vidrio cambiado por muro con EIFS ahorra 0,78-1,88 UF (DS 27 RM 2025); 13 % × 1,33 UF por m² de ventana", "oficial", "media"),
                   dato(round(0.13 * 22, 2), "kgCO2e/m2", "Derivado: muro H.A. 20 cm con EIFS (~102 kgCO2e/m²) frente a ventana PVC (80, EPD) en el 13 % que cambia", "estimado", "baja"),
                   "tramite", "Arquitecto (cambia fachadas) y modificación de proyecto si hay permiso", "Cambia la composición de las fachadas: intención de diseño y luz natural"),
            opcion("vidrio_menos10", "Reducir 10 puntos de vidrio en todas las fachadas (~30 % menos)", dato(UFv(-0.30 * 1.33), "CLP/m2", "Z06: 0,78-1,88 UF por m² de vidrio eliminado; supuesto: el 30 % del vidrio actual", "oficial", "baja"),
                   dato(round(0.30 * 22, 2), "kgCO2e/m2", "Derivado igual que la redistribución, sobre el 30 % del vidrio", "estimado", "baja"),
                   "tramite", "Arquitecto (cambia fachadas) y modificación de proyecto si hay permiso", "Menos luz natural: verificar iluminación mínima de recintos (OGUC 4.1.2)"),
        ]},
    "diseno_alero": {
        "nombre": "Protección solar de ventanas norte", "unidad": "m2", "estructural": False, "diseno": True,
        "costo": CERO("CLP/m2"), "co2": CERO("kgCO2e/m2"), "cantidad_desde": {"partida": "ventana_pvc", "factor": 1, "nombre": "norte", "fuente": "m² de ventana orientada al norte"},
        "opciones": [
            opcion("alero_norte", "Alero de 0,6 m sobre las ventanas norte", dato(UFv(0.46 * 1.5), "CLP/m2", "Z06: alero adicional ≤1,5 UF/m² (losa 10 cm, DS 27) × 0,46 m² de alero por m² de ventana (supuesto)", "oficial", "media"),
                   dato(23.4, "kgCO2e/m2", "Derivado: losa H.A. 10 cm × 0,46 m² (320 kgCO2e/m³ + 80 kg/m³ de acero) por m² de ventana", "estimado", "baja"),
                   "tramite", "Arquitecto y calculista (voladizo); modificación de proyecto si hay permiso", "Elemento nuevo en fachada: voladizo de hormigón"),
        ]},
    "diseno_techo": {
        "nombre": "Terminación de la azotea", "unidad": "m2", "estructural": False, "diseno": True,
        "costo": CERO("CLP/m2"), "co2": CERO("kgCO2e/m2"), "cantidad_desde": {"partida": "aislacion_eps", "factor": 1, "nombre": "azotea|cubierta", "fuente": "m² de azotea"},
        "opciones": [
            opcion("techo_frio", "Azotea de color claro (techo frío)", dato(0, "CLP/m2", "Z06: costo cero si la terminación se especifica de partida (hasta 0,175 UF/m² si hay que pintar)", "literatura", "media"),
                   dato(0, "kgCO2e/m2", "Sin material adicional si se especifica de partida", "supuesto", "media"),
                   "automatico", "Arquitecto en la especificación técnica", "Solo cambia el color de la terminación"),
        ]},
    "diseno_eifs": {
        "nombre": "Espesor de la aislación exterior de fachadas", "unidad": "m2", "estructural": False, "diseno": True,
        "costo": CERO("CLP/m2"), "co2": CERO("kgCO2e/m2"), "cantidad_desde": {"partida": "aislacion_eps", "factor": 1, "nombre": "fachada", "fuente": "m² de fachada con EIFS"},
        "opciones": [
            opcion("eifs_100", "EIFS de 100 mm en vez de 50 mm", dato(UFv(0.16), "CLP/m2", "Z06: +0,16 UF/m² (EIFS 50→100 mm, DS 27 RM 2025)", "oficial", "media"),
                   dato(1.5, "kgCO2e/m2", "EPS 50 mm adicional (Z01-026, supuesto)", "supuesto", "baja"),
                   "revision", "Arquitecto (espesor de fachada, remates y fuego del EIFS)", "Fachada 5 cm más gruesa; mismo sistema"),
        ]},
})
OPERACION = {
    "vidrio_norte": op_z06(3.06, "vidrio_N40_S20|D", {"tipo": "total"}),
    "vidrio_menos10": op_z06(9.43, "wwr_menos10|D", {"tipo": "total"}, "baja"),
    "alero_norte": op_z06(6.21, "alero_N|D", {"tipo": "fraccion", "base_fraccion": 0.35, "texto": "escalado por la parte del vidrio que mira al norte (en el modelo Z06, 35 %)"}),
    "techo_frio": op_z06(2.11, "techo_frio|D", {"tipo": "factor", "valor": 0.44, "texto": "× 4/9: el efecto es del último piso y Z06 simuló 4 pisos (supuesto)"}),
    "eifs_100": op_z06(6.39, "muro_5cm|D", {"tipo": "total"}),
}

# Descripción, efectos y banderas de cada cambio (agentes Z01, Z03, Z13, Z14 y Z15). 'plazo.dias' es en la ruta crítica de la obra;
# 'por' multiplica los días por cada elemento que cumple (p. ej. cada losa con moldaje). Todos los días son supuestos salvo que se diga.
EFECTOS = {
    "acero_eaf_aza": {
        "descripcion": "Las barras de refuerzo se compran a una acería de horno de arco eléctrico (AZA), que funde chatarra de acero con electricidad, en vez de acero de alto horno, que reduce mineral de hierro con coque (carbón). Es el mismo producto: barra A630-420H según NCh 204, con iguales propiedades mecánicas.",
        "estructura": {"tipo": "ninguno", "texto": "Misma norma (NCh 204) y grado A630-420H: igual resistencia, ductilidad y soldabilidad. El cálculo estructural no cambia."},
        "plazo": {"dias": 0, "texto": "Sin efecto en obra: AZA es hoy el principal productor nacional de barras."}},
    "hormigon_bajo_carbono": {
        "descripcion": "Hormigón premezclado con cemento con adiciones (puzolana o escoria) que reemplazan parte del clínker, con declaración ambiental (DAP) verificada. Se pide la misma resistencia especificada.",
        "estructura": {"tipo": "condicion", "texto": "Resistencia final igual, pero gana resistencia más lento: el calculista debe confirmar resistencia a 28 días con ensayos (NCh 1037) y el plazo de descimbre. No cambia el diseño."},
        "plazo": {"dias": 3, "por": {"clase": "IFCSLAB", "partida": "hormigon_estructural", "excluir_nombre": "radier|on grade|sobre terreno|finish|terminaci|tile|cer[aá]mic|pavimento"},
                  "texto": "Supuesto: +3 días de descimbre por cada losa con moldaje (resistencia temprana menor). Muros, cimientos, radieres (losas sobre terreno) y pisos de terminación no lo suman."}},
    "grado_menor": {
        "descripcion": "Especificar un grado de hormigón menor (G30 → G25) en elementos donde el cálculo da holgura: menos cemento por m³.",
        "estructura": {"tipo": "resistencia", "texto": "Cambia la resistencia de diseño: requiere recalcular y modificar la memoria (DS 60). El límite axial 0,35·f'c·Ag en muros puede impedirlo."},
        "plazo": {"dias": 0, "texto": "Sin efecto en obra; sí agrega el tiempo del recálculo y la modificación de proyecto (fuera de la obra)."}},
    "bloque_hormigon": {
        "descripcion": "Reemplazar la albañilería armada de ladrillo cerámico por bloque de hormigón de 15 cm.",
        "estructura": {"tipo": "resistencia", "texto": "Cambia el material del muro resistente: nuevo cálculo de albañilería armada (NCh 1928) y del muro bajo sismo."},
        "plazo": {"dias": 0, "texto": "Supuesto: rendimiento de colocación similar."}},
    "bloque_15": {
        "descripcion": "Bloque de hormigón de 15 cm en vez de 20 cm donde el cálculo lo permite.",
        "estructura": {"tipo": "resistencia", "texto": "Menor espesor de muro resistente: requiere recalcular."},
        "plazo": {"dias": 0, "texto": "Sin efecto."}},
    "lana_vidrio": {
        "descripcion": "Lana de vidrio en vez de lana mineral, con la misma resistencia térmica R y la misma clase de reacción al fuego (A1).",
        "estructura": {"tipo": "ninguno", "texto": "No estructural; es más liviana (18 vs 40 kg/m³)."},
        "plazo": {"dias": 0, "texto": "Sin efecto: se instala igual."}},
    "eps": {
        "descripcion": "Poliestireno expandido en vez de lana mineral, a igual R.",
        "estructura": {"tipo": "ninguno", "texto": "No estructural."},
        "plazo": {"dias": 0, "texto": "Sin efecto."}, "fuego": True},
    "tabique_pino": {
        "descripcion": "Estructura de tabiques interiores no portantes en pino 2\"x3\" en vez de perfiles de acero galvanizado.",
        "estructura": {"tipo": "ninguno", "texto": "Tabique no portante: no participa de la estructura."},
        "plazo": {"dias": 0, "texto": "Supuesto: rendimiento de armado similar."}, "fuego": True, "humedad": True},
    "ventana_pvc": {
        "descripcion": "Ventanas de PVC con termopanel en vez de aluminio, con el mismo vano y transmitancia U igual o mejor.",
        "estructura": {"tipo": "ninguno", "texto": "No estructural; mismo vano."},
        "plazo": {"dias": 0, "texto": "En obra no cambia; la fabricación puede tardar más: comprar con anticipación para que no entre en la ruta crítica."}},
    "zinc_035": {
        "descripcion": "Plancha de zinc-alum de 0,35 mm en vez de 0,40 mm.",
        "estructura": {"tipo": "condicion", "texto": "Plancha más flexible: puede exigir costaneras más juntas y más fijaciones por viento (NCh 432). La estructura principal no cambia (−0,4 kg/m²)."},
        "plazo": {"dias": 0, "texto": "Sin efecto si la distancia entre costaneras no cambia."}},
    "techumbre_pino": {
        "descripcion": "Estructura de techumbre en pino 2\"x6\" en vez de perfiles de acero galvanizado.",
        "estructura": {"tipo": "condicion", "texto": "Cambia el material de la estructura de techo (cerchas o vigas): el calculista verifica luces, uniones y anclajes a la cadena."},
        "plazo": {"dias": 0, "texto": "Supuesto: rendimiento similar."}, "fuego": True},
}
EFECTOS.update({
    "vidrio_norte": {"descripcion": "Mover vidrio de las fachadas oriente, poniente y sur hacia el norte y cambiar el 13 % del vidrio por muro con EIFS: entra sol en invierno y menos en verano.",
                     "estructura": {"tipo": "ninguno", "texto": "Los vanos cambian de tamaño en muros de hormigón: el calculista revisa vanos nuevos o mayores."},
                     "plazo": {"dias": 0, "texto": "Sin efecto en obra si se decide antes de hormigonar."}, "luz": True},
    "vidrio_menos10": {"descripcion": "Achicar las ventanas en todas las fachadas: menos pérdida en invierno y menos calor en verano, pero menos luz natural.",
                       "estructura": {"tipo": "ninguno", "texto": "Vanos menores en muros de hormigón: no debilita la estructura."},
                       "plazo": {"dias": 0, "texto": "Sin efecto en obra."}, "luz": True},
    "alero_norte": {"descripcion": "Un voladizo de 60 cm sobre cada ventana norte da sombra en verano (sol alto) y deja entrar el sol de invierno (bajo).",
                    "estructura": {"tipo": "condicion", "texto": "Voladizo de hormigón anclado a la losa: el calculista lo dimensiona; agrega ~110 kg por metro de alero."},
                    "plazo": {"dias": 1, "por": {"clase": "IFCSLAB", "partida": "hormigon_estructural", "excluir_nombre": "fundaci|subterr|azotea"}, "texto": "Supuesto: +1 día de moldaje por losa con aleros."}},
    "techo_frio": {"descripcion": "Terminar la azotea en un color claro que refleja el sol: baja el calor del último piso y la isla de calor.",
                   "estructura": {"tipo": "ninguno", "texto": "No estructural."}, "plazo": {"dias": 0, "texto": "Sin efecto."}},
    "eifs_100": {"descripcion": "Duplicar el espesor del poliestireno del sistema EIFS de las fachadas: menos pérdida de calor por los muros.",
                 "estructura": {"tipo": "ninguno", "texto": "No estructural (+0,8 kg/m²)."}, "plazo": {"dias": 0, "texto": "Sin efecto."}, "fuego": False},
})
for _p in PARTIDAS.values():
    for _o in _p["opciones"]:
        _o.update(EFECTOS.get(_o["id"], {}))
        if _o["id"] in OPERACION:
            _o["operacion"] = OPERACION[_o["id"]]
        if _p.get("diseno"):
            _o["diseno"] = True

# Categorías: ordenan las tarjetas del visor y dicen qué parte del edificio toca cada cambio.
CATEGORIAS = [
    {"id": "estructura", "nombre": "Estructura y obra gruesa", "descripcion": "Hormigón, acero y albañilería: lo que sostiene el edificio. Casi todo pide al calculista."},
    {"id": "envolvente", "nombre": "Envolvente", "descripcion": "Aislación, ventanas y cubierta: lo que separa el interior del clima."},
    {"id": "techumbre", "nombre": "Estructura de techumbre", "descripcion": "Lo que soporta la cubierta."},
    {"id": "diseno", "nombre": "Diseño: forma y fachadas", "descripcion": "Cambios de cómo se ve y se comporta el edificio: vidrio, sombras, color de la azotea y espesor de la aislación. Bajan la energía de operación; casi todos piden al arquitecto."},
    {"id": "interiores", "nombre": "Interiores y terminaciones", "descripcion": "Tabiques no portantes, revestimientos, puertas."},
    {"id": "energia", "nombre": "Energía: adiciones pagadas con el ahorro", "descripcion": "Lo que se agrega al proyecto con el dinero que liberan los demás cambios."},
]
CAT_DE = {"hormigon_estructural": "estructura", "acero_armadura": "estructura", "albanileria_ladrillo": "estructura", "albanileria_bloque": "estructura",
          "albanileria_bloque_14": "estructura", "acero_estructural": "estructura", "aislacion": "envolvente", "ventana": "envolvente",
          "ventana_madera": "envolvente", "cubierta_zinc": "envolvente", "techumbre_acero": "techumbre", "madera": "techumbre",
          "tabique_estructura": "interiores", "yeso_carton": "interiores", "puerta": "interiores",
          "ventana_pvc": "envolvente", "aislacion_eps": "envolvente", "diseno_vidrio": "diseno", "diseno_alero": "diseno", "diseno_techo": "diseno", "diseno_eifs": "diseno"}
for _k, _p in PARTIDAS.items():
    _p["categoria"] = CAT_DE.get(_k, "interiores")

# Adición: fotovoltaica en la cubierta, pagada solo con el ahorro de los otros cambios (el presupuesto inicial no sube).
FOTOVOLTAICA = {
    "costo_kwp": dato(1256520, "CLP/kWp", "Ministerio de Energía, programa Casa Solar (compra agregada); el rango de mercado es 1,0-4,0 M CLP/kWp (repo NETEO, costos [57][58][59])", "oficial", "media",
                      "https://www.energia.gob.cl/noticias/nacional/programa-casa-solar-ha-logrado-mas-de-un-30-de-descuento-en-la-compra-agregada-de-paneles-solares"),
    "co2_kwp": dato(1048, "kgCO2e/kWp", "IEA PVPS Task 12 (2023): 35,8 g/kWh × 976 kWh/kWp·año × 30 años; incluye inversor y BOS (Z03)", "estimado", "media",
                    "https://iea-pvps.org/wp-content/uploads/2024/05/Slides_IEA-PVPS_T12_Fact-Sheet-update-2023_v2.0.pdf"),
    "rendimiento": dato(1733, "kWh/kWp·año", "PVGIS v5.3, Santiago, 10° al norte, pérdidas 14 % (Z03); 30° al norte da 1.831", "medido", "media",
                        "https://re.jrc.ec.europa.eu/api/v5_3/PVcalc?lat=-33.45&lon=-70.66&peakpower=1&loss=14&angle=10&aspect=180&outputformat=json&raddatabase=PVGIS-ERA5"),
    "factor_orientacion": dato(0.85, "fracción", "Supuesto: el modelo no tiene orientación verificada; se descuenta 15 % frente al óptimo norte", "supuesto", "baja"),
    "m2_por_kwp": dato(5.5, "m2/kWp", "Supuesto: módulos de ~400 Wp y 2 m² con separación de mantención", "supuesto", "media"),
    "fraccion_techo_util": dato(0.5, "fracción", "Supuesto: la mitad de la cubierta (un agua o sin sombras ni bordes)", "supuesto", "baja"),
    "degradacion_anual": dato(0.005, "1/año", "Literatura (Z03: 0,5 %/año)", "literatura", "media"),
    "red": {"anio0": 2025, "fe0": dato(0.2468, "tCO2e/MWh", "CEN/HuellaChile 2025 (Z03, Z09)", "oficial", "alta"),
            "fe2050": dato(0.03, "tCO2e/MWh", "Cota superior al 2050, estudio del Ministerio de Energía (Z03); trayectoria lineal supuesta", "literatura", "media")},
    "vida_anios": 30,
    "plazo": {"dias": 0, "texto": "Se instala al final con las terminaciones: no entra en la ruta crítica."},
    "estructura": {"tipo": "condicion", "texto": "Paneles con fijación a costaneras pesan 12-15 kg/m² (lastrados 30-100, Z14): el calculista verifica la cubierta; la OGUC admite paneles en azotea de hasta 2 m (Z15)."},
    "viabilidad": {"nivel": "revision", "aprueba": "Calculista (carga de techo) e instalador SEC (TE4, netbilling Ley 21.118)", "motivo": "Agrega carga y una instalación eléctrica"},
}

# Adición alternativa para la cubierta: techo verde extensivo con especies nativas de secano (Z04), pagado con el ahorro.
TECHO_VERDE = {
    # Plantas en jardineras sobre la cubierta. Investigación del 6-12-2026 (fuentes abajo); lo que no tiene fuente dice «supuesto».
    "costo_jardinera_m2": dato(269445, "CLP/m2 de jardinera", "Sodimac Chile 2026: jardinera de polipropileno 79 × 39 cm a $82.990 (por m² de jardinera); sustrato y riego por goteo requieren cotización", "cotizacion", "media", "https://www.sodimac.cl/sodimac-cl/b/macetero-rectangular"),
    "precio_planta": dato(3000, "CLP/planta", "Z04: mediana de 106 cotizaciones de viveros chilenos (rango $2.000-7.000)", "cotizacion", "media"),
    "plantas_m2": dato(2.5, "plantas/m2 de jardinera", "Supuesto: 3 plantas por jardinera de 0,6 × 2,0 m", "supuesto", "media"),
    "co2_m2": dato(25.2, "kgCO2e/m2", "Kuronuma et al. 2018 (Sustainability 10:2256): producción de un techo verde modular (contenedor, sustrato, drenaje)", "literatura", "media", "https://www.mdpi.com/2071-1050/10/7/2256"),
    "mantencion_co2": dato(0.33, "kgCO2e/m2·año", "Kuronuma et al. 2018: mantención anual", "literatura", "media", "https://www.mdpi.com/2071-1050/10/7/2256"),
    "captura_baja": dato(0.69, "kgCO2/m2·año", "Getter et al. 2009 (Environ. Sci. Technol. 43:7564): 375 g C/m² en 2 años en plantas y sustrato (sedum, sin riego)", "medido", "media", "https://pubs.acs.org/doi/10.1021/es901539x"),
    "captura_alta": dato(2.5, "kgCO2/m2·año", "Kuronuma et al. 2018: gramíneas con riego", "medido", "media", "https://www.mdpi.com/2071-1050/10/7/2256"),
    "carga_kg_m2": dato(120, "kg/m2", "Manual de techos verdes U. Central 2024, sustrato de 6 cm saturado (Z14); una jardinera de 45 cm pesa más por m² y se apoya sobre vigas o muros", "literatura", "media"),
    "riego_mm": dato(520, "mm/año", "Z04: 442-598 mm/año según el manual de la U. Central (riego de primavera a otoño)", "literatura", "media"),
    "retencion": dato(0.45, "fracción de la lluvia anual", "Mentens, Raes y Hermy 2006 (Z07)", "literatura", "media"),
    "pendiente_max_grados": 30,
    "costo_m2": dato(276945, "CLP/m2", "Jardinera Sodimac ($269.445/m²) + 2,5 plantas × $3.000; sin sustrato, riego ni instalación", "cotizacion", "media"),
    "estructura": {"tipo": "condicion", "texto": "Una jardinera con tierra húmeda pesa ~400-600 kg/m²: el calculista define dónde apoyarla (sobre vigas o muros)."},
    "viabilidad": {"nivel": "revision", "aprueba": "Calculista (carga) y arquitecto (impermeabilización y acceso de mantención)", "motivo": "Carga nueva sobre la cubierta"},
}

# Enredaderas sobre cables de acero inoxidable en fachada (fachada verde indirecta), plantadas al pie en jardinera continua.
FACHADA_VERDE = {
    "cable_ml_m2": dato(2.0, "m de cable/m2", "Supuesto: cables verticales cada 0,5 m (Jakob/Brimat los fija a 80-150 mm del muro)", "supuesto", "media"),
    "precio_cable_ml": dato(4800, "CLP/m", "muroverde.cl 2026: cable inoxidable Ø4 mm 1×19 AISI 316", "cotizacion", "alta", "https://www.muroverde.cl/"),
    "soportes_m2": dato(1.33, "soportes/m2", "Supuesto: un soporte cada 1,5 m de cable", "supuesto", "media"),
    "precio_soporte": dato(5500, "CLP/soporte", "muroverde.cl 2026: SOPORTE 100", "cotizacion", "alta", "https://www.muroverde.cl/"),
    "plantas_ml": dato(2, "plantas/m de fachada", "Supuesto: una enredadera cada 0,5 m, al pie de cada cable", "supuesto", "media"),
    "jardinera_ml": dato(105051, "CLP/m", "Sodimac 2026: jardinera de polipropileno 79 × 39 cm a $82.990 (por metro lineal), si no hay suelo al pie", "cotizacion", "media", "https://www.sodimac.cl/sodimac-cl/b/macetero-rectangular"),
    "masa_cable_kg_ml": dato(0.077, "kg/m", "Derivado: cable Ø4 mm 1×19 (sección 12,6 mm², llenado ~78 %, acero 7,9 g/cm³)", "estimado", "media"),
    "co2_inox": dato(7.0, "kgCO2e/kg", "Promedio mundial del acero inoxidable 2023 (CRU y worldstainless, citado por Outokumpu 2024)", "literatura", "media", "https://www.outokumpu.com/-/media/files/investors/annual-reports/outokumpu-sustainability-review-2023.pdf"),
    "co2_jardinera_m2": dato(25.2, "kgCO2e/m2 de jardinera", "Kuronuma et al. 2018 (mismo sistema que la cubierta); 0,4 m² de jardinera por metro de fachada", "literatura", "media"),
    "captura": dato(2.3, "kgCO2/m2·año", "Pfoser et al. 2013 (TU Darmstadt): 1.000 m² de hiedra al sur, 20 cm de espesor; captura bruta, la poda devuelve parte", "medido", "media", "https://www.city-nature.eu/download/?id=Leitfaden_Fassade.pdf"),
    "ahorro_enfriamiento": dato(0.338, "fracción", "Coma et al. 2017 (Building and Environment 111:228): fachada verde de doble piel con enredadera caducifolia, Lleida (clima mediterráneo como Santiago), −33,8 % de energía de enfriamiento", "medido", "media", "https://www.sciencedirect.com/science/article/abs/pii/S0360132316304383"),
    "enfriamiento_base": dato(27.1, "kWh/m2·año", "Z06: demanda de enfriamiento del bloque de prueba en zona D (Santiago), mínimo DS 15", "estimado", "media"),
    "cop": dato(3.0, "", "Supuesto: aire acondicionado split inverter", "supuesto", "media"),
    "fondo_recinto": dato(5.0, "m", "Supuesto: recintos de 5 m de fondo detrás de la fachada cubierta", "supuesto", "media"),
    "riego_l_m2_dia": dato(3.0, "L/m2·día", "Hoelscher 2017 (TU Berlín): hasta 3,0 L/día por m² de muro para el máximo enfriamiento", "medido", "media", "https://depositonce.tu-berlin.de/items/6be45e16-e5e6-4af9-8780-8e70c566a984/full"),
    "dias_riego": dato(180, "días/año", "Supuesto: riego de octubre a marzo", "supuesto", "media"),
    "baja_temp_superficie": dato("5,6 °C en promedio y hasta 15 °C", "", "Pérez et al. (Lleida): muro sombreado por la fachada verde frente al muro al sol", "medido", "media", "https://www.irbnet.de/daten/iconda/CIB17433.pdf"),
    "especies_sol": "quilo (Muehlenbeckia hastulata), chupa-chupa (Eccremocarpus scaber) o tola blanca (Proustia pyrifolia): pleno sol y baja demanda de agua",
    "especies_sombra": "voqui (Cissus striata) o coguilera (Lardizabala biternata): sombra parcial",
    "fuente_especies": "Vivero Pumahuida (trepadoras nativas), Chilebosque y Sustainability 15:4944 (2023, especies chilenas para fachadas verdes)",
}

# Guardrails de la segunda revisión del plan (entre ⑤ Plan y ⑥ 3D del plan). Los evalúa el visor (calculo.ts: revisarPlan).
GUARDRAILS = [
    {"id": "G1", "nombre": "Presupuesto", "regla": "Costo de materiales + costo del plazo extra (gastos generales por día) ≤ costo base"},
    {"id": "G2", "nombre": "Presupuesto con precios pesimistas", "regla": "Con +15 % en el precio supuesto de una alternativa (+5 % si la base usa el mismo supuesto), el plan sigue sin subir el costo"},
    {"id": "G3", "nombre": "Plazo", "regla": "Días extra en la ruta crítica ≤ máximo aceptado por el mandante"},
    {"id": "G4", "nombre": "Etapa de la obra", "regla": "En obra no se cambian partidas estructurales (ya contratadas o ejecutadas)"},
    {"id": "G5", "nombre": "Estructura", "regla": "Un cambio de resistencia exige recálculo y modificación de proyecto; cualquier efecto estructural exige la firma del calculista"},
    {"id": "G6", "nombre": "Fuego", "regla": "Materiales combustibles no van en muros divisorios entre viviendas ni en elementos con resistencia al fuego exigida (OGUC 4.3)"},
    {"id": "G7", "nombre": "Humedad", "regla": "Madera en recintos húmedos (baño, cocina) solo con placa resistente a la humedad y ventilación"},
    {"id": "G9", "nombre": "Luz natural e intención de diseño", "regla": "Achicar o mover vidrio exige verificar la iluminación mínima de recintos (OGUC 4.1.2) y la intención del arquitecto"},
    {"id": "G10", "nombre": "Cambios de diseño según la etapa", "regla": "Los cambios de forma o fachada solo caben en diseño o con modificación de proyecto; en obra se excluyen"},
    {"id": "G8", "nombre": "Confianza de los datos", "regla": "Se avisa cuando un cambio depende de un precio o factor 'supuesto'"},
]

CATALOGO = {
    "version": "zeb-catalogo/0.1", "generado": datetime.date.today().isoformat(),
    "descripcion": "Partidas, factores (kgCO2e A1-A3) y precios (CLP) con sustituciones y su viabilidad. Fuente principal: dataset Z01 de zero-extra-budget.",
    "moneda": "CLP 2026", "uf_clp": UF, "alcance_carbono": "A1-A3, sin carbono biogénico",
    "advertencias": [
        "Los precios de hormigón y acero son de suministro, no de partida colocada: el total es del material de las partidas cubicadas, no el presupuesto completo de la obra.",
        "El precio del hormigón de bajo carbono es un supuesto (+3 %): Polpaico solo cotiza.",
        "La cuantía de acero (80 kg/m³) es un supuesto: el IFC no trae la armadura.",
        "Los ahorros operacionales (energía, agua) no se usan para pagar cambios: el presupuesto se compara solo en costo de construcción.",
    ],
    "viabilidad_niveles": {
        "automatico": "Especificación equivalente: misma norma y desempeño; la ITO lo verifica",
        "revision": "Requiere validación de un profesional (calculista, arquitecto o especialista), sin trámite municipal",
        "tramite": "Cambia el proyecto aprobado: modificación de proyecto ante la DOM (OGUC 5.1.17)",
    },
    "fuente_viabilidad": FUENTE_VIAB,
    "partidas": PARTIDAS, "reglas": REGLAS, "guardrails": GUARDRAILS, "categorias": CATEGORIAS, "fotovoltaica": FOTOVOLTAICA, "techo_verde": TECHO_VERDE, "fachada_verde": FACHADA_VERDE,
}

if __name__ == "__main__":
    faltan = [(k, o["id"]) for k, p in PARTIDAS.items() for o in [{"id": "base", "costo": p["costo"], "co2": p["co2"]}] + p["opciones"]
              if o["costo"]["valor"] is None or o["co2"]["valor"] is None]
    if faltan:
        raise SystemExit(f"valores faltantes: {faltan}")
    SALIDA.parent.mkdir(parents=True, exist_ok=True)
    json.dump(CATALOGO, open(SALIDA, "w"), ensure_ascii=False, indent=1)
    print(f"escrito {SALIDA.relative_to(RAIZ)}: {len(PARTIDAS)} partidas, {sum(len(p['opciones']) for p in PARTIDAS.values())} opciones")
