# Z10 · Optimización técnica: del IFC y el presupuesto a un conjunto de cambios que baja el carbono sin subir el CAPEX

Agente Z10 · 2026-12-05 · Zero Extra Budget (NETEO). Todo lo que sigue se probó en `scratch/Z10/` y se reproduce con `scratch/Z10/run_all.sh` (≈1 min). Salida del prototipo: `data/optimization_example_output.json` (+ `.csv` con los cambios).

> **Aviso sobre los datos.** Las **cantidades** salen de un IFC real (Dúplex de Revit, buildingSMART community). Los **precios en CLP y los factores de emisión son ILUSTRATIVOS** (supuesto del agente; algunos anclados en cifras publicadas de otros países, indicadas en §4). El **presupuesto Excel es sintético**. Los números en CLP y tCO2e prueban que el algoritmo funciona; **no son cifras de obra** ni de ningún proyecto chileno. Los factores definitivos deben venir de Z01/Z03 (EPD chilenas, ÁBACO-Chile).

---

## 1. Resumen ejecutivo

1. **El núcleo técnico es pequeño y se puede construir en una hackathon.** Es un *problema de mochila de elección múltiple* (cada partida del presupuesto elige entre "no cambiar" y 1-3 sustituciones) con restricciones laterales (firmas de ingeniería, plazo, cambios visibles). Con 12 partidas se resuelve a óptimo probado en **~14 ms** (CP-SAT), y con 1.000 partidas en **0,8 s**.
2. **El eslabón débil no es la optimización: es el dato.** En el IFC de prueba **0 % de los 156 elementos traía `IfcElementQuantity`** (lo que exige el Estándar BIM chileno), solo 63,5 % traía material y **15 elementos tenían volumen geométrico distinto del declarado en más de 5 %** (hasta 72×). Hay que extraer con cascada *Qto → pset del autor → geometría* y validar cruzando fuentes.
3. **Resultado del prototipo (factores y precios ilustrativos), escenario base "mismo proyecto, solo cambios invisibles o de especificación":** CAPEX **−0,46 %** del costo directo (−583.712 CLP sintéticos) y **−20,2 tCO2e (−25,1 %)** sobre el carbono A1-A3 de las partidas modeladas (80,5 tCO2e), con 3 firmas de ingeniería y 4 días de plazo.
4. **La restricción que muerde no es siempre el presupuesto.** En el caso base el cuello de botella son las 3 firmas de ingeniería y el plazo; levantarlas solo mejora 1,15 tCO2e más (+5,7 %). Si se permiten cambios visibles (fachada, marcos), el CAPEX baja 5,7 % y el carbono 38,3 %, pero **ya no es "el mismo proyecto"**: el sistema debe separar esas propuestas.
5. **El greedy es bueno con pocas partidas y malo con restricciones laterales.** En la instancia real iguala al óptimo (0 %) o queda a 0,9-2,5 %; en instancias sintéticas de 50-1.000 partidas con firmas/plazo queda **~10 % peor** (media), y casi 0 % cuando solo hay presupuesto. **Recomendación: CP-SAT o HiGHS, no greedy.** Verificado: CP-SAT = HiGHS (scipy) = HiGHS WASM en Node (−20.222,1 kg) y NSGA-II (pymoo) encuentra el mismo óptimo en la instancia real.
6. **La incertidumbre cambia la decisión.** La solución determinista "neutra" cumple CAPEX ≤ 0 solo en **73 %** de 2.000 escenarios de Monte Carlo (fuera de muestra). Exigir 90 % con una restricción por escenarios (CP-SAT, big-M) sube la probabilidad a **91 %** y cuesta solo **836 kgCO2e (4,1 %)** de la reducción.
7. **Frontera de Pareto (carbono vs CAPEX):** hasta −20,2 t el carbono es "gratis"; la siguiente tonelada cuesta **~1,5 M CLP/tCO2e** y luego **~0,57 M CLP/tCO2e** (≈ 550-1.500 USD/t con 1.026 CLP/USD, ilustrativo). Esa curva es el argumento para detenerse en el punto neutro.
8. **Dato chileno clave encontrado: ÁBACO-Chile** (UBB/CORFO/MOP-DA): banco público de costos **y** CO2e por partida de presupuesto, con campo para enlazar objetos BIM. Es la fuente natural para el vínculo partida → costo → factor, pero **requiere login** (`sistema.abacochile.cl`); no me registré. Sus factores son A1-A3 con ecoinvent 3.0 y factores de emisión 2017.
9. **Ninguna herramienta revisada resuelve "baja carbono con presupuesto ≤ original".** One Click LCA, Tally, EC3, Preoptima y cove.tool leen cantidades/BoQ y comparan materiales o escenarios; el costo aparece como campo (LCC) o como optimización costo-energía (cove), pero no encontré un optimizador que trate el presupuesto original como restricción dura (búsqueda no exhaustiva).
10. **Aviso de licencia:** la base ICE (la fuente de factores abiertos más usada) **solo es de uso educativo desde el 30-09-2026**; la API gratuita de EC3 **prohíbe caché, redistribución y uso comercial**. El MVP no debe incrustar ninguna de las dos.

---

## 2. Hallazgos principales (cuantificados)

### 2.1 Quantity takeoff desde IFC

| Medida (IFC Dúplex, Revit 2011, IFC2X3, 2,4 MB) | Valor |
|---|---|
| Elementos analizados (sin aberturas, espacios ni mobiliario) | 156 |
| Con `IfcElementQuantity` (Qto_/BaseQuantities) | **0 (0 %)** |
| Volumen tomado de: pset propietario de Revit / geometría / ninguno | 106 / 48 / 2 (las 2 escaleras) |
| Con material asignado / con capas (`IfcMaterialLayerSet`) | 99 (63,5 %) / 91 (58,3 %) |
| Con `IfcClassificationReference` (Uniclass, OmniClass...) | **0** |
| Geometría vs volumen declarado por Revit: mediana | 1,000 (coinciden en 90 de 105 casos) |
| Elementos con discrepancia > 5 % | **15** (13 cielos `IfcCovering`, 2 muros medianeros); razón máxima 72× |
| Doble conteo evitado | 1 (`IfcSlab` hijo de `IfcRoof` con el mismo volumen, 60,7 m³) |
| Georreferencia | Chicago (41°52′N, 87°38′O): inútil, igual que el "Boston" de Revit ya visto en el repo |
| Tiempo de extracción (con arranque de `uv`) | ≈ 1 s |

| Medida (`example.ifc` de ThatOpen, exportador Revit 21.1.20.44, IFC2X3, 414 KB) | Valor |
|---|---|
| Elementos | 115 (43 vigas, 42 columnas, 17 muros, 9 losas, 4 proxies) |
| Con Qto | **0 %**; todo el volumen sale de geometría |
| Con material | 98,3 %, pero solo **16,5 %** con capas (el resto es un material único: "Concrete, Cast-in-Place gray" o "Metal - Steel - 345 MPa") |
| Georreferencia | Boston (valor por defecto de Revit) |

**Lecciones prácticas (todas observadas, no teóricas):**

- **Las capas Revit "untadas" no son material real.** El material "Metal - Stud Layer" suma 47 m³ en el Dúplex: es el volumen de la cavidad del tabique, no del acero. Lo mismo "Wood - Dimensional Lumber" (71,9 m³ de envigado de techo) y las capas de aire (10,3 m³). Hay que cubicar esos materiales **por m² de ensamble** y aplicar una fracción de material, o se sobreestima el carbono por 10-50×.
- **Una parte agregada duplica el padre.** Un `IfcRoof` con capas y su `IfcSlab` hijo sin material traían el mismo volumen. Regla: si el padre tiene material y el hijo no, contar solo el padre.
- **La geometría también se equivoca.** Cielos de yeso-cartón (`IfcCovering`): 85,2 m³ por geometría contra 1,26 m³ declarado. El muro medianero: 122,9 contra 25,8 m³. Barandas: 25 m³ (inverosímil). **Regla:** si hay cantidad declarada y la geometría la contradice en > 5 %, usar la declarada y marcar `revisar`; si solo hay geometría y es inverosímil, excluir de la optimización.
- **Lo que no se modela:** la armadura (acero de refuerzo) no aparece en ningún IFC de prueba. Es una de las partidas con más carbono; hay que sacarla del presupuesto o estimarla por razón kg/m³ (supuesto 100 kg/m³ en muros y fundaciones, 30 kg/m³ en radier; ilustrativo).

