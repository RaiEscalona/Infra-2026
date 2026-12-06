"""Genera data/neteo/costos/costos_unitarios.json y costos_referencia.json.

Valores transcritos de las fuentes guardadas en data/neteo/costos/raw/ (MINVU Res. Ex. 2016/2025
vía Ley Chile, Oficio MINVU 1226/2026, mindicador.cl, informe MinEnergía índice de precios FV 2025)
y de rangos internacionales con fuente. Sin cifras inventadas: lo no encontrado queda con valor null.
Uso: uv run python scripts/neteo/costos_tablas.py
"""
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "data/neteo/costos"
ind = json.loads((OUT / "raw/mindicador.json").read_text())
UF, USD = ind["uf"]["valor"], ind["dolar"]["valor"]
FECHA_UF, FECHA_USD = ind["uf"]["fecha"][:10], ind["dolar"]["fecha"][:10]
SQFT_M2 = 10.7639
REAJ_3T = 1.0265  # Oficio MINVU 1226, desde 1-jul-2026

URL_RES = "https://bcn.cl/4QphY3"
URL_OF = "https://www.minvu.gob.cl/wp-content/uploads/2026/07/OficioN-1226%E2%80%93Reajuste-tabla-de-costos-unitarios-por-metro-cuadrado-de-construccion-3er-trim-2026.pdf"

CLASES = {"A": "estructura de acero", "B": "hormigón armado", "C": "albañilería de ladrillo confinado",
          "D": "albañilería armada / bloques o piedra", "E": "estructura de madera", "F": "adobe / tierra cemento",
          "G": "prefabricada estructura metálica", "H": "prefabricada de madera", "I": "placas o paneles prefabricados"}
# Tabla 3 de la Res. Ex. 2016 (V. y U.) 2025, 1er trimestre 2026, CLP/m2 base enero 2025. None = no aplica.
TABLA = {
    1: [474519, 541253, 474519, 474519, 337320, None, None, None, None],
    2: [352212, 400365, 352212, 352212, 252052, 177964, 252052, 229851, 278057],
    3: [259511, 296572, 259511, 259511, 185333, 129746, 185333, 166794, 203975],
    4: [185333, 211250, 185333, 185333, 133343, 92613, 133343, 118664, 144526],
    5: [None, 113448, 100082, 100082, 100082, 70384, 107471, 96377, 114854],
}
CAT = {1: "superior", 2: "media superior", 3: "media", 4: "media inferior", 5: "inferior (vivienda social)"}
OTRAS = ["AA", "AB", "AE", "BA", "BB", "BE", "CA", "CE", "EE", "FE", "MM", "MA", "ME"]
TABLA_OTRAS = {
    "a": [139250, 120258, 111144, 176009, 185040, 148330, 176009, 148330, 111144, 59190, 111144, 111144, 111144],
    "b": [83589, 72162, 67407, 105576, 111128, 89014, 105576, 89014, 66713, 59190, 66713, 66713, 66713],
    "c": [27865, 24018, 35192, 35192, 37055, 29623, 35192, 29623, 22335, 59190, 22335, 22335, 22335],
}

