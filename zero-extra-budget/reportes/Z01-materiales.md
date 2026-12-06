# Z01 · Materiales de menor huella y menor o igual costo

Agente Z01 · Zero Extra Budget (NETEO) · Fecha de consulta: 2026-12-05 · UF = $41.467,45 · USD = $1.036,70 (cabecera EMB Construcción del día).
Dataset asociado: `data/materials_lowcarbon.json` y `.csv` (30 pares convencional→alternativa, 38 columnas en el CSV). Auxiliares en `scratch/Z01/` (script `build_dataset.py`, PDF descargados y su texto, `impacto_por_m2.json`).

**Actualización del 6 de diciembre de 2026.** La [verificación de precios y carbono en Chile](Z01-verificacion-precios-y-carbono-chile.md) reúne las fuentes públicas y corrige la referencia para techumbres. Las partidas comparables de cerchas de madera muestran **2,3% a 12,6% menos** frente a perfiles galvanizados. El valor de **78,3%** de Z01-014 corresponde a envigados de piso.

## 1. Resumen ejecutivo

- Hay sustituciones que bajan carbono **y** no suben el CAPEX con evidencia chilena: 15 de los 30 pares son "win-win" con datos (`win_win=true`); otros 2 lo son si se asume igualdad de precio.
- **La palanca más grande es el acero de refuerzo.** La EPD vigente de AZA (EAF con chatarra, Colina) declara **287 kg CO2e/t** (A1-A3); la EPD de CAP Acero (alto horno) declara **2.550 kg/t**. Desde septiembre 2024 Huachipato no produce acero; el estándar nacional hoy es AZA o importado de origen desconocido. En un edificio de hormigón típico (RASMI: 49 kg de acero/m²) la diferencia es **~100-111 kg CO2e/m²**, del orden de todo el A1-A5 de un edificio de hormigón del estudio de Felmer (167).
- **Hormigón:** Polpaico publicó (mayo 2026) la primera DAP verificada de hormigón en Chile: **179 kg CO2e/m³** (GN35) frente a la línea base nacional de **320** (Chile GBC 2026): −44%. La reducción viene de aditivos de diseño de mezcla; el precio no está publicado (solo cotización). Bajar un grado de resistencia sobreespecificado (G30→G25→G20) cuesta −2,4% (listas de planta) a −6,6% (MINVU) y baja el cemento −5%.
- **Aislación:** lana de vidrio en lugar de lana mineral (mismo fabricante Volcán, misma R y clase A1): **−77% carbono (4,81→1,09 kg CO2e/m²) y −49% precio** ($4.521→$2.298/m²). Es el mejor par de todo el estudio, con EPD verificada de ambos productos.
- **Tabiquería/entrepiso:** pino en lugar de perfil galvanizado: −92% carbono y −50% (tabique) a −78% (entrepiso) de precio MINVU DS27 2026.
- **Madera masiva (CLT) NO cumple presupuesto neutro hoy:** +10% a +22% de costo (UNAB, CIM UC), aunque baja −44% el A1-A3 por m² (Felmer 2022). Entramado ligero 1-2 pisos sí es ≤ albañilería (−0,3% a −6%).
- **Hallazgos negativos útiles:** cambiar de marca de cemento no baja carbono de forma demostrable (Polpaico 585 vs Cbb 588 kg/t, 2023); la celulosa cuesta ~3,5× la lana de vidrio al precio publicado; las "compensaciones" (Melón LOWCO2MIX) no reducen A1-A3; tierra (adobe, saco de tierra) no tiene norma de diseño para obra nueva en Chile.
- **Paquete ilustrativo** (edificio de hormigón 5+ pisos, RASMI): barras AZA + hormigón HormiEco (179) frente a barras importadas BF + hormigón de línea base: 295 → 137 kg CO2e/m² (**−54%**) sin cambiar diseño; el costo del hormigón HormiEco queda por validar.

## 2. Hallazgos principales (cuantificados)

Todas las cifras son A1-A3 salvo nota. Δ = alternativa − convencional. Detalle completo, fuentes y supuestos por par en el dataset.

