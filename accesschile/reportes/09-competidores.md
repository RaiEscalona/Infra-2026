# 09 — Competidores y oportunidades de mercado

Agente 09 · Investigación: 2026-12-05 · Versión 1.0
Archivos auxiliares: `research/scratch/09/` (log de pruebas `log.md`, CSV de Project Sidewalk, respuestas de API, bases de la Hack 2026 en Markdown, script de puntajes).

---

## 1. Resumen ejecutivo

1. **Lo que hace AccessChile ya existe por partes, pero nadie lo junta de punta a punta en Chile.** Hay mapas colaborativos de lugares (Wheelmap, AccessNow, Jaccede, AXS, Google Maps), navegación inclusiva (Lazarillo, AccessMap, Route4U), auditoría de veredas con IA o sensores para municipios (Project Sidewalk, Cyvl, DeepWalk, Ecopia, Citylogix/StreetScan, Briometrix, BlueDAG), auditoría y gestión de edificios con puntaje (BAU Accesibilidad con AURA) e índices territoriales de bienestar o calidad urbana (MBHT, SIEDU, ICVU, BIP Data). No encontré ningún producto, en Chile ni fuera, que **cruce la demografía de la discapacidad con la normativa DS 50, la red peatonal, los edificios y la inversión pública para recomendar dónde invertir con un presupuesto dado**. Esa combinación es nuestro espacio diferencial. Ojo: cada pieza por separado sí tiene competencia.
2. **Competidor directo en Chile (escala calle y cruce): Project Sidewalk + Asociación Ciudad Fácil.** Ya operan en **Santiago y Rancagua**, con datos abiertos (CC0), una API pública y un puntaje propio (AccessScore) por barrio, calle y cruce que incluye la cobertura. Lo verifiqué: Santiago tiene 950 etiquetas en 3 barrios y Rancagua 2.018 en 6 unidades vecinales. Ciudad Fácil declara que sus clientes objetivo son los municipios. **Si AccessChile propone "otro mapa colaborativo de veredas", compite con ellos y pierde.** Hay que consumir sus datos y aliarse.
3. **Competidor directo en Chile (escala edificio): BAU Accesibilidad con AURA**, que ofrece un puntaje de 0 a 100, un gemelo digital 3D de edificios construidos, priorización de brechas y un plan por etapas. También tramita expedientes DS 50 firmados por arquitecto y es entidad autorizada para la certificación AIS. Se suman la **Corporación Ciudad Accesible**, una consultora con una cartera muy amplia de clientes (bancos, retail, municipios, Mutual CChC), y Lazarillo en navegación interior.
4. **La CChC ya mide la calidad de las veredas con imágenes a nivel de calle.** El informe *IDS 2026-2035* evaluó 30.022 tramos de aceras en 21 ciudades con modelos de percepción. Concluye que el 40% está en condición crítica y estima US$3.915 MM para recuperarlas (US$1.626 MM si se parte por los entornos prioritarios). Esto alinea mucho nuestro pitch: AccessChile puede presentarse como la **capa de accesibilidad funcional y de personas beneficiadas** que le falta al IDS, que mide calidad *percibida*.
5. **Alerta para el orquestador.** La hackathon CChC vigente que encontré es la **Hack CChC 2026** (18-20 de diciembre de 2026, postulaciones hasta el **6 de diciembre a las 23:59**). Tiene **tres tracks de agentes de IA para empresas socias** y una rúbrica distinta a la del briefing: preselección con Pertinencia 25%, Avance construido 30%, Decisiones técnicas 25% y Valor de uso 20%; final con Demo 30%, Pertinencia e impacto 25%, Técnica 25% y Claridad 20%. Las bases piden "un agente que hace parte de un trabajo real de la industria, no un chatbot". Si esta es la hackathon objetivo, el concepto de plataforma territorial pública tiene un **riesgo de pertinencia** y hay que encuadrarlo como agente: por ejemplo, un agente de cumplimiento DS 50 en el Track 1 o un agente de inversión y licitaciones en los Tracks 1 y 3, con la plataforma territorial como capa de datos. No pude confirmar que sea la misma hackathon del briefing.

---

## 2. Hallazgos principales

### 2.1 Mapa competitivo por segmento

| Segmento | Quién ya lo hace | ¿Cubre Chile? | Lo que NO hacen (nuestra brecha) |
|---|---|---|---|
| Mapas colaborativos de lugares accesibles | Wheelmap/accessibility.cloud, AccessNow, Jaccede, AXS Map, Google Maps (Accessible Places), Mapcesible | Wheelmap vía OSM (6.090 objetos con `wheelchair` en Chile); Google, global; los demás, marginal o sin verificar | No priorizan inversión, no miden normativa, solo cubren lugares (POI) y casi siempre solo la silla de ruedas |
| Navegación inclusiva | Lazarillo (Chile), AccessMap/OpenSidewalks (Seattle/WA), Route4U (Hungría), Google (rutas de transporte accesibles) | Lazarillo: Metro (13 estaciones), sedes Santiago 2023, licitaciones municipales | Son B2C o de wayfinding; no hacen diagnóstico territorial ni de cartera |
| Auditoría de veredas por crowdsourcing + IA | **Project Sidewalk** (UW/UIC) + **Ciudad Fácil** | **Sí: Santiago y Rancagua** | Cobertura muy baja (26,7% y 35,3% del área objetivo), sin demografía ni presupuesto ni edificios |
| Inventario de veredas con sensores/IA para municipios (planes de transición ADA) | Cyvl, DeepWalk, Ecopia, Citylogix (ex StreetScan), Briometrix, Esri Sidewalk Management, BlueDAG, Pathfinder, Kimley-Horn KADA | No encontré despliegues en Chile (no verificado a fondo) | Atados al marco ADA de EE. UU. y vendidos por contrato de levantamiento; no cruzan demografía de discapacidad ni normativa chilena |
| Auditoría/certificación de edificios | **BAU (AURA, AIS)**, **Ciudad Accesible**, AccessNow Verified, Wheel the World (turismo), SENADIS Sello Chile Inclusivo | Sí (BAU, Ciudad Accesible, SENADIS) | Trabajan edificio a edificio, por consultoría; no tienen escala territorial ni vínculo con la red peatonal y la demografía |
| Índices territoriales y visores de inversión | MBHT (SUBDERE + CIT UAI), SIEDU (CNDT/INE/MINVU), ICVU (CChC + UC), Estudio de Caracterización CChC, IDS 2026 CChC, BIP Data (MDSF), GEO-CGR (Contraloría), Observatorio del Gasto Fiscal, IDE SUBDERE | Sí, nacionales | **Ninguno tiene una dimensión de accesibilidad universal o discapacidad.** MBHT llama "accesibilidad" a la cercanía a equipamientos, no a la accesibilidad universal |
| Gemelos digitales municipales | Renca Ciudad (3D), Sierra Gorda (Minverso), Ñuñoa (anuncio), Cerolabs UC (Adaptive Cities) | Sí, incipientes | No modelan barreras ni personas con discapacidad |

### 2.2 Hallazgos clave verificados

- **Project Sidewalk en Chile**. Verificado por API el 2026-12-05. Datos CC0, según la documentación oficial de la API.
  - Santiago: 950 etiquetas (CurbRamp 309, SurfaceProblem 204, Obstacle 129, Crosswalk 128, Signal 116, NoCurbRamp 47, NoSidewalk 17). Barrios Dieciocho, Cívico y Bellas Artes. 15 usuarios distintos. Etiquetado entre el 22-10-2025 y el 17-09-2026. 764 etiquetas tienen validación por IA. Imágenes de 2012 a 2025, mayoritariamente de 2024-2025.
  - Rancagua: 2.018 etiquetas, 14 usuarios, 6 unidades vecinales; 1.766 con validación por IA.
  - La portada muestra cifras algo mayores (1.083 y 2.100) que las descargadas por API (950 y 2.018), posiblemente por filtrado de cuentas eliminadas. Esto es una inferencia.
  - AccessScore por barrio en Santiago: Dieciocho 0,567 (cobertura 29%), Cívico 0,551 (17%) y Bellas Artes 0,541 (44%).
  - Etiquetas más frecuentes: "missing tactile warning" (81 en Santiago y 282 en Rancagua), "utility panel", "narrow", "bumpy" y "pole". Esto tiene valor para la discapacidad visual, no solo para la silla.
