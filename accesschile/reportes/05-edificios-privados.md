# 05 — Edificios privados y equipamientos

**Agente 05 · AccessChile · Investigación del 2026-12-05 (hora de Chile, -03).**
Alcance: supermercados, farmacias, centros comerciales, restaurantes, bancos, edificios residenciales, oficinas, clínicas privadas, hoteles, estacionamientos, comercio y estaciones de servicio.

Archivos de esta misión:
- Informe: `research/reports/05-edificios-privados.md` (este archivo)
- Muestra de datos: `research/data/private_pois_sample.json` (102 POI OSM normalizados más 15 pares MINSAL↔OSM)
- Evidencia y scripts: `research/scratch/05/` (`osm_extract.py`, `osm_coverage.py`, `make_sample.py`, `overture_probe.py`, `coverage_output.txt`, `cobertura_osm.json`, `cobertura_por_comuna.csv` con las 345 comunas, `pois_with_comuna.jsonl`, `minsal_getLocales.json`, `minsal_getLocalesTurnos.json`, `bencina_busqueda_estacion_filtro.json`, `croma_sii_mapas_samples.json`, `overture_providencia.json`, `sernatur_*.html`, `ine_ficha_PE_georref.pdf`, `ms_dataset_links.csv`)

---

## 1. Resumen ejecutivo

En Chile casi no hay datos de accesibilidad de edificios privados, y lo poco que existe es declarativo y está disperso. Medí la cobertura de OpenStreetMap (OSM) en todo el país con el extracto completo de Geofabrik del 2026-12-05: de **32.670 POI** de las 10 categorías principales (supermercados, farmacias, bancos, restaurantes, malls, hoteles, bencineras, clínicas, hospitales y estacionamientos), solo **655 (2,0%)** tienen la etiqueta `wheelchair`. Solo 53 tienen `toilets:wheelchair`. Ninguno de los objetos extraídos tiene `hearing_loop` ni `tactile_paving`. En **230 de las 345 comunas** no hay ni un POI principal con esa etiqueta. Entre las 150 comunas con al menos 50 POI, la mediana de cobertura es **0,8%**. Valparaíso (0,5%) y Concepción (0,7%) están casi en blanco; Las Condes (6,1%) es la comuna grande mejor cubierta.

En cambio, sí existen **registros oficiales que permiten saber cuántos establecimientos hay**, aunque sin datos de accesibilidad. Los probé con consultas reales y sin clave: farmacias MINSAL (1.546 locales en el día consultado, más 278 de turno), Bencina en Línea (1.818 estaciones con coordenadas), SII Mapas vía Croma (destino del predio por rol), conteos de sucursales bancarias de la CMF y permisos de edificación georreferenciados del INE (163.486 registros 2010–2025, sin variable de accesibilidad). El cruce farmacias MINSAL↔OSM a ≤50 m empareja entre 57% (Santiago) y 69% (Providencia) de los locales oficiales.

En lo normativo, verifiqué con Croma dos dictámenes de Contraloría: **E10529N25 (21-01-2025)** y su confirmación **D418N26 (17-09-2026)**. Según ambos, *"el cumplimiento de las normas de accesibilidad universal no es requisito para el otorgamiento de un permiso de edificación ni de su recepción definitiva"*. Por lo tanto, la memoria y el plano de accesibilidad que se presentan a la DOM (OGUC 5.1.6 N°14) no garantizan que el edificio terminado sea accesible. Esto abre un espacio claro para una capa ciudadana de verificación.

En lo legal: OSM (ODbL), Overture Places (CDLA Permissive 2.0), Foursquare OS Places (Apache 2.0) y Google Open Buildings (CC BY 4.0 u ODbL) **se pueden almacenar y reutilizar**. Google Places (`accessibilityOptions`) **solo se puede mostrar**: está prohibido almacenarlo, indexarlo o usar sus coordenadas en análisis punto-en-polígono. Lazarillo y los sitios de bancos y malls **no tienen licencia de reutilización verificada**.

**Recomendación central para el MVP:** construir una capa honesta. Los registros oficiales dan el universo de establecimientos; OSM y la recolección propia dan la accesibilidad observada o declarada. El estado por defecto es "desconocido", y se muestran mapas de cobertura y confianza en vez de puntajes. El caso de alto impacto y fácil de demostrar es "**¿la farmacia de turno de esta noche es accesible?**": la API MINSAL de turnos existe y no pide clave, pero hoy casi ninguna farmacia tiene el dato de accesibilidad.

## 2. Hallazgos principales

