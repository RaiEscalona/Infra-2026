# Z16 — Integración de las cinco dimensiones: modelo de razonamiento para la IA de NETEO

Agente Z16 · Zero Extra Budget · consulta del 2026-12-05 · UF 41.474,35 (repo, mindicador 2026-12-05)

Entregables: este informe, `data/viability_schema.json` (esquema `neteo-viabilidad/0.1`, matriz elemento × dimensión, 8 reglas de ejemplo, 37 evidencias y la evaluación de 5 cambios; validado con JSON Schema 2020-12) y auxiliares en `scratch/Z16/` (`generar_viabilidad.py` calcula las cifras, `construir_json.py` arma y valida el JSON, textos oficiales descargados).

Lecturas del repo: `DISENO.md` §2b, `arquitectura_sistema.md` §3 y §6, `evaluador_diseno.md`, `intervenciones.json`, `coeficientes.json`. Informes de otros agentes leídos al final: Z01, Z02, Z03, Z04, Z13, Z14, Z15 (y sus datasets `element_modifiability_architecture`, `structural_constraints`, `modification_permits_cl`).

---

## 1. Resumen ejecutivo

**Propuesta.** La IA no "razona" sobre el edificio con un LLM. Hay un **grafo del proyecto** (IFC + espacios + partidas + reglas + documentos) y, sobre él, un **evaluador determinista por dimensión** que entrega para cada cambio un nivel de viabilidad: `automatico < condicionado_revision < requiere_tramite < no_viable`. El LLM hace tres cosas: extraer datos de documentos (con segunda fuente), conversar con el arquitecto y redactar la explicación a partir del JSON (validada). Nunca decide si algo cumple una norma ni si una estructura aguanta, y nunca firma.

**Prueba con un edificio sintético** (8 pisos de muros de hormigón, 64 departamentos, 2 subterráneos, Santiago, permiso aprobado, obra sin iniciar; todo supuesto) y los cinco cambios del encargo:

| Cambio | Nivel | Decisión | ΔCAPEX (UF) | Qué reduce |
|---|---|---|---|---|
| CAM-01 Hormigón con cemento con adiciones | requiere_tramite (lectura conservadora de Z15) | proponer con condiciones, prioridad 1 | +557 (rango 0 a +1.118; sin cotización) | −296 tCO2e (−372 a −214), una vez |
| VEN-01 Ventanas PVC Low-E por aluminio | requiere_tramite | proponer con condiciones, prioridad 2 | +118 (−350 a +585; el signo lo da la cotización) | −26 tCO2e incorporado; ~16.400 kWh/año de calefacción (aparte) |
| SUB-01 Un subterráneo menos | **no_viable** | **reformular**, prioridad 2 | −13.000 a −26.000 (3 fuentes) y −12.250 de ingreso de plazas | −208 tCO2e |
| TV-01 Techo verde extensivo | requiere_tramite | proponer con condiciones, prioridad 4 (no financiable solo) | +1.341 (635 a 2.044) | **no baja carbono neto** (+8 t a 30 años); retiene ~56 m³/año |
| FAC-01 Fachada con trepadoras | requiere_tramite | **descartar por ahora**, prioridad 5 | +527 (287 a 764) y ~35 UF/año | enfría el muro; usa ~79 m³/año de agua |

Hallazgos que ordenan el diseño:

1. **El presupuesto no cierra con lo que hoy es proponible.** CAM-01 + VEN-01 cuestan +675 UF (p10-p90: 295 a 1.061; probabilidad de ≤ 0: 0,8 %) y evitan ~322 tCO2e (33 % del carbono del hormigón). Hace falta una fuente de ahorro; la única grande es SUB-01, que hoy está bloqueado. Si SUB-01 se reformulara con éxito, el paquete CAM + VEN + TV quedaría en −18.000 UF (−21.400 a −14.100) y −461 tCO2e (47 %). Esa es la lección de integración: **la viabilidad de un cambio depende de otro**.
2. **Una regla determinista mató la propuesta más rentable.** El PRC de Santiago (texto de junio de 2026, art. 39) exige 1 plaza cada 2 viviendas más 15 % de visitas: 37 plazas; con un subterráneo y las salas técnicas reubicadas quedan 35. Falla por 2. La salida jurídica (D.S. 68/2026: rebaja hasta la mitad cerca de estaciones) está bajo requerimiento ante el Tribunal Constitucional (Z02): el sistema debe marcar reglas con **estado de vigencia** y no apoyar un cambio solo en una regla en disputa.
3. **Las fuentes discrepan y la IA debe mostrarlo.** Para el hormigón bajo carbono, Z13 dice "especificación (N1)", Z14 "permitir con chequeo" y Z15 "modificación con cálculo modificado" (OC-05). Se adopta la más restrictiva y se registra el conflicto (`conflictos[]` en el esquema).
4. **Con permiso vigente y sin recepción, todo cambio es modificación de proyecto** (OGUC 5.1.17; Z15 D4). Los cuatro cambios que sobreviven caben en **un solo ingreso** a la DOM (25 días hábiles, 15 con revisor independiente; 0,75 % del presupuesto prorrateado; Z15). Agruparlos es parte del producto.
5. **Lo que reportan los papers no alcanza para delegar.** Extracción de reglas con LLM: 97 % de precisión en cláusulas cuantitativas del IBC, pero **F1 de 53 a 71 %** al traducir el Código de Construcción de Nueva Zelanda a LegalRuleML (GPT-3.5, pocos ejemplos); lectura de planos por modelos de visión: **0,40 a 0,55** de exactitud contando puertas y ventanas; diseño de vigas con un solo prompt: **37 %** de aciertos de punta a punta (88-90 % con prompt estructurado). Tres pasos al 97 % dan 91 %; tres al 90 %, 73 %.
6. **CORENET X, a 14 meses de ser obligatorio (oct-2025) para los proyectos grandes, todavía no automatiza la mayoría de las reglas**: según su página oficial, el Model Checker hace hoy chequeo de esquema IFC y de calidad del modelo; el chequeo regulatorio es "progresivo". Chile (Planbim + DOM en Línea) ya diseña la evaluación automática de normas urbanísticas con IFC.
7. **El repo tiene supuestos que esta integración refuta o corrige** (§12): especies nativas de la fachada verde que no sombrean en verano (el soldadito está inactivo en verano y llega a 2-3 m), agua de trepadoras subestimada hasta 5 veces, carga del techo verde de 80-150 kg/m² contra 120/200/250 (Z14), y "hormigón invisible" que en realidad exige modificación.

---

## 2. Hallazgos principales

### 2.1 Estado del arte en verificación automática de normas

