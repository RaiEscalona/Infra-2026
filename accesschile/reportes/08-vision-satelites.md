# 08 — Satélites, visión computacional y datos alternativos para detectar barreras urbanas

Agente 08 · AccessChile · Investigación del 2026-12-05 (pruebas entre las 23:15 y las 00:30 UTC aprox.).
Registro de pruebas con comandos y resultados: `research/scratch/08/pruebas_log.md`. Los archivos auxiliares (JSON y resúmenes) están en `research/scratch/08/`.

Convención: **[V]** = lo comprobé yo con una consulta real. **[L]** = solo lo leí en la fuente citada (paper, documentación o página secundaria). **[NV]** = no verificado.

---

## 1. Resumen ejecutivo

- **Los satélites no sirven para auditar la accesibilidad peatonal.** Sentinel-2 (10 m) y Landsat (30 m) no permiten ver rampas, pavimento podotáctil ni anchos de vereda, y tampoco permiten verificar el cumplimiento del DS 50/OGUC. Sí sirven para el contexto y la priorización: vegetación, sombra e islas de calor, expansión urbana, cambios grandes de suelo (verificación gruesa de obras de gran tamaño) y pendiente general con modelos de elevación de 30 m. Los tres catálogos STAC abiertos que probé responden sin clave y tienen escenas recientes de Santiago y Valparaíso: Earth Search, Planetary Computer y Copernicus Data Space **[V]**.
- **La imagen a nivel de calle es la fuente que sí detecta barreras.** Con ella se pueden detectar rebajes, cruces, obstáculos, superficie dañada, escaleras y pavimento podotáctil, con precisiones publicadas de 0,75 a 0,95 en dominio. RampNet, por ejemplo, logra precisión 0,949 y recall 0,873 en rebajes **[L]**. Esas cifras caen con el cambio de cámara, de ciudad o de distancia.
- **Hallazgo clave para Chile: Project Sidewalk ya opera en Santiago y Rancagua** **[V]**.
  - Santiago: 950 etiquetas abiertas (CC0) en Barrio Cívico, Barrio Dieciocho y Bellas Artes, con 309 rebajes, 47 rebajes faltantes, 129 obstáculos y 204 problemas de superficie.
  - Rancagua: 2.018 etiquetas.
  - Las etiquetas incluyen validaciones humanas y de IA, y la imagen subyacente es de 2023 a 2025.
  - Son datos de entrenamiento y validación locales. Ningún otro equipo de la hackathon probablemente los conoce.
- **Huellas de edificios con cobertura real en Chile [V].**
  - Microsoft: 330 teselas para Chile, edición 2026-02-03. Isla de Pascua no tiene tesela.
  - Google Open Buildings v3: cubre Chile, incluidos Juan Fernández y Aysén. Es inferencia de mayo de 2023.
  - Overture 2026-11-18.0: en 1 km² de Santiago centro fusiona OSM (814 edificios), Google (28) y Microsoft (2).
  - Sirven para ubicar edificios y entradas candidatas. No detectan accesibilidad.
- **No hay LiDAR aéreo abierto en Chile [V/L].**
  - El catálogo CSW del Geoportal no devuelve nada para "nube de puntos" ni "modelo digital de superficie".
  - Las ortofotos del SAF son de pago; para el Gran Santiago la más fina es UltraCam de 8 cm (2020) **[L]**.
  - Esri World Imagery en Chile es Vantor/WorldView de 0,31 a 0,5 m, con fechas entre 2024 y 2026 y precisión horizontal declarada de 5 a 8,5 m **[V]**. Basta para ver cruces y veredas anchas, pero no rebajes. Además, sus términos limitan la extracción de datos.
- **Licencias: obstáculo decisivo.**
  - Los términos de Google Maps Platform prohíben crear contenido a partir de Street View, indexar objetos y entrenar modelos **[L]**.
  - Mapillary (imágenes CC BY-SA 4.0) y Panoramax (CC BY-SA 4.0, API sin clave, al menos 50 imágenes en Santiago **[V]**) son utilizables. Las fotos propias son la base más limpia para un MVP.
- **Datos alternativos verificados.** CONASET publica un FeatureServer abierto con 436.521 siniestros del período 2020–2025, de los cuales 30.540 son atropellos **[V]**. Sirve para priorizar dónde auditar.
- **Recomendación de MVP.** Un auditor de visión-lenguaje con salida JSON estricta sobre 30 a 50 fotos de calle de Santiago centro. Cada observación se registra como evidencia con trazabilidad: imagen, hash, fecha, modelo, prompt, confianza y revisión humana. Se contrasta contra las etiquetas de Project Sidewalk y contra OSM. Hay un dato fuerte para el pitch: el benchmark de RampNet muestra que los modelos de visión-lenguaje generales ya rinden F1 de 0,57 a 0,68 en rebajes, sin entrenamiento **[L]**. Aun así, siempre debe haber revisión humana.

## 2. Hallazgos principales

1. **Hay tres catálogos STAC abiertos y operativos para Chile [V].**
   - Earth Search devolvió 30 escenas Sentinel-2 L2A, 8 de Landsat C2 L2 y 27 de Sentinel-1 GRD en Santiago entre el 2026-10-01 y el 2026-12-05.
   - La mejor escena Sentinel-2 es S2B_19HCC_20261113_0_L2A, con 0,01 % de nubes.
   - Copernicus DEM GLO-30 está disponible en S3 público (HTTP 200).
   - Copernicus Data Space expone 443 colecciones. La búsqueda es abierta; la descarga exige cuenta gratuita.
2. **La resolución determina qué se puede detectar.**
   - Un rebaje de 1 a 1,5 m de ancho ocupa 3 a 5 píxeles en una imagen de 0,3 m, y una fracción de píxel en Sentinel-2.
   - Tile2Net, el método de referencia para extraer veredas y cruces desde imagen aérea, se diseñó para ortofotos de 10 a 30 cm. Reporta IoU de 82,67 % en veredas y de 75,42 % en cruces, en ciudades de EE.UU. **[L]**.
   - En Chile, la única fuente de esa calidad para el Gran Santiago es el vuelo SAF UltraCam de 8 cm de 2020, que es de pago **[L]**.
3. **Project Sidewalk Chile es un activo concreto [V].**
   - La API pública devuelve etiquetas con tipo, severidad (1 a 3), etiquetas descriptivas, fecha de la imagen y validaciones.
   - En Santiago: 764 validaciones de IA y 486 humanas; 472 etiquetas marcadas como correctas, 94 incorrectas y 384 sin consenso.
   - Etiquetas descriptivas frecuentes: "missing tactile warning" 81, "narrow" 72, "bumpy" 69, "points into traffic" 57 y "not level with street" 72.
   - La cobertura es muy acotada: 11,5 km auditados de 41,2 km explorables en Santiago.
   - Los datos son CC0. La imagen de origen es Google Street View, y su reutilización depende de los términos de Google **[L]**.
4. **OSM tiene un vacío grande en el detalle peatonal [V].** En aproximadamente 1 km² alrededor de la Plaza de Armas hay:
   - 141 cruces (`highway=crossing`);
   - solo 10 nodos `kerb=*`, de los cuales 8 son `lowered`;
   - **0 nodos `tactile_paving`**;
   - 17 escaleras (`highway=steps`).

   Ese vacío no significa que no exista podotáctil: significa que no está mapeado. Justifica completar el dato con visión computacional y revisión humana.
5. **Huellas de edificios [V].**
   - Microsoft, tesela de Coyhaique: 22.019 polígonos, todos con `height=-1` (sin altura) y confianza entre 0,49 y 1,0.
   - Google v3: 726 edificios en Juan Fernández y 56.511 en la tesela de Aysén, con confianza media de 0,755.
   - Overture, Santiago centro: 844 edificios; 110 con altura y 126 con número de pisos.
   - Microsoft declara hoy licencia CDLA Permissive 2.0 en su README, mientras que la documentación de Overture la lista como ODbL. Hay que tenerlo en cuenta si se redistribuye **[V]**.
