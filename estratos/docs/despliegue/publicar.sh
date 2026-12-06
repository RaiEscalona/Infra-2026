#!/usr/bin/env bash
# Publica NETEO · Estratos en S3 + CloudFront (cuenta JAPS). NO correr sin autorización de Jean.
# Uso: BUCKET=japs-neteo-estratos-337227272524 DIST=<id> bash publicar.sh [--solo-app]
# Requisitos: aws cli v2, brotli, el build en visor-estable/ hecho con el token de ion de PRODUCCIÓN (restringido por URL).
set -euo pipefail
P="--profile japs"
RAIZ="$HOME/proyectos/infra-futuro"
APP="${APP:-$RAIZ/visor-prod}"   # build con el token de ion de producción (paso 2 del diseño)
DATA="$RAIZ/data"
: "${BUCKET:?falta BUCKET}" "${DIST:?falta DIST}"
timeout 20 aws sts get-caller-identity $P --query Account --output text | grep -qx 337227272524

# 0) Verificaciones antes de subir: el bundle no lleva la key de Google ni nada de Croma; trae el token de ion esperado.
! grep -rqaE "AIza[0-9A-Za-z_-]{35}" "$APP" || { echo "ERROR: hay una key de Google en el bundle"; exit 1; }
! grep -rqaiE "croma[^\"']{0,20}(key|token)" "$APP" || { echo "ERROR: rastro de credencial de Croma en el bundle"; exit 1; }

S3="timeout 1800 aws s3 sync $P --only-show-errors --no-progress"

# 1) App. Assets con hash y vendor versionado: inmutables. index.html y el Service Worker: siempre revalidar.
$S3 "$APP/assets" "s3://$BUCKET/assets" --cache-control "public, max-age=31536000, immutable"
$S3 "$APP/vendor" "s3://$BUCKET/vendor" --cache-control "public, max-age=31536000, immutable" --exclude "*.md"
$S3 "$APP/fallback" "s3://$BUCKET/fallback" --cache-control "public, max-age=86400, stale-while-revalidate=604800" \
  --content-type "application/json"
for f in index.html sw-teselas.js favicon.ico precarga-datos.txt; do
  case $f in *.txt) ct="text/plain; charset=utf-8";; *.html) ct="text/html; charset=utf-8";; *.js) ct="text/javascript; charset=utf-8";; *) ct="image/x-icon";; esac
  timeout 120 aws s3 cp $P --only-show-errors "$APP/$f" "s3://$BUCKET/$f" --cache-control "no-cache" --content-type "$ct"
done
# wasm con su tipo (instantiateStreaming lo exige)
timeout 300 aws s3 cp $P --recursive --only-show-errors "$APP/vendor" "s3://$BUCKET/vendor" --exclude "*" --include "*.wasm" \
  --content-type "application/wasm" --cache-control "public, max-age=31536000, immutable" --metadata-directive REPLACE

if [[ "${1:-}" != "--solo-app" ]]; then
  # 2) Datos: lista blanca (nunca raw/, ni parquet, tif o scripts). 2,6 GB, ~14.500 archivos.
  EXC=(--exclude "*/raw/*" --exclude "*.parquet" --exclude "*.tif" --exclude "*.py")  # van AL FINAL: en aws s3 el último filtro manda
  CC_DATA="public, max-age=86400, stale-while-revalidate=604800"
  for d in "$DATA"/*/web "$DATA"/sim/*/web "$DATA/neteo" "$DATA/zeb"; do
    rel="${d#$DATA/}"
    $S3 "$d" "s3://$BUCKET/data/$rel" "${EXC[@]}" --cache-control "$CC_DATA" --exclude "*.geojson" --exclude "*.gz" --exclude "*.pmtiles"
    # GeoJSON con su tipo; los > 10 MB van precomprimidos (CloudFront no comprime objetos de más de 10 MB)
    $S3 "$d" "s3://$BUCKET/data/$rel" --exclude "*" --include "*.geojson" "${EXC[@]}" --cache-control "$CC_DATA" --content-type "application/json"
    # .json.gz (celdas de sector2050): el cliente descomprime solo -> SIN Content-Encoding
    $S3 "$d" "s3://$BUCKET/data/$rel" --exclude "*" --include "*.gz" "${EXC[@]}" --cache-control "$CC_DATA" --content-type "application/octet-stream"
    # PMTiles: comprimidos por dentro (gzip por tesela); se leen con Range
    $S3 "$d" "s3://$BUCKET/data/$rel" --exclude "*" --include "*.pmtiles" "${EXC[@]}" --cache-control "$CC_DATA" --content-type "application/octet-stream"
  done
  for m in "$DATA"/*/manifest.json; do
    rel="${m#$DATA/}"
    timeout 60 aws s3 cp $P --only-show-errors "$m" "s3://$BUCKET/data/$rel" --cache-control "public, max-age=60" --content-type "application/json"
  done
  # 3D Tiles propios (R3): glb con meshopt; tileset.json corto, glb una semana
  $S3 "$DATA/render/tiles3d/santiago" "s3://$BUCKET/data/render/tiles3d/santiago" --exclude "*.json" \
    --content-type "model/gltf-binary" --cache-control "public, max-age=604800"
  $S3 "$DATA/render/tiles3d/santiago" "s3://$BUCKET/data/render/tiles3d/santiago" --exclude "*" --include "*.json" \
    --content-type "application/json" --cache-control "public, max-age=300"

  # GeoJSON > 10 MB: se reemplazan por su versión Brotli (Content-Encoding: br)
  TMP="$HOME/.cache/claude-tmp/neteo-publicar"; mkdir -p "$TMP"
  find "$DATA"/*/web "$DATA"/sim/*/web "$DATA/neteo" -not -path "*/raw/*" -type f \( -name "*.geojson" -o -name "*.json" \) -size +10M -print0 |
  while IFS= read -r -d '' f; do
    rel="${f#$DATA/}"; out="$TMP/$(echo "$rel" | tr / _).br"
    brotli -q 9 -f -o "$out" "$f"
    ct="application/json"
    timeout 300 aws s3 cp $P --only-show-errors "$out" "s3://$BUCKET/data/$rel" --content-encoding br --content-type "$ct" --cache-control "$CC_DATA"
  done
  rm -f "$TMP"/*.br && rmdir "$TMP"
fi

# 3) Invalidación: solo lo que no es inmutable (los assets con hash cambian de nombre)
timeout 60 aws cloudfront create-invalidation $P --distribution-id "$DIST" \
  --paths "/index.html" "/sw-teselas.js" "/" "/data/*/manifest.json" $( [[ "${1:-}" != "--solo-app" ]] && echo "/data/*" ) --query Invalidation.Id --output text
echo "publicado: revisa con  curl -sI https://<dominio>/ | grep -iE 'x-cache|x-amz-cf-pop|alt-svc|cache-control'"