| ID | Par (convencional → alternativa) | Unidad | EF conv → alt | Δ carbono | Precio conv → alt | Δ costo | Confianza |
|---|---|---|---|---|---|---|---|
| Z01-011 | Barras CAP (BF) → AZA (EAF) | t | 2.550 → 287 | −88,7% | igual (supuesto) | 0 (supuesto) | media |
| Z01-012 | Barras importadas BF genérico → AZA | t | 2.340 → 287 | −87,7% | igual (supuesto) | 0 (supuesto) | baja |
| Z01-024 | Lana mineral → lana de vidrio 50 mm R122 | m² | 4,81 → 1,09 kg | −77,3% | $4.521 → $2.298 | −49,2% | alta |
| Z01-025 | Lana mineral → vidrio 40 mm (MINVU) | m² | 4,28 → 1,31 kg | −69,4% | 0,0695 → 0,0505 UF | −27,3% | media |
| Z01-013 | Tabique Metalcon serie 60 → pino 2"x3" | m² | 6,7 → 0,57 kg | −91,5% | 0,4241 → 0,2135 UF | −49,7% | baja |
| Z01-014 | Envigado acero galv. → pino 2"x6" | m² | 14,9 → 1,2 kg | −91,9% | 1,3688 → 0,2970 UF | −78,3% (validar) | baja |
| Z01-015 | Teja arcilla → zinc-alum 0,35 mm | m² | 20,2 → 8,8 kg | −56,4% | 1,2647 → 0,1867 UF | −85,2% | baja |
| Z01-016 | Zinc-alum 0,40 → 0,35 mm | m² | 10,1 → 8,8 kg | −12,9% | 0,2265 → 0,1867 UF | −17,6% | baja |
| Z01-008 | Hormigón línea base → HormiEco (DAP GN35) | m³ | 320 → 179 | −44,1% | $121.730 → sin precio | por cotizar | media |
| Z01-009 | Hormigón línea base → HormiHBI (−39%) | m³ | 320 → 195 | −39,0% | idem | por cotizar | media |
| Z01-001 | Cemento clínker 80% → puzolánico Especial (50%) | t | 770 → 482 (solo clínker) | −37,5% | 5.510 → 5.090 $/saco | −7,6% | baja |
| Z01-003 | Hormigón G30 → G25 | m³ | 365 → 346 | −5,3% | $124.675 → $121.730 | −2,4% | baja |
| Z01-004 | G25 → G20 | m³ | 346 → 327 | −5,6% | $121.730 → $118.785 | −2,4% | baja |
| Z01-005 | G25 → G20 (MINVU) | m³ | 346 → 327 | −5,6% | 5,2878 → 4,9367 UF | −6,6% | media |
| Z01-006 | G20 → G17 (MINVU) | m³ | 327 → 307 | −5,9% | 4,7692 → 4,5821 UF | −3,9% | media |
| Z01-007 | Radier e=10 → e=7 cm (G17) | m² | 30,7 → 21,5 | −30,0% | 0,5445 → 0,3497 UF | −35,8% | media |
| Z01-020 | Ladrillo 7E → bloque 40x20x15 (armada) | m² | 23,1 → 14,5 | −37,2% | 0,8616 → 0,7958 UF | −7,6% | baja |
| Z01-021 | Bloque 20 → 15 cm | m² | 19,4 → 14,5 | −25,3% | 0,8659 → 0,7958 UF | −8,1% | baja |
| Z01-029 | Ventana aluminio → PVC termopanel | m² | 132 → 80,0 | −39,4% | $106.243 → $104.160 | −2,0% | media |
| Z01-030 | Idem con precios instalados de portales | m² | 132 → 80,0 | −39,4% | $170.000 → $200.000 | +17,6% | baja |
| Z01-017 | Albañilería confinada → entramado 2x4 (vivienda) | m² | 229 (derivado) → s/d | s/d | US$669,9 → 636,4 | −5,0% | media |
| Z01-019 | Hormigón armado → CLT/GLT mediana altura | m² | 162 → 90 | −44,4% | 100 → 111,4 (índice) | +11,4% | media |
| Z01-018 | HA 4 pisos → entramado ligero (tesis UCSC) | edificio | 9.401 → −168 t (neto biogénico) | no equivalente | −3,81 UF/m² | −3,81 UF/m² | baja |
| Z01-027 | Lana de vidrio → celulosa | m² | 1,09 → 0,37 | −66,1% | $2.298 → $8.000 | +248% | baja |
| Z01-026 | Lana mineral → EPS 50 mm | m² | 4,81 → 1,5 | −68,8% | $4.521 → $2.168 (retail); MINVU instalado +14% | ambiguo | baja |
| Z01-028 | Lana de vidrio → lana de oveja | m² | 1,09 → 0,60 | −45% | sin precio | s/d | baja |
| Z01-002 | Cemento Polpaico → Cbb | t | 585 → 588 | +0,5% | igual | 0 | baja |
| Z01-010 | Base virgen → base reciclada (Concepción) | m³ | s/d | s/d | $15.458 → $15.025 | −2,8% | baja |
| Z01-022 | Ladrillo → adobe (Perú, 2023) | vivienda | 50 → 14 t | −72% | s/d | s/d | baja |
| Z01-023 | Ladrillo → saco de tierra (Chile, 2016) | vivienda | "similar" | ~0 | índice 100 → 50 | −50% | baja |

