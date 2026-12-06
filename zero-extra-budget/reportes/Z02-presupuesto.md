# Z02 — Optimización presupuestaria y value engineering

Agente Z02 · consulta del 2026-12-05 · UF 41.474,35 (2026-12-05) y dólar 1.026,10 CLP (2026-12-04), ambos releídos hoy en mindicador.cl.

Datasets: `data/cost_savings_levers.json` (+ `.csv`, 19 palancas), `data/cost_structure_reference.json` (98 registros). Auxiliares y descargas: `scratch/Z02/`.

## 1. Resumen ejecutivo

- **"Mismo presupuesto, menor huella" es viable, pero con ahorros modestos por palanca.** Los ahorros chilenos medidos o publicados se mueven entre 0,5 % y 5 % del costo directo por palanca. La única palanca grande es **no construir parte del subterráneo**: un cupo cuesta 490-650 UF y varias cifras convergen en eso (20 UF/m² de la CChC, 650 UF de un actor del sector, 490 UF en 2011). Rebajar a la mitad los cupos de un edificio con el promedio de mercado (0,5 cupos por departamento) ahorra **5,7-7,6 % del costo directo** y evita **4,5-6,8 tCO2e por cupo** (estimado).
- **Sin tocar estacionamientos, un paquete razonable ahorra del orden de 2-5 % del costo directo** (suma simple de L01, L10, L11 y un mes menos de plazo; solapes sin descontar). Con la mitad de los cupos, 8-12 %. Estas cifras son estimaciones mías, no mediciones.
- **El único dato chileno de ahorro total con metodología explícita es el de CDT/CChC:** modelar 6 partidas (22,6 % del presupuesto) en edificios en altura bajó el costo 4,1 % y el plazo 24 días; en vivienda en extensión, 5,1 % y 11 días.
- **Doble dividendo real:** optimización estructural (-403 m³ de hormigón y -71 t de acero en 13.667 m²: **2.843 UF ahorradas y 149-183 tCO2e evitadas**, es decir de -19 a -15 UF por tCO2e: el carbono se abate con ahorro), estacionamientos, desperdicio y modulación. **Hormigón de bajo carbono** (−30 % a −44 % de CO2e/m³) es carbono sin ahorro de dinero y su precio no es público.
- **Dos presupuestos reales analizados por partida:** licitación 2295-16-LP25 (Bomberos de Talca, costo directo $130,98 M, GG 22,8 %, utilidad 11,5 %) y los dos presupuestos de edificios de 5 pisos del Centro UC de Innovación en Madera con MINVU (GG 7,3-10,1 %). La suma por partida del itemizado de Talca cuadra con el costo directo declarado con $1 de diferencia.
- **Estructura de costos de mercado RM (77 proyectos, 2019-2022):** costo total 66,9 UF/m² sin utilidad; construcción directa (materiales + mano de obra + subcontratos) 38,8 UF/m², 58 %; terreno 18 % de la suma costo + utilidad; materiales 33,2 %; utilidad 10,4 %. El ICE Altura 2023 de la CChC reparte la edificación en preparaciones 7,6 %, obra gruesa 45,4 % y terminaciones 47,0 %.
- **Hay que decirle al software que el precio no es único:** el P.U. oficial de SERVIU ya trae 40 % de GG y utilidad y 19 % de IVA (factor 1,666 sobre el costo unitario; verificado en el PDF), el cuadro del DS 49 incluye GG + utilidad + IVA por ítem, y el itemizado de una licitación puede dejar partidas "incluidas en gastos generales".
- **Riesgo normativo de la palanca principal:** la rebaja de hasta la mitad de los cupos (DS 68, Diario Oficial 02-10-2026) está bajo requerimiento ante el Tribunal Constitucional; al 23-11-2026 no había sentencia (plazo hasta el 11-12, extensible al 26-12). No lo pude verificar después.

## 2. Hallazgos principales (cuantificados)

### 2.1 Estructura de costos

| Base | Partida | Valor | Fuente |
|---|---|---|---|
| ICE Altura CChC 2023, % de la edificación | Preparaciones / obra gruesa / terminaciones | 7,6 / 45,4 / 47,0 % (2013: 7,8 / 43,7 / 48,5) | CChC vía SEREMI Desarrollo Social RM (2024) |
| ICE Altura 2023, por componente | Materiales / salarios / subcontratos / misceláneos | 29,9 / 15,4 / 48,7 / 6,0 % (2013: 26,0 / 15,9 / 52,0 / 6,1) | Ídem |
| Proyecto inmobiliario RM 2019-22, % de costo + utilidad | Materiales / terreno / mano de obra / gerenciamiento / otros / IVA+CEEC / subcontratos / utilidad | 33,2 / 18,0 / 16,1 / 7,3 / 7,9 / 4,4 / 2,6 / 10,4 % | CPP UC, ADI y TOCTOC (2024), 77 proyectos |
| Mismo estudio, UF/m² 2019-22 | Materiales / terreno / mano de obra / utilidad | 24,8 / 13,5 / 12,1 / 7,8 | Ídem |
| MINVU tasaciones, calidad corriente | Obra gruesa / terminaciones / instalaciones | 51,5 / 35,4 / 13,1 % (regular 55,1 / 30,3 / 14,6) | MINVU, Manual de Tasaciones, Tabla 10 |
| Edificio mediano Chile (apunte U. de Chile) | OG / instalaciones / ascensores / terminaciones | 36 / 16 / 4 / 44 % (EE. UU. altos: 35 / 30 / 10 / 25) | Apunte CI52A, confianza baja |
| Edificio 5 pisos madera, 2019 | Obra gruesa / instalaciones | 75,5 % y 20,9 % (vulnerable); 83,2 % y 14,0 % (emergente) | CIM/DECON UC/MINVU |
| Obra de Talca 2025 (113 m²) | OG / terminaciones / instalaciones / exteriores | 45,8 / 25,9 / 16,6 / 10,9 % | Licitación 2295-16-LP25 |