unit = [
    {"partida": "Unidad de Fomento (UF)", "valor": UF, "unidad": "CLP/UF", "año": 2026, "fecha": FECHA_UF,
     "fuente": "mindicador.cl (datos Banco Central / CMF)", "url": "https://mindicador.cl/api", "nota": "raw/mindicador.json"},
    {"partida": "Dólar observado", "valor": USD, "unidad": "CLP/USD", "año": 2026, "fecha": FECHA_USD,
     "fuente": "mindicador.cl (Banco Central)", "url": "https://mindicador.cl/api", "nota": "usado para convertir USD a CLP en costos_referencia.json"},
    {"partida": "Índice de Costo de Edificación (ICE) CChC", "valor": None, "unidad": "índice", "año": None,
     "fuente": "Cámara Chilena de la Construcción", "url": "https://cchc.cl",
     "nota": "No se encontró publicación pública descargable del ICE 2026 en el plazo; dejar vacío. Proxy oficial: reajuste trimestral MINVU (Oficio 1226: +2,65% acumulado a 3T2026 sobre base ene-2025)."},
    {"partida": "Precios unitarios ONDAC", "valor": None, "unidad": None, "año": None, "fuente": "ONDAC",
     "url": "https://www.ondac.com", "nota": "Base de precios de pago (suscripción); no pública. No usada."},
    {"partida": "Factor reajuste tabla MINVU 3er trimestre 2026", "valor": REAJ_3T, "unidad": "factor", "año": 2026,
     "fuente": "MINVU Ord. N°1226 (21-07-2026)", "url": URL_OF, "nota": "Multiplica valores de Res. Ex. 2016/2025 desde 1-jul-2026. raw/minvu_oficio1226_reajuste_3T2026.pdf"},
]
for cat, vals in TABLA.items():
    for cl, v in zip(CLASES, vals):
        if v is None:
            continue
        unit.append({"partida": f"Edificación clase {cl} ({CLASES[cl]}) categoría {cat} ({CAT[cat]})",
                     "codigo": f"{cat}-{cl}", "valor": v, "valor_3T2026": round(v * REAJ_3T),
                     "valor_uf": round(v * REAJ_3T / UF, 2), "unidad": "CLP/m2", "año": 2026,
                     "fuente": "MINVU Res. Ex. 2016 (30-12-2025), tabla costos unitarios por m2 para derechos municipales, 1T2026 base ene-2025",
                     "url": URL_RES,
                     "nota": "Valor fiscal para presupuestos de permisos (no precio de mercado). valor_3T2026 = valor x 1,0265; valor_uf con UF del día. raw/bcn_res2016_2025.pdf"})
for cat, vals in TABLA_OTRAS.items():
    for cod, v in zip(OTRAS, vals):
        unit.append({"partida": f"Otras construcciones (galpones/bodegas) {cod} categoría {cat}",
                     "codigo": f"{cod}-{cat}", "valor": v, "valor_3T2026": round(v * REAJ_3T),
                     "valor_uf": round(v * REAJ_3T / UF, 2), "unidad": "CLP/m2", "año": 2026,
                     "fuente": "MINVU Res. Ex. 2016 (30-12-2025), II. Otras construcciones", "url": URL_RES,
                     "nota": "Código: 1a letra estructura vertical, 2a techumbre (A acero, B hormigón, C albañilería, E madera, F adobe, M paneles). a superior, b corriente, c inferior."})


def usd_m2(lo, hi, sqft=False):
    k = SQFT_M2 if sqft else 1
    return round(lo * k), round(hi * k)


def ref(partida, lo, hi, moneda, unidad, fuente, url, año, verif, nota="", sqft=False, eur=False):
    lo2, hi2 = (round(lo * SQFT_M2), round(hi * SQFT_M2)) if sqft else (lo, hi)
    d = {"partida": partida, "min": lo2, "max": hi2, "moneda": moneda, "unidad": unidad,
         "año_fuente": año, "fuente": fuente, "url": url, "verificacion": verif, "nota": nota}
    if sqft:
        d["original"] = f"{lo}-{hi} USD/ft2"
    if moneda == "USD":
        d["min_clp"], d["max_clp"] = round(lo2 * USD), round(hi2 * USD)
        d["min_uf"], d["max_uf"] = round(lo2 * USD / UF, 2), round(hi2 * USD / UF, 2)
    return d


