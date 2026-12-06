# Z07 · Impacto ambiental: biodiversidad, polinizadores, temperatura, agua y aire

Agente Z07 · Zero Extra Budget (NETEO) · Fecha de consulta: 2026-12-05
Dataset: `data/impact_coefficients_verified.json` (+ `.csv`), 103 registros. Auxiliares: `scratch/Z07/`.

---

## 1. Resumen ejecutivo

Se revisaron 35 coeficientes del repo: los de confianza baja que tocan impacto ambiental y otros de agua, calor, aire y biodiversidad con confianza media. **22 se confirman, 13 se corrigen (más un supuesto interno, la pendiente UTCI) y ninguno se refuta de forma estricta.** Los casos que más se acercan a una refutación son el jardín de lluvia (C=0,1 pasa a 0,3) y el césped en el BAF (1,0 pasa a 0,5). En el dataset hay 103 registros: 21 confirma (`cf_t10` y `cd1_t10` van juntos), 14 corrige, 2 completa y 66 nuevo.

Hallazgos que cambian el motor de NETEO:

1. **ET0 de Santiago estaba subestimada**: 1.250 mm/año y 5,5 mm/día en enero. Las fuentes dan 1.322 mm/año y 6,0 mm/día (CORFO-INNOVA 2014, medido) y 1.405 mm/año y 6,5 mm/día (Open-Meteo 2015-2024). Recomendado: **1.320 mm/año; enero 6,0**.
2. **El riego por balance anual es erróneo para plantas de bajo ks.** Un balance diario con datos reales da un riego neto de **37-59 L/m²·año para ks=0,1**, de 143-166 para ks=0,2, de 505-535 para ks=0,5 y de 889-931 para césped (ks=0,8). El césped coincide con la cifra chilena de 1.000 L/m²·año de la U. de Chile. La fórmula del repo daba 0 para ks=0,1 y 107 para ks=0,2.
3. **PD10 = 80 mm se confirma** leyendo el mapa de isoyetas DGA del manual SERVIU: el área urbana queda entre las isoyetas de 70 y 90 mm.
4. **BAF de Berlín**: el repo mezcla la tabla antigua (anterior a 2019) con valores de memoria. La norma vigente (enero 2022) cambia seis pesos. El más relevante: **césped cortado vale 0,5, no 1,0**, y la meta de 0,6 solo corresponde a predios de ocupación ≤0,37 (0,3-0,45 en predios densos).
5. **MP2,5**: la referencia de EE.UU. era 8 µg/m³ y debe ser **10,0** (EPA 2010). Santiago es **22 µg/m³** (SMA 2023-25, rango 18-25). El factor de escala baja de 2,75 a 2,2, o sea 20 % menos remoción estimada.
6. **Jardín de lluvia**: la evidencia de campo da 63 % de reducción de volumen (meta-análisis 2025, 50 sistemas) y 74 % de caudal punta. El C efectivo sobre el área aportante es **0,3**, no 0,1.
7. **Techo verde extensivo**: C=0,5 sirve para volumen anual, pero para la tormenta de diseño T=10 en Santiago el valor realista es **0,75**. Los módulos de 10 cm de la UdeC mostraron retención "escasa".
8. **UTCI**: la pendiente real del polinomio es 0,25 °C por K de Tmrt (el repo supone 0,2). La sombra de árbol da **−5 °C de UTCI** (rango −3 a −8), coherente con el −6 del repo.
9. **Adaptación (ARClim, API abierta y funcionando)**: en la comuna de Santiago los días >30 °C pasan de 63 a 123 (SSP5-8.5), la temperatura media sube 1,8 °C, la lluvia baja 11 % y la frecuencia de sequía sube de 30 % a 43 %. El riego neto subiría 17-32 % según el ks.
10. **Biodiversidad con datos chilenos**: solo 14 % de los árboles de Santiago son nativos (4 % en 2002). Chile tiene ~450 especies de abejas nativas; el Jardín Botánico Chagual registró 46 (42 nativas). Las exóticas emiten hasta 78 veces más COV biogénicos que las nativas.

Encaje en Zero Extra Budget: casi todo el beneficio ambiental medible se logra **reasignando el mismo presupuesto de paisajismo** (césped por pradera o arbustos nativos, mismas plantaciones con especies de bajo COVB, orientación de la sombra, escorrentía dirigida a áreas verdes). Los techos verdes, muros vivos y plomería de aguas grises son CAPEX adicional: se reportan como opcionales y sus ahorros operacionales quedan aparte.

---

## 2. Hallazgos principales (cuantificados)

### 2.1 Agua

