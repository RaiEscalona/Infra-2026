# 11 — Predicción, simulación y optimización (AccessChile)

Agente 11 · Investigación del 2026-12-05 · Prototipo en `research/scratch/11/`.

> **Convención de este informe.** "Verificado" significa que lo consulté o ejecuté yo en esta sesión (comando, fecha y resultado en §5). "Leído" significa que solo lo vi en una fuente secundaria o en el extracto de un buscador. Las cifras del prototipo llevan una de estas etiquetas: **[OBS]** dato observado, **[EST]** estimación, **[ESC]** escenario o supuesto, **[SINT]** dato sintético, **[PROY]** proyección. Ninguna cifra del prototipo describe la población real de Rancagua: la demanda usada es sintética.

---

## 1. Resumen ejecutivo

**Qué hace el motor.** AccessChile puede pasar de "mapa de problemas" a "plan de inversión" con un motor pequeño y explicable. El problema central es este: dado un presupuesto B y un catálogo de obras con costo (rebajes, reparación de veredas, retiro de obstáculos, adaptación de accesos), elegir las obras que maximizan la **población, ponderada por necesidad, que gana una ruta accesible** hacia salud, transporte y municipio. Cada persona y cada servicio cuentan una sola vez.

**Por qué el greedy clásico no basta.** Ese problema es una *cobertura máxima con presupuesto* (Khuller, Moss y Naor, 1999). La literatura da garantías de aproximación al greedy en ese problema, pero **solo cuando el beneficio es submodular**, es decir, cuando cada ruta se desbloquea con una sola obra. En una red peatonal real eso no se cumple: una ruta suele necesitar *varias* reparaciones a la vez. En el recorte real de Rancagua, una sola ruta llegó a requerir **12 obras simultáneas**. Con esas complementariedades el greedy clásico pierde su garantía y puede "atascarse".

**Diseño propuesto (implementable en 24-48 h):**
1. Para cada par (origen, servicio) se generan rutas candidatas con Dijkstra paramétrico. Cada ruta queda convertida en un **paquete** de obras necesarias.
2. Sobre esos paquetes se corre un greedy costo-beneficio con comparación contra el mejor paquete individual.
3. Se resuelve el mismo modelo con **CP-SAT** (OR-Tools) para obtener el óptimo sobre los paquetes y una cota.
4. Se entrega el mejor plan, **reevaluado sobre el grafo real**.

**Pruebas ejecutadas.** Corrí el prototipo en dos casos:
- **(a) Grillas sintéticas.** Incluyen un óptimo exacto por flujo multiproducto en CP-SAT, como referencia.
- **(b) Caso semirreal en Rancagua.** Red OSM real, 1.440 barreras reales etiquetadas por la comunidad en **Project Sidewalk Rancagua** y precios unitarios reales del SERVIU Valparaíso 2025. La población es sintética.

**Resultados.**
- **Grillas 8×8 [SINT], 40 instancias.** El algoritmo recomendado alcanzó en promedio el **98,9% del óptimo exacto** (mínimo 93,6%). "Más barato primero" logró 68,8%, "peor severidad primero" 56,5% y el azar 43,0%.
- **Grillas 10×10 [SINT].** 99,2% en las 17 instancias con óptimo probado.
- **Grillas 20×20 [SINT].** "Más barato primero" cae a 58,9% y el azar a 28,9% del mejor plan: la ventaja de optimizar crece con el tamaño de la red.
- **Rancagua, B = $10 M [ESC].** El plan optimizado conecta **4,7 veces** más demanda ponderada que "más barato primero" (332,7 frente a 71,0) y **7,9 veces** más que el promedio al azar (42,4). "Peor severidad primero" no conecta a nadie (0,0).
- **Tiempo de cómputo.** El greedy demora 0,02-0,07 s y CP-SAT 0,06-0,16 s.

**Incertidumbre y equidad.**
- **Datos desconocidos.** El 90,5% de los tramos del área de estudio no tiene auditoría. Por eso el motor trabaja con escenarios. Si los tramos desconocidos se bloquean con la tasa observada (25,6%), la ganancia esperada del plan de $25 M baja de 523 a **360 de media, con P5-P95 entre 266 y 505**.
- **Equidad.** Exigir que cada unidad vecinal reciba al menos el 70% de su ganancia potencial cuesta solo el 2,2% de eficiencia y baja el Gini entre zonas de 0,26 a 0,25. El Gini de la línea base es 0,34.

**Índice de déficit.** Propongo publicarlo siempre como tres cifras separadas: **puntaje (intervalo optimista-pesimista)**, **cobertura de información** y **confianza**. Así la falta de datos nunca se lee como falta de accesibilidad. Project Sidewalk ya publica `score` y `coverage` separados, y en Rancagua se ve por qué hace falta: la UV 3 tiene puntaje 0,50 pero cobertura de auditoría de **1%**.

## 2. Hallazgos principales

1. **Hay datos chilenos de barreras peatonales a escala de calle con API abierta.** Project Sidewalk (Makeability Lab, U. Washington) tiene despliegues públicos en **Santiago** (lanzado el 2025-10-22) y **Rancagua** (2025-08-29).
   - Rancagua: 2.018 etiquetas, 16,75 km auditados sin solape de 46,08 km explorables. Sus 1.440 clusters incluyen 80 `NoCurbRamp`, 62 `NoSidewalk`, 462 `SurfaceProblem` y 304 `Obstacle`, cada uno con severidad y `osm_way_id` [OBS, verificado].
   - Santiago: 950 etiquetas y 11,5 km auditados [OBS, verificado].
   - Es poco, pero alcanza para un piloto real de punta a punta.
2. **OSM casi no tiene atributos de accesibilidad.** En el recorte del centro de Rancagua (unos 3,0 × 3,5 km) hay **8 nodos con `kerb`** frente a **1.094 nodos `highway=crossing`**. Hay solo 115 etiquetas `sidewalk*` (en 115 vías o menos) entre 2.668 vías peatonales o viales, y 23 nodos tienen `wheelchair` [OBS, verificado]. El motor no puede depender de OSM para el estado de las barreras: necesita Project Sidewalk, auditorías o inferencia, y escenarios para lo desconocido.
3. **La red real no es submodular.**
   - En Rancagua, el paquete más grande tuvo 12 obras (escenario optimista).
   - La suma de las contribuciones marginales "dejar-uno-fuera" del plan de $10 M (573,8) **supera** la ganancia total (332,7). Eso muestra complementariedad: varias obras solo sirven juntas.
   - Consecuencia: no se debe mostrar al usuario "beneficio por obra" sumado ingenuamente.
4. **El greedy por paquetes resuelve el atasco y es rápido.**
   - El greedy de una obra a la vez, que usa la ganancia real, rinde bien en grillas (97,5% del óptimo).
   - En Rancagua rinde menos (173,3 frente a 201,8 a B=$5 M) y es unas 100 veces más lento (77 s frente a 0,7 s, incluida la generación de paquetes), porque reevalúa todo el grafo por cada candidato.
5. **El óptimo exacto por flujo es factible en instancias pequeñas.** En grillas 8×8 CP-SAT probó optimalidad en las 40 instancias, con 2,8 s de media y 12,1 s de máximo. Sirve para auditar la calidad del heurístico. Para una comuna completa no es necesario: CP-SAT sobre paquetes resolvió Rancagua al óptimo del modelo en menos de 0,2 s.
6. **Las reglas habituales de priorización rinden mal frente a la optimización.**
   - "Peor severidad primero" es común en planes de transición ADA y municipales. En Rancagua obtuvo **0** de ganancia con presupuestos de $5-25 M, porque gastó el dinero en tramos sin vereda, largos, caros y aislados.
   - "Centralidad primero" alcanzó en grillas solo el 52% del óptimo.
   - La centralidad sirve para *diagnosticar* corredores críticos, no como regla de inversión.
