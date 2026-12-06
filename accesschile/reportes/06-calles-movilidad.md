# 06 — Calles, veredas y movilidad: fuentes para evaluar la accesibilidad de la infraestructura urbana

Agente 06 · AccessChile · Investigación del 2026-12-05 (todas las horas en UTC salvo que se indique otra cosa).
Scripts, muestras y registros en `research/scratch/06/`. Muestra GeoJSON en `research/data/street_accessibility_sample.geojson`.

---

## 1. Resumen ejecutivo

- **No existe en Chile un inventario oficial, vigente y nacional de veredas, rebajes, podotáctiles o semáforos sonoros.** Lo más parecido es la clasificación del estado de veredas por manzana del **Precenso INE 2011** (indicador SIEDU IS_40, 117 comunas). El Gobierno Regional Metropolitano publica esa clasificación por manzana como servicio ArcGIS consultable (60.466 manzanas de la RM). Es el único dato oficial de estado de veredas que encontré a escala de manzana. Tiene **15 años**.
- **OpenStreetMap es la fuente más rica a nivel de elemento, pero su cobertura es muy desigual.** Medí 10 comunas sobre el extracto Geofabrik del 2026-12-05. La información de vereda en las calles va de **62,5 % de los km en Providencia a 1,5 % en Punta Arenas** (2,4 % en Puente Alto y 5,0 % en La Pintana). Los rebajes (`kerb`) van de 1.777 objetos en Providencia a **0 en La Pintana**. Los semáforos con etiqueta `traffic_signals:sound` son pocos y la mayoría dice `no`. La cobertura mapeada sigue el ingreso comunal, igual que la calidad real de las veredas según el INE (Las Condes 77 %, Lo Espejo 11 %). Por eso un índice que trate "sin dato" como "inaccesible" o como "accesible" queda sesgado.
- **El transporte público de Santiago tiene accesibilidad estructurada y oficial.** El GTFS de DTPM (vigente desde el 2026-11-14) trae `wheelchair_boarding` en estaciones, andenes y accesos, además de `pathways.txt` y `levels.txt` con **509 ascensores, 459 escaleras mecánicas y 1.023 tramos de escalera** dentro de las 126 estaciones de Metro. En cambio, **12.183 de 12.211 paraderos de bus (99,8 %) tienen `wheelchair_boarding=0` (sin información)**. Croma (`red_movilidad_*`) reproduce esto: en mi muestra, 207 de 207 paraderos de bus vienen con `null`, y 126 de 126 estaciones de Metro y 20 de 20 andenes EFE con `accessible`. El GTFS regional de Gran Valparaíso (DTPR/MTT) tiene la columna vacía en sus 1.772 paradas.
- **Las pendientes generales pueden estimarse con DEM globales de 30 m, pero no las de una vereda.** En un transecto de 713 m en Valparaíso, SRTM y ASTER coinciden (pendientes de tramo hasta 31 % y 34 %). Open-Elevation devolvió valores escalonados e inconsistentes. No hay LiDAR abierto nacional: el del SAF es pagado. Las pendientes de rebaje (máx. 12 %), las transversales (máx. 2 %) y el encuentro con la calzada (0 cm) que exige el DS 50 solo se pueden **medir en terreno**.
- **Es viable un grafo peatonal accesible desde OSM.** En una muestra de Providencia, la red peatonal mapeada (18,9 km) quedó en un componente principal con el 93,6 % de los nodos. De 113 cruces, 79 tienen rebaje en ambos extremos, **22 tienen al menos una solera elevada** (barrera para silla de ruedas) y 12 no tienen dato o lo tienen parcial. Valhalla público calcula rutas con perfil `wheelchair` sobre esa red.
- **Recomendación para el MVP:** un "mapa de confianza" más que un "mapa de accesibilidad". Combinaría cuatro capas:
  1. Red peatonal OSM con estados *presente / ausente / desconocido*.
  2. Estado de veredas INE 2011 por manzana, rotulado como histórico.
  3. Accesibilidad oficial del transporte (GTFS DTPM).
  4. Semáforos UOCT y paraderos oficiales del GORE.

  Encima, un flujo de **verificación en terreno priorizada**: qué cruces medir primero según demanda (paraderos, salud, educación, población mayor) y vacío de datos.

## 2. Hallazgos principales

1. **SIEDU IS_40 = Precenso INE 2011 y está publicado por manzana.** El manual de metadatos SIEDU (pág. 94) indica que IS_40 "Porcentaje de manzanas con veredas con buena calidad de pavimento" tiene como año del indicador 2011, fuente INE, y se obtuvo "vía portal de transparencia". La capa GORE `Hosted/BAS_calidad_veredas` (60.466 polígonos de manzana, 48 comunas de la RM) trae el campo `veredas` con los valores EXCELENTE (2.426), BUENO (20.958), REGULAR (22.139), MALO (6.337), NO EXISTE (8.198) y nulo (408). Calculado desde esa capa, el porcentaje bueno+excelente coincide con IS_40 de SIEDU: Santiago 38,0 % vs 38,57 %; Providencia 65,5 % vs 65,53 %; La Pintana 11,6 % vs 11,57 %. Es decir, **la capa GORE contiene el microdato de IS_40**.
2. **La brecha de veredas es socioterritorial.** IS_40 (Precenso 2011): Las Condes 77,15 %, Providencia 65,53 %, Maipú 53,33 %, Punta Arenas 53,43 %, Puente Alto 51,76 %, Temuco 45,16 %, Santiago 38,57 %, Valparaíso 37,31 %, Antofagasta 34,16 %, Concepción 31,7 %, La Pintana 11,57 %, Lo Espejo 10,96 %. La mediana de las 117 comunas es 40,11 % (mín. 6,66; máx. 79,68). En la capa GORE, 8.198 manzanas de la RM (13,6 %) figuran con veredas que "NO EXISTE".
3. **La cobertura OSM es desigual y sigue el mismo gradiente socioeconómico** (tabla completa en §6.1). Providencia tiene 1.777 objetos `kerb`, 555 `tactile_paving`, 289 `traffic_signals:sound` y 0,75 km de `footway=sidewalk` por km de calle. La Pintana tiene 0, 0 y 0, y 0,07 km por km. Los atributos de calzada (`surface`, `lit`) están casi completos en la RM (93-100 %), pero `width` y `smoothness` están en menos del 2,5 % en todas las comunas. `incline` aparece en 0 a 229 vías peatonales por comuna: el máximo es Valparaíso, con 229.
4. **Los paraderos en OSM están casi completos en Santiago** (probablemente importados del GTFS: no verificado). Comparé los nodos OSM `highway=bus_stop` con la capa oficial GORE `Paraderos_2026`: Santiago 586 vs 575; Providencia 240 vs 243; Las Condes 455 vs 454; Puente Alto 993 vs 993; La Pintana 384 vs 399. Sus atributos de accesibilidad, en cambio, son escasos: `tactile_paving` en 0-15 % de los paraderos y `wheelchair` en 0-14 %.
5. **El GTFS DTPM es la mejor fuente oficial de accesibilidad del transporte.**
   - `stops.txt`: 126 estaciones (`location_type=1`), todas con `wheelchair_boarding=1`. 298 accesos (`location_type=2`): 166 accesibles y **132 no accesibles**. Andenes: 283 accesibles y **3 no accesibles** (Los Quillayes V1, Quilín V2, Salvador V1). 12.211 paradas sin estación padre, de las cuales 12.183 tienen `0` (sin info) y 28 tienen `1` (todas andenes de EFE).
   - `pathways.txt` (7.388 tramos): 4.714 pasillos, 1.023 escaleras, 509 ascensores, 459 escaleras mecánicas, 302 torniquetes y 381 salidas. `stair_count` está en las 1.023 escaleras y `min_width` en 2.380 tramos. `max_slope` está vacío en todos.
   - Las 126 estaciones raíz tienen al menos un tramo de ascensor y al menos un acceso accesible. Esto coincide con lo que declara Metro: "ascensores en todas sus estaciones" (metro.cl/guia-del-usuario/metro-accesible) y "rutas de accesibilidad en el 100 % de las estaciones" (oficio GG/097/2023 a la Cámara).
