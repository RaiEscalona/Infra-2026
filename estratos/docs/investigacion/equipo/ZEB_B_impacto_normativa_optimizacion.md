# ZEB-B · Impacto, normativa ambiental y optimización: qué nos sirve de "Zero Extra Budget"

Fecha: 2026-12-05. Fuente: investigación de Rai en `~/proyectos/Infra-2026/zero-extra-budget/` (solo lectura), informes Z07 a Z12 y
sus datasets, más Z03 (carbono) y Z14 (estructura) donde corrigen coeficientes que usa nuestro evaluador. Contrastado con
`investigacion/neteo/{DISENO,PLAN,generacion_optimizacion}.md`, `visor/src/sim/neteo/motor/{motor,evaluador,restricciones}.ts`,
`data/neteo/coeficientes.json` y `data/*/CATALOGO.md`.
Parche de coeficientes: `data/neteo/zeb/coeficientes_impacto_parche.json` (32 cambios; no se aplicó a `coeficientes.json`).

Advertencia común: los agentes de ZEB trabajaron sin Croma. Z08 se está rehaciendo. Las cifras de costo de Z10 son ilustrativas.
Cada número abajo lleva su informe; antes de ponerlo en el pitch, revisa la fuente en el informe.

---

## 1. Hallazgos clave

| # | Hallazgo | Cifra | Fuente |
|---|---|---|---|
| 1 | Nadie vende "mismo presupuesto, menos carbono" con el CAPEX como restricción dura y precios chilenos | 28 herramientas revisadas; la más cercana es Structural PANDA (solo estructura, Reino Unido) | Z11 §2.1-2.2, `competitors_carbon_tools` |
| 2 | El riesgo de "ya existe" es de la propia CChC: **Huella Construcción** (CDT-CChC, gratis, piloto con 50 proyectos CES, lanzada el 14-abr-2026). Mide y no optimiza | — | Z11 §2.3 |
| 3 | La evidencia de "carbono gratis" es real pero casi toda extranjera | RMI/Skanska: −19 a −46 % de carbono incorporado con <1 % de sobrecosto (3 edificios, EE. UU.); la única cifra chilena es una tesis: −13,86 % de GEI con +0,61 % del ítem | Z11 §2.2 |
| 4 | El problema ZEB es una **mochila de elección múltiple** que se resuelve exacta y rápido | 12 partidas en ~14 ms y 1.000 en 0,8 s (CP-SAT); HiGHS WASM en Node, 79 ms | Z10 §1, §2.3 |
| 5 | El greedy pierde cuando hay restricciones laterales | ~10 % peor con límite de firmas y plazo (50 a 1.000 partidas); ~0 % si solo manda el presupuesto | Z10 §6.4 |
| 6 | Lo frágil de una solución "neutra" es la plata, no el carbono | La solución determinista cumple CAPEX ≤ 0 en 73 % de 2.000 escenarios. Exigir 90 % sube a 91 % y cuesta 4,1 % de la reducción | Z10 §2.3 |
| 7 | Ejemplo sobre un IFC real (Dúplex, precios ilustrativos) | −0,46 % de CAPEX y −25,1 % de carbono A1-A3 (−20,2 t) solo con cambios invisibles o de especificación. Con cambios visibles: −38,3 %, pero ya no es "el mismo proyecto" | Z10 §6.3 |
| 8 | Los IFC no traen cubicación | 0 % de 156 elementos con `IfcElementQuantity`; 15 elementos con volumen declarado distinto al geométrico en más de 5 % (hasta 72×) | Z10 §1 |
| 9 | La norma ambiental dura que toca el CAPEX es poca | RT OGUC 4.1.10 (permisos desde 2025-11-28) y CEV obligatoria (desde 2025-10-05); lo demás es voluntario o local | Z08 §1 |
| 10 | Hay una moneda normativa: m² por sostenibilidad | Providencia (Mod. 7 Aguilucho): +30 % de constructibilidad con CVS y +20 % de densidad con ≥50 % de techo verde o ≥20 % de área libre plantada | Z08 §2.4 |
| 11 | El clima de Santiago empeora fuerte en 2035-2065 | Días >30 °C en la comuna de Santiago: 63 → 123 (SSP5-8.5); en el Gran Santiago, 46 → 102; lluvia −11 %; el riego neto sube 17 a 32 % | Z07 §2.5 (API ARClim) |
| 12 | Línea base de biodiversidad urbana | 14 % de los árboles de Santiago son nativos (4 % en 2002); ~450 especies de abejas nativas en Chile; las exóticas emiten hasta 78 veces más COV biogénicos | Z07 §2.3-2.4 |
| 13 | Sobrecosto verde chileno según ambición | Proceso CES 0,2-0,5 %; LEED LatAm 1,39 % de media (63 % de los proyectos bajo 1 %); CES pequeños 7-8 %; Passivhaus +37 a +40 %. Ningún caso chileno mide "igual costo" | Z12 §1 |
| 14 | Las palancas chilenas que bajan el CAPEX | Cabida subterránea ≈ UF 650 de costo contra ≈ UF 350 de venta; madera industrializada de 3-4 pisos −15 % frente a hormigón (zona centro); residuos 0,27 m³/m² (Chile) contra 0,14 (países referentes) | Z12 §1, §2.1 |
| 15 | Licencias que nos pueden morder | ICE de Bath es solo de uso educativo desde el 30-09-2026; la API gratuita de EC3 prohíbe caché y uso comercial | Z10 §1, Z09 §1 |

