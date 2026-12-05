"""Capa "quién decide y conflicto" por comuna: dictámenes de Contraloría y fallos PJUD (Cortes de Apelaciones y Suprema)
sobre permisos de edificación, DOM, planes reguladores, proyectos inmobiliarios, norma lumínica y zonas típicas.

Uso: python3 scripts/sim/normativa/conflictos.py [--sin-red]
Salidas: data/sim/normativa/web/precedentes.json y conflicto_comunas.json
Todas las llamadas pasan por croma.call (caché en raw/ y bitácora de créditos). Tope propio: PRESUPUESTO créditos.
"""
from __future__ import annotations

import json
import re
import sys
import unicodedata
from collections import Counter, defaultdict
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from croma import call, gastado  # noqa: E402

ROOT = Path(__file__).resolve().parents[3]
OUT = ROOT / "data/sim/normativa/web"
GASTO_INICIAL = gastado()
PRESUPUESTO = 550  # créditos máximos para este script (sobre el gasto previo del módulo)

EP_CGR = "/cl/contraloria-cl/dictamenes-search/v1"
EP_CA = "/cl/pjud/appeals-court-rulings-search/v1"
EP_CS = "/cl/pjud/supreme-court-rulings-search/v1"

Q_CGR = [
    ("permiso de edificación", 10), ("plan regulador comunal", 10), ("director de obras municipales", 10),
    ("agrupamiento continuo", 4), ("conjunto armónico", 4), ("zona típica", 6), ("norma lumínica", 3),
    ("contaminación lumínica", 3), ("aportes al espacio público", 4), ("integración social", 4),
    ("informe de mitigación de impacto vial", 4), ("invalidación permiso", 6), ("permiso de edificación Estación Central", 2),
]
Q_PJ = [
    ("protección permiso de edificación", 8), ("protección inmobiliaria director de obras", 6),
    ("protección plan regulador", 6), ("protección resolución de calificación ambiental inmobiliario", 4),
    ("contaminación lumínica", 3), ("zona típica", 4), ("reclamo de ilegalidad permiso de edificación", 6),
    ("Andes Iron", 2),  # titular de Dominga (La Higuera); "Dominga" solo trae homónimos de personas
]


def norm(s: str) -> str:
    s = unicodedata.normalize("NFD", s or "")
    s = "".join(c for c in s if unicodedata.category(c) != "Mn").upper()
    return re.sub(r"\s+", " ", re.sub(r"[^A-Z0-9Ñ ]", " ", s)).strip()


def gasto_script() -> int:
    return gastado() - GASTO_INICIAL


def buscar(ep: str, query: str, max_pag: int, extra: dict | None = None) -> list[dict]:
    out = []
    for p in range(1, max_pag + 1):
        body = {"query": query, "page": p, "per_page": 50, **(extra or {})}
        if gasto_script() + 1 > PRESUPUESTO:
            print(f"  presupuesto agotado en {query!r} p{p}", file=sys.stderr)
            break
        try:
            r = call(ep, body)
        except RuntimeError as e:
            print("  ERROR", e, file=sys.stderr)
            break
        d = r.get("data", r)
        res = d.get("results", [])
        for x in res:
            x["_query"] = query
        out += res
        if p == 1:
            print(f"  {ep.split('/')[2]:<12} {query!r}: total={d.get('total')} pags={d.get('total_pages')}", file=sys.stderr)
        if p >= (d.get("total_pages") or 1) or not res:
            break
    return out


# ---------- comunas ----------
def cargar_comunas() -> dict[str, tuple[str, str]]:
    gj = json.loads((ROOT / "data/urbano/web/deficit_cualitativo_comunal.geojson").read_text())
    m = {}
    for f in gj["features"]:
        p = f["properties"]
        cut = str(p.get("cut") or p.get("CUT_COM")).zfill(5)
        m[norm(p["comuna"])] = (cut, p["comuna"])
    # alias frecuentes en textos
    alias = {"SANTIAGO CENTRO": "SANTIAGO", "PAC": "PEDRO AGUIRRE CERDA", "AYSEN": "AISEN", "PUERTO AYSEN": "AISEN",
             "COYHAIQUE": "COIHAIQUE", "MARCHIGUE": "MARCHIHUE", "LLAY LLAY": "LLAILLAY", "LLAYLLAY": "LLAILLAY",
             "TREHUACO": "TREGUACO", "PAIGUANO": "PAIHUANO", "CABO DE HORNOS": "CABO DE HORNOS"}
    for a, b in alias.items():
        if b in m and a not in m:
            m[a] = m[b]
    return m