| Coeficiente (id repo) | Repo | Recomendado | Rango | Veredicto | Evidencia clave |
|---|---|---|---|---|---|
| `et0_anual_santiago_mm` | 1250 | **1320** mm/año | 1250-1450 | corrige | CORFO 2014: 1322; Open-Meteo 2015-24: 1405 |
| `et0_enero_santiago_mm_dia` | 5,5 | **6,0** mm/día | 5,5-6,6 | corrige | CORFO 6,0; Open-Meteo 6,53 |
| `pd10_santiago_mm` | 80 | **80** mm | 70-90 | confirma | Mapa DGA en MPALL; récord DMC 111,1 mm |
| `precipitacion_efectiva_frac` | 0,5 | **0,45** (depende de ks) | 0,25-0,65 | corrige | Balance diario propio; solo 9 % de la lluvia normal cae oct-mar |
| `c_escorrentia_techo_verde_ext` | 0,5 | **0,5** (volumen anual) | 0,3-0,7 | confirma | Calabria 0,32-0,50; Lisboa 63-82 % retención |
| (nuevo) techo verde, pico T=10 | - | **0,75** | 0,5-0,9 | nuevo | Derivado de UdeC (punta −20 a −60 %) |
| `c_escorrentia_jardin_lluvia` | 0,1 | **0,30** (área aportante) | 0,15-0,5 | corrige | Meta-análisis 2025: −63 % volumen, −74 % punta |
| `retencion_techo_verde_ext` | 0,45 | **0,45** | 0,25-0,70 | confirma | Rango ampliado por Lisboa |
| `wucols_ks` | 0,1/0,2/0,5/0,8 | igual | - | confirma | WUCOLS IV: <10 %, 10-30 %, 40-60 %, 70-90 % de ET0 |
| `pp_anual_santiago_mm` | 286,3 | 286,3 | 150-450 | confirma | Normal DMC Quinta Normal |
| `cf_t10`, `cd1_t10` | 1,0 / 0,17 | igual | - | confirma | MPALL tablas 5.4-1 y 5.4-2 |

**Riego neto por clase de ks** (balance diario, Open-Meteo 2016-2024, TAW 40-80 mm; para consumo bruto dividir por la eficiencia):

| ks (WUCOLS) | Riego neto (L/m²·año) | Bruto goteo (0,9) | Aumento a 2050 (SSP5-8.5) |
|---|---|---|---|
| 0,1 muy bajo | 37-59 | 41-65 | +32 % |
| 0,2 bajo | 143-166 | 158-185 | +23 % |
| 0,3 bajo-medio | 259-284 | 288-316 | n/c |
| 0,5 medio | 505-535 | 561-595 | +18 % |
| 0,8 alto (césped) | 889-931 | 988-1034 | +17 % |

Contraste con datos chilenos: pasto 1.000 L/m²·año y árboles 250 L/m² de copa·año (U. de Chile, FCFCN); árboles en meses de máxima demanda 14/18/26 L/m²·semana para bajo/medio/alto (ACHIPPA 2012), que equivale a ks de 0,33/0,43/0,62 en enero. Reyes-Paecke et al. (2019) midieron con medidores de Aguas Andinas que el riego real supera la demanda modelada, con el césped como causa principal.

### 2.2 Temperatura

| Coeficiente (id repo) | Repo | Recomendado | Rango | Veredicto | Evidencia clave |
|---|---|---|---|---|---|
| `dt_fachada_verde_superficie` | −10 K | **−10 K** (típico en horas centrales) | −5 a −30 | confirma | Santiago −30 K máx. (Victorero 2015); Madrid −20 K; Italia −7,7 K |
| `dutci_sombra_arbol` | −6 | **−5** °C UTCI | −8 a −3 | confirma | Cálculo UTCI + Sevilla medido |
| (nuevo) pendiente UTCI/Tmrt | 0,2 | **0,25** | 0,24-0,26 | corrige | 108 combinaciones con pythermalcomfort |
| `dtmrt_sombra_arbol` | −30 K | **−25 K** | −39 a −15 | corrige | Lisboa: −15,6 K modelado, −39 K par extremo |
| `icu_lst_a_taire` | 0,35 | **0,35** (sigue supuesto) | 0,2-0,55 | confirma | Calgary 0,52; Chile: LST 30 m subestima |
| `dt_parque_dia` | −0,94 | **−0,94** (techo local −2,5) | −2,5 a −0,5 | confirma | Santiago: 7 parques, media 2,5 °C, máx. 7,1 |
| `ahorro_sombra_arbol_enfriamiento` | 10 % | **6 %** | 2,6-9,7 % | corrige | Atenas (Tsiros 2010) |

Datos chilenos medidos (clase A-C):
- 94 áreas verdes en 3 ciudades chilenas (Salgado et al. 2025): en terreno son **9,3 °C más frías** en superficie que su entorno; las superficies sombreadas, 12-17 °C más frías que las soleadas. La LST de Landsat a 30 m ve solo 0,4 °C. Esto confirma el límite que el repo ya declara: la LST a 30 m subestima el efecto local.
- Corporación Ciudades, evento del 29-ene-2024: LST >42 °C en Quilicura, Pudahuel, Renca y Cerro Navia (máx. 43,4). Parques con −5,5 °C (Santiago Amengual, Pudahuel), −4,6 (Parque de los Reyes) y −3,4 (San Luis Orione).
- Muro vivo en Santiago: hasta −24 % de carga de refrigeración en un supermercado (simulación validada, García 2019).
- Techos fríos: de 31 materiales de techo en Chile el SRI va de 28 a 100. En Santiago, la pintura reflectiva sin otra aislación bajaría 85 % el gasto de refrigeración pero subiría 270 % el de calefacción (simulación de una memoria de la U. de Chile): obliga a evaluar el año completo.

**Nota de orientación.** En el hemisferio sur la fachada soleada es la **norte** (más poniente por la tarde). Los estudios de Madrid hablan de muro sur: no copiar la orientación.

### 2.3 Biodiversidad y polinizadores

**BAF de Berlín** (fuente oficial: Muster-Festsetzungen BFF, enero 2022, y folleto del Senado):

