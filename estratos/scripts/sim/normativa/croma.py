"""Cliente Croma con caché en disco y bitácora de créditos.

- La API key se lee de ~/proyectos/infra-futuro/.env (CROMA_API_KEY) y nunca se escribe en disco ni en logs.
- Cada respuesta se guarda en data/sim/normativa/raw/<endpoint>/<sha1(body)>.json; si existe, no se vuelve a pedir.
- Cada llamada real deja una línea en raw/_creditos.jsonl con los créditos restantes (cabecera X-RateLimit-Remaining).
- Tope duro: TOPE_CREDITOS (por defecto 4000) gastados por este módulo; si se supera, se corta.
"""
from __future__ import annotations

import hashlib
import json
import os
import sys
import time
import urllib.error
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
RAW = ROOT / "data/sim/normativa/raw"
LEDGER = RAW / "_creditos.jsonl"
BASE = "https://api.croma.run"
TOPE_CREDITOS = int(os.environ.get("TOPE_CREDITOS", "4000"))


def _key() -> str:
    for line in (ROOT / ".env").read_text().splitlines():
        if line.startswith("CROMA_API_KEY="):
            return line.split("=", 1)[1].strip().strip('"')
    raise SystemExit("falta CROMA_API_KEY en .env")


def gastado() -> int:
    """Créditos gastados por ESTE módulo: suma del costo de sus llamadas exitosas (la key se comparte con otros módulos,
    así que X-RateLimit-Remaining no sirve para atribuir gasto)."""
    if not LEDGER.exists():
        return 0
    rows = [json.loads(l) for l in LEDGER.read_text().splitlines() if l.strip()]
    return sum(int(r.get("costo_estimado", 1)) for r in rows if r.get("status") == 200 and (r.get("cache") or "").upper() != "HIT")


def call(endpoint: str, body: dict, costo_estimado: int = 1) -> dict:
    endpoint = endpoint if endpoint.startswith("/") else "/" + endpoint
    h = hashlib.sha1(json.dumps(body, sort_keys=True, ensure_ascii=False).encode()).hexdigest()[:16]
    d = RAW / endpoint.strip("/").replace("/", "__")
    f = d / f"{h}.json"
    if f.exists():
        return json.loads(f.read_text())["response"]
    if gastado() + costo_estimado > TOPE_CREDITOS:
        raise SystemExit(f"tope de créditos alcanzado ({gastado()} >= {TOPE_CREDITOS})")
    req = urllib.request.Request(
        BASE + endpoint,
        data=json.dumps(body).encode(),
        headers={"Authorization": f"Bearer {_key()}", "Content-Type": "application/json", "User-Agent": "infra-futuro-normativa/0.1"},
        method="POST",
    )
    t0 = time.time()
    try:
        with urllib.request.urlopen(req, timeout=60) as r:
            data = json.loads(r.read())
            hdr = {k.lower(): v for k, v in r.headers.items()}
            status = r.status
    except urllib.error.HTTPError as e:
        txt = e.read().decode(errors="replace")[:500]
        with LEDGER.open("a") as lg:
            lg.write(json.dumps({"t": time.strftime("%FT%T"), "endpoint": endpoint, "status": e.code, "error": txt}) + "\n")
        raise RuntimeError(f"{endpoint} HTTP {e.code}: {txt}")
    d.mkdir(parents=True, exist_ok=True)
    f.write_text(json.dumps({"endpoint": endpoint, "body": body, "fetched": time.strftime("%FT%T"), "response": data}, ensure_ascii=False))
    rem = hdr.get("x-ratelimit-remaining")
    with LEDGER.open("a") as lg:
        lg.write(json.dumps({"t": time.strftime("%FT%T"), "endpoint": endpoint, "status": status, "remaining": int(rem) if rem else None,
                             "cache": hdr.get("x-cache"), "costo_estimado": costo_estimado,
                             "ms": int((time.time() - t0) * 1000), "archivo": str(f.relative_to(ROOT))}, ensure_ascii=False) + "\n")
    return data


if __name__ == "__main__":
    ep, body = sys.argv[1], json.loads(sys.argv[2])
    print(json.dumps(call(ep, body), ensure_ascii=False, indent=1)[:4000])
    print("gastado:", gastado(), file=sys.stderr)
