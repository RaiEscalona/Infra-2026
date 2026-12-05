#!/usr/bin/env bash
# Baja del release "datos" los archivos listados en grandes.txt a su ruta (los nombres del release usan __ en vez de /).
set -euo pipefail
cd "$(dirname "$0")/.."
while read -r f; do [ -z "$f" ] && continue; [ -f "$f" ] && continue; mkdir -p "$(dirname "$f")"
  timeout 600 gh release download datos -R RaiEscalona/Infra-2026 -p "${f//\//__}" -O "$f"; done < grandes.txt