**Qué exige la práctica chilena** (Estándar BIM para Proyectos Públicos v1.1, Planbim/CORFO; verificador IFC Studio con 29 requisitos cargados):

- Entidades mínimas: `IfcSlab`, `IfcWall`, `IfcCurtainWall`, `IfcWindow`, `IfcDoor`, `IfcRoof`, `IfcStair/Ramp`, `IfcCovering`, `IfcColumn`, `IfcBeam`, `IfcFooting`, `IfcSpace`, etc. (Tabla 03 del Estándar).
- Cantidades exigidas como **Qto_ de buildingSMART**, en su variante **bruta**: `Qto_WallBaseQuantities` (Height, GrossFootprintArea, Width, GrossSideArea, Length, GrossVolume), `Qto_SlabBaseQuantities` (GrossArea, Width, Depth, Perimeter, GrossVolume), `Qto_DoorBaseQuantities` (Area, Perimeter), `Qto_RoofBaseQuantities` (GrossArea, GrossPerimeter), columnas/vigas/fundaciones con GrossVolume. **Todo en bruto**: para un presupuesto hay que descontar aberturas (volumen neto), así que no basta con leer el Qto.
- **No encontré requisitos de material ni de clasificación** en la tabla de requisitos cargada del verificador (no aparece `IfcMaterial` ni `IfcClassificationReference`). El Estándar (5.9.3) pide *elegir un sistema de clasificación* para el proyecto (Uniformat, OmniClass, Uniclass, etc.) sin imponer uno. La SDI BIM DS49 (MINVU, v1.4) menciona Omniclass/Uniclass como ejemplo para la función y forma de los espacios. **Consecuencia: en un IFC público chileno promedio no se puede contar con material ni código de clasificación; el vínculo debe ir por nombre de capa/tipo y por el presupuesto.**
- El Anexo 1 de la Dirección de Arquitectura del MOP (v1.0, 22-06-2020) define los elementos mínimos a cubicar con BIM para el presupuesto oficial y su entidad IFC (tabiques → `IfcWall`, cielos → `IfcCovering`, cubierta → `IfcRoof`, pavimentos → `IfcSlab`/`Qto_SpaceBaseQuantities`, vegetación → `IfcGeographicElement`...). Es el mapa elemento → partida que usaría el MVP.

**IfcOpenShell vs web-ifc para cantidades:**

| | IfcOpenShell (Python) | web-ifc (WASM) |
|---|---|---|
| Lee psets, Qto, materiales, capas, tipos | Sí, API madura (`ifcopenshell.util.element`) | Sí, a bajo nivel (`GetLine`, `GetPropertySets`); más código propio |
| Volumen/área desde geometría | `ifcopenshell.util.shape` (`get_volume`, `get_footprint_area`, `get_side_area`...) | Hay que calcular sobre la malla triangular (teorema de la divergencia); hay herramientas de terceros que lo hacen en el navegador |
| Aberturas descontadas | Sí por defecto (verificado: volumen geométrico = Revit en 90 de 105) | Depende de la malla generada |
| Dónde corre | Backend / offline | Navegador (ya está en el repo, ver `_borrador_ingesta.md`) |
| Recomendación MVP | **Extracción en backend con IfcOpenShell → JSON** | Mantenerlo solo para el visor 3D |

Terceros que hacen lo mismo con web-ifc (cascada "Qto primero, geometría si falta", y que marcan la fuente de cada fila) confirman el diseño: Workjigs y BIMCamel; y Maris Stella Labs reporta 95 % de coincidencia dentro de 2 % entre Qto almacenado y medido de geometría en exportes reales, y que **los muros divididos por nivel de Revit llevan el área y volumen del muro completo en cada pedazo** (otra trampa de doble conteo que no aparece en el Dúplex pero sí en práctica).

### 2.2 Lectura de presupuestos y vínculo partida → material → factor

- **Estructura real de un presupuesto chileno en Excel:** capítulos, ítems numerados (1.1, 1.2), unidades sucias (`m2`, `M2`, `mt2`, `m²`), subtotales, globales (`gl`) y partidas que no se pueden vincular (moldaje, emplantillado, instalaciones, gastos generales). El prototipo (`03_parse_budget.py`) detecta el encabezado, normaliza unidades, salta capítulos y subtotales y vincula cada fila a una clave de un catálogo cerrado.
- **Vínculo por 3 capas:** (1) reglas léxicas con palabras requeridas y vetadas, (2) similitud difusa (`difflib`) contra el nombre de la partida del catálogo, (3) LLM con *tool-use* y JSON Schema **solo para las filas dudosas**, con clave de salida restringida a la lista cerrada (el prompt y esquema están en el script; **no se ejecutó**, no hay API de pago).
- **Exactitud medida:** 18/18 filas del presupuesto sintético (**optimista: el mismo autor escribió reglas y filas**) y **9/12 en frases de prueba escritas después sin ajustar las reglas** (`03b_heldout_test.py`). Los 3 fallos: 2 seguros ("Termopaneles con marco de aluminio", "Fierro de construcción 8 a 25 mm" → `sin_vinculo`) y **1 confiado y erróneo** ("Tabiquería de planchas de yeso-cartón sobre perfiles galvanizados" → yeso-cartón en vez de tabique metálico: la fila mezcla dos partidas). **Conclusión:** reglas + difuso cubren lo evidente; todo lo ambiguo necesita revisión humana o LLM validado, y una fila sin vínculo claro se trata como costo fijo, nunca se fuerza.
- **Cobertura:** las 12 partidas vinculadas representan **65,0 %** del costo directo sintético (los globales de instalaciones, terminaciones y faenas quedan fijos). Esto es **realista**: un proyecto real tendrá una fracción optimizable parecida o menor, y hay que decirlo en la interfaz ("optimizamos el 65 % de tu presupuesto").
- **Reconciliación IFC ↔ presupuesto:** el prototipo compara cantidad del presupuesto contra IFC por partida (razón 1,00-1,05 en las 11 partidas comparables, algo circular porque el presupuesto sintético se derivó del IFC con 3-5 % de desvío puesto a mano; armadura sin contraparte). Una razón fuera de 0,8-1,25 debe levantar bandera ("tu presupuesto y tu modelo no coinciden"): es un resultado útil por sí mismo.
- **Sistemas de clasificación (Uniclass, OmniClass, bSDD):** sirven para el vínculo cuando el IFC trae códigos, pero el IFC chileno típico **no los trae** (0 en los dos IFC de prueba). bSDD tiene API REST (con endpoints seguros que exigen autenticación OAuth) y IfcOpenShell trae un cliente (`bsdd`). Úsese para **asignar** un código a las partidas del catálogo propio, no como condición de entrada. No verifiqué si bSDD aloja un diccionario chileno de materiales.
- **Fuentes de costo y factor por partida (para reemplazar el catálogo ilustrativo):** ÁBACO-Chile (costo + energía contenida + CO2e por partida, acceso libre con login; factores A1-A3 con ecoinvent 3.0), EPD en Hub EPD Latin America (p. ej. EPD de barras de refuerzo de Aza, S-P-06700, válida hasta 2027-11-14), Ecobase Construcción (CDT/IDIEM/Fundación Chile, 2015: hormigón, acero, madera, ladrillos, yeso-cartón), precios propios de la constructora.

### 2.3 Formulación de la optimización

**Modelo implementado (mochila de elección múltiple con restricciones laterales):**

```
Índices:  i = partida vinculada (slot),  j = opción (0 = no cambiar)
Datos:    C[i,j] costo total de la opción (qty·qty_mult·precio·razón_catálogo)    [CLP]
          E[i,j] carbono total de la opción (qty·qty_mult·factor)                 [kgCO2e A1-A3]
          sev[i,j] ∈ {0,1,2}, dias[i,j], clase[i,j] ∈ {invisible, especificacion, visible}
Variables x[i,j] ∈ {0,1}
min  Σ E[i,j]·x[i,j]                                   (fase 1: carbono)
min  Σ C[i,j]·x[i,j]  con carbono fijado en el óptimo   (fase 2: devolver plata sobrante)
s.a. Σ_j x[i,j] = 1  ∀i
     Σ (C[i,j]-C[i,0])·x[i,j] ≤ ΔCAPEX_max   (=0: neutro; <0: exigir ahorro)
     Σ_{sev=2, j>0} x[i,j] ≤ K_firmas         (capacidad de revisión de ingeniería)
     Σ dias[i,j]·x[i,j] ≤ D_max
     x[i,j] = 0 si clase[i,j] no está permitida o la partida está bloqueada
     (robusto) Σ_s y_s ≤ α·S ;  Σ ΔC_s[i,j]·x[i,j] ≤ ΔCAPEX_max + M_s·y_s   ∀ escenario s
```