| id repo | Repo | Vigente 2022 | Veredicto |
|---|---|---|---|
| `baf_sellado` | 0,0 | 0,0 | confirma |
| `baf_parcialmente_sellado` | 0,3 | **0,1** (0,2 permeable sin plantas; 0,4 pavimento con vegetación) | corrige |
| `baf_semiabierto` | 0,5 | **0,4** | corrige |
| `baf_veg_sin_suelo_menos_80cm` | 0,5 | **0,5** (20-40 cm) / **0,6** (41-80 cm) | corrige |
| `baf_veg_sin_suelo_mas_80cm` | 0,7 | 0,7 (81-150 cm) / 0,9 (>150 cm) | confirma |
| `baf_veg_conectada_suelo` | 1,0 | 1,0 solo con hierba+arbustos+árboles >10 m; **césped cortado 0,5**; pradera 0,6; setos 0,7; arbustos grandes 0,8; árboles pequeños 0,9 | corrige |
| `baf_infiltracion_lluvia_techo` | 0,2 | 0,2 | confirma |
| `baf_cuerpo_agua` | 0,5 | 0,5 (+0,1 con vegetación) | confirma |
| `baf_techo_verde_extensivo` / `semi` / `intensivo` | 0,5 / 0,7 / 0,8 | 0,5 (+0,1 con retención) / 0,7 / 0,8 | confirman |
| `baf_muro_verde` | 0,7 | 0,5 trepadora con suelo; 0,7 con panel o sustrato; máx. 10 m de altura | corrige |
| `baf_meta_residencial` | 0,6 | 0,6 (ocupación ≤0,37); 0,45 (0,38-0,49); 0,3 (≥0,5) | corrige |

**Línea base chilena.** Solo 14 % de los árboles de Santiago son nativos (más de 6 millones de árboles; 4 % en 2002). El 85 % de la flora de espacios públicos es exótica. En 16 parques, el platanero oriental es 14 % y el quillay 13,8 % del arbolado: ambos superan el límite de 10 % por especie. Es decir, **la regla 10-20-30 no se cumple hoy en Santiago**, igual que en las 151 ciudades de Kendal et al.

**Aves.** En 455 puntos de Santiago hay 35 especies (31 nativas). La abundancia de aves nativas sube con la cobertura leñosa y la de exóticas (paloma, gorrión) baja. En parques grandes hay 25 especies nativas; con ruido sobre 52 dB y NDVI bajo 0,5 dominan las exóticas.

**Polinizadores.** Chile tiene unas 450 especies de abejas nativas (cerca de 70 % endémicas; 5 familias). Registros urbanos de Santiago:

| Sitio | Dato |
|---|---|
| Jardín Botánico Chagual (cerro San Cristóbal), 2009-10 | 46 especies (42 nativas), 325 individuos |
| Plaza Loreto Cousiño (Providencia), 2021 | 13 taxones nativos tras intervención de microescala |
| Cerro Escuela La Cantera (San Bernardo), 2024-25 | de 9 a 33 especies tras dos "Comarcas" (comparación antes-después, no controlada) |
| Quebrada de Macul | 13 especies de abejas; 17 plantas de alimento en primavera, 28 en primavera-verano |

Plantas nativas que sostienen polinizadores: ortigas nativas (*Loasa tricolor*, *L. triloba*, *L. placei*, base de las *Caupolicana*), capachitos (*Calceolaria*, abejas aceiteras), *Baccharis*, ñipa (*Escallonia rubra*), *Sphaeralcea obtusiloba*, *Cistanthe grandiflora*, culén, quillay, peumo, maitén. Lista completa en el dataset (`plantas_nativas_polinizadores`).

Respaldo a la meta de nativas: una revisión sistemática de 2024 (165 estudios) halla que 120 muestran mejor desempeño de las nativas. La meta de 0,7 del repo es **política, sin cifra científica**; con una línea base de 14 % es ambiciosa.

### 2.4 Aire

| Coeficiente (id repo) | Repo | Recomendado | Veredicto |
|---|---|---|---|
| `c_pm25_eeuu_ref` | 8 µg/m³ | **10,0** (8,5-12,6) | corrige |
| (nuevo) MP2,5 Santiago | ~25 | **22** (18-25), promedio trianual 2023-25 | nuevo |
| `remocion_pm25_g_m2` | 0,28 | 0,28 (0,13-0,36 en 10 ciudades) | confirma |
| `efecto_concentracion_pm25` | 0,127 % | 0,24 % máx. (rango 0,05-0,24 % en 10 ciudades) | confirma |

Con las nuevas cifras, la remoción por m² de copa en Santiago es 0,28 × (22/10) = **0,62 g/m²·año**, no 0,84. El efecto sobre la concentración sigue bajo 1 %: 22 µg/m³ × 0,24 % = 0,05 µg/m³. La tarjeta debe seguir diciendo "kg removidos", nunca "el aire mejora X %".

**Cuidado con los estudios chilenos de captura.** Una revisión de 2023 estima que un quillay deposita 2,6 kg de MP2,5 al año. Eso es unas 100 veces el flujo neto de Nowak. Son mediciones de **retención bruta de MP total en hoja**, no de flujo neto de MP2,5 con resuspensión. Sirven para ordenar especies, no para magnitudes.

**COV biogénicos y ozono.** El ozono excede la norma en un tercio de los días de verano en algunas zonas de la RM. Las especies exóticas emiten hasta 78 veces más COVB que las nativas (10 especies, 31 % del arbolado). *Platanus × acerifolia* emite 6,4 veces más que *Schinus molle*, y el isopreno es más de 86 % del total. Alto riesgo: *Robinia*, *Liquidambar*, *Prunus cerasifera*, *Olea*, *Acacia dealbata*, *Betula*, *Platanus*. Bajo riesgo: quillay, peumo, tara, pimiento, espino, maitén.

### 2.5 Adaptación al cambio climático (ARClim, 1980-2010 vs 2035-2065)