6. **Croma `red_movilidad_*` simplifica el GTFS.** El 0 de GTFS aparece como `null`. A nivel de estación entrega `accessible` aunque haya andenes con `2`. No expone `pathways` ni `levels`. Sirve para la API del MVP, pero el GTFS completo es necesario para un ruteo fino dentro de las estaciones.
7. **El estado operativo de los ascensores no es un dato abierto oficial.** La App de Metro y el teléfono 800 540 800 informan el estado de la ruta accesible (según metro.cl). La comunidad independiente Red CCT (redcct.cl/accesibilidad/stats) mostraba, al 26-11-2026, "503 ascensores, 24 con falla, 33 estaciones con alguna falla". Es una fuente C y no verifiqué cómo obtiene los datos. No encontré una API oficial de estado de ascensores: queda **no verificado**.
8. **Los semáforos UOCT son un dato oficial sin atributos de accesibilidad.** La capa GORE `MOV_cruces_semaforizados_uoct` tiene 3.291 cruces en la RM (Santiago 471, Providencia 234, Las Condes 336, Puente Alto 158, La Pintana 37), con códigos UOCT (`J001111`…), calles, comuna, mantenedor y controlador. **No dice si el cruce tiene señal sonora ni cuánto dura la fase peatonal.** El DS 50 (art. 2.2.8 OGUC, número 9.g) exige que "en las vías de mayor flujo peatonal, la Municipalidad deberá dotar a los semáforos con señales auditivas y luminosas". Hoy no hay registro público que permita fiscalizarlo; en OSM, `traffic_signals:sound=yes` aparece apenas entre 0 y 56 veces por comuna.
9. **El catastro de parques urbanos MINVU trae atributos de accesibilidad, con la mitad de los valores vacíos.** `geoide.minvu.cl …/Catastros/Catastro_de_parques_urbanos/FeatureServer/1` tiene 1.705 parques. `RUTA_ACCES`: 373 "Sí", 502 "No" y 830 vacíos o nulos (49 %). `BAÑO_DISC`: 78 "Sí", 780 "No" y 847 vacíos. `JUEGOS_ACC`: 146 "Sí/SI", 710 "No" y 849 vacíos. La capa 0 tiene 2.955 accesos (puntos). Además, `Áreas_Verdes_MINVU_INE_2023` tiene 18.173 polígonos de plazas y áreas verdes (tipo, superficie, uso), sin datos de accesibilidad.
10. **Las pendientes del terreno son estimables a 30 m; las pendientes de vereda no.** No existe LiDAR abierto nacional (el SAF lo vende a pedido; fuente secundaria technicalgis.com). CIREN publica un DEM ALOS PALSAR de 12,5 m por región en el Geoportal de Chile; no lo descargué. Open-Elevation no sirve para análisis (escalones de ~100 m y una inversión de signo en el desnivel total del transecto).
11. **Prueba de concepto de grafo peatonal** sobre la muestra de Providencia sur: 862 nodos, 907 aristas y 18,9 km de vías peatonales OSM, en 18 componentes; el mayor tiene 807 nodos (93,6 %). Cruces `footway=crossing`: 113. Rebaje en ambos extremos: 79. Al menos una solera `raised`: 22. Sin dato de `kerb`: 6. Parcial: 6. Solo 6 de 113 cruces tienen `tactile_paving`. De 101 nodos de semáforo o cruce semaforizado, 75 no tienen dato de sonido, 21 tienen `no` y 5 tienen `yes`.
12. **Mapillary requiere token.** La llamada sin token devolvió `{"error":{"message":"Invalid OAuth 2.0 Access Token","type":"MLYApiException","code":190}}` (HTTP 500). Tiene clases útiles: `construction--flat--curb-cut`, `construction--flat--crosswalk-plain`, `construction--flat--sidewalk`, `construction--barrier--curb`, `object--bench`, entre otras. Límites documentados: entity API 60.000 solicitudes/min, búsqueda 10.000/min y teselas 50.000/día. El token de cliente se obtiene en mapillary.com/dashboard/developers con una cuenta (no me registré).

## 3. Fuentes verificadas

| # | Fuente | Organismo | URL exacta | Clase | Fecha de consulta |
|---|---|---|---|---|---|
| 1 | GTFS estático vigente (V171.20261114) | DTPM / Red Metropolitana de Movilidad | https://www.dtpm.cl/descargas/gtfs/GTFS_20261114_v2.zip (página: https://www.dtpm.cl/index.php/gtfs-vigente) | A | 2026-12-05 |
| 2 | Descripción GTFS estático DTPM | DTPM | https://dtpm.cl/descargas/gtfs/Descripcion%20GTFS%20estatico%20DTPM_20260210.pdf | A (doc) | 2026-12-05 (leído vía búsqueda) |
| 3 | Croma `red_movilidad_stops_search`, `red_movilidad_stop`, `red_movilidad_routes_search` (as_of 2026-11-16) | Croma (sobre datos Red Movilidad/DTPM) | MCP `croma` | A (derivado) | 2026-12-05 |
| 4 | GTFS Gran Valparaíso (feed `cl-valparaiso`, versión 20250304) | DTPR – MTT | https://dtpr.gob.cl/wp-content/uploads/2025/12/GranValparaiso.zip (página https://dtpr.gob.cl/pe/gran-valparaiso/) | A (sin accesibilidad) | 2026-12-05 |
| 5 | Calidad de veredas por manzana (= SIEDU IS_40 / Precenso 2011) | GORE Metropolitano (fuente original INE) | https://geo.gobiernosantiago.cl/server/rest/services/Hosted/BAS_calidad_veredas/FeatureServer/0 | B | 2026-12-05 |
| 6 | Cruces semaforizados UOCT | GORE RM / UOCT-MTT | https://geo.gobiernosantiago.cl/server/rest/services/Hosted/MOV_cruces_semaforizados_uoct/FeatureServer/0 | A | 2026-12-05 |
| 7 | Paraderos 2026 (12.134 puntos) | GORE RM (datos DTPM) | https://geo.gobiernosantiago.cl/server/rest/services/Hosted/Paraderos_2026/FeatureServer/0 | A | 2026-12-05 |
| 8 | Proyectos de inversión "Veredas" (133 puntos con código BIP, costo, avance) | GORE RM | https://geo.gobiernosantiago.cl/server/rest/services/Hosted/Veredas/FeatureServer/0 | B | 2026-12-05 |
| 9 | Veredas y calzadas por comuna (`pav_aceras`, `repav_acer`, …; 52 polígonos) | GORE RM | https://geo.gobiernosantiago.cl/server/rest/services/Hosted/Veredas_y_calzadas/FeatureServer/0 | E (semántica de campos no documentada) | 2026-12-05 |
| 10 | Matriz SIEDU (IS_40, BPU_25, BPU_20…) | INE / CNDT | https://www.ine.gob.cl/docs/default-source/sistema-de-indicadores-y-estandares-de-desarrollo-urbano/indicadores/actualizaci%C3%B3n-2019/matriz-siedu-publicacion.xlsm | B | 2026-12-05 |
| 11 | Manual de metadatos SIEDU Línea de Base (pág. 94, IS_40) | INE | https://www.ine.gob.cl/docs/default-source/sistema-de-indicadores-y-estandares-de-desarrollo-urbano/manuales/linea-base-2018/manual-metadatos-siedu-lb2018.pdf | A (doc) | 2026-12-05 |
| 12 | Catastro de parques urbanos (accesos + polígonos con `RUTA_ACCES`, `BAÑO_DISC`, `JUEGOS_ACC`) | MINVU – CEHU | https://geoide.minvu.cl/server/rest/services/Catastros/Catastro_de_parques_urbanos/FeatureServer | B | 2026-12-05 |
| 13 | Áreas verdes MINVU-INE 2023 (18.173 polígonos) | MINVU / INE | https://geoide.minvu.cl/server/rest/services/Catastros/%C3%81reas_Verdes_MINVU_INE_2023/FeatureServer/0 | A | 2026-12-05 |
| 14 | Carpetas IDE MINVU `Obras_Urbanas` y `Urbano` | MINVU | https://geoide.minvu.cl/server/rest/services/Obras_Urbanas?f=json | E (`Token Required`, código 499) | 2026-12-05 |
| 15 | OpenStreetMap, extracto Chile 2026-12-05 (`chile-261205.osm.pbf`, 353.342.584 bytes) | Geofabrik / colaboradores OSM (ODbL) | https://download.geofabrik.de/south-america/chile/chile-261205.osm.pbf | C | 2026-12-05 |
| 16 | API OSM 0.6 `/map?bbox=` (muestra Providencia) | OSMF | https://api.openstreetmap.org/api/0.6/map?bbox=-70.6300,-33.4470,-70.6220,-33.4400 | C | 2026-12-05 23:42:48Z |
| 17 | Overpass (espejos) | private.coffee, kumi.systems, mail.ru, overpass-api.de | https://overpass.private.coffee/api/interpreter, etc. | E (caídos en la sesión) | 2026-12-05 |
| 18 | OpenTopoData `srtm30m`, `aster30m` | OpenTopoData (SRTM NASA, ASTER NASA/METI) | https://api.opentopodata.org/v1/srtm30m | D | 2026-12-05 |
| 19 | Open-Elevation | Open-Elevation | https://api.open-elevation.com/api/v1/lookup | D/E (resolución inadecuada) | 2026-12-05 |
| 20 | DEM ALOS PALSAR 12,5 m por región (ficha) | CIREN, Geoportal de Chile | https://geoportal.cl/geoportal/catalog/35435/dem-alos-palsar-region-de-valparaiso | D (no descargado) | 2026-12-05 |
| 21 | Valhalla público (FOSSGIS), costo `pedestrian` con `type=wheelchair` | FOSSGIS / Valhalla | https://valhalla1.openstreetmap.de/route | C | 2026-12-05 |
| 22 | OpenRouteService: opciones del perfil wheelchair | HeiGIT | https://giscience.github.io/openrouteservice/api-reference/endpoints/directions/routing-options | C (doc) | 2026-12-05 |
| 23 | Mapillary API v4 (documentación, detecciones, límites) | Meta / Mapillary | https://www.mapillary.com/developer/api-documentation/ y …/detections | E (requiere token) | 2026-12-05 |
| 24 | Esquema OpenSidewalks | Taskar Center (U. Washington) | https://taskarcenteratuw.github.io/tcat-wiki/opensidewalks/schema/ | C (doc) | 2026-12-05 |
| 25 | Metro Accesible | Metro de Santiago | https://metro.cl/guia-del-usuario/metro-accesible | B (declarado) | 2026-12-05 (vía búsqueda) |
| 26 | Oficio GG/097/2023 de Metro a la Cámara | Metro / Cámara de Diputados | https://www.camara.cl/verDoc.aspx?prmID=279857&prmTIPO=DOCUMENTO_COMISION | B (declarado) | 2026-12-05 (vía búsqueda) |
| 27 | Estado de ascensores Metro (comunidad) | Red CCT (independiente) | https://redcct.cl/accesibilidad/stats | C (no verificado) | 2026-12-05 (vía búsqueda) |
| 28 | EFE Valparaíso: obras de accesibilidad (Quilpué, Villa Alemana; licitación El Sol, El Belloto, Sargento Aldea) | EFE | https://www.efe.cl/efe-valparaiso-inicio-licitacion-para-obras-de-accesibilidad-universal-en-tres-estaciones-de-marga-marga/ | B | 2026-12-05 (vía búsqueda) |
| 29 | DS 50/2015 MINVU, art. 2.2.8 OGUC (texto) | BCN vía Croma `leychile_articles_search` (norm_id 1088117) | MCP `croma` | A | 2026-12-05 |
| 30 | GTFS Gran Concepción (incluye Biotrén) | MTT (vía BusMaps, secundario) | https://busmaps.com/en/chile/Subsecretaria-de-Transporte/gran-concepcion | E (no descargado del origen oficial) | 2026-12-05 |
| 31 | datos.gob.cl CKAN `package_search?q=gtfs` | Gobierno Digital | https://datos.gob.cl/api/3/action/package_search?q=gtfs&rows=30 | E (0 resultados) | 2026-12-05 |

