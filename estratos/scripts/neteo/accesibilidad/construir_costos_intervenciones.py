"""Construye costos.json e intervenciones_accesibles.json (data/neteo/accesibilidad/).

Costos verificados en los PDF originales descargados a data/neteo/accesibilidad/raw/serviu/:
- res3803_2025.pdf: SERVIU Región de Valparaíso, Res. Ex. N.º 3803 de 17-04-2025, listado de precios unitarios obras nuevas.
  P.U. = C.U. × 1,666 (GG 26 %, utilidad 14 %, IVA 19 %), UF de referencia 38.647,94 (28-02-2025).
- ds27_valparaiso_2026.pdf: MINVU, Tabla de precios referenciales DS 27 Región de Valparaíso 2026 (UF ref. 40.798,57), zona 1.
CLP se recalcula con la UF de NETEO (data/neteo/intervenciones.json -> moneda.CLP_por_UF) para ser coherente con el catálogo.
Uso: python3 scripts/neteo/accesibilidad/construir_costos_intervenciones.py
"""
import json, pathlib

RAIZ = pathlib.Path(__file__).resolve().parents[3]
OUT = RAIZ / "data/neteo/accesibilidad"
CAT = json.load(open(RAIZ / "data/neteo/intervenciones.json"))
UF = CAT["moneda"]["CLP_por_UF"]
UF_SERVIU = 38647.94
TXT = (OUT / "raw/serviu/res3803_2025.txt").read_text()
TXT27 = (OUT / "raw/serviu/ds27_valparaiso_2026.txt").read_text()

S3803 = {"fuente": "SERVIU Región de Valparaíso, Res. Ex. N.º 3803 (17-04-2025), listado de precios unitarios de obras nuevas",
         "url": "https://serviuvalparaiso.minvu.gob.cl/wp-content/uploads/2025/04/RES.-EX.-N%C2%B0-3803-DE-FECHA-17-04-2025-LISTADO-OBRAS-NUEVAS.pdf",
         "incluye": "40 % gastos generales y utilidades + 19 % IVA (factor 1,666 sobre el costo directo)", "uf_referencia": UF_SERVIU,
         "verificado": "PDF descargado y leído 2026-12-05 (raw/serviu/res3803_2025.pdf)"}
SDS27 = {"fuente": "MINVU, Tabla de precios referenciales DS 27, Región de Valparaíso 2026, zona 1",
         "url": "https://www.minvu.gob.cl/wp-content/uploads/2026/07/TABLA-DE-PRECIOS-REFERENCIALES-DS27-REGION-DE-VALPARAISO-2026.pdf",
         "incluye": "no declarado en la tabla (precio referencial DS 27)", "uf_referencia": 40798.57,
         "verificado": "PDF descargado y leído 2026-12-05 (raw/serviu/ds27_valparaiso_2026.pdf)"}


def item(id_, codigo, texto_pdf, uf, unidad, src=S3803, txt=TXT, **kw):
    assert texto_pdf in txt, f"no está en el PDF: {texto_pdf}"
    linea = next(l for l in txt.splitlines() if texto_pdf in l)
    assert f"{uf:.4f}".replace(".", ",") in linea or str(uf).replace(".", ",") in linea, (uf, linea)
    d = {"id": id_, "item": codigo, "partida": linea.strip(), "unidad": unidad, "uf": uf, "clp": round(uf * UF),
         "clp_a_uf_de_la_fuente": round(uf * src["uf_referencia"]), **src, **kw}
    return d