6. **Data Cube Chile existe, pero no es accesible por máquina desde aquí [V].**
   - `explorer.datacubechile.cl/stac` responde `HTTP 202` con `x-amzn-waf-action: challenge` a curl, y `403 Forbidden` al navegador remoto de Croma.
   - Según el propio explorador, su `s2_l2a` es el mismo producto de Element84 **[L]**, así que Earth Search lo reemplaza.
   - Su valor diferencial son los geomedianos anuales y estacionales de Landsat y Sentinel-2 **[L]**.
7. **CopernicusLAC Chile (U. de Chile / CMM y UE) exige cuenta.** Su repositorio Sentinel muestra el aviso "todos los usuarios deben crear una nueva contraseña". El dominio `copernicuslac.eu` no resuelve; el que funciona es `copernicuslac-chile.eu` **[V]**. Ofrece el Atlas Urbano y cobertura de suelo de capitales LAC **[L]**, útiles como contexto.
8. **Mapillary no se puede consultar sin token [V].**
   - La API devuelve `Invalid OAuth 2.0 Access Token` (código 190) y las teselas responden 403. El visor web no cargó en el navegador remoto.
   - Hay evidencia indirecta de cobertura: Global Streetscapes, construido sobre todo con Mapillary y KartaView, incluye 5 ciudades chilenas con 30.224 imágenes (Maipú 16.335, Santiago 12.214, Pucón 887, Los Andes 523, Caldera 265) **[V]**.
   - El token es gratuito, pero exige registrarse, cosa que no hice.
9. **KartaView es casi irrelevante en Chile [V].** Hay entre 0 y 6 fotos en radios de 500 m en Santiago, Providencia, Valparaíso, Viña, Temuco y Concepción, la mayoría de 2017 a 2023.
10. **Los modelos de visión-lenguaje ya compiten como auditores [L].** El informe interno de RampNet (2026-09-21) compara modelos de visión-lenguaje sin entrenamiento específico en 8 ciudades de EE.UU. (F1 agregado):
    - RampNet: 0,792.
    - Gemini 3.1 Pro: 0,575.
    - Claude Opus 5: 0,568.
    - OWLv2: 0,065 y Grounding DINO: 0,053. Los detectores de vocabulario abierto disparan cajas casi al azar.

    Una actualización del 2026-10-20 señala que Claude Opus 5.5 supera a RampNet en 2 de 14 subconjuntos. La conclusión para el MVP: un modelo de visión-lenguaje con esquema estructurado es viable para demostrar; un detector especializado es mejor para escalar.
11. **Sensado con el teléfono [L].** El acelerómetro clasifica superficies con 92 a 99 % de exactitud en laboratorio y 82 a 86 % en tiempo real (MyPath). El LiDAR del iPhone coincidió con mediciones de campo en la mayoría de los chequeos de rebajes (6/8 a 11/11), con falsos incumplimientos de pendiente transversal. Mide geometría razonablemente, pero no certifica cumplimiento.
12. **Evidencia para verificar obras antes y después [V].** Esri Wayback tiene 199 versiones de World Imagery, de 2014-02-20 a 2026-11-18, con metadatos de fecha y sensor por punto. Junto con Sentinel-2 (revisita de pocos días) permite verificar de forma gruesa obras grandes, como un parque o un paseo peatonal. No permite verificar una rampa.

## 3. Fuentes verificadas

| Fuente | Organismo | URL exacta | Clase | Fecha consulta |
|---|---|---|---|---|
| Earth Search STAC (S2 L2A, Landsat C2 L2, S1 GRD, Cop-DEM) | Element84 / AWS Open Data | https://earth-search.aws.element84.com/v1/search | C (datos oficiales ESA/USGS redistribuidos) | 2026-12-05 |
| Copernicus DEM GLO-30 (COG) | ESA/Airbus vía AWS | https://copernicus-dem-30m.s3.amazonaws.com/Copernicus_DSM_COG_10_S34_00_W071_00_DEM/Copernicus_DSM_COG_10_S34_00_W071_00_DEM.tif | A | 2026-12-05 |
| Planetary Computer STAC | Microsoft | https://planetarycomputer.microsoft.com/api/stac/v1/search | C | 2026-12-05 |
| Copernicus Data Space STAC | ESA/Comisión Europea | https://stac.dataspace.copernicus.eu/v1/ | A (búsqueda abierta; descarga con cuenta) | 2026-12-05 |
| Microsoft Global ML Building Footprints | Microsoft | https://minedbuildings.z5.web.core.windows.net/global-buildings/dataset-links.csv | D | 2026-12-05 |
| Google Open Buildings v3 (teselas) | Google Research | https://openbuildings-public-dot-gweb-research.uw.r.appspot.com/public/tiles.geojson | D | 2026-12-05 |
| Overture Maps buildings 2026-11-18.0 | Overture Maps Foundation | https://stac.overturemaps.org/2026-11-18.0/buildings/building/collection.json | C/D | 2026-12-05 |
| Data Cube Chile (explorador) | Data Observatory / UAI / CSIRO | https://explorer.datacubechile.cl/stac | E (bloqueado por WAF) | 2026-12-05 |
| CopernicusLAC Chile | U. de Chile (CMM) / UE | https://copernicuslac-chile.eu/nuestros-servicios/repositorio-de-imagenes-sentinel/ | E (requiere cuenta) | 2026-12-05 |
| Mapillary API v4 | Meta | https://graph.mapillary.com/images | E sin token (C con token) | 2026-12-05 |
| KartaView API | Grab | https://api.kartaview.org/2.0/photo/ | C (cobertura mínima) | 2026-12-05 |
| Panoramax API federada | OpenStreetMap France / IGN | https://api.panoramax.xyz/api/search | C | 2026-12-05 |
| Global Streetscapes | NUS Urban Analytics Lab | https://huggingface.co/datasets/NUS-UAL/global-streetscapes (cities688.csv) | C | 2026-12-05 |
| Project Sidewalk Santiago | U. Washington / Makeability Lab | https://sidewalk-santiago.cs.washington.edu/v3/api/overallStats?filetype=json | C (CC0) | 2026-12-05 |
| Project Sidewalk Rancagua | U. Washington | https://sidewalk-rancagua.cs.washington.edu/v3/api/overallStats?filetype=json | C (CC0) | 2026-12-05 |
| Project Sidewalk ciudades | U. Washington | https://sidewalk-cdmx.cs.washington.edu/v3/api/cities?filetype=json | C | 2026-12-05 |
| OSM API 0.6 (recorte Plaza de Armas) | OpenStreetMap | https://api.openstreetmap.org/api/0.6/map?bbox=-70.656,-33.442,-70.646,-33.434 | C | 2026-12-05 |
| CONASET siniestros 2020–2025 | CONASET / MTT | https://services3.arcgis.com/vaJl1B5HEzZj7154/arcgis/rest/services/Base_SINIESTROS_2020_2025/FeatureServer/0 | A/B (Hub indica "No License Provided") | 2026-12-05 |
| CONASET Hub (búsqueda) | CONASET | https://mapas-conaset.opendata.arcgis.com/api/search/v1/collections/all/items?q=atropello | A | 2026-12-05 |
| Geoportal de Chile CSW | SNIT / Bienes Nacionales | https://geoportal.cl/csw | B | 2026-12-05 |
| Esri World Imagery Wayback (configuración) | Esri | https://s3-us-west-2.amazonaws.com/config.maptiles.arcgis.com/waybackconfig.json | E para extracción (licencia propietaria) | 2026-12-05 |
| Esri World Imagery Metadata 2026 r11 | Esri | https://metadata.maptiles.arcgis.com/arcgis/rest/services/World_Imagery_Metadata_2026_r11/MapServer | C (metadatos) | 2026-12-05 |
| SAF: vuelos disponibles (FAQ) | Servicio Aerofotogramétrico FACh | https://www.saf.cl/preguntas/ | E (de pago, a pedido) **[L]** | 2026-12-05 |
| Términos Google Maps Platform | Google | https://cloud.google.com/maps-platform/terms | n/a **[L]** | 2026-12-05 |
| Términos Mapillary | Meta | https://www.mapillary.com/terms | n/a **[L]** | 2026-12-05 |
| Licencia Microsoft Footprints (README) | Microsoft | https://raw.githubusercontent.com/microsoft/GlobalMLBuildingFootprints/main/README.md | n/a **[V]** | 2026-12-05 |

