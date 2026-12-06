# Informe 03 — Tipos de discapacidad, necesidades urbanas y "lentes" de accesibilidad

Agente 03 · AccessChile · Investigación del 2026-12-05 (20:15–21:00 hora de Chile) · Auxiliares en `research/scratch/03/`

> Convenciones: **[V]** = lo verifiqué yo con una consulta, una descarga o un cálculo. **[L]** = lo leí en una fuente y no lo contrasté con datos. **[NV]** = no verificado. Todas las cifras de población son agregadas; no se manejó ningún dato que identifique personas.

---

## 1. Resumen ejecutivo

1. **Por qué no basta con la silla de ruedas, con datos chilenos.** Recalculé los microdatos públicos de ENDIDE 2022 (35.536 personas). El cálculo reproduce exactamente la cifra oficial: 17,6 % de los adultos, 15.355.960 adultos expandidos [V]. De ahí sale que **solo el 8,1 % de los adultos con discapacidad usa silla de ruedas** (≈230 mil personas). Un 14,0 % usa muleta o bastón, un 4,3 % andador, un 3,1 % bastón blanco y un 4,8 % audífonos. Además, de los ≈1,68 millones de adultos que dicen que los **espacios públicos** les resultan "difíciles" o "muy difíciles", solo el **10 %** usa silla de ruedas. El 42 % tiene 60 años o más y cerca de la mitad no declara ninguna condición permanente ni ayuda técnica de movilidad [V].
2. **Las barreras del entorno afectan a todos los perfiles.** El **transporte público** es "difícil o muy difícil" para el 50,0 % de los adultos con discapacidad, frente al 10,1 % de los adultos sin discapacidad. Por perfil: 90 % de quienes usan silla de ruedas, 68,5 % de quienes usan muleta, bastón o andador, 63,9 % de quienes usan bastón blanco, 59,4 % de las personas con discapacidad intelectual, 62,3 % de quienes tienen dificultad del habla y 49,6 % de las personas con sordera [V, ENDIDE 2022, cálculo propio].
3. **Prevalencia por dominio funcional (Censo 2024, set del Grupo de Washington).** El 11,1 % de la población de 5 años o más tiene discapacidad (1.950.388 personas) [V en INE]. Por dominio: caminar 5,2 %, ver 4,8 %, recordar o concentrarse 2,8 %, oír 2,3 %, autocuidado 1,7 % y comunicarse 1,1 % [L: Ciudad Accesible y Fundación ConTrabajo; no encontré esta tabla en los PDF del INE que revisé].
4. **TEA y neurodivergencia.** El 2,9 % de los niños, niñas y adolescentes de 2 a 17 años (≈114 mil, n = 163) y el 0,3 % de los adultos declaran autismo en ENDIDE 2022 [V, cálculo propio]. La Ley 21.545 consagra el principio de neurodiversidad (art. 3 f). También obliga a usar carteles y lenguaje claro en establecimientos de amplia concurrencia (art. 24) y a avanzar hacia información accesible (art. 7 f) [V, Croma Ley Chile]. **No hay ningún dato urbano estructurado sobre accesibilidad sensorial**: OSM no tiene una clave documentada (`Key:sensory_friendly` devuelve HTTP 404 en la wiki) [V].
5. **La norma chilena de accesibilidad está pensada para la movilidad física.** En el texto del DS 50/2015 que modificó la OGUC cuento 43 menciones de "silla de ruedas" y 9 de "podotáctil". Hay **0 menciones** de "cognitiv", "autis", "lengua de señas", "bucle", "pictograma", "lectura fácil", "adulto mayor" o "iluminación" [V, conteo sobre el texto de Croma]. Sí regula huellas podotáctiles, semáforos sonoros y vibratorios en vías de mayor flujo, avisos audibles en ascensores y contraste cromático.
6. **Los datos abiertos casi no cubren los perfiles no motores.** En una muestra de OSM de ≈1 km² del centro de Santiago encontré 207 cruces: **0** con `tactile_paving`, 15 con `kerb` y 5 con `traffic_signals:sound` (solo 1 con valor `yes`). Tampoco hay ningún `hearing_loop`, `toilets:wheelchair`, `changing_table` ni braille. Solo el 3,1 % de los 1.146 puntos de interés tiene `wheelchair` [V]. En el GTFS de Red Movilidad solo existe `wheelchair_boarding`. El Metro aparece `accessible` y los paraderos de bus, `null` [V].
7. **Hallazgo nuevo: Project Sidewalk ya opera en Chile.** Hay despliegues públicos en **Santiago** (lanzado el 2025-10-22: 950 etiquetas, 15,9 km explorados) y **Rancagua** (2025-08-29: 2.018 etiquetas, 21,7 km). Su API v3 es abierta, sin clave [V]. Sus etiquetas están orientadas a la movilidad, pero incluyen "missing tactile warning" y "APS" (semáforo peatonal accesible).
8. **Propuesta central: siete lentes de accesibilidad** en lugar de un puntaje único. Son Ruedas, Marcha y fatiga, Visión, Audición y comunicación, Comprensión, Sensorial y calma, y Cuidados. Cada lente tiene indicadores propios, una matriz de 55 reglas necesidad→característica (anexa en CSV) y una **barra de cobertura de datos**. Así se evita confundir "sin datos" con "accesible".
9. **Recomendación para el MVP:** mostrar la **demanda** de los siete lentes en todo Chile con Censo 2024 y ENDIDE. La **oferta** se mostraría solo donde hay datos (Ruedas, Marcha y, en parte, Visión), y se mapearían explícitamente los vacíos ("aquí no sabemos"). Eso aporta impacto (pondera por personas reales), creatividad (lentes y mapa de ignorancia) y honestidad técnica.

---

## 2. Hallazgos principales

### 2.1 Marcos oficiales de clasificación (qué es "tipo de discapacidad")

| Marco | Qué clasifica | Uso para AccessChile | Estado |
|---|---|---|---|
| **CIF (OMS, 2001)** | Funciones y estructuras corporales, actividades y participación, y **factores ambientales** (capítulo e1 "Productos y tecnología": e120 movilidad y transporte personal, e125 comunicación, e150 diseño y construcción de edificios de uso público, e155 de uso privado, e160 uso del suelo) | Base conceptual: la discapacidad surge de la interacción entre la persona y las barreras. AccessChile mide **factores ambientales** (e150/e160), no personas | [L] Librería Ilustrada de la CIF; ENDIDE declara basarse en la CIF [V] |
| **Grupo de Washington, set corto (WG‑SS)** | 6 dominios: ver, oír, caminar o subir escaleras, recordar o concentrarse, autocuidado y comunicarse. Persona con discapacidad = "mucha dificultad" o "no puede" en al menos uno | **Censo 2024** lo usó, por lo que habría prevalencia por dominio a escala comunal (REDATAM) para ponderar los lentes | [V] preguntas (CDC/WG); [V] uso en Censo 2024 (INE) |
| **Encuesta Modelo de Discapacidad (OMS/BM), versión corta** | Continuo de capacidad y desempeño; discapacidad leve/moderada/severa | ENDIDE 2022 (III ENDISC). Microdatos públicos con barreras por ámbito (espacios públicos, transporte, salud) y por tipo de condición | [V] microdatos y metodología |
| **Calificación y certificación (COMPIN, Decreto 47/2013 MINSAL)** | Informe biomédico funcional, informe social y **IVADEC‑CIF** (autorreporte; 0–100 %, discapacidad desde 5 %; grados leve, moderada, severa y profunda; determina la "movilidad reducida") | Define quién accede a beneficios y al Registro Nacional de la Discapacidad. No sirve para dimensionar la demanda urbana: es un registro administrativo con subcobertura | [L] Manual MINSAL 2022; [V] Decreto 47 en BCN (art. 2–4) |
| **CDPD (ONU, 2006)** | Art. 2: "comunicación" (incluye lenguaje sencillo, braille, lengua de señas), "ajustes razonables", "diseño universal". Art. 9: accesibilidad al entorno físico, el transporte, la información y las comunicaciones, con señalización en braille y en **formatos de fácil lectura** (9.2.d) y asistencia humana o intérpretes de lengua de señas (9.2.e) | Mandato para cubrir lo sensorial y lo cognitivo, no solo lo físico | [V] texto en OHCHR. La ratificación chilena no la verifiqué en Croma (`leychile_norms_search` = 0 resultados) |
| **Ley 20.422 (2010)** | Art. 5: persona con discapacidad (física, mental psíquica o intelectual, sensorial; temporal o permanente). Art. 6: cuidador (redacción de la Ley 21.805, D.O. 16‑02‑2026), dependencia, entorno, persona con discapacidad auditiva, persona sorda, comunidad sorda | La definición legal incluye lo **temporal**, lo psíquico y lo intelectual | [V] BCN vía Croma `extract_markdown` |
| **Ley 21.545 TEA (2023)** | Neurodiversidad (art. 3 f), trato digno y acompañante (3 a), información accesible (7 f), incorporar el TEA en encuestas poblacionales (7 e), carteles y lenguaje claro (art. 24) | Justifica el lente "Sensorial y calma" y su indicador de información anticipatoria | [V] Croma `leychile_articles_search`, norm_id 1190123 |

**Supuesto de trabajo:** AccessChile no clasifica personas. Clasifica **barreras del entorno según el perfil funcional afectado**, en la lógica de los factores ambientales de la CIF. Por eso los lentes siguen los dominios funcionales del Grupo de Washington (ver, oír, caminar, recordar, autocuidado, comunicarse) y no los diagnósticos.

### 2.2 Diseño universal y normas técnicas

- **7 principios del diseño universal** (NC State, versión 2.0, 1997) [V]: 1) uso equitativo; 2) flexibilidad; 3) uso simple e intuitivo (de ahí sale el lente Comprensión); 4) información perceptible: redundancia pictórica, verbal y táctil, y contraste (lentes Visión y Audición); 5) tolerancia al error (cruces); 6) bajo esfuerzo físico (Marcha y fatiga); 7) tamaño y espacio para la aproximación y el uso (Ruedas y Cuidados).
- **Criterios DALCO** (Deambulación, Aprehensión, Localización, Comunicación). Vienen de la UNE 170001‑1 española y Chile los adoptó como **NCh 3271:2012** [V ficha INN]. Son un puente útil: D corresponde a Ruedas y Marcha; A, a destreza; L y CO, a Visión, Audición y Comprensión.
- **NCh 3269:2013**, criterios generales de diseño en edificación y espacios de uso público [V ficha INN, $47.600; "visualización gratuita en minvu.cl" según INN, NV]. También existe la NCh 2077:2000 [L, citada en la guía MINVU 2018].
- **DS 50/2015 (OGUC)** [V texto, Croma norm_id 1088117]:
  - ruta accesible de al menos 1,20 m × 2,10 m, y de 1,5 m en plazas y parques;
  - rebajes de vereda de largo ≤1,5 m, pendiente ≤12 %, pendiente transversal ≤2 % y encuentro con la calzada de 0 cm (máximo 1 cm);
  - pavimento podotáctil de alerta de 0,4 a 0,8 m antes del rebaje;
  - huella podotáctil de guía solo en veredas de alto flujo o de más de 3 m de ancho;
  - semáforos con señales auditivas y luminosas en vías de mayor flujo, con pulsador en braille, flecha y vibración;
  - escaños de 0,45 m con respaldo y apoyabrazos, con un espacio de 0,90 × 1,20 m para silla de ruedas, **coche de niños** o ayuda técnica;
  - ascensores con señal audible de piso;
  - medianas de al menos 1,20 m para detener sillas o coches de niños.
- **ISO 21542:2021** [V resumen ISO]: cubre el acceso a los edificios, la circulación, la salida y la **evacuación**. Se apoya en una silla de referencia de 800 × 1.300 mm y está escrita principalmente para adultos, con recomendaciones para niños. **No** cubre el espacio público abierto que no se relaciona con un edificio.
- **ADA y PROWAG (EE. UU.)** [V]: la regla final de PROWAG (Access Board, vigente desde el 7‑9‑2023, 36 CFR 1190) exige superficies de advertencia detectables (domos truncados con contraste) en rebajes y transiciones a nivel en cruces. También exige que los semáforos peatonales tengan pulsador o detección pasiva con indicaciones **audibles y vibrotáctiles** (R206, R305, R308). Es un buen referente para el lente Visión, más exigente que el DS 50, que solo pide semáforo sonoro en "vías de mayor flujo".
- **Guías chilenas** [V existencia y extracto]:
  - MINVU, *Guía de soluciones accesibles para espacios públicos y viviendas* (2018). Enumera expresamente a las personas con discapacidad física o movilidad reducida, incluidos adultos mayores, embarazadas, madres con niños pequeños y personas con lesiones temporales; a las personas con discapacidad sensorial; y a las personas con discapacidad cognitiva o intelectual.
  - SERVIU RM, *Diseño Universal en el Espacio Público*, cap. 3.
  - Corporación Ciudad Accesible: *Manual de Accesibilidad Universal* (2010, 234 páginas, edición agotada) y *Ficha 18: Información y Señalización Accesibles* (2021), con pictogramas, contraste, tipografía y bucle magnético.
  - SENADIS, *Medidas de Accesibilidad e Inclusión* (bucle magnético, control de ruido, frases cortas, símbolos intuitivos, planos táctiles).
