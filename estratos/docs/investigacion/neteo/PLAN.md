# NETEO · Plan de construcción (MVP de hackathon)

v1.2 · 22:28 · cierre definitivo. Reestructurado según la definición final del equipo: **tres modos con un solo motor de
objetivos y restricciones** (DISENO §2b manda) y las decisiones de Jean para la ola 0 (Cerro Navia; rúbrica de Infra Futuro; web-ifc
por CDN aprobado; Higgsfield no). Accesibilidad: 12 informes de AccessChile y análisis C; A y B los integra el coordinador.
Producto y razones: `DISENO.md` (v4). Este documento es para lanzar agentes de construcción directamente.

## 0. Cómo priorizamos (rúbrica de Infra Futuro, confirmada por Jean: Impacto 35 % · Creatividad 25 % · Funcionalidad 25 % · Técnica 15 %)

| Criterio | Qué lo gana en NETEO | Consecuencia en el plan |
|---|---|---|
| **Impacto 35 %** | Un lugar real que sufre (calor, poco verde, pobreza, personas con discapacidad y mayores contadas por manzana del Censo 2024) y una cifra de quién se beneficia: "N personas con dificultad para caminar ganan una ruta con sombra y accesible al CESFAM". Y un usuario que paga: la constructora con su IFC. | P0: escena piloto de barrio vulnerable con línea base [dato] y beneficiarios; ficha "manzana neta" con quién paga y quién aprueba. |
| **Creatividad 25 %** | La ciudad que se transforma sola alrededor del observador (antes y después en «Mirar desde aquí»), el catálogo de propuestas distintas (MAP-Elites) en vez de un óptimo, y la Asamblea de vecinos sintéticos. | P0: animación en el mapa + antes/después en la inmersión. P1: Asamblea antes/después. |
| **Funcionalidad 25 %** | Que corra en vivo, de punta a punta, sin red: frase → restricciones → 20.000 propuestas en ~3 s → tres finalistas → animación → caminar. | P0: el motor en un Web Worker dentro del visor, modo demo con escenas precalculadas como respaldo. |
| **Técnica 15 %** | MAP-Elites con reparación, Monte Carlo, IFC con web-ifc, horizonte solar reutilizado. | Ya está casi todo en el prototipo: no invertir más horas aquí que las necesarias. |

Regla de corte: si falta tiempo, se cortan P2 y luego P1 **desde el final de cada lista**; nunca se corta un P0. Ninguna cifra
que no salga de `data/` o del motor se dice en voz alta (regla de `guion_demo.md`).

## 1. Decisiones que fija este plan

1. **Tres modos, un motor, una escena de demo por modo** (DISENO §2b). El motor y el esquema `neteo-restricciones/0.2` son
   los mismos; cada modo solo cambia `mutable`, lo fijo y las restricciones por defecto.

   | Modo | Escena P0 | Encargo de la demo | Objetivos | Datos |
   |---|---|---|---|---|
   | **1 · Reestructurar** | **Cerro Navia** (decisión de Jean): 2 a 6 manzanas alrededor de 13103081003045 | "Solo fachadas y techos, sin tocar calles, con el **mismo presupuesto que repavimentar** las veredas igual que antes" (referencia X = m² de vereda × 1,0089 UF/m², acera SERVIU Valparaíso 2025) | calor, acceso (y el resto visibles) | `data/neteo/pilotos/cerro-navia.geojson` (827 edificios, 55 manzanas del Censo, PRC) |
   | **2 · Optimizar** | Un IFC de muestra convertido de antemano (`ingesta_ejemplo_ifc.json` o el IFC2X3 de Revit) **ubicado en un predio de Cerro Navia** con zona residencial; respaldo: un edificio dibujado en el mapa | "m² útiles ≥ los del proyecto, presupuesto adicional ≤ N UF, normativa y accesibilidad" | carbono neto 30 años, calor | `scripts/neteo/ingesta/ifc_a_escena.mjs` |
   | **3 · Armar** | Un sitio eriazo con **zona que permita vivienda**, elegido de `data/neteo/pilotos/raw/eriazos_candidatos.parquet`. El eriazo de Pudahuel ya extraído está en zonas AVUP, L y M del PRC, que **prohíben residencial**: si no aparece otro a tiempo, se usa Pudahuel con un programa permitido (parque + equipamiento deportivo) y se muestra el aviso de la norma como momento de la demo | "20 casas de 2 pisos y 60 m² con patio, y un parque de 2.000 m²" (N se ajusta al área del sitio) | calor, agua, biodiversidad | `data/neteo/pilotos/eriazo-pudahuel.geojson` y candidatos |

   El antes/después de las tres se recorre en «Mirar desde aquí». La manzana de **Santiago centro** (13101021005024, ya corrida)
   queda como escena secundaria (P1): acceso **observado** con Project Sidewalk y el caso "solo fachadas no netea".