## 4. Datos efectivamente disponibles

**Infraestructura peatonal (elemento a elemento)**
- **OSM** es la única fuente con geometría de cruces, rebajes, escaleras, veredas separadas, bancos y barreras en todo Chile. La cobertura y la calidad varían mucho (§6.1). Licencia ODbL: exige atribución y compartir igual las bases derivadas.
- **Mapillary**: detecciones automáticas (rebaje, cruce, vereda, solera, banco). La cobertura chilena no quedó verificada, porque requiere token.

**Estado de veredas (agregado)**
- **INE Precenso 2011** por manzana: capa GORE RM (solo RM). Para las demás regiones, solo el agregado comunal IS_40 de SIEDU (117 comunas, matriz XLSM). El microdato por manzana fuera de la RM habría que pedirlo al INE por transparencia (no verificado).
- **Catastro nacional de pavimentos (calles y pasajes, 2008 y 2015)**: lo cita la evaluación DIPRES 2021 del Programa de Pavimentación Participativa, que menciona "déficit de pavimentación y repavimentación según el catastro nacional de calles y pasajes de vías secundarias de los años 2008 y 2015". No encontré una versión pública descargable (**E, no verificado**).

**Transporte público**
- **GTFS DTPM (Santiago)**: estaciones, andenes y accesos con `wheelchair_boarding`; `pathways` con ascensores, escaleras, escaleras mecánicas, longitudes, `stair_count` y `min_width`; `levels`. Los paraderos de bus no tienen dato de accesibilidad.
- **Croma Red Movilidad**: lo mismo en forma de API (búsqueda por radio, ruta o nombre; salidas y llegadas en vivo). No incluye pathways.
- **GTFS regionales (DTPR/MTT)**: Gran Valparaíso descargado (1.772 paradas, `wheelchair_boarding` vacío). El de Gran Concepción (que incluye Biotrén según BusMaps) no lo descargué del origen.
- **Paraderos GORE `Paraderos_2026`**: 12.134 puntos con eje, cruces, servicios y frecuencias. No tiene atributos físicos del paradero (refugio, banco, plataforma).

**Semáforos**
- **UOCT (RM)**: 3.291 cruces semaforizados con código y calles, sin atributos de accesibilidad. Un PDF de transporteinforma.cl lista las intersecciones conectadas a la UOCT RM con coordenadas, pero con errores de formato en las coordenadas (visto en el extracto de búsqueda, no descargado).

**Plazas y parques**
- MINVU: catastro de parques urbanos (1.705, con ruta accesible, baño y juegos accesibles; 49 % vacíos) y áreas verdes 2023 (18.173 polígonos).
- GORE: `Plazas`, `Plazas_Poligonos`, `BAS_plazas_siedu` (no inspeccionadas en detalle).

**Elevación**
- SRTM 30 m y ASTER 30 m (vía OpenTopoData; uso público limitado a 1 solicitud/s y 100 puntos por solicitud según su documentación, no verificado en detalle).
- Copernicus GLO-30, ALOS AW3D30 y FABDEM: no probados aquí. Todos de 30 m; se pueden descargar sin costo con registro o licencias abiertas (Copernicus y AW3D30 según technicalgis.com, fuente secundaria).
- ALOS PALSAR 12,5 m (CIREN), por región.

**Normativa medible**
- El art. 2.2.8 OGUC (DS 50/2015) fija umbrales verificables:
  - Ruta accesible: ≥ 1,20 m de ancho × 2,10 m de alto; ≥ 1,5 m en plazas y parques.
  - Rebaje: largo ≤ 1,5 m, pendiente ≤ 12 %, transversal ≤ 2 % y encuentro con la calzada de 0 cm (hasta 1 cm en casos fundados).
  - Podotáctil de alerta de 0,4-0,8 m antes del rebaje.
  - Rampas en la vereda ≤ 10 %; rampa de paradero ≤ 10 %.
  - Rejillas con separación ≤ 1,5 cm.
  - Bancos con asiento a 0,45 m y espacio lateral de 0,90 × 1,20 m.
  - Semáforos con señal auditiva y luminosa en vías de mayor flujo peatonal, con pulsador a ≤ 1 m.

## 5. Pruebas de acceso realizadas