**Variables que el modelo ya admite o admite con extensión trivial:**

| Palanca | Cómo se modela | En el prototipo |
|---|---|---|
| Sustitución de material (bloque → bloque con adición, aluminio → PVC) | opción con otro costo y factor | Sí |
| Cambio de especificación (radier 127 → 100 mm, armadura −8 %) | `qty_mult < 1` | Sí |
| Cemento con adiciones, acero EAF con EPD | opción de la misma partida | Sí |
| Cambio visible (ladrillo → enlucido, marco de ventana) | `clase = visible`, requiere aprobación | Sí, separado |
| Aplicar solo a parte de la partida (50 % de los muros) | partir el slot en tramos o variable entera de cantidad | No (extensión) |
| Incompatibilidades entre partidas | `x[a] + x[b] ≤ 1` | No (extensión; CP-SAT lo da gratis) |
| Interacciones (ventana más eficiente permite menos aislación) | variables auxiliares o modelo sustituto | No |
| Carbono operacional a 30 años | segundo objetivo `Σ Eop[i,j]·x[i,j]` o ε-restricción; viene de un modelo energético (Z06) | **No**: campo previsto, vacío |

**Restricciones que NO son matemáticas pero deben ser datos:** normativa (OGUC térmica, incendio, acústica), estructura, m² vendibles y programa. En el prototipo se modelan como `validacion` (quién debe firmar) y `sev_validacion` (cuántas firmas de ingeniería caben). **Nada de lo que propone el sistema está validado normativa ni estructuralmente**: cada cambio sale con su casilla "requiere firma de X".

**Solvers (probados):**

| Solver | Resultado en instancia real (12 partidas) | Resultado sintético 1.000 partidas | Comentario |
|---|---|---|---|
| OR-Tools CP-SAT 9.15 | óptimo −20.222,1 kg en ~14 ms | 0,79 s medio (con firmas/plazo), óptimo probado 12/12 | Elegido: enteros exactos, restricciones lógicas y por escenario |
| HiGHS vía `scipy.optimize.milp` | −20.222,1 kg (idéntico) | no medido | Verificación cruzada |
| **HiGHS WASM (`highs@1.16.0`, npm) en Node 26** | −20.222,076 kg, **79 ms** de resolución + 76 ms de carga | no medido | **Sirve para correr el MILP en el navegador** (4,5 MB desempaquetados) |
| NSGA-II (pymoo 0.6.2) | encuentra el mismo óptimo en 4.800 evaluaciones (0,9 s), 21 puntos en el frente | no medido | Útil cuando el objetivo deje de ser lineal (operacional con sustituto) |
| Greedy | igual al óptimo (A), 0,9 % peor (D), 2,5 % peor (B) | **~10 % peor** con firmas/plazo, ~0 % solo presupuesto | Referencia y *fallback*; no usar como motor |
| PuLP 4.3.1 | `listSolvers(onlyAvailable=True)` devolvió lista vacía en el entorno `uv`; no lo usé | — | No es necesario: CP-SAT y scipy bastan |

**Por qué el greedy falla:** en instancias grandes el presupuesto deja de ser el cuello de botella (los ahorros de unas partidas financian a las otras) y lo que manda es la restricción de cardinalidad (firmas) y la exclusión entre opciones. El greedy gasta las firmas en los primeros movimientos de mayor ahorro absoluto, no en los de mayor ahorro por firma. Es el patrón clásico de mochila con restricciones múltiples.

**Incertidumbre (implementada y probada):**

- **Modelo:** choque de nivel de precio por partida (lognormal σ = 8 %), choque de prima por opción (σ = 4 %), choque de factor base por partida (σ = 15 %) y de factor relativo por opción (σ = 10 %). **Son supuestos**, no se calibraron con datos.
- **Validación:** 2.000 escenarios independientes de los usados para optimizar. Solución determinista A: P(CAPEX ≤ 0) = **0,73**; ΔCO2e p10-p50-p90 = −23,3 / −20,1 / −17,1 t; P(reduce carbono) = 1,00.
- **Optimización robusta:** 200 escenarios con indicador big-M por escenario, "a lo más 10 % de escenarios violan CAPEX ≤ 0" (enfoque de escenarios, cf. Calafiore y Campi 2006; alternativa de intervalos: incertidumbre acotada tipo Bertsimas-Sim 2004). Resultado: P(CAPEX ≤ 0) = **0,91** (fuera de muestra), reducción 19,4 t en vez de 20,2 t. Costo de la robustez: **836 kg (4,1 %)**.
- **Lectura:** el carbono evitado es robusto (se reduce en el 100 % de los escenarios); lo frágil es el **presupuesto**. Por eso la restricción de plata debe tener un margen declarado y mostrarse como probabilidad.

**Frontera de Pareto exacta (ε-restricción, 17 topes de ΔCAPEX entre −0,4 % y +1,2 % del costo directo):**

| Punto | ΔCAPEX (CLP, ilustrativo) | ΔCO2e (kg) | Costo marginal desde el punto anterior |
|---|---|---|---|
| Neutro o menor (óptimo del caso A) | −583.712 | −20.222 | — (gratis: se financia solo) |
| +0,02 % | +24.139 | −20.618 | 1,54 M CLP/tCO2e |
| +0,19 % | +242.905 | −21.004 | 0,57 M CLP/tCO2e |
| Topes mayores | igual al punto anterior | — | las 3 firmas y 5 días ya están agotados |

### 2.4 Cómo explicar el resultado ("cambiar X ahorra $A, que paga Y, que reduce Z tCO2e")

El prototipo lo calcula, no lo inventa un LLM (`describe()` en `04_optimize.py`): lista cada cambio con su Δcosto y Δcarbono, separa **financiadores** (Δcosto < 0) de **beneficiarios** (Δcosto > 0) y reparte el gasto de cada beneficiario entre los financiadores en proporción a su ahorro. Salida real del caso base:

> *Radier e=100 mm + adición 30 %* ahorra $444.450 y evita 1,82 tCO2e · *Enfierradura EAF + optimización −8 %* ahorra $599.677 y evita 3,13 tCO2e · *Pie derecho de madera* ahorra $427.515 y evita 4,40 tCO2e · *Yeso-cartón 12,5 mm* ahorra $454.526 y evita 0,66 tCO2e. Esos **1,93 M CLP de ahorro** pagan: *Hormigón H25 con 50 % escoria* (+$493.027, −5,00 tCO2e), *Bloque con adición* (+$204.739, −3,02 t), *Celulosa* (+$298.505, −1,19 t) y *Aluminio con RPT* (+$346.185, −0,99 t). Sobran 583.712 CLP.

(Todos los CLP y factores son ilustrativos.) El LLM solo debe **redactar** esta estructura (`financiamiento[]`, `frases[]`), citando únicamente los campos calculados. Los ahorros operacionales se reportan aparte y nunca entran al balance.

### 2.5 Herramientas existentes de ACV sobre BIM y qué hacen con el presupuesto