1. **Cobertura OSM nacional bajísima (verificado).** El 2,0% de los POI de las 10 categorías principales tiene `wheelchair`. Por categoría: hospitales 10,0%, clínicas 4,1%, malls 4,0%, bancos 3,8%, supermercados 3,3%, farmacias 2,9%, hoteles 2,9%, restaurantes 1,6%, bencineras 1,0% y estacionamientos 0,8%. Edificios de departamentos (`building=apartments`): 19 de 19.821 (0,1%). Oficinas: 1,5%.
2. **Faltan dimensiones no motoras (verificado).** `hearing_loop`, `tactile_paving` y `ramp` suman 0 en los 85.470 objetos extraídos (20 categorías de POI más nodos `entrance`). `door` y `automatic_door` solo aparecen en nodos `entrance` (198 y 1). Entre los objetos extraídos, `wheelchair:description` aparece en 5, 3 de ellos en alemán, y `check_date:wheelchair` en 4. Hoy no se puede decir nada de discapacidad visual, auditiva o cognitiva en el comercio a partir de OSM.
3. **Gran desigualdad territorial y sesgo de mapeadores (verificado).** Pedro Aguirre Cerda aparece con 46,9% de cobertura porque tiene 32 estacionamientos etiquetados, lo que probablemente es trabajo de una sola persona. La Pintana tiene 0 de 57. Una métrica comunal ingenua confundiría actividad de mapeo con accesibilidad real.
4. **Hay registros oficiales para el denominador (verificado).** MINSAL `getLocales.php` (1.546 farmacias) y `getLocalesTurnos.php` (278 de turno el 2026-12-05) responden sin clave. Bencina en Línea `api.bencinaenlinea.cl/api/busqueda_estacion_filtro` entrega 1.818 estaciones; el campo `servicios` existe, pero sus 3.297 entradas son nulas. Ninguna fuente incluye accesibilidad. OSM tiene 1.825 bencineras, casi igual que el registro oficial (1.818).
5. **El registro MINSAL está incompleto (verificado).** El día consultado devolvió 0 farmacias en Concepción y Antofagasta, y 2 en Temuco, mientras OSM tiene 94, 34 y 85. En Santiago coinciden: MINSAL 193 y OSM 192. 39 registros vienen sin coordenadas y algunos tienen coordenadas mal formadas (por ejemplo `"-33.44544848936906,"`).
6. **Google Places tiene el campo pero no se puede almacenar (verificado en documentación).** `accessibilityOptions` trae 4 booleanos: `wheelchairAccessibleParking`, `wheelchairAccessibleEntrance`, `wheelchairAccessibleRestroom` y `wheelchairAccessibleSeating`. Se cobra en el SKU Pro: Place Details Pro cuesta US$17 por 1.000 consultas (5.000 gratis al mes) y Nearby/Text Search Pro US$32 por 1.000 (5.000 gratis al mes). La política prohíbe "pre-fetch, index, store" y usar "Places latitude and longitude values as input for point-in-polygon analysis". Solo `place_id` se puede guardar indefinidamente y lat/lng por 30 días como máximo. No pude medir la cobertura real de Google en Chile porque no hay clave.
7. **Overture y Foursquare: muchos lugares, ninguna accesibilidad (verificado).** Overture Places (release 2026-11-18.0) devuelve 25.971 lugares en un bbox de Providencia. En ese mismo bbox hay 1.702 restaurantes Overture contra 624 en OSM, y 333 hoteles contra 99. Pero su esquema (18 columnas, confirmadas por consulta) no tiene ningún campo de accesibilidad. Foursquare OS Places tampoco. El atributo `wheelchair_accessible` de Foursquare solo aparece en Premium (de pago; precio no verificado).
8. **Las certificaciones públicas son casi inexistentes como datos (verificado).** El buscador de SERNATUR muestra solo **7 alojamientos y 2 restaurantes con "Sello Accesibilidad" en todo Chile**, frente a unos 44.700 prestadores registrados según su portal. El listado de Sello Chile Inclusivo dice "vigentes a 2018", tiene unas 31 instituciones (la mayoría públicas) y no está estructurado ni georreferenciado.
9. **El permiso de edificación no verifica la accesibilidad (verificado con Croma, Contraloría).** Lo establecen los dictámenes E10529N25 y D418N26. El expediente de accesibilidad (plano y memoria, OGUC 5.1.6 N°14) existe en cada DOM, pero no es público en forma estructurada. DOM en Línea exige ClaveÚnica y no ofrece una API pública. Desde la Ley 21.718/21.826 (art. 116 bis C LGUC, circular DDU 555) los municipios deben publicar cada mes en su sitio web el listado y copia de los permisos otorgados. Eso permitiría detectar edificios nuevos que deben cumplir el art. 4.1.7 de la OGUC.
10. **Algunas cadenas declaran accesibilidad por sucursal (verificado parcialmente).** Banco Santander muestra por sucursal "Mesón atención accesible, Rampa, Caja accesible, Atención ejecutivo (P1), Baño PcD". BCI tiene un filtro "Accesible". BancoEstado tiene un localizador "Sucursales Accesibles". Parque Arauco publica estacionamientos accesibles, baños accesibles y préstamo de sillas de ruedas. No encontré un endpoint JSON reutilizable y no revisé los términos de uso de esos sitios.

## 3. Fuentes verificadas

