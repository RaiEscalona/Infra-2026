"""Compila reglas.yaml → data/sim/sector2050/web/{reglas,llaves}.json (doc 14 §6). Dueño: P3.

Sin red y determinista: lee solo textos ya descargados (caché de Croma de normativa y de sector2050, datos de NETEO).
Para cada regla con `fuente.buscar`, busca la frase en el texto primario citado y guarda un extracto. Si la frase no aparece,
la confianza baja a "verificar" y se avisa. Así "verificada" significa "leída en fuente primaria", no "lo dice el diseño".

  python3 scripts/sim/sector2050/compilar_reglas.py          (requiere PyYAML; si falta: uv run --with pyyaml python ...)
"""
from __future__ import annotations
import glob, hashlib, json, re, sys, time
from pathlib import Path

import yaml

ROOT = Path(__file__).resolve().parents[3]
YAML = ROOT / "scripts/sim/sector2050/reglas.yaml"
WEB = ROOT / "data/sim/sector2050/web"
NRAW = ROOT / "data/sim/normativa/raw"
SRAW = ROOT / "data/sim/sector2050/raw/croma"

EXTRACT = {  # textos consolidados de BCN extraídos con Croma por el módulo normativa (caché, 0 créditos)
    "oguc": "30a917ac6e8a1401.json", "lguc": "840f354e3b4f11e9.json", "monumentos": "bcb36cf00f5e839f.json",
}
MEDIDA_A_INTERVENCION = {  # catálogo NETEO (tramitacion_por_intervencion.json, Z15) ↔ medidas del sector 2050
    "fv": "techo_solar_fv", "techo_frio": "techo_frio_alto_albedo", "arbol_vereda": "calle_arbol_copa_grande",
    "arbol_porte_bajo": "calle_arbol_columnar", "toldo": "calle_pergola_sombra", "led_calido_fco": "calle_luz_calida_rasante",
    "zona30": "calle_superilla_pacificada",
}
MEDIDAS = {"arbol_vereda", "arbol_porte_bajo", "toldo", "fv", "techo_frio", "zona30", "asfalto_silencioso", "led_calido_fco",
           "retiro_cables_desuso", "parking_a_plaza", "*"}
EFECTOS = {"excluye", "condiciona", "permite", "tope", "penaliza", "decision", "informa"}
CONFIANZAS = {"verificada", "interpretada", "supuesto", "diseño", "verificar", "documento"}

avisos: list[str] = []
_cache: dict[str, tuple[str, str]] = {}


def _norm(s: str) -> str:
    return re.sub(r"\s+", " ", s).strip()


def texto(fuente: str) -> tuple[str, str] | None:
    """(texto, version_consultada) del texto primario citado."""
    if fuente in _cache:
        return _cache[fuente]
    out = None
    if fuente in EXTRACT:
        d = json.loads((NRAW / "global__extract__markdown__v1" / EXTRACT[fuente]).read_text())
        r = d["response"].get("data", d["response"])
        out = (r.get("markdown") or r.get("content") or "", d.get("fetched", "")[:10] + " (BCN XML vía Croma extract)")
    elif fuente.startswith("croma:") or fuente.startswith("normativa:"):
        base, nid = fuente.split(":")
        carpeta = (SRAW if base == "croma" else NRAW) / "cl__leychile__norm__v1"
        for f in sorted(glob.glob(str(carpeta / "*.json"))):
            d = json.loads(Path(f).read_text())
            n = (d["response"].get("data") or {}).get("norm")
            if n and n.get("norm_id") == nid:
                t = "\n".join(a.get("text") or "" for a in n.get("articles") or [])
                out = (t, f"{d.get('fetched', '')[:10]} (Ley Chile vía Croma; versión {n.get('current_version_date')}, {n.get('version_kind')})")
                break
    elif fuente.startswith("pdf:"):  # PDF primario bajado a data/sim/sector2050/raw/textos/<nombre>.pdf (G17, doc 17)
        f = ROOT / "data/sim/sector2050/raw/textos" / (fuente[4:] + ".pdf")
        if f.is_file():
            import subprocess
            t = subprocess.run(["pdftotext", "-q", str(f), "-"], capture_output=True, text=True, timeout=60).stdout
            out = (t, f"{time.strftime('%Y-%m-%d', time.localtime(f.stat().st_mtime))} (PDF primario, pdftotext)")
    elif fuente == "accesibilidad":
        d = json.loads((ROOT / "data/neteo/accesibilidad/reglas.json").read_text())
        out = (json.dumps(d, ensure_ascii=False), d["vigencia"]["texto_consultado"])
    elif fuente == "tramitacion":
        d = json.loads((ROOT / "data/neteo/zeb/tramitacion_por_intervencion.json").read_text())
        out = (json.dumps(d, ensure_ascii=False), f"{d['generado']} (Z15 modification_permits_cl)")
    if out:
        _cache[fuente] = out
    return out


def extracto(t: str, frase: str, n: int = 420) -> str | None:
    tn, fn = _norm(t), _norm(frase)
    i = tn.find(fn)
    if i < 0:
        return None
    a = max(0, i - 160)
    return ("…" if a else "") + tn[a:i + n] + "…"


