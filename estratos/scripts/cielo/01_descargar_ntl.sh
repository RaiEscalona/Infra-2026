#!/usr/bin/env bash
# Descarga Harmonized Global NTL (Li, Zhou et al. 2020, figshare 9828827) 2014-2024 (simVIIRS, DN 0-63, 30")
set -euo pipefail
OUT="$HOME/proyectos/infra-futuro/data/cielo/raw/ntl_harmonized"; mkdir -p "$OUT"
timeout 30 curl -sS "https://api.figshare.com/v2/articles/9828827/files?page_size=100" > "$OUT/figshare_files.json"
python3 -c 'import json,sys;[print(f["name"],f["download_url"]) for f in json.load(open(sys.argv[1])) if "simVIIRS" in f["name"] and f["name"].startswith("Harmonized")]' "$OUT/figshare_files.json" |
while read -r name url; do
  [ -s "$OUT/$name" ] && continue
  timeout 300 curl -sSL --retry 2 -o "$OUT/$name.part" "$url" && mv "$OUT/$name.part" "$OUT/$name"
  sleep 1
done
ls -la "$OUT"
