# Z12 — Casos chilenos y sobrecosto real de la construcción sustentable

Agente Z12 · Proyecto Zero Extra Budget (NETEO) · Consulta del 05-12-2026
Datos: `data/cl_green_building_cases.json` y `.csv` (60 registros, 38 de obras reales y 22 de estudios, modelos o normas) · Auxiliares: `scratch/Z12/`.

Convenciones: **medido** = dato de operación u obra real; **declarado** = lo afirma el mandante, consultora o constructora sin respaldo auditable; **modelado** = simulación o cálculo de diseño; **estimado** = estudio con costos unitarios. Los ahorros operacionales de energía y agua se muestran aparte y **nunca** se restan del costo inicial. Los cálculos propios están marcados como tales.

---

## 1. Resumen ejecutivo

**Conclusión sobre la promesa "mismo presupuesto, menor impacto":** la evidencia chilena la **respalda solo parcialmente**. Es creíble para una reducción moderada del impacto lograda con decisiones de diseño y gestión tomadas al inicio. No se sostiene para estándares profundos de energía (Passivhaus, net zero) ni para la madera en 5-6 pisos o con CLT.

1. **Certificar casi no cuesta; construir mejor, depende de cuánto.** El proceso de certificación cuesta 0,2-0,5% de una obra (CES) y el sobrecosto medio autorreportado de LEED en Latinoamérica es de 1,39%, con 63% de los proyectos bajo 1% (muestra de 25 proyectos de 4 países, que incluye Chile sin desglosarlo). Los casos chilenos con cifra suben con la ambición: 7-8% (dos edificios CES de la UACh, 2018), 8,5% (net zero Burgos, 2025), 37-40% (Passivhaus).
2. **Ningún caso chileno demuestra con datos medidos que una obra certificada haya costado igual que su versión convencional.** Quillota-Petorca tuvo la pre-certificación CES exigida en las bases de licitación; el Liceo Teillier llegó con un estudio de certificación preaprobado y Mineduc exige CES desde 2015; Curicó incorporó CES con el proyecto avanzado. En ninguno el sobrecosto se puede separar del precio contratado. Las dos afirmaciones de costo neutro (casa Valdivia 2015 y plan de residuos de Viconsa) las hacen quien las vende o quien las ejecuta.
3. **Medidas con costo inicial neutro o menor, con alguna evidencia chilena:**
   - **Menos estacionamientos subterráneos:** un subterráneo cuesta ≈UF 650 por cabida y se vende en torno a UF 350 (declarado, un solo profesional, 2026).
   - **Madera industrializada de 1 a 4 pisos:** 0,3% a 6% más barata que albañilería o acero en 1-2 pisos, y 15% más barata que hormigón en 3-4 pisos en la zona centro (estudio MINVU-CIM UC-Banco Mundial).
   - **Construcción industrializada:** costo relativo entre 86% y 113% del tradicional en obras comparadas (IDIEM-PMG 2018), con 65-70% menos residuos y 40-75% menos plazo.
   - **Gestión de residuos:** saldo neto +$3,2 M en un año para Viconsa (costo ≈ cero) y 30% menos escombros (EBCO, Viconsa), 48% menos en el APL de Valparaíso, 0,08 m³/m² en Villarrica contra 0,27 de promedio nacional.
   - **Diseño integrado desde el inicio:** quienes decidieron certificar tarde o sin ventilación prevista pagaron 5-8%.
4. **Medidas que suben el costo inicial:**
   - Ventanas y envolvente más allá del mínimo: hasta ≈3 UF/m² en ventanas de zonas extremas (IDIEM, por la nueva norma térmica de 2025) y +9% a +35% en muros de vivienda social (tesis UBB, modelado).
   - Electrificar el agua caliente con bomba de calor (Greystar, "inversión relevante").
   - Madera de 5-6 pisos: +6% a +8% industrializada y +15% a +22% semi-industrializada.
   - CLT: +11% (Concepción) y +77% en obra gruesa (La Serena), ambos modelados.
5. **Datos medidos de impacto ambiental son escasos.** El mejor es la sucursal BCI Vitacura (Passivhaus y LEED Gold): consumo real de 115,7 kWh/m² en 2013, 30% menos que el promedio de las sucursales del banco, muy lejos del "90% de ahorro" de la teoría. Los ahorros de los demás edificios (CES, EDGE) son de diseño frente a una referencia.
6. **Residuos: la palanca más barata y menos explotada.** Chile genera 0,27 m³ de escombros por m² construido contra 0,14 de los países referentes (CChC-Matrix 2020), unas 7 millones de toneladas de RCD al año, y los residuos equivalen a 1,19% del presupuesto en un edificio en altura estudiado. Reducirlos no exige rediseñar.
7. **Un intercambio plausible dentro del mismo proyecto (supuesto, cálculo propio):** si cada cabida subterránea evitada ahorra UF 650, una sola cabida paga la mejora de ventanas de ≈217 m² de vivienda a 3 UF/m² o el aislamiento de muros y techo de ≈590 m² a 1,1 UF/m². Falta verificar el costo de la cabida con presupuestos reales.