---

## 2. Coeficientes de impacto: qué confirma, corrige o refuta de nuestro evaluador

Ninguno se refuta del todo. Los que más cambian el resultado son el BAF (el césped vale 0,5, no 1,0), el riego por ks, el jardín de
lluvia y el factor de la red. Columna "¿Mueve la métrica?": **sí** = `evaluador.ts` ya lee ese id y cambia al aplicar el parche;
**código** = hace falta tocar `evaluador.ts`; **no** = el id existe pero el evaluador no lo usa.

### 2.1 Corrigen (usar el valor ZEB)

| id en `coeficientes.json` | Nuestro valor (rango) | ZEB (rango) | Fuente | ¿Mueve la métrica? | Usar |
|---|---|---|---|---|---|
| `fe_sen_2024` | 0,2017 (0,18-0,30) | **0,2131** (2023 0,2559; 2025 0,2468) | CNE/HuellaChile, CSV oficial (Z03, Z09) | sí: `carbono.neto_30a_t`, `credito_pv` | ZEB |
| `pv_rendimiento_santiago` | 1500 (1350-1650) | **1730** (1587-1830) | PVGIS ERA5 (Z03). **Nuestro propio `data/neteo/solar` ya decía 1587 en plano, 1763 a 20° norte y 1787 a 30° norte** | sí: `energia.pv_kwh_anio`, crédito PV (+15 %) | ZEB |
| `ei_pv` | 1500 (800-2500) | **1050** (800-1500) | IEA PVPS 2023 (Z03) | sí: `carbono.incorporado_t` | ZEB |
| `ef_hormigon_cl` | 270 | **320** (179-330) | Chile GBC 2026 (Z03); 270 solo contaba clínker | no (lo usarán el modo 2 y ZEB) | ZEB |
| `co2_biogenico_madera` | 0,92 | **0,79** | EN 16449 con densidad de radiata 429 kg/m³ (Z03) | no | ZEB |
| `et0_anual_santiago_mm` | 1250 | **1320** (1250-1450) | CORFO-INNOVA 2014 = 1322; Open-Meteo = 1405 (Z07) | no | ZEB |
| `et0_enero_santiago_mm_dia` | 5,5 | **6,0** (5,5-6,6) | CORFO 6,0; Open-Meteo 6,53 (Z07) | sí: `agua.riego_verano_m3` (+9 %) | ZEB |
| `precipitacion_efectiva_frac` | 0,5 | **0,45** (depende del ks) | balance diario (Z07) | no | ZEB |
| `c_escorrentia_jardin_lluvia` | 0,1 | **0,3** | meta-análisis de campo 2025, 50 sistemas (Z07) | sí: `agua.escorrentia_invierno_m3` baja en jardines de lluvia | ZEB |
| `dutci_sombra_arbol` | −6 | **−5** (−8 a −3) | UTCI con pendiente 0,25 × ΔTmrt −25 K (Z07) | sí: `calor.utci_vereda_c` (−17 %) | ZEB |
| `dtmrt_sombra_arbol` | −30 | **−25** | Lisboa, mediterráneo (Z07) | no | ZEB |
| `ahorro_sombra_arbol_enfriamiento` | 0,10 | **0,06** | Tsiros 2010, Atenas (Z07) | no (beneficio operacional; va aparte) | ZEB |
| `baf_parcialmente_sellado` | 0,3 | **0,1** | BAF Berlín 2022, Muster-Festsetzungen (Z07) | no | ZEB |
| `baf_semiabierto` | 0,5 | **0,4** | BAF Berlín 2022 | sí: BAF del `pavimento_permeable` | ZEB; si es adoquín sin plantas, **0,2** (id nuevo) |
| `baf_veg_conectada_suelo` | 1,0 a todo suelo verde | **1,0 solo con estratos completos**; césped 0,5; pradera 0,6; setos 0,7 | BAF Berlín 2022 | **código**: hoy damos 1,0 a `pradera_nativa` y `parque` | 1,0 para `miyawaki`; 0,6 para pradera (`baf_pradera_extensiva`); 0,5 para césped |
| `baf_muro_verde` | 0,7 | **0,5** trepadora con suelo; 0,7 panel; máx. 10 m de altura | BAF Berlín 2022 | sí (acotado a +0,1 en el código) | 0,5 para `enredadera_cables` |
| `baf_meta_residencial` | 0,6 | **0,6 / 0,45 / 0,3** según ocupación ≤0,37 / 0,38-0,49 / ≥0,5 | folleto BAF Berlín | **código** | meta según el coeficiente de ocupación del predio |
| `c_pm25_eeuu_ref` | 8 | **10,0** | EPA (Z07) | **código**: `evaluador.ts:163` multiplica por **×3 fijo** | factor = `c_pm25_santiago` / `c_pm25_eeuu_ref` = 22/10 = **2,2** (hoy sobrestimamos la remoción de MP2,5 en 36 %) |