C = [
 item("rebaje_dispositivo_tactil", "9.6", "Dispositivo de rodados en hormigón con baldosa minvu tactil", 9.0355, "un",
      nota="Rebaje peatonal completo (con alas o tres pendientes) con baldosa táctil. CLP 349.203 a la UF de la fuente (28-02-2025)."),
 item("rehacer_acera_hc", "9.3", "Rehacer Acera HC e=0,07 m.", 1.0089, "m2", nota="≈ CLP 38.992/m² a la UF de la fuente (el '38.993' del PLAN es este ítem, redondeado)."),
 item("acera_hc_007", "9.2", "9.2 Acera HC e=0,07 m.", 0.7933, "m2"),
 item("acera_hc_010", "9.4", "Acera HC   e= 0,10 m.", 0.9475, "m2"),
 item("demolicion_acera", "1.1", "Demolición de aceras y retiro de excedentes.", 0.2468, "m2"),
 item("base_granular_acera", "6.10", "Base Granular. CBR ≥( 60 - 80 %) Aceras", 0.1953, "m2"),
 item("baldosa_tactil", "9.7", "MINVU TACTIL 0 - 1", 2.0943, "m2"),
 item("solera_recta_tipo_a", "10.1", "Suministro y colocación soleras rectas tipo A.", 0.8567, "ml"),
 item("extraccion_solera", "1.11", "Extracción solera y transporte a botadero", 0.2057, "ml"),
 item("rebaje_solera", "10.9", "Rebaje de soleras (Incluye solera)", 0.9171, "ml"),
 item("resalto_vehicular", "17.12", "Resalto vehicular de asfalto con demarcación", 80.0068, "un", nota="L = 3,7 m (texto del PDF: 'H=0,75 m', probablemente 0,075 m)."),
 item("demarcacion_termoplastica", "17.1", "Demarcación de pavimentos ( Termoplástica).", 1.1572, "m2"),
 item("baranda_peatonal", "17.3", "Barandas Peatonales CONASET", 5.0194, "ml", nota="Para ACC-05 cuando un SUDS deja un desnivel > 0,30 m junto a la ruta."),
 item("escano_respaldo_apoyabrazos", "H 09 06 01 090006", "Asiento hormigón con asiento recubierto de madera, apoyabrazos y respaldo", 15.32, "un", src=SDS27, txt=TXT27,
      nota="Cumple la forma de OGUC 2.2.8 n.º 9 a) (apoyabrazos y respaldo)."),
 item("escano_simple", "H 09 06 02 090007", "Escaño hormigón asiento recubierto de madera", 13.5668, "un", src=SDS27, txt=TXT27),
]
# Referencias agregadas (análisis B de AccessChile, data/accesschile/)
REF = [
 {"id": "ruta_peatonal_integral_m2", "unidad": "m2", "clp_rango": [89977, 240324], "clp_central": 146257,
  "fuente": "BIP 40068261 Rauco, 40069730 Quillón, 40041269 Coquimbo (costo del proyecto / m²); data/accesschile/intervenciones_accesibilidad.json (calle_ruta_peatonal_integral)",
  "uso": "techo de contraste: obra completa de ruta peatonal (veredas + rebajes + mobiliario)", "estimado": True},
 {"id": "reposicion_vereda_rm_ml", "unidad": "ml", "clp_mediana": 167000, "clp_p25_p75": [111000, 319000],
  "fuente": "GORE RM, capa Veredas (proyectos BIP en ejecución), data/accesschile/bip_veredas.parquet (costo_clp_por_m_lineal)", "uso": "contraste RM por metro de calle", "estimado": True},
 {"id": "rebajes_quintero_todo_incluido", "unidad": "un", "clp": 514706, "fuente": "Licitación 1039532-38-LE22 Quintero (8 dispositivos + demarcación + limpieza, CLP 4.117.647 neto)", "uso": "tope del rango del rebaje", "estimado": False},
 {"id": "dispositivo_sonoro_cruce", "unidad": "intersección", "clp": 1747960, "fuente": "Licitación 2297-35-LE26 Osorno (neto)", "estimado": False},
 {"id": "arbol_calle_plantado", "unidad": "árbol", "clp_rango": [150000, 450000], "clp_central": 300000,
  "fuente": "data/neteo/intervenciones.json, calle_arbol_copa_grande (estimado, pendiente Mercado Público)", "estimado": True},
]
cu = {c["id"]: c for c in C}

# Compuestos por tipología (UF por unidad)
ens_m2 = cu["demolicion_acera"]["uf"] + cu["base_granular_acera"]["uf"] + cu["acera_hc_010"]["uf"]
ens_ml = cu["extraccion_solera"]["uf"] + cu["solera_recta_tipo_a"]["uf"]
# cruce elevado: resalto + paso de cebra (≈ 6 m² de pintura en una calle de 7 m) + 2 franjas podotáctiles de alerta (2 × 1,2 m × 0,6 m)
cruce_central = cu["resalto_vehicular"]["uf"] + 6 * cu["demarcacion_termoplastica"]["uf"] + 1.44 * cu["baldosa_tactil"]["uf"]
banca_uf = cu["escano_respaldo_apoyabrazos"]["uf"]