| Sistema | Qué hace | Cómo representa las reglas | Estado y límites (verificado) |
|---|---|---|---|
| **CORENET X** (BCA, Singapur) | Portal de permisos con IFC-SG; Model Checker | Reglas ejecutadas por motor de reglas; salida en BCF | IFC-SG obligatorio desde ≥ 5.000 m² GFA nuevo; envío por CORENET X obligatorio desde el 1-oct-2025 para ≥ 30.000 m² (circular URA DC25-01; el plan original era 1-abr-2025, DC23-07). El Model Checker tiene tres componentes (esquema IFC, calidad, regulatorio); la página oficial dice que hoy están los dos primeros y el regulatorio llega "progresivamente". |
| **Solibri** | Motor de reglas sobre IFC (Finlandia, 1996 según Potter 2022) | Rulesets propios (código) | Base del sistema finlandés RAVA3Pro; en 2025 BCA/AcePLP lanzaron en beta un verificador de accesibilidad (Código de Accesibilidad 2025) sobre Solibri. Cada resultado se liga a la cláusula. |
| **e-PlanCheck / FORNAX** (Singapur) | Primer verificador de planos sobre IFC (inicio 2000) | Código sobre IFC | Sucedió a BP-Expert (2D, fracasó: propietario, datos malos, poca cobertura). No confundir con "e-PlanCheck" de e-PlanSoft (EE. UU.), que es revisión electrónica de PDF, no verificación automática. |
| **ACCORD** (UE, 2022-2025) | Microservicios de cumplimiento para permisos digitales | Ontología BCO/AEC3PO + lenguaje BCRL + IDS; NLP de códigos; Solibri como servicio | Costo total 4,3 M€; demostrado en Reino Unido, Finlandia, Estonia, Alemania y España; incluye verificación de Eurocódigo y carbono del ciclo de vida. Software abierto. |
| **IDS 1.0** (buildingSMART) | Define qué información debe traer un IFC | XML con facetas (entidad, propiedad, material, clasificación) | Estándar final el 1-jun-2024 (200 personas, 34 países). Valida **presencia y valores**, no calcula (no suma áreas ni compara con tablas). |
| **mvdXML 1.1** | Vistas de modelo y validación | XML | buildingSMART lo da por "inimplementable" y recomienda IDS. |
| **SMARTcodes / AutoCodes** (ICC, Fiatech) | Códigos del IBC legibles por máquina | Etiquetado de textos | SMARTcodes perdió financiamiento tras 2008; AutoCodes cerró su prueba de concepto (accesibilidad y evacuación del IBC 2009) en 2012. Potter (2022) las cuenta entre los proyectos que no llegaron a producción. |
| **ResCheck / ComCheck / SolarAPP+** (EE. UU.) | Cumplimiento de energía y solar | Formularios y cálculo estrecho | Los casos que sí funcionan son estrechos; en cinco jurisdicciones piloto SolarAPP bajó el permiso a menos de un día (Potter 2022, cita NREL). |
| **LegalRuleML** (OASIS, v1.0) | Representar normas | XML con operadores deónticos, derrotabilidad, vigencia | Estándar de 2021; modela excepciones y jurisdicción; pesado de producir a mano. |
| **Hong Kong BD / Corea (KBIM-SEUMTER)** | Herramientas oficiales sobre BIM | Plug-ins de área, sanitarios, fuego, separación | HK tiene hoja de ruta de BIM desde dic-2023; Corea probó un prototipo de envío IFC con chequeo y generación de reglas. |
| **Chile: Planbim + DOM en Línea** | Plataforma de permisos del MINVU | — | DOM en Línea: 104 municipalidades habilitadas, 9.775 trámites digitales en 2025, meta de cobertura total en 2027 (Instituto de la Construcción, ene-2026). Planbim diseña la **evaluación automática de normas urbanísticas con IFC** (meta 2025; sin fecha verificada de producción). |

Lectura de conjunto (Potter 2022 y los hechos anteriores): el cuello de botella no es el motor de reglas sino (1) traducir normas a reglas sin ambigüedad, (2) tener un modelo con la información, (3) lograr que el resultado se acepte como prueba de cumplimiento. Lo que funciona es estrecho, transparente (muestra cada chequeo) y acordado con quien aprueba. **Por eso NETEO no automatiza "el cumplimiento": automatiza un tamizaje honesto y entrega al humano lo que debe firmar.**

### 2.2 LLM para leer normas, planos y estructuras: tasas de error reportadas

| Tarea | Resultado | Fuente (enlace verificado) |
|---|---|---|
| Norma → LegalRuleML (código de construcción de NZ, GPT-3.5 con pocos ejemplos) | F1 53,5 % a 71,1 %; techo con elección óptima 75,4 %; el modelo supervisado previo daba 68,4 % en validación | Fuchs et al. 2024, arXiv 2407.21060 (leído el PDF) |
| Representaciones intermedias para parsear normas | hasta +6,6 puntos de F1; permiten humano en el bucle | Advanced Engineering Informatics 2024, doi 10.1016/j.aei.2024.102735 |
| IBC → programa lógico con prompts (51 requisitos) | precisión 97,37 %, exhaustividad 95,88 % | Yang y Zhang 2024, doi 10.1016/j.autcon.2024.105817 |
| Cláusula → funciones atómicas → código | +19 % sobre afinación; casi 100 % en cláusulas simples; > 90 % con 2-3 funciones | LLM-FuncMapper, arXiv 2308.08728 |
| Motor completo de verificación con LLM (reglas, extracción BIM, ejecución) | F1 97 % (clasificación), 100 % (dependencias); 97,7 % de exactitud en ejecución | Iversen 2025, doi 10.1016/j.autcon.2025.106707 |
| Semi-automático con Revit (GPT, Claude, Gemini, Llama) | ChatGPT 4.0 y Claude 3.5 completaron todas las reglas; Claude 3,4 iteraciones contra 6,8, éxito medio 23,7 % | MDPI Electronics 14(11):2146 (2025) |
| BERT + gramática + revisión humana por confianza | F1 95,8 %; horas de trabajo −90 % (168 contra 1.620) en un proyecto de infraestructura eléctrica | Buildings 16(4):719 (2026), doi 10.3390/buildings16040719 |
| Traducir normas a IDS con IA | los archivos generados **no pasaron la validación** del validador IDS; mejoran con RASE | Karn y Tekavec, Digital Building Permit Conf., doi 10.1007/978-3-032-18226-5_28 |
| Lectura de planos: contar puertas y ventanas | 0,40 a 0,55 de exactitud; OCR hasta 0,95 | AECV-Bench, arXiv 2601.04819 |
| Preguntas sobre planos CAD | 33 a 38 % de exactitud | ArchPlanVQA, doi 10.1061/jccee5.cpeng-7571 |
| Área de recintos por modelos de visión abiertos | error medio ≈ 43 %; conteo de píxeles clásico 1,58 % a nivel de plano | Periodica Polytechnica (BME), 2026 |
| Diseño de viga de hormigón con LLM, Norma coreana | 37 % de aciertos de punta a punta con un prompt; 88-90 % con prompt estructurado (1.200 corridas) | Int. J. Concrete Struct. Mater. 2026, doi 10.1186/s40069-026-00950-0 |
| Agentes estructurales con herramientas | éxito medio de 56,8 % a 88,6 % con flujo gobernado (150 escenarios) | StructureClaw, arXiv 2607.14896 |
| Análisis de vigas: LLM solo contra agente que escribe código | sin herramientas "carece de confiabilidad cuantitativa"; con código > 99 % | arXiv 2507.02938 |

Cómo leerlo para diseñar: (a) las cifras ≥ 95 % son de benchmarks cuidados y de cláusulas cuantitativas simples; en semántica difícil baja a 53-71 %; (b) **la lectura de planos como imagen es la peor** (33-55 %), así que el dato debe venir del IFC y los PDF solo con confirmación; (c) en estructuras, lo que sube de 37 % a ~90 % no es un modelo mejor sino **estructura y herramientas deterministas**; (d) incluso los benchmarks tienen errores (Nuha: un factor parcial de la norma europea en vez del Anexo Nacional afectó 3,85 % de los campos de un benchmark de Eurocódigo), así que **los "valores de oro" de NETEO deben verificarse contra el texto oficial**, como se hizo aquí con la Tabla 3 de la OGUC. Todo benchmark citado es de otro país o idioma; no hay medición para normas chilenas.