Impacto por m² con RASMI y estos factores (`scratch/Z01/impacto_por_m2.json`):

| Tipología (RASMI LAM_LAM-M, p50) | Base | Con cambio | Ahorro |
|---|---|---|---|
| Edificio hormigón 5+ pisos (acero 49, hormigón 956 kg/m²) | 295 kg CO2e/m² (barras BF genéricas + hormigón 320) | 137 (barras AZA + HormiEco 179) | −158 (−54%) |
| Mismo, solo cambio de barras | 295 | 194 | −101 |
| Nave industrial de acero (acero 142 kg/m²) | 409-439 (acero BF/CAP) | 117 (acero EAF) | −292 a −321 |
| Vivienda de albañilería 1-2 pisos | 291 (acero BF) | 229 (acero AZA) | −63 |

## 3. Fuentes verificadas

Clasificación: A oficial estructurado directo · B oficial que requiere extracción · C abierto no oficial o colaborativo · D estimado o inferido · E inaccesible/incompleto.

| Fuente | Organismo | URL exacta | Clase | Consulta |
|---|---|---|---|---|
| EPD S-P-06700 barras de refuerzo (A1-A3 287 kg/t) | AZA / EPD International (hub Chile) | https://environdec.com/library/epd6700 · PDF https://www.aza.cl/2024/wp-content/uploads/2023/01/DAP-Barras-de-Refuerzo-S-P-06700.pdf | B | 2026-12-05 |
| EPD S-P-02002 barras (A1-A3 2.550 kg/t) | CAP Acero / EPD International | https://environdec.com/library/epd2002 | B | 2026-12-05 |
| EPD S-P-05626 lana mineral y S-P-05623 lana de vidrio | Volcán / EPD International | https://www.environdec.com/library/epd5626 · https://api.environdec.com/api/v1/EPDLibrary/Files/EPDs/f31580d0-c6fa-462d-314d-08d9f097c21e/Documents | B | 2026-12-05 |
| Polpaico HormiEco, línea base 320, DAP 179 | Polpaico Soluciones | https://www.polpaico.cl/hormigones/hormieco/ · https://www.emb.cl/construccion/noticia.mvc?ni=polpaico-obtiene-certificacion-ambiental-clave-para-su-hormigon-y-lanza-solucion-con-39-menos-emisiones&nid=20260512w1 | C (fabricante) | 2026-12-05 |
| Hoja de Ruta Net Zero Cemento y Hormigón 2050 | ICH-FICEM | https://blog.ficem.org/wp-content/uploads/2025/11/Hoja-de-Ruta-2050-Chile_Revision-Final_1.pdf | B | 2026-12-05 |
| Memorias integradas Cbb 2023-2025 y Polpaico 2023-2025 | Cbb, Polpaico | https://cbb.cl/wp-content/uploads/2024/05/CBB-Memoria-2023-Resumen-digital_vfinal.pdf · https://www.polpaicosoluciones.cl/wp-content/uploads/2024/04/Memoria-Integrada-2023.pdf | B | 2026-12-05 |
| Tabla de precios referenciales DS27 2026, Región de Valparaíso (UF ref. 40.798,57) | MINVU | https://www.minvu.gob.cl/wp-content/uploads/2026/07/TABLA-DE-PRECIOS-REFERENCIALES-DS27-REGION-DE-VALPARAISO-2026.pdf | A | 2026-12-05 |
| Manual ONDAC (hormigón G12-G25, sacos por m³) | ONDAC-CChC | https://manual.ondac.com/cl/actividades/CA/00221 (CA_00219 a CA_00223) | B | 2026-12-05 |
| Hormigón HN20/25/30 mixer Gran Santiago | Global GTC | https://globalgtc.cl/producto/hormigon/hormigon-hn25-hn20-90-25-c-7-8-camion-mixer/ (y hn30, hn20) | C | 2026-12-05 |
| Precios retail cemento, ladrillos, bloques, ventanas | Sodimac/Easy/Construmart vía Todo Resuelto y Energía Futura | https://todoresuelto.com/cl/calculadora/materiales · https://energiafutura.cl/noticias/termopanel-que-es-cuanto-ahorra-en-calefaccion-precio-por-m2-en-chile-y-si-conviene | C | 2026-12-05 |
| Aislación Volcán (precios) | Tienda Volcán, Sodimac | https://tienda.volcan.cl/products/4000154-lana-de-vidrio-aislanglass-rollo-libre-50mm-r100-122-12-x-12 | C | 2026-12-05 |
| Felmer et al. 2022 (CLT vs hormigón, Santiago) | Sustainability 14:1249 | https://doi.org/10.3390/su14031249 (PDF leído) | B | 2026-12-05 |
| Costos madera vs otros (1-6 pisos) | CIM UC / MINVU | https://madera.uc.cl/images/recursos/costos-construccion.pdf | B | 2026-12-05 |
| Costos de sistemas constructivos de vivienda | INFOR (Kahler et al.) | https://bibliotecadigital.infor.cl/server/api/core/bitstreams/61e97a4a-2f63-4ab7-b482-2159d5b3801d/content | B | 2026-12-05 |
| CLT vs HA (UNAB 2025; UdeC 2025); entramado 4 pisos (UCSC 2023) | Universidades chilenas | https://repositorio.unab.cl/items/e4cacf82-7823-4ba2-af8c-04c9591b8f5d · https://doi.org/10.29393/tmudec-64sf1cc64 · https://tesis.ucsc.cl/entities/publication/99800965-90a7-4da8-8294-166b7c5a7b3c | C | 2026-12-05 |
| EPD ventana PVC-U doble vidrio (80 kg/m²) | QKE/GKFP/EPPA (IBU) | https://www.deceuninck.com/content/dam/deceuninck/certificates/epd/epa-double/Deceuninck_EPD-EPPA-PVC-U-window-123-x-148-m-with-insulated-double-glazing-EPD-QKE-20220002-IBG1-EN-03-05-2022.pdf | B | 2026-12-05 |
| EPD ventana aluminio (132 kg/m²) | Strugal / EPD International vía OneClickLCA | https://materials.oneclicklca.com/en/material/windows-from-extruded-coated-aluminium-profiles/61f554279ccee9009d5d24f9 | C | 2026-12-05 |
| EPD perfiles galvanizados (2,76 y 2,82 kg/kg) | EPD Hub (Etex; Hadley) | https://manage.epdhub.com/declarations/file/download/epdSigned/lang/4112/en/ | C | 2026-12-05 |
| Peso Metalcon 0,96 kg/m (60CA085), 1,94 kg/m (150CA10) | Cintac vía ONDAC | https://portal.ondac.com/601/articles-70896_recurso_6.pdf | B | 2026-12-05 |
| ICE v2.0 (ladrillo 0,24, teja 0,48) y ICE v3 vía pycab (ladrillo 0,213; bloque 0,093) | Univ. de Bath | https://www.emccement.com/pdf/Full-BSRIA-ICE-guide.pdf · https://github.com/BahriyeIlhan/pycab/blob/main/EC_MaterialsDB.csv | C | 2026-12-05 |
| Madera aserrada: mediana de 81 EPD (0,17 kg CO2e/kg sin biogénico) | Andersen et al. 2021 | https://www.mdpi.com/2075-5309/11/8/362 | C | 2026-12-05 |
| Celulosa 0,28-0,33 y lana de oveja 0,49 kg/m² a R=1 | Byeco (compara EPD) | https://byeco.se/en/compare-insulation | C | 2026-12-05 |
| EPS: EPD IVH/EUMEPS 15 kg/m³ = 45 kg CO2e/m³ | IBU vía Emidat | https://atlas.emidat.com/epd/451f72fb-3f95-5c6c-912e-a34bcdf90d75 | C | 2026-12-05 |
| Huachipato suspendido sep-2024; AZA compra (FNE 04-11-2026) | La Octava / FNE | https://laoctava.cl/fne-aprueba-sin-condiciones-la-compra-de-huachipato-por-aceros-aza-y-abre-camino-a-reactivar-la-siderurgica-en-talcahuano/ | C | 2026-12-05 |
| Earthbag Chile (2016); adobe vs ladrillo Perú (2023) | Rev. de la Construcción; Obras y Proyectos | https://www.scielo.cl/scielo.php?pid=S0718-915X2016000300002&script=sci_arttext · http://www.scielo.cl/pdf/oyp/n34/0718-2813-oyp-34-0082.pdf | C | 2026-12-05 |
| Buscador DAP Chile GBC (empresas con DAP: AZA, CAP Acero, Codelpa, Graphenstone, Hunter Douglas, Legrand, Timberecco, Volcán) | Chile Green Building Council | https://www.portalverdechilegbc.cl/index.php?sec=buscador-dap | B | 2026-12-05 |
| Cintac EPD Metalcon S-P-24054 (existe, cifra no obtenida) | Cintac / EPD International | https://www.environdec.com/library/epd24054 | E | 2026-12-05 |

