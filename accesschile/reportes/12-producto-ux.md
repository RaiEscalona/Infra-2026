# 12 — Diseño de producto, UX y visualización (AccessChile)

Agente 12 · Fecha de investigación: 2026-12-05 · Auxiliares en `research/scratch/12/`.

Convenciones:
- **[V]**: lo comprobé yo con una consulta real (comando, fecha y resultado en la sección 5).
- **[L]**: lo leí en una fuente secundaria; no lo comprobé.
- **[S]**: supuesto o decisión de diseño mía. Nadie puede responder preguntas, así que los dejo escritos.
- **[NV]**: no verificado.

Las secciones 3 y 5 usan el formato del briefing, adaptado: "Fuentes verificadas" incluye referentes y estándares, y "Pruebas de acceso" incluye los sitios y API que revisé efectivamente. El diseño propuesto (arquitectura de información, zoom semántico, perfiles, pantallas, sistema visual, accesibilidad y demo) está en la sección 10.

---

## 1. Resumen ejecutivo

AccessChile no debe ser "un mapa con colores verdes y rojos", sino **un instrumento que dice qué se sabe, qué no se sabe y qué conviene hacer con el siguiente peso**. La propuesta de producto descansa en cuatro ideas:

1. **Cobertura antes que puntuación.** Cada indicador se muestra junto a su cobertura y confianza; si la cobertura es baja, la zona aparece rayada como "sin evidencia suficiente", nunca coloreada como buena o mala. Lo comprobé con datos reales: el AccessScore público de Project Sidewalk para la "UV 3" de Rancagua vale 0,50 con una cobertura de **1 de 99 calles (1 %)**, mientras que la "UV 37" vale 0,21 con **22 de 23 calles auditadas (96 %)** [V]. Si se muestran sin cobertura, las dos puntuaciones engañan.
2. **Zoom semántico con doble jerarquía territorial.** La jerarquía administrativa (país › región › comuna › unidad vecinal) convive con la funcional (ciudad o conurbación, área funcional). "Rancagua" son al menos tres cosas distintas: la comuna 06101; la conurbación Rancagua–Machalí–Gultro–Los Lirios del INE; y el Área Funcional Urbana Rancagua–Machalí, que abarca 8 comunas y 416.574 habitantes [V: documentos INE/MINVU]. Las migas de pan y las URL deben expresar ambas jerarquías.
3. **Mapa, lista y texto sincronizados.** Las capas de MapLibre se dibujan en un `<canvas>`, que los lectores de pantalla no pueden leer [L: blog de Skora 2026, guía de Map Jr. GL, evaluación WCAG de Malvoz; coherente con el CHANGELOG revisado]. Por eso cada vista del mapa tiene una lista o tabla equivalente con el mismo filtro, un resumen textual generado y una descarga de datos. La aplicación cumple WCAG 2.2 AA, incluidos los criterios nuevos 2.4.11, 2.5.7, 2.5.8, 3.3.7 (que es nivel A) y 3.3.8 [V: texto W3C].
4. **Una demo con un momento de impacto medible.** Rancagua es el mejor escenario para la demo. Tiene una instancia pública de **Project Sidewalk** (lanzada el 2025-08-29) con **2.018 etiquetas** de rebajes, obstáculos y superficies, con datos CC0 [V]. En un mismo recorte del centro de Rancagua, OpenStreetMap tiene solo **6 objetos con `kerb=*`**, mientras que Project Sidewalk tiene **275 rebajes y 106 rebajes faltantes** etiquetados [V]. La historia: una persona arquetipo ficticia de la UV 37 que se atiende en el CESFAM N° 2 Doctor Eduardo Geyter, un lugar real de OSM [V]. Luego, un deslizador de presupuesto elige qué rebajes construir y muestra en vivo cuántas personas (estimación agregada) ganan una ruta continua al CESFAM.

Perfiles a priorizar en la demo: **municipalidad (SECPLA, DOM u oficina de discapacidad)**, porque ahí se toma la decisión de inversión (Impacto 35 %); **persona con discapacidad o cuidador**, porque aporta la historia humana y prueba la accesibilidad de la propia aplicación; y **constructora o arquitecto**, por afinidad con el jurado de la CChC: se lleva una lista priorizada con checklist DS 50.

Alternativa de demo recomendada: "Simulador Rancagua: el presupuesto que acerca un CESFAM", con un arranque de 20 s en zoom nacional. **Score 8,20/10**, contra 7,15 y 7,00 de las otras dos (sección 10.9).

---

## 2. Hallazgos principales

### 2.1 Datos y referentes con impacto directo en el diseño
1. **Project Sidewalk ya opera en Chile: Santiago y Rancagua.** Sus API públicas (v3) devuelven estadísticas, etiquetas georreferenciadas con severidad (1–5), etiquetas de texto, validaciones humanas y de IA, fecha de la imagen y AccessScore por región. La licencia es CC0 1.0 [V]. Santiago: lanzada el 2025-10-22, 950 etiquetas, 11,5 km explorados sin traslape de 41,2 km habilitados. Rancagua: lanzada el 2025-08-29, 2.018 etiquetas, 16,8 km de 46,1 km [V]. Es la mejor fuente "a escala calle" para el MVP y cambia la estrategia: AccessChile no compite con Project Sidewalk, lo **integra** y le agrega población, servicios, inversión y normativa.
2. **En Rancagua, las regiones de Project Sidewalk son unidades vecinales** ("UV 2", "UV 37", "UV 42"…, más "La Leonera") [V]. Esto valida usar UV como unidad de barrio cuando exista y H3 cuando no.
3. **La evidencia tiene edad, y la interfaz debe mostrarla.** En la muestra de 917 etiquetas de Rancagua, 815 provienen de imágenes de 2025, pero 33 son de 2012–2013 [V]. Un rebaje "faltante" visto en una imagen de 2013 puede ya existir. Por eso la ficha de evidencia muestra la fecha de la imagen y la frescura se cuenta como parte de la confianza.
4. **La validación mezcla humanos e IA.** En la muestra hay 829 validaciones de tipo `AI` y 202 `Human`. 362 etiquetas quedaron "correctas", 99 "incorrectas" y 456 sin veredicto [V]. El estado "observado" debe distinguir entre observado por una persona, validado por personas y validado por modelo.
5. **OpenStreetMap es muy escaso en atributos peatonales en el recorte de Rancagua.** En el bbox −70,755,−34,190,−70,730,−34,170 hay 6 `kerb=*`, 3 `tactile_paving=*` y 11 `footway=sidewalk`; el CESFAM N° 2 no tiene la etiqueta `wheelchair` [V]. En el **mismo bbox**, Project Sidewalk tiene 1.399 etiquetas: 275 rebajes, 106 rebajes faltantes, 291 obstáculos y 415 problemas de superficie [V] (`comparacion_osm_vs_ps_mismo_bbox.txt`). La interfaz debe tratar "sin etiqueta OSM" como **desconocido**, nunca como ausente.
6. **Wheelmap es el referente del estado "desconocido".** Usa un semáforo de 4 estados: verde, naranja/amarillo, rojo y **gris = desconocido**, con umbral explícito de un escalón ≤ 7 cm. El baño se califica aparte [L: FAQ y manual de Wheelmap vía Croma; el sitio responde 403 a curl]. Hay que copiar el gris explícito y los criterios publicados, y evitar el semáforo rojo-verde como único código, que falla para daltonismo.
7. **AccessMap personaliza la ruta por perfil de movilidad:** pendiente máxima de subida y de bajada (20 % por defecto), evitar soleras altas y escaleras, evitar ruido, puntos de referencia y "alertas para lector de pantalla" [V: interfaz renderizada vía Croma]. Su repositorio principal no se actualiza desde diciembre de 2023 y los datos migraron a OpenSidewalks [V: GitHub]. Hay que copiar el perfil y evitar la dependencia de datos que no existen en Chile: mostrar la confianza de la ruta.

### 2.2 Accesibilidad de mapas web (estado verificado)
8. **MapLibre GL JS (v6.21.0 actual) mejoró, pero el contenido del mapa sigue siendo inaccesible para tecnologías de apoyo.** Por teclado ofrece `+`/`-` para zoom, flechas para desplazar 100 px y Shift+flechas para rotar 15° o inclinar 10° [V: documentación de KeyboardHandler]. Su CHANGELOG [V] registra: `aria-label` configurable y canvas enfocable solo si es interactivo (4.4.0); `role="button"` en marcadores (5.9.0); geolocalización sin pulso bajo `prefers-reduced-motion` (5.18.0); marcadores arrastrables movibles con flechas (6.4.0); y `flyTo` correcto bajo movimiento reducido (6.14.0). Pero las capas y símbolos viven en el canvas y no son navegables [L: Skora 2026; Map Jr. GL]. El issue #364, que pedía una estructura semántica del contenedor, se cerró por inactividad [L]. El plugin `a11y-map-gl` es experimental (5 estrellas, 2022) [V: GitHub].
9. **La evaluación WCAG de 11 herramientas de mapas (Malvoz, W3C Maps for HTML CG)** concluye que "el contenido del mapa casi nunca es determinable por programa", que los atajos no se comunican al usuario y que no hay forma de desplazar el mapa con un gesto simple de puntero. En su tabla, la entrada "MapBox GL JS API v4.4.1" falla 7 de 13 criterios aplicables [L: repositorio público, evaluación de 2020 con WCAG 2.1]. Conclusión de diseño: **el mapa es una mejora progresiva sobre una interfaz de lista, tabla y texto completa**.
10. **WCAG 2.2:** texto oficial extraído. **3.3.7 Redundant Entry es nivel A**, no AA; 2.4.11, 2.5.7, 2.5.8 y 3.3.8 son AA; 3.2.6 Consistent Help es A y también es nuevo [V]. En Chile, el **Decreto 1/2015 de SEGPRES** obliga a los órganos del Estado a aplicar "los estándares internacionales definidos por la W3C" (art. 5), sin fijar versión [V: extracto BCN vía Croma]. Si los municipios van a usar AccessChile, WCAG 2.2 AA es el umbral defendible.