**Presupuesto de error** (supuesto de independencia): con tres pasos encadenados (extraer la regla, extraer el dato del modelo, ejecutar), 97 % por paso da 0,97³ = 91 %; 90 % por paso, 73 %; con F1 de 60 % en el primer paso, 56 %. Un falso "cumple" cuesta mucho más que un falso "no cumple". De ahí las reglas de diseño de §2.5.

### 2.3 Representación: grafo del edificio, matriz elemento × dimensión y niveles

**Grafo del proyecto** (`ProjectGraph`; extiende `neteo-escena/0.1`, que hoy guarda parcelas, edificios, calles, superficies y vegetación):

```
Nodos                                     Aristas (tipadas)
 Elemento (IfcWall, IfcSlab, IfcWindow…)   contiene / limita / sostiene (camino de carga)
 Espacio (IfcSpace: depto, plaza, bodega)  ocupa / sirve / evacua_por
 Material y especificación (EETT)          especificado_en / compuesto_por
 Partida de presupuesto (APU, UF)          cuantificada_por (IFC→partida) / paga_a
 Regla (norma, art., vigencia, estado)     gobierna / excepcion_de / depende_de
 Documento (plano, EETT, permiso, cálculo) respalda / reemplaza
 Rol (arquitecto, calculista, DOM…)        aprueba / firma / responde_por
 Intención (declarada por el arquitecto)   protege
 Métrica (carbono, agua, calor…)           afecta_a
```

**Propagación de un cambio** (algoritmo): (1) el cambio se expresa como operación sobre nodos (`reemplazar`, `quitar`, `agregar`, `especificar`); (2) recorrido por aristas con radio por dimensión (arquitectónica: espacios y fachada del elemento; estructural: camino de carga hasta fundación; normativa: reglas que gobiernan los nodos tocados y el régimen del permiso; económica: partidas ligadas; ambiental: coeficientes por material y área); (3) cada dimensión devuelve `nivel`, reglas evaluadas, métricas con p10-p90, aprobadores, evidencias, supuestos y datos faltantes; (4) se agrega: `nivel_global` = máximo de severidad; (5) a nivel de **paquete** se detectan interacciones (volúmenes compartidos, fachada compartida, fuentes de financiamiento) y se verifica la restricción `costo.capex_uf <= base` de `neteo-restricciones/0.2`.

**Matriz elemento × dimensión.** El JSON trae 11 filas (`matriz_elemento_dimension`) con el nivel mínimo por defecto al proponer tocar cada tipo de elemento. Extracto:

| Elemento | Arquitectónica | Estructural | Normativa | Económica | Ambiental |
|---|---|---|---|---|---|
| Muro portante (geometría) | requiere_tramite | **no_viable** (solo calculista) | requiere_tramite | condicionado | automático |
| Hormigón (especificación) | condicionado | condicionado | condicionado (Z15: requiere_tramite) | condicionado | automático |
| Muro de contención / subterráneo | condicionado | **no_viable** | requiere_tramite | condicionado | automático |
| Losa de azotea (capas) | condicionado | condicionado | requiere_tramite | condicionado | automático |
| Ventana, mismo vano | condicionado | automático | requiere_tramite | condicionado | automático |
| Plazas de estacionamiento (IfcSpace) | condicionado | condicionado | **no_viable si baja del mínimo del PRC** | condicionado | automático |

Es juicio de diseño de Z16; coincide en lo esencial con Z13 (29 de 66 elementos N3) y Z14 (EST-01, EST-02, EST-07 bloquear).

**Niveles y su significado**

| Nivel | Significa | Quién actúa | Ejemplo del caso |
|---|---|---|---|
| `automatico` | Computable, datos completos, sin elemento estructural; solo informa | Nadie más (queda registrado) | Estructura de VEN-01 (mismo vano) |
| `condicionado_revision` | Un profesional debe revisar o confirmar sin trámite ante la DOM | Arquitecto, calculista, constructor, evaluador | Arquitectura de TV-01 |
| `requiere_tramite` | Modificación de proyecto u otra autorización de un tercero | DOM, SEREMI, CMN, asamblea | Normativa de CAM-01, VEN-01, TV-01, FAC-01 |
| `no_viable` | Una regla dura falla o el cambio está bloqueado | Rediseño ("reformular") | Normativa de SUB-01 |

Invariantes (`politicas_anti_alucinacion` del JSON): `nivel_global` es el máximo; una regla dura incumplida fuerza `no_viable`; en arquitectura, estructura y normativa `automatico` exige datos completos; **ningún cambio que toque un elemento portante, de contención, fundación o diafragma es `automatico`**; los ahorros operacionales se reportan aparte y no cierran el presupuesto; si las fuentes discrepan gana la más restrictiva y se muestra el conflicto. Equivalencias con los niveles de otros agentes: Z13 N0-N1 ≈ automático/condicionado, N2 ≈ trámite/condicionado, N3 ≈ no viable; Z14 permitir ≈ automático, permitir con chequeo ≈ condicionado, solo con ingeniero ≈ trámite, bloquear ≈ no viable; Z15 sin trámite ≈ automático, variación menor ≈ condicionado, modificación ≈ trámite, supera norma urbanística ≈ no viable.

**Representación de reglas (recomendación).** Tres capas: (a) **IDS 1.0** para "qué datos debe traer el IFC" (estándar, con herramientas; NETEO puede publicar un IDS mínimo de entrada: `IfcSpace` con ocupación y área, `IfcWindow` con `ThermalTransmittance`, `IfcWall` con `LoadBearing`, material por capa); (b) un **DSL JSON propio `neteo-regla/0.1`** para lo computable (id, fuente con artículo y URL, vigencia, `aplica_si`, entradas con su origen, expresión, comparador, excepciones, qué nivel produce si cumple/falla/queda indeterminada, estado de curaduría y **pruebas de oro**), inspirado en BCRL de ACCORD; (c) metadatos tipo LegalRuleML (vigencia, jurisdicción, excepciones, **estado**: vigente, vigente bajo requerimiento, en consulta) sin adoptar el XML completo. mvdXML se descarta (en retirada). El JSON incluye 8 reglas reales con pruebas de oro: PRCS art. 39, OGUC 4.1.10 Tabla 3 (zona D, verificada contra el texto MINVU y la diapositiva DITEC), RT 2007 zona 3, OGUC 5.1.17, 5.1.18, 5.1.25, NCh433 7.2.5 y NCh170 15.2.1.

### 2.4 Cómo conversa la IA con el arquitecto

**Fases:** (0) *entender*: mostrar lo que se leyó del IFC con confianza ("64 departamentos, 72 plazas, muros portantes inferidos") y pedir confirmación; (1) *capturar intención* con nueve preguntas; (2) *proponer* una tarjeta por cambio; (3) *condiciones y responsables* como lista de tareas con bloqueantes; (4) *registro de decisiones*; (5) *borrador del expediente de modificación* para firma humana (lista de modificaciones por plano, cuadro de superficies, estimación de derechos: Z15 OC-01 lo lista como acción del software).