Puntos que importan para el software:
- **Obra gruesa y terminaciones son casi 50/50 en edificación en altura** (ICE Altura); en vivienda de subsidio la obra gruesa pesa 51-64 % (MINVU). Las fronteras entre partidas cambian de fuente en fuente (en Talca, la cubierta y los tabiques de madera están en obra gruesa). No se puede mezclar porcentajes de dos fuentes sin remapear partidas.
- **Subcontratos son 48,7 % del ICE Altura:** gran parte del costo de obra gruesa y terminaciones llega al mandante como precio de subcontrato, no como materiales y mano de obra visibles.
- **Los materiales subieron de 24,9 % a 33,2 % del costo** de los proyectos RM entre 2012-15 y 2019-22 (15,7 a 24,8 UF/m²) y el hormigón premezclado subió 73,5 % entre dic-2020 y dic-2023 (IPMIC). La utilidad ex ante cayó de 11,0 a 7,8 UF/m².
- **Gastos generales y utilidad** en los casos reales: 22,8 % y 11,5 % (obra regional pequeña, Talca), 7,3-10,1 % y 10 % (edificios de 5 pisos, 4 obras simultáneas), 8-16 % y 10-23 % (tres ofertas de una remodelación, Club Providencia). No hay un valor típico: **el software debe leerlos del presupuesto**, no asumirlos.
- **Vacío de datos:** no encontré un desglose chileno por partida para **oficinas**; para vivienda en extensión solo hay blogs comerciales (obra gruesa de 25 % a 45 %, rangos incompatibles) y la tabla oficial del MINVU.

### 2.2 Palancas de ahorro (resumen; detalle en el dataset)

| ID | Palanca | Ahorro % del costo directo | Carbono | Confianza |
|---|---|---|---|---|
| L12 | Rebajar cupos de subterráneo hasta 50 % (DS 68) | **5,7-7,6 %** (490-650 UF por cupo) | -4,5 a -6,8 tCO2e por cupo (estimado) | media |
| L08 | Integración temprana con modelación de 6-8 partidas (CDT/CChC) | **4,1-5,1 %** y -11 a -24 días | desconocido | media |
| L14 | Un mes menos de plazo | 1,1-1,8 % por mes (295-301,5 UF/mes de GG por edificio de 5 pisos) | ~0 | media |
| L01 | Optimización estructural en anteproyecto | 0,5-1,7 % (1,1-3,8 % de la obra gruesa); 0,19-0,21 UF/m² | **-11 a -19 kgCO2e/m²** | media |
| L02 | Losa de fundación vs zapata + radier (5 pisos) | 0,5-1,7 % (750 UF por torre de 3.500 m²; -15 días) | desconocido | media |
| L06 | Prelosas, moldaje monolítico, mallas, baños prefabricados | 1,4 % (obra gruesa -3 %); -11 % de plazo; -8 % de escombros | residuos | media |
| L13 | Compactar layout del subterráneo (supuesto -10 % m²/cupo) | 1,1-1,5 % | -0,45 a -0,68 tCO2e por cupo | baja (supuesto) |
| L03 | Acero de alta resistencia (hasta -24 % cuantía) | 0,2-1,2 % | condicional: puede subir si el acero viene de ruta integrada | baja |
| L11 | Gestión de RCD | 0,1-0,64 % | menor transporte y disposición | media |
| L10 | Acero cortado y doblado en fábrica (pérdida 8 % a 2 %) | 0,13-0,63 % | -0,3 a -1,5 kgCO2e/m² | media |
| L04 | Grado de hormigón G30 a G25 | 0,1-0,3 % (HN30 cuesta solo 2,0 % más que HN25) | menos cemento, sin DAP por grado | baja |
| L09 | Modulación a placa estándar y tabiques en taller | -17,7 % de compra de placas (pérdida 24 % a 2 %); -54 % de residuos | reduce | media |
| L05 | Hormigón de bajo carbono (HormiEco, DAP 179 kgCO2e/m³) | 0 (costo neutro por confirmar; no hay precio público) | **-52 a -76 kgCO2e/m²** (estimado) | media carbono, baja costo |
| L15 | Benchmark y licitación competitiva | hasta 38 % de dispersión entre empresas (no es ahorro) | neutro | baja |
| L16-L18 | Fachada, terminaciones, escala de GG | sin cifra medida; sensibilidad: 1 % de terminaciones = 0,47 % del costo | probable | baja |
| L19 | Referencia Perú: ingeniería de valor | 1,3-3,4 % por partida | n/d | media |

