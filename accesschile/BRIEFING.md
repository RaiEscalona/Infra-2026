# BRIEFING COMÚN — AccessChile (leer antes de investigar)

Fecha de inicio de la investigación: 2026-12-05. Directorio del proyecto: `/home/rai_escalona/proyectos/hackathon`.

## 1. Proyecto

AccessChile es una potencial plataforma nacional de inteligencia territorial sobre discapacidad, accesibilidad universal, infraestructura urbana e inversión pública, para una hackathon de la Cámara Chilena de la Construcción (CChC).

Meta: comprender qué tan accesible es Chile desde la escala nacional hasta el edificio, calle, cruce peatonal o entrada individual; conectar información dispersa, detectar déficits de infraestructura, cuantificar su impacto social y recomendar intervenciones (qué cambiar, dónde invertir, cómo maximizar el impacto de cada peso).

No es un chatbot, ni un simple mapa de edificios, ni un repositorio de documentos.

Ponderación del jurado (toda recomendación debe considerarla):
Impacto 35% · Creatividad 25% · Funcionalidad 25% · Implementación técnica 15%.

Estamos en fase de investigación. No se construye la aplicación todavía. Sí se permiten scripts pequeños para probar APIs, descargar muestras y validar datasets (guárdalos en `research/scratch/<NN>/`).

## 2. Herramientas disponibles

### Croma MCP (servidor `croma`) — úsalo cuando sea relevante
Llama primero a `mcp_list_tools` con `server_name: croma` (la lista es larga, 493 herramientas; las de Chile están abajo) y luego `mcp_call_tool`.

Probado por el orquestador el 2026-12-05:

