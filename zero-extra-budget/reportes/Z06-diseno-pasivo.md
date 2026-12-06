# Z06 — Arquitectura sustentable: diseño pasivo y eficiencia a costo neutro

Agente Z06 · Fecha de consulta: 2026-12-05 · Proyecto Zero Extra Budget (NETEO)

Archivos entregados:
- `reports/Z06-diseno-pasivo.md` (este informe)
- `data/passive_measures_cl.json` y `.csv`: 220 registros, medida × zona, con ahorro, costo, condición de costo neutro, fuente, tipo y confianza.
- `data/thermal_zones_cl.json` y `.csv`: 648 registros de requisitos por zona (más `tabla_comunas`, 410 filas comuna→zona).
- Auxiliares en `scratch/Z06/`: `sim.py` (modelo horario), `experiments.py`, `variants_santiago.py`, `build_datasets.py`, resultados `sim_results.json` y `santiago_variants.json`, EPW descargados y PDF fuente.

---

## 1. Resumen ejecutivo

1. **La norma cambió y es la línea base correcta.** El DS 15 MINVU (DO 27-may-2024) modifica el art. 4.1.10 OGUC. Rige para permisos ingresados desde el **28-nov-2025**. Pasa de 7 a **9 zonas térmicas (A–I, NCh1079:2019)**. Santiago es la zona D: techo U ≤ 0,38, muro ≤ 0,80 (antes 1,9), piso ventilado ≤ 0,60, puerta ≤ 1,70. También limita el % de vidrio por orientación y U de ventana, la hermeticidad (≤ 5 ach50 en la provincia de Santiago), el sobrecimiento aislado, la condensación y la ventilación. Cualquier "mejora" propuesta por NETEO debe medirse contra este mínimo, no contra el estándar de 2007 que usa el repo.
2. **Las palancas de costo cero o negativo son de diseño, no de material.** En un bloque de 4 pisos y 1.440 m² en Santiago (zona D) calculé:
   - Orientar las fachadas largas a norte y sur en vez de oriente-poniente ahorra **20,7 kWh/m²·año** (40 % del caso base de 51,2). Cuesta cero.
   - Redistribuir el vidrio (norte 40 %, sur 20 %, E/O 10 %, −13 % de superficie), con ventilación cruzada nocturna, techo claro y un alero de 0,6 m baja la demanda total de 51,2 a 34,1 kWh/m²·año (**−33 %**). Las horas sobre 26 °C bajan 57 %.
   - El **ΔCAPEX de ese pack va de −36 UF a +147 UF** (−0,03 a +0,10 UF/m² construido). El extremo alto supone un alero adicional completo (108 UF) y pintura reflectante de techo (63 UF); si el alero ya existe como balcón y el color de techo se especifica de partida, el costo es −36 a −24 UF. Sin alero (V2b) el pack ahorra 24 a 36 UF (hasta 59 UF con ventanas PVC grandes), menos hasta 63 UF si el techo claro exige pintura reflectante, y reduce la demanda 22 %.
3. **Fuera de las zonas A y D las palancas gratis son pequeñas.** En las zonas C y E a I el pack de costo cero se reduce a mover el vidrio hacia el norte: ahorra 1,7 a 3,2 kWh/m²·año (4 a 16 %) y devuelve 24 a 146 UF de CAPEX (el ahorro crece hacia el sur porque la ventana base es más cara). Alero, techo frío y ventilación cruzada pierden valor porque la demanda dominante es calefacción. Ahí el ahorro grande cuesta dinero: recuperador de calor (−7 a −29 kWh/m²·año), hermeticidad (−4 a −11) y aislación de muro (−4 a −7).
4. **El mejor pack con costo (V3, Santiago) baja la demanda 84 %** (51,2 → 8,1 kWh/m²·año; calefacción 0) con un costo con fuente de **489 UF (0,34 UF/m²)**, más hermeticidad y recuperador sin cotización chilena. La literatura chilena da −85 % a −93 % de calefacción con Passivhaus, a un costo +37 % a +40 % del presupuesto inicial. El pack pasivo **no** es neutro en CAPEX y no debe prometerse como tal.
5. **El DS 15 crea una palanca de presupuesto nueva y poco explorada.** La Tabla 3 liga el % máximo de vidrio con la U de la ventana. En C y D se cumple con aluminio DVH sin RPT (U 3,6), la ventana más barata que cumple con 35 % de vidrio. En F a I, 35 % de vidrio al sur exige Low-E o triple (4,6 a 5,9 UF/m²; las primas Low-E +25 % y triple +60 % son supuestos). Redistribuir el vidrio hacia el norte y bajar la exigencia de ventana a la más barata que cumple la Tabla 3 **ahorra 274 a 566 UF en F a I y 357 UF en A** (vidrio simple), pero **empeora la demanda**: +9 a +10 kWh/m²·año en F, +2 a +7 en G, +4 a +16 en I y +4 en A. En C, D y E el trade-off es casi neutro en energía (±3 kWh/m²·año) y ahorra 24 a 49 UF. Es un dato para el optimizador, no una recomendación general.
6. **Coeficientes del repo.** Se confirman `pv_rendimiento_santiago` (1.500 vs 1.510 del Explorador Solar) y `ahorro_envolvente_pasiva` (0,70 en rango). `dem_calef_casa` y `dem_calef_depto` (152/85) se corrigen de alcance: son cifras de un ejemplo ilustrativo del folleto CEV 2018 para Santiago con estándar 2007, no una estadística. `ahorro_techo_verde_energia` (5 %) y `ahorro_sombra_arbol_enfriamiento` (10 %) quedan plausibles, ahora con fuentes. Ver sección 12.
7. **Corrección de premisa.** La Ley 20.365 **no es una obligación**: es una franquicia tributaria para sistemas solares térmicos que terminó (viviendas con recepción solicitada antes del 30-nov-2020). Lo obligatorio es la **CEV (Ley 21.305, DS 5/2022)**, desde octubre de 2025 (5-oct según el Manual CEV; permisos ingresados desde el 6-oct según CDT). La CEV exige la etiqueta, no una letra mínima.

---

## 2. Hallazgos principales (cuantificados)

### 2.1 Normativa vigente (A, oficial)
| Elemento | Zona D (Santiago, Talca, Rancagua) | Fuente |
|---|---|---|
| U techo / muro resid. / muro educ.-salud / piso vent. / puerta | 0,38 / 0,80 / 0,60 / 0,60 / 1,70 W/m²K | DS 15, Tabla 1 (lámina DITEC) |
| Vigente OGUC 2007, zona 3 (hoy D) | techo 0,47 · muro 1,9 · piso vent. 0,70 | Martínez-Soto 2020, Tabla 3 |
| % máx. de vidrio con U ≤ 3,6 | N 77 · O-P 53 · S 40 · OGT 31 % | DS 15, Tabla 3 |
| % máx. de vidrio con U ≤ 2,4 | N 85 · O-P 63 · S 51 · OGT 37 % (2007: 80 % único) | DS 15, Tabla 3 |
| Hermeticidad | ≤ 5 ach50 (provincia de Santiago); ≤ 8 en Marga Marga, Chacabuco, Curicó, Biobío, etc.; ≤ 4 en Aysén, Magallanes | DS 15, Tabla 7 |
| Sobrecimiento (R100 mín.) | 45 (B–E) · 91 (F–I) | DS 15, Tabla 6 |
| Permeabilidad ventanas y puertas (100 Pa) | clase 2 en D, E, F · 3 en G, H, I · 1 en B, C | DS 15, Tabla 9 |
| Ventilación y condensación | NCh3308/3309 obligatoria; sin condensación superficial ni intersticial (Res. Ex. 1802, DO 3-dic-2025) | DS 15, láminas 15–17, 34 |