### 2.2 Nuevos que conviene sumar

| id nuevo (en el parche) | Valor | Para qué |
|---|---|---|
| `riego_neto_ks_0_1` … `_0_8` | 48 / 154 / 272 / 520 / 910 L/m²·año | Reemplaza `ET0_enero × 120 d × ks`. Hoy el césped (ks 0,8) da ~576 contra ~910 real (−37 %), y el xerojardín (ks 0,1) da ~72 contra ~48. Con ks 0,2 nuestra fórmula da ~160 y coincide. El césped coincide con los 1.000 L/m²·año medidos por la U. de Chile |
| `c_escorrentia_techo_verde_ext_T10` | 0,75 | Caudal punta de la tormenta de diseño; el 0,5 sirve solo para volumen anual. Mensaje honesto: el techo verde no resuelve el pico |
| `c_pm25_santiago` | 22 µg/m³ (SMA 2023-25) | Escala de remoción de MP2,5 |
| `baf_pradera_extensiva`, `baf_cesped_cortado`, `baf_pavimento_permeable_sin_veg` | 0,6 / 0,5 / 0,2 | Separar los pesos del BAF por tipo de superficie |
| `utci_pendiente_tmrt` | 0,25 | Explicitar el supuesto escondido |
| `aumento_riego_2050_ssp585` | +17 a +32 % según ks | Tarjeta "riego en 2050" |
| `ef_acero_barra_cl_eaf` | 0,287 tCO2e/t (EPD AZA) | Armadura chilena. No reemplaza `ef_acero_eaf` (0,69, acero crudo global): la base es distinta |

### 2.3 Confirmados sin cambio

`pd10_santiago_mm` (80), `cf_t10`, `cd1_t10`, `pp_anual_santiago_mm`, `wucols_ks`, `c_escorrentia_techo_verde_ext` (volumen),
`retencion_techo_verde_ext`, `icu_lst_a_taire` (sigue siendo supuesto), `dt_parque_dia`, `dt_fachada_verde_superficie` (Santiago
mide hasta −30 K), `remocion_pm25_g_m2`, `efecto_concentracion_pm25`, `baf_techo_verde_*`, `baf_cuerpo_agua`,
`baf_infiltracion_lluvia_techo`, `castigo_monocultivo` y `meta_frac_nativas` (políticas; la línea base es 14 %),
`ef_clinker_cl`, `cemento_por_m3_hormigon_cl`, `ahorro_cemento_bajo_carbono`, `fe_sen_2050` (como cota superior), `seq_copa_kgC_m2`.