## 4. Datos efectivamente disponibles

**EPD/DAP chilenas con cifra de GWP leída del documento:** AZA barras 2022 (287 kg/t A1-A3; 305,8 ponderado en el texto; 2017 era 767), AZA perfiles 2022 (298 kg/t), CAP Acero barras (2.550/2.580/2.600 kg/t), Volcán lana mineral (4,81 kg/m² 50 mm) y lana de vidrio (1,09 kg/m² 50 mm), Polpaico GN35 (179 kg/m³; vía comunicado, no el PDF). Existen pero sin cifra obtenida: Cintac Metalcon S-P-24054, Araucoply S-P-19470, Graphenstone (0,178 kg/m² a dos manos, EPD global), Timberecco, Hunter Douglas, Codelpa.

**Precios chilenos por m², m³, kg o t:** cemento 25 kg ($4.290-$5.690), hormigón premezclado HN20/25/30 ($118.785/$121.730/$124.675/m³ Gran Santiago), ONDAC G12-G25 ($100.085-$147.502/m³ según actividad), decenas de ítems MINVU DS27 2026 en UF (albañilería, madera, acero, aislación, cubierta, revestimientos), barras (~$927-$1.424/kg), aislación Volcán/EPS/celulosa, ventanas PVC/aluminio, bases de áridos reciclados.