| Herramienta | Qué hace | Relación con el presupuesto | Límite para Zero Extra Budget | Fuente |
|---|---|---|---|---|
| **One Click LCA** (plugin Revit; importación Excel/IFC) | ACV de edificio; importa Excel con columnas `CLASS`, `IFCMATERIAL`, `QUANTITY`, `QTY_TYPE`; **importador con IA** que convierte un plan de costos o BoQ en materiales mapeados a clases de la herramienta y entrega un archivo de revisión | Lee el presupuesto como **fuente de cantidades**; el plugin Revit tiene un campo opcional de costo (LCC) | No optimiza bajo un tope de CAPEX; es de pago | help.oneclicklca.com |
| **Tally** (Revit) | Extrae el "bill of materials" del modelo y le asigna datos ambientales | Ninguna | Adquirida por C.Scale en abril de 2026; Tally 2.0 con retraso; ~3.500 usuarios | cscale.io, buildingtransparency.org |
| **EC3** (Building Transparency) | Base abierta de EPD (>200.000 EPD de 67 países a dic-2025), planificador de proyecto, constructor de ensambles; compara productos por EPD | Menciona "especificaciones objetivo de costo de material nulo o bajo" como política, no como optimizador | **API gratuita: sin caché, sin redistribución, sin uso comercial; producción exige membresía**; usuarios con correo institucional | buildingtransparency.org |
| **Preoptima CONCEPT** | Carbono de ciclo de vida a partir de una masa (OBJ) con cantidades por dimensionamiento estructural generativo; compara escenarios y retrofit | No es presupuesto itemizado | Etapa conceptual; no parte de un presupuesto | preoptima.com |
| **cove.tool** | Energía, luz, costo y carbono en diseño esquemático; **optimización costo-energía** con paquetes de opciones por aprendizaje automático; carbono vía EC3 (2023) | Costos editables por unidad y bases de socios | Una guía antigua (ACC) dice que el carbono incorporado era un dato manual fuera de la optimización; las páginas actuales hablan de integración con EC3. **No pude verificar si el carbono entra en su optimizador** | cove.inc, americanchemistry.com |
| **ÁBACO-Chile** (UBB/CORFO/MOP-DA/MDS) | Banco público de costo + energía contenida + CO2e por partida de presupuesto; ENLAZA objetos BIM | **Es** el presupuesto: cada partida trae costo y carbono | Es una herramienta de evaluación, no un optimizador; acceso con login; factores A1-A3 con ecoinvent 3.0 (año base 2017) | abacochile.cl |

**Hueco que ocupa Zero Extra Budget:** pasar de *medir* (todas) a *proponer cambios sujetos a un presupuesto fijo y a un límite de revisiones de ingeniería*, con explicación financiada. El diferenciador técnico no es el cálculo de carbono (otros lo hacen) sino el **motor de decisión sobre un presupuesto itemizado chileno**.

---

## 3. Fuentes verificadas

| # | Fuente | Organismo | URL exacta | Clase | Consulta |
|---|---|---|---|---|---|
| 1 | Estándar BIM para Proyectos Públicos v1.1 | Planbim / CORFO | https://construye2025.cl/wp-content/uploads/2025/01/Estandar_BIM_spreads_baja_resolucion_V1.1.pdf | B | 2026-12-05 |
| 2 | Revisor de modelos IFC (29 requisitos del Estándar v1.1) | IFC Studio (tercero) | https://revisionifc.ifcstudio.cl/ | C | 2026-12-05 |
| 3 | Anexo 1 listado de elementos mínimos a cubicar con BIM (Etapa Diseño v1.0) | MOP Dirección de Arquitectura (copia en U-Cursos) | https://www.u-cursos.cl/ingenieria/2025/1/CEECDICBIM01/1/material_docente/bajar?bajar=1&id=9107889 | B | 2026-12-05 |
| 4 | SDI BIM DS49 etapa de diseño v1.4 | MINVU | https://www.minvu.gob.cl/wp-content/uploads/2023/10/minvu-bim-pro-ds49-sdi.pdf | B | 2026-12-05 |
| 5 | IFC Dúplex (Duplex_A_20110907.ifc, CC BY 4.0) | buildingSMART community | https://github.com/buildingsmart-community/Community-Sample-Test-Files/blob/main/IFC%202.3.0.1%20(IFC%202x3)/Duplex%20Apartment/Duplex_A_20110907.ifc | C | 2026-12-05 |
| 6 | `example.ifc` | ThatOpen / web-ifc | https://raw.githubusercontent.com/ThatOpen/engine_web-ifc/main/tests/ifcfiles/public/example.ifc | C | 2026-12-05 |
| 7 | Cliente bSDD de IfcOpenShell | IfcOpenShell | https://docs.ifcopenshell.org/bsdd.html | C | 2026-12-05 |
| 8 | Uso de la API bSDD | buildingSMART | https://technical.buildingsmart.org/services/bsdd/using-the-bsdd-api/ | A | 2026-12-05 |
| 9 | EC3 (herramienta, API y precios de acceso) | Building Transparency | https://www.buildingtransparency.org/tools/ec3/ ; https://docs.buildingtransparency.org/ec3/api-and-integrations ; https://www.buildingtransparency.org/api-access-pricing/ | A | 2026-12-05 |
| 10 | Estado de Tally y adquisición por C.Scale | C.Scale / Building Transparency | https://www.cscale.io/insights/faqs-on-c-scale-tally-integration ; https://www.buildingtransparency.org/technical-directors-2025-highlights-and-look-ahead/ | B | 2026-12-05 |
| 11 | Importación Excel y BoQ con IA | One Click LCA | https://help.oneclicklca.com/en/articles/275849-excel-import-templates ; https://help.oneclicklca.com/en/articles/754530-bill-of-materials-ai-import | A | 2026-12-05 |
| 12 | Preoptima CONCEPT | Preoptima | https://www.preoptima.com/concept | B | 2026-12-05 |
| 13 | cove.tool carbono incorporado; ACV de edificio herramientas | cove / American Chemistry Council | https://cove.inc/products/embodied-carbon/ ; https://www.americanchemistry.com/content/download/13993/file/Whole-Building-Life-Cycle-Assessment-Tools.pdf | B | 2026-12-05 |
| 14 | ÁBACO-Chile | UBB-CITEC / CORFO / MOP-DA | https://abacochile.cl/ ; https://construye2025.cl/2021/09/29/abaco-chile-herramienta-de-ecoeficiencia-para-el-diseno-y-ejecucion-de-proyectos-de-construccion-sustentable/ ; https://certificacionsustentable.cl/wp-content/uploads/2022/05/20220228_Piloto-de-Huella-Informe-2.pdf | B | 2026-12-05 |
| 15 | Base ICE (nota de uso) | Circular Ecology | https://circularecology.com/embodied-carbon-footprint-database.html | B | 2026-12-05 |
| 16 | Tabla 2 factores A1-A3 | IStructE, The Structural Engineer (2020) | https://www.istructe.org/IStructE/media/Public/TSE-Archive/2020/A-brief-guide-to-calculating-embodied-carbon.pdf | B | 2026-12-05 |
| 17 | EPD barras de refuerzo S-P-06700 | Aza / Hub EPD Latin America | https://www.aza.cl/2024/wp-content/uploads/2023/01/DAP-Barras-de-Refuerzo-S-P-06700.pdf | A | 2026-12-05 (solo existencia y validez; no extraje el GWP) |
| 18 | Ecobase Construcción y EPD en Chile | MINVU (manual de DAP) | https://csustentable.minvu.gob.cl/wp-content/uploads/2018/03/MANUAL-PARA-LA-IMPLEMENTACI%C3%93N-DE-DECLARACIONES-AMBIENTALES-DE-PRODUCTOS-DE-CONSTRUCCI%C3%93N.pdf | B | 2026-12-05 |
| 19 | Takeoff IFC en navegador (web-ifc) | Workjigs; Maris Stella Labs | https://workjigs.com/en/architecture/ifc-quantity-takeoff/ ; https://marisstella.app/writing/ids-fill-quantities-from-geometry/ | C | 2026-12-05 |
| 20 | `highs` (HiGHS en WebAssembly) | npm | `npm view highs` → 1.16.0 (modificado 2026-11-20) | C | 2026-12-05 |
| 21 | Costos unitarios MINVU por m² (clase B, categoría 1: 555.596 CLP/m² 3T2026), UF 41.474,35 | MINVU / repo `costos_unitarios.json` | https://bcn.cl/4QphY3 (vía repo) | B | leído del repo |

---

## 4. Datos efectivamente disponibles

**Producidos por mí (en `scratch/Z10/out/` y `data/`):**

