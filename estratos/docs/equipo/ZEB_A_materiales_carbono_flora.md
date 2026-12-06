# ZEB-A · Materiales, carbono y flora: qué cambia en NETEO con "Zero Extra Budget"

Agente ZEB-A · 2026-12-05 · Fuente: `~/proyectos/Infra-2026/zero-extra-budget/` (Rai; solo lectura), informes Z01 a Z06 y sus datasets. Con un cruce puntual con Z07 para el riego, porque el pedido lo pide.
Contrastado con `data/neteo/coeficientes.json`, `intervenciones.json` y `especies.json`, y con `visor/src/sim/neteo/motor/evaluador.ts` (no se editó ninguno de estos archivos).
Parche listo para revisar (sin fusionar) en `data/neteo/zeb/`: `coeficientes_parche.json` (36 coeficientes), `intervenciones_nuevas.json` (20 genes nuevos, 12 correcciones a tipologías existentes y 4 recetas) y `especies_parche.json` (59 parches y 64 especies nuevas, de ellas 61 con precio de vivero). Los tres JSON se validaron con Python.

Advertencia de origen: los informes de ZEB se hicieron **sin Croma** y "aún sin consolidar" (README de ZEB). Muchos costos son cotizaciones de retail o cálculos propios de cada agente, no presupuestos auditados. En cada valor dejé el tipo y la confianza.

---

## 1. Hallazgos clave (con cifra y fuente)