2. **NETEO es un módulo** (`visor/src/sim/neteo/`), respetando `REGLAS_MODULOS.md`: no edita el núcleo ni otros módulos; lo que
   necesite del núcleo va a `visor/src/sim/neteo/PEDIDOS.md`. Three.js y web-ifc se cargan por CDN con `import()` diferido, igual
   que hace hoy `inmersion/motor.ts` con Three (`THREE_URL`); **web-ifc por CDN está aprobado por Jean**, con versión fija
   (`web-ifc@0.0.81`) y carga diferida **solo en el modo 2**.
3. **Antes = variante A, después = variante B** del selector global (`Escenario.variante`). El núcleo solo cambia la etiqueta
   (pedido, no bloqueante).
4. **El recorrido es la inmersión existente.** NETEO implementa `entrar(ctx, sel)` con `entrarInmersion({ construir })` y arma su
   propio cielo de día y su luz en `construir`; no necesita tocar `src/inmersion/`. La transición de entrada y el rendimiento de
   las estrellas son del agente de inmersión (en curso); NETEO consume lo que entregue.
5. **Higgsfield no** (decisión de Jean): la vegetación y las piezas son procedurales.
6. **Accesibilidad universal fusionada** como restricción dura y como eje del puntaje: "reforma ambiental y accesible" (sección 4).

## 2. Extensión propuesta del contrato (`visor/src/sim/contrato.ts`)

Compatible hacia atrás: solo campos opcionales. La aplica el núcleo (pedido en `PEDIDOS.md`); mientras tanto NETEO los lee con
`(sel as any).neteo` sin romper el typecheck.

```ts
// En contrato.ts (extensión opcional)
export type ModoNeteo = 'reestructurar' | 'optimizar' | 'armar';
export interface SeleccionNeteo {
  modo: ModoNeteo;
  escenaUrl?: string;        // data('neteo/escenas/<id>/base.json'): escena neteo-escena/0.1 precalculada o convertida desde IFC
  ifcGuid?: string[];        // elementos IFC seleccionados (modo 'optimizar')
  restricciones?: unknown;   // neteo-restricciones/0.2 (DISENO §2b); el tipo vive en sim/neteo/motor/tipos.ts
}
export interface Seleccion { /* … lo actual … */ neteo?: SeleccionNeteo }
export interface Escenario { /* … lo actual … */ etiquetasAB?: [string, string] }   // ['Antes', 'Después'] cuando NETEO es protagonista
```

NETEO devuelve `Lectura[]` en estratos existentes (sin estrato nuevo): `ciudad` (carbono, accesibilidad de la ruta, costo),
`aire` (UTCI en vereda, ΔLST), `agua` (escorrentía evitada en invierno, riego en verano), `suelo` (BAF, hábitats, especies
nativas), `gente` (beneficiarios del Censo). Cada una con `confianza` y `fuente` = id de `coeficientes.json`.

## 3. Tareas

Notación: **Agente** = a quién lanzar; **Archivos** = dónde escribe (solo ahí); **Depende de**; **Aceptación** = criterio medible.

### 3.1 P0 (sin esto no hay demo)