- **Ciudad Fácil** (asociación chilena). Retomó su actividad en 2023-2025. Se alió con Project Sidewalk entre abril y mayo de 2025, pasó por el programa Prototypes UAI y Hub Santiago, y hizo una mapatón en diciembre de 2025. Sus clientes objetivo declarados son los municipios y las personas con movilidad reducida. En 2017 ya había presentado una "Plataforma de diagnóstico" con apoyo de SENADIS.
- **BAU Accesibilidad** (Boudeguer Accesibilidad Universal SpA). AURA cubre Construido, Expediente, Web (WCAG 2.2 AA) y Gestión con un "Puntaje AURA 0-100, plan de acción, prioridades y responsables" y un "gemelo digital: cada barrera marcada en un recorrido 3D". Es entidad autorizada AIS (certificación de 1 a 5 estrellas) desde 2022. Ganó la licitación de la Universidad de La Frontera por un diagnóstico de CLP 12.605.042 (todolicitaciones.cl).
- **Corporación Ciudad Accesible**. Clientes publicados: BCI (34 proyectos), BBVA, Banco Falabella, UC, UAH, U. de Chile, UPLA, municipalidades de Vitacura, Providencia y Las Condes, Mall Vivo, Parque Arauco, Tottus, Merval (20 estaciones), UC Christus, **Mutual de Seguridad CChC**, AChS, inmobiliarias (expedientes DS 50), BHP y CMPC, entre otros. Publica la "OGUC Ilustrada" y un libro de 308 páginas (2023).
- **Lazarillo** (Lazarillo Tec SpA, origen chileno). Ofrece una app gratuita y planes B2B de mapas interiores y exteriores con beacons, LiDAR y 5G. Declara "más de 250.000 usuarios" en el mundo. Metro de Santiago lo implementó en 13 estaciones (2023). En Mercado Público tiene 5 licitaciones adjudicadas entre CLP 2,4 M y 9,6 M (Municipalidad de Valdivia, Municipalidad de Santiago, Subsecretaría del Patrimonio, U. de Atacama).
- **Wheel the World** (fundadores chilenos, sede en EE. UU.). Cerró una Serie A de US$11 M (con US$3,5 M de capital nuevo) en febrero de 2026. Su modelo es B2B con DMO ("Accessibility Verified"); toma más de 200 datos por propiedad y cubre más de 200 destinos y 8.000 servicios. El 90% de su operación está en EE. UU. **No compite en infraestructura urbana**, pero valida que existe un mercado para datos verificados de accesibilidad.
- **Mercado estadounidense de planes de transición ADA** (referencia de modelo de negocio):
  - Cyvl inventaría veredas y rebajes desde el mismo recorrido del pavimento y tiene consultas en lenguaje natural. Casa Grande estima un ahorro de US$20-30 mil en un estudio ADA; Buffalo pagó unos US$400 mil, mayormente con fondos federales.
  - DeepWalk usa el LiDAR del iPhone, 58 campos por inspección, 8.000 millas inspeccionadas e integración con ArcGIS.
  - Ecopia extrae veredas y cruces desde imágenes aéreas para más de 100 MPO; su contrato con Santa Fe fue de US$46.960 por 4 años.
  - Citylogix (ex StreetScan, renombrada en 2025) declara más de 450 gobiernos clientes y más de 67 mil rampas evaluadas, según un perfil de terceros.
  - Esri lanzó la solución Sidewalk Management en julio de 2025.
  - BlueDAG y Pathfinder ofrecen el "Living Transition Plan" en SaaS.
  - **Ninguno trabaja con normativa chilena.** No verifiqué si alguno tiene presencia en Chile.
- **Wheelmap/OSM en Chile**. Taginfo Geofabrik, datos al 30-11-2026: 6.090 objetos con `wheelchair=*` (yes 3.948, no 1.327, limited 698, designated 116), frente a 103.086 objetos `amenity`. Además, `tactile_paving` aparece en 2.266 objetos, `kerb` en 4.979 y `sidewalk` en 30.832 vías. La cobertura es muy baja, y la ausencia de la etiqueta no significa inaccesibilidad.
- **CChC IDS 2026-2035** (mayo de 2026). Por primera vez trae un capítulo "Ciudad": US$58.901 MM a 10 años, 73% con financiamiento público. Para aceras: 30.022 tramos evaluados con imágenes a nivel de calle y modelos de percepción. Las ciudades del norte superan el 75% de aceras en el peor 40% del país; en el Gran Santiago, Pedro Aguirre Cerda, Lo Prado y La Pintana tienen más del 55%.
- **Hack CChC 2026**: agentes de IA, 3 tracks, rúbrica oficial y premios (Web Summit Rio 2027, CLP 3 M y CLP 2 M). La hackathon anterior, "Seguridad sin Papeleo" (diciembre de 2025), la ganó Build&Serve, una plataforma con asistente de IA que funciona sin conexión y se está pilotando en una obra de EBCO.

### 2.3 Juicio crítico: ¿alguien ya hace lo que proponemos?

- **"Detectar barreras en calles y cruces"**: **sí**, Project Sidewalk en Santiago y Rancagua, abierto y con puntaje. No debemos reinventarlo.
- **"Puntaje de accesibilidad de un edificio y plan priorizado"**: **sí**, BAU AURA y, de forma más tradicional, Ciudad Accesible. No debemos competir con auditorías presenciales; debemos integrarlas como fuente de "accesibilidad observada".
- **"Optimizar el presupuesto de veredas con datos de condición"**: **sí en EE. UU.** (Cyvl, Citylogix con Streetlogix, que optimiza presupuestos de capital). **No en Chile**, y en ningún caso con población con discapacidad como función objetivo.
- **"Unir demografía de discapacidad + DS 50 + red peatonal + edificios + inversión pública y recomendar intervenciones con población beneficiada"**: **no encontré a nadie.** Este es el núcleo defendible.
- **"Gemelo digital urbano"**: hay iniciativas chilenas incipientes (Renca, Sierra Gorda, Ñuñoa, Cerolabs UC), pero ninguna con foco en accesibilidad. El término está muy usado; conviene no basar el pitch en él.

---

## 3. Fuentes verificadas