| Fuente | Organismo | URL exacta | Clasif. | Fecha consulta |
|---|---|---|---|---|
| Extracto OSM Chile (PBF, snapshot `chile-261205`, 353.342.584 B) | Geofabrik / OSM | https://download.geofabrik.de/south-america/chile-latest.osm.pbf | C | 2026-12-05 |
| Overpass API (espejos) | private.coffee / kumi.systems / mail.ru | https://overpass.private.coffee/api/interpreter ; https://overpass.kumi.systems/api/interpreter ; https://maps.mail.ru/osm/tools/overpass/api/interpreter | E (fallaron) | 2026-12-05 |
| Licencia OSM (ODbL) | OSMF | https://www.openstreetmap.org/copyright/es | — | 2026-12-05 |
| API farmacias (locales del día) | MINSAL | https://midas.minsal.cl/farmacia_v2/WS/getLocales.php | B | 2026-12-05 |
| API farmacias de turno | MINSAL | https://midas.minsal.cl/farmacia_v2/WS/getLocalesTurnos.php | B | 2026-12-05 |
| API Bencina en Línea (no documentada, usada por la web) | CNE | https://api.bencinaenlinea.cl/api/busqueda_estacion_filtro | B | 2026-12-05 |
| API CNE oficial | CNE | https://api.cne.cl/v3/combustibles/vehicular/estaciones | E (404 sin token) | 2026-12-05 |
| SII Mapas por rol (vía Croma `sii_mapas_property`) | SII | herramienta Croma; roles 13101-1-1, 15103-18-1, 13101-100-1 | B | 2026-12-05 |
| API CMF (bancos) | CMF | https://api.cmfchile.cl/api-sbifv3/recursos_api/bancos?formato=json | E (exige API key) | 2026-12-05 |
| Sucursales y personas por comuna e institución | CMF | https://www.cmfchile.cl/portal/estadisticas/617/w3-propertyvalue-29567.html (BEST: https://www.best-cmf.cl/best-cmf/#!/reportesintegrados) | B (no descargado) | 2026-12-05 |
| Permisos de edificación (página) | INE | https://www.ine.gob.cl/estadisticas-por-tema/industria-energia-y-construccion/permisos-de-edificacion | B | 2026-12-05 |
| Ficha PE georreferenciados 2010–2025 | INE | https://geodatos.ine.cl/Geografia_APPS/Fichas_GDA/Ficha_base_datos_PE_2010_2doSemestre2025.pdf | B | 2026-12-05 |
| DOM en Línea | MINVU | https://www.minvu.gob.cl/dom-en-linea/ ; https://domenlinea.minvu.cl/ | E (ClaveÚnica) | 2026-12-05 |
| Circular DDU 555 (Ley 21.826, publicidad de permisos) | MINVU | https://www.minvu.gob.cl/wp-content/uploads/2019/06/DDU-555.pdf | A (norma) | 2026-12-05 |
| Formulario solicitud PE obra nueva (memoria y plano de accesibilidad) | MINVU | https://www.minvu.gob.cl/wp-content/uploads/2019/07/FORMULARIO-2-3.1..pdf | B | 2026-12-05 |
| Dictamen E10529N25 | Contraloría | https://www.contraloria.cl/pdfbuscador/dictamenes/E10529N25/html | A | 2026-12-05 |
| Dictamen D418N26 | Contraloría | https://www.contraloria.cl/pdfbuscador/dictamenes/D418N26/html | A | 2026-12-05 |
| Buscador de servicios turísticos (filtro `nselloaccesible`) | SERNATUR | https://serviciosturisticos.sernatur.cl/resultado.php?page=1&nombre=&tipo_servicio=1&comuna_nombre=&nselloaccesible=v | B | 2026-12-05 |
| Compromiso Turismo Accesible | SERNATUR | https://turismoaccesible.sernatur.cl/ | B | 2026-12-05 |
| Datasets SERNATUR en datos.gob.cl (actualizados en 2015) | SERNATUR | https://datos.gob.cl/organization/servicio-nacional-de-turismo | E (desactualizado) | 2026-12-05 |
| Sello Chile Inclusivo, instituciones reconocidas | SENADIS | https://sellochileinclusivo.senadis.cl/instituciones/instituciones.html | E (2018) | 2026-12-05 |
| Google Places: política de almacenamiento | Google | https://developers.google.com/maps/documentation/places/web-service/policies | — | 2026-12-05 |
| Google Places: `AccessibilityOptions` | Google | https://developers.google.com/maps/documentation/places/web-service/reference/rest/v1/places | E (sin clave) | 2026-12-05 |
| Google Maps Platform: precios / SKU | Google | https://developers.google.com/maps/billing-and-pricing/pricing ; https://developers.google.com/maps/billing-and-pricing/sku-details/places | — | 2026-12-05 |
| Google Maps Service Specific Terms | Google | https://cloud.google.com/maps-platform/terms/maps-service-terms | — | 2026-12-05 |
| accessibility.cloud API | Sozialhelden | https://www.accessibility.cloud/place-infos.json (401 sin token) | E | 2026-12-05 |
| Términos accessibility.cloud (traducción) | Sozialhelden | https://github.com/sozialhelden/accessibility-cloud/blob/master/app/docs/terms-for-signup-english.md | — | 2026-12-05 |
| Wheelmap FAQ (datos en OSM, ODbL) | Sozialhelden | https://news.wheelmap.org/en/faq/ | C | 2026-12-05 |
| Overture: atribución y licencias | Overture Maps Foundation | https://docs.overturemaps.org/attribution/ | — | 2026-12-05 |
| Overture Places (release 2026-11-18.0) | Overture | s3://overturemaps-us-west-2/release/2026-11-18.0/theme=places/type=place/ (catálogo: https://stac.overturemaps.org/catalog.json) | C | 2026-12-05 |
| Foursquare OS Places, esquema | Foursquare | https://docs.foursquare.com/data-products/docs/places-os-data-schema | C | 2026-12-05 |
| Foursquare Places Pro/Premium | Foursquare | https://docs.foursquare.com/fsq-developers-places/reference/response-fields | E (pago) | 2026-12-05 |
| Google Open Buildings v3 | Google Research | https://sites.research.google/gr/open-buildings/ | D | 2026-12-05 |
| Microsoft Global ML Building Footprints (índice) | Microsoft | https://minedbuildings.z5.web.core.windows.net/global-buildings/dataset-links.csv | E (Chile no listado) | 2026-12-05 |
| Lazarillo (política de privacidad; T&C con 404) | Lazarillo Tec SpA | https://lazarillo.app/es/politicas-de-privacidad/ ; https://lazarillo.app/es/terminos-y-condiciones/ (404) | E | 2026-12-05 |
| Sucursales Santander (atributos accesibles) | Banco Santander | https://banco.santander.cl/sucursales-santander | B | 2026-12-05 |
| BCI Accesible, FAQ | BCI | https://www.bci.cl/accesible/preguntas-frecuentes/ | B | 2026-12-05 |
| BancoEstado, red de atención y sucursales accesibles | BancoEstado | https://cajavecina.gisgeoresearch.com/ | B (no probado a fondo) | 2026-12-05 |
| Parque Arauco: servicios accesibles | Parque Arauco | https://www.parquearauco.cl/servicios | B | 2026-12-05 |

## 4. Datos efectivamente disponibles

### 4.1 Tabla de licencias: qué se puede almacenar, qué solo mostrar y qué está prohibido

