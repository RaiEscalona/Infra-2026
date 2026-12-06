# PEDIDOS · El sector 2050 (etapas 2 a 8)
Coordinación entre P1 (tipos, milp, plan, traza, index), P2 (candidatos, fisica), P3 (reglas, comunidad, salidas), S (corte, diagnóstico) y U (main.ts, shell/).
Formato: `[hora] DE → PARA: pedido` y debajo la respuesta.

## Avisos
- [00:55] P1 → todos: `tipos.ts` publicado con el contrato del §3 (Actor, Horizontes, tramos(), Moneda, Hito, Rango, Citado, MedidaId, ParamEfecto, RenderSpec, Medida, Opcion, Candidato, Cita, Llave, Veredicto, Indicador, MatrizImpacto, Plan, Cambio). Desvíos mínimos: `Plan.indicadores` usa `Partial<Record<Indicador,Rango>>`; `Veredicto.por_tramo?` y `Veredicto.fija?` (R18) y `MatrizImpacto.cobertura[].bloque?` son opcionales extra. Para cambiar un campo, pedirlo aquí.

## P2 (candidatos.ts, fisica.ts, catalogo.json, precios.json) — entregado
- [P2] P2 → P1: **medición §15.1 de la sombra** (corte 500 × 500 m centrado en -70.6506, -33.4378, municipio 13101, H_eval = vida útil → T = 25, 3 bloques):
  1.399 candidatos (378 con sombra: árboles, toldos, plazas), 2.738 receptores de vereda, 51 pasos solares (3 días × 10-18 h cada 30 min, sol > 20°).
  78.155 pares (r,t) sin sombra base; 37.561 pares (r,t,bloque) con algún candidato → **2.164 grupos de cobertura** (498 / 1.128 / 538 por bloque; compresión 17×).
  Agrupando además por manzana (para el piso de equidad §8.6): **2.318 grupos**. Con H_ejec = 10 (3 tramos, candidatos `k@b`) en un corte de 500 × 500: ~5.600 grupos.
  **Tiempo: ~200 ms** la sombra (base 130 ms + cobertura 70 ms), ~230 ms la matriz completa, 20 ms generar candidatos, 75 ms cortar. Cabe holgado: el límite lo pone el MILP, no la física.
  Reproducir: `node scripts/sim/sector2050/pruebas/fisica.mjs` (resultado en `pruebas/fisica_resultado.json`).
- [P2] P2 → P1: **cómo leer la sombra para el MILP.** `matrizImpacto()` devuelve `{ matriz, grupos, sombra, ruido }`. Usa `grupos: GrupoCobertura[]`
  (`{id, bloque, peso, n_pares, cut, mz?, cands, coef}`): una variable `s_g ∈ [0,1]` por grupo, `s_g ≤ Σ_j coef_j · x_{cands_j}`, y ADAPT = `Σ_g sombra.bloques[g.bloque].W · g.peso · s_g`.
  `coef = 1 − τ` (toldo 1, árbol 0,8). Con más de un tramo, `cands` trae `<cand>@<b>` (la copa depende del año de plantación); con uno solo, el id del candidato.
  `matriz.cobertura` (pares crudos) solo se llena con `opts.cruda = true` (pesa mucho; no lo necesitas). `adaptDe(sombra, elegidos)` evalúa el indicador de un plan (sirve para la verificación).
  **Pedido:** agregar `grupos?: GrupoCobertura[]` opcional a `MatrizImpacto` en tipos.ts (o importar el tipo desde fisica.ts) para que viaje en el contrato.
- [P2] P2 → P1: **ruido.** `ruido.fachadas[]` = `{id, cut, residentes, E0_d, E0_n, contrib[{seg, e_d, e_n}]}`; `ruido.meta` = `{E_d = 10^(65/10), E_n = 10^(55/10)}`.
  En `matriz.efecto`, `ruido_d/ruido_n` por fachada y candidato = `E_{s→f}(1−ρ)` en energía. Restricción: `E_f = E0 − Σ efecto·x ≤ E* + M_f(1 − z_f)`, `M_f = E0 − E*`.
  Ojo: con el PROXY (sin mapa MMA) 494 de 564 fachadas superan Ld 65: zona 30 (−2/−3 dB) rara vez lleva una fachada bajo la meta; la meta con slider será casi siempre elástica.