Literatura y modelos citados (todos **[L]**):

| Recurso | URL |
|---|---|
| Tile2Net (Hosseini et al., 2023, CEUS 101:101950) | https://fmiranda.me/publications/pdfs/tile2net.pdf |
| RampNet (O'Meara et al., ICCVW 2025) y erratum | https://arxiv.org/abs/2508.09415 · https://github.com/ProjectSidewalk/RampNet · https://huggingface.co/projectsidewalk/rampnet-model |
| Informe interno RampNet 1.0 (benchmark de modelos de visión-lenguaje) | https://github.com/ProjectSidewalk/RampNet/blob/main/docs/rampnet1_report.md |
| Weld et al., ASSETS 2019 | https://makeabilitylab.cs.washington.edu/media/publications/Weld_DeepLearningForAutomaticallyDetectingSidewalkAccessibilityProblemsUsingStreetscapeImagery_ASSETS2019.pdf |
| Liu et al., ASSETS 2024 (etiquetas detalladas, dataset abierto) | https://doi.org/10.1145/3663548.3688531 |
| Mask2Former, model zoo (Mapillary Vistas) | https://github.com/facebookresearch/Mask2Former/blob/main/MODEL_ZOO.md |
| Clases de Mapillary Vistas ("Curb Cut", "Crosswalk - Zebra") | https://www.mapillary.com/developer/api-documentation/detections |
| SegFormer (NeurIPS 2021) | https://proceedings.neurips.cc/paper_files/paper/2021/file/64f1f27bf1b4ec22924fd0acb550c235-Paper.pdf |
| Global Streetscapes (Hou et al., 2024, ISPRS J.) | https://doi.org/10.1016/j.isprsjprs.2024.06.023 |
| Detección de pavimento táctil con YOLOv8 (Bitlis, 2024) | https://doi.org/10.17798/bitlisfen.1432965 |
| MDPY, YOLOv3-Dense (Gazi Univ., 2020) | https://dergipark.org.tr/en/download/article-file/1039985 |
| TaPaD, dataset de podotáctil con deterioro (Data in Brief, 2026, CC BY 4.0) | https://doi.org/10.1016/j.dib.2026.113407 |
| Modelos de lenguaje multimodales como auditores (Professional Geographer, 2024) | https://doi.org/10.1080/00330124.2024.2404894 |
| SAGAI (análisis de calles con modelos de visión-lenguaje) | https://arxiv.org/html/2504.16538 |
| Vocabulario abierto para tipos de pavimento (IJGI, 2024) | https://www.mdpi.com/2220-9964/13/12/422 |
| OpenSidewalks Schema | https://github.com/OpenSidewalks/OpenSidewalks-Schema |
| MyPath (vibración en silla de ruedas) | https://doi.org/10.13016/m2hhr0-rzwp |
| LiDAR del iPhone para accesibilidad, MPC-24-563 | https://www.ugpti.org/resources/reports/downloads/mpc24-563.pdf |
| NeRF frente a LiDAR para veredas (Infrastructures, 2025) | https://www.mdpi.com/2412-3811/10/8/191 |
| Open Buildings 2.5D Temporal | https://sites.research.google/gr/open-buildings/temporal |
| FABDEM v1-2 (CC BY-NC-SA 4.0) | https://data.bris.ac.uk/data/dataset/s5hqmjcdj8yo2ibzi9b4ew3sn |
| ALOS PALSAR RTC (el DEM de 12,5 m es SRTM remuestreado) | https://www.earthdata.nasa.gov/data/projects/alos-palsar-rtc-project |
| Dataset de entradas en Manhattan (modelo multimodal más revisión humana) | https://doi.org/10.5281/zenodo.24217750 |
| Atlas LiDAR por país: Chile "Restricted" (fuente secundaria) | https://www.technicalgis.com/lidar-elevation-atlas/chile/ |

## 4. Datos efectivamente disponibles

### 4.1 Evaluación por fuente

| Fuente | Resolución espacial | Antigüedad / actualización | Licencia | Costo | Qué sirve de forma realista para accesibilidad |
|---|---|---|---|---|---|
| Sentinel-2 L2A | 10 m (RGB/NIR), 20 m (red-edge/SWIR) | Revisita aprox. 5 días; escenas de 2026-12-03 en Santiago **[V]** | Copernicus, libre | 0 | NDVI y arbolado (sombra) por manzana; materialidad gruesa; expansión urbana; cambio de suelo en obras de más de 1 ha. **No sirve para rampas, veredas ni cruces.** |
| Landsat 8/9 C2 L2 (incluye temperatura superficial) | 30 m; térmica de 100 m remuestreada a 30 m | 8 escenas en 2 meses **[V]**; archivo desde 1984 | Dominio público USGS | 0 | Islas de calor superficial: exposición al calor de personas mayores o con discapacidad que caminan o esperan locomoción; series largas de expansión. |
| Sentinel-1 GRD (SAR) | Aprox. 10 m | 27 escenas en 2 meses **[V]** | Copernicus, libre | 0 | Detección de cambio con o sin nubes (zona sur); grandes movimientos de tierra. No sirve a escala peatonal. |
| Copernicus DEM GLO-30 / NASADEM / SRTM | 30 m, superficie (incluye edificios y árboles) | GLO-30 versión 2021 **[V]**; datos de 2010–2015 | GLO-30 libre con atribución | 0 | Pendiente general de calles y barrios (cerros de Valparaíso, Antofagasta). En ciudad la pendiente se contamina con los edificios. **No mide la pendiente de un rebaje.** |
| FABDEM | 30 m, terreno (sin edificios ni bosque) | V1-2 (2023) | **CC BY-NC-SA 4.0** (no comercial) | 0 para uso no comercial | Pendiente de calle más realista que GLO-30. Para producto comercial hay que licenciar. |
| "ALOS PALSAR 12,5 m" | Píxel de 12,5 m, pero el DEM es SRTM remuestreado | 2006–2011 | ASF, requiere Earthdata login | 0 con registro | No aporta más detalle que SRTM **[L]**. No recomendado. |
| Esri World Imagery (Vantor/Maxar) | 0,31 a 0,5 m; precisión horizontal 5 a 8,5 m **[V]** | Santiago 2025-09, Valparaíso 2026-04, Temuco 2026-01, Arica 2024-01 **[V]**; 199 versiones en Wayback | Propietaria; permitido trazar para OSM **[L]** | Depende del uso | Revisión humana: cruces demarcados, veredas anchas, plazas, antes/después de obras. Extracción automática masiva **no autorizada** sin licencia **[L]**. |
| Google Maps satélite y Street View | Muy alta | Street View en Santiago centro de 2023–2025, según las fechas de imagen de las etiquetas de Project Sidewalk **[V]** | **Prohíbe crear contenido, indexar objetos y entrenar modelos** (sección 3.2.3(c) de los términos) **[L]** | De pago por petición | Solo visualización enlazada (deep link) para un revisor humano. **No usar para detección automática.** |
| Bing / Maxar directo | 0,3 a 0,5 m | n/a | Permitido trazar en OSM (Bing); comercial con licencia | n/a | No probado **[NV]**. |
| Ortofoto SAF | 8 cm (UltraCam, Gran Santiago 2020), 16 cm (2012), 42 cm (2011) **[L]** | A pedido | Comercial, todos los derechos reservados | Pagado; cotización por KMZ **[L]** | La única fuente con resolución tipo Tile2Net en Chile. Hay que preguntar si un municipio piloto ya la compró. |
| Ortofotos municipales | Variable | Las Condes tiene visor ArcGIS **[L]**; no comprobé capas de ortofoto | Variable | n/a | **[NV]**: ninguna encontrada en el CSW del Geoportal (los 38 resultados para "ortofoto" son estudios agrológicos rurales de CIREN) **[V]**. |
| LiDAR aéreo | n/a | SAF a pedido **[L]** | No abierto | Pagado | **No existe LiDAR abierto nacional** **[V/L]**. |
| Microsoft Building Footprints | Polígonos; imágenes de 2014–2024 según fuente secundaria | Edición 2026-02-03; 330 teselas para Chile **[V]** | CDLA Permissive 2.0 (README) **[V]** | 0 | Ubicación y área de edificios; base para encontrar fachadas y entradas candidatas. Sin altura en la muestra de Coyhaique. |
| Google Open Buildings v3 | Polígonos desde imagen de 50 cm | Inferencia de mayo de 2023 | CC BY 4.0 u ODbL **[L]** | 0 | Igual que Microsoft. Cubre Chile **[V]**. La versión 2.5D Temporal (2016–2023) da presencia y altura anual a 4 m efectivos **[L]**. |
| Overture buildings | Fusión de fuentes | Mensual (2026-11-18.0) **[V]** | ODbL | 0 | Mejor base única: OSM primero y luego las de ML. Altura y pisos en aprox. 13–15 % de los edificios de la muestra **[V]**. |
| Mapillary | Fotos de calle y 360° | Variable | Imágenes CC BY-SA 4.0; API con token gratuito **[L]** | 0 con registro | Insumo principal de imagen abierta. Incluye detecciones propias como "Curb Cut", "Crosswalk - Zebra" y "Sidewalk" **[L]**; su calidad en Chile no está verificada. |
| KartaView | Fotos | 2017–2026, muy escasa **[V]** | CC BY-SA 4.0 **[L]** | 0 | Marginal. |
| Panoramax | Fotos y 360° | ≥50 imágenes en Santiago, sobre todo de 2016 **[V]** | CC BY-SA 4.0 **[V]** | 0, sin clave | Repositorio abierto donde AccessChile podría alojar sus propias capturas (instancia federada). |
| Fotos propias / video de teléfono | Muy alta | Bajo demanda | Propia (definir licencia; anonimizar rostros y patentes) | Bajo | **Fuente principal del MVP.** |
| Acelerómetro del teléfono | Señal de vibración de 50 a 100 Hz, por tramo | Bajo demanda | Propia | Bajo | Rugosidad y clase de superficie, discontinuidades y desniveles. Exactitud de 82 a 99 % **[L]**. |
| LiDAR del iPhone / iPad Pro | Nube de puntos de cm en distancias cortas | Bajo demanda | Propia | Dispositivo | Ancho, altura de solera y pendiente aproximada de rebajes. Variabilidad en pendiente transversal **[L]**. Sirve para triage, no para certificar. |
| Project Sidewalk Santiago y Rancagua | Etiquetas puntuales sobre Street View | 2025–2026; imágenes de 2023–2025 **[V]** | **CC0** **[L]** | 0 | Verdad de terreno local para validar modelos y contraste en el MVP. |
| CONASET siniestros 2020–2025 | Puntos geocodificados | Anual | Hub: "No License Provided"; contactar observatorio@mtt.gob.cl **[L]** | 0 | Priorizar intersecciones con atropellos. Solo usar agregados. |
| OSM | Vectores | Vivo | ODbL | 0 | Línea base de cruces, `kerb`, `tactile_paving` y `wheelchair`, muy incompleta **[V]**. Destino natural para devolver hallazgos validados. |

### 4.2 Matriz "elemento de accesibilidad × fuente"

Leyenda: **D** = detectable de forma realista · **P** = parcialmente, o solo con revisión humana o condiciones favorables · **N** = no detectable. La precisión indicada es la reportada en la literatura, en el dominio original del estudio; en Chile no está medida.

Columnas: S2/L = Sentinel-2 y Landsat · DEM = DEM de 30 m · VHR = satélite de 0,3 a 0,5 m (Esri) · Orto = ortofoto aérea de 10 cm o menos · Calle = imagen a nivel de calle (Mapillary, Panoramax o propia) · VLM = modelo de visión-lenguaje sobre foto de calle · Acel = acelerómetro · iLiDAR = LiDAR del iPhone · Huellas = huellas de edificios.

| Elemento | S2/L | DEM | VHR | Orto | Calle | VLM | Acel | iLiDAR | Huellas | Precisión reportada (cita) |
|---|---|---|---|---|---|---|---|---|---|---|
| Presencia de vereda | N | N | P | D | D | D | P (si se recorre) | D | N | Tile2Net en ortofoto: IoU 82,67 %, P 0,90, R 0,92. SegFormer-B5 (Cityscapes), clase vereda: IoU 0,871 (fuente secundaria, issue de GitHub) |
| Ancho de vereda | N | N | N/P (solo veredas >3 m) | P | P (con calibración monocular) | P (estimación débil) | N | D (aprox.) | N | SAGAI: estimación de ancho "lower but informative" **[L]**, sin cifra |
| Cruce peatonal demarcado | N | N | P | D | D | D | N | N | N | Tile2Net cruces: IoU 75,42 %, P/R 0,86. Mapillary Vistas tiene la clase "Crosswalk - Zebra" |
| Rebaje / rampa de cruce | N | N | N | P | D | P a D | P (detecta el golpe si no hay rebaje) | D (geometría) | N | RampNet: P 0,949, R 0,873, AP 0,9205 (en dominio); F1 agregado en 8 ciudades 0,792. Modelos de visión-lenguaje sin entrenamiento: F1 0,54 a 0,58 (Opus 5.5 hasta 0,68 en un subconjunto). Weld 2019: P 93,2 %, R 96,8 % (autovalidación). OWLv2 y Grounding DINO: F1 aprox. 0,05–0,07 |
| Falta de rebaje | N | N | N | P | D | P | P | P | N | Weld 2019: la confusión más común es rebaje frente a falta de rebaje **[L]** |
| Pendiente del rebaje / cumplimiento normativo | N | N | N | N | N | N | N | P (variabilidad) | N | MPC-24-563: coincidió con campo en 6/8 a 11/11 chequeos; falsos positivos en pendiente transversal |
| Pavimento podotáctil (presencia) | N | N | N | P (si contrasta) | D | P a D | P (vibración característica) **[NV]** | N | N | YOLOv8: F1 0,940, mAP@0,5 0,977 (dataset propio, Turquía). MDPY: F1 89 %. Liu 2024: "missing tactile warning" con P/R altos (cifra exacta **[NV]**) |
| Podotáctil (estado: roto, sucio, gastado) | N | N | N | N | P | P | N | N | N | TaPaD (2026) aporta etiquetas de deterioro; sin cifras de modelo verificadas |
| Superficie dañada, rugosidad, raíces | N | N | N | P | P | P | D | P | N | Weld 2019 problemas de superficie: P 75,3 %, R 59,5 %. MyPath: 92,3 % solo con acelerómetro, 96 % con giroscopio, 82–86 % en tiempo real. MSN 2022: 98,9 % |
| Tipo de pavimento (adoquín, asfalto, tierra) | N | N | P | P | D | D | D | N | N | CLIP ajustado: TPR de 56,04 % a 93,5 % (IJGI 2024) |
| Obstáculos fijos (postes, kioscos, árboles) | N | N | N | P | D | D | N | P | N | Weld 2019 obstrucciones: P 83 %, R 82 % |
| Obstáculos temporales (autos en vereda, comercio) | N | N | N | N | D (en esa fecha) | D | N | N | N | Válido solo para la fecha de la imagen; requiere repetición |
| Escaleras de acceso a edificio | N | N | N | N | D | D | P | D | P (ubica edificios) | YOLOv5 Corea: escaleras y rampas peores que puertas (cifra **[NV]**). Faster R-CNN storefront: escaleras R 97,9 %, P 26 % (repositorio académico) |
| Rampa de acceso a edificio | N | N | N | N | P | P | N | D | P | Mismo estudio storefront: rampas P 7,7 %, R 10 %. Clase difícil |
| Semáforo peatonal | N | N | N | N | D | D | N | N | N | Project Sidewalk etiqueta "Signal" |
| **Semáforo sonoro / señal auditiva** | N | N | N | N | **N** (visualmente) | N | N | N | N | No detectable en imagen; requiere audio o inventario UOCT |
| Pendiente general de la calle | N | D (gruesa) | N | P (con estéreo) | N | N | P | P | N | DEM de 30 m: sin cifra de precisión en contexto urbano |
| Sombra y arbolado | D (NDVI) | N | D | D | D | D | N | N | N | n/a |
| Calor superficial | D (Landsat TIR) | N | N | N | N | N | N | N | N | Estudios en Santiago con MODIS/Landsat **[L]** |
| Edificio existe / huella | P (2.5D Temporal) | N | D | D | P | P | N | N | D | Confianza por polígono **[V]** |
| Obra grande nueva o cambiada (parque, paseo) | P (>1 ha) | N | D (Wayback) | D | D | D | N | N | P | n/a |
| Iluminación nocturna | P (VIIRS, no probado) | N | N | N | P (fotos nocturnas) | P | N | N | N | **[NV]** |
| Información de accesibilidad interior | N | N | N | N | N | N | N | N | N | Requiere declaración o visita |

**Regla de interpretación:** toda celda D o P produce **accesibilidad observada** en una fecha dada. Nunca equivale a **cumplimiento normativo verificado**, que requiere medición en terreno o un documento oficial de recepción de obras. Cuando no hay imagen, el estado es "desconocido", no "ausente".

### 4.3 Tecnologías de visión: qué usar y para qué

| Tecnología | Qué hace | Ventaja | Limitación | Uso en AccessChile |
|---|---|---|---|---|
| Segmentación semántica (SegFormer, Mask2Former con Cityscapes o Mapillary Vistas) | Píxeles de vereda, calzada, solera, rebaje ("Curb Cut" en Vistas), cruce, poste y vegetación | Modelos preentrenados en Hugging Face. Mask2Former Swin-L en Vistas: mIoU 63,2 (64,7 con multiescala) **[L]** | El mIoU global oculta clases pequeñas como el rebaje; la IoU por clase no está verificada | Métricas por tramo: proporción de vereda visible, obstrucción y continuidad |
| Detección de vocabulario abierto (Grounding DINO, OWLv2, YOLO-World) | Cajas desde texto ("curb ramp", "stairs") | Sin entrenamiento | En rebajes, precisión de 0,03 y F1 de 0,05 **[L]**: no sirven solos | Propuestas de recorte para un modelo de visión-lenguaje o etiquetado asistido |
| SAM 2 | Máscaras a partir de un punto o una caja | Excelente para etiquetado y medición | No sabe qué es cada cosa | Acelerar la anotación humana; medir el área de vereda libre |
| Modelos de visión-lenguaje como auditores (Claude, Gemini, Qwen-VL) con JSON | Lista de verificación estructurada por foto | Flexible y multiclase; explica su razonamiento; F1 de 0,57 a 0,68 en rebajes sin entrenamiento **[L]** | Optimistas, no calibrados, sin coordenadas exactas, costo por llamada; menor recall a distancia | **Motor del MVP** |
| RampNet (ConvNeXt V2, puntos clave) | Rebajes en panoramas | Pesos abiertos en Hugging Face; AP 0,92 en dominio | Sensible a la cámara (−0,115 F1 al cambiarla); entrenado en EE.UU.; recall de 0,18 a más de 25 m | Detector especializado en fase 2; validar con Project Sidewalk Santiago |
| Etiquetadores de Project Sidewalk (DINOv2) | Clasifican etiquetas como "missing tactile warning" o "narrow" sobre recortes | Abiertos en Hugging Face | Requieren el recorte de la etiqueta | Clasificar estado en recortes propios |
| Tile2Net | Veredas y cruces desde ortofoto, luego red peatonal | Código abierto | Necesita ortofoto de 10 a 30 cm; entrenado en EE.UU. | Solo si se consigue una ortofoto SAF municipal |
| OpenSidewalks Schema | Estándar de red peatonal con `kerb=lowered`, `tactile_paving` y aristas | Compatible con OSM | — | Modelo de datos de salida |
| Global Streetscapes | 10 millones de imágenes con más de 300 atributos (calidad, luz, vista) | Filtra imágenes útiles; atributos con 68,3 a 99,9 % de exactitud **[L]** | Licencia CC BY-NC-ND del manuscrito; solo centros de 2×2 km | Filtro de calidad de imagen y precedente metodológico |

## 5. Pruebas de acceso realizadas

Todas se hicieron el 2026-12-05, sin clave ni registro. El detalle completo está en `scratch/08/pruebas_log.md`.

| # | Consulta | Resultado real |
|---|---|---|
| 1 | `POST https://earth-search.aws.element84.com/v1/search` con S2 L2A, bbox de Santiago centro (-70.68,-33.47,-70.63,-33.43), 2026-10-01/2026-12-05 y nubes <20 % | HTTP 200; 8 escenas (19HCC y 19HCD) |
| 2 | Mismo endpoint sin filtro de nubes, por colección | S2: 30 · Landsat C2 L2: 8 · S1 GRD: 27 · NAIP: 0 · cop-dem-glo-30: 1 ítem (`Copernicus_DSM_COG_10_S34_00_W071_00_DEM`) |
| 3 | `curl -I` al COG de Copernicus DEM en S3 | HTTP 200 (Last-Modified 2022-05-09) |
| 4 | Planetary Computer `/api/stac/v1/search`, S2 Valparaíso (T19HBD), noviembre de 2026 | HTTP 200; 5 escenas con 50 a 87 % de nubes (niebla costera) |
| 5 | Copernicus Data Space `/v1/collections` y `/v1/search` | HTTP 200; 443 colecciones; mismas 5 escenas de Valparaíso; `ccm-optical` (misiones contribuyentes VHR) en Santiago: 0 |
| 6 | Microsoft `dataset-links.csv` | HTTP 200; 330 filas para Chile; aprox. 565 MB comprimidos; Isla de Pascua sin tesela |
| 7 | Tesela Microsoft 212013001 (Coyhaique) | 1er intento: curl exit 6 (DNS); reintento OK: 22.019 polígonos |
| 8 | Google Open Buildings `tiles.geojson`; teselas 96f y bd9 | 333 teselas, 21 sobre Chile; 726 edificios en Juan Fernández; 56.511 en Aysén |
| 9 | Overture: STAC más lectura anónima con `pyarrow` de `part-00009` (script `ov_query.py`) | 844 edificios en aprox. 1 km² de Santiago centro, en 21,9 s |
| 10 | `curl https://explorer.datacubechile.cl/stac` | HTTP 202, `x-amzn-waf-action: challenge`, cuerpo vacío |
| 11 | Croma `browser_open` a Data Cube Chile (stac/search y products/s2_l2a) | "403 Forbidden" |
| 12 | Croma `extract_markdown` a Data Cube Chile | "Internal error while querying the source" |
| 13 | CopernicusLAC: `curl copernicuslac.eu` / `copernicuslac-chile.eu`; Croma `extract_markdown` | 000 (no resuelve) / 200; el repositorio exige cuenta |
| 14 | `GET https://graph.mapillary.com/images?bbox=...` sin token | `{"error":{"message":"Invalid OAuth 2.0 Access Token","type":"MLYApiException","code":190}}` |
| 15 | `tiles.mapillary.com` sin token | HTTP 403 |
| 16 | Croma `browser_open` en mapillary.com/app (Santiago) | Pantalla de carga tras 16 s; sin datos |
| 17 | `api.openstreetcam.org` / `api.kartaview.org/2.0/photo` | curl exit 60 (SSL) / HTTP 200; radio mayor a 500 → `400 VALIDATOR`; entre 0 y 6 fotos por punto |
| 18 | Hugging Face Global Streetscapes `cities688.csv` | 5 ciudades chilenas, 30.224 imágenes |
| 19 | Overpass `private.coffee` y `kumi.systems` | Ambos: `runtime error: open64: 2 No such file or directory /opt/osm/db//osm3s_osm_base` |
| 20 | Alternativa: API OSM 0.6 `map?bbox=-70.656,-33.442,-70.646,-33.434` | HTTP 200, 4,1 MB; conteos de etiquetas peatonales |
| 21 | Project Sidewalk `/v3/api/cities`, `/overallStats` y `/rawLabels` (Santiago) | 65 ciudades; Santiago y Rancagua públicas; 950 etiquetas |
| 22 | CONASET Hub `api/search/v1` y FeatureServer `query` con `outStatistics` | 436.521 siniestros; 30.540 atropellos; serie de la comuna de Santiago |
| 23 | `geoportal.cl/csw` GetRecords con CQL | `AnyText like` sin prefijo → "Invalid Filter syntax"; con `csw:AnyText` funciona; 0 resultados para "nube de puntos" y "modelo digital de superficie" |
| 24 | Wayback config y `World_Imagery_Metadata_2026_r11` | 199 versiones; fecha, sensor y resolución por punto en 4 ciudades |
| 25 | `api.panoramax.xyz/api/search` (Santiago) | HTTP 200; 50 imágenes CC-BY-SA-4.0 |
| 26 | Playwright MCP local | Error: Chromium "chrome" no encontrado en /opt/google/chrome/chrome |

## 6. Ejemplos reales

**a) Escenas satelitales reales de Santiago (Earth Search):**