| Fuente | Accesibilidad que trae | ¿Almacenar? | ¿Redistribuir / mostrar? | Prohibido / condiciones | Costo / límites |
|---|---|---|---|---|---|
| **OSM** (ODbL 1.0) | `wheelchair`, `toilets:wheelchair`, `wheelchair:description`, `capacity:disabled`, `entrance`, `door`, `ramp`, `hearing_loop`, `tactile_paving` | **Sí** | **Sí**, con atribución "© OpenStreetMap contributors" y enlace a la licencia | Si se publica una base derivada, debe ser ODbL (*share-alike*). No mezclar con datos de Google al mapear. | Gratis. Overpass públicos sin SLA (hoy caídos); el PBF de Geofabrik se actualiza a diario. |
| **Wheelmap** | Sus datos de `wheelchair` se escriben en OSM | **Sí** (vía OSM) | **Sí** (ODbL) | Igual que OSM | Gratis |
| **accessibility.cloud** | A11yJSON; varía según proveedor | **Depende de la fuente**: cada proveedor fija sus derechos de uso | Según la licencia de cada fuente | Requiere registro y token. Más de 10.000 consultas o 500 MB al día requieren permiso. Gratis para organizaciones sin fines de lucro. | Token obligatorio (HTTP 401 sin él). No me registré. |
| **Google Places API (New)** | `accessibilityOptions` (4 booleanos) | **No** (solo `place_id` indefinido; lat/lng ≤30 días) | **Solo mostrar** dentro de la app, con atribución "Google Maps" | No hacer pre-fetch, indexar, almacenar ni redistribuir. No usar lat/lng en punto-en-polígono. No crear contenido derivado. | Pro: Details US$17/1.000; Nearby/Text Search US$32/1.000; 5.000 gratis al mes por SKU. |
| **Overture Places** | Ninguna | **Sí** | **Sí** (CDLA Permissive 2.0; Foursquare Apache 2.0; AllThePlaces CC0) | Atribución "Overture Maps Foundation" | Gratis (S3/Azure, GeoParquet) |
| **Foursquare OS Places** | Ninguna | **Sí** | **Sí** (Apache 2.0) | Conservar el aviso NOTICE | Gratis. Premium con `wheelchair_accessible`: precio y términos no verificados. |
| **Lazarillo** | Datos propios de accesibilidad e interiores (no verificado) | **No** sin acuerdo | No | Sin API pública ni T&C localizables (404) | Modelo B2B, no verificado |
| **MINSAL farmacias** | Ninguna | **Sí, con cautela**: información pública, pero no encontré licencia explícita | Sí, citando MINSAL | No sobrecargar el endpoint | Gratis, sin clave |
| **Bencina en Línea** (endpoint de la web) | Ninguna (`servicios` nulos) | Para prueba sí; para producción usar la API oficial de la CNE | Citando CNE | Endpoint no documentado y sin términos verificados | Gratis. La API oficial pide token. |
| **SII Mapas** (Croma) | Ninguna (destino, superficies, avalúo) | Datos agregados o derivados (destino) | Sí, en forma agregada | Una consulta por rol, no masiva. Evitar exponer avalúos de viviendas de personas naturales. | Croma: caché de 30 días |
| **INE PE georreferenciados** | Ninguna | **Sí** (dato estadístico público) | Sí, citando INE | Sin número de permiso desde 30-12-2020 (secreto estadístico) | Gratis |
| **Google Open Buildings v3** | Ninguna (solo huella) | **Sí** | **Sí** (CC BY 4.0 u ODbL, a elección) | Atribución | Gratis |
| **Sitios de cadenas** (Santander, BCI, BancoEstado, malls) | Declarada por la empresa | **No verificado**: requiere revisar términos o pedir permiso | Enlazar u mostrar con fuente | Scraping masivo no recomendado | — |
| **SERNATUR** (buscador) | "Sello Accesibilidad" (binario) | Sí (información pública; licencia no verificada) | Citando SERNATUR | Consultas puntuales | Gratis |

### 4.2 Campos útiles por fuente (comprobados)
- **OSM (PBF):** id, coordenadas, nombre, marca (`brand`, `brand:wikidata`), operador, `operator:type` (solo en 6% de clínicas y hospitales), dirección, más las etiquetas de accesibilidad indicadas. `capacity:disabled` está en 188 estacionamientos, con valores como `1` (58), `0` (36), `2` (24), `yes` (6) y `no` (4). Nodos `entrance=*`: 3.550, de los cuales 202 tienen `wheelchair` y 198 tienen `door`.
- **MINSAL `getLocales`:** `local_id, local_nombre, comuna_nombre, localidad_nombre, local_direccion, funcionamiento_hora_apertura, funcionamiento_hora_cierre, local_telefono, local_lat, local_lng, funcionamiento_dia, fk_region, fk_comuna, fk_localidad, fecha`. `fk_region` usa códigos internos, no los del INE.
- **Bencina en Línea:** `id, marca, direccion, latitud, longitud, region, comuna, electrolinera_bandera` (43 electrolineras), `gasolinera_bandera, combustibles[precio, tipo_atencion], servicios[] (nulos), horario, atenciones`.
- **SII Mapas:** `rol, address, zone, land_use` (por ejemplo `COMERCIO`), `appraisal_*, land_area, built_area_m2, latitude, longitude, valuation_period, homogeneous_area`.
- **INE PE georreferenciados:** `COD_REG, GLOSA_REGION, COD_COMUNA, GLOSA_COMUNA, AÑO, CANTIDAD_UNIDAD, NUM_PISOS, GLOSA_DESTINO, USO_DESTINO, SUPERFICIE, PRECISION`. Son 163.486 registros válidos (2010–2025) en capitales regionales y provinciales y comunas de más de 50.000 habitantes. No tienen variable de accesibilidad.
- **Overture Places:** `id, geometry, confidence, websites, emails, socials, phones, brand, addresses, names, sources, operating_status, basic_category, taxonomy, version, bbox, theme, type`.

## 5. Pruebas de acceso realizadas

