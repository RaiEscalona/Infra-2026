# C · AccessChile × NETEO: técnica, producto, visión, fuentes y competidores

v1 · 2026-12-05 · agente C. Insumo para la sección 4 de `investigacion/neteo/PLAN.md` ("Accesibilidad universal dentro de NETEO").

Fuentes leídas (solo lectura): `~/proyectos/Infra-2026/accesschile/` → `BRIEFING.md`, `README.md`, `reportes/08`, `09`, `10`, `11`,
`12` (y `01` solo para los umbrales de veredas), `datos/source_registry.json` (61 fuentes). Del lado NETEO: `BRIEF.md` (Pivote),
`investigacion/neteo/{generacion_optimizacion,arquitectura_sistema,ux_3d,metricas,DISENO,PLAN}.md`, los `data/*/CATALOGO.md` y
`data/sim/normativa/CROMA.md`. `data/neteo/CATALOGO.md` **no existe todavía**, así que contrasté contra el contenido de `data/neteo/`.

Etiquetas: **[V]** lo comprobé yo en esta sesión · **[AC]** lo afirma un informe de AccessChile (no lo re-verifiqué) · **[P]** propuesta.

---

## 1. Resumen de hallazgos clave

1. **AccessChile y NETEO resuelven el mismo tipo de problema con la misma postura epistémica.** Los dos son "motor de
   decisión con presupuesto sobre datos abiertos chilenos, con cada cifra etiquetada por confianza". AccessChile optimiza
   *rutas accesibles por peso* en 2D; NETEO optimiza *balance ambiental por UF* en 3D. Encajan como un eje más del puntaje
   y un juego de restricciones duras, no como dos productos.
2. **El aporte técnico más valioso de AccessChile es el optimizador por "paquetes de ruta" (informe 11).** Demuestra que el
   beneficio de accesibilidad **no es aditivo ni submodular**: una ruta al CESFAM llega a necesitar 12 obras a la vez, y
   "peor severidad primero" logró **0** de ganancia en Rancagua con $5 a $25 M [AC]. Nuestro sustituto es **lineal** por m²
   (`generacion_optimizacion.md` §1, decisión 3): si metemos accesibilidad sin este cambio, MAP-Elites premiaría medias rutas
   que no conectan a nadie. Es el error más probable de la fusión.
3. **El dato observado de barreras existe en nuestro piloto del centro.** Descargué la API pública CC0 de Project Sidewalk
   Santiago [V]: 749 clusters, bbox −70,660/−33,455 a −70,643/−33,432. A ≤ 300 m del origen de la manzana C
   (13101021005024, Alameda–Ahumada–Estado) hay **59 clusters** (15 rebajes, 15 problemas de superficie, 11 obstáculos,
   13 semáforos); a ≤ 600 m hay 225; a ≤ 1 km, 545 (24 `NoCurbRamp`, 7 `NoSidewalk`). En **Cerro Navia (piloto Z) no hay
   nada**: el cluster más cercano está a 7,6 km [V]. Allí la accesibilidad será "desconocido → escenario", nunca "ausente".
4. **Producto: AccessChile trae tres reglas de UX que NETEO no tiene y que un jurado escéptico va a valorar**: (a) cobertura
   antes que puntaje (zona sin evidencia se ve rayada y no se califica); (b) comparar el plan óptimo contra reglas simples
   ("con el mismo dinero, 4,7 veces más personas") para probar que el software *cambia* la decisión; (c) la propia app cumple
   WCAG 2.2 AA, con un equivalente en texto/tabla de lo que dibuja el canvas. Para un producto que dice "accesible", (c) es
   obligatorio: el visor 3D hoy no lo cumple.
5. **Visión y satélite (08): los satélites no ven rampas ni veredas, pero sí lo que NETEO necesita** (verde, calor, techos).
   Lo nuevo y útil para NETEO es la **imagen a nivel de calle con un modelo de visión-lenguaje** para fachadas (pisos,
   materiales, verde existente, primer piso) y la **Esri Wayback** para antes/después. Google Street View está prohibido para
   extraer datos [AC]; Panoramax (sin clave) y Mapillary (token gratis) sí sirven.