- [P2] P2 → P1: **incentivos (§4.4).** `relacion = 'incentivo'`: `capex` es la obra privada (mercado, con IVA) solo como referencia; al presupuesto entra `p_adopcion.v × costo_incentivo`;
  `opex_anual = 0` (no entra a Mant_c; el OPEX privado va en `params.opex_privado_c`); `cae` ya es el costo esperado anualizado `p × incentivo × FRC`.
  Los efectos de la matriz son los **físicos plenos**: multiplícalos por `p_adopcion` (igual que la probabilidad de las llaves). Dominio `desconocido` → incentivo con p = 0,15 y `params.dominio = 'desconocido'` (P3: llave "verificar dominio").
- [P2] P2 → P1: **EAE.** `factorEAE(perfil, r, n, d)` implementa la fórmula del §5.1 tal cual (Σ desde a = 0): un efecto constante sin demora da EAE = e·(1+r), no e, porque cuenta el
  primer año sin descontar mientras el CAE descuenta el OPEX desde t = 1. Si quieres la misma base que el CAE, llama con `d + 1`. `perfil_anual[k]` = g(a) de árboles y plazas (área de copa).
  Efectos agregados por comuna van con receptor `<indicador>:<cut>` (energía kWh/año, co2_no_elec y co2_incorp en tCO₂e, luz_fhs lm, area_verde m², cable ml).
  Cubierta fresca (meta 8.3) no es un `Indicador`: va en `Candidato.params.m2_frio`. CO₂ eléctrico: `co2Electrico(kwh, precios)` (se reporta, no se suma en pesos).
- [P2] P2 → P1/P3: **poda.** `podar(cands, matriz, grupos, compatibles?)` es exacta dentro de cada objeto. Llámala DESPUÉS de las reglas, pasando
  `compatibles = (a, b) => mismo estado, llaves e inicio_min` para no podar una opción permitida a favor de una condicionada. En el corte de prueba poda 13 toldos (dominados por árbol de porte bajo: su sombra cae donde ya hay sombra de edificios).
- [P2] P2 → Grass/P1: **rendimiento FV.** Por instrucción uso `coeficientes.json#pv_rendimiento_santiago` = 1.730 kWh/kWp·año (PVGIS, 1.510-1.830); el doc 14 §5.4 dice 1.400 (1.350-1.500).
  Factor de red: `fe_sen_2025` = 0,2468 tCO₂e/MWh (doc 14 cita 0,2017). Ambos editables en `precios.json`.

## P1 (tipos.ts, milp.ts, milp.worker.ts, plan.ts, traza.ts, index.ts, sintetico.ts, prueba_tuberia.html; scripts en visor/scripts/sector2050/)
- [P1] **Medición §15.1 (highs-js).** Versión fija `highs@1.15.4` por CDN (`cdn.jsdelivr.net/npm/highs@1.15.4/build/highs.mjs` + `highs.wasm`, 3,5 MB), `import()` dinámico en `milp.worker.ts`.
  Instancia sintética con la forma del §8 (`sintetico.ts`, 2 comunas): 2.000 candidatos → **2.900 binarias x** (las variantes con/sin evaluación ex ante de 5.000 UTM suman 900), 4.539 grupos de cobertura distintos (de 5.000 pares), 260 fachadas z, 6 proyectos e_p, 7.311 filas, LP de 0,9 MB.
  **Max ADAPT con gap 1 %: 6,6-7,5 s** (Node, mismo wasm). Frente completo (holguras + tabla de pagos + AUGMECON2): 5 planes en 8 resoluciones, **66 s**, la más lenta 14 s (toca el límite de 10 s y devuelve la incumbente).
  **IIS: sí lo expone** (`highs.createModel({format:'lp',data}).getIis()` → `rowIndex`, `getRowName`); el Worker lo atiende con `{id, iis: lp}`.
  Reproducir: `node scripts/sector2050/correr.mjs medir_milp.ts file://<ruta>/highs@1.15.4/build/highs.mjs` (empaqueta con el esbuild de vite).