---

## 2. Hallazgos principales (cuantificados)

### 2.1 Sobrecosto observado según el tipo de medida (resumen del dataset)

| Medida | Efecto en CAPEX | Rango observado | Tipo de evidencia | Registros |
|---|---|---|---|---|
| Costo del proceso CES (arancel + asesor) | aumenta (poco) | 0,2-0,5% (≈287-645 UF en 5.000 m²; CES dice 0,3%) | oficial + cálculo propio | Z12-057 |
| LEED, diseño integrado desde el inicio | aumenta (poco) | promedio 1,39%; 63% de proyectos <1%; 25% entre 1 y 3% | autorreportado, n=25 | Z12-054 |
| LEED en Chile (2012) | aumenta (poco) | 0,66% promedio; plata 1,9%, oro 2,2%, platino 6,8% | declarado, fuente de origen desconocida | Z12-055 |
| EDGE | aumenta (poco) | 0-3% (consultora), pero Greystar habla de "inversiones relevantes" | comercial | Z12-058, 012, 013 |
| Decisión tardía o sin ventilación prevista | aumenta | 5-8% del costo total | autorreportado | Z12-054 |
| CES en edificios pequeños universitarios (2018) | aumenta | 7-8% | declarado por UACh | Z12-001, 002 |
| Net zero / Minergie (Burgos) | aumenta | 8,5% (≈74 USD/tCO₂e evitada) | declarado por el dueño | Z12-010 |
| Passivhaus, casa pionera en sitio remoto | aumenta | +40% | declarado | Z12-016 |
| Passivhaus, 8 zonas del país | aumenta | +37% (ventanas 10 pts, muros 8, ventilación 3, piso 3, hermeticidad 2, techo 1); amortiza en 11 años | modelado | Z12-020 |
| Passivhaus con calefacción eliminada | neutro (declarado) | 0% | declarado por consultora | Z12-018 |
| Mayor aislación de muros en vivienda social | aumenta | +9% a +35% (en la solución térmica) | modelado | Z12-027 |
| Nueva reglamentación térmica 2025 | aumenta | ventanas hasta ≈3 UF/m²; muros y techos <1,1 UF/m² | estimado (IDIEM) | Z12-028 |
| Madera 1-2 pisos | **reduce** | -6% vs albañilería, -0,3% vs acero | estimado | Z12-033 |
| Madera industrializada 3-4 pisos, zona centro | **reduce** | -15% vs hormigón (norte: +3% vs albañilería; sur: hasta +10%) | estimado | Z12-034 |
| Madera industrializada 5-6 pisos | aumenta | +6% a +8% (semi-industrializada: +15% a +22%) | estimado | Z12-035 |
| CLT (La Serena, 6 pisos) | aumenta | +40,7% / +77% / +113% (optimista / realista / pesimista) en obra gruesa | modelado | Z12-037 |
| CLT (Concepción, vivienda social) | aumenta | ≈+11% (hormigón 10,2% más barato); un mes menos de plazo | modelado | Z12-038 |
| Madera 4 pisos, San Pedro de la Paz | reduce | -3,81 UF/m²; obra gruesa 2 vs 5 semanas | modelado (tesis) | Z12-036 |
| Construcción industrializada | neutro | 86-113% del costo tradicional (-14% a +13%) | medido en obras (IDIEM-PMG) | Z12-040 |
| Plan de residuos Viconsa | neutro | saldo 2019 de +$3,2 M CLP con 5.182 m³ valorizados | declarado | Z12-045 |
| Menos estacionamientos | **reduce** | ≈UF 650 de costo directo por cabida evitada | declarado, baja confianza | Z12-048 |
| Reacondicionar vivienda existente | retrofit | 85-154 UF por vivienda; subsidio DS27 2025: base 151-251 UF | estimado + oficial | Z12-022, 023, 025 |

### 2.2 Costos por m² de obras reales (valores originales; el CLP/m² es cálculo propio)

