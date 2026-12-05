#!/usr/bin/env bash
# NDVI completo: compuesto -> web PNG/PMTiles -> une por comuna -> cruces -> catálogo. Correr desde la raíz del proyecto.
set -e
export GDAL_HTTP_TIMEOUT=30 PYTHONUNBUFFERED=1
U="uv run -q --with geopandas,pyarrow,rasterio,pystac-client,pyproj,numpy,requests,matplotlib,pillow,scipy,pandas"
timeout 2400 $U scripts/ambiente/sat_ndvi_s2.py 2026-11-01 2026-12-04
timeout 300 $U scripts/ambiente/sat_web.py
(cd data/ambiente && timeout 300 uv run -q --with rio-pmtiles,rasterio rio pmtiles raw/sat/sat_ndvi_s2_rgba_3857.tif web/sat_ndvi_s2.pmtiles --rgba -f WEBP --zoom-levels 8..14 --resampling bilinear --name sat_ndvi_s2 --attribution "Contains modified Copernicus Sentinel data 2026")
timeout 120 $U scripts/ambiente/sat_por_comuna.py
timeout 120 $U scripts/ambiente/cruces.py
timeout 120 $U scripts/ambiente/build_catalogo.py
echo PIPELINE_OK