| ID | Fecha | Nubes | Uso |
|---|---|---|---|
| S2B_19HCC_20261113_0_L2A | 2026-11-13 14:52 UTC | 0,01 % | NDVI y verde urbano de primavera |
| S2C_19HCD_20261108_0_L2A | 2026-11-08 | 0,01 % | Ídem, tesela norte |
| LC09_L2SP_233083_20261204_02_T1 | 2026-12-04 | n/d | Temperatura superficial, isla de calor de verano |
| S1C_IW_GRDH_1SDV_20261203T232722_... | 2026-12-03 | n/a (radar) | Detección de cambio |

**b) Etiqueta real de Project Sidewalk Santiago** (sin `user_id`; muestra de 15 en `ps_santiago_sample15.geojson`):

```json
{"label_id":24921,"label_type":"Crosswalk","severity":1,"region_name":"Barrio Dieciocho",
 "osm_way_id":44061475,"image_capture_date":"2024-05","pano_source":"gsv","correct":true,
 "agree_count":2,"disagree_count":0,"validator_types":["AI","Human"],
 "coordinates":[-70.65729532468589,-33.445641878971884]}
```

Etiquetas descriptivas más frecuentes en Santiago: `utility panel` 106, `missing tactile warning` 81, `not level with street` 72, `narrow` 72, `bumpy` 69, `points into traffic` 57, `cracks` 34, `paint fading` 31, `very long crossing` 22, `brick/cobblestone` 16, `parked car` 12 y `steep` 10.