| # | Comando / consulta | Fecha (UTC) | Resultado real |
|---|---|---|---|
| 1 | Croma `red_movilidad_stops_search {kind:"station", per_page:100, page:1..2}` | 2026-12-05 23:16 | `total=126`; 126/126 `wheelchair_boarding="accessible"`, todas con `systems=["metro"]`. as_of 2026-11-16T14:01:47Z |
| 2 | Croma `red_movilidad_routes_search {system:"tren"}` | 23:17 | 2 rutas: MTN (Nos–Estación Central, 20 paradas, 1.218 viajes/semana) y MTR (Rancagua–Estación Central, 12 paradas) |
| 3 | Croma `red_movilidad_stops_search {route:"MTN"}` | 23:17 | 20/20 andenes `accessible` |
| 4 | Croma `red_movilidad_stops_search {kind:"stop", lat,lon, radius}` en Santiago centro (−33.4372, −70.6506, 800 m), Puente Alto (−33.611, −70.5757, 1.000 m) y Providencia (−33.426, −70.617, 800 m) | 23:17 | Centro: 96 (80 bus `null`, 16 andenes Metro `accessible`). Puente Alto: 86 (84 bus `null`, 2 Metro). Providencia: 47 (43 bus `null`, 4 Metro). **Total bus: 207/207 `null` (0 % no nulo)** |
| 5 | Croma `red_movilidad_stop {stop_id:"PC191"}` | 23:18 | `found:true`, `wheelchair_boarding:null`, `station:null` |
| 6 | `curl --data-urlencode data@q_rels.ql https://overpass.private.coffee/api/interpreter` | 23:18 y 23:24 | HTTP 200 con cuerpo de error: `runtime error: open64: 2 No such file or directory /opt/osm/db//osm3s_osm_base Unix_Socket::7` |
| 7 | Ídem en `https://overpass.kumi.systems/api/interpreter` | 23:18 | El mismo `runtime error … osm3s_osm_base`; luego `curl: (6) Could not resolve host: overpass.kumi.systems` |
| 8 | Ídem en `https://maps.mail.ru/osm/tools/overpass/api/interpreter` | 23:19 | HTTP 504 |
| 9 | `out count` mínimo en overpass-api.de, lz4, z, overpass.osm.jp y overpass.openstreetmap.ru | 23:19-23:20 | HTTP 000 (sin conexión) en todos. `…private.coffee/api/status` → HTTP 500 (Apache "Internal Server Error") |
| 10 | `curl -L https://download.geofabrik.de/south-america/chile-latest.osm.pbf` | 23:21-23:29 | Redirige a `chile-261205.osm.pbf`; 353.342.584 bytes; Last-Modified 2026-12-05 23:13:12 GMT |
| 11 | `venv/bin/python osm_coverage.py chile-261205.osm.pbf` (pyosmium 4, shapely 2.1.2) | 23:30-23:36 | 10 polígonos admin_level=8 (relaciones: Santiago 164609, Providencia 162983, Las Condes 162991, Puente Alto 166571, La Pintana 191216, Valparaíso 110808, Concepción 1620105, Temuco 1767300, Antofagasta 1561898, Punta Arenas 1979467). Duración: 323 s. Resultados en `osm_coverage.json/.md` |
| 12 | `curl https://www.dtpm.cl/descargas/gtfs/GTFS_20261114_v2.zip` + `gtfs_analyze.py` | 23:25 | HTTP 200, 12.829.198 bytes, 12 archivos, incluidos `pathways.txt` (7.388 filas) y `levels.txt` (474). Conteos en §2.5 |
| 13 | `curl https://dtpr.gob.cl/wp-content/uploads/2025/12/GranValparaiso.zip` | 23:44 | HTTP 200, 15,6 MB; `stops.txt` con 1.772 paradas; columna `wheelchair_boarding` presente y vacía en todas |
| 14 | `curl https://datos.gob.cl/api/3/action/package_search?q=gtfs` y `package_show?id=gtfs-valpo` | 23:43 | `count: 0`; `package_show` → HTTP 404 "No encontrado" |
| 15 | ArcGIS GORE `…/BAS_calidad_veredas/FeatureServer/0/query` con `returnCountOnly` y `groupByFieldsForStatistics=veredas` y `nom_comuna,veredas` | 23:31 | 60.466 manzanas; 48 comunas; distribución en §2.1. La primera solicitud a `Veredas` falló con `Temporary failure in name resolution` y funcionó al reintentar |
| 16 | ArcGIS GORE `…/MOV_cruces_semaforizados_uoct/…/query?returnCountOnly=true` + `groupBy nom_comuna` | 23:27 y 23:52 | 3.291 cruces; SR 31979; campos sin accesibilidad |
| 17 | ArcGIS GORE `…/Paraderos_2026/…` `groupBy comuna` | 23:52 | 12.134 paraderos; 39 comunas |
| 18 | `curl https://geoide.minvu.cl/server/rest/services?f=json` y carpetas | 23:28 y 23:49 | Carpetas `Catastros` y `Planes_Programas` abiertas; `Obras_Urbanas` y `Urbano` → `{"code":499,"message":"Token Required"}` |
| 19 | ArcGIS MINVU `Catastro_de_parques_urbanos/FeatureServer/1/query` `groupBy RUTA_ACCES / BAÑO_DISC / JUEGOS_ACC` | 23:51 | Distribución en §2.9 |
| 20 | Matriz SIEDU XLSM (openpyxl) | 23:37 | 516.275 bytes; IS_40 con valor en 117 de 252 filas de comuna (línea de base); 0 en la 2.ª-5.ª medición ("Sin medición") |
| 21 | Manual de metadatos SIEDU (pypdf, 169 págs.) | 23:39 | Pág. 94: "Año del indicador 2011 … Fuente variable 1 INE … Solicitud vía portal de transparencia" |
| 22 | `elev_profile.py`: 21 puntos (paso de 35,6 m) entre (−33.0398, −71.6285) y (−33.0455, −71.6250) en Valparaíso | 23:34:33 | Ver §6.4. SRTM y ASTER coherentes; Open-Elevation escalonado |
| 23 | `curl https://api.openstreetmap.org/api/0.6/map?bbox=-70.6300,-33.4470,-70.6220,-33.4400`. Un primer bbox (−70.6200,−33.4310,−70.6120,−33.4250, entorno Metro Pedro de Valdivia) dio 5.337 nodos y solo 5 `kerb`, así que lo cambié por el sector de mayor densidad de `kerb` según `kerb_density.py` | 23:42:48 | HTTP 200, 2.030.764 bytes |
| 24 | `curl https://graph.mapillary.com/map_features?…&object_values=construction--flat--curb-cut` (sin token) | 23:45 | HTTP 500 `{"error":{"message":"Invalid OAuth 2.0 Access Token","type":"MLYApiException","code":190,…}}` |
| 25 | `curl https://api.openrouteservice.org/v2/directions/wheelchair?start=…` (sin clave) | 23:45 | Página HTML "Deprecated HeiGIT API URL"; requiere clave (no me registré) |
| 26 | `curl https://valhalla1.openstreetmap.de/route?json={…"costing":"pedestrian","costing_options":{"pedestrian":{"type":"wheelchair"}}}` | 23:46 | HTTP 200. `foot`: 0,987 km, 738 s. `wheelchair`: 0,996 km, 940 s (otra ruta: usa Av. Francisco Bilbao) |
| 27 | Croma `leychile_articles_search {norm_id:"1088117", query:"rebaje vereda pendiente ancho ruta accesible"}` | 23:55 | Primer intento con `norm_id` numérico → error de validación `expected string, received number`. Con string: texto completo del art. 2.2.8 |
| 28 | `python3 validate_sample.py` | 23:48 | `valido 978 features 0.588 MB` |

## 6. Ejemplos reales

### 6.1 Cobertura de etiquetas OSM en 10 comunas (extracto Geofabrik 2026-12-05)

"Calles" = `highway` ∈ {trunk, primary, secondary, tertiary, unclassified, residential, living_street}. Una vía entra en una comuna si su nodo central cae dentro del polígono admin_level=8; los nodos cuentan por su ubicación. `sidewalk*` = `sidewalk` o cualquier `sidewalk:*`. Antofagasta y Punta Arenas incluyen extensas zonas rurales dentro del límite comunal, lo que baja sus porcentajes.

