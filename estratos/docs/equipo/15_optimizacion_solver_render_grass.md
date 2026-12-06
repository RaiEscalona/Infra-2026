# 15. Optimización del sector 2050: solver medido + render (culling, LOD, costo por cuadro)

Fecha: 6-dic-2026. Para Jean y su agente. Es la **tarea 15.1 del doc 14** (ya hecha, no hay que repetirla) más la revisión del render. Tiene tres partes:
- **A. Solver:** qué medimos con highs-js y qué cambiar en `visor/src/sim/sector2050/milp.ts`.
- **B. Render:** culling, LOD y qué corre en cada cuadro.
- **C. Acople:** cómo encajan las dos cosas en una sola línea de tiempo, desde que el usuario corta hasta que el 3D muestra el plan.

**Base:** `origin/main` en `12e05e9` (reglas, comunidad y salidas), que incluye `0296b8b` ("optimizador MILP (HiGHS en Worker), frente de planes…"). Las rutas son relativas a `estratos/visor/src/` salvo que se diga otra cosa.

**Reproducir la medición:** `investigacion/ideas_torneo/anexos/medicion_optimizador/` (scripts y los JSON de cada corrida). Desde esa carpeta se corre `npm i && node bench2.mjs L=400 zc=1`.

---

## 0. En un minuto

1. **highs-js sirve, pero no como está escrito hoy `milp.ts`.** Con el modelo tal cual el doc 14 (ruido con binarias por fachada, regla de 5.000 UTM como disyunción, metas fijadas antes del frente), en un corte del tamaño real (~1.700 candidatos):
   - **todas** las resoluciones topan el límite de tiempo;
   - el solver **ni siquiera mejora el punto de partida**;
   - el frente sale con planes repetidos.
2. **Con cuatro cambios de formulación**, el mismo corte da cada punto del frente en **0,5-0,8 s**, y el frente completo en **~15 s**. Entre 1.700 y 3.900 candidatos el tiempo casi no crece. La exactitud que importa se conserva: las cuentas de ruido y de la regla de 5.000 UTM se hacen exactas fuera del lazo interactivo.
3. **Los cambios, en orden de impacto:**
   - **A1. Ruido:** `z_f` continua en el lazo interactivo y binaria solo en la resolución final del plan elegido.
   - **A2. 5.000 UTM fuera del MILP:** tope por proyecto, y la evaluación ex ante (RS) como contrafactual.
   - **A3. Barrido ε de mayor a menor,** con arranque desde la solución anterior, sobre un modelo persistente.
   - **A4. Límites de tiempo por etapa** y mostrar el gap en la interfaz.
4. **El IIS funciona en highs-js** (`getIis`): devolvió la fila en conflicto en ~20 ms. El worker ya lo usa bien.
5. **El render ya tiene casi todo el culling y LOD gratis** (MapLibre y 3D Tiles). Lo que importa es que **cada plan del solver sea una escritura de atributos, no una malla nueva**, porque llegan planes cada ~0,6 s durante el barrido (parte B, T1-T3).
6. **Riesgo que sigue abierto:** ventanas de más de 4 años (varios tramos). Con 935 candidatos y 3 tramos, la mitad de los puntos del frente topan los 3 s. Para el pitch se usa la ventana de 4 años por defecto, que es un solo tramo.

---

# Parte A. Solver

## A.0 Cómo se midió

- **Solver:** highs-js **1.16.0** (WASM, MIT) en Node 26, con la **API persistente** (`createModel`, `passModel` en CSR, `changeColsCost`, `changeRowBounds`, `setSolution`, `getIis`), verificada en `node_modules/highs/types.d.ts`.
  - Es el mismo binario WASM que corre en un Web Worker. El tiempo en el navegador debería ser parecido (V8 en los dos), pero **no lo medimos en navegador**.
  - El worker de Jean fija **1.15.4** (`sim/sector2050/milp.worker.ts:4`). **Verificado también en 1.15.4:** tiene la misma API persistente. La secuencia recomendada en el corte de 1.727 candidatos tomó 17,9 s en total: 4 de 6 puntos del frente en 0,32-0,35 s, uno en 2 s y uno topado, y Wierzbicki topado (`resultados/v1154_L=400_zc=1.json`). Hay variación entre versiones, pero el mismo orden de magnitud: **no hace falta subir de versión**.
- **Instancia sintética con la forma del doc 14 §8 y geometría real de sombra:**
  - cuadrícula de calles cada 100 m, veredas a ±7 m, receptores cada 2 m;
  - sitios cada 10 m (70 % disponibles) con árbol, árbol de porte bajo o toldo;
  - 12 techos por manzana con FV, techo frío o FV + techo frío;
  - tramos de 100 m con zona 30 o zona 30 + asfalto;
  - LED cada 30 m, una plaza cada 4 manzanas y cables en el 30 % de los sitios;
  - sombras por proyección analítica (prismas con el método de slabs, copas elípticas), con los 51 pasos solares de 3 días y 3 bloques de años con crecimiento logístico de la copa;
  - grupos de cobertura comprimidos por (bloque, manzana, conjunto de candidatos);
  - presupuesto y mantención por comuna (2 comunas), precedencia cable → árbol, piso de equidad por manzana (φ = 0,3), metas elásticas (ruido, verde, DS 1, cubierta fresca) y ruido en energía con `z_f`.
  - Código: `gen.mjs` y `model.mjs`.
- **Tamaño, comparado con el corte real que midió P2** (`sim/sector2050/PEDIDOS.md`, 500 × 500 m en Santiago centro: **1.399 candidatos y 2.318 grupos**):

| Corte sintético | Candidatos | Grupos de cobertura | Columnas | Filas | Lectura |
|---|---|---|---|---|---|
| 300 × 300 m | 935 | 1.957 | 2.936 | 2.488 | |
| **400 × 400 m** | **1.727** | **3.676** | **5.467** | **4.692** | **≈ el corte real de 500 × 500 m (algo más grande)** |
| 500 × 500 m | 2.688 | 5.812 | 8.596 | 7.292 | por encima del tope de 2.000 candidatos (doc 13) |
| 600 × 600 m | 3.872 | 8.259 | 12.272 | 10.397 | prueba de estrés |

La compresión de pares (r, t) a grupos fue de **~23×** en el sintético y de **17×** en el corte real de P2. La física cuesta ~230 ms (medido por P2), así que el límite lo pone el MILP, como sospechábamos.

**Secuencia de cada corrida** (como el doc 14 §8.4):
1. Minimizar holguras.
2. Fijar las holguras en su mínimo + 5 %.
3. Tabla de pagos: max ADAPT y max MITIG.
4. 6-8 puntos del frente (AUGMECON, ε sobre MITIG).
5. Una navegación por punto de referencia (Wierzbicki).

Gap del 2 % y 3 s por resolución, salvo que se diga otra cosa.

## A.1 Qué traba al solver (corte de 1.727 candidatos)

| Variante | Etapa 1 (holguras) | Puntos del frente | Wierzbicki | Total | Archivo |
|---|---|---|---|---|---|
| **Como el doc 14 hoy:** `z_f` binaria y metas fijadas | 3 s, tope, gap 42 % | **8 de 8 topan los 3 s**, y todos devuelven el mismo plan inicial (gap 6,4 %) | tope, gap 131 % | 36,8 s sin frente útil | `e_L400.json` |
| Sin ruido | 2,1 s, óptimo | **0,37-0,58 s cada uno** | 3,1 s, tope, gap 4,5 % | 10,8 s | `f_cap=1_noise=0.json` |
| **`z_f` continua + barrido ε descendente** | 3,1 s, tope, gap 19 % | **0,66-0,71 s cada uno** | 3,3 s, tope | 14,7 s | `h_L=400_zc=1.json` |
| Sin fijar metas (sin etapa lexicográfica) | — | 0,37-0,48 s | 3,3 s | 8,8 s, pero **abandona las metas** (holgura 4 de 5) | `f_cap=0.json` |
| Metas como penalización (peso 1.000) en vez de fijarlas | 3 s, tope | **todos topan**, con gap de 20-48 % | tope | 24,4 s | `f_cap=0_pen=1000.json` |

**Con la regla de 5.000 UTM como disyunción `x⁰/x¹`** (`bench.mjs`, 5 s, sin ruido): sin la regla, los puntos del frente toman 0,43-0,49 s. Con ella, 2 de 3 puntos topan los 5 s con gap de **4.658 %**, y max MITIG también topa (`c_utm=0_noise=0.json` frente a `c_utm=1_noise=0.json`).

**Lectura:**
- Lo que traba al solver son **las binarias de ruido acopladas a la fila que fija las metas** y **la disyunción de 5.000 UTM con big-M**. No lo traba el tamaño, ni la sombra, ni el presupuesto por comuna, ni el piso de equidad.
- Fijar las metas sí hace falta: sin esa fila, el plan las abandona.
- Penalizar las metas en vez de fijarlas es peor.

## A.2 Escala (con A1-A4 aplicados: `z_f` continua, sin disyunción, ε descendente)

| Candidatos | Etapa 1 | max ADAPT | max MITIG | Cada punto del frente | Wierzbicki | Total (6 puntos) | Archivo |
|---|---|---|---|---|---|---|---|
| 1.727 | 3,1 s (tope) | 1,2 s | 3,0 s (tope) | **0,66-0,71 s** | 3,3 s (tope) | 14,7 s | `h_L=400_zc=1.json` |
| 2.688 | 3,1 s (tope; incumbente malo) | 0,7 s | 4,9 s (tope) | **0,59-0,66 s** | 1,2 s | 13,7 s | `h_L=500_zc=1.json` |
| 3.872 | 3,1 s (tope; incumbente malo) | 0,8 s | 6,6 s (tope) | **0,69-0,80 s** | 2,7 s | 17,7 s | `h_L=600_zc=1.json` |
| 935, **3 tramos** (H_ejec = 10) | 3,2 s (tope) | 3,1 s (tope) | 3,6 s (tope) | 3 de 6 topan (gap hasta 21 %); el resto 0,55-0,62 s | 4,6 s (tope, gap 42 %) | 25,4 s | `h_L=300_B=3_zc=1.json` |

**Tres advertencias honestas:**
- **La forma del frente sintético no dice nada.** En nuestra calibración, ADAPT casi no se transa contra MITIG, y varios puntos repiten el mismo plan. Eso es por los datos sintéticos, no por el solver. **La forma real del frente hay que mirarla con el primer corte real.** Los tiempos sí son válidos.
- **La etapa 1 es la resolución más dura.** Con 2.688 y 3.872 candidatos, a los 3 s devuelve incumbentes malos (holgura 2,9 cuando se puede llegar a ~1,2). Por eso necesita más tiempo (A4).
- **El límite de tiempo se pasa un poco:** max MITIG tardó 6,6 s con un límite de 3 s, en el corte de 3.872. Conviene contar con +2 s sobre el límite en el peor caso.

## A.3 Encontrar contra demostrar

En el corte chico (418 candidatos, `z_f` binaria; `probe.mjs`), **el mejor plan apareció a los 2 s**. Los otros 17 s se fueron en demostrar que era óptimo: el gap bajó de 6 % a 0,9 % con el mismo plan.