| # | Comando o consulta | Fecha y hora (-03) | Resultado real |
|---|---|---|---|
| 1 | `curl https://overpass.private.coffee/api/status` y `.../kumi.systems/api/status` | 2026-12-05 20:15 | HTTP 500 en ambos |
| 2 | Overpass `rel[boundary=administrative][admin_level=8][name=Providencia](bbox);out tags;` en private.coffee | 20:16 | HTTP 200 con error `runtime error: open64: 2 No such file or directory /opt/osm/db//osm3s_osm_base Unix_Socket::7` |
| 3 | Lo mismo en kumi.systems | 20:16 | Mismo error `open64: 2 ...` |
| 4 | `overpass-api.de` / `maps.mail.ru` / `overpass.osm.ch` | 20:16–20:17 | 000 (sin conexión) / 504 Gateway Time-out / 200 (pero solo cubre Suiza) |
| 5 | Reintento en private.coffee tras 20 s | 20:19 | HTTP 000 tras 9,9 s |
| 6 | `curl -L https://download.geofabrik.de/south-america/chile-latest.osm.pbf` (redirige a `chile/chile-261205.osm.pbf`) | 20:17–20:24 | OK, 353.342.584 B |
| 7 | `venv/bin/python osm_extract.py chile-latest.osm.pbf` (pyosmium 4.3.2, índice `sparse_file_array`) | 20:24–20:28 | `{'nodes': 45179, 'ways': 40209, 'rel_areas': 82}`, 546 áreas administrativas, 3 min 56 s |
| 8 | `osm_coverage.py` (STRtree con 345 comunas con `dpachile:id`) | 20:29 | 85.470 POI, 1.050 sin comuna, 345 comunas con POI, 230 sin ningún `wheelchair` |
| 9 | `curl https://midas.minsal.cl/farmacia_v2/WS/getLocales.php` | 20:18 | HTTP 200, 667.024 B, 1.546 registros, todos con `funcionamiento_dia=sabado` y fecha `05-12-26` |
| 10 | `curl .../getLocalesTurnos.php` | 20:18 | HTTP 200, 119.953 B, 278 registros |
| 11 | `.../getLocalesRegion.php?id_region=10`, `getComunasRegion.php`, `getRegiones.php` | 20:19 | 404 Not Found (supuse esos endpoints; no existen) |
| 12 | `make_sample.py`: cruce MINSAL↔OSM ≤50 m (haversine) | 20:31 | Santiago 108/188, Providencia 44/64, Las Condes 54/92, Valparaíso 13/19, Viña del Mar 16/38, Temuco 1/1. Con `wheelchair`: 2, 10, 7, 0, 0, 0 |
| 13 | `curl --compressed https://api.bencinaenlinea.cl/api/busqueda_estacion_filtro` | 20:33 | HTTP 200, JSON de 3.948.282 B descomprimido, 1.818 estaciones |
| 14 | `curl https://api.cne.cl/v3/combustibles/vehicular/estaciones` | 20:32 | Página HTML "No encontrado" (requiere token o ruta distinta) |
| 15 | `curl https://api.cmfchile.cl/api-sbifv3/recursos_api/bancos?formato=json` | 20:32 | HTTP 422 `"API key no ha sido suministrada"` |
| 16 | Croma `sii_mapas_property {comuna:"15103", block:18, lot:1}` | 20:19 | **Rechazada por el sistema de permisos**: "Tool execution was rejected: User rejected this tool call" |
| 17 | Croma `sii_mapas_property {comuna:"13101", block:100, lot:1}` | 20:19 | `found: false` |
| 18 | Croma `sii_mapas_property {comuna:"Santiago", block:1, lot:1}` | 20:19 | `found: true`, `land_use: COMERCIO`, avalúo 131.049.056, lat -33.436995 |
| 19 | Croma `sii_mapas_property {comuna:"Providencia", block:18, lot:1}` | 20:19 | `found: true`, `served_from: copy`, `land_use: COMERCIO` |
| 20 | `curl https://www.accessibility.cloud/place-infos.json?latitude=-33.4372&longitude=-70.6506&accuracy=500&limit=3` | 20:25 | HTTP 401 `"Please supply a token."` |
| 21 | `curl https://wheelmap.org/` | 20:25 | HTTP 403 |
| 22 | duckdb `read_parquet('s3://overturemaps-us-west-2/release/2026-11-18.0/theme=places/type=place/*')` con filtro de bbox `(-70.64,-33.45,-70.58,-33.41)` | 20:41–20:44 | 25.971 lugares en 152 s; columnas sin accesibilidad |
| 23 | `curl https://minedbuildings.z5.web.core.windows.net/global-buildings/dataset-links.csv` y búsqueda de "chile" | 20:35 | HTTP 200, 1.818.235 B, **0 filas de Chile** (Argentina sí aparece) |
| 24 | SERNATUR `resultado.php?...&nselloaccesible=v` (alojamiento, restaurantes, Temuco) | 20:38–20:39 | 7 alojamientos y 2 restaurantes en el país; 0 en Temuco (que tiene 68 alojamientos registrados sin filtro) |
| 25 | Croma `contraloria_cl_dictamen E10529N25` y `D418N26` | 20:35 | Ambos `found: true`; texto citado en §2 |
| 26 | Croma `extract_markdown` en https://lazarillo.app/es/terminos-y-condiciones/ | 20:37 | Error "No readable content"; curl confirma 404 |
| 27 | Santander: búsqueda del JSON de sucursales en el HTML | 20:40 | Solo encontré la plantilla Vue con `sucursal.accesibilidad`; endpoint JSON no identificado |

## 6. Ejemplos reales

**Cobertura OSM nacional por categoría (PBF `chile-261205`).** Un POI cuenta en cada categoría que le corresponde; la fila "Total" no repite POI.

| Categoría (etiqueta OSM) | POI | con `wheelchair` | % | yes | limited | no | `toilets:wheelchair` |
|---|---:|---:|---:|---:|---:|---:|---:|
| supermarket (`shop=supermarket`) | 2.604 | 85 | 3,3% | 75 | 7 | 3 | 8 |
| pharmacy (`amenity=pharmacy`) | 2.861 | 82 | 2,9% | 62 | 13 | 4 | 5 |
| bank (`amenity=bank`) | 1.635 | 62 | 3,8% | 49 | 4 | 9 | 0 |
| restaurant | 8.989 | 145 | 1,6% | 65 | 36 | 44 | 11 |
| mall (`shop=mall`) | 495 | 20 | 4,0% | 18 | 1 | 1 | 7 |
| hotel (`tourism=hotel`) | 2.061 | 59 | 2,9% | 39 | 6 | 14 | 1 |
| fuel | 1.825 | 19 | 1,0% | 16 | 3 | 0 | 0 |
| clinic (`amenity=clinic` o `healthcare=clinic`) | 1.538 | 63 | 4,1% | 61 | 1 | 0 | 2 |
| hospital | 369 | 37 | 10,0% | 35 | 2 | 0 | 5 |
| parking | 10.306 | 84 | 0,8% | 64 | 13 | 7 | 14 |
| **Total 10 categorías principales** | **32.670** | **655** | **2,0%** | 484 | 86 | 81 | 53 |
| fast_food + cafe | 6.896 | 134 | 1,9% | 82 | 24 | 26 | 7 |
| convenience | 6.785 | 84 | 1,2% | 26 | 23 | 35 | 5 |
| department_store | 419 | 21 | 5,0% | 18 | 2 | 1 | 2 |
| atm | 1.287 | 16 | 1,2% | 14 | 1 | 1 | 1 |
| otros alojamientos (motel, hostel, guest_house, apartment) | 3.092 | 41 | 1,3% | 5 | 10 | 26 | 0 |
| dentist + doctors | 3.023 | 58 | 1,9% | 48 | 6 | 1 | 0 |
| office=* | 6.468 | 99 | 1,5% | 57 | 11 | 13 | 1 |
| toilets | 1.582 | 341 | 21,6% | 236 | 40 | 56 | — |
| building=apartments | 19.821 | 19 | 0,1% | 13 | 4 | 2 | 0 |
| entrance=* (nodos) | 3.550 | 202 | 5,7% | 133 | 16 | 31 | — |