**c) Vacío de OSM en Plaza de Armas** (aprox. 1 km²): 141 `highway=crossing`, 135 `crossing=traffic_signals`, 10 `kerb=*`, **0 `tactile_paving`**, 17 `highway=steps`, 25 `wheelchair=yes`, 11 `wheelchair=no`.

**d) Esri World Imagery por punto** (versión 2026-11-18):

| Ciudad | Fecha de la imagen | Sensor | Resolución | Precisión horizontal |
|---|---|---|---|---|
| Santiago centro | 2025-09-11 | WV02 | 0,5 m | 8,47 m |
| Valparaíso | 2026-04-23 | WV03 | 0,31 m | 8,47 m |
| Temuco | 2026-01-18 | LG05 | 0,34 m | 8,47 m |
| Arica | 2024-01-29 | GE01 | 0,46 m | 5 m |

Una precisión de 5 a 8,5 m significa que una rampa detectada en esta imagen puede quedar ubicada en la esquina equivocada.

**e) CONASET, comuna de Santiago** (agregado; atropellos / fallecidos en atropellos / lesionados graves en atropellos):

| Año | Atropellos | Fallecidos | Graves |
|---|---|---|---|
| 2020 | 117 | 7 | 32 |
| 2021 | 156 | 5 | 55 |
| 2022 | 162 | 8 | 47 |
| 2023 | 149 | 13 | 44 |
| 2024 | 119 | 10 | 35 |
| 2025 | 93 | 5 | 21 |

