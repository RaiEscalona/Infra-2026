#!/usr/bin/env bash
# Descarga calles principales + rieles Overture de Chile por bbox regional (más rápido que un bbox país que arrastra Argentina/Bolivia),
# 3 regiones en paralelo. Bboxes derivados de limites_comunas.parquet (R05 sin islas; R12/R14/R15/R16 aproximados).
cd "$(dirname "$0")/../.."
cat > /dev/stdout <<'R' | xargs -P 2 -L 1 bash -c 'timeout 1800 uv run -q --with duckdb python scripts/base/02_overture_transport.py "r$0" "$1" "$2" "$3" "$4" 1 > data/base/raw/log_seg_r$0.txt 2>&1; echo "r$0 $?"'
15 -70.45 -19.30 -68.95 -17.45
01 -70.29 -21.63 -68.40 -18.94
02 -70.74 -26.06 -67.00 -20.93
03 -71.59 -29.54 -68.26 -25.29
04 -71.72 -32.28 -69.81 -29.04
05 -72.00 -33.96 -69.99 -32.00
06 -72.06 -35.01 -70.01 -33.85
07 -72.79 -36.54 -70.31 -34.68
16 -72.95 -37.20 -71.00 -36.00
08 -73.96 -38.49 -70.98 -36.44
09 -73.52 -39.64 -70.83 -37.58
14 -73.80 -40.80 -71.50 -39.20
10 -74.84 -44.07 -71.58 -40.24
11 -75.68 -49.16 -71.09 -43.64
12 -75.70 -56.00 -66.40 -48.50
13 -71.72 -34.29 -69.77 -32.92
R