**Preguntas de intención** (`dialogo.preguntas_intencion`): (Q1) qué no se puede cambiar sin perder el partido; (Q2) hormigón a la vista; (Q3) programa prometido a compradores (Z13: `leg_promesa_compraventa` es N3); (Q4) fecha del permiso y régimen normativo elegido (5.1.18); (Q5) calculista, revisor y holguras; (Q6) cemento, proveedor y precio del presupuesto; (Q7) objetivo prioritario (carbono, calor, agua, biodiversidad, que alimenta `objetivos` de la restricción 0.2); (Q8) agrupar cambios en una modificación; (Q9) mantención de verdes. Cada respuesta marca `intencion = fija/flexible` en nodos del grafo; el IFC casi nunca la trae (Z13: 0 `IfcObjective` en el IFC probado), y NETEO puede **escribirla** al devolver el modelo.

**Tarjeta de cambio** (campos obligatorios en `presentacion`): qué cambia · por qué es viable · quién debe aprobar · cuánto ahorra o cuesta (CAPEX con rango) · qué reduce · supuestos clave · riesgos residuales · siguiente paso. Ejemplo (CAM-01):

> **Hormigón con cemento de bajo clínker.** Cambia la especificación, no la geometría. Es viable porque no toca forma, programa ni superficie y hay mezclas chilenas declaradas con DAP, incluso de desmolde temprano; faltan cotización, firma del calculista y decidir cómo lo trata la DOM. Aprueban: calculista, revisor de cálculo, constructor y DOM (modificación). Cuesta entre 0 y 1.118 UF (mediana 557; sin cotización): **no ahorra dinero**. Reduce entre 214 y 372 tCO2e (A1-A3 del hormigón, una vez). Supuse 3.092 m³ y 320 kgCO2e/m³. Riesgo: resistencia temprana lenta en invierno. Siguiente paso: dos cotizaciones y ficha de dosificación al calculista.

**Trazabilidad y responsabilidad.** Cada evaluación guarda versión del evaluador y de las reglas, hash de la entrada, qué hizo el LLM y qué validaciones pasó, evidencias con clase A-E, y `decisiones_humanas` con rol, estado y fecha; `firma_ia` es siempre `false`. Base legal: la LGUC art. 18 (texto de la Ley 21.718) hace responsables al arquitecto, al calculista y a los profesionales de suelo y entibación; el art. 116 (Ley 21.718) hace que la DOM verifique solo las normas urbanísticas y que se acompañen los demás antecedentes, y que "el propietario, el arquitecto y los demás profesionales" respondan por lo que suscriban; el revisor independiente responde solidariamente con el arquitecto. NETEO prepara, no presenta. Resultados hacia el arquitecto en **BCF** (formato que ya usa CORENET X).

### 2.5 Cómo evitar alucinaciones normativas y estructurales

| Afirmación | Fuente de verdad | Papel del LLM | Control |
|---|---|---|---|
| Umbral o tabla normativa | Base de reglas versionada, con artículo, URL y vigencia | Propone una regla candidata a partir del texto (`borrador_extraido_por_llm`) | No entra a producción sin curaduría humana y pruebas de oro contra el texto oficial; regresión en cada cambio de norma |
| Cálculo geométrico (áreas, % de ventanas, plazas) | Código sobre el IFC | Ninguno | Validación cruzada con cuadro de superficies y presupuesto |
| Capacidad estructural | Calculista | Ninguno | La IA solo hace tamizaje (reserva de cubierta, fracción de peso sísmico: reglas de Z14) y marca `requiere_juicio_profesional` |
| Costos | Base de precios con cotizaciones, edad y tipo | Ninguno | Rango y clase de dato siempre visibles; sin cotización, la dimensión no sube de condicionado |
| Dato extraído de un PDF o plano | Segunda fuente independiente | Extrae | Si no coincide con IFC, cuadro o planilla: `indeterminado` y se pregunta; confianza por **acuerdo entre fuentes**, no por la autoevaluación del modelo |
| Texto explicativo | El JSON de la evaluación | Redacta | Cada cifra del texto debe existir en el JSON y cada cita resolver a un id de regla y URL (extiende el validador de `arquitectura_sistema.md` §6, que hoy solo valida cifras); si falla, plantilla fija |
| "No lo sé" | — | Debe abstenerse | Un dato faltante nunca se rellena: sube el nivel y entra a `datos_faltantes` |

Umbrales: dato extraído por LLM usado en una regla dura solo con ≥ 2 fuentes concordantes o confirmación humana; regla en estado "bajo requerimiento" nunca fundamenta sola un `automatico`. Asimetría: ante duda, `no_viable` o `requiere_tramite` antes que `automatico`. Pruebas mínimas: casos de oro por regla (el JSON trae pruebas numéricas, p. ej. 64 departamentos → 37 plazas; zona D, orientación sur, U 1,8 → 54 %), casos adversarios (IFC con `LoadBearing=False` en muros reales: Z14 mostró que solo 12 % de los muros del IFC Duplex son `True`, así que **False significa desconocido**) y reglas contradictorias.

### 2.6 Esquema JSON propuesto: `neteo-viabilidad/0.1`

Un objeto por cambio, compatible con `neteo-restricciones/0.2` (mismo vocabulario `metrica/op/valor/relativo_a/factor/tol` y reglas con nombre; mismas ranuras `mutable`). Campos principales (esquema completo en `data/viability_schema.json` → `esquema_evaluacion`, copia en `scratch/Z16/schema_evaluacion.json`):

- `cambio`: `id`, `intervencion_id` (enlaza con `intervenciones.json`), `categoria`, `ranura_0_2` (calles, edificios, fachadas, techos, suelo, programa), `ranura_extension_0_3` (propuesta aditiva: `especificaciones`, `subterraneo`), `elementos_afectados` (con `rol_estructural` e `intencion`), `restricciones_0_2` y `restricciones_evaluadas` (cumple, no_cumple, desconocido).
- `dimensiones`: las cinco, cada una con `nivel`, `estado_datos`, `metodo`, `confianza`, `reglas[]` (id, fuente, entrada, umbral, valor, resultado), `metricas[]` (base, propuesta, delta con central/p10/p90, `tipo_dato`, `confianza`, `categoria`: capex, beneficio operacional aparte, ingreso aparte o ambiental), `aprobadores[]` (rol, acción, obligatorio por qué norma), `evidencia_ids`, `supuestos`, `datos_faltantes`, `preguntas_al_arquitecto`, `conflictos`.
- `veredicto`: `decision` (proponer, proponer_con_condiciones, reformular, descartar), `nivel_global`, `razon_principal`, `condiciones[]` (con responsable y si bloquea), `alternativa_sugerida`, `reevaluar_si`, `prioridad`.
- `presupuesto`: `delta_capex_uf`, `rango_absoluto_uf`, `estado` (cumple, depende_de_cotizacion, no_cumple_sin_financiamiento), `financiado_por`, `beneficios_aparte`.
- `interacciones`, `presentacion` (la tarjeta), `trazabilidad` (con `firma_ia: false`).

Extensiones sugeridas a `neteo-restricciones/0.2`: dos ranuras nuevas (`especificaciones`, `subterraneo`), las reglas con nombre `estructura_no_empeora` y `intencion_arquitectonica`, y `programa.estacionamientos` como métrica.

---

## 3. Fuentes verificadas

Clase A oficial estructurado · B oficial que requiere extracción · C abierto no oficial · D estimado o inferido · E inaccesible. Consultadas el 2026-12-05. El JSON trae 37 evidencias con cita, URL y clase; aquí las principales.