| Id | Tarea | Agente | Archivos | Depende de | Aceptación |
|---|---|---|---|---|---|
| **M1** | Portar el motor al visor: `motor.ts` y `restricciones.ts` del prototipo a un Web Worker con la API de mensajes de `arquitectura_sistema.md` §7 (`cargar`, `optimizar`, `avance` cada 250 ms, `finalistas`, `escena`, `cancelar`), **con el esquema `neteo-restricciones/0.2`**: `modo` y `mutable`; restricciones de rango, de igualdad con tolerancia y relativas a una referencia (se evalúa primero la referencia con el mismo evaluador); objetivos múltiples con `dir` y `peso`; Pareto sobre los objetivos elegidos (máx. 4). El parser de frases entiende "solo fachadas y techos", "mismo presupuesto que …", "m² mínimo …", "N casas de …". | A · motor | `visor/src/sim/neteo/motor/{motor.ts,restricciones.ts,worker.ts,tipos.ts}` | — | `npm run typecheck` limpio; en el navegador, manzana de Santiago centro (prototipo) con "no cambiar calles, presupuesto 30.000 UF, agua < 800 m3": ≥ 20.000 evaluaciones en ≤ 4 s, el hilo principal no se congela (> 50 fps en el mapa mientras corre), y las métricas coinciden con `escena_resultado_A.json` ± 1 % con la misma semilla; pruebas del esquema: con "mismo presupuesto que X" el CAPEX de todas las finalistas queda en X ± 2 % o la propuesta se descarta con aviso; cambiar `dir` de un objetivo invierte su orden en el ranking. |
| **M2** | Correcciones científicas del evaluador (DISENO §9.2): (a) leer `data/neteo/coeficientes.json` por `id` en vez de `coeficientes_prototipo.json`; (b) **factor de sombra por techo** con el horizonte de `cielo-comun/calc.ts` (importar, no copiar); (c) carbono a 30 años con factor de red decreciente `fe_sen_2024` → `fe_sen_2050`; (d) agua en dos indicadores (escorrentía evitada de invierno y riego de verano), que solo se netean si hay `agua_cosecha_lluvia` con volumen; (e) UTCI en vereda (`dutci_sombra_arbol`) y fracción de vereda en sombra a las 15:00 del 21-ene; (f) BAF y regla 10-20-30; (g) cifras a 2 significativas con p10–p90 (Monte Carlo de `evaluador_diseno.md`, N = 200) para las finalistas. | A · motor | `visor/src/sim/neteo/motor/{evaluador.ts,sombra.ts}` | M1 | Prueba de unidad (script Node en `scripts/neteo/pruebas/`): techo rodeado por una torre al norte recibe factor < 0,6; el CO₂ a 30 años con red decreciente es < 0,5 × el de red fija; ninguna métrica se muestra sin p10–p90 y `confianza`; caso B sigue diciendo "solo fachadas no netea". |
| **M3** | Reglas de **accesibilidad universal** como restricción dura en `reparar()` y `materializar()` (sección 4): ancho libre de vereda, superficie firme en la ruta accesible, alcorques a nivel, rebajes en cruces, y la métrica de beneficiarios. | A · motor (con insumos de AX1) | `visor/src/sim/neteo/motor/accesibilidad.ts` | M1, AX1 | Ningún árbol, jardinera o jardín de lluvia materializado deja una vereda con menos del ancho libre mínimo; ningún tramo de ruta accesible queda con adocésped; prueba con una vereda de 1,8 m: el árbol se pone en la calzada (bandejón o "oreja") o no se pone, y el panel dice por qué. |
| **M5** | **Programa (modo 3)**: reglas tipo CGA que disponen las piezas del `programa` en el sitio (casa: hilera, pareada o aislada con patio; parque: ranura de suelo contigua y accesible desde la calle; edificio de equipamiento: volumen dentro de la norma), con la cantidad como restricción de igualdad; el genoma decide disposición, orientación y tipología, y luego se visten con las tipologías de siempre. La regla `normativa` rechaza usos prohibidos por la zona del PRC y lo dice. Modo 2 reusa esto para el volumen (`m²` ≥ referencia). | A · motor (segundo hilo; o un agente A2 si hay capacidad) | `visor/src/sim/neteo/motor/programa.ts` | M1 | En el eriazo elegido, "20 casas de 2 pisos y 60 m² y un parque de 2.000 m²": 20 casas exactas, parque ≥ 2.000 m², sin choques ni piezas fuera del sitio, en ≤ 5 s; en Pudahuel (zonas AVUP/L/M) el motor rechaza las casas con el mensaje de la norma. |
| **D1** | Una escena por modo (§1): modo 1, extraer `neteo-escena/0.1` de Cerro Navia (2 a 6 manzanas) y calcular la referencia X "repavimentar igual"; modo 2, convertir el IFC de muestra y ubicarlo en un predio residencial de Cerro Navia; modo 3, elegir de `eriazos_candidatos.parquet` un eriazo con zona que permita vivienda (si no hay, Pudahuel con programa permitido); agregar a cada escena la **línea base** [dato]: LST Landsat de verano, NDVI, verde por habitante, Censo 2024 por manzana (personas, 65+, `n_dificultad_mover`, `n_dificultad_ver`, `n_discapacidad`), veredas con ancho (OSM `sidewalk:width`/`width` si existe, si no supuesto por clase de calle, marcado `estimado`), CESFAM, colegios y paraderos cercanos. Precalcular el resultado de cada escena con el motor para el modo demo. | B · datos | `scripts/neteo/escenas/`, `data/neteo/escenas/{m1-cerro-navia,m2-ifc,m3-eriazo}/{base.json,restricciones.json,resultado.json,linea_base.json}` (y `stgo-centro` como secundaria) | M1 (solo para precalcular) | Las 3 escenas (una por modo) cargan en el visor con su `restricciones.json` de la demo; cada número de `linea_base.json` trae `fuente` y `confianza`; `resultado.json` reproducible con `node scripts/neteo/escenas/precalcular.mjs <id>` en < 10 s. |
| **V1** | Módulo NETEO en el visor: `index.ts` (`ModuloSim`: `id: 'neteo'`, estratos, `ciencia`, `leer`, `panel`, `entrar`), **selector de modo** (Reestructurar / Optimizar / Armar) que fija `mutable` y las restricciones por defecto; **catálogo de objetivos** seleccionables (DISENO §2b) con dirección y peso, y al lado de `captura_co2` y `produccion_o2` su magnitud frente a `evitar_cemento` (rótulo fijo, sin excepción); panel en 3 estados (Encargo con frase + chips editables, incluido el programa en modo 3; Alternativas con 3 tarjetas y mini-Pareto; Detalle con la ficha "manzana neta": base / propuesta / Δ con p10–p90 y confianza, quién paga —se paga sola, incentivo, fondo público— y quién aprueba). Escenas demo por modo. | C · visor | `visor/src/sim/neteo/{index.ts,panel.ts,ficha.ts,estilos.css}` | M1 | En cada uno de los 3 modos con su escena: escribir la frase, NETEAR, y aparecen las 3 tarjetas en ≤ 5 s desde el clic, con el mapa de élites llenándose en vivo; la ficha no muestra ninguna cifra sin fuente; elegir "maximizar O₂" muestra el comparador con evitar cemento; captura `visor/capturas/sim-neteo-panel.png`. |
| **V2** | Capa 3D del resultado y animación de reconstrucción en el mapa: capa `custom` de MapLibre con Three.js compartiendo el contexto WebGL; `InstancedMesh` para PV, jardineras/fachadas, árboles (2–3 modelos low-poly por estrato) y suelos; las 5 fases de `animacion.fases` (16 s, saltable con Espacio) con un uniforme `uT`; antes/después ligado a `Escenario.variante`. | D · 3D | `visor/src/sim/neteo/{capa3d.ts,vegetacion.ts,fachadas.ts,shaders.ts}` | M1 (formato de escena) | Escena del modo 1 animada completa a ≥ 40 fps con la cámara quieta y ≥ 30 fps moviéndola (GPU real, `visor/scripts/medir_fps.mjs`); 0 renders/s en reposo; ≤ 120 draw calls; vídeo o capturas por fase en `visor/capturas/sim-neteo-anim-*.png`. |
| **V3** | **Antes y después en «Mirar desde aquí»**: `entrar()` con `entrarInmersion({ construir })`; en `construir`, cielo de día de verano y sol (posición de `geo.sunPosition`), sombras, los mismos instanced de V2 en coordenadas `e.pj`; interruptor ANTES/DESPUÉS con la onda desde el observador (≈ 4 s) y "mantener B para ver el antes"; cifras abajo: UTCI en esta vereda, % de verde visible (GVI), y rótulo de accesibilidad ("ruta accesible: sí/no"); recorrido guionado de 20 s por un riel. | E · inmersión NETEO | `visor/src/sim/neteo/inmersion.ts` | V2, agente de inmersión (transición) | Desde la escena del modo 1: clic → primera persona en ≤ 4 s; alternar ANTES/DESPUÉS a ≥ 50 fps; las cifras de abajo vienen del motor (M2) con su confianza; capturas antes y después desde el mismo punto `visor/capturas/sim-neteo-inm-{antes,despues}.png`. |
| **G1** | Guion, pitch y ensayo: ajustar `guion_demo.md` a los 3 modos (Renca → Cerro Navia en todo el guion; modo 1 Cerro Navia, modo 2 IFC, modo 3 eriazo con programa) y a la accesibilidad, cronometrar 3:00, preparar plan B (vídeo de la inmersión). | F · guion (o el coordinador) | `investigacion/neteo/guion_demo.md` | V1–V3 | Dos ensayos completos ≤ 3:00 sin red; cada cifra dicha aparece en pantalla con fuente. |