- `web_search` (query, limit): búsqueda web global con extractos largos. Funciona bien para sitios .gob.cl y PDF.
- `extract_markdown` (url, scope main|full, effort min|standard|max): convierte cualquier página pública o PDF a Markdown; `effort: max` para páginas que se renderizan con JavaScript.
- `extract_json` / `generate_json` (url + JSON Schema): extracción estructurada de una página.
- `browser_open` y herramientas `browser_*`: sesión de navegador remoto para formularios o sitios sin herramienta.
- `leychile_norms_search`, `leychile_norm`, `leychile_articles_search`: normas de Ley Chile (BCN). `leychile_articles_search` busca dentro del texto artículo por artículo y devuelve el texto completo. El Decreto 50 de 2015 del MINVU (accesibilidad en la OGUC) es `norm_id` 1088117 y está completo. LIMITACIÓN: la copia de Croma es parcial; `number: 20422, type: ley` devuelve 0 resultados y `leychile_norm("Ley 20422")` devuelve `found: false`. Para la Ley 20.422, la LGUC y la OGUC usa además bcn.cl/leychile directamente (https://www.bcn.cl/leychile/navegar?idNorma=1010903 es la Ley 20.422). `found: false` es una respuesta definitiva de Croma, no un error.
- `contraloria_cl_dictamenes_search`, `contraloria_cl_dictamen`: ~158.000 dictámenes de Contraloría. Probado: hay dictámenes sobre Ley 20.422 y DS 50 (por ejemplo 036415N16 y 081283N16).
- `pjud_*_rulings_search` (Corte Suprema, Cortes de Apelaciones, civiles, etc.) y `tc_cl_rulings_search`: jurisprudencia.
- `red_movilidad_stops_search`, `red_movilidad_stop`, `red_movilidad_routes_search`, `red_movilidad_route`, `red_movilidad_stop_departures`, `red_movilidad_stop_arrivals`: paraderos y estaciones del transporte público de Santiago (buses Red, Metro, EFE), con coordenadas y campo `wheelchair_boarding`. Probado: la estación Baquedano devuelve `accessible`; los paraderos de calle probados devuelven `null`. Solo cubre Santiago.
- `sii_mapas_property` (comuna, block, lot): ficha pública de un predio del SII (avalúo, destino, superficies, coordenadas) por rol.
- Otras de Chile: `sii_*` (oficios, circulares), `cmf_*`, `dt_cl_*`, `suseso_*`, `tta_*`.

Croma NO tiene herramientas específicas para ChileCompra/Mercado Público, INE/Censo, SENADIS, MINSAL, MINEDUC, MINVU, SUBDERE/SINIM, BIP ni datos.gob.cl. Para esas fuentes usa su `web_search`/`extract_*` y acceso directo por HTTP.

No crees monitores de Croma (`create_monitor`) ni envíes `submit_feedback`.

### Otras herramientas
- `web_search` y `webfetch` nativas.
- Shell (`exec`): `curl`, `python3`. Úsalo para probar APIs REST, ArcGIS FeatureServer/MapServer (`?f=json`, `/query?where=1=1&outFields=*&resultRecordCount=5&f=geojson`), WFS/WMS (`GetCapabilities`), Overpass API (https://overpass-api.de/api/interpreter), CKAN (datos.gob.cl `/api/3/action/package_search?q=`), descargas de CSV/XLSX/PDF. Sé cortés con los servidores: pocas peticiones, con pausas, sin scraping masivo.
- Firecrawl NO está configurado. No hay claves de API para Mapillary, Google Places ni Mercado Público; si una fuente exige clave, documenta cómo se obtiene, su costo y sus límites, y prueba solo lo que sea accesible sin clave. No te registres en ningún servicio.

Si una herramienta te es denegada o falla, no insistas en bucle: prueba una alternativa y anótalo en el informe.

## 3. Formato obligatorio del informe

Cada informe (`research/reports/NN-*.md`), en español, con estas secciones en este orden:

1. Resumen ejecutivo
2. Hallazgos principales
3. Fuentes verificadas (tabla: fuente, organismo, URL exacta, clasificación A-E, fecha de consulta)
4. Datos efectivamente disponibles
5. Pruebas de acceso realizadas (comando o consulta, fecha, resultado real o error)
6. Ejemplos reales
7. Cobertura geográfica
8. Limitaciones
9. Oportunidades de innovación
10. Recomendaciones para el MVP
11. Preguntas que todavía deben investigarse

Clasificación de cada fuente:
- A: datos oficiales estructurados y directamente utilizables.
- B: datos oficiales que requieren extracción o limpieza.
- C: datos abiertos no oficiales o colaborativos.
- D: datos estimados o inferidos mediante modelos.
- E: datos inaccesibles, incompletos o pendientes de verificación.

Registra la fecha de consulta y la URL específica de cada evidencia. Distingue siempre lo que comprobaste tú de lo que solo leíste en una fuente secundaria.

## 4. Principios de datos

- No confundir ausencia de información con ausencia de accesibilidad.
- Separar accesibilidad observada, accesibilidad declarada y cumplimiento normativo verificado.
- Estado de cada característica: presente, ausente, parcial, desconocido, no aplicable.
- No proponer puntuaciones engañosas cuando faltan datos; reportar cobertura y confianza.
- Solo estadísticas agregadas de población; nunca domicilios ni personas identificables.
- La plataforma no debe enfocarse solo en usuarios de silla de ruedas: considerar discapacidad visual, auditiva, intelectual, psicosocial, cognitiva, múltiple, personas mayores, movilidad reducida temporal, neurodivergencia y cuidadores.

## 5. Coordinación

Hay 12 investigadores en paralelo, cada uno con una misión distinta (01 normativa, 02 demografía, 03 tipos de discapacidad, 04 edificios públicos, 05 edificios privados, 06 calles y movilidad, 07 inversión pública, 08 satélites y visión computacional, 09 competidores, 10 APIs y datasets, 11 optimización, 12 producto y UX). Concéntrate en tu misión; si encuentras algo valioso para otra, anótalo en una sección breve "Notas para otros agentes" al final de tu informe en lugar de investigarlo a fondo.

## 6. Notas de conectividad (probado 2026-12-05)

- `https://overpass-api.de` NO responde desde esta máquina (curl exit 7). Usa los espejos, que sí respondieron 200: `https://overpass.private.coffee/api/interpreter` y `https://overpass.kumi.systems/api/interpreter`. Varios agentes los usan a la vez: haz pocas consultas, acotadas, con pausas de varios segundos y reintentos espaciados.
- Alternativa sin Overpass: extracto de Chile de Geofabrik (https://download.geofabrik.de/south-america/chile.html) y la API de OSM (`https://api.openstreetmap.org/api/0.6/map?bbox=`) para recortes pequeños.
- Corres en una sesión sin supervisión: nadie puede aprobar permisos ni responder preguntas. Los subagentes no están disponibles para ti.