| # | Fuente | Organismo / dueño | URL exacta | Clasif. | Fecha consulta |
|---|---|---|---|---|---|
| 1 | Project Sidewalk Santiago, portada y API rawLabels CSV | U. Washington / UIC (Makeability Lab) | https://sidewalk-santiago.cs.washington.edu/v3/api/rawLabels?filetype=csv | C | 2026-12-05 |
| 2 | Project Sidewalk Rancagua, API rawLabels CSV | U. Washington / UIC | https://sidewalk-rancagua.cs.washington.edu/v3/api/rawLabels?filetype=csv | C | 2026-12-05 |
| 3 | Project Sidewalk, lista de ciudades | U. Washington | https://sidewalk-santiago.cs.washington.edu/v3/api/cities | C | 2026-12-05 |
| 4 | Project Sidewalk AccessScore (regiones y configuración) | U. Washington | https://sidewalk-santiago.cs.washington.edu/v3/api/accessScoreRegions | D | 2026-12-05 |
| 5 | Licencia de datos Project Sidewalk (CC0) | U. Washington | https://sidewalk-dc.cs.washington.edu/api | C | 2026-12-05 (vía búsqueda) |
| 6 | Ciudad Fácil, Prototipo Veredas 2025 | Asociación Ciudad Fácil | https://ciudadfacil.cl/2025/12/16/prototipo-veredas-ciudad-facil-nuestra-actividad-en-2025/ | C | 2026-12-05 |
| 7 | Lazarillo, sitio | Lazarillo Tec SpA | https://lazarillo.app/ | E (declarativo) | 2026-12-05 |
| 8 | Lazarillo en Metro de Santiago | Metro de Santiago | https://www.metro.cl/noticias/lazarillo-la-aplicacion-que-ayuda-a-las-personas-ciegas-se-expande-en-la-red-de-metro-y-alcanza-las-13-estaciones | B | 2026-12-05 (vía búsqueda) |
| 9 | Lazarillo como proveedor del Estado (5 licitaciones) | todolicitaciones.cl (agregador de Mercado Público) | https://www.todolicitaciones.cl/proveedor/765815088/lazarillo-tec-spa | B (secundaria) | 2026-12-05 |
| 10 | BAU Accesibilidad, AURA y servicios | BAU / Boudeguer Accesibilidad Universal SpA | https://bauaccesibilidad.cl/pages/aura | E (403 a webfetch; texto vía Croma web_search) | 2026-12-05 |
| 11 | Licitación UFRO, diagnóstico de accesibilidad (CLP 12,6 M) | U. de La Frontera / todolicitaciones | https://www.todolicitaciones.cl/licitacion/5586-111-LE26/br-servicios-de-consultoria-para-diagnostico-de-accesibilidad-universal-para-la-universidad-de-la-frontera | B | 2026-12-05 |
| 12 | Ciudad Accesible, clientes y proyectos | Corporación Ciudad Accesible | https://www.ciudadaccesible.cl/clientes-y-proyectos/ | E (declarativo) | 2026-12-05 |
| 13 | AccessNow, sitio y Verified | AccessNow Inc. (Canadá) | https://accessnow.com/ y https://accessnow.com/blog/what-is-accessnow-verified/ | E | 2026-12-05 |
| 14 | accessibility.cloud y Wheelmap | Sozialhelden e.V. | https://www.sozialhelden.de/project/accessibility-cloud | E | 2026-12-05 |
| 15 | Taginfo Chile, `wheelchair` y otras claves | Geofabrik / OSM | https://taginfo.geofabrik.de/south-america:chile/api/4/key/values?key=wheelchair | C | 2026-12-05 |
| 16 | AccessMap | TCAT, U. Washington | https://www.accessmap.app/ | C | 2026-12-05 |
| 17 | OpenSidewalks / TDEI | TCAT, U. Washington | https://tdei.cs.washington.edu/opensidewalks/ | C | 2026-12-05 (vía búsqueda) |
| 18 | Wheel the World, Serie A | Wheel the World | https://blog.wheeltheworld.com/wheel-the-world-series-a-accessible-travel/ | E | 2026-12-05 (vía búsqueda) |
| 19 | Mapcesible | Fundación Telefónica (España) | https://www.fundaciontelefonica.com/mapcesible/ | E | 2026-12-05 |
| 20 | Jaccede | Asociación Jaccede (Francia) | https://www.jaccede.com/ | E | 2026-12-05 |
| 21 | AXS Map | AXS Lab (EE. UU.) | https://www.axsmap.com/ | E | 2026-12-05 |
| 22 | Route4U | Route4U Kft. (Hungría) | https://route4u.org/maps/ | E | 2026-12-05 |
| 23 | Briometrix, Wheelchair Pilots | Briometrix (Australia) | https://briometrix.com/wheelchair-pilot/ | E | 2026-12-05 |
| 24 | DeepWalk | DeepWalk Research Inc. | https://www.deepwalk.com/ | E | 2026-12-05 |
| 25 | Cyvl, Sidewalks & Ramps y caso Casa Grande | Cyvl | https://cyvl.com/solutions/sidewalks-and-ramps/ | E | 2026-12-05 (vía búsqueda) |
| 26 | Buffalo–Cyvl (~US$400 mil) | GovTech / Buffalo News | https://www.govtech.com/civic/buffalo-n-y-will-digitally-map-streets-to-guide-repairs | E | 2026-12-05 (vía búsqueda) |
| 27 | Ecopia, contrato con Santa Fe (US$46.960 / 4 años) | City of Santa Fe | https://santafenm.gov/media/sunshine_contracts/25-0044_Ecopia_Tech_Corporation.pdf | B | 2026-12-05 (vía búsqueda) |
| 28 | StreetScan renombrada Citylogix | LinkedIn / Dealroom | https://app.dealroom.co/companies/streetscan | E | 2026-12-05 (vía búsqueda) |
| 29 | Esri Sidewalk Management | Esri | https://www.esri.com/arcgis-blog/products/arcgis-solutions/local-government/sidewalk-management-solution-released | E | 2026-12-05 (vía búsqueda) |
| 30 | BlueDAG, software Title II | BlueDAG | https://www.bluedag.com/software.html | E | 2026-12-05 |
| 31 | Google Maps Accessible Places (global desde 2022) | Google | https://blog.google/products-and-platforms/products/maps/new-maps-updates-to-help-you-make-the-most-of-the-holidays/ | E | 2026-12-05 (vía búsqueda) |
| 32 | MBHT, plataforma | SUBDERE + CIT UAI | https://plataformabht.subdere.gov.cl/ | B | 2026-12-05 |
| 33 | SIEDU | CNDT / INE / MINVU | https://cndt.cl/indicadores/otros-sistemas/ | B | 2026-12-05 |
| 34 | ICVU 2025 | CChC + UC | https://estudiosurbanos.uc.cl/wp-content/uploads/2026/04/20260423-ICVU-2015_2025-1.pdf | B | 2026-12-05 (vía búsqueda) |
| 35 | Estudio de Caracterización Territorial CChC | CChC (+ CIT UAI, OCUC) | https://estudiocaracterizacioncchc.cl/ | E (000 desde esta máquina) | 2026-12-05 |
| 36 | IDS 2026-2035, informe completo | CChC | https://cmsids2026.cchc.cl/uploads/informe_completo_45207692f3.pdf | B | 2026-12-05 (PDF descargado; texto vía Croma) |
| 37 | IDS 2026, aceras (prensa) | Emol / El Diario Inmobiliario | https://www.emol.com/noticias/Nacional/2026/06/29/1204033/deficit-ciudades-aceras-espacios-publicos.html | E (secundaria) | 2026-12-05 |
| 38 | BIP Data / CKAN BIP | MDSF | https://bid-ckan.ministeriodesarrollosocial.gob.cl/dataset/registro-de-proyectos-de-inversion | A | 2026-12-05 (vía búsqueda) |
| 39 | GEO-CGR | Contraloría | https://www.contraloria.cl/geocgr (404 desde esta máquina) | E | 2026-12-05 |
| 40 | Observatorio del Gasto Fiscal | USACH + Fundación Contexto Ciudadano | https://www.observatoriofiscal.cl/ (000 desde esta máquina) | E | 2026-12-05 |
| 41 | Observatorio Público, inversión municipal (SINIM) | observatoriopublico.cl | https://observatoriopublico.cl/indicador/sinim_pct_inversion/ | C | 2026-12-05 (vía búsqueda) |
| 42 | Observatorio de Ciudades UC, Centro de Datos | OCUC | https://ideocuc-ocuc.hub.arcgis.com/ | B | 2026-12-05 |
| 43 | SENADIS, Sello Chile Inclusivo | SENADIS | https://sellochileinclusivo.senadis.cl/sello/sello.html | B | 2026-12-05 (vía búsqueda) |
| 44 | SENADIS, Programa de Accesibilidad de Instituciones Públicas (catastro de 821 edificios) | SENADIS | https://www.senadis.gob.cl/descarga/i/4583 | B | 2026-12-05 (vía búsqueda) |
| 45 | SENADIS, Concurso "Ideas para un Chile Accesible" 2026 | SENADIS | https://www.senadis.gob.cl/pag/817/2135/concurso_ideas_para_un_chile_accesible | B | 2026-12-05 |
| 46 | SENADIS, IMDIS / EDLI | SENADIS | https://www.senadis.gob.cl/pag/425/1700/indice_de_inclusion_municipal_en_discapacidad_imdis | B | 2026-12-05 |
| 47 | III ENDISC 2022 (cifras nacionales) | SENADIS / MDSF | https://www.senadis.gob.cl/sala_prensa/d/noticias/9147/ | A | 2026-12-05 (vía búsqueda) |
| 48 | Hack CChC 2026, convocatoria | CChC / CommunityOS | https://innovacion.cchc.cl/hack2026cchc | A (para reglas del concurso) | 2026-12-05 |
| 49 | Hack CChC 2026, bases v3 (PDF, 21 p.) | CChC | https://cdn.prod.website-files.com/66e838bf0c96df9e55a46891/6b11cefc580f32b055d690fa_v2%20Bases%20Generales%20Hack%20CChC%202026.pdf | A | 2026-12-05 |
| 50 | Hackathon "Seguridad sin Papeleo", ganador | CChC | https://cchc.cl/noticias/cchc-premia-a-equipo-de-desarrolladores-en-final-de-hackathon-seguridad-sin-papeleo- | B | 2026-12-05 |
| 51 | Memoria CChC 2025/26 (hoja de ruta, 8 ejes) | CChC | https://contenido-api.cchc.cl/api/portal/files/documents/transparencia/informacion-consolidada/memoria-CChC-2025-2026.pdf | B | 2026-12-05 (vía búsqueda) |
| 52 | Premio Aporte Urbano 2025 | CChC | https://cchc.cl/noticias/premio-aporte-urbano-distingue-7-nuevos-proyectos-ganadores-en-su-11%C2%AA-edicion-destacados-como-referentes-en-diseno-urbano | B | 2026-12-05 |
| 53 | Retos Construir Innovando | CChC | https://innovacion.cchc.cl/retos | B | 2026-12-05 |
| 54 | Renca Ciudad (plataforma 3D) | Corporación Ciudades / Municipalidad de Renca | https://corporacionciudades.cl/renca-ciudad-plataforma-3d-vision-urbana-2050/ | E | 2026-12-05 |
| 55 | MINVU, Guía de Inspección Técnica AU 2025 | MINVU | https://www.minvu.gob.cl/wp-content/uploads/2025/08/GUIA-INSPECCION-TECNICA-PROYECTOS-ACCESIBILIDAD-UNIVERSA-2025.pdf | B | 2026-12-05 (vía búsqueda) |
| 56 | Teletón, Memoria 2025 | Teletón | https://memoria2025.teleton.cl/Memoria-Anual-Teleton-2025.pdf | B | 2026-12-05 (vía búsqueda) |