| Obra | Año | Superficie | Costo | Costo por m² |
|---|---|---|---|---|
| Sala Cuna UACh (CES) | 2018 | 532 m² | $682,7 M CLP | ≈$1,28 M/m² |
| Liceo B-15 Teillier (CES) | 2023 | 9.215 m² | >$15.600 M CLP | ≈$1,69 M/m² |
| Hospital de Curicó (CES) | 2021 | 109.152 m² | $205.709 M CLP (contrato) | ≈$1,88 M/m² |
| Hospital Alto Hospicio (CES) | 2022 | 48.214 m² | $85.095 M CLP (contrato) | ≈$1,77 M/m² |
| Hospital Quillota-Petorca (CES) | 2021 | 71.813 m² | $119.143 M CLP (contrato) | ≈$1,66 M/m² |
| Casa Troni-Brien (Passivhaus) | 2015 | 275 m² | €315.000 | ≈€1.145/m² |
| Madera 5 pisos social (modelo CIM UC) | 2019 | 1.332 y 2.183 m² | 19.396 y 32.274 UF | 14,8 UF/m² netos (17,6 con IVA) |

Los pesos de años distintos no son comparables entre sí sin ajuste por inflación; el cuadro solo ordena las magnitudes.

### 2.3 Resultado ambiental (qué se logró, y con qué tipo de dato)

| Caso | Resultado | Tipo |
|---|---|---|
| BCI Vitacura (Passivhaus + LEED Gold) | 115,7 kWh/m² en 2013, -30% vs promedio de sucursales de la RM; 2012: -35% vs línea base ASHRAE | **medido** |
| Sede Osorno CChC (CES 2014) | calefacción 30-34 kWh/m²·año | declarado por el jefe de CES |
| Hospital de Curicó | energía -36%, agua -72%, residuos de obra valorizados 79% | modelado (diseño) |
| Liceo Teillier | energía -56% (59,3 kWh/m²), agua -56%, 81% de residuos de obra reciclados | modelado, residuos declarado |
| CUBO UC | energía -22%, agua -47% | modelado |
| EDGE Somma Vista Calán / Inés de Suárez / Nomad Bellet | energía -28% / ≈-40% / -23%; materiales -43% / >-50% / -50% | modelado |
| Burgos 416 | 52,2 kWh/m²·año (276 en oficinas promedio); carbono total ≈ la mitad de la referencia | modelado |
| Torre Peñuelas (madera) | plazo: 6 pisos montados en 7 días hábiles; 88 días hábiles en total (no es resultado ambiental) | **medido** |
| Obras con RCD bajo el promedio | 8% más productivas, 3,7 vs 5,5 de accidentabilidad | medido (benchmark de 100 obras) |

Los ahorros "de diseño" suelen sobrestimar el consumo real (el propio BCI quedó en -30% frente a una expectativa teórica mucho mayor). El libro de 10 años de CES indica una reducción promedio de consumo de energía de 68% en los certificados (46% en hospitales) frente a la referencia CES; son cifras del propio sistema y no están auditadas.

---

## 3. Fuentes verificadas

Clasificación: A oficial estructurado · B oficial que requiere extracción · C abierto no oficial · D estimado o inferido · E inaccesible o incompleto. Fecha de consulta: 05-12-2026.