**Consecuencia:** usar límites cortos, quedarse con el incumbente y **mostrar el gap**. Esperar el óptimo demostrado no cambia el plan que se ve.

## A.4 HiGHS nativo (respaldo del doc 14 §8.7)

Etapa 1 con `z_f` binaria, con highspy 1.16.1 en Python (`nativo.py`), frente a WASM:
- **1.727 candidatos:**
  - con 3 s, el nativo llega a holgura 1,119 (gap 10,6 %) y WASM a 1,726 (gap 42 %);
  - con 30 s, el nativo **demuestra el óptimo a los 12,4 s** (1,0145).
- **2.688 candidatos:** el nativo da 1,612 a los 3 s, 1,225 a los 10 s y 0,921 a los 30 s, todavía con gap del 30 %.

El respaldo "precalcular en Python el frente del corte de la demo" es viable y da mejores planes. Sirve como red de seguridad del pitch, no como camino principal.

## A.5 IIS

Se fuerzan todas las plazas con presupuesto insuficiente:
- `run()` detecta la infactibilidad en 2-4 ms;
- `getIis()` responde en 17-33 ms;
- devuelve la fila `mant_0_0` (mantención de la comuna 0) y las 119 columnas involucradas (todos los JSON, campo `iis`).

**El IIS de highs-js existe y sirve** para la frase "estas decisiones formales no caben juntas por la mantención de la comuna X". Se cierra el pendiente "highs-js IIS" del doc 14 §17.

## A.6 Cambios a `milp.ts`, en orden

### A1. Ruido: `z_f` continua en el lazo interactivo y binaria al final (el cambio que más pesa)

**Hoy:** `z_f ∈ {0,1}` en todas las resoluciones (`milp.ts:8`, construcción en `milp.ts:349` y siguientes).

**Propuesta:**
- **En la etapa 1, la tabla de pagos, el frente y la navegación, `z_f ∈ [0,1]`.** La fila `Σ δ x ≥ (1 − T_f) z_f` queda igual. `z_f` pasa a medir el progreso de la fachada hacia la meta, y el indicador `Σ residentes·z_f` es una **cota superior** de los residentes que cumplen. En la interfaz del frente se rotula "hasta N residentes".
- **Conteo exacto siempre ex post:** con las `x` del plan se recalcula `E_f` de cada fachada (eso ya es la verificación del criterio 4 del doc 14) y se cuenta quién baja de Ld 65 / Ln 55. **Ojo:** hoy `leer()` cuenta `z > 0,5` (`milp.ts:460`). Con `z` continua eso ya no es exacto: hay que recalcular desde `E_f`.
- **Plan elegido** (cuando el usuario fija un punto): se re-resuelve en segundo plano con `z_f` binaria, partiendo del plan elegido (`setSolution`), con 10 s. Si mejora, el 3D se actualiza.
- **Contexto que lo hace barato:** P2 midió que con el proxy de ruido 494 de 564 fachadas superan Ld 65, y que la zona 30 (−2/−3 dB) rara vez lleva una fachada bajo la meta (`PEDIDOS.md`, P2 → P1, "ruido"). Hay pocas `z` que puedan pasar a 1, y la relajación casi no cambia el plan.

**Medido:** en el corte de 1.727 candidatos, el frente pasa de 8 de 8 puntos topados sin mejorar a 0,66-0,71 s por punto (tabla A.1).

### A2. 5.000 UTM fuera del MILP

**Hoy:** variantes `x⁰/x¹` por candidato y una binaria `e_p` con big-M para cada proyecto que puede cruzar el umbral (`milp.ts:6`, `:9`, `:202-236`).

**Propuesta:**
- **Plan por defecto, sin RS:** para cada proyecto `p ∈ conRS` (`milp.ts:202`) se agrega la fila dura `Σ_{k∈p} capex_k x_k ≤ U5000`. No hay variantes ni `e_p`.
- **Contrafactual con RS,** en segundo plano, una resolución por proyecto: se quita el tope de `p` y se aplica la demora `demora_RS_meses` (cambia el EAE) más el costo del estudio. Se reporta: "si el proyecto p pasa por evaluación ex ante, el plan gana Δ y se atrasa X meses".
- **Exactitud:** si `|conRS| ≤ 3`, se enumeran las 2^|conRS| combinaciones (hasta 8 resoluciones de ~0,7 s) y se elige la mejor. Así el resultado es exactamente el del modelo con disyunción, porque la disyunción solo elige "con o sin RS" por proyecto. Si son más de 3, se usa un proyecto a la vez, con aviso.

**Medido:** sin la disyunción, los puntos del frente toman 0,43-0,49 s; con ella, topan con gap de 4.658 % (A.1).

### A3. Modelo persistente y barrido ε de mayor a menor

**Hoy:** cada resolución arma un LP en texto y llama `h.solve(lp)` (`milp.worker.ts:31`). No se puede arrancar desde la solución anterior, y el barrido va de ε chico a ε grande (`milp.ts:543`).

**Propuesta:**
- **Un modelo persistente por (corte, parámetros)** en el Worker: `createModel(ModelData)` con la matriz en CSR (`Int32Array` y `Float64Array`), y entre resoluciones solo `changeColsCost`, `changeRowBounds` y `addRow` (para Wierzbicki). Armar y pasar el modelo tomó **31 ms** con 418 candidatos.
- **Bonus:** se elimina el lector de formato LP. El agente de Jean ya tuvo que esquivar dos trampas de ese lector: la notación exponencial que se confunde con nombres que empiezan con `e`, y la variable repetida en una fila que no se suma (`milp.ts`, funciones `fmt` y `expr`). Con arreglos CSR ninguna de las dos existe.
- **Barrido de ε de mayor a menor,** empezando desde la solución de max MITIG: la solución del punto anterior **sigue siendo factible** cuando ε baja, así que cada punto parte con un incumbente.
  - En el barrido ascendente, en el corte de 1.727 candidatos, un punto llegó al límite **sin ninguna solución** y `getSolution()` lanzó un error.
  - Ese caso también hay que manejarlo: estado `timeLimit` sin incumbente ⇒ se salta el punto y se dice.
- **Wierzbicki** arranca desde el punto del frente más cercano a la referencia.

### A4. Límites por etapa y gap a la vista

**Hoy:** gap del 1 %, 10 s por resolución y `n_frente` = 12 (`milp.ts:48`, `OPC` en `milp.ts:483`). En el peor caso son 15 resoluciones × 10 s = 150 s por frente, y A.1 muestra que en el tamaño real ese es el caso típico.

**Propuesta:**

| Etapa | Límite | Gap | Por qué |
|---|---|---|---|
| 1. Holguras | **10 s**, una vez por (corte, parámetros) | 2 % | Es la más dura (A.2). El tope se fija en el **mejor incumbente + 5 %**, no en un óptimo demostrado. Se muestra la cota: "ningún plan cumple las metas mejor que X" (`mip_dual_bound`). |
| 2. Pagos (max ADAPT, max MITIG) | 5 s cada una | 2 % | Se puede omitir el paso lexicográfico (`lexa`/`lexm`, `milp.ts:528-531`): el nadir aproximado basta para escalar y ahorra dos resoluciones duras. |
| 3. Frente | 3 s por punto, **6-8 puntos** | 2 % | Medido: 0,6-0,8 s por punto. Los puntos aparecen uno a uno. |
| 4. Navegación (slider) | 3 s | 2 % | Medido: 1,2-3,3 s. Se calcula al soltar el slider. |
| Plan elegido con `z_f` binaria | 10 s, en segundo plano | 1 % | A1 |

**En la interfaz:** todo resultado con tope muestra "a lo más X % del óptimo". Es honesto y protege ante el jurado.

### A5. Ventanas de más de 4 años: tope de candidatos más bajo

Con 3 tramos (H_ejec = 10) y solo 935 candidatos, la mitad de los puntos del frente topa (A.2): las columnas `k@b` triplican el problema.
- **Para el pitch:** se usa la ventana de 4 años por defecto (un tramo), que es lo medido como rápido.
- **Si H_ejec > 4:** se baja el tope del corte a ~1.000 candidatos o se sube el gap al 5 %, con aviso.
- **Horizonte rodante** (resolver un tramo a la vez): es una opción, pero **no está medido**.

### A6. Lo que no cambia

- La sombra por cobertura exacta.
- El presupuesto y la mantención por comuna.
- La precedencia.
- El piso de equidad.
- Las metas elásticas resueltas antes del frente.
- El IIS.

Nada de eso traba al solver.

### A7. Segundo plano: frecuencia de selección, curva valor-presupuesto, Monte Carlo

Son estimaciones a partir de los tiempos medidos de un punto del frente (~0,7 s):
- **Frecuencia de selección** (30 re-resoluciones con coeficientes sorteados): ~20 s.
- **Curva valor-presupuesto:** hoy re-ejecuta `holgurasMin` y `navegar` por cada factor (`milp.ts:580` y siguientes), lo que da 6 × (10 s + 3 s) ≈ 80 s en el peor caso. **Propuesta:** limitar la etapa 1 de la curva a 3 s y partir del plan del factor anterior.
- **Monte Carlo del plan fijo:** es solo álgebra lineal y no usa el solver.

Las tres van en cola, después del frente, y se cancelan si el usuario cambia el corte o los parámetros (C.3).

---

# Parte B. Render: culling, LOD y costo por cuadro

Origen: investigación del render sobre `origin/main` `12e05e9` (también en `16_culling_lod.md`, que es la misma parte suelta). Dentro de esta parte, un "§N" sin letra se refiere a sus propias secciones (B.N).

Fecha: 6-dic-2026. Base: snapshot de `origin/main` en **12e05e9**, que incluye 982b034 ("Sector 2050: catálogo…, física exacta; render: relieve adaptativo…, sombras"), 0296b8b ("optimizador MILP (HiGHS en Worker), frente de planes, plan como lista de cambios…") y dc1a8ea (NETEO: botón Fotorrealista, divisor…). Todas las citas `archivo:línea` se re-verificaron contra 12e05e9. Lo que Jean ya implementó va marcado **hecho en 982b034** o **hecho en 12e05e9** según el commit en que apareció. Rutas relativas a `estratos/visor/` salvo que se diga otra cosa. Cada afirmación sobre el código lleva `archivo:línea`.

**Versiones verificadas, y cómo:**
- Three.js **r160**: está fijado en `src/inmersion/motor.ts:19-24`. Lo revisé contra la copia vendorizada `public/vendor/three@0.160.0/build/three.module.js`.
- 3DTilesRendererJS **0.3.46**: lo usa `src/render/fotorreal.ts:2` y `:57`. Lo revisé contra `public/vendor/3d-tiles-renderer@0.3.46/src/`.
- MapLibre GL JS **5.24.1**: está en `package.json`. Revisé el código fuente del tag v5.24.0 en GitHub (`src/webgl/draw/*.ts`), la tabla `sdk-support` de `maplibre-style-spec` (`v8.json`) y los ejemplos v5.24.0 en Context7.
- Lo que no pude verificar está marcado **[no verificado]**. Las cifras de ganancia que no salen de una medición están marcadas **(estimación)**.

