# Z03 · Carbono, neutralidad y tiempo de neteo: metodologías, factores y benchmarks

Agente Z03 · fecha de trabajo 2026-12-05 · Proyecto Zero Extra Budget (NETEO)

Entregables: este informe, `data/emission_factors_cl.json` y `.csv` (100 factores), `data/carbon_benchmarks.json` (61 filas) y auxiliares en `scratch/Z03/` (scripts de cálculo, CSV oficial del SEN, planillas HuellaChile, PDF de FICEM, EPD de AZA, PELP).

---

## 1. Resumen ejecutivo

1. **El factor de la red que usa el repo está desactualizado y la trayectoria no es monótona.** La serie oficial vigente (CNE/Ministerio de Energía, la misma de la base HuellaChile 2025) da **0,2131 tCO2e/MWh en 2024 y 0,2468 en 2025** (subió 16 % por menos hidrología y más carbón). El repo usa 0,2017 (Cochilco, serie anterior a la Res. Ex. 61/2026). Con la fórmula lineal del repo, el 2025 saldría 0,195, 21 % bajo el dato real. El 2050 = 0,03 se sostiene como cota superior de la literatura oficial (≈30 gCO2/kWh con gas residual; ≈0 si hay restricción de neutralidad), pero la caída real será escalonada por el retiro del carbón (2033, 2035 o 2040 según el escenario PELP), no lineal.
2. **El hormigón chileno está mal calibrado en el repo.** Línea base nacional **320 kgCO2e/m³** (Chile GBC 2026, citado por Polpaico) frente a 270 del repo; la primera DAP de hormigón vigente en Chile (Polpaico GN35, EN 15804+A2) declara **179 kgCO2e/m³** (−44 %). Eso es una palanca de presupuesto neutro real (cambio de dosificación/producto, no de diseño).
3. **Acero de refuerzo chileno: 0,287 kgCO2e/kg (EPD AZA S-P-06700, A1-A3)**, no 0,69 del repo (que viene de worldsteel global y no se verificó). Ojo: ese valor usa un contrato de electricidad 100 % renovable; con red SEN sería mayor.
4. **El "piso" de 167 kgCO2e/m² (Felmer 2022) es un edificio de bajo consumo, no un promedio.** Mi ejemplo numérico de 5.000 m² de hormigón en Santiago da **A1-A5 ≈ 377 kgCO2e/m² (rango 236–565; ≈1.885 tCO2e)**, y ciclo de vida a 50 años de 976–1.372 kg/m², con el carbono incorporado entre 32 y 45 % del total.
5. **Tiempo de neteo: depende de qué energía se desplaza.** Envolvente con calefacción a gas: 2,5 años (casi insensible a la red). Fotovoltaica de 75 kWp: 2,5 años con la red congelada, 6,1 años con retiro del carbón en 2035 y 11,4 años (neto final ≈ 0) con red libre de emisiones en 2050. Envolvente con calefacción eléctrica: 6 a 33 años según escenario, o nunca. **Regla de diseño: una medida de eficiencia eléctrica solo reduce carbono mientras el factor de la red supere su propio carbono incorporado por kWh (FV: 36 g/kWh).**
6. **ICE (Bath) ya no se puede usar en herramientas.** Desde el 30-sep-2026 su uso no educativo está prohibido (hay una base comercial IC+). Alternativas verificadas: DAP/EPD chilenas, DEFRA vía HuellaChile (proxy británico), RASMI para masas.
7. **Compensar no es reducir.** Para igualar 1.885 tCO2e con arbolado se necesitarían ~9 ha de copa durante 30 años con Nowak (0,28 kgC/m²·año) descontado 0,65, o ~670 árboles maduros de 100 m² de copa solo para almacenar ese stock una vez. RICS y EN 15804+A2 prohíben contar compensaciones dentro del carbono de ciclo de vida.
8. **No existe límite regulatorio chileno por m².** Chile tiene metas de política (ENCS: reporte público de huella de carbono incorporado y operacional al 2030, edificios nuevos neto cero al 2050) y una herramienta en desarrollo (Huella Construcción, CChC/CDT/EBP/IC, línea base nacional prevista ~2027). Referentes extranjeros: Francia 650→490 (vivienda colectiva), Dinamarca 7,5 kgCO2e/m²/año (375 en 50 años con operación), Finlandia 16→12 kg/m²/año (800→600), UK/LETI 300 (2030).

---

## 2. Hallazgos principales (cuantificados)

### 2.1 Factor de emisión de la red (SEN)

| Año | Oficial (HuellaChile 2025 / CNE), tCO2e/MWh | Cochilco (repo) | Dif. |
|---|---|---|---|
| 2018 | 0,4187 | 0,4187 | 0 |
| 2019 | 0,4056 | 0,4056 | 0 |
| 2020 | 0,3834 | 0,3834 | 0 |
| 2021 | 0,4199 | 0,3907 | +7 % |
| 2022 | 0,3274 | 0,3006 | +9 % |
| 2023 | 0,2559 | 0,2421 | +6 % |
| 2024 | **0,2131** | 0,2017 | +6 % |
| 2025 | **0,2468** | n/d | |

- Recalculé la serie como promedio mensual ponderado por generación bruta del CSV oficial de datos.gob.cl (CNE): resultado idéntico a HuellaChile (0,2131 y 0,2468). Energía Abierta avisa que los valores publicados desde enero 2026 siguen la nueva metodología (Res. Ex. 61/2026: factor **operacional**, Nivel 1 IPCC 2006, solo CO2/CH4/N2O de combustión, generación **neta**, GWP AR6, biomasa con CO2 nulo) y que puede haber discontinuidad.
- **Estacionalidad:** meses entre 0,148 y 0,321 en 2024-25. Promedio mayo-septiembre: 0,2225 (2024, +4 % sobre el anual) y **0,2796 (2025, +13 %)**. Para calefacción eléctrica y bombas de calor el factor relevante es el invernal; la FV opera sobre horas con menos emisión que el promedio.
- **Residual vs. operacional:** la Res. 61/2026 crea además un factor residual (descuenta energía renovable trazada en Renova). Sirve para scope 2 market-based, no para ACV de edificio; usar el operacional promedio (location-based).
- **Aguas arriba:** el factor SEN no incluye cadena de suministro. Para gas natural, DEFRA WTT agrega 0,0344 kgCO2e/kWh (+17 %).

**Trayectoria futura (escenarios propios, tipo estimado, confianza baja):**

| Escenario | 2025 | 2029 | 2030 | 2035 | 2040 | 2050 | Base |
|---|---|---|---|---|---|---|---|
| S0 sin descarbonizar | 0,247 | 0,247 | 0,247 | 0,247 | 0,247 | 0,247 | RICS exige calcularlo siempre |
| S1 lineal del repo | 0,195 | 0,169 | 0,162 | 0,129 | 0,096 | 0,030 | 0,2017→0,03 |
| S2 central (carbón fuera 2035) | 0,247 | 0,145 | 0,120 | 0,050 | 0,040 | 0,030 | PELP Carbono Neutralidad |
| S3 lenta (carbón fuera 2040) | 0,247 | 0,209 | 0,200 | 0,140 | 0,070 | 0,050 | PELP Recuperación Lenta |
| S4 rápida (libre de emisiones 2050) | 0,247 | 0,129 | 0,100 | 0,030 | 0,015 | 0,000 | PELP Transición Acelerada |