### 3.2 P1 (sube la nota; se hace si los P0 están verdes)

| Id | Tarea | Agente | Archivos | Depende de | Aceptación |
|---|---|---|---|---|---|
| **I1** | IFC en vivo: arrastrar `.ifc` al visor → `web-ifc@0.0.81` por CDN en un Worker → escena; detección de "Boston de Revit" y georreferencia ausente; colocar con clic, manija de rotación (1°) e imán a la calle; validación con semáforo (choque con vecinos, altura del PRC desde `normativa`, sombra a vecinos). | G · IFC | `visor/src/sim/neteo/ifc/{cargar.ts,ubicar.ts,validar.ts}` (reusa `scripts/neteo/ingesta/_comun.mjs`) | V1 (web-ifc por CDN ya aprobado; versión fija y carga diferida solo en modo 2) | Los dos IFC de prueba (IFC2X3 de Revit e IFC4) cargan en < 2 s, quedan ubicados en el predio de Cerro Navia y se netean; cada intervención guarda el GUID del elemento. |
| **AX1** | Capa de accesibilidad para el motor y la ficha: descargar Project Sidewalk Santiago (`sidewalk-santiago.cs.washington.edu/v3/api/labelClusters?filetype=geojson`, quitar el campo `users`) a `data/neteo/accesibilidad/project_sidewalk.geojson`; grafo peatonal OSM y paquetes de ruta precalculados por escena (`paquetes_<escena>.json`);  reglas verificadas (DS 50 / OGUC) en JSON; costos unitarios (rebaje con baldosa táctil ~CLP 349.000, acera ~CLP 38.993/m², SERVIU Valparaíso 2025); etiquetas de Project Sidewalk de Santiago si cubren la escena; nuevas tipologías `calle_rebaje_accesible`, `calle_ensanche_vereda`, `calle_cruce_elevado`, `calle_banca_sombra` en `data/neteo/accesibilidad/intervenciones_accesibles.json` con el mismo esquema que `intervenciones.json` (que es de otro agente y no se edita); el motor carga ambos. | H · accesibilidad | `data/neteo/accesibilidad/{reglas.json,costos.json,intervenciones_accesibles.json}`, `scripts/neteo/accesibilidad/` | informes A/B/C de `investigacion/accesschile/` | Cada regla con artículo y texto citado; cada costo con fuente; el motor (M3) las lee por id. |
| **W1** | Asamblea antes y después: correr What If con los mismos agentes ante la escena del modo 1 (Cerro Navia) sin y con la propuesta (texto armado con las métricas del motor), y grabar la corrida para el modo sin red. | I · asamblea | `data/sim/asamblea/web/grabaciones/neteo_*.json` (y un adaptador en `visor/src/sim/neteo/asamblea.ts` que llama a la API pública del módulo asamblea, sin editarlo) | M2, D1 | Grabación reproducible; panel con % a favor antes y después con IC 95 % y 3 frases rotuladas "generada por el modelo". |
| **L1** | Claude como traductor y explicador por un backend pequeño (`POST /neteo/restricciones` con tool use y esquema; `POST /neteo/explicar` que solo cita métricas presentes); el parser de reglas sigue siendo el respaldo y gana la restricción más estricta. | J · backend | `scripts/neteo/backend/` | M1 | Con la red apagada todo funciona con el parser; con red, la explicación no contiene ninguna cifra que no esté en las métricas (validador automático). |
| **V4** | "Por qué está aquí": clic en un árbol, fachada o techo (mapa e inmersión) abre la tarjeta con la regla que lo puso, la especie y su ficha, y las métricas que aporta. | C · visor | `visor/src/sim/neteo/porque.ts` | V2, V3 | 100 % de los objetos materializados tienen tarjeta; ninguna dice algo que la regla no diga. |
| **M4** | Eje "Acceso" con paquetes de ruta en el sustituto (bitset, AND, operador completar-o-soltar, semilla greedy, descriptor "presupuesto en calle"), según §4. | A · motor | `visor/src/sim/neteo/motor/acceso.ts` | M3, AX1 | En Santiago centro (acceso observado), con el mismo presupuesto, la propuesta conecta ≥ 2× la demanda que la regla simple "lo más barato primero" (o lo que dé, dicho tal cual); ninguna finalista tiene un paquete a medias. |
| **V6** | Tres piezas de UX de AccessChile: tarjeta "NETEO ×N frente a la regla simple" (mismo presupuesto); capa de cobertura rayada (sin evidencia no se califica); accesibilidad de la propia app (resumen textual de cada vista, teclado en chips y tarjetas, `prefers-reduced-motion` apaga la animación, colores revisados para daltonismo). | C · visor | `visor/src/sim/neteo/{panel.ts,cobertura.ts}` | V1, M4 (para ×N) | Recorrido completo del panel solo con teclado; con `prefers-reduced-motion` no hay animación; contraste AA en la ficha. |
| **V5** | Escena con **cambio de volumen** (DISENO §9.3): en el modo 2, la tipología `edificio_terrazas_cielo` o `edificio_podio_escalonado` aplicada al IFC, con superficie vendible ± 0 %. | A · motor + D · 3D | `motor/volumen.ts`, `capa3d.ts` | M1, V2, I1 | La variante con terrazas se ve distinta del IFC original y conserva la superficie (± 2 %). |