def compilar() -> None:
    src = YAML.read_text()
    y = yaml.safe_load(src)
    vdef = y["version_consultada_defecto"]
    ids = set()
    llaves = {k["id"]: k for k in y["llaves"]}
    reglas = []
    for r in y["reglas"]:
        assert r["id"] not in ids, f"id repetido {r['id']}"; ids.add(r["id"])
        assert r["efecto"] in EFECTOS, r
        assert r["confianza"] in CONFIANZAS, r
        assert set(r["medidas"]) <= MEDIDAS, r["medidas"]
        if r["efecto"] == "condiciona":
            assert r.get("llave") in llaves or r.get("llave") == "POR_RELACION", f"{r['id']}: llave {r.get('llave')} no existe"
        f = dict(r["fuente"])
        conf = r["confianza"]
        cita = {"norma": f["norma"], "articulo": f["articulo"], "url": f.get("url") or "", "version_consultada": vdef}
        ex = None
        if f.get("texto"):
            tx = texto(f["texto"])
            if tx is None:
                avisos.append(f"{r['id']}: no hay texto local para {f['texto']}")
            else:
                cita["version_consultada"] = tx[1]
                ex = extracto(tx[0], f.get("buscar", ""))
                if ex is None:
                    avisos.append(f"{r['id']}: la frase «{f.get('buscar')}» no aparece en {f['texto']} → confianza 'verificar'")
                    if conf == "verificada":
                        conf = "verificar"
        elif conf == "verificada":
            avisos.append(f"{r['id']}: marcada verificada sin texto primario → 'verificar'"); conf = "verificar"
        reglas.append({
            "id": r["id"], "nombre": r["nombre"], "medidas": r["medidas"], "actores": r.get("actores"),
            "aplica_si": r["aplica_si"], "efecto": r["efecto"], "llave": r.get("llave"), "constantes": r.get("constantes") or {},
            "ajuste": r.get("ajuste"), "vigencia": r.get("vigencia") or {"desde": None, "hasta": None},
            "cita": cita, "extracto": ex, "fuente_texto": f.get("texto"), "confianza": conf, "verificar": conf == "verificar",
            "mensaje": r["mensaje"], "tramite": r.get("tramite"),
        })
    # trámites por medida, reutilizados de NETEO (Z15)
    tram = json.loads((ROOT / "data/neteo/zeb/tramitacion_por_intervencion.json").read_text())
    por_int = {x["intervencion"]: x for x in tram["registros"]}
    tramites = {}
    for m, i in MEDIDA_A_INTERVENCION.items():
        x = por_int.get(i)
        if not x:
            avisos.append(f"tramite: {i} no está en tramitacion_por_intervencion.json"); continue
        e = x["existente_con_recepcion"]
        tramites[m] = {"intervencion_neteo": i, "tramite": e["tramite"], "etiqueta": e["etiqueta"], "aprueba": e["aprueba"], "plazo": e["plazo"],
                       "costo": e["costo"], "base": e["z15"], "conf": e["conf"], "pasos_camino": e.get("pasos_camino", [])}
    # precedentes de Contraloría bajados para estas reglas (caché propia)
    prec = []
    for f in sorted(glob.glob(str(SRAW / "cl__contraloria-cl__dictamenes-search__v1" / "*.json"))):
        d = json.loads(Path(f).read_text())
        for x in (d["response"].get("data") or {}).get("results") or []:
            prec.append({"id": x.get("id"), "fecha": x.get("issued_date"), "materia": (x.get("subject") or "")[:300],
                         "url": x.get("official_url") or x.get("url"), "consulta": d["body"].get("query")})
    sel = {"R14": [p for p in prec if p["consulta"] == "cables en desuso retiro"][:4],
           "paccc": [p for p in prec if p["consulta"] == "plan de acción comunal de cambio climático"][:2]}
    p = y["parametros"]
    lls = []
    for k in y["llaves"]:
        lls.append({"id": k["id"], "autoridad": k["autoridad"], "plazo_meses": {"lo": k["plazo"][0], "c": k["plazo"][1], "hi": k["plazo"][2]},
                    "costo": {"lo": 0, "c": 0, "hi": 0}, "prob_clase": k["prob"],
                    "prob": None if k["prob"] == "adopcion" else {"v": p["prob"][k["prob"]], "fuente": f"doc 14 §6.4 ({k['prob']}, S)", "conf": k["conf_prob"]},
                    "municipio_puede_solo": k["solo"],
                    "mecanismo": {**k["mecanismo"], "version_consultada": vdef}, "nota": k.get("nota", "")})
    h = hashlib.sha256(src.encode()).hexdigest()[:12]
    version = f"{y['version']}+{h}"
    salida = {"version": version, "generado_por": "scripts/sim/sector2050/compilar_reglas.py", "fuente": "scripts/sim/sector2050/reglas.yaml",
              "parametros": p, "reglas": reglas, "tramites_por_medida": tramites, "precedentes": sel, "avisos": avisos,
              "brecha_declarada": "Sin ordenanzas comunales (arbolado, publicidad, ruido) ni parámetros PRC fuera de los usos: no se generan reglas que no se puedan citar."}
    WEB.mkdir(parents=True, exist_ok=True)
    (WEB / "reglas.json").write_text(json.dumps(salida, ensure_ascii=False, indent=1) + "\n")
    (WEB / "llaves.json").write_text(json.dumps({"version": version, "llaves": lls}, ensure_ascii=False, indent=1) + "\n")
    print(f"reglas.json {len(reglas)} reglas · llaves.json {len(lls)} llaves · versión {version}")
    for r in reglas:
        print(f"  {r['id']} {r['efecto']:<10} {r['confianza']:<12} extracto={'sí' if r['extracto'] else 'no'}")
    for a in avisos:
        print("  AVISO", a)


if __name__ == "__main__":
    compilar()
    sys.exit(0)