| Fuente | Organismo | URL | Clase |
|---|---|---|---|
| Plan de Inversiones en Salud: Hospital de Curicó, Alto Hospicio, Quillota-Petorca | MINSAL | https://plandeinversionesensalud.minsal.cl/hospital-de-curico/ (y `/hospital-de-alto-hospicio/`, `/hospital-biprovincial-quillota-petorca/`) | B |
| El impacto de una década: edificios certificados CES 2025 | Certificación Edificio Sustentable | https://www.certificacionsustentable.cl/wp-content/uploads/2026/01/Libro-10-an%CC%83os-CES_FINAL.pdf | B |
| Aranceles referenciales CES | CES | https://www.certificacionsustentable.cl/aranceles-2/ | B |
| Visita a edificios CES de Valdivia y Puerto Montt (7-8%) | CES | https://www.certificacionsustentable.cl/hernan-madrid-visita-edificios-certificados-ces-en-valdivia-y-puerto-montt/ | C |
| Inauguración Sala Cuna UACh ($682,7 M) | UACh | https://diario.uach.cl/uach-inaugura-nueva-sala-cuna/ | B |
| Green Building Market Report cierre 2025 | Chile GBC | https://www.chilegbc.cl/assets/images/documentos/GREEN%20BUILDING%20REPORT_Chile%20GBC%202025_%20VF.pdf | C |
| Reporte Construcción Sustentable 1S-2024 | Chile GBC | https://www.chilegbc.cl/assets/images/documentos/Reporte%20Construccion%20Sustentable%201er%20Semestre%202024.pdf | C |
| Caso de Negocio de LEED en Latinoamérica 2024 | CCCS, GBCI, Chile GBC y otros | https://www.cccs.org.co/wp-content/uploads/2024/03/Caso_Negocio_LEED_2024-1.pdf | C |
| Guía de Desarrollo Sustentable de Proyectos Inmobiliarios (cita WorldGBC 2013) | CChC | https://old.cchc.cl/uploads/archivos/archivos/Guia_Sustentable_2015.pdf | B |
| Edificio Burgos Net Zero | EBP Chile | https://www.ebp.global/cl-es/proyectos/edificio-burgos-carbono-neto-cero | C |
| Informe de Sustentabilidad BCI 2012 y 2013 (consumo real sucursal Vitacura) | Banco BCI | http://www.bci.cl/medios/2012/investor/informe-sustentabilidad-2013/ambiental.html | B |
| Casa Troni-Brien | Construction21 / Arquiambiente | https://www.construction21.org/case-studies/h/troni-house.html | C |
| Guía Chile Energía (Greystar, EDGE) | Medio especializado | https://www.guiachileenergia.cl/certificacion-edge-advance-llega-al-mercado-residencial-chileno-edificios-multifamily-lideran-la-tendencia-sustentable/ | C |
| Passivhaus en 8 zonas de Chile | Sustainability 13(3):1199 (PUC) | https://www.mdpi.com/2071-1050/13/3/1199 | C |
| Passivhaus con el subsidio del Estado | Applied Sciences 10(21):7390 | https://www.mdpi.com/2076-3417/10/21/7390 | C |
| Reacondicionamiento térmico en Dichato | Revista de la Construcción 12(2) | https://doi.org/10.4067/s0718-915x2013000200005 | C |
| Llamado EE y Acondicionamiento Térmico DS27 2025 | SERVIU Araucanía / MINVU | https://serviuaraucania.minvu.gob.cl/wp-content/uploads/2022/03/2025.08.20.-Presentacion-Capacitacion-Llamado-EE-2025.pdf | B |
| Actualización de la reglamentación térmica | MINVU DITEC | https://www.minvu.gob.cl/wp-content/uploads/2025/11/Actualizacion-RT_DITEC.pdf | B |
| Reglamentación térmica 2025: costos (IDIEM) | Hormigón al Día / ICH | https://hormigonaldia.ich.cl/reportaje-central/nueva-reglamentacion-termica-viviendas-chile/ | C |
| Índice de precios de acondicionamiento térmico, Informe N°3 | Ministerio de Energía | https://indicesdeprecios.energia.gob.cl/Informe%20Final%20ID%20584105-21-LE23%20-%20Acondicionamiento%20Termico.pdf | B |
| Costos de construcción con madera en Chile | CIM UC | https://madera.uc.cl/images/recursos/costos-construccion.pdf | C |
| La construcción de viviendas en madera en Chile (142 págs.) | Banco Mundial / CIM UC | https://documents1.worldbank.org/curated/en/224671607109191179/pdf/The-Construction-of-Timber-Houses-in-Chile-A-Pillar-of-Sustainable-Development-and-the-Agenda-for-Economic-Recovery.pdf | B |
| Análisis de costos 5 pisos madera, zona central | CIM UC / DECON UC / MINVU | https://www.disenamadera.cl/Documentos%20y%20Guias/Analisis%20costos%205%20pisos%20-%20Zona%20Central.pdf | B |
| Fabricación y montaje Torre Peñuelas | CIM UC-CORMA | https://madera.uc.cl/images/recursos/informe-de-fabricacion-y-montaje-torre-penuelas.pdf | B |
| Tesis CLT La Serena; Concepción; edificio de madera San Pedro de la Paz | UdeC, UNAB, UCSC | https://doi.org/10.29393/tmudec-64sf1cc64 · https://repositorio.unab.cl/items/e4cacf82-7823-4ba2-af8c-04c9591b8f5d · https://tesis.ucsc.cl/entities/publication/99800965-90a7-4da8-8294-166b7c5a7b3c | C |
| Guía Métodos Modernos de Construcción (cita IDIEM-PMG 2018) | CTeC / CChC | https://ctecinnovacion.cl/wp-content/uploads/2024/04/2024_-GUIA_MMC_CTEC_CCHC.pdf | B |
| Estudio de productividad 2020 (resumen) | CChC / Matrix Consulting | https://construye2025.cl/wp-content/uploads/2022/07/Resumen-Ejecutivo-Estudio-de-Productividad-Construccio%CC%81n-2020.pdf | B |
| Cuantificación económica de los residuos de un edificio en altura | Revista de la Construcción (2019) | http://www.scielo.cl/scielo.php?pid=S0718-07642019000200085&script=sci_arttext | C |
| Plan "Obra Limpia" (Viconsa) | Plataforma Industria Circular | https://plataforma-industria-circular.cl/caso/12337/ | C |
| EBCO, APL Valparaíso, Cantauco | Construye2025 | https://construye2025.cl/rcd/2020/09/21/construye-sustentable-el-proyecto-que-llevo-a-la-constructora-ebco-a-reducir-en-un-tercio-sus-residuos/ · https://construye2025.cl/2026/01/27/valparaiso-lidera-la-transformacion-hacia-la-construccion-circular-generacion-de-residuos-cae-casi-un-50/ | C |
| Costo del subterráneo (UF 650) | Publicación de LinkedIn de R. Cruzat | https://es.linkedin.com/posts/raimundocruzat_2-estacionamientos-m%C3%ADnimos-construir-un-activity-7498505186232074241-rtye | D |
| Reconversión de oficinas a viviendas | Diario Financiero; ARQ UC | https://www.df.cl/empresas/construccion/familia-delano-y-grupo-matte-alistan-reconversion-de-edificios-de · https://arquitectura.uc.cl/proyectos/noticias/8309-luis-eduardo-bresciani-habla-en-mega-sobre-conversion-de-oficinas-en-viviendas.html | C |