6. **Fuentes nuevas que no tenemos** (detalle en §4): Project Sidewalk (barreras), precios unitarios SERVIU de espacio público
   (rebaje, acera), ENDIDE 2022 + proyecciones INE 2035 (pesos por edad), la API BIDAT del BIP (nuestro catálogo lo da por
   "sin API pública"; 10 la probó con texto completo [AC]), los campos `wheelchair_boarding`/`pathways` del GTFS que ya
   bajamos, el texto vigente de la OGUC 2.2.8 (DS 30/2023) y Panoramax/Wayback.
7. **Competencia (09): nadie cruza las dos cosas.** Forma, TestFit, Delve no ven accesibilidad ni agua; Project Sidewalk,
   BAU AURA, Cyvl, Lazarillo no ven carbono, calor ni verde. Ningún producto revisado genera la reforma en 3D con ambos ejes.
8. **Alerta de rúbrica.** El 09 encontró la **Hack CChC 2026** (18–20 dic, postulación hasta el **6 dic 23:59**) con otra
   rúbrica (preselección: Pertinencia 25, Avance 30, Técnica 25, Valor de uso 20; final: Demo 30, Pertinencia 25, Técnica 25,
   Claridad 20) y tracks de *agentes de IA para empresas socias* [AC]. Nuestro BRIEF habla de "Infra Futuro, Track 01" con
   35/25/25/15. **El coordinador debe confirmar que son eventos distintos**; si no, cambia el encuadre (ver §6).

---

## 2. Optimización y producto: comparación y fusión

### 2.1 Optimización: AccessChile 11 frente a `generacion_optimizacion.md`

| Aspecto | AccessChile (11) | NETEO | Lectura |
|---|---|---|---|
| Problema | Cobertura máxima con presupuesto: obras que maximizan demanda ponderada con **ruta continua** a salud, transporte, municipio | Genoma de tipologías por ranura (techo, fachada, suelo, calle) que maximiza 6–7 ejes ambientales | Mismo patrón "presupuesto → selección → beneficio" |
| Estructura del beneficio | **No submodular**: paquetes de hasta 12 obras complementarias [AC] | **Lineal** por m² (sustituto 0,15 ms) | Choque: hay que tratar la accesibilidad con paquetes |
| Algoritmo | Dijkstra → paquetes de ruta → greedy costo-beneficio + CP-SAT sobre paquetes; 98,9 % del óptimo exacto en grillas 8×8; < 0,2 s en Rancagua [AC] | MAP-Elites, 20.000 evaluaciones en 2,9 s, frente de Pareto | Complementarios: CP-SAT da una **semilla** y una **cota**; MAP-Elites da diversidad |
| Restricciones duras | Presupuesto; mínimos por zona (como blandas porque pueden ser infactibles) | Reparación del genoma antes de evaluar | Igual filosofía. Adoptar su lección: mínimos de equidad = blandos |
| Incertidumbre | Escenario optimista/pesimista + Monte Carlo con q = 0,256 de bloqueo; P5–P95 | Monte Carlo en el evaluador completo; rangos p10–p90 | Igual; adoptar su escenario para lo **desconocido** |
| Línea de comparación | Contra "más barato primero", "peor severidad", "centralidad", azar | Ninguna | **Adoptar** |
| Equidad | "Precio de la equidad" (2,2 % de eficiencia por mínimo 70 % por UV) y Gini antes/después | No hay | Adoptar como dato de la ficha, no como eje |
| Explicación | Atribución por orden de incorporación (las marginales "dejar-uno-fuera" suman 573,8 frente a un total de 332,7) | Claude explica citando métricas | Adoptar: nunca sumar beneficios por obra de accesibilidad |
| Proyección | Pesos de demanda 2035 (INE × ENDIDE): "obras sin arrepentimiento" | Línea de tiempo 2026 → año de neteo | Encaja con nuestra línea de tiempo |

**Ideas de 11 que deberíamos adoptar (en orden de valor por hora):**