**Cobertura por comuna** (formato: con `wheelchair` / total (%)). Incluye las 6 comunas pedidas más Las Condes y La Pintana como contraste socioeconómico.

| Categoría | Santiago | Providencia | Las Condes | Valparaíso | Concepción | Temuco | Antofagasta | La Pintana |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| supermarket | 2/58 (3,4%) | 7/29 (24,1%) | 6/29 (20,7%) | 1/31 (3,2%) | 2/56 (3,6%) | 2/60 (3,3%) | 1/26 (3,8%) | 0/3 |
| pharmacy | 2/192 (1,0%) | 6/105 (5,7%) | 12/125 (9,6%) | 0/47 | 0/94 | 6/85 (7,1%) | 3/34 (8,8%) | 0/4 |
| bank | 2/136 (1,5%) | 3/58 (5,2%) | 13/106 (12,3%) | 0/29 | 0/35 | 1/25 (4,0%) | 1/27 (3,7%) | 0/2 |
| restaurant | 17/608 (2,8%) | 12/451 (2,7%) | 7/273 (2,6%) | 2/234 (0,9%) | 0/143 | 4/173 (2,3%) | 8/138 (5,8%) | 0/11 |
| mall | 2/24 (8,3%) | 2/9 (22,2%) | 4/22 (18,2%) | 0/7 | 0/10 | 0/10 | 1/6 (16,7%) | 0/0 |
| hotel | 1/101 (1,0%) | 0/70 | 3/32 (9,4%) | 0/46 | 0/24 | 2/24 (8,3%) | 3/34 (8,8%) | 0/0 |
| fuel | 0/29 | 0/22 | 0/20 | 0/31 | 0/29 | 0/30 | 0/30 | 0/5 |
| clinic | 2/36 (5,6%) | 1/46 (2,2%) | 1/28 (3,6%) | 0/30 | 3/40 (7,5%) | 1/26 (3,8%) | 1/36 (2,8%) | 0/7 |
| hospital | 1/5 (20%) | 5/12 (41,7%) | 0/5 | 0/4 | 0/4 | 4/6 (66,7%) | 1/8 (12,5%) | 0/0 |
| parking | 1/223 (0,4%) | 0/180 | 7/234 (3,0%) | 0/132 | 0/309 | 12/214 (5,6%) | 2/318 (0,6%) | 0/25 |
| **Total** | **30/1.412 (2,1%)** | **36/982 (3,7%)** | **53/874 (6,1%)** | **3/591 (0,5%)** | **5/744 (0,7%)** | **32/652 (4,9%)** | **21/657 (3,2%)** | **0/57 (0%)** |

Distribución yes / limited / no / `toilets:wheelchair` del total por comuna: Santiago 16/8/6/1 · Providencia 22/3/11/5 · Las Condes 44/5/4/5 · Valparaíso 1/1/1/1 · Concepción 5/0/0/0 · Temuco 11/13/8/23 · Antofagasta 7/7/7/3 · La Pintana 0/0/0/0. Las 345 comunas están en `scratch/05/cobertura_por_comuna.csv`.

**Registros concretos:**
- OSM `node/2026340014`: supermercado Santa Isabel (operador Cencosud), Av. José Joaquín Prieto Vial 5531, Pedro Aguirre Cerda, `wheelchair=yes`. Sin dato de baño ni descripción.
- Descripciones textuales reales en OSM: "Tiene escalones al ingreso y baño en planta baja."; "Por seguridad no intentar el acceso por la rampa instalada". La segunda muestra que la existencia de una rampa no equivale a accesibilidad.
- MINSAL: `{"local_id":"3","local_nombre":"CRUZ VERDE","comuna_nombre":"LIMACHE","local_direccion":"URMENETA 99","funcionamiento_hora_apertura":"08:30:00","funcionamiento_hora_cierre":"18:30:00","local_lat":"-32.9849921792696","local_lng":"-71.2757177058683"}`. No trae ningún campo de accesibilidad.
- Bencina en Línea: `{"id":29,"marca":5,"direccion":"VIVAR 402","comuna":"Iquique","servicios":[{"id":null,"nombre":null}], "combustibles":[{"nombre_largo":"Gasolina 93","precio":"1620.000","tipo_atencion_nombre":"AutoServicio"}]}`.
- SII: rol 13101-1-1 → `ALAMEDA LIB. B. OHIGGINS 3 LC 1`, `land_use: COMERCIO`, `built_area_m2: 0`, que es un dato de superficie poco confiable para locales.
- SERNATUR "Sello Accesibilidad", alojamientos: ECO HOTEL (Maule), HOTEL ALMASUR PROVIDENCIA, NOVOTEL SANTIAGO PROVIDENCIA, NOVOTEL SANTIAGO LAS CONDES, Cabañas Quebrada del Colibrí (Valparaíso), HOTEL NOVAPARK, Hostería RANCHO EL AÑIL. Restaurantes: RANCHO EL AÑIL y El teatrillo (RM).
- Santander (declarado en su web): las sucursales accesibles indican "Mesón atención accesible, Rampa, Caja accesible, Atención ejecutivo (P1), Baño PcD".
- Overture contra OSM en el mismo bbox de Providencia: restaurantes 1.702 vs 624; hoteles 333 vs 99; farmacias 198 vs 172; bancos/financieros 648 (`financial_service`) vs 109 bancos OSM. Hospitales 255 vs 15: probablemente Overture clasifica consultas como hospital (no verificado).