| Archivo | Contenido | Naturaleza |
|---|---|---|
| `scratch/Z10/out/qto_duplex.json`, `qto_example.json` | Quantity takeoff por elemento (volumen, fuente del volumen, capas, material) y agregado por material, con métricas de calidad | **Real** (del IFC) |
| `scratch/Z10/out/catalogo_ilustrativo.json` | 12 partidas, 19 sustituciones con costo, factor, firma requerida, plazo; mapa material IFC → partida | **Ilustrativo** (tipo `ilustrativo`/`supuesto`) |
| `scratch/Z10/out/presupuesto_sintetico.xlsx` | Presupuesto itemizado con redacción chilena (127,2 M CLP de costo directo) | **Sintético** |
| `scratch/Z10/out/presupuesto_parseado.json`, `heldout_vinculo.json` | Resultado del parser y de la prueba de generalización | Medido sobre datos sintéticos |
| `data/optimization_example_output.json` (+ `_cambios.csv`) | Salida del prototipo: línea base, 5 escenarios CP-SAT vs greedy, Pareto, verificación HiGHS, NSGA-II, estrés sintético, 76 registros de cambios | Mezcla: cantidades reales + precios/factores ilustrativos (cada registro lleva `tipo: supuesto`, `confianza: baja`) |

**Anclas de factores con cita verificable (kgCO2e/kg, A1-A3), usadas solo para dar orden de magnitud** (IStructE 2020, Tabla 2; ICE v3 o EPD): hormigón C30/37 con 35 % de reemplazo 0,103; C32/40 con 25 % GGBS 0,120; con 50 % GGBS 0,089; C40/50 UK 0,178; barras de refuerzo UK (EPD BRC, horno eléctrico) 0,684 y promedio mundial 1,99; perfiles de acero promedio mundial 1,55; bloque liviano 0,28; ladrillo de arcilla 0,213; madera aserrada 0,263 (sin biogénico); yeso-cartón 0,39 (ICE v2); vidrio 1,437. **Son de Reino Unido o promedio mundial, no de Chile.**

**Cómo se derivaron los factores ilustrativos** (ejemplos): hormigón H25 = 300 kgCO2e/m³ (0,125 kg/kg × 2.400 kg/m³, entre las cifras ICE de 0,120 y 0,178); con adición 30 % = 247 (0,103 × 2.400); con 50 % escoria = 214 (0,089 × 2.400); armadura = 1,20 kg/kg (supuesto entre 0,684 y 1,99); EAF con EPD = 0,75 (supuesto, **no** extraído de la EPD de Aza). El resto (bloque 40 kg/m², ladrillo 42, ventana 85 kg/m², etc.) son estimaciones por masa × factor y se marcan `supuesto`.

**Precios:** razón de costo opción/base de mi catálogo aplicada al **precio del proyecto**; los precios unitarios del catálogo son supuestos (p. ej. hormigón H25 colocado 155.000 CLP/m³, enfierradura 1.350 CLP/kg). Referencia de contexto del repo: costo unitario MINVU edificación clase B hormigón armado categoría 1 = 555.596 CLP/m² (3T2026, valor fiscal para derechos municipales, **no** precio de mercado).

**No disponible:** precios reales por partida (ONDAC es de pago), GWP chilenos por producto extraídos de EPD, datos de ÁBACO-Chile (login).

---

## 5. Pruebas de acceso

| Qué | Comando o consulta | Fecha | Resultado |
|---|---|---|---|
| IfcOpenShell | `uv run --with ifcopenshell python -c "import ifcopenshell"` | 2026-12-05 | OK, versión 0.9.0.post1 |
| OR-Tools / pymoo / scipy / PuLP | `uv run --with ortools` (9.15.6755), `--with pymoo` (0.6.2), `--with scipy`, `--with pulp` | 2026-12-05 | OK salvo PuLP: `listSolvers(onlyAvailable=True)` = `[]`; no se usó |
| API GitHub árbol de `buildingSMART/Sample-Test-Files` | `curl api.github.com/repos/.../git/trees/master?recursive=1` | 2026-12-05 | **Error: límite de tasa sin autenticación** |
| `Building-Architecture.ifc` en rutas antiguas de buildingSMART; `Duplex` en rutas antiguas; `ifcopenshell/test/files/dummy.ifc` | `curl -sL` a `raw.githubusercontent.com/...` | 2026-12-05 | **HTTP 404** (los archivos se movieron) |
| `example.ifc` de ThatOpen | `curl -sL https://raw.githubusercontent.com/ThatOpen/engine_web-ifc/main/tests/ifcfiles/public/example.ifc` | 2026-12-05 | 200, 413.972 bytes |
| **Dúplex (archivo con Git LFS)** | `curl -sL "https://media.githubusercontent.com/media/buildingsmart-community/Community-Sample-Test-Files/main/IFC%202.3.0.1%20(IFC%202x3)/Duplex%20Apartment/Duplex_A_20110907.ifc"` | 2026-12-05 | 200, 2.380.763 bytes. **La URL `raw.githubusercontent.com` de un archivo LFS devuelve el puntero (134 bytes), hay que usar `media.githubusercontent.com`** |
| ÁBACO-Chile | `curl -sL https://abacochile.cl/` y extracción de enlaces | 2026-12-05 | 200; hay un enlace "INGRESAR" a `http://sistema.abacochile.cl/login` y 4 enlaces "DESCARGAR" a Google Drive (no abiertos). **No me registré** |
| EC3 API | lectura de la documentación | 2026-12-05 | Exige cuenta con correo institucional; gratis con límites; prohíbe caché y uso comercial. No se llamó |
| HiGHS WASM | `npm i highs@1.16.0`; `node 05_highs_wasm.mjs` | 2026-12-05 | OK: estado Optimal, −20.222,076 kg, 79 ms |
| bSDD | lectura de documentación | 2026-12-05 | REST con endpoints seguros (OAuth); no se llamó |

---

## 6. Ejemplos reales

### 6.1 Cantidades por material extraídas del Dúplex (extracto; m³ y m² reales del IFC)

| Material IFC | Volumen m³ | Área m² | Elementos | Partida del catálogo |
|---|---|---|---|---|
| Masonry - Concrete Block | 79,23 | 410,5 | 20 | bloque_hormigon (por m²) |
| Wood - Dimensional Lumber | 71,93 | 251,5 | 3 | estructura_techo_madera (por m² de techo) |
| Metal - Stud Layer | 47,06 | 830,9 | 67 | tabique_metalico (por m², volumen "untado") |
| Concrete - Cast In Situ + fundaciones inferidas | 56,4 | — | 9 + 7 | hormigon_estructural (m³) |
| Masonry - Brick | 24,58 | 267,2 | 12 | ladrillo_revestimiento |
| Insulation (rígida + semirrígida) | 24,05 | 597,0 | 21 | aislacion_rigida |
| Plasterboard | 14,17 | 946,6 | 87 | yeso_carton |
| Concrete (radier) | 16,47 | 129,7 | 2 | hormigon_radier |
| Ventanas (24) / Puertas (14), sin material en el IFC | — | 65,9 / 25,7 | 38 | ventana / puerta |
| Metal - Steel - 345 MPa (vigas) | 0,326 (2.556 kg) | — | 8 | acero_estructural |

### 6.2 Línea base de carbono (ilustrativa) por partida

Total **80,48 tCO2e** A1-A3 en las partidas vinculadas (65,0 % del costo). Hormigón estructural 21,7 %, bloque 21,4 %, ladrillo 13,9 %, armadura 9,2 %, ventanas 7,0 %, tabique metálico 6,7 %, radier 5,7 %, acero estructural 4,9 %, yeso-cartón 4,7 %, aislación 2,2 %, techo de madera 1,7 %, puertas 0,8 %. **Cuatro partidas concentran el 66 %**: la optimización real vive ahí.

### 6.3 Resultados por escenario (CP-SAT óptimo; todo ilustrativo)

| Escenario | ΔCAPEX | ΔCO2e | Firmas / días | P(CAPEX ≤ 0) en MC | Greedy (ΔCO2e) |
|---|---|---|---|---|---|
| **A** neutro, solo invisibles y de especificación | −583.712 CLP (−0,46 %) | −20.222 kg (−25,1 %) | 3 / 4 | 0,73 | −20.222 (igual) |
| **B** A + cambios visibles (ladrillo→enlucido, PVC) | −7.201.024 (−5,66 %) | −30.809 (−38,3 %) | 3 / 4 | 1,00 | −30.028 (−2,5 % peor) |
| **C** A con restricción robusta 90 % | −1.180.722 (−0,93 %) | −19.386 (−24,1 %) | 3 / 4 | **0,91** | — |
| **D** A sin firmas de ingeniería (K=0, plazo 0) | −378.924 (−0,30 %) | −16.345 (−20,3 %) | 0 / 0 | 0,66 | −16.192 (−0,9 % peor) |
| **E** A sin límite de firmas ni plazo | −452.262 (−0,36 %) | −21.372 (−26,6 %) | 4 / 4 | 0,67 | −21.372 (igual) |