### 2.4 Tres cosas que el parche no arregla solo

1. **ET0 inconsistente:** ARClim da `eto_mean` 2,26 mm/día para el Gran Santiago (≈825 mm/año), lejos de 1320. Es otra serie u otra
   definición. Para riego usar CORFO; no mezclar.
2. **`wucols_ks` es un diccionario**, así que `Mundo.v` cae al valor por defecto (0,2, rango 0,1-0,5). Funciona por casualidad. Pasar
   el ks por especie desde `especies.json`.
3. **`carga_techo_max_kg_m2: 150`** (`restricciones.ts`) queda corto según Z14: un techo verde extensivo chileno pesa 120 kg/m² con
   6 cm de sustrato, 200 con 10 cm y 250 con 15 cm. Una cubierta diseñada solo para mantención admite **≤133 kg/m²** agregados. Bajar
   el valor por defecto a 133 y pedir la firma del calculista por encima.

---

## 3. Normativa ambiental que NETEO debería chequear

Hoy `restriccionesPorDefecto` impone `normativa` (altura y patrimonio, según DISENO), `accesibilidad_oguc_2_2_8` y `solo_nativas`. Nada
de envolvente, ruido, luz, agua ni SEIA.

| Norma | Qué exige (cifras) | ¿Restricción dura del motor? | Dato necesario | Prioridad |
|---|---|---|---|---|
| **RT OGUC 4.1.10 (DS 15/2024)**, permisos desde 2025-11-28 | U máx. en zona D (Santiago): techo **0,38**, muro **0,80**, piso ventilado **0,60**, puerta **1,70** W/m²K. Ventanas en zona D con U ≤3,2: **N 80 %, O-P 57 %, S 44 %**, OGT 33 %. Zonas A-I (NCh 1079:2019) | **Sí, dura**, en modo 2 y ZEB: ningún cambio de fachada, ventana o techo puede dejar U o % de vidrio fuera de tabla. Implementar como "no empeorar ni salir de tabla" | U por capa del IFC (o supuesto por tipología), azimut de cada cara (ya lo tenemos), zona térmica por comuna | P0 |
| **CEV (Ley 21.305, DS 5/2024)**, obligatoria desde 2025-10-05 | Calificación por vivienda para la recepción definitiva; etiqueta en la publicidad. T-MAS y el hipotecario verde piden **CEV B o mejor** | **Dura como "no empeorar"** (proxy: demanda térmica por U·A y orientación); la letra exacta sale de la herramienta oficial, así que **mostrarla como estimada** | U, superficies, orientación; grados-día (ARClim da 1.351 → 1.063 bajo 15 °C en Santiago) | P1 |
| **OGUC 4.1.17 (aguas grises)** | Reúso obligatorio en edificios **≥5.000 m² no residenciales** o por carga de ocupación (RM-Magallanes: hospedaje >250, educación >1.000, comercio >500 personas) | Sí: regla booleana que **obliga** a incluir `agua_reuso_aguas_grises` (no es opcional en esos casos) | destino, m², carga de ocupación | P2 |
| **SEIA (DS 40/2012 art. 3 g y h)** | ≥80 viviendas (≥160 sociales); equipamiento ≥5.000 m² o ≥800 personas o ≥200 estacionamientos; en zona saturada (RM) ≥300 viviendas o ≥7 ha | No es restricción: es **alerta** en el modo 3 (un programa de 80 casas en el eriazo de Pudahuel la dispara) | conteo del programa; zona saturada | P1 (barato) |
| **Humedales urbanos (Ley 21.202)** | Obra que altere un humedal urbano entra al SEIA sin umbral de superficie | **Sí, dura**: bloquear intervenciones que lo alteren; alerta si el predio lo intersecta | **ya tenemos** `data/neteo/humedales` (12 en la RM) | P1 (barato) |
| **Azotea OGUC 2.6.3 (DS 58/2019)** | Construcciones sobre la altura máxima ≤25 % de la azotea y ≤3,5 m | Sí, dura para estanques, salas o pérgolas en techo | área de azotea, alto | P2 |
| **Aporte al espacio público (OGUC 2.2.5 bis, Ley 20.958)** | % = densidad × 11/2.000 (tope 44 %); se puede pagar **en obras equivalentes** (LGUC art. 179) | No es restricción: es **fuente de financiamiento** del verde ("reubicación de gasto", no ahorro) | carga de ocupación, avalúo fiscal | P1 (pitch) |
| **Norma lumínica DS 1/2022 MMA** | Ya la tenemos en `calle_luz_calida_rasante`: ≤2.700 K (≤2.200 K en áreas de protección), 0 lm al hemisferio superior, luminancia de fachada ≤10 cd/m², ornamental apagado de noche; zona por comuna en `data/sim/normativa/web/luminica_cut.json` | **Sí, dura y barata**: toda luminaria nueva debe cumplir la zona de su comuna (rechazar >2.700 K o con flujo superior). Cifras tomadas de nuestro `intervenciones.json`: verificar contra el texto del DS antes del pitch | CUT de la comuna (ya está) | P1 |
| **Ruido DS 38/2011 MMA** | **No lo investigó ZEB** (Z08 §7 lo deja fuera). Los límites de inmisión por zona (Zona I residencial ≈50 dB(A) de día y 45 de noche) **los cito de memoria: verificar en BCN antes de usarlos** | Solo como **chequeo blando**: equipos nuevos en techo (bombas, inversores, climatización) cerca de vivienda. Z13 cita un proyecto cuya intención era no poner salas ruidosas sobre unidades habitables | ubicación del equipo y distancia a recintos | P3 |
| **PRC con incentivos** (Providencia, Lo Barnechea, Papudo) | +30 % de constructibilidad con CVS; +20 % de densidad con ≥50 % de techo verde o ≥20 % de área libre plantada | No es restricción: es **moneda**. Ecuación de Z08: `ΔCAPEX_verde + asesor_CVS ≤ Δm² × (precio_neto − costo_marginal)` | comuna y zona del PRC | P2 (pitch) |

