# 17 · Implementación del doc 17 de Grass (G17)

Fecha: 6-dic-2026. Agente G17. Base: `17_datos_fuentes_y_pruebas_grass.md` (secciones 1 a 6) y partes C, D y F. Sin commits: el coordinador sincroniza.

## 1. Tabla de decisión (síntesis §1-§2)

| # | Cambio | Archivo | ¿Tiene sentido? | ¿Aplicado? |
|---|---|---|---|---|
| 1 | f_inv real por comuna (SINIM IADM22) | `generar.py`, `parametros.json` → `comunas.json` | Sí: el pozo estaba ×3-6 sobre el dato real | **Sí** (descarga real, A por comuna) |
| 2 | Mantención por comuna (ITER008/MAVM) | ídem | Sí | **Sí** (A en 33 comunas, B con mediana en 10) |
| 3 | FRIL no disponible en comunas urbanas | `fondos.json`, `milp.ts`, `index.ts`, `reglas.yaml` | Sí: regla A (Res. 694/2026) | **Sí**, con el motivo en el panel y en la regla R19c |
| 4 | Tope PMU 2.500 UTM | `fondos.json`, `milp.ts`, `ficha_idi.ts`, `reglas.yaml` | Sí (B, proyecto de ley) | **Sí**; el tope duro del MILP pasó de 5.000 a 2.500 UTM (ver dudas) |
| 5 | Ruido: Ln − Ld 8 → 5 | `precios.json` | Sí (medido 5,5 en 12 estaciones) | **Sí (solo c)**. (a) ángulo por tramo y (b) buses: no |
| 6 | `buses_h` por tramo desde GTFS DTPM | `generar.py` | Sí | No (tiempo; es un paso nuevo del generador) |
| 7 | Tarifa BT1 Enel 237 CLP/kWh | `precios.json` | Sí | **Sí** (A) |
| 8 | FV 1.400/1.500/1.730 kWh/kWp | `precios.json` | Sí | **Sí** (B) |
| 9-11 | CAPEX zona 30, LED, plaza | `catalogo.json` | Sí, pero conviene homogeneizar IVA/GG primero (§5.1) | No |
| 12 | Carbono incorporado (EPD) | `precios.json` | Sí | **Sí** (B/C) |
| 13 | Horas de alumbrado 4.155 (3.970-4.282) | `precios.json` | Sí | **Sí** (B) |
| 14 | Altura de árbol OSM 7,5 m | `parametros.json`, `corte.ts` | Sí | **Sí** (B; antes 8 fijo en código) |
| 15 | UTM | `precios.json`, `reglas.yaml`, `milp.ts` | Sí | **Sí**: moneda 72.802 (dic-2026); umbrales con 69.542 (dic-2025) |
| 16 | Hitos (línea base, NDC) | `hitos.json` | Sí, pero en t/hab y Mt nacionales: falta la traducción al corte | No |
| 17-18 | Censo `n_edad_0_5`, `n_techo_liviano` | `generar.py` | Sí | No (falta la tabla de vivienda del Censo) |
| 19 | Aporte EP de las 52 comunas | `parametros.json`, `fondos.json` | Sí | **Sí** (A) |
| 20 | p_adj EP 0,40 con fuente | `fondos.json` | Sí | **Sí** (B) |
| 21 | Fin del periodo 2028-12-06 | `reglas.yaml` | Sí | **Sí** (A) |
| §2 | R19 verificada; nuevas R19b (PMU) y R19c (FRIL) | `reglas.yaml`, `compilar_reglas.py` | Sí | **Sí**, con extracto leído del PDF primario |
| §2 | R09-R17, R21 verificadas | `reglas.yaml` | Sí | No: piden texto local (BCN XML ahora pide API-KEY: 401) |

## 2. Qué cambió en el código y los datos