- **Ficha IDA de SENADIS** [V estructura, en el *Informe General de Accesibilidad 2018*]: 87 preguntas en 11 módulos (veredas, cruce peatonal, estacionamientos, ingreso, espacios de atención de público, oficinas interiores, ruta accesible interior, escaleras, ascensores, servicios higiénicos y políticas inclusivas). Diez de los once módulos son físicos. Lo sensorial y comunicacional aparece en "Políticas inclusivas", que es **declarativo** y sin medio de verificación; incluye la lengua de señas y el vehículo de acercamiento. En el texto del informe de 2018 no aparecen "visual", "braille", "bucle", "cognitiv" ni "pictogram" [V, conteo]. Resultados 2017‑2018 sobre 814 servicios públicos: 9 % con más de 70 % de accesibilidad IDA, 35 % entre 50 y 69 % y 56 % con menos de 49 % [V]. **No obtuve el formulario con las 87 preguntas** [NV].

### 2.3 Herramientas de auditoría y su sesgo por perfil

| Herramienta | Qué mide | Perfiles que cubre | Chile |
|---|---|---|---|
| **Project Sidewalk** (U. Washington) | Etiquetado colaborativo sobre Street View. Tipos: CurbRamp, NoCurbRamp, Obstacle, SurfaceProblem, NoSidewalk, Crosswalk, Signal. Las etiquetas incluyen "missing tactile warning", "APS", "steep", "narrow" y "no bus stop access" | Sobre todo Ruedas y Marcha; Visión parcial. Precisión en Washington DC: rebajes con recall 86 % y precisión 95 %; obstáculos con recall de apenas 40 % (CHI 2019) | **Santiago y Rancagua activos** [V API] |
| **Walk Score** | Distancia a servicios con decaimiento (máximo dentro de 5 min, 0 después de 30 min) más densidad de intersecciones | Ninguno específico de discapacidad | API solo para **EE. UU. y Canadá**; requiere clave; 5.000 llamadas al día en la versión gratuita [L, términos de Walk Score] |
| **ITDP Pedestrians First / Atlas** | People Near Services (escuela y salud a ≤1 km), People Near Frequent Transit (≤500 m), Car‑Free Places (≤100 m), tamaño de manzana y densidad. Explícitamente "para guaguas, niños pequeños y **sus cuidadores**" | Cuidados y Marcha (proximidad); no la calidad de la vereda | Atlas global con más de 1.000 áreas metropolitanas [L]; código abierto en GitHub |
| **Índices de caminabilidad chilenos** | Ejemplo: el *Índice de caminabilidad en el Gran Concepción* (UdeC), con 709 encuestas y **4 perfiles de peatón** con índices diferenciados | Precedente metodológico directo de los lentes | [L] repositorio UdeC |
| **Auditorías de barrio (CEDEUS, Scielo 2020)** | Caminatas comentadas y barreras estructurales (el área caminable real es un tercio de la euclidiana) | General | [L] |
| **Ficha IDA y Sello Chile Inclusivo (SENADIS)** | Edificios públicos | Física; lo comunicacional es declarativo | [V] estructura |

### 2.4 Necesidades por grupo (síntesis; el detalle está en la matriz de la sección 4.4)

| Grupo | Necesidades urbanas clave | Barreras frecuentes | Indicadores medibles representativos |
|---|---|---|---|
| Silla de ruedas | Continuidad, rebajes, entrada a nivel, ascensor, baño, abordaje del transporte | Escalón de acceso, rebaje ausente, vereda angosta, paradero sin plataforma | % de cruces con rebaje en ambos extremos; % de edificios con acceso sin escalones; % de paraderos accesibles |
| Bastón, muletas, andador, baja resistencia | Descanso, pasamanos, superficie pareja, tiempo de cruce | Distancias largas sin bancas, resaltes, escaleras sin pasamanos | Distancia máxima entre asientos; % de escaleras con pasamanos; segundos de verde por metro |
| Ceguera | Guía y alerta táctil, semáforo sonoro y vibratorio, altura libre de 2,10 m, información audible | Rebaje sin alerta, obstáculos aéreos, semáforo solo visual | % de rebajes con alerta podotáctil; % de cruces semaforizados con señal sonora |
| Baja visión | Contraste, iluminación, señalética legible | Bordes sin contraste, reflejos, letra pequeña | % de escaleras con banda de contraste; luminancia de las rutas |
| Sordera (usuarios de LSCh) | Intérprete o videointerpretación, información visual, alarmas luminosas | Atención solo oral, avisos solo por altavoz | % de servicios con intérprete; % de estaciones con información visual en tiempo real |
| Hipoacusia | Bucle magnético, control acústico | Ruido, mesones con vidrio | % de mesones con bucle |
| Sordoceguera | Vibración en el pulsador, guía táctil, guía‑intérprete | Señales en un solo canal | % de cruces con vibración |
| Intelectual | Pictogramas, lectura fácil, trato y procedimientos simples | Señalética compleja, trámites confusos | % de edificios con señalética con pictogramas |
| Cognitiva (demencia, TDA, daño cerebral) | Hitos, consistencia, tolerancia al error, puntos de ayuda | Entornos homogéneos, cruces complejos | Fase peatonal exclusiva; puntos de ayuda por km² |
| Psicosocial | Seguridad percibida, pausa, trato sin estigma | Aglomeración, trato inadecuado | % de rutas iluminadas; discriminación en la vía pública (ENDIDE) |
| TEA y sensibilidad sensorial | Baja estimulación, anticipación, acompañante | Ruido, luces, incertidumbre | % de equipamientos con sala de calma u horario silencioso (sin dato) |
| Habla y comunicación | Canal escrito o alternativo, también en emergencias | Atención y emergencias solo por voz | % de servicios con canal por texto |
| Múltiple | **Cadena** completa origen‑destino | Basta un eslabón roto | % de recorridos sin ningún bloqueante para el perfil |
| Personas mayores | Proximidad de servicios, bancas, cruces lentos, alternativa a lo digital | Distancia, velocidad del tránsito, trámites solo en línea | % de personas de 65+ a ≤500 m de salud primaria, farmacia, paradero y área verde |
| Movilidad temporal (coche, embarazo, lesión, maletas) | Las mismas que Ruedas, más bancas y baños | Escalones, rebajes, ascensor fuera de servicio | Se reutilizan los indicadores de Ruedas |
| Cuidadores | Mudadores, espacio para dos, espera con asiento, proximidad de salud | Sin mudador o solo en el baño de mujeres | % de baños con mudador; tiempo accesible al CESFAM |
| Discapacidad no visible (dolor, fatiga, incontinencia) | Baños públicos y asientos | Ausencia de baños | Distancia al baño público más cercano |

---

## 3. Fuentes verificadas

Fecha de consulta de todas las fuentes: 2026-12-05.

| # | Fuente | Organismo | URL exacta | Clase | Nota |
|---|---|---|---|---|---|
| 1 | Microdatos ENDIDE 2022 (STATA, 10,9 MB) y libro de códigos | MDSF, Observatorio Social / SENADIS / SENAMA | https://bid-ckan.ministeriodesarrollosocial.gob.cl/dataset/base-datos-endide-2022 | **A** | Descargado y procesado; reproduce las cifras oficiales |
| 2 | Presentación de resultados ENDIDE 2022, población adulta | MDSF | https://observatorio.ministeriodesarrollosocial.gob.cl/storage/docs/endide/230128_Resultados_ENDIDE_2022(Poblacion-adulta).pdf | B | 17,6 %; 9,8 % en dependencia |
| 3 | III ENDISC 2022, NNA (SENADIS) | SENADIS | https://www.senadis.gob.cl/descarga/i/7381 | B | Condiciones por tipo en NNA (coinciden con mi cálculo) |
| 4 | Censo 2024, presentación de la 4.ª entrega | INE | https://censo2024.ine.gob.cl/wp-content/uploads/2025/06/PRESENTACION-NACIONAL_4_CPV2024.pdf | B | 11,1 %, 1.950.388 personas |
| 5 | Censo 2024, síntesis de resultados (dic. 2025) | INE | https://censo2024.ine.gob.cl/wp-content/uploads/2025/12/sintesis_resultados_censo2024.pdf | B | Tablas 20 y 21; sin desglose por dominio |
| 6 | Resultados de discapacidad del Censo 2024 | SENADIS | https://www.senadis.gob.cl/descarga/i/7962 | B | Preguntas WG; nota metodológica |
| 7 | Censo 2024 y discapacidad (desglose por dominio) | Corporación Ciudad Accesible | https://www.ciudadaccesible.cl/censo-2024-y-discapacidad-chile/ | C | Cifras por dominio **secundarias** |
| 8 | Censo 2024 vs. ENDIDE | Fundación ConTrabajo | https://fundacioncontrabajo.cl/blog/cultura-inclusiva/datos-censo-2024-vs-endide/ | C | Mismas cifras por dominio |
| 9 | REDATAM Censo 2024 | INE | https://redatam.ine.gob.cl/redbin/RpWebEngine.exe/Portal?BASE=CENSO_2024&lang=esp | E | Enlace hallado en censo2024.ine.gob.cl/resultados; no probé consultas |
| 10 | WG Short Set (preguntas) | Washington Group / NCHS | https://www.cdc.gov/nchs/data/washington_group/WG_Short_Measure_on_Disability.pdf | A (método) | — |
| 11 | WG‑SS, especificaciones de las preguntas | Washington Group | https://www.washingtongroup-disability.com/fileadmin/uploads/wg/Documents/Events/17/WG-Document-4-The-Washington-Group-Short-Set-on-Functioning-Question-Specifications.pdf | A (método) | — |
| 12 | Manual de calificación y certificación de la discapacidad 2022 (IVADEC) | MINSAL (copia en sitio de terceros) | https://milicenciamedica.cl/assets/pdf/MANUAL_CALIFICACION_Y_CERTIFICACION_DISCAPACIDAD_2022.pdf | B/E | Copia no oficial; falta ubicar la URL de minsal.cl |
| 13 | Decreto 47/2013 MINSAL (reglamento de calificación) | BCN | https://www.bcn.cl/leychile/navegar?idNorma=1055217 | B | — |
| 14 | Ley 20.422 | BCN | https://www.bcn.cl/leychile/navegar?idNorma=1010903 | B | Texto vía Croma `extract_markdown` (effort max) |
| 15 | Ley 21.545 (TEA) | BCN / Croma | https://www.bcn.cl/leychile/navegar?idNorma=1190123 | B | Arts. 3, 7, 20 y 24 vía `leychile_articles_search` |
| 16 | DS 50/2015 MINVU (modifica la OGUC) | BCN / Croma / MINVU | https://www.bcn.cl/leychile/navegar?idNorma=1088117 ; https://www.minvu.gob.cl/wp-content/uploads/2019/05/DS-N-50-2015-Accesibilidad-Universal-OGUC.pdf | B | Texto del artículo primero (65 mil caracteres) |
| 17 | CDPD (texto en español) | ONU / OHCHR | https://www.ohchr.org/es/instruments-mechanisms/instruments/convention-rights-persons-disabilities | B | Arts. 2, 5 y 9 |
| 18 | Principios del diseño universal 2.0 | NC State, Center for Universal Design | https://design.ncsu.edu/research/center-for-universal-design/ | B | — |
| 19 | ISO 21542:2021 (resumen) | ISO | https://www.iso.org/standard/71860.html | E | Norma de pago; solo leí el resumen |
| 20 | NCh 3269:2013 y NCh 3271:2012 | INN | https://ecommerce.inn.cl/nch3269201345796 ; https://ecommerce.inn.cl/nch3271201245788 | E | De pago ($47.600 c/u) |
| 21 | UNE 170001‑1 (DALCO) | Junta de Andalucía / UNE | https://www.juntadeandalucia.es/organismos/turismojusticiadesregulacionyadministracionlocal/areas/turismo/calidad-turistica/calidad/paginas/norma-une-170001.html | B | Definiciones DALCO |
| 22 | Guía de soluciones accesibles (2018) | MINVU | https://csustentable.minvu.gob.cl/wp-content/uploads/2018/08/GUIA-ACCESIBILIDAD.pdf | B | — |
| 23 | Diseño Universal en el Espacio Público, cap. 3 | SERVIU RM / MINVU | https://pavimentacion.metropolitana.minvu.cl/doc/MPALL/mpall3docs/Cap%203%20Diseno%20Universal%20en%20el%20Espacio%20Publico.pdf | B | No lo leí completo |
| 24 | Manual de Accesibilidad Universal (cap. I) | Corporación Ciudad Accesible | https://www.ciudadaccesible.cl/wp-content/uploads/2011/08/Cap%C3%ADtulo-I-%E2%80%93-Principios-Generales.pdf | B | Cadena de accesibilidad; 7 principios |
| 25 | Ficha 18: Información y Señalización Accesibles | Ciudad Accesible | https://www.ciudadaccesible.cl/wp-content/uploads/2021/04/Ficha-18-Informacion-y-Senalizacion-Accesibles_2021.pdf | B | — |
| 26 | Informe General de Accesibilidad 2018 (Ficha IDA) | SENADIS | https://www.senadis.gob.cl/descarga/i/6661/documento | B | 814 servicios; estructura de la ficha |
| 27 | Medidas de Accesibilidad e Inclusión | SENADIS | https://www.senadis.gob.cl/descarga/i/3408/documento | B | Bucle magnético, ruido, formatos |
| 28 | PROWAG, regla final (36 CFR 1190) | US Access Board / eCFR | https://www.ecfr.gov/current/title-36/chapter-XI/part-1190 | B | — |
| 29 | Project Sidewalk, API v3 (ciudades, estadísticas, etiquetas) | U. Washington Makeability Lab | https://sidewalk-sea.cs.washington.edu/v3/api/cities ; https://sidewalk-santiago.cs.washington.edu/v3/api/overallStats ; https://sidewalk-rancagua.cs.washington.edu/v3/api/overallStats | **C** | Abierta, sin clave |
| 30 | Project Sidewalk (CHI 2019) | U. Washington | https://makeabilitylab.cs.washington.edu/media/publications/Saha_ProjectSidewalkAWebBasedCrowdsourcingToolForCollectingSidewalkAccessibilityDataAtScale_CHI2019.pdf | B (método) | Precisión por tipo de etiqueta |
| 31 | OpenStreetMap, API 0.6 (recorte del centro de Santiago) | OSMF | https://api.openstreetmap.org/api/0.6/map?bbox=-70.655,-33.445,-70.645,-33.435 | **C** | 5,8 MB, 5.765 objetos con etiquetas |
| 32 | Wiki de OSM (existencia de claves) | OSM | https://wiki.openstreetmap.org/wiki/Key:tactile_paving (y otras 26 claves) | C | Ver `osm_wiki_keys_check.txt` |
| 33 | Red Movilidad (GTFS) vía Croma | DTPM / Croma | herramienta `red_movilidad_stops_search` | A | `wheelchair_boarding` |
| 34 | Walk Score API y metodología | Walk Score | https://www.walkscore.com/professional/api.php ; https://www.walkscore.com/methodology/ | E | Solo EE. UU. y Canadá |
| 35 | ITDP Pedestrians First (métodos) | ITDP | https://pedestriansfirst.itdp.org/methods ; https://github.com/ITDP/pedestriansfirst | C/D | Indicadores modelados |
| 36 | Índice de caminabilidad del Gran Concepción (perfiles de peatón) | Universidad de Concepción | https://repositorio.udec.cl/server/api/core/bitstreams/91b4e0b9-837b-4c0c-b13a-677f9e4dca94/content | D | Precedente de índices por perfil |
| 37 | Barreras estructurales en la caminabilidad (Santiago) | Revista INVI / Scielo | https://www.scielo.cl/scielo.php?pid=S0718-669X2020000200118&script=sci_arttext&tlng=pt | D | — |
| 38 | Librería Ilustrada de la CIF (factores ambientales e1) | (sitio de terceros) | http://www.icfillustration.com/icfil_spn/e/e1.html | C | Falta una fuente OMS primaria |