**Factores internacionales usados como respaldo:** ICE v2/v3 (ladrillo, bloque, teja), EPD de perfiles galvanizados (Etex/Hadley), EPD europeas de ventanas PVC y aluminio, mediana de EPD de madera aserrada, Byeco (celulosa y lana de oveja), EUMEPS (EPS). Todos marcados `literatura` o `estimado` en el dataset.

## 5. Pruebas de acceso

| Consulta | Fecha | Resultado |
|---|---|---|
| `mcp_list_servers` (Croma MCP indicado en el briefing) | 2026-12-05 | Solo hay `Playwright` y `linear`: **Croma no está disponible**; se usó `web_search` y `webfetch` nativos y `curl`. |
| `web_search` EPD AZA/CAP/Volcán/Timberecco | 2026-12-05 | OK; devolvió páginas environdec y PDF. |
| `curl` DAP AZA 2022 y EPD Volcán, CAP (PDF por API de environdec) + `pypdf` | 2026-12-05 | OK; tablas A1-A3 leídas (ver `scratch/Z01/pdf/*.txt`). |
| `curl https://api.prod.environdec.com/api/v2/EPDLibrary/Files/abc55f18-…/Data` (EPD Metalcon) | 2026-12-05 | Devolvió una imagen PNG, no PDF: cifra Cintac no obtenida. |
| `webfetch` portalverdechilegbc.cl/buscador-dap | 2026-12-05 | Página carga, pero el listado es dinámico: solo se obtuvieron las empresas y categorías del filtro. |
| `webfetch` portalproveedores.cbb.cl, easy.cl (ficha de bloque) | 2026-12-05 | HTTP 403. Se usaron extractos de `web_search`. |
| `curl` Arauco "Beneficios CLT/MLE" PDF | 2026-12-05 | Descarga OK pero 0 páginas extraíbles (imagen). Cifras de CLT (107 fósil, −3.074 remoción, −1.177 neto kg CO2e/m³) tomadas del extracto del buscador: `media`. |
| `curl` MINVU DS27 Valparaíso 2026 + `pypdf` | 2026-12-05 | OK, 941 líneas, UF ref. 40.798,57. |
| `curl manual.ondac.com/cl/actividades/CA/00219..00226` | 2026-12-05 | OK sin registro (G12, G16, G20, G25); 00225 y 00226 no existen. |
| ICE (Bath) base completa, EC3, ECO Platform, ÖKOBAUDAT, One Click LCA directo | 2026-12-05 | **No consultados directamente**: ICE v5.0 (jun-2026) es educativa y requiere descarga manual; EC3 exige cuenta; solo se usaron EPD individuales y valores secundarios citados por terceros. |
| Cotizaciones por consulta a proveedores | — | No realizadas (no hay envío de formularios ni contacto). |

## 6. Ejemplos reales