7. **La incertidumbre pesa más que el algoritmo.** Entre el escenario optimista y el pesimista, la línea base de Rancagua pasa de 3.854 a 468 unidades de demanda cubierta, una diferencia de 8 veces.
   - El *ranking* de obras es más estable que el *nivel* de beneficio: Jaccard entre las soluciones greedy y CP-SAT de 0,83 a 1,0.
   - Hay que mostrar intervalos y proponer una lista de **"auditar aquí"** separada de **"invertir aquí"**.
8. **Hay costos unitarios oficiales utilizables.** La Res. Ex. 3711/2025 del SERVIU Valparaíso (programa Espacios Públicos) fija precios con gastos generales, utilidades e IVA [OBS, verificado vía Croma]:
   - dispositivo de rodados con baldosa táctil: **$349.202 por unidad** (9,0355 UF);
   - rehacer acera HC e=0,07 m: **$38.993/m²**;
   - acera nueva HC e=0,07 m: **$30.659/m²**;
   - rebaje de soleras: **$35.445/ml**;
   - UF al 28-02-2025: $38.647,94.
9. **El envejecimiento se proyecta con datos oficiales.** Hay prevalencia de discapacidad por edad (ENDIDE 2022: 9,9% de 18 a 29 años, 11,7% de 30 a 44, 17,5% de 45 a 59 y **32,6% de 60 y más**; total adulto 17,6%) [OBS, verificado en SENADIS]. También hay proyecciones INE por comuna, sexo y edad hasta 2035 (base 2017) [OBS, descargado]. Con ambas se obtiene una proyección por cohortes con prevalencia por edad constante [PROY].

## 3. Fuentes verificadas

### 3a. Datos (clasificación A-E del briefing)

| Fuente | Organismo | URL exacta | Clasif. | Fecha consulta |
|---|---|---|---|---|
| Project Sidewalk – lista de ciudades (CSV) | U. Washington, Makeability Lab | https://sidewalk-cdmx.cs.washington.edu/v3/api/cities?filetype=csv | C | 2026-12-05 |
| Project Sidewalk Rancagua – estadísticas | ídem | https://sidewalk-rancagua.cs.washington.edu/v3/api/overallStats | C | 2026-12-05 |
| Project Sidewalk Rancagua – clusters de etiquetas | ídem | https://sidewalk-rancagua.cs.washington.edu/v3/api/labelClusters?filetype=geojson | C | 2026-12-05 |
| Project Sidewalk Rancagua – AccessScore por calle | ídem | https://sidewalk-rancagua.cs.washington.edu/v3/api/accessScoreStreets?filetype=geojson | C (puntaje = D) | 2026-12-05 |
| Project Sidewalk Rancagua – AccessScore por región | ídem | https://sidewalk-rancagua.cs.washington.edu/v3/api/accessScoreRegions?filetype=geojson | C (puntaje = D) | 2026-12-05 |
| Project Sidewalk Santiago – estadísticas | ídem | https://sidewalk-santiago.cs.washington.edu/v3/api/overallStats | C | 2026-12-05 |
| OpenStreetMap – recorte centro de Rancagua | OSM Foundation (ODbL) | https://api.openstreetmap.org/api/0.6/map?bbox=-70.7600,-34.1920,-70.7280,-34.1600 | C | 2026-12-05 |
| Precios unitarios referenciales 2025, Espacios Públicos (Res. Ex. 3711) | SERVIU Región de Valparaíso | https://serviuvalparaiso.minvu.gob.cl/wp-content/uploads/2025/04/RES.-EX.-3711-DE-FECHA-14-04-2025-LISTADO-E.E.P.P.pdf | B | 2026-12-05 |
| III ENDISC 2022 – Resultados nacionales, población adulta | SENADIS / MDSF | https://www.senadis.gob.cl/descarga/i/7379 | B | 2026-12-05 |
| Estimaciones y proyecciones 2002-2035, comunas (base 2017) | INE | https://www.ine.gob.cl/docs/default-source/proyecciones-de-poblacion/cuadros-estadisticos/base-2017/estimaciones-y-proyecciones-2002-2035-comunas.xlsx | A | 2026-12-05 |
| Precios unitarios Obras Nuevas 2025 (Res. Ex. 3803) | SERVIU Valparaíso | https://serviuvalparaiso.minvu.gob.cl/wp-content/uploads/2025/04/RES.-EX.-N%C2%B0-3803-DE-FECHA-17-04-2025-LISTADO-OBRAS-NUEVAS.pdf | E (solo leído en buscador) | 2026-12-05 |
| Pre-informe técnico PT-759-20-C-CRR, conservación de veredas en Cerrillos (itemizado en UF) | SERVIU Metropolitano | https://pavimentacion.metropolitana.minvu.cl/doc/MPALL/preinformes_emitidos/2020/CERRILLOS/PT-759-20-C-CRR%20CONSERVACION%20DE%20VEREDAS%20U.V%20N%2033%20SECTOR%201%20(ACTUALIZACION).pdf | E (solo leído en buscador) | 2026-12-05 |
| Rampa de accesibilidad 1,20 × 2,40 m por $500.000 (Municipalidad de Marchigüe, sitio agregador) | tercero no oficial | https://compras.charla5m.cl/productos/72101703/ | E | 2026-12-05 |

### 3b. Literatura y librerías (tipo de evidencia; la clasificación A-E no aplica a métodos)