| Indicador | Santiago (comuna) | Quilicura | Las Condes | Gran Santiago (34 comunas) |
|---|---|---|---|---|
| Días con Tmax >30 °C (hoy → SSP5-8.5) | 63 → 123 | 74 → 127 | 19 → 60 | 46 → 102 |
| Días en olas de calor >30 °C | 35 → 93 | 46 → 100 | 7 → 40 | 24 → 74 |
| Tmax media anual (°C) | 23,9 → 25,8 | 23,8 → 25,7 | 21,4 → 23,4 | 22,7 → 24,7 |
| Temperatura media (°C) | 15,8 → 17,6 | 15,6 → 17,4 | 14,3 → 16,2 | 15,1 → 16,9 |
| Precipitación acumulada (mm) | 345 → 308 (−11 %) | 314 → 280 | 357 → 319 | 369 → 329 |
| Frecuencia de sequía (%) | 30 → 43 | 30 → 43 | 28 → 40 | 29 → 43 |
| Máximo diario de lluvia (mm) | 39,6 → 40,4 (+2 %) | 36,9 → 37,7 | 35,2 → 36,0 | 40,6 → 41,4 |

Con el escenario moderado SSP2-4.5, los días >30 °C en Santiago son 109 (en vez de 123). Lectura para NETEO:

- **Calor**: la amenaza se duplica en el Gran Santiago, con más peso en el norponiente. Árboles, sombra y albedo reducen exposición de personas, no la amenaza.
- **Sequía**: más riego por m² (+17 a +32 %) y menos lluvia. Refuerza la restricción dura de riego y el ks bajo.
- **Lluvia intensa**: casi sin cambio proyectado (+2 %); el riesgo pluvial lo controla la impermeabilización, no el clima. Por eso la escorrentía dirigida a áreas verdes sigue siendo útil.

**Qué riesgo reduce cada intervención** (según los coeficientes verificados):

| Intervención | Calor (exposición) | Sequía / agua | Inundación pluvial | Calidad del aire |
|---|---|---|---|---|
| Árbol de sombra (nativo, bajo COVB) | alta (UTCI −5 °C, Tmrt −25 K) | consume 250 L/m² copa·año | baja | media (retiene MP, escala 0,6 g/m²·año) |
| Pradera o arbustos nativos en vez de césped | media (menos LST local) | alta (ahorra 50-90 % del riego) | media (C 0,12-0,25) | baja |
| Techo verde extensivo | baja en el aire; alta en techo | consume riego | media en volumen, baja en pico (C 0,75) | nula |
| Muro verde | alta en fachada (−10 a −30 K), aire <0,5 K | consume riego | nula | nula |
| Jardín de lluvia / biofiltro | baja | media (retiene agua en sitio) | alta (−63 % volumen) | baja |
| Techo o pavimento frío | media (−0,2 K aire por +0,1 albedo) | nula | nula | nula; con penalización invernal en Santiago |

---

## 3. Fuentes verificadas

Clasificación: A oficial estructurado directo · B oficial que requiere extracción · C abierto no oficial · D estimado o modelo · E inaccesible.