Lectura: las firmas de ingeniería "valen" 1,15 tCO2e (E contra A) y los cambios visibles valen 10,6 tCO2e (B contra A) pero **no son "el mismo proyecto"**.

### 6.4 Greedy contra CP-SAT en instancias sintéticas (12 instancias por tamaño, muestreando el catálogo; 10 s de límite)

| N partidas | Con firmas y plazo: brecha media / máx. del greedy | Solo presupuesto: brecha media / máx. | CP-SAT tiempo medio | Greedy tiempo medio |
|---|---|---|---|---|
| 12 | 0,82 % / 4,15 % | 0,53 % / 6,41 % | 8 ms | 0,1 ms |
| 50 | 9,55 % / 18,87 % | 1,63 % / 14,78 % | 18 ms | 1 ms |
| 200 | 10,29 % / 13,41 % | 0 % / 0 % | 101 ms | 11 ms |
| 1.000 | 10,79 % / 14,39 % | 0 % / 0 % | 793 ms | 281 ms |

CP-SAT probó el óptimo en 12/12 instancias de cada tamaño. (Las instancias sintéticas con 12 partidas se parecen más a un proyecto real pequeño; las de 200-1.000 imitan un presupuesto con muchas líneas o un portafolio.)

---

## 7. Cobertura

- **Geográfica:** el caso es un dúplex de EE. UU. (Chicago) usado solo por sus cantidades; el vínculo costo/factor es genérico con redacción chilena. No hay ningún dato de un proyecto chileno real.
- **Temporal:** precios y factores en CLP 2026 *supuestos*; fuentes consultadas el 2026-12-05.
- **Tipologías probadas:** una vivienda de albañilería de bloque con revestimiento de ladrillo, tabiquería metálica y techo de madera (Revit) y una estructura de hormigón y acero (`example.ifc`). **No se probó** hormigón armado en altura, prefabricados, ni IFC4 con `IfcMaterialConstituentSet` ni `Qto_` nativos.
- **Alcance de carbono:** solo A1-A3 de las partidas vinculadas; sin A4-A5, uso (B), fin de vida (C) ni beneficio (D); sin carbono operacional.

---

## 8. Limitaciones

1. **Factores y precios ilustrativos.** Los resultados absolutos (25 % de reducción, ΔCAPEX −0,46 %) dependen enteramente de ellos. En particular, el catálogo asume que las opciones "baratas y bajas en carbono" existen y cumplen; en una obra real muchas serán inviables o más caras.
2. **Circularidad del vínculo partida→catálogo.** 18/18 es optimista (mismo autor); 9/12 en frases nuevas es una muestra de 12. No hay medida con presupuestos chilenos reales.
3. **El presupuesto es sintético** y sus cantidades salen del IFC (con 3-5 % de desvío agregado a mano). Un presupuesto real tendrá cantidades que difieren más del modelo.
4. **Sin validación estructural, térmica, acústica ni de incendio.** El sistema solo registra quién debe firmar. Proponer "radier de 100 mm" o "armadura −8 %" sin cálculo es una propuesta a revisar, no una recomendación.
5. **Las capas "untadas" de Revit** (montantes, envigado) se tratan con un criterio por m² de ensamble; la fracción de material real no se calibró.
6. **El modelo de incertidumbre es simple** (lognormales independientes, σ supuestas); no hay correlación entre partidas ni deriva de precios en el tiempo.
7. **Sin operacional, sin A4-A5, sin biogénico**: la madera sale favorable porque se excluye el carbono biogénico; si se contabiliza distinto, el ranking cambia.
8. **Instancia real pequeña (12 partidas)**: casi cualquier método llega al óptimo; el valor del solver exacto se ve en instancias grandes y con restricciones laterales, que en el estrés son sintéticas.
9. **ÁBACO-Chile no se pudo consultar**; su cobertura y vigencia (factores de 2017, ecoinvent 3.0) no están verificadas por mí.

---

## 9. Oportunidades de innovación

- **"Presupuesto con memoria de carbono":** cada partida del Excel queda con su factor y su alternativa más barata, y el sistema devuelve un *Excel con columnas nuevas* (opción propuesta, Δcosto, ΔtCO2e, firma requerida): se integra al flujo del cubicador sin cambiar de herramienta.
- **Auditoría IFC ↔ presupuesto como producto de entrada:** la reconciliación de cantidades es útil aunque no se optimice (detecta partidas sin modelo, dobles conteos y geometrías inverosímiles).
- **Paquetes de cambio con costo de firma:** modelar la capacidad de revisión de ingeniería como restricción es poco común y muy real en Chile (el diferenciador "no te propongo cosas que no puedes validar en el plazo").
- **Probabilidad de neutralidad en vez de neutralidad:** mostrar "73 % → 91 %" convierte la incertidumbre en una decisión (cuánto margen quiere el cliente), y es un resultado visual para el jurado.
- **Curva carbono-CAPEX por proyecto** (Pareto): "las primeras 20 t son gratis; la siguiente cuesta X": aporta honestidad y evita la crítica de "greenwashing".
- **Biblioteca de sustituciones chilenas verificadas** (cemento con adiciones, acero EAF con EPD, tabiquería de madera de pino radiata): cada una con EPD, costo cotizado y norma; es un activo reutilizable que otros agentes (Z01, Z02, Z03) pueden poblar.

---

## 10. Recomendaciones para el MVP (cómo encaja en "Zero Extra Budget")

**Arquitectura mínima:**

```
IFC ──► [backend Python] extract_qto (IfcOpenShell) ──► quantities.json
Excel presupuesto ──► parse + link (reglas → difuso → LLM validado)  ──► budget.json
        │
        ▼
 catalog.json (opciones con costo, factor, firma, plazo)   ← Z01/Z02/Z03, ÁBACO-Chile
        │
        ▼
 optimize (CP-SAT, o HiGHS-WASM en el navegador)  ──► propuesta.json
        │
        ▼
 explain (plantilla + LLM que solo redacta)  ──►  Excel + visor 3D (colorea los elementos afectados por GUID)
```

**Decisiones recomendadas:**

1. **Extraer en backend con IfcOpenShell**, y guardar el `GlobalId` de cada elemento para pintar en el visor 3D las piezas que cambian (los cambios de partida se mapean a GUIDs).
2. **Catálogo cerrado y pequeño (10-20 palancas)**, cada una con costo cotizado o rango, factor con fuente y quién firma. Mejor 10 palancas reales que 100 supuestas.
3. **CP-SAT en Python** en el backend; **HiGHS WASM** (`highs` en npm, 79 ms) si se quiere correr en el navegador sin servidor. No usar greedy como motor (déjalo como respaldo).
4. **Separar siempre tres bandejas de propuestas**: *invisibles* (no cambian lo que el cliente ve), *de especificación* (requieren firma de ingeniería) y *visibles* (requieren aprobación del arquitecto/mandante). El discurso "mismo proyecto" solo vale para las dos primeras.
5. **Mostrar la probabilidad** de CAPEX ≤ 0 y permitir elegir el nivel (50 %, 75 %, 90 %) con el costo en carbono de cada nivel.
6. **Marcar cada cifra** como `ilustrativa`, `cotizada` o `EPD`; en la demo, dejar claro cuáles son supuestos.
7. **Licencias:** no incrustar ICE (educativo desde 30-09-2026) ni cachear datos de EC3; usar EPD chilenas públicas, ÁBACO-Chile (si su licencia lo permite) y precios propios.
8. **Para el jurado (Funcionalidad e Implementación técnica):** demo con el mismo IFC de este informe, el Excel sintético y el botón "neutro / robusto 90 % / con cambios visibles"; todo ya corre en `scratch/Z10/`.

---

## 11. Preguntas pendientes