| Referencia | Tipo | URL verificada | Uso en AccessChile | Fecha |
|---|---|---|---|---|
| Khuller, Moss y Naor (1999). *The budgeted maximum coverage problem*. IPL 70:39-45 | Artículo revisado | https://doi.org/10.1016/S0020-0190(99)00031-9 | Formulación del núcleo; garantía (1-1/e) con enumeración parcial | 2026-12-05 |
| Nemhauser, Wolsey y Fisher (1978). Math. Programming 14:265-294 | Artículo revisado | https://doi.org/10.1007/BF01588971 | Garantía del greedy para funciones submodulares con cardinalidad | 2026-12-05 |
| Feldman, Nutov y Shoham (2020/2022). *Practical Budgeted Submodular Maximization*. Algorithmica | Artículo revisado (arXiv) | https://arxiv.org/abs/2007.04937 | Greedy simple ≥ 0,427; variantes prácticas de (1-1/e) en O(n²) a O(n³) | 2026-12-05 |
| Baliga, Xie y Byju (2026). Greedy+Singleton ≈ 0,42944 | **Preprint sin revisión** | https://arxiv.org/abs/2611.13575 | Garantía exacta de "greedy + mejor individual" (citar con cautela) | 2026-12-05 |
| Church y ReVelle (1974). *The maximal covering location problem* | Artículo revisado | https://doi.org/10.1007/BF01942293 | Cobertura máxima para ubicar servicios y paraderos accesibles | 2026-12-05 |
| Hansen (1959). *How accessibility shapes land use* | Artículo revisado | https://doi.org/10.1080/01944365908978307 | Accesibilidad gravitacional | 2026-12-05 |
| Luo y Wang (2003). 2SFCA. Env. & Planning B 30(6) | Artículo revisado | https://doi.org/10.1068/b29120 | Relación oferta/demanda de servicios accesibles | 2026-12-05 |
| Luo y Qi (2009). E2SFCA. Health & Place 15(4) | Artículo revisado | https://doi.org/10.1016/j.healthplace.2009.06.002 | 2SFCA con decaimiento por distancia | 2026-12-05 |
| Bolten y Caspi (2021). PPNA, *normalized sidewalk reach*. PLOS ONE 16(3) | Artículo revisado | https://doi.org/10.1371/journal.pone.0248399 | Redes ponderadas por perfil; "alcance" y betweenness por perfil | 2026-12-05 |
| AccessMap (TCAT, U. Washington); demo en ASSETS 2019 | Herramienta + artículo | https://tcat.cs.washington.edu/accessmap/ · https://doi.org/10.1145/3308561.3354598 | Perfiles de movilidad (pendiente, cordón, escaleras) | 2026-12-05 |
| OpenSidewalks Schema | Estándar abierto | https://taskarcenteratuw.github.io/tcat-wiki/opensidewalks/schema/ | Modelo de grafo peatonal con nodos de cordón | 2026-12-05 |
| Saha et al. (2019). Project Sidewalk, CHI '19 | Artículo revisado | https://dl.acm.org/doi/10.1145/3290605.3300292 | Auditoría remota colaborativa; calidad de las etiquetas | 2026-12-05 |
| Li et al. (2022). *Sidewalk equity in Seattle* (UrbanAccess) | Taller | https://makeabilitylab.cs.washington.edu/media/publications/Li_APilotStudyOfSidewalkEquityInSeattleUsingCrowdsourcedSidewalkAssessmentData_UrbanAccess2022.pdf | AccessScore y equidad por zona | 2026-12-05 |
| Project Sidewalk – documentación AccessScore Regions | Documentación | https://sidewalk-sea.cs.washington.edu/v3/api-docs/accessScoreRegions | Puntaje y cobertura separados ("one method, not the method") | 2026-12-05 |
| Revisión de priorización de rebajes (JACCES) | Artículo revisado | https://www.jacces.org/index.php/jacces/article/download/334/263/1595 | Estado de la práctica en EE. UU. | 2026-12-05 |
| VTRC 21-R18. *Guidelines for prioritizing curb ramp retrofits* | Informe técnico | https://vtrc.virginia.gov/media/vtrc/vtrc-pdf/vtrc-pdf/21-R18.pdf | Suma ponderada (APT): oportunidad, seguridad, demanda, equidad, cumplimiento | 2026-12-05 |
| NYCDOT, marco de priorización de rampas (anexo A del plan de transición) | Documento público | https://www.nycpedramps.info/sites/default/files/2021-12/Appendix-A-Transition-Plan-Pedestrian-Ramps_0.pdf | Puntaje de condición (13 atributos) + puntaje geográfico (10 categorías) | 2026-12-05 |
| Filadelfia, metodología ADA Ramp Scores | Documento público | https://www.phila.gov/media/20230614142808/METHODOLOGY-FOR-ADA-RAMP-SCORES.pdf | Puntaje por intersección (población y destinos) | 2026-12-05 |
| NCHRP Report 803, ActiveTrans Priority Tool | Guía TRB | https://www.pedbikeinfo.org/pdf/Tools_APT_Guidebook.pdf | Proceso transparente de suma ponderada en 10 pasos | 2026-12-05 |
| Optimización de un plan de transición (ASCE JCEM 146(1)) | Artículo revisado | https://ascelibrary.com/doi/10.1061/%28ASCE%29CO.1943-7862.0001730 | Multiobjetivo: viajes interrumpidos, duración y presupuesto (4.178 instalaciones) | 2026-12-05 |
| Zhang y Khani (2020). Enlaces críticos en diseño de redes. TRR | Artículo revisado | https://journals.sagepub.com/doi/10.1177/0361198120906823 | Programación entera para maximizar accesibilidad con presupuesto | 2026-12-05 |
| Localización + diseño de red no motorizada heterogénea (Bangkok) | Artículo revisado | https://pmc.ncbi.nlm.nih.gov/articles/PMC11486433/ | Greedy aleatorizado; perfiles de caminata diversos | 2026-12-05 |
| Selección de paraderos para mejoras ADA (AHP + programación binaria) | Artículo revisado | https://doi.org/10.5038/2375-0901.14.2.7 | AHP para pesos y mochila para presupuesto (5.034 paraderos) | 2026-12-05 |
| Tesis MIT, priorización de veredas en Bandung (UNA) | Tesis | https://dspace.mit.edu/handle/1721.1/162084 | Distancia percibida por perfil y flujos | 2026-12-05 |
| Pereira, Schwanen y Banister (2017). Transport Reviews 37(2) | Artículo revisado | https://doi.org/10.1080/01441647.2016.1257660 | Mínimos de accesibilidad (suficientarismo) | 2026-12-05 |
| Bertsimas, Farias y Trichakis (2011). *The price of fairness*. Oper. Res. 59(1) | Artículo revisado | https://doi.org/10.1287/opre.1100.0865 | Costo de eficiencia de la equidad | 2026-12-05 |
| Wagstaff, Paci y van Doorslaer (1991). Soc. Sci. Med. 33(5) | Artículo revisado | https://doi.org/10.1016/0277-9536(91)90212-U | Índice de concentración | 2026-12-05 |
| Cobham y Sumner (2013). Índice de Palma (CGD WP 343) | Documento de trabajo | https://www.cgdev.org/publication/it-all-about-tails-palma-measure-income-inequality | Razón 10% superior / 40% inferior | 2026-12-05 |
| Saaty (1987). AHP. Mathematical Modelling 9 | Artículo revisado | https://doi.org/10.1016/0270-0255(87)90473-8 | Pesos por comparación de pares | 2026-12-05 |
| Hwang y Yoon (1981). MADM, LNEMS 186 (TOPSIS) | Libro | https://link.springer.com/book/10.1007/978-3-642-48318-9 | TOPSIS | 2026-12-05 |
| Boeing (2017). OSMnx. CEUS 65:126-139 | Artículo + software | https://doi.org/10.1016/j.compenvurbsys.2017.05.004 | Descarga y limpieza de red OSM | 2026-12-05 |
| Pandana 0.8.1 (UDST) | Software (C++, jerarquías de contracción) | http://udst.github.io/pandana/ | Agregaciones de red muy rápidas (isócronas a escala ciudad) | 2026-12-05 |
| r5py (Fink et al., 2022) | Software | https://github.com/r5py/r5py | Matrices de tiempos multimodales (GTFS + caminata) | 2026-12-05 |
| python-igraph (Csardi y Nepusz, 2006) | Software | https://python.igraph.org/en/stable/ | Grafos grandes (puentes, componentes, betweenness) en C | 2026-12-05 |
| OR-Tools CP-SAT | Software | https://developers.google.cn/optimization/cp/cp_example | Óptimo y cota del modelo de paquetes y del flujo exacto | 2026-12-05 |
| NetworkX 3.4.2, OR-Tools 9.15.6755 | Software instalado y ejecutado | (instalación local, `pip`) | Prototipo | 2026-12-05 |

## 4. Datos efectivamente disponibles (para el motor)

| Insumo del motor | Fuente disponible hoy | Estado de la evidencia | Etiqueta en la interfaz |
|---|---|---|---|
| Grafo peatonal (tramos, cruces, escaleras) | OSM (calles como eje; `footway` es escaso) | Verificado: 2.668 vías y 1.094 cruces en el recorte de Rancagua | [OBS] geometría |
| Estado de rebajes, veredas, obstáculos y superficie | Project Sidewalk (solo Santiago y Rancagua, unos 16 + 11 km); `kerb` en OSM casi vacío | Verificado | [OBS] si está auditado; si no, **desconocido** → [ESC] |
| Pendiente | DEM de 30 m (lo verifican otros agentes); Project Sidewalk trae `max_grade` = null en Rancagua (`grade_confidence: low`) | Verificado para Project Sidewalk | [EST] con intervalo; no usar como bloqueo duro con 30 m |
| Destinos esenciales | OSM: 42 paraderos o terminales, 16 de salud y 1 municipio (snap < 150 m) en el área de estudio | Verificado | [OBS] ubicación; accesibilidad del edificio [desconocida] |
| Población por zona y edad | Censo y manzana (agente 02); en el prototipo **sintética** | No usado aquí | [EST] cuando sea real; [SINT] en el prototipo |
| Prevalencia de discapacidad por edad | ENDIDE 2022, nacional (regional según SENADIS; no lo extraje) | Verificado (nacional) | [EST] |
| Proyección 2035 por comuna y edad | INE base 2017 (xlsx) | Descargado (ver §5) | [PROY] |
| Costos unitarios | SERVIU Valparaíso 2025 (Res. 3711) | Verificado | [OBS] precio unitario; [EST] costo de cada obra (cantidad supuesta) |
| Montos ejecutados por obra | Mercado Público (agente 07) | No verificado por mí | [OBS] cuando se cruce |