| Fuente | Organismo | URL exacta | Clase | Consulta |
|---|---|---|---|---|
| Open-Meteo Historical API (ET0 y lluvia 2015-24) | Open-Meteo / ECMWF | https://archive-api.open-meteo.com/v1/archive?latitude=-33.445&longitude=-70.683&start_date=2015-01-01&end_date=2024-12-31&daily=et0_fao_evapotranspiration,precipitation_sum&timezone=America%2FSantiago | D | 2026-12-05 |
| Tabla 8.2 ETo por localidad | CORFO-INNOVA (CNR) 2014 | https://repositoriodigital.corfo.cl/server/api/core/bitstreams/c651bf74-d22b-43c3-b514-a283c3cad0d9/content | B | 2026-12-05 |
| Manual de Pavimentación y Aguas Lluvias, cap. 5 | MINVU / SERVIU RM | https://pavimentacion.metropolitana.minvu.cl/doc/MPALL/mpall3docs/Cap%205%20Diseno%20elementos%20Urbanos%20de%20Infraestructura%20de%20Aguas%20Lluvias.pdf | B | 2026-12-05 |
| Precipitación histórica Quinta Normal | DMC | https://climatologia.meteochile.gob.cl/application/historico/aguaCaidaHistoricaMensual/330020 | A | 2026-12-05 |
| ARClim API de datos | MMA / CR2 / CCG-UC | https://arclim.mma.gob.cl/api/datos/comunas/json/?attributes=NOM_COMUNA,$CLIMA$hot_days$annual$present | A | 2026-12-05 |
| Documentación API ARClim | MMA | https://arclim.mma.gob.cl/media/learning/API_ARClim.pdf | A | 2026-12-05 |
| Informe técnico MACAM-3 (MP2,5 2023-25) | SMA | https://snifa.sma.gob.cl/General/Descargar/1104445814 | A | 2026-12-05 |
| MP2,5 por comuna 2025 | Observatorio Público / SINCA | https://observatoriopublico.cl/indicador/sinca_pm25_anual/ | C | 2026-12-05 |
| PM2,5 nacional EE.UU. 2000-2021 | US EPA | https://cfpub.epa.gov/roe/download/032_ambient-PM_exh-4.csv | A | 2026-12-05 |
| Urban tree effects on fine PM | USDA Forest Service (Nowak 2014) | https://www.fs.usda.gov/nrs/pubs/jrnl/2014/nrs_2014_nowak_002.pdf | B | 2026-12-05 |
| BFF Berechnung y Muster-Festsetzungen (ene-2022) | Senado de Berlín | https://www.berlin.de/sen/uvk/_assets/natur-gruen/landschaftsplanung/bff-biotopflaechenfaktor/tf_bff.pdf | A | 2026-12-05 |
| Folleto BFF (metas por ocupación) | Senado de Berlín | https://www.berlin.de/sen/uvk/_assets/natur-gruen/landschaftsplanung/bff-biotopflaechenfaktor/broschuere_bff_als_oekologisches_planungsinstrument.pdf | A | 2026-12-05 |
| Biorretención, meta-análisis de campo | J. Hydrology 2025 | https://doi.org/10.1016/j.jhydrol.2025.134163 | B | 2026-12-05 |
| Techo verde extensivo en Calabria | Water 2019, 11:1378 | https://www.mdpi.com/2073-4441/11/7/1378 | B | 2026-12-05 |
| Techos verdes, zona central de Chile | U. de Concepción (tesis) | https://repositorio.udec.cl/items/bdea2d3e-2742-4775-9f35-ad1015306a44 | C | 2026-12-05 |
| Techos verdes en Santiago (LIVE) | Reyes et al. 2016, Ecol. Eng.; Water 2018 | https://doi.org/10.1016/j.ecoleng.2016.10.025 | B | 2026-12-05 |
| Consumo de agua en áreas verdes de la RM | U. de Chile, FCFCN | https://uchile.cl/noticias/207600/hacia-la-reduccion-del-consumo-de-agua-en-areas-verdes-en-la-rm | C | 2026-12-05 |
| Riego de áreas verdes en Santiago | Reyes-Paecke et al. 2019, LUP 182 | https://doi.org/10.1016/j.landurbplan.2018.10.006 | B | 2026-12-05 |
| WUCOLS IV | UC Davis / UCANR | https://ucanr.edu/blog/garden-notes/article/how-much-water-do-my-plants-need-summer | C | 2026-12-05 |
| Ley 21.075 | Diario Oficial | https://www.diariooficial.interior.gob.cl/publicaciones/2018/02/15/41984/01/1353300.pdf | A | 2026-12-05 |
| D.S. 40/2022 MINSAL, reglamento de aguas grises | BCN | https://www.bcn.cl/leychile/navegar?idNorma=1203416 | A | 2026-12-05 |
| Muros vivos en clima semiárido (Santiago) | Victorero et al. 2015, Energy Procedia | https://doi.org/10.1016/j.egypro.2015.12.160 | B | 2026-12-05 |
| Muros vivos y carga de un supermercado en Santiago | IBPSA 2019 | https://publications.ibpsa.org/proceedings/bs/2019/papers/BS2019_211051.pdf | B | 2026-12-05 |
| Áreas verdes de 3 ciudades chilenas, in situ | Salgado et al. 2025, Urban Sci. | https://doi.org/10.3390/urbansci9110485 | A | 2026-12-05 |
| Zonas frías del Gran Santiago | Corporación Ciudades | https://corporacionciudades.cl/zonas-frias-refugios-climaticos-gran-santiago/ | C | 2026-12-05 |
| Parques de Santiago y desigualdad | IOP Conf. Ser. 471 (2019) | https://doi.org/10.1088/1757-899x/471/10/102042 | B | 2026-12-05 |
| Copa y temperatura del aire (Calgary) | npj Urban Sustainability 2025 | https://www.nature.com/articles/s42949-025-00277-x | B | 2026-12-05 |
| Árboles de calle, Atenas | Tsiros 2010, Renew. Energy | https://doi.org/10.1016/j.renene.2009.12.021 | B | 2026-12-05 |
| Tipuana tipu en Lisboa | Atmosphere 2018, 9:12 | https://www.mdpi.com/2073-4433/9/1/12 | B | 2026-12-05 |
| Plaza Alameda, Sevilla | IOP Conf. Ser. Earth Environ. Sci. 1568 | https://doi.org/10.1088/1755-1315/1568/1/012043 | B | 2026-12-05 |
| COVB del bosque urbano de la RM | U. de Chile | https://repositorio.uchile.cl/handle/2250/121697 | B | 2026-12-05 |
| Censo de arbolado de la RM | U. de Chile, FCFCN | https://forestal.uchile.cl/noticias/155849/realizan-censo-de-arboles-y-estudian-efecto-de-la-contaminacion | C | 2026-12-05 |
| Abejas del Jardín Botánico Chagual | Proyecto apifauna Chagual | http://abejaschagual.blogspot.com/ | C | 2026-12-05 |
| Qué plantar para abejas nativas | Fundación Abejas de Chile | https://abejasdechile.com/que-plantar-para-las-abejas-nativas/ | C | 2026-12-05 |
| Aves y vegetación en Santiago | Sci. Rep. 2022; Gayana | https://www.nature.com/articles/s41598-022-08654-7 | B | 2026-12-05 |
| Nativas vs exóticas en horticultura urbana | Urban Ecosystems 2024 | https://link.springer.com/article/10.1007/s11252-024-01610-5 | B | 2026-12-05 |

---

## 4. Datos efectivamente disponibles

- **ARClim API** (sin clave, JSON): 69 indicadores climáticos para las 345 comunas del país (52 en la RM), para 1980-2010 y 2035-2065 (SSP5-8.5 y SSP2-4.5), anual y mensual. Descargué 37 columnas de 13 indicadores: `scratch/Z07/arclim_RM_comunas.csv` y `arclim_comunas_all.json`.
- **Open-Meteo**: ET0 FAO-56 y lluvia diaria desde 1940, gratis para uso no comercial: `scratch/Z07/om_santiago_2015_2024.json`.
- **DMC**: normales y totales mensuales por estación (HTML); ET diaria por estación (Pudahuel) solo con formulario de producto.
- **SMA/SINCA**: informes trianuales de MP2,5 por estación y API del Observatorio Público.
- **Dataset medido de confort térmico en 4 barrios de Santiago** (Osorio 2025, Zenodo 10.5281/zenodo.17685530; sombra y sol en paralelo): existe, pero Zenodo devolvió **HTTP 403** desde esta IP. Clase E.