costos = {
 "version": "neteo-costos-accesibilidad/0.1", "generado_por": "scripts/neteo/accesibilidad/construir_costos_intervenciones.py", "generado": "2026-12-05",
 "moneda": {"CLP_por_UF": UF, "fuente": "data/neteo/intervenciones.json (moneda)", "nota": "clp = uf × CLP_por_UF de NETEO; clp_a_uf_de_la_fuente = a la UF de la fecha del listado"},
 "unitarios": C, "referencias": REF,
 "compuestos": {
  "ensanche_vereda_uf_m2": {"valor": round(ens_m2, 4), "formula": "demolición acera (1.1) + base granular (6.10) + acera HC e=0,10 (9.4)", "estimado": True},
  "traslado_solera_uf_ml": {"valor": round(ens_ml, 4), "formula": "extracción solera (1.11) + solera recta tipo A (10.1)", "estimado": True},
  "cruce_elevado_uf_un": {"valor": round(cruce_central, 4), "formula": "resalto 17.12 + 6 m² demarcación 17.1 + 1,44 m² baldosa táctil 9.7", "estimado": True},
 },
 "verificacion": "Cada partida se comprobó por texto y valor contra el PDF (assert en el script). 9,0355 UF × 38.647,94 = CLP 349.203; 1,0089 UF × 38.647,94 = CLP 38.992.",
}
(OUT / "costos.json").write_text(json.dumps(costos, ensure_ascii=False, indent=1))


def costo(uf_rango, uf_central, unidad, fuente, estimado, metodo):
    return {"moneda": "CLP", "unidad": unidad, "rango": [round(uf_rango[0] * UF), round(uf_rango[1] * UF)], "central": round(uf_central * UF),
            "rango_uf": [round(uf_rango[0], 4), round(uf_rango[1], 4)], "central_uf": round(uf_central, 4), "anio": 2025,
            "fuente": fuente, "estimado": estimado, "metodo": metodo}