| # | Hallazgo | Cifra | Fuente |
|---|---|---|---|
| 1 | **El acero de refuerzo es la palanca de carbono más grande y no cuesta nada.** Hoy se puede especificar barra de horno eléctrico con EPD (AZA) en vez de barra de alto horno o importada sin declarar. | 287 vs 2.550 kgCO2e/t (−89 %). En un edificio de hormigón son −100 a −111 kgCO2e/m², y en una nave de acero −292 a −321. ΔCAPEX 0 (supuesto: no hay precio publicado por proceso). | EPD S-P-06700 (AZA) y S-P-02002 (CAP); Z01-011/012 |
| 2 | **El hormigón del repo está bajo.** La línea base nacional es 320 kgCO2e/m³; el 270 del repo solo cubre el clínker (354 × 0,80 × 0,963 = 272). Además ya existe la primera DAP de hormigón en Chile. | 320 de línea base; DAP Polpaico GN35 = 179 (−44 %); HormiEco ≥ −30 %. Precio no publicado. | Chile GBC 2026 vía Polpaico; DAP EN 15804+A2; Z01, Z03 |
| 3 | **Paquete de obra gruesa sin cambiar el diseño:** barras EAF más hormigón DAP. | 295 → 137 kgCO2e/m² (−54 %) en un edificio de H.A. de 5+ pisos (RASMI) | Z01 §2 (`impacto_por_m2.json`) |
| 4 | **Doble dividendo real:** la optimización estructural en anteproyecto ahorra plata y carbono a la vez. | Canelo (13.667 m²): −403 m³ y −71 t; 2.843 UF (0,21 UF/m²); −11 a −19 kgCO2e/m²; costo de abatimiento **−19 a −10 UF/tCO2e** | cost_savings_levers L01; Z02 §6.4 |
| 5 | **La única palanca grande de presupuesto es el subterráneo**, y tiene riesgo normativo. | Un cupo cuesta 490-650 UF y se vende en ~350 UF. Construir la mitad de los cupos ahorra 5,7-7,6 % del costo directo y evita −4,5 a −6,8 tCO2e por cupo. El DS 68 está en el Tribunal Constitucional. | L12; Z02 §1 |
| 6 | **Sin tocar estacionamientos, el ahorro realista es 2-5 % del costo directo.** La tolerancia de ±2 % del PLAN (M1) se come los ahorros estructurales (0,5-1,7 %). | Proponen CAPEX neto ≤ referencia con un margen de ±0,5 % | Z02 §10.3 |
| 7 | **Factor de red desactualizado.** La serie oficial vigente da 2024 = 0,2131 y 2025 = 0,2468 (subió 16 %), y la caída futura va en escalones por el retiro del carbón, no en línea recta. | Repo: 0,2017 (Cochilco, serie anterior). Lineal del repo para 2025: 0,195, un 21 % bajo el dato real. | CNE/HuellaChile 2025 v2; PELP; Z03 §2.1 |
| 8 | **La FV tiene menos carbono incorporado del que supone el repo.** El rendimiento queda en disputa entre dos agentes. | ei_pv 1.050 en vez de 1.500 kgCO2e/kWp. Rendimiento: 1.510 AC (Explorador Solar, Z06) frente a 1.733-1.831 DC (PVGIS, Z03). | IEA PVPS 2023; Z03, Z06 |
| 9 | **Lo que más baja la energía en Santiago es el diseño pasivo, y cuesta cero.** | Orientar N-S −40 %; con el paquete neutro (vidrio, ventilación cruzada, techo claro, alero) se pasa de 51,2 a 34,1 kWh/m²·año (−33 %) con ΔCAPEX de −36 a +147 UF en 1.440 m². Menos vidrio **empeora** las zonas G a I. | passive_measures_cl; Z06 §1 |
| 10 | **Cambió la línea base térmica.** El DS 15 rige para los permisos desde el 28-nov-2025 y trae 9 zonas; Santiago es la zona D, con muro U ≤ 0,80. Los 152/85 kWh/m² del repo son un ejemplo del folleto CEV con la RT 2007. | Base DS 15 en zona D: 24,1 de calefacción + 27,1 de enfriamiento = 51,2 kWh/m²·año | Z06 §2.1, §12 |
| 11 | **El riego de techo verde está subestimado unas 3 veces.** | Techo real de la U. Central en Santiago: 442-598 L/m²·año. El evaluador hoy calcula ~150-160 y especies.json dice 125-250. ET0 de Santiago: 1.320 mm (no 1.250); enero 6,0 mm/día (no 5,5). | Manual UCEN 2024 (FONDEF ID21I10028); Z04 §2.4; Z07 |
| 12 | **El costo del techo verde extensivo es del orden correcto, pero sigue sin precio chileno.** | 100.000-205.000 CLP/m² ≈ el pago en lugar de Toronto, C$200/m² (~150.000 CLP). Solo las plantas nativas: 18-27 mil CLP/m². Mantención: 5-10 % del CAPEX al año. Carga: 120/200/250 kg/m² con 6/10/15 cm (el catálogo dice 80-150). | Z05 §12, Z04 §2.3, Z02 §12 |
| 13 | **La planta nativa es barata si se compra en vivero de nativas.** | Mediana de $3.000 por planta (rango $2.000-7.000) en las 12 especies con ensayo de techo. Quillay de 12×25 cm: $1.800; de 2-2,5 m: $29.500. El retail cobra ~4× más. 106 cotizaciones de 61 especies. | species_cl_nursery_prices.csv; Z04 §2.5 |
| 14 | **Hay evidencia chilena medida de techo extensivo con especies nativas:** 18 especies con 88,75 % de supervivencia media en una azotea de Santiago, agrupadas en 3 paletas listas para usar. | Paletas "Todo Terreno", "Cordillera" y "Costa" | Manual UCEN; Z04 §4 |
| 15 | **El carbono no se netea con árboles.** Compensar el A1-A5 típico de un edificio de 5.000 m² (~1.885 tCO2e) exige ~9,4 ha de copa durante 30 años. | El A1-A5 típico de un edificio chileno de H.A. es **377 kgCO2e/m²** (236-565), no 167 (Felmer es un edificio de bajo consumo) | Z03 §6 |
| 16 | **Lo que NO es presupuesto neutro:** CLT (+10 a +22 %), Passivhaus (+37 a +40 %), techos verdes, FV y celulosa (~3,5×). El ahorro operacional nunca paga CAPEX. | — | Z01 §10, Z05 R7, Z06 §1 |

---

## 2. Qué confirma, corrige o refuta, coeficiente por coeficiente

Columnas: id en nuestro JSON · valor nuestro · valor ZEB · veredicto · **cuál usar y por qué**. Todo está en `data/neteo/zeb/coeficientes_parche.json`, cada valor con su `accion`, `valor_actual`, fuente y URL.

### 2.1 Carbono: red eléctrica

