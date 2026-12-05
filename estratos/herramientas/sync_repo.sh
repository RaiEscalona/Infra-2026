#!/usr/bin/env bash
# Copia al repo del equipo (Infra-2026/estratos/) solo lo terminado. Uso: sync_repo.sh <parte>...
# partes: docs, data:<cat>, sim:<id>, visor, scripts
set -euo pipefail
SRC=~/proyectos/infra-futuro
DST=~/proyectos/Infra-2026/estratos
LIM=50M   # archivos mayores van como asset de release (lista en grandes.txt)
mkdir -p "$DST"
RS=(rsync -a --prune-empty-dirs --exclude raw/ --exclude node_modules/ --exclude .env --exclude '*.env' --exclude __pycache__/ --exclude .venv/ --exclude dist/ --max-size=$LIM)
grandes() { find "$1" -path '*/raw' -prune -o -type f -size +$LIM -print | sed "s#^$SRC/##" >> "$DST/grandes.txt"; sort -u -o "$DST/grandes.txt" "$DST/grandes.txt"; }
for p in "$@"; do
  case "$p" in
    docs) mkdir -p "$DST/docs"; cp $SRC/{BRIEF,ESTRATOS,REGLAS_MODULOS}.md "$DST/docs/"; "${RS[@]}" $SRC/ideas $SRC/investigacion "$DST/docs/";;
    data:*) c=${p#data:}; mkdir -p "$DST/data"; "${RS[@]}" "$SRC/data/$c" "$DST/data/"; grandes "$SRC/data/$c";;
    sim:*) i=${p#sim:}; mkdir -p "$DST/visor/src/sim" "$DST/data/sim" "$DST/scripts/sim"
       "${RS[@]}" "$SRC/visor/src/sim/$i" "$DST/visor/src/sim/"
       [ -d "$SRC/data/sim/$i" ] && { "${RS[@]}" "$SRC/data/sim/$i" "$DST/data/sim/"; grandes "$SRC/data/sim/$i"; }
       [ -d "$SRC/scripts/sim/$i" ] && "${RS[@]}" "$SRC/scripts/sim/$i" "$DST/scripts/sim/";;
    visor) "${RS[@]}" --exclude 'src/sim/*/' --exclude capturas/ --exclude public/data "$SRC/visor" "$DST/"
       mkdir -p "$DST/visor/capturas"; ls -t $SRC/visor/capturas/*.png 2>/dev/null | head -20 | xargs -r cp -t "$DST/visor/capturas/";;
    scripts) "${RS[@]}" --exclude 'sim/' "$SRC/scripts" "$SRC/herramientas" "$DST/";;
    *) echo "parte desconocida: $p"; exit 1;;
  esac
done
# fuera de web/, lo mayor a 10 MB va a release (se registra en grandes.txt y se quita de la copia del repo)
find "$DST" -path "$DST/.git" -prune -o -type f -size +10M -not -path '*/web/*' -not -path '*/capturas/*' -print | while read -r f; do
  echo "${f#$DST/}" >> "$DST/grandes.txt"; rm -f -- "$f"; done
[ -f "$DST/grandes.txt" ] && sort -u -o "$DST/grandes.txt" "$DST/grandes.txt"
# nunca subir secretos
if grep -rIl --exclude-dir=.git -E "croma_live_[A-Z0-9]{10,}|AIza[0-9A-Za-z_-]{30,}|sk-ant-[A-Za-z0-9_-]{20,}" "$DST"; then echo "SECRETO DETECTADO, abortando"; exit 2; fi
echo "sync ok: $*"