| Fuente | Organismo | URL | Clase |
|---|---|---|---|
| OGUC (texto D.S. 5 D.O. 22-05-2026, rev. 15-09-2026): arts. 2.4.1, 4.1.10 Tabla 3, 5.1.17, 5.1.18, 5.1.25 | MINVU | https://www.minvu.gob.cl/wp-content/uploads/2019/05/OGUC-Mayo-2026-D.S.-N5-D.O.-22-05-2026-rev-15.09.2026.pdf | B |
| D.S. 15/2024 (reglamentación térmica, vigente 28-11-2025) | MINVU / BCN | https://www.minvu.gob.cl/wp-content/uploads/2024/10/Modificacion-art-4110-OGUC_Reglamentacion-Termica.pdf | B |
| MINVU DITEC, actualización RT (RM = ZT D; límites RT 2007) | MINVU | https://www.minvu.gob.cl/wp-content/uploads/2025/11/Actualizacion-RT_DITEC.pdf | B |
| PRC Santiago, texto refundido jun-2026, art. 39 | Municipalidad de Santiago | https://documentos.munistgo.cl/wp-content/uploads/2026/06/Texto-refundido-PRCS-JUNIO-2026.pdf | B |
| Ley 21.718 (LGUC arts. 18 y 116) | BCN | https://www.bcn.cl/leychile/Navegar?idNorma=1208743&idVersion=2025-07-11 | B |
| Ley 21.442 art. 60 | BCN | https://www.bcn.cl/leychile/navegar?idNorma=1174663 | B |
| NCh433 refundida (7.2.5 nivel basal) | INN (copia) | https://ingenieria-civil.github.io/chile/normas/00-NCh-433-Of-1996-Mod-2009-DS-61-2011-refundido.pdf | C |
| NCh3626:2020 techos verdes | MINVU D.E. 37/2021 | https://www.bcn.cl/leychile/Navegar?idNorma=1163051&idVersion=2021-07-29 | B |
| D.S. 68/2026 (OGUC 2.4.1, densidad) | blog NormaCode (fuente oficial: BCN 1228860, no leída) | https://normacode.cl/blog/oguc-decreto-68-2026-que-cambia/ | C |
| Polpaico HormiEco (320 base; ≥ 30 %; DAP 179) | Polpaico | https://www.polpaico.cl/hormigones/hormieco/ | C |
| Manual del Constructor Polpaico, desmolde (NCh170) | Polpaico | https://manualdelconstructor.polpaico.cl/3-el-hormigon/3-11-desmolde-y-descimbre/ | C |
| Precio de estacionamiento (mediana 350 UF) | valortotal.cl (SII) | https://valortotal.cl/articulos/estacionamiento-bodega-departamento-nuevo | C |
| Costo de subterráneo | DF 2015; Cruzat 2026 (LinkedIn); CChC vía Z02 | https://www.df.cl/opinion/columnistas/estacionamientos-gratuitos-y-limitacion-de-derechos-de-propiedad | C |
| Fachada verde en Berlín (15,5 °C; riego 2,5 L/m²/día) | Energy and Buildings | https://www.sciencedirect.com/science/article/abs/pii/S0378778815300761 | C |
| Fuego en fachadas verdes (8 ensayos) | Engel y Kahler, Fire Technology 2026 | https://link.springer.com/article/10.1007/s10694-025-01826-7 | C |
| *Tropaeolum tricolor*, inactivo en verano | Wikipedia, RHS, Vivero Pumahuida | https://es.wikipedia.org/wiki/Tropaeolum_tricolor | C |
| CORENET X: circulares URA DC23-07, DC25-01; Model Checker | URA, BCA | https://www.ura.gov.sg/guidelines/circulars/dc25-01/ · https://info.corenet.gov.sg/model-checker | A/B |
| ACCORD | CORDIS, proyecto | https://cordis.europa.eu/project/id/101056973 · https://accordproject.eu/software-solutions/ | A/C |
| IDS 1.0; mvdXML | buildingSMART | https://www.buildingsmart.org/information-delivery-specification-ids-v1-0-is-approved-as-a-final-standard/ · https://technical.buildingsmart.org/standards/ifc/mvd/mvdxml/ | A |
| LegalRuleML 1.0 | OASIS | https://docs.oasis-open.org/legalruleml/legalruleml-core-spec/v1.0/legalruleml-core-spec-v1.0.html | A |
| Solibri + AcePLP (accesibilidad Singapur) | Solibri | https://www.solibri.com/articles/solibri-and-aceplp-advance-digital-building-compliance-in-singapore-with-the-compliance-checker-for-accessibility | C |
| Potter 2022, historia del chequeo automático | Construction Physics | https://www.construction-physics.com/p/the-ups-and-downs-of-automated-code | C |
| e-PlanCheck de Singapur (2005) | AECbytes | https://www.aecbytes.com/feature/2005/CORENETePlanCheck.html | C |
| ICC SMARTcodes y AutoCodes | ICC | https://www.iccsafe.org/building-safety-journal/press-releases/code-council-fiatech-partner-to-complete-first-phase-of-automated-code-checking-technology/ | C |
| Hong Kong BD, herramientas BIM | Buildings Department | https://www.bd.gov.hk/en/resources/online-tools/building-information-modelling/index.html | A |
| DOM en Línea / Planbim | MINVU, Instituto de la Construcción, Global BIM Network | https://www.iconstruccion.cl/2026/01/28/el-camino-de-dom-en-linea-hacia-un-modelo-avanzado-e-interoperable/ · https://globalbim.org/info-collection/bim-integration-with-the-online-building-permits-platform-dom-en-linea/ | B/C |
| Papers LLM (tabla 2.2) | arXiv, Elsevier, MDPI, ASCE, Springer | enlaces en la tabla; arXiv 2407.21060, 2308.08728, 2601.04819, 2507.02938, 2607.14896 verificados con HTTP 200 | C |

---

## 4. Datos efectivamente disponibles

- **Reglas chilenas con texto leído y pruebas de oro:** Tabla 3 de OGUC 4.1.10 para las zonas A a I (la zona D contrastada con la diapositiva DITEC), RT 2007 (80/60/25 %), PRC Santiago art. 39 (vivienda 0-100 m²: 1/2; > 100: 1/1 y 2/1; visitas +15 %), OGUC 5.1.17 y 5.1.18 completos, OGUC 5.1.25, NCh433 7.2.5. Los textos están en `scratch/Z16/` (`oguc.txt`, `prcs.txt`, `ds15.txt`, `nch433.txt`).
- **Cifras del ejemplo con fuente:** hormigón 320 kgCO2e/m³ y 179 de la DAP; plaza 350 UF de venta, 650 de costo, 20 UF/m² (Z02); ventanas 52 kgCO2e/m² de diferencia (EPD, Z01); 120/200/250 kg/m² de techo verde (Z14); retención y precipitación 286,3 mm/año (DMC, repo).
- **No hay** datos para: un IFC real chileno completo con intención, precios de obra del hormigón bajo carbono, costo chileno de techo o fachada verde, ni una medición de error de LLM sobre normas chilenas.

## 5. Pruebas de acceso

