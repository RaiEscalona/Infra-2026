#!/usr/bin/env bash
# Descarga Censo 2024 (INE): bases agregadas por manzana y zona/localidad (con reanudación).
# La cartografía (GeoParquet por región) la baja la categoría base en data/base/raw/censo; aquí no se duplica.
set -u
B="https://storage.googleapis.com/bktdescargascenso2024"
D="$(cd "$(dirname "$0")/../.." && pwd)/data/social/raw/censo2024"; mkdir -p "$D"; cd "$D"
get(){ # reanuda hasta completar el tamaño publicado
  local esperado; esperado=$(timeout 30 curl -sI "$B/$1" | awk 'tolower($1)=="content-length:"{print $2+0}')
  for i in 1 2 3 4 5 6; do
    [ -f "$2" ] && [ "$(stat -c%s "$2")" = "$esperado" ] && { echo "ok $2"; return 0; }
    timeout 900 curl -sfL -C - -A "Mozilla/5.0 (infra-futuro)" "$B/$1" -o "$2"
  done; echo "FALLO $2"; }
get "Datos_agregados/Base_zona_localidad_CPV24.zip" Base_zona_localidad_CPV24.zip
get "Datos_agregados/Base_manzana_entidad_CPV24.zip" Base_manzana_entidad_CPV24.zip
get "Datos_agregados/diccionario_variables_glosas_censo2024.xlsx" diccionario_variables_glosas_censo2024.xlsx