| Métrica | Stgo | Provid. | L.Condes | P.Alto | La Pint. | Valpo | Concep. | Temuco | Antof. | P.Arenas |
|---|---|---|---|---|---|---|---|---|---|---|
| Calles vehiculares (vías) | 2289 | 1664 | 4796 | 12215 | 2096 | 6437 | 5879 | 8615 | 6349 | 3973 |
| Calles vehiculares (km) | 368 | 224 | 643 | 1294 | 351 | 1064 | 746 | 1649 | 2633 | 1432 |
| % calles con `sidewalk*` (por nº) | 27.7% | 49.8% | 30.8% | 1.7% | 4.2% | 5.0% | 6.8% | 21.7% | 8.8% | 1.8% |
| **% calles con `sidewalk*` (por km)** | **35.7%** | **62.5%** | **44.2%** | **2.4%** | **5.0%** | **5.2%** | **5.6%** | **14.4%** | **5.3%** | **1.5%** |
| km `footway=sidewalk` / km calles | 0.06 | 0.75 | 0.33 | 0.04 | 0.07 | 0.02 | 0.10 | 0.06 | 0.00 | 0.01 |
| % calles con `surface` (km) | 99% | 100% | 99% | 99% | 98% | 94% | 93% | 98% | 93% | 86% |
| % calles con `lit` (km) | 93% | 94% | 98% | 95% | 96% | 22% | 21% | 46% | 15% | 19% |
| % calles con `smoothness` (km) | 0.6% | 0.2% | 0.0% | 0.1% | 0.0% | 0.8% | 1.9% | 0.0% | 1.7% | 0.0% |
| % calles con `width` (km) | 1.8% | 0.3% | 0.1% | 1.3% | 2.4% | 0.0% | 0.1% | 0.2% | 0.1% | 1.0% |
| `highway=footway` (vías) | 1983 | 4267 | 3111 | 1769 | 360 | 2012 | 2641 | 2941 | 1298 | 705 |
| `footway=sidewalk` (vías) | 173 | 1657 | 1035 | 271 | 57 | 151 | 571 | 715 | 28 | 69 |
| `footway=crossing` (vías) | 236 | 954 | 263 | 372 | 107 | 451 | 511 | 382 | 228 | 8 |
| % footway con `surface` (km) | 24% | 34% | 32% | 22% | 59% | 21% | 24% | 46% | 5% | 15% |
| % footway con `width` (km) | 0.0% | 0.8% | 0.1% | 0.2% | 0.0% | 2.0% | 0.7% | 0.2% | 0.0% | 0.1% |
| Peatonales con `incline` | 54 | 66 | 45 | 7 | 0 | 229 | 78 | 87 | 9 | 10 |
| Pasarelas (footway/path + bridge) | 55 | 49 | 43 | 25 | 4 | 87 | 61 | 40 | 26 | 22 |
| `highway=pedestrian` (vías) | 179 | 99 | 32 | 12 | 5 | 138 | 67 | 89 | 25 | 16 |
| `highway=steps` (vías) | 188 | 174 | 103 | 25 | 4 | 984 | 293 | 85 | 101 | 54 |
| steps con `handrail*` | 54 | 52 | 18 | 5 | 0 | 42 | 91 | 43 | 4 | 13 |
| steps con `ramp*` | 34 | 18 | 10 | 0 | 0 | 21 | 2 | 20 | 0 | 7 |
| Nodos `highway=crossing` | 2213 | 1965 | 2219 | 2906 | 803 | 1841 | 2183 | 2127 | 4173 | 550 |
| Nodos con `crossing=*` | 1894 | 1760 | 1930 | 2632 | 729 | 1348 | 2008 | 1324 | 3778 | 287 |
| `crossing:island` | 36 | 320 | 166 | 55 | 6 | 89 | 101 | 345 | 68 | 7 |
| **`kerb=*` (nodos+vías)** | 166 | **1777** | 44 | 106 | **0** | 657 | 170 | 301 | 10 | 9 |
| `barrier=kerb` | 44 | 1704 | 9 | 147 | 0 | 641 | 89 | 109 | 1 | 0 |
| **`tactile_paving=*`** | 13 | **555** | 292 | 7 | **0** | 26 | 85 | 31 | 16 | 0 |
| Nodos `highway=traffic_signals` | 1007 | 587 | 905 | 544 | 109 | 248 | 670 | 694 | 476 | 136 |
| `traffic_signals:sound` | 79 | 289 | 162 | 2 | 0 | 11 | 119 | 307 | 143 | 5 |
| `traffic_signals:vibration` | 71 | 235 | 119 | 0 | 0 | 8 | 102 | 164 | 114 | 5 |
| `highway=elevator` | 21 | 10 | 1 | 1 | 0 | 2 | 1 | 8 | 1 | 0 |
| `wheelchair=*` (cualquier objeto) | 279 | 788 | 161 | 237 | 5 | 463 | 112 | 138 | 221 | 23 |
| `amenity=bench` | 718 | 509 | 172 | 113 | 4 | 87 | 199 | 803 | 53 | 143 |
| Nodos `barrier=*` | 836 | 2106 | 1328 | 3533 | 335 | 1182 | 993 | 767 | 436 | 150 |
| `leisure=park` | 116 | 73 | 210 | 523 | 208 | 192 | 258 | 382 | 140 | 188 |
| Paraderos bus (nodos) | 586 | 240 | 455 | 993 | 384 | 368 | 674 | 423 | 721 | 309 |
|   … con `shelter` | 417 (71%) | 213 (89%) | 281 (62%) | 140 (14%) | 87 (23%) | 131 (36%) | 371 (55%) | 278 (66%) | 104 (14%) | 31 (10%) |
|   … con `bench` | 130 (22%) | 165 (69%) | 114 (25%) | 88 (9%) | 3 (1%) | 100 (27%) | 310 (46%) | 162 (38%) | 66 (9%) | 17 (6%) |
|   … con `tactile_paving` | 10 (2%) | 35 (15%) | 49 (11%) | 7 (1%) | 0 (0%) | 0 (0%) | 5 (1%) | 11 (3%) | 0 (0%) | 0 (0%) |
|   … con `wheelchair` | 8 (1%) | 2 (1%) | 1 (0%) | 140 (14%) | 1 (0%) | 0 (0%) | 0 (0%) | 8 (2%) | 0 (0%) | 0 (0%) |

**Valores observados** (de `osm_coverage.json`):
- `kerb` en Providencia: lowered 1.263, raised 321, flush 166, rolled 13. En Valparaíso: lowered 411, raised 161, flush 81.
- `traffic_signals:sound`: Providencia no 269 / yes 20; Temuco no 250 / yes 56; Antofagasta no 143 / yes 0; Concepción no 100 / yes 19; Santiago no 77 / yes 2.
- `tactile_paving` en Providencia: no 408 / yes 63.
- **El valor `no` predomina**, lo que sugiere relevamientos de terreno (por ejemplo con StreetComplete; no verificado). Es información valiosa: es **ausencia observada**, no ausencia de dato.

**Lectura de la tabla**:
1. Lo que mejor se puede usar a escala nacional en OSM es la topología: cruces (`highway=crossing`), escaleras, pasarelas, paraderos y bancos.
2. Los atributos finos (rebaje, podotáctil, sonido, ancho, pendiente) solo sirven para análisis en pocas comunas (Providencia y, parcialmente, Valparaíso, Temuco y Concepción).
3. Valparaíso tiene 984 escaleras mapeadas y 229 vías con `incline`: es la comuna de la muestra donde la topografía más condiciona la accesibilidad.

### 6.2 GTFS DTPM: extracto real

```
stops.txt:   PD1641,,PD1641-Parada 7 / (M) Macul,-33.50917799933734,-70.58957699977343,,0,,,
pathways.txt: AG:PAS_101A,AG:A,AG:ASC03_TOP,1,1,2.0,1,,,
levels.txt:  AG:L0,0,Nivel 1 – Acceso / Calle
feed_info:   Red Metropolitana,http://www.red.cl,es,20261114,20261231,V171.20261114
```

### 6.3 Calidad de veredas por manzana (capa GORE, Precenso 2011)

Distribución por comuna (número de manzanas):
- Santiago: EXCELENTE 63, BUENO 602, REGULAR 751, MALO 106, NO EXISTE 202, nulo 24.
- La Pintana: EXCELENTE 16, BUENO 171, REGULAR 596, MALO 665, NO EXISTE 164.
- Las Condes: EXCELENTE 535, BUENO 1.252, REGULAR 204, MALO 17, NO EXISTE 308.