"Vía búsqueda" significa que leí el contenido en extractos de buscador (Croma o el buscador nativo) y no descargué la página completa. Esas cifras deben tratarse como de fuente secundaria hasta que se revisen.

---

## 4. Datos efectivamente disponibles — tabla comparativa de competidores

Leyenda: **Verif.** = verificado por mí en esta sesión (H: HTTP 200; A: probé su API o descargué datos; L: solo leí su sitio o prensa). Estado: Activa / Incierta / Abandonada.

| Plataforma | Qué hace / funciones | Cobertura en Chile | Modelo de datos | Clientes y modelo de negocio (precio si es público) | Limitaciones | Estado | URL | Verif. |
|---|---|---|---|---|---|---|---|---|
| **Project Sidewalk** | Etiquetado remoto de veredas en Street View (rebajes, obstáculos, superficie, cruces, semáforos, sin vereda); validación humana + IA; AccessScore por barrio, calle y cruce; Reports (beta); RouteBuilder; API v3 (CSV/GeoJSON/GeoPackage) | **Santiago** (3 barrios, 950 etiquetas, 26,7% del área objetivo) y **Rancagua** (6 UV, 2.018 etiquetas, 35,3%) | Colaborativo + IA; datos **CC0** | Académico (NSF, Google, Sloan); despliegue con socios locales; sin precio | Cobertura chilena mínima; depende de la vigencia de Google Street View; sin edificios ni demografía | Activa (v11.22.0, 4-12-2026) | https://projectsidewalk.org | A |
| **Ciudad Fácil** | Antes app colaborativa; hoy socio local de Project Sidewalk; mapatones | Santiago, Rancagua | Colaborativo | Apunta a municipios (sin precio) | Organización pequeña; prototipo | Activa (reactivada 2023-2025) | https://ciudadfacil.cl | H/L |
| **Lazarillo** | Navegación con voz para personas ciegas; mapas interiores y exteriores B2B (beacons, LiDAR, 5G); MapVX | Metro (13 estaciones), sedes Santiago 2023, Valdivia, Municipalidad de Santiago, Palacio Pereira, U. de Atacama | Oficial del cliente + levantamiento propio | B2B/B2G; en Mercado Público CLP 2,4-9,6 M por contrato | Wayfinding, no diagnóstico ni inversión | Activa | https://lazarillo.app | H/L |
| **BAU Accesibilidad (AURA)** | Expedientes DS 50/DS 30 firmados, auditorías, peritajes, señalética; AURA con puntaje 0-100, gemelo digital 3D y plan por etapas; certificación AIS | Nacional (consultora chilena) | Levantamiento profesional + escaneo 3D | Consultoría por propuesta; UFRO CLP 12,6 M | Edificio a edificio; sin escala territorial | Activa | https://bauaccesibilidad.cl | L (sitio con 403) |
| **Corporación Ciudad Accesible** | Diagnósticos, expedientes, capacitación, manuales, OGUC Ilustrada | Nacional | Levantamiento profesional | Consultoría (bancos, retail, municipios, Mutual CChC, mineras) | Sin plataforma de datos | Activa | https://www.ciudadaccesible.cl | H/L |
| **Wheelmap / accessibility.cloud** | Mapa de lugares con semáforo de acceso en silla; API A11yJSON; más de 2,3 M de lugares en el mundo | Vía OSM: **6.090** objetos con `wheelchair` en Chile | Colaborativo (OSM) + 136 fuentes | ONG; API gratuita no comercial, comercial "conversemos" | Solo lugares; casi solo silla de ruedas; Wheelmap devuelve 403 a scripts | Activa | https://wheelmap.org | A (OSM) / L |
| **AccessNow** | App de reseñas de accesibilidad; Verified (evaluación por mappers con discapacidad); MapMissions | No verificado (map.accessnow.com no respondió) | Colaborativo + verificación pagada | B2B/DMO; Niagara financió US$25 mil para negocios | Sin normativa ni infraestructura urbana | Activa | https://accessnow.com | H/L |
| **Google Maps (Accessible Places, rutas en silla)** | Atributos de entrada, baño, estacionamiento y asientos accesibles; rutas de transporte "wheelchair accessible" | Global desde 2022 | Comercios + colaborativo | Gratuito (datos cerrados) | Datos no descargables; sin veredas | Activa | https://maps.google.com | L |
| **AccessMap / OpenSidewalks / TDEI** | Ruteo peatonal con preferencias de pendiente y bordillos; esquema OSW; TDEI con más de 5.600 datasets y unas 400 mil millas de veredas (ene-2026) | No (EE. UU., Washington) | Abierto; OSM + oficial | Académico (USDOT ITS4US) | Fuera de Chile; requiere datos de red peatonal | Activa | https://www.accessmap.app | H/L |
| **Wheel the World** | Reservas de viajes accesibles; Accessibility Verified (más de 200 datos por sitio) | Marca chilena; 90% de la operación en EE. UU. | Levantamiento propio + IA y LiDAR (piloto) | B2B con DMO; Serie A US$11 M (2026) | Solo turismo | Activa | https://wheeltheworld.com | L (sitio con 403) |
| **Mapcesible** | Mapa colaborativo español; más de 40 mil puntos y 17 datasets oficiales | No (solo España) | Colaborativo + abierto | Fundación Telefónica | Su dominio propio redirige a "voluntariado" | Incierta | https://www.fundaciontelefonica.com/mapcesible/ | H/L |
| **Jaccede** | Guía colaborativa de lugares (Francia), más de 100 mil lugares | No | Colaborativo | Asociación | Solo lugares | Activa (conexión intermitente) | https://www.jaccede.com | H/L |
| **AXS Map** | Reseñas de accesibilidad (1-5) sobre la API de Google | No | Colaborativo | Sin fines de lucro | Muy baja tracción (más de 50 descargas en Google Play) | Activa (actualización dic-2025) | https://www.axsmap.com | H/L |
| **Route4U** | Ruteo para silla y coche; sensores del smartphone; "Smart Accessibility Plan" para ciudades | No (Hungría) | Colaborativo + sensores | Ciudades europeas | Fuera de Chile | Incierta (www no responde; /maps sí) | https://route4u.org/maps/ | H/L |
| **Briometrix** | "Wheelchair pilots" con sensores en la silla (rugosidad, pendiente) | No (Australia) | Sensores + experiencia vivida | Consejos municipales australianos | Fuera de Chile | Activa | https://briometrix.com | H/L |
| **DeepWalk** | LiDAR del iPhone para auditar veredas y rebajes ADA; órdenes de trabajo; ArcGIS | No | Sensores + IA | Municipios y consultoras en EE. UU. (precio no público) | Marco ADA | Activa | https://www.deepwalk.com | H/L |
| **Cyvl** | LiDAR vehicular; pavimento + veredas + rebajes; consultas en lenguaje natural | No | Sensores + IA | Más de 100 municipios (2023); Buffalo ~US$400 mil | Marco ADA; caro | Activa | https://cyvl.com | H/L |
| **Ecopia** | Extracción por IA de veredas, cruces y franjas desde ortofotos | No verificado en Chile | IA sobre imágenes aéreas | MPO en EE. UU.; Santa Fe US$46.960 / 4 años | No mide accesibilidad funcional | Activa | https://www.ecopiatech.com | H/L |
| **Citylogix (ex StreetScan)** | Gemelo digital vial; condición de pavimento, veredas y rampas ADA; Streetlogix con optimización presupuestaria | No | Sensores + IA | Más de 450 gobiernos (perfil de terceros) | Marco norteamericano | Activa (renombrada en 2025) | https://citylogix.com | H/L |
| **Esri ArcGIS Sidewalk Management** | Plantilla de inventario e inspección de veredas y rebajes | Usuarios de Esri en Chile (no verificado) | Oficial del cliente | Licencia ArcGIS | Herramienta, no datos | Activa (jul-2025) | https://www.esri.com | L |
| **BlueDAG / Pathfinder / Kimley-Horn KADA** | Software de autoevaluación y plan de transición ADA "vivo"; preinspección virtual con imágenes de calle | No | Inspección profesional | SaaS + servicios | Marco ADA | Activa | https://www.bluedag.com | H/L |
| **SENADIS: Sello Chile Inclusivo / catastro de accesibilidad** | Reconocimiento estatal; catastro 2016 de 821 edificios públicos con % de cumplimiento DS 50 | Nacional | Oficial (autodeclaración + evaluación) | Gratuito | Catastro antiguo; no se encontró visor público | Activa (sello) / catastro sin actualización verificada | https://sellochileinclusivo.senadis.cl | L |
| **MBHT** (SUBDERE + CIT UAI) | 18 indicadores en 4 dimensiones, por manzana y entidad rural; descarga de datos | Nacional (345 comunas) | Oficial + modelado | Público | "Accesibilidad" = cercanía a equipamientos, no accesibilidad universal | Activa | https://plataformabht.subdere.gov.cl | H |
| **SIEDU** | 93 indicadores de calidad de vida urbana en 117 comunas | Nacional (ciudades de 50 mil habitantes o más) | Oficial | Público | Sin indicadores de accesibilidad universal (no verificado indicador por indicador) | Activa (siedu.ine.cl no respondió) | https://cndt.cl/indicadores/otros-sistemas/ | L |
| **ICVU** (CChC + UC) | Índice comunal anual, 15 años | 99 comunas | Oficial + modelado | Público | Escala comunal | Activa | https://estudiosurbanos.uc.cl | L |
| **IDS 2026-2035** (CChC) | Brechas de infraestructura; aceras por imágenes a nivel de calle (30.022 tramos) | 21 ciudades | Modelos de percepción calibrados con encuestas | Estudio gremial | Calidad percibida, no accesibilidad ni DS 50 | Publicado mayo 2026 | https://cchc.cl/ids2026/ | A (PDF descargado) |
| **BIP Data** (MDSF) | Visualización y CSV de iniciativas de inversión 2009-2027 | Nacional | Oficial | Público | No etiqueta accesibilidad | Activa (CKAN actualizado 3-12-2026) | https://bipdata.ministeriodesarrollosocial.gob.cl | L |
| **GEO-CGR** (Contraloría) | Obras públicas georreferenciadas y denuncia ciudadana | Nacional | Oficial (SISGEOB / Mercado Público) | Público | URL histórica da 404 desde esta máquina | Incierta | https://www.contraloria.cl/geocgr | H (404) |
| **Observatorio del Gasto Fiscal** | Gasto central, regional y municipal; compras municipales; Tableau | Nacional | Oficial reprocesado | ONG | Sitio no respondió (000) | Incierta | https://www.observatoriofiscal.cl | H (000) |
| **Gemelos digitales municipales** (Renca Ciudad, Sierra Gorda/Minverso, Ñuñoa, Cerolabs UC) | 3D, cartera de proyectos, participación | Comunas puntuales | Proyecto + 3D | Contratos municipales | Sin capa de accesibilidad | Incipiente | https://corporacionciudades.cl/renca-ciudad-plataforma-3d-vision-urbana-2050/ | L |