## 5. Pruebas de acceso realizadas

Todas el 2026-12-05 (UTC entre 23:17 y 23:45). Trabajé en `research/scratch/11/`.

| # | Comando o consulta | Resultado real |
|---|---|---|
| 1 | `pip install --user ortools` | OK: ortools 9.15.6755. **Efecto colateral:** pip actualizó pandas 2.2.1 → 2.3.3 en `~/.local`. networkx 3.4.2 ya estaba instalado |
| 2 | `curl ".../v3/api/cities?filetype=csv"` (sidewalk-cdmx) | 65 líneas; incluye `rancagua-chile` y `santiago-chile` (públicos) y `cuenca` (Ecuador) |
| 3 | `curl https://sidewalk-{santiago,rancagua}.cs.washington.edu/v3/api/overallStats` | Santiago: 950 etiquetas, `km_explored_no_overlap` 11,50. Rancagua: 2.018 etiquetas, 16,75 km, 47 y 110 `NoCurbRamp` respectivamente |
| 4 | `curl ".../labelClusters?filetype=geojson"` (Rancagua) | 789 kB, 1.440 clusters. Por tipo: SurfaceProblem 462, CurbRamp 317, Obstacle 304, Signal 116, Crosswalk 86, NoCurbRamp 80, NoSidewalk 62. Con al menos una validación de acuerdo: 750. El campo `users` (UUID seudónimos) se **eliminó** del archivo guardado |
| 5 | `curl ".../accessScoreRegions?filetype=geojson"` | 6 regiones con `score`, `coverage` y `audited_street_count` (tabla en §6) |
| 6 | `curl ".../accessScoreStreets?filetype=geojson"` | 431 tramos (46,08 km), 150 auditados (16,29 km). `max_grade` null en todos; `dem_source: gedtm30` |
| 7 | Overpass `overpass.private.coffee` (consulta de vías y POI del bbox de Rancagua) | HTTP 200, pero el cuerpo es un error HTML: `runtime error: open64: 2 No such file or directory /opt/osm/db//osm3s_osm_base` |
| 8 | Overpass `overpass.kumi.systems` | `curl exit 6` (no resolvió el host), HTTP 000 |
| 9 | `curl "https://api.openstreetmap.org/api/0.6/map?bbox=-70.7600,-34.1920,-70.7280,-34.1600"` | 1.er intento: `exit 6` (DNS transitorio; `getent hosts` OK después). 2.º: HTTP 200, 7.730.525 B en 114 s; 4.899 vías y 27.636 nodos |
| 10 | Conteo de etiquetas OSM en el recorte | `kerb`: 8 (flush 2, lowered 3, raised 3); `highway=crossing`: 1.094; `tactile_paving`: 4; `wheelchair` en nodos: 23; etiquetas `sidewalk*` en vías: 115 |
| 11 | `webfetch` del PDF del SERVIU | **HTTP 403**. Alternativas: `curl` → 200 (1,4 MB), pero sin `pdftotext` ni `pypdf`; **Croma `extract_markdown`** → OK. Ítems 9.2, 9.3, 9.6 y 10.9 verificados |
| 12 | Croma `extract_markdown` de https://www.senadis.gob.cl/descarga/i/7379 | OK: 17,6% de adultos con discapacidad (11,4% severa, 6,2% leve a moderada). Por tramo: 9,9 / 11,7 / 17,5 / 32,6% |
| 13 | `curl` del xlsx de proyecciones comunales INE | 1.er intento cortado a 6,07 MB por mi `-m 200`. Reanudado con `-C -`: HTTP 206, total 11.057.485 B (unos 10 min). SHA-256 `de4ed952…7aa7ec1`, idéntico al registrado por Observatorio Público. 56.052 filas (comuna × sexo × edad simple), años 2002-2035 |
| 13b | `python3 proyeccion_envejecimiento.py` | `log_proyeccion.txt` (§6.7) |
| 14 | `python3 exp_sintetico.py 8 10` · `... 10 6` · `... 20 5 noexact` | 40, 24 y 20 instancias; `resultados_sintetico_n{8,10,20}.csv` y `resumen_sintetico_n*.txt` |
| 15 | `python3 exp_rancagua.py` | 30 s en total; `log_rancagua.txt` y `resultados_rancagua.csv` |
| 16 | `python3 equidad_explicacion.py` | `log_equidad.txt` |
| 17 | `python3 rancagua_greedy1.py` | `log_rancagua_greedy1.txt` (greedy ingenuo, lento) |

**Errores propios corregidos durante la prueba** (documentados para transparencia):
- (i) El modelo exacto redondeaba largos y costos. Dio un "óptimo" inferior a una solución heurística (531,1 frente a 538,9 en la semilla 0). Lo corregí trabajando con costos enteros en pesos y largos a 0,1 m en *todas* las instancias. Tras la corrección, ningún heurístico supera al exacto y la cota coincide con el valor (|Δ| ≤ 0,03).
- (ii) En Rancagua, varias etiquetas `NoSidewalk` en un mismo tramo cobraban la vereda varias veces. Ahora se cobra una vez por tramo y el catálogo bajó de $190,3 M a $126,9 M.

## 6. Ejemplos reales

### 6.1 Puntaje frente a cobertura en Project Sidewalk Rancagua [OBS, API, 2026-12-05]

| Región | score | coverage | tramos auditados/total | Lectura correcta |
|---|---|---|---|---|
| UV 3 | 0,500 | **0,010** | 1/99 | **Sin datos suficientes**: no publicar puntaje |
| UV 8 | 0,524 | 0,046 | 5/109 | Sin datos suficientes |
| La Leonera | 0,601 | 0,263 | 21/80 | Confianza baja |
| UV 2 | 0,312 | 0,698 | 30/43 | Confianza media |
| UV 42 | 0,494 | 0,922 | 71/77 | Confianza alta |
| UV 37 | **0,205** | 0,957 | 22/23 | Confianza alta; peor zona observada |

### 6.2 Caso semirreal de Rancagua: insumos

- **Red.** Mayor componente de OSM dentro de la extensión de Project Sidewalk + 150 m: **5.127 nodos y 5.758 aristas**.
- **Estado de las aristas.** 404 observadas sin barrera bloqueante [OBS]; 139 con barrera bloqueante reparable [OBS]; 1 escalera (bloqueada); **5.214 desconocidas (90,5%)**.
- **Asignación de etiquetas.** 1.440 etiquetas; 16 sin asignar porque quedaban a más de 30 m de una arista.
- **Reglas de bloqueo [ESC]** para un perfil de movilidad reducida (silla de ruedas o andador), parametrizables:
  - `NoCurbRamp` con severidad ≥ 2;
  - `CurbRamp` con severidad 3;
  - `NoSidewalk`;
  - `SurfaceProblem` con severidad 3;
  - `Obstacle` con severidad 3, salvo auto estacionado, comercio ambulante o basurero, que se tratan como gestión y no como obra.
- **Catálogo.** 139 obras por tramo; costo total $126,9 M; mediana $500.000.
  - Por tipo de etiqueta: NoCurbRamp 76, NoSidewalk 59, SurfaceProblem 58, Obstacle 57, CurbRamp 16.
  - Costos: rebaje = 9.6 + 2 ml de 10.9 = **$420.092** [EST]; parche de vereda = 10 m² × $38.993 [EST]; vereda nueva = largo × 1,2 m × $30.659 [EST]; obstáculo = $500.000 [**supuesto sin fuente**].
- **Destinos.** Salud (16), transporte (42) y municipio (1), con umbrales de 800, 400 y 1.500 m y pesos 0,4, 0,4 y 0,2 [ESC].
- **Demanda [SINT].** 1 unidad por cada 20 m de calle local incidente, multiplicada por un factor de necesidad aleatorio de 1,0 a 1,6 por UV. Total: 7.293 unidades.