Cuatro cuentas que el motor puede hacer:
1. **Subterráneo:** costo por nivel = m² del nivel x 20 UF/m² (CChC, subterráneos complejos); un nivel de 1.500 m² aloja unos 46 cupos y cuesta ≈ 30.000 UF. El cupo cuesta 650 UF y se vende por 350 UF (mediana de 1.049 edificios, escrituras al SII), de modo que **300 UF por cupo las paga el precio de los departamentos**.
2. **Carbono de un cupo subterráneo:** 137-210 kgCO2e/m² x 32,5 m² = 4,5-6,8 tCO2e, con el supuesto de 0,40-0,55 m³ de hormigón y 80 kg de acero por m² (estimado; sin excavación ni entibación). Un estudio de Eslovenia (2025) halló que el subterráneo puede llegar a 52 % del carbono inicial de un edificio.
3. **Costo de abatimiento:** Canelo -19,0 a -15,5 UF/tCO2e; Punta Brava -10,4 a -10,0 UF/tCO2e. Valores negativos: la reducción de carbono paga.
4. **Qué compra el ahorro:** un edificio de 100 departamentos de 55 m² y 38,8 UF/m² de costo directo (≈ 213.000 UF) que ahorra 2 % libera ≈ 4.300 UF. Con los costos de techo verde extensivo del repo (2,7-5,3 UF/m², **conversión de EE. UU. sin fuente chilena**), eso son 800-1.600 m² de techo verde. Es un orden de magnitud, no una cotización.

### 2.3 Qué es doble dividendo y qué no

- **Sí:** L01, L10, L11, L12, L13 y L09 (ahorran dinero y bajan carbono con cifra o mecanismo directo).
- **Solo carbono, CAPEX neutro por confirmar:** L05, L04 (el ahorro es de apenas 0,03 UF/m²).
- **Solo dinero:** L14, L15, L18.
- **Condicional:** L03 (depende del origen del acero).
- **Sin dato de carbono:** L02, L07, L08 (no afirmar doble dividendo).

## 3. Fuentes verificadas

Clasificación: A oficial estructurado directo · B oficial que requiere extracción · C abierto no oficial o colaborativo · D estimado/inferido · E inaccesible o incompleto. Todas consultadas el 2026-12-05.