| id | Nuestro | ZEB | Veredicto | Usar |
|---|---|---|---|---|
| `fe_sen_2024` | 0,2017 tCO2e/MWh (Cochilco) | **0,2131** (CNE/HuellaChile 2025 v2; Z03 lo recalculó desde el CSV de datos.gob.cl) | CORRIGE | **0,2131**, rango [0,2017; 0,2468]. Es la serie oficial vigente (Res. Ex. 61/2026); Cochilco usa la serie anterior. La red subió en 2025, así que el techo del rango es el dato 2025. |
| *(nuevo)* `fe_sen_2025` | — | 0,2468 | NUEVO | Úsese como escenario S0 (sin descarbonizar), que RICS pide reportar siempre. |
| *(nuevo)* `fe_sen_invierno_2025` | — | 0,2796 (may-sep) | NUEVO | Para calefacción eléctrica o bomba de calor: +13 % sobre el anual. |
| `fe_sen_2050` | 0,03 | 0,03 (cota superior PELP/DER) | CONFIRMA | 0,03 con rango [0; 0,05]. |
| *(nuevo)* `fe_sen_trayectoria_S2` / `_S3` | lineal 2024→2050 en `feRed()` | tabla anual (carbón fuera en 2035 o en 2040) | NUEVO, **requiere cambiar el evaluador** | La lineal sobrestima la red en 2029-2040 frente al escenario central y la subestima en 2025-2027. `Mundo.v` solo lee números, así que hoy el evaluador ignora estas tablas. Propuesta: que `feRed()` lea la tabla y reporte S2 (central) y S3 (conservador, la regla de RICS). |

Efecto en el evaluador: `fe_sen_2024` entra en `creditoRed30` y en el acumulado. Con 0,2131 el crédito de la FV a 30 años sube ~4 %.

### 2.2 Carbono: materiales

| id | Nuestro | ZEB | Veredicto | Usar |
|---|---|---|---|---|
| `ef_clinker_cl` | 963 | 963 (930 nacional / 985 importado) | CONFIRMA | 963 |
| `ef_cemento_cl` | 690 | 684 derivado; empresas 563-620 | CONFIRMA orden | 690 |
| `cemento_por_m3_hormigon_cl` | 354 | 354 | CONFIRMA | 354 |
| `ef_hormigon_cl` | **270** (220-330) | **320** (línea base Chile GBC 2026) | CORRIGE | **320**, rango [272; 365]. El 270 es solo el clínker; áridos, aditivos, planta y transporte suben el valor a ~320. |
| *(nuevo)* `ef_hormigon_dap_bajo_carbono` | — | 179 (DAP GN35) | NUEVO | Valor del gen `edificio_hormigon_bajo_carbono`. |
| `ahorro_cemento_bajo_carbono` | 0,25 | HormiEco ≥ 0,30; DAP 0,44; meta FICEM 0,25 | CONFIRMA, sube el central | **0,30**, rango [0,25; 0,44]. Hoy existe producto con ≥30 %; 0,25 era la meta de 2030. |
| `ef_acero_eaf` | 0,69 (worldsteel global) | **0,287** (EPD AZA) | CORRIGE para Chile | **0,287**, rango [0,287; 0,767]. Ojo: es market-based (contrato 100 % renovable), y 0,767 es la EPD de AZA de 2017. |
| *(nuevo)* `ef_acero_barra_bf_cap` | — | 2,55 | NUEVO | Línea base del gen `esp_acero_eaf` (barra importada o integrada). |
| `ef_acero_bfbof`, `ef_acero_promedio` | 2,34; 1,92 | no verificados | SIN CAMBIO | Se mantienen para barras importadas. |
| `co2_biogenico_madera` | 0,92 | **0,787** (pino radiata, 429 kg/m³) | CORRIGE central | **0,787**. El 0,92 supone 500 kg/m³ genérico. |
| `ei_m2_hormigon_cl` | 167 | 167 confirmado, pero es un edificio de bajo consumo | CORRIGE su uso | Mantener 167 para la comparación con CLT (101) y agregar **`ei_m2_hormigon_tipico_cl` = 377** (236-565) como línea base de un proyecto normal. |
| `ei_m2_clt_cl` | 101 | 101 (A1-A3 = 90) | CONFIRMA | 101 |
| `ei_m2_albanileria` | 250 (supuesto) | **229** (EAF) a 291 (BF), derivado de RASMI | CONFIRMA orden y reemplaza el supuesto | 229, rango [229; 291] |
| `ei_m2_acero` | 420 | 409-439 con acero BF; **117** con EAF | CONFIRMA solo con BF | 420 con rango [117; 439] |
| `ei_pv` | **1.500** | **1.050** (IEA PVPS: 35,8 g/kWh) | CORRIGE | **1.050**, rango [800; 1.500]. Con 1.500 el año de neteo de la FV se atrasa. |
| `pv_rendimiento_santiago` | 1.500 | Z06: **1.510 AC** (Explorador Solar) / Z03: 1.733-1.831 DC (PVGIS) | Los dos agentes no coinciden | **1.510**, rango [1.350; 1.830]. El evaluador multiplica por kWp y busca la energía entregada, que es AC. PVGIS (DC, inclinación óptima) queda como p90. |
| `ei_techo_verde_extensivo` | 25 (supuesto) | no investigado | SIN CAMBIO | Sigue siendo un supuesto. Falta una EPD de membrana y sustrato. |
| `ei_arbol_plantado`, `frac_rehab_vs_nuevo` | 50; 0,5 | no verificados | SIN CAMBIO | — |
| `ei_demolicion` | 20 | 15 (cálculo de Z03) | CONFIRMA orden | 20 |
| `seq_copa_kgC_m2`, `c_a_co2` | 0,28; 3,667 | confirmados | CONFIRMA | — |
| `descuento_seq_santiago` | 0,65 | el crecimiento de 0,12-0,36 cm/año se confirma; el descuento sigue sin fuente | SIN RESPALDO | Mantener y marcarlo como supuesto. |