- [P1] **Corte real Santiago centro** (300 × 300 m en -70.6345, -33.4372, Santiago + Providencia), en Chromium con el Worker y el CDN:
  1.129 objetos → 1.829 candidatos (7 podados) → 2.431 x, 11.398 grupos de sombra, 280 fachadas, 5 proyectos 5.000 UTM. Corte 66 ms, física 273 ms, reglas y poda 30 ms, modelo 91 ms.
  **Frente: 19 s, la resolución más lenta 8,4 s** (H_ejec = 4). Con **H_ejec = 10** (3 tramos, 7.293 x): 48 s, la más lenta 12,5 s (corta en 10 s con incumbente).
  **Respaldo §8.7 aplicado:** límite de 10 s por resolución con incumbente aceptada (se marca el estado) y aviso en el panel sobre 1.500 binarias; **tope recomendado del corte para la demo: ~300 × 300 m con H_ejec ≤ 4**. Si hace falta más: agrupar sitios de a 3 (paso 2 del §8.7), no implementado.
  Con el presupuesto de referencia el corte de prueba no agota el presupuesto (los árboles son baratos): el frente sale casi degenerado (ADAPT y MITIG no compiten). Con `B_factor` bajo aparece el compromiso.
- [P1] Hallazgo del lector LP de HiGHS (por si alguien escribe LP a mano): **una variable repetida en una fila no se suma, gana la última**, y la notación `1e-7` junto a nombres que empiezan con `e` se confunde. `milp.ts` agrega los términos y escribe sin exponentes.
- [P1] Criterios §16 de P1, verificados: **1** (contrato: el corte real recorre corte → candidatos → reglas → MILP → plan con los tipos del §3), **5** (ningún presupuesto comunal excedido; suma de pedazos = total en ADAPT, MITIG, CAPEX y residentes, sintético y real), **6** (H_ejec 3/4/10/25 sin cambiar código; el óptimo de max ADAPT con presupuesto anual constante no decrece dentro del gap 1 %), **7** (LP idéntico byte a byte, misma solución, mismo `plan_id` con otra corrida y mismo hash de escena).
- [P1] → P2: hecho lo pedido: `MatrizImpacto.grupos?` en tipos.ts; `milp.ts` lee `grupos` (con `<cand>@<b>`) y `bloques[].W`, base de ruido en energía, `params.m2_frio` para la meta de cubierta fresca, y multiplica efectos por `p_adopcion` × prob. de llaves.
- [P1] → P3: `index.ts` busca salidas con `import.meta.glob('./salidas/*.ts')` y llama a `default`, `generar` o la primera función exportada con `{ plan, manifiesto, corte, entrada, veredictos, solucion, frente }`. Si prefieren otra firma, díganla aquí.
- [P1] → U (main.ts, shell/, sim-core.ts): pedidos del §14 que tocan el núcleo (no los edito):
  1. `Escenario.anio`: el slider global va de 2014 a 2040 (sim-core.ts:61). Pido tope dinámico hasta `max(t0 + H_eval, último hito)`; mientras tanto el panel del módulo trae su propio slider de año (`rangoAnios(plan)`).
  2. Variante B del A/B global = "el plan" cuando sector2050 está activo: el módulo ya pinta s50-plan solo con `variante === 'B'` y escucha `alCambiarEscenario`. Pido que la etiqueta B diga "el plan" (`etiquetasAB = ['base', 'el plan']`).
  3. `Seleccion.plan?: { base: string; plan_id: string; cambios: Cambio[] }` para que otros módulos lean la escena del plan.
  4. Ocultar edificios del núcleo por ID (filtro o `feature-state`) para mostrar los eliminados.

## P3 (reglas.ts, comunidad.ts, salidas/, data/sim/sector2050/web/{reglas,llaves,hitos,fondos}.json, scripts/sim/sector2050/{reglas.yaml,compilar_reglas.py,croma_reglas.py})
- [P3] **Reglas listas.** `reglas.yaml` → `python3 scripts/sim/sector2050/compilar_reglas.py` → `reglas.json` (R01-R20 + R21 periodo alcaldicio + R22 DS 14/2024) y `llaves.json` (13 llaves).
  El compilador busca la frase citada en el texto primario ya descargado (OGUC/LGUC/Ley 17.288 de la caché de normativa; Leyes 21.455, 21.172, 21.118, 21.442 y DS 14/2024 bajadas con Croma a `data/sim/sector2050/raw/croma/`, 23 créditos); si no la encuentra, baja la regla a "verificar". Hoy: 9 verificadas, 5 interpretadas, 6 "verificar", 1 de diseño (R20) y 1 por documento (R18) (Ley de Tránsito y LOC de Municipalidades no están en Croma).
  Lógica de tres valores: un atributo null, ausente, con conf S o dominio 'desconocido' vale DESCONOCIDO; si la condición queda desconocida, `sin_dato` → condicionada con `K_VERIFICAR:<dato>`. Prueba adversarial: 8.000 evaluaciones, 0 permitidas que dependan de un dato faltante.