### 3.3 P2 (si sobra tiempo)

| Id | Tarea | Archivos | Aceptación |
|---|---|---|---|
| X1 | Exportar la propuesta: GeoJSON por capa y CSV de cambios por GUID de IFC (BCF si alcanza). | `visor/src/sim/neteo/exportar.ts` | El CSV se abre en una planilla con una fila por elemento cambiado. |
| X2 | Modo 3 con piezas de mayor escala: bloque con patio ventilado y torre con terrazas en cascada (además de las casas de M5). | `motor/programa.ts` | En el eriazo, 3 edificios que cumplen altura y constructibilidad. |
| X3 | Noche en la inmersión: luminarias 2.700 K apantalladas y conteo de estrellas antes/después con el modelo de Cielo Común. | `inmersion.ts` | La cifra sale del módulo `cielo-comun`, no se inventa. |
| X4 | Modelos "héroe" (quillay, peumo, palma chilena, jardinera, pérgola) **procedurales** (Jean descartó Higgsfield por ahora), solo LOD0 a < 30 m. | `visor/src/sim/neteo/heroes.ts` | Se reconoce la especie por silueta en una captura a 10 m. |
| X5 | Ranking SEREMI: déficit por manzana en una comuna (LST, copa, verde/hab, beneficiarios) y mejora por UF. | `scripts/neteo/ranking/` | Mapa de la comuna coloreado por prioridad, con fuente por capa. |