| Fuente | Organismo | URL exacta | Clase |
|---|---|---|---|
| Costos de la construcción 2013-2023 (ICE Altura, IPMIC) | SEREMI Desarrollo Social RM, con datos CChC e INE | https://nubeinversiones.cl/webnube/wp-content/uploads/2024/09/DOCUMENTO-COSTOS-DE-LA-CONSTRUCCION.pdf | B |
| Segundo Informe ADI: descomposición de precios | CPP UC, ADI, TOCTOC | https://politicaspublicas.uc.cl/content/uploads/2024/09/2024-09-04-Segundo-Informe-ADI.pdf | C |
| Manual de Tasaciones para el Subsidio Habitacional, Cuerpo 1 | MINVU | https://proveedorestecnicos.minvu.gob.cl/wp-content/uploads/2022/04/CUERPO_N__1.pdf | B |
| Res. Ex. 3803/2025, listado de precios unitarios | SERVIU Valparaíso | https://serviuvalparaiso.minvu.gob.cl/wp-content/uploads/2025/04/RES.-EX.-N%C2%B0-3803-DE-FECHA-17-04-2025-LISTADO-OBRAS-NUEVAS.pdf | B |
| Anexo 9 Presupuesto Detallado, licitación 2295-16-LP25 (copia Scribd) | Municipalidad de Talca / GORE Maule | https://es.scribd.com/document/897796403/b1-comprimido-Anexos-N-9-Presupuesto-Detallado-General | B (copia no oficial) |
| Análisis de costos de 5 pisos en madera | CIM UC, DECON UC, MINVU | https://www.disenamadera.cl/Documentos%20y%20Guias/Analisis%20costos%205%20pisos%20-%20Zona%20Central.pdf | C |
| Bases concurso DS 49 Altos La Chimba II (formato de cuadro de financiamiento A-H) | SERVIU Antofagasta | https://www.minvu.gob.cl/wp-content/uploads/2023/03/Bases-T-y-ADm-Chimba-etapa-2-REV-14.03.2023-FINAL.pdf | B |
| Itemizado Técnico de Construcción DS 49 y DS 27 (requisitos de presupuesto) | MINVU | https://www.minvu.gob.cl/wp-content/uploads/2019/05/Res_7713-16062017_Itemizado-Tecnico.pdf | B (leído por extracto) |
| OptimiZa, casos Canelo y Punta Brava | INGAZ Ingeniería Estructural | https://ingaz.cl/ | C |
| Integración temprana, caso Baumax | Construye2025 / CCI | https://construye2025.cl/2024/08/29/boetsch-y-spoerer-ingenieros-revelador-caso-de-integracion-temprana-en-proyecto-habitacional-con-sistema-baumax/ | C |
| Evaluación Baumax (PPT Spoerer) | CCI | https://construccionindustrializada.cl/download/caso-de-exito-2-implementacion-baumax-en-5-edificios-empresa-boetsch/ | C |
| Echeverría Izquierdo, industrialización | CCI | https://construccionindustrializada.cl/2020/03/31/echeverria-izquierdo-colaboracion-para-la-industrializacion-e-innovacion/ | C |
| Coordinación de especialidades (CDT) y Volcán | CCI | https://construccionindustrializada.cl/2021/06/25/el-impacto-de-la-coordinacion-de-especialidades-y-la-integracion-temprana-en-la-construccion/ | C |
| Guía de Integración Temprana, edificio Mind | CCI | https://construccionindustrializada.cl/2024/06/19/cci-presento-la-guia-practica-de-integracion-temprana-en-construccion-industrializada/ | C |
| Cuantificación económica de RCD en altura | Bravo, Valderrama, Ossio (UC) | http://www.scielo.cl/scielo.php?pid=S0718-07642019000200085&script=sci_arttext | C |
| Manual de Reducción de RCD (casos Euro) | Construye2025 | https://construye2025.cl/2024/12/08/lanzan-manual-de-reduccion-de-residuos-de-construccion-y-demolicion/ | C |
| Manual de Gestión de RCD (0,26 m³/m²) | Concepción Construye, con Matrix/CChC | https://www.conceconstruye.cl/pdf/manual_gestion_residuos.pdf | C |
| DAP barras de refuerzo S-P-06700 | Aceros AZA / EPD International | https://www.aza.cl/2024/wp-content/uploads/2023/01/DAP-Barras-de-Refuerzo-S-P-06700.pdf | C (verificada por tercero) |
| HormiEco | Polpaico | https://www.polpaico.cl/hormigones/hormieco/ | C |
| Aceros de alta resistencia | AICE (texto de Siderúrgica Huachipato) | https://aice.cl/web/aceros-de-alta-resistencia-y-su-influencia-en-la-reduccion-de-cuantias-y-costos/ | C |
| Parámetros de anteproyecto (kg acero por m²) | Polpaico, Anexo 5 | http://www.polpaicoconexion.cl/manual/pdf/anexo_05.pdf | C |
| Precio hormigón Gran Santiago | premezclado.com (Global GTC, ONDAC) | https://premezclado.com/guias/cuanto-cuesta-el-hormigon-en-santiago | C |
| CChC a la Comisión de Vivienda (20 UF/m² subterráneo) | CChC | https://www.camara.cl/verDoc.aspx?prmID=378532&prmTipo=DOCUMENTO_COMISION | C |
| Estacionamiento: 650 UF de costo, 350 UF de venta | R. Cruzat (LinkedIn) y valortotal.cl (SII) | https://valortotal.cl/articulos/estacionamiento-bodega-departamento-nuevo | C/D |
| DS 68/2026, art. 2.4.1 OGUC | MINVU, vía NormaCode (no se leyó el Diario Oficial) | https://normacode.cl/blog/oguc-decreto-68-2026-que-cambia/ | C |
| Requerimiento ante el TC | Emol, DF | https://www.emol.com/noticias/Economia/2026/11/23/1217879/batalla-oguc-descargos-tribunal-constitucional.html | C |
| Upfront carbon, parking en edificios de Eslovenia | IOP Conf. Ser. Earth Environ. Sci. | https://doi.org/10.1088/1755-1315/1554/1/012136 | C |
| Ingeniería de valor, Lima | USIL | https://repositorio.usil.edu.pe/handle/usil/10052 | C |
| Benchmark de 37 proyectos | PMG | https://www.pmgchile.com/primer-benchmark-colaborativo-de-costos-habitacionales-evidencia-brechas-y-ruta-de-mejora-para-el-sector-construccion/ | C |
| Tabla de costos unitarios MINVU 4T-2026 | MINVU Ord. 558 vía Modulor | https://modulor.cl/herramientas/presupuesto-dom/ | C (oficio no verificado) |
| Mercado Público, actas de adjudicación con itemizado | Mercado Público | https://www.mercadopublico.cl/Procurement/Modules/RFB/StepsProcessAward/PreviewAwardAct.aspx | E (403) |
| Presupuesto de San Rosendo (Scribd) | Municipalidad de San Rosendo | https://es.scribd.com/document/632570631/ | E (410) |

## 4. Datos efectivamente disponibles