Hitos verificados: PELP 2023-2027 (Informe Definitivo, abr-2025) retira todo el carbón en 2033 (TA), 2035 (CN) y 2040 (RL) y declara un sistema "100 % libre de emisiones al 2050" solo en TA; el estudio de flexibilidad DER (Min. Energía, oct-2024) cita para CN carbón de 17,8 % (2025) a 0 % (2035) y, en los escenarios con precio de carbono de 35 USD/t, una intensidad de **≈30 gCO2/kWh en 2050** (0 neto con restricción de neutralidad). Los valores intermedios son interpolaciones mías (no pude descargar la base de datos del modelo eléctrico del PELP: energia.gob.cl devuelve captcha). RICS pide usar el escenario oficial de menor descarbonización cuando hay varios (S3 sería el conservador) y calcular siempre uno sin descarbonizar.

### 2.2 Combustibles (HuellaChile 2025 v2, IPCC 2006 Tabla 2.4, PCI/densidad CNE BNE 2024, GWP AR5)

| Combustible | kgCO2e/unidad | kgCO2e/kWh PCI | Aguas arriba (DEFRA WTT) |
|---|---|---|---|
| Gas natural | 1,9805/m³ | **0,2026** | 0,3366/m³ (≈0,034/kWh) |
| GLP | 1,6747/L | **0,2278** | 0,1855/L (≈0,025/kWh) |
| Kerosene/parafina | 2,5869/L | 0,2604 | n/d |
| Diésel | 2,7145/L | 0,2684 | 0,6241/L |
| Gasolina | 2,2679/L | 0,2511 | 0,6066/L |
| Leña (solo CH4+N2O) | n/a | **0,0341** | 52,1/t (bioenergía) |

El repo (0,2026; 0,2278; 0,0341) coincide con estas cifras. El CO2 biogénico de la leña (112.000 kg/TJ ≈ 0,403 kgCO2/kWh) se reporta aparte; la Res. 61/2026 lo trata como nulo.

### 2.3 Materiales A1-A3 con respaldo chileno

| Material | Valor | Fuente | Tipo |
|---|---|---|---|
| Clínker local / importado / ponderado | 930 / 985 / **963** kgCO2/t | FICEM/ICH 2025 (base 2020) | oficial, alta |
| Cemento por m³ de hormigón | 354 kg (347 en 2030, 326 en 2050) | FICEM/ICH 2025 | oficial, alta |
| Factor clínker en cemento para premezclado | 0,80 (0,75 en 2030, 0,65 en 2050) | FICEM/ICH 2025 | oficial, alta |
| Cemento Cbb (plantas propias, alcance 1) | 563 kgCO2/t (2024) | Cbb Memoria 2024 | oficial, media |
| Hormigón, línea base nacional | **320 kgCO2e/m³** | Chile GBC 2026 vía Polpaico | literatura, media |
| Hormigón GN35 Polpaico (DAP) | **179 kgCO2e/m³** | DAP EN 15804+A2, vigente a 2030 | cotización, alta |
| Barra de refuerzo AZA (EPD S-P-06700) | **0,287 kgCO2e/kg** A1-A3; A4 0,053; C ≈ 0,108; D −0,361 | EPD International | oficial, alta |
| Aluminio, vidrio, plásticos, madera | 12,79; 1,40; 3,17; 0,27 kgCO2e/kg | DEFRA 2025 vía HuellaChile | literatura (UK), baja |
| Ladrillo | 0,24 kgCO2e/kg | rango británico (ICE v3 0,21; BEIS 0,241) | literatura, baja |

Cálculo de control del hormigón: 354 kg cemento × 0,80 × 0,963 = 272 kgCO2/m³ solo por clínker; sumando áridos, aditivos, planta y transporte se llega a ~320. Por eso el 270 del repo es un piso, no un promedio.

### 2.4 Otros factores relevantes

- **Fotovoltaica:** IEA PVPS 2023 (mono-Si en techo): 35,8 gCO2e/kWh con 976 kWh/kWp·año y 30 años ⇒ **≈1.050 kgCO2e/kWp** (el repo usa 1.500; rango 800-1.500). PVGIS-ERA5 para Santiago (-33,45; -70,66), pérdidas 14 %: **1.733 kWh/kWp·año** a 10° norte y **1.831** a 30° norte (repo: 1.500, subestima ~15 %).
- **Transporte de carga (DEFRA vía HuellaChile):** camión promedio 0,102 kgCO2e/t·km; articulado >33 t 0,077; tren 0,028; barco granel 0,0035.
- **Agua (B7):** 0,362 kgCO2e/m³ (DEFRA UK, suministro+tratamiento; no encontré factor chileno).
- **Residuos (C3-C4):** reciclaje de escombros 1,0 kgCO2e/t; vertedero de residuos comerciales 521 kg/t (no aplicar a escombros inertes).
- **Biogénico:** pino radiata, densidad básica 429 kg/m³ (NCh 819 vía INFOR) × 0,5 × 44/12 = **0,787 tCO2/m³** (repo: 0,92, genérico a 500 kg/m³).
- **Secuestro vegetal:** Nowak et al. 2013 confirmado: 0,28 kgC/m²·año de copa y stock 7,69 kgC/m² (28 ciudades de EE. UU.). Escobedo et al. 2016 confirmado: crecimiento diamétrico 0,12-0,36 cm/año en Santiago, pero mide diámetro, no carbono, así que el 0,65 sigue siendo supuesto.

### 2.5 Benchmarks y límites regulatorios (detalle en `data/carbon_benchmarks.json`)

| País | Instrumento | Valor | Alcance (importante) |
|---|---|---|---|
| Francia | RE2020 Ic_construction (obligatorio) | Vivienda colectiva 740→650 (2025)→580 (2028)→**490** (2031) kgCO2e/m²; vivienda individual 640→530→475→415; oficinas 980→810→710→600 | A1-A3, A4-A5, B4-B5, C1-C4 y D; sin B6; 50 años; antes de modulaciones |
| Dinamarca | BR18 §298 (obligatorio) | 12,0 kgCO2e/m²/año (2023-jun 2025); desde jul-2025: departamentos y oficinas **7,5** (indicativo 6,8 en 2027 y 6,1 en 2029), casas 6,7, otros 8,0; A4+A5 aparte 1,5 | **Incluye energía operacional**; 50 años ⇒ 375 kg/m² |
| Finlandia | Decreto 2/2026 (obligatorio) | Vivienda 3+ pisos 16,0 (800 kg/m²) en 2026-28 → **12,0 (600)** desde 2029; oficinas 20 → 17; escuelas 20 → 16; hospitales 29 → 28 | Ciclo de vida, 50 años (alcance exacto por verificar) |
| Países Bajos | MPG | 0,8 €/m²/año vivienda hasta jun-2026; desde 1-jul-2026 método A2: vivienda 1,6, oficinas 1,55, otros 1,85 | **Euros** (precio sombra; CO2 a 116 €/t); no convertible |
| Suecia | Clima declaración sin límite desde 2022; propuesta Boverket (mayo 2026) | 150-250 kgCO2e/m² BTA según tipo; otros 295, desde 2030 | Solo A1-A5; propuesta |
| Reino Unido | GLA/LETI/RIBA (voluntario, sin límite legal) | Upfront A1-A5: benchmark vivienda 850 / oficina 950; aspiracional 500 / 600; **objetivo 2030: 300 / 350**. RIBA total embodied vivienda <800 (2025), <625 (2030) | A1-A5 o A-C según el objetivo; 60 años |
| UE | Le Den et al. 2022; EPBD 2024/1275 + Reglamento Delegado 2026/52 | Promedio **600 kgCO2e/m²** (vivienda 400-800; no residencial 100-1.200), ~400 upfront. EPBD: declarar GWP desde 2028 (>1.000 m²) y 2030 (todos); hoja de ruta de límites antes del 1-ene-2027 | A1-C4 sin B6/B7; 50 años |
| Chile | Felmer 2022; piloto IC/EBP 2021 | 167 (H.A.) y 101 (CLT) kgCO2e/m² A1-A5; edificio público ~1.000 m²: 1.466 tCO2e en 60 años, B6 1.017 kg/m² | Casos únicos, baja representatividad |
| Brasil | J. Build. Eng. 2023 (53 proyectos) | Estructura H.A. multifamiliar 35-140 kgCO2/m² (A1-A3) | Solo estructura |
| Colombia | Uniandes 2020 | VIS/VIP Bogotá 158-231 kgCO2e/m² | LCA simplificado |