### 2.3 Energía y diseño pasivo

| id | Nuestro | ZEB | Veredicto | Usar |
|---|---|---|---|---|
| `dem_calef_casa` / `dem_calef_depto` | 152 / 85 | ejemplo ilustrativo del folleto CEV 2018 (RT 2007) | CORRIGE alcance | Reetiquetar como "Santiago, RT 2007". Para permisos desde el 28-nov-2025 usar el nuevo **`dem_base_ds15_zonaD_bloque` = 51,2** (24,1 de calefacción + 27,1 de enfriamiento). |
| `dem_elec_no_residencial` | 120 | ~140 (nota técnica, no oficial) | PARCIAL | 120-140, supuesto |
| `ahorro_envolvente_mejorada` | 0,35 | 0,34 de RT 2007 a DS 15; sobre DS 15 cada medida aporta 0,04-0,40 | CONFIRMA si se declara la base | 0,35 con rango [0,04; 0,5] |
| `ahorro_envolvente_pasiva` | 0,70 | 0,84-0,93 en Chile | CONFIRMA, amplía el rango | 0,70 con rango [0,5; 0,93]; **cuesta +37 a +40 %** |
| `ahorro_techo_verde_energia` | 0,05 | cota física 12 % (4 pisos) y 28 % (1 piso); retail en Santiago 16 % | CONFIRMA | 0,05 con rango [0; 0,16], escalado por la razón techo/superficie |
| `ahorro_sombra_arbol_enfriamiento` | 0,10 (sin fuente) | Sacramento (Csa): 5,2 % medido; 18 % para un árbol de 30 años al poniente; +1,9 % de calefacción | CONFIRMA parcialmente, ahora con fuente | 0,10 con rango [0; 0,18], solo en fachadas O y S |
| Fórmula `dem × (1−ahorro)…` de metricas.md | — | ignora el enfriamiento, que en Santiago pesa igual que la calefacción | CORRIGE | Modelar calefacción y enfriamiento por separado y por zona (`passive_measures_cl`) |

### 2.4 Agua y riego