Las otras fuentes de apoyo están en `fuentes_secundarias` de cada registro del dataset.

---

## 4. Datos efectivamente disponibles

- **Dataset** `cl_green_building_cases.json/.csv`: 60 registros. Por categoría: 19 edificios y casas con certificación o estándar (Z12-001 a 019: CES 9, Minergie 2, EDGE 3, BCI Passivhaus+LEED 1, Passivhaus 4), 11 de reacondicionamiento, envolvente y norma térmica (020-030), 11 de madera y prefabricados (031-041), 6 de residuos y productividad (042-047), 3 de estacionamientos (048-050), 3 de reuso adaptativo (051-053) y 7 de estudios generales de sobrecosto y mercado (054-060). 38 son obras reales y 22 estudios, modelos o normas.
- **Con cifra de sobrecosto o ahorro porcentual de CAPEX:** 19 registros. **Con algún valor de costo (absoluto, por m² o UF):** 34. **Con dato ambiental medido:** 4 (BCI Vitacura, plazo de Peñuelas, IDIEM-PMG, benchmark CChC-Matrix); los demás ahorros son modelados o declarados (incluidas las reducciones de residuos de EBCO, Viconsa, Axis y APL Valparaíso, informadas por las propias empresas).
- **No hay datos abiertos estructurados** de costo de obra por proyecto certificado. Los montos salen de contratos hospitalarios (MINSAL), notas de prensa y papers. El **Plan de Inversiones en Salud de MINSAL** publica el valor de contrato y los m² de cada hospital en tablas HTML de formato estable (clase B), útil para extraer UF/m² de salud con un scraper.
- **Precios unitarios oficiales** de envolvente térmica: Índice de Precios del Ministerio de Energía (Informe N°3, 2025), sin API.

---

## 5. Pruebas de acceso

| Consulta o comando | Fecha | Resultado |
|---|---|---|
| `mcp_list_servers` | 05-12-2026 | Solo `linear` y `Playwright`: **el servidor Croma no existe** y Firecrawl tampoco. Se usó `web_search`, `webfetch` y `curl`. |
| `web_search` (CES sobrecosto, LEED Chile, EDGE, Passivhaus, madera, RCD, reuso, estacionamientos, DS27, CES hospitales, etc.; 30 consultas) | 05-12-2026 | Extractos largos de calidad; fuente de casi todos los datos. |
| `curl` + `pypdf` sobre 14 PDFs (Chile GBC 2025, CES libro, madera UC, Banco Mundial, CIM 5 pisos, MMC, LEED 2024, productividad, Peñuelas, Índice Energía, MINVU RT) | 05-12-2026 | OK, textos en `scratch/Z12/*.txt`. Una descarga de `old.cchc.cl` (manual de RCD) falló (archivo vacío). |
| `requests` a mdpi.com, scielo.cl y ebp.global | 05-12-2026 | **HTTP 403** (bloqueo antibot). Los datos de esos artículos salen de los extractos de `web_search`, no del texto completo. |
| `webfetch` a hormigonaldia.ich.cl, doi.org, eechile.cl, construye2025.cl, certificacionsustentable.cl | 05-12-2026 | OK. |
| Páginas 42-43 del reporte Chile GBC (casos La Serena/Coquimbo) | 05-12-2026 | Son imágenes sin texto: **no leídas** (sin OCR). |
| Informe IDIEM de costos de la nueva norma térmica | 05-12-2026 | Solo existe como video del seminario CChC; se usó la cita publicada por Hormigón al Día. |