**Lectura para calibrar metas NETEO:** un edificio chileno típico de hormigón sale (estimado) con A1-A5 ≈ 380 kg/m²; la meta razonable hoy es ≤300 (LETI 2030 vivienda) y la ambiciosa ≤250. Dinamarca (375 kg/m² en 50 años con operación) no es comparable directo: su red y su demanda térmica son muy distintas. Francia 2028 (580 con B4 y C) ya está por sobre mi estimado A1-A5+B4+C = 436 kg/m², lo que sugiere que el estándar francés no exigiría mucho a un edificio chileno promedio.

### 2.6 Marcos y normas (qué dicen, con fuente abierta)

| Marco | Qué aporta a NETEO | Estado |
|---|---|---|
| **EN 15978** | Módulos A1-A5, B1-B7, C1-C4, D. Nueva edición **EN 15978:2026** (CEN, abr-2026) reemplaza la de 2011; ahora cubre edificios nuevos, existentes y rehabilitación | vigente |
| **EN 15804+A2:2019** | Reglas de las EPD; indicadores GWP-fossil, -biogenic, -luluc y total; biogénico −1/+1 | vigente |
| **ISO 14040/14044** | Marco ACV (definición de objetivo, inventario, impacto, interpretación) | norma de pago, no consultada directamente |
| **ISO 21930:2017** | Equivalente internacional de EN 15804 para EPD de productos de construcción | idem |
| **ISO 14067** | Huella de carbono de productos | idem |
| **ISO 14025** | Declaraciones ambientales Tipo III (base de las DAP chilenas) | citada por DAP Polpaico y EPD AZA |
| **RICS WLCA 2ª ed. (v3 ago-2024, vigente desde 1-jul-2024)** | Periodo de estudio 60 años; upfront = A0-A5 sin biogénico secuestrado; embodied = A0-A5, B1-B5, C1-C4; D aparte; **siempre calcular escenario descarbonizado y no descarbonizado**; tres sets de factores (decisión de diseño, reporte, uso real); compensaciones y almacenamiento temporal **no se cuentan** | verificado en el PDF |
| **Level(s) / UE** | El Reglamento Delegado 2026/52 (EPBD) fija RSP 50 años, etapas obligatorias A1-A5, B1-B4, B6, C1-C4, D1-D2 y GWP-total (fósil+biogénico+luluc); B5, B7, B8 opcionales; factores de energía futuros permitidos si son coherentes durante todo el periodo | verificado en EUR-Lex |
| **GHG Protocol** | Land Sector and Removals Standard publicado el 30-ene-2026 (v1.1 jun-2026, vigente 1-ene-2027); no cubre silvicultura, así que no resuelve el biogénico de madera estructural | verificado en sitio oficial |
| **HuellaChile (MMA)** | Factores para organizaciones, eventos, productos y comunas; base de datos 2025 v2 con ~700 filas de factores, GWP AR5, fuentes IPCC 2006, CNE BNE 2024 y DEFRA 2025 | verificado y descargado (49 hojas) |
| **Res. Ex. 61/2026 (Min. Energía)** | Metodología oficial del factor SEN operacional y residual (publicada 29-sep-2026) | verificada en BCN |
| **ENCS / Estrategia Climática de Largo Plazo** | Metas Chile: línea base nacional; reporte de huella incorporada y operacional al 2030; edificios nuevos neto cero 2050 | verificada en extracto del EAE |
| **Guía Construye2025/CChC/CDT (abr-2026)** y **Huella Construcción** | Guía de gestión de huella (con Carbon Leadership Forum Latam) y herramienta abierta en piloto con 50 proyectos CES de La Araucanía, financiada por Corfo | existencia verificada; contenido no leído |
| **Hoja de Ruta RCD y Economía Circular en Construcción 2035** | No la consulté (queda pendiente) | no verificado |

---

## 3. Fuentes verificadas