- **Plazos:** el DS 15 aplica a permisos desde el 28-nov-2025. Desde **mayo de 2027** se podrá acreditar con un valor de demanda CEV. Donde rige un PDA se aplica el PDA. La lámina MINVU los lista en D (Valle Central de O'Higgins, Talca-Maule, Curicó, Valle Central del Maule, Catemu), E (Concepción), F (Chillán, Los Ángeles, Temuco-PLC), G (Valdivia, Osorno, Macrozona Norte de Los Lagos) e I (Coyhaique, Puerto Aysén). La RM no figura en esa lámina: **verificar el PPDA de la RM** antes de asumir el DS 15 puro en Santiago.
- **CEV obligatoria** para permisos de vivienda desde el 6-oct-2025 (CDT; Manual Técnico Res. Ex. 1.339, DO 8-oct-2025). Precalificación para publicitar, calificación para la recepción final. No exige letra mínima.
- **Educación y salud** tienen exigencias nuevas: ventana U máx. 3,6 en B a D, 3,0 en E a G e I, 2,4 en H. El DS 15 no impone requisitos a oficinas ni comercio.

### 2.2 Demanda de energía típica por zona
- **CEV real, 2014 (≈1.000 etiquetas, RT 2007, zonas antiguas):** demanda promedio 43/52 kWh/m²·año (zona 1), 87 (zona 2), **129/167 (zona 3 = Santiago)**, 200 (zona 4), 231 (zona 5), 201 (zona 6), 227/238 (zona 7). Se leyó de un gráfico en imagen. La lámina no define el sufijo A/B.
- **Folleto CEV 2.0 (jul-2018):** "casa de 60 m² en Santiago con el estándar obligatorio" requeriría ~$1.000.000 anuales con GLP, con 152 (casa) y 85 (departamento) kWh/m²·año. Es un ejemplo ilustrativo.
- **Índice de Precios de Acondicionamiento Térmico, Minenergía, mar-2025:** casa de 84 m² en "clima centro interior". Demanda térmica **168 kWh/m²·año sin aislación**, 84 con aislación baja, 60 con media y 55 con alta (50 %, 64,6 % y 67,1 % de ahorro).
- **Metas CES (voluntarias):** para Santiago, calefacción 71 (2020), 52 (2030), 35 (2040) y 15 kWh/m²·año (2050). Todas por zona en `thermal_zones_cl.json`.
- **Cifras de literatura:** vivienda RT con 86 a 117 kWh/m²·año de calefacción (Hatt 2012); 122,4 en Santiago para una vivienda de 47,5 m² (Martínez-Soto 2025); Passivhaus en Santiago 10 y en Temuco 24.

### 2.3 Medidas: ahorro y costo (resumen, bloque de 4 pisos; detalle en `passive_measures_cl.csv`)
Ahorro de demanda calefacción + enfriamiento en kWh/m²·año, positivo = ahorro. Entre paréntesis, % del caso base de cada zona (mínimo DS 15).

| Medida | tipo | A Antofagasta | D Santiago | E Concepción | F Temuco | I Coyhaique |
|---|---|---|---|---|---|---|
| Fachadas largas a N/S (vs E/O) | costo cero | +14,3 | **+20,7 (40 %)** | +11,2 | +7,5 | +1,4 |
| Vidrio N40/S20/E-O10 (−13 % vidrio) | costo negativo | +1,5 | +3,1 (6 %) | +2,0 | +1,4 | +0,9 |
| Reducir 10 puntos de vidrio | costo negativo | +2,2 | **+9,4 (18 %)** | +0,8 | +0,3 | **−5,3** |
| Alero fijo norte 0,6 m | costo bajo | +0,1 | +6,2 (12 %) | −0,4 | +0,7 | **−3,3** |
| Ventilación cruzada nocturna | costo cero | +2,0 | +5,7 (11 %) | +1,6 | +2,4 | 0,0 |
| Techo claro (α 0,30) | costo cero / bajo | +2,2 | +2,1 (4 %) | +0,2 | +0,2 | −0,9 |
| Masa térmica alta (260 vs 165 kJ/m²K) | costo cero (condicional) | +5,9 | +8,7 (17 %) | +3,9 | +3,2 | +1,6 |
| Muro +10 cm EPS | con costo | +5,3 | +8,3 (16 %) | +4,4 | +4,0 | +6,5 |
| Techo +10 cm | con costo | +4,0 | +3,2 (6 %) | +1,5 | +1,5 | +2,3 |
| Hermeticidad 1,5 ach50 | con costo | +0,8 | +3,6 (7 %) | +4,0 | +5,5 | +10,6 |
| Recuperador de calor 75 % | con costo | +0,7 | +7,0 (14 %) | +7,0 | +10,0 | **+29,2 (59 %)** |
| Ventana Low-E (U 1,6) | con costo | +3,5 | +11,8 (23 %) | +5,1 | 0,0 (ya viene en la base) | +3,7 |
| **Pack costo neutro (por zona)** | −36 a +147 UF en D | +3,4 | **+17,1 (33 %)** | +2,4 | +1,8 | +2,3 |
| **Pack pasivo con costo** | +489 UF con fuente en D | +12,6 | **+43,0 (84 %)** | +18,6 | +23,6 | +46,5 |

Observaciones:
- **"Reducir vidrio" y "alero" cambian de signo con la zona.** Ahorran energía donde hay demanda de enfriamiento (A, D) y la aumentan donde domina la calefacción (G, I). Un optimizador que aplique "menos vidrio" a todo el país empeora los proyectos del sur.
- **Orientación y masa térmica son las mayores palancas gratuitas en A a E.** Evitar masa térmica baja (80 kJ/m²K) vale 14 a 25 kWh/m²·año en A, C, D y E.
- **Hermeticidad y recuperador valen más cuanto más frío.** Recuperador de calor en Coyhaique: −29 kWh/m²·año, casi 60 % del caso base.

### 2.4 Costos con fuente chilena
- **Precios referenciales MINVU DS 27 RM 2025** (UF 38.377,09, mar-2025), en UF/m²:

| Ítem | UF/m² |
|---|---|
| Ventana aluminio vidrio simple (1–2,5 m²) | 2,02 |
| Ventana aluminio termopanel (1–2,5 m²) | 3,59 |
| Ventana aluminio termopanel (> 2,5 m²) | 3,96 |
| Ventana PVC termopanel (1–2,5 m²) | 3,69 |
| Ventana PVC termopanel (> 2,5 m²) | 4,69 |
| Albañilería armada 9e | 1,13 |
| EIFS 50 mm | 1,27 |
| EIFS 100 mm | 1,43 |
| EPS 100 mm en cubierta | 0,18 |

  Con estos valores, sustituir 1 m² de ventana por muro opaco (albañilería + EIFS 50 + estuco + pintura, 2,81 UF/m²) **ahorra 0,78 UF/m²** con aluminio DVH de 1 a 2,5 m², 1,16 con aluminio DVH grande y 1,88 con PVC grande; con la ventana triple de F a I (prima supuesta) hasta ~3,1. El EIFS cuesta 0,033 UF/m² por cm adicional.
- **Índice de Precios Minenergía (mar-2025):**
  - Muro exterior con EIFS ≈ 40.000 CLP/m² instalado.
  - Techo 15.900 a 20.300 CLP/m².
  - 14 m² de ventanas DVH PVC = 3.166.365 CLP (~226.000 CLP/m²).
  - Retornos de inversión entre 0,9 y 18,6 años según energético y clima.
- **Sobrecosto de la nueva RT:** 0,11 a 4,47 UF/m² por tipología (CDT-CChC 2025). Ventanas hasta ~3 UF/m² en zonas extremas. Muros y techumbre < 1,1 UF/m² (IDIEM, oct-2024). Cifras de segunda mano (entrevista y reportaje); el informe original no se obtuvo.
- **Fotovoltaico (Minenergía, índice 2025, techo, CLP/kW sin IVA, suma de medianas por componente):** 30–100 kW ≈ 551.000; 10–30 kW ≈ 655.000; 100–300 kW ≈ 460.000. Con UF a $41.474 (2026-12-05), 30–100 kW son unos 13 UF/kW. La suma de medianas no es la mediana del total.
- **Solar térmico:** ahorro 30–75 % del ACS; en Santiago, 4 personas, ≈ $140.000/año (Minenergía). Amortización 8–12 años, vida útil 15–20. Termosifón 150 L instalado $2,78 M IVA incl. (retail, 2026).

### 2.5 Energía solar y bombas de calor
- **Rendimiento FV (Explorador Solar, kWh/kWp·año, AC, con 14 % de pérdidas):** Santiago 1.510, Antofagasta 1.745, Valparaíso 1.441, Concepción 1.466, Temuco 1.341, Puerto Montt 1.148, Coyhaique 1.305. PVGIS-ERA5 da 1.830 en Santiago (cota superior, DC).
- **Netbilling (Ley 21.118; DS 57/2019, publicado en el DO el 24-sep-2020):** hasta 300 kW por inmueble. Aplica a copropiedades con equipamiento conjunto. Las inyecciones se valorizan al **precio de nudo a nivel de distribución**.
- **Bomba de calor:** SCOP 2,5 a 3,5 en Chile (Minenergía). Electricidad 190 a 235 CLP/kWh y gas 120 a 151 (feb-2025); electricidad 255 CLP/kWh (nov-2026, nota periodística).

### 2.6 Carbono evitado
Con FE 0,2017 tCO2e/MWh (valor del repo, no verificado por Z06), calefacción a GLP (0,238 kgCO2/kWh de calor con rendimiento 0,85, supuesto) y enfriamiento eléctrico SCOP 3:
- Pack costo neutro, Santiago: ≈ **1,1 kgCO2e/m²·año**.
- Pack pasivo con costo, Santiago: ≈ **7 kgCO2e/m²·año** (350 kg/m² en 50 años), del orden del carbono incorporado de la estructura (167–600 kgCO2e/m² según el repo). Con la red descarbonizándose, la parte eléctrica pierde peso. El ahorro operacional de carbono es real pero secundario frente al incorporado.

---

## 3. Fuentes verificadas

| # | Fuente | Organismo | URL exacta | Clase | Consulta |
|---|---|---|---|---|---|
| 1 | DS 15, texto oficial (export txt; tablas como imagen) | MINVU / BCN | https://nuevo.leychile.cl/servicios/Consulta/Exportar?radioExportar=Normas&exportar_formato=txt&hddResultadoExportar=1203817.2025-11-28.0.0%23 · https://www.bcn.cl/leychile/consulta/obtxml?opt=7&idNorma=1203817 | A | 2026-12-05 |
| 2 | "Actualización art. 4.1.10 OGUC – Implicancias" (tablas 1, 3, 6, 7, 9, 12) | MINVU DITEC | https://www.minvu.gob.cl/wp-content/uploads/2026/01/Art-4-1-10-OGUC_RES-EDU-SAL_DITEC.pdf | A/B | 2026-12-05 |
| 3 | Nueva Reglamentación Térmica (hub; manuales, planillas, mapas) | MINVU | https://www.minvu.gob.cl/nueva-reglamentacion-termica/ | A | 2026-12-05 |
| 4 | Tabla ZT regiones, provincias y comunas (NCh1079:2019) | MINVU / CEV | https://www.calificacionenergetica.cl/media/TABLA-ZT_REGIONES_PROVINCIAS-Y-COMUNAS.pdf | A/B | 2026-12-05 |
| 5 | CES Viviendas, Tomo II Energía (tablas 2.1, 2.2, 2.10) | MINVU | https://csustentable.minvu.gob.cl/wp-content/uploads/2018/09/ESTANDARES-DE-CONSTRUCCION-SUSTENTABLE-PARA-VIVIENDAS-DE-CHILE-TOMO-II-ENERGIA.pdf | A/B | 2026-12-05 |
| 6 | Folleto CEV 2.0 (jul-2018) | MINVU | https://csustentable.minvu.gob.cl/wp-content/uploads/2018/08/Folleto-CEV-2.0-v2.pdf | B | 2026-12-05 |
| 7 | CEV, presentación DITEC abril 2014 (resultados de viviendas calificadas) | MINVU | https://www.calificacionenergetica.cl/media/CEV-2014.pdf | B | 2026-12-05 |
| 8 | Manual Técnico CEV (2025) y Reglamento CEV (DS 5/2022, DO 5-oct-2024) | MINVU | https://www.calificacionenergetica.cl/media/2025.08.18-Manual-CEV.pdf · https://www.diariooficial.interior.gob.cl/publicaciones/2024/10/05/43966/01/2551835.pdf | A | 2026-12-05 |
| 9 | Índice de Precios Acondicionamiento Térmico (informe 3) | Minenergía | https://indicesdeprecios.energia.gob.cl/Informe%20Final%20ID%20584105-21-LE23%20-%20Acondicionamiento%20Termico.pdf | B | 2026-12-05 |
| 10 | Tabla de Precios Referenciales DS 27 RM 2025 | MINVU | https://www.minvu.gob.cl/wp-content/uploads/2025/03/TABLA-DE-PRECIOS-REFERENCIALES-DS-27-REGION-METROPOLITANA.pdf | A/B | 2026-12-05 |
| 11 | Índice de Precios Sistemas Fotovoltaicos (HTML con datos embebidos) | Minenergía | https://indicesdeprecios.energia.gob.cl/fotovoltaicos.html | B | 2026-12-05 |
| 12 | Índices de Precios: calefacción residencial y bombas de calor | Minenergía | https://indicesdeprecios.energia.gob.cl/calefaccion.html · /bombas_calor.html | B | 2026-12-05 |
| 13 | EPW TMYx 2011-2025 de 9 estaciones chilenas | climate.onebuilding.org | https://climate.onebuilding.org/WMO_Region_3_South_America/CHL_Chile/index.html | C | 2026-12-05 |
| 14 | PVGIS (ERA5) | JRC | https://re.jrc.ec.europa.eu/api/v5_3/PVcalc | C | 2026-12-05 |
| 15 | Rendimiento FV por ciudad (tabla del Explorador Solar republicada) | SolarPro Chile / Explorador Solar | https://www.solarprochile.com/estado-solar-chile/datos.csv | C | 2026-12-05 |
| 16 | Ley 20.365 y franquicia SST | BCN, SII, Minenergía, CETUC | https://www.bcn.cl/leychile/Navegar?idNorma=1005169 · https://www.sii.cl/normativa_legislacion/resoluciones/2016/reso96.pdf · https://cetuchile.cl/reportetributario/pdf/rt178.pdf | A/B | 2026-12-05 |
| 17 | Netbilling: reglamento y preguntas frecuentes | Minenergía | https://generaciondistribuida.minenergia.cl/preguntas-frecuentes | A | 2026-12-05 |
| 18 | Passivhaus subsidio DS1, Santiago (Applied Sciences 10:7390) | UCL discovery | https://discovery.ucl.ac.uk/id/eprint/10114585/1/applsci-10-07390.pdf | B | 2026-12-05 |
| 19 | Passivhaus 8 zonas (Sustainability 13:1199) y estudio paramétrico 2025 (Buildings 15:3828) | MDPI (403; solo extractos) | https://doi.org/10.3390/su13031199 · https://doi.org/10.3390/buildings15213828 | C | 2026-12-05 |
| 20 | Passivhaus en Chile, estudio paramétrico (SciELO 2012) | Rev. Construcción | https://www.scielo.cl/scielo.php?pid=S0718-915X2012000200011&script=sci_arttext | B | 2026-12-05 |
| 21 | Techos y muros verdes en Santiago | UC Ingeniería | https://www.ing.uc.cl/publicaciones/cooling-potential-of-greenery-systems-for-a-stand-alone-retail-building-under-semiarid-and-humid-subtropical-climates/ | B/C | 2026-12-05 |
| 22 | Efecto de árboles en electricidad de verano | NIST / USDA | https://www.nist.gov/publications/value-shade-estimating-effect-urban-trees-summertime-electricity-use | B | 2026-12-05 |
| 23 | Valor de la UF 2026-12-05 | mindicador.cl | https://mindicador.cl/api/uf | C | 2026-12-05 |
| 24 | Sobrecosto de la nueva RT (CDT-CChC 2025; IDIEM 2024) | Negocio y Construcción; Hormigón al Día (ICH) | https://blog.negocioyconstruccion.cl/nuevas-zonas-m%C3%A1s-exigencias-y-mayor-eficiencia-as%C3%AD-ser%C3%A1-la-nueva-era-t%C3%A9rmica-de-la-construcci%C3%B3n-chilena · https://hormigonaldia.ich.cl/reportaje-central/nueva-reglamentacion-termica-viviendas-chile/ | C | 2026-12-05 |

Herramientas de simulación revisadas (clase B, documentación pública):
- EnergyPlus 26.1.0 (liberada 21-mar-2026) y `pyenergyplus-lbnl` 26.1.0 en PyPI (https://www.wbdg.org/ar/tools/energyplus, https://pypi.org/project/pyenergyplus-lbnl/).
- OpenStudio SDK 4.0.0-alpha, 18-ago-2026 (https://github.com/NatLabRockies/OpenStudio/releases).
- Honeybee/Ladybug Tools: `honeybee-energy` 1.128.13 y `honeybee-openstudio` 0.10.4 (3-dic-2026) (https://github.com/ladybug-tools/honeybee-energy/releases).
- **PBTD (Planilla de Balance Térmico Dinámico) de la CEV** y herramientas CEV (https://www.calificacionenergetica.cl/herramientas-de-calculo-de-la-calificacion-energetica-de-viviendas/).
- Planilla MINVU de cálculo de U de ventanas (`Calculo-U-Ventanas-DITEC-V.2024.1.0.xlsx`) y planillas de condensación, en el hub de la RT.

---

## 4. Datos efectivamente disponibles

| Dato | Estado | Formato | Dónde |
|---|---|---|---|
| Requisitos U, vidrio, hermeticidad, sobrecimiento, permeabilidad por zona A–I | Completo (DS 15) | Tablas en imagen/PDF; transcritas por Z06 | `thermal_zones_cl.json` |
| Zona térmica por comuna (con límites de meridiano y altitud) | Completo (410 filas) | PDF, parseado por Z06 | `thermal_zones_cl.json` → `tabla_comunas` |
| Metas CES por zona (calefacción, enfriamiento, masa térmica) | Completo | PDF | `thermal_zones_cl.json` |
| Clima horario (TMYx 2011-2025) de 9 estaciones | Descargado | EPW | `scratch/Z06/epw/` |
| Estadística CEV 2014 por zona antigua | 10 barras, de gráfico en imagen | PNG leído | `thermal_zones_cl.json` |
| Base de datos CEV (demandas por vivienda) | **Sin acceso masivo** (ver sección 5) | Formulario web | no disponible |
| Precios unitarios MINVU (muros, aislación, ventanas) | Completo (RM, UF 2025) | PDF, parseado | sección 2.4 y `passive_measures_cl.json` |
| Índice de precios FV | Completo (JSON embebido) | HTML | `scratch/Z06/fv_index.json` |
| Resultados de simulación por medida y zona | Generados | JSON/CSV | `passive_measures_cl.json` |

---

## 5. Pruebas de acceso

| Consulta o comando | Fecha | Resultado |
|---|---|---|
| `mcp_list_tools server_name=croma` | 2026-12-05 | **Falla:** "Server `croma` not found in configuration". Se usó `web_search`, `webfetch` y `curl`. |
| `curl` de PDF MINVU (DS 15 láminas, CES, CEV 2014, folleto) | 2026-12-05 | 200; texto extraído con `pypdf`. Las tablas del DS 15 están como **imagen** y se leyeron renderizando las láminas con `pypdfium2`. |
| BCN `Navegar?idNorma=1203817` | 2026-12-05 | **401**. Alternativa: `consulta/obtxml?opt=7&idNorma=1203817` y export txt, 200. Las tablas 1 a 16 vienen como `*.jpg` no incluidos. |
| `https://www.calificacionenergetica.cl/estadisticas-de-la-cev/` | 2026-12-05 | 200, **sin datos** (contenedores vacíos, carga dinámica). |
| POST `wp-admin/admin-ajax.php` `action=post_listado_vivienda` con región 13 | 2026-12-05 | 200, `recordsTotal: 0`. La acción `post_listado_vivienda_mapa` devuelve 500. El listado solo entrega letra por vivienda y exige filtros del sitio. |
| `calificacionenergeticaweb.minvu.cl/Publico/BusquedaVivienda.aspx` | 2026-12-05 | 200, formulario ASP.NET con `__VIEWSTATE`; no se automatizó. Sin API ni descarga masiva. |
| `https://sst.minenergia.cl/?page_id=38` (webfetch) | 2026-12-05 | **Captcha anti-bot.** Se usó el extracto del buscador. |
| `www.mdpi.com/...` (Sustainability, Buildings; curl y webfetch) | 2026-12-05 | **403.** Solo extractos del buscador; Applied Sciences se leyó completo desde UCL. |
| `climate.onebuilding.org` EPW (9 descargas) | 2026-12-05 | 200 (Punta Arenas: 404 en `MA_`, 200 en `AI_`). 8.760 filas por archivo. |
| `re.jrc.ec.europa.eu/api/v5_3/PVcalc` (6 ciudades) | 2026-12-05 | 200, JSON; Santiago 1.830 kWh/kWp·año. |
| `https://mindicador.cl/api/uf` | 2026-12-05 | 200; UF = 41.474,35. |
| `indicesdeprecios.energia.gob.cl/fotovoltaicos.html` | 2026-12-05 | 200; datos en JSON embebido, extraídos. `bombas_calor.html` y `calefaccion.html` cargan tablas por JavaScript (no extraídas). |
| `hormigonaldia.ich.cl` (webfetch) | 2026-12-05 | 200 con cientos de avisos PHP deprecated; texto útil recuperado filtrando el archivo de desborde. |

---

## 6. Ejemplos reales

### 6.1 Clima real y grados-día (TMYx 2011-2025, a partir de T media diaria)

| Zona / estación | T media °C | GD base 15 | GD base 18 | Radiación horizontal kWh/m²·año |
|---|---|---|---|---|
| A Antofagasta | 16,8 | 101 | 650 | 2.290 |
| C Viña del Mar | 13,8 | 651 | 1.548 | 2.103 |
| D Santiago (Quinta Normal) | 15,0 | **843** | **1.469** | 2.129 |
| E Concepción | 13,2 | 865 | 1.763 | 1.907 |
| F Temuco | 12,0 | 1.254 | 2.199 | 1.638 |
| G Puerto Montt | 10,8 | 1.588 | 2.641 | 1.454 |
| I Coyhaique | 6,3 | 3.200 | 4.275 | 1.368 |
| I Punta Arenas | 7,1 | 2.877 | 3.970 | 1.116 |

### 6.2 Prueba: el mismo edificio en Santiago, tres variantes
**Edificio:** 4 pisos, 30 × 12 m en planta, 2,6 m de alto libre, 1.440 m² construidos; fachadas largas de 312 m², extremos de 125 m²; cargas internas 4,8 W/m²; consigna 20 °C calefacción y 26 °C enfriamiento las 24 h; masa 165 kJ/m²K; ventilación higiénica 0,5 ach más infiltración ach50/20.

**Modelo:** balance horario 1R1C con cargas ideales, ganancias solares por orientación (DNI, DHI y GHI del EPW con posición solar calculada), temperatura sol-aire en opacos, suelo con retardo, sombra de alero por perfil solar, ventilación natural por apertura de ventanas (2 ach cuando Tint > 25 °C y Text < Tint − 1 °C) y ventilación cruzada nocturna de diseño (6 ach). Código en `scratch/Z06/sim.py` y `variants_santiago.py`.

| Variante | Descripción | Calef. | Enfr. | **Total** | UA envolvente W/K | Vidrio m² | h>26 °C | h>28 °C |
|---|---|---|---|---|---|---|---|---|
| V0 | OGUC 2007 (muro 1,9; techo 0,47; Al DVH U 3,6; 8 ach50) | 47,7 | 30,2 | 77,9 | 2.498 (1,73/m²) | 243 | 1.761 | 941 |
| **V1** | **Mínimo DS 15 zona D** (muro 0,80; techo 0,38; piso U 0,40 con sobrecimiento aislado; Al DVH U 3,6; 5 ach50; vidrio 35/35/10/10 %) | 24,1 | 27,1 | **51,2** | 1.724 (1,20/m²) | 243 | 1.970 | 967 |
| V1x | V1 con fachadas largas a E/O | 26,3 | 45,5 | 71,9 | 1.724 | 243 | 2.645 | 1.598 |
| **V2** | **NETEO costo neutro** = V1 + vidrio N40/S20/E-O10 + alero 0,6 m + ventilación cruzada + techo claro | 25,2 | 9,0 | **34,1** | 1.640 (1,14/m²) | 212 | 844 | 102 |
| V2b | V2 sin alero | 22,3 | 17,8 | 40,1 | 1.640 | 212 | 1.301 | 421 |
| V3 | V2 + muro +10 cm, techo +10 cm, ventana PVC Low-E U 1,6, 1,5 ach50, recuperador 75 %, puentes 0,03 | 0,0 | 8,1 | 8,1 | 742 (0,52/m²) | 212 | 1.137 | 2 |

- **V0 → V1 (efecto de la nueva RT):** −34 % de demanda total y −49 % de calefacción. Una casa de 84 m² da −50 % de calefacción (108 → 53 kWh/m²·año).
- **V1 → V2:** −17,1 kWh/m²·año (−33 %). ΔCAPEX **−36 a +147 UF**, según el alero y la pintura de techo (ver sección 1). Ahorro operacional estimado ≈ 2 M CLP/año (≈ 50 UF/año) si el enfriamiento fuera eléctrico con SCOP 3 y la electricidad a 255 CLP/kWh. Es un beneficio aparte, **no** financia CAPEX.
- **V2 → V3:** −26 kWh/m²·año adicionales por **+489 UF con fuente** (muro 206, techo 66, ventana Low-E 196 con prima supuesta y PVC vs aluminio 22), 0,34 UF/m². Falta el costo de hermeticidad y recuperador.
- **Chequeo UA × grados-día:** pérdidas brutas = (UA 1.724 + ventilación 927 W/K) × 1.469 K·día × 24 h / 1.440 m² = 64,9 kWh/m²·año. Las ganancias internas y solares (≈ 42 kWh/m²·año solo de cargas internas) reducen la calefacción neta a 24,1. La simple multiplicación UA × GD sobreestima calefacción 2,7 veces en un edificio compacto con vidrio al norte.
- **Sensibilidad a cargas internas:** con 2,5 W/m² (en vez de 4,8) V1 = 31,3 + 20,4 y V2 = 33,5 + 5,0. El orden de las variantes no cambia: V2 sube la calefacción 2,2 y baja el enfriamiento 15,4 kWh/m²·año (total −13,2, −26 %).

### 6.3 Contraste con datos reales y de literatura (validación)
- **Casa de 84 m² en Santiago con RT 2007**, modelo propio: calefacción 108 + enfriamiento 57 = 165 kWh/m²·año. Rango real de la CEV 2014 en zona 3: 129 a 167. Calefacción de literatura: 86 (Hatt 2012), 122 (DesignBuilder 2025), 152 (folleto).
- **Casa sin aislación:** el modelo da 243 vs 168 del Índice de Minenergía (+45 %). El modelo **sobrestima** los casos muy deficientes y calcula enfriamiento ideal a 26 °C 24 h, que no ocurre en la práctica. Los valores absolutos tienen incertidumbre ±30 a 40 %. Los **efectos relativos** coinciden en signo y orden de magnitud con la literatura, sin ser comparables 1:1: Martínez-Soto 2025 reduce la U del muro de una vivienda de 47,5 m² (−29,6 % en Santiago) y el modelo da −16 % con +10 cm sobre un muro que ya cumple 0,80; más vidrio al sur aumenta la demanda en ambos (+14,6 % en la literatura); Passivhaus da −85 % a −93 % de calefacción en la literatura y −100 % en el modelo.

### 6.4 Caso base por zona (mínimo DS 15) y ahorro por medida
Demanda del caso base (kWh/m²·año): A 4,5 + 8,7 · C 18,2 + 1,3 · D 24,1 + 27,1 · E 15,4 + 3,3 · F 19,6 + 4,7 · G 21,5 + 0,5 · I Coyhaique 49,4 + 0,4 · I Punta Arenas 41,9 + 0,0.

Tabla completa (ahorro total en kWh/m²·año y % del caso base; positivo = ahorro):

| Medida | A Antofagasta | C Viña | D Santiago | E Concepción | F Temuco | G P.Montt | I Coyhaique | I P.Arenas |
|---|---|---|---|---|---|---|---|---|
| `orient_NS` | +14.3 (+109%) | +8.8 (+45%) | +20.7 (+40%) | +11.2 (+60%) | +7.5 (+31%) | +2.8 (+13%) | +1.4 (+3%) | +2.0 (+5%) |
| `vidrio_N40_S20` | +1.5 (+12%) | +2.1 (+11%) | +3.1 (+6%) | +2.0 (+11%) | +1.4 (+6%) | +0.8 (+4%) | +0.9 (+2%) | +1.2 (+3%) |
| `vidrio_N45_S15` | +1.3 (+10%) | +2.7 (+14%) | +2.1 (+4%) | +2.4 (+13%) | +1.8 (+7%) | +1.7 (+8%) | +2.3 (+4%) | +2.8 (+7%) |
| `wwr_menos10` | +2.2 (+17%) | -0.5 (-2%) | +9.4 (+18%) | +0.8 (+4%) | +0.3 (+1%) | -3.2 (-15%) | -5.3 (-11%) | -5.3 (-13%) |
| `wwr_mas10_evitar` | +7.0 (+53%) | +4.1 (+21%) | +15.3 (+30%) | +4.9 (+26%) | +3.0 (+12%) | -1.9 (-9%) | -4.1 (-8%) | -4.2 (-10%) |
| `alero_N` | +0.1 (+1%) | -2.8 (-14%) | +6.2 (+12%) | -0.4 (-2%) | +0.7 (+3%) | -1.7 (-8%) | -3.3 (-6%) | -2.8 (-7%) |
| `cortasol_EO` | +0.5 (+4%) | -0.3 (-1%) | +1.4 (+3%) | +0.1 (+0%) | +0.1 (+1%) | -0.3 (-1%) | -0.5 (-1%) | -0.6 (-1%) |
| `muro_5cm` | +5.0 (+38%) | +4.6 (+24%) | +6.4 (+12%) | +3.2 (+17%) | +2.8 (+12%) | +2.7 (+12%) | +4.3 (+9%) | +3.9 (+9%) |
| `muro_10cm` | +5.3 (+40%) | +6.0 (+31%) | +8.3 (+16%) | +4.4 (+23%) | +4.0 (+17%) | +4.0 (+18%) | +6.5 (+13%) | +5.8 (+14%) |
| `techo_10cm` | +4.0 (+30%) | +2.0 (+10%) | +3.2 (+6%) | +1.5 (+8%) | +1.5 (+6%) | +1.5 (+7%) | +2.3 (+4%) | +2.1 (+5%) |
| `ventana_U16` | +3.5 (+26%) | +7.8 (+40%) | +11.8 (+23%) | +5.1 (+27%) | -0.0 (-0%) | +2.0 (+9%) | +3.7 (+7%) | +3.6 (+8%) |
| `ventana_triple` | +4.9 (+38%) | +9.1 (+47%) | +16.4 (+32%) | +7.3 (+39%) | +3.4 (+14%) | -0.0 (-0%) | -0.0 (-0%) | -0.0 (-0%) |
| `herm_3` | +0.8 (+6%) | +6.0 (+31%) | +2.1 (+4%) | +2.4 (+13%) | +3.3 (+14%) | +4.4 (+20%) | +4.3 (+9%) | +4.0 (+9%) |
| `herm_15` | +0.8 (+6%) | +7.4 (+38%) | +3.6 (+7%) | +4.0 (+21%) | +5.5 (+22%) | +7.4 (+34%) | +10.6 (+21%) | +9.6 (+23%) |
| `hrv` | +0.7 (+5%) | +8.2 (+42%) | +7.0 (+14%) | +7.0 (+37%) | +10.0 (+41%) | +14.4 (+65%) | +29.2 (+59%) | +26.1 (+62%) |
| `vent_cruzada` | +2.0 (+15%) | +0.4 (+2%) | +5.7 (+11%) | +1.6 (+8%) | +2.4 (+10%) | +0.2 (+1%) | +0.0 (+0%) | -0.2 (-0%) |
| `techo_frio` | +2.2 (+17%) | -0.6 (-3%) | +2.1 (+4%) | +0.2 (+1%) | +0.2 (+1%) | -0.5 (-2%) | -0.9 (-2%) | -0.8 (-2%) |
| `masa_alta` | +5.9 (+45%) | +4.3 (+22%) | +8.7 (+17%) | +3.9 (+21%) | +3.2 (+13%) | +1.4 (+6%) | +1.6 (+3%) | +1.1 (+3%) |
| `masa_baja_evitar` | +21.4 (+163%) | +20.2 (+104%) | +24.8 (+48%) | +14.2 (+76%) | +9.9 (+41%) | +4.8 (+22%) | +4.8 (+10%) | +3.1 (+7%) |
| `pt` | +0.4 (+3%) | +0.8 (+4%) | +1.1 (+2%) | +0.8 (+4%) | +1.2 (+5%) | +1.4 (+6%) | +2.7 (+6%) | +2.5 (+6%) |
| `PACK_NEUTRO` | +3.4 (+26%) | +3.2 (+16%) | +17.1 (+33%) | +2.4 (+13%) | +1.8 (+7%) | +1.7 (+8%) | +2.3 (+4%) | +2.8 (+7%) |
| `PACK_PASIVO` | +12.6 (+96%) | +18.8 (+97%) | +43.0 (+84%) | +18.6 (+99%) | +23.6 (+97%) | +21.8 (+99%) | +46.5 (+93%) | +39.8 (+95%) |
| `tradeoff_Tabla3_N45_S15` | -4.1 (-31%) | +2.7 (+14%) | +2.1 (+4%) | -0.8 (-4%) | -9.3 (-38%) | -7.5 (-34%) | -16.4 (-33%) | -13.3 (-32%) |
| `tradeoff_Tabla3_N40_S20` | -3.6 (-28%) | +2.1 (+11%) | +3.1 (+6%) | -1.4 (-7%) | -9.8 (-41%) | -1.7 (-8%) | -4.4 (-9%) | -3.2 (-8%) |
| `tradeoff_Tabla3_N35_S25` | -3.3 (-25%) | +1.2 (+6%) | +3.6 (+7%) | -2.2 (-12%) | -5.6 (-23%) | -2.8 (-13%) | -0.5 (-1%) | -0.4 (-1%) |

Leyenda de identificadores (descripción completa en el dataset): `orient_NS` fachadas largas a N/S en vez de E/O · `vidrio_N40_S20`, `vidrio_N45_S15` redistribución del vidrio (norte/sur, E-O 10 %) · `wwr_menos10` menos 10 puntos de vidrio · `wwr_mas10_evitar` evitar +10 puntos · `alero_N` alero norte 0,6 m · `cortasol_EO` protección fija E/O · `muro_5cm`, `muro_10cm`, `techo_10cm` aislación adicional · `ventana_U16` PVC DVH Low-E · `ventana_triple` triple Low-E · `herm_3`, `herm_15` hermeticidad 3 y 1,5 ach50 · `hrv` recuperador de calor · `vent_cruzada` ventilación cruzada nocturna · `techo_frio` techo claro · `masa_alta` masa térmica alta · `masa_baja_evitar` evitar masa baja · `pt` corte de puentes térmicos · `PACK_NEUTRO` y `PACK_PASIVO` · `tradeoff_Tabla3_*` redistribuir vidrio y bajar la exigencia de ventana según Tabla 3 del DS 15 (valor negativo = la demanda sube).

ΔCAPEX por medida, edificio de 1.440 m² en zona D (negativo = ahorro de presupuesto). Precios DS 27 RM 2025; supuestos marcados en el dataset:

| Medida | tipo | ΔCAPEX UF min..máx (zona D) | UF/m² máx |
|---|---|---|---|
| `orient_NS` | costo_cero | +0 a +0 | +0.000 |
| `vidrio_N40_S20` | costo_negativo | -36 a -24 | -0.017 |
| `vidrio_N45_S15` | costo_negativo | -36 a -24 | -0.017 |
| `wwr_menos10` | costo_negativo | -87 a -58 | -0.041 |
| `wwr_mas10_evitar` | costo_negativo | -101 a -68 | -0.047 |
| `alero_N` | costo_bajo | +0 a +108 | +0.075 |
| `cortasol_EO` | con_costo | pendiente | pend. |
| `muro_5cm` | con_costo | +103 a +103 | +0.072 |
| `muro_10cm` | con_costo | +206 a +206 | +0.143 |
| `techo_10cm` | con_costo | +66 a +66 | +0.046 |
| `ventana_U16` | con_costo | +25 a +249 | +0.173 |
| `ventana_triple` | con_costo | +563 a +563 | +0.391 |
| `herm_3` | con_costo | pendiente | pend. |
| `herm_15` | con_costo | pendiente | pend. |
| `hrv` | con_costo | pendiente | pend. |
| `vent_cruzada` | costo_cero | +0 a +0 | +0.000 |
| `techo_frio` | costo_cero | +0 a +63 | +0.044 |
| `masa_alta` | costo_cero | +0 a +0 | +0.000 |
| `masa_baja_evitar` | costo_cero | +0 a +0 | +0.000 |
| `pt` | con_costo | pendiente | pend. |
| `PACK_NEUTRO` | costo_negativo | -36 a +147 | +0.102 |
| `PACK_PASIVO` | con_costo | +357 a +636 | +0.442 |
| `tradeoff_Tabla3_N45_S15` | costo_negativo | -24 a -24 | -0.017 |
| `tradeoff_Tabla3_N40_S20` | costo_negativo | -24 a -24 | -0.017 |
| `tradeoff_Tabla3_N35_S25` | costo_negativo | -24 a -24 | -0.017 |

Notas de la tabla: la ventana Low-E (U 1,6) es la más barata que satisface la Tabla 3 en F; en G a I la base ya usa triple (supuesto de prima +60 %), por eso la medida "ventana triple" no aporta ahí. En zonas E a I los ΔCAPEX de ventana y del pack pasivo dependen de la ventana base y están en blanco (recalcular).

### 6.5 Techos verdes y árboles
- **Cota física del techo:** si el techo fuera adiabático y con absortancia cero, la demanda del bloque de 4 pisos bajaría **12 %** (51,2 → 45,0) y la de una casa de un piso **28 %** (115,8 → 83,1). Ninguna medida de techo puede superar eso. Un techo verde que capture 20 a 40 % de la cota da 2,5 a 5 % en el edificio de 4 pisos: coincide con el 5 % del repo.
- **Santiago, retail de un piso (García et al. 2022):** techo verde −16,4 % de cargas térmicas y −9,6 a −15,1 % de enfriamiento; muro vivo −19,7 a −24,9 %. Es un edificio dominado por el techo.
- **Árboles, clima mediterráneo (Sacramento):** árboles al poniente y sur reducen la electricidad de verano 5,2 %. Un árbol de 30 años al poniente, 18 %. Simulación: −7,1 % de enfriamiento por árbol y +1,9 % de calefacción. Árboles al norte aumentan el consumo 1,5 %. No encontré estudio chileno con medición.

---

## 7. Cobertura

- **Geográfica:** requisitos normativos de las 9 zonas (A–I) y 410 comunas. Simulación de 7 zonas con 8 estaciones: A, C, D, E, F, G e I (Coyhaique y Punta Arenas). **No simuladas:** B (Copiapó, Vallenar) y H (cordillera, Putre, Lonquimay); la H no tiene estación EPW en la selección.
- **Temporal:** normativa vigente al 2026-12-05. Clima TMYx 2011-2025. Precios MINVU de marzo de 2025; UF de hoy $41.474. Costos de segunda fuente de 2025-2026.
- **Tipologías:** el modelo cubre un bloque residencial de 4 pisos y, para validar, una casa de un piso. No cubre oficinas, comercio, educación ni salud (el DS 15 sí los regula).

---

## 8. Limitaciones

1. **El modelo es reducido (1R1C, una zona).** No sustituye a EnergyPlus ni a la CEV. Las cifras absolutas tienen ±30 a 40 %. Usar los efectos relativos y cotejar con el simulador oficial.
2. **Cargas internas de 4,8 W/m² 24 h** inflan ganancias y reducen calefacción en edificios compactos. El enfriamiento calculado es ideal a 26 °C.
3. **Costos:** la tabla DS 27 es de referencia para subsidios de la RM (marzo 2025) y las otras regiones tienen incrementos de zona (por ejemplo +12 a +19 % en Araucanía) que no apliqué. El precio de EIFS por cm adicional es una extrapolación lineal de 50 a 100 mm. Los costos de hermeticidad, recuperador, cortasol y corte de puentes **no se verificaron**. La prima de ventana Low-E (+25 %) y triple (+60 %) son supuestos.
4. **El costo de reemplazar vidrio por muro** supone un muro de albañilería armada con EIFS; en edificios de hormigón armado el valor cambia y no tengo precio por m² de muro de hormigón.
5. **Normativa:** las tablas del DS 15 se transcribieron de láminas (imagen). Las de zonas A y D en educación y salud, y la columna de puertas, deben cotejarse con el texto firmado del Diario Oficial. No se accedió a la NCh1079:2019 (norma INN de pago), así que no verifiqué los umbrales de grados-día por zona.
6. **Datos CEV:** no hay descarga masiva ni API; la estadística 2014 es de un gráfico en imagen con 10 barras, de zonas antiguas.
7. **Literatura:** tres artículos de MDPI se leyeron solo en extractos (403). Citar con esa reserva.
8. **Obsolescencia:** TMYx es un año típico; el cambio climático mueve la demanda de enfriamiento hacia arriba.
9. **Confort:** las horas > 26 °C salen de una corrida sin control ni ocupación realista; úselas solo comparativamente.

---

## 9. Oportunidades de innovación

1. **Motor de presupuesto neutro basado en el DS 15.** La Tabla 3 liga % de vidrio con U de ventana y define la ventana mínima legal. NETEO puede buscar, por zona, el mínimo vidrio y el vidrio más económico que cumple, y mostrar el ahorro en UF contra la partida de ventanas. Es el único ahorro de CAPEX con una norma que lo habilita.
2. **Orientación como variable de implantación** con efecto grande y costo cero: 21 kWh/m²·año (40 %) en Santiago, 7 a 14 en A, C, E, F. Se puede evaluar sobre el polígono del terreno en el visor 3D con sol horario.
3. **Reglas por zona,** no globales: "alero y techo claro solo en A y D; vidrio al norte en C a I; recuperador y hermeticidad en F a I".
4. **Pre-chequeo de cumplimiento DS 15 y CEV desde el IFC:** áreas de vidrio por orientación, U de complejos, hermeticidad, condensación.
5. **Modelo reducido calibrado.** Con el EPW de cada zona, un 1R1C en JavaScript o Python da resultados en milisegundos; se calibra con EnergyPlus o la PBTD de la CEV para un subconjunto de variantes.
6. **Comparar la ruta prescriptiva con la ruta por demanda CEV (desde mayo 2027):** el proyecto podrá cumplir con una demanda objetivo y no con cada U, lo que abre el espacio de optimización.

---

## 10. Recomendaciones para el MVP (Zero Extra Budget)

**Cómo encaja:** estas medidas reducen demanda y, en las de diseño, **bajan o mantienen el CAPEX**. Los ahorros operacionales (≈ 50 UF/año en V2) se reportan aparte, nunca como contrapartida del presupuesto.

1. **Flujo mínimo:** (a) zona térmica de la comuna desde `tabla_comunas` (más cota de altitud para A/B/H y D/H); (b) cargar los requisitos desde `thermal_zones_cl.json`; (c) leer áreas de vidrio y muro por orientación del IFC; (d) proponer la variante de menor demanda dentro de ΔCAPEX ≤ 0.
2. **Catálogo de intervenciones de diseño pasivo para `intervenciones.json`**, con las condiciones de neutralidad de `passive_measures_cl.json`:
   - `orientar_N-S`: costo 0.
   - `vidrio_N-S`: −0,78 a −1,88 UF por m² de vidrio sustituido por muro (hasta ~3 UF/m² en G a I donde la base es triple).
   - `ventilacion_cruzada_nocturna`: costo 0.
   - `techo_claro` (solo A, C, D): 0 a 0,175 UF/m².
   - `masa_termica_expuesta`: costo 0 si la estructura ya es hormigón armado o albañilería.
   - `alero_N`: 0 a 1,5 UF/m² de alero; financiable con el ahorro de vidrio, aplicable en A y D.
3. **Regla de seguridad para el optimizador:** impedir "menos vidrio" y "alero" cuando la calefacción domina (zonas E a I). Modelar siempre calefacción y enfriamiento juntos.
4. **Fotovoltaico y solar térmico como mejoras con costo**, no neutras. FV: 1.510 kWh/kWp·año en Santiago (Explorador) con costo de ≈ 13 UF/kW (30 a 100 kW). SST: no hay obligación ni franquicia; solo cabe como opción con retorno de 8 a 12 años.
5. **Informar el sobrecosto:** el cumplimiento del DS 15 ya sube el costo 0,11 a 4,47 UF/m² (CDT-CChC). Una propuesta NETEO que "ahorra" frente a una base con aislación de 2007 sería engañosa; la base es el mínimo DS 15 de la zona.
6. **Reemplazar el cálculo simple `dem × (1 − ahorro)`** del repo por una tabla por zona (`thermal_zones_cl.json` y `passive_measures_cl.json`) con la demanda DS 15 de la zona como base; la demanda 152/85 corresponde al 2007.

---

## 11. Preguntas pendientes

1. ¿Cuál es el precio chileno por m² de muro de hormigón armado y de albañilería armada en la última edición del ONDAC o de la CChC, para cerrar el costo de sustituir vidrio por muro?
2. Cotizaciones reales de la partida de sellos (hermeticidad ≤ 3 ach50), del ensayo blower door (NCh3295) y de recuperadores de calor residenciales.
3. Informe original CDT-CChC 2025 e IDIEM 2024 con el sobrecosto por zona y tipología (mi cifra es de segunda mano).
4. Texto oficial de las tablas 1 a 16 del DS 15 y del Listado Térmico MINVU para confirmar la transcripción.
5. Estadísticas actuales de la CEV 2023-2026 (plataforma nueva): ¿MINVU publica un agregado por zona, o hay que pedirlo por transparencia?
6. NCh1079:2019: umbrales de grados-día y de oscilación por zona.
7. Estudio chileno medido de árboles y de techos verdes en edificios residenciales de varios pisos.
8. Zonas B y H: simular con EPW de Copiapó y de una estación cordillerana.
9. Precios en regiones distintas de la RM (incrementos de zona) para la propuesta fuera de Santiago.

---

## 12. Qué confirma, corrige o refuta del repo

| Coeficiente (`coeficientes.json`) | Valor del repo | Veredicto | Evidencia | Acción sugerida |
|---|---|---|---|---|
| `dem_calef_casa` | 152 kWh/m²·año (80–250), "zona no confirmada" | **Corrige alcance; confirma orden de magnitud** | La cifra es del **ejemplo ilustrativo del folleto CEV 2018: casa de 60 m² en Santiago con el estándar obligatorio (RT 2007)** y GLP, no una estadística. Zona resuelta: **Santiago (zona 3 antigua = D)**. CEV real 2014 zona 3: 129–167. Con RT 2025 baja: el modelo da −49 % de calefacción. | Etiquetar como "Santiago, RT 2007". Para permisos desde 28-nov-2025 usar el caso base DS 15 por zona. Rango 80–250 consistente con las zonas 1 a 7 de la CEV 2014 (43–238). |
| `dem_calef_depto` | 85 (40–150) | **Corrige alcance; confirma orden de magnitud** | Mismo ejemplo del folleto (departamento, Santiago, RT 2007). Modelo propio de un bloque con RT 2007: 47,7 de calefacción y 78 en total con enfriamiento. | Igual que arriba; los bloques compactos de 4 pisos quedan bajo el 85. |
| `dem_elec_no_residencial` | 120 (supuesto) | **Parcialmente confirma (sin verificar)** | Una nota técnica estima 140 kWh/m²·año para oficinas de Santiago (no oficial); un estudio de 91 oficinas (ARQ 2015) no se leyó completo. | Mantener 120–140 como supuesto; no hay requisito DS 15 para oficinas. |
| `ahorro_envolvente_mejorada` | 0,35 (0,2–0,5), supuesto tipo PDA | **Confirma con baseline definido** | Pasar de RT 2007 a DS 15 reduce calefacción 49 % y total 34 % en el bloque. Aislación baja vs sin aislación: 46,5–50 % (Minenergía). Mejoras sobre DS 15: muro +10 cm 13–40 %, techo +10 cm 4–30 % de la demanda total (según zona). | Declarar la base. 0,35 sirve sobre RT 2007 (−34 % total, −49 % calefacción en el bloque); sobre el mínimo DS 15 cada medida individual aporta 0,04 a 0,40 según zona y el pack completo 0,84 a 0,99. |
| `ahorro_envolvente_pasiva` | 0,70 (0,5–0,85) | **Confirma; rango superior se queda corto** | Passivhaus en Chile: −85 % (Santiago 2020), −93 % (8 zonas 2021), −80 % (SciELO 2012, 20.736 casos). Modelo propio V3 en Santiago: −84 % del total y −100 % de calefacción. Costo +37 % a +40 % del presupuesto inicial. | Central 0,7 para total y 0,85 para calefacción; rango 0,5 a 0,93. Marcar "con costo". |
| `ahorro_techo_verde_energia` | 0,05 (0–0,10) | **Confirma como orden; el rango no cubre edificios dominados por techo** | Cota física del techo: 12 % (bloque 4 pisos) y 28 % (casa de un piso). Estudios de Santiago: techo verde −9,6 a −15,1 % de enfriamiento y −16,4 % de cargas en retail de un piso. Con techo ya aislado el efecto cae. | Escalar por razón techo/superficie; mantener 5 % para 4 o más pisos y 10 a 16 % para un piso. |
| `ahorro_sombra_arbol_enfriamiento` | 0,10 (0–0,30), "no verificado" | **Parcialmente confirma (ahora con fuente mediterránea)** | Sacramento (Csa): 5,2 % de la electricidad de verano (medido, 640 casas), 7,1 % por árbol (simulación), 18 % para un árbol de 30 años al poniente; penalización de calefacción +1,9 % por árbol; árboles al norte +1,5 %. Sin estudio chileno. | Mantener 0,10 con fuente, confianza media-baja. Aplicar solo a fachadas O y S y a casas; sumar la penalización invernal. |
| `pv_rendimiento_santiago` | 1.500 kWh/kWp·año, "no verificado" | **Confirma** | Explorador Solar: 1.510 (AC, 14 % de pérdidas); energypedia 2016: 1.533. PVGIS-ERA5: 1.830 (cota superior DC). | Marcar como verificado; guardar 1.510 como AC y 1.830 como máximo. |
| Fórmula de `metricas.md §1b` (producto de ahorros) | `dem × (1−ahorro_envolvente) × (1−techo_verde) × (1−sombra) + dem_elec` | **Corrige:** la fórmula pasa por alto el enfriamiento | En Santiago el enfriamiento (27,1) es tan grande como la calefacción (24,1) en el caso base DS 15. Medidas como alero y menos vidrio cambian de signo según zona. | Modelar calefacción y enfriamiento por separado y por zona; usar `passive_measures_cl.json`. |
| Premisa de la misión: "obligación de la Ley 20.365" | — | **Refuta** | Ley 20.365 es franquicia tributaria; terminó. Lo obligatorio es la CEV (Ley 21.305, desde 6-oct-2025). | Retirar toda mención de SST obligatorio. |
| `metricas.md`: "estándar 2007" como línea base implícita | — | **Corrige** | Desde 28-nov-2025 rige DS 15 con 9 zonas. | Cambiar la línea base a DS 15 por zona. |

---

## Notas para otros agentes

- **Z02 (presupuesto y value engineering):** precios MINVU DS 27 RM 2025 en UF/m² (ventanas, albañilería, EIFS, aislantes, pintura, estuco, moldaje); ver sección 2.4. Palanca de CAPEX negativo: vidrio → muro, 0,78 a 1,88 UF/m² (hasta ~3 con base triple). Los ΔCAPEX por medida están en `passive_measures_cl.csv` (columnas `capex_delta_uf_*`).
- **Z01 (materiales):** el índice Minenergía de acondicionamiento térmico compara aislantes. Variación de costo respecto a EPS en muro exterior: espuma PU −13,4 %, fibra de vidrio −1,7 %, poliéster −7,9 %, lana mineral +30,9 %. Aislación de muro en tabiquería está limitada a ~70 mm.
- **Z03 (carbono y ACV):** el ahorro operacional de carbono del pack pasivo (≈ 7 kgCO2e/m²·año) es comparable al carbono incorporado de la estructura; usar FE 0,2017 con trayectoria descendente. No verifiqué el FE.
- **Z08 (normativa e incentivos):** DS 15 y CEV (fechas en 2.1); franquicia SST (Ley 20.365/20.897) terminó; netbilling Ley 21.118 y DS 57/2019 (hasta 300 kW, precio de nudo de distribución); subsidio PPPF para SST en vivienda social existente 50–65 UF.
- **Z09 (datos y APIs):**
  - EPW TMYx en `climate.onebuilding.org`: rutas por región; Punta Arenas bajo `AI_` y no `MA_`.
  - PVGIS API sin clave: `re.jrc.ec.europa.eu/api/v5_3/PVcalc?...&aspect=180` (180 = norte en el hemisferio sur).
  - `mindicador.cl/api/uf` da la UF del día.
  - El índice FV de Minenergía lleva el JSON embebido en la página.
  - La tabla de comunas y zonas está parseada en `thermal_zones_cl.json`.
  - Los endpoints de la CEV no ofrecen descarga masiva.
- **Z10 (optimización BIM/presupuesto):** variables de decisión útiles: eje largo, WWR por orientación, U de ventana por Tabla 3, alero, color de cubierta, masa expuesta. El modelo `sim.py` (1R1C, 8.760 pasos) corre en ~0,05 s. Restricciones duras: Tabla 3 DS 15, ach50, ventilación NCh3308.
- **Z12 (casos chilenos y sobrecosto verde):** casos Passivhaus Chile con costo: 15,83 UF/m² (112 m², CLF 1.773, +40 % sobre vivienda tradicional); +37 % y amortización de 11 años en el estudio de 8 zonas.
- **Z07 (impacto ambiental):** el techo es a lo más 12 % de la demanda de un bloque de 4 pisos (28 % en casa de un piso); sobrevaloración de techos verdes para energía en edificios altos.

### Reproducibilidad
```
cd research-zeb/scratch/Z06
python3 experiments.py            # zonas × medidas -> sim_results.json
python3 variants_santiago.py      # prueba V0..V3 -> santiago_variants.json
python3 build_datasets.py         # escribe data/passive_measures_cl.* y data/thermal_zones_cl.*
```
