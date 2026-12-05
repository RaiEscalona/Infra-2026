#!/usr/bin/env bash
# Levanta una COPIA del backend de What If Chile para el módulo asamblea, sin escribir en el repo original
# (~/japs/venture-what-if/what-if-chile es solo lectura). La copia vive en data/sim/asamblea/raw/whatif_backend
# (raw/ no lo sirve el visor) y su caché de respuestas queda ahí: repetir una propuesta con los mismos agentes es gratis.
#   PUERTO (8701 por defecto), MOTOR (claude|api|local; vacío = el mejor disponible), DURACION (s, 1500 por defecto)
# Uso: scripts/sim/asamblea/levantar_whatif.sh   → luego el visor con WHATIF_BACKEND=http://127.0.0.1:8701
set -euo pipefail
ORIG=~/japs/venture-what-if/what-if-chile/backend
RAIZ=$(cd "$(dirname "$0")/../../.." && pwd)
COPIA="$RAIZ/data/sim/asamblea/raw/whatif_backend"
mkdir -p "$COPIA/data/cache" "$COPIA/data/historial" "$COPIA/data/uso"
rsync -a --delete "$ORIG/servidor/" "$COPIA/servidor/"
rsync -a --delete "$ORIG/scripts/" "$COPIA/scripts/"
rsync -a --delete "$ORIG/contexto/" "$COPIA/contexto/"
cp "$ORIG/pyproject.toml" "$ORIG/uv.lock" "$COPIA/"
[ -e "$COPIA/data/agentes" ] || ln -s "$ORIG/data/agentes" "$COPIA/data/agentes"
[ -e "$COPIA/data/pruebas" ] || ln -s "$ORIG/data/pruebas" "$COPIA/data/pruebas"
cd "$COPIA"
export PUERTO=${PUERTO:-8701} LOTE=${LOTE:-20} CONCURRENCIA=${CONCURRENCIA:-8} WATIS_USO_DB="$COPIA/data/uso/visitas.sqlite3"
export UV_PROJECT_ENVIRONMENT="$COPIA/.venv"
exec timeout "${DURACION:-1500}" uv run python -m servidor