## 7. Cobertura geográfica

- **OSM:** todo Chile, con calidad muy desigual. Mejor cubiertas: Las Condes (6,1%), Vitacura (6,3%), Quilpué (7,9%), Puerto Varas (8,4%), Temuco (4,9%), además de Pedro Aguirre Cerda (46,9%, anomalía explicada en §2.3). Casi en blanco: Valparaíso (0,5%), Concepción (0,7%), Puerto Montt (0,7%), Arica (0,8%), Rancagua (0,9%). Hay 1.050 POI que no caen en ninguna comuna (costa, fronteras o geometrías incompletas).
- **MINSAL:** nacional en teoría, pero la respuesta del día está concentrada en `fk_region=7` (1.015 de 1.546, presumiblemente la RM). Faltan Concepción y Antofagasta.
- **Bencina en Línea:** las 16 regiones (RM 505, Valparaíso 195, Maule 165, Biobío 164, …). La comuna de Santiago aparece como "Santiago Centro".
- **INE PE georreferenciados:** solo capitales regionales y provinciales, comunas de más de 50.000 habitantes y sus conurbaciones (más Vicuña, Puerto Varas y Pucón desde 2025).
- **SII Mapas:** nacional, pero una consulta por rol.
- **SERNATUR "Sello Accesibilidad":** concentrado en la RM (7 de 9).
- **Microsoft building footprints:** Chile no figura en el índice. **Google Open Buildings v3:** incluye CHL (no medí la cobertura dentro del país).

## 8. Limitaciones

1. **Una etiqueta OSM no es una verificación.** `wheelchair=yes` es una declaración colaborativa, sin fecha de revisión: solo 4 objetos tienen `check_date:wheelchair`. No equivale a cumplir el DS 50 ni la OGUC 4.1.7.
2. **Ausencia de dato ≠ inaccesible.** El 98% de los POI debe mostrarse como "desconocido".
3. **OSM no distingue público de privado** en clínicas y hospitales: `operator:type` solo aparece en unos 115 de 1.907. "clinic" incluye CESFAM públicos.
4. **Posibles duplicados nodo/vía** del mismo establecimiento: no los dedupliqué, y el sesgo sería menor.
5. **Overpass no estuvo disponible.** Usé el PBF completo (más robusto), pero eso exige unos 4 minutos de procesamiento y unos 2 GB de disco temporal (índice de ubicaciones de 973 MB).
6. **MINSAL:** solo entrega los locales con horario del día consultado, la cobertura regional es incompleta, las coordenadas a veces están mal formadas, no hay licencia explícita y no encontré documentación pública de la API.
7. **Bencina en Línea:** el endpoint no está documentado y puede cambiar. La API oficial de la CNE requiere token (no probado).
8. **CMF:** solo publica conteos agregados por comuna (no descargados en esta sesión). Las direcciones de sucursales estaban en un archivo trimestral cuyo último dato conocido es de dic-2012 (según el extracto de búsqueda; no verificado). La API requiere clave.
9. **INE PE:** sin variable de accesibilidad y sin número de permiso ni de recepción final desde 2020, por lo que no se puede enlazar con expedientes municipales. No descargué el GDB/SHP (no localicé el enlace directo).
10. **El expediente de accesibilidad de la DOM no es accesible en forma estructurada.** Habría que pedirlo por Ley 20.285 caso a caso.
11. **Google Places:** no probado (sin clave). La cobertura de `accessibilityOptions` en Chile es desconocida y legalmente no sirve como base de análisis territorial.
12. **Lazarillo:** no encontré API ni términos. No verificado.
13. **Croma:** la primera llamada a `sii_mapas_property` fue rechazada por el sistema de permisos; las tres siguientes funcionaron.

## 9. Oportunidades de innovación

1. **Mapa nacional de "desiertos de información de accesibilidad".** 230 de 345 comunas sin un solo dato, con mediana de 0,8%. Es un hallazgo potente para el jurado (impacto y creatividad) que se calcula en minutos desde el PBF. Muestra confianza en vez de inventar puntajes.
2. **Fusión de denominador oficial y numerador colaborativo.** MINSAL (farmacias), Bencina en Línea (estaciones), SERNATUR (alojamientos y restaurantes), CMF (sucursales por comuna) y SII (destino `COMERCIO`) dicen qué existe; OSM y los relevamientos propios dicen qué tan accesible es. Ya probé el emparejamiento espacial: 57–69% de farmacias a ≤50 m.
3. **"Farmacia de turno accesible" (caso de impacto directo).** `getLocalesTurnos.php` entrega cada día las 278 farmacias de turno, que de noche suelen ser la única opción en la comuna. Cruzarlas con datos de accesibilidad, o priorizar su relevamiento, resuelve una necesidad crítica para personas con discapacidad, personas mayores y cuidadores.
4. **Fila de auditoría de edificios nuevos.** La Ley 21.718/21.826 (art. 116 bis C LGUC) obliga a cada municipio a publicar mensualmente en la web el listado y copia de los permisos. Combinada con los dictámenes E10529N25 y D418N26 (la DOM no verifica accesibilidad al otorgar el permiso ni al recepcionar), esto permite generar una lista de edificios recién autorizados de uso público o colectivo que conviene verificar en terreno. Es una propuesta muy alineada con la CChC.
5. **Relevamiento con esquema compatible con OSM y A11yJSON**, que incluya dimensiones no motoras: bucle magnético, pavimento podotáctil, señalética en braille o alto contraste, sala de baja estimulación, personal con lengua de señas (BCI ya ofrece videollamada en LSCh). Devolver lo relevado a OSM respeta el *share-alike* y hace crecer el bien común.
6. **Capa "declarada por la empresa"** a partir de bancos (Santander, BCI, BancoEstado) y malls, separada visualmente de la capa "observada", con invitación a las cadenas a publicar datos abiertos.
7. **Estacionamientos para personas con discapacidad:** 188 estacionamientos con `capacity:disabled` y 93 `parking_space=disabled` en OSM. Se pueden comparar con la exigencia de la OGUC según capacidad y medir brechas en malls y supermercados.
8. **Brecha turística medible:** 9 servicios con Sello Accesibilidad frente a unos 44.700 prestadores registrados. Es un indicador simple y verificable.