### 6.4 Elevación en Valparaíso (transecto plan → cerros, 713 m, paso de 35,6 m)

| Fuente | Rango (m) | Desnivel neto | Pendiente máx. de tramo |
|---|---|---|---|
| SRTM 30 m (OpenTopoData) | 27 → 65 → 34 → 55 → 49 | +22 m | 30,9 % |
| ASTER 30 m (OpenTopoData) | 33 → 71 → 39 → 61 → 55 | +22 m | 33,7 % |
| Open-Elevation | 44,2 (×7), 67,3 (×2), 49,3 (×5), 47,6 (×6), 27,2 | −17 m | 65,0 % (artefacto) |

El transecto cruza una quebrada (sube, baja y sube). SRTM y ASTER coinciden en la forma, con un desfase de unos 3-9 m. Open-Elevation devuelve "mesetas" de 5 a 7 puntos (unos 180-250 m), señal de que interpola de una grilla gruesa. Estas pendientes son del **terreno**, no de la vereda (ver §8).

### 6.5 Muestra GeoJSON (`research/data/street_accessibility_sample.geojson`)

- **Sector**: Providencia sur, bbox W,S,E,N = −70.6300, −33.4470, −70.6220, −33.4400 (Av. Italia, Condell, Salvador, Marín, Santa Isabel, Francisco Bilbao). Unos 740 m × 780 m; 64 manzanas INE intersectan el bbox.
- **Contenido**: 978 features (0,588 MB). Para OSM, cada elemento trae sus etiquetas originales en `tags`, más `osm_id`, `osm_version`, `osm_timestamp`, `source` y `retrieved_at`.

| Categoría | Features |
|---|---|
| Rebajes y soleras (`kerb`) | 214 |
| Veredas mapeadas separadas | 158 |
| Cruces (nodos) | 140 |
| Cruces (líneas) | 113 |
| Otras vías peatonales | 80 |
| Calles con información de vereda | 43 |
| Calles sin información de vereda | 50 |
| Semáforos OSM | 34 |
| Barreras | 24 |
| Paraderos OSM | 16 |
| Paraderos Red Movilidad (Croma; los 16 con `wheelchair_boarding: null`) | 16 |
| Cruces UOCT | 16 |
| Manzanas con calidad de vereda INE 2011 (BUENO 47, REGULAR 14, EXCELENTE 2, MALO 1) | 64 |

- **Valores de `kerb`**: lowered 149, raised 38, flush 24, rolled 3.

Features reales del archivo (propiedades abreviadas):

```json
{"geometry":{"type":"Point","coordinates":[-70.6291945,-33.4439594]},"properties":{"categoria":"solera_rebaje","osm_id":5609684902,"osm_version":3,"osm_timestamp":"2023-12-23T07:05:23Z","tags":{"barrier":"kerb","kerb":"raised","kerb:height":"> 3 cm","wheelchair":"no"}}}
{"geometry":{"type":"LineString","coordinates":[[-70.6243085,-33.4408878],[-70.6243494,-33.4409023]]},"properties":{"categoria":"cruce_linea","osm_id":587310524,"tags":{"crossing":"marked","crossing:island":"no","footway":"crossing","highway":"footway","surface":"asphalt","tactile_paving":"no"}}}
{"geometry":{"type":"Point","coordinates":[-70.627508,-33.440378]},"properties":{"categoria":"cruce_semaforizado_uoct","nom_comuna":"Providencia","name":"J005111","tipo_conex":"Análogo","acceso_1":"Condell","acceso_2":"Rancagua"}}
{"geometry":{"type":"Point","coordinates":[-70.626511,-33.444466]},"properties":{"categoria":"paradero_red_movilidad","stop_id":"PC999","name":"Condell / esq. Marín","wheelchair_boarding":null,"route_codes":["D18"]}}
```

### 6.6 Clases útiles de Mapillary (documentación oficial)

`construction--flat--curb-cut` (rebaje), `construction--flat--crosswalk-plain`, `construction--flat--sidewalk`, `construction--flat--traffic-island`, `construction--flat--pedestrian-area`, `construction--barrier--curb`, `construction--barrier--temporary`, `object--bench` y `object--fire-hydrant`. Todas tienen búsqueda por bbox habilitada, salvo `construction--flat--road`.

## 7. Cobertura geográfica

| Fuente | Cobertura | Actualización |
|---|---|---|
| OSM | Nacional; densidad de atributos muy desigual (§6.1) | Continua (extracto diario Geofabrik) |
| INE Precenso 2011, estado de veredas por manzana | Manzanas urbanas; microdato publicado solo para la RM (GORE, 48 comunas). Agregado comunal IS_40 en 117 comunas con ciudades de más de 50 mil habitantes | 2011 (sin nueva medición: 2.ª-5.ª medición SIEDU "Sin medición") |
| GTFS DTPM / Croma Red Movilidad | Gran Santiago + MetroTren Nos y Rancagua | Mensual o por cambio de programa (vigente 14-11 a 31-12-2026) |
| GTFS DTPR regionales | Gran Valparaíso (verificado), Gran Concepción y otras ciudades (no verificado) | Variable (Valparaíso: feed_version 20250304) |
| UOCT cruces semaforizados | RM (capa GORE). La UOCT opera en 10 regiones según Revista Vial (2020), sin capa regional abierta encontrada | No informada |
| MINVU parques urbanos / áreas verdes | Nacional | 2024 (parques, según iteminfo); 2023 (áreas verdes) |
| DEM 30 m | Global | Estático (SRTM 2000, ASTER, Copernicus ~2011-2015) |

## 8. Limitaciones

1. **Overpass estuvo caído durante toda la sesión** en los espejos indicados y en los alternativos (§5, pruebas 6-9). Lo reemplacé por el procesamiento local del PBF (más robusto y reproducible). Los conteos corresponden al extracto del 2026-12-05.
2. **La asignación a comunas es aproximada**: el nodo central de cada vía decide la comuna. Las vías largas que cruzan límites se asignan a una sola comuna.
3. **Faltan atributos en OSM, y eso no equivale a ausencia física.** En La Pintana hay 0 `kerb`, lo que no implica que no haya rebajes. Además, OSM no registra fecha de verificación por atributo; `check_date` es poco usado (no medido).
4. **El estado de veredas del INE es de 2011**, perceptual (clasificación del enumerador) y por manzana completa, sin distinguir los lados de la manzana. Sirve para priorizar a escala de barrio, no para auditar un tramo.
5. **`wheelchair_boarding` en GTFS** indica que la parada o estación es accesible según el operador (accesibilidad **declarada**), no la operación diaria de los ascensores. No incluye la accesibilidad del bus: la flota con piso bajo o rampa es otro dato que no investigué. Para los paraderos de calle no hay dato: 99,8 % con 0.
6. **Croma** simplifica el GTFS: `0` → `null`; a nivel de estación ignora los andenes con `2`; no expone pathways.
7. **Los DEM de 30 m no sirven para pendientes de vereda.**
   - Miden superficie (SRTM y ASTER son modelos de superficie con edificios y árboles; FABDEM los quita mediante un modelo).
   - Su error vertical es de varios metros y su celda de 30 m promedia la calzada, las fachadas y los taludes.
   - La pendiente longitudinal de una cuadra puede estimarse con cautela en cuadras largas.
   - La pendiente transversal, la del rebaje, la altura de solera y los escalones no se pueden estimar.
   - Para eso se necesita LiDAR (no abierto en Chile), fotogrametría de dron o medición en terreno (inclinómetro o nivel digital).
8. **Los motores de ruteo dependen de las etiquetas.** La documentación de ORS para el perfil `wheelchair` fija por defecto `maximum_incline=6`, `maximum_sloped_kerb=0.06` y `smoothness_type=good`, y permite `minimum_width`. Donde faltan etiquetas, el motor *asume transitable*, y eso sobreestima la accesibilidad en comunas mal mapeadas. Ruteé solo un par de puntos con Valhalla.
9. **Mapillary y ORS requieren registro**, así que no evalué su cobertura en Chile. Las detecciones automáticas de Mapillary tienen falsos positivos y negativos y una fecha de captura variable (`first_seen_at` / `last_seen_at`).
10. **El estado operativo de los ascensores** solo está disponible en canales oficiales no abiertos (App Metro) y en una fuente comunitaria no auditada (Red CCT).
11. **Semántica no documentada**: los campos `pav_aceras` y `repav_acer` de la capa GORE `Veredas_y_calzadas` muestran el mismo valor en comunas distintas. Podrían ser precios unitarios, pero no lo pude verificar. No los uso.