### 6.3 Resultados de Rancagua (ganancia en unidades de demanda ponderada; demanda sintética)

Escenario **optimista** (tramo desconocido = transitable). Línea base cubierta: 3.854,4. Potencial con todo el catálogo: +650,8. Paquetes: 203; pares (origen, servicio): 490.

| Presupuesto | Recomendado (greedy/CP-SAT) | Más barato primero | Peor severidad primero | Azar (media / P95, 100 sorteos) | N.º de obras | t greedy / t CP-SAT |
|---|---|---|---|---|---|---|
| $5 M | **201,8** | 25,1 | 0,0 | 25,0 / 64,4 | 10 | 0,03 s / 0,08 s |
| $10 M | **332,7** | 71,0 | 0,0 | 42,4 / 87,2 | 17 | 0,02 / 0,06 |
| $25 M | **523,4** (CP-SAT; greedy 518,8) | 253,6 | 10,9 | 107,3 / 189,7 | 44-45 | 0,05 / 0,16 |
| $50 M | **641,1** (CP-SAT; greedy 640,6) | 447,9 | 131,8 | 234,4 / 316,2 | 72 | 0,07 / 0,06 |

- Greedy ingenuo de una obra con ganancia real:
  - $5 M: 173,3 (9 obras, **77 s**);
  - $10 M: 276,5 (19 obras, 125 s);
  - $25 M: 449,7 (41 obras, 251 s);
  - $50 M: 627,8 (65 obras, 332 s).
  - Rinde entre 2% y 17% menos que el recomendado y es entre 100 y 400 veces más lento.
- Escenario **pesimista** (tramo desconocido = bloqueado). Línea base: 468,0; potencial: +347,5.
  - Con $25 M el recomendado alcanza el potencial completo (347,5 por $22,4 M).
  - Más barato primero: 254,5. Peor severidad primero: 0,0.

**Robustez [ESC].** Tomé el plan de $25 M del escenario optimista y lo evalué en 100 mundos simulados. En cada uno, cada tramo desconocido queda bloqueado con probabilidad q = 0,256, la tasa observada en tramos auditados.
- Ganancia media: **360,0**; P5: 266,4; P95: 504,7.
- El valor nominal optimista era 523,4.

**Diagnóstico de red, escenario optimista.**
- 27 componentes; la mayor tiene 4.769 nodos.
- 1.614 puentes. La mayoría son pasajes sin salida: un puente solo es crítico si ambos lados tienen demanda.
- **93 "eslabones faltantes"**: aristas reparables que unen dos componentes distintas.

**Diagnóstico de red, escenario pesimista.** 56 componentes; la mayor tiene solo 162 nodos.

### 6.4 Explicación del plan de $10 M (17 obras, $9.963.740; ganancia +332,7)

Contribución marginal real "si se quita esta obra". Las categorías muestran demanda **sin** ponderar por α.

| Calle (nombre en OSM) | Barreras | Costo | Pierde si se quita | Salud / Transporte / Municipio |
|---|---|---|---|---|
| Oficial Agustín Almarza | 2 × NoCurbRamp | $840.184 | 59,2 | 26,2 / 0 / 243,8 |
| Oficial Agustín Almarza | 1 × NoCurbRamp | $420.092 | 57,2 | 26,2 / 0 / 233,8 |
| Av. General José de San Martín | 1 × SurfaceProblem | $389.930 | 52,9 | 42,3 / 28,3 / 123,2 |
| Av. Capitán Antonio Millán | 1 × NoCurbRamp | $420.092 | 49,6 | 54,6 / 42,3 / 54,6 |
| General Bulnes | 1 × NoCurbRamp | $420.092 | 37,1 | 92,8 / 0 / 0 |

Las sumas de "pierde si se quita" (573,8) superan el total (332,7), porque varias obras solo funcionan juntas. En la interfaz hay que mostrar la **atribución por orden de incorporación**, que suma exactamente el total, o agrupar por "paquete de ruta".

### 6.5 Equidad entre unidades vecinales (escenario optimista)

Tasa de cobertura ponderada de la demanda (sintética) por zona, línea base: La Leonera 1,00 · UV 3 0,93 · UV 42 0,81 · **UV 2 0,17 · UV 8 0,16 · UV 37 0,20**. Gini entre zonas, ponderado por demanda: **0,340**.

Con $10 M, el plan sin restricción sube UV 2 a 0,66 y UV 37 a 0,38. UV 8 casi no mejora (0,16 → 0,20). Probablemente se debe a que sus barreras son sobre todo tramos sin vereda, que son caros: la API reporta 6,6 clusters `NoSidewalk` por calle auditada en UV 8.

Los nombres provienen de `region_id` → `name` en accessScoreRegions: 2 = La Leonera, 3 = UV 3, 7 = UV 42, 8 = UV 2, 10 = UV 8, 27 = UV 37.

| Presupuesto | Gini del plan sin restricción | Mínimo por zona ρ (fracción del potencial de cada zona) | Precio de la equidad | Gini con restricción |
|---|---|---|---|---|
| $10 M | 0,278 | ρ = 0,3 | 2,03% | 0,280 |
| $10 M | — | ρ ≥ 0,5 | **infactible** | — |
| $25 M | 0,262 | ρ = 0,5 | 0,29% | 0,262 |
| $25 M | — | ρ = 0,7 | 2,19% | **0,249** |
| $25 M | — | ρ = 0,9 | infactible | — |

Lectura: en este caso, optimizar la eficiencia ya redujo la desigualdad entre zonas. Es plausible que se deba a que las zonas peor servidas concentran la demanda recuperable. No es una regla general: en otra comuna el óptimo eficiente podría concentrarse en el centro, y por eso se reporta siempre el Gini antes y después. Los mínimos duros pueden ser infactibles, así que en el producto deben ser **restricciones blandas** con penalización, o una regla maximin lexicográfica.

### 6.6 Experimento sintético (grillas; **todo sintético**)

Instancias: grilla de n × n con tramos de 80 a 120 m.
- 30% de aristas con barrera reparable: 60% son rebajes (1-2 × $420.092) y el resto reparación de vereda (largo × 1,2 m × $38.993 × U(0,3-1)).
- 4% de aristas irreparables.
- 2 destinos de salud, 5 de transporte y 1 municipio, con umbrales de 600, 300 y 900 m.
- Demanda lognormal × vulnerabilidad por cuadrante.
- Presupuestos: 5%, 10%, 20% y 35% del costo total del catálogo.

**Grilla 8×8, 10 semillas × 4 presupuestos = 40 instancias**, todas con óptimo exacto probado (flujo multiproducto en CP-SAT; 2,8 s de media y 12,1 s de máximo):

| Método | % del óptimo exacto (media) | Mínimo | Veces óptimo |
|---|---|---|---|
| **Recomendado** = mejor de {greedy por paquetes, greedy de 1 obra, CP-SAT sobre paquetes} | **98,9** | 93,6 | 21/40 |
| CP-SAT sobre paquetes | 97,2 | 85,3 | 10 |
| Greedy de 1 obra (ganancia real) | 97,5 | 87,3 | 17 |
| Greedy por paquetes + mejor individual | 96,7 | 90,0 | 8 |
| Más barato primero | 68,8 | 1,2 | 0 |
| Peor severidad primero | 56,5 | 1,2 | 0 |
| Centralidad (betweenness) primero | 52,3 | 5,1 | 0 |
| Azar (media de 200) | 43,0 | 23,2 | 0 |
| Azar (P95 de 200) | 74,7 | 60,2 | 0 |

Por presupuesto, "Recomendado" frente a "más barato" frente a "azar":
- 5%: 100,0 / 48,9 / 29,4
- 10%: 98,3 / 69,1 / 34,0
- 20%: 98,2 / 75,2 / 46,4
- 35%: 99,0 / 82,1 / 62,1

La ventaja de optimizar es **mayor cuando el presupuesto es escaso**, que es justamente el caso municipal.