---

## 4. Datos efectivamente disponibles

### 4.1 Prevalencia por tipo en Chile (cifras verificadas)

**A. ENDIDE 2022, adultos de 18 años o más.** Cálculo propio ponderado con `fexp` sobre los microdatos oficiales. Valida contra la cifra oficial: 17,6 %, 15.355.960 adultos.

| Condición permanente o de larga duración autodeclarada (variable `c28_*`) | % del total de adultos | % entre adultos con discapacidad | Adultos (expandido) |
|---|---|---|---|
| Dificultad física y/o de movilidad | 9,6 | 38,0 | 1.472.949 |
| Ceguera o dificultad para ver aun con lentes | 3,6 | 9,9 | 559.490 |
| Dificultad psiquiátrica | 2,0 | 6,4 | 309.176 |
| Dificultad mental o intelectual | 1,8 | 6,8 | 279.887 |
| Sordera o dificultad para oír aun con audífono | 1,8 | 5,8 | 279.148 |
| Dificultad psicosocial | 1,3 | 4,7 | 197.979 |
| Mudez o dificultad en el habla | 0,9 | 3,6 | 137.043 |
| Ninguna de estas condiciones | 84,1 | **48,9** | — |
| Dos o más de estas condiciones (proxy de discapacidad múltiple) | — | 15,8 | — |

Lectura: casi la mitad de los adultos con discapacidad **no declara ninguna de las siete condiciones**. La discapacidad se mide por desempeño (dolor, fatiga, enfermedad crónica, envejecimiento), no por diagnóstico. Esto refuerza el lente "Marcha y fatiga" y la categoría de discapacidad no visible.

Otras condiciones (`c26_*`, % de adultos): autismo 0,3; demencia 0,7 (2,8 % en personas de 60+); ceguera 0,8; pérdida de visión 28,0; sordera 1,3; pérdida de audición 7,0; sordoceguera 0,2; síndrome de Down 0,1.

**Ayudas técnicas que usan los adultos** (`fa55_*`):

| Ayuda | % de PcD | % de adultos 60+ | Adultos (expandido) |
|---|---|---|---|
| Anteojos o lentes de contacto | 61,7 | 73,1 | 7.605.859 |
| Muleta o bastón | 14,0 | 10,6 | 517.037 |
| **Silla de ruedas** | **8,1** | 4,7 | **229.625** |
| Audífonos | 4,8 | 6,6 | 290.197 |
| Andador | 4,3 | 3,2 | 129.150 |
| Bastón blanco o guiador | 3,1 | 2,5 | 114.985 |
| Lupa | 1,4 | 1,1 | 63.311 |
| Ninguna | 27,7 | 20,4 | — |

Necesidad no cubierta entre las PcD (`fa57_*`, "no la usa, pero la necesita"): audífonos 6,0 %, muleta o bastón 3,5 %, bastón blanco 1,5 %, silla de ruedas 1,1 %.

**Barreras del entorno por perfil.** % que responde "difícil" o "muy difícil" a "¿En qué medida le hacen fácil o difícil…?" (`fa1`–`fa6`, sin contar "no sabe" ni "no responde"):

| Perfil (n muestral) | Espacios públicos | Tiendas del barrio | Transporte público | Vivienda | Servicios de salud | Entorno donde vive |
|---|---|---|---|---|---|---|
| Sin discapacidad (24.238) | 6,0 | 6,8 | 10,1 | 1,9 | 10,6 | 5,3 |
| Con discapacidad (5.772) | 36,1 | 38,6 | 50,0 | 15,4 | 39,6 | 23,0 |
| Discapacidad severa (3.917) | 46,5 | 48,3 | 59,4 | 20,6 | 46,6 | 28,1 |
| 60 años o más (9.171) | 20,6 | 22,5 | 28,5 | 7,5 | 21,9 | 12,2 |
| Usa silla de ruedas (517) | 76,3 | 83,1 | **90,0** | 48,1 | 60,4 | 43,7 |
| Usa muleta, bastón o andador (1.396) | 49,1 | 50,6 | 68,5 | 24,0 | 43,7 | 26,4 |
| Usa bastón blanco (299) | 49,2 | 53,6 | 63,9 | 23,3 | 43,2 | 31,9 |
| Usa audífonos (736) | 26,2 | 31,6 | 39,0 | 10,5 | 27,0 | 15,2 |
| Condición: física o movilidad (3.360) | 40,9 | 43,7 | 56,8 | 20,4 | 40,8 | 25,6 |
| Condición: habla (292) | 50,7 | 57,1 | 62,3 | 26,0 | 46,7 | 33,1 |
| Condición: mental o intelectual (566) | 49,0 | 54,3 | 59,4 | 18,0 | 46,6 | 25,7 |
| Condición: psicosocial (354) | 41,9 | 43,9 | 48,8 | 16,4 | 39,8 | 28,3 |
| Condición: psiquiátrica (558) | 35,2 | 31,2 | 38,4 | 14,8 | 31,6 | 24,5 |
| Condición: sordera u oír (688) | 35,8 | 39,4 | 49,6 | 15,7 | 33,3 | 20,7 |
| Condición: ceguera o ver (1.262) | 30,2 | 33,0 | 42,2 | 12,3 | 31,3 | 19,5 |
| Autismo (72, **muestra pequeña**) | 37,0 | 39,0 | 46,4 | 12,9 | 36,6 | 29,3 |

**Composición de quienes enfrentan barreras.** De los 1.683.698 adultos que encuentran difíciles los **espacios públicos**: 10,0 % usa silla de ruedas, 16,3 % usa muleta, bastón o andador, 9,7 % tiene una condición visual, 7,9 % intelectual, 9,1 % psiquiátrica o psicosocial y 5,7 % auditiva. El 42,4 % tiene 60 años o más y el 55,9 % es PcD. El **49,6 %** no usa ayudas de movilidad ni declara ninguna condición permanente. En el **transporte público** (2.556.260 adultos): 7,6 % usa silla de ruedas y 38,8 % tiene 60 o más años. Fuente: `scratch/03/endide_agregados_barreras_composicion.json`.

**B. ENDIDE 2022, NNA de 2 a 17 años** (cálculo propio; valida contra el 14,7 % oficial y la lámina 3.2 de SENADIS):

- Entre los NNA con discapacidad: psicosocial 14,4 %, mental o intelectual 12,2 %, habla 9,4 %, psiquiátrica 5,7 %, física o movilidad 4,8 %, visión 4,1 % y audición 1,1 %. En los niños, **lo motor es minoritario**.
- Autismo autodeclarado (`n29_19`): 2,9 % de los NNA (≈114.497; n = 163). El 14,0 % de los NNA con discapacidad declara autismo.

**C. Censo 2024 (WG‑SS, 5 años o más).** 11,1 % con discapacidad [V INE]; 32,6 % en el grupo de 65+; regiones con más prevalencia: Ñuble 15,3 %, La Araucanía 13,3 % y Maule 13,1 % [V INE]. Por dominio [L, secundaria]: caminar 5,2 % (908.712), ver 4,8 % (847.000), recordar o concentrarse 2,8 % (498.237), oír 2,3 % (399.070), autocuidado 1,7 % (302.103) y comunicarse 1,1 % (199.711).

**Advertencia de comparabilidad:** ENDIDE (17,6 % de adultos, Encuesta Modelo de Discapacidad) y el Censo (11,1 % de 5+, WG‑SS) usan instrumentos distintos y **no se deben comparar** como tendencia. El Censo sirve para la **geografía** (comuna); ENDIDE, para la **profundidad** (barreras por perfil, a nivel nacional y regional).

### 4.2 Datos de oferta (entorno) por lente

| Lente | Datos abiertos que existen | Densidad observada (muestra del centro de Santiago, ≈1 km²) | Vacío |
|---|---|---|---|
| Ruedas | OSM `kerb`, `wheelchair`, `width`, `surface`, `smoothness`, `incline`, `entrance`, `step_count`, `highway=elevator`, `toilets:wheelchair`; GTFS `wheelchair_boarding`; Project Sidewalk (Santiago y Rancagua); Ficha IDA (agregado 2018) | `kerb`: 15 de 207 cruces; `wheelchair` en 36 de 1.146 POI (3,1 %; 41 `yes`, 3 `limited`, 21 `no` en todos los objetos); `width` en 0 de 363 vías peatonales; `surface` en 49 de 363; 5 ascensores; paraderos de bus con `wheelchair` en 0 de 40 | Medio a alto |
| Marcha y fatiga | OSM `amenity=bench`, `backrest`, `handrail`, `incline`, `amenity=toilets`; modelos de elevación (agentes 06 y 08) | 79 bancas; pasamanos en 6 de 34 escaleras; `incline` en 7 de 363 vías; 6 baños; bancas en 8 de 40 paraderos | Medio |
| Visión | OSM `tactile_paving`, `traffic_signals:sound`, `traffic_signals:vibration`, `traffic_signals:arrow`, `tactile_writing`, `information=tactile_map`, `lit`; Project Sidewalk ("missing tactile warning", "APS") | `tactile_paving` en **0** cruces y 0 paraderos; `traffic_signals:sound` en 5 cruces (1 `yes`, 4 `no`); vibración en 3 (todos `no`); braille 0; `lit` en 59 de 363 vías | **Alto** |
| Audición y comunicación | OSM `hearing_loop`, `passenger_information_display`, `departures_board`; Ficha IDA "Políticas inclusivas" (lengua de señas, declarativo) | `hearing_loop` 0; pantallas en paraderos 0 de 40 | **Muy alto** |
| Comprensión | Ninguna etiqueta específica; proxies: geometría de la red, `maxspeed`, fases semafóricas | — | **Casi total** |
| Sensorial y calma | No hay clave OSM documentada (`sensory_friendly`: 404 en la wiki); proxies: parques (`leisure=park`), `lit`, mapas de ruido (NV) | — | **Casi total** |
| Cuidados | OSM `changing_table`, `amenity=toilets`; ITDP People Near Services; estructura etaria del Censo | `changing_table` 0 | Alto |

Nota: la muestra es un solo km² del centro histórico. **No es representativa de Chile.** Los conteos nacionales con taginfo fallaron (HTTP 429) y con Overpass también (ver la sección 5).

### 4.3 Los siete lentes de accesibilidad (propuesta)