Lo que **no** se debe presentar como vigente (Z08 §1.6): Plan Sectorial MINVU (retirado de Contraloría el 2026-03-27), ENCS
2026-2050 (anteproyecto), carbono incorporado como exigencia (no existe en Chile), franquicia Ley 20.365 (vencida).
**Corrección a nuestro DISENO.md:** la Ley 21.770 es la Ley Marco de Autorizaciones Sectoriales. Los plazos de planificación están en
la **Ley 21.807** (DO 2026-02-16, máximo 3 años) y el "18 a 24 meses" no está verificado (Z08 §12).

---

## 4. Su optimización (Z10) frente a nuestro motor

**Diagnóstico.** No compiten. Nuestro MAP-Elites con reparación y sustituto lineal (2,9 s, 20.000 evaluaciones) es bueno para
**geometría y espacio**: dónde va el verde, qué techos, qué calles. Z10 resuelve **partidas discretas de un presupuesto itemizado**,
donde un MILP es exacto, más rápido y más explicable. Z10 §12 lo dice igual: "MAP-Elites sigue siendo apropiado para la geometría 3D".

| Idea de Z10 | Qué tenemos | Cambio concreto |
|---|---|---|
| **MILP exacto (mochila de elección múltiple)** con HiGHS WASM en el navegador (79 ms) | Greedy por paquetes como semilla (`acceso.ts`) y MAP-Elites | En el modo 2 (IFC), una **capa ZEB**: `motor/zeb.ts` con `highs@1.16.0` cargado en diferido en el Worker (mismo patrón que web-ifc; pedir aprobación al núcleo). Variables: partida × opción; restricciones: ΔCAPEX ≤ 0, firmas ≤ K, clase permitida. Su solución entra como **semilla fija** de MAP-Elites, que sigue explorando lo espacial |
| **Dos fases**: primero el mínimo de carbono, luego devolver la plata sobrante con el carbono fijo | Aptitud ponderada | Al elegir la finalista "Neutra", desempatar por menor CAPEX con el carbono fijo |
| **Neutralidad con probabilidad**: P(CAPEX ≤ 0) por Monte Carlo y restricción por escenarios (90 % cuesta 4,1 % del carbono) | El evaluador ya hace Monte Carlo (N = 200) **sobre coeficientes ambientales, no sobre costos** | Sumar ruido de precio al `Mundo` (lognormal σ 8 % por partida y 4 % por opción, supuestos de Z10) y publicar `costo.p_capex_neutro`. Botón "neutro / robusto 90 %". Es el F04 de Z11, segundo en su ranking |
| **Tolerancia de CAPEX** | DISENO usa `tol: 0.02` (±2 %) | Z02 avisa que los ahorros estructurales típicos (0,5-1,7 %) caben dentro de ±2 %: una propuesta podría "ahorrar" por ruido. En ZEB usar **CAPEX ≤ referencia con margen de ±0,5 %** y mostrar la descomposición |
| **Explicación calculada**: financiadores (Δ$ < 0) pagan a beneficiarios en proporción a su ahorro; el LLM solo redacta | `POST /neteo/explicar` cita métricas | Agregar `financiamiento[]` a la salida del evaluador: "cambiar X ahorra $A, que paga Y, que reduce Z tCO2e". Es la frase del pitch |
| **Tres bandejas**: invisibles, de especificación (firma de ingeniería) y visibles (arquitecto o mandante). Solo las dos primeras son "el mismo proyecto" | `mutable` por categoría (fachadas, techos, suelo) | Agregar `clase` y `firma_requerida` a cada intervención de `intervenciones.json`, y una restricción `clases_permitidas`. Z13 encontró que solo 6 de nuestras 49 intervenciones se aplican sin el arquitecto, y 16 tocan estructura |
| **Límite de firmas de ingeniería (K)**, que es la restricción que muerde | No existe | `max_firmas` en `RestriccionesNeteo`; en el greedy, ordenar por ahorro por firma |
| **Frontera de Pareto exacta carbono-CAPEX** (ε-restricción) | Pareto de las élites | Mostrar la curva: "hasta acá el carbono es gratis; la próxima tonelada cuesta ~1,5 M CLP" (cifra ilustrativa) |
| **Ingesta de cantidades con cascada** `Qto → pset → geometría` y validación cruzada | `web-ifc` lee solo geometría | En I1, sumar la lectura de `IfcMaterial` y de cantidades; marcar los elementos cuyo volumen declarado difiera >5 % del geométrico. Probar con `AC20-FZK-Haus.ifc` (372 `IfcQuantityVolume`) y con el Dúplex (sin volúmenes) |
| **Exportar por GUID** | X1 (CSV por GUID) en PLAN | Usar el formato de `optimization_example_output_cambios.csv` (escenario, partida, opción, Δ, firma, fuente, tipo, confianza) |