---

## 6. Ejemplos reales (los más informativos)

1. **BCI Vitacura (2011; 225 m²).** Primer Passivhaus de Latinoamérica, también LEED Gold. Consumo real 2013: 115,67 kWh/m², 30% menos que el promedio de las sucursales del mismo banco en la RM. El dato medido más sólido del dataset, pero no informa sobrecosto.
2. **Sala Cuna y Clínica Psicológica UACh (2018).** Primeros CES de una universidad; sobrecosto de 7-8% frente a un edificio sin atributos, atribuido al proceso y a las estrategias. La sala cuna costó $682,7 M por 532 m² (≈$1,28 M/m²). El equipo decidió seguir certificando.
3. **Burgos 416 Net Zero (2025; 2.878 m²).** Minergie definitivo con 8,5% de sobrecosto declarado y 52,2 kWh/m²·año contra 276 en oficinas promedio de Chile. Es el único caso con sobrecosto y carbono total reportados juntos.
4. **Hospital de Curicó (109.152 m², contrato $205.709 M).** CES con energía -36%, agua -72% y 79% de residuos valorizados, aun cuando el diseño integrado entró a mitad de proceso (la versión CES Hospitales nació durante la obra). No se puede aislar el costo de CES del precio del contrato.
5. **Casa Troni-Brien (2015).** Primer Passivhaus de montaña, +40% frente a una casa tradicional, en un contexto sin proveedores. Es la cota alta de sobrecosto para un pionero, no un valor actual.
6. **Dichato (reacondicionamiento de vivienda social, ≈51 m²).** Cuatro escenarios de envolvente de 104 a 154 UF (≈2,0-3,0 UF/m², cálculo propio con la superficie inferida) reducen la demanda de calefacción 64% (de 47,7 a 17,2 kWh/m²·año). El caso implementado costó US$2.920, 7,4% bajo el presupuesto. El ahorro por combustible no recupera la inversión en el horizonte del estudio.
7. **Viconsa "Obra Limpia" (2019).** Residuos de 0,26 a 0,18 m³/m²; ahorro por retiros evitados ($29,6 M) más venta de residuos ($17,0 M) menos costo de gestión ($43,4 M) = +$3,2 M (≈neutro); accidentes -30%.
8. **Estudio de costos de madera (CIM UC-MINVU, 2019-2020).** La madera es más barata en 1-2 pisos (-6% vs albañilería) y en 3-4 pisos industrializada en la zona centro (-15%), pero 6-8% más cara en 5-6 pisos. El departamento de madera de 5 pisos para vulnerables cabe en el DS19 (desde ≈1.100 UF).
9. **Torre Peñuelas (2018).** Seis pisos de madera montados en 7 días hábiles (9 corridos), 88 días hábiles en total. El costo no se publicó.

---

## 7. Cobertura

- **Geográfica:** fuerte en Región Metropolitana (certificados, EDGE, Burgos), Los Ríos/Los Lagos (CES, Passivhaus), Biobío (reacondicionamiento y tesis de madera) y Valparaíso (residuos). Débil en el norte grande y Magallanes (solo Alto Hospicio y un modelo de Punta Arenas).
- **Tipologías:** vivienda (privada y social), oficina, educación (sala cuna, liceo, universidad), salud (3 hospitales). Falta evidencia chilena de comercio y bodegas.
- **Temporal:** casos 2010-2026, la mayoría 2018-2025. La estadística de LEED en Chile (2012) y el 7-8% de CES (2018) son antiguos; los costos de 2019 en UF de ese año.

---

## 8. Limitaciones