- **ICE Altura CChC:** ponderaciones 2013 y 2023 y series 2013-2023 por etapa y componente (en el PDF de la SEREMI). El repo tenía el ICE vacío; la serie de índice 2013-2023 está en `scratch/Z02/raw/nube_costos.txt`.
- **Estructura RM de 77 proyectos:** UF/m² y porcentajes por componente en tres periodos (en `cost_structure_reference.json`).
- **Dos itemizados completos con cantidades y precios unitarios:** Talca (CLP, 2025) y CIM/MINVU (UF, 2019). El de Talca se puede reprocesar partida por partida (`scratch/Z02/parse_talca.py`).
- **Precios de referencia con fecha:** hormigón HN20-HN30 (ago-sep 2026), ONDAC G25 $147.502/m³ (1-jul-2026), enfierradura instalada $1.690/kg (Talca 2025), tabla MINVU, muro cortina CYPE.
- **Factores de carbono chilenos:** hormigón 320 kgCO2e/m³ (línea base) y 179 (HormiEco con DAP); barras de acero 287 kgCO2e/t (AZA 2022, -63 % frente a la EPD de 2017 de 767).
- **No disponible:** costo por partida de oficinas; costo de excavación y entibación por separado; precio de hormigón bajo en carbono; adjuntos (itemizados) de Mercado Público.

## 5. Pruebas de acceso

| Consulta | Resultado |
|---|---|
| `mcp_list_servers` | Solo `linear` y `Playwright`: **Croma no está configurado**; se usó `web_search`, `webfetch` y `curl` |
| `curl` ICE Altura (nubeinversiones.cl), 237 KB | 200; `pypdf` extrajo 7 páginas |
| `curl` CIM 5 pisos madera, 1,1 MB | 200; 14 páginas, tablas 1-6 legibles |
| `curl` y `webfetch` a un acta de Mercado Público (`PreviewAwardAct.aspx`) | **403 Forbidden** en ambos |
| `webfetch` Anexo 9 de Talca en Scribd | OK, 844 líneas; suma de partidas = costo directo con $1 de diferencia |
| `webfetch` presupuesto de San Rosendo en Scribd | **410**; solo extracto parcial del buscador, descartado |
| `curl` jyhingenieros.com 'Presupuesto detallado de obra completa' | 406 sin User-Agent; 200 con User-Agent (168 KB), pero el texto sale con codificación ilegible; descartado |
| `curl` informe ADI/CPP UC, 2,8 MB | 200; 82 páginas |
| `curl` Res. Ex. 3803/2025 SERVIU Valparaíso, 1,36 MB | 200; confirma "40 % de GG y utilidades", "19 % de IVA", factor 1,666 |
| `curl` bases Chimba II, 5 MB | 200; 124 páginas; el cuadro de financiamiento A-H viene con ceros (plantilla) |
| `curl` PPT Baumax de CCI, 4,3 MB | 200; 17 páginas; KPI 59,5 vs 69,3 m²/día |
| `curl` EPD AZA, 2 MB | 200; GWP-total A1-A3 287 kgCO2e/t |
| `curl` Manual de Tasaciones, Cuerpo 1 | 200; 38 páginas; Tabla 10 de incidencias |
| `curl https://mindicador.cl/api` | UF 41.474,35 (05-12-2026), dólar 1.026,1 (04-12-2026) |
| `webfetch` informe de evaluación Club Providencia | PDF binario no extraído; los montos salen del extracto del buscador |
| `webfetch` Manual de Tasaciones (proveedores-tecnicos) | devolvió PDF binario; se usó el `curl` del Cuerpo 1 |

## 6. Ejemplos reales

### 6.1 Licitación pública 2295-16-LP25, Novena Compañía de Bomberos de Talca (113,33 m²; FRIL, GORE Maule; Municipalidad de Talca)

| Capítulo | CLP | % del costo directo |
|---|---:|---:|
| 1 Obras preliminares (demoliciones y despeje) | 500.000 | 0,4 |
| 2 Obra gruesa | 59.937.344 | 45,8 |
| 3 Terminaciones | 33.914.541 | 25,9 |
| 4 Instalaciones | 21.684.075 | 16,6 |
| 5 Obras exteriores | 14.291.608 | 10,9 |
| 6 Recepción de la obra | 650.000 | 0,5 |
| **Costo directo** | **130.977.569** | 100 |
| Gastos generales 22,8 % | 29.823.145 | |
| Utilidades 11,5 % (el monto es $15.000.000 = 11,45 %) | 15.000.000 | |
| **Costo neto** | **175.800.714** | |
| IVA 19 % | 33.402.136 | |
| **Total obra civil** | **209.202.850** | |

Por m²: costo directo $1.155.718, total $1.845.962. Un bloque aparte de equipos (costo directo $9.428.530 + IVA) no está en el total civil. En el itemizado figuran como "incluido en gastos generales": instalaciones provisorias, oficinas de obra, letrero, ensayos y limpieza; el permiso municipal y el aporte al espacio público van como "valor proforma". Eso significa que **cada licitación reparte distinto lo que va en costo directo y en GG**, y el software debe tratar costo directo + GG como un solo bloque al comparar obras.

Lectura para value engineering: la partida individual más pesada es la **instalación eléctrica ($13,2 M, 10,1 % del costo directo)**, seguida de vigas y cadeneteo de techumbre ($11,5 M) y estructura de tabiques ($8,3 M); los exteriores pesan 10,9 %, una proporción que en un edificio en altura no existe.

### 6.2 Edificios de 5 pisos en madera panelizada, 4 torres simultáneas (CIM UC, DECON UC, MINVU, 2019, zona central)