---

## B.0. Respuesta corta

**Sí se puede, pero el problema no es el que sugiere la pregunta.** El visor ya tiene la mayor parte del culling y el LOD que importan, y los tiene gratis:
- Los edificios del mapa son `fill-extrusion` de MapLibre desde PMTiles. Traen culling por tesela y LOD por zoom, y bajo z14,5 solo se dibujan los de 12 m o más.
- El fotorrealismo es 3D Tiles, con HLOD por error de pantalla, culling por frustum y caché LRU.
- La capa 3D de NETEO ya usa `InstancedMesh` por silueta (unas 20 llamadas de dibujo) y LOD de copa por zoom (2 niveles). **Hecho en 982b034:** los árboles del mapa son ahora los "realistas" de R2 (tarjetas de hoja cerca y billboard lejos), y la cámara de `capa3d` tiene pose real, así que el LOD por distancia funciona en el mapa.
- **Hecho en 982b034:** el plan del sector 2050 ya se dibuja con capas MapLibre nativas (`sim/sector2050/plan.ts:197-227`).
- En reposo el mapa no repinta (0 renders/s).

**Medido** (`capturas/iteracion2/RESUMEN.md`, RTX 1000 Ada, 1440×900): al mover el mapa, el costo dominante es **el terreno 3D**. Sin terreno van **140 fps**; con terreno, 30-43 fps. No pesan los edificios ni los árboles. `render/terreno.ts:1-5` ya apaga el relieve sobre z15.

**Lo que falta de verdad**, en orden de valor para el pitch:
1. **"Actualizar, no reconstruir".**
   - **Capa Three de NETEO:** cada escena nueva la destruye y la recrea entera. `sim/neteo/index.ts:352` llama a `capa.actualizar` si existe, pero en 982b034 `capa3d.ts` **sigue sin implementarlo**, así que cae en la rama de `:353` (`quitar` + `montar`). Si esa capa se usa para la vista cercana del plan, **cada plan debe ser una escritura de atributos por instancia**, no una malla nueva.
   - **Capa MapLibre del plan:** un plan nuevo ya es un `setData` (`plan.ts:207-211`), sin reconstruir nada. Falta acotar la frecuencia de ese `setData` (punto 2).
2. **Slider de año más barato.** Hoy cada evento `input` del slider ejecuta `aplicar` completo más `setData` (`sim/sector2050/index.ts:188` → `pintar`, `:102-107` → `plan.ts:207-211`). Al arrastrar, eso re-tesela el GeoJSON muchas veces por segundo. Se arregla coalesciendo a un `requestAnimationFrame`, o con `global-state` (T3). En la capa Three: uniformes y atributos, con el patrón que ya existe (`uMostrar` y `aNac` en `sim/neteo/shaders.ts:54-61`).
3. **Vista de todo Santiago:** hoy no hay edificios bajo z13 (`buildings.ts:94`). Se resuelve con una pirámide de datos (prismas por celda de 500 m), no con culling.
4. **Higiene de costo por cuadro:**
   - las capas `analysisOnly` GeoJSON invisibles;
   - el mapa de sombras de la inmersión, que se recalcula en cada render;
   - `errorTarget` de 3D Tiles según el zoom.

**No vale la pena hoy:**
- frustum culling por celda, salvo para las tarjetas de hoja a z ≥ 17,6 si en la máquina de la demo se mide menos de 45 fps (T8);
- `THREE.LOD`, que ya no tiene la trampa de cámara pero no hace falta;
- `BatchedMesh`;
- occlusion culling;
- generar en un Worker.

La razón: con el tope del corte (≤ 2.000 candidatos o 4 km², doc 13 §7.1) la escena Three es chica. Además varias de esas APIs tienen trampas concretas en este código (§3.3).

---

## B.1. Cómo dibuja hoy el visor

### B.1.1 Capas nativas de MapLibre (culling y LOD gratis)

| Qué | Dónde | Culling / LOD que ya trae |
|---|---|---|
| Edificios Overture | `fill-extrusion` sobre `pmtiles://…/buildings.pmtiles`, `minzoom: 13` (`buildings.ts:92-94`) | **Por tesela:** solo se cargan y dibujan las teselas visibles. **Por zoom:** bajo z14,5 se filtran los de menos de 12 m (`buildings.ts:95-96`) y la altura entra con interpolación entre z13 y z13,3 (`:99`). **Opacidad 1:** se dibuja en una sola pasada (`:101-102`). Detalle máximo z16 según `sim/neteo/escena_viva.ts:6`. **[no verificado]** el `minZoom` y el `maxZoom` reales del archivo; se ven con `pm(url).getHeader()`, que ya se llama en `buildings.ts:34`. |
| Edificios OSM (fuera del bbox) | `omt`, `maxzoom 14` (`basemap.ts:34`) | Igual que la fila anterior. Fuera del bbox Overture se cambia de fuente en `moveend` (`main.ts:83`, `:151-162`). |
| Relieve | `raster-dem` hasta z13 y z14 (`basemap.ts:36-37`) | `render/terreno.ts` lo apaga con un fundido sobre z15 y lo enciende bajo z14,6 (`:11`). Medido: es el cuello de botella al mover (`render/terreno.ts:1-5`, `RESUMEN.md`). |
| Capas de datos | PMTiles vector o raster, o GeoJSON completo con `generateId` (`datalayers.ts:105-113`) | Por tesela. GeoJSON se tesela en el worker (geojson-vt). |
| Escena base sector 2050 (diagnóstico) | Fuente `geojson` con capas `fill-extrusion`, `line` y `circle` por tipo (`sim/sector2050/diagnostico.ts:105-146`, `:217-219`) | Por tesela del GeoJSON. El clic usa `queryRenderedFeatures` (`diagnostico.ts:227`). |

### B.1.2 Capas custom con Three.js r160 (contexto WebGL compartido)

**`sim/neteo/capa3d.ts`: la escena del resultado NETEO.**
- **Construcción, una vez por escena.** `instFach` + `instVeg` (`:81`) arman todo en el hilo principal y miden `msConstruir` (`:80-82`).
- **Árboles realistas, hecho en 982b034.** Los árboles del estrato arbóreo ya no son `InstancedMesh` facetadas: son dos conjuntos de `arbolesRealistas`, existentes y nuevos (`vegetacion.ts:471-482`), cada uno con 3 llamadas de dibujo y `frustumCulled = false` (`:482`). Los nuevos crecen **todos juntos**, porque un conjunto realista tiene un solo `uMostrar` (`:483-485`). **No hay visibilidad ni año por árbol** (ver T1, T2 y §8.2).
- **Instancing.** Se usa una `InstancedMesh` por silueta del resto de las plantas (`vegetacion.ts:488-506`), por paneles FV (`fachadas.ts:119-121`) y por cajas de fachada (`fachadas.ts:163-168`). Techos, muros vivos y fantasmas son `Mesh` fusionadas (`fachadas.ts:49`, `:90`, `:176`). El comentario de cabecera estima unas 20 llamadas de dibujo (`capa3d.ts:12`).
- **Culling.** Todas las mallas tienen `frustumCulled = false` (`vegetacion.ts:482`, `:504`, `:520`, `:679`; `fachadas.ts:49`, `:90`, `:121`, `:168`, `:176`; `capa3d.ts:99`, `:109`). Ninguna llama a `computeBoundingSphere` sobre la `InstancedMesh`; solo la geometría base lo hace (`vegetacion.ts:148`).
- **LOD.** Es por zoom y tiene 2 niveles. En `map.getZoom() < 17.6` (`capa3d.ts:176`):
  - las copas facetadas pasan de 80 a 20 triángulos por lóbulo (`vegetacion.ts:27`, `:90-102`, `:545`);
  - los árboles realistas apagan las tarjetas de hoja y quedan solo como billboards, 1 quad por árbol (`vegetacion.ts:545` → `fotorreal_arboles.ts:442`).
  - A z ≥ 17,6 las tarjetas se cortan por distancia en el shader a 110 m (`fotorreal_arboles.ts:233-234`, `:250`). Eso ahorra fragmentos, **no vértices**: el vertex shader sigue procesando todas las tarjetas.
- **Cámara, hecho en 982b034.** Ahora la MVP del mapa se **descompone** en posición, base y proyección (`capa3d.ts:113-130`, llamada en `:184`). Con eso `cameraPosition`, la vista, la niebla, los billboards y el LOD por distancia son correctos dentro del mapa. Antes la cámara no tenía pose (ver §3.3).
- **Animación.** Usa un solo reloj `uT` y `uMostrar` (A/B) en el shader. `aNac` por instancia guarda el nacimiento y la duración, y `aNac.y < 0` marca un objeto existente (`shaders.ts:54-61`). El A/B hace un fundido de 0,6 s **solo de uniformes** (`capa3d.ts:177-180`, `:218`).
- **Mes.** Recorre todas las instancias con `setColorAt` y reescribe `aFlor` (`vegetacion.ts:524-534`). Es CPU barata y se sube una vez.
- **Sombras.** No hay sombras dinámicas en el mapa (`capa3d.ts:12`). Las sombras de contacto son discos instanciados (`vegetacion.ts:510-521`).

**`render/fotorreal.ts`: fotorrealismo con 3D Tiles.**
- Usa 3DTilesRendererJS 0.3.46 (`:2`, `:57`).
- `errorTarget = 16` px en el mapa (`:124-126`, `:399`) y 6 px en la primera persona (`:432`). **Hecho en 982b034:** el valor deseado vive en `tiles.__errorDeseado` y se reaplica en cada `update()` (`:142-149`), porque el plugin de ion pisaba el valor con 40. El default de la librería es 6 (`TilesRendererBase.js:153`) y el plugin de Google pone 40 (`GoogleCloudAuthPlugin.js:76`).
- **LOD por distancia en 3D Tiles, hecho en 12e05e9:**
  - `errorThreshold = 40` salta niveles intermedios (`fotorreal.ts:127-129`).
  - Más allá de `__lejos` (2.500 m en el mapa, 900 m en la primera persona) el error en pantalla se divide por (d/lejos)² (`:130-138`, `:432`). Así no se refina el horizonte.
- Caché LRU de 0,35 a 0,6 GB y hasta 4.000 teselas (`:139-140`). La descarga usa 24 conexiones y se parsean 4 teselas a la vez, en el hilo principal (`:141`).
- **Reconstruye una cámara real desde la MVP del mapa** (`:373-379`) para que el LOD por error de pantalla funcione. `capa3d` adoptó el mismo principio en 982b034.
- `tiles.update()` corre en cada render del mapa (`:383`), y la capa pide repintado mientras carga (`:388`).
- La librería maneja su propio culling: `autoDisableRendererCulling` (`TilesRenderer.js:87`, `:741`).