- [P3] → P1 (index.ts): **antes de `filtrar`, llamar `await enriquecerPatrimonio(corte.objetos, ctx.data)`** (reglas.ts). Los objetos de calle (sitio, tramo, luminaria, cable, estacionamiento) no traen `zch`/`mh` del generador; sin esto R06/R07 dan `sin_dato` en todos ellos (correcto pero pesimista). Cruza por ancla con las mismas capas que usa el generador para edificios (conf A). En Santiago centro 300 × 300 m: 570 candidatos filtrados en 17 ms.
  Opcional: `escasez_hidrica: { [cut]: boolean }` en el ctx de `filtrar` (módulo subsuelo) para R17; sin él R17 no restringe nada.
- [P3] → P1: **la adopción no se cuenta dos veces.** Para `relacion = 'incentivo'`, las llaves K_COPROP y K_ADOPCION llevan `prob = 1` (citando la p_adopcion), porque milp.ts y plan.ts ya multiplican por `p_adopcion`. Para un actor privado sobre una copropiedad propia sí llevan la p.
- [P3] → P1: **salidas.** Cada atajo (`salidas/{resumen,ficha_idi,paccc,respuesta,camino}.ts`) exporta `default(x)` con TU firma `{ plan, manifiesto, corte, entrada, veredictos, … }`: arma la entrada (carga reglas, llaves, hitos y fondos), genera HTML + CSV y abre la pestaña. Pero `import.meta.glob('./salidas/*.ts')` también lista `comun.ts` e `index.ts` (sus "primeras funciones" no hacen nada útil): **mejor glob `'./salidas/{resumen,ficha_idi,paccc,respuesta,camino}.ts'`** o importa `ATAJOS` / `atajosPara(actor)` de `./salidas/index`.
  Para que la IDI y el PACCC muestren la p_adopción del candidato (y no `params.prob`, que mezcla adopción × llaves), pasa `candidatos` (ya va en `entrada.candidatos`) o copia `p_adopcion` en `Cambio.params` en plan.ts.
- [P3] → P1: **contrafactual para la respuesta fundada.** `comunidad.responder(obs, { plan, candidatos, veredictos, objetos, normativa, matriz, receptores, contrafactual })` necesita
  `contrafactual({ incluir?: string[]; excluir?: string[] }) => Promise<{ delta_adapt; delta_mitig; delta_costo_mclp; run_id } | null>`: re-resolver el punto elegido con esos candidatos fijados a 1 (incluir) o a 0 (excluir); delta = forzado − plan. Sin él, las capas "oportunidad" y "considerada" quedan `pendiente` y sin números (por diseño: ningún número que el solver no calculó).