SNIP = "cifra tomada de resumen de búsqueda web (sitio con bloqueo a bots o no leído completo); confirmar antes de citar"
LEIDO = "leído en documento fuente guardado en raw/"
refs = [
    ref("Techo verde extensivo (instalado)", 10, 20, "USD", "USD/m2", "Lafayette College EGRS451 / HomeAdvisor (citando EPA ~10 USD/ft2)",
        "https://sites.lafayette.edu/egrs451-fa18/?p=604", "2018-2025", SNIP, "EE.UU.; U. Delaware cita EPA ~8 USD/ft2. Minnesota PCA: 10-30 USD/ft2 sobre la impermeabilización; costo/ft2 baja ~3x de 1.000 a 20.000 ft2.", sqft=True),
    ref("Techo verde intensivo (instalado)", 20, 40, "USD", "USD/m2", "Lafayette College EGRS451 / HomeAdvisor (20-35 USD/ft2)",
        "https://sites.lafayette.edu/egrs451-fa18/?p=604", "2018-2025", SNIP, "EE.UU.", sqft=True),
    ref("Techo verde (rango internacional, estudio)", 99, 362, "EUR", "EUR/m2", "Revisión citada en artículo ERA (UJAT): 99-362 EUR/m2 según país y tipo; Hong Kong 110-174 USD/m2",
        "https://era.ujat.mx/index.php/rera/article/view/3586/1647", "s/f", SNIP),
    ref("Mantención techo verde extensivo / intensivo", 0.75, 4, "USD", "USD/m2/año", "Rangos de guías de costo EE.UU. (extensivo 0,75-2; intensivo 1,25-4 USD/ft2/año)",
        "https://homeguide.com/costs/green-roof-cost", "2024-2025", SNIP, sqft=True),
    ref("Muro verde / jardín vertical modular (instalado)", 450, 1500, "EUR", "EUR/m2", "fassadengruen.de comparación de costos (fachada verde de suelo 100-250 EUR/m2; muro vivo modular 450-1.500)",
        "https://www.fassadengruen.de/en/cost-comparison.html", "s/f", SNIP, "Fachada con trepadoras desde el suelo: 100-250 EUR/m2 (opción barata para NETEO)."),
    ref("Muro verde (EE.UU., sistema profesional)", 95, 175, "USD", "USD/m2", "Guías de costo EE.UU. (95-165 y 110-175 USD/ft2)",
        "https://buildwithrise.com/stories/living-walls-faq", "2024-2025", SNIP, sqft=True),
    ref("Pavimento permeable: hormigón permeable", 8, 16, "USD", "USD/m2", "HomeGuide", "https://homeguide.com/costs/permeable-pavers-cost", "2025", SNIP, "Asfalto poroso 7-13 USD/ft2; adoquín permeable 10-30 USD/ft2; grilla con grava 2-7 USD/ft2.", sqft=True),
    ref("Pavimento permeable: grilla plástica con grava/pasto", 2, 7, "USD", "USD/m2", "HomeGuide (permeable driveway)", "https://homeguide.com/costs/permeable-driveway-cost", "2025", SNIP, sqft=True),
    ref("Pavimento permeable (costo por área tratada, estudios)", 18.19, 18.19, "USD", "USD/m2", "Georgia DNR Coastal Resources, Cost Data Factsheet 309-1.5",
        "https://georgiawildlife.com/sites/default/files/crd/CZM/GreenGrowth/309-1.5_2303%20Cost%20Data%20Factsheet.pdf", "2023", SNIP, sqft=True),
    ref("Jardín de lluvia / biofiltro (bioinfiltración)", 13.75, 13.75, "USD", "USD/m2", "Georgia DNR Coastal Resources, Cost Data Factsheet 309-1.5",
        "https://georgiawildlife.com/sites/default/files/crd/CZM/GreenGrowth/309-1.5_2303%20Cost%20Data%20Factsheet.pdf", "2023", SNIP, "Costo por superficie tratada, no por m2 de jardín.", sqft=True),
    ref("Pintura techo frío (cool roof coating), techo plano", 0.75, 1.50, "USD", "USD/m2", "EPA, Reducing Urban Heat Islands: Cool Roofs (materiales + mano de obra)",
        "https://www.epa.gov/sites/default/files/2014-06/documents/coolroofscompendium.pdf", "2008/2014", SNIP, "LBNL Heat Island Group: 0,50-4,50 USD/ft2 según material. Sobrecosto de producto 'frío' vs convencional: 0-0,10 USD/ft2.", sqft=True),
    {"partida": "PV llave en mano 1-5 kW (residencial)", "min": 1429, "max": 1544, "moneda": "USD", "unidad": "USD/kWp sin IVA",
     "min_clp": round(1429 * USD), "max_clp": round(1544 * USD), "año_fuente": 2025,
     "fuente": "Ministerio de Energía, Índice de Precios Sistemas Fotovoltaicos, Informe final (ID 584105-41-LE24), Tabla 4",
     "url": "https://indicesdeprecios.energia.gob.cl/Informe%203%20%C3%8Dndice%20de%20Precios%20Sistemas%20Fotovoltaicos-VF_Consolidado.pdf",
     "verificacion": LEIDO, "nota": "min=mediana, max=promedio de la encuesta 2025 (rango observado 399-3.168 USD/kW). Agregar IVA 19%. raw/minenergia_indice_precios_fv_informe3.pdf"},
    {"partida": "PV llave en mano 5-10 kW", "min": 1104, "max": 1156, "moneda": "USD", "unidad": "USD/kWp sin IVA",
     "min_clp": round(1104 * USD), "max_clp": round(1156 * USD), "año_fuente": 2025, "fuente": "MinEnergía, Índice de Precios FV, Tabla 4",
     "url": "https://indicesdeprecios.energia.gob.cl/", "verificacion": LEIDO, "nota": "mediana-promedio; 10-30 kW: 1.124 / 917; 30-100 kW: 596 / 730; 100-300 kW: 532 / 661 USD/kW."},
    {"partida": "PV llave en mano 30-100 kW (techo comercial/edificio)", "min": 596, "max": 730, "moneda": "USD", "unidad": "USD/kWp sin IVA",
     "min_clp": round(596 * USD), "max_clp": round(730 * USD), "año_fuente": 2025, "fuente": "MinEnergía, Índice de Precios FV, Tabla 4",
     "url": "https://indicesdeprecios.energia.gob.cl/", "verificacion": LEIDO, "nota": "mediana-promedio"},
    {"partida": "Arbolado urbano: plantar árbol (preparación + provisión + instalación, sin mantención)", "min": 200000, "max": 200000,
     "moneda": "CLP", "unidad": "CLP/árbol", "año_fuente": 2026,
     "fuente": "Mercado Público 5067-217-L126, Municipalidad de Estación Central (monto estimado 7.000.000 / 35 árboles)",
     "url": "https://www.mercadopublico.cl/Procurement/Modules/RFB/DetailsAcquisition.aspx?idlicitacion=5067-217-L126",
     "verificacion": "leído en API (raw/mercadopublico/)", "nota": "Un solo caso, monto estimado. Suministro de planta sola: 885-5.999 CLP (CONAF 1037-19-LE26, La Cisterna 2765-61-L126). Mantención 3 años: sin dato público encontrado (null)."},
    {"partida": "Arbolado urbano: mantener árbol 3 años", "min": None, "max": None, "moneda": "CLP", "unidad": "CLP/árbol",
     "año_fuente": None, "fuente": None, "url": None, "verificacion": "no encontrado", "nota": "Las licitaciones de mantención de áreas verdes se cobran por m2 o globales; no hubo desglose por árbol en el plazo."},
]
for r in refs:
    if r["moneda"] == "EUR":
        r["nota"] = (r["nota"] + " Sin conversión a CLP (no se bajó tipo de cambio EUR).").strip()

(OUT / "costos_unitarios.json").write_text(json.dumps(unit, ensure_ascii=False, indent=1))
(OUT / "costos_referencia.json").write_text(json.dumps({"tipo_cambio": {"CLP_USD": USD, "fecha": FECHA_USD, "UF": UF, "fecha_uf": FECHA_UF, "ft2_por_m2": SQFT_M2},
                                                        "partidas": refs}, ensure_ascii=False, indent=1))
print(len(unit), len(refs))
