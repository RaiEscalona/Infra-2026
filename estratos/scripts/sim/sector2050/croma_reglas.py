"""Corpus de las reglas del sector 2050 (§6.3) vía Croma, con caché propia y tope de créditos.

Reutiliza el cliente de normativa (scripts/sim/normativa/croma.py) apuntándolo a data/sim/sector2050/raw/croma/ y con tope de
500 créditos para ESTE módulo. La API key se lee de .env y nunca se escribe. Volver a correr cuesta 0 (todo queda en caché).

  python3 scripts/sim/sector2050/croma_reglas.py      → data/sim/sector2050/raw/croma/articulos.json
"""
from __future__ import annotations
import importlib.util, json, re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
spec = importlib.util.spec_from_file_location("croma_norm", ROOT / "scripts/sim/normativa/croma.py")
croma = importlib.util.module_from_spec(spec); spec.loader.exec_module(croma)  # type: ignore
croma.RAW = ROOT / "data/sim/sector2050/raw/croma"
croma.LEDGER = croma.RAW / "_creditos.jsonl"
croma.TOPE_CREDITOS = 500
OUT = croma.RAW / "articulos.json"

# norma → (búsqueda en norms-search, artículos que citan las reglas)
NORMAS = {
    "LEY21455": ({"type": "ley", "number": "21455", "per_page": 5}, ["12", "34"]),
    "LEY21172": ({"type": "ley", "number": "21172", "per_page": 5}, None),
    "LEY21118": ({"type": "ley", "number": "21118", "per_page": 5}, None),
    "LEY21442": ({"type": "ley", "number": "21442", "per_page": 5}, None),
    "LOCMUN": ({"type": "dfl", "number": "1", "query": "orgánica constitucional de municipalidades", "per_page": 10}, ["5", "63", "65"]),
    "TRANSITO": ({"type": "dfl", "number": "1", "query": "ley de tránsito", "per_page": 10}, ["145", "146"]),
    "DS38": ({"type": "decreto", "number": "38", "query": "ruidos generados por fuentes", "per_page": 10}, ["1", "6"]),
    "DS14_2024": ({"query": "norma de emisión de ruidos generados por fuentes", "type": "decreto", "number": "14", "per_page": 10}, None),
}


def buscar(q: dict) -> list[dict]:
    try:
        r = croma.call("/cl/leychile/norms-search/v1", q)
    except Exception as e:  # noqa: BLE001
        print("  error", e); return []
    return (r.get("data") or {}).get("results") or []


def main() -> None:
    out: dict = {"generado_con": "Croma (Ley Chile)", "normas": {}}
    for clave, (q, arts) in NORMAS.items():
        res = buscar(q)
        print(clave, [(x.get("norm_id"), x.get("norm_name"), (x.get("title") or "")[:70], x.get("publication_date")) for x in res[:6]])
        out["normas"][clave] = {"busqueda": q, "candidatos": [{k: x.get(k) for k in ("norm_id", "norm_name", "title", "publication_date", "article_count")} for x in res[:6]]}
    OUT.write_text(json.dumps(out, ensure_ascii=False, indent=1))
    print("gastado sector2050:", croma.gastado())


if __name__ == "__main__":
    main()