| | Vulnerable (1.332 m²) | Emergente (2.183 m²) |
|---|---:|---:|
| Costo directo | 16.396 UF (12,3 UF/m²) | 27.516 UF (12,6 UF/m²) |
| Obras previas / obra gruesa / terminaciones / instalaciones | 1,5 / 75,5 / 2,0 / 20,9 % | 0,9 / 83,2 / 1,9 / 14,0 % |
| Gastos generales | 1.658 UF (10,11 %), 301,5 UF/mes | 2.006 UF (7,29 %), 295 UF/mes |
| Utilidad 10 % | 1.640 UF | 2.752 UF |
| Costo neto | 19.694 UF (14,8 UF/m²) | 32.274 UF (14,8 UF/m²) |
| IVA 19 % / total | 3.742 / 23.436 UF (17,6 UF/m²) | 6.132 / 38.406 UF (17,6 UF/m²) |
| Plazo | 5,5 meses | 6,8 meses |

Errores del informe: las tablas 2 y 5 (gastos generales) tienen los encabezados cruzados, y el texto dice "19.396 UF" cuando la tabla suma 19.694 UF. El "panelizado vertical" incluye puertas, ventanas y aislación, así que las terminaciones están subestimadas: sirve para comparar plazos y gastos generales, no para repartir partidas.

### 6.3 Remodelación Club Providencia, tres ofertas (2025)

Costo directo $149,9 M / $84,0 M / $98,4 M (1,8 veces entre extremos), GG 16 % / 8 % / 15 %, utilidad 13 % / 23 % / 10 %; costo neto $193,1 M / $110,0 M / $123,0 M (1,75 veces). La oferta de menor costo directo tiene el GG más bajo (8 %) y la utilidad más alta (23 %): comparar ofertas solo por un rubro engaña. Es licitación privada y los montos vienen de un extracto del buscador, no de una lectura del PDF.

### 6.4 Casos chilenos de ahorro medido

- **Canelo (La Florida, 13.667 m²):** -403 m³ de hormigón, -71 t de acero, 2.843 UF (0,208 UF/m²). Recalculado: 403 x 2,65 + 71.000 kg x $1.000 / $40.000 = 2.843 UF. Solo materiales; no incluye moldaje ni mano de obra.
- **Punta Brava (Quintay, 5.687 m²):** -308,9 m³ y -9,5 t: 1.057 UF (0,186 UF/m²).
- **Las Uvas y El Viento 316 (La Granja, DS 19):** losa de fundación en torre de 5 pisos x 700 m²: unos 750 UF y 15 días menos.
- **Edificio de Echeverría Izquierdo (Santiago, 286 deptos, 2 subterráneos):** obra gruesa -3 % UF/m², programa -11 %, escombros -8 %.
- **CDT/CChC Fase I:** -4,1 % (altura) y -5,1 % (extensión) en el costo del proyecto.
- **Baumax:** +17 % de productividad de montaje (comparación imperfecta de torres de 5 y 10 pisos).

### 6.5 Cómo se presenta un presupuesto en Chile (y qué lee el software)

- **Itemizado MINVU (DS 49, DS 27):** listado por partidas con cantidad, precio unitario en UF y total; debe totalizar costo directo, gastos generales, utilidades, subtotal, IVA y total; la codificación es la del formato MINVU y las partidas nuevas van con códigos 80-99; hay que adjuntar **APU** de las partidas que no estén en la tabla de costos unitarios o la superen. El cuadro de financiamiento del DS 49 resume por ítem **A obras preliminares y complementarias, B obra gruesa, C terminaciones, D instalaciones, E urbanización, F habilitación de terreno, G equipamiento, H áreas verdes o espacios públicos** y declara que el resumen **incluye GG + utilidades + IVA**.
- **Mercado Público (obra a suma alzada):** el oferente completa un "Anexo Presupuesto Detallado" con unidad, cantidad, precio unitario, costo directo, GG y utilidad **en celdas separadas**, subtotal neto, IVA y total; no puede alterar partidas ni cantidades. Por eso en la API la licitación suele salir como "1 Global" y la cantidad real está en el PDF o Excel adjunto (que no pude descargar: 403).
- **SERVIU, listados de precios unitarios referenciales:** el costo unitario se multiplica por 1,666 (GG 26 % + utilidad 14 % = 1,40; x 1,19 de IVA).
- **Datos que el software puede leer de un presupuesto:** código y glosa de partida, unidad, cantidad, precio unitario, total de la partida, porcentajes de GG y utilidad, IVA, plazo, APU. Con IFC: cantidades de IfcWall, IfcSlab, IfcColumn y IfcSpace para conciliar con el itemizado (hormigón en m³, enfierradura en kg, moldaje en m², m² de subterráneo).

## 7. Cobertura

- **Geográfica:** sobre todo Región Metropolitana (CPP UC, ICE, INGAZ, Echeverría Izquierdo, Boetsch); Zona Central (CIM); Maule (Talca); Valparaíso (SERVIU). **Sin datos de regiones extremas** ni de oficinas.
- **Temporal:** 2019-2026. Hay datos de 2002, 2011 y 2016 usados solo como referencia (rotulados). Los precios unitarios son de 2025-2026.
- **Tipologías:** edificio en altura residencial bien cubierto en estructura de costos; vivienda en extensión solo con la tabla MINVU y blogs; oficinas casi sin datos.