| Consulta | Fecha | Resultado |
|---|---|---|
| Croma MCP (`mcp_list_servers`) | 2026-12-05 | **No disponible**: solo hay servidores `linear` y `Playwright`. Se usó `web_search`, `webfetch` y `curl`. |
| `curl` a 16 URL de papers y estándares (`scratch/Z16/url_check.txt`) | 2026-12-05 | 14 con HTTP 200; las dos de MDPI dieron 403 por bloqueo a bots (vistas en el buscador). |
| Descarga PDF OGUC MINVU (4,4 MB, 577 páginas), PRCS (3,6 MB, 226 páginas), D.S. 15 (19 páginas), NCh433 (77 páginas), arXiv 2407.21060 | 2026-12-05 | OK; texto extraído con `pypdf` vía `uv run`. |
| `webfetch` Polpaico HormiEco, NormaCode D.S. 68, Construction Physics | 2026-12-05 | OK |
| `webfetch` BCN `navegar?idNorma=8201&idParte=…` | 2026-12-05 | Página de carga sin contenido (JavaScript); se usó el PDF del MINVU |
| Validación con `jsonschema` (Draft 2020-12) de las 5 evaluaciones y las 8 reglas; pruebas de oro numéricas | 2026-12-05 | 0 errores |

## 6. Ejemplos reales: el flujo completo para el edificio de 8 pisos

**Edificio EJ-01 (sintético, todo supuesto):** Santiago, 8 pisos de muros de hormigón armado, 64 departamentos de 0-100 m² (3.600 m² útiles), huella 640 m², 2 subterráneos de 1.300 m² con 72 plazas (SS1: 40; SS2: 32 más 44 bodegas y 125 m² de salas técnicas), hormigón 3.092 m³ (0,35 m³/m² sobre rasante, 0,50 en subterráneos), permiso del 30-06-2025 (anterior a la RT nueva), obra sin iniciar. Es del mismo tamaño que un proyecto real publicado (64 unidades, 72 plazas), pero no es ese proyecto.

**Paso 1 · Entender.** Se lee el IFC: 64 `IfcSpace` de vivienda, 72 de estacionamiento, muros con `LoadBearing` (False = desconocido), ventanas con Uw, materiales por capa. La IA muestra lo leído, marca lo inferido y pregunta Q1 a Q9. Régimen: el permiso es previo al 28-11-2025, así que el propietario puede mantener la RT 2007 (5.1.18 inc. 2) o acogerse a la nueva solo para lo que modifica (inc. 1). Con permiso vigente sin recepción, todo cambio es modificación (OC-01).

**Paso 2 · Evaluar cada cambio.**

### CAM-01 · Cemento con adiciones → proponer con condiciones (prioridad 1), `requiere_tramite`

| Dimensión | Nivel | Resultado y evidencia | Marca |
|---|---|---|---|
| Arquitectónica | condicionado | Sin cambio de forma; riesgo solo si hay hormigón a la vista (pregunta Q2) | supuesto: sin hormigón visto |
| Estructural | condicionado | Misma capacidad a 28 días; desmolde de muros ≥ 2 MPa (NCh170 15.2.1, ≈ 12 h a > 10 °C); fondos de losa 13 MPa o 4 días (Z14); madurez NCh3565; el calculista y el constructor prueban el ciclo en invierno | juicio profesional |
| Normativa | requiere_tramite | Z15 OC-05: sustituir material estructural es modificación con cálculo modificado, firma del calculista e informe del revisor (obligatorio en 3 o más pisos, OGUC 5.1.25). Z13 lo ve como N1; Z14 como "permitir con chequeo". Gana la más restrictiva y se registra el conflicto; la DOM podría aceptar menos | conflicto entre fuentes |
| Económica | condicionado | +557 UF (0 a 1.118): 0-15.000 CLP/m³ sobre ~9.300 UF de hormigón (HN30 a 124.675 CLP/m³, Z01). Sin precio público (también lo piden Z02 y Z03). La mayoría de los cementos chilenos ya trae adiciones: el ahorro real depende del cemento ya presupuestado | estimado, confianza baja |
| Ambiental | automático | 3.092 m³ × 320 = 989 tCO2e; reducción 15 % (repo) a 44 % (DAP 179 contra 320): −296 t (−372 a −214), una vez, solo A1-A3 | estimado, confianza media |

### SUB-01 · Quitar un subterráneo → reformular, `no_viable`

| Dimensión | Nivel | Resultado y evidencia | Marca |
|---|---|---|---|
| Arquitectónica | requiere_tramite | 72 plazas bajan a 35-40; bodegas y salas técnicas deben caber en SS1; cambian rampa y núcleo. Z13: estacionamientos y bodegas N3, promesas de compraventa N3 | supuesto: reparto de plazas |
| Estructural | requiere_tramite | **Bloqueado para la IA** (Z14 EST-07). NCh433 7.2.5: el nivel basal está en la base de las fundaciones; otra posición exige análisis. Sin el nivel enterrado sube la presión neta sobre el suelo (se pierde cimentación compensada). En 2010 el daño se concentró en los 2 primeros pisos y el 1.er subterráneo | juicio profesional |
| Normativa | **no_viable** | PRCS art. 39: ⌈64/2⌉ = 32 + ⌈0,15 × 32⌉ = 5 → **37 plazas** (42 con la otra lectura de "15 % adicional"). Quedan 40 − 5 (salas técnicas, 125 m² a 25 m²/plaza) = **35**. Falla por 2. Z15 NU-08 y D10: no se puede bajar del mínimo; descartar o reformular. D.S. 68/2026: rebaja hasta la mitad a ≤ 600 m de estación o cerca de vía expresa o troncal (exigencia ≈ 19): **indeterminado** (se desconoce la distancia y el TC no ha resuelto) | determinista; regla en disputa |
| Económica | condicionado | CAPEX −13.000 a −26.000 UF según fuente: 10 UF/m² (DF 2015) = 13.000; 650 UF/plaza × 32 = 20.800 (Z02); 20 UF/m² (CChC) = 26.000. Aparte, 35 plazas dejan de venderse a ~350 UF: −12.250 UF de ingreso (visitas son bien común, Ley 21.442 art. 60). El balance comercial es del mandante | estimado, 3 fuentes |
| Ambiental | automático | 650 m³ × 320 = −208 tCO2e (−231 a −185); Z02 estima 4,5-6,8 t por plaza con acero (144-218 t) | estimado, confianza baja |

Alternativa **SUB-01R**: un subterráneo con ≥ 37 plazas (salas técnicas y bodegas fuera de SS1, o ganar 2 plazas); pasa a `requiere_tramite`, con reanálisis estructural, mecánica de suelos y decisión del mandante. Segunda vía: D.S. 68 si el TC no lo anula y el predio califica por distancia.

### TV-01 · Techo verde extensivo → proponer con condiciones (prioridad 4)

| Dimensión | Nivel | Resultado y evidencia | Marca |
|---|---|---|---|
| Arquitectónica | condicionado | Quinta fachada, pretiles, acceso de mantención, altura final contra el máximo del PRC (el sustrato suma centímetros) | falta altura máxima |
| Estructural | condicionado | Regla R-A de Z14: 1,2·W ≤ 1,6·L. Azotea de mantención (L = 100 kg/m²): W ≤ 133. Sustrato 6 cm = 120 **cumple**; 10 cm = 200 y 15 cm = 250 **no cumplen**. Peso agregado ≈ 1,1-1,4 % del peso sísmico (REGLA-03). Lo firma el calculista | tamizaje determinista + juicio |
| Normativa | requiere_tramite | Modificación 5.1.17. La OGUC 2.6.3 admite vegetación en la azotea (Z15) pero no regula techos verdes; NCh3626:2020 es la referencia técnica, no una exigencia del permiso | |
| Económica | condicionado | +1.341 UF (635 a 2.044): 2,41-4,94 UF/m² (repo, conversión de USD) menos 0,4-1,0 UF/m² de acabado evitado (supuesto) sobre 450 m². **No cierra Zero Extra Budget** | estimado, sin precio chileno |
| Ambiental | automático | **Carbono neto a 30 años +8 t** (12 t de materiales contra 5 t de ahorro de energía del último piso); retiene ~56 m³/año (45 % de 286 mm; invierno); riego de rescate ~45 m³/año (verano, no se netean) | estimado, confianza baja |