MAT_H = {"nombre": "hormigón de vereda", "hex": "#bdb8ae", "rugosidad": 0.9, "metalico": 0.0}
MAT_T = {"nombre": "baldosa podotáctil de alerta amarilla", "hex": "#d9b13b", "rugosidad": 0.85, "metalico": 0.0}
I = [
 {"id": "calle_rebaje_accesible", "nombre": "Rebaje de vereda accesible con baldosa táctil (por extremo de cruce)", "categoria": "calle",
  "descripcion": "Dispositivo de rodado en hormigón con alas o tres pendientes y franja podotáctil de alerta, en cada extremo del cruce que usa la ruta. Un cruce accesible = 2 dispositivos.",
  "unidad": "dispositivo",
  "forma_3d": {"geometria": "rebaje_vereda", "parametros": {"ancho_m": [1.2, 2.0], "largo_m": 1.5, "pendiente_pct": 12, "alerta_m": [0.4, 0.6]}, "materiales": [MAT_H, MAT_T], "vegetacion": None},
  "costo": costo([9.0355, 12.41], 9.0355, "dispositivo", "SERVIU Valparaíso Res. Ex. 3803/2025, ítem 9.6 (9,0355 UF); tope: licitación 1039532-38-LE22 Quintero (~CLP 515 mil todo incluido)", False, "precio unitario oficial; incluye GG, utilidades e IVA"),
  "mantencion": {"clp_un_anio": None, "estimado": True, "tareas": "reposición de baldosa táctil dañada"},
  "agua": None,
  "efectos_por_unidad": {"cruces_accesibles": 0.5, "acceso": "completa un cruce de la ruta (con el otro extremo)", "confianza": "norma"},
  "mapeo_evaluador": {"campo": "acceso.paquetes[].obras", "valor": "obra tipo 'rebaje' en un nodo de cruce"},
  "restricciones": {"reglas": ["ACC-11"], "en_par": True, "normativa": ["OGUC 2.2.8 n.º 2 (DS 30/2023)"]},
  "compatibilidades": {"combina_bien": ["calle_ensanche_vereda", "calle_arbol_copa_grande", "calle_banca_sombra"], "excluye": ["calle_cruce_elevado"]},
  "patrones_biofilicos": [], "casos": ["SERVIU 'Normalización de rutas peatonales' (Coyhaique, Iquique, La Serena)"],
  "coef_ref": [], "equivale_a": "calle_rebaje_podotactil de data/accesschile/intervenciones_accesibilidad.json (mismo ítem 9.6): el motor carga solo esta",
  "accesibilidad": True},
 {"id": "calle_ensanche_vereda", "nombre": "Ensanche o reconstrucción de vereda a ruta accesible ≥ 1,20 m", "categoria": "calle",
  "descripcion": "Demoler y rehacer la acera en hormigón firme y antideslizante para dejar ≥ 1,20 m libres continuos; si falta ancho, se corre la solera sobre la franja de estacionamiento. Es además la base para poner árboles con alcorque a nivel sin romper la ruta.",
  "unidad": "m2",
  "forma_3d": {"geometria": "franja_vereda", "parametros": {"ancho_libre_min_m": 1.2, "espesor_m": 0.10}, "materiales": [MAT_H], "vegetacion": None},
  "costo": costo([0.7933, 1.3896], 1.0089, "m2 de acera", "SERVIU Valparaíso Res. Ex. 3803/2025: 9.3 rehacer acera HC e=0,07 (1,0089 UF, central), 9.2 acera HC e=0,07 (0,7933 UF, mínimo), 1.1+6.10+9.4 demolición + base + acera e=0,10 (1,3896 UF, máximo)", False,
                  f"m² × UF; si se corre la solera, sumar {round(ens_ml, 4)} UF por ml de frente (1.11 + 10.1). Contraste: ruta peatonal integral BIP CLP 90–240 mil/m²; reposición RM mediana CLP 167 mil/ml"),
  "costo_extra": {"traslado_solera_uf_ml": round(ens_ml, 4), "traslado_solera_clp_ml": round(ens_ml * UF)},
  "mantencion": {"estimado": True, "tareas": "reparación de fisuras y levantamientos por raíces"},
  "agua": None,
  "efectos_por_unidad": {"vereda_conforme_m": "m² / ancho", "acceso": "vuelve transitable un tramo de la ruta", "confianza": "norma"},
  "mapeo_evaluador": {"campo": "acceso.paquetes[].obras", "valor": "obra tipo 'vereda' en un tramo"},
  "restricciones": {"reglas": ["ACC-01", "ACC-02", "ACC-06"], "normativa": ["OGUC 2.2.8 n.º 1 (DS 30/2023)"]},
  "compatibilidades": {"combina_bien": ["calle_arbol_copa_grande", "calle_suelo_estructural", "calle_pavimento_permeable"], "excluye": []},
  "patrones_biofilicos": [], "casos": ["BIP 40068261 Rauco, 40041269 Coquimbo"], "coef_ref": [],
  "equivale_a": "calle_vereda_accesible_hc de data/accesschile/intervenciones_accesibilidad.json (ítems 9.2/9.3): el motor carga solo esta", "accesibilidad": True},
 {"id": "calle_cruce_elevado", "nombre": "Cruce peatonal elevado a nivel de vereda", "categoria": "calle",
  "descripcion": "Paso de cebra sobre un resalto a la altura de la vereda: la silla de ruedas no baja a la calzada y el auto frena. Reemplaza los dos rebajes del cruce en calles locales y cerca de CESFAM, colegios y plazas. Requiere podotáctil de alerta en ambos bordes.",
  "unidad": "cruce",
  "forma_3d": {"geometria": "cruce_elevado", "parametros": {"ancho_m": [3.0, 4.0], "largo_calzada_m": [6, 9], "rampa_vehicular_m": 1.0}, "materiales": [MAT_H, MAT_T, {"nombre": "pintura termoplástica blanca", "hex": "#f2f2ee", "rugosidad": 0.6, "metalico": 0.0}], "vegetacion": None},
  "costo": costo([80.0068, 130.0], cruce_central, "cruce", "Compuesto con SERVIU Valparaíso Res. Ex. 3803/2025: 17.12 resalto vehicular (80,0068 UF) + 6 m² de demarcación 17.1 + 1,44 m² de baldosa táctil 9.7", True,
                  "estimado por partidas; el máximo (130 UF) es un supuesto para calles anchas o con drenaje, sin fuente"),
  "mantencion": {"estimado": True, "tareas": "repintado de demarcación cada 2–3 años"},
  "agua": {"nota": "puede requerir sumidero aguas arriba"},
  "efectos_por_unidad": {"cruces_accesibles": 1, "seguridad_vial": "reduce velocidad (sin cifra verificada)", "confianza": "norma"},
  "mapeo_evaluador": {"campo": "acceso.paquetes[].obras", "valor": "obra tipo 'cruce' en un nodo de cruce"},
  "restricciones": {"reglas": ["ACC-11", "ACC-09"], "clases_via": ["living_street", "residential", "service", "unclassified", "tertiary"], "no_en": ["primary", "trunk", "vías con recorridos de buses (requiere visto bueno de la UOCT/SEREMITT)"],
                    "normativa": ["OGUC 2.2.8 n.º 2 y 9 f)", "Manual de Señalización de Tránsito (MTT) para resaltos"]},
  "compatibilidades": {"combina_bien": ["calle_superilla_pacificada", "calle_arbol_copa_grande"], "excluye": ["calle_rebaje_accesible"]},
  "patrones_biofilicos": [], "casos": [], "coef_ref": [], "accesibilidad": True},
 {"id": "calle_banca_sombra", "nombre": "Banca de descanso accesible bajo sombra", "categoria": "calle",
  "descripcion": "Escaño con apoyabrazos y respaldo (asiento ≥ 0,45 m, respaldo ≤ 105°) con espacio lateral libre de 0,90 × 1,20 m para silla de ruedas o coche, fuera de la ruta, bajo un árbol de copa nativo. Descanso para quien camina con fatiga en la ruta a servicios.",
  "unidad": "banca",
  "forma_3d": {"geometria": "banca_arbol", "parametros": {"asiento_m": 0.45, "largo_m": 1.8, "espacio_lateral_m": [0.9, 1.2], "separacion_ruta_m": 0.0}, "materiales": [MAT_H, {"nombre": "madera de asiento", "hex": "#8b6a4a", "rugosidad": 0.8, "metalico": 0.0}],
              "vegetacion": {"estratos": ["arbol"], "especies_sugeridas": ["quillay", "peumo", "maiten"], "distribucion": "un árbol por banca, copa sobre el asiento a las 15 h", "densidad_follaje": 0.7}},
  "costo": costo([13.5668 + 150000 / UF, 15.32 + 450000 / UF], banca_uf + 300000 / UF, "banca con árbol",
                 "Escaño: MINVU tabla DS 27 Valparaíso 2026, H 09 06 01 090006 (15,32 UF con apoyabrazos y respaldo; 13,5668 UF simple). Árbol: calle_arbol_copa_grande de intervenciones.json (CLP 150–450 mil, estimado)", True,
                 "escaño con precio referencial oficial + árbol estimado; si ya hay sombra (árbol existente o pérgola), usar solo el escaño"),
  "mantencion": {"estimado": True, "tareas": "riego de establecimiento del árbol 3 años; mantención de madera"},
  "agua": {"wucols": "L", "nota": "la del árbol (ver calle_arbol_copa_grande)"},
  "efectos_por_unidad": {"descanso": 1, "dutci_sombra": "ver coef dutci_sombra_arbol", "confianza": "media"},
  "mapeo_evaluador": {"campo": "Arbol[] + mobiliario", "valor": "banca en la ruta; árbol como calle_arbol_copa_grande"},
  "restricciones": {"reglas": ["ACC-10", "ACC-01", "ACC-03"], "separacion_entre_bancas_m": {"valor": 200, "nota": "buena práctica (lente 'marcha y fatiga', AccessChile 03); sin cifra normativa"},
                    "normativa": ["OGUC 2.2.8 n.º 9 a) (DS 30/2023)"]},
  "compatibilidades": {"combina_bien": ["calle_arbol_copa_grande", "calle_pergola_sombra", "calle_ensanche_vereda"], "excluye": []},
  "patrones_biofilicos": [1, 4, 12], "casos": [], "coef_ref": ["dutci_sombra_arbol", "dtmrt_sombra_arbol"], "accesibilidad": True},
]
# Las de B que no duplican ninguna de las cuatro se listan para que el motor las cargue desde data/accesschile.
B = json.load(open(RAIZ / "data/accesschile/intervenciones_accesibilidad.json"))
dup = {"calle_rebaje_podotactil": "calle_rebaje_accesible", "calle_vereda_accesible_hc": "calle_ensanche_vereda"}
doc = {
 "version": "1.0", "generado_por": "scripts/neteo/accesibilidad/construir_costos_intervenciones.py", "generado": "2026-12-05",
 "descripcion": "Tipologías de accesibilidad universal para NETEO, en el mismo esquema que data/neteo/intervenciones.json (que no se edita: el motor carga ambos). Costos en costos.json; reglas en reglas.json.",
 "moneda": CAT["moneda"],
 "intervenciones": I,
 "reconciliacion_con_accesschile_B": {
   "archivo": "data/accesschile/intervenciones_accesibilidad.json",
   "duplicadas_no_cargar": dup,
   "complementarias_cargar_desde_B": [x["id"] for x in B["intervenciones"] if x["id"] not in dup],
   "aviso": "El bloque restriccion_ds50 de ese archivo cita 'DS 50/2015'; para el espacio público rige el 2.2.8 modificado por el DS 30/2023 (reglas.json). Los valores coinciden (1,20 / 2,10 / 12 % / 1,5 m)."},
}
(OUT / "intervenciones_accesibles.json").write_text(json.dumps(doc, ensure_ascii=False, indent=1))
print("ok costos", len(C), "intervenciones", len(I), "UF", UF)
for x in I: print(x["id"], x["costo"]["central"], x["costo"]["rango"])