| Lente | Perfiles que agrupa | Población de referencia (para ponderar impacto) | Pregunta que responde | Indicadores núcleo | Datos hoy |
|---|---|---|---|---|---|
| **1. Ruedas** | Silla de ruedas (manual o eléctrica), scooter, coche de bebé, carro, maleta, lesión con silla | 229.625 adultos en silla de ruedas (ENDIDE) más usuarios temporales y cuidadores con coche (NV) | ¿Puedo llegar y entrar sin escalones? | Rebajes en ambos extremos del cruce; ancho libre ≥1,20 m; acceso sin escalones; ascensor; baño accesible; abordaje del transporte | Parciales |
| **2. Marcha y fatiga** | Bastón, muletas, andador, personas mayores, embarazo, dolor crónico, enfermedad respiratoria o cardíaca | Censo: dificultad para caminar 908.712 [L]; ENDIDE: muleta o bastón 517.037 y andador 129.150; personas de 65+ (agente 02) | ¿Puedo hacerlo sin agotarme ni caerme? | Distancia entre asientos; pendiente; pasamanos; resaltes; tiempo de cruce; proximidad de servicios | Parciales |
| **3. Visión** | Ceguera, baja visión, sordoceguera | Censo: ver 847.000 [L]; ENDIDE: condición visual 559.490 y bastón blanco 114.985 | ¿Puedo orientarme y cruzar con seguridad sin ver bien? | Alerta podotáctil en rebajes; semáforo sonoro y vibratorio; obstáculos aéreos; contraste; iluminación | Muy escasos |
| **4. Audición y comunicación** | Sordos usuarios de LSCh, hipoacusia, dificultad del habla | Censo: oír 399.070 y comunicarse 199.711 [L]; ENDIDE: audífonos 290.197 | ¿Me entero de lo que pasa y me puedo comunicar? | Información visual en tiempo real; bucle magnético; intérprete o videointerpretación; canal de emergencia por texto | Casi nulos |
| **5. Comprensión** | Discapacidad intelectual, demencia, daño cerebral, TDA, baja alfabetización, idioma | Censo: recordar 498.237 [L]; ENDIDE: intelectual 279.887 y demencia en 60+ 2,8 % | ¿Entiendo dónde estoy y qué hacer? | Pictogramas y lectura fácil; consistencia de la señalética; cruces simples; puntos de ayuda | Nulos (requiere auditoría) |
| **6. Sensorial y calma** | TEA, sensibilidad sensorial, psicosocial y psiquiátrica, ansiedad | NNA con TEA 2,9 % (≈114 mil); adultos psiquiátricos 309.176 y psicosociales 197.979 (con traslape) | ¿Puedo estar aquí sin sobrecarga ni miedo? | Ruido (dB); zonas o horarios de calma; información anticipatoria; iluminación; espacios de pausa | Nulos; el ruido está por verificar |
| **7. Cuidados** | Cuidadores, acompañantes, familias con niños pequeños, personas con dependencia | 9,8 % de adultos en situación de dependencia (1.498.977) [V ENDIDE]; cuidadores (módulo ENDIDE) | ¿Puedo acompañar o cuidar a alguien en este trayecto? | Mudadores; espacio para dos; espera con asientos; proximidad de salud y rehabilitación; transporte a demanda | Escasos |

Reglas de diseño de los lentes:

- **Sin puntaje único.** Cada lente muestra el estado de sus bloqueantes (presente, ausente, parcial, desconocido o no aplica), el **% de cobertura de datos** y la **confianza**: observado, declarado o normativo.
- **Eslabón más débil.** Una ruta es "apta" para un lente solo si no tiene **ningún bloqueante ausente**. Si hay bloqueantes "desconocidos", la ruta queda "sin determinar", no "apta".
- **Lentes combinables** para la discapacidad múltiple, por ejemplo Visión + Audición para la sordoceguera.
- **Ponderación de impacto:** se multiplica el déficit por la población del dominio en la comuna (Censo WG, si REDATAM entrega el desglose; ver la sección 11) y por la tasa de barrera de ENDIDE para ese perfil.

### 4.4 Matriz necesidad → característica requerida

La matriz completa tiene 55 filas. Las columnas son: grupo, lente, necesidad, barrera, característica requerida, ámbito, indicador medible, fuente de datos, criticidad y referencia. Archivos reutilizables: `research/scratch/03/matriz_necesidades.csv` y `matriz_necesidades.json`, generados por `build_matrix.py`. Distribución: criticidad bloqueante 16, dificulta 31 e incomoda 8; ámbito edificio 17, calle 11, cruce 8, espacio público 8, información o digital 6 y transporte 5.

Vista resumida (los textos completos están en el bloque CSV que sigue):

| id | grupo | lente | necesidad | barrera | característica requerida | ámbito | indicador medible | fuente de datos | criticidad |
|---|---|---|---|---|---|---|---|---|---|
| M01 | Física/motora: silla de ruedas | Ruedas | Desplazarse por la vereda sin interrupción | Vereda angosta, postes, autos, comercio en vereda | Ruta accesible continua ≥1,20 m × 2,10 m sin obstáculos | calle | % de tramos con ancho libre ≥1,20 m; obstáculos por km | OSM `footway=sidewalk` + `width`, `sidewalk:width`; IMAGEN (Project Sidewalk Obstacle); INSPECCIÓN | bloqueante |
| M02 | Física/motora: silla de ruedas | Ruedas | Bajar y subir de la vereda en el cruce | Solera sin rebaje o con resalte | Rebaje: largo ≤1,5 m, pendiente ≤12 %, encuentro con calzada 0 cm (máx. 1 cm) | cruce | % de cruces con rebaje en ambos extremos; % con resalte 0 cm | OSM `kerb=lowered\|flush\|raised`, `kerb:height`; IMAGEN (CurbRamp/NoCurbRamp); INSPECCIÓN | bloqueante |
| M03 | Física/motora: silla de ruedas | Ruedas | Superficie rodable | Baldosas sueltas, raíces, tierra, adoquín, grietas | Pavimento estable, homogéneo y antideslizante | calle | % de tramos pavimentados con `smoothness` ≥ intermediate; problemas por km | OSM `surface`, `smoothness`; IMAGEN (SurfaceProblem); INSPECCIÓN | dificulta |
| M04 | Física/motora: silla de ruedas | Ruedas | Pendientes manejables | Calles y rampas con pendiente excesiva | Pendiente longitudinal y transversal acotada; rampas con descansos y pasamanos | calle | % de tramos con pendiente >8 % (MDE); pendiente transversal >2 % en rebajes | OSM `incline`; MDE derivado; INSPECCIÓN | dificulta |
| M05 | Física/motora: silla de ruedas | Ruedas | Entrar al edificio | Escalón de acceso, puerta angosta o giratoria | Acceso a nivel o con rampa; puerta con ancho libre suficiente | edificio | % de edificios de uso público sin escalones en el acceso; n.º de escalones | OSM `entrance` + `wheelchair`, `step_count`, `door:width`, `automatic_door`; OFICIAL Ficha IDA (Ingreso); IMAGEN de fachada | bloqueante |
| M06 | Física/motora: silla de ruedas | Ruedas | Moverse entre pisos | Atención en pisos superiores sin ascensor | Ascensor conectado a la ruta accesible o atención en el primer piso | edificio | % de servicios en pisos superiores con ascensor | OSM `highway=elevator`, `building:levels`; OFICIAL Ficha IDA (Ascensores) | bloqueante |
| M07 | Física/motora: silla de ruedas | Ruedas | Usar el baño | Sin baño accesible | Baño accesible con giro y transferencia | edificio | % de edificios y espacios públicos con baño accesible | OSM `toilets:wheelchair`; OFICIAL Ficha IDA (SS.HH.) | bloqueante |
| M08 | Física/motora: silla de ruedas | Ruedas | Subir al transporte público | Paradero sin plataforma, rampa del bus inoperante, estación sin ascensor | Paradero accesible conectado; estación con ascensor; vehículo con rampa | transporte | % de paraderos y estaciones con `wheelchair_boarding=accessible`; % de la flota con rampa | OFICIAL GTFS Red Movilidad; OSM `highway=bus_stop` + `wheelchair`; INSPECCIÓN | bloqueante |
| M09 | Física/motora: silla de ruedas | Ruedas | Estacionar cerca | Sin estacionamiento reservado | Estacionamiento para PcD conectado a la ruta accesible | edificio | N.º de estacionamientos PcD por destino; distancia al acceso | OSM `capacity:disabled`, `parking_space=disabled`; OFICIAL Ficha IDA | dificulta |
| M10 | Física/motora: silla de ruedas | Ruedas | Alcanzar mesones y botones | Mesones y botoneras altos | Elementos a altura alcanzable sentado, con espacio para las rodillas | edificio | % de puntos de atención con mesón bajo | OFICIAL Ficha IDA; INSPECCIÓN | dificulta |
| M11 | Marcha con bastón, muletas o andador | Marcha y fatiga | Descansar en el trayecto | Largas distancias sin asientos | Bancas con respaldo y apoyabrazos a intervalos regulares | espacio público | Distancia máxima entre asientos; % de paraderos con asiento | OSM `amenity=bench`, `backrest`, `armrest`; `bus_stop` + `bench`; IMAGEN | dificulta |
| M12 | Marcha con bastón, muletas o andador | Marcha y fatiga | Subir escaleras con apoyo | Sin pasamanos, peldaños irregulares | Pasamanos a ambos lados; peldaños homogéneos; rampa alternativa | calle | % de escaleras con pasamanos; % con rampa | OSM `highway=steps` + `handrail`, `ramp`, `step_count` | dificulta |
| M13 | Marcha con bastón, muletas o andador | Marcha y fatiga | Cruzar a tiempo | Verde peatonal corto; cruces largos | Tiempo calibrado a marcha lenta; refugio en cruces largos | cruce | Segundos de verde por metro; % de cruces de más de 4 pistas con refugio | OFICIAL UOCT (NV); OSM `crossing:island`, `lanes` | dificulta |
| M14 | Marcha con bastón, muletas o andador | Marcha y fatiga | No caer | Resaltes, piso resbaladizo, pozas | Pavimento antideslizante sin resaltes; buen drenaje | calle | Resaltes >1 cm por km; % de rebajes con pozas | IMAGEN (etiquetas de Project Sidewalk "height difference", "pooled water"); INSPECCIÓN | dificulta |
| M15 | Destreza manual o talla baja | Ruedas | Operar puertas y máquinas | Pomos, botones duros, pantallas táctiles | Manillas de palanca, baja fuerza, puertas automáticas | edificio | % de accesos con puerta automática | OSM `automatic_door`; INSPECCIÓN | incomoda |
| V01 | Visual: ceguera | Visión | Orientarse en la vereda | Sin guía; mobiliario en la línea de guía | Huella podotáctil de guía (alto flujo o >3 m); línea de fachada despejada | calle | % de veredas de alto flujo con huella continua | OSM `tactile_paving` en `footway`; IMAGEN; INSPECCIÓN | dificulta |
| V02 | Visual: ceguera | Visión | Detectar el borde de la calzada | Rebaje sin alerta | Podotáctil de alerta de 0,4–0,8 m antes de cada rebaje | cruce | % de rebajes con alerta podotáctil | OSM `tactile_paving` en `crossing`/`kerb`; IMAGEN ("missing tactile warning") | bloqueante |
| V03 | Visual: ceguera | Visión | Saber cuándo cruzar | Semáforo solo visual | Semáforo sonoro y vibratorio; pulsador con braille y flecha | cruce | % de cruces semaforizados con señal sonora | OSM `traffic_signals:sound`, `:vibration`, `:arrow`; OFICIAL UOCT o municipal (NV); IMAGEN (APS) | bloqueante |
| V04 | Visual: ceguera | Visión | No golpearse en altura | Toldos, letreros, ramas o bajo escaleras bajo 2,10 m | Altura libre ≥2,10 m; voladizos detectables a nivel de piso | calle | Obstáculos aéreos <2,10 m por km | IMAGEN; INSPECCIÓN (sin etiqueta OSM específica) | bloqueante |
| V05 | Visual: ceguera | Visión | Identificar el paradero y el bus | Sin información audible ni táctil | Alerta podotáctil, información audible o por app | transporte | % de paraderos con `tactile_paving`; % con información en tiempo real accesible | OSM `bus_stop` + `tactile_paving`, `passenger_information_display`, `departures_board`; GTFS‑RT (NV) | dificulta |
| V06 | Visual: ceguera | Visión | Leer la información del edificio | Señalética solo visual | Braille y altorrelieve; planos táctiles; personal de apoyo | edificio | % de edificios con braille o plano táctil | OSM `tactile_writing`, `information=tactile_map`; INSPECCIÓN | dificulta |
| V07 | Visual: ceguera | Visión | Usar ascensores | Botonera sin braille; sin aviso de piso | Botonera táctil y aviso audible de piso | edificio | % de ascensores con aviso audible | INSPECCIÓN | dificulta |
| V08 | Visual: baja visión | Visión | Distinguir bordes y obstáculos | Bajo contraste; mala iluminación | Contraste en peldaños, postes y bolardos; iluminación uniforme | calle | % de escaleras con banda de contraste; luminancia nocturna | OSM `lit` (parcial); IMAGEN; INSPECCIÓN con luxómetro | dificulta |
| V09 | Visual: baja visión | Visión | Leer señales y horarios | Letra pequeña, reflejos | Tipografía grande sans serif, alto contraste, acabado mate | información/digital | % de paraderos y edificios con información legible | INSPECCIÓN; IMAGEN | incomoda |
| A01 | Persona sorda usuaria de LSCh | Audición y comunicación | Recibir atención | Atención solo oral | Intérprete de LSCh presencial o por video; atención por texto | edificio | % de servicios con intérprete o videointerpretación | OFICIAL Ficha IDA "Políticas inclusivas" (declarativo); Sello Chile Inclusivo | bloqueante |
| A02 | Hipoacusia, audífono o implante | Audición y comunicación | Escuchar en mesones y salas | Ruido, reverberación, vidrios | Bucle magnético; control acústico | edificio | % de mesones con bucle magnético | OSM `hearing_loop`; INSPECCIÓN | dificulta |
| A03 | Sorda o hipoacúsica | Audición y comunicación | Recibir avisos y alarmas | Avisos solo por altavoz | Información visual redundante; alarmas luminosas | transporte | % de estaciones con información visual en tiempo real; % de edificios con alarma visual | OSM `passenger_information_display`, `departures_board`; INSPECCIÓN | bloqueante |
| A04 | Sorda o hipoacúsica | Audición y comunicación | Cruzar con seguridad | No oye los vehículos (incluidos los eléctricos) | Señal luminosa clara con cuenta regresiva | cruce | % de cruces con cuenta regresiva | OSM `traffic_signals:countdown`; INSPECCIÓN | dificulta |
| S01 | Sordoceguera | Visión + Audición | Cruzar y orientarse | Señal en un solo canal | Vibración en el pulsador; guía podotáctil; guía‑intérprete | cruce | % de cruces con vibración | OSM `traffic_signals:vibration`; INSPECCIÓN | bloqueante |
| I01 | Intelectual | Comprensión | Entender a dónde ir | Señalética compleja, sin pictogramas | Pictogramas y lectura fácil en los puntos de decisión | información/digital | % de edificios y estaciones con pictogramas y lectura fácil | INSPECCIÓN (sin dato abierto); IMAGEN | dificulta |
| I02 | Intelectual | Comprensión | Hacer trámites y usar el transporte | Procedimientos y máquinas confusos | Lenguaje claro, atención preferente, apoyo humano | edificio | % de servicios con protocolo de lenguaje claro | Ficha IDA "Políticas inclusivas" (declarativo); INSPECCIÓN | dificulta |
| I03 | Intelectual | Comprensión | Rutas predecibles | Trama confusa, sin hitos | Hitos visuales, códigos de color, rutas directas | espacio público | Densidad de intersecciones; existencia de un sistema de orientación | OSM (geometría derivada); INSPECCIÓN | incomoda |
| C01 | Cognitiva: demencia | Comprensión | No perderse | Entornos homogéneos, sin referencias | Hitos reconocibles, señalética consistente, puntos de ayuda | espacio público | Puntos de ayuda por km² | INSPECCIÓN; OSM `tourism=information` (parcial) | dificulta |
| C02 | Cognitiva: memoria o atención (TDA, daño cerebral) | Comprensión | Tolerancia al error en los cruces | Cruces de múltiples fases | Fase peatonal exclusiva, refugios, baja velocidad vehicular | cruce | % de cruces con fase exclusiva; velocidad máxima | OSM `maxspeed`; OFICIAL UOCT (NV) | dificulta |
| P01 | Psicosocial | Sensorial y calma | Sentirse seguro y poder retirarse | Aglomeración, inseguridad, sin lugares de pausa | Espacios de pausa, iluminación, vigilancia natural, baños | espacio público | Plazas tranquilas a <300 m; % de rutas iluminadas | OSM `leisure=park`, `lit`, `amenity=toilets`; SIEDU (NV) | dificulta |
| P02 | Psicosocial | Sensorial y calma | Trato sin discriminación | Estigma de los funcionarios | Protocolos y capacitación | edificio | % de PcD que declara discriminación en la vía pública o el transporte (ENDIDE `s19_*`) | OFICIAL ENDIDE 2022 (regional) | dificulta |
| N01 | TEA y sensibilidad sensorial | Sensorial y calma | Evitar la sobrecarga sensorial | Ruido, luces, multitudes | Zonas de calma, horarios de baja estimulación | edificio | % de grandes equipamientos con sala o horario de calma | Sin clave OSM (`sensory_friendly` da 404); INSPECCIÓN; declaración | dificulta |
| N02 | TEA | Sensorial y calma | Anticipar el entorno | Incertidumbre | Guías anticipatorias con fotos y pictogramas | información/digital | % de servicios con guía anticipatoria | INSPECCIÓN o digital (sin dato) | incomoda |
| N03 | TEA | Sensorial y calma | Ir acompañado | Acompañante no admitido | Permitir el acompañante o cuidador | edificio | % de servicios con protocolo de acompañamiento | Ley 21.545 (sin registro abierto, NV) | dificulta |
| N04 | Ruido (TEA, hipoacusia, psicosocial, mayores) | Sensorial y calma | Entorno de bajo ruido | Tránsito ruidoso | Calmado de tránsito, vegetación | calle | dB(A) diurnos y nocturnos por tramo | OFICIAL mapas de ruido MMA (NV); D: modelos | incomoda |
| H01 | Habla o comunicación | Audición y comunicación | Comunicarse en mesones y emergencias | Solo canal oral | Texto, tableros de comunicación, video | información/digital | % de servicios con canal por texto; emergencia por SMS o chat | INSPECCIÓN; OFICIAL (NV) | bloqueante |
| X01 | Múltiple | Todas | Cadena completa | Un eslabón roto corta el viaje | Continuidad vivienda‑vereda‑cruce‑paradero‑vehículo‑edificio | calle | % de recorridos origen‑destino sin bloqueantes para el perfil | Derivado (combinación de filas) | bloqueante |
| X02 | Múltiple o dependencia severa | Cuidados | Transporte puerta a puerta | Transporte regular inaccesible | Vehículo de acercamiento o transporte a demanda accesible | transporte | Cobertura del servicio a demanda por comuna | Programas municipales o de SENADIS (NV); Ficha IDA | bloqueante |
| O01 | Personas mayores | Marcha y fatiga | Caminar a los servicios | Distancias, pendientes, sin sombra ni asientos | Servicios a distancia caminable; bancas; sombra; baños | espacio público | % de personas de 65+ a ≤400–500 m de salud primaria, farmacia, paradero y área verde | Censo 2024 + catastros; OSM `amenity=pharmacy\|clinic`, `bench` | dificulta |
| O02 | Personas mayores | Marcha y fatiga | Cruzar con seguridad | Velocidad, verde corto | Baja velocidad, cruces largos con refugio | cruce | Velocidad máxima; segundos de verde por metro | OSM `maxspeed`, `crossing:island`; UOCT (NV) | dificulta |
| O03 | Personas mayores | Comprensión | Usar servicios digitalizados | Trámites solo en línea | Canal presencial alternativo; interfaces simples | información/digital | % de trámites con canal presencial; conformidad con WCAG | INSPECCIÓN; auditoría WCAG | dificulta |
| T01 | Movilidad temporal: coche, embarazo, lesión, carga | Ruedas | Circular con coche o carro | Escalones, falta de rebajes | Los mismos requisitos que la silla de ruedas | calle | Se comparte con M01 y M02 | OSM `kerb`, `width`, `surface`; IMAGEN | dificulta |
| T02 | Embarazo o lesión temporal | Marcha y fatiga | Descansar e ir al baño | Sin asientos ni baños | Bancas y baños en las rutas | espacio público | Baños por km²; distancia entre asientos | OSM `amenity=toilets`, `amenity=bench` | incomoda |
| T03 | Movilidad temporal o maletas | Ruedas | Usar estaciones | Ascensor inexistente o fuera de servicio | Ascensores operativos con estado publicado | transporte | % del tiempo con ascensores operativos | OFICIAL (API NV); OSM `highway=elevator` | dificulta |
| K01 | Cuidadores (niños pequeños) | Cuidados | Mudar en el espacio público | Sin mudador o solo en el baño de mujeres | Mudadores para todo género; baños familiares | edificio | % de baños con mudador | OSM `changing_table`, `changing_table:location` | incomoda |
| K02 | Cuidadores de personas dependientes | Cuidados | Acompañar en trámites | Espacios estrechos, sin espera | Espacio para acompañante y ayuda técnica; asientos | edificio | Zona de espera con asientos y espacio de 0,90 × 1,20 m | INSPECCIÓN; Ficha IDA | incomoda |
| K03 | Cuidadores | Cuidados | Servicios de salud cercanos | Viajes largos con la persona dependiente | Salud y rehabilitación a distancia caminable o con transporte accesible | espacio público | Tiempo de viaje accesible al CESFAM o centro de rehabilitación | Catastro MINSAL (agentes 04 y 10); OSM `healthcare=*` | dificulta |
| D01 | No visible: dolor, fatiga, incontinencia, enfermedad respiratoria | Marcha y fatiga | Pausas y baños frecuentes | Sin baños ni asientos; solo escaleras | Baños públicos accesibles, asientos, rampas o ascensores | espacio público | Distancia al baño público más cercano | OSM `amenity=toilets` (+ `opening_hours`, `fee`), `bench` | dificulta |
| Z01 | Todos | Todas | Saber antes de salir si el lugar es accesible para mí | Información inexistente o binaria | Ficha de lugar con estado por lente y fecha | información/digital | % de lugares con información por lente y fecha | OSM `wheelchair`, `wheelchair:description`, `toilets:wheelchair`, `hearing_loop`; Ficha IDA; colaborativo | dificulta |
| Z02 | Todos | Todas | Emergencias y evacuación | Alarmas y rutas de evacuación no accesibles | Alarmas visuales y sonoras, zonas de refugio | edificio | % de edificios con alarma visual y zona de refugio | INSPECCIÓN | bloqueante |

