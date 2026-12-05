"""Corpus normativo urbano estructurado por tema, con cita a Ley Chile.

Fuentes vía Croma:
- Normas posteriores a ~2000 (Ley 20.958, Ley 21.450, Ley 21.718, DS 1 MMA): /cl/leychile/norm/v1 (dataset, 1 crédito).
- Normas antiguas que el dataset de Croma no trae (LGUC DFL 458/1975, OGUC DS 47/1992, Ley 17.288, Ley 19.300):
  /global/extract/markdown/v1 sobre el XML oficial de BCN (leychile.cl/Consulta/obtxml?opt=7&idNorma=...), 10 créditos c/u.
Salida: data/sim/normativa/web/corpus.json
"""
import json
import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from croma import call, gastado, ROOT  # noqa: E402

OUT = ROOT / "data/sim/normativa/web/corpus.json"
BCN = "https://www.bcn.cl/leychile/navegar?idNorma="

# norma -> (id BCN, nombre corto, vía)
NORMAS = {
    "LGUC": ("13560", "DFL 458 (1975) Ley General de Urbanismo y Construcciones", "extract"),
    "OGUC": ("8201", "DS 47 (1992) Ordenanza General de Urbanismo y Construcciones", "extract"),
    "MONUMENTOS": ("28892", "Ley 17.288 (1970) de Monumentos Nacionales", "extract"),
    "SEIA": ("30667", "Ley 19.300 (1994) Bases Generales del Medio Ambiente", "extract"),
    "APORTES": ("1095541", "Ley 20.958 (2016) Aportes al Espacio Público", "norm"),
    "INTEGRACION": ("1176603", "Ley 21.450 (2022) Integración Social en la Planificación Urbana", "norm"),
    "AGILIZACION": ("1208743", "Ley 21.718 (2024) Agilización de Permisos de Construcción", "norm"),
    "LUMINICA": ("1197027", "DS 1 MMA (2022, publ. 2023) Norma de emisión de luminosidad artificial", "norm"),
}

# tema -> lista de (norma, artículo, por qué importa). Artículos elegidos a mano; el texto sale de la fuente.
TEMAS = [
    ("permiso", "Permiso de edificación y quién lo otorga", [
        ("LGUC", "116", "Toda construcción requiere permiso de la Dirección de Obras Municipales (DOM)."),
        ("LGUC", "118", "Plazos de la DOM para pronunciarse sobre el permiso."),
        ("LGUC", "117", "Postergación de permisos mientras se estudia un cambio al plan regulador."),
        ("LGUC", "144", "Recepción definitiva de las obras por la DOM."),
        ("LGUC", "12", "Reclamo ante la SEREMI MINVU contra resoluciones del Director de Obras."),
        ("LGUC", "4", "La SEREMI MINVU interpreta la normativa urbanística (circulares DDU)."),
        ("OGUC", "1.4.4", "Certificado de Informaciones Previas: qué norma rige un predio."),
    ]),
    ("planes", "Planes reguladores: dónde se fija la norma", [
        ("LGUC", "28", "Niveles de planificación: nacional, regional, intercomunal y comunal."),
        ("LGUC", "41", "El Plan Regulador Comunal y sus normas urbanísticas."),
        ("LGUC", "43", "Aprobación del PRC: municipio, concejo, consulta y SEREMI."),
        ("LGUC", "116 bis", "Obras de urbanización y edificación en loteos."),
    ]),
    ("envolvente", "Alturas, rasantes, densidad y constructibilidad", [
        ("OGUC", "1.1.2", "Definiciones: altura de edificación, rasante, coeficiente de constructibilidad, densidad."),
        ("OGUC", "2.6.3", "Rasantes y distanciamientos: el plano inclinado que limita el volumen."),
        ("OGUC", "2.6.2", "Adosamientos: norma complementaria a los agrupamientos."),
        ("OGUC", "2.6.1", "Sistemas de agrupamiento (aislado, pareado, continuo) los fija el PRC."),
        ("LGUC", "63", "Fusión de predios: +30 % de constructibilidad."),
        ("LGUC", "107", "Conjunto armónico: excepciones de altura y densidad."),
    ]),
    ("estacionamientos", "Estacionamientos", [
        ("OGUC", "2.4.1", "Dotación mínima de estacionamientos fijada por el plan regulador."),
        ("OGUC", "2.4.2", "Accesibilidad y dimensiones de estacionamientos."),
    ]),
    ("aportes", "Aportes al espacio público e impacto vial", [
        ("APORTES", "1", "Ley 20.958 incorpora a la LGUC el sistema de aportes y mitigaciones (IMIV)."),
        ("LGUC", "170", "Mitigaciones directas: Informe de Mitigación de Impacto Vial."),
        ("LGUC", "175", "Aportes al espacio público según densidad y destino."),
    ]),
    ("integracion", "Integración social y suelo", [
        ("INTEGRACION", "1", "Ley 21.450 modifica la LGUC: integración social, gestión de suelo, plan de emergencia habitacional."),
        ("LGUC", "184", "Incentivos normativos a cambio de integración social / espacio público."),
    ]),
    ("luminica", "Norma lumínica (DS 1/2022 MMA)", [
        ("LUMINICA", "1", "Objeto y ámbito: protege la calidad del cielo nocturno."),
        ("LUMINICA", "2", "Ámbito territorial: zonas y áreas de protección astronómica."),
        ("LUMINICA", "5", "Límites de emisión y temperatura de color."),
    ]),
    ("patrimonio", "Monumentos y zonas típicas", [
        ("MONUMENTOS", "11", "Monumentos Históricos: toda obra requiere autorización del Consejo de Monumentos Nacionales (CMN)."),
        ("MONUMENTOS", "29", "Zonas Típicas o Pintorescas."),
        ("MONUMENTOS", "30", "En Zona Típica, construir requiere autorización previa del CMN."),
        ("LGUC", "60", "Inmuebles y Zonas de Conservación Histórica en el PRC (SEREMI MINVU)."),
    ]),
    ("seia", "Evaluación ambiental (SEIA)", [
        ("SEIA", "8", "Los proyectos del art. 10 solo se ejecutan tras evaluación ambiental."),
        ("SEIA", "10", "Lista de proyectos que ingresan al SEIA (letra h: proyectos inmobiliarios en zonas saturadas/latentes)."),
        ("SEIA", "11", "Cuándo se exige Estudio (EIA) y no Declaración (DIA)."),
        ("SEIA", "20", "Reclamación contra la Resolución de Calificación Ambiental."),
    ]),
    ("agilizacion", "Agilización de permisos (Ley 21.718)", [
        ("AGILIZACION", "1", "Modifica la LGUC para acelerar permisos y revisores independientes."),
    ]),
]