**f) Huellas de edificios:**
- Microsoft, Coyhaique: `{"height": -1.0, "confidence": 0.958}` (polígono de 4 vértices).
- Google v3 (columnas): `latitude, longitude, area_in_meters, confidence, geometry, full_plus_code`.
- Overture: `height`, `num_floors`, `subtype`, `class`, `sources[].dataset`, y los campos `facade_material` y `roof_shape` disponibles en el esquema.

## 7. Cobertura geográfica

| Fuente | Cobertura comprobada |
|---|---|
| Sentinel-2, Landsat, S1, DEM | Todo Chile continental e insular. La nubosidad costera (Valparaíso: 50 a 87 % en noviembre) y el sur lluvioso obligan a usar compuestos o SAR |
| Microsoft Footprints | 330 teselas en Chile continental; **sin tesela en Isla de Pascua** (quadkey 201302100) |
| Google Open Buildings v3 | Chile incluido (CHL en la lista oficial **[L]**); verificado en Juan Fernández y Aysén **[V]** |
| Overture | Global; en Santiago centro domina OSM. En comunas rurales probablemente predominen Microsoft y Google **[NV]** |
| Project Sidewalk | Solo el centro de Santiago (Barrio Cívico, Dieciocho y Bellas Artes; 11,5 km) y Rancagua (16,8 km) |
| Mapillary | Evidencia indirecta en Santiago, Maipú, Pucón, Los Andes y Caldera (Global Streetscapes). Cobertura real **[NV]** sin token |
| Panoramax / KartaView | Puntual, sobre todo en Santiago |
| Street View | Santiago centro con imagen de 2023 a 2025 **[V]** (indirecto, vía Project Sidewalk). En el resto del país **[NV]** |
| CONASET | Nacional, puntos de 2020 a 2025 |
| Esri VHR | 4 ciudades verificadas, con imágenes de 2024 a 2026 |

## 8. Limitaciones

1. **Resolución frente a normativa.** Ninguna fuente remota verifica pendientes, anchos mínimos ni altura de solera con la precisión del DS 50. Solo una medición en terreno o un documento de recepción de obra lo hacen. Las imágenes producen accesibilidad **observada**.
2. **Cambio de dominio.** Todos los modelos con cifras altas (RampNet, Tile2Net, Weld) se entrenaron en EE.UU. La literatura muestra caídas al cambiar de cámara (−0,115 F1), de distancia (recall de 0,84 a 0,18) y de ciudad. El podotáctil chileno (baldosas guía y de alerta) no se ha evaluado. En Chile no hay ninguna precisión medida.
3. **Licencias.** Street View y la imagen satelital de Google no se pueden usar para extracción automática ni entrenamiento. Esri World Imagery solo autoriza la "recolección y edición" dentro de ArcGIS y el trazado para OSM; la extracción masiva requiere licencia. Mapillary es CC BY-SA, lo que obliga a compartir igual las obras derivadas. FABDEM es no comercial. CONASET no declara licencia en el Hub.
4. **Acceso.** Mapillary exige token (gratuito con registro). Data Cube Chile tiene un WAF que bloquea el acceso programático. CopernicusLAC y la descarga desde Copernicus Data Space exigen cuenta. Los espejos de Overpass fallaron durante la prueba.
5. **Vigencia temporal.** Toda observación está fechada. Los obstáculos temporales (autos, comercio ambulante) y el estado del pavimento cambian. La imagen de Street View en Santiago data de 2012 a 2025 según la etiqueta.
6. **Privacidad.** Las fotos de calle contienen rostros y patentes. Hay que difuminarlos antes de almacenar o publicar. Mapillary y KartaView lo hacen ("autoImgProcessingResult": "BLURRED" en KartaView **[V]**); las fotos propias requieren un paso propio. Los datos de Project Sidewalk traen `user_id` seudónimo: no los almacené.
7. **Los modelos de visión-lenguaje no están calibrados.** Su "confianza" textual no es una probabilidad. Tienden a puntuaciones optimistas (ISPRS Annals 2025 **[L]**) y no dan coordenadas precisas. Requieren revisión humana y medir precisión y recall en una muestra local.
8. **Huellas de edificios.** No indican dónde está la entrada ni si es accesible. Microsoft no trae altura en la muestra. La inferencia de Google es de 2023.
9. **Ausencia no es inaccesibilidad.** Que no haya `tactile_paving` en OSM, que no haya imagen o que un modelo no detecte una rampa no equivale a "ausente". El estado correcto es "desconocido".

