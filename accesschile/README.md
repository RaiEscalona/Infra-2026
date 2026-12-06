# AccessChile — investigación de datos sobre accesibilidad universal

Investigación hecha el 2026-12-05 por 12 agentes en paralelo (Claude Opus 5.5), cada uno con una misión distinta, para evaluar una
plataforma de inteligencia territorial sobre discapacidad, accesibilidad, infraestructura urbana e inversión pública.
Está en su propia carpeta para no chocar con `estratos/`.

**Estado:** los 12 informes están completos, pero todavía no han sido revisados ni cruzados entre sí. Las cifras de este resumen
vienen del cierre de cada agente; antes de usarlas en el pitch hay que confirmarlas en el informe y su fuente. Falta la consolidación
(informe maestro, esquema de datos, plan de MVP).

Gran parte de lo encontrado son fuentes de datos probadas con consultas reales, así que sirve aunque el proyecto cambie de idea.

## Qué hay aquí
| Carpeta | Contenido |
|---|---|
| `reportes/` | Un informe por agente (01 a 12), con fuentes verificadas, pruebas de acceso, limitaciones y recomendaciones |
| `datos/` | Muestras reales: registro de fuentes (CSV y JSON), edificios públicos, POI privados, licitaciones y obras, población con discapacidad por región, recorte de calles (GeoJSON) |
| `misiones/` | La instrucción exacta que recibió cada agente (`_pre.txt` es el preámbulo común) |
| `bitacoras/` | Registro de lo que fue haciendo cada agente; el resumen final de cada uno está al final de su archivo |
| `BRIEFING.md` | Contexto común, herramientas (Croma MCP), formato de informe y clasificación de fuentes A-E |

Las descargas crudas y los scripts de prueba (2,8 GB) no están en el repo; quedaron en la máquina de Raimundo.

## Informes
| N.º | Tema | Reutilizable en otro proyecto |
|---|---|---|
| 01 | Normativa (Ley 20.422, OGUC, DS 50, fiscalización) | Si sigue siendo construcción o urbanismo |
| 02 | Demografía: Censo 2024, ENDIDE, CASEN, registros | Sí |
| 03 | Tipos de discapacidad y necesidades urbanas | Solo accesibilidad |
| 04 | Edificios públicos: catastros georreferenciados | Sí |
| 05 | Edificios privados y equipamientos, licencias de uso | Sí |
| 06 | Calles, veredas, transporte, red peatonal | Sí |
| 07 | Presupuesto, licitaciones, obras públicas | Sí |
| 08 | Imágenes satelitales, de calle y visión computacional | Sí |
| 09 | Competidores y mercado | Solo accesibilidad |
| 10 | Inventario de APIs y datasets, stack de datos | Sí (el más transferible) |
| 11 | Optimización de presupuesto y simulación | El método sí |
| 12 | Producto, UX y demo | Solo accesibilidad |

## Hallazgos principales
- **Censo 2024 con discapacidad por manzana.** El INE publica sin registro conteos por manzana de personas con discapacidad y de cada
  una de las 6 dificultades (ver, oír, caminar, recordar, autocuidado, comunicarse) para unas 197.000 manzanas. Total nacional:
  1.950.388 personas (11,1%). La edad sola explica apenas el 18,5% de la variación entre manzanas, así que no sirve como sustituto. (02, 10)
- **La accesibilidad observada casi no existe en datos abiertos.** En OpenStreetMap la mediana de cobertura de la etiqueta de silla de
  ruedas en comercios es 0,8%, y las comunas con peores veredas son las menos mapeadas. Un índice ingenuo mediría actividad de mapeo. (05, 06)
- **Project Sidewalk ya funciona en Chile.** Rancagua tiene 2.018 etiquetas y Santiago 950, con API abierta. En un mismo recorte de
  Rancagua hay 275 rebajes y 106 rebajes faltantes, contra 6 datos de soleras en OpenStreetMap. Por eso se propone Rancagua como piloto. (03, 11, 12)
- **Nadie verifica la accesibilidad al aprobar una obra.** La Ley 21.718 (vigente desde enero de 2025) quitó esa revisión del permiso y
  de la recepción; dos dictámenes de Contraloría (E10529N25 y D418N26) lo confirman. Los plazos de adecuación vencieron en 2018 y 2019
  sin prórroga encontrada. La fiscalización depende de denuncias ante el Juzgado de Policía Local. (01)
- **Inversión con ubicación.** GEO-CGR (Contraloría) tiene una API pública sin documentar con obras, coordenadas, montos y avance. La
  accesibilidad casi siempre va como componente de otro proyecto: solo 0,4% del monto contratado en 26 comunas la lleva en el título. (07)
- **Costos unitarios oficiales.** SERVIU Valparaíso 2025: unos CLP 349.000 por rebaje peatonal con baldosa táctil y CLP 38.993 por m² de acera. (07, 11)
- **Transporte.** El GTFS de DTPM modela el interior de las estaciones de Metro (509 ascensores, 1.023 escaleras), pero el 99,8% de los
  paraderos de bus no tiene dato de accesibilidad. (06)
- **Edificios públicos.** Salud (5.887 establecimientos), educación (16.831), municipios, comisarías y bibliotecas tienen coordenadas
  pero ningún atributo de accesibilidad. La mejor fuente por edificio es el Registro de Museos. SENADIS solo publica agregados de sus
  814 servicios evaluados; la base por edificio habría que pedirla por Ley de Transparencia. (04)
- **Imágenes.** Sentinel y Landsat no detectan rampas ni veredas; sirven para contexto. La fuente que detecta barreras es la imagen a
  nivel de calle. Google prohíbe extraer datos de Street View; Mapillary, Panoramax y fotos propias sí se pueden usar. (08)
- **El optimizador funciona en prueba.** En Rancagua, con CLP 10 millones, el plan optimizado conecta 332,7 unidades de demanda contra
  71,0 de "lo más barato primero". Pero el 90,5% de los tramos no está auditado y esa incertidumbre pesa más que el algoritmo. (11)
- **La CChC ya midió veredas.** Según el agente 09, su informe IDS 2026-2035 evaluó 30.022 tramos (40% en condición crítica), pero mide
  calidad percibida, no accesibilidad ni personas afectadas. El agente no pudo leer el PDF para confirmar la metodología. (09)

## Problemas conocidos
- Overpass no respondió en casi ningún servidor; se usó el extracto de Chile de Geofabrik o la API directa de OpenStreetMap.
- Mapillary, accessibility.cloud, Google Places y la API de ChileAtiende exigen clave y quedaron sin probar.
- La capa `Llamado_2025` del MINVU trae nombres y RUT de personas: no usarla tal cual.
- La copia de Ley Chile en Croma no tiene la Ley 20.422, la OGUC ni la LGUC, y su DS 50 es el texto de 2016.
- Cada informe termina con su lista de lo no verificado; léela antes de citar una cifra.

## Relación con Estratos
`estratos/data/` ya tiene varias bases que estos informes también identifican (manzanas del Censo 2024, edificios, vialidad, límites,
lugares de Overture). Falta cruzar los informes con los `CATALOGO.md` de Estratos para marcar qué ya está descargado.