Bloque CSV (UTF‑8, sin tildes para facilitar la reutilización):

```csv
id,grupo,lente,necesidad,barrera,caracteristica_requerida,ambito,indicador_medible,fuente_datos,criticidad,referencia
M01,Fisica/motora: usuario de silla de ruedas,Ruedas,Desplazarse por la vereda sin interrupcion,"Vereda angosta, postes, autos estacionados, comercio en vereda","Ruta accesible continua >=1,20 m ancho x 2,10 m alto, sin obstaculos",calle,"% de tramos de vereda con ancho libre >=1,20 m; obstaculos por km","OSM: footway=sidewalk + width, sidewalk:width; IMAGEN (Project Sidewalk Obstacle); INSPECCION",bloqueante,DS50 art. 2.2.8 N1
M02,Fisica/motora: usuario de silla de ruedas,Ruedas,Bajar y subir de la vereda en el cruce,Solera sin rebaje o rebaje con resalte,"Rebaje de vereda: largo <=1,5 m, pendiente <=12%, encuentro con calzada 0 cm (max 1 cm)",cruce,% de esquinas/cruces con rebaje en ambos extremos; % con resalte 0 cm,"OSM: kerb=lowered|flush|raised, kerb:height; IMAGEN (Project Sidewalk CurbRamp/NoCurbRamp); INSPECCION",bloqueante,DS50 art. 2.2.8 N2
M03,Fisica/motora: usuario de silla de ruedas,Ruedas,Superficie rodable,"Baldosas sueltas, raices, tierra, adoquin, grietas","Pavimento estable, homogeneo, antideslizante en seco y mojado",calle,% de tramos con surface pavimentada y smoothness>=intermediate; problemas de superficie por km,"OSM: surface, smoothness; IMAGEN (SurfaceProblem); INSPECCION",dificulta,DS50 def. ruta accesible
M04,Fisica/motora: usuario de silla de ruedas,Ruedas,Pendientes manejables,Calles y rampas con pendiente excesiva,Pendiente longitudinal y transversal acotada; rampas con descansos y pasamanos,calle,% de tramos con pendiente >8% (MDE) ; pendiente transversal >2% en rebajes,OSM: incline; OFICIAL/derivado: modelo digital de elevacion; INSPECCION,dificulta,DS50 art. 2.2.8 N2e y 4.1.7
M05,Fisica/motora: usuario de silla de ruedas,Ruedas,Entrar al edificio,"Escalon en el acceso, puerta angosta, puerta giratoria",Acceso a nivel o con rampa; puerta con ancho libre suficiente,edificio,% de edificios de uso publico con acceso sin escalones; n de escalones en el acceso,"OSM: entrance + wheelchair, step_count, door:width, automatic_door; OFICIAL: Ficha IDA SENADIS (modulo Ingreso); IMAGEN fachada",bloqueante,DS50 art. 4.1.7; Ficha IDA
M06,Fisica/motora: usuario de silla de ruedas,Ruedas,Moverse entre pisos,Atencion en pisos superiores sin ascensor,Ascensor accesible conectado a ruta accesible o atencion en primer piso,edificio,% de servicios con atencion en pisos superiores que tienen ascensor,"OSM: highway=elevator, building:levels; OFICIAL: Ficha IDA (modulo Ascensores); INSPECCION",bloqueante,DS50 art. 4.1.7; Ficha IDA
M07,Fisica/motora: usuario de silla de ruedas,Ruedas,Usar el bano,Sin bano accesible,Bano accesible con espacio de giro y transferencia,edificio,% de edificios/espacios publicos con bano accesible,"OSM: toilets:wheelchair, amenity=toilets + wheelchair; OFICIAL: Ficha IDA (Servicios Higienicos)",bloqueante,DS50 art. 2.2.8 (banos publicos) y 4.1.7
M08,Fisica/motora: usuario de silla de ruedas,Ruedas,Subir al transporte publico,"Paradero sin plataforma, bus sin rampa operativa, estacion sin ascensor",Paradero accesible conectado a ruta accesible; estacion con ascensor; vehiculo con rampa,transporte,% de paraderos/estaciones con wheelchair_boarding=accessible; % flota con rampa,OFICIAL: GTFS Red Movilidad (wheelchair_boarding); OSM: highway=bus_stop + wheelchair; INSPECCION,bloqueante,Ley 20.422 (accesos al transporte); DS50 2.2.8
M09,Fisica/motora: usuario de silla de ruedas,Ruedas,Estacionar cerca del destino,Sin estacionamiento reservado o mal dimensionado,Estacionamiento para PcD conectado a la ruta accesible,edificio,n de estacionamientos PcD por destino; distancia al acceso,"OSM: amenity=parking + capacity:disabled, parking_space=disabled; OFICIAL: Ficha IDA (Estacionamientos)",dificulta,DS50; Ficha IDA
M10,Fisica/motora: usuario de silla de ruedas,Ruedas,"Alcanzar mesones, cajeros, botones","Mesones altos, botoneras altas",Mesón/elementos a altura alcanzable sentado y con espacio para rodillas,edificio,% de puntos de atencion con meson bajo,OFICIAL: Ficha IDA (Espacios de atencion); INSPECCION,dificulta,DS50 art. 4.1.7; NCh 3269
M11,"Fisica/motora: marcha con baston, muletas o andador",Marcha y fatiga,Descansar en el trayecto,Largas distancias sin asientos,Bancas con respaldo y apoyabrazos a intervalos regulares,espacio publico,Distancia maxima entre asientos en rutas a servicios; % de paraderos con asiento,"OSM: amenity=bench, backrest, armrest; highway=bus_stop + bench; IMAGEN",dificulta,"DS50 art. 2.2.8 (escanos 0,45 m, respaldo y apoyabrazos)"
M12,"Fisica/motora: marcha con baston, muletas o andador",Marcha y fatiga,Subir escaleras con apoyo,"Escaleras sin pasamanos, peldanos irregulares",Pasamanos continuos a ambos lados; peldanos homogeneos; alternativa con rampa,calle,% de escaleras publicas con pasamanos; % con rampa alternativa,"OSM: highway=steps + handrail, ramp, step_count; INSPECCION",dificulta,"DS50 art. 4.1.7 (pasamanos 0,95 y 0,70 m)"
M13,"Fisica/motora: marcha con baston, muletas o andador",Marcha y fatiga,Cruzar antes de que cambie el semaforo,Tiempo de verde peatonal insuficiente; cruces muy largos,Tiempo de cruce calibrado a velocidad lenta; isla/refugio en cruces largos,cruce,Segundos de verde por metro de cruce; % de cruces >4 pistas con refugio,"OFICIAL: programacion semaforica (UOCT/municipios, no verificado); OSM: crossing:island, lanes; INSPECCION",dificulta,DS50 2.2.8 (medianas)
M14,"Fisica/motora: marcha con baston, muletas o andador",Marcha y fatiga,No caer,"Desniveles, resaltes, piso resbaladizo, mal drenaje",Pavimento antideslizante sin resaltes; drenaje sin pozas,calle,Resaltes >1 cm por km; % de rebajes con pozas,"IMAGEN (Project Sidewalk tags 'height difference', 'debris / pooled water'); INSPECCION",dificulta,DS50 def. ruta accesible
M15,Fisica/motora: destreza manual o talla baja,Ruedas,"Operar puertas, botones y maquinas","Manillas de pomo, botones duros, pantallas tactiles sin alternativa","Manillas de palanca, botones de baja fuerza, puertas automaticas",edificio,% de accesos con puerta automatica; presencia de manillas de palanca,OSM: automatic_door; INSPECCION,incomoda,Principio DU 6 (bajo esfuerzo); NCh 3271 (DALCO-Aprehension)
V01,Visual: ceguera,Vision,Orientarse en la vereda,Ausencia de guia; mobiliario que interrumpe la linea de guia,Huella podotactil de guia en veredas de alto flujo o >3 m; linea de fachada despejada,calle,% de veredas de alto flujo con huella podotactil continua,OSM: tactile_paving (en footway); IMAGEN; INSPECCION,dificulta,DS50 art. 2.2.8 N5-N6
V02,Visual: ceguera,Vision,Detectar el borde de la calzada,Rebaje sin pavimento de alerta: persona entra a la calzada sin saberlo,"Pavimento podotactil de alerta (0,4-0,8 m) antes de cada rebaje",cruce,% de rebajes con alerta podotactil,OSM: tactile_paving en highway=crossing/kerb; IMAGEN (Project Sidewalk tag 'missing tactile warning'),bloqueante,DS50 art. 2.2.8 N2f
V03,Visual: ceguera,Vision,Saber cuando cruzar,Semaforo solo visual,"Semaforo con señal sonora y vibratoria, pulsador con braille y flecha",cruce,% de cruces semaforizados con senal sonora; % en vias de mayor flujo,"OSM: traffic_signals:sound, traffic_signals:vibration, traffic_signals:arrow; OFICIAL: inventario municipal/UOCT (no verificado); IMAGEN (Project Sidewalk Signal tag 'APS')",bloqueante,DS50 art. 2.2.8 (semaforos con senales auditivas en vias de mayor flujo)
V04,Visual: ceguera,Vision,No golpearse con obstaculos en altura,"Toldos, letreros, ramas y bajo-escaleras por debajo de 2,10 m","Altura libre >=2,10 m en toda la ruta; elementos voladizos detectables a nivel de piso",calle,"Obstaculos aereos <2,10 m por km",IMAGEN; INSPECCION (no hay etiqueta OSM estandar especifica),bloqueante,"DS50 2.2.8 N1 (2,10 m) y 4.1.7 (bajo escaleras)"
V05,Visual: ceguera,Vision,Identificar el paradero y el bus correcto,Sin informacion audible ni tactil del paradero,"Paradero con alerta podotactil, informacion audible/app y codigo de paradero accesible",transporte,% de paraderos con tactile_paving; % con informacion en tiempo real accesible,"OSM: highway=bus_stop + tactile_paving, passenger_information_display, departures_board; OFICIAL: GTFS-RT (no verificado)",dificulta,CDPD art. 9; Ley 20.422
V06,Visual: ceguera,Vision,Leer informacion del edificio,Senaletica solo visual,Senaletica en braille y altorrelieve; planos tactiles; personal de apoyo,edificio,% de edificios publicos con senaletica braille/plano tactil,"OSM: tactile_writing, information=tactile_map; INSPECCION",dificulta,CDPD art. 9.2.d
V07,Visual: ceguera,Vision,Usar ascensores,Botonera sin braille; sin aviso de piso,Botonera con braille/altorrelieve y senal audible de piso,edificio,% de ascensores con aviso audible,INSPECCION (sin dato abierto),dificulta,DS50 art. 4.1.7 (senal audible en cada parada)
V08,Visual: baja vision,Vision,"Distinguir bordes, peldanos y obstaculos",Bajo contraste cromatico; mala iluminacion,"Contraste cromatico en bordes de peldanos, postes, bolardos y huellas; iluminacion uniforme",calle,% de escaleras con banda de contraste; luminancia nocturna en rutas peatonales,OSM: lit (parcial); IMAGEN (contraste); INSPECCION (luxometro),dificulta,DS50 (contraste cromatico); NCh 3271 (Localizacion)
V09,Visual: baja vision,Vision,Leer senales y horarios,"Letra pequena, reflejos, carteles mal ubicados","Tipografia grande sans serif, alto contraste, acabado mate, a altura de lectura",informacion/digital,% de paraderos/edificios con informacion legible (auditoria),INSPECCION; IMAGEN,incomoda,Ficha 18 Ciudad Accesible; Principio DU 4
A01,Auditiva: persona sorda usuaria de lengua de senas,Audicion y comunicacion,Recibir atencion en servicios,Personal sin lengua de senas; solo atencion oral,Interprete LSCh presencial o por video; atencion por texto,edificio,% de servicios publicos con interprete o video-interpretacion,OFICIAL: Ficha IDA modulo Politicas Inclusivas (declarativo); Sello Chile Inclusivo; INSPECCION,bloqueante,"Ley 20.422 (persona sorda, LSCh); CDPD art. 9.2.e"
A02,Auditiva: hipoacusia o usuario de audifono/implante,Audicion y comunicacion,Escuchar en mesones y salas,"Ruido ambiente, reverberacion, vidrios en mesones",Bucle magnetico (aro inductivo) en mesones y salas; control acustico,edificio,% de puntos de atencion con bucle magnetico,OSM: hearing_loop; INSPECCION,dificulta,Guia SENADIS 'Medidas de accesibilidad' (bucle magnetico)
A03,Auditiva: sorda o hipoacusica,Audicion y comunicacion,Recibir avisos y alarmas,Avisos solo por altavoz; alarmas solo sonoras,"Informacion visual redundante: pantallas, letreros dinamicos, alarmas luminosas",transporte,% de estaciones/terminales con informacion visual en tiempo real; % edificios con alarma visual,"OSM: passenger_information_display, departures_board; INSPECCION",bloqueante,CDPD art. 9.1.b (servicios de emergencia); Ciudad Accesible (requiere informacion visual)
A04,Auditiva: sorda o hipoacusica,Audicion y comunicacion,Cruzar con seguridad,No percibe vehiculos que se acercan (incl. electricos),Semaforo con senal luminosa clara y cuenta regresiva; buena visibilidad en cruces,cruce,% de cruces semaforizados con cuenta regresiva peatonal,OSM: traffic_signals:countdown; INSPECCION,dificulta,DS50 2.2.8 (senales luminosas)
S01,Sordoceguera,Vision+Audicion,Cruzar y orientarse,Semaforo solo sonoro o solo visual,Senal vibratoria en pulsador; guia podotactil; asistencia humana (guia-interprete),cruce,% de cruces con vibracion en pulsador,OSM: traffic_signals:vibration; INSPECCION,bloqueante,DS50 2.2.8 (activacion con vibracion); CDPD art. 9.2.e
I01,Intelectual,Comprension,Entender a donde ir,"Senaletica compleja, solo texto, sin pictogramas",Senaletica simple con pictogramas y lectura facil en puntos de decision,informacion/digital,% de edificios/estaciones con senaletica con pictogramas y lectura facil,INSPECCION (sin dato abierto); IMAGEN,dificulta,CDPD art. 9.2.d (lectura facil); Ficha 18 Ciudad Accesible
I02,Intelectual,Comprension,Hacer tramites y usar el transporte,"Procedimientos complejos, maquinas de pago confusas, trato inadecuado","Atencion preferente, lenguaje claro, personal capacitado, apoyo humano",edificio,% de servicios con protocolo de lenguaje claro/atencion preferente,OFICIAL: Ficha IDA Politicas Inclusivas (declarativo); INSPECCION,dificulta,Ley 20.422; Ley 21.545 art. 3a y 24 (para TEA)
I03,Intelectual,Comprension,Rutas predecibles y legibles,"Trama urbana confusa, falta de hitos","Hitos visuales, codigos de color por linea/zona, rutas directas",espacio publico,Densidad de intersecciones; presencia de sistema de wayfinding,OSM: geometria de red (derivado); INSPECCION,incomoda,Principio DU 3 (uso simple e intuitivo)
C01,Cognitiva: demencia o deterioro cognitivo,Comprension,No perderse y poder volver,"Entornos homogeneos, cambios de diseno frecuentes, falta de referencias","Hitos reconocibles, senaletica consistente, puntos de ayuda y personal",espacio publico,Presencia de puntos de informacion/ayuda por km2; consistencia de senaletica (auditoria),INSPECCION; OSM: tourism=information (parcial),dificulta,Principio DU 3 y 4
C02,"Cognitiva: memoria/atencion (incl. TDA, dano cerebral adquirido)",Comprension,Tolerancia al error en cruces,"Cruces complejos, multiples fases, giros simultaneos","Cruces simples, fases peatonales exclusivas, refugios, velocidad vehicular baja",cruce,% de cruces con fase peatonal exclusiva; velocidad maxima en zona,"OSM: maxspeed, crossing=traffic_signals; OFICIAL: UOCT (no verificado)",dificulta,Principio DU 5 (tolerancia al error)
P01,"Psicosocial (ansiedad, depresion, esquizofrenia, otros)",Sensorial y calma,Sentirse seguro y poder retirarse,"Aglomeraciones, sensacion de inseguridad, ausencia de lugares de pausa","Espacios de pausa/quietud, iluminacion nocturna, vigilancia natural, banos publicos",espacio publico,Superficie de areas verdes/plazas tranquilas a <300 m; % de rutas iluminadas,"OSM: leisure=park, lit, amenity=toilets; OFICIAL: indicadores SIEDU (agente 02/10, no verificado aqui)",dificulta,CDPD art. 9; Ley 20.422
P02,Psicosocial,Sensorial y calma,Trato sin discriminacion en servicios,"Estigma, trato inadecuado por funcionarios",Protocolos de atencion y capacitacion del personal,edificio,% de PcD que declara discriminacion en via publica/transporte (ENDIDE s19_*),OFICIAL: ENDIDE 2022 microdatos (agregado regional),dificulta,Ley 20.422 art. 6a
N01,Neurodivergencia: TEA y sensibilidad sensorial,Sensorial y calma,Evitar sobrecarga sensorial,"Ruido intenso, luces intermitentes, multitudes, olores","Zonas de calma, horarios de baja estimulacion, control de ruido e iluminacion",edificio,"% de grandes equipamientos (salud, comercio, terminales) con sala de calma u horario de baja estimulacion","Sin etiqueta OSM estandar (Key:sensory_friendly no existe en wiki OSM, HTTP 404); INSPECCION; declaracion del establecimiento",dificulta,Ley 21.545 art. 3f (neurodiversidad) y 7f (informacion accesible)
N02,Neurodivergencia: TEA,Sensorial y calma,Anticipar el entorno,"Incertidumbre sobre el lugar, filas, procedimientos","Informacion previa: fotos, mapas, guias anticipatorias, pictogramas",informacion/digital,% de servicios con guia anticipatoria/pictogramas publicados,INSPECCION/digital (sin dato abierto),incomoda,Ley 21.545 art. 7f; art. 24 (carteles y lenguaje claro)
N03,Neurodivergencia: TEA,Sensorial y calma,Ir acompanado sin ser cuestionado,Acompanantes no admitidos en atencion,Permitir acompanante o cuidador en la atencion,edificio,% de servicios con protocolo de acompanamiento,"OFICIAL: cumplimiento Ley 21.545 (no hay registro abierto, no verificado)",dificulta,Ley 21.545 art. 3a
N04,"Ruido ambiental (afecta TEA, hipoacusia, psicosocial, mayores)",Sensorial y calma,Entornos de bajo ruido,Ruido de trafico alto,"Calmado de trafico, vegetacion, materiales absorbentes",calle,dB(A) diurno/nocturno por tramo,"OFICIAL: mapas de ruido MMA (no verificado aqui, ver agente 10); D: modelos por trafico",incomoda,Principio DU 4
H01,"Habla o comunicacion (mudez, afasia, disartria)",Audicion y comunicacion,Comunicarse en mesones y emergencias,Solo canal oral; telefonos de emergencia solo voz,"Canales alternativos: texto, tableros de comunicacion, video",informacion/digital,% de servicios con canal por texto; existencia de emergencia por SMS/chat,INSPECCION; OFICIAL (no verificado),bloqueante,CDPD art. 2 (comunicacion aumentativa) y 9.1.b
X01,Discapacidad multiple,Todas,Cadena de accesibilidad completa,Basta una barrera para cortar el recorrido,Continuidad origen-destino: vivienda-vereda-cruce-paradero-vehiculo-edificio,calle,% de recorridos origen-destino sin ningun eslabon bloqueante para el perfil,Derivado: combinacion de M/V/A/I por tramo; INSPECCION,bloqueante,Ciudad Accesible (cadena de accesibilidad); CDPD art. 9
X02,Discapacidad multiple / dependencia severa,Cuidados,Transporte puerta a puerta,Transporte regular inaccesible para su combinacion de necesidades,Transporte de acercamiento o servicio a demanda accesible,transporte,Cobertura de transporte accesible a demanda por comuna,OFICIAL: programas municipales/SENADIS (no verificado); Ficha IDA Politicas Inclusivas (vehiculo de acercamiento),bloqueante,Ficha IDA (vehiculo de acercamiento)
O01,Personas mayores,Marcha y fatiga,Caminar distancias cortas a servicios,"Servicios lejanos, pendientes, sin sombra ni asientos",Servicios basicos a distancia caminable; bancas; sombra; banos,espacio publico,"% de personas 65+ a <=400-500 m de salud primaria, farmacia, paradero y area verde","OFICIAL: Censo 2024 (agregado) + catastros de servicios; OSM: amenity=pharmacy|clinic, bench, natural=tree",dificulta,Principio DU 6; ITDP People Near Services
O02,Personas mayores,Marcha y fatiga,Cruzar con seguridad,"Velocidad vehicular, tiempo de verde corto","Velocidad baja, tiempos de cruce largos, refugios",cruce,Velocidad maxima; segundos de verde por metro,"OSM: maxspeed, crossing:island; OFICIAL: UOCT (no verificado)",dificulta,"DS50 2.2.8 (medianas >=1,20 m para detencion)"
O03,Personas mayores,Comprension,Usar servicios digitalizados,"Tramites solo en linea, kioscos tactiles",Atencion presencial alternativa; interfaces simples y accesibles,informacion/digital,% de tramites con canal presencial/telefonico; conformidad WCAG de sitios,INSPECCION; auditoria WCAG automatizada (ver agente 10),dificulta,CDPD art. 9.2.g
T01,"Movilidad reducida temporal: coche de bebe, embarazo, lesion, carga",Ruedas,Circular con coche o carro,"Escalones, rebajes ausentes, veredas angostas",Mismos requisitos de ruta accesible y rebajes que silla de ruedas,calle,Igual que M01/M02 (indicador compartido),"OSM: kerb, width, surface; IMAGEN",dificulta,DS50 2.2.8 (menciona coches de ninos)
T02,"Embarazo, lesion temporal",Marcha y fatiga,Descansar y acceder a banos,Sin asientos ni banos publicos,Bancas y banos publicos en rutas a servicios,espacio publico,Banos publicos por km2; distancia entre asientos,"OSM: amenity=toilets, amenity=bench",incomoda,DS50 2.2.8 (banos en espacios publicos)
T03,Movilidad temporal / turistas con maletas,Ruedas,Usar estaciones,Estaciones sin ascensor o con ascensor fuera de servicio,Ascensores operativos y su estado publicado,transporte,% de tiempo con ascensores operativos por estacion,OFICIAL: estado de ascensores Metro (no verificado si existe API); OSM: highway=elevator,dificulta,Ley 20.422 (accesos al transporte)
K01,Cuidadores y acompanantes (incl. ninos pequenos),Cuidados,Mudar y cuidar en el espacio publico,Sin mudadores; mudador solo en bano de mujeres,Mudadores accesibles para todo genero y banos familiares,edificio,% de banos publicos/edificios con mudador accesible,"OSM: changing_table, changing_table:location; INSPECCION",incomoda,ITDP Pedestrians First (enfoque en cuidadores)
K02,Cuidadores de personas con dependencia,Cuidados,Acompanar y asistir en tramites,Espacios estrechos para dos personas; sin asientos de espera,Espacio para acompanante y ayuda tecnica; asientos de espera,edificio,"Presencia de zona de espera con asientos y espacio libre 0,90x1,20 m",INSPECCION; Ficha IDA (espacios de atencion),incomoda,"DS50 2.2.8 (espacio libre junto a escanos para silla, coche o ayuda tecnica)"
K03,Cuidadores,Cuidados,Proximidad de servicios de salud y apoyo,Viajes largos con la persona dependiente,"Servicios de salud, rehabilitacion y cuidados a distancia caminable/transporte accesible",espacio publico,Tiempo de viaje accesible a CESFAM/centro de rehabilitacion por manzana,OFICIAL: catastro de establecimientos MINSAL (ver agente 04/10); OSM: healthcare=*,dificulta,Ley 20.422 art. 6 (cuidador); ENDIDE (cuidadores)
D01,"Discapacidad no visible: dolor cronico, fatiga, incontinencia, enfermedad respiratoria",Marcha y fatiga,Pausas y banos frecuentes,Ausencia de banos y asientos; escaleras como unica opcion,"Banos publicos accesibles, asientos, ascensores/rampas",espacio publico,Distancia al bano publico mas cercano desde paraderos y plazas,"OSM: amenity=toilets (+ opening_hours, fee); amenity=bench",dificulta,Principio DU 6
Z01,Todos los perfiles,Todas,Saber antes de salir si el lugar es accesible para mi,"Informacion de accesibilidad inexistente, binaria o desactualizada",Ficha de accesibilidad por lugar con estado (presente/ausente/parcial/desconocido) por perfil,informacion/digital,% de lugares con informacion de accesibilidad por perfil y fecha de verificacion,"OSM: wheelchair, wheelchair:description, toilets:wheelchair, hearing_loop; OFICIAL: Ficha IDA; colaborativo",dificulta,CDPD art. 9.2.f; principio de datos del briefing
Z02,Todos los perfiles,Todas,Emergencias y evacuacion,Alarmas y rutas de evacuacion no accesibles,"Alarmas visuales y sonoras, zonas de refugio, rutas de evacuacion accesibles",edificio,% de edificios con alarma visual y zona de refugio,INSPECCION,bloqueante,ISO 21542 (evacuacion); CDPD art. 11 (no verificado texto)
```