- `scripts/sim/sector2050/sinim_presupuesto.py` (nuevo, desde `item1_sinim.py`): baja 16 indicadores SINIM de las 52 comunas de la RM, 2023-2025, a `data/social/indicadores/sinim_presupuesto_rm.csv` (2.496 valores, HTTP 200, sin login).
- `generar.py`: `inversion_anual_ref_mclp` = promedio 2023-2025 de IADM22 × IADM15 (solo la parte con recursos propios, para no contar dos veces el PMU y el EP que modela `fondos.json`), conf A. `mantencion_anual_ref_mclp` = promedio de ITER008 en los años con CLP/m² plausible (500-20.000), conf A. Si falta: respaldo con `f_inv = 0,035` o `mant_clp_m2_anio = 4.100` (medianas del Gran Santiago, conf B). `inversion_src` y `mantencion_src` dicen de dónde sale cada número. Se regeneró la escena: snapshot `s2050-823fc262245a9d9a`.
- `corte.ts`: la procedencia `{v, src, conf}` del presupuesto y la mantención ya no está fija en "S (SUPUESTO)": la lee de `comunas.json`. Altura de árbol desde `parametros.json`.
- `fondos.json` 1.1.0: FRIL con `elegibles_cut` (18 comunas rurales) y `no_elegible_motivo`; PMU con tope 2.500 UTM (B) y monto típico 156 MM; EP con tope A, aporte de las 52 comunas (A), p = 0,40 (B), tope de ejecución directa 6.000 UF.
- `milp.ts`: parámetros nuevos `umbral_rs_utm` (2.500 por defecto) y `umbral_rs_fuente`; `utm_clp` = 69.542. Los tres lugares que usaban `5000 *` usan el umbral. `valorFondos` devuelve `no_disponibles` con el motivo, y el fondo solo financia candidatos de comunas elegibles.
- `index.ts`: el panel de fondos muestra "FRIL: no disponible. <motivo>"; los textos de "5.000 UTM" usan el umbral.
- `salidas/ficha_idi.ts`: muestra los dos umbrales (NIP 5.000 y PMU 2.500) y la columna nueva `sobre_2500_utm_pmu`.
- `reglas.yaml` y `compilar_reglas.py`: nueva fuente `pdf:<nombre>` (lee con pdftotext los PDF bajados a `data/sim/sector2050/raw/textos/`: NIP 2026, glosa PMU, Res. 694 FRIL). R19 pasa a verificada; R19b y R19c nuevas y verificadas.
- `precios.json`: UTM, tarifa BT1, FV, horas de alumbrado, carbono incorporado y Ln − Ld, cada uno con fuente y confianza.
- `visor/scripts/sector2050/medir_fondos.ts` (nuevo): mide antes y después el presupuesto, el plan y los fondos. `volcar_entrada.mjs` acepta `PUERTO`.

## 3. Antes y después

**Presupuesto por comuna (`comunas.json`, MM CLP/año):**

| Comuna | Inversión antes (S) | Inversión ahora (A) | Mantención antes (S) | Mantención ahora (A) |
|---|---|---|---|---|
| Santiago | 25.263 | **4.064** (÷6,2) | 3.524 | **8.052** (×2,3) |
| Providencia | 25.140 | **11.216** (÷2,2) | 4.357 | **5.051** |
| Ñuñoa | 11.386 | 1.887 | 961 | 5.513 |
| La Florida | 23.438 | 2.866 | 1.977 | 6.831 |
| La Pintana | 6.182 | 2.642 | 1.134 | 902 |

**Corte de Santiago centro** (300 × 300 m en −70,6345 / −33,4372, Santiago + Providencia, H = 4 años; `volcar_entrada.mjs` + `medir_fondos.ts`):

| | Antes | Después |
|---|---|---|
| Presupuesto que ve el optimizador (ventana) | Santiago 207,3 + Providencia 241,3 = **448,6 MM** | 33,3 + 107,7 = **141,0 MM** (−69 %) |
| Capacidad de mantención (anual) | 7,2 + 10,5 MM | 16,5 + 12,1 MM |
| Tope sin evaluación ex ante por proyecto | 5.000 UTM = 348,8 MM | 2.500 UTM = 173,9 MM |
| Frente (sombra, energía M$/año, CAPEX M$) | (3.318; 47,6; 112) · (1.306; 47,6; 112) | (4.426; 0; 20) · (4.386; 39,1; 82) · (804; 40,3; 82) |
| Plan elegido (punto medio del frente) | 167 acciones, CAPEX 112 MM, sombra 3.314, energía 47,6 | **129 acciones, CAPEX 80 MM**, sombra 4.026, energía 37,6 |
| FRIL | se modelaba (p = 0,5, 348,8 MM), 0 acciones | **no disponible**, con el motivo en el panel |
| PMU | 348,8 MM, 0 acciones (el plan propio ya cabía) | 173,9 MM: **62 acciones**, +174 h·m de sombra y +4,1 M$/año si se gana (valor esperado 87) |
| Espacios Públicos | 0 acciones | 17 acciones, +0,7 M$/año de energía (p = 0,4, B) |