## 10. Recomendaciones para el MVP

1. **Ingesta OSM desde el PBF de Geofabrik** (diario, unos 4 minutos con pyosmium), no desde Overpass público. Mantener la atribución ODbL y publicar la base derivada bajo ODbL.
2. **Modelo de datos por característica** con estado `presente | ausente | parcial | desconocido | no aplica`, tipo de evidencia `declarada_colaborativa | declarada_empresa | observada_relevamiento | normativa_verificada`, fuente, licencia y fecha. Por defecto: `desconocido`.
3. **Tres verticales con universo oficial:** farmacias (MINSAL, con turnos), estaciones de servicio (Bencina en Línea y luego la API oficial de la CNE) y bancos (OSM más conteos CMF por comuna). Complementar supermercados y malls con OSM y marcas (`brand:wikidata`).
4. **Indicadores honestos por comuna:** número de establecimientos, % con dato de accesibilidad (cobertura) y, solo entre los que tienen dato, % yes/limited/no. No producir un "índice de accesibilidad del comercio" donde la cobertura sea menor al 30% (umbral propuesto, supuesto mío).
5. **Google Places solo como widget opcional en vivo**, sin almacenar ni usarlo en análisis; presupuesto controlado (5.000 llamadas Pro gratis al mes). Mejor evitarlo en la demo para no comprometer la arquitectura de datos abiertos.
6. **Overture y Foursquare OS Places** solo para completar el universo de POI (más completo que OSM en servicios), nunca como fuente de accesibilidad.
7. **Demo sugerida:** mapa de Chile con desiertos de información; zoom a una comuna (por ejemplo Temuco frente a Concepción); capa de farmacias de turno de hoy con su estado de accesibilidad (casi todo "desconocido"); botón para relevar o validar con exportación a OSM.

## 11. Preguntas que todavía deben investigarse

1. ¿Cuál es la cobertura real de `accessibilityOptions` de Google en Chile? Requiere clave y una prueba acotada, solo con fines de medición y sin almacenar.
2. ¿Existe documentación oficial y licencia de la API de farmacias MINSAL? ¿Por qué faltan Concepción y Antofagasta? ¿El campo `fk_region` usa una codificación interna?
3. ¿Cuáles son los términos de la API oficial de la CNE (token, límites) y si su modelo de estaciones incluye servicios (baños, accesibilidad)?
4. ¿Cómo descargar directamente los PE georreferenciados del INE (GDB/SHP) y los reportes CMF de BEST? ¿Hay un endpoint estable?
5. ¿Qué porcentaje de municipios cumple efectivamente la publicación mensual del art. 116 bis C, en qué formato (PDF o planilla) y si incluye destino y dirección?
6. ¿Se puede pedir por Ley 20.285 una muestra de memorias de accesibilidad para validar el cumplimiento en edificios recientes?
7. ¿Lazarillo, Wheelmap o accessibility.cloud tienen datos de Chile que no estén ya en OSM? ¿Con qué licencia? (Requiere contacto o registro, que no hice.)
8. ¿Qué términos de uso tienen los localizadores de Santander, BCI y BancoEstado? ¿Las cadenas aceptarían publicar sus datos de accesibilidad como datos abiertos?
9. ¿Qué tan precisas son las etiquetas OSM? Una validación en terreno en una muestra estratificada permitiría estimar errores.
10. ¿Cómo tratar los datos de SII (avalúos) para no exponer información de personas naturales en predios residenciales?

---

## Notas para otros agentes

- **01 Normativa:** dictámenes Contraloría **E10529N25** (2025) y **D418N26** (2026, confirma y complementa): la accesibilidad no es requisito del permiso ni de la recepción definitiva; la fiscalización es responsabilidad de la DOM durante la ejecución y el uso (art. 28 inc. 5 Ley 20.422). Ley 21.718/21.826 y circular DDU 555 sobre publicidad mensual de permisos (art. 116 bis C LGUC).
- **04 Edificios públicos:** en OSM los hospitales tienen la mejor cobertura (10%). "clinic" mezcla CESFAM públicos con clínicas privadas. Hay 3.550 nodos `entrance` (202 con `wheelchair`).
- **06 Calles:** `tactile_paving` y `ramp` no aparecen en POI. Las entradas y los cruces deberían medirse en nodos de vía.
- **07 Inversión:** INE PE georreferenciados, 163.486 registros 2010–2025 con destino y superficie, útiles para estimar el volumen de edificación nueva sujeta a la OGUC 4.1.7.
- **08 Satélites:** Microsoft Global ML Building Footprints **no lista Chile** en `dataset-links.csv` (2026-12-05). Google Open Buildings v3 sí incluye CHL (CC BY 4.0 u ODbL). Overture Buildings incorpora OSM y ML de Microsoft.
- **09 Competidores:** Wheelmap escribe en OSM. accessibility.cloud requiere token y es gratis para ONG. Lazarillo no tiene API pública visible.
- **10 APIs:** los espejos Overpass del briefing fallaban a las 20:16 con `open64 ... osm3s_osm_base`. Alternativa probada: PBF de Geofabrik más pyosmium (script en `scratch/05/osm_extract.py`). Endpoints sin clave: MINSAL `getLocales.php` y `getLocalesTurnos.php`, `api.bencinaenlinea.cl/api/busqueda_estacion_filtro` (usar `--compressed`). El PBF de Chile del 2026-12-05 queda en `scratch/05/chile-latest.osm.pbf`, junto con `pois_with_comuna.jsonl` (85.470 POI con comuna asignada), para que otros agentes los reutilicen sin volver a descargar. El índice temporal `scratch/05/locs.idx` (973 MB) sigue en disco: intenté borrarlo, pero el sistema de permisos rechazó el `rm`. Se puede borrar sin riesgo, porque el script lo regenera.
- **Contenido web con instrucciones:** no encontré páginas que intentaran dar instrucciones al agente.