---

## 5. Pruebas de acceso realizadas

Todas el 2026-12-05, hora de Chile (UTC−3).

| # | Hora | Consulta o comando | Resultado real |
|---|---|---|---|
| 1 | 20:16 | `curl -L -o endide2022_adultos.pdf "https://observatorio.ministeriodesarrollosocial.gob.cl/storage/docs/endide/230128_Resultados_ENDIDE_2022(Poblacion-adulta).pdf"` | HTTP 200, 1.570.255 bytes, 72 páginas. `pdftotext` no está instalado (exit 1); instalé `pypdf` 7.2.0 en un venv local |
| 2 | 20:19 | `curl ".../api/3/action/package_show?id=base-datos-endide-2022"` (CKAN del MDSF) | HTTP 200; 4 recursos (STATA, SPSS, RData y libro de códigos) |
| 3 | 20:20 | Descarga del ZIP STATA y del libro de códigos | HTTP 200, 10.981.270 y 750.459 bytes; 1.394 variables |
| 4 | 20:22–20:40 | `pandas.read_stata` y agregados ponderados con `fexp` (`endide_agg.py`, `endide_agg2.py`, `endide_agg3.py`, `endide_nna.py`) | Adultos n = 30.010, prevalencia 17,6 %, población 15.355.960 (**coincide con la cifra oficial**); NNA n = 5.526, 14,7 %, 3.992.965 (coincide) |
| 5 | 20:21 | Croma `web_search` "Censo 2024 INE … Grupo de Washington" | Comunicado del INE (11,1 %); presentación y glosario del INE; cifras por dominio solo en Ciudad Accesible y ConTrabajo |
| 6 | 20:23 | `curl` de la presentación del Censo y de SENADIS 7962 | HTTP 200 (2,6 MB, 22 páginas; 0,79 MB, 12 páginas); ninguno trae el desglose por dominio |
| 7 | 20:24–20:41 | `curl -C -` de la síntesis del Censo (18,3 MB) | Primer intento: `curl: (28) Operation timed out after 150000 ms with 5313699 of 18266109 bytes`. Reanudado: HTTP 206, completo, 99 páginas. `pypdf` lanzó `LimitReachedError` en una página; lo resolví extrayendo página por página. Sin desglose por dominio (solo tablas 20 y 21) |
| 8 | 20:25 | Croma `leychile_norms_search {query:"espectro autista", type:"ley"}` | 4 resultados; Ley 21.545 = norm_id 1190123 |
| 9 | 20:25 | Croma `leychile_articles_search` (norm 1190123: "accesibilidad", "carteles", "neurodiversidad") | Arts. 7, 24 y 3 con su texto completo |
| 10 | 20:26 | Croma `leychile_articles_search {norm_id:"1088117", query:"ruta accesible"}` | 1 parte (artículo primero, 65.229 caracteres); guardado en `ds50_texto.txt` y conteo de términos |
| 11 | 20:28 | Croma `leychile_norms_search "Convención sobre los Derechos de las Personas con Discapacidad…"` | `total: 0`; la CDPD no está en la copia de Croma. Usé el texto de OHCHR |
| 12 | 20:28 | Croma `extract_markdown {url: bcn …idNorma=1010903, effort:max}` | OK: texto vigente de la Ley 20.422 (arts. 1–6, incluida la reforma de la Ley 21.805) |
| 13 | 20:29 | `curl https://projectsidewalk.org/` | 301 → sidewalk-st-louis; 49 subdominios, entre ellos `sidewalk-santiago` y `sidewalk-rancagua` |
| 14 | 20:29 | `curl .../v2/overallStats` | HTTP 404 (la v2 no existe) |
| 15 | 20:29–20:33 | `curl .../v3/api/cities`, `/v3/api/overallStats` (Santiago y Rancagua), `/v3/api/labelTypes`, `/v3/api/labelTags` | HTTP 200. Un intento intermedio dio `curl: (6) Could not resolve host` (DNS transitorio); el reintento a los 8 s funcionó. 65 ciudades; 2 en Chile |
| 16 | 20:30 | `curl --data-urlencode data@overpass_lentes.ql https://overpass.private.coffee/api/interpreter` | HTTP 200, pero con un error del servidor: `runtime error: open64: 2 No such file or directory /opt/osm/db//osm3s_osm_base` |
| 17 | 20:31 | El mismo, en `https://overpass.kumi.systems/api/interpreter` | El mismo error (HTTP 200, 634 bytes) |
| 18 | 20:31 | El mismo, en `https://maps.mail.ru/osm/tools/overpass/api/interpreter` | HTTP 504 Gateway Time-out |
| 19 | 20:32 | El mismo, en `https://overpass-api.de/api/interpreter` | `curl: (7) Failed to connect … Connection refused` |
| 20 | 20:32 | `curl "https://api.openstreetmap.org/api/0.6/map?bbox=-70.655,-33.445,-70.645,-33.435"` y `osm_tag_counts.py` | HTTP 200, 5.847.748 bytes; conteos en `osm_centro_stgo.osm.counts.json` |
| 21 | 20:27 y 20:36 | `curl "https://taginfo.geofabrik.de/south-america:chile/api/4/key/stats?key=…"` (5 claves) | HTTP 429 Too Many Requests en todos los intentos. Abandonado |
| 22 | 20:37 | `curl -w '%{http_code}' https://wiki.openstreetmap.org/wiki/Key:<clave>` (27 claves) | 200 en 25; 404 en `sensory_friendly` y `priority_seat` |
| 23 | 20:38 | Croma `red_movilidad_stops_search` (lat −33.4378, lon −70.6505, radio 300–400 m) | Estación Plaza de Armas (L3 y L5) y sus andenes: `accessible`; 7 o más paraderos de bus (PA417, PA820, PA75, PA262, PA195…): `wheelchair_boarding: null` |
| 24 | 20:39 | `curl https://censo2024.ine.gob.cl/resultados/` | HTTP 200; el único PDF enlazado es la síntesis; hay un enlace a REDATAM (no lo probé) |
| 25 | 20:22 | Croma `web_search` sobre la Ficha IDA y `curl` de SENADIS 6661 | HTTP 200, 1,8 MB, 36 páginas; estructura de 87 preguntas y 11 módulos confirmada; el formulario mismo no se encontró |