**Grilla 10×10, 6 semillas × 4 presupuestos = 24 instancias.** El exacto, con límite de 60 s, probó optimalidad en 17 instancias. En las otras 7 quedó en FEASIBLE, con una brecha media de 16% respecto de su cota.
- **En las 17 con óptimo probado**: recomendado 99,2% (mínimo 97,5%); CP-SAT sobre paquetes 99,0%; greedy por paquetes 97,8%; greedy de 1 obra 97,1%; más barato 66,9%; centralidad 48,5%; peor primero 44,9%; azar 33,2%.
- **En las 7 FEASIBLE**, el recomendado obtuvo entre 97,8% y 104,1% de la mejor solución que el exacto encontró en 60 s. Es decir, a ese tamaño el heurístico ya iguala o supera al exacto con límite de tiempo.

**Grilla 20×20, 5 semillas × 4 presupuestos = 20 instancias, sin exacto** (218-251 obras candidatas). La referencia es el mejor método:
- CP-SAT sobre paquetes 99,6%; greedy por paquetes 99,2%; greedy de 1 obra 95,5%; más barato 58,9%; peor primero 42,3%; centralidad 41,9%; azar 28,9%.
- Tiempos máximos: paquetes 0,23 s, greedy 0,02 s, CP-SAT 0,06 s. El greedy de 1 obra toma 10,5 s de media (máximo 15,7 s): su costo crece con el número de candidatas por iteración.

**Conclusión del sintético.** A medida que crece la red, la ventaja de optimizar frente a las reglas simples **aumenta**: "más barato primero" pasa de 68,8% (8×8) a 58,9% (20×20) y el azar de 43,0% a 28,9%. El greedy por paquetes gana terreno sobre el greedy de 1 obra.

### 6.7 Proyección por envejecimiento [PROY] (INE base 2017 × ENDIDE 2022, prevalencia por edad constante)

Fórmula: PcD_c(t) = Σ_{tramo a} Pob_{c,a}(t) · prev_a. Los tramos son 18-29, 30-44, 45-59 y 60+, con prevalencias de 9,9%, 11,7%, 17,5% y 32,6%.

| Ámbito | Pob. total 2024 → 2035 | % 60+ 2024 → 2035 | Adultos con discapacidad esperados 2024 → 2035 | Variación |
|---|---|---|---|---|
| Rancagua (6101) | 274.407 → 293.704 | 20,6% → 27,1% | ≈ 38.900 → ≈ 47.000 | **+20,7%** |
| Chile | 20.086.377 → 21.137.769 | 19,2% → 24,6% | ≈ 2,79 M → ≈ 3,27 M | +17,2% |

**Control de coherencia.** La prevalencia adulta implícita para Chile en 2024 es 17,9%, frente al 17,6% medido por ENDIDE 2022. La diferencia es coherente con el envejecimiento entre 2022 y 2024 y con el uso de la estructura de edad del INE (no lo descompuse).

**Comunas de más de 20 mil habitantes con mayor alza relativa** [PROY]: San Miguel +41,6%, Maule +39,4%, Alto Hospicio +38,4%, Padre Hurtado +35,2% y Vilcún +35,1%.

Uso en el motor: los pesos w_o de 2035 reemplazan a los de 2024. Las obras que aparecen en ambos planes son "obras sin arrepentimiento".

Advertencia: es un escenario demográfico, no una predicción. Las proyecciones base 2017 serán reemplazadas por la base Censo 2024. Usar la prevalencia nacional en cada comuna es una simplificación.

## 7. Cobertura geográfica

- **El método es nacional.** Solo necesita OSM, que cubre todo Chile; POI; población por zona; y estado de barreras. El estado de barreras es el cuello de botella.
- **Estado observado de barreras.** Solo existe hoy, que yo haya verificado, en los despliegues de Project Sidewalk de **Santiago** (41 km explorables, 11,5 km auditados) y **Rancagua** (46 km explorables, 16,8 km auditados). El resto del país es "desconocido" y se trata con escenarios o con modelos de inferencia (agente 08).
- **Prevalencia.** ENDIDE 2022 es representativa a nivel nacional, regional y urbano/rural para adultos, según la ficha de SENADIS. No es comunal: bajar a comuna o manzana es una **estimación** [EST] por estructura de edad.
- **Proyecciones INE.** Todas las comunas, por sexo y edad, de 2002 a 2035 (base 2017). Según Observatorio Público, la base 2024 comunal aún no tiene fecha (leído, no verificado).
- **Comuna piloto recomendada: Rancagua.** Combina auditoría Project Sidewalk con cobertura alta en 3 UV, un tamaño manejable y el municipio dentro del área. Alternativa: el área auditada de Santiago, con GTFS y Red Movilidad disponibles vía Croma.

## 8. Limitaciones

1. **Población sintética.** Ninguna cifra de "personas beneficiadas" del prototipo es real. Falta cruzar con manzanas censales (agente 02).
2. **Modelo de calle como eje.** OSM en Rancagua mapea calles, no veredas separadas (288 `footway`). Una barrera en una esquina bloquea todo el tramo en ambos lados, lo que sobreestima los cortes. La solución es construir veredas sintéticas a cada lado (OpenSidewalks) o modelar nodos de esquina.
3. **Reglas de bloqueo y severidad.** La traducción de la severidad de Project Sidewalk (1-3) a "bloquea / no bloquea" es un supuesto. Debe validarse con usuarios con discapacidad y diferenciarse por perfil: silla manual, eléctrica, andador, baja visión (`tactile_paving`, que en Rancagua aparece 190 veces como "missing tactile warning") o persona mayor (distancia y descanso).
4. **Paquetes como heurística de generación de columnas.** El modelo de paquetes es una cota inferior del valor real: toda ruta usada existe, pero puede omitir rutas mejores. CP-SAT sobre paquetes es "óptimo del modelo", no del problema. En grillas, la brecha media del mejor método frente al exacto es de 1,1%.
5. **Sin garantía teórica en el caso general.** La garantía de 0,43 (Greedy+Singleton) o (1-1/e) solo vale si cada ruta exige una obra. Con paquetes de varias obras no hay garantía y hay que reportar la **cota de CP-SAT**.
6. **Costos.** Son precios de la Región de Valparaíso aplicados a Rancagua. Las cantidades por obra (2 ml de solera, 10 m² de parche, 1,2 m de ancho) son supuestas. El costo de los obstáculos ($500.000) no tiene fuente. Faltan movilización, diseño e inspección.
7. **Pendiente.** No la usé: Project Sidewalk trae `max_grade` nulo y el DEM de 30 m no sirve para un tramo de 10 m. Solo es útil como alerta en tramos largos, con intervalo.
8. **Probabilidad de bloqueo uniforme (q = 0,256).** Ignora que el área auditada no es una muestra aleatoria, porque los voluntarios eligen dónde mirar. Hace falta un modelo de q por tipo de vía y zona.
9. **Accesibilidad del destino.** Asumí que todo destino es accesible en su interior. El edificio puede no serlo: ese es el trabajo del agente 04 y es una obra más del catálogo.
10. **Efecto colateral en el entorno.** La instalación de OR-Tools actualizó pandas en `~/.local`. No afecta al proyecto, pero conviene usar un entorno virtual al construir.

## 9. Oportunidades de innovación