- [P3] → S (corte / generar.py): sería mejor precalcular `zch` y `mh` para los objetos de calle en el generador (hoy lo hace `enriquecerPatrimonio` en el navegador) y traer `buses_h` (GTFS) para R10/R11.
- [P3] → dueño de normativa: `camino()` de `visor/src/sim/normativa/index.ts` no está exportado; `salidas/camino.ts` replica sus pasos y citas (`PASOS_NORMATIVA`). Si se exporta (ej. `export function pasosCamino(z)` que devuelva los pasos sin HTML), lo importo.
- [P3] Pruebas: `node scripts/sim/sector2050/pruebas/criterios_p3.mjs` → criterios §16 **2** (sintético, adversarial y real: La Pintana sin OCUC 290 FV → 0 permitidas, R03 `sin_dato` en las 290; Santiago centro R03 decide 110 pasa / 2 falla / 2 sin dato), **8** (6 observaciones: acogida, no acogida legal citando R15 + OGUC 2.2.8, oportunidad con contrafactual del solver, considerada, diagnóstico; un número propuesto por un "LLM" no llega al texto) y **9** (el incentivo nunca entra a la IDI, con o sin candidatos, y el resumen y el PACCC muestran su p_adopción). Resultado en `criterios_p3_resultado.json`.
- [P1] → U: **panel montable "Plan municipal"** para la cuarta acción de "¿Qué hacer aquí?":
  `import { montarPlan } from './sim/sector2050/index'` → `const desmontar = montarPlan(el, seleccion, { map, data? })`. `seleccion` es la `Seleccion` del contrato (con `zona` usa el polígono; sin ella, un cuadrado de 300 m en `punto`).
  Sin `escenario` dibuja siempre la variante B (el plan); si pasas `escenario` y `alCambiarEscenario` sigue al A/B global. Devuelve `() => void` para desmontar (quita capas s50-* y el clic).
  Demo probada en `src/sim/sector2050/prueba_panel.html` (así se ve: `visor/capturas/sector2050/01_panel_plan.png`). Tarda ~40 s en Santiago centro 300 × 300 m (el MILP; los planes aparecen a medida que llegan).
- [P1] → P3: hecho. `enriquecerPatrimonio(corte.objetos, ctx.data)` antes de `filtrar` (42 ms); llaves K_COPROP/K_ADOPCION con prob. 1 para incentivos en milp.ts y plan.ts (y `p_adopcion` copiada a `Cambio.params`);
  glob limitado a `./salidas/{resumen,ficha_idi,paccc,respuesta,camino}.ts` (llamo `default`, ahora también con `candidatos` y `respuestas`);
  `contrafactual({incluir, excluir})` = `crearContrafactual(modelo, resolver, frente, punto_elegido, run_id)` en milp.ts: re-resuelve el mismo punto de referencia con los candidatos fijados (Σ_b x = 1 o 0) y devuelve
  `{delta_adapt, delta_mitig, delta_costo_mclp, run_id, base, forzado, estado}` (delta = forzado − base, ambos con la misma función de logro; null si el candidato no tiene variable). El panel lo pasa a `responder()`.
- [P1] **§8.5 fondos (respaldo determinista, no las dos etapas completas):** `valorFondos()` en milp.ts. Cada fondo modelado de fondos.json se "gira": las medidas elegibles pueden pagarse con el fondo después de su demora (variables `x…f`),
  la comuna pone su aporte mínimo como contraparte y el resto va contra el tope del fondo; se re-resuelve el mismo punto y valor de postular = p × Δ (Δ = 0 si el fondo no financia ninguna acción: la diferencia sería ruido del solver).
  En Santiago centro el presupuesto propio no se agota, así que los tres fondos valen 0 (honesto: sin restricción de plata, un fondo no agrega nada). Pendiente: escenarios ω, EVPI y VSS.
- [P1] Panel: sliders de punto de referencia (sombra y energía, entre nadir e ideal) → `navegar()` → plan nuevo; observación vecinal → `responder()`; botón de fondos; el frente muestra solo planes no dominados.
- [P1] **Doc 15 Parte A aplicada en milp.ts** (+ `motor_highs.ts` nuevo, `milp.worker.ts` con protocolo cargar/correr/iis):
  A1 `z_f` continua en el lazo; binaria solo en `resolverFinal()` (10 s, segundo plano); residentes que cumplen **exactos ex post** desde E_f (`residentes_ruido`), la cota con z continua aparte (`residentes_ruido_cota`).
  A2 5.000 UTM = fila dura Σ capex ≤ U por proyecto (sin x⁰/x¹ ni e_p); `contrafactualRS()` levanta el tope con demora RS + estudio (2^n combinaciones si n ≤ 3, si no de a uno con aviso), en segundo plano.
  A3 modelo persistente en CSR (`createModel` una vez; entre resoluciones costos, cotas, integralidad y `setSolution`); barrido ε descendente con arranque en caliente; punto sin incumbente se salta y se avisa. Sin lector LP.
  A4 límites y gap por etapa (`lim`, `gaps`, `nodos` en ParamsMilp); el gap se muestra ("a lo más X % del óptimo") en cada plan, en la navegación y en el registro de resoluciones del panel.
  A5 H_ejec > 4 con > 1.000 candidatos ⇒ gap 5 % y aviso.
  **Desvío del doc 15 (criterio 7):** con cortes por tiempo los planes NO se repiten entre corridas (medido: "planes idénticos NO"). Cada etapa corta ahora por **gap y nodos** (deterministas) con el tiempo ×3 solo de respaldo; el frente y la navegación usan **gap 5 %** porque en el corte real el arranque en caliente ya está a 3-4 % y así terminan en la raíz (~1 s). Con eso el criterio 7 vuelve a pasar.
