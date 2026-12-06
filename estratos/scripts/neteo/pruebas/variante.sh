#!/usr/bin/env bash
# Uso: bash scripts/neteo/pruebas/variante.sh <id-escena> <variante> [iter] [semilla]  → data/neteo/escenas/<id>/resultado_<variante>.json
set -euo pipefail
RAIZ="$(cd "$(dirname "$0")/../../.." && pwd)"
OUT="${HOME}/.cache/claude-tmp/neteo-motor"; mkdir -p "$OUT"
"$RAIZ/visor/node_modules/.bin/esbuild" "$RAIZ/scripts/neteo/pruebas/precalcular_variante.ts" --bundle --platform=node --format=esm --outfile="$OUT/variante.mjs" --log-level=warning
NETEO_RAIZ="$RAIZ" timeout 300 node "$OUT/variante.mjs" "$RAIZ" "$@"