Límites de Z10 que no hay que copiar: todos sus precios y factores son ilustrativos; el IFC es de Chicago; su "radier de 100 mm" y
"armadura −8 %" son cambios de ingeniería que la app no puede validar. Toda cifra debe decir `ilustrativa`, `cotizada` o `EPD`.

---

## 5. Fuentes y APIs nuevas que no tenemos

Revisé los `CATALOGO.md` de `data/*`. Ninguna de estas aparece. Todas se probaron sin clave (Z09 §5), salvo lo indicado.

| Fuente | Qué da | Acceso | Para qué |
|---|---|---|---|
| **ARClim API** (MMA) | 69 indicadores por comuna, 1980-2010 y 2035-2065 (días >30 °C, sequía, grados-día, ET0) | `https://arclim.mma.gob.cl/api/...`, sin clave | Tarjeta "tu comuna en 2050"; riego futuro; prioridad de calor |
| **Factor SEN oficial** (CNE/Energía Abierta) | CSV de 12 KB: 2023 0,2559; 2024 0,2131; 2025 0,2468 | datos.gob.cl, CC BY | `fe_sen_2024` con fuente oficial |
| **HuellaChile** (MMA) | Factores de emisión 2025 (combustibles, agua 0,362 kgCO2e/m³) | Excel público | Carbono del agua de riego (hoy no lo tenemos) |
| **EPD International soda4LCA** | 14 EPD chilenas (acero AZA 287 kgCO2e/t, fibrocemento Volcán, yeso-cartón) | `data.environdec.com/resource/processes?location=CL`, sin clave | Factores de materiales con EPD para ZEB |
| **ÖKOBAUDAT soda4LCA** | Módulos A1-A5/C/D de materiales alemanes | sin clave | Solo comparación relativa, marcada "Alemania" |
| **Market Radar Chile** | Precios de 20 materiales en 16 regiones (320 filas, nov-2026) | CSV en GitHub, CC BY 4.0 | Único precio de material descargable hoy (retail, tipo `cotizacion`) |
| **CChC IPMIC / INE SDMX / BCCh Siete** | Índices de costo de construcción (+4,7 % anual a jun-2026) | sin clave (BCCh pide usuario) | Actualizar costos de 2025 a 2026 |
| **SISS tarifas** | Aguas Andinas G1: 1.438,92 $/m³ (agua + alcantarillado) | PDF | Beneficio operacional del ahorro de riego (columna aparte) |
| **IDE SMA, pisos vegetacionales** | Ecosistema por punto (centro de Santiago: bosque espinoso de *Acacia caven* y *Prosopis chilensis*) | ArcGIS REST, sin clave | Elegir la paleta de especies nativas por predio |
| **GBIF / iNaturalist / Catálogo UdeC** | Ocurrencias y estado de especies (4.655 nativas, 2.145 endémicas) | API abierta | Validar `especies.json` (hoy todas `estimado: true`) |
| **bSDD** (buildingSMART) | 432 diccionarios, incluido "LCA indicators and modules" | API abierta | Mapear material IFC a categoría de ACV |
| **AC20-FZK-Haus.ifc** | IFC con cubicación completa | descarga directa | Prueba de ingesta con cantidades |
| **Mercado Público OCDS** | Licitaciones (10.049 en oct-2026) | CC0, sin ticket | **No sirve para precio unitario**: los ítems vienen como "1 Global" |
| **ÁBACO-Chile** (UBB/CORFO/MOP) | Costo + CO2e por partida de presupuesto, con enlace a BIM | **requiere login**; portal fechado en 2018 | El vínculo partida → costo → carbono que le falta a ZEB. Verificar si sigue vivo |