- **Sobrecosto casi siempre declarado o modelado.** No encontré un solo presupuesto auditado "con y sin" la medida para un edificio chileno certificado. Los porcentajes 7-8%, 8,5% y 40% son de los propios equipos.
- **Ahorros de diseño ≠ consumo real.** Salvo BCI y Osorno, todos los ahorros de CES y EDGE son simulados contra una referencia que cada sistema define.
- **Contratos con certificación incorporada:** hospitales y escuelas no revelan el sobrecosto de la certificación (Quillota la exigió en las bases; Teillier y Curicó la incorporaron durante el proyecto).
- **Texto completo no leído** de los artículos de MDPI y SciELO (403), del estudio IDIEM y de las páginas imagen del reporte de Chile GBC.
- **UF y monedas:** no convertí montos históricos. UF de referencia del repo (41.474,35 CLP, 05-12-2026) no verificada por mí; los CLP/m² son cálculos propios con valores nominales de años distintos.
- **Interpretación del reporte CES:** "68%" y "46%" de reducción promedio siguen el orden del texto extraído y deben contrastarse visualmente.
- **Sin verificar:** si el Decreto 68 (OGUC, oct-2026) incluyó la rebaja de 50% de estacionamientos; adjudicación y costo final del Edificio Icónico de Rancagua; costo del subterráneo (una sola fuente, un profesional en LinkedIn).
- Una cifra de la fuente (Casa Palfehue) viene con 3 superficies distintas (120, 245 y 280 m²).
- El estudio de Sevilla 2015 sobre el costo real de Dichato se citó solo desde su resumen.

---

## 9. Oportunidades de innovación

1. **Matriz de palancas por CAPEX** con evidencia chilena: ordenar las propuestas de NETEO de menor a mayor costo (residuos, estacionamientos, diseño pasivo, madera de baja altura, industrialización, envolvente, electrificación). Ningún competidor revisado ofrece esa tabla con datos locales.
2. **Calculadora de intercambio:** cada UF ahorrada en una partida (cabida subterránea, merma de acero, escombro) se asigna a una mejora con costo unitario chileno (ventana, aislación de muro o techo). Datos de unidad: Índice de Precios del Ministerio de Energía, subsidio DS27, IDIEM por UF/m².
3. **Línea base chilena de RCD:** 0,27 m³/m² (nacional), 0,26 (EBCO y Viconsa), 0,08 (Axis) permiten un indicador de residuos de obra por proyecto.
4. **Scraper de hospitales MINSAL:** valor de contrato, m² y año para generar un benchmark UF/m² de salud.
5. **Verificación pública de sobrecosto:** pedir a los asesores CES y consultoras EDGE los presupuestos "con y sin"; un MVP que capture ese par sería un dato inédito.

---

## 10. Recomendaciones para el MVP (cómo encaja en "Zero Extra Budget")

**Regla de contabilidad:** una propuesta cuenta como "sin presupuesto extra" solo si su costo inicial es ≤ 0 respecto de la versión original, o si queda compensada por una reducción de CAPEX **de la misma obra**. Los ahorros de energía, agua o calefacción se muestran como beneficio aparte.

| Prioridad | Palanca | Efecto CAPEX (evidencia chilena) | Cómo se usa en ZEB |
|---|---|---|---|
| 1 | Reducir cabidas de estacionamiento y niveles de subterráneo (donde la norma lo permita) | -UF 650 por cabida (declarado) | Fuente principal de ahorro para financiar otras medidas; verificar con presupuesto del usuario |
| 2 | Plan de gestión de RCD y control de mermas | neutro; hasta 1,19% del presupuesto en juego | Ahorro seguro y de bajo riesgo; reporta carbono y residuos |
| 3 | Orientación, protección solar, forma, ventilación prevista desde el diseño | 0-1,4% si se hace temprano; 5-8% si se hace tarde | Aplicar en la generación del rediseño, no como parche final |
| 4 | Madera industrializada en 1-4 pisos (zona centro) | -6% a -15% | Sugerir cuando el proyecto lo admite; no sugerir CLT para ahorrar plata |
| 5 | Prefabricación e industrialización | 86-113% del costo tradicional | Sugerir con alerta de riesgo y cadena de proveedores |
| 6 | Aislación de techo antes que de muros y ventanas | techo es lo más costo-efectivo (Ministerio de Energía) | Orden de prioridad si hay presupuesto liberado |
| 7 | Ventanas, envolvente sobre la norma, bombas de calor ACS, FV | aumenta (hasta ≈3 UF/m² en ventanas) | Solo con ahorro compensado de las palancas 1-3; mostrar el costo exacto |
| 8 | Passivhaus, net zero, CLT, madera de 5-6 pisos | +8% a +77% | Fuera de ZEB; ofrecer como "paquete premium" separado |

Mensajes honestos para el jurado: "reducción moderada del impacto sin costo extra" es defendible con estos datos; "impacto mínimo sin costo extra" no lo es.

---

## 11. Preguntas pendientes

