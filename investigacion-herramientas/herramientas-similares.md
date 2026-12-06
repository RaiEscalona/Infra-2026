# Herramientas similares: simulación de edificios y validación de contaminación

**Fecha de la investigación:** 2026-12-05
**Contexto:** hackathon Infra Futuro, track "Sociedad, Ciudades y Territorio" (CChC). Idea en evaluación: una herramienta que simule la construcción de un edificio y valide su cumplimiento frente a contaminación lumínica, acústica y ambiental, apoyándose en el visor "Estratos" y su modo inmersivo del cielo.

**Cómo leer este documento**
- Todo lo que sale de búsquedas web está marcado con su fuente. Las cifras comerciales (precios, ahorros de tiempo) son del proveedor o de la prensa y **no están verificadas de forma independiente**.
- "No encontré" significa que la búsqueda no lo mostró. **No prueba que no exista.**
- Las páginas de Autodesk bloquean la lectura automática (error 403). Lo que se dice de Forma viene de **extractos de búsqueda de páginas de Autodesk** y de páginas de documentación, no de una lectura completa. Conviene abrirlas en un navegador para confirmar.
- La sección 5 (marco legal) es **conocimiento general**, no una búsqueda de hoy. Hay que confirmar artículos y vigencia en el texto oficial.

---

## 1. Resumen ejecutivo

1. Existen herramientas para **cada pieza por separado** (diseño con simulación ambiental, revisión de normas de construcción, luz invasiva, ruido, brillo del cielo). **No encontré ninguna** que junte en una sola verificación luz, ruido y ambiente contra **normas chilenas**.
2. **Autodesk Forma Site Design** es la referencia más cercana: simula ruido, viento, luz diurna, horas de sol, microclima y carbono incorporado sobre un edificio en fase temprana. No encontré que evalúe contaminación lumínica nocturna ni que traiga la normativa chilena.
3. **Revi** (CChC + CENIA) es la herramienta chilena de IA para tramitar permisos de edificación. Revisa documentos y normas de construcción. **No encontré que evalúe contaminación o impacto ambiental.** Es complementaria, no competidora.
4. El espacio libre está en: unir contaminantes en una sola salida, usar la **norma chilena (DS 1/2022 y DS 38/2011)** y mostrar el resultado de forma **visual e inmersiva** para un vecino, no solo para un especialista.

---

## 2. Listado de herramientas, por tipo