COMUNAS = cargar_comunas()
# nombres que son palabras comunes o se confunden con regiones/provincias/otros: solo con patrón explícito
AMBIGUAS = {"INDEPENDENCIA", "LA GRANJA", "LO ESPEJO", "SANTIAGO", "ESTACION CENTRAL", "CONCEPCION", "VALPARAISO",
            "LA UNION", "LA ESTRELLA", "EL CARMEN", "LA LIGUA", "SAN PEDRO", "SAN PABLO", "SAN JUAN DE LA COSTA",
            "PUERTO NATALES", "NAVIDAD", "PROVIDENCIA", "RECOLETA", "LA FLORIDA", "EL BOSQUE", "LA CRUZ", "LAGO VERDE",
            "ALTO DEL CARMEN", "LOS ANGELES", "ANTARTICA", "GENERAL LAGOS", "LAGUNA BLANCA", "PRIMAVERA", "TORTEL",
            "TIMAUKEL", "COCHRANE", "PORVENIR", "ISLA DE PASCUA", "PEMUCO", "TEMUCO", "CALERA", "LA CALERA", "COLINA",
            "PENCO", "LEBU", "ARAUCO", "VICTORIA", "PAPUDO", "LITUECHE", "SAN RAMON", "SAN JOSE DE MAIPO", "MAIPU",
            "PUENTE ALTO", "LA PINTANA", "MOLINA", "LINARES", "LOTA", "CURACAVI", "OLLAGUE", "TALCA", "TALTAL", "PICA",
            "CAMARONES", "PUTRE", "LAJA", "QUILACO", "RENAICO", "LA REINA", "VITACURA", "QUINTA NORMAL", "MACUL",
            "BUIN", "PAINE", "TIL TIL", "ALHUE", "PIRQUE", "EL MONTE", "MARIA PINTO", "LA HIGUERA", "TIERRA AMARILLA",
            "CHILE CHICO", "RIO VERDE", "RIO CLARO", "RIO BUENO", "RIO HURTADO", "RIO IBANEZ", "RIO NEGRO", "PUERTO MONTT",
            "PUERTO VARAS", "PUERTO OCTAY", "LONGAVI", "CAUQUENES", "CHANCO", "LICANTEN", "HUALANE", "SAN FERNANDO",
            "SAN VICENTE", "SANTA CRUZ", "SANTO DOMINGO", "SAN ANTONIO", "SAN CARLOS", "SAN NICOLAS", "SAN FABIAN",
            "SAN IGNACIO", "SAN ROSENDO", "SAN CLEMENTE", "SAN JAVIER", "SAN RAFAEL", "SANTA BARBARA", "SANTA JUANA",
            "SANTA MARIA", "SAN ESTEBAN", "SAN FELIPE", "SAN MIGUEL", "SAN JOAQUIN", "SAN BERNARDO", "LAS CABRAS",
            "EL QUISCO", "EL TABO", "LA ESTRELLA", "LOS ANDES", "LOS LAGOS", "LOS VILOS", "LOS SAUCES", "LOS ALAMOS",
            "LOS MUERMOS", "QUILICURA", "HUECHURABA", "CONCHALI", "RENCA", "PUDAHUEL", "CERRILLOS", "CERRO NAVIA",
            "LO PRADO", "LO BARNECHEA", "LAS CONDES", "NUNOA", "PENALOLEN", "LA CISTERNA", "PEDRO AGUIRRE CERDA", "PADRE HURTADO",
            "PENAFLOR", "TALAGANTE", "ISLA DE MAIPO", "MELIPILLA", "LAMPA", "CALERA DE TANGO", "CHILLAN", "CHILLAN VIEJO",
            "ARICA", "IQUIQUE", "ALTO HOSPICIO", "ANTOFAGASTA", "CALAMA", "COPIAPO", "LA SERENA", "COQUIMBO", "OVALLE",
            "VINA DEL MAR", "QUILPUE", "VILLA ALEMANA", "RANCAGUA", "CURICO", "VALDIVIA", "OSORNO", "CASTRO", "ANCUD",
            "COIHAIQUE", "PUNTA ARENAS", "TALCAHUANO", "HUALPEN", "SAN PEDRO DE LA PAZ", "CORONEL", "TOME", "QUILLOTA",
            "LIMACHE", "OLMUE", "CONCON", "QUINTERO", "PUCHUNCAVI", "CASABLANCA", "CARTAGENA", "ALGARROBO"}