**`render/fotorreal_procedural.ts` (edificios "fotorreales") y `render/fotorreal_arboles.ts` (árboles con atlas e impostor).**
- **Hecho en 982b034: los dos están conectados.** `arbolesRealistas` se usa en el mapa y en la inmersión a través de `vegetacion.ts:17` y `:480-481`. `mallaEdificiosPro` se usa en la inmersión (`sim/neteo/inmersion.ts:16`, `:216-218`).
- `arbolesRealistas` trae su propio LOD en el shader: tarjetas de hoja hasta `uLod` = 110 m y billboard más lejos (`fotorreal_arboles.ts:233-234`, `:250`, `:281`, `:442`).
- **La distancia sale de `cameraPosition`** (`:233`). Desde 982b034 es correcta también en el mapa, gracias a la cámara descompuesta.
- Son 250 a 800 tarjetas por árbol (`:338-346`). Con 2.000 árboles nuevos serían 0,5 a 1,6 millones de quads a z ≥ 17,6, y el vertex shader los procesa todos aunque el LOD los colapse (`:250`) (estimación de orden de magnitud). Bajo z17,6 no cuestan nada, porque las tarjetas se apagan.

**`sim/neteo/ifc/malla*.ts`: BIM.** Fusiona por material e instancia las geometrías que se repiten 3 veces o más. Calcula `computeBoundingSphere` en las `InstancedMesh` (`ifc/malla.ts:110-112`, `:157`, `:188`) y deja el culling por defecto activo.

**Inmersión** (`inmersion/motor.ts`, `sim/neteo/inmersion.ts`).
- Tiene un canvas y un bucle propios (`motor.ts:377-383`). Renderiza bajo demanda o a **30 Hz en reposo** (`motor.ts:376-377`).
- Las sombras reales usan un mapa de 2.048² (`sim/neteo/inmersion.ts:479-480`). Se activan después de compilar, salvo en ANGLE-Vulkan (`:464-467`, `:845-847`).
- **Sigue sin tocarse `shadowMap.autoUpdate` en 982b034** (no aparece en ningún archivo de `src/`). El `shadowMap.needsUpdate = true` de `:846` solo fuerza la primera actualización; no la vuelve bajo demanda. Con sombras activas, el pase de sombra se rehace en cada render (comportamiento por defecto de r160).
- Frametimes medidos: en la primera persona y en modo libre, p95 = 16,8 ms (`capturas/inmersion/frametimes/final.json`).

### B.1.3 Cuánto dibuja un corte típico

- **Tope del corte para optimizar:** unos 2.000 candidatos o 4 km² (doc 13 §7.1; `sim/sector2050/corte.ts:373-374`).
- **Escena NETEO en vivo:** usa como máximo 30 manzanas (`sim/neteo/escena_viva.ts:327-330`).
- **Árboles existentes en vivo: 0.** "Sin CHM en vivo" (`escena_viva.ts:506`, `:560`).
- **Plan del sector 2050:** candidatos con ID estable; un corte real de 500 × 500 m tiene unos 1.700 candidatos (benchmark del coordinador). Se dibuja en MapLibre (`plan.ts:197-227`).
- **Llamadas de dibujo Three:** unas 20 (`capa3d.ts:12`). Se leen con `__neteo3d.stats()` (`capa3d.ts:242-245`, `:252`).
- **Presupuesto que fijó el equipo** (`docs/neteo/ux_3d.md:418-434`): como máximo 120 llamadas de dibujo, 1,5 M de triángulos y 8.000 instancias de árbol en la vista aérea.

**Conclusión:** una escena de corte está holgadamente dentro del presupuesto. El culling dentro de la capa Three no es el cuello de botella.

---

## B.2. Cuellos de botella reales

| # | Problema | Evidencia | Impacto |
|---|---|---|---|
| B1 | **Reconstrucción completa por escena en la capa Three.** `mostrarEnMapa` llama a `capa.quitar()` y luego a `montar(...)` porque `capa3d` no implementa `actualizar` (`sim/neteo/index.ts:352-353`; sigue igual en 982b034). La capa MapLibre del plan **no** tiene este problema (`plan.ts:207-211`). Eso vuelve a crear la geometría, los materiales y la capa, y puede compilar shaders. | Código | Solo si la capa Three se usa para el plan: 15 a 30 planes serían 15 a 30 reconstrucciones, con tirones y basura de GPU. |
| B2 | **El terreno 3D al mover.** | `RESUMEN.md`: 140 contra 30-43 fps | Ya está mitigado sobre z15 (`terreno.ts`). La vista del plan debe quedar en z ≥ 15 o apagar el relieve. |
| B3 | **No hay edificios bajo z13** (`buildings.ts:94`), así que no hay 3D de comuna ni de ciudad. | Código | Es un problema de datos, no de render (§5). |
| B4 | **Capas `analysisOnly` invisibles.** Se agregan con opacidad 0 hasta 20 capas (`main.ts:454-459`). MapLibre **no las dibuja** (early return con opacidad 0 en v5.24.0: `draw_fill.ts:24`, `draw_line.ts:148`, `draw_circle.ts:47`), pero sí carga las teselas, las parsea en el worker y sube buffers a la GPU. Para las GeoJSON es trabajo perdido, porque las estadísticas leen `st.geojson` directo (`stats.ts:83`). | Código y fuente de MapLibre | Memoria y worker. No afecta los fps del cuadro (§7). |
| B5 | **Pase de sombra en cada render de la inmersión** (2.048², sin `autoUpdate = false`), con renders a 30 Hz en reposo. | `sim/neteo/inmersion.ts:479`, `:846`; `motor.ts:376-377` | GPU en reposo. Los frametimes ya están en 16,8 ms (p95), así que el beneficio es batería y calor, no fps (estimación). |
| B6 | **`frustumCulled = false` en todo** (§1.2). | Código | Con escenas chicas cuesta poco (estimación: menos de 5 % del cuadro con unas 20 llamadas). Pasa a importar solo si la escena crece a miles de objetos por fuera del corte. |
| B7 | **El `errorTarget` de 3D Tiles es fijo en 16 px** en el mapa, también cuando la cámara está alejada. **Mitigado en 12e05e9** con `errorThreshold` y la atenuación por distancia (`fotorreal.ts:127-138`). | `fotorreal.ts:126`, `:399` | Queda un ajuste fino: con la cámara alejada sobre la ciudad todavía se pueden bajar teselas finas cercanas, y el parseo es en el hilo principal (`:141`). |
| B8 | **Slider de año: `aplicar` + `setData` en cada evento `input`** (`sim/sector2050/index.ts:188`, `:102-107`; `plan.ts:207-211`). | Código | Re-tesela el GeoJSON en el worker muchas veces por segundo al arrastrar. Con unos cientos de entidades probablemente no se note; con unas 2.000 puede trabar (estimación). |
| B9 | **Tarjetas de hoja a z ≥ 17,6:** el vertex shader procesa todas las tarjetas de todos los árboles; el LOD por distancia solo las colapsa (`fotorreal_arboles.ts:250`). | Código | Con unos 1.700 árboles nuevos, del orden de 1 M de quads (estimación). Hay que medirlo antes de actuar (T8). |

**Lo que no es un problema:**
- **Instancing:** ya está, por silueta.
- **Regenerar geometría por cuadro:** no ocurre. El cuadro solo actualiza uniformes y matrices (`capa3d.ts:164-189`).
- **Sombras en el mapa:** no hay.
- **Transparencia de copas en el mapa:** las copas facetadas son opacas (Lambert) y las realistas usan alpha-to-coverage sin ordenar (`fotorreal_arboles.ts:226`, `:273`). Las sombras de contacto son transparentes pero son discos pequeños (`vegetacion.ts:512`).

---

## B.3. Técnicas propuestas, ordenadas por valor y esfuerzo

### B.3.1 Tabla resumen

| # | Técnica | Valor | Esfuerzo | ¿Pitch? |
|---|---|---|---|---|
| T1 | **Ranuras de instancia por ID estable + `actualizarPlan`** (sin reconstruir) | Muy alto | 2-3 h | **Sí** |
| T2 | **Año, A/B y frecuencia como uniformes y atributos** en el shader | Alto | 1 h (con T1) | **Sí** |
| T3 | **Render del plan en MapLibre nativo** (§10 del doc 14). **Base hecha en 982b034** (`plan.ts`); falta `promoteId`, `feature-state` o `global-state`, coalescer el slider y la frecuencia | Alto (culling y LOD gratis a cualquier zoom) | 30-60 min lo que falta | **Sí** |
| T4 | **Santiago completo:** prismas por celda de 500 m bajo z13 | Medio-alto (efecto "ciudad entera en 3D") | 1-1,5 h más el paso de datos | Sí, si hay tiempo |
| T5 | `errorTarget` de 3D Tiles según el zoom (la atenuación por distancia ya está **hecha en 12e05e9**) | Bajo-medio | 15 min | Opcional |
| T6 | No agregar capas `analysisOnly` GeoJSON | Bajo-medio (memoria y worker) | 15 min | Opcional |
| T7 | `shadowMap.autoUpdate = false` en la inmersión | Bajo (GPU en reposo) | 15 min | Opcional |
| T8 | Culling por celda de 500 m: una `InstancedMesh` por celda y silueta, y sobre todo tarjetas de hoja por celda (B9) | Bajo-medio; depende de la medición a z ≥ 17,6 | 1,5 h | Solo si se mide menos de 45 fps a z ≥ 17,6 con el plan |
| T9 | LOD por distancia (`THREE.LOD` o el shader de `fotorreal_arboles` en el mapa) | **Hecho en 982b034** el shader en el mapa (cámara descompuesta); `THREE.LOD` no hace falta | — | — |
| — | `BatchedMesh`, occlusion culling, generación en Worker | Negativo o nulo | — | **No** (§3.3) |

### B.3.2 Detalle por técnica

#### T1: ranuras de instancia por ID estable (`actualizarPlan`)

**Qué cambia.** La capa del sector 2050 se construye **una vez por corte**, con una ranura por objeto que podría aparecer en cualquier plan:
- árboles existentes y candidatos `tree:new:<sitio>`;
- toldos `shade:new:<sitio>`;
- FV y techo frío `roof:<bld>:r1`.

Con el tope de 2.000 candidatos (doc 13 §7.1) son unos pocos miles de ranuras por silueta o tipo. Cada plan **solo escribe atributos**:

```
aPlan    (vec4 por instancia): sel 0/1, año de inicio, año de término de obra, frecuencia de selección 0..1
aCrec    (vec2):               parámetros de g(a) (copa madura, años a madurez) del doc 14 §5.2
```

Además se guardan dos mapas: `idDeRanura: string[]` por malla y `ranuraDeId: Map<string, {malla, i}>`. Un plan nuevo es:

```ts
for (const c of plan.cambios) { const r = ranuraDeId.get(c.target_id); if (r) escribir(r, c); }
attr.clearUpdateRanges?.(); attr.addUpdateRange(i0 * k, n * k); attr.needsUpdate = true;   // r160 trae addUpdateRange (three.module.js:9927); updateRange está deprecado desde r159 (:9914)
```

