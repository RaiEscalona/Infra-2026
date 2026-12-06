"""Construye data/neteo/accesibilidad/reglas.json con texto citado literal de la OGUC vigente.

Fuentes (descargadas el 2026-12-05 a data/neteo/accesibilidad/raw/bcn/):
- OGUC vigente, BCN get_norma_json?idNorma=8201 -> oguc_plano.txt (texto plano)
- DS 30/2023 MINVU (DO 15-05-2023), BCN obtxml idNorma=1192183 -> ds30_plano.txt
Cada cita se extrae del texto entre una frase de inicio y una de fin; si no se encuentra, el script falla.
Se quitan del texto las anotaciones de la BCN del tipo "Decreto 30,VIVIENDA Art. único N° 2, 2.4 D.O. 15.05.2023".

Uso: python3 scripts/neteo/accesibilidad/construir_reglas.py
"""
import json, pathlib, re, sys

RAIZ = pathlib.Path(__file__).resolve().parents[3]
BCN = RAIZ / "data/neteo/accesibilidad/raw/bcn"
OUT = RAIZ / "data/neteo/accesibilidad/reglas.json"
OGUC = (BCN / "oguc_plano.txt").read_text()
DS30 = (BCN / "ds30_plano.txt").read_text()
ANOT = re.compile(r"\s*Decreto \d+, ?VIVIENDA Art\.[^D]*?D\.O\. \d\d\.\d\d\.\d{4}\s*")
URL_OGUC = "https://www.bcn.cl/leychile/navegar?idNorma=8201"
URL_DS30 = "https://www.bcn.cl/leychile/navegar?idNorma=1192183"
faltan = []


def cita(inicio, fin, texto=OGUC):
    i = texto.find(inicio)
    if i < 0:
        faltan.append(inicio); return None
    j = texto.find(fin, i)
    if j < 0 or j - i > 3000:
        faltan.append(fin); return None
    s = ANOT.sub(" ", texto[i:j + len(fin)])
    s = re.sub(r"(\w) (\w{1,4}) ?$", r"\1 \2", s)
    return re.sub(r"\s+", " ", s).strip()


# Palabras cortadas por anotaciones de la BCN en medio de una palabra ("homogé ... nea")
def limpiar(s):
    return s.replace("homogé nea", "homogénea").replace("desplazamiento de todas", "desplazamiento de todas") if s else s


VIG = {"norma": "OGUC (DS 47/1992 MINVU), art. 2.2.8 reemplazado por DS 30/2023 MINVU", "vigencia_desde": "2023-05-15",
       "url": URL_OGUC, "texto_consultado": "BCN, OGUC vigente (get_norma_json idNorma=8201), descargado 2026-12-05"}

TABLA = ("1. Deberán consultar una ruta accesible, conforme al detalle y dimensiones mínimas que se indican en la siguiente tabla: "
         "DIMENSIONES DE LA RUTA ACCESIBLE [tabla publicada como imagen]")
NOTA_TABLA = ("La tabla 'Dimensiones de la ruta accesible' es una imagen en la BCN; los valores (vereda ≥ 1,20 m; circulaciones de "
              "plazas, parques y áreas verdes ≥ 2,00 m; altura libre 2,10 m) se leyeron de la imagen (análisis A de AccessChile §5 n.º 1, "
              "regla EP-01/EP-02 del informe 01 de Rai).")