# En realidad casi todo nombre puede aparecer como dirección ("calle Maipú", "Av. Providencia") o tribunal
# ("C.A. de Concepción"). Por eso SIEMPRE se exige patrón explícito; AMBIGUAS solo documenta el riesgo.
_NOMBRES = sorted(COMUNAS, key=len, reverse=True)
_ALT = "|".join(re.escape(n) for n in _NOMBRES)
PATRONES = [
    ("municipalidad_de", re.compile(rf"\b(?:I |ILUSTRE )?MUNICIPALIDAD (?:DE |DEL )?({_ALT})\b")),
    ("mun_abrev", re.compile(rf"\bI ?MUNIC(?:IPALIDAD)? (?:DE )?({_ALT})\b")),
    ("muni_de", re.compile(rf"\bMUNI (?:DE )?({_ALT})\b")),
    ("dom_de", re.compile(rf"\b(?:DOM|DIRECCION DE OBRAS(?: MUNICIPALES)?|DIRECTOR(?:A)? DE OBRAS(?: MUNICIPALES)?) (?:DE |DEL )?(?:LA MUNICIPALIDAD DE |LA I MUNICIPALIDAD DE )?({_ALT})\b")),
    ("alcalde_de", re.compile(rf"\bALCALDE(?:SA)? (?:DE |DEL )?(?:LA )?(?:MUNICIPALIDAD DE )?({_ALT})\b")),
    ("comuna_de", re.compile(rf"\bCOMUNA (?:DE |DEL )?({_ALT})\b")),
    ("plan_regulador_de", re.compile(rf"\bPLAN REGULADOR COMUNAL (?:DE |DEL )?({_ALT})\b")),
    ("concejo_de", re.compile(rf"\bCONCEJO MUNICIPAL (?:DE |DEL )?({_ALT})\b")),
]
# "SANTIAGO" seguido de estas palabras no es la comuna
NO_SANTIAGO = re.compile(r"^SANTIAGO (?:REGION|METROPOLITANA)")


def geolocalizar(campos: list[tuple[str, str]]) -> tuple[str | None, str | None, str | None]:
    """campos: [(nombre_campo, texto)] en orden de prioridad. Devuelve (cut, comuna, metodo)."""
    for campo, txt in campos:
        t = norm(txt)
        if not t:
            continue
        votos = Counter()
        primero = {}
        for met, rx in PATRONES:
            for m in rx.finditer(t):
                nom = m.group(1)
                resto = t[m.start(1):m.start(1) + 30]
                if nom == "SANTIAGO" and NO_SANTIAGO.match(resto):
                    continue
                votos[nom] += 1
                primero.setdefault(nom, (m.start(), met))
        if votos:
            nom = max(votos, key=lambda n: (votos[n], -primero[n][0]))
            cut, com = COMUNAS[nom]
            return cut, com, f"{primero[nom][1]}@{campo}"
    return None, None, None


# ---------- temas ----------
TEMAS = [
    ("integracion", r"INTEGRACION SOCIAL|DS 19|SUBSIDIO|VIVIENDA SOCIAL|DS 49"),
    ("aportes_mitigacion", r"APORTES? AL ESPACIO PUBLICO|MITIGACION|IMIV|IMPACTO VIAL|LEY 20958|CESION"),
    ("luminica", r"LUMINIC|ALUMBRADO|OBSERVATORIO|DS 1 2022|DS 43"),
    ("patrimonio", r"ZONA TIPICA|MONUMENTO|PATRIMONI|INMUEBLE DE CONSERVACION|CONSEJO DE MONUMENTOS|ZONA DE CONSERVACION"),
    ("envolvente", r"AGRUPAMIENTO|CONJUNTO ARMONICO|RASANTE|ALTURA|DENSIDAD|CONSTRUCTIBILIDAD|DISTANCIAMIENTO|EDIFICIO|TORRE|ENVOLVENTE|SOMBRA|ASOLEAMIENTO"),
    ("plan_regulador", r"PLAN REGULADOR|PRC|PLAN SECCIONAL|ZONIFICACION|USO DE SUELO|LIMITE URBANO|ARTICULO 55|ART 55|POSTERGACION"),
    ("ambiental", r"CALIFICACION AMBIENTAL|EVALUACION AMBIENTAL|\bSEA\b|SEIA|IMPACTO AMBIENTAL|\bRCA\b|HUMEDAL|MEDIO AMBIENTE"),
    ("permiso", r"PERMISO DE EDIFICACION|PERMISO DE OBRA|RECEPCION DEFINITIVA|ANTEPROYECTO|DIRECCION DE OBRAS|DIRECTOR DE OBRAS|\bDOM\b|INVALIDACION|PARALIZACION|DEMOLICION|PERMISO"),
]
TEMAS_RX = [(n, re.compile(p)) for n, p in TEMAS]


