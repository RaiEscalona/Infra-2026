# 10 — APIs, datasets e infraestructura de datos (AccessChile)

Agente 10 · Fecha de investigación y de todas las pruebas: **2026-12-05** (salvo que se indique otra cosa) · Inventario completo: `research/data/source_registry.csv` y `.json` (61 fuentes, 53 probadas) · Scripts y evidencias: `research/scratch/10/` (`probes.jsonl` registra URL, fecha, estado y extracto de cada prueba automatizada).

Convenciones: **[P]** = lo comprobé con una consulta real en esta sesión; **[L]** = solo lo leí en una fuente (oficial o secundaria) y no lo verifiqué; "no verificado" = sin comprobación.

---

## 1. Resumen ejecutivo

Con acceso anónimo y gratuito se puede armar hoy una base nacional que combine **demanda** (población con discapacidad y personas mayores por manzana, Censo 2024), **oferta** (salud, educación, transporte, patrimonio, suelo fiscal), **riesgo** (tsunami, vías de evacuación, atropellos) e **inversión** (BIP, licitaciones OCDS, proyectos MOP con código BIP). No hace falta pagar infraestructura ni registrarse en ningún servicio.

El hallazgo más útil para la hackathon es que el INE publica la **cartografía del Censo 2024 con ~210 variables por manzana**, incluidas las seis dificultades funcionales (`n_dificultad_ver/oir/mover/cogni/cuidado/comunic`), `n_discapacidad` y `n_edad_60_mas`. Está en **GeoParquet 1.1.0 oficial** dentro de un bucket público de Google Cloud [P]. MINVU la republica además como ArcGIS FeatureServer consultable por manzana [P].

La principal brecha está en la **accesibilidad física observada** (rampas, veredas, cruces, entradas). Ninguna fuente oficial la publica a escala nacional:

- En OSM es casi inexistente: en ~4 km² del centro de Santiago hay 149 objetos con `wheelchair`, 42 `kerb` y 3 `tactile_paving` [P].
- La mejor fuente declarada es el GTFS de DTPM: `wheelchair_boarding` y `pathways` con 509 ascensores y 1.023 escaleras modelados en Metro y EFE [P]. Aun así, el 66% de las paradas tiene `wheelchair_boarding=0` (sin información).

Por eso el diseño de datos tiene que separar "desconocido" de "ausente".

Stack recomendado:

- **Hackathon:** Python + DuckDB spatial → GeoParquet → Tippecanoe → PMTiles estáticos → MapLibre GL JS + deck.gl/H3. Opcionalmente, el plan gratuito de Supabase para guardar observaciones de terreno.
- **Escala nacional:** PostgreSQL/PostGIS + Martin, un lago en GeoParquet versionado, geocodificador propio (Photon o Pelias) y enrutamiento peatonal con costos de accesibilidad.

## 2. Hallazgos principales

1. **Censo 2024 en GeoParquet oficial, país y 16 regiones [P].**
   - El bucket `https://storage.googleapis.com/bktdescargascenso2024` (listado anónimo) contiene `Cartografia/GEOPARQUET/Cartografia_censo2024_Pais.zip` (794,7 MB), versiones GPKG y GDB, `Datos_agregados/Base_manzana_entidad_CPV24.zip` (25,5 MB), XLSX por comuna y el manual de cartografía.
   - Descargué la región de Arica y Parinacota (R15, 4,8 MB) y la leí con DuckDB 1.5.6. La capa de manzanas tiene 218 columnas, metadatos `geo` 1.1.0, CRS **EPSG:4674** (SIRGAS 2000) y *covering bbox*.
   - Resultado: 3.377 manzanas. En Arica (CUT 15101), `sum(n_per)` = 216.950 y `sum(n_discapacidad)` = 21.466, es decir 9,89% de la población en manzanas.
2. **El mismo censo es consultable por API sin descarga [P].**
   - Servicio: `https://geoide.minvu.cl/server2/rest/services/INE_CPV2024/FeatureServer` (10 capas: región → manzana). Las consultas `outStatistics` funcionan.
   - Capa 8 (manzanas): 216.341 registros, Σ`n_per` = 16.185.953 y Σ`n_discapacidad` = 1.669.974.
   - Capa 9 (entidades rurales): 28.415 registros y 2.040.255 personas.
   - La suma (18,23 M) es inferior al total censal publicado. No investigué la diferencia; probablemente hay población no asignada a manzana o entidad (no verificado).
3. **datos.gob.cl (CKAN) funciona [P]:** 3.172 paquetes y 276 organizaciones.
   - `establecimientos-de-salud-vigentes` (DEIS): CSV con `;`, CC0, archivo `establecimientos_20261201.csv` de 2,57 MB, con código DEIS, CUT, dirección, latitud y longitud.
   - Las búsquedas "paraderos" y "siniestros" devuelven 0 resultados: esos datos viven fuera del portal.
4. **GTFS de DTPM con datos de accesibilidad estructurados [P].**
   - Archivo `GTFS_20261114_v2.zip` (12,8 MB, feed V171, vigente hasta 2026-12-31). Lo leí por *HTTP Range* sin descargarlo completo.
   - 18.486 paradas; `wheelchair_boarding`: 0 = 12.183, 1 = 3.193, 2 = 3.110.
   - `pathways.txt`: 7.388 tramos (4.714 pasillos, 1.023 escaleras, 509 ascensores, 459 escaleras mecánicas), más `levels.txt` por estación.
   - `max_slope` y `min_width` vienen vacíos en la muestra.
5. **Inversión pública consultable por API con texto completo [P].**
   - BIDAT (MDSF) es un CKAN con DataStore. Licencia CC BY. Datos BIP 2019-2027, actualizados el 2026-12-03.
   - `datastore_search?q=accesibilidad universal` sobre 2026 devuelve **385 iniciativas**, con `EBI_CODIGO` (código BIP) y `CMN_CLAVE` (CUT). La base no trae coordenadas; solo `EBI_LOCALIZACION_GEOGRAFICA` en texto, que a veces incluye el rol SII.
   - El MOP publica 1.266 puntos de iniciativas de inversión con `CODIGO_BIP` y `CODIGO_SAFI` en `rest-sit.mop.gob.cl` [P].
6. **ChileCompra OCDS es anónimo [P].**
   - Endpoint `api.mercadopublico.cl/APISOCDS/OCDS/listaOCDSAgnoMes/2026/11/0/2`: 5.751 licitaciones en el mes. La respuesta declara licencia CC0.
   - La API v1 sin ticket responde `{"Codigo":203,"Mensaje":"Ticket no válido."}`.