---

## 5. Pruebas de acceso

| Consulta | Resultado |
|---|---|
| `curl` Open-Meteo archive, 10 años de ET0 y lluvia | HTTP 200, 84 KB. ET0 media 1405 mm; lluvia 382 mm; enero 6,53 mm/día |
| `curl` MPALL cap. 5 + extracción de la imagen JP2 de la Fig. 5.4-1 | OK. Isoyetas 70/80/90 mm sobre el área urbana |
| `webfetch` DMC Quinta Normal, histórico de lluvia | OK. Normal 286,3 mm; récord 111,1 mm el 3-jun-2002 |
| `curl -g` ARClim `/api/datos/comunas/json/?attributes=NOM_COMUNA,$CLIMA$hot_days$annual$present` | OK. Con `Anual` (mayúscula) y con `$` final: HTTP 500. La documentación usa `annual`; `max_5day_precip` y `ola_calor_compuesto_dmc` fallan en el periodo `present` |
| `curl` ARClim `/api/capas/` | 404; `/api/indicadores_climaticos/` y `/api/attributos/comunas/` sí responden |
| Descarga de `fs.usda.gov` (Nowak 2014) | 403 en `curl` y `webfetch`; se usó el extracto del buscador y la ficha de 10 ciudades |
| `webfetch` Berlín (versión en inglés) | 403. La versión alemana y el PDF Muster-Festsetzungen respondieron |
| Zenodo API y página del registro 17685530 | 403 "unusual traffic" |
| `curl` y `webfetch` curvasidf.cl | Falla de conexión (HTTP 000). No verificado |
| MDPI `/htm` y UC Davis (ccuh) | 403. Se usó el resumen del buscador |
| `uv run pythermalcomfort` UTCI | OK: 108 combinaciones, pendiente 0,24-0,26 |
| Balance diario de riego (`scratch/Z07/riego_balance.py`) | OK; resultados en el dataset |

**Herramientas.** El servidor MCP Croma que menciona el briefing **no está disponible** en esta sesión (solo hay Playwright y linear). Se trabajó con `web_search`, `webfetch`, `curl` y `uv run`.

---

## 6. Ejemplos reales

**ET0 mensual de Santiago (mm/día)**

| | Ene | Feb | Mar | Abr | May | Jun | Jul | Ago | Sep | Oct | Nov | Dic |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| CORFO 2014 | 6,0 | 5,4 | 4,3 | 3,1 | 2,1 | 1,6 | 1,5 | 1,9 | 2,8 | 3,9 | 5,1 | 5,9 |
| Open-Meteo 2015-24 | 6,53 | 5,92 | 4,82 | 3,09 | 1,93 | 1,43 | 1,53 | 2,03 | 2,87 | 4,06 | 5,54 | 6,50 |

**Cálculo de ejemplo.** Un jardín de 100 m² con arbustos nativos de ks=0,2 necesita 143-166 L/m² netos (14-17 m³/año), o 16-18 m³/año brutos con goteo (0,9). Si el mismo jardín fuera césped (ks=0,8), serían 99-103 m³/año brutos. La diferencia es de **~83 m³/año** de agua, sin cambiar el presupuesto de la obra gruesa. Con la fórmula del repo se habría estimado 107 L/m² para ks=0,2 y 857 para ks=0,8.

**Escorrentía de 200 m² de techo impermeable (T=10, i = 1,0 × 0,17 × 80 = 13,6 mm/h).** Con C=0,85, Q = 0,85 × 13,6 × 200 / 3600 = 0,64 L/s. Con un jardín de lluvia, el C efectivo de pico es 0,22 y Q baja a 0,17 L/s (volumen anual: C=0,31). Con el C=0,1 del repo se habría calculado 0,08 L/s, la mitad del caudal esperable.

**Quilicura vs Las Condes**: hoy 74 contra 19 días >30 °C; a 2050, 127 contra 60. La brecha de exposición entre comunas hoy (55 días) es mayor que el aumento proyectado en la comuna fresca (+41 días): priorizar sombra en el norponiente.

---

## 7. Cobertura

- **Geográfica**: Gran Santiago (RM) para todo lo medido; Chile para ARClim, aves, abejas y fachadas. Coeficientes de Berlín, Atenas, Lisboa, Sevilla, Madrid y Calabria se usan como análogos mediterráneos o por ser la fuente normativa (BAF).
- **Temporal**: ET0 y lluvia 2015-2024; lluvia DMC 1986-2026; MP2,5 2023-2025; proyecciones 2035-2065.

---

## 8. Limitaciones