**Archivos y funciones:**
- **Nuevo** `sim/sector2050/capa_plan3d.ts`. Copia el ciclo de vida de `capa3d.ts:161-203`: re-agregar tras perder el contexto WebGL y tras `style.load`.
- **Árboles realistas:** hoy un conjunto tiene un solo `uMostrar` (`vegetacion.ts:483-485`). Para tener ranuras hay que agregar un atributo por árbol (por ejemplo `aPlan`, vec4) a las tres geometrías de `fotorreal_arboles.ts`: tarjetas `:362-392`, billboards `:400-409` y sombras `:415-419`. Cada tarjeta lleva el índice de su árbol a través de `rangoT` (`:368`, `:390`). El shader multiplica `k` (`:234`) por la selección y el crecimiento.
- **Reutiliza** `moldear` y `parchear` de `vegetacion.ts` y `shaders.ts`. Agrega un modo `'plan'` en `parchear` (`shaders.ts:44-61`) que lea `aPlan` y `uAnio`.
- **No hace falta tocar** `capa3d.ts` de NETEO. Si Jean prefiere reutilizarla, el cambio mínimo es añadir `actualizar(escena)` y que `index.ts:352` la use; esa rama ya existe en el código (`if (capa && typeof capa.actualizar === 'function')`).

**Ganancia (estimación):**
- Con reconstrucción, cada plan cuesta `msConstruir` (se mide con `__neteo3d.stats().msConstruir`) más la subida de buffers y una posible compilación de shaders. Para 30 planes son 30 veces eso, con tirones visibles.
- Con ranuras, un plan cuesta escribir unos 2.000 × 6 floats (~48 KB) y subirlos: menos de 1 ms de CPU y una subida trivial.
- Esto es lo que permite mostrar el frente de Pareto **a medida que llega**.

**Riesgo.** Hay que reservar las ranuras de los candidatos antes de resolver. Los candidatos salen de la etapa ② y son deterministas por sitio (doc 14 §4.3), así que la reserva es posible. Si un plan trae un ID sin ranura, se registra en un aviso y se reconstruye una sola vez.

**Aceptación:**
- Aplicar 30 planes seguidos a un corte de 2.000 candidatos: ningún cuadro sobre 50 ms, medido con `scripts/medir_fps.mjs` o con un `performance.now()` alrededor de `actualizarPlan`.
- `renderer.info.memory.geometries` (r160) no crece entre planes.

#### T2: año, A/B y frecuencia en el shader

**Qué cambia.** Se agrega el uniforme `uAnio`. El vertex shader escala cada instancia así:

```
escala = sel · estado(uAnio, inicio, fin) · g(uAnio − fin; copa, madurez)
```

`estado` vale 0 si la acción no ha empezado, 0,3 durante la obra y 1 cuando está ejecutada. Es lo mismo que hace hoy `crecerRebote(uT, aNac.x, aNac.y) * uMostrar` en `shaders.ts:58`.

- **A/B:** el `uMostrar` existente. A muestra solo lo que tiene `aNac.y < 0` (existente); B muestra todo.
- **Slider de año:** cambiar `uAnio` y llamar a `triggerRepaint`. **Es cero trabajo de CPU por objeto.**

**Frecuencia de selección (30 re-soluciones) como opacidad.** La transparencia real en instancias opacas obliga a ordenar y rompe la profundidad. La técnica que funciona sin ordenar es **alpha-to-coverage** con `discard` por umbral tramado. La usa `fotorreal_arboles.ts:226` y necesita MSAA. El mapa se crea con `antialias: !params.has('sinaa')` (`main.ts:41`), así que está activo salvo con `?sinaa`. La alternativa sin MSAA es desaturar o aclarar el color según la frecuencia.

**Archivos y funciones:**
- `shaders.ts`: un nuevo modo en `parchear`.
- `capa_plan3d.ts`: el uniforme `uAnio` y la API `ponerAnio(a)`.
- Conectar `ctx.alCambiarEscenario` igual que `capa3d.ponerEscenario` (`capa3d.ts:220-223`).

**Ganancia.** Mover el slider no reconstruye nada y mantiene la tasa del mapa. Con la cámara quieta esperaría unos 58 fps, la referencia en reposo de `RESUMEN.md` (estimación).

**Riesgo.**
- `g(a)` en GLSL tiene que ser **la misma función** que usa el cálculo: `copaEn(a, D0, Dm, T)` (`sim/sector2050/fisica.ts:61-65`). **En 982b034 ya no coincide** en la capa MapLibre (ver §4.4).
- El render nunca se usa para calcular (§4).

**Aceptación:** arrastrar el slider de 2026 a 2050 en un corte de 2.000 candidatos mantiene los fps de reposo (±10 %), y un `console.count` en la construcción no se dispara.

#### T3: el plan en MapLibre nativo (doc 14 §10) a cualquier zoom

**Base hecha en 982b034:**
- `mostrarPlan` (`plan.ts:207-227`) crea la fuente `s50-plan` y las capas `s50-plan` (`fill-extrusion`), `s50-diff`, `s50-plan-linea` y `s50-plan-punto`.
- Cada cambio llama a `setData` (`:210`).
- El A/B pasa la variante A como colección vacía (`:208`).
- La opacidad por entidad (`op`) se usa solo en `line` y `circle` (`:216`, `:222`, `:225`). En `fill-extrusion` es la constante 0,9 (`:214`), lo cual es correcto en 5.24.
- El clic usa `queryRenderedFeatures` y `accion_id` (`sim/sector2050/index.ts:110-115`).

Ese camino trae culling por tesela y LOD por zoom gratis, y es el que hace posible la **vista de comuna**.

**Lo que falta:**
1. Coalescer el slider a un `requestAnimationFrame` (B8).
2. Agregar `promoteId: 'id'` a la fuente. Hoy `id: undefined` (`plan.ts:194`), así que no se puede usar `feature-state`.
3. Implementar la frecuencia de selección (tramos).

Lo verificado contra MapLibre 5.24:

| Necesidad | Mecanismo en 5.24 | Verificado |
|---|---|---|
| Slider de año sin reescribir datos | `['global-state', 'anio']` dentro de `fill-extrusion-height` y `-color`, con `map.setGlobalStateProperty('anio', a)` | Hay soporte de `global-state` en `fill-extrusion-height`, `-color` y `-opacity` desde JS 5.6.0 (`v8.json`, `sdk-support`). Context7 muestra un ejemplo v5.24.0 con `setGlobalStateProperty`. **[no verificado]** el costo de re-evaluar al cambiar el estado global (si re-teseliza o solo recalcula los arreglos de pintura). Hay que medirlo con 2.000 entidades. |
| Cambiar el plan | `setFeatureState({source, id}, {sel, frec})` con `promoteId: 'id'`, porque los IDs son strings estables | `fill-extrusion-height` y `-color` aceptan `feature-state` (`v8.json`: parameters incluye `feature-state`; data-driven desde 0.27). |
| **Opacidad por frecuencia** | **No por entidad:** `fill-extrusion-opacity` data-driven llega recién en **JS 6.20.0** (`v8.json`), y en 5.24 la opacidad es constante por capa (`draw_fill_extrusion.ts:20-22` compara `opacity === 0`). | Verificado. **Solución:** 3 capas filtradas por tramos de frecuencia (≥ 0,8 → 1,0; 0,4-0,8 → 0,6; < 0,4 → 0,3) o frecuencia en `-color`. |
| Fallback | `source.setData(fc)` con el plan aplicado | Siempre funciona. **[no verificado]** cuánto tarda con unas 5.000 entidades; esperaría decenas de ms en el worker (estimación). |

- **Archivos:** `sim/sector2050/plan.ts` (`mostrarPlan`, `features`) y `sim/sector2050/index.ts` (`pintar`, slider en `:188`).
- **Picking:** hecho en 982b034 (`index.ts:110-115`).

**Aceptación:** con el corte de 4 km², zoom 13 a 17, pitch 60:
- al mover, los fps no bajan más de 10 % respecto de la misma vista sin la capa;
- un cambio de plan con `setFeatureState` sobre 2.000 IDs tarda menos de 100 ms.

**Recomendación:** T3 para la vista aérea y la de comuna. T1 y T2 (Three) solo para la vista "héroe" cercana (z ≥ 16), donde las copas instanciadas lucen. Las dos leen el **mismo** `aplicar(base, plan, año)`.

#### T4: Santiago completo en 3D (detalle en §5)

#### T5: `errorTarget` de 3D Tiles según el zoom

- **Qué:** en el `render` de la capa fotorreal (`fotorreal.ts:367-389`), poner `(tiles as any).__errorDeseado = zoom >= 17 ? 12 : zoom >= 15 ? 16 : 32`, con histéresis de 0,3 de zoom. **No** hay que escribir `tiles.errorTarget` directo: desde 982b034 el envoltorio de `update()` lo pisa con `__errorDeseado` en cada cuadro (`:142-149`). Hay que restaurar el valor al salir de la primera persona, como ya se hace en `:453`.
- **Ganancia (estimación):** con la cámara alejada, menos teselas finas, menos parseo en el hilo principal (`:128`) y menos presión sobre los 0,6 GB de LRU.
- **Riesgo:** un "pop" de detalle al cruzar el umbral. La histéresis lo suaviza.
- **Aceptación:** `stats()` (`fotorreal.ts:311`, `:412`) muestra menos `cacheMB` a z14 que hoy, sin pérdida visible a z17.

#### T6: capas `analysisOnly` GeoJSON

- **Qué:** en `main.ts:454-459`, filtrar `s.def.formato !== 'geojson'` antes de `addLayer(..., {analysisOnly: true})` y marcar esas capas como "cargadas para análisis" sin capa MapLibre. `stats.ts:81` exige `st.added`, así que hace falta un flag `st.soloDatos`.
- **Por qué funciona:** `inspect` ya trae el GeoJSON a memoria (`datalayers.ts:86`) y `layerStats` lo usa directo (`stats.ts:83`).
- **En las PMTiles la capa invisible sí hace falta.** `querySourceFeatures` solo ve teselas cargadas, y MapLibre solo carga teselas de fuentes que tengan al menos una capa. No se dibujan: early return con opacidad 0 en v5.24.0.
- **Ganancia:** menos geojson-vt en el worker y menos buffers en la GPU. No cambia los fps del cuadro.
- **Aceptación:** con una zona seleccionada, `map.getStyle().layers.length` baja y los números del panel no cambian.

#### T7: sombras de la inmersión bajo demanda

- **Qué:** sigue pendiente en 12e05e9. En `sim/neteo/inmersion.ts:846`, poner `renderer.shadowMap.autoUpdate = false; renderer.shadowMap.needsUpdate = true;`. Repetir `needsUpdate = true` solo cuando cambie el sol (hora o mes) o la escena (A/B, plan).
- **Ganancia (estimación):** se ahorra un pase de profundidad de 2.048² por render, que en reposo corre a 30 Hz.
- **Riesgo:** sombras viejas si se olvida un `needsUpdate`. Hay que listar los eventos.
- **Aceptación:** los frametimes de `final.json` siguen en p95 ≤ 16,8 ms y la GPU en reposo baja (perfil de Chrome).

### B.3.3 Lo que no conviene, con la razón concreta