1. **Aislación de un departamento de 80 m² (muros perimetrales 60 m², cielo 80 m² con lana de 50 mm R122):** pasar de lana mineral Volcán a lana de vidrio Volcán ahorra ~140 m² × 3,72 = **520 kg CO2e** y ~140 m² × $2.223 = **$311.000** (precios retail 2026), con los dos productos de la misma planta y R100=122. Verificar espesor/R exigido por zona térmica y PDA.
2. **Barras de refuerzo en un edificio de 10.000 m² (RASMI RM_C 49 kg/m² → 490 t):** barra AZA vs barra de alto horno = **1.109 t CO2e menos** (2.550→287 kg/t) con precio supuesto igual; el hormigón del mismo edificio (4.070 m³) pasa de 1.302 a 729 t con HormiEco (−573 t), sujeto a cotización.
3. **Tabiques de una vivienda de madera/acero:** Metalcon serie 60 a 0,4241 UF/m² (=$17.300) vs pino 2"x3" a 0,2135 UF/m² (=$8.700): −$8.600/m² con −6 kg CO2e/m² de tabique.
4. **Hormigón G30→G25 en fundaciones de un proyecto de 2.000 m³:** −$5,9 MM (listas de planta) y ~−38 t CO2e (escalado propio) si el calculista lo permite; con el unitario MINVU (G25→G20) el ahorro es −$14.324/m³.

## 7. Cobertura

- **Geográfica:** precios retail y listas de planta de RM/Gran Santiago; MINVU DS27 solo Región de Valparaíso (hay una tabla por región; no se bajaron las demás); Concepción (bases recicladas), Puerto Varas (celulosa). Producción: AZA (Colina/Renca, RM), Polpaico (16 plantas, Antofagasta a Puerto Montt; áridos artificiales de escoria solo RM), Cbb (Antofagasta, Teno, Talcahuano, Arica), Melón (La Calera), Volcán (Puente Alto), CLT Hilam/Arauco y Niuform (Biobío). Regiones extremas (Aysén, Magallanes, Norte Grande): sin precios propios.
- **Temporal:** precios de oct-dic 2026 (retail), jul-2026 (MINVU), 2022 (INFOR), 2016-2025 (estudios). EPD: AZA 2022 (datos 2020-21), CAP 2020 (datos anteriores a 2024), Volcán 2022, Polpaico 2026.

## 8. Limitaciones

1. **Precio por marca/proceso del acero y del hormigón de bajo carbono no está publicado**: Z01-011/012 asumen precio igual; Z01-008/009 quedan en `indeterminado`. Son los dos pares de mayor impacto y exigen cotización (acero con 2-3 distribuidores; HormiEco con Polpaico/Melón).
2. **Los factores de hormigón por grado son escalados** (320 × cemento/354) desde cifras de cemento ONDAC y la línea base nacional; el valor absoluto es incierto, el delta relativo (−5% por escalón) es robusto. G30 en sacos es extrapolación.
3. **Factores de albañilería, tabiques, entrepiso, cubierta y bloque combinan masas supuestas con ICE/EPD extranjeros**; marcados `baja`.
4. **EPD no comparables:** CAP usa PCR 2012:01 (EN15804+A1), AZA 2022 EN15804+A2; Polpaico GN35 es G35 (más resistente que el promedio contra el que se compara). Los límites de los reportes de cemento (alcance 1 vs 1+2) difieren.
5. **Cifras de fabricante** (HormiHBI −39%, Arauco CLT) son comunicados o brochures, no PDF verificables aquí.
6. Precio MINVU DS27 es un precio de referencia para subsidios (DS27 vivienda), por región y con factor de zona; no es licitación. El ítem de envigado de acero (1,37 UF/m²) parece incluir más que perfiles.
7. No se verificaron normas en LeyChile (Croma no disponible): las NCh citadas (148, 170, 204, 433, 1198, 1928, 2123, 3332) provienen de las fichas de proveedores y estudios.
8. ICE/EC3/ECO Platform/ÖKOBAUDAT no se consultaron como bases completas.

## 9. Oportunidades de innovación

- **"Especificación por palancas de bajo costo"**: el motor NETEO puede resolver, por partida, sustituciones de tipo `win-win` automáticamente (barras AZA, lana de vidrio, grado de hormigón, espesor de radier, bloque/bomba) y solo "ofrecer" las que cuestan (CLT, celulosa).
- **Verificador de DAP vigente**: cruzar el catálogo de materiales del proyecto con el buscador DAP de Chile GBC y environdec (validez de fecha) y mostrar "carbono medido vs carbono genérico" por línea del presupuesto.
- **Alerta de cadena de suministro**: la EPD de CAP sigue "vigente" pero la planta no produce; el catálogo debe marcar productos descontinuados.
- **Clasificación de sobreespecificación**: comparar f'c indicado en el IFC/planos con la exigencia mínima por elemento (sobrecimientos G17-G20, cadenas, radieres).
- **Mecanismo de precio con proveedor**: pedir cotización paralela estándar (convencional vs bajo carbono) como parte del flujo; entregar el delta firmado como evidencia de "mismo presupuesto".