| id | Nuestro | ZEB | Veredicto | Usar |
|---|---|---|---|---|
| `et0_anual_santiago_mm` | 1.250 | **1.320** (CORFO 1.322; Open-Meteo 1.405) | CORRIGE (Z07) | 1.320; también `metodo_riego.ET0_mm_anio` de intervenciones.json |
| `et0_enero_santiago_mm_dia` | 5,5 | **6,0** | CORRIGE (Z07) | 6,0. Es el que usa el evaluador (×120 días), así que el riego de verano sube 9 %. |
| `precipitacion_efectiva_frac` | 0,5 | 0,45 | CORRIGE (Z07) | 0,45 |
| *(nuevo)* `riego_techo_extensivo_mm_anio` | — (el evaluador usa ks 0,2) | **520** (442-598) L/m²·año bruto | NUEVO | Para `techo_verde_nativo` y `biosolar`. Hoy el evaluador calcula 0,2 × 6,0 × 120 / 0,9 ≈ 160 L/m²: subestima unas 3 veces. Hay que contarlo como costo operacional. |
| *(nuevo)* `riego_techo_supervivencia_min_mm` | — | 211 L/m² entre noviembre y marzo | NUEVO | Piso para un "riego de rescate" (Figueroa 2025). |
| `wucols_ks`, `eficiencia_riego_goteo` | — | confirmados | CONFIRMA | — |
| `c_escorrentia_techo_verde_ext` | 0,5 (baja) | 0,5 (media); en una tormenta T=10 vale 0,75 | CONFIRMA | 0,5 y subir la confianza a media |
| `retencion_techo_verde_ext` | 0,45 | 0,45, con rango hasta 0,70 | CONFIRMA | — |

### 2.5 Biodiversidad (BAF)

| id | Nuestro | ZEB | Veredicto | Usar |
|---|---|---|---|---|
| `baf_meta_residencial`, `baf_techo_verde_*`, `baf_veg_conectada_suelo`, `baf_cuerpo_agua`, `baf_infiltracion` | 0,6; 0,5/0,7/0,8; 1,0; 0,5; 0,2 | folleto BFF 2020 | CONFIRMA | — |
| `baf_parcialmente_sellado` | 0,3 | **0,1** (BFF 2020) | CORRIGE | 0,1 |
| `baf_veg_sin_suelo_menos_80cm` | 0,5 | 0,5 (20-40 cm) y 0,6 (41-80 cm) | MATIZA | 0,5 con rango [0,5; 0,6] |
| *(nuevo)* `baf_permeable_sin_vegetacion` / `baf_pavimento_con_vegetacion` | — | 0,2 / 0,4 | NUEVO | El evaluador pondera el pavimento permeable con `baf_semiabierto` = 0,5: **está sobrestimado**. Para adoquín sin vegetación corresponde 0,2. |
| *(nuevo)* `baf_cesped_cortado` | — | 0,5 | NUEVO (Z07) | El césped no vale 1,0. |
| *(nuevo)* `baf_muro_trepadora_suelo` | — (se usa 0,7 para todo) | 0,5 | NUEVO (Z07) | Trepadoras con raíz en el suelo valen 0,5; los paneles, 0,7. |
| Pesos BAF en general | tratados como dato | "verbal-argumentativos", y difieren hasta 0,2 entre ciudades | MATIZA | Marcarlos como supuesto de política |

### 2.6 Costos de intervenciones existentes (los puntos que pediste mirar)

Están en `intervenciones_nuevas.json → correcciones_a_existentes`.

| Tipología | Campo | Nuestro | ZEB | Veredicto y qué usar |
|---|---|---|---|---|
| `techo_extensivo_sedum_nativas` | costo | 100.000-205.000 CLP/m² (conversión desde EE. UU.) | Toronto: pago en lugar C$200/m² ≈ 150.000 CLP | **CONFIRMA el orden de magnitud. No hay precio chileno.** Mantener el valor y la marca `estimado`. El `_casos_chile_y_costos.md` convierte con USD 950 (8 % bajo). Solo las plantas nativas cuestan 18-27 mil CLP/m², con una densidad de 6-9 plantas/m² que es un supuesto. |
| idem | carga | 80-150 kg/m² | **120-250** (6-15 cm, Manual UCEN) | CORRIGE. Z13 y Z14 hablan de 120-250 en general. |
| idem | sustrato | 8-12 cm | **10-15 cm** (con 5 cm el sustrato llega a 54 °C) | CORRIGE |
| idem | riego | 0,05-0,15 m³/m²·año | **0,442-0,598** | CORRIGE (también para `techo_biosolar` y `techo_semiintensivo`) |
| idem | mantención | 1.000-20.000 CLP/m²·año | 5-10 % del CAPEX al año ≈ 7.600-15.300 | CORRIGE el piso |
| idem | especies | sedum, pata de guanaco, frankenia, oxalis, bulbine | paletas UCEN medidas (Erigeron, Glandularia, Haplopappus, Menodora, Nassella, Cistanthe, Frankenia, Eryngium) | CORRIGE. *Oxalis rosea* no tiene respaldo (su congénere falló en el techo UCEN). |
| `techo_frio_alto_albedo` | costo | 8.000-25.000 CLP/m² | **0-7.258** (0 si el color se especifica desde el inicio; 0,175 UF/m² si hay que pintar) | CORRIGE. Solo en zonas A, C y D. |
| `techo_solar_fv` | costo | 1-2 M CLP/kWp | **460-655 mil CLP/kW** sin IVA (índice Minenergía 2025, suma de medianas) | CORRIGE a la baja. Con IVA: 547-779 mil. Nunca es neutra. |
| `edificio_hormigon_bajo_carbono` | efecto | 0,20-0,45 | **0,30-0,44** (−96 a −141 kgCO2e/m³) | CORRIGE. El costo de 0-15.000 CLP/m³ sigue siendo un **supuesto** sin cotización. |
| `edificio_madera_masiva` | prima | 0-15 % | **+10 a +22 %** (UNAB, CIM UC) | CORRIGE. Marcar que no es presupuesto neutro. El entramado ligero de 1-2 pisos sí lo es (−0,3 a −6 %). |
| `fachada_trepadora_cables` | BAF | 0,7 | 0,5 | CORRIGE. Vásquez 2020 (PUC) da fuente para hasta −8 °C. |