- **Frustum culling por objeto dentro de una `InstancedMesh`: no existe en r160.**
  - El culling es por malla: `Frustum.intersectsObject` usa `object.boundingSphere`, que es la esfera de **todas** las instancias (`three.module.js:13353-13372`, `InstancedMesh.computeBoundingSphere` en `:32699`).
  - Una malla por silueta que cubre todo el corte siempre está "visible".
  - Para que sirva hay que partir por celda de 500 m (T8): llamadas = siluetas × celdas visibles, unas 13 × 4-16.
  - **Funciona con la cámara descompuesta de `capa3d`:** r160 arma el frustum con `projectionMatrix · matrixWorldInverse` (`:29565`), y en 982b034 ese producto es la MVP del mapa (`capa3d.ts:128-129`).
  - **Condiciones:**
    1. `computeBoundingSphere()` después de `setMatrixAt`;
    2. un margen por el sobrepaso de `crecerRebote` (`shaders.ts:58`), o sea esfera × 1,15;
    3. volver a calcular la esfera si cambia la matriz.
  - **Ganancia con el tope actual:** baja para las mallas facetadas (estimación: unas 20 llamadas pasan a unas 60, con menos vértices; neto cercano a cero). La excepción son las **tarjetas de hoja** a z ≥ 17,6 (B9). Ahí ordenar las tarjetas por celda y dibujar un `Mesh` por celda visible ahorra la mayoría de los vértices de las celdas fuera de cámara. Solo vale la pena si la medición lo pide; el presupuesto del equipo es de 8.000 instancias (`ux_3d.md:430`).
- **`THREE.LOD`:**
  - `LOD.update` mide la distancia desde `camera.matrixWorld` (`three.module.js:31966-31975`), y `cameraPosition` sale de la misma matriz (`:30319-30323`).
  - Antes de 982b034 esa matriz era la identidad en `capa3d`. **Hecho en 982b034:** la cámara se descompone (`capa3d.ts:113-130`), así que `THREE.LOD` y el LOD por distancia de `arbolesRealistas` ya funcionan en el mapa.
  - Aun así `THREE.LOD` sobra: es un objeto por árbol, contra el instancing. Basta el LOD por zoom (`capa3d.ts:176`) más el corte por distancia del shader.
  - Si se quiere un tercer nivel ("nada"), basta con `m.visible = zoom >= 15`.
- **`BatchedMesh` en r160** no sirve aquí:
  - Le faltan `setColorAt` y la instanciación con geometría compartida: en r160 solo tiene `addGeometry`, `setMatrixAt`, `setVisibleAt`, `getBoundingSphereAt` y sus pares (`three.module.js:32948-33700`).
  - El shader usa `batchId` y no `instanceMatrix`, lo que rompe `parchear` (`shaders.ts`) y los parches de `sim/neteo/inmersion.ts:107-147`.
  - `perObjectFrustumCulled` sí existe (`:32961`), pero no compensa.
- **Occlusion culling en WebGL2:** las consultas son asíncronas, con un cuadro de retraso y "pops". En una vista aérea de manzanas casi no hay oclusión útil. No se justifica.
- **Generación en un Worker:** hay que medir `msConstruir` primero (`capa3d.ts:80-82`). Con 30 manzanas y menos de 2.000 candidatos, la construcción es de unas decenas de ms (estimación **[no verificado]**: no encontré el valor medido en `capturas/`). Si T1 se hace, la construcción ocurre una vez por corte y el Worker sobra.

---

## B.4. Interacción con el sector 2050 (IDs, números, física)

1. **ID estable con instancing.** Cada malla guarda `idDeRanura[i]` (T1). El picking puede ir por dos caminos:
   - **Preferido, hecho en 982b034 para el plan:** por la capa MapLibre del mismo objeto. `queryRenderedFeatures` devuelve `accion_id` (`sim/sector2050/index.ts:110-115`) y lo mismo pasa en `diagnostico.ts:227`. No exige raycast en Three.
   - **En Three:** con raycast. `InstancedMesh.raycast` de r160 entrega `instanceId` (`three.module.js:32780-32799`). En el mapa, el rayo sale ahora de la cámara descompuesta de `capa3d`. Los árboles realistas no son `InstancedMesh` sino `InstancedBufferGeometry`, sin raycast por instancia, así que para ellos hay que pasar por MapLibre.
   - En los dos casos la ficha y la trazabilidad (doc 14 §12) reciben el **ID**, nunca el índice.
2. **El LOD solo toca el render.** Ninguna técnica de §3 cambia `CorteListo.objetos`, el `Cambio[]` ni `aplicar(base, plan, año)`. El LOD cambia geometría de GPU (`vegetacion.ts:526`), uniformes y visibilidad. Los números salen de la escena de datos.
3. **La verificación física nunca usa geometría de render ni geometría reducida por LOD:**
   - La sombra del optimizador usa proyección analítica sobre huellas y elipses exactas (doc 14 §5.2).
   - La verificación usa `cielo-comun/calc.ts` con `Obstaculo[]` construidos desde los objetos (doc 14 §11).
   - **Riesgo concreto en el código:** `ajustarEscenaAFotorreal` (`fotorreal.ts:464-479`) reescribe `altura_m` desde un raycast contra la malla 3D Tiles. **Esa malla depende del LOD**: `errorTarget` y las teselas cargadas en ese momento. Hoy devuelve una copia y no se llama desde ningún lado, pero **no debe alimentar ningún cálculo**. Si se usa para apoyar techos verdes en la vista, el resultado se rotula "solo render".
4. **Determinismo.** La escena dibujada para un año dado tiene que ser la de `aplicar(base, plan, año)`. En 982b034 hay un problema concreto: el render y la física usan funciones de copa distintas.
   - **Render:** `plan.ts:115-118` usa `copa(a, madura = 8, inicial = 1)`, una logística fija con k = 0,55 y punto medio en 7 años.
   - **Física:** usa `copaEn(a, D0, Dm, T)` con los parámetros del catálogo (`fisica.ts:61-65`; uso en `candidatos.ts:258` y `fisica.ts:424`).
   - **Consecuencia:** el árbol que se ve en el año a no es el árbol que se calculó.
   - **Arreglo (5 min):** en `aplicar`, `tree:new` debe usar `copaEn` con `copa_plantacion_m`, `copa_madura_m` y `anios_madurez` del candidato o del catálogo. Esto solo afecta al render, no a los números.

---

## B.5. ¿Santiago completo en 3D?

**Sí, pero como pirámide de datos, no como culling del detalle.**

- **Hoy:** `fill-extrusion` desde `minzoom: 13` (`buildings.ts:94`). Todo el bbox (unos 37 × 39 km) se ve entero cerca de z10-11, donde no hay edificios.
- **Fuerza bruta:** 1,29 M de edificios × unos 30-60 triángulos por extrusión son 40-80 M de triángulos (estimación). Inviable en una GPU integrada, y además las teselas z10-12 tendrían que contener cada edificio.

| Opción | Qué es | Esfuerzo | Calidad |
|---|---|---|---|
| **A (recomendada)** | **Prismas por celda de 500 m**, con la misma grilla de `materia` y `sector2050` (doc 13 §7.1: 4.777 celdas con edificios). Altura = p90 o media ponderada por área de los edificios de la celda; color por la métrica del plan o por densidad. Un GeoJSON de menos de 1 MB (estimación) y una capa `fill-extrusion` con `maxzoom: 13` que se funde con la de edificios entre z12,5 y z13. | 1 h de visor más un paso Python en `generar.py` (los datos están ahí). **[no verificado]** si `snapshot.json.celdas` ya trae alturas: el tipo es `Record<string, Record<string, number>>` (`corte.ts:15`), probablemente conteos. | Lectura de "ciudad" sin perder el 3D; 4.777 prismas no le cuestan nada a MapLibre. |
| B | **Pirámide de teselas** de edificios para z10-12: en z12 solo h ≥ 20 m; en z10-11, manzanas agregadas. Se regeneran las PMTiles con tippecanoe (por ejemplo, `--drop-densest-as-needed`, con un minzoom por entidad). | 1-2 h de datos y riesgo de regenerar 1,29 M. **[no verificado]** las banderas exactas de tippecanoe en la versión del repo. | La mejor, pero cara a estas alturas. |
| C | Bajar `minzoom` a 12 con un filtro h ≥ 20 m | 5 min, **si** el archivo trae z12. Hoy el comentario sugiere que empieza en z13 (`buildings.ts:95`). **[no verificado]**: hay que leer `h.minZoom` en `detectOverture` (`buildings.ts:34`). | Parcial. |

- **El detalle Three (T1 y T2) queda solo dentro del corte** (≤ 4 km²) y a z ≥ 15-16.
- **El plan en vista de comuna** va por T3, la capa MapLibre: culling y LOD gratis.
- **Recomendación para el pitch:** A + T3. Se ve Santiago entero en prismas por celda, se acerca a la comuna (extrusiones reales más el plan nativo) y se entra al corte (instancias Three con el año y el A/B).

---

## B.6. Versión mínima para el pitch frente a versión completa

| | Mínima (unas 3-4 h) | Completa |
|---|---|---|
| Plan | T3: capas MapLibre `s50-plan` con `feature-state` para la selección, `global-state` para el año y 3 capas por tramo de frecuencia | T3 + T1 y T2 (vista héroe Three con copas instanciadas y crecimiento por año) |
| A/B | Visibilidad de capas, o `global-state` `'variante'` | `uMostrar` más un fundido (patrón de `capa3d.ts:160-163`) |
| Santiago | Opción A (celdas de 500 m) | Opción B (pirámide de teselas) |
| Fotorreal | T5 | T5 + recorte por plan (`fotorreal.recortar`) |
| Higiene | — | T6, T7 |
| Culling | ninguno nuevo (todo nativo) | T8 solo si la escena supera 8.000 instancias |

**Criterios de aceptación globales.** Los números de referencia son los de `RESUMEN.md`; en la máquina de la demo hay que medir con `scripts/medir_fps.mjs`.
1. Corte de 4 km² con unos 2.000 candidatos, a z15 y pitch 60, con terreno apagado por `terreno.ts`:
   - al mover, al menos 45 fps en la RTX 1000 Ada;
   - en una GPU integrada, al menos 30 fps (estimación: no hay medición en integrada).
2. En reposo, **0 renders/s** con el plan visible.
3. 30 planes aplicados seguidos (re-soluciones): ningún cuadro sobre 50 ms y sin crecimiento de geometrías.
4. Slider de año de punta a punta: los fps de reposo se mantienen ±10 % y no hay construcción.
5. Vista de Santiago a z10,5 con la opción A: al mover, al menos 50 fps.

---

## B.7. ¿Las capas de datos se actualizan en cada cuadro?

**No.** Los datos no dependen del renderer:
- Las capas de datos son fuentes MapLibre que se cargan una vez al activarse (`datalayers.ts:105-134`).
- MapLibre las vuelve a dibujar con lo que ya tiene en GPU solo cuando repinta, es decir, cuando cambia la cámara o una capa pide `triggerRepaint`. No recalcula datos.
- Las estadísticas de zona se calculan **por evento** (selección de zona), con `querySourceFeatures` o `st.geojson` (`stats.ts:77-93`).

