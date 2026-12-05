#!/usr/bin/env bash
# Genera PMTiles con tippecanoe 2.79 (felt). Usa el binario de conda-forge extraído en ~/.cache/claude-tmp/infra-base/conda/bin
# (tippecanoe-2.79.0-hbd1d79c_0.conda; enlaza contra sqlite/zlib/libstdc++ del sistema). Respaldo: imagen docker
# infra-futuro/tippecanoe construida con docker/Dockerfile.tippecanoe (montando solo data/).
# Uso: scripts/base/05_tiles.sh <capa> [extracto] [sufijo]   capa: buildings | roads | limites
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
CAPA="$1"; SRC="${2:-santiago}"; SUF="${3:-}"   # SRC = extracto(s) separados por coma (santiago,valparaiso,concepcion | chile); SUF = sufijo del archivo web
TB="${TIPPECANOE_BIN:-$HOME/.cache/claude-tmp/infra-base/conda/bin}"
if [ -x "$TB/tippecanoe" ]; then
  run() { local c="$1"; shift; (cd "$ROOT/data/base" && timeout 3000 "$TB/$c" "$@"); }
else
  run() { timeout 3000 docker run --rm --name "tippe-base-$CAPA$SUF" -v "$ROOT/data:/data" -w /data/base infra-futuro/tippecanoe "$@"; }
fi
case "$CAPA" in
  buildings)
    # z13-16 (overzoom en el cliente sobre 16); geometría simplificada; se descartan los más pequeños en z13-14 si el tile excede el tamaño
    run tippecanoe -q -f -o "web/buildings$SUF.pmtiles" -l buildings -Z13 -z16 \
      --simplification=2 --no-tiny-polygon-reduction-at-maximum-zoom --drop-smallest-as-needed \
      --extend-zooms-if-still-dropping --maximum-tile-bytes=1500000 \
      -y height -y min_height -y class -y height_src \
      -P $(for n in ${SRC//,/ }; do echo raw/edificios_$n.geojsonl; done) ;;
  roads)
    run tippecanoe -q -f -o "web/roads$SUF.pmtiles" -Z5 -z15 --drop-densest-as-needed --coalesce-smallest-as-needed \
      --simplification=4 -y class -y subtype -y name -y rail_flags -y route_ref -y level \
      -L "{\"file\":\"raw/roads_${SRC}.geojsonl\",\"layer\":\"roads\"}" \
      -L "{\"file\":\"raw/rail_${SRC}.geojsonl\",\"layer\":\"rail\"}" ;;
  limites)
    # Límites (z3-12) y manzanas (z11-14) se teselan por separado y se unen con tile-join en un solo PMTiles.
    run tippecanoe -q -f -o raw/_limites_admin.pmtiles -Z3 -z12 --no-tile-size-limit --detect-shared-borders --simplification=4 \
      -L '{"file":"raw/regiones.geojsonl","layer":"regiones"}' \
      -L '{"file":"raw/provincias.geojsonl","layer":"provincias"}' \
      -L '{"file":"raw/comunas.geojsonl","layer":"comunas"}' \
      -L '{"file":"raw/limite_urbano.geojsonl","layer":"limite_urbano"}'
    run tippecanoe -q -f -o raw/_manzanas.pmtiles -Z11 -z14 --detect-shared-borders --simplification=2 --coalesce-densest-as-needed \
      -l manzanas -y manzent -y cut -y n_per -y n_viv -y dens_hab_ha raw/manzanas.geojsonl
    run tile-join -f --no-tile-size-limit -o "web/limites$SUF.pmtiles" raw/_limites_admin.pmtiles raw/_manzanas.pmtiles ;;
esac
ls -la "$ROOT/data/base/web/"