### 2.7 Especies (`especies_parche.json`)

Z04 contrastó las 59 especies del repo: 41 se confirman, 10 se corrigen, 1 se refuta y 7 quedan sin contraste. Los cambios concretos:
- **Conservación (RCE vigente, oct-2026):** la palma chilena es **EN**, no Vulnerable. A patagua, naranjillo y chañar les faltaba VU; a lingue, VU entre las regiones XV y VI; a canelo, EN entre XV y VI. Algarrobo, belloto y guayacán ya decían VU, y ahora llevan el decreto. El copihue silvestre está protegido por el D.S. 129/1971: comprarlo solo de vivero.
- **Origen:** *Frankenia chilensis* y *Bomarea salsilla* (voqui) son nativas, no endémicas.
- **Nombres aceptados:** *Schinus latifolia*, *S. polygama*, *Lepechinia salviae*, *Tilia europaea*, *Platanus hispanica* (sin ×) y *Neltuma chilensis* (según UdeC).
- **Riego según vivero:** mitique (el repo dice L, los viveros Medio/Alto), chilca (el repo dice M, el vivero Bajo), voqui (el repo dice L, el vivero Medio).
- **Toxicidad:** colliguay se **refuta** en parte: el látex no es tóxico; las semillas sí. Litre (litreol) y palqui se confirman.
- **Usos sin respaldo:** *Oxalis rosea* en techo extensivo y *Alstroemeria ligtu* en techo intensivo.
- **Precios:** el rango del repo (bolsas de 5-25 L) se confirma en 27 especies. En bolsa de 12×25 cm la misma especie cuesta **4 a 14 veces menos** (quillay: $1.800 frente a $8.000-25.000). El parche agrega `costo_vivero_clp_verificado` con cada cotización (vivero, tamaño, URL y fecha) sin borrar el rango del repo.
- **64 especies nuevas** con origen, RCE, uso, clase de riego y precio. Faltan altura, copa, color y forma 3D: no van al generador 3D hasta completarlas.

---

## 3. Palancas de "mismo presupuesto" que el motor no tiene hoy

**Diagnóstico del evaluador:** `inventario()` solo cuenta lo que se **agrega** (FV, techos, fachadas, suelos y árboles). No tiene inventario del edificio en sí: m³ de hormigón, t de acero, m² de vidrio ni partidas. Por eso hoy no puede expresar ninguna palanca de obra gruesa, que es donde está todo el ahorro con doble dividendo. Además, `costo.capex_uf` viene del sustituto del prototipo con ±25 % fijo y una base de 0, y no admite deltas negativos por gen. Para el modo 2 (optimizar un proyecto con el mismo costo) hacen falta tres cosas:

1. **Un inventario de partidas del proyecto**, leído del IFC (IfcWall, IfcSlab, IfcColumn, IfcWindow, IfcSpace bajo cota 0) o del itemizado (formato MINVU DS 49/27 o Mercado Público): m³ de hormigón por grado, kg de enfierradura, m² de aislación, tabique, ventana por orientación y cupos subterráneos. Tiene que tener costo directo, GG y utilidad separados (Z02 §6.5).
2. **Genes con ΔCAPEX con signo y ΔCO2e incorporado**, que se apliquen sobre ese inventario. Van en `intervenciones_nuevas.json` (costos en CLP como delta; negativo = ahorro):

