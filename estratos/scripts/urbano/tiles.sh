#!/usr/bin/env bash
# PMTiles de capas urbano pesadas con tippecanoe (imagen construida desde scripts/base/docker/Dockerfile.tippecanoe).
# Uso: scripts/urbano/tiles.sh   (requiere data/urbano/web/*.geojson generados por process.py)
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
IMG="${IMG:-infra-futuro/tippecanoe-urbano}"
run() { timeout 1200 docker run --rm --name "tippe-urbano-$1" -v "$ROOT/data:/data" -w /data/urbano "$IMG" "${@:2}"; }
# Normativa RM en un solo archivo multi-capa (z8-16)
run normativa tippecanoe -f -o web/normativa_rm.pmtiles -Z8 -z16 --no-tile-size-limit --coalesce-densest-as-needed --simplification=2 \
  -L '{"file":"web/zonificacion_rm_altura.geojson","layer":"zonificacion_altura"}' \
  -L '{"file":"web/prms_uso_suelo.geojson","layer":"prms_uso_suelo"}' \
  -L '{"file":"web/normativa_ams_densidad_altura.geojson","layer":"normas_densidad_altura"}' \
  -L '{"file":"web/prc_rm_riesgo_restriccion.geojson","layer":"prc_riesgo"}' \
  -L '{"file":"web/prms_riesgo.geojson","layer":"prms_riesgo"}' \
  -L '{"file":"web/ipt_patrimonio_zch.geojson","layer":"zch"}' \
  -L '{"file":"web/cmn_monumentos_poligonos.geojson","layer":"monumentos"}'
# Permisos de edificación RM (puntos)
run permisos tippecanoe -f -o web/permisos_edificacion_rm.pmtiles -l permisos -Z8 -z15 -r1 --drop-densest-as-needed \
  web/permisos_edificacion_2010_2018_rm.geojson
if [ -f "$ROOT/data/urbano/web/densidad_viviendas_ams_2016.geojson" ]; then
  run densidad tippecanoe -f -o web/densidad_viviendas_ams_2016.pmtiles -l densidad -Z9 -z15 --coalesce-densest-as-needed --simplification=2 \
    web/densidad_viviendas_ams_2016.geojson
fi
ls -la "$ROOT/data/urbano/web/"*.pmtiles