def temas_de(txt: str) -> list[str]:
    t = norm(txt)
    out = [n for n, rx in TEMAS_RX if rx.search(t)]
    return out or ["otro"]


RELEVANTE_PJ = re.compile(r"MUNICIPALIDAD|MUNICIPIO|DIRECTOR(?:A)? DE OBRAS|DIRECCION DE OBRAS|\bDOM\b|INMOBILIARI|INMOB\b|CONSTRUCTORA|"
                          r"SEREMI|VIVIENDA|SERVIU|\bSEA\b|EVALUACION AMBIENTAL|MONUMENTOS|PERMISO DE EDIFICACION|PLAN REGULADOR|"
                          r"ZONA TIPICA|LUMINIC|URBANISMO|EDIFICACION")

# Contraloría: el dictamen debe tocar urbanismo (texto o fuentes legales LGUC = DFL 458, OGUC = DTO 47/92 vivie)
RELEVANTE_CGR = re.compile(r"URBANISMO|EDIFICAC|PERMISO DE OBRA|PLAN REGULADOR|PLAN SECCIONAL|ZONIFICACION|USO DE SUELO|"
                           r"OBRAS MUNICIPALES|RECEPCION DEFINITIVA|ANTEPROYECTO|ZONA TIPICA|MONUMENTO|LUMINIC|AGRUPAMIENTO|"
                           r"CONJUNTO ARMONICO|RASANTE|CONSTRUCTIBILIDAD|LOTEO|SUBDIVISION|LIMITE URBANO|IMPACTO VIAL|IMIV|"
                           r"ESPACIO PUBLICO|INTEGRACION SOCIAL|DFL 458|DTO 47 92|LEY 20958|INMOBILIARI")