| Gen (id) | Tipo | ΔCAPEX | ΔCO2e | Confianza | Notas |
|---|---|---|---|---|---|
| `esp_acero_eaf` | binario | 0 (supuesto) | −2.053 a −2.263 kg/t (−100 a −111 kg/m²) | media | La de mayor impacto. Preguntar el proveedor actual. |
| `est_optimizacion_estructural` | continuo, factor 0,90-0,97 sobre m³ y t | −0,186 a −0,214 UF/m² | −11 a −19 kg/m² | media | Abate carbono con ahorro (Canelo) |
| `est_menos_estacionamiento_subterraneo` | entero (cupos) | −490 a −650 UF/cupo | −4,5 a −6,8 t/cupo | media | Riesgo del DS 68 en el TC. La venta perdida (~350 UF) se reporta aparte. |
| `est_compactar_subterraneo` | binario | −49 a −65 UF/cupo | −0,45 a −0,68 t/cupo | baja (supuesto) | — |
| `est_acero_cortado_doblado` | binario | −0,049 a −0,078 UF/m² | −0,3 a −1,5 kg/m² | media | — |
| `esp_hormigon_grado_ajustado` | por elemento | −0,07 a −0,35 UF/m³ | −19 kg/m³ | baja | Con firma del calculista |
| `esp_radier_7cm` | por recinto | −0,195 UF/m² | −9,2 kg/m² | media | Solo interiores sin vehículos |
| `esp_cemento_puzolanico` | binario | −7,6 % por saco | −289 kg/t de cemento | baja | Solo mezclas en obra |
| `esp_aislacion_lana_vidrio` | binario | −788 a −2.223 CLP/m² | −3,0 a −3,7 kg/m² | **alta** | EPD de los dos productos |
| `esp_tabique_pino` | binario | −0,21 UF/m² | −6,1 kg/m² | baja | Exigencias de fuego (OGUC 4.3) |
| `esp_bloque_hormigon` | binario | −0,066 a −0,07 UF/m² | −4,9 a −8,6 kg/m² | baja | Factores de ICE (no comerciales) |
| `esp_ventana_pvc` | binario | −2 % a +18 % | −52 kg/m² de ventana | media | Solo con cotización |
| `obra_gestion_rcd` | binario | −0,1 a −0,64 % del costo directo | sin cuantificar | media | — |
| `pas_orientacion_ns` | binario | 0 | −20,7 kWh/m²·año en zona D | media | Solo en modo terreno o anteproyecto |
| `pas_redistribuir_vidrio` | WWR por orientación | −0,78 a −1,88 UF/m² de vidrio | −3,1 kWh/m²·año | media | Ahorra CAPEX en todas las zonas |
| `pas_reducir_vidrio` | continuo | igual | −9,4 kWh en D; **+5,3 en I** | baja | Prohibido en G a I |
| `pas_ventilacion_cruzada` | binario | 0 | −5,7 kWh | media | — |
| `pas_masa_termica` | binario | 0 | −8,7 kWh | baja | Solo con estructura de H.A. o albañilería |
| `pas_alero_norte` | continuo 0-1,2 m | 0 a 1,5 UF/m² | −6,2 kWh en D | media | Solo zonas A y D |
| `pas_muro_eifs_extra` | binario, **con costo** | +0,16 UF/m² | −6,4 kWh | media | Mejora que se paga con otros genes |

3. **La regla de presupuesto neutro como restricción dura del optimizador.** Va en `regla_presupuesto_neutro` del JSON y dice: Σ ΔCAPEX ≤ 0, con el ahorro mínimo y el costo máximo de cada rango; base = costo directo del presupuesto; GG, utilidad e IVA al final; tolerancia ±0,5 %. Quedan fuera los ahorros operacionales, los subsidios y la venta de estacionamientos. Las "mejoras financiadas" (techo verde, árboles, FV, aislación extra) solo entran si la suma de los genes de ahorro las cubre (receta `zeb_mejora_financiada`).