## 8. Limitaciones

- La mayoría de los ahorros son **autorreportados** por consultoras, proveedores o gremios (INGAZ, AICE/Huachipato, Volcán, Euro, CCI) y nunca auditados. Confianza "media" como máximo.
- Los porcentajes del total dependen de la base de costo: 38,8 UF/m² de mercado RM (por m² vendible, inferido) o 12,3 UF/m² de vivienda social en madera. Por eso se publican rangos con la base explicada.
- No encontré itemizados reales de edificios en hormigón armado de varios pisos: los dos itemizados completos son una obra pequeña de madera y dos edificios de madera referenciales. La obra gruesa de hormigón se apoya en el ICE, el ICHA 2016 y los parámetros de Polpaico.
- El factor de carbono del hormigón (320 kgCO2e/m³) lo cita Polpaico desde el Inventario Chile GBC 2026; no lo leí en la fuente primaria.
- El **carbono del subterráneo** es un cálculo mío con supuestos de volúmenes; no hay ACV chileno específico.
- La UF de los costos del CIM es de julio de 2019 y los costos por cupo de 2011 no están reajustados.
- No pude abrir actas ni adjuntos de Mercado Público (403).

## 9. Oportunidades de innovación

1. **Comparador de partidas contra el Pareto del proyecto:** el CDT muestra que 6-8 partidas concentran 22,6-40 % del presupuesto; el software puede ordenar el itemizado por incidencia y proponer alternativas solo donde importan.
2. **Costo de abatimiento por palanca en UF/tCO2e**, con signo: las palancas negativas se aplican primero y financian las positivas (por ejemplo, techo verde).
3. **Calculadora de cupos:** cupos exigidos por PRC, rebaja DS 68, costo por cupo y por nivel, ingreso perdido y carbono, con el aviso de que el DS 68 puede cambiar.
4. **Lectura IFC contra itemizado:** detectar sobredimensionamiento comparando kg de acero por m² contra los parámetros (20, 24, 32, 40 kg/m² según pisos) y m³ de hormigón contra K = 16-18 m³ por tonelada de acero.
5. **Cotizador de alternativas con DAP** (hormigón de bajo carbono, acero), que cierre el vacío de precios para L05.

## 10. Recomendaciones para el MVP (cómo encaja en "Zero Extra Budget")

1. **Trabajar siempre en costo directo y convertir al final.** Aplicar a todo los GG y utilidad del propio presupuesto (que van de 8 % a 23 %) y el IVA 19 % al final; no mezclar P.U. de SERVIU (con factor 1,666) con costos directos.
2. **Regla de presupuesto neutro:** ahorros aprobados (CAPEX) ≥ costo de las mejoras, nunca incluir ahorro operacional. Mostrar el ahorro como **rango con confianza**, usando el mínimo del rango para "pagar" mejoras y el máximo solo como potencial.
3. **Corregir la tolerancia del PLAN.md (M1): "CAPEX de las finalistas en X ± 2 %".** Los ahorros estructurales típicos (0,5-1,7 %) caen dentro de esa tolerancia: una propuesta podría "ahorrar" solo por ruido. Proponer: CAPEX neto ≤ referencia, con margen de ±0,5 % y mostrar la descomposición.
4. **Orden de aplicación de palancas** (de mayor ahorro verificable a menor): cupos de subterráneo (si hay condición normativa) → integración temprana/Pareto → estructura (cubicación de hormigón y acero) → plazo → desperdicio (RCD, acero cortado, modulación) → hormigón bajo carbono como mejora de carbono neutral → fachada y terminaciones (solo con precio de APU).
5. **Demo con datos reales:** usar Canelo (13.667 m²) como caso de optimización estructural (2.843 UF, 149-183 tCO2e) y el itemizado de Talca como ejemplo de lectura de presupuesto con GG y utilidad separados.
6. **Marcar cada palanca con `tipo` y `confianza`** del dataset en la interfaz, y exigir dato del proyecto (cantidades del IFC o del presupuesto) antes de afirmar una cifra.

## 11. Preguntas pendientes

- ¿Cuál es el costo de excavación y entibación por m³ en subterráneos de la RM y cuánto sube al agregar un nivel? (no hay dato público por separado).
- ¿Cuánto cuesta el hormigón HormiEco o el hormigón con adiciones frente al convencional? Requiere cotización.
- ¿El TC acogió o rechazó el requerimiento contra el DS 68? (plazo de sentencia hasta el 11-12 o 26-12-2026).
- ¿Cuánto pesa cada partida en un edificio de hormigón armado de 10-20 pisos con subterráneo? Falta un itemizado real de Mercado Público (adjuntos).
- ¿El 0,5 de cupos por departamento de la muestra TOCTOC es representativo del stock nuevo o solo de las transacciones?
- ¿El ICE Altura 2025-2026 y su ponderación actual? Solo hay 2013 y 2023 en el documento de la SEREMI.

