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