R = [
 dict(id="ACC-01", nombre="Ancho libre de la ruta accesible en vereda", parametro="ruta_vereda_ancho_min_m", operador=">=", valor=1.20, unidad="m",
      articulo="OGUC 2.2.8 n.º 1 (tabla)", cita=TABLA, nota_cita=NOTA_TABLA, tipo="dura",
      aplica_a=["calle_arbol_copa_grande", "calle_arbol_columnar", "calle_pergola_sombra", "calle_banca_sombra", "agua_jardin_lluvia", "calle_biozanja", "jardinera", "bolardo"],
      que_hace_el_motor="Un elemento nuevo en la vereda solo se materializa si deja ≥ 1,20 m libres continuos; si no, va a la calzada (oreja, bandejón, franja de estacionamiento) o no va, y el panel lo dice (p. ej. 'esta cuadra no admite árboles sin quitar estacionamiento').",
      verificado=True),
 dict(id="ACC-02", nombre="Excepción de 0,90 m solo por obstáculo existente que no se puede retirar", parametro="ruta_vereda_ancho_excepcional_min_m", operador=">=", valor=0.90, unidad="m",
      articulo="OGUC 2.2.8, incisos finales",
      cita=cita("si por las características topográficas del terreno", "no menos de 0,90 m."),
      tipo="dura_con_excepcion",
      condicion={"obstaculo_existente": True, "obstaculo_nuevo": False},
      que_hace_el_motor="Un árbol EXISTENTE (Arbol.existente = true) puede dejar la ruta entre 0,90 y 1,20 m. Un árbol NUEVO nunca: es una decisión de diseño, no un obstáculo 'que no sea posible retirar'. Para un árbol nuevo rige ACC-01 (1,20 m).",
      verificado=True),
 dict(id="ACC-02b", nombre="Acera existente bajo 0,90 m: no exigible", parametro="acera_existente_no_exigible_bajo_m", operador="<", valor=0.90, unidad="m",
      articulo="OGUC 2.2.8, incisos finales",
      cita=cita("Con todo, si las aceras existentes fuesen inferiores a 0,90 m", "no será exigible al proyecto"),
      tipo="informativa", que_hace_el_motor="Si la acera existente mide < 0,90 m, la ficha lo dice y propone ensanche (calle_ensanche_vereda) en vez de marcar incumplimiento.", verificado=True),
 dict(id="ACC-03", nombre="Altura libre sobre la ruta accesible", parametro="altura_libre_min_m", operador=">=", valor=2.10, unidad="m",
      articulo="OGUC 2.2.8 n.º 1 (tabla)", cita=TABLA, nota_cita=NOTA_TABLA, tipo="dura",
      aplica_a=["calle_arbol_copa_grande", "calle_arbol_columnar", "calle_pergola_sombra", "fachada_jardineras_balcon"],
      que_hace_el_motor="Ramas, pérgolas y jardineras sobre la vereda desde 2,10 m; árbol joven con fuste bajo: aviso de poda de formación.", verificado=True),
 dict(id="ACC-04", nombre="Alcorques y rejillas a nivel, separaciones ≤ 1,5 cm, con contraste", parametro="separacion_rejillas_alcorques_max_cm", operador="<=", valor=1.5, unidad="cm",
      articulo="OGUC 2.2.8 n.º 8 y n.º 9 d)",
      cita=cita("8. En las veredas y circulaciones peatonales, los elementos tales como rejillas", "perpendicular al sentido del flujo peatonal.")
           + " […] " + cita("d) Los alcorques o platos de riego", "respecto del pavimento circundante."),
      tipo="dura", aplica_a=["calle_arbol_copa_grande", "calle_arbol_columnar", "calle_suelo_estructural", "calle_biozanja", "agua_jardin_lluvia"],
      que_hace_el_motor="Todo árbol nuevo en vereda lleva protección de alcorque a nivel (costo obligatorio, ver costos.json 'proteccion_alcorque') y suelo estructural.", verificado=True),
 dict(id="ACC-05", nombre="Desnivel lateral junto a la ruta: > 0,30 m solo con baranda, o con superficie blanda ≤ 0,30 m, o con talud ≤ 30 %", parametro="desnivel_lateral_max_sin_baranda_m", operador="<=", valor=0.30, unidad="m",
      valor_extra={"talud_blando_pendiente_max_pct": 30, "baranda_altura_min_m": 0.95, "borde_resistente_min_m": 0.30, "podotactil_alerta_ancho_m": [0.4, 0.6]},
      articulo="OGUC 2.2.8 n.º 1, párrafos 2 a 4",
      cita=cita("En los costados de una ruta accesible, circulación peatonal o terraza", "no sea escalable.")
           + " […] " + cita("en tanto la superficie inferior producida por el desnivel", "sobre la presencia del respectivo desnivel."),
      tipo="dura", aplica_a=["agua_jardin_lluvia", "calle_biozanja", "agua_lecho_seco_piedra", "agua_humedal_urbano", "agua_renaturalizacion_cauce"],
      que_hace_el_motor="Un SUDS junto a la ruta con desnivel > 0,30 m solo se acepta con baranda de 0,95 m + borde de 0,30 m, o con talud blando de pendiente ≤ 30 %; sin baranda exige podotáctil de alerta de 0,4–0,6 m y una señal vertical. El reparador elige la opción más barata (normalmente el talud ≤ 30 %).",
      verificado=True),
 dict(id="ACC-06", nombre="Superficie de la ruta firme, estable, homogénea y antideslizante", parametro="superficie_ruta", operador="in", valor=["hormigon", "asfalto", "adoquin_junta_cerrada", "pavimento_drenante_continuo", "baldosa"], unidad=None,
      articulo="OGUC 1.1.2, definición de 'Ruta accesible' (aplicada por 2.2.8)",
      cita=limpiar(cita("libre de obstáculos, gradas u otro tipo de barreras", "en forma segura de todas las personas.")),
      tipo="dura_criterio", que_hace_el_motor="En la franja accesible no hay adocésped, maicillo ni grava suelta; el pavimento permeable solo como continuo o adoquín drenante a junta cerrada.",
      nota="La norma no fija cifra de resbaladicidad; es criterio (dictamen CGR 025015N18).", verificado=True),
 dict(id="ACC-07", nombre="Circulación accesible en plazas, parques y áreas verdes", parametro="ruta_parque_ancho_min_m", operador=">=", valor=2.00, unidad="m",
      articulo="OGUC 2.2.8 n.º 1 (tabla)", cita=TABLA, nota_cita=NOTA_TABLA, tipo="dura",
      aplica_a=["parque_plaza_bolsillo", "parque_bosque_esclerofilo", "parque_jardin_polinizadores", "parque_sendero_misterio", "parque_huerto_comunitario"],
      que_hace_el_motor="Al menos una circulación de ≥ 2,00 m conecta los accesos del parque; el bosque de bolsillo o la pradera no la cortan.", verificado=True),
 dict(id="ACC-07b", nombre="Huella podotáctil de guía solo en veredas ≥ 6 m y circulaciones de parque ≥ 4 m", parametro="podotactil_guia_desde_ancho_m", operador=">=", valor={"vereda": 6, "circulacion_parque": 4}, unidad="m",
      articulo="OGUC 2.2.8 n.º 5 (DS 30/2023, considerandos)",
      cita=cita("circunscribir la utilización de la huella podotáctil", "perdiendo su función de alerta", DS30),
      fuente_cita={"norma": "DS 30/2023 MINVU, considerandos", "url": URL_DS30}, tipo="dura", verificado=True),
 dict(id="ACC-08", nombre="Baño público universal en parques de 2 ha o más", parametro="banos_parque_desde_ha", operador=">=", valor=2, unidad="ha",
      articulo="OGUC 2.2.8 n.º 10",
      cita=cita("10. Los parques, plazas y áreas verdes públicas emplazadas dentro de los límites urbanos", "numeral 6 del artículo 4.1.7. de esta Ordenanza"),
      tipo="dura", aplica_a=["parque_bosque_esclerofilo", "parque_plaza_bolsillo"], verificado=True),
 dict(id="ACC-09", nombre="Bolardos y postes fuera de la ruta, alineados con la solera, con contraste, bolardo ≥ 1 m; calle a nivel con podotáctil continuo", parametro="bolardo_altura_min_m", operador=">=", valor=1.0, unidad="m",
      articulo="OGUC 2.2.8 n.º 9 e) y f)",
      cita=cita("e) Los postes de alumbrado público o de telefonía", "igual o superior a 1 metro.") + " " + cita("f) Si en la remodelación de vías existentes", "por el lado que corresponde a la vereda."),
      tipo="dura", aplica_a=["calle_superilla_pacificada", "calle_cruce_elevado"], verificado=True),
 dict(id="ACC-10", nombre="Bancos: asiento ≥ 0,45 m, apoyabrazos, respaldo ≤ 105°, espacio lateral 0,90 × 1,20 m fuera de la ruta", parametro="banco", operador="=", valor={"asiento_min_m": 0.45, "respaldo_max_grados": 105, "apoyabrazos": True, "espacio_lateral_m": [0.90, 1.20]}, unidad="m",
      articulo="OGUC 2.2.8 n.º 9 a)",
      cita=cita("9. El mobiliario urbano no podrá interrumpir la ruta accesible", "andadores de paseo u otros similares."),
      tipo="dura", aplica_a=["calle_banca_sombra"], verificado=True),
 dict(id="ACC-11", nombre="Rebaje de vereda en cruces: pendiente ≤ 12 % (L ≤ 1,5 m), ancho ≥ 1,20 m, encuentro sin desnivel, podotáctil de alerta 0,4–0,6 m", parametro="rebaje", operador="=",
      valor={"pendiente_max_pct": 12, "largo_max_m": 1.5, "ancho_min_m": 1.20, "resalte_max_cm": 0, "podotactil_alerta_m": [0.4, 0.6]}, unidad=None,
      articulo="OGUC 2.2.8 n.º 2 a), b), e)",
      cita=cita("2. En los pasos para peatones, así como en los cruces de vías no demarcados", "con un mínimo de 1,20 m.") + " […] " + cita("En el nivel de la vereda, la rampa, en todo su ancho", "máximo de 0,6 m."),
      tipo="dura", aplica_a=["calle_rebaje_accesible", "calle_cruce_elevado"],
      que_hace_el_motor="Si la propuesta toca una esquina o un cruce de la ruta, el cruce queda con rebaje en ambos extremos (calle_rebaje_accesible) o con cruce elevado (calle_cruce_elevado).", verificado=True),
 dict(id="ACC-11b", nombre="Medianas con detención de peatones ≥ 1,20 m", parametro="mediana_detencion_min_m", operador=">=", valor=1.20, unidad="m",
      articulo="OGUC 2.2.8 n.º 2 j)", cita=cita("j) Las medianas que consulten detención de peatones", "de manera segura."), tipo="dura",
      aplica_a=["calle_bandejon_miyawaki"], que_hace_el_motor="Un bandejón Miyawaki en una mediana de cruce deja el paso de ≥ 1,20 m.", verificado=True),
 dict(id="ACC-11c", nombre="Paraderos conectados a la ruta accesible", parametro="paradero_conectado", operador="=", valor=True, unidad=None,
      articulo="OGUC 2.2.8 n.º 9 c)", cita=cita("c) Los paraderos de transporte público de pasajeros", "no deberán obstaculizarla."), tipo="dura",
      que_hace_el_motor="Un paquete de ruta a paradero (paquetes_<escena>.json) termina en el paradero y no se cuenta si el paradero no queda conectado.", verificado=True),
 dict(id="ACC-12", nombre="Ascensor obligatorio por número de pisos", parametro="ascensor_desde_pisos", operador=">=", valor={"vivienda": 6, "otros": 5, "salud_eleam": 2}, unidad="pisos",
      articulo="OGUC 4.1.11 n.º 1 a)", cita=cita("1) Los destinados a vivienda, de 6 o más pisos", "cuando tengan 2 o más pisos o niveles, incluyendo a los subterráneos."),
      tipo="dura", aplica_a=["modo_2", "modo_3", "edificio_madera_masiva", "edificio_terrazas_cielo"],
      que_hace_el_motor="Suma costo y carbono del ascensor; 5 pisos de vivienda sin ascensor pueden ganar a 6 con ascensor.", verificado=True),
 dict(id="ACC-13", nombre="Rampas de edificio: i % ≤ 12,8 − 0,5333·L, descanso cada 9 m; ruta interior ≥ 1,10 m y 2,10 m de alto", parametro="rampa_edificio_pct", operador="<=", valor="12.8 - 0.5333*L", unidad="%",
      valor_extra={"ruta_interior_min_m": 1.10, "altura_interior_min_m": 2.10, "tramo_max_m": 9, "descanso_min_m": 1.5},
      articulo="OGUC 4.1.7 n.º 1 y 2",
      cita=cita("Al interior del edificio, el ancho de la ruta accesible", "su altura mínima será de 2,10 m.") + " […] " + cita("La pendiente de la rampa será de un 8%", "L = longitud de la rampa"),
      tipo="dura", aplica_a=["modo_2", "modo_3", "edificio_podio_escalonado", "edificio_terrazas_cielo", "edificio_primer_piso_permeable"], verificado=True),
 dict(id="ACC-14", nombre="Modo 2 (IFC): reglas de interior computables con el modelo", parametro="ifc", operador="=", valor={"IfcDoor.OverallWidth_min_m": 0.90, "IfcRamp": "ACC-13", "ascensor": "ACC-12"}, unidad=None,
      articulo="OGUC 4.1.7 n.º 4 (puertas) y artículo transitorio (régimen pre-1994)",
      cita=None, nota="Puertas de 0,90 m según informe 01 de Rai (4.1.7 n.º 4, [V-Rai]); no se re-citó aquí. Verificar si ifc_a_escena.mjs expone IfcDoor/IfcRamp.",
      tipo="validacion_modo_2", verificado=False),
]