1. **No hay medición propia de Santiago** para techo verde anual, jardín de lluvia, fachada verde (promedio diario) ni ΔUTCI. El dataset de Osorio (Zenodo) no se pudo bajar.
2. El balance de riego usa **lluvia de ERA5-Land, que sobreestima 20-35 %** respecto del normal DMC; el riego real sería algo mayor. El suelo (TAW 40-80 mm) y el umbral de riego (50 %) son supuestos.
3. **PD10** se leyó de un mapa en imagen; no hay tabla numérica. Los IDF de alta resolución (curvasidf.cl) no se pudieron consultar.
4. **−25 K de Tmrt y 0,75 de C de techo verde en T=10** son juicios míos entre fuentes, marcados como estimados.
5. **ARClim**: promedios comunales de celdas de 5 km, sin isla de calor a escala de manzana. El indicador `eto_mean` tiene magnitud absoluta inconsistente; solo se usa su cambio relativo.
6. `icu_lst_a_taire` sigue siendo un supuesto: la razón 0,52 de Calgary compara anomalías, no efectos de una intervención.
7. El BAF de Berlín es una norma local; sirve como estructura de puntaje, no como estándar chileno.
8. La lista de plantas polinizadoras sale de guías técnicas, no de un estudio de visitas en áreas verdes de Santiago.

---

## 9. Oportunidades de innovación

- **Conectar ARClim en vivo**: una consulta por comuna con un selector SSP2-4.5 / SSP5-8.5 y mostrar la propuesta bajo clima 2050 (más riego, más días >30 °C). Es un diferenciador barato frente a otras propuestas.
- **Riego por balance diario** con curva mensual de ET0 y lluvia, en vez de una fracción anual fija. Esto hace visible por qué el xerojardín importa y por qué el césped es la mayor palanca hídrica.
- **BAF con tabla vigente 2022** y metas por ocupación: da una métrica auditable que ninguna herramienta chilena de BIM-ambiental usa hoy.
- **Flag de COVB y de ks por especie** en `especies.json`: permite una restricción "sombra sin ozono".
- **Validación local**: usar el dataset de Osorio (cuando sea accesible) y el estudio de 94 áreas verdes para calibrar ΔUTCI y LST→aire.
- **Orientación de fachada** por hemisferio: regla simple, de costo cero, con efecto medido de hasta −30 K en superficie.

---

## 10. Recomendaciones para el MVP (y cómo encajan en Zero Extra Budget)

**Cambios de parámetros prioritarios (costo de implementación nulo):**

| Prioridad | Parámetro | Cambio |
|---|---|---|
| 1 | `baf_*` | Usar tabla Berlín 2022; césped cortado = 0,5; meta por ocupación |
| 2 | Riego | Balance diario/mensual con ET0 CORFO 1320 y ks; `precipitacion_efectiva_frac` solo como atajo por ks |
| 3 | `c_pm25_eeuu_ref` = 10; MP2,5 de Santiago por estación SINCA | Remoción en Santiago ~0,6 g/m²·año |
| 4 | `c_escorrentia_jardin_lluvia` = 0,3; techo verde con C=0,5 anual y 0,75 para T=10 | Dos coeficientes en vez de uno |
| 5 | `dutci_sombra_arbol` = −5 con pendiente 0,25 | Mantener rango [−8,−3] |
| 6 | `et0_*` = 1320 y 6,0 | Mostrar rango 1250-1450 |

**Palancas ambientales que no suben el CAPEX** (el costo debe validarse con Z02 y Z12; aquí solo se verifica el impacto):
- **Reemplazar césped por pradera o arbustos nativos** de ks 0,1-0,2 en el mismo m² de paisajismo: ahorra 50-90 % del riego, y en BAF pasa de 0,5 a 0,6-0,9.
- **Mismo número de árboles, otra especie**: cambiar exóticas de alto COVB por quillay, peumo, maitén o espino; cumplir 10-20-30 sin agregar árboles.
- **Orientar y ubicar la sombra** hacia fachadas norte y poniente, y reordenar sin costo las plantaciones previstas.
- **Escorrentía de techos hacia áreas verdes** (BAF +0,2 por m² desaguado, menos picos): es rediseño de pendientes, no obra adicional.
- **Evitar pavimento sellado** donde un suelo permeable o adoquín permita igual uso (BAF 0 → 0,2-0,4); validar costo unitario.

**Opcionales con CAPEX adicional (se reportan aparte, sin "pagarse" con ahorros operacionales):** techo verde (C 0,5 anual pero 0,75 en T=10; BAF 0,5-0,8), muro verde (−10 a −30 K en la fachada, solo −0,5 K en la calle), biofiltro, plomería de aguas grises (Ley 21.075 y D.S. 40/2022 exigen autorización sanitaria y red separada).

**Mensajes honestos para la interfaz:** el efecto del verde sobre la concentración de MP2,5 es <1 %; el techo verde ayuda al volumen anual, no al pico de una tormenta T=10; el xerojardín también consume más riego en 2050 (+23 %).

---

## 11. Preguntas pendientes

1. ¿Qué dicen los datos de Osorio (ΔUTCI sombra-sol medido en 4 barrios de Santiago)? Requiere otra red o descarga manual de Zenodo.
2. IDF de alta resolución (curvasidf.cl, HESS 2026) para T=2 y T=10 en Santiago: ¿el 80 mm de PD10 sigue vigente con la tendencia decreciente de intensidades?
3. ¿Hay estudio chileno de retención anual de un techo verde con lluvia de Santiago (la tesis de la UdeC usa simulador)?
4. ET0 medida de Pudahuel (DMC, producto RE2022) para cerrar la brecha entre 1322 (CORFO) y 1405 (Open-Meteo).
5. Tabla ks por especie chilena (MINVU Tomo III es cualitativa; "Áreas Verdes Inteligentes" MINVU-CONAF no se pudo consultar).
6. Costos unitarios chilenos de los reemplazos propuestos (césped por pradera, pavimento permeable) para confirmar neutralidad de presupuesto.

---

## 12. Qué confirma, corrige o refuta del repo