7. **Siniestros CONASET 2020-2025 [P]:** 436.521 puntos con `Atropello`, `AM`, causa, ubicación (p. ej. "CRUCE CON SEMAFORO FUNCIONANDO") y víctimas por gravedad, en un FeatureServer de ArcGIS Online.
8. **Evacuación por tsunami [P]:**
   - 2.602 tramos de vías de evacuación con CUT y sector (MINVU/SENAPRED), más puntos de encuentro, cota 30 m y áreas a evacuar.
   - Cartas de inundación SHOA: 5.568 polígonos.
   - Ninguna capa trae atributos de accesibilidad (pendiente, escaleras): es una oportunidad.
9. **Suelo fiscal enlazable por rol SII [P].** El WFS 2.0 de Bienes Nacionales en geoportal.cl entrega 9.444 propiedades fiscales administradas en GeoJSON, con `rol` y `condicion`.
10. **Geocodificadores [P].**
    - MINVU expone un ArcGIS GeocodeServer chileno (`LocatorCHL/StreetAddressCHL`): "Alameda Libertador Bernardo O'Higgins 1449, Santiago" → score 89,33, rango 1409-1449, EPSG:32719. No está documentado como servicio público, así que hay que pedir autorización antes de usarlo masivamente.
    - Nominatim y Photon responden. **Política de Nominatim (https://operations.osmfoundation.org/policies/nominatim/): máximo 1 petición/s, prohibido autocompletar y geocodificar en masa o de forma sistemática, caché obligatoria, atribución ODbL, y prohibido ofrecerlo como geocodificador genérico en plataformas no-code o vibe-coding.**
11. **Fuentes globales [P].**
    - Overture release 2026-11-18.0 (GeoParquet en S3 anónimo): 13.714 *places* y 4.368 edificios en el mismo bbox de 4 km² donde OSM tiene 3.714 edificios. Hay duplicados evidentes ("Club de Boxeo Mexico" y "Mexico Boxing Club" en el mismo punto).
    - Microsoft Building Footprints: 330 teselas para Chile, ~565 MB comprimidos.
    - Geofabrik: Chile PBF de 353 MB, actualizado a diario.
12. **Fuentes con acceso parcial o fallido [P].** El texto literal de cada error está en la tabla 5.

| Fuente | Problema |
|---|---|
| IDE MINSAL | DNS no resuelve |
| Observatorio Urbano | Error de certificado TLS |
| siedu.ine.gob.cl | DNS no resuelve; la matriz XLSM sí descarga |
| SINIM | Catálogo y municipios OK; el endpoint de valores devuelve "Error inesperado" |
| CSW de geoportal.cl | Redirige a `/login` |
| Hub ArcGIS del INE | DCAT devuelve 500 |
| Catastro de campamentos 2024 (MINVU) | Pide token |
| Overpass | Dos espejos con base de datos caída; maps.mail.ru funciona solo con bbox pequeños |
| datos-abiertos.chilecompra.cl | Requiere JavaScript |
| Mapillary y accessibility.cloud | Requieren token |

## 3. Fuentes verificadas

Clasificación según el briefing (A-E). Todas consultadas el 2026-12-05. Lista completa con campos técnicos: `source_registry.csv`.

| Fuente | Organismo | URL exacta (endpoint probado) | Clase | Fecha |
|---|---|---|---|---|
| Cartografía Censo 2024 GeoParquet | INE | https://storage.googleapis.com/bktdescargascenso2024/Cartografia/GEOPARQUET/Cartografia_censo2024_Pais.zip | A | 2026-12-05 |
| Base manzana-entidad CPV24 | INE | https://storage.googleapis.com/bktdescargascenso2024/Datos_agregados/Base_manzana_entidad_CPV24.zip | A | 2026-12-05 |
| Microdatos Censo 2024 (solo agregados) | INE | https://storage.googleapis.com/bktdescargascenso2024/viv_hog_per_censo2024.zip | A | 2026-12-05 |
| INE_CPV2024 FeatureServer | INE vía MINVU | https://geoide.minvu.cl/server2/rest/services/INE_CPV2024/FeatureServer/8 | A | 2026-12-05 |
| SIIE censo2024 | SENAPRED | https://visor-grd.senapred.gob.cl/arcgis/rest/services/SIIE/censo2024/MapServer | A | 2026-12-05 |
| Mapas vectoriales | BCN | https://www.bcn.cl/obtienearchivo?id=repositorio/10221/10396/5/comunas_final.zip | B | 2026-12-05 |
| ArcGIS SIIT (Censo 2017 por manzana) | BCN | https://arcgiswebad.bcn.cl/arcgis/rest/services/Mapa_de_Informacion_Censal_2017_MIL1/MapServer | A | 2026-12-05 |
| DPA 2023 (ficha) | IDE Chile | https://geoportal.cl/geoportal/catalog/36391/division-politica-administrativa-2023 | B | 2026-12-05 |
| CKAN datos.gob.cl | SEGPRES | https://datos.gob.cl/api/3/action/package_search?q=establecimientos&rows=2 | A | 2026-12-05 |
| Establecimientos de salud | MINSAL-DEIS | https://datos.gob.cl/dataset/3bf4cf7c-f638-4735-9a01-f65faae4beca/resource/2c44d782-3365-44e3-aefb-2c8b8363a1bc/download/establecimientos_20261201.csv | A | 2026-12-05 |
| Directorio EE 2026 | MINEDUC | https://datosabiertos.mineduc.cl/wp-content/uploads/2026/12/Directorio-EE-oficial-2026.rar | B | 2026-12-05 |
| Educacional 2025 (FS) | MINEDUC vía MINVU | https://geoide.minvu.cl/server2/rest/services/INFORMACION_EXTERNA/Educacional/FeatureServer/1 | A | 2026-12-05 |
| Hub Open Data MINVU (DCAT) | MINVU | https://ide.minvu.cl/api/feed/dcat-us/1.1.json | A | 2026-12-05 |
| INFORMACION_EXTERNA (39 servicios) | MINVU | https://geoide.minvu.cl/server2/rest/services/INFORMACION_EXTERNA | A | 2026-12-05 |
| Geocodificador StreetAddressCHL | MINVU | https://geoide.minvu.cl/server/rest/services/LocatorCHL/StreetAddressCHL/GeocodeServer | B | 2026-12-05 |
| Monumentos Nacionales | MINCAP/CMN vía MINVU | https://geoide.minvu.cl/server2/rest/services/INFORMACION_EXTERNA/Monumentos_Nacionales/FeatureServer/0 | A | 2026-12-05 |
| Residencias SENADIS | SENAPRED | https://visor-grd.senapred.gob.cl/arcgis/rest/services/SIIE/SENADIS/MapServer/0 | A | 2026-12-05 |
| Inundación tsunami SHOA | SENAPRED/SHOA | https://visor-grd.senapred.gob.cl/arcgis/rest/services/SIIE/Inundacion_Tsunami/MapServer/0 | A | 2026-12-05 |
| Vías de evacuación tsunami | SENAPRED vía MINVU | https://geoide.minvu.cl/server2/rest/services/INFORMACION_EXTERNA/Amenaza_Tsunami/FeatureServer/1 | A | 2026-12-05 |
| Catálogo visor-grd | SENAPRED | https://visor-grd.senapred.gob.cl/arcgis/rest/services | B | 2026-12-05 |
| GTFS vigente | DTPM | https://www.dtpm.cl/descargas/gtfs/GTFS_20261114_v2.zip | A | 2026-12-05 |
| Catálogo GTFS | MobilityData | https://files.mobilitydatabase.org/feeds_v2.csv | C | 2026-12-05 |
| Red Movilidad (MCP) | Croma | `red_movilidad_stops_search` | C | 2026-12-05 |
| Siniestros 2020-2025 | CONASET | https://services3.arcgis.com/vaJl1B5HEzZj7154/arcgis/rest/services/Base_SINIESTROS_2020_2025/FeatureServer/0 | A | 2026-12-05 |
| BIP 2019-2027 (DataStore) | MDSF / BIDAT | https://bid-ckan.ministeriodesarrollosocial.gob.cl/api/3/action/datastore_search?resource_id=6e0a801c-c83b-4335-92c3-12e60f425e88 | A | 2026-12-05 |
| Iniciativas de inversión MOP | MOP Vialidad | https://rest-sit.mop.gob.cl/arcgis/rest/services/VIALIDAD/Iniciativas_De_Inversion_Etapas/MapServer/0 | A | 2026-12-05 |
| Edificación pública MOP | MOP DA | https://rest-sit.mop.gob.cl/arcgis/rest/services/DA/ACTIVOS_DA/MapServer/1 | B | 2026-12-05 |
| ArcGIS rest-sit | MOP | https://rest-sit.mop.gob.cl/arcgis/rest/services | A | 2026-12-05 |
| OCDS | ChileCompra | https://api.mercadopublico.cl/APISOCDS/OCDS/listaOCDSAgnoMes/2026/11/0/2 | A | 2026-12-05 |
| API v1 (requiere ticket) | ChileCompra | https://api.mercadopublico.cl/servicios/v1/publico/licitaciones.json | E | 2026-12-05 |
| Propiedad fiscal (WFS) | Bienes Nacionales | https://geoportal.cl/geoserver/Propiedad_Fiscal_Adm_octubre_2026/wfs | A | 2026-12-05 |
| SINIM | SUBDERE | https://datos.sinim.gov.cl/datos_municipales/obtener_datos_filtros.php | B | 2026-12-05 |
| Matriz SIEDU | INE/CNDT | https://www.ine.gob.cl/docs/default-source/sistema-de-indicadores-y-estandares-de-desarrollo-urbano/indicadores/actualizaci%C3%B3n-2019/matriz-siedu-publicacion.xlsm | B | 2026-12-05 |
| IDE Patrimonio | SNPC | https://idepat.patrimoniocultural.gob.cl/server/rest/services | B | 2026-12-05 |
| ArcGIS regional | GORE Coquimbo | https://sig.gorecoquimbo.cl/server/rest/services | B | 2026-12-05 |
| IDE SMA | SMA | https://ideserver.sma.gob.cl/arcgis/rest/services | B | 2026-12-05 |
| Mapas SII (visor) | SII | https://www4.sii.cl/mapasui/internet/ | B | 2026-12-05 |
| Overpass (espejo mail.ru) | OSM | https://maps.mail.ru/osm/tools/overpass/api/interpreter | C | 2026-12-05 |
| Extracto Chile | Geofabrik | https://download.geofabrik.de/south-america/chile-latest.osm.pbf | C | 2026-12-05 |
| API OSM `/map` | OSMF | https://api.openstreetmap.org/api/0.6/map?bbox=-70.6515,-33.4380,-70.6505,-33.4372 | C | 2026-12-05 |
| Nominatim | OSMF | https://nominatim.openstreetmap.org/search | C | 2026-12-05 |
| Photon | Komoot | https://photon.komoot.io/api/ | C | 2026-12-05 |
| Overture Maps | OMF | s3://overturemaps-us-west-2/release/2026-11-18.0/ | C | 2026-12-05 |
| ML Building Footprints | Microsoft | https://minedbuildings.z5.web.core.windows.net/global-buildings/dataset-links.csv | D | 2026-12-05 |
| Copernicus DEM GLO-30 | ESA/AWS | https://copernicus-dem-30m.s3.amazonaws.com/Copernicus_DSM_COG_10_S34_00_W071_00_DEM/Copernicus_DSM_COG_10_S34_00_W071_00_DEM.tif | D | 2026-12-05 |
| Mapillary (sin token) | Meta | https://graph.mapillary.com/images | E | 2026-12-05 |
| accessibility.cloud (sin token) | Sozialhelden | https://accessibility-cloud-v2.freetls.fastly.net/place-infos.json | E | 2026-12-05 |
| IDE MINSAL | MINSAL | https://ide.minsal.cl | E | 2026-12-05 |
| Observatorio Urbano | MINVU | https://www.observatoriourbano.cl | E | 2026-12-05 |
| Datos CEDEUS | CEDEUS | https://datos.cedeus.cl/api/layers/?limit=1 | E | 2026-12-05 |

No probadas (solo leídas): IDE Minagri DPA, SECTRA EOD, BIP 2006-2013 en datos.gob.cl, Google Open Buildings, Google Places, Mapbox, HERE y Pelias. Todas están marcadas `tested=false` en el registro.

## 4. Datos efectivamente disponibles

**Demanda (quién necesita accesibilidad).**
- Censo 2024 por manzana y entidad: población, edad (incluida `n_edad_60_mas`), seis dificultades funcionales, `n_discapacidad`, hogares con personas de 60 años o más, modo de transporte al trabajo o estudio (`n_transporte_camina`, `n_transporte_publico`…), hacinamiento y materialidad.
- Microdatos censales (393,6 MB), útiles solo para cruces agregados.
- Para comparar con el Censo 2017, la información por manzana de ese año está en el ArcGIS de BCN (capa 6 de `Mapa_de_Informacion_Censal_2017_MIL1`; solo listé la capa, no consulté registros).
- SINIM: personas con discapacidad en el RSH por comuna (var. 4561) y existencia de una unidad municipal de discapacidad (4329) [P en catálogo; valores no obtenidos].

**Oferta (dónde están los servicios).**
- Salud: CSV DEIS con coordenadas.
- Educación: 13.499 establecimientos 2025 con RBD, más capas JUNJI e INTEGRA.
- Patrimonio: 1.393 monumentos.
- Residencias SENADIS: 40.
- Otros: bibliotecas, bomberos, Carabineros y PDI (servicios MINVU).
- Transporte: paradas y estaciones con `wheelchair_boarding` y pathways de Metro.
- Edificación pública MOP: solo 14 registros, pero con campos `EVA_ACC` (evaluación de accesibilidad) y `EVA_ASC` (ascensores).

**Territorio y red.**
- DPA (INE 2024, IDE 2023, BCN 2018).
- Límite urbano, PRC/PRI/PRMS (MINVU, 354 datasets).
- Red vial MOP (interurbana).
- OSM completo vía Geofabrik.
- Edificios: Overture, Microsoft y OSM.
- DEM de 30 m.

**Riesgo.** Inundación por tsunami, vías y puntos de evacuación, amenazas volcánicas, de incendio e inundación (SENAPRED SIIE) y siniestros de tránsito.

**Inversión y compras.**
- BIP 2019-2027 (API con texto completo).
- Proyectos MOP georreferenciados con código BIP.
- Licitaciones OCDS (sin localización de la obra).
- Inversión municipal (SINIM).
- Suelo fiscal (Bienes Nacionales, con rol).

**No disponible como dato abierto estructurado** (ausencia de dato no significa ausencia de accesibilidad):
- Inventario nacional de rampas, veredas o semáforos sonoros.
- Accesibilidad de edificios públicos.
- Recepciones finales DOM con verificación del DS 50.
- Detecciones de Mapillary sin token.

## 5. Pruebas de acceso realizadas

Todas el 2026-12-05 desde esta máquina. El detalle (URL, estado, cabeceras, extracto) está en `scratch/10/probes.jsonl`. Herramientas: `probe.py`, `arcgis_probe.py`, `hub_probe.py`, `remote_zip.py`, `overture_test.py` y `build_registry.py`.

| # | Comando o consulta | Resultado real |
|---|---|---|
| 1 | `curl ".../INE_CPV2024/FeatureServer/8/query?where=1=1&returnCountOnly=true&f=json"` | `{"count":216341}` |
| 2 | Lo mismo con `outStatistics` sum(`n_per`), sum(`n_discapacidad`) | `{"pob":16185953.0,"disc":1669974.0}` |
| 3 | `curl -s "https://storage.googleapis.com/bktdescargascenso2024"` (listado del bucket) | XML `ListBucketResult`, 1.000 claves en la primera página |
| 4 | `curl -o R15.zip ".../GEOPARQUET/Cartograf%C3%ADa_censo2024_R15.zip"` + DuckDB | 200, 4.812.586 B; 10 parquet; `GEOMETRY('EPSG:4674')`; 3.377 manzanas |
| 5 | `GET datos.gob.cl/api/3/action/package_search?rows=0` | count 3172 |
| 6 | `package_show?id=establecimientos-de-salud-vigentes` + GET CSV (primeros 6 KB) | CC0; 2.573.247 B; 33 columnas |
| 7 | `python3 remote_zip.py https://www.dtpm.cl/descargas/gtfs/GTFS_20261114_v2.zip` | 12 archivos; `stops.txt` con 18.486 filas; `pathways.txt` con 7.388 filas |
| 8 | `GET bid-ckan.../datastore_search?resource_id=6e0a…&q=accesibilidad universal&limit=3` | `success`, total 385 |
| 9 | `GET api.mercadopublico.cl/APISOCDS/OCDS/listaOCDSAgnoMes/2026/11/0/2` | 200, `"total": 5751` |
| 10 | `GET api.mercadopublico.cl/servicios/v1/publico/licitaciones.json?estado=activas` | `{"Codigo":203,"Mensaje":"Ticket no válido."}` |
| 11 | `arcgis_probe.py layer .../Base_SINIESTROS_2020_2025/FeatureServer/0` | count 436.521 |
| 12 | `arcgis_probe.py layer .../Amenaza_Tsunami/FeatureServer/1` | count 2.602 |
| 13 | `arcgis_probe.py layer .../SIIE/Inundacion_Tsunami/MapServer/0` | count 5.568 |
| 14 | WFS Bienes Nacionales `GetFeature&count=2&outputFormat=application/json` | `numberMatched` 9.444 |
| 15 | `findAddressCandidates?SingleLine=Alameda Libertador Bernardo O'Higgins 1449, Santiago` (MINVU) | score 89,33 |
| 16 | `nominatim.openstreetmap.org/search?q=Plaza+de+Armas,+Santiago,+Chile&format=jsonv2` | node 6231367141 |
| 17 | `photon.komoot.io/api/?q=Moneda 1000 Santiago` | way 112503474, housenumber 1000 |
| 18 | Overpass (kumi.systems y private.coffee) | `runtime error: open64: 2 No such file or directory /opt/osm/db//osm3s_osm_base` |
| 19 | Overpass (overpass-api.de) | HTTP 000, sin conexión (igual que lo reportado en el briefing) |
| 20 | Overpass (maps.mail.ru), bbox (-33.45,-70.66,-33.43,-70.64) | 200 en 12,5 s; conteos en la sección 6 |
| 21 | Overpass (maps.mail.ru), área ISO3166-2=CL-RM y área CL | HTTP 504 (8 s y 45 s) |
| 22 | DuckDB sobre `s3://overturemaps-us-west-2/release/2026-11-18.0/theme=places/...` con filtro bbox | 13.714 places en 85 s; edificios 4.368 en 433 s |
| 23 | Primer intento DuckDB con `categories.primary` | `Binder Error: Referenced table "categories" not found!` (el esquema 2026 usa `basic_category` y `taxonomy`) |
| 24 | `curl -I .../chile-latest.osm.pbf` | 200, 353.342.584 B |
| 25 | `dataset-links.csv` de Microsoft filtrado por Chile | 330 teselas, 564,6 MB |
| 26 | `curl -I` a una tesela Copernicus DEM S34 W071 | 200, 41.680.780 B |
| 27 | Mapillary `/images` sin token | 500 `{"message":"Invalid OAuth 2.0 Access Token","code":190}` |
| 28 | accessibility.cloud v2 sin token | 401 `"Please supply a token."` |
| 29 | `https://ide.minsal.cl` | `NameResolutionError ... [Errno -2] Name or service not known` |
| 30 | `https://www.observatoriourbano.cl` | `SSLCertVerificationError ... unable to get local issuer certificate` |
| 31 | `https://rest-sit.mop.gov.cl/...` (dominio .gov.cl) | `certificate has expired`; el dominio correcto es **.gob.cl** y responde 200 |
| 32 | SINIM `obtener_datos_filtros.php` (POST) | 481 variables; `obtener_valores.php` devuelve la página HTML "!Error inesperado...." (2 intentos, sin reintentar más) |
| 33 | CSW `https://www.geoportal.cl/geoportal/csw?service=CSW&request=GetCapabilities` | 302 → https://geoportal.cl/login |
| 34 | `geoportal.cl/geoserver/ows?service=WFS&request=GetCapabilities` | `No workspace specified` |
| 35 | `geoine-ine-chile.opendata.arcgis.com/api/feed/dcat-us/1.1.json` | `{"error":"CONT_0001: Item does not exist or is inaccessible."}` |
| 36 | MINVU `Catastros/Actualizacion_Catastro_Campamentos_2024/FeatureServer` | `{"code":499,"message":"Token Required"}`; no intenté eludirlo |
| 37 | Descarga del RAR MINEDUC 2026 | 977.874 B "RAR archive data, v5"; no hay `unrar`/`7z` en esta máquina para descomprimirlo |
| 38 | `curl -I` a blobs de ChileCompra (`transparenciachc.blob…`) | **Comando bloqueado por el entorno (rechazado)**: eran URL inferidas, no documentadas. No insistí |
| 39 | BCN `Regiones.zip` | HEAD 200 (31,6 MB); la descarga completa se cortó a los 120 s por el ancho de banda (~140 KB/s); borré el archivo parcial |
| 40 | Errores DNS intermitentes en datos.gob.cl y visor-grd | Resueltos con reintentos con pausa (6 s) |

## 6. Ejemplos reales

Extractos breves de las respuestas obtenidas.

**INE_CPV2024, manzana de Santiago (agregado, sin personas identificables):**
```json
{"CUT":13101,"COMUNA":"SANTIAGO","MANZENT":13101011001008.0,"n_per":188.0,"n_edad_60_mas":49.0,
 "n_dificultad_ver":3.0,"n_dificultad_oir":0.0,"n_dificultad_mover":7.0,"n_dificultad_cogni":3.0,
 "n_dificultad_cuidado":3.0,"n_dificultad_comunic":0.0,"n_discapacidad":11.0}
```

**INE GeoParquet R15 (DuckDB):** `[(15101,'ARICA',3340 mz,216950 pob,21466 disc,9.89%),(15201,'PUTRE',37,932,75,8.05%)]`. Los metadatos `geo` son `{"version":"1.1.0","primary_column":"SHAPE","crs":{"name":"SIRGAS 2000"...},"covering":{"bbox":...}}`.

**DTPM GTFS:**
```
levels.txt:  AH:L0,0,Nivel 0 – Calle | AH:L-1,-1,Nivel -1 – Boletería | AH:L-2,-2,Nivel -2 – Andenes
pathways.txt: AG:PAS_101A,AG:A,AG:ASC03_TOP,1,1,2.0,1,,,   (pathway_mode 1=pasillo; 5=ascensor)
stops.txt:   PD1641,,PD1641-Parada 7 / (M) Macul,-33.509178,-70.589577,,0,,,   (wheelchair_boarding=0: sin información)
```

**BIDAT `datastore_search`:**
```json
{"EBI_CODIGO":40036132,"EBI_NOMBRE":"MEJORAMIENTO SEDE COMUNITARIA LOS NARANJOS","CMN_CLAVE":5701,
 "SEC_CLAVE":15,"EBI_COSTO_TOTAL":19410,"EBI_TIENE_GEO":1,"EBI_ETAPA_ACTUAL":"PERFIL",
 "EBI_LOCALIZACION_GEOGRAFICA":"Pasaje Los Naranjos N° 5049, Villa Los Naranjos, Curimón"}
```

**CONASET:**
```json
{"AÑO":2025,"COMUNA":"Chillán","TIPO_SINIE":"CHOQUE POSTERIOR","UBICACION":"CRUCE CON SEMAFORO FUNCIONANDO",
 "Calle_Uno":"VARIANTE NAHUELTORO","Latitud":-36.60208565,"longitud":-72.09521605,"Atropello":0,"AM":""}
```

**Bienes Nacionales WFS:** `{"iduc":36001,"comuna":"SANTIAGO","region":"13- REGIÓN METROPOLITANA","rol":"83-1","condicion":"URBANO"}`, geometría MultiPolygon.

**Geocodificador MINVU:** `{"address":"1449 ALAMEDA LIBERTADOR BERNARDO O'HIGGINS","score":89.33,"AddRange":"1409-1449","Side":"L","ExInfo":"SANTIAGO","location":{"x":346038.75,"y":6298163.31}}` (EPSG:32719).

**Conteos de etiquetas OSM vía Overpass** (bbox -33.45,-70.66,-33.43,-70.64; base OSM 2026-12-06T00:03Z):

| Etiqueta | Objetos |
|---|---|
| `wheelchair` | 149 |
| `kerb` | 42 |
| `tactile_paving` | 3 |
| `footway=sidewalk` | 44 |
| `highway=crossing` | 556 |
| `building` | 3.714 |

**Overture (mismo bbox):** 13.714 places y 4.368 edificios (120 con `height`, 319 con `num_floors`). Ejemplo de duplicado: `('Club de Boxeo Mexico','sport_league',0.909,'meta','POINT (-70.6596252 -33.43427336)')` y `('Mexico Boxing Club','sport_or_fitness_facility',0.892,'meta', mismo punto)`.

**Croma `red_movilidad_stops_search` ("Universidad de Chile", station):** `{"stop_id":"CH-UCH","wheelchair_boarding":"accessible","route_ids":["L1","L3"],"as_of":"2026-11-16T14:01:47Z"}`.

## 7. Cobertura geográfica

| Fuente | Cobertura |
|---|---|
| Censo 2024, DPA, salud, educación, monumentos, CONASET, BIP, OCDS, Bienes Nacionales, OSM, Overture, Microsoft, DEM | Nacional |
| GTFS (DTPM y Croma Red Movilidad) | Solo Gran Santiago |
| Mobility Database fuera de Santiago | Temuco, Talca, Rancagua y Coquimbo, con archivos de 2016, casi todos inactivos |
| Tsunami e inundación | Solo comunas costeras |
| SIEDU | ~117 comunas urbanas [L] |
| GORE Coquimbo | Una región (ejemplo de que los GORE publican servicios propios; hay que buscar los de las otras 15 regiones) |
| SECTRA EOD | Solo ciudades encuestadas; Santiago 2012 [L] |
| Etiquetas de accesibilidad en OSM | Muy baja y concentrada en centros urbanos (medido solo en Santiago centro); la cobertura rural no está medida |

Las regiones de Aysén y Magallanes tienen archivos censales grandes (R12 GeoParquet: 279,9 MB) por la complejidad de la línea de costa, lo que obliga a simplificar geometrías para las teselas.

## 8. Limitaciones

- **Servicios espejo no oficiales como API.** geoide.minvu.cl, visor-grd y la SMA republican datos de otros organismos sin licencia ni fecha de corte declaradas. Para un producto hay que preferir la descarga primaria (INE GCS, datos.gob.cl, DTPM) y usar los espejos solo para prototipos.
- **Licencias.**
  - Explícitas: CC0 en DEIS y OCDS, CC BY en BIDAT, ODbL en OSM.
  - Contradictorias según terceros: MINEDUC (CC BY 3.0 CL frente a CC BY-NC-SA 4.0).
  - Ausentes: INE GCS, MINVU, SENAPRED y CONASET ("No License Provided"). Es un riesgo legal a validar antes de publicar.
- **Datos sensibles.**
  - Las capas MINEDUC incluyen `RUT_SOSTEN` y `MRUN`.
  - CONASET publica el siniestro con calle y número.
  - Los microdatos censales son registros individuales.
  - En todos los casos hay que publicar solo agregados, y en el producto final agregar a H3 o manzana.
- **Identificadores inconsistentes.** El CUT viene como entero (`13101`, `5701`) o como texto con cero inicial (`"04203"`, `"01101"`). CONASET solo trae el nombre de la comuna. BIDAT usa `REG_CLAVE` con códigos internos (178). Hay 345 comunas en las capas INE y SINIM, frente a las 346 de la DPA (Antártica).
- **Sin coordenadas en inversión.** BIP (solo texto) y OCDS (dirección del comprador, no de la obra) requieren geocodificación o enlace con MOP, PRC o rol SII.
- **Infraestructura de esta máquina.** Ancho de banda de ~100-400 KB/s, DNS intermitente, sin `unrar` ni `7z`, pandas roto (incompatibilidad de numpy); usé un venv con DuckDB. La descarga del GeoParquet país (795 MB) no se probó completa.
- **Accesibilidad declarada frente a observada.** `wheelchair_boarding` en GTFS y `accessibilityOptions` de Google son declaraciones. Ninguna fuente probada certifica el cumplimiento del DS 50.
- **APIs comerciales.**
  - Google Places: `accessibilityOptions` es del SKU Pro (5.000 consultas gratis al mes; luego USD 17 por 1.000). Además prohíbe almacenar contenido y hacer análisis punto-en-polígono con sus coordenadas.
  - Mapbox: solo permite almacenar con `permanent=true` (USD 5 por 1.000, con tarjeta).
  - HERE: almacenamiento máximo de 30 días, según fuentes secundarias.
  - Las tres son incompatibles con una base de datos propia y reutilizable.

## 9. Oportunidades de innovación

1. **"Demanda de accesibilidad" por manzana.** Combinar las seis dificultades del Censo 2024 y las personas mayores, por manzana, con la distancia de red a salud, educación y transporte accesible. Permite priorizar por tipo de discapacidad y no solo por silla de ruedas: la dificultad para ver orienta a semáforos sonoros y pavimento podotáctil, y la cognitiva a señalética.
2. **Rutas sin escaleras en Metro.** El GTFS `pathways` permite calcular, estación por estación, si existe una ruta calle-andén sin escaleras (modos 1 y 5) y simular el efecto de un ascensor fuera de servicio.
3. **Evacuación inclusiva.** Cruzar las vías de evacuación por tsunami (2.602 tramos) con el DEM (pendiente), con OSM (escaleras, `highway=steps`) y con la población con dificultad para moverse en las áreas de inundación. Hoy no existe ese análisis en datos abiertos [L, no verificado].
4. **Trazabilidad de la inversión.** Recorrer el ciclo BIP (`EBI_CODIGO`) → MOP (`CODIGO_BIP`, geometría) → OCDS (licitación) → suelo fiscal (rol), usando texto completo ("accesibilidad universal": 385 IDI en 2026) para mostrar dónde se invierte en accesibilidad y dónde está la demanda sin inversión.
5. **Puntos negros peatonales.** Atropellos de CONASET (con la marca `AM` de adulto mayor, cuyo significado no está verificado) por cruce, comparados con los cruces de OSM sin `kerb` ni `tactile_paving`: una lista priorizada de auditorías de terreno.
6. **Índice de cobertura de datos.** Publicar por comuna qué porcentaje de entidades tiene estado de accesibilidad conocido, a modo de "mapa de la ignorancia" que guía la recolección colaborativa (OSM o la app propia).

## 10. Recomendaciones para el MVP

### 10.1 Datasets descargables de inmediato (probados, anónimos, gratuitos)

| # | Dataset | URL / comando | Tamaño | Uso |
|---|---|---|---|---|
| 1 | Censo 2024 GeoParquet por región | `https://storage.googleapis.com/bktdescargascenso2024/Cartografia/GEOPARQUET/Cartograf%C3%ADa_censo2024_R13.zip` (RM) o `Cartografia_censo2024_Pais.zip` | 63,6 MB (RM) / 794,7 MB (país) | Demanda por manzana |
| 2 | Base manzana-entidad CPV24 | `.../Datos_agregados/Base_manzana_entidad_CPV24.zip` | 25,5 MB | Variables tabulares |
| 3 | Establecimientos de salud DEIS | `.../download/establecimientos_20261201.csv` | 2,6 MB | Oferta de salud |
| 4 | Directorio EE MINEDUC 2026 | `.../2026/12/Directorio-EE-oficial-2026.rar`, o la capa MINVU `Educacional/FeatureServer/1` en GeoJSON | 1 MB | Oferta educativa |
| 5 | GTFS DTPM | `https://www.dtpm.cl/descargas/gtfs/GTFS_20261114_v2.zip` | 12,8 MB | Transporte y pathways |
| 6 | Atropellos CONASET | `.../Base_SINIESTROS_2020_2025/FeatureServer/0/query?where=Atropello=1&outFields=*&f=geojson` (paginar con `resultOffset`, 2.000 por página) | n/d | Riesgo peatonal |
| 7 | Vías y puntos de evacuación por tsunami | `.../INFORMACION_EXTERNA/Amenaza_Tsunami/FeatureServer/{0,1,2,3}/query?f=geojson` | 2.602 tramos | Evacuación |
| 8 | Inundación SHOA | `.../SIIE/Inundacion_Tsunami/MapServer/0/query?f=geojson` | 5.568 polígonos | Riesgo |
| 9 | Monumentos Nacionales | `.../Monumentos_Nacionales/FeatureServer/{0,1}` | 1.393 | Restricción patrimonial |
| 10 | Propiedad fiscal (WFS) | `...Propiedad_Fiscal_Adm_octubre_2026/wfs?...outputFormat=application/json` | 9.444 | Suelo para equipamiento |
| 11 | BIP 2026 | CSV de 55,8 MB o `datastore_search` | 55,8 MB | Inversión |
| 12 | OCDS mensual | `.../listaOCDSAgnoMes/{año}/{mes}/{offset}/{limit}` | 5.751 en 2026-11 | Licitaciones |
| 13 | OSM Chile | `https://download.geofabrik.de/south-america/chile-latest.osm.pbf` | 353 MB | Red peatonal y POI |
| 14 | Overture places y buildings | DuckDB `read_parquet('s3://overturemaps-us-west-2/release/2026-11-18.0/theme=places/type=place/*')` con filtro bbox | recorte | POI complementario |
| 15 | Matriz SIEDU | `.../matriz-siedu-publicacion.xlsm` | 0,5 MB | Indicadores de referencia |
| 16 | Copernicus DEM | Teselas COG 1°x1° | ~42 MB por tesela | Pendientes aproximadas |

### 10.2 Metodología de integración

1. **Capas del lago (bronze/silver/gold).**
   - `raw/`: copia inmutable de cada descarga, con el nombre original y un `retrieved_at`.
   - `clean/`: GeoParquet normalizado a EPSG:4326 (el original se conserva en EPSG:4674/32719/5360).
   - `product/`: tablas canónicas y teselas.
2. **Normalización de identificadores.**
   - `cut` como texto de 5 caracteres con ceros a la izquierda; `str(int(x)).zfill(5)` sobre INE, DEIS, BIDAT `CMN_CLAVE`, SINIM `idLegal` y MINVU `cine_com`.
   - `manzent` como texto de 14 dígitos.
   - `rbd` + `dv`, `cod_deis`, `codigo_bip` (`EBI_CODIGO`), `ocid` OCDS, `rol_sii` normalizado a `cut-manzana-predio`, `osm_type/osm_id`, `gers_id` de Overture y `stop_id` GTFS.
   - Para CONASET, que solo trae el nombre de la comuna, usar un diccionario nombre normalizado → CUT (sin tildes, mayúsculas, alias como "Chillán"/"CHILLAN").
3. **Normalización de direcciones chilenas.**
   - Separar tipo de vía, nombre, número, complemento (depto, block, villa o población, "interior…"), localidad y comuna.
   - Expandir abreviaturas: Av./Avda. → Avenida, Pje. → Pasaje, Gral., Pdte., Sta., Pob.
   - Tratar alias conocidos (Alameda = Av. Libertador Bernardo O'Higgins), "S/N", "#", "N°", "Km" en rutas y roles de camino (I-80-G).
   - Validar siempre contra la comuna (CUT) antes de aceptar una coordenada.
   - libpostal no fue probado (no verificado).
4. **Geocodificación en cascada,** guardando `geocode_method`, `score` y `precision_level`:
   1. Coordenadas de la fuente, si caen dentro del polígono de su comuna (tolerancia de 1 km, como hace un dataset derivado de MINEDUC [L]).
   2. Locator MINVU, con autorización.
   3. Photon o Nominatim **autoalojados** con el extracto de Geofabrik. El Nominatim público solo admite consultas puntuales de usuarios, a 1 petición/s, con caché.
   4. Centroide de manzana, localidad o comuna, marcado con baja precisión.
   - Google, Mapbox (modo temporal) y HERE no sirven para almacenar resultados.
5. **Vinculación de entidades (nombre + distancia + tipo).**
   - *Blocking*: mismo `cut` y celda H3 de resolución 10 más su anillo vecino (k=1).
   - Puntaje: `0,5·sim_nombre` (trigramas o Jaro-Winkler sobre el nombre normalizado, sin "CESFAM", "Escuela", "Liceo" ni artículos) + `0,3·f(dist)` (1 si < 30 m, decae linealmente hasta 0 a 250 m) + `0,2·compatibilidad_tipo` (matriz DEIS `TipoEstablecimiento` ↔ OSM `amenity`/`healthcare` ↔ Overture `basic_category`).
   - Umbrales: ≥ 0,8 enlace automático; 0,6-0,8 cola de revisión; < 0,6 sin enlace.
   - Cuando hay identificadores compartidos, mandan sobre el puntaje: `ref`/Wikidata en OSM si existen (no verificado para RBD/DEIS en Chile), rol SII, código BIP.
   - Resultado en una tabla `entity_xref(entity_id, source_id, source_record_id, score, method, matched_at, reviewer)`.
   - La deduplicación dentro de una misma fuente (como el par de Overture) usa el mismo algoritmo con umbral de nombre más alto.
6. **Modelo de accesibilidad.**
   - Cada característica tiene un estado `presente | ausente | parcial | desconocido | no_aplica` y un tipo de evidencia: `observada` (terreno, OSM, imagen), `declarada` (GTFS, Google, municipio) o `normativa_verificada` (sin fuente abierta hoy).
   - Además: fecha y fuente.
   - El puntaje por zona solo se calcula si la cobertura supera un umbral, y siempre se muestra junto con la cobertura.
7. **Linaje y versionado.**
   - Tabla `source_registry` (este inventario) más `ingest_run(run_id, source_id, url, retrieved_at, http_status, bytes, sha256, source_version, license, code_version)`.
   - `source_version` usa el identificador propio de la fuente: release de Overture `2026-11-18.0`, `feed_version` del GTFS, nombre de archivo DEIS `_20261201`, `metadata_modified` de CKAN, `as_of` de Croma.
   - Cada producto se publica como snapshot fechado (`product/2026-12-05/…`) y es reproducible desde `raw/`.

### 10.3 Comparación de tecnologías

| Tecnología | Rol | A favor | En contra | Hackathon | Nacional |
|---|---|---|---|---|---|
| GeoJSON | Intercambio | Universal, legible | Pesado; sin índice | Solo capas pequeñas | API de salida |
| FlatGeobuf | Vector con índice | Lectura por bbox vía HTTP Range | Menos soporte que Parquet en analítica | Opcional | Distribución |
| GeoParquet | Lago columnar | Oficial INE; compresión; DuckDB, Arrow, GDAL; bbox *covering* | No es para edición transaccional | **Sí (base)** | **Sí (lago)** |
| DuckDB spatial | ETL y analítica | Sin servidor; lee S3/HTTP (probado con Overture); SQL espacial | Monousuario; el escaneo remoto es lento con poca red | **Sí** | ETL por lotes |
| PostgreSQL + PostGIS | BD espacial transaccional | Estándar; pgRouting; índices GiST | Requiere servidor | Opcional | **Sí (núcleo)** |
| Supabase | Postgres administrado + auth + REST | Plan gratuito; RLS; PostGIS disponible (según docs, no verificado) | Plan gratuito pequeño (~500 MB según docs, no verificado) y con pausa por inactividad (no verificado) | Para observaciones, usuarios y favoritos, no para el censo completo | Posible, o Postgres propio |
| Tippecanoe | Generar teselas | Simplificación por zoom; salida PMTiles | Proceso por lotes | **Sí** | Sí |
| PMTiles | Teselas en un archivo | Hosting estático, sin servidor; lectura por rango | Sin actualizaciones incrementales | **Sí** | Capas base estáticas |
| Martin / pg_tileserv | Teselas dinámicas desde PostGIS | Datos vivos y filtros | Requiere servidor | No | **Sí** |
| MapLibre GL JS | Mapa web | Abierto, vector, soporta PMTiles | No hace analítica | **Sí** | **Sí** |
| deck.gl | Capas analíticas en GPU | H3HexagonLayer, flujos, 3D | Curva de aprendizaje | Sí, para hexágonos | Sí |
| H3 | Indexación jerárquica | Agrega manzanas heterogéneas, protege privacidad, sirve de *blocking* para entidades | Las celdas no siguen límites administrativos | **Sí** (res 8-10) | **Sí** |

**Stack para la hackathon** (gratuito y sin infraestructura de pago):
- ETL en Python con DuckDB spatial, cargando el INE GeoParquet regional, DEIS, el GTFS, CONASET y los recortes de OSM y Overture.
- Productos en GeoParquet más agregados H3 de resolución 9.
- Tippecanoe para generar PMTiles por región.
- Frontend estático con MapLibre GL JS y deck.gl (H3), y DuckDB-WASM opcional para consultas en el navegador (no probado).
- Supabase gratuito solo para las observaciones de terreno (con estado y evidencia).
- Geocodificación: Photon público o un Photon local para la demo, más caché.

**Stack para escala nacional:**
- Lago en GeoParquet versionado en almacenamiento de objetos.
- PostgreSQL/PostGIS como núcleo, con pgRouting, o Valhalla/OpenTripPlanner (no evaluados) para rutas peatonales con costos de accesibilidad.
- Martin para teselas vivas y PMTiles para las capas base.
- Pelias o Photon autoalojado con OSM y direcciones.
- Orquestación de ingestas con registro de linaje (`ingest_run`).
- API pública GeoJSON/OGC API Features.

### 10.4 Orden sugerido de construcción

1. Capa de demanda: manzanas RM y Censo 2024 → H3.
2. Oferta: DEIS, MINEDUC y GTFS con pathways.
3. Riesgo: atropellos y tsunami.
4. Inversión: BIP con texto completo, más MOP.
5. Panel de cobertura de datos.

## 11. Preguntas que todavía deben investigarse

1. Licencias formales del INE (bucket GCS), MINVU geoide, SENAPRED, CONASET y MINEDUC. ¿Permiten redistribuir datos derivados?
2. ¿Por qué Σ manzanas + entidades (18,23 M) es menor que la población censal total? ¿Qué umbral de supresión o control de divulgación aplica el INE a las celdas pequeñas? (Ver el manual `Manual_uso_cartografia_CPV2024.pdf`, no leído.)
3. Definición exacta de `n_discapacidad` frente a `n_dificultad_*`: ¿es el criterio del Grupo de Washington, "mucha dificultad o no puede"? (Agente 02.)
4. ¿Autoriza MINVU el uso del GeocodeServer `StreetAddressCHL` por terceros? ¿Qué cobertura de direcciones tiene?
5. Endpoint de valores del SINIM: ¿existe una descarga masiva oficial? ¿Funcionan los paquetes comunitarios `mcp-sinim` y `sinim_datos_comunales`?
6. ¿Hay GTFS vigentes fuera de Santiago (Gran Valparaíso, Gran Concepción, Biotrén, EFE regional)? En Mobility Database solo figuran feeds de 2016.
7. ¿Qué significa el campo `AM` en CONASET (¿adulto mayor?)? ¿Con qué precisión de geocodificación se ubicaron los siniestros?
8. ¿Publican los otros 15 GORE servidores ArcGIS similares al de Coquimbo? ¿Hay municipios con catastros de veredas, rampas o luminarias en datos abiertos?
9. Densidad de Mapillary en Chile y licencia efectiva de sus detecciones (requiere token gratuito). Lo verá el agente 08.
10. Contenido del RAR MINEDUC 2026: ¿trae campos de matrícula PIE o NEE, o de infraestructura?
11. Licencias de Overture por tema y verificación de cobertura en Chile para Google Open Buildings.
12. Espacio real disponible y comportamiento de pausa del plan gratuito de Supabase; límites de tamaño de hosting estático para PMTiles nacionales.
13. ¿Existe un servicio oficial de recepciones finales DOM o de permisos de edificación georreferenciados (el INE menciona un visor de "Certificados de Recepción Final y Permisos de Edificación")? Permitiría aproximar el cumplimiento del DS 50 en edificios nuevos.

---

## Notas para otros agentes

- **02 Demografía:** usar `INE GeoParquet` (manzana, 218 columnas) o el FeatureServer `INE_CPV2024/8` con `outStatistics`. Los microdatos en `viv_hog_per_censo2024.zip` (393,6 MB) sirven solo para agregados. SINIM tiene la variable 4561 (PcD en el RSH).
- **04/05 Edificios:** la capa MOP `DA/ACTIVOS_DA/MapServer/1` trae un esquema de evaluación (`EVA_ACC`, `INF_ACC`, `VID_U_ACC`, `EVA_ASC`) útil como modelo, aunque solo tiene 14 registros. Edificios: Overture `height`/`num_floors` cubre ~3-7% en el centro de Santiago. Bienes Nacionales tiene 9.444 predios fiscales con rol. Monumentos: 1.393.
- **06 Calles y movilidad:** GTFS `pathways` (509 ascensores), `levels`; OSM con muy pocas etiquetas de accesibilidad; atropellos de CONASET; vías de evacuación por tsunami. Overpass: usar `maps.mail.ru` con bbox pequeños; las áreas grandes dan 504.
- **07 Inversión:** el DataStore de BIDAT permite búsqueda de texto completo (`q=`). El MOP publica `CODIGO_BIP` con geometría. OCDS es anónimo y CC0. La API v1 requiere ticket.
- **08 Satélites/visión:** Copernicus DEM COG público; Mapillary exige token (error 190); las huellas de Microsoft son datos inferidos (D).
- **11 Optimización:** H3 de resolución 9-10 como unidad común; demanda = Σ dificultades por manzana; costos de suelo vía Bienes Nacionales y rol SII.
- **12 Producto y UX:** el Nominatim público **prohíbe el autocompletado**; usar Photon (permite *typeahead*) o uno autoalojado. Hay que mostrar la cobertura de datos junto a cada puntaje.

**Seguridad y contenido web:** ninguna página consultada contenía instrucciones dirigidas al agente. Solo la política de Nominatim incluye una cláusula sobre uso por LLM, que se respeta citándola de forma destacada (sección 2, hallazgo 10).