La tabla anterior es la versión canónica (no hay CSV duplicado).

---

## 5. Pruebas de acceso realizadas

Detalle completo en `research/scratch/09/log.md`. Todas las pruebas son del 2026-12-05.

| # | Comando / consulta | Resultado real |
|---|---|---|
| 1 | Bucle `curl -s -o /dev/null -L -m 20 -w "%{http_code} %{url_effective}"` sobre 36 URL (`urls.txt`) | 200 en lazarillo, projectsidewalk (redirige a St. Louis), ciudadaccesible, accessnow, accessmap.app, tcat, accessibility.cloud, wheeltheworld, bauaccesibilidad, axsmap, jaccede, briometrix, cyvl (redirige a cyvl.com), ecopiatech, cchc, senadis, minvu, ine/siedu, ideocuc. **403** en wheelmap.org. **000 (timeout)** en accessmap.io, route4u.org (www), streetscan.com, deepwalk.ai, observatoriofiscal.cl, siedu.ine.gob.cl, cndu.gob.cl, chileaccesible.cl, wheelchair.ly. **404** en contraloria.cl/web/cgr/geocgr. mapcesible.fundaciontelefonica.com redirige a /voluntariado/ |
| 2 | Segundo chequeo con UA de navegador (`-m 25`) | jaccede, axsmap, map.accessnow, wheelmap y opensidewalks dieron 000. Jaccede y axsmap habían dado 200 antes, así que la conectividad es intermitente desde esta máquina |
| 3 | `curl https://sidewalk-santiago.cs.washington.edu/` + extracción de texto | 200; "26.7 % of target area mapped, 11.0 km, 1,083 labels, 486 validations" |
| 4 | `curl https://sidewalk-rancagua.cs.washington.edu/` | 1er intento: 000 (timeout de 30 s). 2º intento (`-m 60`): 200, "35.3 %, 16.3 km, 2,100 labels, 569 validations" |
| 5 | `curl .../v3/api/cities` | 200, 65 ciudades; Chile: `rancagua-chile` y `santiago-chile` (públicas) |
| 6 | `curl .../v3/api/overallStats` y `/v3/api/labelTypes` | Sin respuesta (timeout) |
| 7 | `curl ".../v3/api/rawLabels?filetype=csv"` (Santiago) | 200, 612.286 bytes, 950 filas → `ps_santiago_labels.csv`, resumen en `ps_santiago_summary.txt` |
| 8 | Lo mismo para Rancagua | 200, 1.215.397 bytes, 2.018 filas → `ps_rancagua_labels.csv` |
| 9 | Primer intento de resumen con `eval` en Python | **Rechazado por el entorno ("User rejected this tool call")**. Lo reescribí sin `eval` (`ps_summary.py`) y funcionó |
| 10 | `curl .../v3/api/accessScoreRegions` y `/accessScoreConfig` | 200; puntaje por barrio + cobertura; pesos por tipo de etiqueta |
| 11 | Overpass `out count` sobre `wheelchair` en Chile (private.coffee y kumi.systems) | HTTP 200 con cuerpo de error: "runtime error: open64: 2 No such file or directory /opt/osm/db//osm3s_osm_base Unix_Socket::7" en ambos espejos |
| 12 | taginfo Geofabrik Chile, `key/values?key=wheelchair` | 1er intento: **429 Too Many Requests**. 2º intento tras 20 s, con UA identificado: 200 (data_until 2026-11-30): yes 3.948, no 1.327, limited 698, designated 116, unknown 1 |
| 13 | taginfo `key/stats` de amenity, wheelchair, tactile_paving, kerb y sidewalk (pausas de 6 s) | 103.086 / 6.090 / 2.266 / 4.979 / 30.832 |
| 14 | Croma `extract_markdown` sobre lazarillo.app | OK (texto de la página) |
| 15 | Croma `extract_markdown` sobre accessibility.cloud (effort max) | Error "No readable content was found at that URL". Con el error, Croma devuelve además la lista completa de herramientas, lo que consume mucho contexto |
| 16 | Croma `extract_markdown` sobre accessmap.app (effort max) | OK (menú de preferencias de ruta) |
| 17 | webfetch de wheelmap.org, wheeltheworld.com y bauaccesibilidad.cl (+ /pages/aura) | 403 en los cuatro. El contenido de BAU lo obtuve por Croma `web_search` |
| 18 | webfetch de matrizbht.cl | Solo "Loading..." (SPA) |
| 19 | `curl -L` del PDF del IDS 2026 | 200, 5.420.551 bytes. **No hay pdftotext, pypdf, pdfplumber ni fitz** en la máquina, así que no lo pude parsear localmente; usé extractos de Croma `web_search` |
| 20 | `curl` del PDF de bases Hack CChC 2026 + Croma `extract_markdown` (scope full) | 200, 503.727 bytes, 21 páginas; texto completo en `bases_hack2026.md` |
| 21 | Croma `web_search` (BAU, IDS, Hack) y buscador nativo (unas 35 consultas) | OK |

