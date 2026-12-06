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