| # | Fuente | Organismo | URL exacta | Clase | Consulta |
|---|---|---|---|---|---|
| 1 | Factor de emisión mensual SEN (CSV) | CNE / Min. Energía | https://datos.gob.cl/dataset/d7703781-166a-4b9e-8d4b-57bbc6192a0a/resource/2120fb5e-00c2-4de6-9871-65578effa3f4/download/factor-de-emision-mensual-sen.csv | A | 2026-12-05 |
| 2 | Base de datos factores de emisión 2025 v2 (Excel) | HuellaChile, MMA | https://huellachile.mma.gob.cl/wp-content/uploads/2026/05/HuellaChile-Factores-de-emision2025_-Org-y-Ev_v2-Version-completa.xlsx | A | 2026-12-05 |
| 3 | Indicadores ambientales: factor SEN 2010-2018 | Min. Energía | https://energia.gob.cl/indicadores-ambientales-factor-de-emisiones-gei-del-sistema-electrico-nacional | A | 2026-12-05 |
| 4 | Res. Ex. 61/2026 metodología FE SEN | Min. Energía vía BCN | https://www.bcn.cl/leychile/navegar?idNorma=1228635 | A | 2026-12-05 |
| 5 | Energía Abierta, factores de emisión (nota de discontinuidad) | CNE | https://energiaabierta.cl/visualizaciones/factor-de-emision-sic-sing/ | A | 2026-12-05 |
| 6 | PELP 2023-2027 Informe Definitivo (abr-2025) | Min. Energía | https://energia.gob.cl/sites/default/files/documentos/informe_definitivo_pelp_2023-2027.pdf | B | 2026-12-05 |
| 7 | Integración de flexibilidad DER para carbono neutralidad (oct-2024) | Min. Energía | https://energia.gob.cl/sites/default/files/documentos/informe_final_der_vf.pdf | B | 2026-12-05 |
| 8 | Hoja de Ruta Net Zero Cemento y Hormigón Chile 2050 | FICEM / ICH / GCCA | https://blog.ficem.org/wp-content/uploads/2025/11/Hoja-de-Ruta-2050-Chile_Revision-Final_1.pdf | B | 2026-12-05 |
| 9 | EPD barras de refuerzo AZA S-P-06700 (EN 15804+A2) | EPD International / AZA | https://www.aza.cl/2024/wp-content/uploads/2023/01/DAP-Barras-de-Refuerzo-S-P-06700.pdf | A | 2026-12-05 |
| 10 | HormiEco y nota DAP GN35 | Polpaico / EMB | https://www.polpaico.cl/hormigones/hormieco/ y https://www.emb.cl/construccion/noticia.mvc?ni=polpaico-obtiene-certificacion-ambiental-clave-para-su-hormigon-y-lanza-solucion-con-39-menos-emisiones&nid=20260512w1 | C | 2026-12-05 |
| 11 | Memoria 2024 Cbb (tabla SASB) | Cementos Bío Bío | https://cbb.cl/wp-content/uploads/2025/04/CBB-Memoria-2024-digital-20_compressed.pdf | C | 2026-12-05 |
| 12 | Felmer et al. 2022, Sustainability 14:1249 | U. de Chile | https://doi.org/10.3390/su14031249 (abstract vía Crossref) | B | 2026-12-05 |
| 13 | Piloto de huella de carbono edificio público, Informe 3 | IC / EBP Chile | https://www.certificacionsustentable.cl/wp-content/uploads/2022/05/20211222_Piloto-de-Huella-Informe-3.pdf | B | 2026-12-05 |
| 14 | Huella Construcción (Edifica 2026) | Instituto de la Construcción | https://www.iconstruccion.cl/2026/11/10/huella-construccion-presento-en-edifica-2026-sus-avances-para-ampliar-la-medicion-del-carbono-en-edificaciones/ | B | 2026-12-05 |
| 15 | EAE Estrategia Nacional de Construcción Sustentable | MINVU | https://territoriociudadano.minvu.gob.cl/sites/default/files/2026-07/02_informe_ambiental_eae_encs.pdf | B (solo extracto) | 2026-12-05 |
| 16 | RASMI, Sci. Data 2024 | Heeren & Fishman et al. | https://www.nature.com/articles/s41597-024-03190-7 | C | 2026-12-05 |
| 17 | IEA PVPS Task 12 Fact Sheet 2023 | IEA PVPS | https://iea-pvps.org/wp-content/uploads/2024/05/Slides_IEA-PVPS_T12_Fact-Sheet-update-2023_v2.0.pdf | B | 2026-12-05 |
| 18 | PVGIS v5.3 (API) | JRC | https://re.jrc.ec.europa.eu/api/v5_3/PVcalc?lat=-33.45&lon=-70.66&peakpower=1&loss=14&angle=10&aspect=180&outputformat=json&raddatabase=PVGIS-ERA5 | A (modelo) | 2026-12-05 |
| 19 | Nowak et al. 2013 | USDA Forest Service | https://pubmed.ncbi.nlm.nih.gov/23583943/ | B | 2026-12-05 |
| 20 | Escobedo et al. 2016, Forests 7:121 | | https://doi.org/10.3390/f7060121 (Crossref) | B | 2026-12-05 |
| 21 | RICS Whole life carbon assessment, 2ª ed. v3 | RICS | https://www.localplan.winchester.gov.uk/assets/inline/1006/cn03-royal-institution-of-chartered-surveyors-rics-whole-life-carbon-assessment.pdf | B | 2026-12-05 |
| 22 | Reglamento Delegado (UE) 2026/52 | Comisión Europea | https://eur-lex.europa.eu/eli/reg_del/2026/52/oj | A | 2026-12-05 |
| 23 | EN 15978:2026 (noticia) | CEN-CENELEC | https://www.cencenelec.eu/news-events/news/2026/en-in-the-spotlight/2026-04-17-en-15978-2026/ | B | 2026-12-05 |
| 24 | GHG Protocol Land Sector and Removals Standard v1.1 | GHG Protocol | https://ghgprotocol.org/land-sector-and-removals-standard | B | 2026-12-05 |
| 25 | RE2020 Ic_construction | Francia (decretos 2021-1004, 2024-1258, 2026-16) vía navegador y prensa | https://re2020.jogdata.fr/chunk/GLOS_IC_CONSTRUCTION_001 | B (espejo no oficial) | 2026-12-05 |
| 26 | Klimakrav BR18 §298 | Dinamarca (SBST/DMR) | https://www.dmr.dk/baeredygtigt-byggeri/klimakrav-i-bygningsreglementet/ | B | 2026-12-05 |
| 27 | Decreto 2/2026 límites de huella de carbono | Finlandia (Finlex) | https://www.finlex.fi/fi/lainsaadanto/2026/2 | A | 2026-12-05 |
| 28 | MPG Bbl art. 4.159 | Países Bajos | https://www.rvo.nl/onderwerpen/wetten-en-regels-gebouwen/milieuprestatie-gebouwen-mpg y https://zoek.officielebekendmakingen.nl/stb-2025-432.html | A | 2026-12-05 |
| 29 | Boverket gränsvärden (propuesta mayo 2026) | Suecia | https://www.boverket.se/sv/om-boverket/boverkets-uppdrag-och-styrning/aktuella-uppdrag/avslutade-uppdrag/direktiv-for-byggnaders-energiprestanda/gwp-och-gransvarden/ | B (solo extracto; 403) | 2026-12-05 |
| 30 | Embodied Carbon Target Alignment / Climate Emergency Design Guide | LETI | https://www.leti.uk/_files/ugd/252d09_a45059c2d71043cdbcffc539f942e602.pdf | C | 2026-12-05 |
| 31 | Embodied carbon evidence base (GLA, RIBA) | WSP / Westminster CC | https://www.westminster.gov.uk/media/document/ev-r-003-embodied-carbon-evidence-base-study-update-september-2024 | C | 2026-12-05 |
| 32 | Benchmarking embodied carbon baselines Ireland (tabla RIAI/RIBA) | IGBC / U. Galway | https://www.igbc.ie/wp-content/uploads/2025/03/INDICATE-TechnicalReport-FINAL.pdf | C | 2026-12-05 |
| 33 | Towards embodied carbon benchmarks for buildings in Europe | Le Den et al. (Rambøll) | https://zenodo.org/records/6397514 | B | 2026-12-05 |
| 34 | Estructuras H.A. en Brasil, J. Build. Eng. | | https://doi.org/10.1016/j.jobe.2023.108234 | B | 2026-12-05 |
| 35 | Carbono incorporado VIS/VIP Bogotá | U. de los Andes | https://repositorio.uniandes.edu.co/entities/publication/49c5408f-c99f-43f7-a2b2-7046d888e474 | B | 2026-12-05 |
| 36 | ICE Database (política de uso) | Circular Ecology | https://circularecology.com/embodied-carbon-footprint-database.html | C | 2026-12-05 |
| 37 | Guía de gestión de huella (CChC/CDT) y Compromiso PRO | Construye2025 | https://construye2025.cl/2026/04/28/guia-para-la-gestion-de-la-huella-de-carbono-del-ciclo-de-vida-de-la-construccion/ | C (no leída) | 2026-12-05 |
| 38 | Pinus radiata, densidad básica 429 kg/m³ (NCh 819) | INFOR | https://bibliotecadigital.infor.cl/server/api/core/bitstreams/82e0571c-4394-4fb2-9bdd-b9d42b3a359c/content | B | 2026-12-05 |

---

## 4. Datos efectivamente disponibles

