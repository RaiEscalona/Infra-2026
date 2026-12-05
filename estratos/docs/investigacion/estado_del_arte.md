# Estado del arte: gemelos digitales, cielo oscuro y datos territoriales en Chile

Investigación para Infra Futuro (track Sociedad, Ciudades y Territorio, sponsor CChC), hecha el 5 de diciembre de 2026.
Leyenda: lo marcado [verificado] se comprobó hoy con curl o leyendo la fuente. Lo marcado [no verificado] viene de memoria o de una sola fuente indirecta. El documento se escribe de a poco; las secciones aún sin ficha dicen "pendiente".

---

## A. Chile

### A1. Data Observatory (DO), dataobservatory.net
- **Qué es:** centro tecnológico y fundación sin fines de lucro, público, privada y académica. Lo fundaron el Ministerio de Economía, el de Ciencia, la UAI y AWS, y lo cofinancia ANID. Es el miembro chileno de CODATA. Dirección: Eliodoro Yáñez 2990, Providencia. [verificado: JSON-LD del sitio y explora/*]
- **Qué hace:** adquiere, procesa y publica datos en cuatro áreas: Astronomía, Observación de la Tierra, Ciencias naturales y datos del entorno (biodiversidad, clima, pesca y acuicultura, registros agrícolas, calidad de agua y suelo) y Sociedad (educación, salud, economía, movilidad urbana, seguridad, bienestar). [verificado: /explora/*]
- **Plataformas propias** (sacadas de las noticias del sitemap, verificado que existen las notas; no abrí cada plataforma):
  - **ALeRCE**: broker de alertas astronómicas (ficha A5). Ya recibe alertas del Observatorio Vera C. Rubin (nota "alerce-recibe-primeras-alertas-observatorio-vera-c-rubin").
  - **Data Cube Chile**: Open Data Cube con CSIRO y UAI, con series históricas de imágenes satelitales (Landsat y Sentinel) de Chile. GitHub: github.com/datacubechile.
  - **GEO-sismos**: plataforma "para la comprensión de ciclos sísmicos en Chile" (nota de lanzamiento en el sitio). URL de la plataforma [no verificado].
  - **IDEOS**: evalúa la salud del océano chileno en 105 comunas costeras (proyecto Fondef).
  - **Plataforma Sernapesca**: anuario de pesca y acuicultura, 24 años de datos.
  - **RasgosCL**: rasgos de la vegetación chilena para biodiversidad.
  - **Conecta Logística**: herramienta para ver despachos de logística urbana (relevante para ciudades).
  - **Imágenes satelitales de incendios** y **Samsara** (imágenes satelitales para fiscalización ambiental).
  - Estudio de Machine Learning que predice la subdivisión del territorio (parcelaciones) en la Región de Los Lagos: muy pertinente para planificación.
  - Datos oceanográficos de Magallanes con la UACh.
- **Catálogo:** https://catalogo.dataobservatory.net/ (secciones `/datos-y-recursos` y `/preguntas-frecuentes`). Según sus páginas, los conjuntos se exploran, filtran y descargan **sin registro**, con "licencias abiertas" sin nombrar cuál (la licencia está en cada ficha; no la pude leer). Publica con DOI (convenios con DataCite y la Biblioteca del Congreso). [verificado: textos de las páginas explora]
- **API (probado con curl hoy):**
  - `dataobservatory.net` y `catalogo.dataobservatory.net` son aplicaciones SvelteKit que se pintan en el navegador; `curl` solo devuelve el esqueleto HTML. Rutas tipo CKAN (`/api/3/action/...`) devuelven la misma página HTML, así que **no es CKAN**.
  - `api.dataobservatory.net` y `datasets.dataobservatory.net` no existen (DNS no resuelve).
  - El catálogo consulta un **OpenSearch** detrás de CloudFront: `https://d2i4qx9nxxjzd9.cloudfront.net/prod-v3/_search` (POST). Sin credenciales responde `401 Unauthorized`; un GET a otras rutas responde `400 {"error":"no handler found for uri ..."}` (firma de OpenSearch/Elasticsearch). El frontend usa autenticación Basic con un usuario de lectura (`front-reader`) que se arma en el navegador. **No es una API pública documentada**: no la usamos ni la recomendamos como dependencia; si nos sirve, se pide acceso a contacto@dataobservatory.net.
  - `robots.txt` permite todo y el sitemap (`/sitemap.xml`) lista las páginas, incluidas las de explora y las noticias.
  - Para descargar en el hackathon: entrar al catálogo en un navegador, buscar el conjunto y bajar el archivo (CSV, GeoTIFF u otro según la ficha). Para astronomía, la API pública útil es la de ALeRCE (ficha A5).
- **Modelo de negocio:** fundación financiada por el Estado (ANID) y socios (AWS, UAI); firma convenios con servicios (SAG, SEC, Sernapesca, INE, FACh, Sernac, CChEN, BCN).
- **Qué le falta / dónde falla:** el catálogo no tiene API pública ni visor que cruce capas; cada plataforma vive aislada (océano, sismos, pesca, logística). No hay nada urbano integrado ni orientado al ciudadano.
- **Lección para nosotros:** DO es socio natural y fuente de datos "cielo + tierra" en un mismo lugar (ALeRCE y Data Cube). Nuestro valor sería cruzar lo que DO publica por separado. Conviene citar sus DOI en la demo.
- **Hackathons propios:** organiza "DO-safíos Datatón FACh" (2024: ganaron soluciones de IA para incendios, sequía y retroceso de glaciares) y ha sido proveedor de datos del Ocean Hackathon (2021-2023) y del GalileoGickathon 2021 (Unión Europea). [verificado: títulos de noticias del sitemap]

### A2. santiaguito.cl (Platanus Hack 26: Santiago ft. Buk, team-14)
- **Contexto del evento:** Platanus Hack 26 fue un tour LATAM (Buenos Aires, Ciudad de México, Bogotá, Caracas y Santiago). La parada de Santiago fue del 20 al 22 de noviembre de 2026, con Buk, en formato de 36 horas. Los sponsors del tour eran Platanus, Anthropic, Profound, Supabase, Vercel y ElevenLabs. Hack 25 reunió a 200 personas en Buk; Hack 24 a 120 en Fintual. El ganador de cada país viaja a Chile y el ganador de Chile a San Francisco (DF, mayo de 2026). [verificado: hack.platan.us/index.md y hack.platan.us/26-cl]
- **Qué es:** "Tu MCP para Santiago entero. ¿Qué pasaría si la ciudad cambiara? Pregúntalo en un chat y míralo en una maqueta 3D". Track **Simulaciones**. [verificado: platanus-hack-project.jsonc]
- **Qué hace:** el usuario pregunta en lenguaje natural (por ejemplo "¿qué pasa si los empleos en Maipú suben 20 %?"). Un agente (Claude Code o Codex) traduce la pregunta a un escenario y llama a la herramienta MCP `simulate_city`. El motor en Rust estima cómo cambian los viajes al trabajo por comuna y las subidas al Metro. Puede cambiar residentes, empleos y tiempos de viaje, cerrar o reabrir estaciones existentes y modelar eventos (como el retorno desde un estadio). **No** modela estaciones ni líneas nuevas. El guion del pitch incluía un cambio de estadio y un ferry en el Mapocho.
- **Tecnología:** motor en Rust con API HTTP (`POST /api/scenario`, SSE en `/api/scenario-events`), servidor MCP en Node, ventana nativa 3D (AppImage para Linux y ZIP para macOS) y después una versión en navegador.
- **Datos:** flujos de viaje al trabajo del **Censo 2024 (INE)**; validación contra subidas al Metro del DTPM de abril de 2026; GTFS; geometría de OpenStreetMap; alturas de edificios de Google Open Buildings 2.5D Temporal (CC BY 4.0); terreno Copernicus DEM-90.
- **Equipo:** Francisco Mackenney, Juan Vargas, Vicente Matus, Bruno Farfán Miquel y Emerson Salazar.
- **¿Ganó?:** [no verificado]. No encontré resultados oficiales publicados (ni en hack.platan.us, ni en prensa, ni en buscadores). Lo que sí consta es que el repositorio tuvo mucha actividad (más de 680 PR) y publicó versiones v0.1.0 a v1.0.1 durante el evento.
- **Modelo de negocio:** ninguno declarado (proyecto de hackathon).
- **Qué le falta / dónde fallaría:** solo cubre Santiago y solo los viajes al trabajo; no incluye normativa (PRC), uso de suelo real, medio ambiente ni participación. La experiencia depende de que el usuario tenga Claude Code o Codex instalado y con sesión. Las salidas son estimaciones de un modelo simple, sin calibrar más allá del Metro.
- **URL:** https://santiaguito.cl · https://github.com/platanus-hack/platanus-hack-26-cl-team-14
- **Lección para nosotros:** es el competidor conceptual más cercano a "Censo 2024 + 3D + simulación". Nos diferenciamos con alcance nacional, capas cruzadas cielo y tierra, normativa y simulación de **opinión** (no de viajes). Dos cosas para copiar: (1) la pregunta en lenguaje natural que se convierte en escenario y se ve en 3D, y (2) cada respuesta dice qué se aplicó, qué no se modeló y qué supuestos usó (`applied`, `not_modeled`, `assumptions`), lo que da credibilidad ante un jurado técnico.


### A3. IDE Chile (ide.cl) y geoportales del Estado
- **Qué es:** Infraestructura de Datos Geoespaciales de Chile, que coordina el Ministerio de Bienes Nacionales. Su geoportal es geoportal.cl. Cada servicio tiene además su propia IDE; para nosotros importa la del MINVU, **ide.minvu.cl** (planos reguladores, áreas urbanas y catastros) [no verificado en detalle].
- **Prueba con curl:** `ide.minvu.cl` respondió 200. `www.ide.cl` no respondió en 30 s. `geoportal.cl/geoportal/catalog/main/home.page` respondió **500**. [verificado hoy] Conclusión: estos portales no son confiables para cargar datos en vivo durante una demo, así que hay que bajar los datos antes y servirlos nosotros.
- **Tecnología:** servicios OGC (WMS y WFS), visores ArcGIS y catálogos de metadatos [no verificado por servicio].
- **Qué le falta:** las capas se pueden ver pero no se entienden: no hay relato, no se cruzan unas con otras y no explican la normativa en palabras de un vecino.
- **Lección:** su valor está en la materia prima (límites, PRC y catastros). Nuestro aporte es la capa de sentido que va encima.

### A4. Otras fuentes estatales que aparecieron (relevantes)
- **INE, visualizador geográfico del Censo 2024** (noticia del 4 de noviembre de 2026): cerca de 200 indicadores estadísticos y variables de caracterización para explorar Chile en mapas. Es la base directa de nuestros 1,5 M agentes y la referencia de lo que el Estado ya muestra. [verificado: título de la nota del INE]
- **SIET-Chile**: plataforma que integra información oficial urbana y rural con indicadores y estándares [verificado: aparece en el buscador; no abrí la plataforma].
- **BCN Mapoteca / SIIT**: límites político-administrativos y electorales en formato vectorial (bcn.cl/siit/mapas_vectoriales).

### A5. SIEDU (INE, CNDU y MINVU) y CEDEUS
- **Qué es:** el Sistema de Indicadores y Estándares de Desarrollo Urbano nació de la Política Nacional de Desarrollo Urbano de 2014. El CNDU lo impulsa y el INE lo administra (convenio INE, CNDU, MINVU y PNUD de 2019). Tenía 91 indicadores en 117 comunas en la actualización de enero de 2022, ordenados en 8 compromisos (acceso a servicios, medio ambiente, integración social, etc.). Hoy está en el portal de mapas del INE: https://www.ine.gob.cl/herramientas/portal-de-mapas/siedu [verificado: fuentes INE y CEPAL]. `siedu.ine.gob.cl` no resuelve (curl).
- **CEDEUS** (Centro de Desarrollo Urbano Sustentable, centro Fondap de la UC y la UdeC) trabajó en el diseño de los indicadores de sustentabilidad urbana que preceden al SIEDU y publica datos en su repositorio [no verificado hoy].
- **Datos:** descargables, con acceso público.
- **Qué le falta:** se actualiza poco (la última noticia de actualización que encontré es de 2022), funciona como tablero comunal sin escala de barrio y no ofrece escenarios.
- **Lección:** es el estándar oficial de "calidad de vida urbana". Si nuestros indicadores usan sus mismos nombres, el jurado de la CChC los reconoce de inmediato.

### A6. Observatorio Urbano MINVU (observatoriourbano.cl)
- **Qué es:** el portal de estadísticas del MINVU (permisos de edificación, déficit habitacional, campamentos, subsidios, indicadores urbanos) [no verificado hoy en contenido].
- **Prueba con curl:** el certificado TLS no verifica (`unable to get local issuer certificate`); se puede bajar con `-k` o desde un navegador. [verificado]
- **Lección:** tiene la serie de **permisos de edificación**, la variable que más le interesa a la CChC. Cruzarla con el Censo 2024 y la normativa permite mostrar "dónde se construye y quién vive ahí".

### A7. ALeRCE (broker de alertas astronómicas)
- **Qué es:** broker chileno (Instituto Milenio de Astrofísica, CMM de la U. de Chile y Data Observatory) que clasifica en tiempo real las alertas de ZTF y ATLAS, y desde 2025-2026 las del Observatorio **Vera C. Rubin (LSST)**. Es uno de los brokers seleccionados por Rubin. [verificado: notas del sitemap de DO]
- **Tecnología y datos:** clasificadores de ML (stamp classifier y light-curve classifier). Tiene API REST pública (`api.alerce.online/ztf/v1/...`), un cliente Python (`alerce`) y un explorador web (alerce.online).
- **Prueba con curl:** `api.alerce.online/ztf/v1/objects?page_size=1` responde con una redirección a `/ztf/v1/objects/?page_size=1`; esa URL **no respondió dentro de 20-30 s** desde aquí. La raíz `api.alerce.online/` responde 404 (no hay índice). [verificado hoy] Para la demo, bajar una muestra antes y no depender de la API en vivo.
- **Lección:** es la pieza "cielo" con sello chileno real. Una capa de "eventos transitorios de esta semana vistos desde Chile" junto a la contaminación lumínica une astronomía y ciudad.

### A8. Bikeability Santiago
- No encontré un producto llamado "Bikeability Santiago" [no verificado]. Lo que existe: (1) una tesis de Estudios Urbanos UC (TESIS-GOC) con un índice de bikeability del Gran Santiago, un catastro de ciclo-infraestructura y un indicador de operatividad; (2) Mora, Truffello y Oyarzún (2021), *Journal of Transport Geography* 91, sobre equidad y accesibilidad ciclista en Santiago; (3) un ranking comunal de Trovit (2024): Santiago 0,64 y Providencia 0,61; (4) **Pedaleable**, un mapa con video 360° de más de 450 km de ciclovías que concluye que más kilómetros no significan mejor calidad. [verificado: buscador]
- **Lección:** los índices compuestos por comuna ya existen. Lo que falta es explicar **por qué** una calle es buena o mala y cómo cambiaría con una obra.

---

## B. Gemelos digitales y planificación (mundo)

> Nota: las fichas de esta sección son de conocimiento previo y se confirmaron parcialmente. Lo que no pude confirmar hoy está marcado.

### B1. Cesium (CesiumJS, Cesium ion, 3D Tiles; Google Photorealistic 3D Tiles)
- **Qué es:** motor 3D geoespacial de código abierto (CesiumJS, Apache 2.0) más una plataforma comercial (Cesium ion) que hospeda y transforma datos a 3D Tiles, el estándar OGC. Bentley Systems compró Cesium en 2024 [no verificado hoy].
- **Datos:** Cesium World Terrain y OSM Buildings en ion; **Google Photorealistic 3D Tiles** (Map Tiles API, de pago por uso, con atribución obligatoria y sin permitir caché ni exportación) [no verificado hoy el precio].
- **Cliente:** defensa, AEC, gemelos digitales, simuladores. Ion se cobra por suscripción según almacenamiento y streaming.
- **Dónde falla en Chile:** la cobertura fotorrealista de Google en Chile se concentra en Santiago y algunas ciudades grandes [no verificado]; además el costo y la licencia de Google pueden ser un problema si se pasa a producción.
- **URL:** https://cesium.com · https://developers.google.com/maps/documentation/tile/3d-tiles
- **Lección:** CesiumJS con terreno y edificios es la base más rápida para "Chile en 3D en el navegador". Para todo Chile basta terreno más extrusiones (Open Buildings, que ya usó Santiaguito) y dejar lo fotorrealista para un acercamiento puntual.

### B2. Google Earth Engine (y sus apps)
- **Qué es:** plataforma de análisis geoespacial con un catálogo de petabytes (Landsat, Sentinel, VIIRS, MODIS, Open Buildings, Dynamic World). Las "Earth Engine Apps" publican visores interactivos. Es gratis para investigación y ONG, y de pago para uso comercial vía Google Cloud.
- **Datos útiles para nosotros:** VIIRS DNB mensual (`NOAA/VIIRS/DNB/MONTHLY_V1/VCMSLCFG`) para la luz nocturna, Open Buildings 2.5D Temporal, Dynamic World, LST de MODIS/Landsat para calor urbano.
- **Qué le falta:** cuesta para el ciudadano, se programa en JS/Python y las apps quedan feas y lentas.
- **Lección:** usarlo como **fábrica de capas** (exportar teselas o rásteres precalculados), no como visor.
- **URL:** https://earthengine.google.com

### B3. UrbanFootprint
- **Qué es:** plataforma SaaS estadounidense de "inteligencia urbana" con datos parcela a parcela (uso de suelo, riesgo climático, equidad, demografía) para utilities, gobiernos y bancos. Nació del software abierto de Calthorpe Associates [no verificado hoy].
- **Modelo:** suscripción B2B y B2G; en los últimos años se movió hacia utilities y riesgo climático [no verificado].
- **Dónde fallaría en Chile:** su ventaja son los datos de EE. UU. (parcelas, ACS); en Chile no existen equivalentes integrados a escala de predio, salvo el catastro del SII.
- **Lección:** lo que vende es un **modelo de datos unificado por parcela o manzana**. Para nosotros la unidad sería la manzana censal 2024 más el predio SII.
- **URL:** https://urbanfootprint.com

### B4. Replica
- **Qué es:** *spin-off* de Sidewalk Labs (2019) que hace modelos sintéticos de población y movilidad (personas sintéticas con sus viajes) a partir de datos de ubicación móvil anonimizados, censo y datos de gasto. [verificado: su documentación dice que solo adquiere datos de ubicación anonimizados; Medium de Sidewalk Labs]
- **Cliente:** MPO y DOT de EE. UU., por suscripción. Ha recibido críticas de privacidad (The Intercept, 2019). [verificado]
- **Dónde fallaría en Chile:** depende de datos móviles comerciales y de censos detallados de EE. UU.
- **Lección:** su "población sintética" es justamente nuestra idea de 1,5 M agentes del Censo 2024. Replica valida que la idea tiene mercado, pero también muestra que el jurado preguntará por **calibración y privacidad**. Hay que traer la respuesta preparada.
- **URL:** https://replicahq.com

### B5. Sidewalk Labs / Delve y Autodesk Forma (corrección)
- **Corrección importante:** Autodesk Forma **no** viene de Delve. Forma es la evolución de **Spacemaker** (startup noruega que Autodesk compró a fines de 2020) y se lanzó en mayo de 2023. Hace análisis de sitio y diseño temprano con ML en tiempo real (sol, luz natural, viento, ruido y microclima). [verificado: blog de Autodesk y Engineering.com]
- **Delve** fue la herramienta de diseño generativo de barrios de Sidewalk Labs (Alphabet). Sidewalk Labs abandonó Quayside en Toronto (2020) y se integró a Google en 2021; el destino posterior de Delve [no verificado].
- **Lección:** Forma muestra que el valor está en el **análisis inmediato al mover un volumen** (sol, viento, densidad). Una versión simple para vecinos sería "¿cuánta sombra deja este edificio en mi casa?", ideal para la CChC y la participación ciudadana.
- **URL:** https://www.autodesk.com/products/forma

### B6. Cityzenith (SmartWorldOS)
- **Qué es:** plataforma estadounidense de gemelos digitales para edificios y ciudades, que después se enfocó en descarbonizar edificios ("Clean Cities - Clean Future"). Su estado actual [no verificado]: no encontré noticias recientes en la búsqueda.
- **Lección:** los gemelos digitales "genéricos" de plataforma cerrada tienen problemas para sostenerse; ganan los que resuelven una decisión concreta.

### B7. Giraffe (giraffe.build)
- **Qué es:** herramienta web australiana de planificación y factibilidad (dibujar masas, calcular rendimientos y normativa) para desarrolladores inmobiliarios y planificadores. Suscripción SaaS. [no verificado hoy]
- **Lección:** la factibilidad normativa por lote ("¿qué puedo construir aquí?") es una necesidad clara del gremio de la CChC. En Chile requeriría digitalizar los PRC, que hoy están en PDF o planos.

### B8. Mapular
- No pude identificar un producto urbano llamado "Mapular". Lo que existe con ese nombre es una **app de localizador de tiendas para Shopify** (plan gratuito y planes de USD 9,99 a 44,99 al mes) y un módulo Angular abierto (samward/mapular) para generar enlaces de mapas. No tiene relación con planificación. [verificado: buscador] Si el equipo pensaba en otra cosa, falta el nombre exacto.

### B9. Virtual Singapore
- **Qué es:** gemelo digital 3D semántico de todo Singapur (NRF, SLA y GovTech, con Dassault Systèmes), en uso desde alrededor de 2018 para planificación, solar y simulaciones de evacuación y viento [no verificado hoy].
- **Lección:** demuestra que un país completo en 3D es posible, pero costó decenas de millones de dólares y tiene acceso restringido al gobierno. Nuestro diferencial sería que es **abierto y legible para el ciudadano**.

### B10. Helsinki 3D+ / Zúrich / Róterdam
- **Helsinki:** publica modelos de ciudad en CityGML (semánticos) y de malla con licencia abierta (CC BY 4.0) y los ha usado para el atlas de energía solar [no verificado hoy].
- **Zúrich:** tiene un gemelo digital municipal con datos abiertos 3D, usado en planificación y participación [no verificado hoy].
- **Róterdam:** Open Urban Platform y gemelo digital de la ciudad [no verificado hoy].
- **Lección:** el patrón europeo es **datos 3D abiertos y estándar** (CityGML y 3D Tiles), y que el municipio sea el dueño. En Chile no existe un modelo 3D abierto de ninguna ciudad [no verificado].

---

## C. Cielo oscuro y luz nocturna

### C1. Light Pollution Map (lightpollutionmap.info, Jurij Stare)
- **Qué es:** mapa web mundial con capas VIIRS (anual y mensual), del World Atlas 2015 (Falchi et al.), mediciones SQM y de aficionados, auroras y nubosidad. Tiene una versión nueva en lightpollutionmap.app. [verificado: ambos dominios responden 200]
- **Modelo:** gratis con donaciones; capas avanzadas para suscriptores [no verificado].
- **Qué le falta:** muestra radiancia, pero no conecta con la normativa (en Chile, la norma lumínica del MMA, DS 1/2022 [no verificado el número]), ni con observatorios, salud o la ciudad.
- **Lección:** la capa VIIRS por sí sola ya existe. Nuestro valor es el cruce "luz que emite la comuna X → impacto en el cielo de Cerro Pachón, Paranal o el ELT".

### C2. DarkSky International (ex IDA)
- **Qué es:** ONG estadounidense que certifica lugares de cielo oscuro (parques, comunidades, reservas y santuarios), aprueba luminarias (Fixture Seal of Approval) y entrega premios anuales (DarkSky Awards 2025 [verificado: nota en darksky.org]). En Chile hay lugares certificados, como el Santuario Gabriela Mistral en el valle de Elqui [no verificado hoy].
- **Lección:** la certificación y el lenguaje de "cielo como patrimonio" sirven de argumento para el turismo astronómico.

### C3. Globe at Night
- **Qué es:** campaña de ciencia ciudadana de NOIRLab (NSF) en la que la gente compara las estrellas visibles con cartas de magnitud límite. Sus datos sirven para estimar tendencias del brillo del cielo; Kyba et al. (2023, *Science*) mostraron un aumento de alrededor de 9,6 % por año con estos datos, más de lo que VIIRS detecta [no verificado hoy la cifra exacta].
- **Lección:** la **participación ciudadana medible** (no un sí o un no) está alineada con el desafío. Una función tipo "mide tu cielo" en la app conecta con lo que pide el jurado.

### C4. Radiance Light Trends (GFZ Potsdam / EOMAP)
- **Qué es:** app web para ver series de tiempo de radiancia nocturna (DMSP y VIIRS) en cualquier polígono, hecha por GFZ (Kyba) y socios [no verificado hoy; no la pude abrir].
- **Lección:** el formato "dibuja un área y obtén la tendencia" es ideal para una pregunta de barrio ("¿mi comuna está más iluminada que hace 10 años?").

---

## D. Ganadores de hackathons relacionados

### D1. NASA Space Apps Challenge
- **2025** (18.860 equipos; 10 ganadores de 8 países) [verificado: nota NASA]:
  - Best Use of Technology: **SkySense** (Twisters), clima ultralocal con datos de observación de la Tierra de NASA e IA, más riesgo en tiempo real y la mejor ventana horaria para una actividad.
  - Local Impact: **QUEÑARIS** (Arequipa, Perú), escasez de agua: satélite, drones, IA y microorganismos nativos para priorizar dónde reforestar queñuales.
  - Art & Technology: **Zumorroda-X**, minijuegos sobre cómo los agricultores se adaptan a olas de calor e inundaciones.
  - Galactic Impact: **Astro Sweepers**, índice de riesgo de basura espacial para cada objeto en órbita.
  - Otros: SpaceGenes+, Resonant Exoplanets, PureFlow, Photonics Odyssey, HerCode Space, Gaia+LEO (centros de datos en órbita).
- **2024** (9.996 proyectos, 485 eventos, 163 países) [verificado: nota NASA]:
  - Art & Technology: **Connected Earth Museum**, museo virtual con un anfitrión de IA y visualizaciones 2D/3D de temperaturas, densidad de población e incendios.
  - Local Impact: **Team I.O.**, hace que datos GIS complejos sean comprensibles para cualquier persona. Es el caso más parecido a nuestro desafío.
  - Best Use of Technology: **QuakeHeroes**, red neuronal para ubicar eventos sísmicos.
- **No encontré** un ganador global 2023-2025 centrado en luz nocturna o calor urbano [verificado: sin resultados]. Space Apps se ha hecho también en Chile (Forbes Chile, 2025: más de 300 participantes).
- **Qué impresionó:** datos NASA reales con impacto local claro (QUEÑARIS), traducción de datos técnicos a público general (Team I.O.), experiencias inmersivas con narrador (Connected Earth Museum) y recomendaciones accionables (SkySense dice *cuándo* salir, no solo cómo está el clima).

### D2. CASSINI Hackathons y Copernicus
- **11.° CASSINI (mayo de 2026, gestión del agua):** 1.er lugar **Viadrus** (Polonia). Premios: EUR 1500 y entradas a Smart City Expo y 4YFN. [verificado: EUSPA]
- **7.° CASSINI (2024, sostenibilidad):** los desafíos incluían indicadores para ciudades verdes. [verificado]
- **CASSINI Challenges:** una idea ganadora fusiona Sentinel-2, mapas abiertos y estadísticas para modelar y **predecir el crecimiento urbano**; otra, en Spotlight, es una app con Galileo y Copernicus para que planificadores diseñen el **alumbrado urbano**. [verificado: EUSPA]
- **Coding Copernicus (24 h, ciudades resilientes al clima):** 1.er lugar **CoolCity**, plataforma que detecta islas de calor, planifica áreas verdes y estima riesgos de salud. [verificado: eu-space.europa.eu]
- **Caso de éxito:** **Caius** pasó de idea de hackathon a startup de digitalización rural. [verificado: EUSPA]
- **Lección:** en el circuito europeo gana lo que tiene un **usuario concreto con una decisión concreta** (el planificador que decide dónde plantar árboles o cómo iluminar). El alumbrado urbano con datos satelitales ya fue un ganador: es nuestro puente entre cielo y ciudad.

### D3. Platanus Hack
- Ver A2. Hack 24 (Fintual, 120 personas), Hack 25 (Buk, 200 personas) y Hack 26 (tour LATAM; Santiago del 20 al 22 de noviembre de 2026 con Buk; tracks como "Simulaciones"). No encontré listas públicas de ganadores de ninguna edición [no verificado]. Formato: 36 horas, deploy obligatorio con URL, logo, descripción y repositorio en la organización `platanus-hack` para que el jurado lo revise. El jurado puede **leer el repositorio**, así que importa la calidad del código y del README.

### D4. Hackathons de ciudad y datos en Chile
- **DO-safíos Datatón FACh** (Data Observatory y FACh, 2024): ganaron soluciones de IA para prevenir incendios, sequía y retroceso de glaciares. **Hackathon FACh 2020**: midió efectos climáticos en un humedal y un glaciar de la zona central. **Ocean Hackathon** (2021-2023, DO como proveedor de datos): un equipo chileno logró el 2.º lugar mundial. [verificado: títulos de noticias de DO]
- **Hackatón Caja La Araucana y NASA** (noviembre de 2026, Emol) [verificado solo el título].
- **Lección:** en Chile los jurados técnicos premian **datos satelitales con un problema nacional visible** (incendios, sequía, glaciares). Calor urbano, megasequía y cielo oscuro encajan ahí.

---

## E. Huecos de mercado / oportunidades

1. **Nadie cruza cielo y tierra.** DO publica astronomía (ALeRCE) y observación de la Tierra (Data Cube) por separado; Light Pollution Map no conoce la normativa chilena ni los observatorios; los visores urbanos (SIEDU, INE, MINVU) no ven el cielo. Unirlos en una vista nacional es un espacio vacío.
2. **Normativa legible.** Los PRC y la OGUC siguen en PDF o planos. La pregunta "¿qué se puede construir aquí y qué le cambia a mi cuadra?" no tiene respuesta en un clic (Giraffe y Forma lo hacen afuera). Es el interés directo de la CChC.
3. **Población sintética abierta para Chile.** Replica vende esto en EE. UU.; en Chile, Santiaguito lo hizo solo para viajes al trabajo en Santiago. Una población sintética nacional desde el Censo 2024, con supuestos explícitos, no existe.
4. **Participación más allá del sí o el no.** Ningún visor estatal recoge preferencias graduadas ni compromisos; Globe at Night muestra que la ciudadanía puede **medir**. Opinión simulada más opinión real calibrada sería un aporte nuevo.
5. **Una capa de sentido sobre portales frágiles.** Geoportal.cl respondió 500, ide.cl no respondió y observatoriourbano.cl tiene TLS roto (pruebas de hoy). Un agregador con caché, versiones y fuentes citadas (DOI de DO) agrega valor por sí solo.
6. **Tendencias de luz por comuna con la norma lumínica.** Series VIIRS por comuna y cuenca visual de observatorios, más una alerta cuando una comuna sube su radiancia: útil para el MMA, las municipalidades y el turismo astronómico.
7. **Calor urbano y verde por manzana.** El SIEDU muestra brechas de cobertura verde (INE, 2022), y CoolCity ganó en Europa con esto. En Chile, cruzar LST con Censo 2024 (adultos mayores) y arbolado por manzana sigue pendiente.

## F. Qué impresiona a un jurado de este tipo

- **Una pregunta concreta respondida en vivo**, no un mapa bonito: "si se construye esta torre aquí, ¿qué pasa con la sombra, el tráfico y el cielo?" (Santiaguito, SkySense).
- **Datos reales, citados y chilenos** (Censo 2024, DO con DOI, ALeRCE, VIIRS y SIEDU), con fuente visible en pantalla.
- **Honestidad del modelo:** mostrar qué se aplicó, qué no se modeló y qué supuestos se usaron, para que la simulación no parezca una predicción.
- **Impacto local con una persona usuaria nombrada** (un vecino, el director de obras municipales, el planificador de la CChC), como en QUEÑARIS y Team I.O.
- **Traducir lo técnico a lenguaje común** (premio Local Impact 2024): explicar la normativa en palabras simples.
- **Momento "wow" visual en 3D**, pero rápido (que cargue en segundos y no se caiga sin conexión: datos precalculados).
- **Camino a producto**: quién paga (municipios, CChC, inmobiliarias, MMA, turismo astronómico) y por qué no existe hoy.
- **Un repositorio limpio y un deploy que funciona** (en Platanus, el jurado revisa el repositorio).
- **Participación medible**: que la gente pueda aportar datos o preferencias graduadas, no solo votar.