## 4. Accesibilidad universal dentro de NETEO: "reforma ambiental y accesible"

**Por qué fusionarla.** (1) Es la misma calle: el árbol, la jardinera, el jardín de lluvia y el pavimento permeable se ponen
en la vereda, y mal puestos la vuelven inaccesible (alcorque en el medio, raíces que levantan baldosas, adocésped donde rueda
una silla, rejillas anchas, ramas bajo 2,10 m). (2) Son los mismos barrios: la prevalencia de discapacidad por comuna
correlaciona con la pobreza (Spearman 0,68, AccessChile 02) y el calor de superficie también se concentra en las comunas pobres
(`guion_demo.md`). (3) **Nadie la revisa hoy**: desde la Ley 21.718 la accesibilidad no es requisito del permiso de edificación ni
de la recepción definitiva (dictámenes de Contraloría E10529N25 y D418N26, AccessChile 01 y 07). Una herramienta que la
garantiza por diseño, antes del permiso, le sirve a la DOM y a la constructora. (4) Sube el **Impacto (35 %)**: deja de ser
"verde" y pasa a ser "quién puede llegar a pie, con sombra, al CESFAM".

**Como restricción dura** (en `reparar()` y `materializar()`, tarea M3; umbrales del art. 2.2.8 OGUC según el texto vigente
modificado por el DS 30/2023, informe 01 y análisis C de AccessChile; el texto del DS 50 de Croma es de 2016 y no se usa para
los anchos):

| Regla | Umbral | Qué hace el generador |
|---|---|---|
| Ruta accesible en vereda | ≥ 1,20 m libres (OGUC 2.2.8 vigente, DS 30/2023) | Árbol, alcorque, jardinera, banca, bolardo o jardín de lluvia en la vereda solo si quedan ≥ 1,20 m libres; si no, va en la calzada (oreja, bandejón) o no va. |
| Circulación en plazas y parques | ≥ 2,00 m (DS 30/2023) | El bosque de bolsillo o la pradera no cortan la circulación interior. |
| Altura libre | ≥ 2,10 m (fijada en 4.1.7 para rutas interiores; aplicada por analogía, **a confirmar**) | Ramas, pérgolas, brise-soleil y jardineras sobre la vereda, desde 2,10 m. |
| No empeorar | Ningún tramo hoy transitable queda bloqueado | Regla determinista en `reparar()`: permite decir en el pitch "ninguna propuesta empeora la accesibilidad". |
| Superficie de la ruta | Firme, estable y antideslizante (pavimento "estable, homogéneo", AccessChile 03, M03) | En la franja accesible, pavimento permeable solo de tipo continuo o adoquín drenante a junta cerrada; adocésped y maicillo suelto, fuera de la ruta. |
| Alcorques y rejillas | Alcorque a nivel; rejillas con aberturas ≤ 1,5 cm | Todo árbol en vereda lleva alcorque a nivel con suelo estructural (`calle_suelo_estructural`), que además evita que las raíces levanten la baldosa. |
| Rebajes en cruces | Largo ≤ 1,5 m, pendiente ≤ 12 %, transversal ≤ 2 %, encuentro 0 cm; podotáctil de alerta de 0,4 a 0,8 m | Si la propuesta toca una esquina, la esquina queda con rebaje en ambos extremos (tipología `calle_rebaje_accesible`, 9,0355 UF por dispositivo con baldosa táctil, SERVIU Valparaíso 2025). |
| Descanso | Escaños de 0,45 m con espacio lateral de 0,90 × 1,20 m | Bancas bajo sombra en la ruta a servicios (tipología `calle_banca_sombra`). |
| Medianas | ≥ 1,20 m para detener una silla o un coche | Un bandejón Miyawaki en una mediana de cruce deja el paso de 1,20 m. |

**Como séptimo eje, "Acceso"** (junto a carbono, calor, aire, agua, biodiversidad y belleza; no un puntaje único):
- **Métrica:** demanda (por manzana: `n_dificultad_mover` + β · mayores de 60) con **ruta continua, accesible y sombreada** a
  CESFAM (800 m), paradero y plaza (400 m), umbrales de AccessChile 11 y SIEDU. 0 = línea base, 1 = toda la demanda con ruta.