1. **"Rutas completas, no obras sueltas."** Optimizar por paquetes de ruta es la idea diferenciadora frente a las prácticas ADA de puntaje por rampa (NYC, Filadelfia, APT). Responde a "¿cuántas personas *llegan* al CESFAM?" y no solo a "¿cuántas rampas hicimos?".
2. **Dos listas con distinto propósito: "invertir aquí" y "auditar aquí".** Esta última usa el valor de la información: tramos desconocidos con alta centralidad de demanda y gran amplitud entre escenarios. Una auditoría ciudadana en Project Sidewalk cuesta casi nada y reduce la incertidumbre. En Rancagua, la ganancia del plan varía entre P5 266 y P95 505 según lo desconocido.
3. **Curva "beneficio vs presupuesto".** Las soluciones greedy son anidadas, así que una sola corrida da la curva completa. Se muestra "con $X más se conecta a Y personas más" y la pendiente marginal ("personas por millón").
4. **Precio de la equidad como control deslizante.** Muestra cuánto cuesta en eficiencia garantizar mínimos por barrio (en Rancagua, del 0% al 2,2%), algo tangible para el jurado y los concejos municipales.
5. **Mundos simulados.** Monte Carlo sobre lo desconocido, con P5-P95 en cada cifra, en vez de un número falso con decimales.
6. **Integración con Mercado Público.** Cruzar el plan con licitaciones de "conservación de veredas" (agente 07) para estimar costo real por m² y detectar obras ejecutadas que no conectan nada, es decir, de bajo retorno.
7. **Envejecimiento.** Recalcular el plan con pesos de demanda de 2035 [PROY] y mostrar qué obras siguen siendo prioritarias ("obras sin arrepentimiento") y cuáles cambian.

## 10. Recomendaciones para el MVP

### 10.1 Etiquetado de cada número en la interfaz (obligatorio)

| Etiqueta | Significado | Ejemplo | Cómo se muestra |
|---|---|---|---|
| **Observado** | Registrado en una fuente con fecha | "Falta rebaje (Project Sidewalk, 3 validaciones, imagen de 2025-05)" | Valor + fuente + fecha |
| **Declarado** | Lo afirma un operador | `wheelchair_boarding=accessible` (GTFS) | Valor + "declarado por…" |
| **Estimado** | Modelo sobre datos observados | "≈ N personas de 60+ en el área (intervalo …)" (formato ilustrativo, no es una cifra) | "≈", intervalo y método |
| **Escenario** | Depende de un supuesto explícito | "Si lo desconocido fuera transitable…" | Rango optimista-pesimista y supuesto visible |
| **Simulación** | Efecto de una obra hipotética | "Si se construye esta rampa: +57 personas-equivalentes" (valor del prototipo con demanda sintética, §6.4) | Etiqueta "simulado" |
| **Proyección** | Futuro con supuestos demográficos | "2035: +x% de demanda de 60+" | Año, fuente INE, supuesto de prevalencia constante |
| **Recomendación** | Salida del optimizador | "Plan óptimo para $10 M" | Cota, brecha, supuestos, versión de datos |

Regla: nunca se suma un número Observado con uno Estimado sin cambiar la etiqueta del resultado a Estimado. La etiqueta se hereda hacia la categoría más débil.

### 10.2 Índice de déficit de accesibilidad (IDA) que no castiga la falta de datos

Para cada zona z (UV, zona censal o comuna) y perfil p:

1. **Puntaje de déficit, como intervalo.**
   - DEF_z⁻ = proporción de la demanda ponderada sin ruta accesible a cada servicio k, con lo desconocido = transitable (cota inferior: déficit *seguro*).
   - DEF_z⁺ = lo mismo con lo desconocido = bloqueado (cota superior).
   - Estimación central: DEF_z^MC, Monte Carlo con q por tipo de vía.
   - Se agrega con pesos α_k: suma ponderada, con pesos definidos por AHP con actores o fijados de forma transparente.
2. **Cobertura de información.** C_z = fracción del largo de red *relevante*, ponderada por la centralidad de demanda origen-servicio, cuyo estado está observado. Se calcula por atributo: rebaje, superficie, ancho y pendiente.
3. **Confianza.**
   - Alta si C_z ≥ 0,7 y DEF⁺ − DEF⁻ ≤ 0,15.
   - Media si C_z ≥ 0,3.
   - Baja en otro caso.
   - Si C_z < 0,1 se muestra "**Sin datos suficientes**" y no se muestra puntaje, igual que la UV 3 de Rancagua (cobertura de 1%).
4. **Ranking.** Para invertir, se ordena por DEF⁻ × necesidad (déficit seguro). Para auditar, se ordena por (DEF⁺ − DEF⁻) × necesidad × centralidad.

Así una zona sin datos nunca aparece como "la peor": aparece como "por auditar".

### 10.3 ALGORITMO MÍNIMO (comuna piloto; 24-48 h; 2-3 personas)

**Entradas.**
- Grafo peatonal G=(V,E) de OSM; aristas con `length` y estado {ok, reparable(i), irreparable, desconocido}.
- Catálogo de obras i con costo c_i, agrupadas por tramo.
- Orígenes o (centroides de manzana, o nodos con demanda asignada) con peso w_o = Σ_edad pob_{o,a}·β_a. Aquí β_a es la necesidad por edad, por ejemplo la prevalencia ENDIDE por tramo, opcionalmente × vulnerabilidad.
- Destinos por categoría k (salud, transporte, municipio) con umbral D_k y peso α_k (Σα_k = 1).
- Presupuesto B; escenario para lo desconocido; mínimos por zona opcionales.

**Pasos.**
1. **Precálculo.** Alcance base R⁰_k = nodos a ≤ D_k de algún destino k en el subgrafo transitable (Dijkstra multifuente con corte).
2. **Generación de paquetes.** Para cada k y cada λ ∈ {0; 0,5; 2; 10}, Dijkstra multifuente desde los destinos sobre el grafo "todo reparado", con peso = largo + λ·costo normalizado. Para cada o ∉ R⁰_k, se extrae la ruta. Si su largo es ≤ D_k, el paquete es el conjunto de obras de la ruta. Se deduplican los paquetes.
3. **Greedy por paquetes.** Elegir iterativamente el paquete residual (A = Q∖S) con mayor ganancia/costo, donde ganancia = Σ W_ok de los pares (o,k) nuevos con algún paquete ⊆ S∪A. Comparar al final con el mejor paquete individual.
4. **CP-SAT** sobre el mismo modelo, con *hint* = solución greedy y límite de 30-60 s. Devuelve solución y cota.
5. **Reevaluación real.** Recalcular V(S) en el grafo para las soluciones de los pasos 3 y 4 (y opcionalmente del greedy de una obra) y elegir la mejor.
6. **Robustez.** 100 mundos Monte Carlo para lo desconocido; reportar media, P5 y P95.
7. **Explicación.** Atribución por orden de incorporación, la curva beneficio-presupuesto, el mapa antes y después de las isócronas accesibles, la equidad por zona (Gini o tasas mínimas) y la comparación con "más barato" y "peor primero".

**Pseudocódigo del núcleo** (ya implementado en `core.py`):

```
V(S)   = Σ_o w_o Σ_k α_k · [dist_{G_S}(o, Dest_k) ≤ D_k]          # cada (o,k) una vez → sin doble conteo
paquetes = ∪_{k,λ} { obras(ruta_λ(o,k)) : o ∉ R⁰_k, largo ≤ D_k }
GREEDY:  S←∅; mientras haya paquete Q con c(Q∖S) ≤ B−c(S):
             A* = argmax_A  ganancia(A|S)/c(A),  A = Q∖S
             S ← S ∪ A*
         devolver max(S, mejor paquete individual)
CP-SAT:  max Σ W_ok y_ok
         s.a. y_ok ⇒ OR_{q∈Q(ok)} z_q ;  z_q ⇒ x_i ∀ i∈q ;  Σ c_i x_i ≤ B ;
              [opcional] Σ_{ok∈zona} W_ok y_ok ≥ ρ·potencial_zona (blanda)
```

**Complejidad.**
- Alcance: O(K·(|E|+|V| log |V|)).
- Paquetes: O(|Λ|·K·(|E|+|V| log |V|)) más la extracción de rutas.
- Greedy: O(T·Q·m̄), con T iteraciones, Q paquetes distintos y m̄ paquetes por obra.
- CP-SAT: NP-difícil en el peor caso; en la práctica, menos de 1 s en Rancagua (203 paquetes y 490 pares).
- Exacto por flujo: O(pares × arcos) variables; solo para validar en instancias pequeñas.