## 9. Oportunidades de innovación

1. **Usar Project Sidewalk Chile como verdad de terreno.** Proponer una alianza con Makeability Lab (ya hay instancia en español para Santiago y Rancagua). AccessChile aportaría priorización (dónde auditar) y Project Sidewalk, etiquetas CC0. Las 950 y 2.018 etiquetas permiten medir el rendimiento de cualquier modelo en Chile.
2. **Auditoría dirigida por impacto.** No hay que auditar toda la ciudad: conviene muestrear donde el impacto es máximo. La pauta sería:
   - entornos de 300 m de CESFAM, hospitales, colegios, paraderos con `wheelchair_boarding` (vía Croma `red_movilidad_*`) y oficinas municipales;
   - intersecciones con atropellos en CONASET;
   - manzanas con alta proporción de personas mayores o con discapacidad (agentes 02 y 03).

   Resultado: un índice de "barrera crítica en ruta crítica".
3. **"Calor y sombra en la ruta accesible".** Cruzar temperatura superficial de Landsat y NDVI de Sentinel-2 con las rutas peatonales hacia servicios de salud. Es una de las pocas aplicaciones satelitales legítimas y diferenciadoras, porque el calor afecta especialmente a personas mayores, con discapacidad o usuarias de silla de ruedas, y la evidencia de islas de calor socioeconómicas en Santiago está publicada **[L]**.
4. **Auditoría ciudadana multimodal.** Una app o PWA en la que la persona camina, la foto se audita con un modelo de visión-lenguaje y queda en una cola de revisión; además, el acelerómetro mide la rugosidad del tramo. Las personas usuarias de silla de ruedas pueden registrar vibración real, que es evidencia vivida, no inferida. Así se cumple "nada sobre nosotros sin nosotros".
5. **Verificación de obras públicas con evidencia antes y después.** Para cada proyecto BIP o licitación de Mercado Público (agente 07) con ubicación:
   - **Antes:** versiones de Wayback, la última foto de calle disponible y Sentinel-2.
   - **Después:** nueva captura con un protocolo estándar.
   - **Comparación:** un modelo de visión-lenguaje compara el par de imágenes con un esquema "cambio observado" y un revisor humano confirma.

   Esto produce una "trazabilidad visual de la inversión" que ninguna plataforma pública chilena ofrece hoy **[NV]**, a confirmar por el agente 09.
6. **Devolver los hallazgos a OSM.** Las observaciones validadas por humanos (`kerb=lowered`, `tactile_paving=yes/no`) mejoran el bien común. Las derivadas de fotos propias o de Mapillary (que tiene permiso para derivar a OSM **[L]**) son compatibles.
7. **Escala nacional por niveles.** Nacional con satélite y huellas (contexto), comunal con muestreo dirigido de imágenes, y de calle o entrada con modelo de visión-lenguaje y verificación humana. Cada nivel declara su cobertura y su confianza.

## 10. Recomendaciones para el MVP

### 10.1 Sistema multimodal propuesto (arquitectura de referencia)

```
[Capa 0  Contexto territorial]  Overture buildings + OSM + Cop-DEM 30 m + S2 NDVI + Landsat LST
            │  (comuna, manzana, tramo)
[Capa 1  Priorización]  servicios críticos (salud, educación, paraderos) + atropellos CONASET
            │  + población (agentes 02/03)  →  lista de puntos y tramos a auditar
[Capa 2  Captura y búsqueda de evidencia visual]
            ├─ fotos/video propios (protocolo: 4 fotos por esquina, encuadre estándar)
            ├─ Mapillary/Panoramax (CC BY-SA, con token Mapillary gratuito)
            ├─ Project Sidewalk (etiquetas CC0 como verdad de terreno)
            ├─ acelerómetro (rugosidad por tramo) · LiDAR iPhone (medición opcional)
            └─ Street View SOLO como enlace para revisor humano (no extracción)
[Capa 3  Inferencia]  VLM con esquema JSON (MVP) → fase 2: RampNet + Mask2Former-Vistas
            │  + detectores de podotáctil ajustados en Chile
[Capa 4  Revisión humana]  cola priorizada por baja confianza/alto impacto; acuerdo 2 revisores
[Capa 5  Registro de evidencia]  (esquema abajo) inmutable, con hash e historial
[Capa 6  Indicadores]  estado por elemento (presente/ausente/parcial/desconocido/no aplica)
            │  + cobertura % + confianza; separa observado / declarado / normativo verificado
[Capa 7  Salidas]  mapa, ficha de esquina/entrada, recomendaciones de inversión (agente 11),
                   export OpenSidewalks/OSM
```

### 10.2 Registro de evidencia visual

Cada observación es un registro que no se sobrescribe: las correcciones crean una nueva versión.

```json
{
  "evidence_id": "ev_2026_000123",
  "subject": {"type": "esquina", "osm_node_id": null, "comuna_cut": "13101", "lat": -33.4402, "lon": -70.6533},
  "source": {
    "kind": "foto_propia | mapillary | panoramax | project_sidewalk | satelite | wayback",
    "provider_image_id": "…", "url": "…", "license": "CC-BY-SA-4.0", "attribution": "…",
    "captured_at": "2026-12-10T15:20:00-03:00", "capture_device": "teléfono", "heading_deg": 90,
    "location_accuracy_m": 5, "sha256": "…", "privacy": {"faces_blurred": true, "plates_blurred": true}
  },
  "inference": {
    "model": "nombre-modelo", "model_version": "…", "prompt_id": "auditor_esquina_v1",
    "schema_version": "1.0", "run_at": "…", "temperature": 0
  },
  "observations": [
    {"element": "rebaje_cruce", "state": "presente", "attributes": {"alineado_con_cruce": "si"},
     "confidence": "media", "model_score": 0.72, "evidence_region": [120, 340, 260, 470],
     "rationale": "rampa visible en esquina NE, sin franja podotáctil"},
    {"element": "pavimento_podotactil", "state": "ausente", "confidence": "media"},
    {"element": "obstaculo_en_vereda", "state": "presente", "attributes": {"tipo": "poste"}, "confidence": "alta"}
  ],
  "human_review": {"status": "pendiente | confirmado | corregido | rechazado", "reviewer_role": "revisor_capacitado | persona_usuaria",
                   "reviewed_at": null, "changes": [], "agreement": null},
  "evidence_level": "observado",
  "valid_from": "2026-12-10", "superseded_by": null,
  "links": {"project_sidewalk_label_ids": [], "bip_code": null, "mercado_publico_id": null}
}
```

Niveles de evidencia (`evidence_level`), que no deben mezclarse:

| Nivel | Significado |
|---|---|
| `declarado` | Lo dice una ficha municipal o del propietario |
| `observado_modelo` | Detectado por un modelo, sin revisión |
| `observado` | Revisado por una persona |
| `medido` | LiDAR o instrumento, con protocolo |
| `normativo_verificado` | Contrastado con OGUC/DS 50 por un profesional o con un acta de recepción. **Nunca se asigna desde una imagen.** |

### 10.3 Verificación de obras públicas antes y después

1. **Disparador:** un proyecto con coordenadas y fechas (BIP, Mercado Público o Contraloría; agentes 07 y 10).
2. **Antes:**
   - Wayback: escoger la versión con fecha de imagen anterior al inicio, consultando el `metadataLayerUrl` de cada versión.
   - Foto de calle anterior: Mapillary, Panoramax o propia.
   - Sentinel-2: compuesto del mes anterior (NDVI y brillo).