- **`data/emission_factors_cl.json` y `.csv`** (100 registros): electricidad (39: serie SEN 2010-2025, Cochilco, estacional invierno y 20 puntos de proyección en 5 escenarios), combustibles (16, por unidad, por kWh PCI y aguas arriba, incluida la leña), transporte (8), agua (1), residuos (4), materiales (21), fotovoltaica (3), secuestro (3), biogénico (1), obra, demolición, rehabilitación y GWP (4). 21 registros llevan veredicto sobre un coeficiente del repo. El JSON incluye además `trayectorias_FE_SEN` con la serie anual 2025-2080 de los 5 escenarios. Cada fila lleva ámbito, módulo EN 15978, valor, unidad, año, región, fuente, URL, fecha, tipo, confianza, supuestos, nota y, cuando corresponde, `repo_id` y `veredicto_repo`.
- **`data/carbon_benchmarks.json`** (61 filas): Francia (12), Dinamarca (6), Finlandia (18), Países Bajos (4), Suecia (3), Reino Unido/Irlanda (10), UE (2), Chile, Brasil y Colombia (6), con el alcance de módulos, periodo y normalización a kgCO2e/m² cuando es directa.
- **Auxiliares en `scratch/Z03/`:** `sen_mensual.csv` (CSV oficial CNE), `hc_2025_completa.xlsx`, `hc_2025_resumen.xlsx`, `hc_2024_completa.xlsx`, `resumen2025.txt` (volcado de la hoja RESUMEN), `pelp_def.txt`, `der.txt`, `ficem.txt`, `aza_dap.txt`, `rics.txt`, `dr2026_52.txt`, `pvgis_*.json`, `calc_ejemplo.py`, `calc_sens.py`, `ejemplo.json`, `sens.json`, `build_factors.py`, `build_bench.py`, `assemble.py`.

---

## 5. Pruebas de acceso

| Comando o consulta | Resultado |
|---|---|
| `curl` CSV datos.gob.cl factor mensual SEN | 1.ª vez HTTP 502; con User-Agent de navegador y reintento: 288 filas, 2010-2025 (fecha_act 2026-01-23) |
| `webfetch` energia.gob.cl (metodología FE SEN, PELP repositorio) | Captcha ("parece un bot"); se evitó usando el PDF directo `res_ex_formalizacion_factor_emision_pagenumber.pdf` vía BCN |
| `webfetch` BCN norma 1228635 | OK, texto completo de la Res. Ex. 61/2026 |
| `curl` Excel HuellaChile 2025/2024 | OK con User-Agent de navegador (el repo anotaba que "los PDF bloquean descarga": eso se supera con UA); 3,8 MB, 42 hojas |
| `curl` PELP Informe Definitivo (7 MB) y DER (3,4 MB) | OK, 136 páginas, extraídas con pypdf |
| `webfetch` MDPI (Felmer) y Finlex | HTTP 403; se resolvió con Crossref (abstract) y `curl` con UA para Finlex (HTML Next.js, tablas extraídas del JSON) |
| `webfetch` Boverket | HTTP 403; solo se tiene el extracto del buscador |
| `curl` PVGIS v5.3 Santiago | OK; ojo, el parámetro `aspect=0` en PVGIS es sur: hay que usar 180 en el hemisferio sur (primer intento dio 1.156 kWh/kWp, descartado) |
| Croma MCP | **No disponible** en esta sesión (solo hay servidores linear y Playwright); se usó `web_search`, `webfetch`, `curl` y `uv run --with pypdf/openpyxl` |
| Crossref API (Felmer, Escobedo, MMC 2023) | OK |

---

## 6. Ejemplo real: edificio de 5.000 m² de hormigón en Santiago

### 6.1 Supuestos (todos en `scratch/Z03/calc_ejemplo.py`)

- Tipología RASMI LAM-M "RM-C" (residencial de hormigón armado 5+ pisos), p50: hormigón 956 kg/m², acero 49, ladrillo 234, madera 19,2, vidrio 2,3, plásticos 1,2, aluminio 0,5 (n = 1 en la región: poca confianza).
- Factores A1-A3: hormigón 320 kgCO2e/m³ (2.350 kg/m³), acero 0,287 kgCO2e/kg (AZA), ladrillo 0,24, resto DEFRA/HuellaChile.
- A4: 1,26 t/m² × 40 km × 0,10163 kgCO2e/t·km. A5: 5 % de A1-A3 + 10 kg/m² (supuesto). Los 7 materiales cubren solo 65 % del A1-A5 (supuesto: terminaciones, aislación, instalaciones y fachada aportan 35 %).
- B4 = 20 % de A1-A3 (supuesto). C1-C4: 15,1 kg/m².
- Operación (supuesto): 85 kWh/m²·año de energía final (valor del repo, no verificado) repartidos en 34 kWh de electricidad, 36 de gas para calefacción y 15 de gas para agua caliente; puesta en servicio 2029; combustión de gas 0,2026 kgCO2e/kWh.

### 6.2 Carbono incorporado

| Concepto | kgCO2e/m² | tCO2e (5.000 m²) |
|---|---|---|
| A1-A3 de los 7 materiales (p25 / **p50** / p75) | 133 / **219** / 333 | 1.095 (p50) |
| de ello hormigón / ladrillo / acero / aluminio | 130 / 56 / 14 / 6 | |
| A4 + A5 | 5 + 21 | 130 |
| **A1-A5 total** (con +35 % de elementos no cubiertos) | **377** (p25 236 – p75 565) | **1.885** |
| B4 (reposición) | 44 | 219 |
| C1-C4 | 15 | 76 |
| **Incorporado total** | **436** | 2.180 |

Sensibilidades A1-A5: con hormigón DAP Polpaico (179 kg/m³) **284 kg/m²** (−25 %, −287 tCO2e); con HormiHBI (−30 % sobre 320) 317; con estructura tipo Brasil (0,23 m³/m², 25 kg/m² de acero, sin albañilería) 176 con hormigón de 320 y 123 con 179. Esto último muestra que la intensidad material RASMI (956 kg/m² de hormigón) pesa tanto como el factor del hormigón: hay que medirla con la cubicación real.

### 6.3 Carbono operacional (B6) según escenario de red

| Escenario | B6 año 1 (2029), tCO2e | kg/m²·año | B6 en 50 años, kg/m² | Ciclo de vida 50 años, kg/m² | Incorporado / total |
|---|---|---|---|---|---|
| S0 constante | 93,6 | 18,7 | 936 | 1.372 | 32 % |
| S1 lineal del repo | 80,3 | 16,1 | 619 | 1.055 | 41 % |
| S2 central | 76,4 | 15,3 | 587 | 1.023 | 43 % |
| S3 lenta | 87,3 | 17,5 | 643 | 1.079 | 40 % |
| S4 rápida | 73,7 | 14,7 | 540 | 976 | 45 % |

Como el gas (0,2026 kgCO2e/kWh) no se descarboniza en estos escenarios, la caída de la red solo afecta a los 34 kWh/m²·año eléctricos: el B6 total baja 21 % el primer año y 42 % acumulado a 50 años entre S0 y S4. Si la calefacción y el agua caliente fueran eléctricas la sensibilidad sería mucho mayor. Para comparar: el límite danés de 7,5 kgCO2e/m²/año (375 kg/m² en 50 años con materiales y operación) queda 2,6 a 3,7 veces por debajo de este edificio.

### 6.4 Año de neteo de dos intervenciones (y una tercera de control)

Año 1 de operación = 2029; "neteo" = primer año en que el ahorro acumulado de carbono supera el carbono incorporado de la medida (más reposiciones).

**I1. Mejora de envolvente** (aislación +60 mm EPS en fachada y techo y doble vidriado hermético con bajo emisivo): incorporado 6,5 kgCO2e/m² = 32,5 tCO2e (supuesto, rango 4-12); reduce 35 % la demanda de calefacción (supuesto del repo) = 63 MWh/año de gas.