**Tiempos medidos (Rancagua).** Carga 0,9 s; paquetes 0,7 s; greedy ≤ 0,07 s; CP-SAT ≤ 0,16 s; la corrida completa con baselines, Monte Carlo y equidad, 30 s.

**Librerías.**
- NetworkX: suficiente para una comuna.
- igraph o Pandana: si se escala a la Región Metropolitana.
- OR-Tools CP-SAT.
- OSMnx: carga y limpieza (opcional).
- GeoPandas y Shapely: unir manzanas.
- r5py: solo si se agregan tiempos de bus con GTFS.

**Precálculo para la demo.**
- Grafo, estados y catálogo.
- R⁰ por escenario.
- Paquetes por escenario.
- Curva beneficio-presupuesto: greedy anidado de $0 a todo el catálogo.
- Planes CP-SAT para 5-10 presupuestos.
- 100 mundos Monte Carlo.

Con eso la interfaz responde de inmediato. El recálculo en vivo (menos de 1 s) se reserva para "agregar o quitar una obra".

**Salidas.**
- Lista de obras: ubicación, tipo, costo, paquete de ruta y servicio que desbloquea.
- KPIs: personas-equivalentes que ganan acceso por servicio y en total; costo por persona; Gini o mínimo entre zonas; intervalo de robustez; cota y brecha.
- Mapas antes y después.

**Cómo explicarlo al jurado (30 s).** "Arreglar una rampa sola no sirve si la cuadra siguiente no tiene vereda. Nuestro motor financia **rutas completas** hasta el CESFAM, el paradero y el municipio, y cuenta a cada persona una sola vez. Con $10 M en Rancagua conecta 4,7 veces más demanda que arreglar lo más barato y 7,9 veces más que el azar. Lo validamos contra el óptimo matemático: 98,9% en promedio." Advertencia obligatoria: en la demo de investigación la demanda es sintética. Con datos censales reales las razones cambiarán y deben recalcularse antes de presentarlas.

### 10.4 Diseño para cada pregunta de la misión (alternativas)

| Pregunta | Método MVP (simple) | Alternativa más rica | Métrica explicable |
|---|---|---|---|
| Zonas con mayor déficit | IDA (§10.2) por UV o zona censal | E2SFCA accesible (oferta de servicios / demanda PcD) con decaimiento | % de demanda sin ruta accesible a k, con intervalo y confianza |
| Edificios prioritarios para auditoría | Demanda que llega por ruta accesible × P(edificio inaccesible \| tipo, año, sin datos) × importancia del servicio | Valor de la información: cambio esperado del plan si se audita | "Personas cuyo acceso depende de este edificio" |
| Barreras que cortan rutas completas | Eslabones faltantes (arista reparable entre componentes), ordenados por la demanda del lado menor; puentes con demanda en ambos lados | Betweenness origen-servicio ponderada por demanda sobre la red accesible (PPNA); cortes mínimos | "Si se arregla, se unen N personas con M servicios" |
| Simular rampas, veredas y adaptación de edificios | Cambiar el estado de la arista o nodo y recalcular V(S) (menos de 1 s) | Perfiles múltiples (silla, andador, baja visión, persona mayor) con pesos de impedancia en vez de bloqueo binario | Δ población con ruta, Δ isócrona |
| Población potencialmente beneficiada sin doble conteo | y_ok binario, Σα=1; reportar personas únicas que ganan ≥ 1 servicio y que ganan los 3 | Atribución de Shapley muestreada por obra | Personas-equivalentes (ponderadas) y personas (sin ponderar) por separado |
| Necesidades futuras por envejecimiento | Pob_{z,a}(t) = Pob_{z,a}(base) · Pob_{comuna,a}(t)/Pob_{comuna,a}(base) (INE); PcD = Σ_a Pob·prev_a (ENDIDE, constante) | Prevalencia por sexo y región; escenarios de prevalencia ±; multiestado | [PROY] Δ PcD estimadas 2024 → 2035 |
| Optimizar presupuestos municipales | Algoritmo mínimo §10.3 | Plurianual: x_{i,t} con presupuesto por año, valor descontado y precedencias | Personas por millón; curva marginal |
| Comparar escenarios | Tabla de KPIs por escenario y presupuesto; Jaccard de planes | Arrepentimiento mínimo-máximo entre escenarios (planes robustos) | "Obras sin arrepentimiento" presentes en todos los escenarios |
| Desigualdades territoriales | Gini entre zonas de la tasa de cobertura (ponderado); curva de concentración de la ganancia según vulnerabilidad | Palma (con ≥ 10 zonas); maximin o restricciones de mínimos con precio de la equidad | Gini antes y después; % del beneficio que va al 40% más vulnerable |

**Sobre el análisis multicriterio.** Para pesos α_k y para priorizar edificios propongo una **suma ponderada con pesos de AHP** fijados con actores (SENADIS, municipio, organizaciones de personas con discapacidad), con análisis de sensibilidad de ±20% en los pesos. TOPSIS solo como contraste, porque es menos explicable. El multicriterio **no reemplaza** la optimización con presupuesto: sirve para fijar pesos y para ordenar lo que no es red, como los edificios.

## 11. Preguntas que todavía deben investigarse

1. ¿Qué umbrales D_k y pesos α_k son defendibles en Chile? (400 m a paradero, 800 m a salud y 1.500 m al municipio son supuestos). ¿Hay estándares MINVU o MINSAL de distancia caminable?
2. ¿Cómo se traduce la severidad de Project Sidewalk (y las etiquetas `kerb`, `surface`, `width` y `incline` de OSM) a bloqueo o impedancia por perfil? Conviene validarlo con usuarios reales y con el DS 50 (agente 01).
3. ¿Cuál es la tasa de bloqueo q por tipo de vía y barrio? Puede modelarse desde las zonas auditadas, corrigiendo el sesgo de selección de los voluntarios.
4. ¿Costos reales de rebaje y vereda por región según licitaciones adjudicadas (agente 07) frente a los precios SERVIU?
5. ¿ENDIDE publica prevalencia **regional por tramo de edad**? Solo verifiqué la nacional.
6. ¿Project Sidewalk Santiago o Rancagua aceptarían ampliar la auditoría a la comuna piloto antes de la hackathon? Haría falta contacto institucional, no registro.
7. Modelo de veredas a cada lado y de esquinas: ¿generar veredas sintéticas desde el eje (estilo OpenSidewalks) o esperar datos?
8. Escalamiento a la Región Metropolitana: ¿igraph o Pandana bastan, o conviene descomponer por comuna con fronteras?

---

## Notas para otros agentes

- **02 (demografía):** el motor necesita población por manzana y edad (al menos tramos 18-29, 30-44, 45-59 y 60+ para cruzar con ENDIDE) y proyecciones INE por comuna y edad. Sugiero el factor de escala comunal para 2035.
- **04 (edificios públicos):** la accesibilidad del destino es un nodo más del grafo, con estado {presente, ausente, desconocido}. Las adaptaciones de acceso entran al catálogo con su costo.
- **06 (calles):** Project Sidewalk Santiago y Rancagua tienen API abierta (labelClusters, accessScoreStreets) con `osm_way_id`. Es la mejor fuente observada de barreras que encontré.
- **07 (inversión):** los precios unitarios del SERVIU Valparaíso 2025 (Res. 3711) sirven de base; conviene compararlos con los adjudicados.
- **08 (visión computacional):** el motor puede consumir probabilidades por tramo (P(bloqueo)) en vez de binarios, y el Monte Carlo ya las usa.
- **10 (APIs):** endpoints de Project Sidewalk probados en §5. El espejo `overpass.private.coffee` devolvió un error de base de datos y `overpass.kumi.systems` falló por DNS el 2026-12-05.
- **12 (UX):** usar las etiquetas de §10.1 y el patrón "puntaje + cobertura + confianza" de §10.2, y mostrar la curva beneficio-presupuesto.