# Encabezado de artículo al inicio de línea: "Artículo 116.-", "ARTICULO 11°", "Artículo 2.6.3. Las ..." (no referencias en el texto).
ART_RE = re.compile(r"(?:^|\n)[ \t\xa0]*Art[íi]culo\s+(\d+(?:\.\d+)*)\.?\s*(bis|ter|quáter)?\s*[°º]?\s*(?=\.?\s*[-–]|[°º]|\.\s+[A-ZÁÉÍÓÚ]|\s+[A-ZÁÉÍÓÚ])", re.I)


def norm_key(s: str) -> str:
    return re.sub(r"[\s\.°º]+$", "", s.strip().lower()).replace("  ", " ")


def from_extract(nid: str) -> dict[str, str]:
    md = call("/global/extract/markdown/v1", {"url": f"https://www.leychile.cl/Consulta/obtxml?opt=7&idNorma={nid}", "include_metadata": True},
              costo_estimado=10)["data"]["markdown"]
    arts: dict[str, str] = {}
    ms = list(ART_RE.finditer(md))
    for i, m in enumerate(ms):
        k = norm_key(m.group(1) + (" " + m.group(2).lower() if m.group(2) else ""))
        txt = md[m.start(): ms[i + 1].start() if i + 1 < len(ms) else len(md)]
        txt = re.sub(r"\s+", " ", txt).strip()
        if k not in arts or len(txt) > len(arts[k]):  # nos quedamos con la versión más larga (texto vigente, no notas)
            arts[k] = txt
    return arts


def from_norm(nid: str) -> tuple[dict[str, str], dict[str, str]]:
    r = call("/cl/leychile/norm/v1", {"norm_id": nid, "limit": 500})["data"]["norm"]
    arts, partes = {}, {}
    for a in r.get("articles", []):
        if a.get("kind") in ("Artículo",) or (a.get("name") or "").strip():
            k = norm_key(a.get("name") or "")
            if not k:
                continue
            arts.setdefault(k, re.sub(r"\s+", " ", a.get("text") or "").strip())
            partes.setdefault(k, a.get("part_id"))
    return arts, partes


def main():
    textos, partes = {}, {}
    for k, (nid, _, via) in NORMAS.items():
        if via == "extract":
            textos[k], partes[k] = from_extract(nid), {}
        else:
            textos[k], partes[k] = from_norm(nid)
        print(k, len(textos[k]), "artículos")
    temas = []
    faltan = []
    for tid, titulo, items in TEMAS:
        arts = []
        for n, a, porque in items:
            nid, nombre, via = NORMAS[n]
            t = textos[n].get(norm_key(a))
            if not t:
                faltan.append(f"{n} art. {a}")
                continue
            url = BCN + nid + (f"&idParte={partes[n][norm_key(a)]}" if partes[n].get(norm_key(a)) else "")
            arts.append({"norma": n, "norma_nombre": nombre, "articulo": a, "porque": porque, "extracto": t[:700] + ("…" if len(t) > 700 else ""),
                         "url": url, "via_croma": "/cl/leychile/norm/v1" if via == "norm" else "/global/extract/markdown/v1 (XML BCN)"})
        temas.append({"id": tid, "titulo": titulo, "articulos": arts})
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps({"generado": __import__("time").strftime("%F"), "normas": {k: {"id_bcn": v[0], "nombre": v[1], "url": BCN + v[0]} for k, v in NORMAS.items()},
                               "temas": temas, "no_encontrados": faltan}, ensure_ascii=False, indent=1))
    print("faltan:", faltan)
    print("gastado", gastado())


if __name__ == "__main__":
    main()
