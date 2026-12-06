"""Criterio 9.1 (determinismo): huella sha256 de snapshot.json, comunas.json y todas las celdas.
Uso: python3 scripts/sim/sector2050/pruebas/hash_celdas.py > a.txt ; (correr generar.py) ; python3 ... > b.txt ; diff a.txt b.txt"""
import hashlib, sys
from pathlib import Path
W = Path(__file__).resolve().parents[4] / 'data/sim/sector2050/web'
h = hashlib.sha256()
for f in [W / 'snapshot.json', W / 'comunas.json', *sorted((W / 'celdas').glob('*.json.gz'))]:
    d = f.read_bytes(); h.update(f.name.encode()); h.update(hashlib.sha256(d).digest())
import json
print(json.loads((W / 'snapshot.json').read_text())['snapshot_id'], h.hexdigest(), len(list((W / 'celdas').glob('*.json.gz'))))