---

## 6. Ejemplos reales

**Etiqueta real de Project Sidewalk Santiago** (fila de `ps_santiago_labels.csv`, sin datos personales; `user_id` omitido):
```
label_id=24922, label_type=CurbRamp, severity=2,
tags=["missing tactile warning","not level with street"],
region_name=Barrio Dieciocho, osm_way_id=44061475, image_capture_date=2024-05,
correct=true, validations=[Human: Agree, AI: Unsure],
lat=-33.44565, lon=-70.65737
```
Esto muestra que el dato ya trae severidad, etiquetas útiles para la discapacidad visual (falta de pavimento podotáctil), el vínculo con un `osm_way_id` (se puede unir a la red peatonal OSM) y validación mixta humano-IA.

**AccessScore real de Santiago** (API, 2026-12-05):

| Barrio | Score | Cobertura | Calles auditadas / total | Score de cruces |
|---|---|---|---|---|
| Barrio Dieciocho | 0,567 | 29,3% | 39 / 133 | 0,688 |
| Barrio Cívico | 0,551 | 17,3% | 39 / 225 | 0,666 |
| Barrio Bellas Artes | 0,541 | 44,1% | 26 / 59 | 0,657 |

Project Sidewalk ya reporta la cobertura junto al puntaje, que es el principio "no dar puntajes engañosos" del briefing. AccessChile debe al menos igualarlo.

**Precios reales de referencia en Chile** (Mercado Público, vía todolicitaciones.cl):
- Diagnóstico de accesibilidad universal para la UFRO: adjudicado a Boudeguer Accesibilidad Universal SpA (BAU) por CLP 12.605.042.
- App de navegación para personas con discapacidad visual en la Municipalidad de Valdivia (1 año): Lazarillo, CLP 2.412.922.
- App para el Palacio Pereira (Subsecretaría del Patrimonio): Lazarillo, CLP 9.605.261.
- SENADIS, Programa de Accesibilidad en Instituciones Públicas 2023: CLP 84.000.000 para una sola institución de educación superior (diagnóstico de edificios y web, catastro y capacitación).

**Precios de referencia en EE. UU.:**
- Ecopia, Santa Fe (NM): US$46.960 por 4 años de extracción de elementos.
- Cyvl, Buffalo (NY): unos US$400.000, mayormente con fondos federales para cumplir la ADA.
- Cyvl, Casa Grande (AZ): ahorro estimado de US$20-30 mil en un estudio ADA, con el 70-80% de los ítems descartados desde la oficina.

---

## 7. Cobertura geográfica

| Actor | Cobertura chilena verificada |
|---|---|
| Project Sidewalk / Ciudad Fácil | Santiago (comuna de Santiago: Barrio Dieciocho, Cívico, Bellas Artes) y Rancagua (UV 2, 3, 8, 37, 42, La Leonera). Nada más en Chile |
| Lazarillo | Metro de Santiago (13 estaciones según Metro), sedes Santiago 2023, contratos en Valdivia, Santiago (Casa Colorada), Palacio Pereira y U. de Atacama |
| OSM / Wheelmap | Nacional, pero con 6.090 objetos con etiqueta `wheelchair` (cobertura muy baja y desigual, no medida por región) |
| BAU / Ciudad Accesible | Nacional por proyecto (Antofagasta, Valparaíso, Temuco, Iquique, etc., según sus portafolios) |
| IDS 2026 (CChC) | 21 ciudades (unos 12 millones de habitantes, 60% del país) |
| MBHT | 16 regiones, 345 comunas, manzana y entidad rural |
| SIEDU | 117 comunas con ciudades de 50 mil habitantes o más |
| ICVU | 99 comunas |
| Competidores de EE. UU., Europa y Australia | Ninguno con despliegue en Chile verificado |

**Brecha geográfica principal**: fuera de Santiago centro y de Rancagua no hay datos abiertos de accesibilidad de veredas a escala de tramo. Justamente las ciudades del norte (Arica, Iquique-Alto Hospicio, Calama, Antofagasta), las de peor calidad de aceras según el IDS, no tienen ningún levantamiento de accesibilidad abierto que yo haya encontrado.

---

## 8. Limitaciones

- **Conectividad intermitente** desde esta máquina: varios sitios dieron 000 en un intento y 200 en otro. "No respondió" no significa "abandonado".
- **No pude parsear PDF localmente** (no hay librerías). Las cifras del IDS 2026 provienen de extractos de Croma y de prensa (Emol, El Diario Inmobiliario). Hay que confirmarlas en el PDF descargado en `scratch/09/ids2026.pdf`.
- Las cifras de clientes, usuarios y precios de empresas privadas (Lazarillo con 250.000 usuarios, Citylogix con más de 450 clientes, Cyvl con más de 100 municipios, AccessNow con más de 1 M de datos) son **autodeclaradas** (clase E).
- **No verifiqué si Cyvl, DeepWalk, Ecopia o Esri tienen clientes en Chile**; solo que no aparecieron en las búsquedas.
- **Wheelmap, Wheel the World y BAU bloquean a clientes automáticos** (403). No pude contar los registros de Wheelmap en Chile por su API (accessibility.cloud exige token y registro, que no hice), por eso usé OSM como sustituto, ya que Wheelmap se basa en OSM.
- **AccessNow en Chile: no verificado** (el mapa no respondió).
- Rúbrica: **no sé si la hackathon objetivo es la Hack CChC 2026.** La ponderación del briefing (35/25/25/15) no aparece en las bases que encontré.
- Las cifras de cobertura de Project Sidewalk en la portada y en la API difieren (1.083 frente a 950; 2.100 frente a 2.018). Lo atribuyo a filtros de calidad, sin verificar.
- No hice estimaciones propias de tamaño de mercado más allá de escenarios aritméticos explícitos (sección 9.3).

---

## 9. Oportunidades de innovación

### 9.1 Dónde está el espacio vacío (posicionamiento)

> **AccessChile no es un mapa ni una auditoría: es el "motor de decisión de inversión en accesibilidad".** Consume lo que otros ya levantan (Project Sidewalk, OSM, catastros SENADIS, auditorías BAU o Ciudad Accesible, IDS CChC, BIP, Mercado Público) y responde la pregunta que nadie responde: **con este presupuesto, ¿qué intervenciones hacer, dónde y a cuántas personas con discapacidad benefician?**

Frase para el pitch (con cifras de la propia CChC): "La CChC estima US$3.915 MM para recuperar el 40% de las aceras en peor estado. AccessChile dice en qué orden gastarlos para que cada peso conecte a más personas con discapacidad con salud, educación y transporte".

### 9.2 Clientes y aliados potenciales (qué les duele)