---

## 6. Ejemplos reales

1. **Cruce semaforizado en el centro de Santiago (OSM).** De 207 cruces en ≈1 km², solo uno tiene `crossing=traffic_signals`, `kerb=flush`, `traffic_signals:sound=yes` y `traffic_signals:vibration=no`. Para el lente Visión ese cruce es "parcial" (hay sonido, no vibración); para Ruedas, "presente". Los otros 206 cruces quedan **"desconocido" para Visión**, no "ausente".
2. **Plaza de Armas: Metro frente a bus (Red Movilidad).** La estación `PZ-PZA` y sus cuatro andenes aparecen `accessible`. Los paraderos a menos de 200 m (PA417 "Parada 3 / (M) Plaza de Armas", PA75 "Bandera / esq. Catedral", PA262) aparecen `null`. El GTFS solo informa sobre sillas de ruedas: no hay atributo para información audible o visual.
3. **Project Sidewalk Santiago** (lanzado el 2025-10-22). 41,2 km explorables y 15,9 km explorados. 950 etiquetas: 309 rebajes, 47 rebajes faltantes (severidad media 2,54), 129 obstáculos, 204 problemas de superficie, 128 cruces, 116 semáforos y 17 tramos sin vereda. 27 usuarios.
4. **Project Sidewalk Rancagua** (2025-08-29). 46,1 km explorables y 21,7 km explorados. 2.018 etiquetas: 487 rebajes, 110 rebajes faltantes, 455 obstáculos, 566 problemas de superficie y 92 tramos sin vereda. Es el conjunto colaborativo de barreras de vereda más denso que encontré en Chile. Incluye etiquetas para el lente Visión: "missing tactile warning" y "APS".
5. **ENDIDE: un mismo transporte, distintas tasas de barrera.** El transporte público es difícil o muy difícil para el 90 % de los usuarios de silla de ruedas, el 63,9 % de los usuarios de bastón blanco, el 59,4 % de las personas con discapacidad intelectual y el 49,6 % de las personas con sordera. En cifras absolutas, el grupo más grande que enfrenta barreras en el transporte son las **personas mayores sin ayuda técnica**.
6. **DS 50 y el coche de niños.** El art. 2.2.8 nombra al "coche de niños" junto a la silla de ruedas en los espacios libres junto a escaños y en las medianas de 1,20 m. Es la base normativa para unir Ruedas con Cuidados.
7. **Ficha IDA 2017‑2018.** De 814 servicios públicos, el 56 % tiene menos de 49 % de accesibilidad IDA y el 75 % tiene la ruta interior obstaculizada. Todo eso mide sobre todo la dimensión física.