3. **Después:** captura nueva con el mismo punto y el mismo rumbo, y Sentinel-2 o Wayback posteriores.
4. **Comparación:**
   - Obras de más de 1 ha: diferencia de índices en Sentinel-2 (cambio grueso: "hubo obra").
   - Elementos finos: el modelo de visión-lenguaje recibe el par de imágenes y un esquema `{elemento, estado_antes, estado_despues, cambio: mejora|sin_cambio|empeora|indeterminado}`.
5. **Revisión humana obligatoria** y publicación con ambas evidencias enlazadas.

Resultado: "obra declarada" frente a "cambio observado". No se afirma cumplimiento normativo.

### 10.4 Versión mínima demostrable en la hackathon

**Piloto: comuna de Santiago, polígono Barrio Cívico, Dieciocho y Bellas Artes.** La justificación:
- es donde están las 950 etiquetas de Project Sidewalk (verdad de terreno externa);
- tiene la serie de atropellos de CONASET;
- concentra servicios públicos;
- OSM tiene 0 `tactile_paving` allí.

Pasos:
1. Elegir de 15 a 25 esquinas: 10 priorizadas por atropellos y cercanía a servicios, y el resto al azar como control.
2. Tomar de 30 a 50 fotos propias, 2 por esquina, con difuminado de rostros y patentes. Si no se puede salir a terreno, usar Mapillary o Panoramax con atribución CC BY-SA.
3. Ejecutar un modelo de visión-lenguaje con el esquema JSON de abajo (salida estructurada, temperatura 0). Medir la tasa de JSON válido.
4. Revisión humana de todas las fotos (dos personas en una submuestra) para medir precisión, recall y acuerdo por elemento.
5. Contrastar por ubicación con las etiquetas de Project Sidewalk (`CurbRamp`, `NoCurbRamp`, `missing tactile warning`, `Obstacle`) y con OSM.
6. Demo: un mapa con fichas por esquina que muestran la foto, las observaciones, la confianza y el estado de revisión; el indicador "% de esquinas con rebaje observado / cobertura"; y una lista de "brechas a corregir en OSM".

Esquema mínimo del auditor (JSON Schema resumido):

```json
{
  "type": "object",
  "required": ["imagen_util", "elementos"],
  "properties": {
    "imagen_util": {"enum": ["si", "parcial", "no"]},
    "motivo_no_util": {"type": "string"},
    "elementos": {
      "type": "array",
      "items": {
        "type": "object",
        "required": ["elemento", "estado", "confianza"],
        "properties": {
          "elemento": {"enum": ["vereda", "rebaje_cruce", "cruce_demarcado", "pavimento_podotactil_alerta",
                                 "pavimento_podotactil_guia", "obstaculo_fijo", "obstaculo_temporal",
                                 "superficie_danada", "escalera", "rampa_acceso", "semaforo_peatonal",
                                 "baranda", "desnivel_solera"]},
          "estado": {"enum": ["presente", "ausente", "parcial", "desconocido", "no_aplica"]},
          "confianza": {"enum": ["alta", "media", "baja"]},
          "detalle": {"type": "string", "maxLength": 200},
          "region": {"type": "array", "items": {"type": "integer"}, "minItems": 4, "maxItems": 4}
        }
      }
    }
  }
}
```

Reglas del prompt:
- "Si no se ve, responde `desconocido`".
- "No estimes medidas en centímetros".
- "No juzgues cumplimiento normativo".

Métricas a mostrar al jurado: tasa de JSON válido, precisión y recall por elemento contra la revisión humana, acuerdo con Project Sidewalk, tiempo y costo por foto (medir; no lo verifiqué).

**Por qué gana puntos:**
- **Impacto:** prioriza donde hay atropellos y servicios críticos.
- **Creatividad:** auditor multimodal con evidencia trazable y antes/después.
- **Funcionalidad:** se puede demostrar en vivo con una foto nueva.
- **Técnica:** registro de evidencia, esquema estándar y validación contra datos externos.

Lo que **no** conviene hacer en el MVP: entrenar modelos propios, depender de Street View o de la imagen de Google, o afirmar detecciones desde Sentinel o Landsat.

## 11. Preguntas que todavía deben investigarse

1. Cobertura real de Mapillary en comunas chilenas (porcentaje de km de calle con imagen posterior a 2022). Requiere un token gratuito, con decisión del equipo.
2. Rendimiento real de los modelos de visión-lenguaje y de RampNet en Chile: precisión y recall contra las etiquetas de Project Sidewalk Santiago y Rancagua. Requiere fotos de las mismas esquinas, porque las etiquetas están sobre Street View.
3. ¿Algún municipio piloto (Santiago, Providencia, Las Condes, Rancagua) tiene ortofoto SAF o propia de 10 cm o menos con licencia de uso? Habilitaría Tile2Net.
4. ¿Existe LiDAR aéreo comprado por organismos públicos (MINVU, GORE, MOP, Serviu) reutilizable bajo convenio? No encontrado en el Geoportal.
5. Licencia exacta de los datos de CONASET ("No License Provided") y si se puede redistribuir información derivada agregada.
6. Términos exactos de Esri para usar World Imagery y Wayback en una aplicación pública sin cuenta ArcGIS.
7. Desempeño de detectores de podotáctil con baldosa chilena (tipos, colores y deterioro); evaluar si TaPaD (Japón) sirve para preentrenar.
8. Acceso a Data Cube Chile por convenio (geomedianos anuales) y si el equipo de Data Observatory habilita la API.
9. Protocolo ético y de privacidad para capturas ciudadanas (difuminado en el dispositivo, consentimiento, licencia de las fotos).
10. Costo por imagen del modelo de visión-lenguaje elegido (medir en el piloto). Dato de referencia [L]: la campaña de Opus 5.5 y Fable 5.1 sobre el benchmark de RampNet costó 575,40 USD a precio de lista. La cifra no es directamente extrapolable.
11. Precisiones por clase de Mask2Former en Mapillary Vistas para "Curb Cut" y "Sidewalk" (no verificadas) y su rendimiento en calles chilenas.

---

## Supuestos documentados

- Elegí Santiago centro como piloto porque es la única zona chilena con verdad de terreno abierta (Project Sidewalk) que pude comprobar.
- No usé token de Mapillary porque las reglas prohíben registrarse. Su cobertura se infiere de forma indirecta.
- Las precisiones de la literatura son del dominio original (sobre todo EE.UU.) y se presentan como referencia, no como expectativa para Chile.
- El benchmark de modelos de visión-lenguaje proviene de un informe interno de un laboratorio (no revisado por pares), con corridas únicas y un prompt fijo.

## Notas para otros agentes

- **06 (calles):**
  - Project Sidewalk Santiago y Rancagua (API `/v3/api/rawLabels`, `labelClusters` y `streets`) aporta datos CC0 de rebajes, obstáculos, superficie y cruces.
  - Su API también tiene `streetGrade` (pendiente desde el DEM) **[L]**.
  - OSM en Plaza de Armas tiene 0 `tactile_paving` y solo 10 `kerb` frente a 141 cruces.
- **07 (inversión):** la verificación visual antes y después (sección 10.3) necesita coordenadas y fechas de los proyectos.
- **10 (APIs):**
  - El FeatureServer de CONASET `Base_SINIESTROS_2020_2025` admite `outStatistics` y tiene un límite de 2.000 registros por consulta.
  - Overture se lee sin DuckDB, con `pyarrow` y S3 anónimo (script `scratch/08/ov_query.py`).
  - Los espejos de Overpass fallaron el 2026-12-05 (ver el error en la sección 5).
- **11 (optimización):** la priorización de auditoría por atropellos, servicios críticos y población es una entrada natural para el modelo de asignación.
- **12 (producto y UX):** los estados `desconocido` y `observado` frente a `normativo_verificado` deben ser visibles en la interfaz. Proponer un flujo de captura ciudadana con difuminado en el dispositivo.
- **09 (competidores):** Project Sidewalk ya opera en Chile. Hay que posicionarse como socio, no como competidor.