def main():
    sin_red = "--sin-red" in sys.argv
    if sin_red:
        global PRESUPUESTO
        PRESUPUESTO = 0
    regs: dict[str, dict] = {}

    print("Contraloría", file=sys.stderr)
    desc_cgr = 0
    for q, mp in Q_CGR:
        for r in buscar(EP_CGR, q, mp):
            rid = r["id"]
            if rid in regs:
                regs[rid]["queries"].append(q)
                continue
            texto = " ".join([r.get("subject") or "", " ".join(r.get("descriptors") or []), r.get("recipients") or ""])
            if not RELEVANTE_CGR.search(norm(texto + " " + (r.get("legal_sources") or ""))):
                desc_cgr += 1
                continue
            cut, com, met = geolocalizar([("recipients", r.get("recipients") or ""), ("subject", r.get("subject") or "")])
            regs[rid] = {
                "fuente": "contraloria", "id": rid, "fecha": r.get("issued_date"), "titulo": r.get("subject"),
                "origen": r.get("origin"), "destinatario": r.get("recipients"), "resultado": None,
                "temas": temas_de(texto + " " + q), "cut": cut, "comuna": com, "geo_metodo": met,
                "url": r.get("official_url"), "pdf": r.get("source_document_url"), "relevante": r.get("relevant"),
                "queries": [q],
            }

    print(f"Contraloría descartados por ruido: {desc_cgr}", file=sys.stderr)
    print("PJUD", file=sys.stderr)
    descartados = 0
    for ep, fuente in ((EP_CA, "pjud_ca"), (EP_CS, "pjud_cs")):
        for q, mp in Q_PJ:
            for r in buscar(ep, q, mp):
                rid = f"{fuente}:{r['id']}"
                if rid in regs:
                    regs[rid]["queries"].append(q)
                    continue
                desc = " ".join(r.get("descriptors") or []) + " " + " ".join(map(str, r.get("matters") or []))
                exc = r.get("excerpt") or ""
                texto = " ".join([r.get("case_title") or "", desc, exc])
                if not RELEVANTE_PJ.search(norm(texto)) and not (q == "Andes Iron" and re.search(r"DOMINGA|ANDES IRON", norm(texto))):
                    descartados += 1
                    continue
                cut, com, met = geolocalizar([("case_title", r.get("case_title") or ""), ("excerpt", exc)])
                if q == "Andes Iron" and not cut and re.search(r"DOMINGA|ANDES IRON", norm(texto)):  # proyecto minero-portuario Dominga, emplazado en La Higuera
                    cut, com = COMUNAS["LA HIGUERA"]
                    met = "proyecto_dominga@query"
                regs[rid] = {
                    "fuente": fuente, "id": str(r["id"]), "fecha": r.get("ruling_date"), "titulo": r.get("case_title"),
                    "tribunal": r.get("court"), "recurso": r.get("appeal_type"), "resultado": r.get("outcome"),
                    "temas": temas_de(desc + " " + exc[:3000] + " " + q), "descriptores": (r.get("descriptors") or [])[:12],
                    "cut": cut, "comuna": com, "geo_metodo": met,
                    "url": r.get("document_url") or None, "ref": f"Rol {r.get('case_number')} {r.get('court')}",
                    "extracto": re.sub(r"\s+", " ", exc)[:400], "queries": [q],
                }
    print(f"PJUD descartados por ruido: {descartados}", file=sys.stderr)

    geo = sorted([x for x in regs.values() if x["cut"]], key=lambda x: x["fecha"] or "", reverse=True)
    nogeo = sorted([x for x in regs.values() if not x["cut"]], key=lambda x: x["fecha"] or "", reverse=True)
    # los 5 más recientes de cada comuna van siempre (conflicto_comunas.json los referencia); luego el resto por fecha
    por_cut = defaultdict(list)
    for x in geo:
        por_cut[x["cut"]].append(x)
    obligados = {id(x) for xs in por_cut.values() for x in xs[:5]}
    sel = [x for x in geo if id(x) in obligados]
    sel += [x for x in geo + nogeo if id(x) not in obligados][: max(0, 1500 - len(sel))]
    sel = sorted([x for x in sel if x["cut"]], key=lambda x: x["fecha"] or "", reverse=True) + \
        sorted([x for x in sel if not x["cut"]], key=lambda x: x["fecha"] or "", reverse=True)

    OUT.mkdir(parents=True, exist_ok=True)
    (OUT / "precedentes.json").write_text(json.dumps(sel, ensure_ascii=False, indent=0))

    com = defaultdict(lambda: {"comuna": None, "n_dictamenes": 0, "n_fallos": 0, "temas": Counter(), "_items": []})
    for x in geo:
        c = com[x["cut"]]
        c["comuna"] = x["comuna"]
        c["n_dictamenes" if x["fuente"] == "contraloria" else "n_fallos"] += 1
        c["temas"].update(x["temas"])
        c["_items"].append(x)
    salida = {}
    for cut, c in sorted(com.items()):
        items = sorted(c.pop("_items"), key=lambda x: x["fecha"] or "", reverse=True)
        salida[cut] = {**c, "temas": dict(c["temas"].most_common()), "top": [x["id"] for x in items[:5]]}
    (OUT / "conflicto_comunas.json").write_text(json.dumps(salida, ensure_ascii=False, indent=1))

    # resumen
    print(f"precedentes.json: {len(sel)} registros ({sum(1 for x in sel if x['cut'])} geolocalizados)")
    print(f"\nregistros totales={len(regs)} guardados={len(sel)} geolocalizados={len(geo)} comunas={len(salida)}")
    print("por fuente:", Counter(x["fuente"] for x in regs.values()))
    print("geo por fuente:", Counter(x["fuente"] for x in geo))
    print("métodos:", Counter((x["geo_metodo"] or "").split("@")[0] for x in geo).most_common())
    print("temas:", Counter(t for x in regs.values() for t in x["temas"]).most_common())
    top = sorted(salida.items(), key=lambda kv: -(kv[1]["n_dictamenes"] + kv[1]["n_fallos"]))[:15]
    for cut, c in top:
        print(f"  {cut} {c['comuna']:<22} dict={c['n_dictamenes']:<3} fallos={c['n_fallos']:<3} {list(c['temas'].items())[:4]}")
    print(f"créditos gastados por este script: {gasto_script()} (módulo total {gastado()})")


if __name__ == "__main__":
    main()