---

## 7. Cobertura geográfica

| Fuente | Cobertura | Nivel mínimo de desagregación |
|---|---|---|
| ENDIDE 2022 | Nacional | Adultos: nacional, regional y urbano/rural. NNA: solo nacional. **No comunal** |
| Censo 2024 (WG‑SS) | Nacional, todas las comunas (345 comunas con dato según el Observatorio Público [L]) | Comuna (y posiblemente zona o manzana vía REDATAM [NV]); por dominio: [NV] |
| DS 50, Ley 20.422, Ley 21.545 | Nacional | — |
| Ficha IDA | 814 servicios públicos (2017), nacional; el agregado está publicado y los microdatos no | Edificio (no público) |
| Project Sidewalk | **Solo partes de Santiago** (≈16 km) **y Rancagua** (≈22 km) | Punto o etiqueta |
| OSM | Nacional, con densidad muy desigual; la muestra es de 1 km² del centro de Santiago | Objeto |
| Red Movilidad (GTFS) | Solo el Gran Santiago (buses Red, Metro y EFE) | Paradero |
| Walk Score | Sin cobertura en Chile | — |
| ITDP Atlas | Áreas metropolitanas globales (Santiago incluida según el Atlas [NV]) | Área urbana o distrito |

---

## 8. Limitaciones

1. **ENDIDE no tiene representatividad comunal.** Las tasas de barrera por perfil sirven como **parámetros** nacionales o regionales, no como mapa.
2. **Mis cálculos sobre los microdatos son estimaciones puntuales.** No incorporan el diseño complejo (estrato y UPM) para los errores estándar: no reporto intervalos de confianza. Los subgrupos con menos de 300 casos (autismo en adultos, 72; habla, 292; bastón blanco, 299) deben leerse con cautela. Las condiciones `c28` son **autodeclaradas** y no equivalen a un diagnóstico ni a la certificación COMPIN.
3. **Los dominios del Censo 2024 son de fuente secundaria.** No encontré la tabla oficial del INE por dominio en los PDF que revisé.
4. **La muestra de OSM es diminuta y céntrica.** Los conteos nacionales fallaron (Overpass caído en 3 espejos; taginfo con 429). **La ausencia de una etiqueta en OSM no significa ausencia de la característica.**
5. **La Ficha IDA se verificó solo en su estructura.** Las 87 preguntas no las vi, y "Políticas inclusivas" es declarativo.
6. **Las normas ISO 21542, NCh 3269 y NCh 3271 son de pago.** Solo leí resúmenes y fichas.
7. **Los lentes Comprensión y Sensorial y calma no tienen datos de oferta abiertos.** Cualquier indicador allí requiere auditoría en terreno, declaración del establecimiento o modelos (ruido). Hay que decirlo explícitamente en la plataforma.
8. **El autismo y la condición psicosocial en ENDIDE son autorreporte o reporte del informante.** La Ley 21.545 (art. 7 e) pide incorporar el TEA en las encuestas, lo que indica que la medición todavía está en desarrollo.
9. Algunos datos regulatorios no se consultaron: los tiempos semafóricos de la UOCT, los inventarios municipales de semáforos sonoros, el estado de ascensores del Metro y los mapas de ruido. Todos quedan [NV].

---

## 9. Oportunidades de innovación

1. **"Mapa de ignorancia" por lente.** Junto a cada mapa de accesibilidad, una capa que muestre dónde **no sabemos** (estado desconocido). Convierte el vacío de datos en una agenda de levantamiento priorizada por población afectada. Es original y coherente con el principio de no confundir ausencia de datos con inaccesibilidad (creatividad 25 %).
2. **Impacto ponderado por personas reales.** Prioridad = déficit × población del dominio WG en la comuna (Censo) × tasa de barrera del perfil (ENDIDE). Por ejemplo: un rebaje faltante cerca de un CESFAM en Ñuble (15,3 % de discapacidad) pesa más que uno en una comuna con 7 % (impacto 35 %).
3. **Rutas por lente.** El mismo trayecto se evalúa con siete reglas: para Ruedas se bloquea con un escalón; para Visión, con un rebaje sin alerta; para Marcha y fatiga, con más de X metros sin banca. La matriz JSON funciona directamente como **motor de reglas**.
4. **Alianza con Project Sidewalk Chile.** Ya hay instancias en Santiago y Rancagua y una API abierta. Se puede importar etiquetas (rebajes, obstáculos, "missing tactile warning", "APS") y proponer misiones para comunas prioritarias. Es colaborativo y verificable (funcionalidad e implementación).
5. **Micro‑auditoría por lente en 3 minutos.** Un formulario móvil derivado de la matriz, con solo los ítems bloqueantes de cada lente, para que municipios, OIRS, fundaciones y estudiantes completen lo sensorial y lo cognitivo, que ningún dataset cubre. Exporta etiquetas OSM estándar cuando existen (`tactile_paving`, `traffic_signals:sound`, `hearing_loop`, `changing_table`).
6. **"Lente Cuidados" y estándar ITDP.** Integrar People Near Services (escuela y salud a ≤1 km) con el modo cuidador hace visible a una población que suele no contarse: el 9,8 % de los adultos en situación de dependencia y sus cuidadores.
7. **Información anticipatoria para TEA** (Ley 21.545, art. 7 f). Fichas de lugar con fotos, nivel de ruido declarado y horario de baja estimulación. Es casi inexistente en Chile y se puede construir con aportes de los establecimientos.

---

## 10. Recomendaciones para el MVP

1. **Selector de 7 lentes** visible desde la primera pantalla, con "Todas" como vista por defecto. En "Todas" se muestran los bloqueantes de cualquier lente. **No** usar un ícono de silla de ruedas como logo ni como símbolo genérico.
2. **Capa de demanda nacional** para todos los lentes:
   - Censo 2024 por comuna: total de PcD y, si se confirma en REDATAM, por dominio WG.
   - ENDIDE por región: tasas de barrera por perfil, como en la tabla 4.1.
   - Población de 65+ y de 0 a 4 años (agente 02).
3. **Capa de oferta solo donde hay datos**, con insignia de cobertura:
   - Ruedas y Marcha: OSM, Project Sidewalk y GTFS en Santiago, Rancagua y una comuna piloto.
   - Visión: OSM `tactile_paving` y `traffic_signals:sound` más las etiquetas de Project Sidewalk, marcado como "datos escasos".
   - Audición, Comprensión, Sensorial y Cuidados: solo demanda más el "mapa de ignorancia", con el llamado a auditar.
4. **Estados por característica:** presente, ausente, parcial, desconocido o no aplica, cada uno con fecha y origen (observado, declarado o normativo). **Nunca** un puntaje 0–100 por lente cuando la cobertura es menor que un umbral, por ejemplo 60 %. En ese caso se muestra "datos insuficientes".
5. **Usar la matriz (CSV/JSON) como configuración** del motor de evaluación. Cada fila es una regla con criticidad; el estado de una ruta para un lente es el peor estado de sus filas bloqueantes.
6. **Demo para el jurado:** un mismo recorrido en Rancagua o en el centro de Santiago (vivienda → paradero → CESFAM) visto con tres lentes (Ruedas, Visión y Cuidados). Muestra que la ruta "accesible" para silla de ruedas no lo es para una persona ciega. Se apoya en la cifra de ENDIDE: solo el 10 % de quienes encuentran difíciles los espacios públicos usa silla de ruedas.
7. **Lenguaje claro y versión de lectura fácil** de la propia interfaz, más conformidad con WCAG. La plataforma debe ser accesible a los perfiles que defiende.

---

## 11. Preguntas que todavía deben investigarse

1. ¿REDATAM del Censo 2024 entrega la prevalencia por **dominio WG** (ver, oír, caminar, recordar, autocuidado, comunicarse) a nivel **comunal o zonal**? Es la pieza clave para ponderar los lentes en el territorio (agente 02).
2. ¿Dónde está la tabla oficial del INE con los porcentajes por dominio (5,2 % caminar, 4,8 % ver…) que citan Ciudad Accesible y ConTrabajo?
3. ¿Existe el formulario actual de la Ficha IDA (Excel con las 87 preguntas) y los microdatos por edificio? ¿Qué ítems sensoriales o cognitivos tiene, si tiene alguno? (agente 04)
4. ¿Hay inventarios municipales o de la UOCT de **semáforos con señal sonora** y de tiempos de cruce peatonal? ¿Se pueden pedir por transparencia?
5. ¿El Metro u otro operador publica el estado de ascensores y escaleras mecánicas en tiempo real (API)? (agentes 06 y 10)
6. ¿Hay mapas de ruido oficiales (MMA) utilizables para el lente Sensorial y calma? (agente 10)
7. ¿Cuál es la cobertura nacional real de `tactile_paving`, `kerb`, `wheelchair` y `traffic_signals:sound` en OSM Chile? Se puede calcular con el extracto de Geofabrik cuando taginfo y Overpass estén disponibles.
8. ¿Se puede estimar con ENDIDE la **cadena** completa (salir de casa → transporte → servicio) por perfil, con `c13` "Salir a la calle", `d2` "Llegar a los lugares" y `d11`, para modelar dónde se corta la cadena?
9. ¿Cuántas personas usan coches de bebé o tienen movilidad reducida temporal? Nacimientos anuales por comuna (INE) como proxy para el lente Ruedas y Cuidados [NV].
10. ¿Cómo se coordinaría AccessChile con Project Sidewalk (Makeability Lab) para lanzar misiones en nuevas comunas chilenas? ¿Quién administra las instancias de Santiago y Rancagua?
11. ¿Las estadísticas del Registro Nacional de la Discapacidad (Registro Civil) por tipo u origen y por comuna son públicas? No las encontré en esta sesión (la búsqueda devolvió resultados de Perú).

---

## Notas para otros agentes

- **02 (demografía):** los microdatos ENDIDE 2022 están en CKAN del MDSF, en formato STATA, y ya están procesados en `scratch/03/` (`endide_subset.pkl` y scripts). Se validaron contra las cifras oficiales. REDATAM del Censo 2024: https://redatam.ine.gob.cl/redbin/RpWebEngine.exe/Portal?BASE=CENSO_2024&lang=esp — falta confirmar si trae el desglose por dominio WG por comuna.
- **04 (edificios públicos):** la Ficha IDA tiene 87 preguntas en 11 módulos (SENADIS 2018, 814 servicios; 9 % con más de 70 %). El formulario no se encontró. "Políticas inclusivas" es declarativo.
- **06 (calles y movilidad):** **Project Sidewalk tiene instancias activas en Santiago y Rancagua** con API v3 abierta (`/v3/api/overallStats`, `/labelTypes`, `/labelTags`, `/cities`). Overpass estaba caído en 3 espejos a las 20:30–20:32; la API de OSM 0.6 con bbox pequeño funciona. El GTFS de Red Movilidad solo trae `wheelchair_boarding` (`null` en los paraderos de bus).
- **08 (visión computacional):** el lente Visión es el de mayor vacío (0 `tactile_paving` en 207 cruces). La detección de podotáctiles y de rebajes en imágenes tendría mucho valor marginal. Project Sidewalk publica un dataset y benchmarks de etiquetas (ASSETS 2024).
- **09 (competidores):** Walk Score no tiene API para Chile. ITDP Pedestrians First y el Atlas son abiertos y tienen enfoque explícito en cuidadores.
- **10 (APIs):** taginfo de Geofabrik para Chile devolvió 429 de forma persistente. Croma no tiene la CDPD. `extract_markdown` (effort max) sí trae la Ley 20.422 completa desde BCN.
- **12 (producto y UX):** propuesta de 7 lentes con barra de cobertura, "mapa de ignorancia" y matriz JSON como motor de reglas (sección 4.3 y archivo `scratch/03/matriz_necesidades.json`).