- **Nunca lineal: paquetes de ruta.** Una ruta al CESFAM puede necesitar hasta 12 obras a la vez y media ruta no conecta a
  nadie (en Rancagua, "peor severidad primero" ganó 0). Método de AccessChile 11 dentro de nuestro motor: precálculo por zona
  del grafo peatonal OSM + barreras → paquetes por par origen–destino; en el sustituto cada paquete es un bitset y solo suma si
  está completo (AND); operador de reparación "completar o soltar paquete" (si compra ≥ 70 %, completa o devuelve); la solución
  greedy por paquetes entra como semilla de MAP-Elites; descriptor nuevo "fracción del presupuesto en calle". Si no alcanza el
  tiempo (son 4 a 6 h de motor), **solo restricciones duras**: es mejor que un eje lineal engañoso.
- **Sinergia, sin contar dos veces:** acera rota cambiada por pavimento permeable firme suma agua y acceso; árbol de calle suma
  calor y sombra en ruta; descanso con pérgola suma acceso y belleza. "El mismo peso baja el calor y acerca el CESFAM."
- **Personas que la ganan**: Censo 2024 por manzana (`data/social/censo/censo2024_manzanas_rm.parquet`: `n_dificultad_mover`,
  `n_dificultad_ver`, `n_discapacidad`, y mayores de 65) de las manzanas servidas por esos tramos. Agregado, nunca personas.
- **Costo de cerrar la brecha**: rebajes y metros de acera con los costos unitarios del SERVIU.

**Dónde hay dato observado:** Project Sidewalk Santiago (API CC0, sin clave) tiene 59 barreras etiquetadas a ≤ 300 m de la manzana de Santiago centro
(15 rebajes, 15 problemas de superficie, 11 obstáculos, 13 semáforos) y **ninguna** en Cerro Navia (la más cercana a 7,6 km).
Por eso el acceso **observado** se demuestra en Santiago centro (escena secundaria) y en Cerro Navia (modo 1) se muestra en **modo escenario** (rango optimista–pesimista y
lista "auditar aquí"), con la zona sin evidencia **rayada y sin calificar**.

**Honestidad (principio de AccessChile: "ausencia de dato no es ausencia de accesibilidad")**: NETEO **diseña** según la norma; no
**audita** lo existente. Los anchos de vereda salen de OSM donde existen (en comunas pobres la cobertura es baja: 2,4 % de los km
en Puente Alto, 5 % en La Pintana) y si no, de un supuesto por clase de calle marcado `estimado`; las pendientes de rebaje solo se
pueden medir en terreno. La ficha dice "la propuesta cumple la ruta accesible por diseño; el estado actual de esta vereda es
desconocido" cuando corresponde.

## 5. Orden de ejecución en paralelo

Contratos que se fijan **antes** de lanzar, para que nadie espere a nadie:
1. Escena `neteo-escena/0.1` (`arquitectura_sistema.md` §2) y mensajes del Worker (§7).
2. Métricas con la forma `Metrica` de `evaluador_diseno.md` (base, propuesta, delta como `{central, p10, p90}`, `confianza`, `fuentes`).
3. Constructor de instancias **compartido** entre el mapa y la inmersión: `visor/src/sim/neteo/vegetacion.ts` y `fachadas.ts`
   exportan `instancias(THREE, escena, aMundo: (x: number, y: number) => [number, number, number]) → { objetos, ponerT(t), ponerVariante(v) }`.
   Lo escribe D (V2); E (V3) lo consume. Hasta que exista, E usa cubos y conos de marcador.
4. Propiedad de archivos: cada agente escribe solo los suyos (tabla de la sección 3). `index.ts` es de C; los demás exportan
   funciones que C conecta.

| Ola | Cuándo | Agentes en paralelo | Sale |
|---|---|---|---|
| **0** | Hecha | — | Decidido por Jean: Cerro Navia para el modo 1; rúbrica de Infra Futuro (la Hack CChC 2026 es otro evento); web-ifc por CDN aprobado (versión fija, diferido, solo modo 2); Higgsfield no. Pendiente del coordinador: avisar al agente de inmersión que NETEO usará `entrarInmersion({ construir })` con cielo de día propio, y pasar al núcleo los pedidos (contrato §2, etiquetas Antes/Después). |
| **1** | 0:00 → 1:30 | **A** motor (M1 con el esquema 0.2 → M2; M5 programa en paralelo si hay un segundo agente de motor), **B** datos (D1, primero la escena del modo 1), **D** 3D (V2 sobre `escena_resultado_A.json`, que ya tiene el formato), **C** visor (V1 con el JSON precalculado; conecta el Worker cuando M1 esté), **H** accesibilidad (AX1 desde los informes 01, 03, 06 y 07 de AccessChile y los análisis A/B/C), **G** IFC (I1, aislado; empieza por cargar el JSON convertido) | Worker corriendo en el visor; una escena por modo; animación en el mapa; panel con tarjetas. **Hito 1:30:** "NETEAR" de punta a punta en el modo 1 (Cerro Navia) con animación. |
| **2** | 1:30 → 3:00 | **A** (M3 con las reglas de H, luego M4 si el hito 1:30 se cumplió), **E** inmersión NETEO (V3, con `instancias` de D), **D** (pulir vegetación y fps), **C** (ficha "manzana neta", V6 y V4), **G** (I1 ubicar y validar), **I** asamblea (W1, grabar antes/después del modo 1) | Antes/después en primera persona; accesibilidad en el motor; IFC ubicado. **Hito 3:00:** los 3 modos corren de punta a punta sin red y el guion completo se ensaya. |
| **3** | 3:00 → 4:00 | **A + D** (V5 volumen en P), **J** backend (L1, opcional), **F** guion (G1), captura de vídeo de respaldo | Ensayo 1 cronometrado; vídeo plan B. |
| **Congelar** | 4:00 | Solo arreglos de errores | Ensayo 2; nada nuevo entra después. |