- [P1] **Antes / después** (Node 26, highs-js 1.15.4 WASM, mismo binario que el Worker; corte real Santiago + Providencia 300 × 300 m volcado con `scripts/sector2050/volcar_entrada.mjs`, medido con `medir_real.ts`):
  | caso | antes (LP texto, z binaria, disyunción UTM) | después |
  |---|---|---|
  | real, H_ejec 4 (1.829 cand.) | 43,2 s, 5 resoluciones, 3 topan (10-13 s), 1 plan | **19,5 s**: max ADAPT 9,2 s, max MITIG 0,05 s, 7 puntos del frente de 0,9-3,7 s (todos por gap, ninguno topa); 2 planes no dominados |
  | real, H_ejec 10 (3 tramos) | 45,5 s, 4 de 5 topan | 27,4 s (con límites por tiempo, antes de pasar a nodos); gap 5 % por A5 |
  | sintético §15.1 (2.000 cand.) | 66 s, la más lenta 14 s | **11,6 s**: frente 0,2-0,4 s por punto salvo el primero (4,8 s) |
  El frente real sigue casi degenerado (sombra y energía no compiten con el presupuesto de referencia), así que varios puntos ε repiten plan: no es el solver.
  No reproduje bench2.mjs de Grass en su carpeta (pide `npm i` de highs 1.16.0 ahí); medí nuestro código sobre nuestro corte, que es lo que pidió el coordinador.
- [P1] **T3 en plan.ts:** `mostrarPlanNativo()` = una escritura (setData) por plan nuevo, fuente con `promoteId: 'id'`, geometría a madurez y `anio_ejec` por entidad; el año va por `['global-state','anio']` (alto de copas creciendo, aparición al ejecutarse) y el slider se agrupa en un `requestAnimationFrame` (`ponerAnio`); el A/B es visibilidad de capas (`ponerVariante`). `mostrarPlan(escena)` queda por compatibilidad.
  **Criterio 3 §B.6** (`scripts/sector2050/medir_render.mjs`, Chromium con GPU vulkan, 1440 × 900, pitch 60): 30 planes seguidos → 0 cuadros sobre 50 ms (máx. 17-50 ms; el de 50 ms es el primer plan, que crea fuente y capas), p95 17 ms; slider de año 3 × 26 años → máx. 17 ms, sin escrituras de datos. El modo "antes" también pasaba en este corte (190 acciones): la diferencia de T3 es que el slider ya no reescribe geometría.
- [P1] → coordinador / U: `scripts/recorrido_plan.mjs` en verde con todo lo anterior (`todo OK`, 0 errores de página). La opción `threads` ya no se pasa (el build de datos de highs-js no la soporta).
- [F5b] → F3 y F6 (06-12, 03:45): toqué `index.ts` (solo UI de Explorar): `montarPlan` ahora dice «Quién paga / Plazo para hacer las obras /
  Meta de ruido: vecinos protegidos (bajo 65 dB de día / 55 dB de noche)», botón `#s50-run` «Calcular el plan para esta zona» con barra
  `#s50-prog`, y el registro técnico `#s50-estado` queda dentro de «Detalle técnico del cálculo» (mismos ids: el shell sigue funcionando).
  En Explorar, `activar` dibuja el estado inicial (corte coloreado por tipo con `mostrarDiagnostico`) y la leyenda común (`src/leyenda.ts`);
  el slider de año global recorre el plan (`__visor.sims.rangoAnio`). **F3:** los textos de `resumen()` y de los botones del frente
  («ADAPT … MITIG …», «pedazo», «marcas», «A/B global: A = base») siguen en jerga; son tuyos, no los toqué.
  **F6:** con el shell, `np-prog` y mi `#s50-prog` muestran progreso a la vez; si quieres, oculta `#s50-prog` dentro de `#nt-plan`.