1. **Comparar contra reglas simples en la tarjeta de resultado.** Correr, con el mismo presupuesto, 2 o 3 heurísticas tontas
   ("todo a PV", "árboles al azar", "solo fachadas", y en accesibilidad "más barato primero") y mostrar "NETEO logra ×N".
   Cuesta poco (son genomas fijos que pasan por el mismo `evaluar`) y es la prueba de Funcionalidad e Impacto que el
   jurado entiende en 5 segundos. Nuestro caso B ("solo fachadas no netea") ya es medio camino.
2. **"Invertir aquí" frente a "auditar aquí".** Donde no hay datos (Cerro Navia, el 90,5 % de Rancagua [AC]), la salida
   honesta es una lista de tramos a auditar, ordenada por (DEF⁺ − DEF⁻) × necesidad × centralidad. Sirve igual para
   alturas estimadas (98 % de Santiago) y techos sin carga conocida.
3. **Curva beneficio–presupuesto.** Las soluciones greedy son anidadas, así que una corrida da la curva completa: "con 1.000 UF
   más, +X personas con ruta fresca y accesible". Encaja con el chip de presupuesto (`ux_3d.md` §2.3).
4. **Herencia de la etiqueta más débil.** Observado + Estimado = Estimado. Nuestro ● medido ◐ modelado ○ estimado debe
   aplicar esa regla al compuesto.
5. **Escenario demográfico 2035.** La línea de tiempo ya llega al año de neteo (~2038): los pesos de demanda pueden envejecer
   con ella (Rancagua +20,7 % de adultos con discapacidad esperados a 2035; Chile +17,2 % [AC]).

### 2.2 Producto y UX: AccessChile 12 frente a `ux_3d.md`

| Tema | AccessChile (12) | NETEO (`ux_3d.md`) | Adoptar |
|---|---|---|---|
| Momento de impacto | Deslizador de presupuesto → personas con ruta continua al CESFAM; cambio de estrategia "más obras" vs "más personas" | Botón Netear → animación 12–16 s → marcador de neteo → 3 tarjetas | Sumar la cifra de personas al marcador y el ×N contra la regla simple |
| Falta de datos | Capa de cobertura de primera clase; rayado "evidencia insuficiente"; sin puntaje si cobertura < 10 % | Chips ●◐○ por cifra | Rayar en 3D las manzanas sin evidencia para el eje acceso (y alturas estimadas) |
| Estados de evidencia | Verificado / Observado / Declarado / Estimado / Desconocido, codificados por **forma** (sólido, hueco, trama, punteado), no solo color | Confianza por cifra | Adoptar los 5 estados para objetos del mapa |
| Accesibilidad de la app | WCAG 2.2 AA; MapLibre canvas no es legible por lector de pantalla → lista/tabla/texto equivalente; `prefers-reduced-motion` | No está tratado | **Obligatorio**: resumen textual por vista, animación saltable y desactivada con movimiento reducido, foco por teclado en chips y tarjetas |
| Color | Paleta bivariada naranja × azul (ΔE ≥ 18,9 en protanopía/deuteranopía/tritanopía); "parcial" vs "ausente" separados por luminancia | 6 colores de estrato (gris, ámbar, turquesa, celeste, lima, rosa) + rampa calor ámbar→rojo | Revisar nuestros 6 colores con simulación de daltonismo; añadir glifo a cada eje |
| Perfil | Perfil **funcional** ("evitar escalones, pendientes > 8 %"), no diagnóstico | Ninguno | "Mirar desde aquí" con perfiles: a 1,2 m (silla), con andador, baja visión |
| Salida | Orden de trabajo exportable (CSV/GeoJSON/PDF) con checklist normativo por intervención | Ficha "manzana neta" con quién paga y quién aprueba | Unir: ficha + itemizado SERVIU + checklist OGUC 2.2.8 → "lo que una constructora puede cotizar mañana" |
| Historia | "Rosa", 74 años, andador, arquetipo ficticio, CESFAM real | Vecino que escribe la frase | Usar arquetipo ficticio en la demo (nunca domicilio) |
| Plan B | Escenarios precalculados, PMTiles local, video | Escenas precalculadas | Igual |

### 2.3 Dónde se solapan