Matiz sobre la lectura previa del coordinador:
- Las capas `analysisOnly` en opacidad 0 (`main.ts:459`) **no se dibujan**: v5.24.0 hace early return con opacidad 0 (`draw_fill.ts:24`, `draw_line.ts:148`, `draw_circle.ts:47`; `datalayers.ts:124` pone también `circle-stroke-opacity: o`, así que el círculo sale).
- Existen para que MapLibre **cargue las teselas** que necesita `querySourceFeatures` (`stats.ts:84`), no para `queryRenderedFeatures`.
- Su costo es de carga y memoria: tesela, parseo en el worker y buffers en GPU. Es nulo por cuadro.
- Para las GeoJSON sobran (T6).
- **Alternativa sin capa para las PMTiles:** leer las teselas con `pm(url).getZxy` (`datalayers.ts:26`) y decodificarlas en un worker con un índice espacial. Exige un decodificador MVT, y la dependencia no está permitida, así que habría que escribirlo a mano. **Especulativo**; no lo recomiendo hoy.

### Clasificación de todo lo que corre

| Frecuencia | Qué | Dónde |
|---|---|---|
| **Cada cuadro de la página** (aunque el mapa no repinte) | Contador de fps: un `requestAnimationFrame` que solo cuenta y cada segundo escribe un texto. No fuerza repintado. | `main.ts:687-688` |
| **Cada cuadro de la página, solo en la inmersión** | Bucle propio. Renderiza si hubo cambio o a 30 Hz en reposo. Con sombras reales, más el pase de sombra (B5). | `inmersion/motor.ts:376-383`; `sim/neteo/inmersion.ts:846` |
| **Cada render del mapa** (al mover, animar o cargar) | Teselas visibles de todas las capas nativas (sin recálculo de datos) | MapLibre |
| | `capa3d.render`: descomposición de la cámara, realce, LOD por zoom y `renderer.render` (unas 20 llamadas más 3 por conjunto de árboles realistas) | `capa3d.ts:164-189` |
| | `fotorreal.render`: cámara reconstruida, `tiles.update()` (recorrido del árbol de teselas, culling y error de pantalla), `_calibrar` y render | `fotorreal.ts:367-389` |
| | Capa BIM | `sim/neteo/ifc/malla_capa.ts` |
| | Terreno adaptativo: relieve visible con `queryTerrainElevation` (CPU, sin `readPixels`) | `render/terreno.ts:37-40` |
| **Repintado continuo solo mientras dura algo** | Animación de reconstrucción NETEO (~17 s), pulso de realce (1,5 s), fundido A/B (0,6 s) | `capa3d.ts:169-180`, `:189` |
| | Carga de teselas 3D Tiles | `fotorreal.ts:388` |
| | Fundido de terreno (450 ms) | `terreno.ts:27-35` |
| **Por movimiento de cámara (`moveend`)** | `pickBuildings` (cambio de fuente Overture u OSM; casi siempre no hace nada) | `main.ts:83`, `:154-165` |
| | Re-anclaje del fotorreal si el centro se aleja más de 1,5 km | `fotorreal.ts:357-361` |
| | Encendido y apagado del terreno por zoom, pitch y distancia | `terreno.ts` |
| **Por evento (corte, plan, slider, mes, A/B)** | Construir `capa3d` (hoy: reconstrucción completa, B1) | `sim/neteo/index.ts:352-353`, `capa3d.ts:81` |
| | Mes: `setColorAt` en todas las instancias | `vegetacion.ts:524-534` |
| | A/B: solo uniformes | `capa3d.ts:218`, `:148-151` |
| | Sector 2050, una vez por corte: candidatos y matriz de impacto (física) en el hilo principal | `sim/sector2050/index.ts:71` |
| | Sector 2050, por plan elegido o por tick del slider de año: `aplicar` + `setData` (B8) | `sim/sector2050/index.ts:95-107`, `:188` |
| | Sector 2050, por resolución: mensaje al Worker del solver (fuera del hilo principal) | `sim/sector2050/index.ts:20-34`, `milp.worker.ts` |
| | Corte sector 2050: carga de celdas (caché de 160) y armado de `CorteListo` | `corte.ts:42-44`, `:267-378` |
| | Escena NETEO en vivo (≤ 30 manzanas) | `escena_viva.ts:327-330` |
| | Estadísticas de zona y capas `analysisOnly` | `main.ts:454-459`, `stats.ts:77` |
| | Clic en el diagnóstico (`queryRenderedFeatures`) | `diagnostico.ts:227`, `:237` |
| **Periódico** | `reloadManifests` cada 60 s (fetch y comparación; no reconstruye paneles según `README.md` iteración 2) | `main.ts:85` |
| | Vigilante de `capa3d` cada 1 s (comprueba que la capa siga en el estilo) | `capa3d.ts:203` |
| **Una vez** | Atlas de árboles (canvas), Three, 3D Tiles, precalentamiento de la inmersión en un momento ocioso | `fotorreal_arboles.ts`; `motor.ts:24`; `buildings.ts:110` |

---

## B.8. Puntos de acople con el optimizador

**Hechos medidos del solver** (benchmark del coordinador: highs-js 1.16 WASM, unos 1.700 candidatos, que corresponde a un corte real de 500 × 500 m):

| Paso | Tiempo |
|---|---|
| Primera etapa (holguras de metas) | 3-10 s |
| Cada punto del frente de Pareto, ya reformulado | 0,5-0,8 s |
| Frente completo de 6 a 8 puntos | ≈ 15 s en total |
| Resolución por punto de referencia (slider de aspiración) | 1-3,5 s |

Durante el barrido llega un resultado cada ~0,6 s. El código de 12e05e9 fija `HIGHS_VERSION = '1.15.4'` (`sim/sector2050/milp.worker.ts:4`). El benchmark usó 1.16, así que hay que confirmar que los tiempos valen para la versión fijada.

**Cómo se aplica hoy un plan del solver** (12e05e9):
- **Solver:** Worker propio (`sim/sector2050/index.ts:20-34`, `milp.worker.ts`). El hilo principal no se bloquea mientras resuelve.
- **Llegada progresiva:** `frente(m, resolverWorker, onPlan)` llama a `onPlan` por cada plan nuevo (`milp.ts:536`). Hoy ese callback **solo agrega un botón** a la lista (`index.ts:145-150`).
- **El 3D se pinta una sola vez, al final del frente:** `elegirPlan(fr.planes[0])` (`index.ts:160`) → `compilar` → `pintar` (`:95-107`) → `aplicar(corte, plan, año)` → `mostrarPlan` → **`setData` de la fuente GeoJSON** (`plan.ts:207-211`).
- **No hay reconstrucción de mallas ni capa Three** para el plan del sector 2050. Las capas MapLibre se crean una vez (`plan.ts:212-226`) y después solo cambian los datos.
- **No hay frecuencia de selección** (las 30 re-soluciones) en 12e05e9. La opacidad `op` actual sale de `prob` (incentivo) y del estado "en obra" (`plan.ts:200`).

### B.8.1 Qué hace el render mientras el solver trabaja

- **El hilo principal queda libre.** Ya se cumple: el solver corre en el Worker (`sim/sector2050/index.ts:20-34`). Nada de `await` sobre el solver dentro de un callback de render.
- **La física es la excepción:** `matrizImpacto` corre en el hilo principal, una vez por corte (`index.ts:71`). Hay que medir `tiempos.fisica` con 1.700 candidatos; si pasa de unos 200 ms, conviene moverla al mismo Worker (estimación **[no verificado]**).
- **El mapa no repinta en reposo** (0 renders/s, `RESUMEN.md`). Un spinner de progreso es HTML o CSS, no una capa que pida `triggerRepaint` en bucle; ese error ya se corrigió en otros módulos (`RESUMEN.md`, "subsuelo, barrio, materia").
- **Mensajes compactos.** Hoy el Worker devuelve `valores` como un objeto nombre → valor (`milp.worker.ts:33-35`). Con 1.700 binarias está bien. No hace falta `Uint8Array` salvo que se mida que el mensaje pesa.
- **Resultados progresivos.** Propuesta: que `onPlan` (`index.ts:145`) también pinte el plan recién llegado, coalescido a como máximo una aplicación cada 250 ms. Con un resultado cada ~0,6 s eso significa pintar cada resultado.
  - En el camino MapLibre actual, cada aplicación es `aplicar` + `setData` de unos cientos a ~1.700 entidades (estimación: decenas de ms en el worker de MapLibre). Es aceptable cada 0,6 s.
  - Con T3 completo (`promoteId` + `setFeatureState`) solo se tocan las entidades que cambian.
  - **Nunca** se reconstruye la geometría por solución.
- **Primera etapa (3-10 s):** no hay plan que mostrar. Basta el texto de progreso del panel (`index.ts:143`) y, si se quiere, la escena base (A).
- **Slider de aspiración (1-3,5 s por resolución):**
  - Se muestra el plan anterior con el rótulo "recalculando".
  - Se aplica un debounce al slider: se resuelve al soltarlo o tras 300 ms quieto.
  - Cada petición lleva un id. Si llega la respuesta de una petición vieja, se descarta. El Worker no puede cancelar una resolución a la mitad: hay que esperarla o terminar el Worker con `terminate()` y recrearlo, como ya se hace con `hp = null` tras un error (`milp.worker.ts:37`).

### B.8.2 De ID a instancia

- El plan es una lista de `Cambio` con `target_id` estable (`tree:new:<sitio>`, `shade:new:<sitio>`, `roof:<bld>:r1`, `seg:<id>`, `lamp:<id>`, `cab:gen:<…>`, `park:osm:<id>`; doc 14 §9).
- **Al cortar:** se crea una ranura por cada objeto o candidato que pueda dibujarse, y se guardan `idDeRanura[]` y `ranuraDeId: Map`.
- **Por plan:** solo se escriben atributos:

| Atributo | Contenido |
|---|---|
| `sel` | visible o no |
| `inicio` y `fin` | años |
| parámetros de `g(a)` | escala por año |
| `frec` | 0..1, de las 30 re-soluciones |

- **Para `remove`** (por ejemplo, cables o estacionamientos): `sel = 0` en la ranura existente, y en A sigue visible por `aNac.y < 0`.
- **En el camino MapLibre:** hoy las entidades llevan `properties.id` (= `target_id`) y `accion_id` (`plan.ts:195-196`), pero `id: undefined` (`:194`). Para usar `setFeatureState` hay que crear la fuente con `promoteId: 'id'` y **mantener en la fuente todas las ranuras posibles**, con `sel` en `feature-state`. Hoy, en cambio, `features()` filtra los objetos no iniciados (`plan.ts:193`).
- **Los dos caminos comparten** `ranuraDeId` y `aplicar(base, plan, año)`.
- **Árboles realistas (Three):** necesitan el atributo por árbol descrito en T1. Hoy un conjunto tiene un solo `uMostrar` (`vegetacion.ts:483-485`).

### B.8.3 A/B y slider de año

