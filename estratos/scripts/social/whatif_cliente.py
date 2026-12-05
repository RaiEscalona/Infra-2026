"""Cliente mínimo de What If Chile para el visor: zona -> comunas (CUT) -> agentes -> corrida -> resultado por comuna.

Solo biblioteca estándar. Por defecto NO lanza la corrida (cuesta tokens): arma la muestra, filtra por
comuna y muestra cuántos agentes se consultarían. Con --correr crea la corrida, lee el flujo SSE y
escribe el agregado por comuna (JSON) listo para pintar.

    python3 scripts/social/whatif_cliente.py --api http://127.0.0.1:8787 --cut 13101 13114 \
        --propuesta "Construir un parque lineal de 3 km sobre el canal San Carlos..." [--correr] [--salida res.json]

Notas del servidor (backend/servidor del repo What If):
- No existe filtro por comuna en el servidor: se filtra por región (índice de REGIONES, norte a sur;
  Metropolitana = 6) y luego el cliente elige los índices `i` de los agentes cuyo `cod_comuna` está en
  la zona. `POST /api/corridas` acepta esos índices en `agentes`.
- La muestra es estratificada por región/comuna/zona y proporcional a la población: con 10.000 agentes
  en la RM una comuna recibe ~ (pob comuna / pob RM) * 10.000 agentes.
- Si nadie escucha el SSE por 90 s, la corrida se cancela sola (ABANDONO): hay que mantener el flujo abierto.
"""
import argparse
import json
import sys
import urllib.request
from collections import defaultdict

# Índice de región que usa el servidor (agentes.REGIONES, de norte a sur) a partir del código CUT de región.
CUT_REGION_A_INDICE = {15: 0, 1: 1, 2: 2, 3: 3, 4: 4, 5: 5, 13: 6, 6: 7, 7: 8, 16: 9, 8: 10, 9: 11, 14: 12, 10: 13, 11: 14, 12: 15}


def pedir(api, ruta, cuerpo=None, timeout=120):
    datos = json.dumps(cuerpo).encode() if cuerpo is not None else None
    req = urllib.request.Request(api + ruta, data=datos, headers={"Content-Type": "application/json"} if datos else {})
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return json.load(r)


def muestra_para(api, cuts, tamano=10000):
    regiones = sorted({CUT_REGION_A_INDICE[int(c) // 1000] for c in cuts})
    m = pedir(api, "/api/muestra", {"filtros": {"region": regiones}, "tamano": tamano})
    objetivo = {int(c) for c in cuts}
    elegidos = [a for a in m["agentes"] if a["cod_comuna"] in objetivo]
    return m, elegidos


def eventos_sse(api, corrida_id, timeout=900):
    """Itera (evento, datos) del flujo text/event-stream."""
    with urllib.request.urlopen(api + f"/api/corridas/{corrida_id}/eventos", timeout=timeout) as r:
        evento, datos = None, []
        for linea in r:
            linea = linea.decode().rstrip("\n")
            if linea.startswith("event:"):
                evento = linea[6:].strip()
            elif linea.startswith("data:"):
                datos.append(linea[5:].strip())
            elif linea == "" and evento:
                yield evento, json.loads("\n".join(datos)) if datos else None
                evento, datos = None, []


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--api", default="http://127.0.0.1:8787")
    ap.add_argument("--cut", nargs="+", required=True, help="CUT de las comunas de la zona (5 dígitos)")
    ap.add_argument("--propuesta", default="")
    ap.add_argument("--tamano", type=int, default=10000)
    ap.add_argument("--maximo", type=int, default=2000, help="tope de agentes a consultar (costo)")
    ap.add_argument("--correr", action="store_true", help="lanza la corrida (gasta tokens del motor)")
    ap.add_argument("--salida", default="")
    a = ap.parse_args()

    m, elegidos = muestra_para(a.api, a.cut, a.tamano)
    # Submuestreo parejo si hay más de los que se quiere pagar.
    if len(elegidos) > a.maximo:
        paso = len(elegidos) / a.maximo
        elegidos = [elegidos[int(k * paso)] for k in range(a.maximo)]
    por_comuna = defaultdict(int)
    for ag in elegidos:
        por_comuna[f"{ag['cod_comuna']:05d}"] += 1
    print(f"muestra {m['id']}: {len(m['agentes'])} agentes de la región; {len(elegidos)} en la zona", dict(por_comuna), file=sys.stderr)
    if not a.correr:
        return
    if not a.propuesta.strip():
        sys.exit("falta --propuesta")
    corrida = pedir(a.api, "/api/corridas", {"casos": [{"id": "visor", "texto": a.propuesta}], "muestra": m["id"],
                                              "agentes": [ag["i"] for ag in elegidos], "iteraciones": 0})
    por_indice = {ag["i"]: ag for ag in elegidos}
    notas = {}
    fin = None
    for evento, datos in eventos_sse(a.api, corrida["id"]):
        if evento == "respuestas":
            for indice, acuerdo, _frase, respuestas in datos["r"]:
                notas[indice] = respuestas  # la última entrega de un agente manda (el reparto del ancla puede reenviar)
        elif evento in ("fin", "falla"):
            fin = datos
            break
    agg = defaultdict(lambda: {"n": 0, "a_favor": 0, "en_contra": 0, "indecisos": 0, "suma": [0] * 5})
    for indice, r in notas.items():
        g = agg[f"{por_indice[indice]['cod_comuna']:05d}"]
        g["n"] += 1
        g["a_favor" if r[0] >= 5 else "en_contra" if r[0] <= 3 else "indecisos"] += 1
        g["suma"] = [s + v for s, v in zip(g["suma"], r)]
    salida = {cut: {"n": g["n"], "pct_a_favor": round(100 * g["a_favor"] / g["n"], 1), "pct_en_contra": round(100 * g["en_contra"] / g["n"], 1),
                    "pct_indecisos": round(100 * g["indecisos"] / g["n"], 1),
                    "medias": dict(zip(["apoyo", "justicia", "confianza", "efectividad", "influencia"], [round(s / g["n"], 2) for s in g["suma"]]))}
              for cut, g in agg.items()}
    texto = json.dumps({"corrida": corrida["id"], "metricas": (fin or {}).get("metricas"), "comunas": salida}, ensure_ascii=False, indent=1)
    if a.salida:
        open(a.salida, "w").write(texto)
    print(texto)


if __name__ == "__main__":
    main()