1. ¿Cuál es el costo real por cabida subterránea en presupuestos recientes (CChC, constructoras)? Es el supuesto más sensible del intercambio.
2. ¿Qué sobrecosto tuvo la certificación CES en hospitales y escuelas? Hay que pedir a la DA-MOP los precios "con y sin" CES de las bases.
3. ¿Se construyó el Edificio Icónico de Rancagua y a qué costo? Es el caso de madera de mediana altura con DS19 que falta.
4. ¿Cómo se comportan los costos de la nueva norma térmica por zona y tipología (IDIEM completo)?
5. ¿Qué consumo real tienen los edificios CES y EDGE (medidores)? Gestiona Energía/Estado Verde podría tener datos de edificios públicos.
6. ¿La rebaja de 50% de estacionamientos está en el Decreto 68?
7. ¿Existe un comparativo medido de costo para la reconversión de oficinas a vivienda?

---

## 12. Qué confirma, corrige o refuta del repo

| Elemento del repo (`Infra-2026/estratos`) | Resultado | Evidencia |
|---|---|---|
| `edificio_madera_masiva`: "prima de madera 0-15% según la literatura" (costo 35-55 UF/m², estimado) | **Corrige** | La prima chilena depende de la altura y de la industrialización: -6% a -15% hasta 4 pisos, +6% a +8% en 5-6 pisos (industrializada), +15% a +22% semi-industrializada, y para CLT +11% a +77% en obra gruesa. El costo neto de referencia para madera social de 5 pisos es 14,8 UF/m² (17,6 con IVA, UF de 2019), muy por debajo de 35-55 UF/m²; ese rango no se pudo verificar. |
| `edificio_reuso_adaptativo`: 15-30 UF/m², "pendiente fuente CChC" | **Confirma el orden de magnitud, sin cerrar** | Un académico (ARQ UC, 2023) cita ≈25 UF/m² de remodelación; sin presupuesto de obra. Los promotores hablan de precio de venta UF 100/m², que no es costo. |
| `edificio_hormigon_bajo_carbono`: sobrecosto "marginal o nulo", estimado | **No verificado** | No hallé costo chileno de hormigón con adiciones; Z01 debe cubrirlo. |
| DISENO.md: "mantiene la superficie vendible, cuesta poco más, se paga sola en la parte solar" | **Refuta como argumento de ZEB** | Los ahorros operacionales no cuentan para el presupuesto inicial (briefing). Además, "cuesta poco más" no es válido: el sobrecosto crece con la ambición (hasta 37-40% en Passivhaus). |
| `techo_solar_fv` (Casa Solar, MinEnergía) | No evaluado | Fuera de mi alcance; EDGE/Greystar muestra que electrificar sube el CAPEX. |
| `ei_m2_clt_cl` (CLT -42% de carbono, Felmer 2022) | No contrastado | Una tesis UCSC da -168 vs 9.401 tCO₂e (con carbono biogénico), no comparable con A1-A3. |
| `_casos_chile_y_costos.md` | **Complementa** | Cubre parques y espacio público; no incluye edificación. Mis 60 casos no se solapan con los suyos. |
| Estacionamientos/subterráneos | **Completa** | El repo no tenía el costo por cabida; aporta UF 650 (baja confianza) y la barrera regulatoria. |

---

## Notas para otros agentes

- **Z02 (presupuesto y value engineering):** palancas con CAPEX ≤ 0 y su evidencia: estacionamientos (UF 650/cabida), madera 1-4 pisos, industrialización (86-113%), RCD (1,19% del presupuesto de un edificio en altura). Datos en `cl_green_building_cases.json` (`efecto_capex`).
- **Z03 (carbono y ACV):** Burgos 416 (ACV a 60 años, EN 15978, carbono total ≈550-600 tCO₂e) y tesis UCSC (carbono madera vs hormigón) son los únicos casos chilenos con ACV de edificio; no conviene mezclarlos con el biogénico.
- **Z06 (diseño pasivo y eficiencia):** el techo es la solución térmica más costo-efectiva y las ventanas la más cara (Ministerio de Energía; IDIEM); el consumo medido de BCI Vitacura (-30%) sirve para calibrar expectativas.
- **Z08 (normativa e incentivos):** nueva reglamentación térmica vigente desde 28-nov-2025 (permisos), CEV obligatoria desde 6-oct-2025, subsidios DS27 2025 (base 151-251 UF), Decreto 68 OGUC (2-oct-2026) por verificar en el texto la rebaja de estacionamientos, y la exigencia CES en proyectos Mineduc/MOP.
- **Z09 (datos y APIs):** el Plan de Inversiones en Salud de MINSAL expone valor de contrato y m² por hospital en HTML estable; CES publica fichas de los certificados.
- **Z10 (optimización BIM/presupuesto):** línea base chilena de residuos 0,27 m³/m² (0,08 el mejor caso) y BIM en integración temprana (Cantauco).
- **Z11 (competidores):** ningún competidor revisado publica sobrecosto con datos chilenos; es un diferenciador.