- Stack: DuckDB spatial → GeoParquet → PMTiles → MapLibre (10 recomienda exactamente lo que ya hacemos).
- Censo 2024 por manzana: ya tenemos `censo2024_manzanas_rm.parquet` y `censo2024_manzanas_chile.parquet` con todos los `n_*`;
  comprobé [V] que el de la RM trae `n_dificultad_mover`, las otras cinco dificultades, `n_discapacidad` y `n_edad_60_mas`
  (10 lo identifica como el hallazgo más útil).
- Monte Carlo y rangos; "nunca un número sin fuente"; el "desconocido no es ausente" de ellos es nuestro "estimado no es medido".
- Usuarios: municipio (SECPLA/DOM), constructora/arquitecto socio CChC, persona del barrio.
- Fuentes: GTFS DTPM, CONASET, DEIS, Overture, Microsoft/Google footprints, Sentinel-2/Landsat, Esri World Imagery, OCDS.

### 2.4 La fusión: NETEO "reforma ambiental y accesible"

**Tesis [P]:** *NETEO transforma la zona para netear su huella y, al hacerlo, la vuelve caminable para quien más sufre el
calor: cada árbol, vereda permeable o pérgola cuenta también por las personas mayores o con discapacidad que ganan una ruta
continua, fresca y accesible a su CESFAM y su paradero.* El cruce no es forzado: el calor y la falta de sombra castigan sobre
todo a personas mayores y usuarias de silla de ruedas (08 §9.3 lo propone como "calor y sombra en la ruta accesible"), y las
obras de calle de NETEO (pavimento permeable, árbol de calle, jardín de lluvia) son las mismas veredas que AccessChile repara.

**A. Accesibilidad como restricción dura (se impone en `reparar()`, no se negocia con pesos):**

| Regla | Valor | Fuente | Qué bloquea en NETEO |
|---|---|---|---|
| Ruta accesible en vereda | ≥ 1,20 m libres | OGUC 2.2.8 vigente (DS 30/2023) [AC, informe 01] | Alcorques, jardineras, jardín de lluvia, bancas o bolardos que dejen < 1,20 m |
| Circulación interior de plazas y parques | ≥ 2,00 m | DS 30/2023 [AC] | Bosque de bolsillo o pradera que corte la circulación |
| Rebaje | ≤ 12 % en L ≤ 1,5 m, encuentro 0 cm | 2.2.8 n.º 2 [AC] | Cruces elevados o cambios de pavimento sin rebaje |
| Altura libre | ≥ 2,10 m (4.1.7 la fija para rutas interiores; aplicar a pérgolas, brise-soleil y ramas sobre vereda por analogía) | [AC], analogía **a confirmar** | Pérgolas, toldos verdes y copas bajas |
| Superficie de la ruta | Firme, estable, sin juntas abiertas | 2.2.8 [AC] | Gravilla suelta o adocésped en la franja de circulación (permeable sí, pero firme) |
| No empeorar | Ningún tramo que hoy esté transitable puede quedar bloqueado | [P] | Cualquier tipología que reduzca la ruta |

Esto da un mensaje de pitch: **"ninguna propuesta de NETEO empeora la accesibilidad; la mayoría la mejora"**, verificable
porque la reparación es determinista.

**B. Accesibilidad como eje del puntaje ("Acceso", séptimo eje junto a carbono, calor, aire, agua, biodiversidad, belleza):**

- **Métrica:** demanda ponderada con ruta continua accesible **y sombreada** a CESFAM, paradero y plaza dentro de un umbral
  (800 / 400 / 400 m como en 11 y SIEDU). Demanda por manzana = `n_dificultad_mover` + β·`n_edad_60_mas` del Censo 2024 (dato
  agregado, sin personas). "Sombreada" se apoya en el eje confort que ya existe (3-30-300 en `metricas.md` §6).