## 12. Qué confirma, corrige o refuta del repo

**Confirma**
- `costos_unitarios.json`: la tabla MINVU es un valor fiscal, "piso y orden de magnitud", no precio de mercado. Confirmo que Clase B categoría 1 es $541.253/m² en la Res. Ex. base y $559.439 con el factor 4T-2026.
- `accesschile/reportes/07`: el P.U. del SERVIU Valparaíso incluye 40 % de GG y utilidad y 19 % de IVA. **Verificado leyendo el PDF** (factor total 1,666; GG 26 %, utilidad 14 %).
- `PLAN.md`: la idea de "mismo presupuesto" es coherente con los datos; falta definir la base (costo directo vs total).

**Corrige**
- **`costos_unitarios.json` y README:** el factor de reajuste es el del 3T (1,0265, Oficio 1226). Ya existe el **4T-2026 con factor 1,0336 (Ord. 558, 20-10-2026)**; según Modulor, el valor testigo Clase A cat. 1 es $490.463 y Clase B cat. 1 es $559.439 (13,49 UF/m²). No verifiqué el oficio en minvu.gob.cl.
- **README de costos:** dice que el ICE de la CChC "queda vacío". **Sí hay datos públicos** de ponderaciones 2013 y 2023 y series 2013-2023 del ICE Altura, y el manual ONDAC de julio 2026 tiene el hormigón G25 a $147.502/m³ (vía premezclado.com).
- **`_casos_chile_y_costos.md`:** usa 1 USD ≈ $950 y 1 EUR ≈ $1.100 "no verificados"; el dólar observado hoy es $1.026,10, es decir 8 % más. Las conversiones de techos verdes y muros verdes hechas con $950 están subestimadas en CLP (el JSON `costos_referencia.json` sí usa 1.026,1).
- **Los costos de techo verde, muro verde y pavimento permeable siguen siendo convertidos desde EE. UU./España sin fuente chilena;** no los pude reemplazar (no es mi área), pero siguen sin sustento local para financiar mejoras.

**Refuta o matiza**
- **El "ahorro = mejora gratis"**: con datos chilenos medidos, los ahorros por palanca son 0,5-5 %. Un paquete amplio sin tocar estacionamientos ronda 2-5 % del costo directo; solo la rebaja de cupos mueve la aguja y depende de un decreto en litigio.
- **Tolerancia ±2 %** del motor (ver recomendación 3).

## Notas para otros agentes

- **Z01 materiales / Z03 carbono:** acero de barras AZA 287 kgCO2e/t (EPD S-P-06700, 2022; la de 2017 daba 767); la EPD dice que CAP (ruta integrada) emite ≈ 5 veces más. Hormigón: línea base 320 kgCO2e/m³ y HormiEco 179 (Polpaico). Relación hormigón-acero: m³ de H.A. = 16-18 x toneladas de acero (anteproyectos de más de 6 pisos). Un estudio de Eslovenia (2025) pone el subterráneo en hasta 52 % del carbono inicial.
- **Z06 diseño pasivo:** un documento del BID sobre un edificio base de 20 pisos y 340 unidades dice que 79 % de las pérdidas térmicas es por ventanas (https://publications.iadb.org/publications/spanish/document/Eficiencia-energ%C3%A9tica-Mejorar-aislamiento-de-ventanas-en-edificios-nuevos-Estudios-de-viabilidad-t%C3%A9cnico-econ%C3%B3mica.pdf); no lo verifiqué en el PDF.
- **Z08 normativa e incentivos:** DS 68 (OGUC art. 2.4.1) rebaja de hasta 50 % de cupos; excluye condominios de viviendas de interés público (Ley 21.442 art. 60); requerimiento ante el TC (Rol 18.201-26-CDS, admisible el 11-11-2026). Subsidios hallados: DS 27 Cap. III, 2026: 191 UF acondicionamiento térmico y 59 UF eficiencia energética e hídrica; DS 49 (Fragata Lynch, 2026): 80 UF eficiencia higrotérmica y 80 UF construcción sustentable. Estos son financiamiento, no ahorro.
- **Z09 datos y APIs:** el precio del estacionamiento (350 UF mediana, 1.049 edificios) sale de compraventas del SII; la API de Mercado Público devuelve "1 Global" y los itemizados están en adjuntos con 403 para `curl`.
- **Z10 BIM/presupuesto:** formato de presupuesto MINVU (códigos de partida, partidas 80-99 para nuevas, APU obligatorio) y formato de Mercado Público (CD, GG y utilidad en celdas separadas). Parámetros kg de acero por m² (20/24/32/40) para alertas de sobredimensionamiento. Usar costo directo como base común.
- **Z12 sobrecosto verde:** el caso de Boetsch/Baumax y el de Canelo muestran que las mejoras "gratis" existen solo cuando se cambia el diseño temprano; no hay caso chileno medido de "mejora verde con sobrecosto cero".
- **Z11 competidores:** INGAZ OptimiZa (https://ingaz.cl/) ya vende optimización estructural en anteproyecto con software propio de cubicación; es el competidor directo de la palanca L01.