| Actor | Dolor / necesidad | Qué le ofrecería AccessChile | Evidencia |
|---|---|---|---|
| **Municipalidades** (345-346 comunas) | Veredas y BNUP son de su responsabilidad; presupuesto de inversión bajo (mediana 7,8% del gasto, total país 5,9% según SINIM 2025); necesitan justificar la priorización; EDLI/IMDIS de SENADIS | Diagnóstico comunal, cartera priorizada y costeada, insumo para postular a FNDR, PMU, SUBDERE | observatoriopublico.cl (SINIM); SENADIS EDLI |
| **Gobiernos regionales y SUBDERE** | Asignación FNDR; MBHT sin dimensión de accesibilidad universal | Capa de accesibilidad integrable a MBHT; ranking de comunas | plataformabht.subdere.gov.cl |
| **SENADIS** | Catastro de 821 edificios (2016) sin actualización visible; programa de diagnóstico de CLP 84 M/año; concurso "Ideas para un Chile Accesible" 2026 | Seguimiento del cumplimiento; priorización de edificios con menos del 75% | SENADIS descarga 4583 y 7376 |
| **MINVU / SERVIU** | Espacios públicos, Quiero Mi Barrio, pavimentos participativos; Guía de Inspección Técnica AU 2025 (expedientes incompletos) | Priorización de pavimentos y veredas; checklist DS 50 asistida | Guía MINVU 2025 |
| **Constructoras e inmobiliarias (socios CChC)** | Observaciones en permiso y recepción por accesibilidad; corregir después "sale más caro" (BAU); ESG: Compromiso PRO y Sello PRO (más de 250 empresas) | Agente de revisión DS 50 temprana; reporte de "entorno accesible" del proyecto; evidencia S de ESG | Memoria CChC 2024/25; BAU |
| **Oficinas de arquitectura y revisores independientes** | Expediente de accesibilidad para el permiso de uso público | Precarga de checklist, detección de inconsistencias entre planos | BAU, DS 50 |
| **Consultoras (BAU, Ciudad Accesible)** | Escalan por horas de arquitecto | Aliado y canal: AccessChile como plataforma donde publican sus auditorías ("observado"), y ellos como el servicio de verificación | — |
| **Universidades** (UC, UAI, UFRO; Project Sidewalk/UW) | Datos para investigación, docencia, mapatones | Datos abiertos y API; mapatones como insumo | Prototypes UAI; Cerolabs UC |
| **Organizaciones de y para personas con discapacidad** (Teletón, Ciudad Fácil, Ciudad Accesible) | Incidencia; Teletón atendió a 31.806 personas en 2025 y ejecuta el programa Abre (rampas en hogares de 48 comunas) | Evidencia agregada para incidencia; coproducción de prioridades | Memoria Teletón 2025 |
| **Retail, bancos, salud, Metro** | Cumplimiento DS 50 en sucursales, reputación, Ley 21.015 | Benchmark de accesibilidad del entorno de cada local | Clientes de Ciudad Accesible y Lazarillo |
| **Mutual de Seguridad CChC** | Ya contrató diagnósticos con Ciudad Accesible | Cliente puente dentro del ecosistema CChC | ciudadaccesible.cl |

### 9.3 Tamaño de mercado (solo con cifras con fuente)

- **Población objetivo**: 3.291.602 personas de 2 años y más con discapacidad (17%); 2.703.893 adultos (17,6%). Fuente: III ENDISC 2022, SENADIS.
- **Inversión pública en juego**: US$3.915 MM en aceras (40% peor) y US$1.626 MM en entornos prioritarios (IDS 2026-2035 CChC); capítulo Ciudad US$58.901 MM, 73% público.
- **Número de clientes institucionales**: 345 comunas (CIT UAI / MBHT; el ICVU 2025 dice 346), 16 gobiernos regionales, más de 2.700 socios CChC (comunicado del 20-02-2026; otras páginas de la CChC dicen "más de 3.000").
- **Precios observados**: un diagnóstico de edificio cuesta del orden de CLP 12,6 M (UFRO); los contratos de software de accesibilidad de Lazarillo van de CLP 2,4 a 9,6 M; el programa SENADIS cuesta CLP 84 M.
- **Escenario aritmético ilustrativo (no es una proyección)**: si el 10% de las comunas (unas 35) contratara al año un servicio de valor similar a un diagnóstico de edificio (CLP 12,6 M), el ingreso sería del orden de CLP 441 M al año. Otra lectura: si una plataforma ayudara a focalizar mejor apenas el 1% de los US$1.626 MM prioritarios, estaría orientando US$16 MM. Ambas cifras son cálculos sobre datos con fuente, **no validados con clientes** (clase D).

### 9.4 Modelos de negocio posibles

1. **SaaS B2G municipal / regional**: diagnóstico, cartera priorizada y seguimiento anual. Es comparable a Streetlogix o BlueDAG en EE. UU.
2. **Datos y API**: capa de accesibilidad para MBHT, SIEDU, IDS, consultoras y aseguradoras. El modelo de accessibility.cloud (gratis no comercial, pago comercial) es una referencia.
3. **Auditoría asistida y certificación en alianza**: AccessChile prepara y prioriza; BAU o Ciudad Accesible verifican en terreno; AccessChile publica el estado "observado". Evita competir con quienes ya tienen la credencial (AIS, firma de arquitecto).
4. **Agente de cumplimiento DS 50 por proyecto** (B2B a inmobiliarias y oficinas): pago por expediente revisado. Es el más alineado con la Hack CChC 2026, Track 1.
5. **Estudios de impacto para ESG y financiamiento** (Track 3): reporte de entorno accesible para bancos y fondos que financian proyectos.

### 9.5 Diferenciadores evaluados

Score = Impacto × 0,35 + Creatividad × 0,25 + Funcionalidad × 0,25 + Implementación técnica × 0,15 (notas de 1 a 10, ponderación del briefing). Script: `scratch/09/diferenciadores.py`.

| # | Diferenciador | I | C | F | T | Score | Justificación breve |
|---|---|---|---|---|---|---|---|
| 1 | Optimizador de cartera con presupuesto (máxima población beneficiada por peso) | 9 | 8 | 8 | 7 | **8,20** | Nadie lo ofrece en Chile ni con discapacidad como objetivo; se demuestra con un problema de mochila o cobertura sobre datos reales de Santiago y Rancagua |
| 2 | Brecha de accesibilidad → población afectada estimada por manzana o tramo | 9 | 7 | 8 | 7 | **7,95** | Traduce barreras en personas, que es el impacto que el jurado pondera más; usa III ENDISC + Censo (agente 02) |
| 3 | Simulador antes/después por perfil (silla, baja visión, persona mayor, coche) | 8 | 8 | 7 | 6 | **7,45** | Vuelve tangible el impacto; los datos de Project Sidewalk ya traen "missing tactile warning" (visual) |
| 4 | Extender el IDS 2026 de la CChC: de calidad percibida a accesibilidad funcional | 8 | 7 | 7 | 7 | **7,35** | Alineación directa con un estudio del propio jurado; propone continuidad, no reemplazo |
| 5 | Agente de revisión DS 50 de expedientes antes del ingreso a la DOM | 8 | 7 | 7 | 6 | **7,20** | Encaja con la Hack 2026, Track 1; dolor real (observaciones, retrabajo). Riesgo: BAU AURA Expediente ya lo hace como servicio |
| 6 | Cadena de accesibilidad puerta a puerta multi-discapacidad | 9 | 7 | 6 | 5 | **7,15** | Cumple el principio del briefing de no limitarse a la silla; difícil de implementar completo en una hackathon |
| 7 | Agente de inversión: cruza licitaciones y BIP con déficits y detecta desfoco | 7 | 7 | 7 | 7 | **7,00** | Usa BIP (CSV abierto) y Mercado Público; encaja en los Tracks 1 y 3 |
| 8 | Semáforo de cobertura y confianza por dato (observado / declarado / normativo) | 6 | 6 | 8 | 8 | **6,80** | Credibilidad técnica; Project Sidewalk ya lo hace en parte (coverage) |
| 9 | Costeo paramétrico con precios unitarios de licitaciones reales | 7 | 6 | 7 | 6 | **6,60** | Convierte el diagnóstico en presupuesto; habla el idioma del constructor |
| 10 | Índice comunal de accesibilidad integrable a MBHT/SIEDU/ICVU | 7 | 5 | 7 | 7 | **6,50** | Llena una dimensión ausente en índices oficiales; poco novedoso como idea |
| 11 | Reporte de entorno accesible para inmobiliarias (ESG / Sello PRO) | 6 | 6 | 7 | 7 | **6,40** | Monetizable con socios CChC; impacto indirecto |
| 12 | Monitor de adecuación de edificios públicos (catastro SENADIS + dictámenes CGR) | 7 | 6 | 6 | 6 | **6,35** | Útil para SENADIS y Contraloría; el catastro de 2016 podría no estar disponible |
| 13 | Detección IA de barreras en imágenes de calle para escalar fuera de Santiago | 7 | 7 | 5 | 5 | **6,20** | Project Sidewalk publica un auto-labeler (MIT) y el modelo RampNet; las licencias de imágenes (GSV) son un riesgo |
| 14 | Ingesta de mapeo ciudadano existente (Project Sidewalk / Ciudad Fácil, OSM) | 6 | 4 | 6 | 7 | **5,65** | Necesario como base, pero no diferencia por sí solo |