| Variante | Ahorro anual | Neteo |
|---|---|---|
| Calefacción a gas, solo combustión | 12,8 tCO2e/año | **2,5 años (mediados de 2031)** |
| Calefacción a gas, con aguas arriba (+17 %) | 14,9 tCO2e/año | 2,2 años |
| Calefacción eléctrica (bomba de calor COP 3), S0 | 5,2 tCO2e el año 1 | 6,3 años (2035) |
| Idem, S1 / S3 | | 11,6 años (2040) / 9,8 años (2038) |
| Idem, S2 central | | **32,9 años (2061)**, neto a 50 años +11 t |
| Idem, S4 rápida | | **nunca**: −18 t a 50 años |

**I2. Fotovoltaica de 75 kWp** (≈410 m² de techo): incorporado 1.048 kgCO2e/kWp = 78,8 tCO2e; reposición de inversor en el año 15 (15 % del incorporado); genera 130 MWh el año 1 (1.733 kWh/kWp·año, degradación 0,5 %/año) y desplaza electricidad de red al factor del año.

| Escenario | Ahorro año 1 | Neteo | Neto a 30 años |
|---|---|---|---|
| S0 constante | 32,1 tCO2e | **2,5 años (2031)** | +805 t |
| S1 lineal repo | 21,9 | 3,8 años (2032) | +210 t |
| S3 lenta | 27,2 | 3,1 años (2032) | +244 t |
| S2 central | 18,9 | **6,1 años (2035)** | +90 t |
| S4 rápida | 16,8 | **11,4 años (2040)** | −3 t (neteo no sostenido tras la reposición del inversor) |

Con el 1.500 kgCO2e/kWp del repo: neteo en 3,5 años (S0) o 12,2 años (S2). El factor 35,8 g/kWh de la FV equivale al umbral 0,0358 tCO2e/MWh: bajo ese factor de red, la FV deja de evitar carbono. En S2 la red cae bajo 0,04 en 2040, así que después de esa fecha un panel evita muy poco.

**I3 (control, sin carbono incorporado extra): hormigón bajo carbono** en toda la estructura (2.034 m³): −195 tCO2e con HormiHBI (−30 %) o −287 tCO2e con el hormigón de la DAP de Polpaico (179 kg/m³). Neteo inmediato (año 0): es la única palanca de las tres que reduce el incorporado en lugar de gastarlo. El sobreprecio por m³ no lo medí: pasa a Z02.

**Compensación con árboles para el total A1-A5 (1.885 tCO2e):** secuestro de Nowak 0,28 kgC/m²·año × 3,667 × 0,65 = 0,67 kgCO2/m² de copa·año ⇒ 94.000 m² de copa durante 30 años (9,4 ha, 19 veces la superficie construida), o ~670 árboles maduros de 100 m² de copa solo para guardar ese carbono una vez (28 kgCO2/m² de copa de stock). Un árbol maduro urbano fija del orden de 10-30 kgCO2/año.

---

## 7. Cobertura

- **Geográfica:** Chile (SEN completo, no sistemas medianos de Aysén, Los Lagos ni Magallanes, que HuellaChile publica aparte); materiales: Santiago/Colina/Renca (AZA, Polpaico), cemento nacional; transporte, agua y residuos usan factores del Reino Unido; benchmarks de Europa y de LATAM (Brasil, Colombia).
- **Temporal:** red 2010-2025 oficial; proyecciones 2026-2080 (escenarios); materiales 2020-2026; normas vigentes a diciembre de 2026.

---

## 8. Limitaciones

1. **Los escenarios de la red 2030-2050 son míos.** Solo los hitos (retiro de carbón, ≈30 g/kWh o 0 en 2050) tienen fuente; no obtuve el modelo eléctrico del PELP (captcha). Etiqueté todo como `estimado` y confianza baja.
2. **Factores del SEN son operacionales y promedio.** No incluyen cadena de suministro ni son marginales; para PV y para cargas nocturnas el promedio puede sobre o subestimar.
3. **Agua y residuos usan factores británicos** (DEFRA vía HuellaChile): órdenes de magnitud, no valores chilenos.
4. **RASMI para Chile tiene n = 1 a 3 por tipología** (LAM-M); la intensidad de hormigón (956 kg/m²) es 1,4 a 2,3 veces la estructura medida en Brasil. El A1-A5 de 377 kg/m² puede estar sobreestimado; el rango 236-565 es honesto.
5. **El 35 % de elementos no cubiertos, el 20 % de B4, el 10 kg/m² de A5 y el 6,5 kg/m² de la envolvente son supuestos de diseño**, no datos.
6. **Demanda de energía:** no verifiqué los 152 y 85 kWh/m²·año del repo (el cuadro por zona térmica del CEV está en una imagen; el informe final CDT de 16 MB no se descargó). El ejemplo usa 85 como supuesto.
7. **Biogénico:** el tratamiento de la madera estructural queda abierto (la GHG Protocol LSR v1.1 excluye silvicultura); sigo la práctica de EN 15804+A2/RICS (declarar aparte, no restar del upfront).
8. **Normas de pago** (EN 15804, ISO 14040/44, ISO 14067, ISO 21930, EN 16449) no fueron leídas en el texto oficial: su contenido viene de RICS, del Reglamento Delegado 2026/52 y de documentos técnicos abiertos.
9. **Benchmarks:** Finlandia leída en el texto sueco del decreto (alcance exacto de módulos por confirmar); Suecia 2026 solo por extracto; Francia por espejo no oficial concordante con prensa; UK/RIBA por documentos secundarios.
10. **Escobedo 2016 y el descuento 0,65:** el estudio mide crecimiento de diámetro, no secuestro de carbono.
11. No consulté la Hoja de Ruta RCD y Economía Circular 2035, ni leí la guía CChC/CDT de abril de 2026 ni el Inventario Chile GBC 2026.

---

## 9. Oportunidades de innovación

1. **Neteo con red variable y reglas de decisión por tipo de energía.** Pocas herramientas muestran que la fotovoltaica gana carbono en 2,5 a 11 años según el futuro de la red, y que la eficiencia eléctrica puede no netear nunca. NETEO puede mostrar el abanico S0 a S4 con un solo gráfico.
2. **Umbral de intensidad de carbono del ahorro:** una medida solo es carbono-positiva si su carbono incorporado por kWh evitado es menor que el factor medio de la red durante su vida. Es una regla simple de calcular y poco usada.
3. **Palancas de incorporado a costo cero:** elección del hormigón (−25 % a −44 % con DAP/HormiEco), de proveedor de acero (barra EAF con 0,29 vs. alto horno), y desmaterialización estructural (Brasil mide 38 kgCO2/m² de diferencia solo por proveedor).
4. **Perfil de carbono compatible con la UE** (columnas A1-A3, A4-A5, B1-B4, B6, C, D1, D2 y GWP-total): permite exportar el resultado a un certificado EPBD o a la futura línea base nacional (Huella Construcción).
5. **Alinear con Huella Construcción** (CChC/CDT/EBP/IC): sus datos de 50 proyectos CES serían la primera línea base chilena; NETEO podría ser un cliente de esa API.

---

## 10. Recomendaciones para el MVP (y cómo encaja en Zero Extra Budget)

