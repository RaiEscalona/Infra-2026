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
        "plazo": {"dias": 3, "por": {"clase": "IFCSLAB", "partida": "hormigon_estructural", "excluir_nombre": "radier"},
                  "texto": "Supuesto: +3 días de descimbre por cada losa con moldaje (resistencia temprana menor). Muros, cimientos y radier no lo suman."}},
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
for _p in PARTIDAS.values():
    for _o in _p["opciones"]:
        _o.update(EFECTOS.get(_o["id"], {}))

# Categorías: ordenan las tarjetas del visor y dicen qué parte del edificio toca cada cambio.
CATEGORIAS = [
    {"id": "estructura", "nombre": "Estructura y obra gruesa", "descripcion": "Hormigón, acero y albañilería: lo que sostiene el edificio. Casi todo pide al calculista."},
    {"id": "envolvente", "nombre": "Envolvente", "descripcion": "Aislación, ventanas y cubierta: lo que separa el interior del clima."},
    {"id": "techumbre", "nombre": "Estructura de techumbre", "descripcion": "Lo que soporta la cubierta."},
    {"id": "interiores", "nombre": "Interiores y terminaciones", "descripcion": "Tabiques no portantes, revestimientos, puertas."},
    {"id": "energia", "nombre": "Energía: adiciones pagadas con el ahorro", "descripcion": "Lo que se agrega al proyecto con el dinero que liberan los demás cambios."},
]
CAT_DE = {"hormigon_estructural": "estructura", "acero_armadura": "estructura", "albanileria_ladrillo": "estructura", "albanileria_bloque": "estructura",
          "albanileria_bloque_14": "estructura", "acero_estructural": "estructura", "aislacion": "envolvente", "ventana": "envolvente",
          "ventana_madera": "envolvente", "cubierta_zinc": "envolvente", "techumbre_acero": "techumbre", "madera": "techumbre",
          "tabique_estructura": "interiores", "yeso_carton": "interiores", "puerta": "interiores"}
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

# Guardrails de la segunda revisión del plan (entre ⑤ Plan y ⑥ 3D del plan). Los evalúa el visor (calculo.ts: revisarPlan).
GUARDRAILS = [
    {"id": "G1", "nombre": "Presupuesto", "regla": "Costo de materiales + costo del plazo extra (gastos generales por día) ≤ costo base"},
    {"id": "G2", "nombre": "Presupuesto con precios pesimistas", "regla": "Con +15 % en el precio supuesto de una alternativa (+5 % si la base usa el mismo supuesto), el plan sigue sin subir el costo"},
    {"id": "G3", "nombre": "Plazo", "regla": "Días extra en la ruta crítica ≤ máximo aceptado por el mandante"},
    {"id": "G4", "nombre": "Etapa de la obra", "regla": "En obra no se cambian partidas estructurales (ya contratadas o ejecutadas)"},
    {"id": "G5", "nombre": "Estructura", "regla": "Un cambio de resistencia exige recálculo y modificación de proyecto; cualquier efecto estructural exige la firma del calculista"},
    {"id": "G6", "nombre": "Fuego", "regla": "Materiales combustibles no van en muros divisorios entre viviendas ni en elementos con resistencia al fuego exigida (OGUC 4.3)"},
    {"id": "G7", "nombre": "Humedad", "regla": "Madera en recintos húmedos (baño, cocina) solo con placa resistente a la humedad y ventilación"},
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
    "partidas": PARTIDAS, "reglas": REGLAS, "guardrails": GUARDRAILS, "categorias": CATEGORIAS, "fotovoltaica": FOTOVOLTAICA,
}

if __name__ == "__main__":
    faltan = [(k, o["id"]) for k, p in PARTIDAS.items() for o in [{"id": "base", "costo": p["costo"], "co2": p["co2"]}] + p["opciones"]
              if o["costo"]["valor"] is None or o["co2"]["valor"] is None]
    if faltan:
        raise SystemExit(f"valores faltantes: {faltan}")
    SALIDA.parent.mkdir(parents=True, exist_ok=True)
    json.dump(CATALOGO, open(SALIDA, "w"), ensure_ascii=False, indent=1)
    print(f"escrito {SALIDA.relative_to(RAIZ)}: {len(PARTIDAS)} partidas, {sum(len(p['opciones']) for p in PARTIDAS.values())} opciones")