Reglas que el motor necesita además:
- **Restricción por zona térmica:** menos vidrio y alero cambian de signo en las zonas E a I. El gen lleva `zonas_termicas_validas`; la zona sale de `thermal_zones_cl.tabla_comunas`.
- **Restricción de etapa:** orientación, cupos y estructura solo valen antes del permiso o con modificación de proyecto (Z13 y Z15: solo 6 de las 49 intervenciones se aplican sin el arquitecto cuando ya hay permiso).
- **Separar el carbono incorporado del edificio** (nueva métrica `carbono.incorporado_edificio_t`, con ef_hormigon_cl, ef_acero_eaf y el inventario) del de las intervenciones. Agregar el **año de neteo** con la definición dinámica de Z03 §11 (con reposiciones y con S0, S2 y S3).
- **Gen de tamaño de plantación** para la vegetación: joven y barato (quillay de 12×25 cm a $1.800) o grande y caro (de 2-2,5 m a $29.500). Cambia el CAPEX en un orden de magnitud y retrasa la copa. Se puede modelar con `crec` en el evaluador, que hoy ya usa 10 años lineales.

---

## 4. Parche (archivos, esquema y cómo fusionar)

| Archivo | Contenido | Esquema |
|---|---|---|
| `data/neteo/zeb/coeficientes_parche.json` | 36 coeficientes: 12 reemplazos, 9 ajustes de rango o reetiquetas, 15 nuevos | El de `coeficientes.json` más `accion`, `veredicto`, `valor_actual`, `rango_actual` e `informe_zeb`. `indexarCoeficientes()` lo lee tal cual. Para fusionar, reemplazar por `id` y agregar los nuevos. |
| `data/neteo/zeb/intervenciones_nuevas.json` | 20 genes nuevos, 12 correcciones a tipologías existentes, 4 recetas ZEB y la regla de presupuesto neutro | El de `intervenciones.json` más `modo_zeb` (`presupuesto_neutro`, `gen`, `zonas_termicas_validas`). `costo.signo` advierte que los rangos son deltas. Categorías nuevas: `especificacion`, `estructura`, `obra`, `pasivo`. `mapeo_evaluador` apunta a campos que **todavía no existen** (`Proyecto.partidas.*`). |
| `data/neteo/zeb/especies_parche.json` | 59 `parches` (por id de especies.json, cada uno con `cambios` y su fuente) y 64 `nuevas` (con los campos de especies.json; lo no verificado queda en null) | Las cotizaciones van con vivero, tamaño, precio, URL y fecha. Incluye las 3 paletas de techo UCEN. |

Orden sugerido para fusionar (de menor a mayor riesgo):
1. Coeficientes con veredicto CORRIGE y fuente oficial o EPD: `fe_sen_2024`, `ef_hormigon_cl`, `ef_acero_eaf`, `ei_pv`, `et0_*`, `baf_parcialmente_sellado`.
2. `riego_techo_extensivo_mm_anio`, más la línea del evaluador que riega el techo con `wucols_ks`.
3. Especies: RCE y nombres primero; precios después.
4. Genes nuevos: solo cuando exista el inventario de partidas.

## 5. Contradicciones y vacíos detectados en ZEB

- **Rendimiento FV:** Z03 propone 1.700-1.830 y Z06 confirma 1.510. Lo resolví en 1.510 (AC) con p90 en 1.830.
- **Error de unidad en `materials_lowcarbon.json`:** en los pares con precio MINVU (Z01-005, 006, 007, 013, 015, 020, 021 y 025), `delta_costo_clp` está en CLP pero `delta_costo_unidad` dice "UF/m3" o "UF/m2". Por ejemplo, Z01-005 dice −14.324 "UF/m3", cuando son 0,3511 UF ≈ $14.324. En el parche recalculé desde los valores en UF.
- **Sin precio:** hormigón DAP o HormiEco, barras por proceso, techo verde chileno, hermeticidad y recuperador de calor. Son la pregunta abierta número uno para un "mismo presupuesto" demostrable: hay que pedir cotización paralela a Polpaico y AZA.
- **ICE (Bath):** desde el 30-sep-2026 está prohibido su uso no educativo. Los pares de bloque y ladrillo (Z01-020/021) usan ICE v3: reemplazarlos por EPD locales antes de ir a producción.
- **El DS 15 en la RM:** Z06 advierte que hay que verificar el PPDA de la Región Metropolitana antes de asumir el DS 15 puro en Santiago.