## 10. Recomendaciones para el MVP (cómo encaja en "Zero Extra Budget")

1. **Tabla de sustituciones `win-win` (15 pares)** como base del catálogo de intervenciones de NETEO, usando `materials_lowcarbon.json` (campos `delta_costo_clp`, `delta_carbono_abs`, `win_win`, `restricciones`). Todas bajan el costo o lo dejan igual; el ahorro de CAPEX liberado puede ir a pagar mejoras no-neutrales.
2. **Orden de prioridad por impacto en carbono por m²:** (a) acero de refuerzo AZA/EAF (−100 a −111 kg/m² en hormigón, hasta −300 en nave de acero), (b) hormigón de bajo carbono HormiEco/HBI (−57 kg/m², pendiente cotización), (c) bajar grados de resistencia (−8 kg/m²), (d) aislación lana de vidrio (−3,7 kg/m² por m² aislado), (e) ventanas PVC (−52 kg/m² de ventana).
3. **No incluir como neutral**: CLT/madera masiva (+10 a +22%), celulosa (~3,5×), tierra (sin norma). Mostrarlos como "con costo adicional" o "híbrido".
4. **Marcar siempre el origen del dato** (`medido` EPD/DAP vs `estimado`/`supuesto`) y no mezclarlos en un mismo total sin bandera, como exige el briefing.
5. **Los ahorros operacionales (calefacción −65% madera, PVC)** reportarlos aparte; no cuentan para pagar la mejora.
6. **Parámetros listos para reemplazar en el repo:** `ei_m2_acero`, `ei_m2_albanileria`, `ef_hormigon_cl` (ver sección 12).

## 11. Preguntas pendientes

1. ¿Cuál es el precio por m³ de HormiEco/HormiHBI frente a HN25 en Santiago (misma obra)? ¿Hay sobreprecio por aditivos o es neutro?
2. ¿Qué origen tienen hoy las barras A630-420H que no son AZA (China/Perú/Brasil) y cuál es su EF (hay EPD)? ¿Cuál es el precio por proveedor de AZA vs importadas?
3. ¿Cuál es el GWP de la EPD Cintac Metalcon (S-P-24054) y de los paneles aislados EPS/PIR?
4. ¿Cuánto emite el cemento siderúrgico de Cbb Talcahuano por tonelada (A1-A3)? Cbb solo publica el promedio de la compañía.
5. ¿Cuál es el GWP de la EPD Araucoply (S-P-19470), de Hilam CLT, de Arauco tabla aserrada y del precio de CLT/MLE por m³ en lista?
6. ¿Qué tablas DS27 regionales (RM, Biobío, norte) tienen los mismos ítems y cuánto varían?
7. ¿Se aceptan áridos reciclados en hormigón estructural (NCh163 en revisión)? ¿Precio de árido reciclado de hormigón en RM?
8. ¿Cuánto pesa realmente un bloque de hormigón 40x20x15 y 40x20x20 (Grau, Hasbún, Bloquera)? Impacta Z01-020/021.
9. ¿Una DOM/DITEC aprobaría construcción en tierra (BTC/saco) para vivienda nueva con proyecto sismorresistente especial? ¿Qué costo de ensayos?

## 12. Qué confirma, corrige o refuta del repo

