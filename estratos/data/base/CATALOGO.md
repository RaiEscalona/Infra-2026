# Catálogo — data/base (geometría base del visor 3D)

Actualizado: 2026-12-05. CRS: EPSG:4326 (las capas INE vienen en SIRGAS 2000 / EPSG:4674, que coincide con WGS84 a nivel sub-métrico y se usan sin transformar).
Scripts: `scripts/base/` (ver orden de ejecución al final). Crudos en `data/base/raw/` (no versionados).

## Capas procesadas

| Dataset | Fuente + URL | Licencia | Cobertura | Fecha | Formato / archivo | Filas | Campos clave | Para qué sirve en el track |
|---|---|---|---|---|---|---|---|---|
| Edificios con altura | Overture Maps, tema buildings, release 2026-11-18.0 (`s3://overturemaps-us-west-2/release/2026-11-18.0/theme=buildings/type=building/`), que fusiona OSM, Microsoft ML y Google Open Buildings | ODbL (OSM) / CDLA-Permissive 2.0 (Microsoft, Google) | Gran Santiago (-70.85,-33.65,-70.45,-33.30), Gran Valparaíso (-71.75,-33.15,-71.35,-32.90) y Gran Concepción (-73.25,-37.00,-72.85,-36.70); Chile completo en `edificios_chile.parquet` (16 bbox regionales recortados con las comunas) | release 2026-11-18 | `edificios_{santiago,valparaiso,concepcion,chile}.parquet` (GeoParquet) · web: `web/buildings.pmtiles` (3 ciudades, 118 MB) y `web/buildings_chile.pmtiles` (país, 663 MB, z13–16; sin Punta Arenas ni el resto de R12) | Santiago 1 288 362 · Valparaíso 383 162 · Concepción 280 414 · Chile 10 306 390 | `id`, `height`, `height_src`, `min_height`, `num_floors`, `class`, `roof_shape`, `sources_ds`, `ghsl_h`, `manzent`, `cut` | Volumen 3D de la ciudad, densidad construida, sombras, impacto de un proyecto en su entorno |
| Altura GHSL Built-H | JRC GHSL `GHS_BUILT_H_ANBH_E2018_GLOBE_R2023A_4326_3ss` (https://jeodpp.jrc.ec.europa.eu/ftp/jrc-opendata/GHSL/GHS_BUILT_H_GLOBE_R2023A/) tiles R11–R15 C11, R11–R12 C12 | CC BY 4.0 | Chile continental | 2018 | `raw/ghsl/*.zip` (GeoTIFF 3″ ≈ 90 m) | — | altura neta media construida por celda | Respaldo de altura para edificios sin dato |
| Manzanas Censo 2024 | INE, Cartografía Censo 2024 GeoParquet (https://storage.googleapis.com/bktdescargascenso2024/Cartografia/GEOPARQUET/) | Datos abiertos INE (cita requerida) | Regiones 13 (RM), 05 (Valparaíso), 08 (Biobío) | Censo 2024 (publ. 2025-12) | `manzanas_censo2024.parquet` · web: capa `manzanas` en `web/limites.pmtiles` | 114 557 | `manzent_str` (código de manzana, 14 dígitos), `cut`, ~250 indicadores (`n_per`, `n_vp`, `n_tipo_viv_casa`, `n_tipo_viv_depto`, hacinamiento, materialidad, transporte, etc.) | Unidad fina para cruzar todo (población, vivienda, déficit) y calibrar alturas |
| Límites administrativos | INE, misma cartografía Censo 2024 (capas Regional, Provincial, Comunal, Limite_Urbano de las 16 regiones). Las 10 comunas de Aysén (R11) y la zona sin demarcar salen del respaldo BCN (`data/ambiente/raw/dpa/fcortes_comunas.geojson`) porque su capa INE llegó truncada; quedan marcadas en la columna `fuente` | Datos abiertos INE / BCN | Chile completo | Censo 2024 | `limites_regiones.parquet`, `limites_provincias.parquet`, `limites_comunas.parquet`, `limites_limite_urbano.parquet` · web: `web/limites.pmtiles` (capas `regiones`, `provincias`, `comunas` y `limite_urbano` en z3–12, `manzanas` en z11–14; 46 MB) | 17 (16 + zona sin demarcar) / 56 / 346 / 532 | `cod_region` (2), `cod_provincia` (3), `cut` (5, string con cero) | Selección de zonas, agregaciones por comuna, clave común con las demás categorías |
| Calles y rieles | Overture Maps, tema transportation, `type=segment`, release 2026-11-18.0 (derivado de OSM) | ODbL | Chile completo: clases principales (motorway…living_street) y rieles en las 16 regiones, más todas las clases (footway, cycleway, service…) en Gran Santiago. Recortado a Chile con las comunas | release 2026-11-18 | `vialidad_chile.parquet`, `vialidad_santiago.parquet` · web: `web/roads.pmtiles` (capas `roads` y `rail`, z5–15, minzoom por clase; 113 MB) | 1 018 859 calles + 5 033 rieles (Chile) | `class`, `subclass`, `name`, `rail_flags`, `route_ref`, `route_name`, `level`, `cut` | Red vial, accesibilidad, metro y trenes, tráfico |
| Terreno (DEM) | AWS Terrain Tiles (Mapzen/Tilezen) `https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png` | Atribución múltiple (SRTM, GMTED, ETOPO1, etc.; ver https://github.com/tilezen/joerd/blob/master/docs/attribution.md) | Global; verificado en Santiago (z12 1244/2453 ⇒ 555–673 m) | — | raster-dem en línea (no se descarga) | — | encoding terrarium: `h = R*256 + G + B/256 - 32768` | Relieve 3D en MapLibre (`raster-dem`, `encoding: "terrarium"`, z0–15) |

## Alturas: cómo se obtuvo `height` (columna `height_src`)

Jerarquía aplicada en `scripts/base/03_buildings_heights.py`:

1. `overture`: altura medida de Overture (en Chile, casi solo el tag `height` de OSM).
2. `pisos`: `num_floors` de Overture (tag `building:levels` de OSM) × 3,0 m, más 0,5 m si el techo es plano o 1,5 m si no.
3. `censo_deptos`: manzanas con 20 o más departamentos según el Censo 2024. Pisos estimados = (n_deptos × 65 m²) / huella total de los edificios grandes (250 m² o más) sin altura medida de la manzana, con tope de 45 pisos y 2,8 m por piso. Se aplica solo si el resultado supera a GHSL.
4. `ghsl_censo`: edificio estimado por GHSL dentro de una manzana donde el censo no registra departamentos (solo casas). Se acota a 7 m (2 pisos).
5. `ghsl`: GHSL ANBH 2018 muestreado en el centroide del edificio, entre 3 y 60 m.
6. `defecto`: 3 m para garaje o galpón, 4 m para casa y 6 m para el resto (solo si no hay pixel GHSL).

Validación en Santiago con los 23 246 edificios que tienen altura real: la mediana real es 6,5 m y la de GHSL 9,6 m, así que GHSL sobreestima las casas. En los edificios reales de 30 m o más, la mediana real es 45 m y GHSL da 21,7 m, así que GHSL aplana las torres. Esto justifica las correcciones con el censo (pasos 3 y 4).

### Reparto de `height_src` (% de edificios)

| Extracto | overture (medida) | pisos (OSM) | censo_deptos | ghsl_censo | ghsl | defecto |
|---|---|---|---|---|---|---|
| Gran Santiago | 0,2 | 1,6 | 0,7 | 23,1 | 73,6 | 0,8 |
| Gran Valparaíso | 0,1 | 4,0 | 0,5 | 48,3 | 45,0 | 2,0 |
| Gran Concepción | 0,3 | 0,5 | 0,5 | 31,5 | 65,1 | 2,1 |
| Chile (10,3 M) | 0,05 | 0,6 | 0,1 | 7,4 | 83,9 | 7,9 |

Solo una fracción mínima tiene altura real: 1,8 % en Santiago si se suman overture y pisos. El resto es estimado. Fuera de las regiones 05, 08 y 13 no se calibró con manzanas del censo, porque solo se bajaron esas tres. Bajar las manzanas de las demás regiones extiende las correcciones `ghsl_censo` y `censo_deptos` a todo el país.

Cobertura parcial: R12 (Magallanes, 423 mil edificios) y R13 completa (3,0 M) ya están descargados en `raw/` pero terminaron después de la unión. R14 (Los Ríos) quedó sin bajar y hoy solo aparece por los bbox vecinos (~180 mil edificios). Para completar: `07` solo con la línea 14, después `09_chile_merge.py`, `03 chile` y `05_tiles.sh buildings chile _chile` (unos 15 min).

## Fuentes de altura evaluadas y descartadas (por tiempo o acceso)

- **Google Open Buildings 2.5D Temporal** (altura por pixel de 4 m, 2016–2023): solo se puede consultar en Earth Engine (`GOOGLE/Research/open-buildings-temporal/v1`) y exige cuenta y exportación. Es la mejor mejora siguiente para alturas en todo Chile.
- **Microsoft Global ML Building Footprints**: Overture ya integra sus huellas, que en Chile no traen altura.
- **SII / catastro de pisos**: no existe una capa geométrica abierta con pisos por predio. El SII publica roles y avalúos sin geometría pública descargable.
- **LiDAR IDE Chile / MINVU**: solo hay coberturas parciales, por ejemplo vuelos municipales, y no hay un servicio nacional abierto listo para usar.
- **OSM building:levels**: ya está incluido en Overture como `num_floors`, por eso se descartó el PBF de Geofabrik.

## Imagen satelital recomendada para el visor

- Sentinel-2 cloudless 2024 (EOX), 10 m: `https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless-2024_3857/default/g/{z}/{y}/{x}.jpg`. Licencia CC BY-NC-SA 4.0, con atribución "Sentinel-2 cloudless by EOX IT Services GmbH (Contains modified Copernicus Sentinel data 2024)". Verificado con HTTP 200.
- Esri World Imagery, submétrica en ciudades: `https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}`. Sus términos exigen atribución Esri y permiten un uso no comercial razonable o demostraciones. Verificado con HTTP 200.

## Orden de ejecución

```bash
cd ~/proyectos/infra-futuro
# 0) índice STAC de Overture (lista de archivos con bbox) -> data/base/raw/overture_stac_items.parquet
curl -sSfL -o data/base/raw/overture_stac_items.parquet https://stac.overturemaps.org/2026-11-18.0/collections.parquet
uv run --with duckdb python scripts/base/01_overture_buildings.py santiago -70.85 -33.65 -70.45 -33.30
uv run --with duckdb python scripts/base/02_overture_transport.py santiago -70.85 -33.65 -70.45 -33.30
# GHSL tiles a data/base/raw/ghsl/ (ver URL arriba) y Censo RXX.zip a data/base/raw/censo/RXX/
uv run --with duckdb,fsspec,aiohttp,requests python scripts/base/04_limites.py          # límites (16 regiones) + manzanas
uv run --with duckdb,rasterio,numpy,pyarrow python scripts/base/03_buildings_heights.py santiago
uv run --with duckdb python scripts/base/06_roads.py santiago
# vialidad país: scripts/base/08_vialidad_por_regiones.sh ; uv run --with duckdb python scripts/base/10_vialidad_chile.py ; uv run --with duckdb python scripts/base/06_roads.py chile ; scripts/base/05_tiles.sh roads chile
scripts/base/05_tiles.sh buildings santiago,valparaiso,concepcion ; scripts/base/05_tiles.sh roads santiago ; scripts/base/05_tiles.sh limites
# País: edificios por región (3 en paralelo) -> unión y recorte -> alturas -> tiles
scripts/base/07_chile_por_regiones.sh && uv run --with duckdb python scripts/base/09_chile_merge.py
uv run --with duckdb,rasterio,numpy,pyarrow python scripts/base/03_buildings_heights.py chile && scripts/base/05_tiles.sh buildings chile _chile
```

`overture_files.py` usa el índice STAC para leer solo los archivos de Overture que tocan el bbox: 2 de 512 para Santiago y 7 para Chile, en vez de leer los footers de cientos de archivos.
tippecanoe 2.79 viene del binario de conda-forge (`tippecanoe-2.79.0-hbd1d79c_0.conda`). La imagen Docker de respaldo está en `scripts/base/docker/Dockerfile.tippecanoe`.

Un defecto conocido quedó corregido. GHSL devuelve NaN donde no tiene dato, y en DuckDB NaN no es NULL: `greatest` y `least` lo toman como el mayor valor, así que esos edificios salían con 60 m. Ahora el NaN se pasa a NULL antes del cruce.