| Control | Camino Three | Camino MapLibre |
|---|---|---|
| A/B | Uniforme `uMostrar` (ya existe, `shaders.ts:58`) | Hoy en 12e05e9: `setData` con una colección vacía para A (`plan.ts:208`). Propuesta: `global-state` (desde 5.6.0, verificado en `v8.json`) o la visibilidad de las capas `s50-*`. |
| Año | Uniforme `uAnio` | Hoy en 12e05e9: `aplicar` + `setData` por cada evento `input` (`index.ts:188`). Propuesta mínima: coalescer a un `requestAnimationFrame`. Propuesta completa: `global-state` `'anio'` en `fill-extrusion-height` con `anio_ejec`, `D0`, `Dm` y `T` como propiedades por entidad (desde 5.6.0, verificado en `v8.json`). **[no verificado]** el costo de re-evaluación; hay que medirlo. |

Con las propuestas, mover el slider no reescribe geometría. Hoy sí la reescribe, en el worker de MapLibre.

**Frecuencia como opacidad:**
- **Three:** alpha-to-coverage, que necesita MSAA; está activo salvo con `?sinaa` (`main.ts:41`).
- **MapLibre 5.24:** no hay opacidad por entidad en `fill-extrusion`; llega en 6.20.0. Se usan 3 capas por tramo de frecuencia o se codifica en el color (verificado).

### B.8.4 El LOD nunca alimenta física ni sombra

- **Sombra del optimizador, verificado en 12e05e9:** proyección analítica sobre la geometría de los objetos de `CorteListo`.
  - `calcularSombra(corte, cands, …)` (`sim/sector2050/fisica.ts:180`) usa `enSombraPrisma`, `enSombraPlaca` y `enSombraCopa` (`:84-98`).
  - Las copas de los candidatos vienen de `copaEn` (`candidatos.ts:258`).
  - No lee nada del render.
- **Verificación:** `cielo-comun/calc.ts` con `Obstaculo[]` desde los objetos (doc 14 §11).
- **Ninguno de los dos lee:**
  - mallas Three;
  - `ponerDetalle`;
  - teselas cargadas;
  - 3D Tiles;
  - `queryRenderedFeatures`.
- **Regla para el agente de Jean:** "los cálculos leen `CorteListo` y `Cambio[]`; el render los lee también, pero nunca al revés".
- **Excepción a vigilar:** `ajustarEscenaAFotorreal` (`fotorreal.ts:464-479`), cuyas alturas dependen del LOD de 3D Tiles, ahora también de `__lejos` (`:130-138`). Es solo para la vista.
- **Coherencia, no física:** la copa que dibuja `aplicar` (`plan.ts:115-118`) no es la `copaEn` de la física (§4.4). Hay que corregirla para que el árbol que se ve sea el que se calculó.
- **`querySourceFeatures`** (lo usan `cielo-comun` y la inmersión, `sim/cielo-comun/index.ts:70`, `inmersion/entorno.ts:52`) depende de qué teselas están cargadas y a qué zoom. Esto no es LOD de malla, pero sí es dependencia del render. **Para el sector 2050, la verificación debe construir los obstáculos desde `CorteListo`** (celdas completas más el anillo de 150 m, doc 13 §7.1), no desde las teselas en pantalla.

---

## B.9. Lo que no pude verificar

| Qué | Dónde se comprueba |
|---|---|
| `minZoom` y `maxZoom` reales de `buildings.pmtiles` | Hay que leer `h.minZoom` en `detectOverture` (`buildings.ts:34`). |
| `msConstruir` real de `capa3d` con un corte grande | No hay medición en `capturas/`. Se lee con `__neteo3d.stats()`. |
| Costo de `setGlobalStateProperty` sobre `fill-extrusion` data-driven (re-teselado contra recálculo de arreglos de pintura) y de `setData` con unas 5.000 entidades | Hay que medirlos. |
| Si `snapshot.json` del sector 2050 trae alturas por celda (opción A de §5) | Probablemente solo trae conteos. |
| Fps en GPU integrada | Toda la referencia es la RTX 1000 Ada. Hay que medir en la máquina de la demo (`docs/neteo/PLAN.md:195` ya lo pide). |
| Banderas de tippecanoe para la opción B | No las revisé. |

---

# Parte C. Acople: una sola línea de tiempo

## C.1 Qué pasa desde que el usuario corta

Los tiempos marcados "medido" vienen de P2 o de A.2 (corte de ~1.700 candidatos). Las acciones de render remiten a la parte B (T1 = ranuras de instancia por ID, T2 = año y A/B en el shader, T3 = el plan en MapLibre nativo).

| t | Solver o física (Worker) | Render (hilo principal) |
|---|---|---|
| 0 | El usuario cierra el polígono | Se dibuja el borde del corte |
| +75 ms | Cortar (P2, medido) | Se reservan las **ranuras** de todos los candidatos dibujables (T1): `idDeRanura[]` y `ranuraDeId`, con `sel = 0` |
| +0,3 s | Candidatos, reglas y matriz de impacto (P2: ~230 ms la matriz) | Vista A (hoy), sin cambios |
| +0,3 → ~10 s | Etapa 1, holguras (≤ 10 s) | Rótulo HTML "buscando lo mejor posible con estas metas…". **El mapa no repinta en reposo** (B §8.1) |
| ~10 → ~16 s | Pagos (2 × ≤ 5 s) | El primer plan (max ADAPT) llega como `Uint8Array` de selección por ranura y se aplica con `actualizarPlan` (T1) o con `setFeatureState` (T3). Se muestra como "provisional" |
| ~16 → ~21 s | Frente: un punto cada **~0,7 s** (medido) | Cada punto se dibuja en el gráfico del frente. El 3D se actualiza **como máximo cada 250 ms** (coalescer) y nunca reconstruye geometría |
| al soltar el slider | Wierzbicki (1,2-3,3 s medido) | Se sigue mostrando el plan anterior hasta que llega el nuevo, que se aplica como escritura de atributos |
| al elegir un punto | Plan elegido con `z_f` binaria (≤ 10 s, A1) | Si cambia, se actualiza solo lo que cambió. Los residentes que cumplen el ruido pasan de "hasta N" al conteo exacto |
| en segundo plano | Frecuencia de selección (~20 s), curva, contrafactuales RS (A2), Monte Carlo | La frecuencia se pinta como opacidad (T2: alpha-to-coverage en Three; en MapLibre, color o 3 capas, B §8.3) |
| slider de año o A/B | Nada | Solo uniformes y `global-state` (T2). Sin resolver y sin reconstruir |

**Estado hoy (`12e05e9`), lo que esta tabla corrige:**
- El plan se dibuja solo en MapLibre, con `setData` sobre capas creadas una vez (`sim/sector2050/index.ts:95-107`, `:160`; `plan.ts:207-211`). Eso está bien: no se reconstruye nada.
- El frente ya llega por partes (`onPlan`, `milp.ts:536`), pero solo agrega botones (`index.ts:145-150`) y el 3D se pinta al final. Hay que **pintar cada plan al llegar**, como máximo una aplicación cada 250 ms.
- El slider de año corre `aplicar` + `setData` en cada evento `input` (`index.ts:188`). Hay que pasar a `global-state` (T2) o, como mínimo, agregar debounce.
- `matrizImpacto` corre en el hilo principal (`index.ts:71`). Son ~230 ms medidos por P2: conviene moverla al Worker.

## C.2 Reglas que hacen que las dos partes encajen

1. **Un solo identificador de punta a punta.** Las columnas `x` del MILP llevan el ID del candidato (`cand:<objeto>:<opción>`, más `@b` si hay tramos). El `Cambio.target_id` del plan sale de ese ID (doc 14 §9), y la ranura de render sale del `target_id`. El Worker devuelve la selección **en el orden de las ranuras**, así que el hilo principal no traduce nombres.
2. **El solver nunca lee el render y el render nunca alimenta al solver.** La física lee `CorteListo` y la geometría exacta. El LOD, las teselas, 3D Tiles y `querySourceFeatures` son solo vista (B §8.4).
3. **Un Worker para el solver y otro para la física y el Monte Carlo** (o una cola con prioridad). El hilo principal solo aplica atributos.
4. **Cada mensaje del Worker lleva el número de secuencia** de la petición que lo originó. El hilo principal descarta los resultados viejos (C.3).
5. **La copa que se dibuja es la que se calculó.** Hoy el render usa `copa()` fija (`plan.ts:115-118`), mientras la física usa `copaEn` con los parámetros del catálogo (`fisica.ts:61-65`): el árbol que se ve no es el que dio sombra. Hay que llamar a la misma función desde el render (unos 5 minutos de trabajo, solo en el render).
6. **Los números y el 3D salen del mismo `Uint8Array`.** El panel de indicadores y el 3D se actualizan en el mismo cuadro: así nunca se contradicen (criterio del doc 14).

## C.3 Cancelar

`run()` bloquea el Worker: no hay forma de interrumpirlo desde afuera sin un callback.

- **Etapas de hasta 3 s** (frente, slider): se deja terminar y se descarta el resultado por número de secuencia.
- **Etapas largas** (etapa 1, plan elegido, segundo plano): si el usuario cambia el corte o los parámetros, se hace `worker.terminate()` y se crea un Worker nuevo. El WASM queda en la caché del navegador, pero **el costo de recarga no está medido**.
- **Alternativa:** la API trae callbacks con `event.interrupt()` (`types.d.ts`, sección de callbacks MIP). El Worker puede revisar un `SharedArrayBuffer` con la bandera de cancelación. Eso necesita aislamiento entre orígenes (COOP/COEP) en el servidor: **verificar** si el despliegue lo permite.

## C.4 Criterios de aceptación del conjunto

1. En un corte real de ~1.400 candidatos (el de P2), el frente de 6 puntos termina en **≤ 25 s** en la máquina de la demo, y el primer plan provisional aparece en **≤ 12 s**.
2. Mover el slider de referencia entrega un plan en **≤ 4 s**. Mover el slider de año o el A/B no dispara ninguna resolución ni reconstrucción, y se mantiene ≥ 30 fps (en la GPU de la demo).
3. Durante el barrido del frente, el 3D no baja de 30 fps y no se crea ninguna geometría nueva: el conteo de `geometries` en `renderer.info` queda constante.
4. El conteo exacto de residentes que cumplen el ruido del plan elegido coincide con el recálculo por fachada (criterio 4 del doc 14).
5. Con `|conRS| ≤ 3`, el plan con la enumeración de A2 da el mismo valor que la disyunción `x⁰/x¹` (resuelta sin límite de tiempo, en una prueba fuera de línea).
6. Toda resolución que topa el límite muestra su gap en la interfaz.

## C.5 Lo que no está medido

- **Tiempos en el navegador** (Worker) y en la máquina de la demo. Lo medido es Node 26 en un notebook de 8 núcleos. highs-js es de un solo hilo, así que los núcleos no cambian el tiempo de una resolución, pero sí permiten Workers en paralelo.
- **Forma del frente con datos reales** (A.2, primera advertencia).
- **Horizonte rodante** para ventanas largas (A5).
- **Costo de recargar el Worker** al cancelar (C.3).
- **Dos fondos en dos etapas** (doc 14 §8.5): no se midieron. Con F = 4 son 16 escenarios × las binarias elegibles. Por lo visto en A.2 es probable que no quepa en el navegador: **usar el respaldo del doc 14** (cada fondo como llave determinista) para el pitch.