- **Normalización por meta** (como `metricas.md` §8): 0 = línea base, 1 = toda la demanda de la zona con ruta.
- **Cómo entra al optimizador sin romper el sustituto lineal:**
  1. Precálculo (una vez por zona, < 1 s): grafo peatonal OSM + barreras (Project Sidewalk donde exista, escenario donde no)
     → para cada par origen–destino, **paquetes** de obras necesarias (método de 11).
  2. Nuevas tipologías de calle en la gramática: rebaje con podotáctil, reparación de acera, acera nueva, cruce a nivel,
     descanso con sombra. Costos con los precios SERVIU (§4).
  3. Evaluación en el sustituto: cada paquete es un bitset; "paquete completo" es un AND de bits. Suma la demanda de los
     paquetes completos. Sigue siendo del orden de microsegundos y mantiene los ~3 s de búsqueda.
  4. Operador de reparación "completar o soltar paquete": si un genoma compra ≥ 70 % de un paquete, completa el resto si el
     presupuesto alcanza o devuelve esas obras. Evita medias rutas.
  5. Semilla: la solución CP-SAT/greedy de accesibilidad pura para el presupuesto dado entra como un concepto más, igual que
     los 2–4 conceptos de Claude. Así MAP-Elites parte desde lo mejor que encuentra 11.
  6. Descriptor de comportamiento de MAP-Elites: agregar "fracción del presupuesto en calle" para que el catálogo muestre de
     verdad la diferencia entre "techo solar" y "barrio caminable".
- **Sinergias que el motor debe capturar (no sumar dos veces):** una acera rota cambiada por pavimento permeable firme suma
  agua y acceso; un árbol de calle suma sombra en ruta y calor; un descanso con pérgola verde suma acceso para personas
  mayores y belleza. Son la historia: *el mismo peso hace dos cosas*.

**C. Ponderación del jurado (35/25/25/15) aplicada a la fusión:**

| Criterio | Qué gana con la fusión | Riesgo |
|---|---|---|
| Impacto 35 % | Pasa de "toneladas de CO₂" (abstracto) a "N personas mayores o con dificultad para caminar llegan a su CESFAM por una ruta con sombra" (concreto). Es lo que el propio `PLAN.md` §0 ya pide | Población por manzana es real, pero el estado de la ruta en Cerro Navia es escenario: decirlo |
| Creatividad 25 % | Ningún competidor junta reforma biofílica 3D + accesibilidad (§5). "Mirar desde aquí" a 1,2 m de altura, recorriendo la ruta de Rosa antes y después | Que parezca dos productos pegados: contarlo como una sola métrica de "calle vivible" |
| Funcionalidad 25 % | Comparación ×N contra reglas simples; exportable con itemizado SERVIU y checklist | Más ranuras = más trabajo en el motor: acotar a 5 tipologías de calle |
| Técnica 15 % | Paquetes no submodulares dentro de MAP-Elites con reparación, más cota CP-SAT, es un aporte técnico real | CP-SAT (OR-Tools) no corre en el navegador: precalcular la semilla en Python o usar solo el greedy por paquetes en el Worker |

---

## 3. Visión por computador y satélite (informe 08) aplicada a NETEO

| Necesidad de NETEO | ¿Sirve lo de 08? | Fuente / técnica | Estado |
|---|---|---|---|
| **Arbolado y copa existente** | Sí | NDVI Sentinel-2 10 m (ya en `data/ambiente`); en ciudad, Esri World Imagery 0,3–0,5 m y la imagen de calle (Project Sidewalk etiqueta `tree` como obstáculo: 11 en Santiago [V]) | Tenemos NDVI; la copa por árbol se puede refinar |
| **Techos: material, PV y verde existentes, color** | Sí | Esri World Imagery (ya catalogada en `data/base`, uso de demo con atribución) + modelo de visión-lenguaje con salida JSON por techo (zinc, losa, teja, PV ya instalado, techo verde) | Nuevo y útil: hoy asumimos el techo |
| **Fachadas: pisos, materiales, % de vidrio, primer piso, medianeras, verde** | Sí, el mayor aporte | Imagen de calle (Panoramax sin clave; Mapillary con token gratis) + visión-lenguaje con esquema estricto. **Contar pisos corrige las alturas estimadas** (98 % de Santiago lo son) | Nuevo. Nunca con Google Street View (sus términos lo prohíben [AC]) |
| **Veredas: ancho, estado, rebajes** | Parcial | Project Sidewalk (datos ya etiquetados); RampNet y visión-lenguaje en rebajes F1 0,57–0,68 sin entrenamiento [AC]. Satélite no sirve | Usar las etiquetas, no entrenar nada |
| Calor superficial | Sí | Landsat TIR (ya en `data/ambiente`) | Tenemos |
| Antes/después de una obra real | Sí | **Esri Wayback** (199 versiones 2014–2026 [AC]) + Sentinel-2 | Nuevo: permite validar un coeficiente con un parque o techo verde construido en Santiago |
| Alturas precisas | No | No hay LiDAR aéreo abierto en Chile; la ortofoto SAF de 8 cm es de pago [AC] | Limitación que se mantiene |
| Entrada 2 por foto | Sí | El usuario sube una foto de su fachada → visión-lenguaje propone el genoma inicial de fachadas | Encaja con el camino "imagen de plano → Claude visión" que ya está especificado |