1. ¿La licencia de ÁBACO-Chile permite uso programático y redistribución de sus factores? ¿Hay API o solo interfaz web con login?
2. ¿Qué factor real tiene el acero de refuerzo chileno (EPD S-P-06700) y los hormigones con adición de Melón, Polpaico, Bío Bío? (EPD en Hub EPD Latin America; Z03/Z01).
3. ¿Qué proporción de los IFC reales del MOP/MINVU trae `Qto_` y `IfcMaterial`? (Un IFC chileno real, p. ej. de un banco de proyectos, falta.)
4. ¿Cómo se parece un presupuesto real itemizado del MOP (Excel/PDF) al formato sintético? Falta probar el parser con 5-10 presupuestos reales.
5. ¿Qué capacidad de revisión de ingeniería es realista por proyecto (valor de `K_firmas`) y cuántos días agrega cada cambio? (Entrevista con calculistas.)
6. ¿Aceptan los mandantes cambios de especificación que ahorran plata (p. ej. radier de 100 mm)? Z02 (value engineering) y Z12 (casos).
7. ¿Qué diccionario bSDD sirve para materiales chilenos? (No verificado.)

---

## 12. Qué confirma, corrige o refuta del repo

| Dato del repo | Veredicto | Evidencia |
|---|---|---|
| `_borrador_ingesta.md`: georreferencia a menudo ausente o falsa ("Boston por defecto de Revit") | **Confirma** y amplía | `example.ifc` = Boston; el Dúplex = Chicago. Ningún IFC de prueba trae Chile |
| `_borrador_ingesta.md`: datos sucios del autor (un `IfcSpace` que era una viga) | **Confirma** | Dúplex: baranda de 25 m³, cielos con geometría 70× el volumen declarado, muro medianero con 4,8× |
| `_borrador_ingesta.md`: "las URL del Duplex de buildingSMART ya no existen (404)" | **Corrige** | El Dúplex existe en `buildingsmart-community/Community-Sample-Test-Files` (archivo LFS, 2,38 MB); hay que usar `media.githubusercontent.com` |
| `_borrador_ingesta.md` / `arquitectura_sistema.md`: la ingesta de IFC se limita a **geometría** (muros, losas, techos, espacios) | **Completa** | Falta la lectura de **cantidades, materiales y capas**, que es lo que necesita el presupuesto; este informe la resuelve con IfcOpenShell (y deja web-ifc para el visor) |
| `generacion_optimizacion.md`: "el presupuesto es restricción dura por reparación del genoma" (MAP-Elites + sustituto lineal) | **Complementa** | Para el caso itemizado (variables discretas, pocas partidas, restricciones lineales) un MILP exacto es mejor y más explicable que MAP-Elites; MAP-Elites sigue siendo apropiado para la geometría 3D |
| `generacion_optimizacion.md`, caso B: "solo fachadas no netea" | **Compatible** | Mismo patrón: aquí "solo cambios invisibles" deja 25 % de reducción y los visibles agregan 13 puntos más; el sistema debe mostrar ese costo |
| `data/neteo/emisiones/factores.json`: sin factores de materiales de construcción (solo electricidad, usos finales, GWP de gases) | **Confirma el vacío** | No hay un factor de hormigón/acero/bloque en el repo; el catálogo de Z10 es ilustrativo y debe ser reemplazado por Z01/Z03 |
| `data/neteo/costos/costos_unitarios.json`: valores fiscales MINVU (CLP/m²) | **Confirma su límite** | No son precios de partida; sirven como contexto, no para el optimizador |
| `_borrador_sota.md`: sin herramientas de ACV sobre BIM con presupuesto | **Completa** | §2.5: One Click LCA, Tally, EC3, Preoptima, cove.tool, ÁBACO-Chile |

---

## Anexo A · Esquemas de datos

### A.1 Entrada

```jsonc
// quantities.json  (salida de extract_qto; una fila por elemento)
{ "archivo": "Duplex_A_20110907.ifc",
  "calidad": { "esquema_ifc":"IFC2X3","pct_con_Qto":0.0,"pct_con_material":63.5,"pct_con_capas":58.3,
               "fuente_del_volumen":{"pset_propietario(Revit)":106,"geometria":48,"ninguna":2},
               "elementos_geometria_vs_declarado_discrepantes_gt5pct":15 },
  "por_material": { "Masonry - Concrete Block": {"volumen_m3":79.227,"area_m2":410.5,"n_elementos":20,"clases":{"IfcWallStandardCase":18,"IfcWall":2}} },
  "elementos": [ { "guid":"...","clase":"IfcWallStandardCase","nombre":"...","tipo":"...","nivel":"Level 1","externo":true,"portante":false,
                   "volumen_m3":5.676,"fuente_volumen":"pset_propietario(Revit)","volumen_geometria_m3":5.676,"volumen_pset_revit_m3":5.676,
                   "fuente_material":"capas",
                   "capas":[{"material":"Masonry - Brick","espesor_m":0.092,"volumen_m3":1.76,"area_m2":19.1}] } ] }

// budget.json (salida de parse_budget; una fila por partida)
{ "filas":[ {"item":"1.6","descripcion":"Albañilería bloque hormigón 19x19x39 cm, mortero 1:4","unidad":"m2",
             "cantidad":431.03,"precio_unitario":22800,"total":9827484,
             "partida":"bloque_hormigon","puntaje":0.9,"como":"regla|difuso|llm|sin_vinculo"} ] }

// catalog.json (una partida y sus opciones)
{ "partidas": { "bloque_hormigon": { "unidad_base":"m2","costo_clp":24000,"co2e_a1a3":40,"estructural":true,
     "factor": {"valor":40,"unidad":"kgCO2e/m2","tipo":"supuesto","fuente":"...","confianza":"baja"},
     "opciones":[ {"id":"bloque_scm","nombre":"...","costo_clp":24500,"co2e_a1a3":33,"qty_mult":1.0,
                   "clase":"invisible|especificacion|visible","sev_validacion":1,"validacion":"proveedor + NCh181",
                   "dias_plazo":0,"co2e_operacional_30a":null } ] } } }

// restricciones.json
{ "capex_max_delta_clp":0, "k_firmas_ingenieria":3, "dias_max":5,
  "clases_permitidas":["invisible","especificacion"], "bloqueadas":["ladrillo_revestimiento"],
  "robustez":{"probabilidad_min":0.90,"escenarios":200,"sd_precio_ln":0.08,"sd_prima_ln":0.04,"sd_factor_ln":0.15} }
```

### A.2 Salida (`data/optimization_example_output.json`, campos principales)

```jsonc
{ "linea_base": { "costo_directo_clp":127207355, "co2e_a1a3_tco2e":80.48, "por_partida":[{"partida":"...","cantidad":0,"unidad":"m3","costo_clp":0,"co2e_kg":0,"pct_co2e":0,"tipo_factor":"ilustrativo"}] },
  "escenarios": { "A_neutro": { "cpsat": {
      "d_capex_clp":-583712, "d_co2e_kg":-20222.1, "d_co2e_pct_modelado":-25.13, "n_firmas_ingenieria":3, "dias_plazo":4,
      "cambios":[{"partida":"hormigon_estructural","opcion":"scm50","cambio":"...","d_costo_clp":493027,"d_co2e_kg":-5000.0,
                  "validacion_requerida":"ingeniero estructural: desmolde y resistencia temprana","sev_validacion":2,"dias_plazo":4,"items_presupuesto":["1.1"]}],
      "financiamiento":[{"gasta":"hormigon_estructural","clp":493027,"financiado_por":[{"partida":"acero_armadura","aporta_clp":153495}],"evita_kgco2e":5000.0}],
      "frases":["... ahorra $... CLP y evita ... tCO2e"],
      "mc":{"p_capex_neutro":0.7325,"d_capex_p10_p50_p90":[0,0,0],"d_co2e_kg_p10_p50_p90":[0,0,0],"p_reduce_carbono":1.0},
      "solver":{"estado_fase1":"OPTIMAL","tiempo_s":0.01} }, "greedy": { "...": "..." } } },
  "pareto_exacto_carbono_vs_capex":[{"d_capex_clp":-583711.7,"d_co2e_kg":-20222.1,"costo_marginal_clp_por_tco2e":null,"elecciones":{"hormigon_estructural":"scm50"}}],
  "verificacion_cruzada_highs":{"coinciden_1kg":true}, "nsga2_pymoo":{"brecha_kg":0.0}, "estres_sintetico_greedy_vs_cpsat":[],
  "beneficios_no_capex_no_contabilizados":"...", "campos":{}, "registros":[ /* 1 por cambio, con tipo=supuesto, confianza=baja */ ] }
```