| Dato del repo | Veredicto | Evidencia |
|---|---|---|
| `ef_hormigon_cl` = 270 kgCO2e/m³ (rango 220-330; derivado FICEM) | **Corrige parcialmente**: la línea base nacional publicada es **320** (Chile GBC 2026) y el mejor caso medido es **179** (DAP Polpaico GN35). 270 queda dentro del rango pero subestima la media nacional. | Polpaico HormiEco brochure; EMB 12-05-2026. |
| `ef_cemento_cl` = 690 kg/t (derivado, 480-790) | **Confirma el orden de magnitud**: FICEM da clínker 71% × 963 = 684; las empresas reportan 563 (Cbb 2024), 585 (Polpaico 2023), 620 (Cbb 2025) en alcance 1 o 1+2; metas 2030: 495-520. | Hoja de Ruta FICEM; memorias Cbb/Polpaico/Melón. |
| `ef_clinker_cl` = 963 kgCO2/t | **Confirma** (930 nacional / 985 importado). | FICEM. |
| `metricas.md`: acero 2,34 (BF) / 0,69 (EAF) tCO2/t, worldsteel 2025 [extracto] | **Corrige para Chile**: EAF chileno AZA = **0,287** (0,306 ponderado) por chatarra 98% y electricidad 100% renovable; CAP BF = **2,55**. El 0,69 sobreestima el acero de AZA 2,4×. La EPD AZA 2017 (0,767, citada aún por One Click LCA) está obsoleta. | EPD S-P-06700 y S-P-02002. |
| `ei_m2_acero` = 420 kgCO2e/m² (nave/estructura metálica; baja) | **Confirma solo si el acero es de alto horno**: con RASMI NR-S (142 kg acero/m², 496 kg hormigón) da 409-439 con acero BF/CAP y **117** con acero EAF de AZA. | `impacto_por_m2.json`. |
| `ei_m2_albanileria` = 250 (supuesto, 150-400) | **Confirma el orden**: derivado RASMI RS-M × EF = **229** (EAF) / 291 (acero BF). Se puede reemplazar el supuesto por 229 (rango 229-291 según el acero sea EAF o BF). | `build_dataset.py`. |
| `ei_m2_hormigon_cl` = 167 y `ei_m2_clt_cl` = 101 (Felmer 2022) | **Confirma las cifras** pero **matiza**: son A1-A5 de un edificio modelado (ACV de diseño Solar Decathlon, no medido), A1-A3 = 162 vs 90; la cifra del abstract (353 vs 131) incluye 50 años de uso. | PDF de Felmer 2022. |
| `co2_biogenico_madera` = 0,92 tCO2/m³ (EN 16449) [no verificado] | **Confirma numéricamente** con la densidad de diseño del CLT Hilam (500 kg/m³ × 1,83 kg CO2/kg madera seca ≈ 0,92). Arauco reporta remoción −3.074 y neto −1.177 kg CO2e/m³ con otro método (incluye biomasa de proceso): usar el valor de producto para no sobrecontar. | Catálogo CLT Hilam 2026. |
| `ei_demolicion`, `ei_pv`, `ei_techo_verde`, `ei_arbol` | **Sin cambio** (fuera del alcance de Z01; siguen siendo supuestos). | — |
| `_casos_chile_y_costos.md`: madera "más cara" por intuición | **Matiza**: entramado 1-2 pisos es −0,3% a −6% vs albañilería/acero (CIM UC; INFOR −5%); CLT en mediana altura +10-22%. | CIM UC, INFOR, UNAB. |

## Notas para otros agentes

- **Z02 (presupuesto/value engineering):** la tabla MINVU DS27 2026 (`TABLA-DE-PRECIOS-REFERENCIALES-DS27-REGION-DE-VALPARAISO-2026.pdf`) es la mejor fuente oficial de precios unitarios instalados (UF) que encontré; hay una por región. ONDAC publica los análisis de precio unitario con sacos por m³ (`manual.ondac.com/cl/actividades/CA/00219-00223`) sin registro.
- **Z03 (carbono/ACV):** reemplazar factores de acero por las EPD chilenas (287 y 2.550 kg/t); hormigón línea base 320 y mejor DAP 179; el 0,69 de metricas.md no aplica a AZA. Ver `impacto_por_m2.json`.
- **Z06 (diseño pasivo):** ventanas PVC Uf 1,3-1,8 vs aluminio sin RPT 5,7-7,0 W/m²K; lana de vidrio y mineral tienen igual R100=122 a 50 mm.
- **Z08 (normativa):** NCh148 (cementos), NCh170:2016 (grados G), NCh204:2020 (barras), NCh3332 solo intervención patrimonial de tierra; no hay norma de diseño para obra nueva en tierra. NCh163 se está revisando para áridos reciclados (ICH).
- **Z09 (datos/APIs):** `api.prod.environdec.com/api/v1|v2/EPDLibrary/Files/…` sirve PDF de EPD sin clave (algunos devuelven PNG); `manual.ondac.com/cl/actividades/<familia>/<n>` es accesible sin cuenta; Easy/Sodimac/Construmart bloquean `webfetch` (403) pero aparecen en `web_search`.
- **Z12 (casos/sobrecosto verde):** HormiHBI/HormiEco (Polpaico) es un caso de bajo carbono "sin cambio de desempeño"; falta el precio. AZA/Huachipato: reapertura con horno eléctrico hacia 2028.
- **Z11 (competidores):** Chile GBC tiene un "Pasaporte de Materiales" (pasaportemateriales.cl) y buscador DAP; CTEC "Construye Zero" (Corfo) integra EPD de proveedores.