for r in R:
    r.setdefault("vigencia", VIG["vigencia_desde"])
    r.setdefault("fuente_cita", {"norma": VIG["norma"], "url": URL_OGUC})
if faltan:
    print("NO ENCONTRADAS:", faltan); sys.exit(1)

doc = {
    "version": "neteo-reglas-accesibilidad/0.1",
    "generado_por": "scripts/neteo/accesibilidad/construir_reglas.py",
    "generado": "2026-12-05",
    "regimen": "oguc_2.2.8_ds30_2023",
    "vigencia": VIG,
    "advertencia": "El texto del 'DS 50' de 2016 (Croma, leychile_norm) está desactualizado para el espacio público: no usarlo para anchos. Altura libre de 2,10 m: en 2.2.8 viene en la tabla imagen (vereda); en 4.1.7 está en texto (interior).",
    "como_lo_usa_el_motor": "M3 (visor/src/sim/neteo/motor/accesibilidad.ts) lee cada regla por id; 'valor' es el umbral; 'tipo' dura = no se puede apagar con la frase del usuario.",
    "resumen_umbral": {r["parametro"]: r["valor"] for r in R},
    "reglas": R,
    "anexo_rai": "Las 54 reglas EP/ED de Rai (informe 01, Anexo A) están en reglas_rai_54.json, sin modificar, como referencia.",
}
OUT.write_text(json.dumps(doc, ensure_ascii=False, indent=1))
print("ok", len(R), "reglas ->", OUT)

# Anexo A de Rai, tal cual
md = pathlib.Path.home() / "proyectos/Infra-2026/accesschile/reportes/01-normativa.md"
if md.exists():
    s = md.read_text(); i = s.find("## Anexo A"); j = s.find("```json", i); k = s.find("```", j + 7)
    arr = json.loads(s[j + 7:k])
    (OUT.parent / "reglas_rai_54.json").write_text(json.dumps({"fuente": "~/proyectos/Infra-2026/accesschile/reportes/01-normativa.md, Anexo A (Rai, AccessChile)", "n": len(arr), "reglas": arr}, ensure_ascii=False, indent=1))
    print("anexo Rai:", len(arr))