## Anexo B · Pseudocódigo del flujo completo

```python
def zero_extra_budget(ifc_path, budget_xlsx, catalog, constraints):
    # 1. Cantidades (cascada Qto -> pset del autor -> geometría; validar cruzando fuentes)
    q = extract_qto(ifc_path)
    for el in q.elementos:
        if el.volumen_geom and el.volumen_declarado and abs(el.volumen_geom/el.volumen_declarado - 1) > 0.05:
            el.flag = "revisar"; el.volumen = el.volumen_declarado          # preferir lo declarado
        if el.es_hijo_agregado and padre.tiene_material and not el.tiene_material:
            skip(el)                                                       # evitar doble conteo
        if capa.es_untada(stud, joist, aire): usar_m2_de_ensamble(capa)    # no m3 de cavidad
    # 2. Presupuesto -> partidas vinculadas
    rows = parse_excel(budget_xlsx)               # encabezado, unidades, saltar capítulos/subtotales
    for r in rows:
        r.partida, r.como = link(r.descripcion, r.unidad)    # reglas -> difuso -> LLM(JSON Schema, lista cerrada)
        if r.como == "sin_vinculo": r.fijo = True             # nunca forzar
    reconciliar(rows, q)                                      # ratio presupuesto/IFC fuera de 0.8-1.25 => alerta
    # 3. Línea base
    slots = agrupar_por_partida(rows)
    for s in slots:
        s.opciones = [BASE] + [o for o in catalog[s.clave].opciones if permitida(o, constraints)]
        s.C[j] = s.qty * o.qty_mult * s.precio_proyecto * (o.costo / catalog.costo)
        s.E[j] = s.qty * o.qty_mult * o.factor
    # 4. Optimización (dos fases)
    escenarios = monte_carlo(slots, S=200)                        # precios y factores
    m = CpModel()
    x = {(i,j): m.NewBoolVar() for i,j in opciones}
    for i in slots: m.AddExactlyOne(x[i,*])
    capex = sum((C[i,j] - C[i,0]) * x[i,j] ...)
    m.Add(capex <= constraints.capex_max_delta)
    m.Add(sum(x[i,j] for (i,j) if sev2[i,j]) <= constraints.k_firmas)
    m.Add(sum(dias[i,j] * x[i,j]) <= constraints.dias_max)
    if constraints.robustez:                                     # P(capex<=0) >= 1-alpha
        for s in escenarios:
            m.Add(sum(dC_s[i,j] * x[i,j]) <= capex_max + M_s * y[s])
        m.Add(sum(y) <= alpha * S)
    m.Minimize(sum(E[i,j] * x[i,j]))                              # fase 1: carbono
    sol1 = solve(m)
    m.Add(carbono <= sol1.obj); m.Minimize(capex); sol = solve(m)  # fase 2: devolver plata
    # 5. Validar fuera de muestra y explicar
    mc = monte_carlo(slots, S=2000)
    return explain(sol, financiadores=[c for c in sol if c.dC < 0], beneficiarios=[c for c in sol if c.dC > 0], mc=mc)
```

## Anexo C · Algoritmo mínimo implementable en la hackathon (≈ 1 día)

**Si hay poco tiempo, cortar así (de más a menos importante):**

1. **Catálogo de 8-12 palancas** en un JSON (copiar `out/catalogo_ilustrativo.json`) con costo, factor, firma requerida. Marcar el origen de cada cifra.
2. **Extracción**: `01_extract_qto.py` (≈ 200 líneas, `uv run --with ifcopenshell`). Si no hay IFC, entrar con un Excel de partidas: la optimización no necesita el IFC, solo cantidades.
3. **Vínculo partida → catálogo**: `03_parse_budget.py` (reglas + `difflib`). Dejar el LLM solo para las filas "revisar" con un esquema cerrado.
4. **Optimización**: `zeb_core.py` (CP-SAT, ≈ 120 líneas) o, sin Python, `highs` en el navegador con el LP generado como en `05_export_lp.py`. Fallback: greedy con una pasada de reparación (`greedy()` en `zeb_core.py`), consciente de que pierde ~10 % con restricciones laterales.
5. **Explicación**: `describe()` en `04_optimize.py` (financiadores → beneficiarios → frases). El LLM solo redacta.
6. **Robustez** (opcional, +1-2 h): `monte_carlo()` y el parámetro `scen` de `solve_cpsat()`.
7. **Pareto** (opcional): barrido de `capex_max_delta` con `pareto_eps()`.

**Complejidad:** el modelo tiene `Σ_i |opciones_i|` variables binarias (≈ 40 en el caso real, ≈ 4.000 con 1.000 partidas) y 3 restricciones laterales; CP-SAT lo cierra en < 1 s hasta 1.000 partidas.

**Reproducción:**

```bash
cd /home/rai_escalona/proyectos/hackathon/research-zeb/scratch/Z10
./run_all.sh     # catálogo -> QTO (IfcOpenShell) -> presupuesto xlsx -> parser -> optimización -> data/optimization_example_output.json
```

(IFC de prueba: `curl -sL -o ifc/duplex.ifc "https://media.githubusercontent.com/media/buildingsmart-community/Community-Sample-Test-Files/main/IFC%202.3.0.1%20(IFC%202x3)/Duplex%20Apartment/Duplex_A_20110907.ifc"` y `ifc/example.ifc` desde ThatOpen; ambos quedaron en `scratch/Z10/ifc/`.)

---

## Notas para otros agentes

- **Z01 / Z03 (materiales y carbono):** el catálogo `scratch/Z10/out/catalogo_ilustrativo.json` tiene 12 partidas con *huecos explícitos* para reemplazar por factores chilenos con EPD (hormigón H20/H25/H30 con y sin adición, acero de refuerzo A630-420H, bloque de hormigón, ladrillo cerámico, yeso-cartón, aislación EPS/lana de vidrio/celulosa, perfil galvanizado, madera de pino radiata, ventana aluminio/PVC). **Las cuatro partidas que concentran el 66 % del carbono son hormigón, bloque, ladrillo y armadura**: ahí hacen falta primero datos. La EPD de barras de refuerzo de Aza (S-P-06700, válida hasta 2027-11-14) existe, no extraje su GWP. ÁBACO-Chile es la fuente chilena de costo+carbono por partida (login, factores 2017/ecoinvent 3.0).
- **Z02 (presupuesto y value engineering):** las palancas que *ahorran plata y carbono a la vez* (radier de menor espesor, optimización de armadura, tabique de madera, yeso-cartón de 12,5 mm) son las que financian el resto; necesito costos reales de esas partidas y qué tan aceptadas son. El 65 % de un presupuesto es vinculable a un catálogo; el resto (instalaciones, faenas, GG) queda fijo.
- **Z06 (diseño pasivo):** el campo `co2e_operacional_30a` existe en el catálogo y está vacío; si entregan ΔkWh/m²·año por opción (ventana PVC, aislación), el modelo lo reporta como beneficio aparte (no paga el CAPEX).
- **Z08 (normativa):** cada opción lleva `validacion` (OGUC térmica art. 4.1.10, NCh 935 incendio/acústica, NCh170 hormigón, NCh181 bloques). Falta mapear cada una a su artículo y a quién firma (calculista, ITO, arquitecto).
- **Z09 (datos y APIs):** el Estándar BIM chileno exige Qto *brutos* y **no encontré** requisito de `IfcMaterial` ni clasificación; el IFC público promedio no traerá materiales. EC3 API: sin caché ni uso comercial en el nivel gratuito. bSDD: API REST con endpoints seguros. El Dúplex está en LFS: usar `media.githubusercontent.com`.
- **Z11 (competidores):** ninguna herramienta revisada trata el presupuesto original como restricción dura (búsqueda no exhaustiva); Tally pasó a C.Scale en abril de 2026; la API gratuita de EC3 no permite uso comercial; ICE solo es educativo desde 2026-09-30.
- **Z12 (casos chilenos):** para validar el modelo falta al menos un proyecto con IFC + presupuesto reales (MOP/MINVU); el parser se probó solo con datos sintéticos.