Si la hackathon tiene más de 5 horas por delante, las olas se estiran y entran los P2 en orden (X1, X5, X3, X2; X4 solo con
aprobación de gasto). Si tiene menos de 3, se corta la ola 3 y de la 2 quedan V3, M3 y W1 (grabado).

## 6. Riesgos

| Riesgo | Prob. | Impacto | Mitigación |
|---|---|---|---|
| Las plantas se ven como bolitas verdes y el arquitecto del jurado lo descarta | Alta | Alto (Creatividad) | Presupuesto de D para vegetación: 2–3 siluetas por estrato con atlas de hojas, paleta estacional de `estetica.md`, crecimiento con rebote suave; revisión visual del coordinador al hito 1:30. X4 si hay aprobación. |
| Cifra principal inflada (PV sin sombra, red fija, agua mezclada) y un jurado técnico la desarma | Media | Alto | M2 es P0, con pruebas; regla de no decir cifras sin fuente; 2 cifras significativas y p10–p90. |
| Conflicto entre la capa custom de Three.js en el mapa y el canvas de la inmersión (dos renderers) | Media | Medio | V3 no reutiliza la capa del mapa: arma su escena en `construir` con el mismo `instancias()`. Al entrar, la capa del mapa se pausa (`pausarMapa` del núcleo). |
| El agente de inmersión cambia la API de `motor.ts` mientras E trabaja | Media | Medio | E solo usa `entrarInmersion`, `EscenaInmersion` y `entorno.ts`; cualquier cambio de firma se avisa por el coordinador. |
| web-ifc por CDN no carga su `.wasm` (rutas) o el IFC real pesa 50–200 MB | Media | Bajo (P1) | La demo usa el IFC convertido de antemano (`ifc_a_escena.mjs`); I1 es P1. |
| Alturas estimadas (98 % de Santiago) y anchos de vereda sin dato en comunas pobres | Alta | Medio | Se muestran con `estimado` y fuente; se elige una escena con calles medibles en la ortofoto si hay tiempo. |
| What If lento o sin red | Media | Bajo | Grabación (W1), rotulada como corrida previa. |
| GPU del proyector débil | Media | Alto | Medir fps en la máquina de la demo al hito 3:00; vídeo de respaldo de la inmersión. |
| Varios agentes en `visor/src/sim/neteo/` pisándose | Media | Medio | Propiedad de archivos por agente (sección 3); `index.ts` solo de C; cada uno con su vite en su puerto (REGLAS_MODULOS 5). |
| Eje "Acceso" implementado lineal (premia medias rutas que no conectan a nadie) | Media | Alto | Paquetes de ruta (M4) o nada: sin M4 solo van las restricciones duras. |
| Que parezca dos productos pegados (verde + accesibilidad) | Media | Medio | Contarlo como una sola idea: "calle vivible"; la misma obra suma en dos ejes y la ficha lo muestra en una fila. |
| Narrativa "frenar proyectos" | Baja | Alto | Se cuenta desde la constructora: "su proyecto, mejor, con cifras para el permiso y la certificación". |

## 7. Pitch de 30 segundos

«En Santiago el calor lo pagan los barrios más pobres, los mismos donde más gente vive con una discapacidad, y la respuesta
habitual, demoler y construir, parte con una deuda de carbono. NETEO hace lo contrario. Tomas tu manzana o el BIM de tu
proyecto, le dices qué no se toca y cuánta plata y agua hay, y en tres segundos prueba veinte mil rediseños con especies nativas,
energía solar y veredas accesibles. Te muestra cuánto carbono, calor y agua netea cada uno, con su fuente, y te deja caminar la
misma calle antes y después. Un plan que cabe en la norma, que la constructora puede pagar y que los vecinos pueden votar.
NETEO: la ciudad, con las cuentas claras.»