**Recomendación:** una sola pieza nueva para la demo, la **ficha de fachada desde foto** (5 a 10 fotos de las manzanas
piloto, de Panoramax o propias): JSON con pisos, material, vidrio, primer piso y verde, marcado **[Estimado, visión-lenguaje,
revisado por humano]**. Alimenta las ranuras de fachada y corrige alturas. Todo lo demás de 08 (podotáctil, iLiDAR,
acelerómetro, auditoría ciudadana) es de AccessChile y no se construye para la demo.

---

## 4. Fuentes que NO tenemos (priorizadas)

Contrastadas con los 8 `data/*/CATALOGO.md`, `data/sim/normativa/CROMA.md`, `investigacion/datos_extra.md` y el contenido de
`data/neteo/`. Ya tenemos y **no** listo: Censo 2024 por manzana (RM y Chile), GTFS DTPM (rutas, paradas, Metro), CONASET,
DEIS, Overture, Microsoft/Google footprints, Copernicus DEM, Sentinel-2/Landsat, Esri World Imagery, SIEDU, SINIM, CASEN,
OCDS de Mercado Público (`data/neteo/costos/raw/mercadopublico/`), Monumentos, propiedad fiscal.

| Prioridad | Fuente | Acceso | Para qué en NETEO | Esfuerzo |
|---|---|---|---|---|
| **P0** | **Project Sidewalk Santiago** (`sidewalk-santiago.cs.washington.edu/v3/api/labelClusters?filetype=geojson`, también `accessScoreStreets`, `accessScoreRegions`) | Abierta, CC0, sin clave [V: 749 clusters, 420 kB] | Barreras observadas en la escena C (59 a ≤ 300 m); paquetes de ruta; demostrar "desconocido" en Cerro Navia. Quitar el campo `users` antes de guardar | 1 h |
| **P0** | **Precios unitarios SERVIU Valparaíso, Res. Ex. 3711/2025** (Espacios Públicos) | PDF; `webfetch` da 403, curl o Croma `extract_markdown` funcionan [AC] | Costos de las tipologías de calle: rebaje con podotáctil $349.202 por unidad; rehacer acera $38.993/m²; acera nueva $30.659/m²; rebaje de soleras $35.445/ml [AC]. Probablemente trae ítems de paisajismo y arborización útiles para `intervenciones.json` (a verificar) | 1–2 h |
| **P0** | **OGUC 2.2.8 vigente (DS 30/2023 MINVU)** | BCN Ley Chile directo; la copia de Croma es el DS 50 de 2016 y no sirve para espacio público [AC] | Reglas duras de §2.4 A. Nuestro `CROMA.md` no la tiene | 1 h |
| **P1** | **GTFS `wheelchair_boarding` y `pathways.txt`** (mismo zip que ya bajamos) | Local | Paraderos y estaciones accesibles como destinos; 3.193 paradas accesibles, 509 ascensores [AC]. Ojo: 66 % de las paradas sin dato | 30 min |
| **P1** | **ENDIDE 2022** (prevalencia por edad: 9,9 / 11,7 / 17,5 / 32,6 %) y **proyecciones INE 2002–2035 por comuna** (xlsx base 2017) | Abiertas [AC] | Pesos de demanda por edad y su envejecimiento en la línea de tiempo hasta el año de neteo | 1 h |
| **P1** | **BIDAT / BIP 2019–2027** (`bid-ckan.ministeriodesarrollosocial.gob.cl`, CKAN DataStore, CC BY) | Abierta, búsqueda de texto completo [AC] | Nuestro `data/urbano` lo marca "sin API pública vigente": está desactualizado. Inversión pública ya planificada en la zona (áreas verdes, veredas, accesibilidad: 385 iniciativas 2026 con "accesibilidad universal") para no proponer lo que ya está financiado y para decir "quién paga" | 1–2 h |
| **P1** | **Panoramax** (imágenes de calle CC BY-SA, API sin clave; ≥ 50 imágenes en Santiago [AC]) | Abierta | Fichas de fachada con visión-lenguaje (§3). Si no hay en las manzanas piloto, fotos propias | 2 h |
| **P2** | **Esri Wayback** (versiones históricas de World Imagery) | Abierta con atribución | Antes/después de un parque o techo verde real para validar coeficientes y para la animación | 1 h |
| **P2** | **Mapillary API v4** | Token gratuito con registro (nadie se registró) | Más imágenes de calle y `map_features` (árboles, postes, señales) | Pedir a Jean si se registra |
| **P2** | **Croma `red_movilidad_*`** | Ya tenemos la key; 1–10 créditos | Accesibilidad declarada de paraderos y estaciones en vivo (complementa GTFS) | 30 min |
| **P2** | **MINVU geoide `INFORMACION_EXTERNA`** (39 servicios de equipamiento) y **residencias SENADIS** (SENAPRED SIIE) | ArcGIS REST abierto | Destinos adicionales (residencias, JUNJI, red de salud MINSAL) para el eje acceso | 1 h |
| **P2** | **Geocodificador MINVU `StreetAddressCHL`** / Photon | Abierto (MINVU no documentado como público: pedir permiso para uso masivo) | Ubicar un IFC por dirección cuando trae Boston como origen (ingesta, `ux_3d.md` §2.2 B) | 30 min |
| P3 | Modelos abiertos: RampNet y etiquetadores DINOv2 de Project Sidewalk (Hugging Face) | Abiertos | Solo si se quiere detectar rebajes fuera del área auditada. No para la demo | — |
| No | Google Street View, Google Places, accessibility.cloud, Data Cube Chile | Prohibido por términos o con clave/WAF [AC] | — | — |