No usar: ICE de Bath (educativo), EC3 en vivo (sin caché ni uso comercial), ONDAC y Carbon Minds (de pago), SIMBIO (503).

---

## 6. Oportunidades y casos chilenos para el pitch

| Mensaje | Cifra | Fuente |
|---|---|---|
| El calor se duplica justo donde vamos | Gran Santiago: 46 → 102 días >30 °C; Quilicura 74 → 127; olas de calor 24 → 74 días (SSP5-8.5, 2035-2065) | ARClim vía Z07 |
| La sombra que proponemos se siente | Sombra de árbol: UTCI −5 °C (−3 a −8). En terreno, 94 áreas verdes de 3 ciudades chilenas están 9,3 °C más frías en superficie que su entorno; Landsat a 30 m ve solo 0,4 °C | Z07 (Salgado et al. 2025) |
| Parques reales del poniente | LST >42 °C en Quilicura, Pudahuel, Renca y Cerro Navia (29-ene-2024); parques con −5,5 °C (Santiago Amengual) y −4,6 °C (Parque de los Reyes) | Corporación Ciudades vía Z07 |
| Agua: el césped es el problema | Césped ≈ 1.000 L/m²·año; pradera nativa (ks 0,1-0,2) 48-154: **ahorra 50-90 % con el mismo m² de paisajismo** | Z07, U. de Chile |
| Nativas: de 4 % a 14 % en veinte años | Solo 14 % de los árboles de Santiago son nativos; las exóticas emiten hasta 78× más COV (precursores de ozono) | Z07 |
| Polinizadores que vuelven | Cerro La Cantera (San Bernardo): de 9 a 33 especies de abejas tras dos intervenciones (antes-después, sin control) | Z07 |
| "Mismo presupuesto, menos carbono" ya pasó afuera | RMI/Skanska: −19 a −46 % con <1 % de sobrecosto | Z11 |
| En Chile la madera media es más barata | Madera industrializada de 3-4 pisos: −15 % frente a hormigón (zona centro, MINVU-CIM UC-Banco Mundial) | Z12 |
| La palanca escondida | Una cabida subterránea evitada (≈UF 650) paga ventanas mejores para ≈217 m² de vivienda o aislación para ≈590 m² (cálculo de Z12, baja confianza) | Z12 |
| Residuos: plata en el suelo | Chile 0,27 m³/m² contra 0,14 de los referentes; ≈7 Mt de RCD al año; Viconsa valorizó 5.182 m³ con saldo neto +$3,2 M | Z12 |
| El banco premia la letra, no el carbono | T-MAS (mayo 2025): CEV B o mejor y reportar A1-A3 con EPD de 4 materiales; 7 bancos con hipotecario verde | Z08, Z11 |
| Un municipio ya paga en m² | Providencia: +30 % de constructibilidad con CVS | Z08 |
| Nuestro lugar | "Huella Construcción mide; NETEO decide qué cambiar sin subir el presupuesto" (posicionamiento de Z11, que nos pone como complemento de la CChC y no como rival) | Z11 |