### 2.1 Diseño temprano con simulación ambiental
| Herramienta | Qué hace | Limitación para este proyecto | Enlace |
|---|---|---|---|
| **Autodesk Forma Site Design** | Análisis de sol, luz diurna, viento, ruido, microclima y carbono sobre masas de edificio. Ver sección 3. | Sin normas chilenas ni luz nocturna encontradas. De pago. | [Autodesk](https://www.autodesk.com/products/forma-site-design/environmental-impact-analysis) |
| **TNO Urban Strategy** | Gemelo digital de calidad del aire y ruido a partir de tráfico, flota y meteorología. | Es de planificación estratégica, no revisa un edificio puntual. | [TNO](https://tno.nl/en/newsroom/insights/2023/04/urban-strategy-digital-twins-mobility) |
| **Flujo de Chalmers** | Simula viento, energía y ruido por alternativa de diseño y junta resultados en un gemelo. | Es investigación académica. | [Chalmers](https://research.chalmers.se/publication/546286/file/546286_Fulltext.pdf) |
| **MIT CityScope** | Mesa con bloques físicos: se mueven edificios y cambian los indicadores en tiempo real. | Foco en tráfico y zonificación. | [MIT Media Lab](https://www.media.mit.edu/publications/cityscope/) |
| **Virtual Singapore** | Gemelo 3D del país: viento, ruido y tráfico. | Es un proyecto estatal, no replicable. | [Tech.gov.sg](https://www.tech.gov.sg/technews/5-things-to-know-about-virtual-singapore/) |
| **Gemelo digital de Madrid** | Analiza el impacto de proyectos con datos, sensores y simulación. | Proyecto municipal. | [Interempresas](https://www.interempresas.net/TIC/662776-Madrid-convierte-su-Gemelo-Digital-en-herramienta-para-planificar-y-gestionar-ciudad.html) |

### 2.2 Luz y cielo nocturno
| Herramienta | Qué hace | Limitación | Enlace |
|---|---|---|---|
| **AGi32** | Calcula luz invasiva en el deslinde y ejecuta una prueba de cumplimiento (por ejemplo, el modelo de ordenanza de IDA/IES y AS/NZS 4282). | Es para ingenieros de iluminación. No muestra el cielo ni el efecto en observatorios. | [Documentación](https://docs.agi32.com/AGi32/Content/adding_calculation_points/Calculations_Obtrusive_Light-Concepts.htm) |
| **DIALux evo 13.1** | Diseño de iluminación con evaluación de luz invasiva (inmisión). | Mismo foco en la luminaria. | [DIAL](https://www.dial.de/en-GB/news/avoid-light-immission-targeted-lighting-design-with-dialux-evo-131) |
| **Modelo Illumina (Teide)** | Modelo numérico de brillo del cielo; probó reemplazar luminarias. | Investigación, no herramienta de permiso. | [arXiv](https://arxiv.org/pdf/2005.14160) |
| **Dark Sky Planning Guideline (NSW, Australia)** | Reglas por distancia al observatorio Siding Spring. | Es un documento, no software. | [NSW Planning](https://www.planning.nsw.gov.au/the-planning-system/environment-and-heritage/dark-sky/dark-sky-planning-guideline) |
| **NorDark-DT** | Gemelo digital de infraestructura de alumbrado urbano. | Investigación (2025). | [Environment and Planning B](https://ideas.repec.org/a/sae/envirb/v52y2025i3p667-688.html) |
| **Stellarium** | Planetario libre que baja las estrellas según el brillo del cielo (Bortle). | Sin edificios ni normas. | [Stellarium Labs](https://stellarium-labs.com/blog/light-pollution/) |

### 2.3 Ruido
| Herramienta | Qué hace | Uso en Chile | Enlace |
|---|---|---|---|
| **CadnaA** | Mapas de ruido y estudios de impacto. | El mapa de ruido del Gran Santiago se hizo con CadnaA. | [DataKustik](https://www.datakustik.com/products/cadnaa/) · [Mapa de ruido](https://metadatos.mma.gob.cl/sinia/articles-52665_Fase_IVMapaRuidoStgoGeneral.pdf) |
| **SoundPLAN** | Modelado de ruido vial, ferroviario, industrial y aéreo. | Hay estudios chilenos que lo usan, por ejemplo uno de 2025 para un edificio en La Florida evaluado contra el DS 38/2011. | [SoundPLAN](https://www.soundplan.eu/en/software/soundplannoise) |

### 2.4 Revisión automática de normas de construcción (no miden contaminación)
| Herramienta | País de origen | Qué hace | Enlace |
|---|---|---|---|
| **Archistar (AI PreCheck)** | Australia | Revisa planos contra zonificación y código. La usan unos 30 gobiernos locales, entre ellos Austin. | [archistar.ai](https://archistar.ai/echeck/government) |
| **Symbium** | EE. UU. | Revisa cumplimiento contra códigos de edificación, zonificación y energía, y envía permisos. | [symbium.com](https://symbium.com/) |
| **UpCodes AI** | EE. UU. | Complemento de Revit que revisa el modelo contra el código. | [TechCrunch](https://techcrunch.com/2018/06/11/by-automating-code-compliance-upcodes-ai-is-the-spellcheck-for-buildings/amp/) |
| **Ulama** | EE. UU. | Complemento de Revit con reporte para el permiso. Sitio oficial **sin confirmar** (un directorio lo lista como `ulama.tech`). | [Directorio](https://www.aecplustech.com/tools/ulama) |

### 2.5 Simulación de opinión y participación
| Herramienta | Qué hace | Enlace |
|---|---|---|
| **Planificación participativa con agentes de IA (Tsinghua)** | Agentes que simulan a un planificador y miles de residentes. | [arXiv 2402.17161](https://arxiv.org/abs/2402.17161) |
| **Gemelo de Lausana con asistentes IA** | Plataforma de participación con dos asistentes de IA. | [arXiv 2604.16348](https://arxiv.org/abs/2604.16348) |
| **Santiaguito (Platanus Hack 26)** | Simula viajes al trabajo en Santiago con el Censo 2024 y una maqueta 3D. | [santiaguito.cl](https://santiaguito.cl) |

### 2.6 En Chile
| Herramienta | Qué hace | Enlace |
|---|---|---|
| **Revi** (CChC + CENIA) | IA para tramitar permisos de edificación. Ver sección 4. | [Pauta, oct-2025](https://www.pauta.cl/ciudad/2025/10/29/cchc-y-cenia-lanzan-revi-sistema-de-inteligencia-artificial-que-moderniza-la-tramitacion-de-permisos-municipales.html) |
| **Piloto de digitalización de trámites de obras** | Plan piloto para digitalizar trámites municipales (jul-2026). | [ArchDaily](https://www.archdaily.com/1114265/chile-to-launch-pilot-program-to-digitize-municipal-procedures-for-urban-works) |
| **Gemelo digital de Punta Arenas (CChC)** | Réplica virtual de la ciudad en capas 2D y 3D. | [Pauta](https://www.pauta.cl/ciudad/punta-arenas-la-ciudad-que-queremos-el-proyecto-de-la-cchc-que) |
| **Protocolos de verificación del DS 1/2022 (SMA/MMA)** | Define cómo se verifica la norma lumínica. No es software de cálculo. | [MMA](https://luminica.mma.gob.cl/wp-content/uploads/2024/09/02-Control-y-Fiscalizacion-DS1-MMA.pdf) |

**Hueco encontrado:** ningún resultado mostró un software que verifique el cumplimiento del DS 1/2022 antes de construir. La SMA menciona un sistema de reportes (SISAT, módulo "Lumínica"), pero no encontré detalles de su funcionamiento.

---

## 3. Análisis detallado: Autodesk Forma

### 3.1 Qué es y cómo se llama (cuidado con el nombre)
- **Forma Site Design** es la herramienta de diseño temprano de sitios y edificios con análisis ambiental. Viene de **Spacemaker**: Autodesk anunció su compra en noviembre de 2020 ([Wikipedia](https://en.wikipedia.org/wiki/Autodesk)). Los primeros artículos sobre Forma que encontré son de 2023.
- **Ojo:** "Autodesk Forma" también se usa como nombre de marca de otros productos de Autodesk (la gestión de construcción antes llamada Autodesk Construction Cloud, y Forma Data Management). Varias reseñas que aparecen al buscar "Autodesk Forma" son de ese producto, **no del de diseño**. Al citar, hay que decir siempre **"Forma Site Design"**.

### 3.2 Análisis que ofrece (según Autodesk)
Fuente general: [página de análisis de impacto ambiental](https://www.autodesk.com/products/forma-site-design/environmental-impact-analysis). Es **material de marketing**.

| Análisis | Qué dice Autodesk | Qué pude confirmar |
|---|---|---|
| **Horas de sol** | Horas de sol en el suelo y en las fachadas. | Descripción general. Sin método detallado. |
| **Luz diurna** | Basada en cuánto "cielo" queda expuesto a un punto de la fachada. Identifica zonas con luz insuficiente o excesiva. | Parecida al "factor de cielo visible" del módulo Cielo Común de Estratos. |
| **Energía solar** | Disponible en la lista de análisis. | Sin más detalle. |
| **Viento** | Modo rápido (ML) y modo detallado. | **No confirmé** si el detallado usa CFD. |
| **Microclima** | Confort térmico exterior a partir de sol, viento y clima local. | Descripción general. |
| **Carbono incorporado** | Mide el impacto de carbono del edificio. | Se incluye en la AEC Collection o se compra aparte. |
| **Ruido** | Ver abajo. | El más documentado. |
| **Área** | Métricas del sitio. | Sin más detalle. |

### 3.3 Ruido en detalle (lo más relevante para este proyecto)
Fuentes: [documentación de la API](https://aps.autodesk.com/en/docs/forma/v1/embedded-views/useful-concepts/analysis/noise/), [blog de Autodesk](https://www.autodesk.com/blogs/design-with-forma/game-changing-rapid-noise-analysis-comes-to-forma-2/), [foro de Autodesk](https://forums.autodesk.com/t5/community-blog/autodesk-forma-noise-analysis-for-average-daily-traffic-and-more/ba-p/12456225).
- **Modo detallado:** parte de los conteos de tráfico anual promedio de las calles del proyecto y estima el ruido percibido en decibeles. La documentación lo marca como **beta**. Demora de 5 a 20 minutos.
- **Modo rápido:** una red neuronal entrenada con "decenas de miles" de simulaciones predice el ruido a nivel de suelo. Autodesk dice que considera ruido de calles y de trenes.
- **Datos de entrada:** velocidad y tráfico diario promedio (ADT) de cada calle. Autodesk sugiere sacarlos del sitio web del departamento de transporte del estado (de EE. UU.).
- **Lo que no encontré:** datos de validación, margen de error, el estándar acústico que usa, ni umbrales de decibeles oficiales. Una respuesta no fechada en el foro dice que solo simula ruido de calles.

### 3.4 Lo que **no** encontré
- Contaminación **lumínica nocturna** (luz artificial, luminarias, brillo del cielo).
- Normas **chilenas**: OGUC, planes reguladores, rasantes, DS 1/2022, DS 38/2011.
- Casos de uso en Chile, soporte local o datos base de terreno y edificios para Chile. Autodesk dice que las fuentes de datos varían por país y que hay terreno de Esri. La cobertura en Chile **queda sin confirmar**.

### 3.5 Formatos e integración
- Importa modelos **IFC y OBJ**, y tiene complementos para **Revit y Rhino** ([página de Autodesk](https://www.autodesk.com/products/forma-site-design/environmental-impact-analysis)).

### 3.6 Extensibilidad (¿se podría agregar un análisis propio?)
- Existe el **Forma Embedded View SDK** (JavaScript) y una [API de Forma](https://aps.autodesk.com/en/docs/forma/v1). Permite vistas propias, proveedores de datos y llamadas HTTP, incluso con WebAssembly ([clase de Autodesk University 2024](https://www.autodesk.com/autodesk-university/class/Extending-Autodesk-Forma-to-Create-Powerful-Analysis-Solutions-for-the-AEC-Industry-2024)).
- La API de análisis expone resultados crudos de **ruido y sol sobre el suelo**.
- **Aviso con fecha:** según la documentación actual, desde el **16 de diciembre de 2026** el marketplace de Autodesk pausa nuevos envíos de extensiones de Forma Site Design. Hay que verificarlo antes de planear una extensión.

### 3.7 Precio (fuente: página de Autodesk citada por un buscador; confirmar antes de usar)
| Plan | EE. UU. | Australia |
|---|---|---|
| Mensual | US$ 85 | A$ 125 |
| Anual | US$ 700 | A$ 1.015 |
| 3 años | US$ 2.100 | A$ 3.050 |

- **AEC Collection:** incluye Forma Site Design sin costo adicional. Precio listado: US$ 3.675 al año.
- Hay una modalidad de pago por uso (Flex).
- **No encontré el precio para Chile.** Varias reseñas de terceros dan cifras mucho más altas y parecen desactualizadas.

### 3.8 Críticas
- **No encontré reseñas del producto de diseño.** Lo que apareció eran reseñas del otro producto que comparte el nombre. Hay que buscar con "Spacemaker" o "Forma Site Design".

### 3.9 Cómo se compara con la idea del equipo
| | Forma Site Design | Idea del equipo |
|---|---|---|
| Usuario | Arquitecto o diseñador | DOM, SMA, desarrollador y vecino |
| Luz y cielo nocturno | No encontrado | Núcleo del producto (Estratos) |
| Normas chilenas | No encontrado | Núcleo (DS 1/2022, y DS 38 como segunda capa) |
| Experiencia | Panel de análisis 3D | Primera persona en la calle (modo inmersivo) |
| Maduración | Producto comercial | Prototipo de hackathon |
| Validación | Con datos de la industria | Calibrado con Globe at Night; aún sin validación equivalente |

**Mensaje para el pitch:** "Forma ya hace ruido, viento y luz diurna. Nosotros agregamos lo que no encontramos: el cielo nocturno y las normas chilenas, y se lo mostramos al vecino." No decir "somos los primeros".

---

## 4. Revi: lo que el sistema debe saber

> Fuentes leídas: dos notas de [Pauta](https://www.pauta.cl/ciudad/2025/10/29/cchc-y-cenia-lanzan-revi-sistema-de-inteligencia-artificial-que-moderniza-la-tramitacion-de-permisos-municipales.html) (oct-2025 y [ago-2026](https://www.pauta.cl/actualidad/2026/08/17/alcaldes-de-la-rm-destacan-avances-de-revi-herramienta-con-ia-ya-ha-revisado-mas-de-1-500-permisos-de-construccion.html)) y una de [24 Horas](https://www.24horas.cl/actualidad/nacional/cchc-y-cenia-lanzan-herramienta-de-ia-para-acelerar-tramitacion-de-permisos). Son notas de prensa, no documentación técnica.

### 4.1 Qué es
**Revi: Permisos con IA** es una iniciativa de la **Cámara Chilena de la Construcción (CChC)** con el **Centro Nacional de Inteligencia Artificial (CENIA)** para tramitar permisos de edificación y obras menores en las Direcciones de Obras Municipales (DOM). Se probó primero en Maipú y Providencia. Tiene dos asistentes:
- **Clara Revi:** ayuda al solicitante a preparar su expediente con una pre-revisión antes de ingresarlo.
- **Norman Revi:** ayuda al revisor municipal a generar observaciones sobre contenido y forma.

### 4.2 Qué analiza
- **Base normativa:** LGUC, OGUC, ordenanzas de los planes reguladores comunales (sin planos) y circulares seleccionadas del MINVU (DDU).
- **Funciones:**
  1. Checklist de antecedentes: verifica que estén los documentos exigidos para el tipo de solicitud.
  2. Consultas normativas: chat con referencias directas a las normas.
  3. Análisis de la solicitud: revisa la completitud y consistencia de la información.
- **Decisión final:** la mantienen los funcionarios de la DOM. Revi no aprueba ni rechaza permisos.

### 4.3 Qué no revisa (según las notas)
- **Planos:** la primera versión procesa solo documentos de texto. El alcalde de Providencia dijo que el siguiente paso es digitalizar las carpetas y estandarizar los planos para que la IA los analice.
- **Medioambiente, ruido, luz, SEIA:** **ninguna nota los menciona**. No está dicho que no los revise, pero por su alcance documental y normativo, no hay indicio de que lo haga.

### 4.4 Alcance y resultados (según la CChC; no verificados de forma independiente)
- Más de **1.500 expedientes** revisados al 17-8-2026.
- **17 municipios** incorporados. Meta: 22 a fines de 2026 y 75 a fines de 2027.
- Clara Revi: 1.292 usuarios. Norman Revi: 160 funcionarios en 12 comunas.
- Contexto: un permiso puede demorar hasta 249 días, aunque la ley fija un máximo de 30.
- **Tiempos:** la nota de 2025 recoge una *expectativa* de reducción de "hasta 25 %" (del alcalde de Providencia). Un titular de agosto de 2026 dice "hasta 50 %", pero **el texto de esa nota no trae la cifra**. La Universidad de Chile y Stanford participan en el piloto para medir el impacto; no encontré resultados publicados.
- Una búsqueda mencionó un acuerdo con Google Cloud; **ninguna de las notas que leí lo confirma**.

### 4.5 Nota para el sistema (consideración a nivel de permisología y legal)
Si esta herramienta valida cumplimiento ambiental de un edificio, debe tener en cuenta:
1. **Etapa del permiso:** el permiso de edificación ante la DOM es donde actúa Revi. La herramienta del equipo **no reemplaza ni compite** con él. Complementa, mostrando el efecto del edificio en el entorno.
2. **No es un acto administrativo:** el resultado de esta herramienta es informativo. **No aprueba ni certifica** nada. Solo la DOM, la SMA, el SEA u otros organismos tienen esas facultades. Cada salida debe decir "estimación temprana, no sustituye estudios ni fiscalización oficial".
3. **Alcance de Revi sin cobertura ambiental conocida:** hay un vacío entre el permiso de construcción y la fiscalización ambiental. Ese vacío es el espacio de la herramienta.
4. **Evolución futura de Revi:** si incorpora planos digitalizados, podría abrirse un punto de integración. No hay anuncio de que vaya a cubrir contaminación.
5. **Datos:** la herramienta debe indicar fuente y nivel de confianza de cada cifra (medido, modelado o estimado), como ya hace Estratos.

---

## 5. Marco legal chileno (conocimiento general: verificar en texto oficial)

**Normas base:** LGUC (ley marco), OGUC (reglamento) y planes reguladores (PRMS en Santiago y PRC de cada comuna).

**Qué se revisa en un permiso de edificación:**
- **Uso de suelo y normas urbanísticas:** usos permitidos, altura máxima, constructibilidad, ocupación de suelo, densidad, antejardín, adosamientos, **rasantes y distanciamientos** (protegen sol y luz de vecinos), estacionamientos y áreas de riesgo.
- **Seguridad:** estructura y sismo (NCh433 y otras), incendio y evacuación, instalaciones (eléctricas, sanitarias, gas).
- **Habitabilidad:** aislación térmica y acústica, ventilación e iluminación natural.
- **Accesibilidad universal:** Ley 20.422 y DS 50/2015.
- **Entorno:** estudio de impacto en el tránsito (EISTU) en proyectos grandes, patrimonio, cesiones de áreas verdes.

**Normas ambientales (se fiscalizan aparte del permiso de edificación):**
- **SEIA** (Ley 19.300): solo proyectos de cierto tipo y tamaño. Evalúa ruido, aire, agua y fauna.
- **Ruido:** DS 38/2011 (MMA) para fuentes fijas. Según un resultado de búsqueda, su revisión se inició en 2019; hay que verificar si hay versión nueva.
- **Luz:** **DS 1/2022 (MMA)**, norma de emisión de luminosidad artificial. Según los resultados, rige para nuevas instalaciones y recambios en todo el territorio; el **DS 43/2012** sigue aplicando en Antofagasta, Atacama y Coquimbo. La SMA fija los procedimientos de verificación (protocolos PCL N°1, N°3 y N°4). En agosto de 2026 se inició una revisión del DS 1.
- **Aire:** planes de descontaminación por zona.

**Reformas recientes mencionadas en fuentes del equipo y de las búsquedas (verificar):**
- **Ley 21.826:** modificó la LGUC para agilizar permisos.
- **Ley 21.770 (permisología, sep-2025):** según la investigación del equipo, obliga a hacer planes reguladores en 18 a 24 meses.
- **Ley 21.718 (vigente desde ene-2025):** según la investigación AccessChile del repositorio, quitó la revisión de accesibilidad del permiso y de la recepción.

**Etapas:** anteproyecto → permiso de edificación (DOM) → construcción → recepción final.

---

## 6. Oportunidades y recomendaciones

1. **Foco:** que **luz y cielo** sean el contaminante central (datos sólidos y diferencial). Ruido y aire entran como segunda capa, con aviso de que son más aproximados.
2. **Datos que faltan para ruido:** el repositorio actual no tiene mapas acústicos ni datos de tráfico. Hay que confirmar con el equipo antes de prometerlo.
3. **Posicionamiento:** complementar a Revi y diferenciarse de Forma por cielo nocturno, norma chilena y experiencia inmersiva.
4. **Honestidad del modelo:** declarar que es estimación temprana y que sus incertidumbres son altas (alturas de edificios estimadas, magnitud límite estimada, etc.).
5. **Ojo con el pitch:** el jurado conoce Revi (la CChC es sponsor).

## 7. Pendientes de verificación
- Abrir las páginas de Autodesk en un navegador y confirmar métodos (CFD, estándares acústicos), cobertura de datos para Chile y precio local.
- Confirmar el sitio oficial de Ulama.
- Buscar reseñas de Forma Site Design usando también el nombre "Spacemaker".
- Confirmar vigencia y texto actual del DS 1/2022, DS 38/2011 y las leyes mencionadas.
- Confirmar si Revi planea cubrir temas ambientales.