### VEN-01 · Ventanas de PVC Low-E → proponer con condiciones (prioridad 2)

| Dimensión | Nivel | Resultado y evidencia | Marca |
|---|---|---|---|
| Arquitectónica | condicionado | Mismos vanos; cambian perfiles, color, apertura y luz natural (Z13: N1 si la apariencia es equivalente) | |
| Estructural | **automático** | Mismo vano y anclajes; 0 elementos portantes tocados | determinista, completo |
| Normativa | requiere_tramite | **No es forzado por norma**: cumple RT 2007 (ZT 3: 29 % promedio contra 60-80 %) y la Tabla 3 vigente (ZT D, Uw 1,8: N 30 % contra 87 %, O-P 32 % contra 65 %, S 25 % contra 54 %; incluso con Uw 3,6 cumpliría: 77, 53 y 40 %). Cambia elevaciones y ET: modificación (Z15 D4; OC-04 permitiría llevarlo con la recepción, pero "en duda, OC-01"). Z15 RF-03: acreditar 4.1.10 con ensayo o listado oficial | tabla verificada contra OGUC |
| Económica | condicionado | +118 UF (−350 a +585): PVC y aluminio con termopanel se solapan (retail Z01: PVC −2 %); el Low-E suma costo | estimado, baja |
| Ambiental | automático | Incorporado −26 tCO2e (EPD: aluminio 132 contra PVC-U 80 kg/m²; el dato UK de 2013 da 24 kg/m²). Operacional (**aparte**): ΔU 1,8 × 600 m² × 1.189 grados-día × 0,3-0,8 ≈ 16.400 kWh/año; −78 tCO2e en 30 años con red decreciente | estimado, baja |

### FAC-01 · Fachada con trepadoras → descartar por ahora (prioridad 5)

| Dimensión | Nivel | Resultado y evidencia | Marca |
|---|---|---|---|
| Arquitectónica | condicionado | Expresión de la fachada poniente; Z13 N2: anclaje, altura ≤ 15 m, no cubrir vanos | |
| Estructural | condicionado | Anclajes en muro portante de 20 cm: evitar armadura; Z14 INT-11 (anclar a muro HA o losa, no a revoque) | juicio profesional |
| Normativa | requiere_tramite | Modificación 5.1.17. No encontré norma chilena sobre fachadas vegetales y fuego; la evidencia es Engel y Kahler 2026 (plantas secas: propagación rápida y chispas; guías no combustibles, distancia y mantención) | **no verificado con la DOM** |
| Económica | condicionado | +527 UF (287 a 764) y ~35 UF/año de mantención. **No cierra el presupuesto** | estimado |
| Ambiental | condicionado | Muro hasta 15,5 °C más frío (Berlín), hasta 8 °C en Santiago (PUC, Z04); **sin efecto detectable en la calle**. Agua: el repo supone 0-0,12 m³/m²/año (~16 m³); sostener el efecto en Berlín exigió 2,5 L/m²/día (~79 m³/año). Especies: el soldadito del repo está **inactivo en verano** y llega a 2-3 m; lo que cubre 15 m es exótica (parra virgen) y choca con `solo_nativas`; Z04 recomienda exóticas no invasoras y piloto de nativas | conflicto con restricción 0.2 |

**Paso 3 · Paquete.** Escenario A (CAM + VEN): +675 UF (295 a 1.061), P(≤ 0) = 0,8 %, −322 tCO2e (33 % del hormigón). Escenario B (A + TV + FAC, sin fuente de ahorro): +2.543 UF. Escenario C (SUB-01R + CAM + VEN + TV): −18.054 UF (−21.377 a −14.080) y −461 tCO2e (47 %), **pero depende de que SUB-01R exista** y no incluye rediseño ni el ingreso de plazas perdido (~12.250 UF). Orden recomendado: CAM-01, VEN-01, SUB-01 reformulado, TV-01, FAC-01 diferido. Interacciones: el beneficio de CAM-01 baja de 296 a 234 t si se quita un subterráneo; VEN-01 y FAC-01 comparten fachada poniente (no sumar beneficios térmicos); SUB-01R es la única fuente grande que podría financiar TV-01.

**Paso 4 · Conversación y salida.** La IA presenta primero A (lo proponible), explica por qué B no cierra, muestra SUB-01 como "reformular" con lo que debe hacer el arquitecto, y recién entonces ofrece TV-01. Entrega la lista de tareas (cotizaciones, firma del calculista, layout de SS1, consulta a la DOM sobre cemento y rebaja de plazas) y un **borrador del expediente único de modificación** (lista de modificaciones por plano, cuadro de superficies, derechos estimados). Nada se presenta sin firma de arquitecto y propietario.

## 7. Cobertura

Geográfica: Santiago (PRC, zona térmica D, clima DMC Quinta Normal); las reglas son por comuna y zona térmica, y habría que curar cada PRC. Temporal: normas vigentes al 2026-12-05 con D.S. 15/2024 en vigor desde 28-11-2025, D.S. 68/2026 publicado (2-oct-2026) y bajo requerimiento, NCh433:2026 oficial pero aún no vigente (Z14: ~feb-2027). Etapa: se desarrolló "permiso aprobado, obra sin iniciar"; Z15 trae otras cuatro etapas y el motor debe ramificar por etapa.

## 8. Limitaciones

1. **Todo el edificio es supuesto** (tamaño, plazas, volúmenes de hormigón por m², WWR, fecha de permiso, Uw). Las cifras de CAPEX y carbono son órdenes de magnitud para mostrar el método, no una evaluación de un proyecto.
2. Sin cotización de hormigón bajo carbono, techo verde ni trepadoras; el costo del subterráneo tiene tres fuentes que difieren en el doble.
3. Los p10-p90 de las métricas con simulación son percentiles de una distribución triangular con mínimo, moda y máximo supuestos, no intervalos de confianza; en SUB-01 son cotas de fuentes.
4. HDD18 de 1.111 K·día sale de temperaturas medias mensuales (subestima la demanda real); el factor de realización 0,3-0,8 es un supuesto.
5. La interpretación de "15 % adicional" de visitas y el alcance del D.S. 68 no se confirmaron con la DOM ni con el texto oficial (solo un blog y Z02).
6. Los errores de LLM citados son de benchmarks de otros países; no hay medición sobre normas chilenas ni sobre IFC chilenos reales.
7. Croma MCP no estuvo disponible; la OGUC se leyó del PDF del MINVU (la ficha BCN no cargó).
8. Los niveles de la matriz son juicio de diseño de Z16 reconciliado con Z13-Z15, no una norma.
9. No se implementó el evaluador: el JSON es esquema más ejemplo.

## 9. Oportunidades de innovación