### 2.3 Visualización
11. **La paleta bivariada clásica de Joshua Stevens (azul-rosado) es poco distinguible para protanopía y deuteranopía.** En simulación, la ΔE mínima baja a 4,2 y 5,9, con 9 a 11 pares bajo ΔE 15 [V: script propio]. Un esquema **naranja (necesidad) × azul (inversión)** construido por mezcla multiplicativa mantiene una ΔE mínima ≥ 18,9 en las tres simulaciones [V]. Ese es el que se propone, siempre con leyenda textual en cada celda.
12. **Los estados "parcial" y "ausente" en naranja y bermellón oscuros se confunden en deuteranopía (ΔE 1,3)** [V]. Se corrige separando luminancia (parcial #E0A526 claro con glifo oscuro): la ΔE mínima sube a 22,1 o más en las cuatro condiciones [V]. Igual se exige glifo y texto, porque WCAG 1.4.1 prohíbe depender solo del color.
13. **SIEDU (INE–CNDU) ya usa "estándares de distancia"**, por ejemplo plazas a 400 m y parques a 3.000 m [V: página INE]. AccessChile puede usar el mismo lenguaje, con distancia **por ruta accesible** en vez de distancia euclidiana o de red vial. Para planificadores es familiar y a la vez innovador.

---

## 3. Fuentes verificadas

| # | Fuente / referente | Organismo | URL exacta | Clasif. | Consulta |
|---|---|---|---|---|---|
| 1 | Project Sidewalk – API v3 (ciudades, estadísticas, tipos de etiqueta, etiquetas, AccessScore) | Univ. of Washington – Makeability Lab | https://sidewalk-sea.cs.washington.edu/api ; https://sidewalk-rancagua.cs.washington.edu/v3/api/overallStats ; https://sidewalk-santiago.cs.washington.edu/v3/api/overallStats | C (colaborativo, CC0) | 2026-12-05 |
| 2 | Project Sidewalk – listado de ciudades | Univ. of Washington | https://sidewalk-sea.cs.washington.edu/v3/api/cities | C | 2026-12-05 |
| 3 | AccessMap (aplicación web) | Taskar Center / UW | https://www.accessmap.app/ | C | 2026-12-05 |
| 4 | AccessMap (organización GitHub) | AccessMap | https://github.com/AccessMap | C | 2026-12-05 |
| 5 | Wheelmap FAQ y manual para mapeadores | Sozialhelden e.V. | https://news.wheelmap.org/en/faq/ ; https://news.wheelmap.org/wp-content/uploads/2026/06/Wheelmap_Mapper_Handout_EN.pdf | C (leído vía extractos de Croma; el sitio da 403 a curl) | 2026-12-05 |
| 6 | Atlas of Inequality | MIT Media Lab | https://inequality.media.mit.edu/ | D (modelo con datos de movilidad) | 2026-12-05 |
| 7 | Opportunity Atlas | Opportunity Insights / Census Bureau | https://www.opportunityatlas.org/ | D | 2026-12-05 |
| 8 | SIEDU – Portal de Mapas | INE / CNDU | https://www.ine.gob.cl/herramientas/portal-de-mapas/siedu | A/B | 2026-12-05 |
| 9 | Centro de Datos OCUC | Observatorio de Ciudades UC | https://observatoriodeciudades.com/centro-de-datos-ocuc/ ; https://ideocuc-ocuc.hub.arcgis.com/ | B (extracto por búsqueda; la página directa da 403 a curl) | 2026-12-05 |
| 10 | Kepler.gl – reproducción temporal / capa H3 | OpenJS / Uber (orig.) | https://docs.kepler.gl/docs/user-guides/h-playback ; https://docs.kepler.gl/docs/user-guides/c-types-of-layers/j-h3 | — (herramienta) | 2026-12-05 |
| 11 | MapLibre GL JS – KeyboardHandler | MapLibre | https://maplibre.org/maplibre-gl-js/docs/API/classes/KeyboardHandler/ | — | 2026-12-05 |
| 12 | MapLibre GL JS – CHANGELOG | MapLibre | https://raw.githubusercontent.com/maplibre/maplibre-gl-js/main/CHANGELOG.md | — | 2026-12-05 |
| 13 | MapLibre – ejemplo edificios 3D | MapLibre | https://maplibre.org/maplibre-gl-js/docs/examples/display-buildings-in-3d/ | — | 2026-12-05 |
| 14 | MapLibre PR #4147 (aria-label configurable), PR #2857, issue #364, #7082 | GitHub | https://github.com/maplibre/maplibre-gl-js/pull/4147 ; https://github.com/maplibre/maplibre-gl-js/issues/364 | — (leído vía búsqueda) | 2026-12-05 |
| 15 | Revisión de accesibilidad de marcadores (Will Skora) | Blog personal | https://www.skorasaur.us/2026/01/maps-and-marker-accessibility/ | — (secundaria) | 2026-12-05 |
| 16 | Evaluación WCAG 2.1 de herramientas de mapas web | Malvoz / W3C Maps for HTML CG | https://github.com/Malvoz/web-maps-wcag-evaluation | — (secundaria) | 2026-12-05 |
| 17 | Plugin a11y-map-gl | M. Wood-Santoro | https://github.com/malwoodsantoro/a11y-map-gl | — | 2026-12-05 |
| 18 | WCAG 2.2 (Recomendación W3C) | W3C | https://www.w3.org/TR/WCAG22/ | A (estándar) | 2026-12-05 |
| 19 | Decreto 1/2015 SEGPRES, norma técnica de sitios web del Estado | BCN / SEGPRES | https://www.bcn.cl/leychile/navegar?idNorma=1078308 | A (leído vía extracto de búsqueda Croma) | 2026-12-05 |
| 20 | Guía "Consideraciones para la elaboración de documentos accesibles" | SENADIS (2017) | https://www.senadis.gob.cl/descarga/i/5002/documento | B (extracto vía Croma) | 2026-12-05 |
| 21 | Ciudades, pueblos, aldeas y caseríos 2019 (CUT, conurbaciones) | INE | https://www.ine.gob.cl/docs/default-source/geodatos-abiertos/publicaciones/ciudades-pueblos-aldeas-y-caserios/censo-2017/ciudades-pueblos-aldeas-y-caser%C3%ADos-2019.pdf | A/B (extracto vía Croma) | 2026-12-05 |
| 22 | Metodología para determinar las áreas funcionales de Chile | INE / MINVU (CEHU) | https://www.ine.gob.cl/docs/default-source/geodatos-abiertos/publicaciones/indicadores-urbanos/metodolog%C3%ADa-para-determinar-las-%C3%A1reas-funcionales-de-chile.pdf?sfvrs-n=4bc6da9e_4 | B (extracto vía Croma) | 2026-12-05 |
| 23 | H3 – tabla de resoluciones | H3 / Uber | https://h3geo.org/docs/core-library/restable | — | 2026-12-05 |
| 24 | OpenStreetMap API 0.6 (recorte Rancagua) | OSMF | https://api.openstreetmap.org/api/0.6/map?bbox=-70.755,-34.190,-70.730,-34.170 | C (ODbL) | 2026-12-05 |
| 25 | OpenFreeMap (estilo y teselas sin clave) | OpenFreeMap | https://tiles.openfreemap.org/styles/bright | C | 2026-12-05 |
| 26 | deck.gl H3HexagonLayer / HeatmapLayer / MapboxOverlay | vis.gl / OpenJS | https://deck.gl/docs/api-reference/geo-layers/h3-hexagon-layer | — | 2026-12-05 (HTTP 200) |
| 27 | Atkinson Hyperlegible / Atkinson Hyperlegible Next | Braille Institute / Google Fonts | https://fonts.google.com/specimen/Atkinson+Hyperlegible+Next | — | 2026-12-05 (HTTP 200) |
| 28 | Lectura fácil (Easy-to-Read) | Inclusion Europe | https://www.inclusion-europe.eu/easy-to-read/ | — | 2026-12-05 (HTTP 200; contenido no leído) |

Clasificación A–E: A–E aplica a fuentes de datos. Las herramientas y estándares se marcan con "—".

---

## 4. Datos efectivamente disponibles

### 4.1 Lo que la interfaz puede mostrar hoy (comprobado por mí)

| Dato | Escala | Fuente | Estado de evidencia en la UI | Comentario |
|---|---|---|---|---|
| Etiquetas de vereda: rebaje, rebaje faltante, obstáculo, superficie, cruce marcado, semáforo peatonal, sin vereda, oclusión, otro | Calle / punto | Project Sidewalk Santiago y Rancagua | **Observado** (por persona en imagen de calle) + validaciones humanas o de IA | Severidad 1–5. Etiquetas como "missing tactile warning", "narrow", "pole", "parked car". Fecha de la imagen. Enlace al panorama de Google (`pano_url`), que no redistribuye la imagen. |
| AccessScore por región, con `coverage`, `audited_street_count` y `total_street_count` | Barrio (UV) | Project Sidewalk | **Estimado** (índice) + **cobertura explícita** | Ideal para el patrón "cobertura antes que puntuación". |
| Estadísticas globales (km explorados, usuarios, conteos por tipo) | Ciudad | Project Sidewalk | Agregado | Útil para el panel "estado del conocimiento". |
| Equipamientos de salud con nombre y tipo | Edificio / punto | OSM | **Declarado** por el mapeador; accesibilidad casi siempre **desconocida** | El CESFAM N° 2 de Rancagua no tiene `wheelchair`. |
| `kerb`, `tactile_paving`, `crossing`, `footway=sidewalk` | Calle | OSM | **Declarado** | Muy escaso: 6 `kerb` en el recorte. |
| Estándares de distancia (plaza 400 m, parque 3.000 m, etc.) | Ciudad / comuna | SIEDU INE | Oficial | Modelo de lenguaje para indicadores. |
| Jerarquía territorial: CUT de comunas, conurbaciones, AFU | País → ciudad | INE / MINVU | Oficial | Base de la doble jerarquía de navegación. |

### 4.2 Lo que otros agentes verifican y para lo que diseño (no verificado por mí)
- Prevalencia de discapacidad por región y a veces por comuna (ENDISC, Censo 2024): agente 02/03. **En la UI siempre como estimación con intervalo**.
- Población por manzana o zona censal con edad: agente 02. Se usa **solo agregada en H3 o zona censal**, con supresión de celdas pequeñas [S].
- Catastros de salud, educación, museos, paraderos y Metro: agentes 04 y 10. Casi sin atributos de accesibilidad, así que se muestran como **desconocido** por defecto.
- Red de transporte de Santiago con `wheelchair_boarding`: Croma (`red_movilidad_*`), probado por el orquestador; Baquedano = `accessible`, paraderos de calle = `null`.
- Licitaciones e inversión: agente 07. A veces solo hay ubicación comunal; se muestran con el símbolo "ubicación aproximada" (sección 10.6).
- Reglas DS 50 / OGUC: agente 01. Alimentan los checklists.
- Evidencia de visión por computador: agente 08. Estado **estimado (modelo)**, con confianza y opción de validación humana.

### 4.3 Mapeo dato → visualización → escala

| Dato | Visualización recomendada | Escala | Evitar |
|---|---|---|---|
| Prevalencia (encuesta) | Coropleta secuencial (cividis 5 clases) + intervalo de confianza en la ficha y en la tabla | Región / comuna | Mostrar prevalencia comunal si la encuesta no es representativa a esa escala |
| Necesidad × inversión | Coropleta bivariada 3×3 naranja × azul, o relleno de necesidad + círculos proporcionales de inversión (alternativa para daltonismo o impresión) | Región / comuna | Bivariada Stevens azul-rosado sin texto |
| Población potencialmente afectada | Hexágonos H3 r8/r9 (conteo agregado) | Ciudad / barrio | Mapas de calor KDE de personas (sugieren precisión individual) |
| Barreras observadas | Puntos con glifo por tipo y severidad; agregados en H3 r9 **normalizados por km auditado** | Barrio / calle | Mapa de calor de barreras sin normalizar: confunde "dónde se auditó" con "dónde hay barreras" |
| Cobertura de auditoría | Patrón rayado sobre zonas sin evidencia + barra de cobertura | Todas | Colorear igual "sin datos" y "0 barreras" |
| Red peatonal | Líneas por segmento con estado (presente / parcial / ausente / desconocido) y grosor por confianza | Calle | Rojo/verde como único código |
| Pendiente | Línea con flechas y rangos (≤ 5 %, 5–8 %, 8–12 %, > 12 %), umbrales a confirmar con el agente 01 | Calle | Terreno 3D como única forma de ver pendientes |
| Proyectos de inversión | Puntos (si hay coordenada) o "pin comunal" con halo (si solo hay comuna); línea de tiempo | Comuna | Ubicar un proyecto comunal en un punto exacto inventado |
| Edificio | Ficha + extrusión 3D opcional con entradas marcadas | Edificio | Puntuación global "accesible / no accesible" sin desglose |

---

## 5. Pruebas de acceso realizadas

Todas el 2026-12-05 desde la máquina de investigación (zona horaria −03:00). Las salidas están en `research/scratch/12/`.

| # | Comando / consulta | Hora | Resultado real |
|---|---|---|---|
| 1 | `curl -L -w "%{http_code}"` a 17 URL de referentes | 20:16 | 200: Project Sidewalk (Seattle; `projectsidewalk.org` redirige a St. Louis), AccessMap, Atlas of Inequality, Opportunity Atlas, página SIEDU del INE, Kepler, MapLibre, deck.gl, H3, WCAG22, ColorBrewer, GitHub MapLibre. **403**: wheelmap.org. **000 (sin respuesta / DNS)**: ideourbano.cl, observatoriodeciudades.uc.cl, siedu.ine.gob.cl. Archivo `http_status_2026-12-05.tsv`. |
| 2 | `webfetch` a accessmap.app, inequality.media.mit.edu | 20:17 | Contenido vacío (aplicaciones JavaScript). Alternativa: Croma `extract_markdown` con `effort: max`, que funcionó para ambos. |
| 3 | Croma `extract_markdown` (max) a wheelmap.org | 20:17 | Solo devolvió un mensaje de interfaz ("Your change is saved…"), sin contenido útil. Alternativa: Croma `web_search`, que devolvió extractos de la FAQ y del manual PDF. |
| 4 | `curl https://sidewalk-sea.cs.washington.edu/api` | 20:18 | 200. La documentación lista ciudades, entre ellas **"Chile: Rancagua, Santiago"**, endpoints v3 y licencia CC0 1.0. |
| 5 | `curl .../v3/api/cities` | 20:18 | 200. `rancagua-chile` → https://sidewalk-rancagua.cs.washington.edu ; `santiago-chile` → https://sidewalk-santiago.cs.washington.edu (visibilidad `public`). |
| 6 | `curl https://sidewalk-{santiago,rancagua}.cs.washington.edu/v3/api/overallStats` y `/labelTypes` | 20:18–20:19 | 200 en las cuatro. Cifras en la sección 6. |
| 7 | `curl .../v3/api/accessScoreRegions?filetype=geojson` (Rancagua) | 20:19 | 200, 15.505 bytes, 6 regiones con `score`, `coverage`, conteos. |
| 8 | `curl ".../v3/api/rawLabels?bbox=-70.75,-34.18,-70.74,-34.17&filetype=geojson"` (Rancagua) | 20:19 | 200, 1.108.008 bytes, 917 etiquetas. Eliminé los `user_id` (seudónimos) antes de guardar: `ps_rancagua_rawlabels_sanitized.geojson`. |
| 8b | Mismo endpoint con un bbox mínimo (−70,7460,−34,1860,−70,7400,−34,1820) | 20:41 | 200, 22 etiquetas, todas dentro del bbox: **el parámetro `bbox` sí filtra**. |
| 8c | Mismo endpoint con bbox de ~800 m alrededor del CESFAM N° 2 | 20:42 | 200, 378.937 bytes, 313 etiquetas (saneadas en `ps_rancagua_rawlabels_cesfam800_sanitized.geojson`; resumen en `demo_rancagua_cesfam2_v2.txt`). |
| 8e | `rawLabels` con el mismo bbox de la consulta OSM (−70,755,−34,190,−70,730,−34,170) | 20:43 | 200, 1.697.257 bytes, 1.399 etiquetas (275 CurbRamp, 106 NoCurbRamp, 291 Obstacle, 415 SurfaceProblem…). |
| 8d | `curl ".../v3/api/accessScoreStreets?filetype=geojson"` (Rancagua) | 20:41 | 200, 624.573 bytes, 431 calles con score, conteos, severidades y campos de pendiente (vacíos en Rancagua). |
| 9 | `curl https://api.github.com/search/issues?q=repo:maplibre/maplibre-gl-js+accessibility…` | 20:20 | **Falla: curl exit 6 (no se resuelve el host)**. Alternativa: `web_search` y `raw.githubusercontent.com`. |
| 10 | `webfetch` a skorasaur.us, maplibre.org/docs, github.com/…/pull/8044 | 20:21 | **"Failed to fetch URL"** en las tres. Alternativa: Croma `extract_markdown`, que funcionó para Skora y KeyboardHandler. |
| 11 | `curl https://raw.githubusercontent.com/maplibre/maplibre-gl-js/main/CHANGELOG.md` + grep de accesibilidad | 20:22 | 200, 494.757 bytes; última versión publicada **6.21.0**; entradas de accesibilidad localizadas por versión (sección 2.2). |
| 12 | `curl https://www.w3.org/TR/WCAG22/` + parser Python | 20:23 | 200, 512.457 bytes; extraje título, nivel y marca "New" de 29 criterios: `wcag22_criterios_extraidos.txt`. |
| 13 | `python3 paleta_contraste.py` y `bivariada_cvd.py` | 20:27–20:28 | Contrastes WCAG y simulación de daltonismo (Machado 2009). Resultados en `paleta_contraste_resultados.txt`, `bivariada_cvd_resultados.txt` y `estados_caracteristica_v2.txt`. |
| 14 | `curl https://tiles.openfreemap.org/styles/bright`, `/planet`; `demotiles.maplibre.org/style.json`; `unpkg maplibre-gl@6.21.0` | 20:29 | 200 en las cuatro: hay mapa base sin clave para la demo. `build.protomaps.com` → 404. |
| 15 | Overpass `overpass.private.coffee` (salud en un bbox de Rancagua) | 20:30 | HTTP 200, pero el cuerpo trae un error del servidor: `runtime error: open64: 2 No such file or directory /opt/osm/db//osm3s_osm_base`. |
| 16 | Overpass `overpass.kumi.systems` (misma consulta) | 20:30 | Mismo error (634 bytes). Los dos `/api/status` → 500 a las 20:34. |
| 17 | Alternativa: `curl https://api.openstreetmap.org/api/0.6/map?bbox=-70.755,-34.190,-70.730,-34.170` | 20:31 | 200, 4.229.370 bytes. 23 objetos de salud o farmacia; CESFAM N° 2 Doctor Eduardo Geyter (way 1188995269) y SAPU N°2 (way 1188995270). `kerb=*`: 6. `demo_rancagua_cesfam2.txt`. |
| 18 | Croma `web_search` (Decreto 1/2015, lectura fácil SENADIS, Gran Rancagua, a11y-map-gl, Linder/Malvoz, mapas accesibles) | 20:21–20:33 | Resultados con extractos de BCN, SENADIS, INE, GitHub y guías estatales de EE. UU. Se usaron como [L] salvo el texto normativo citado literalmente. |
| 19 | Croma `extract_markdown` a Opportunity Atlas, Kepler (playback), MapLibre (3D buildings), H3 (restable) | 20:25–20:29 | Contenido obtenido; se cita en las secciones 2, 6 y 10. |
| 20 | `curl` a Google Fonts (Atkinson Hyperlegible y Next), accessibleicon.org, Inclusion Europe, OpenSidewalks | 20:34 | 200 en todos (existencia comprobada; contenido no revisado en detalle). |

---

## 6. Ejemplos reales

### 6.1 Estadísticas de Project Sidewalk en Chile (overallStats, 2026-12-05) [V]

| Ciudad | Lanzamiento | Etiquetas | km explorados (sin traslape) | km habilitados ("open") | Usuarios | Rebaje | Rebaje faltante | Obstáculo | Superficie | Cruce | Semáforo | Sin vereda |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Santiago | 2025-10-22 | 950 | 15,9 (11,5) | 41,2 | 27 | 309 | 47 | 129 | 204 | 128 | 116 | 17 |
| Rancagua | 2025-08-29 | 2.018 | 21,7 (16,8) | 46,1 | 15 | 487 | 110 | 455 | 566 | 149 | 143 | 92 |

Lectura UX: en Santiago hay 7.477 km marcados `no_imagery` y 14.971 km `closed` [V]. La cobertura real es una fracción mínima de la ciudad, y la interfaz debe mostrarlo con honestidad: "auditados 11,5 km de ~22.500 km de calles registradas en la instancia (suma de open + no_imagery + closed + disabled)". El significado de cada estado debe confirmarse con el agente 06.

### 6.2 AccessScore con cobertura: el ejemplo que justifica el diseño [V]

| Región (Rancagua) | Score calles | Cobertura | Calles auditadas / total | Score intersecciones | Intersecciones con puntaje / total |
|---|---|---|---|---|---|
| UV 37 | 0,21 | **96 %** | 22 / 23 | 0,42 | 11 / 11 |
| UV 2 | 0,31 | 70 % | 30 / 43 | 0,45 | 24 / 25 |
| UV 42 | 0,49 | 92 % | 71 / 77 | 0,67 | 33 / 33 |
| UV 8 | 0,52 | **5 %** | 5 / 109 | 0,52 | 9 / 58 |
| UV 3 | 0,50 | **1 %** | 1 / 99 | 0,73 | 7 / 53 |
| La Leonera | 0,60 | 26 % | 21 / 80 | 0,78 | 24 / 39 |

En un ranking ingenuo, UV 3 (1 calle auditada) aparece "mejor" que UV 2 y UV 37. Con la regla propuesta (sección 10.6: no se colorea si la cobertura es < 60 %) [S], UV 3, UV 8 y La Leonera se muestran rayadas como "evidencia insuficiente". La comparación solo se hace entre UV 37, UV 2 y UV 42.

### 6.3 Ficha de evidencia real (etiqueta 25157, Rancagua; sin identificadores de usuario) [V]
```
Tipo: Rebaje faltante (NoCurbRamp) · Severidad 2/5 · Etiqueta: "no alternate route"
Lugar: UV 8 · lado derecho de la calle · segmento OSM way 68168444
Imagen: Google Street View, captura 2025-06 · etiquetada 2025-09-07
Validación: 2 de acuerdo (1 humano, 1 IA) · 0 en desacuerdo → "correcta"
```
La etiqueta 25158, del mismo tramo y lado opuesto, tiene la misma validación, pero la imagen es de **2013-02**. En la ficha debe aparecer el aviso "evidencia de hace 12 años".

### 6.4 Etiquetas de texto más frecuentes (muestra Rancagua, 917 etiquetas) [V]
bumpy 122 · missing tactile warning 116 · cracks 99 · pole 85 · tree 63 · narrow 58 · paint fading 53 · narrow sidewalk 48 · very broken 39 · points into traffic 37 · utility panel 29 · no alternate route 24 · parked car 22 · brick/cobblestone 21.
Lectura UX: "missing tactile warning" (116) es una barrera para **personas ciegas o con baja visión**, no para usuarios de silla de ruedas. Los filtros por necesidad funcional (sección 10.7) se pueden alimentar con estas etiquetas sin inventar atributos.

### 6.5 Escenario de demo (lugar real, persona ficticia) [V para el lugar]
- CESFAM N° 2 Doctor Eduardo Geyter, Rancagua (OSM way 1188995269; `amenity=clinic`, `healthcare=doctor`, `addr:street=San Pedro`, **sin `wheelchair`**), centroide ≈ −34,1841, −70,7431. Al lado está el SAPU N°2 (way 1188995270).
- Etiquetas de Project Sidewalk alrededor del CESFAM (consulta `rawLabels` con bbox −70,7518,−34,1913,−70,7344,−34,1769, 313 etiquetas; distancia en línea recta al centroide) [V]:

| Radio | Etiquetas | Rebajes faltantes (validados correctos / incorrectos / sin veredicto) | Rebajes presentes | Superficie | Obstáculo | Cruce marcado | Regiones |
|---|---|---|---|---|---|---|---|
| ≤ 300 m | 34 | 2 (1 / 0 / 1) | 8 | 15 | 1 | 8 | UV 37 |
| ≤ 500 m | 146 | **28 (23 / 2 / 3)** | 27 | 42 | 15 | 24 | UV 37 (123), UV 8 (23) |
| ≤ 800 m | 275 | **53 (44 / 2 / 7)** | 46 | 76 | 41 | 45 | UV 37 (205), UV 8 (57), UV 2 (13) |

  Imágenes en ≤ 800 m: 263 de 2025, 9 de 2023, 3 de 2013 [V].
- La UV 37 tiene 96 % de calles auditadas y el AccessScore más bajo de las seis regiones (0,21). **20 de sus 22 calles auditadas tienen un score menor a 0,5** (`accessScoreStreets`) [V]. Es un lugar con evidencia **y** con necesidad.
- `accessScoreStreets` trae campos de pendiente (`mean_grade`, `max_grade`, `meters_over_5pct`, `meters_over_8pct`, `grade_confidence`, `dem_source: gedtm30`). En Rancagua están vacíos, con `grade_confidence: low` en las 431 calles [V]. La UI de pendientes debe tolerar el valor "sin dato".

### 6.6 Patrones observados en referentes

| Referente | Qué copiar | Qué evitar |
|---|---|---|
| Project Sidewalk | Taxonomía de etiquetas con severidad; validación cruzada; porcentaje de barrio completado; datos abiertos CC0 y API; regiones = UV | Índice único (AccessScore) mostrado sin cobertura; depende de imágenes de Google (licencia y antigüedad) |
| AccessMap | Perfil de movilidad editable (pendientes, soleras, ruido); "alertas para lector de pantalla"; puntos de referencia en instrucciones | Prometer rutas donde no hay datos de vereda; mantenimiento discontinuado |
| Wheelmap | Gris = desconocido explícito; criterios publicados (7 cm); baño separado; contribución sin registro | Semáforo rojo-verde como único código; reducir todo a silla de ruedas |
| Atlas of Inequality | Analizar **lugares** que la gente usa, no solo dónde vive; narrativa en una frase | Datos de dispositivos móviles: opacos, con riesgo de privacidad |
| Opportunity Atlas | Pregunta fuerte en portada ("¿Qué barrios…?"); filtros por subgrupo; casos de uso reales ("Atlas in Action") | Precisión aparente sin incertidumbre visible para el público general |
| SIEDU (INE) | Indicadores con estándar normativo (400 m, 3.000 m); compromisos temáticos; descargas | Mucha descarga y poca interacción; sin vista de cobertura |
| Centro de Datos OCUC | Catálogo con ficha de procedencia, periodo y licencia por capa | Catálogo como producto final (AccessChile no es un repositorio) |
| Kepler.gl | Reproducción temporal con histograma; capas H3; filtros rápidos | Interfaz experta, densa y poco accesible para público general |

---

## 7. Cobertura geográfica

- **Diseño nacional, evidencia desigual.** La UX debe funcionar en las 16 regiones y 346 comunas (cifra a confirmar con el agente 02) con indicadores agregados, y descender a calle solo donde haya evidencia. Hoy, verificado: Santiago (fragmento, 11,5 km) y Rancagua (16,8 km) en Project Sidewalk; OSM en todo el país con atributos escasos.
- **Ciudad ≠ comuna.** Ejemplos verificados en documentos INE: la conurbación "Rancagua – Machalí – Gultro – Los Lirios" (4 comunas, partes urbanas) y el AFU Rancagua–Machalí (8 comunas: Rancagua, Codegua, Doñihue, Graneros, Olivar, Machalí, Malloa, Requínoa; 416.574 hab.). Wikipedia menciona un "Área Metropolitana de O'Higgins" por Decreto 86/2025 [NV]. En el otro sentido, una comuna contiene varias entidades: la comuna de Olivar incluye Gultro (ciudad), Olivar Alto y Olivar Bajo (pueblos) [V: extracto INE 2019].
- **Rural.** En áreas rurales no hay manzanas densas ni imágenes de calle; los barrios se representan con entidades de población (aldeas, caseríos) o H3 r7/r8. El indicador principal pasa de "veredas" a "distancia y tiempo a servicios" y "existencia de transporte accesible" [S].
- **Imágenes de calle:** fuera de las ciudades grandes, Project Sidewalk marca muchos km como `no_imagery` (Rancagua: 151 km; Santiago: 7.477 km) [V]. Esto anticipa vacíos que la interfaz debe mostrar como tales.

---

## 8. Limitaciones

1. **No probé la aplicación con usuarios reales ni con lectores de pantalla.** Las afirmaciones sobre accesibilidad de MapLibre vienen de documentación, CHANGELOG y revisiones de terceros. Hay que validarlas con NVDA, VoiceOver y TalkBack en la fase de construcción.
2. Wheelmap (403), OCUC (403 y DNS) y siedu.ine.gob.cl (DNS) no fueron accesibles directamente. Me apoyé en extractos de búsqueda.
3. Las dos réplicas Overpass recomendadas fallaron con un error de base de datos del servidor. Usé la API de OSM para un recorte pequeño; no hice consultas nacionales.
4. Las cifras de etiquetas son de consultas por bbox (el parámetro sí filtra; prueba 8b). Las estadísticas de etiquetas de texto, validación y antigüedad de la sección 2.1 vienen de la muestra de 917 etiquetas (bbox −70,75,−34,18,−70,74,−34,17), no de las 2.018.
5. Las cifras de impacto de la demo ("personas que ganan acceso") dependen de datos de población (agente 02), costos unitarios (agente 07/11) y red peatonal (agente 06) que no verifiqué. En la interfaz deben aparecer como **estimadas**, con supuestos visibles y editables.
6. La simulación de daltonismo usa las matrices de Machado et al. (2009) con severidad 1,0 y ΔE76. Es una aproximación: debe complementarse con pruebas reales o con herramientas como Color Oracle o el emulador de Chrome DevTools.
7. No evalué costos de licencias de imágenes de calle ni la política de uso de los `pano_url` de Google: la ficha **enlaza** y no reproduce las imágenes [S].
8. Los perfiles y tareas de usuario son hipótesis de diseño basadas en referentes y en el briefing, no en entrevistas.

---

## 9. Oportunidades de innovación

1. **"Mapa de lo que no sabemos" como capa de primera clase.** Una capa de cobertura y confianza, con su propio indicador ("% de la red peatonal con evidencia"), convierte la falta de datos en una tarea accionable: "audite estas 12 calles para poder decidir". Ninguno de los referentes revisados la trata como capa principal.
2. **Simulador de inversión con impacto en personas, no en metros.** Deslizador de presupuesto → selección optimizada de intervenciones → "personas (estimadas, agregadas) que ganan una ruta continua a su CESFAM", con el antes y el después en mapa, lista y texto. Se compara la estrategia "más rebajes por peso" con "más personas por peso" (algoritmo: agente 11).
3. **Distancia por ruta accesible estilo SIEDU.** Estándar "CESFAM a ≤ 10 min por ruta accesible" (umbral a definir [S]), en vez de distancia euclidiana. Es un indicador nuevo y entendible para planificadores.
4. **Perfil funcional del usuario, no diagnóstico.** "Necesito: evitar escalones / pendientes > 8 % / cruces sin semáforo sonoro / lugares con mucho ruido." Cambia rutas, filtros y fichas, y no pide declarar discapacidad. AccessMap lo hace para movilidad; aquí se extiende a visión, audición, cognición y estímulo sensorial.
5. **Ficha de evidencia trazable.** Cada afirmación ("falta rebaje") lleva fuente, fecha de observación, quién la validó (humano, IA, inspección municipal) y su vínculo con la norma (DS 50). Los estados son observado / declarado / verificado / estimado / desconocido.
6. **Del dato a la orden de trabajo.** Lista priorizada exportable (CSV, GeoJSON, PDF) con checklist DS 50 por intervención: el puente entre el análisis y la licitación, que interesa a municipios y constructoras (jurado CChC).
7. **Antes y después temporal con evidencia propia.** Las fechas de imagen de Project Sidewalk (2013 vs 2025) y las fechas de licitaciones permiten mostrar "lo que cambió" en una calle y "lo que se invirtió" en una comuna.
8. **Resumen textual automático por vista.** Generado por reglas a partir de los datos cargados (no por un modelo generativo, salvo como redactor opcional verificable). Sirve a lectores de pantalla, informes municipales y prensa.
9. **Asistente conversacional como complemento:** "pregúntale a esta vista". Responde solo con datos cargados, cita la fuente de cada cifra y muestra el filtro aplicado; puede abrir la tabla correspondiente. No es el producto central.

---

## 10. Recomendaciones para el MVP

### 10.1 Principios de producto (en orden de prioridad)
1. **Decidir, no solo mirar.** Cada pantalla termina en una acción: priorizar, exportar, planificar ruta o reportar evidencia.
2. **Cobertura y confianza visibles siempre.** Ningún número sin su "cuánto sabemos".
3. **Contenido primero, mapa después.** Todo lo que el mapa muestra existe también como lista, tabla y texto.
4. **Personas agregadas, nunca individuos.** No hay domicilios ni celdas con conteos pequeños.
5. **Diversidad funcional.** Movilidad, visión, audición, cognición y estímulo sensorial, personas mayores, cuidadores y movilidad temporal.
6. **Bajo estímulo por defecto en tareas personales**, con 2D por defecto y 3D opcional.

### 10.2 Arquitectura de información
```
AccessChile
├── Inicio  ("¿Dónde?" + "¿Para qué vienes?" → elige perfil, sin registro)
├── Explorar  (mapa + lista/tabla + resumen; zoom semántico país → edificio)
│   ├── Capas: Necesidad · Servicios · Red peatonal · Barreras · Inversión · Cobertura
│   └── Ficha territorial (región / comuna / ciudad / barrio-UV-H3)
├── Priorizar  (simulador de inversión: presupuesto → intervenciones → impacto)
│   └── Lista priorizada (exportable; checklist DS 50 por ítem)
├── Lugares  (buscador de equipamientos; ficha de edificio con evidencia)
├── Rutas  (planificador accesible por perfil funcional; solo donde hay evidencia)
├── Contribuir  (reportar barrera / validar evidencia; enlaza a Project Sidewalk)
├── Datos y métodos  (fuentes, cobertura, licencias, metodología, API, descargas)
└── Transversal: Preferencias de accesibilidad · Ayuda (posición fija, WCAG 3.2.6) · Idioma / lectura fácil
```
Entidades del modelo: Territorio, Equipamiento (lugar), Segmento peatonal, Cruce, Evidencia (observación), Intervención candidata, Proyecto o inversión, Regla normativa (DS 50) y Celda de población agregada.

### 10.3 Navegación geográfica y zoom semántico

**Doble jerarquía.** El objeto `Territorio` tiene un `tipo` y pertenece a dos árboles:
- Administrativo: País › Región › (Provincia) › Comuna (CUT) › Unidad vecinal o zona censal › Manzana (solo para cálculo; no se muestra si hay pocos habitantes).
- Funcional: País › Área funcional (AFU) › Ciudad o conurbación (entidad urbana INE) › Localidad o entidad de población › Barrio (UV, zona censal o H3 r9).

**Migas de pan con conmutador.** Ejemplo para la demo:
```
Chile › O'Higgins › Rancagua (comuna) › UV 37          [Ver como ciudad ▾]
                                                         → Conurbación Rancagua–Machalí–Gultro–Los Lirios
                                                         → Área funcional Rancagua–Machalí (8 comunas)
```
Las migas son una lista ordenada (`<nav aria-label="Ubicación"><ol>`). Cada nivel es un enlace; el último lleva `aria-current="location"`.

**Barrios sin límite oficial.** Se usan, en orden: (1) unidad vecinal, si el municipio la publica o si Project Sidewalk ya la usa, como en Rancagua [V]; (2) zona censal INE; (3) hexágono H3 r9 (~0,105 km², arista ~200 m [V: tabla H3]). El usuario puede dibujar un área propia (polígono o radio a pie), con una alternativa sin arrastre: "radio de 400/800 m alrededor de este lugar" (WCAG 2.5.7).

**Tabla de zoom semántico** (los niveles de zoom MapLibre son aproximados [S]):

| Nivel | Zoom | Unidad visible | Indicador principal | Capas secundarias | Panel lateral / lista |
|---|---|---|---|---|---|
| Nacional | 3–5 | 16 regiones | Bivariada necesidad × inversión per cápita en accesibilidad | Prevalencia (cividis), cobertura de datos (rayado) | Ranking de regiones con IC y cobertura; "brecha" = necesidad alta y baja inversión |
| Regional | 6–8 | Comunas; contornos de AFU y conurbaciones | Bivariada a nivel comunal (si la fuente es representativa a esa escala; si no, solo inversión y % de población 60+) | Proyectos agregados por comuna; servicios críticos (conteo) | Tabla comparativa de comunas; filtros urbano/rural |
| Comunal / ciudad | 9–11 | H3 r7–r8, límite comunal, área urbana consolidada | Población potencialmente afectada (estimada, H3 r8) | Proyectos (punto o pin comunal), CESFAM, colegios, Metro y paraderos con estado de accesibilidad | Presupuesto y proyectos; servicios por estado (presente / desconocido…) |
| Barrio / localidad | 12–14 | UV, zona censal o H3 r9 | % de población a ≤ X min por ruta accesible del servicio elegido | Cobertura de auditoría; barreras agregadas por km auditado | Resumen textual del barrio; lista de barreras críticas |
| Calle | 15–17 | Segmentos de vereda, cruces, rebajes | Estado por segmento (presente / parcial / ausente / desconocido) y severidad | Pendiente, obstáculos, semáforos peatonales, paraderos | Lista de segmentos e intervenciones candidatas con costo [estimado] |
| Edificio | 17–20 | Huella del edificio, entradas | Estado por característica (acceso, baño, ascensor, señalética, etc.) | Extrusión 3D opcional; ruta desde paradero | Ficha completa con evidencia y checklist DS 50 |

Reglas: el indicador cambia con la escala, pero **la capa de cobertura siempre está disponible**. La leyenda y la lista se actualizan con `aria-live="polite"` ("Nivel barrio: 6 unidades vecinales, 3 con evidencia suficiente") [S].

**URL compartibles.** Todo el estado de la vista va en la URL, sin datos personales [S]:
```
/explorar/comuna/06101/uv/37?capa=barreras&indicador=acceso-cesfam&perfil=municipio&vista=mapa,lista&z=15.2&c=-34.1777,-70.7418
/priorizar/comuna/06101?presupuesto=150000000&objetivo=cesfam&estrategia=personas
/lugar/osm/way/1188995269?pestana=evidencia
```
(06101 = CUT de Rancagua [V: INE 2019]). Botón "Copiar enlace a esta vista", con confirmación en una región `role="status"` (WCAG 4.1.3).

### 10.4 Perfiles: tareas, entrada, indicadores, acciones y entregables

| Perfil | Tareas principales | Pantalla de entrada | Indicadores clave | Acciones | Se lleva |
|---|---|---|---|---|---|
| Persona con discapacidad | Saber si puede llegar y entrar a un lugar; planificar un trayecto; reportar una barrera | Buscador "¿A dónde quieres ir?" + perfil funcional (sin declarar diagnóstico) | Estado por característica del lugar; confianza de la ruta; barreras en el trayecto con fecha | Planificar ruta, guardar lugar, reportar barrera, activar lectura fácil o bajo estímulo | **Ruta** accesible con alertas y alternativas, lista de barreras y ficha del lugar |
| Cuidador/a | Lo mismo, para otra persona (coche, andador, autismo y ruido); preparar una visita | Igual, con "Planifico para otra persona" | Además: baño accesible y cambiador, zonas tranquilas, tiempos | Comparar dos destinos, compartir ruta | **Ruta + checklist de visita** (PDF o enlace) |
| Municipalidad (SECPLA, DOM, oficina de discapacidad) | Dónde invertir; justificar proyectos; preparar licitaciones; reportar cumplimiento | Ficha de su comuna (vía selector o URL) → "Priorizar" | Brecha necesidad × inversión, % de población con ruta accesible a servicios, cobertura, barreras críticas, proyectos en curso | Simular presupuesto, seleccionar intervenciones, exportar, marcar como "verificado en terreno" | **Lista priorizada** (CSV/GeoJSON/PDF) con costo estimado, personas beneficiadas y checklist DS 50; informe comunal |
| Gobierno regional (GORE) | Distribuir fondos (FNDR) entre comunas; detectar desigualdades | Ficha regional | Bivariada comunal, ranking de brechas, inversión histórica por comuna, cobertura | Comparar comunas, simular asignación regional | **Informe regional** con ranking y mapa; tabla de brechas |
| Constructora | Encontrar oportunidades (licitaciones de accesibilidad); cumplir el DS 50 en obra; demostrar impacto | "Proyectos y oportunidades" por región o comuna | Licitaciones abiertas, montos, tipo de intervención, requisitos DS 50 | Filtrar licitaciones, abrir checklist técnico, ver evidencia del sitio | **Checklist DS 50** por tipo de obra y **lista de oportunidades** |
| Arquitecto/a | Diagnosticar un edificio o espacio público; diseñar la ruta accesible | Ficha de lugar (edificio o tramo) | Estado por característica; pendientes; anchos (si existen); reglas aplicables | Generar diagnóstico, adjuntar fotos y mediciones, comparar con la norma | **Checklist DS 50** pre-llenado + ficha de evidencia |
| Investigador/a | Analizar desigualdades; descargar datos; reproducir métodos | "Datos y métodos" | Metadatos, cobertura, incertidumbre, licencias | Descargar, consultar API, citar | **Datasets** + nota metodológica + cita |
| Ciudadano/a u organización | Entender su barrio; exigir mejoras; contribuir | Mapa de su barrio (buscador por dirección; no se guarda) | Resumen textual del barrio, cobertura, barreras, proyectos | Reportar barrera, validar, compartir | **Ficha del barrio** compartible + reporte enviado |

**Priorización para la demo:**
1. **Municipalidad.** Contiene el ciclo completo dato → decisión → inversión → personas beneficiadas, que es el núcleo del criterio Impacto (35 %) y de Funcionalidad (25 %).
2. **Persona con discapacidad o cuidador.** Aporta la historia humana que hace memorable el impacto y permite mostrar la accesibilidad de la propia aplicación: lector de pantalla, lista sincronizada y bajo estímulo (Creatividad).
3. **Constructora o arquitecto.** Se muestra 15 s como "lo que se lleva": checklist DS 50 y lista de oportunidades. Es relevante para la CChC.
GORE, investigador y ciudadano quedan en la hoja de ruta, salvo la pantalla "Datos y métodos", que respalda la credibilidad técnica (Implementación 15 %).

### 10.5 Mapa de pantallas y wireframes

Nota: los textos y cifras dentro de los wireframes (porcentajes, "~N", "$X", "A → B") son **ilustrativos**. Solo los nombres de lugares, unidades vecinales y las cifras de cobertura de la UV 37 (22/23) son reales [V].

Mapa de pantallas:
```
P1 Inicio ──► P2 Explorador (nacional/regional) ──► P3 Ficha territorial (comuna/barrio)
   │                 │                                   │
   │                 └──────────────► P5 Vista calle ◄───┤
   │                                     │               ▼
   ├──► P7 Ruta accesible ◄──────────────┤          P4 Simulador de inversión ──► Exportar lista / checklist
   │                                     ▼
   └──► Lugares ───────────────────► P6 Ficha de lugar/edificio (evidencia, DS 50)
                                     P8 Datos y métodos (enlazada desde cada "¿De dónde sale esto?")
```

**P1 — Inicio**
```
┌──────────────────────────────────────────────────────────────────────────────────────┐
│ [Saltar al contenido]  AccessChile        Explorar  Priorizar  Lugares  Rutas  Datos  │
│                                                 [Ayuda ?] [Accesibilidad ⚙] [ES ▾]   │
├──────────────────────────────────────────────────────────────────────────────────────┤
│  ¿Qué tan accesible es tu territorio?                                                 │
│  ┌──────────────────────────────────────────────┐  [ Buscar ]                         │
│  │ Comuna, ciudad, barrio, dirección o lugar…   │                                     │
│  └──────────────────────────────────────────────┘                                     │
│  ¿Para qué vienes hoy?                                                                │
│  ( ) Llegar a un lugar     ( ) Planificar para otra persona   ( ) Decidir inversiones │
│  ( ) Diseñar / construir   ( ) Investigar datos               ( ) Conocer mi barrio   │
│                                                                                      │
│  Lo que sabemos hoy: ▓▓▓░░░░░░░ 8 % de la red peatonal con evidencia [ejemplo]        │
│  [Ver mapa de lo que no sabemos →]                                                    │
└──────────────────────────────────────────────────────────────────────────────────────┘
```
Los radios son botones grandes (≥ 44 px) con icono y texto. La elección se recuerda en la sesión (WCAG 3.3.7). No pide registro.

**P2 — Explorador nacional/regional (mapa + lista sincronizada)**
```
┌ Migas: Chile ────────────────────────────────── [Copiar enlace] [Descargar ▾] ─────────┐
├───────────────┬───────────────────────────────────────────────┬────────────────────────┤
│ CAPAS         │                                               │ RESUMEN DE ESTA VISTA  │
│ (•) Brecha    │            [  MAPA  ]                          │ "3 regiones combinan   │
│     necesidad │   coropleta bivariada 3×3 por región           │ necesidad alta e       │
│     ×inversión│   rayado = evidencia insuficiente              │ inversión baja: …"     │
│ ( ) Necesidad │                                               │                        │
│ ( ) Inversión │   [+][-][⟲]  [⌖ Mi ubicación]                  │ TABLA (sincronizada)   │
│ ( ) Cobertura │                                               │ Región│Nec.│Inv.│Cob.  │
│ ─────────────│   Leyenda 3×3 con texto en cada celda:         │ ...   │ ▲3 │ ▼1 │ 40%  │
│ Filtros       │   "Necesidad alta · Inversión baja"           │ [ordenar por columna]  │
│ ☐ Solo urbano │                                               │ [Ver como lista ▸]     │
│ Perfil: Muni ▾│   [Saltar mapa →]                              │                        │
└───────────────┴───────────────────────────────────────────────┴────────────────────────┘
```
Al seleccionar una fila se resalta la región en el mapa (estado del objeto) y viceversa. Con teclado, la tabla es el camino principal.

**P3 — Ficha territorial (comuna o barrio)**
```
┌ Chile › O'Higgins › Rancagua › UV 37            [Ver como ciudad ▾] [Comparar] [Exportar] ┐
├──────────────────────────────────────────────────────────────────────────────────────────┤
│ RESUMEN (lenguaje claro)                                           [Lectura fácil ◐]     │
│ "En la UV 37 se revisaron 22 de 23 calles (96 %). Se observaron barreras en la mayoría   │
│  de los tramos revisados. El CESFAM N° 2 está a ~X min a pie, pero no hay ruta continua  │
│  sin barreras confirmada."                       [¿De dónde sale esto?]                  │
├───────────────────────┬──────────────────────────┬──────────────────────────────────────┤
│ NECESIDAD [estimado]  │ ACCESO A SERVICIOS       │ COBERTURA Y CONFIANZA                │
│ Personas 60+: ~N      │ CESFAM ≤10 min ruta acc. │ Calles con evidencia ▓▓▓▓▓▓▓▓▓░ 96 % │
│ Personas con disc.:   │ ✓ Sí 0 % · ? Desc. 70 %  │ Evidencia reciente (≤3 años) 89 %    │
│ ~N (IC …)             │ ✕ No 30 %                │ Validada por personas: 40 %          │
├───────────────────────┴──────────────────────────┴──────────────────────────────────────┤
│ MAPA DEL BARRIO (H3/UV) + LISTA DE BARRERAS CRÍTICAS (ordenable)   [Priorizar aquí →]   │
│ 1. Rebaje faltante · sev. 3 · calle … · imagen 2025-06 · ✓ validada (1H+1IA)            │
│ 2. ...                                                                                  │
│ PROYECTOS E INVERSIÓN EN LA COMUNA (línea de tiempo, montos, ubicación aprox.)          │
└──────────────────────────────────────────────────────────────────────────────────────────┘
```
Las cifras marcadas "~N" se calculan con datos del agente 02; aquí no se inventan.

**P4 — Simulador de inversión (pantalla del momento de impacto)**
```
┌ Priorizar · Rancagua · Objetivo: [CESFAM N° 2 ▾]  Estrategia: (•) Más personas ( ) Más obras ┐
├────────────────────────────────┬────────────────────────────────────────────────────────────┤
│ PRESUPUESTO                    │  ANTES                        │  DESPUÉS                   │
│ [–] ━━━━━━●━━━━━━━━ [+]         │  [mapa: área con ruta          │  [mapa: área ampliada,     │
│ $ [ 150.000.000 ] CLP          │   accesible al CESFAM]         │   rebajes elegidos ①②③]    │
│ (deslizador + botones + campo) │                               │                            │
│ Costo unitario rebaje [editar] │  Personas con ruta continua:  │  Personas con ruta:         │
│ ⓘ supuesto, fuente: …          │  ~A [estimado]                │  ~B (+Δ) [estimado]        │
├────────────────────────────────┴────────────────────────────────────────────────────────────┤
│ INTERVENCIONES ELEGIDAS (tabla, sincronizada con el mapa)                                   │
│ # │ Tipo            │ Ubicación        │ Evidencia          │ Costo est. │ Personas que destraba │
│ 1 │ Rebaje faltante │ UV 37, tramo …   │ PS 2025-06 ✓1H+1IA │ $…         │ ~…                    │
│ … │                 │                  │                    │            │                       │
│ Comparación: con la estrategia "más obras", el mismo monto beneficia ~C personas (−x %).    │
│ [Exportar lista priorizada] [Checklist DS 50 por ítem] [Marcar para verificación en terreno] │
└──────────────────────────────────────────────────────────────────────────────────────────────┘
```
Cada cambio de presupuesto se anuncia en una región `aria-live="polite"`, con debounce: "Con 150 millones se eligen 9 rebajes; personas con ruta continua: de A a B (estimado)". El deslizador nativo (`<input type="range">`) va acompañado de botones y de un campo numérico (WCAG 2.5.7 y 2.1.1). Bajo `prefers-reduced-motion` no hay transiciones animadas entre antes y después.

**P5 — Vista calle / barrio (red peatonal y barreras)**
```
┌ ... › UV 37 › Calle (segmentos)     Mostrar: [✓Rebajes][✓Obstáculos][✓Superficie][ Pendiente] ┐
├──────────────────────────────────────────────────────────┬──────────────────────────────────┤
│  [MAPA z16: segmentos de vereda]                          │ SEGMENTO SELECCIONADO            │
│   ━━━ presente (✓)   ┅┅┅ parcial (◐)   ━ ━ ausente (✕)    │ Lado der. · OSM way 68168444     │
│   ··· desconocido (?) — grosor = confianza                │ Rebaje: ✕ ausente (observado)    │
│   ● glifos de barrera con halo; severidad = tamaño        │ Severidad 2/5 · "no alternate…"  │
│   zona rayada = sin auditar                               │ Imagen 2025-06 · ✓ 1H + 1IA      │
│                                                          │ Regla: DS 50 rebaje (agente 01)  │
│  [Saltar mapa] [Anterior ◂ segmento ▸ Siguiente]          │ [Ver panorama ↗] [Reportar cambio]│
└──────────────────────────────────────────────────────────┴──────────────────────────────────┘
```
"Anterior/Siguiente" permite recorrer los objetos de la vista con teclado, sin depender del canvas.

**P6 — Ficha de lugar/edificio**
```
┌ CESFAM N° 2 Doctor Eduardo Geyter · Salud primaria · Rancagua      [Compartir][Reportar][PDF] ┐
├──────────────────────────────────────────────────────────────────────────────────────────────┤
│ ¿Puedo llegar y entrar?  Respuesta corta: "No sabemos todavía si la entrada es accesible.     │
│ Hay barreras observadas en calles cercanas."                         [Lectura fácil ◐]       │
├──────────────────────────┬──────────────┬───────────────┬───────────────────────────────────┤
│ Característica           │ Estado       │ Tipo de dato  │ Fuente · fecha                    │
│ Entrada sin escalones    │ ? Desconocido│ —             │ OSM sin etiqueta `wheelchair`     │
│ Rampa                    │ ? Desconocido│ —             │ —                                 │
│ Baño accesible           │ ? Desconocido│ —             │ —                                 │
│ Estacionamiento reservado│ ? Desconocido│ —             │ —                                 │
│ Ruta desde paradero      │ ✕ Barreras   │ Observado     │ Project Sidewalk 2025 (n etiquetas)│
│ Señalética / bucle magn. │ ? Desconocido│ —             │ —                                 │
├──────────────────────────┴──────────────┴───────────────┴───────────────────────────────────┤
│ FOTOS / EVIDENCIA (galería con texto alternativo y fecha) · EVALUACIÓN IA [estimado, conf.] │
│ CHECKLIST DS 50 (aplicable / cumple / no cumple / sin verificar)  [Descargar checklist]     │
│ Cobertura de esta ficha: 1 de 8 características con evidencia ▓░░░░░░░                      │
└──────────────────────────────────────────────────────────────────────────────────────────────┘
```
No muestra un "índice de accesibilidad" global: muestra la tabla por característica y la cobertura.

**P7 — Ruta accesible (perfil funcional)**
```
┌ Ruta · Desde: [UV 37 (centro del barrio) ▾]  Hasta: [CESFAM N° 2]  Perfil: [Andador ▾] [Editar] ┐
├──────────────────────────────────────────────┬────────────────────────────────────────────────┤
│ [MAPA con ruta y alertas numeradas ①②③]      │ ITINERARIO (lista ordenada, lectora-amigable)  │
│                                              │ ① 120 m por calle … · vereda observada ✓       │
│                                              │ ② Cruce sin rebaje (observado 2025) ✕ → alt.   │
│ Confianza de la ruta: Media                  │ ③ 80 m sin evidencia (?)                        │
│ 62 % del trayecto con evidencia              │ Tiempo estimado: ~X min (a 0,8 m/s [S])        │
│ [Ver alternativa sin cruces de riesgo]       │ [Enviar al teléfono] [Imprimir] [Lectura fácil]│
└──────────────────────────────────────────────┴────────────────────────────────────────────────┘
```
Perfil funcional: pendiente máxima, evitar escalones o soleras, evitar cruces sin semáforo, preferir semáforo sonoro, evitar calles ruidosas, descansos (bancas) cada X m. Los valores por defecto son conservadores [S].

**P8 — Datos y métodos.** Tabla de fuentes (clasificación A–E del briefing), cobertura por región, fecha de actualización, licencia, metodología de cada indicador, supuestos del simulador (editables) y descargas CSV/GeoJSON.

### 10.6 Estados de dato y su representación visual
Dos ejes independientes: **tipo de evidencia** (de dónde viene el dato) y **estado de la característica** (qué dice).

**Tipo de evidencia** (se combinan forma, trazo, glifo, color y texto; nunca solo color):

| Tipo | Significado | Símbolo en mapa | Glifo / insignia | Color (texto/borde) | Contraste vs #FFFFFF |
|---|---|---|---|---|---|
| Verificado | Inspección en terreno o validación oficial contra norma | Relleno sólido + borde doble | Escudo con ✓ "Verificado" | #1D3F72 | 10,47:1 |
| Observado | Visto por una persona (foto o imagen de calle) y validado | Relleno sólido, borde simple | Ojo "Observado" + "1H+1IA" | #2F6DB5 | 5,28:1 |
| Declarado | Informado por el dueño, municipio u OSM sin evidencia visual | Anillo hueco | Megáfono/documento "Declarado" | #6A4C93 | 6,85:1 |
| Estimado | Modelo (visión por computador, imputación, índice) | Relleno con trama diagonal | "≈ Estimado · conf. 0,7" | #8A5A00 | 5,93:1 |
| Desconocido | No hay información | Anillo punteado, sin relleno | "? Sin datos" | #5F6368 | 6,05:1 |

En simulación de daltonismo, algunos pares de este eje bajan a ΔE 10,8–12,9 [V]. Por eso la forma (sólido / hueco / trama / punteado) es el **código primario** y el color es redundante.

**Estado de la característica** (símbolo con borde #14213D de 1 px para cumplir 3:1 contra el mapa base):

| Estado | Glifo | Relleno | Texto (si aplica) | Notas |
|---|---|---|---|---|
| Presente | ✓ en círculo | #005A8C | #005A8C (7,39:1) | |
| Parcial | ◐ medio círculo | #E0A526 (claro) con glifo #14213D (7,29:1) | #9A5B00 (5,43:1) | Luminancia distinta de "ausente" (deuteranopía) |
| Ausente | ✕ en cuadrado | #B23A00 | #B23A00 (6,00:1) | Forma cuadrada vs circular |
| Desconocido | ? en círculo punteado | sin relleno, borde #5F6368 | #5F6368 (6,05:1) | Nunca gris sólido que parezca "malo" |
| No aplica | — | #C4C7CC con glifo #14213D (9,42:1) | "No aplica" | Solo en tablas y fichas |

Con la paleta v2, la ΔE mínima es ≥ 22,1 en visión normal, protanopía, deuteranopía y tritanopía [V].

**Polígonos con poca evidencia.** Si la cobertura es < 60 % (umbral [S], a calibrar con el agente 11), no se colorea por el indicador: se usa una trama cruzada gris (#5F6368 al 35 % sobre blanco) con la etiqueta "Evidencia insuficiente (5 %)". En la tabla, la celda dice "—, cobertura 5 %" y la fila va al final del orden por defecto.

**Proyectos con ubicación solo comunal.** Se usa un "pin comunal" en el centroide, con un halo que rellena tenuemente la comuna y la etiqueta "Ubicación aproximada: comuna". Nunca se dibuja como un punto preciso.

### 10.7 Sistema visual

**Colores de interfaz** (contrastes calculados con la fórmula WCAG; `paleta_contraste_resultados.txt`) [V]:

| Rol | Hex | vs blanco | vs superficie #F6F7F9 | Uso |
|---|---|---|---|---|
| Texto principal | #14213D | 15,97 | 14,90 | Cuerpo, títulos, bordes de símbolos |
| Texto secundario | #4A5568 | 7,53 | 7,02 | Metadatos |
| Primario / enlaces | #0B5CAD | 6,67 | 6,22 | Enlaces, botones primarios (texto blanco encima 6,67) |
| Primario activo | #08427D | 10,07 | 9,39 | Hover / pulsado |
| Borde de control | #6B7280 | 4,83 | 4,51 | Inputs, deslizador (≥ 3:1, WCAG 1.4.11) |
| Error | #B3261E | 6,54 | 6,10 | Mensajes de error con icono |
| Éxito | #1E6B3A | 6,52 | 6,09 | Confirmaciones con icono |
| Foco | #FFD000 + contorno #14213D | 1,47 sobre blanco (por eso va doble) | — | Anillo de 3 px amarillo con borde interior oscuro: amarillo vs #14213D = 10,86:1; vs primario = 4,53:1 |

**Escalas de datos:**
- Secuencial (necesidad, prevalencia): 5 clases aproximadas a cividis (valores redondeados por mí; tomar los oficiales de la librería al implementar): #00224E, #434E6C, #7D7C78, #BCAF6F, #FEE838. Luminancia monótona (L* 13,8 → 91,3). Las etiquetas de texto encima alternan blanco o tinta (≥ 4,18:1; la clase 3, con 4,18:1, debe llevar etiqueta en negrita ≥ 14 pt o fuera del polígono) [V].
- Bivariada necesidad × inversión (recomendada, mezcla multiplicativa naranja × azul; ΔE mínima ≥ 18,9 en protanopía, deuteranopía y tritanopía) [V]:
```
                 Inversión baja   media     alta
Necesidad baja   #EFEFEF          #89B2DF   #2A5FAA
Necesidad media  #EB9E59          #867653   #293F3F
Necesidad alta   #BC4E0A ◄brecha  #6B3A09   #211F07
```
  La celda "necesidad alta · inversión baja" (#BC4E0A, 4,96:1 vs blanco) es la que se debe encontrar rápido. Lleva además un glifo "⚠ brecha" en la leyenda y en la tabla. En impresión o en modo daltonismo se ofrece la alternativa "relleno de necesidad (cividis) + círculo proporcional de inversión".
- Se descarta la bivariada Stevens azul-rosado (ΔE mínima 4,2 en protanopía) [V].

**Tipografía:** Atkinson Hyperlegible Next (Braille Institute, disponible en Google Fonts [V: HTTP 200]), diseñada para baja visión [L]. En tablas se usan números tabulares (si la fuente no los trae [NV], se usa una monoespaciada legible para cifras). Base de 16 px (18 px en lectura fácil), interlineado de 1,5 y párrafos de 70–90 caracteres. Coincide con la guía de SENADIS: sans serif, interlineado de 1,5, alineación izquierda [L]. Soporta las métricas de WCAG 1.4.12 sin cortar texto.

**Iconografía por necesidad funcional, no por diagnóstico** [S]: movilidad (silla de ruedas dinámica del Accessible Icon Project [existencia V; licencia NV], andador, bastón), visión (ojo con bastón o patrón podotáctil), audición (oído con ondas o bucle magnético), comprensión (pictograma de "información fácil"), estímulo sensorial (onda tenue o "zona tranquila"), cuidado (dos personas o coche). Reglas: siempre con texto visible, sin iconos de "sufrimiento" o pena, lenguaje "personas con discapacidad" (Ley 20.422), personas mayores y movilidad temporal incluidas.

**3D y animación:** 2D por defecto. La extrusión de edificios (`fill-extrusion`, ejemplo oficial de MapLibre [V]) solo se usa a escala edificio para mostrar entradas y desniveles. El terreno 3D, para ciudades con pendiente como Valparaíso, es un modo "exploración" desactivado en bajo estímulo. deck.gl (`MapboxOverlay` intercalado con MapLibre) se usa para H3HexagonLayer cuando hay más de ~10⁴ celdas [S]. Se evitan mapas de calor de barreras sin normalizar.

### 10.8 Accesibilidad de la propia aplicación (WCAG 2.2 AA + extras)

**Criterios clave y cómo se cumplen** (texto y niveles verificados en W3C [V]):

| Criterio | Nivel | Aplicación concreta en AccessChile |
|---|---|---|
| 1.1.1 Contenido no textual | A | Cada vista del mapa tiene un resumen textual generado ("Mapa de comunas de O'Higgins: 3 con brecha alta… Ver tabla") y una tabla equivalente. Las fotos de evidencia llevan texto alternativo descriptivo. |
| 1.3.1 Información y relaciones | A | Migas con `<ol>`, tablas con `<th scope>`, capas como `<fieldset>`/`<legend>`; el mapa está en un `<section aria-labelledby>` que agrupa controles, leyenda y resumen. Mitiga el issue #364 de MapLibre envolviendo el contenedor. |
| 1.4.1 Uso del color | A | Glifo + forma + trama + texto en todos los estados (sección 10.6). |
| 1.4.3 / 1.4.11 Contraste | AA | Paleta calculada (10.7). Símbolos con borde #14213D o halo blanco para lograr ≥ 3:1 contra el mapa base. |
| 1.4.4 / 1.4.10 / 1.4.12 | AA | A 320 px CSS la interfaz pasa a "lista primero" y el mapa queda como panel plegable. Zoom al 200 % sin pérdida. |
| 1.4.13 Contenido en hover/foco | AA | Los tooltips se cierran con Esc, se pueden recorrer con el puntero y no desaparecen solos. La información crítica no queda solo en el tooltip. |
| 2.1.1 / 2.1.2 Teclado, sin trampa | A | Flechas, +/- y Shift+flechas (MapLibre [V]). Tab sale del mapa. "Saltar mapa". Recorrido de objetos con "Anterior/Siguiente". Todo lo del mapa está disponible en la lista. |
| 2.1.4 Atajos de una tecla | A | Atajos activos solo con el mapa enfocado. Diálogo "Atajos de teclado" (tecla ? o botón), porque la evaluación de Malvoz detectó que no se comunican. |
| 2.2.2 / 2.3.3 Movimiento | A / AAA | Sin animaciones automáticas. Con `prefers-reduced-motion`, `jumpTo` en vez de `flyTo` (MapLibre lo maneja desde 3.4.0, 5.18.0 y 6.14.0 [V]). |
| 2.4.3 / 2.4.7 Orden y foco visible | A / AA | Orden: búsqueda → capas → mapa → resumen → tabla. Anillo de foco doble amarillo y tinta. |
| **2.4.11 Foco no oculto (mínimo)** (nuevo) | AA | Los paneles fijos (hoja inferior en móvil, cabecera fija) no tapan el elemento enfocado: `scroll-padding`, y al enfocar dentro del mapa el panel se desplaza. |
| 2.5.1 Gestos de puntero | A | Zoom con botones, no solo con pellizco. |
| **2.5.7 Movimientos de arrastre** (nuevo) | AA | Desplazar el mapa: botones de flechas en pantalla. Deslizador de presupuesto: botones −/+ y campo numérico. Dibujar área: "radio de 400/800 m" o elegir UV o H3 de una lista. Marcadores arrastrables: también con flechas (MapLibre 6.4.0 [V]). |
| **2.5.8 Tamaño de objetivo (mínimo)** (nuevo) | AA | Mínimo 24×24 px CSS por norma; diseño a 44×44 px para todos los controles y símbolos interactivos de la lista. En el mapa, la selección se hace con un radio de tolerancia de 12 px. |
| **3.2.6 Ayuda consistente** (nuevo) | A | El botón "Ayuda" y el contacto están siempre en el mismo lugar de la cabecera. |
| **3.3.7 Entrada redundante** (nuevo) | **A** | El perfil funcional, el origen de la ruta y la comuna elegida se recuerdan en la sesión y se pre-llenan en Priorizar, Rutas y Exportar. |
| **3.3.8 Autenticación accesible (mínimo)** (nuevo) | AA | El MVP no exige cuenta. Para guardar listas o contribuir: enlace mágico por correo o passkey; sin CAPTCHA cognitivo; se permite pegar y usar el gestor de contraseñas. |
| 4.1.3 Mensajes de estado | AA | `role="status"` / `aria-live="polite"` para "9 resultados", resultados del simulador y "enlace copiado". |

**Patrones recomendados para mapas accesibles** (síntesis de las fuentes 15, 16 y de las guías leídas en la búsqueda 18):
1. **Propósito y resumen arriba del mapa**: qué muestra, patrón principal y cómo obtener los valores exactos. Es la "receta" de texto alternativo de las guías GIS estatales [L]: qué es, qué muestra, patrón clave, dónde están los datos.
2. **Lista o tabla sincronizada** como vía principal para teclado y lector de pantalla. Seleccionar en la lista actualiza el estado del mapa y viceversa.
3. **Marcadores DOM solo para conjuntos pequeños** (resultados, selección; menos de ~100 [S]). Desde MapLibre 5.9.0 tienen `role="button"` y `aria-label` configurable [V]. Las capas masivas van en el canvas con su equivalente en lista.
4. **`aria-label` del mapa en español** (configurable desde 4.4.0 [V]) y descripción con `aria-describedby` apuntando al resumen.
5. **Ventanas emergentes**: abrirlas solo por acción del usuario (MapLibre issue #7082: el foco salta al botón de cierre si se abren al cargar [L]). Es preferible un panel lateral con encabezado enfocable.
6. **Gestos cooperativos** solo en móvil cuando el mapa está embebido; su capa ya está oculta al árbol de accesibilidad (PR #2857 [V en CHANGELOG]).

**Modo de bajo estímulo** (preferencia persistente y activable desde la cabecera) [S]: mapa base en grises con pocas etiquetas, máximo 2 capas activas, sin 3D, sin animaciones ni transiciones, iconos más grandes, sin sonidos, densidad de información reducida (resumen + 3 indicadores), y respeto de `prefers-reduced-motion`, `prefers-contrast` y `forced-colors`.

**Lenguaje claro y lectura fácil.** Todas las fichas tienen una "respuesta corta" en lenguaje claro y un conmutador de lectura fácil: frases cortas, una idea por línea, cifras como "8 de cada 10", pictogramas con texto. La lectura fácil debe ser validada por personas con discapacidad intelectual, según el método de Inclusion Europe [L, contenido no revisado]. Cumple de forma voluntaria WCAG 3.1.5 (AAA).

**Pruebas previstas:** axe-core en CI; pruebas manuales con NVDA + Firefox, VoiceOver + Safari y TalkBack; navegación solo con teclado; zoom al 400 %; simulación de daltonismo; y pruebas con organizaciones de personas con discapacidad antes de la final (si el calendario lo permite).

### 10.9 Experiencia de demostración (< 3 minutos)

**Persona y lugar.** "Rosa", 74 años, usa andador. Es un **arquetipo ficticio**: no es una persona real y no se muestra ningún domicilio; solo se dice que vive en la UV 37. Su centro de salud es el **CESFAM N° 2 Doctor Eduardo Geyter, Rancagua**, un lugar real de OSM, al sur de la UV 37 [V].

**Guion por tramos:**

| Tiempo | Pantalla | Qué se dice / hace | Dato que sostiene la afirmación |
|---|---|---|---|
| 0:00–0:20 | P2 nacional | "Chile no sabe qué tan accesibles son sus calles. En este recorte del centro de Rancagua, OpenStreetMap tiene 6 datos de soleras. Voluntarios revisaron esas calles y marcaron 275 rebajes y 106 que faltan." Se muestra la bivariada nacional y se hace zoom a O'Higgins. | Mismo bbox (−70,755,−34,190,−70,730,−34,170): OSM `kerb=*` 6; Project Sidewalk 275 `CurbRamp` y 106 `NoCurbRamp` (71 validados correctos) [V] |
| 0:20–0:45 | P3 UV 37 vs UV 3 | "No inventamos puntuaciones: aquí revisamos 22 de 23 calles; allá solo 1 de 99, así que no la calificamos." Se activa la capa de cobertura. | AccessScore + coverage [V] |
| 0:45–1:20 | P7 + P6 | La ruta de Rosa al CESFAM: barreras numeradas con foto, fecha y validación. La ficha del CESFAM dice honestamente "entrada: desconocido". | Project Sidewalk a ≤ 500 m: 146 etiquetas, 28 rebajes faltantes (23 validados) [V] |
| 1:20–2:15 | **P4 (momento de impacto)** | Rol municipal: se mueve el deslizador de $0 a $X. El mapa marca uno a uno los rebajes elegidos (sin animación si hay movimiento reducido), crece el área con ruta continua y el contador sube: "personas mayores y con discapacidad (estimadas) con ruta continua al CESFAM: A → B". Se cambia a la estrategia "más obras": "con el mismo dinero, Δ personas menos". | Algoritmo del agente 11; población del agente 02; costos del agente 07 (**supuestos visibles**) |
| 2:15–2:40 | Exportar | Se descarga la lista priorizada con checklist DS 50 por rebaje: "esto es lo que una constructora puede cotizar mañana". | Reglas del agente 01 |
| 2:40–3:00 | Accesibilidad + cierre | Se activa el bajo estímulo y se muestra la misma información como tabla (y lector de pantalla, si da el tiempo). Cierre: "Funciona en cualquier comuna; donde no hay datos, te dice qué auditar primero." | — |

**Momento de mayor impacto:** el deslizador. Una decisión de presupuesto se traduce en personas concretas (agregadas) que pueden llegar a su CESFAM, y la comparación de estrategias demuestra que AccessChile **cambia la decisión**, no solo la ilustra.

**Plan B sin internet** [S]:
1. Una compilación local que no depende de la red: un archivo PMTiles del recorte de Rancagua, el mapa base y los datos de Project Sidewalk y OSM ya descargados (GeoJSON). Se sirve con un servidor estático local.
2. Escenarios del simulador precalculados (por ejemplo 6 montos), para que el deslizador "salte" entre resultados ya calculados si el optimizador falla.
3. Un video de 3 min grabado del recorrido completo, con subtítulos, y capturas en el PDF de respaldo.
4. Una hoja impresa con el antes y el después y la lista priorizada, para el jurado.
5. Una "tarjeta de cifras" con las fuentes para responder preguntas sin conexión.

**Evaluación de 3 alternativas de demo** (escala 1–10; Score = I×0,35 + C×0,25 + F×0,25 + T×0,15) [S]:

| Alternativa | Impacto | Creatividad | Funcionalidad | Impl. técnica | **Score** | Comentario |
|---|---|---|---|---|---|---|
| A. Simulador Rancagua "el presupuesto que acerca un CESFAM" (con arranque nacional de 20 s) | 9 | 8 | 8 | 7 | **8,20** | Lleva el impacto a personas; usa datos reales de calle; riesgo: depende del optimizador y de los supuestos de costo (mitigado con escenarios precalculados) |
| B. Viaje de zoom semántico país → edificio (relato territorial) | 7 | 7 | 7 | 8 | **7,15** | Vistoso y técnicamente sólido, pero termina en "mirar", no en "decidir" |
| C. Diagnóstico DS 50 de un edificio con foto + visión por computador + asistente conversacional | 7 | 8 | 6 | 7 | **7,00** | Atractivo para la CChC, pero cobertura frágil, riesgo de errores del modelo en vivo y menor escala de impacto |

Recomendación: **A**, tomando de B el arranque nacional y de C solo 10 s de "evaluación IA [estimado]" en la ficha del lugar, si está lista.

### 10.10 Alcance mínimo para construir (orden sugerido)
1. Explorador con zoom semántico nacional → comuna → UV, con tabla sincronizada y capa de cobertura.
2. Integración de Project Sidewalk (Rancagua y Santiago) + OSM + equipamientos de salud.
3. Ficha territorial y ficha de lugar con estados de dato.
4. Simulador para un objetivo (CESFAM) en Rancagua, con supuestos editables y exportación.
5. Accesibilidad: lista y resumen, teclado, foco, bajo estímulo y reducción de movimiento desde el primer día (más barato que corregirlo después).
6. Plan B offline.
Pila sugerida (para el agente de implementación; no verificada en integración): MapLibre GL JS 6.x + OpenFreeMap o PMTiles locales, deck.gl `MapboxOverlay` para H3, h3-js, y un framework con buen soporte de accesibilidad (componentes con roles ARIA estándar).

### 10.11 Capas temáticas, indicadores y análisis temporal
**Catálogo de capas** (agrupadas en el panel; máximo 2 activas en bajo estímulo) [S]:

| Grupo | Capas | Indicadores derivados | Estado de evidencia típico |
|---|---|---|---|
| Necesidad | Prevalencia (región o comuna), población 60+, población potencialmente afectada (H3) | Personas estimadas por km² y por servicio | Estimado (encuesta o modelo) |
| Servicios | CESFAM, hospitales, colegios, museos, municipios, Metro, paraderos | % de servicios con estado conocido; % accesibles (de los conocidos) | Declarado o desconocido |
| Red peatonal | Veredas, cruces, rebajes, pendientes | % de red con evidencia; % de red sin barreras críticas | Observado (PS), declarado (OSM), estimado (visión) |
| Barreras | Rebaje faltante, obstáculo, superficie, sin vereda, falta de guía podotáctil | Barreras críticas por km auditado (severidad ≥ 3) | Observado |
| Inversión | Licitaciones y proyectos (montos, año, tipo) | Inversión en accesibilidad per cápita; brecha necesidad × inversión | Oficial (ubicación a veces comunal) |
| Cobertura | Cobertura de auditoría, antigüedad de la evidencia, validaciones | % de cobertura; % de evidencia ≤ 3 años | Metadato |

**Indicadores de cabecera** (siempre con cobertura al lado):
1. **% de población (estimada) con ruta accesible continua a su CESFAM** en ≤ X min. Es el indicador estrella de la demo.
2. **Barreras críticas por km auditado.** Normalizar evita confundir "dónde se auditó" con "dónde hay barreras".
3. **% de servicios esenciales con estado de accesibilidad conocido.** Mide el conocimiento, no la accesibilidad.
4. **Inversión en accesibilidad per cápita (5 años)** frente a la necesidad: la brecha.
5. **Personas beneficiadas por millón invertido** (simulador).

**Análisis temporal:**
- Línea de tiempo con un deslizador por año (y con botones ◂ ▸ y selector de año, WCAG 2.5.7) para inversión y proyectos por comuna. Al estilo de la reproducción de Kepler.gl con histograma [V], pero **sin reproducción automática** (WCAG 2.2.2) o con pausa visible.
- Pequeños múltiplos (3–5 años lado a lado) en vez de animación para comparar periodos: más accesible y apto para imprimir.
- "Antes y después" en una calle: dos fechas de imagen (por ejemplo 2013 vs 2025 en Project Sidewalk) en una ficha con dos columnas. Nunca con una cortina deslizante como única forma de comparar (sería un arrastre sin alternativa).
- Frescura: la evidencia de más de 3 años [S] baja un nivel la confianza y se marca "antigua".

### 10.12 Asistente conversacional (complemento, no producto central)
- **Dónde aparece:** un botón "Preguntar sobre esta vista" en el panel lateral. No hay pantalla de chat de inicio.
- **Qué hace:** responde con los datos de la vista actual (territorio, capas, filtros), cita la fuente y la fecha de cada cifra, muestra la consulta o filtro que usó y ofrece "abrir en tabla". Puede redactar el informe municipal a partir del resumen por reglas.
- **Qué no hace:** no inventa atributos, no completa "desconocidos" y no da diagnósticos legales. Ante falta de datos responde "no hay evidencia" con enlace a la capa de cobertura.
- **Accesibilidad:** el historial va en una región `role="log"`, con respuestas en lenguaje claro y opción de lectura fácil; se puede usar completo con teclado.
- **Valor en la demo:** 0–10 s como mucho. El jurado debe ver que el núcleo es el análisis territorial y el simulador.

---

## 11. Preguntas que todavía deben investigarse

1. ¿Cuál es el denominador correcto de la cobertura (km de vereda, segmentos de calle OSM, manzanas)? ¿Y qué umbral de cobertura permite colorear una zona sin engañar? Hay que calibrarlo con el agente 11 y con datos de Project Sidewalk (60 % es supuesto).
2. ¿Cuál es la red peatonal real (segmentos de vereda y cruces) entre la UV 37 y el CESFAM N° 2, y qué rebajes faltantes cortan la continuidad? Las etiquetas existen (28 a ≤ 500 m); falta el grafo, que corresponde al agente 06.
3. ¿Qué umbral de supresión de población (personas por celda H3 o zona censal) usa el INE para publicar sin riesgo de identificación? (agente 02)
4. ¿Qué costo unitario de rebaje, reparación de vereda y cruce usar en el simulador, y con qué fuente? (agente 07)
5. ¿Qué artículos del DS 50 / OGUC aplican a rebajes, veredas y cruces, y en qué forma de checklist? (agente 01)
6. ¿Publican los municipios, Rancagua en particular, unidades vecinales en formato abierto, o solo las tiene Project Sidewalk?
7. ¿Qué dice exactamente el Decreto 86/2025 sobre el Área Metropolitana de O'Higgins y qué comunas incluye? (Wikipedia, no verificado)
8. Pruebas reales con NVDA, VoiceOver y TalkBack sobre un prototipo MapLibre 6.x: ¿se anuncian correctamente el `aria-label` del canvas, los marcadores DOM y las regiones vivas?
9. ¿Qué licencia tienen el icono dinámico de silla de ruedas (Accessible Icon Project) y los pictogramas de lectura fácil adecuados para Chile?
10. ¿Puede citarse o enlazarse legalmente el `pano_url` de Google en la ficha, y existen imágenes abiertas (Mapillary o KartaView) para Rancagua? (agente 08)
11. ¿Hay organizaciones de personas con discapacidad en Rancagua que validen la demo y la lectura fácil antes de la final?

---

## Notas para otros agentes

- **06 (calles), 08 (visión), 10 (APIs):** Project Sidewalk tiene instancias **públicas en Santiago y Rancagua** con API v3 y licencia CC0 (`/v3/api/overallStats`, `/labelTypes`, `/rawLabels`, `/accessScoreRegions`, `/accessScoreStreets`, `/accessScoreIntersections`, `/streetGrade`). Son datos de oro para la escala calle y para entrenar o validar modelos de visión. Incluyen validaciones de tipo `AI`. Muestra saneada en `scratch/12/ps_rancagua_rawlabels_sanitized.geojson`.
- **Todos:** el 2026-12-05 ~20:30 las réplicas Overpass `private.coffee` y `kumi.systems` devolvieron `runtime error: open64 … osm3s_osm_base` y `/api/status` → 500. La API de OSM 0.6 con bbox pequeño funcionó.
- **06:** en el recorte de Rancagua (−70,755,−34,190,−70,730,−34,170) OSM tiene solo 6 `kerb=*` y 11 `footway=sidewalk`; Project Sidewalk tiene 275 rebajes y 106 rebajes faltantes en el mismo bbox. OSM no sirve como fuente única de rebajes. `accessScoreStreets` trae campos de pendiente basados en DEM (`gedtm30`), vacíos en Rancagua.
- **04:** el CESFAM N° 2 Doctor Eduardo Geyter (OSM way 1188995269) no tiene etiqueta `wheelchair`. Es candidato para la ficha de edificio de la demo.
- **02:** los extractos INE verifican el CUT 06101 de Rancagua, la conurbación Rancagua–Machalí–Gultro–Los Lirios y el AFU Rancagua–Machalí de 8 comunas (416.574 hab.). Útil para la doble jerarquía de navegación.
- **01:** el Decreto 1/2015 SEGPRES, art. 5, exige estándares W3C sin fijar versión. WCAG 2.2: 3.3.7 es nivel A.
- **11:** el simulador necesita, por intervención: costo, segmento afectado y "personas que destraba" hacia un destino. La UI comparará las estrategias "más personas" y "más obras" con el mismo presupuesto, así que conviene que el optimizador devuelva ambas.