Nota: el `source_registry.json` de AccessChile **no incluye Project Sidewalk, SERVIU ni Panoramax** (están en 08, 11 y 12); si
alguien usa solo el registro, se los pierde.

---

## 5. Competidores (09) y cómo nos diferenciamos

| Segmento | Quién | Qué hace | Qué no hace (nuestro espacio) |
|---|---|---|---|
| Evaluación ambiental de diseño | Autodesk Forma, Infrared.city, Ladybug | Mide sol, viento, microclima, carbono de lo que el usuario dibuja | No genera; no ven agua, biodiversidad ni accesibilidad |
| Generadores de cabida | TestFit, Delve, Archistar, Giraffe, Finch3D | Miles de opciones por rentabilidad o norma | Optimizan m² y plata; el verde y la accesibilidad son residuo |
| Auditoría de veredas en Chile | **Project Sidewalk + Ciudad Fácil** (Santiago, Rancagua) | Etiquetas CC0, AccessScore con cobertura | Sin demografía, presupuesto ni diseño; cobertura de 27–35 % del área objetivo [AC] → **aliado y fuente, no rival** |
| Auditoría de edificios en Chile | **BAU Accesibilidad (AURA)**, Corporación Ciudad Accesible | Puntaje 0–100, gemelo 3D de barreras, expedientes DS 50, certificación AIS | Edificio a edificio, por consultoría; sin escala de barrio ni ambiente |
| Navegación inclusiva | Lazarillo, AccessMap | Rutas por perfil | No diagnostican ni proponen obras |
| Inventario y planes ADA (EE. UU.) | Cyvl, DeepWalk, Ecopia, Citylogix, Esri Sidewalk Management | Levantamiento con sensores e IA, presupuesto de capital | Marco ADA, sin normativa chilena ni ambiente |
| Índices territoriales | MBHT, SIEDU, ICVU, **IDS 2026-2035 de la CChC** | El IDS evaluó 30.022 tramos de acera, 40 % críticos, US$3.915 MM para recuperarlos [AC] | Miden calidad percibida; no dicen qué obra hacer ni a quién beneficia |
| Gemelos digitales municipales | Renca Ciudad, Sierra Gorda, Ñuñoa, Cerolabs UC | Visualización 3D | No generan ni optimizan |