- **Dictamen explicable por cambio y por paquete**: ningún competidor revisado (CORENET X, Solibri, ACCORD) cruza normativa con CAPEX, carbono y estructura para decidir qué proponer; NETEO puede decir "no" con razones y proponer la reformulación.
- **Publicar un IDS de entrada de NETEO**: le dice al arquitecto qué debe traer su IFC (plazas por `IfcSpace`, Uw, `LoadBearing`, intención) y se valida con herramientas estándar.
- **Escribir la intención al IFC** (`IfcObjective` con `DESIGNINTENT`) al devolver el modelo (Z13).
- **Reglas con estado de vigencia y pruebas de oro**, mantenibles por un equipo pequeño; alinearse con Planbim/DOM en Línea cuando abra su verificación IFC.
- **Ingreso único de modificación** generado por la herramienta, con derechos estimados.

## 10. Recomendaciones para el MVP (cómo encaja en Zero Extra Budget)

1. **Fijar `neteo-viabilidad/0.1`** y que el visor muestre, por cambio, los cinco niveles, la tarjeta y los bloqueantes. Lo que no cierra el presupuesto se muestra como "depende de financiamiento", nunca se paga con ahorros operacionales.
2. **Implementar solo reglas deterministas ya verificadas** para la demo: Tabla 3 de ventanas, PRC (plazas), reserva de cubierta (Z14 REGLA-02/03), 5.1.17 y 5.1.25. Todo lo demás, `requiere_juicio_profesional`.
3. **Mostrar siempre el bloqueo estructural** como "solo con ingeniero" (SUB-01, muros, f'c).
4. **Demo con el edificio de 8 pisos**: 5 tarjetas, paquete A/B/C y el contraste "con SUB-01R el paquete cierra". Es una historia de **integración** que ninguna dimensión cuenta sola.
5. **Presupuesto de error visible**: cada dato con su fuente (IFC, cuadro, LLM) y confianza por acuerdo entre fuentes.
6. Prioridad de propuestas en Zero Extra Budget: primero cambios de especificación sin geometría (hormigón, ventanas con cotización), luego reformulación de programa con fuente de ahorro, al final lo que solo suma beneficio ambiental.

## 11. Preguntas pendientes

- ¿Acepta la DOM la dosificación de hormigón como decisión de obra o exige modificación (Z13 contra Z15)? ¿Cómo lee el "15 % adicional" del PRCS?
- ¿Cuál fue la sentencia del TC sobre el D.S. 68 y cómo se acredita la distancia a la estación?
- ¿Precio real de HormiEco/HBI y de plantas premezcladoras por m³?
- ¿Qué porcentaje de IFC chilenos trae `ThermalTransmittance`, ocupación de espacios y clase estructural? (necesita IFC reales).
- ¿Norma o criterio chileno de fuego para fachadas vegetales?
- ¿Especie nativa perenne que cubra ≥ 10 m en Santiago? (Z04)
- Medición de error de un LLM sobre OGUC y PRC con casos de oro chilenos.

## 12. Qué confirma, corrige o refuta del repo

| Elemento del repo | Veredicto | Detalle |
|---|---|---|
| `arquitectura_sistema.md` §3.3: "el cumplimiento nunca depende del LLM"; verificación cruzada | **Confirma y extiende** | La evidencia de §2.2 respalda separar LLM y reglas; se propone la misma lógica "gana la más restrictiva" también entre fuentes normativas |
| `arquitectura_sistema.md` §6: el explicador solo cita números de las métricas | **Confirma y extiende** | Debe validar también las citas normativas contra ids de reglas y URL |
| `neteo-restricciones/0.2`: `mutable` y reglas con nombre | **Confirma; faltan piezas** | No hay ranura para cambios de especificación ni de subsuelo, ni reglas `estructura_no_empeora` o `intencion_arquitectonica`; se proponen en 0.3 |
| `solo_nativas` en restricciones | **Entra en conflicto** | Z04 y la evidencia térmica piden exóticas no invasoras para dar sombra en verano |
| `intervenciones.json` `fachada_trepadora_cables`: especies soldadito y clavel del campo, altura 15 m | **Refuta en parte** | El soldadito está inactivo en verano y mide 2-3 m; solo una exótica cubre 15 m; `voqui` figura como *Bomarea salsilla* (Z04 trae *Clematicissus striata*) |
| Misma intervención: riego 0-0,12 m³/m²/año | **Corrige** | Sostener el efecto de enfriamiento exigió 2,5 L/m²/día en Berlín: 0,15-0,45 m³/m²/año |
| `techo_extensivo_sedum_nativas`: 8-12 cm, 80-150 kg/m² | **Corrige** | Manual UCentral vía Z14: 6 cm = 120, 10 cm = 200, 15 cm = 250 kg/m²; una azotea de mantención admite ≈ 133 |
| `edificio_hormigon_bajo_carbono`: "invisible" y de costo 0-15.000 CLP/m³ | **Matiza** | Carbono confirmado (320 contra 179 kg/m³); el costo sigue sin cotización; Z15 lo clasifica como modificación con cálculo modificado |
| `coeficientes.json` `ahorro_cemento_bajo_carbono` = 0,25 | **Confirma** | Dentro de 15-44 %; el rango alto viene de la DAP de Polpaico |
| `evaluador_diseno.md`: `cementoBajoCarbono` booleano | **Corrige** | Debe ser fracción de reducción con DAP; un booleano oculta que la mayoría de los cementos chilenos ya trae adiciones |
| `DISENO.md` §9.1: cambiar el techo exige acuerdo de la asamblea (Ley 21.442) | **Matiza** | Solo después de constituida la copropiedad (Z15 CP-01); con permiso vigente y obra sin iniciar es modificación de proyecto |
| `ei_techo_verde_extensivo` 25 kgCO2e/m² (supuesto) | **Se mantiene como supuesto** | Con él el techo verde no baja carbono neto a 30 años en el último piso |
| `ePlanCheck` mencionado en el encargo | **Aclara** | Hay dos productos distintos: el de Singapur (FORNAX, verificación IFC) y el de e-PlanSoft (revisión de PDF) |

## Notas para otros agentes

- **Z02 / Z03:** el cierre de Zero Extra Budget del ejemplo exige una fuente de ahorro; sin SUB-01R no hay. Necesito precio chileno del hormigón bajo carbono (CLP/m³) y costo de excavación y entibación por m³.
- **Z04:** la restricción `solo_nativas` choca con la función de sombra de las trepadoras; confirmen una nativa perenne para fachada o permitan exóticas no invasoras.
- **Z06:** Uw base y propuesta del ejemplo (3,6 y 1,8) son supuestos; sus marcos de aluminio sin RPT (U 5,7-7,0) sugieren una mejora mayor. HDD18 usado: 1.111 K·día (subestimado).
- **Z13 / Z14 / Z15:** discrepan en el cambio de cemento (N1, permitir con chequeo, modificación con cálculo). Convendría que Z15 consulte a una DOM. Z14 REGLA-02 y REGLA-03 están integradas como reglas de tamizaje.
- **Z08:** D.S. 68/2026 está bajo requerimiento ante el TC (Rol 18.201-26-CDS); el sistema trata sus reglas como "vigente bajo requerimiento".
- **Equipo de desarrollo:** el JSON incluye `reglas_ejemplo` con pruebas de oro listas para convertir en tests, y `dialogo.preguntas_intencion` listo para el panel.