**Advertencia de rúbrica.** Si se evalúa con la rúbrica oficial de la Hack CChC 2026 (Pertinencia al track, Avance construido, Decisiones técnicas, Valor de uso), los diferenciadores 5 y 7 (agentes) suben mucho en pertinencia. Los diferenciadores 1 y 2 pueden presentarse como lo que el agente ejecuta (por ejemplo, un agente que arma la cartera priorizada para la SECPLA o la constructora y responde las 5 preguntas obligatorias: dueño, cuándo actúa, hasta dónde llega solo, cómo se corrige y qué necesita).

---

## 10. Recomendaciones para el MVP

1. **No construir un mapa colaborativo propio ni un auditor de edificios.** Consumir los datos CC0 de Project Sidewalk (Santiago y Rancagua), OSM, BIP, Mercado Público y la red Movilidad (paraderos con `wheelchair_boarding`). Proponer alianza a Ciudad Fácil y a BAU o Ciudad Accesible como fuentes de "observado".
2. **Piloto en Rancagua** (2.018 etiquetas y 35% de cobertura, la mejor de Chile) **y en Santiago centro** (950 etiquetas). Así se demuestra "de la escala nacional al cruce" con datos reales, y Rancagua permite mostrar una ciudad intermedia (al IDS le sale con menos del 20% de aceras malas: buen contraste para validar).
3. **Demo central** (diferenciadores 1 + 2 + 8): con un presupuesto X, el optimizador elige N rebajes, cruces y tramos; muestra la población con discapacidad beneficiada (estimada y con intervalo), el costo y la cobertura de datos. Debe mostrar "desconocido" donde no hay datos.
4. **Encuadre para la Hack CChC 2026, si es la hackathon objetivo**:
   - **Track 1**: "Agente DS 50 + entorno". Recibe un proyecto (dirección + memoria), revisa el checklist DS 50 aplicable y analiza el entorno de 400 m con los datos de Project Sidewalk y OSM (rebajes faltantes, cruces). Entrega observaciones y una cartera de mitigación costeada. Debe declarar al dueño (oficina técnica o arquitecto), cuándo actúa (antes del ingreso a la DOM), hasta dónde llega solo (propone, no firma) y cómo se corrige (el revisor acepta o rechaza).
   - **Track 3**: "Agente de inversión en accesibilidad" que concilia licitaciones y BIP con déficits.
   - Insumos permitidos por las bases: documentos públicos reales (normativa, licitaciones). Los datos personales están prohibidos sin autorización, lo que es compatible con el principio de usar solo estadísticas agregadas.
   - Declarar el estado inicial antes del 15 de diciembre y construir durante el evento: el "Avance construido" pesa 30%.
5. **Pitch alineado con la CChC**: citar el IDS 2026 (40% de aceras críticas, US$3.915 MM); el eje de "Desarrollo Empresarial Sostenible" (Memoria 2025/26); los 75 años de la CChC; y la categoría 2025 del Premio Aporte Urbano "Infraestructura Urbana y Espacio de Uso Público", que evalúa la "conectividad peatonal y accesibilidad universal".
6. **Credibilidad**: incluir siempre la cobertura y la confianza, la fecha de las imágenes (en Santiago el 21,7% de las etiquetas, 206 de 950, usa imágenes de 2023 o anteriores, algunas de 2012; en Rancagua es el 8,3%, 167 de 2.018) y la separación observado / declarado / normativo.

---

## 11. Preguntas que todavía deben investigarse

1. **¿La hackathon objetivo es la Hack CChC 2026** (agentes, cierre de postulación el 6-12-2026 a las 23:59) **u otra con la rúbrica 35/25/25/15?** Es urgente: cambia el encuadre del producto.
2. ¿Ciudad Fácil y Project Sidewalk aceptarían una alianza o ampliar los despliegues (por ejemplo, Antofagasta o Arica, peor calidad según el IDS)? ¿Qué socios comunitarios tienen en Chile? La sección "Community Partners in Santiago" aparece vacía en la portada.
3. ¿Qué metodología exacta usó el IDS 2026 para las aceras (modelo, imágenes, encuestas)? ¿Los 30.022 tramos son datos públicos o se pueden obtener de la Gerencia de Estudios de la CChC? Hay que revisar el Anexo 1 del capítulo Ciudad en `scratch/09/ids2026.pdf`.
4. ¿Cuánto cuesta AURA de BAU y qué tecnología usa para el gemelo digital (Matterport u otra)? ¿Se puede integrar?
5. ¿Existe una versión actualizada y pública del catastro nacional de accesibilidad de SENADIS (821 edificios, 2016)? (Agente 04.)
6. ¿Tienen Cyvl, DeepWalk, Ecopia, Citylogix o Esri clientes o distribuidores en Chile o la región?
7. ¿Cuántos registros de AccessNow y de accessibility.cloud hay en Chile? Requiere token o un sitio que responda.
8. ¿Cuánto gastan efectivamente las municipalidades chilenas en accesibilidad universal por año? Requiere clasificar Mercado Público y BIP (agente 07).
9. ¿Qué ha ganado la hackathon CChC + OpenAI 2024 y qué perfiles tiene el jurado de la Hack 2026 (empresas socias, ecosistema, técnicos)? El jurado de 2026 no está publicado.
10. ¿Licencias de imágenes para IA en Chile (Google Street View frente a Mapillary)? El auto-labeler de Project Sidewalk es MIT, pero las imágenes tienen sus propios términos (agente 08).

---

## Notas para otros agentes

- **Agente 02 (demografía)**: las cifras nacionales del III ENDISC 2022 están confirmadas por SENADIS (3.291.602 personas de 2 años y más; 2.703.893 adultos). La representatividad del ENDIDE es nacional y regional, y urbano/rural para adultos; la estimación por manzana requiere un modelo (clase D).
- **Agente 04 (edificios públicos)**: catastro SENADIS de 821 edificios públicos (2016) con indicador porcentual de cumplimiento DS 50 (https://www.senadis.gob.cl/descarga/i/4583); programa 2023 por CLP 84 M.
- **Agente 06 (calles)**: Project Sidewalk Santiago y Rancagua, datos CC0 y API v3 con rawLabels, labelClusters, streets (incluye pendiente desde un DEM), accessScoreStreets e Intersections. Los CSV están en `scratch/09/`. En OSM Chile hay 2.266 objetos `tactile_paving`, 4.979 `kerb` y 30.832 vías con `sidewalk`.
- **Agente 07 (inversión)**: BIP en CKAN, actualizado el 3-12-2026 (https://bid-ckan.ministeriodesarrollosocial.gob.cl/dataset/registro-de-proyectos-de-inversion); IDE SUBDERE con capas de proyectos de "Recuperación de Espacios Públicos" 2022-2024 descargables; la URL de GEO-CGR da 404.
- **Agente 08 (visión computacional)**: la CChC ya usó imágenes a nivel de calle con modelos de percepción (IDS 2026). Project Sidewalk publica `sidewalk-auto-labeler` (MIT) y el modelo RampNet; un paper de ASSETS 2024 reporta F1 = 0,94 para "missing tactile warning".
- **Agente 11 (optimización)**: la config de AccessScore de Project Sidewalk publica pesos explícitos (CurbRamp +0,75; NoCurbRamp −1; Obstacle y SurfaceProblem −1 normalizados por 100 m; NoSidewalk −2; radio de atribución de 25 m). Sirve de línea base comparable.
- **Agente 12 (producto)**: la Hack CChC 2026 exige responder 5 preguntas (dueño, cuándo actúa, hasta dónde llega solo, cómo se corrige, qué necesita en una empresa real) y prohíbe presentar "un chatbot".
- **Orquestador**: hay que revisar la discrepancia de rúbrica (sección 1, punto 5). Si la hackathon es la Hack CChC 2026, la postulación cierra el 6-12-2026 a las 23:59.