Cómo leerlo: antes sobraba plata (el plan usaba 112 de 449 MM) y la mantención era la restricción que mordía. Ahora el presupuesto es un tercio, y la mantención real casi duplica la capacidad. El plan es más chico en CAPEX y en energía, pero da más sombra, porque los árboles caben en la mantención. Con menos plata propia, el PMU pasa a valer: con 0 acciones antes y 62 ahora, es el fondo que hay que postular. Los puntos del frente se comparan entre sí, no entre corridas: el punto medio del frente cambió.

**Pruebas:** `tsc --noEmit` sin errores. `medir_real.ts` en el corte nuevo: 1.821 binarias, frente en 16,2 s, final óptima. `criterios.mjs` TODOS OK. `criterios_p3.mjs` todos OK. `recorrido_plan.mjs` contra un vite propio en el puerto 5233: 5/5 OK y 0 errores de página (el primer intento cayó por un recargo de HMR por la edición de otro agente).

## 4. Qué no apliqué y por qué

- **Ruido (a) y (b)**: hay que ponderar cada tramo por el ángulo y sumar un término de buses en `fisica.ts`, y además requiere `buses_h` desde el GTFS en el generador (#6). Es un cambio de física con su propia calibración: no cabía en 60 minutos. Solo bajé Ln − Ld a 5. **Ojo:** sin (a) y (b), el proxy sigue sobrestimando unos +5 dB, y con Ln = Ld − 5 la meta nocturna (55) pesa más. Conviene hacer (a) y (b) antes de mostrar fachadas sobre la norma.
- **CAPEX del catálogo (#9-11)**: primero hay que homogeneizar UF, IVA y gastos generales (§5.1), o se mezclan costos que no se comparan.
- **Hitos (#16)**: la línea base viene en tCO₂e/hab de la comuna y las metas en Mt nacionales. `encaminado()` espera unidades del corte, y falta el año base nacional.
- **Censo 0-5 y techo liviano (#17-18)**: piden la tabla de vivienda del Censo 2024, que no está en `data/base`.
- **R09-R17, R21 verificadas**: el compilador exige el texto primario local. El XML de BCN (`obtxml`) ahora responde 401 (pide API-KEY), y R21/R16 dependen de él. Las dejé como estaban.
- **Lo que pide login** (§3: SII, Aura, ruido MMA en SIG, API de Mercado Público, tasa PMU): no se intentó.

## 5. Dudas para Grass

1. **¿2.500 o 5.000 como tope duro del MILP?** Por instrucción del coordinador, el tope por proyecto quedó en 2.500 UTM (PMU). Pero tu parte C §4 dice que con subtítulo 31 propio rige la NIP (5.000). Lo dejé editable (`umbral_rs_utm`). ¿Para el plan propio usamos 5.000 y 2.500 solo para lo que se paga con el PMU?
2. **Inversión propia o total:** usé IADM22 × IADM15 (recursos propios) para no contar dos veces el PMU y el EP. En Santiago 2025 la parte propia baja al 50 %. ¿Te parece, o prefieres IADM22 total?
3. **Promedio 2023-2025 o solo 2024** para ITER008: tomé el promedio de los años válidos. ¿Sí?
4. ITER008 no incluye la mantención hecha con personal propio (La Pintana 902 MM). ¿Lo marcamos B en esas comunas?
5. `p_adjudicacion` del FRIL en las 18 rurales: ¿la dejamos en 0,5 (S) o en 1 con admisibilidad, dado que el marco está asignado?
6. En `leer()` del MILP, `utm[].capex_mclp` sale 0 en todos los proyectos, aunque el plan tiene CAPEX (pasa antes y después). Parece que `familiaDe` no calza con la familia del proyecto. Se lo paso a P1.

## 6. Archivos temporales

Las descargas, las entradas volcadas y las mediciones están en `~/.cache/claude-tmp/g17/` (se borran al cerrar). Los PDF primarios quedaron, durables, en `data/sim/sector2050/raw/textos/`. Esa carpeta está en `.gitignore` por `data/**/raw/`: para que el compilador verifique R19, R19b y R19c en otra máquina, hay que bajarlos de nuevo (las URL están en `reglas.yaml`).