1. **Cargar los factores con tres modos de red**: oficial 2025 (0,2468) fijo, S2 central y S3 conservadora, siempre mostrando el caso sin descarbonizar. Valor por defecto: S3 como resultado "conservador" y S2 como "central", según la regla de RICS.
2. **Reemplazar los coeficientes del repo marcados como CORRIGE en la sección 12** (fe_sen_2024, ef_hormigon_cl, ef_acero_eaf, ei_pv, pv_rendimiento_santiago, co2_biogenico_madera).
3. **No usar ICE** en la aplicación (licencia vencida para uso comercial desde el 30-sep-2026); fuentes admisibles: EPD/DAP chilenas, HuellaChile/DEFRA (marcado como proxy), literatura citada. Cuando un material no tenga DAP, usar RASMI × factor y marcarlo `estimado`.
4. **Zero Extra Budget:** poner en la lista de "mismo presupuesto, menos carbono" primero las sustituciones de producto (hormigón con DAP, barra de proveedor EAF, cemento con adiciones) y la reducción de masa estructural; solo después las que cuestan CAPEX (FV, envolvente). La FV y la envolvente se muestran como inversión con su **año de neteo**; **el ahorro de energía se reporta aparte** como beneficio futuro, nunca como fuente de financiamiento.
5. **Reportar el neteo con la definición de la sección 11**, con bandas por escenario, y marcar "neteo no sostenido" cuando haya reposiciones que lo vuelvan a negativo (caso FV en S4).
6. **Mensajes honestos:** verde y arbolado no netean el carbono de la obra (orden 10-30 kgCO2/árbol·año); la compensación se reporta fuera del ciclo de vida.
7. **Pedir el dato más barato que baja más incertidumbre:** la cubicación real de hormigón y acero por m² (reduce el rango 236-565 a ±15 %).

---

## 11. Definiciones y fórmulas (tiempo de neteo)

**Notación.** `E0` = carbono incorporado adicional de la intervención (A1-A5 más cualquier B/C adicional; puede ser negativo si reduce el incorporado). `R(τ)` = emisiones de reposiciones en el año τ (p. ej. inversor FV). `ΔQ(t)` = energía evitada en el año t por vector (kWh de electricidad, de gas, etc.). `FE_v(t)` = factor del vector v en el año t (el de la red decrece; el del gas no, salvo escenario). Ahorro anual: `S(t) = Σ_v ΔQ_v(t) · FE_v(t)`.

- **Payback simple (red constante):** `t_s = E0 / S(1)`.
- **Payback dinámico (definición recomendada):**
  `t* = min { t : Σ_{k=1..t} [S(k) − R(k)] ≥ E0 }`; si `E0 ≤ 0`, `t* = 0`; si el conjunto es vacío en el horizonte, "no neteo". Se interpola linealmente dentro del año.
- **Neteo sostenido:** el primer `t` tal que la suma acumulada se mantiene ≥ E0 hasta el fin del horizonte (distinto de `t*` cuando una reposición futura hace caer el neto, como en FV con S4).
- **Condición de existencia con red lineal descendente** (`FE(t) = a − b·t`, `ΔQ` constante, `T = a/b`): suma acumulada `ΔQ·(a·t − b·t(t+1)/2)`; existe neteo si `E0 ≤ ΔQ·a²/(2b) = ΔQ·a·T/2`. Es decir, el ahorro total posible está acotado por `ΔQ · Σ FE(t)`.
- **Umbral de intensidad (regla de diseño):** `E0 / (ΔQ · L) < FE_medio(L)` donde L es la vida útil. Para FV: `35,8 g/kWh < FE_medio`. Para aislación con calefacción eléctrica (COP 3): `E0 / (ΔQ_elec · L)` debe ser menor que el factor medio de la red durante L años.
- **Balance de proyecto contra la línea base** (la fórmula del repo, que confirmo): `ΔC_acum(t) = ΔE_inc + Σ [ΔE_oper(k) − ΔS_secuestro(k)]` con `año_neteo = min{t : ΔC_acum(t) ≤ 0}`. Extensiones que propongo: (i) incluir `ΔB4` y `ΔC1-C4` en `ΔE_inc`, (ii) calcular siempre con y sin descarbonización, (iii) separar secuestro y compensaciones (nunca en el mismo acumulado), (iv) horizonte de 50 años para ciclo de vida completo (30 es suficiente para neteo de intervenciones), (v) no descontar tiempo por defecto; ofrecer opcionalmente una ponderación temporal como sensibilidad.
- **Compensación:** `t_comp = E_total / S_veg_anual` es un cálculo de **plazo para compensar**, no un neteo del proyecto; sigue ocupando espacio de copa y el stock se satura (Nowak: stock 28 kgCO2/m² de copa).

**Definición de "reducir vs compensar":** reducir evita una emisión en la fuente y se contabiliza dentro de A-C; compensar retira o evita una emisión en otra parte, tiene riesgo de permanencia y se reporta fuera (RICS: no se consideran compensaciones, almacenamiento temporal ni insets en el WLC; EN 15804+A2 igual).

---

## 12. Qué confirma, corrige o refuta del repo

Leyenda: **CONFIRMA**, **CORRIGE**, **REFUTA**, **NO VERIFICADO**, **SIN RESPALDO**.

### `data/neteo/coeficientes.json`

| Coeficiente | Valor en repo | Veredicto | Evidencia |
|---|---|---|---|
| `ef_clinker_cl` | 963 kgCO2/t | **CONFIRMA** | FICEM: 0,4×930 + 0,6×985 |
| `ef_cemento_cl` | 690 | **CONFIRMA orden de magnitud** | Cbb 563 (plantas propias, alcance 1); el clínker importado sube el promedio |
| `cemento_por_m3_hormigon_cl` | 354 kg/m³ | **CONFIRMA** | FICEM Tabla 3 |
| `ef_hormigon_cl` | 270 kgCO2e/m³ | **CORRIGE → 320** (rango 179-330) | Chile GBC 2026; solo clínker ya da 272; DAP Polpaico 179 |
| `ahorro_cemento_bajo_carbono` | 0,25 | **CONFIRMA** (meta GCCA 2030 y alcanzable hoy: −30 % a −44 % en producto) | FICEM, Polpaico |
| `ef_acero_eaf` | 0,69 | **CORRIGE para Chile → 0,287** (A1-A3, market-based) | EPD AZA S-P-06700 |
| `ef_acero_bfbof`, `ef_acero_promedio` | 2,34; 1,92 | **NO VERIFICADO** | worldsteel no consultado |
| `co2_biogenico_madera` | 0,92 tCO2/m³ | **CONFIRMA fórmula, CORRIGE central a 0,79 para radiata** | EN 16449 + NCh 819 (429 kg/m³) |
| `ei_m2_hormigon_cl` | 167 | **CONFIRMA la cifra de Felmer; CORRIGE su uso como piso**: es edificio de bajo consumo; mi estimación típica es 236-565 (central 377) | Crossref, ejemplo |
| `ei_m2_clt_cl` | 101 | **CONFIRMA** (−42 % vs 167) | Felmer |
| `ei_m2_albanileria` (250), `ei_m2_acero` (420) | | **NO VERIFICADO** (supuestos plausibles; rango de la literatura: Colombia 158-231; caso 303,5 sin ubicación confirmada) | |
| `frac_rehab_vs_nuevo` | 0,5 | **NO VERIFICADO** | |
| `ei_demolicion` | 20 kg/m² | **CONFIRMA orden de magnitud** (cálculo propio 15) | |
| `ei_pv` | 1.500 kgCO2e/kWp | **CORRIGE → ≈1.050** (rango 800-1.500) | IEA PVPS 2023 |
| `ei_techo_verde_extensivo`, `ei_arbol_plantado` | 25; 50 | **NO VERIFICADO** | no investigados |
| `fe_sen_2024` | 0,2017 | **CORRIGE → 0,2131 oficial** (y 2025 = 0,2468) | CSV CNE, HuellaChile 2025 |
| `fe_sen_2050` | 0,03 | **CONFIRMA como cota superior**; la trayectoria no es lineal | PELP, DER |
| `fe_gas_natural` | 0,202 kgCO2/kWh | **CONFIRMA** (0,2026 recalculado) | HuellaChile |
| `dem_calef_casa` (152), `dem_calef_depto` (85), `dem_elec_no_residencial` (120) | | **NO VERIFICADO** | CEV no accesible como tabla |
| `ahorro_envolvente_mejorada`, `_pasiva`, `ahorro_techo_verde_energia`, `ahorro_sombra_arbol_enfriamiento` | | **NO VERIFICADO** (fuera de mi alcance; ver Z06) | |
| `pv_rendimiento_santiago` | 1.500 | **CORRIGE → 1.700-1.830** | PVGIS-ERA5 |
| `seq_copa_kgC_m2` | 0,28 | **CONFIRMA** | Nowak abstract |
| `descuento_seq_santiago` | 0,65 | **SIN RESPALDO DIRECTO** (crecimiento 0,12-0,36 cm/año confirmado; el descuento sigue siendo supuesto) | Escobedo (Crossref) |
| `seq_suelo_*` | | **NO VERIFICADO** | |
| `c_a_co2` | 3,667 | **CONFIRMA** | estequiometría |