No decir en el pitch: "el aire mejora X %" (el verde baja menos de 1 % la concentración de MP2,5: decir "kg removidos"); "se paga
sola" (en ZEB el ahorro operacional no paga CAPEX; Z12 refuta esa frase de nuestro DISENO); "créditos de carbono" (no aplican, Z11 §2.5).

---

## 7. Top 5 acciones para el coordinador

Rúbrica: Impacto 35 · Creatividad 25 · Funcionalidad 25 · Técnica 15.

| # | Acción | Rúbrica | Esfuerzo | Dueño sugerido |
|---|---|---|---|---|
| 1 | **Aplicar el parche de coeficientes** (`data/neteo/zeb/coeficientes_impacto_parche.json`) y los 4 cambios de código chicos en `evaluador.ts`: MP2,5 ×3 → `c_pm25_santiago/c_pm25_eeuu_ref` (2,2); BAF por superficie (pradera 0,6, césped 0,5, miyawaki 1,0, adoquín 0,2); riego por tabla de ks; meta BAF por ocupación. Cambian cifras que se muestran en la demo (PV +15 %, riego de césped +58 %, BAF de pradera −40 %, MP2,5 −27 %) | Impacto + Técnica (cifras defendibles ante un jurado CChC) | 1-2 h | A · motor |
| 2 | **Capa "Neutra" con probabilidad**: `costo.p_capex_neutro` en el Monte Carlo del evaluador, tolerancia ±0,5 % en vez de ±2 %, frase "X ahorra $A, que paga Y, que reduce Z" (financiadores → beneficiarios) y libro de dos columnas (CAPEX a la izquierda, beneficios operacionales a la derecha, nunca sumados). Es F04 + F05 de Z11 (7,85 y 7,55) | Creatividad + Funcionalidad | 3-4 h | A · motor + C · UI |
| 3 | **Restricciones duras nuevas y baratas**: RT 4.1.10 zona D como "no salir de tabla" en fachadas, ventanas y techos del modo 2; humedales urbanos (ya tenemos la capa); norma lumínica por comuna (ya tenemos `luminica_cut.json`); alerta SEIA en el modo 3; `carga_techo_max_kg_m2` = 133. Mostrarlas como semáforo "cumple la norma" | Funcionalidad + Impacto | 2-3 h | A · motor |
| 4 | **Pitch reposicionado**: "Huella Construcción mide; NETEO decide", con ARClim por comuna (Cerro Navia en 2050), la cifra del césped (−50 a −90 % de riego con el mismo presupuesto de paisajismo), RMI −19 a −46 % con <1 %, y Providencia +30 %. Corregir en DISENO la Ley 21.770 por la 21.807 y quitar "se paga sola" | Impacto + Creatividad | 1 h | G · guion |
| 5 | **Modo 2 con MILP ZEB (P1)**: `motor/zeb.ts` con HiGHS WASM sobre 8-12 palancas (hormigón 320 → con adiciones, acero AZA 287, lana de vidrio, ventanas por tabla 3), tres bandejas (invisible, especificación, visible), límite de firmas y salida CSV por GUID. Su solución siembra MAP-Elites. Requiere aprobar `highs@1.16.0` en el núcleo y probar con `AC20-FZK-Haus.ifc`. Si no alcanza el tiempo: precalcularlo y mostrarlo como escena | Técnica + Funcionalidad | 1 día (Z10 Anexo C) | A · motor (segundo agente) |

Pendiente de verificar antes del pitch: límites del DS 38/2011 (ZEB no los investigó), cifras del DS 1/2022 contra el texto, costo
real de la cabida subterránea (un solo declarante) y vigencia de ÁBACO-Chile.
