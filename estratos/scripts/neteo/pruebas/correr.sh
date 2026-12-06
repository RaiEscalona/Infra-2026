#!/usr/bin/env bash
# Empaqueta las pruebas del motor con el esbuild del visor y las corre en Node. Uso: bash scripts/neteo/pruebas/correr.sh
set -euo pipefail
RAIZ="$(cd "$(dirname "$0")/../../.." && pwd)"
OUT="${HOME}/.cache/claude-tmp/neteo-motor"; mkdir -p "$OUT"
"$RAIZ/visor/node_modules/.bin/esbuild" "$RAIZ/scripts/neteo/pruebas/pruebas_motor.ts" --bundle --platform=node --format=esm --outfile="$OUT/pruebas_motor.mjs" --log-level=warning
NETEO_RAIZ="$RAIZ" timeout 300 node "$OUT/pruebas_motor.mjs" "$RAIZ"
# MV · diversidad del plan de edificio en 6 tipologías (escenas en scripts/neteo/pruebas/edificios_mv/)
"$RAIZ/visor/node_modules/.bin/esbuild" "$RAIZ/scripts/neteo/pruebas/pruebas_diversidad.ts" --bundle --platform=node --format=esm --outfile="$OUT/pruebas_diversidad.mjs" --log-level=warning
NETEO_RAIZ="$RAIZ" timeout 300 node "$OUT/pruebas_diversidad.mjs" "$RAIZ"