## 9. Oportunidades de innovación

1. **"Índice de confianza del dato" por tramo y comuna.** Antes de puntuar la accesibilidad, mostrar qué porcentaje de la red tiene cada atributo y con qué antigüedad. Así se convierte la desigualdad de datos (§6.1) en un hallazgo de política pública: las comunas con peores veredas son también las menos mapeadas.
2. **Fusión de lo declarado, lo observado y lo normativo:** GTFS (declarado) + OSM y Mapillary (observado) + umbrales del DS 50 (normativo). Cada arista y nodo tendría un estado (presente / ausente / parcial / desconocido / no aplica), una fuente y una fecha.
3. **Prioridad de levantamiento en terreno basada en impacto.** Ordenar los cruces sin dato o con `kerb=raised` según:
   - la demanda (paraderos con más servicios y frecuencia de `Paraderos_2026`; centros de salud y educación);
   - la población mayor o con discapacidad del entorno (agregados INE; agente 02);
   - el estado INE 2011 de la manzana.

   Resultado: "las 100 mediciones que más reducen la incertidumbre por peso invertido".
4. **"Última milla" del Metro accesible.** Las 126 estaciones declaran accesibilidad, pero ¿cuántas personas llegan a un acceso accesible (166 de 298 accesos) por una ruta con rebajes? El grafo peatonal más el GTFS (`location_type=2` con `wheelchair_boarding`) responde eso, estación por estación.
5. **Semáforos sonoros: brecha normativa medible.** Se puede cruzar el padrón UOCT (3.291 cruces RM) con las vías de mayor flujo peatonal y con OSM `traffic_signals:sound`. El DS 50 exige señales auditivas en esas vías y no hay registro público de cumplimiento; AccessChile podría proponer un estándar de datos (agregar un atributo a la capa UOCT).
6. **Perfiles de usuario más allá de la silla de ruedas:**
   - visual: podotáctil, sonido, vibración, islas de refugio;
   - persona mayor: bancos cada N metros, pendiente e iluminación;
   - coche o cuidador: ancho, rebajes y escaleras;
   - cognitivo / neurodivergente: cruces semaforizados, menos maniobras, rutas simples.
7. **Pendientes de Valparaíso como caso emblemático:** las 984 escaleras y 229 vías con `incline` mapeadas, más el DEM, permiten mostrar dónde el terreno impide la accesibilidad y dónde un ascensor o funicular sería la única solución.
8. **Uso de la inversión pública:** la capa GORE `Veredas` (133 proyectos BIP de veredas con costo y avance) puede contrastarse con la brecha (manzanas MALO / NO EXISTE) para ver si la inversión llega donde está el déficit (enlace con el agente 07).

## 10. Recomendaciones para el MVP

1. **Ingesta:**
   - PBF Geofabrik de Chile (diario) procesado con pyosmium. No depender de Overpass en producción.
   - GTFS DTPM completo, con pathways.
   - Croma Red Movilidad para consultas en línea.
   - Capas GORE (`BAS_calidad_veredas`, `MOV_cruces_semaforizados_uoct`, `Paraderos_2026`, `Veredas`).
   - MINVU parques y áreas verdes.
   - DEM Copernicus GLO-30 o SRTM para pendientes de terreno.
2. **Comunas piloto:** Providencia (mejor dato, sirve para validar el método), La Pintana o Puente Alto (peor dato y peor estado INE: muestran la brecha) y Valparaíso (topografía). Esto da contraste y funciona como relato para el jurado (impacto).
3. **Red peatonal (grafo):**
   - **Construcción.** Usar OSMnx (`network_type='walk'` con filtro personalizado que incluya `footway`, `steps`, `pedestrian`, `path`, `crossing`, `elevator`) o un pipeline propio con pyosmium, siguiendo el **esquema OpenSidewalks**: veredas como aristas propias; cruces como aristas; rebajes y soleras como **nodos** en los extremos de los cruces; ascensores y escaleras como aristas.
   - **Calles sin `footway=sidewalk`.** Generar aristas virtuales de vereda a partir de la línea central y de `sidewalk=both/left/right/no`. Con `sidewalk` desconocido se marca `vereda_estado=desconocido`; no se asume que exista.
   - **Atributos de arista:**
     - `tipo` (vereda / cruce / escalera / rampa / ascensor / sendero de parque);
     - `largo_m`;
     - `ancho_m` (`width`) y estado;
     - `superficie` (`surface`) y `regularidad` (`smoothness`);
     - `pendiente_long_pct`: de `incline` OSM o del DEM, marcando la fuente D;
     - `escalones` (`step_count`), `pasamanos` (`handrail`), `iluminado` (`lit`);
     - `cruce_tipo` (`crossing=traffic_signals/marked/unmarked`), `isla` (`crossing:island`);
     - `semaforo_sonoro` (`traffic_signals:sound`), `vibracion`;
     - `podotactil` (`tactile_paving`);
     - `estado_manzana_INE2011` (contexto);
     - `fuente`, `fecha_obs` y `confianza`.
   - **Atributos de nodo:**
     - `kerb` (lowered / flush / raised / rolled / desconocido) y altura `kerb:height` si existe;
     - `tactile_paving`;
     - barreras (`barrier=bollard/gate/…`);
     - ascensor (más su estado operativo si se obtiene);
     - parada o acceso de transporte con `wheelchair_boarding`.
   - **Costos por perfil**, con umbrales del DS 50:

     | Perfil | Regla de costo |
     |---|---|
     | Silla de ruedas | Prohibido: `steps` sin rampa, `kerb=raised`, ancho < 1,20 m, `incline` > 12 %. Penalizado: pendiente 6-12 %, `surface` en sett, cobblestone o gravel, `smoothness` peor que *intermediate* |
     | Coche / cuidador | Como silla de ruedas, con umbrales algo más laxos |
     | Visual | Penalizado: cruces sin semáforo sonoro, sin podotáctil o `unmarked`. Bonificado: `tactile_paving=yes`, isla de refugio |
     | Persona mayor / movilidad reducida | Penalización proporcional a la pendiente y a las escaleras. Bonificado: bancos a menos de 100-200 m (supuesto a validar con el agente 03), iluminación |
     | Cognitivo | Penalizado: cruces no semaforizados y número de giros |

   - **Datos desconocidos.** Calcular **dos rutas o escenarios por consulta**: optimista (desconocido = transitable) y pesimista (desconocido = barrera). Reportar la diferencia como "incertidumbre de ruta". No mezclar el desconocido en un puntaje único.
   - **Análisis:**
     - componentes conexas por perfil, para hallar "islas" sin conexión accesible al resto de la red;
     - aristas puente o *cut-edges* cuyo arreglo reconecta más población (la población mayor por manzana se agrega a nodos);
     - isócronas a paraderos, estaciones, CESFAM y colegios.
   - **Motor.** Valhalla (probado: el servidor público responde con `type=wheelchair`; las opciones de pendiente máxima y penalización de escalones no las verifiqué en esta sesión) o ORS self-hosted con perfil wheelchair. Ambos se pueden desplegar con el PBF de Chile. No desplegué nada.
4. **Salida para el usuario:** mapa de cruces con estado de rebaje (presente / ausente / desconocido), barreras críticas, cobertura del dato por comuna y "próximas mediciones recomendadas".
5. **Muestra lista:** el GeoJSON entregado sirve para prototipar la UI (agente 12) y el grafo, sin depender de APIs.

### Qué se observa por imagen y qué requiere terreno