**Diferenciación de la fusión, en una frase:** *Forma mide lo que dibujas; TestFit optimiza lo que rentas; Project Sidewalk
y BAU auditan lo que falla. NETEO genera en 3D la reforma que netea la huella y conecta a las personas que más sufren el
calor, con cada cifra con su fuente, y la compara con lo que habría hecho una regla simple.*

Encuadre con el jurado: citar el IDS de la propia CChC ("40 % de las aceras críticas, US$3.915 MM") y presentar NETEO como
**el que dice en qué orden gastarlos para que cada UF baje calor, retenga agua y conecte personas**. Proponer alianza con
Ciudad Fácil/Project Sidewalk como fuente observada, no competir.

---

## 6. Recomendación final (5 bullets para el coordinador)

1. **Fusionar en NETEO, no al revés:** accesibilidad = restricciones duras en `reparar()` (vereda libre ≥ 1,20 m, plazas
   ≥ 2,00 m, "no empeorar ningún tramo") + un séptimo eje "Acceso" (demanda del Censo 2024 con ruta continua, accesible y
   sombreada a CESFAM y paradero). Pitch: "reforma ambiental y accesible: el mismo peso baja el calor y acerca el CESFAM".
2. **Implementar el eje con paquetes de ruta (método de 11), nunca lineal:** precálculo de paquetes por zona, bitset en el
   sustituto, operador "completar o soltar paquete" y la solución greedy por paquetes como semilla de MAP-Elites. Son unas
   4–6 h de motor; si no hay tiempo, mejor solo las restricciones duras que un eje lineal engañoso.
3. **Escena C (Santiago centro) para el acceso observado; Cerro Navia en modo escenario.** Descargar Project Sidewalk
   Santiago (59 barreras etiquetadas a ≤ 300 m de la manzana C, 0 en Cerro Navia) y los precios SERVIU 3711/2025; en Cerro
   Navia mostrar el rango optimista–pesimista y la lista "auditar aquí".
4. **Adoptar tres piezas de UX de AccessChile:** tarjeta "NETEO ×N frente a la regla simple"; capa de cobertura rayada
   (sin evidencia no se califica); y accesibilidad de la propia app (resumen textual de cada vista, animación desactivada con
   `prefers-reduced-motion`, teclado en chips y tarjetas, colores revisados para daltonismo). Para un producto que dice
   "accesible", el tercero no es opcional.
5. **Confirmar hoy la hackathon y su rúbrica.** El 09 encontró la Hack CChC 2026 (postulación cierra el 6-dic 23:59, tracks
   de agentes, otra rúbrica). Si es la nuestra, encuadrar NETEO como **agente** de la constructora u oficina técnica (recibe
   el IFC, propone la reforma ambiental y accesible, no firma; el arquitecto acepta o corrige) y declarar el estado inicial
   antes del 15-dic. Si no lo es, seguir con 35/25/25/15 como está en `PLAN.md`.

---

### Anexo: comprobación hecha en esta sesión

- `curl https://sidewalk-santiago.cs.washington.edu/v3/api/labelClusters?filetype=geojson` (2026-12-05): HTTP 200, 419.767 B,
  749 clusters. Conteos por radio desde `origen_utm` de `data/neteo/escena_base_13101021005024.json` (EPSG:32719 →
  −70,6500, −33,4423): 300 m = 59; 600 m = 225; 1 km = 545. Distancia mínima a `pilotos/cerro-navia.geojson`: 7,6 km.
  Etiquetas más frecuentes en Santiago: utility panel 92, missing tactile warning 78, not level with street 67, narrow 62,
  bumpy 61. El archivo descargado quedó solo en el scratchpad temporal y se borró; no se copió a `data/`.
- No verifiqué yo: precios SERVIU, umbrales OGUC 2.2.8, cifras de Rancagua, BIDAT, rúbrica de la Hack CChC 2026. Vienen de los
  informes 01, 09, 10 y 11 de AccessChile y deben confirmarse en su fuente antes de decirlos en el pitch.