**Confirma (22 coeficientes del repo; 21 registros):** `baf_sellado`, `baf_veg_sin_suelo_mas_80cm`, `baf_infiltracion_lluvia_techo`, `baf_cuerpo_agua`, `baf_techo_verde_extensivo`, `baf_techo_verde_semiintensivo`, `baf_techo_verde_intensivo`, `castigo_monocultivo` (parámetro de política), `meta_frac_nativas` (política, ahora con línea base 14 %), `pd10_santiago_mm`, `wucols_ks`, `cf_t10`, `cd1_t10`, `pp_anual_santiago_mm`, `c_escorrentia_techo_verde_ext` (volumen anual), `retencion_techo_verde_ext`, `dutci_sombra_arbol`, `icu_lst_a_taire` (sigue siendo supuesto), `dt_parque_dia`, `dt_fachada_verde_superficie`, `remocion_pm25_g_m2`, `efecto_concentracion_pm25`.

**Corrige (13 coeficientes del repo, más la pendiente UTCI = 14 registros):**

| id repo | Antes | Ahora | Por qué |
|---|---|---|---|
| `et0_anual_santiago_mm` | 1250 | 1320 | CORFO 1322; Open-Meteo 1405 |
| `et0_enero_santiago_mm_dia` | 5,5 | 6,0 | CORFO 6,0; Open-Meteo 6,5 |
| `precipitacion_efectiva_frac` | 0,5 | 0,45 y por ks | Balance diario; 9 % de la lluvia cae oct-mar |
| `c_escorrentia_jardin_lluvia` | 0,1 | 0,3 | Meta-análisis de campo 2025 |
| `baf_parcialmente_sellado` | 0,3 | 0,1 | Norma Berlín 2022 |
| `baf_semiabierto` | 0,5 | 0,4 | Norma Berlín 2022 |
| `baf_veg_sin_suelo_menos_80cm` | 0,5 | 0,5-0,6 según espesor | Norma Berlín 2022 |
| `baf_veg_conectada_suelo` | 1,0 | 0,5 césped; 1,0 solo con estratos completos | Norma Berlín 2022 |
| `baf_muro_verde` | 0,7 | 0,5 trepadora; 0,7 panel | Norma Berlín 2022 |
| `baf_meta_residencial` | 0,6 | 0,3-0,6 por ocupación | Folleto Berlín |
| `c_pm25_eeuu_ref` | 8 | 10 | EPA 2010 |
| `dtmrt_sombra_arbol` | −30 | −25 | Lisboa (mediterráneo) |
| `ahorro_sombra_arbol_enfriamiento` | 10 % | 6 % | Atenas 2010 |
| pendiente UTCI/Tmrt (dentro de `dutci_sombra_arbol`) | 0,2 | 0,25 | Cálculo con polinomio UTCI |

**Refuta:** ninguno de forma estricta. Los que más se acercan son el 0,1 del jardín de lluvia (la evidencia de campo da retención de ~60 %, no 90 %) y el peso 1,0 del césped en el BAF.

**Completa / nuevo:** ET0 mensual, riego por ks, reúso de aguas grises (Ley 21.075), C de techo verde para T=10, MP2,5 de Santiago, COVB, abejas y plantas nativas, aves, composición del arbolado, ARClim para Santiago, Quilicura, Las Condes y media de 34 comunas.

**Sin verificar:** `si_*` (Índice de Singapur), `regla_10_20_30` (original de Santamour), `eficiencia_riego_goteo`, `ahorro_techo_verde_energia` y los coeficientes SERVIU de escorrentía por superficie, salvo CF y CD. Se tomaron como verificados por el repo.

---

## Notas para otros agentes

- **Z04 (flora chilena)**: lista de plantas nativas de polinizadores, flags de COVB bajo/alto (alto: *Robinia*, *Liquidambar*, *Prunus cerasifera*, *Olea*, *Acacia dealbata*, *Betula*, *Platanus*; bajo: quillay, peumo, tara, pimiento, espino, maitén), ks de WUCOLS y dotación ACHIPPA (14/18/26 L/m²·semana) para `especies.json`. Línea base: platanero 14 % y quillay 13,8 % en parques.
- **Z06 (diseño pasivo)**: fachada soleada = norte (hemisferio sur); sombra de árbol ahorra ~6 % de A/C (2,6-9,7 %); muro vivo hasta −24 % de refrigeración en un supermercado; pintura reflectiva en Santiago penaliza calefacción (+270 % en el caso extremo).
- **Z08 (normativa)**: Ley 21.075 (arts. 3, 7-10) y D.S. 40/2022 MINSAL (vigente desde nov-2024) para aguas grises: usos urbanos, recreativos, ornamentales; exige autorización de la SEREMI de Salud y red separada. Chile no tiene equivalente al BAF.
- **Z09 (datos y APIs)**: ARClim API abierta (69 indicadores, comunas, series); la sintaxis es `$CLIMA$<indicador>$annual$<present|future$ssp585|future$ssp245>` y se necesita `curl -g`. Open-Meteo `et0_fao_evapotranspiration` diario sin clave. SMA/SINCA para MP2,5 por estación.
- **Z02 y Z12 (presupuesto y casos)**: validar costo unitario de césped contra pradera nativa y de pavimento permeable; la plomería de aguas grises es CAPEX adicional.
- **Z03 (carbono)**: el verde no netea carbono de obra (ya señalado en el repo); aquí no se encontró evidencia nueva para cambiarlo.
- **Z10 (optimización)**: usar el riego neto por ks y el BAF 2022 como restricciones/objetivos; el aumento de riego a 2050 es de +17 a +32 %.