| Elemento | Imagen de calle (Mapillary / KartaView / Street View*) | Imagen aérea (ortofoto ≤ 15 cm / satélite) | Requiere medición en terreno |
|---|---|---|---|
| Existencia de vereda | Sí | Sí (si no la tapan árboles) | No |
| Ancho total de vereda | Estimable (sin escala precisa) | Estimable con ortofoto de alta resolución | Sí, para verificar ≥ 1,20 m de ruta accesible libre |
| Ancho libre efectivo (descontando postes, árboles, kioscos) | Parcial | Parcial | Sí |
| Estado del pavimento (grietas, baldosas sueltas, raíces) | Sí (clasificación visual) | Limitado | Sí, para la severidad (desnivel en cm) |
| Rebaje de solera (presencia) | Sí (detección `curb-cut`) | Parcial (≤ 10 cm/píxel) | No para presencia |
| Pendiente del rebaje (≤ 12 %), largo (≤ 1,5 m), transversal (≤ 2 %), encuentro 0 cm | No | No | **Sí** (inclinómetro, regla) |
| Altura de solera | Estimable de forma grosera | No | Sí |
| Pavimento podotáctil (presencia y ubicación) | Sí | Parcial (por color y contraste, con alta resolución) | Para el ancho 0,4-0,8 m y la continuidad |
| Cruce demarcado / cebra / isla de refugio | Sí | **Sí** | No |
| Semáforo peatonal (presencia) | Sí | No | No |
| Semáforo sonoro o vibratorio (funciona) | Solo se ve el pulsador | No | **Sí** (o registro de la UOCT/municipio) |
| Duración de la fase peatonal | No | No | Sí (o datos de programación de la UOCT) |
| Escaleras, nº de peldaños, pasamanos | Sí | Escaleras sí; pasamanos no | Para la altura de peldaño y pasamanos |
| Rampas (presencia) / pendiente | Presencia sí | Presencia parcial | Pendiente sí |
| Pendiente longitudinal de la vereda | No | No (DEM de 30 m solo da el terreno general) | Sí (o LiDAR o dron) |
| Obstáculos (postes, bolardos, autos en la vereda, comercio) | Sí (temporal, según fecha de captura) | Parcial | Para la persistencia |
| Paradero: refugio, banco, señal | Sí | Refugio sí | Para la altura y plataforma del paradero y la rampa ≤ 10 % |
| Bancos (presencia) | Sí | Parcial | Para la altura de 0,45 m, apoyabrazos y espacio de 0,90 × 1,20 m |
| Iluminación (luminarias) | Presencia sí | Nocturna satelital (VIIRS, gruesa) | Lux: sí |
| Rejillas y tapas (separación ≤ 1,5 cm) | Parcial | No | Sí |
| Accesos de Metro: ascensor (presencia) | Sí | No | Funcionamiento: no es medición, sino dato operativo |
| Pasarelas (puentes peatonales) | Sí | Sí | Para pendiente y ascensores |

\* Google Street View no permite el uso masivo para extracción de atributos sin licencia; no lo probé.

## 11. Preguntas que todavía deben investigarse

1. ¿Tiene el INE el microdato de "estado de veredas" por manzana del Precenso 2011 para todo el país, y existe una versión equivalente del precenso del Censo 2024? ¿Se puede pedir por transparencia y en qué plazo?
2. ¿Existe una versión pública del catastro nacional de pavimentos SERVIU/MINVU de 2015 (calles, pasajes y aceras, con déficit por comuna)? ¿Qué hay en las carpetas `Obras_Urbanas` y `Urbano` de la IDE MINVU (requieren token)?
3. ¿Tiene la UOCT (o los municipios) un registro de semáforos con señal auditiva? ¿Se puede pedir por transparencia el listado por cruce?
4. ¿Existe una API o feed abierto del estado de ascensores y escaleras mecánicas de Metro, y de EFE? ¿De dónde obtiene sus datos Red CCT?
5. ¿Qué porcentaje de la flota Red tiene piso bajo o rampa operativa? ¿Está en algún dataset DTPM?
6. ¿Cuál es la cobertura real de Mapillary en Chile (secuencias por comuna, fechas) y qué precisión tienen sus detecciones de `curb-cut` frente a OSM en Providencia? Requiere un token gratuito.
7. ¿Los GTFS regionales de Gran Concepción (Biotrén) y otras ciudades traen `wheelchair_boarding` o `pathways`? Hay que descargarlos de DTPR.
8. Copernicus GLO-30, FABDEM y ALOS 12,5 m (CIREN): ¿cuál reproduce mejor las pendientes de Valparaíso, comparado con el `incline` de OSM o con mediciones?
9. ¿Qué municipios tienen geoportales con catastro de veredas, rebajes o mobiliario? Candidatos: Providencia, Las Condes, Santiago, Valparaíso, Concepción. No los recorrí.
10. ¿Cuántos valores `traffic_signals:sound=no` y `tactile_paving=no` provienen de StreetComplete, que implica observación en terreno? Se puede responder con el historial de *changesets*.

---

## Notas para otros agentes

- **01 (normativa):** el texto completo del art. 2.2.8 OGUC está en Croma (`leychile_articles_search` con `norm_id` como **string** `"1088117"`; con número da error de validación). Contiene umbrales medibles: rebaje ≤ 12 % y ≤ 1,5 m, transversal ≤ 2 %, podotáctil de 0,4-0,8 m, semáforos sonoros en vías de mayor flujo, rampas de paradero ≤ 10 % y rejillas ≤ 1,5 cm.
- **02 (demografía):** la capa GORE `BAS_calidad_veredas` trae, por manzana, `tot_viv` y otros conteos de vivienda (`vomp`, `voma`, `vd`, `vc`). Permite cruzar estado de veredas con viviendas; solo agregados.
- **04 y 05 (edificios):** el catastro MINVU de parques urbanos tiene `RUTA_ACCES`, `BAÑO_DISC` y `JUEGOS_ACC` (49 % vacío). En OSM, `wheelchair=*` aparece en 5 a 788 objetos por comuna.
- **07 (inversión):** la capa GORE `Hosted/Veredas` tiene 133 proyectos BIP de veredas con `costo_tota`, `situación` y `avance_fí`. Ejemplo: BIP 40027006, Municipalidad de La Florida, "Aceras", 6,671 km, $2.028.349.000, terminado. La capa `Veredas_y_calzadas` trae valores por comuna de semántica no documentada (posibles precios unitarios). **Ojo con la privacidad:** la capa MINVU `Planes_Programas/Llamado_2025` contiene nombres de personas y RUT; no reproducirla.
- **08 (satélites / visión computacional):** la tabla "imagen vs terreno" de §10 y las clases Mapillary de §6.6. Las ortofotos SAF son pagadas (secundario).
- **10 (APIs):** Overpass estuvo caído todo el 2026-12-05. Usar el PBF Geofabrik con pyosmium (`scratch/06/osm_coverage.py`, unos 5 min para Chile, unos 0,9 GB de RAM). Valhalla público (FOSSGIS) responde sin clave. ORS requiere clave. El GTFS DTPM incluye `pathways.txt`.
- **11 (optimización):** el grafo de §10 con dos escenarios (optimista y pesimista) más las aristas puente da una función objetivo natural: "maximizar población conectada por peso invertido". La capa `Paraderos_2026` aporta frecuencias (`frepma`, `plazaspma`) como peso de demanda.
- **12 (producto):** la muestra GeoJSON está lista para el prototipo. Sugiero mostrar el "porcentaje de red con dato" junto a cualquier indicador.

### Archivos auxiliares (research/scratch/06/)
- **OSM:** `osm_coverage.py`, `osm_coverage.json`, `osm_coverage.md`, `coverage_table.py`, `kerb_density.py`, `make_cov_query.py` (consulta Overpass preparada, sin ejecutar por la caída), `ov.sh`, `ov_log.txt`.
- **GTFS y Red Movilidad:** `gtfs_analyze.py`, `gtfs/` (stops, pathways, levels), `gtfs_valpo/` (stops sin datos de accesibilidad), `rm_*.json` (respuestas Croma), `rm_summary.py`.
- **Elevación:** `elev_profile.py`, `elev_profile_valpo.txt` / `.json`.
- **Muestra y grafo:** `build_sample.py`, `validate_sample.py`, `graph_demo.py` y `graph_demo.txt`, `valhalla_foot.json`, `valhalla_wheelchair.json`.
- **ArcGIS y SIEDU:** `arcgis_probe.py`, `gore_veredas_probe.txt`, `gore_calidad_veredas_por_comuna.json`, `minvu_probe.txt` (muestra de Llamado_2025 omitida por privacidad), `siedu_matriz.xlsm`, `siedu_metadatos_lb2018.pdf`.
- **PBF:** `chile-261205.osm.pbf` (353 MB; se puede borrar tras la fase de investigación).