### `data/neteo/emisiones/factores.json` y `docs/neteo/metricas.md` §1

| Elemento | Veredicto |
|---|---|
| `electricidad_sen_2024` (0,2017) y `electricidad_sen_historico` | **CORRIGE** desde 2021: la serie CNE vigente es 0,4199 / 0,3274 / 0,2559 / 0,2131 (2021-24) |
| `combustion_gas_natural` (0,2026), `combustion_glp` (0,2278), `combustion_lena_no_co2` (0,0341) | **CONFIRMAN** (recalculados desde la base HuellaChile; IPCC 2006 Tabla 2.4: la hoja de Excel la cita como T2.4, el repo como T2.5) |
| Anotación `explorado_no_usado.huellachile` ("PDFs bloquean descarga") | **REFUTA**: los Excel de HuellaChile se descargan con un User-Agent de navegador; ya están procesados |
| `agua_residencial_por_m2` (null) | **COMPLETA** la parte de carbono: 0,362 kgCO2e/m³ (proxy UK) |
| Fórmula `ΔC_acum` y `año_neteo` | **CONFIRMA**, con las extensiones de la sección 11 |
| "Usar 0,4 duplica el ahorro operacional" | **CONFIRMA** (0,4187 vs 0,2131 ≈ 2×) |
| "ICE no se usó por licencia" | **CONFIRMA y se endurece**: prohibido el uso no educativo desde 30-sep-2026 |
| "El 270 kgCO2e/m³ derivado de FICEM" | **CORRIGE** (ver `ef_hormigon_cl`) |
| `ei_m2_hormigon_cl` central 420 en `materia` (70 % de 600 de Le Den) | **CONFIRMA el 70 % upfront**; el 600 es A1-C4 sin B6/B7 y la media upfront del estudio es ~400 |
| RASMI "LAM-M n = 1-3" | **CONFIRMA**; y la intensidad de hormigón supera 1,4× a 2,3× la medida en Brasil |
| Mensaje "el verde netea calor/agua/biodiversidad, el carbono se netea reusando y con menos cemento" | **CONFIRMA** (sección 6.4: ~670 árboles maduros o 9 ha de copa) |

---

## 13. Preguntas pendientes

1. ¿Cuál es el factor SEN que exigirá el MINVU/CES para el reporte oficial: promedio operacional (Res. 61/2026) o residual (con Renova)?
2. ¿Hay una DAP de Melón y de Cbb para hormigón y cemento (Melón menciona huella de producto verificada en HuellaChile)? Permitiría rango real de hormigones por planta.
3. ¿Cuál es el factor de carbono del agua potable de Aguas Andinas por m³ (suministro, tratamiento)?
4. ¿Qué dicen las tablas de demanda de energía del CEV 2.0 por zona térmica 3 y qué consumo medido tiene un departamento nuevo en la RM (informe final CDT 2018, 16 MB)?
5. ¿El caso "VAP vs albañilería armada" de Sustainability 15:6267 es chileno?
6. ¿Cuál es el sobreprecio real (CLP/m³) de hormigón con DAP y HormiEco en la RM? Es la clave del "cero costo extra" (Z02).
7. ¿Cuándo publicará CChC/IC la línea base de Huella Construcción? Cuándo se pueda, recalibrar el benchmark chileno.

---

## Notas para otros agentes

- **Z01 materiales:** usar `mat_hormigon_baseline_cl_m3`=320, `mat_hormigon_dap_polpaico_gn35`=179 y `mat_acero_barra_aza`=0,287 kgCO2e/kg; la EPD de AZA y la DAP Polpaico dan A1-A3 verificables. ICE no se puede usar. RASMI da masas, no carbono.
- **Z02 presupuesto / value engineering:** la única palanca de carbono incorporado con neteo inmediato son los cambios de producto (hormigón, proveedor de barra). Necesito el sobreprecio por m³ de hormigón DAP/HormiEco y de barra EAF vs. otra para cerrar el caso de presupuesto neutro. El ahorro de energía no cuenta como ahorro de CAPEX.
- **Z05 políticas internacionales:** tabla completa de límites por país en `carbon_benchmarks.json`. Novedades 2026: Finlandia decreto 2/2026, Dinamarca (jul-2025), Países Bajos (MPG 1-jul-2026), Reglamento Delegado UE 2026/52, EN 15978:2026, propuesta sueca de mayo 2026.
- **Z06 diseño pasivo:** el valor de la eficiencia depende del vector: con gas la envolvente netea en ~2,5 años; con calefacción eléctrica y red limpia puede no netear. Los porcentajes de ahorro del repo (0,35, 0,7) siguen sin verificar.
- **Z07 impacto ambiental:** el factor SEN subió en 2025 (0,2468 vs 0,2131); evitar mostrar "mejora monótona de la red". Estacional: invierno ~0,28.
- **Z08 normativa e incentivos:** Res. Ex. 61/2026 (factor SEN) y metas ENCS (huella incorporada y operacional reportable al 2030) abren la puerta a un reporte compatible; no hay límite legal por m².
- **Z09 datos y APIs:** CSV mensual del SEN en datos.gob.cl (CKAN, licencia CC-BY, actualizado a abr-2026), API CNE `apidocs.cne.cl`, Excel de HuellaChile (descargar con User-Agent), PVGIS API sin clave para rendimiento FV (¡aspecto 180 = norte en el hemisferio sur!).
- **Z10 optimización BIM:** el modelo de carbono por elemento puede usar `masa × factor`; ver estructura de `emission_factors_cl.json` (unidades por kg, por t, por m³, por t·km).
- **Z11 competidores:** la herramienta abierta Huella Construcción (CChC/CDT/EBP/IC, Corfo Araucanía) es el competidor/aliado natural; la guía CChC/CDT de abril de 2026 usa contenido de Carbon Leadership Forum Latam.
- **Z12 casos chilenos:** casos medidos con carbono: Felmer 2022 (social mid-rise, H.A. 167 vs CLT 101 kg/m² A1-A5) y piloto IC/EBP 2021 (edificio público, 1.466 tCO2e en 60 años).
