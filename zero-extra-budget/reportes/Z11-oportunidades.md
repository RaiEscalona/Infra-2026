# Z11 · Oportunidades adicionales, tecnologías emergentes y competidores

Agente Z11 · Fecha de consulta: 2026-12-05 · Proyecto Zero Extra Budget (NETEO) · Versión 1.0
Archivos asociados: `data/competitors_carbon_tools.json` (28 registros), `data/feature_candidates_scored.json` (15 funcionalidades con puntaje), auxiliares en `scratch/Z11/` (PDF y texto extraídos, scripts de construcción de los JSON, `notas_Z11.md`).

Conversión usada: **UF $41.474,35 · USD $1.026,1 · EUR $1.109,66** (ticker de El Diario Inmobiliario, 2026-12-05, fuente secundaria). Las cifras en dólares o euros se muestran en su moneda original con el equivalente en CLP solo como referencia.

---

## 1. Resumen ejecutivo

1. **Lo que otras herramientas llaman "carbono" casi siempre es medición, no decisión con tope de presupuesto.** One Click LCA, EC3, Tally, C.Scale, cove, Preoptima y Tangible miden, comparan y ordenan. Ninguna de las que revisé publica una restricción dura "CAPEX ≤ presupuesto base" aplicada a todo el proyecto con precios chilenos. Lo más cercano es **Structural PANDA** (Reino Unido), que grafica costo contra carbono solo de estructura y reporta en un caso de laboratorio "hasta −70% de carbono y −20% de costo" (declaración de la empresa, 16-nov-2026). "No encontré" no es "no existe": hay planes cotizables que no pude ver.
2. **Corrección al borrador SOTA:** One Click LCA (plan Power Pack AI) ya incluye **Carbon Designer 3D con diseño generativo** y **Sustainable Planner** (isla de calor urbana, área verde y agua a escala de sitio). El hueco de NETEO no es "nadie mide calor/verde/agua", sino "nadie lo optimiza junto con el carbono incorporado bajo un tope de CAPEX en Chile".
3. **El mayor riesgo de "esto ya existe" viene de la propia CChC:** *Huella Construcción* (CDT-CChC, EBP Chile, Instituto de la Construcción-CES, cofinanciada por Corfo Araucanía) es una calculadora pública y gratuita de carbono de ciclo de vida, con piloto en 50 proyectos CES, integración con Ábaco y con EC3 por API, y desarrollo que cierra en 2026. Mide; no optimiza. Posicionamiento recomendado: **capa de decisión sobre esa medición.**
4. **Evidencia de que "mismo presupuesto, menos carbono" es posible:** RMI/Skanska (2021): 19%-46% menos carbono incorporado con <1% de sobrecosto en tres edificios de EE. UU.; tesis de la U. de Chile (2024) sobre Echeverría Izquierdo: −13,86% de GEI con +0,61% de costo del ítem estudiado. La evidencia chilena es **una sola tesis**; hay contraevidencia (CLT 10,2% más caro que hormigón en un estudio UNAB 2019).
5. **El crédito hipotecario verde en Chile premia la eficiencia operacional (CEV), no el carbono incorporado.** Siete instituciones lo ofrecen (BancoEstado, BICE, BCI, Coopeuch, Santander, Hipotecaria Security, Scotiabank con matices) y todas piden CEV o certificaciones de energía; ninguna pide carbono incorporado. Lo nuevo es la **taxonomía T-MAS** (Hacienda, 29-may-2025), que para vivienda nueva pide CEV B o mejor y, en obra, reportar A1-A3 con EPD de 2 materiales estructurales y 2 de otros (o documentar maquinaria de baja emisión), más plan de residuos. Eso sí es verificable por software.
6. **Plusvalía verde con evidencia:** Transsa (Chile, tasaciones con CEV) reporta +3% a +7%; metaanálisis internacionales dan ~4,2%-4,3%. Es un beneficio de certificado de energía y va en la columna de beneficios, **nunca** como pago del CAPEX.
7. **Mercados de carbono: no aplican** a las reducciones de carbono incorporado de un edificio (razones en §2.5; el último punto es inferencia mía). El Sistema de Compensación de Emisiones chileno solo sirve a contribuyentes del impuesto verde, exige adicionalidad y metodologías aprobadas, y compensó 4,4 MtCO₂e en su segundo ciclo (2024).
8. **Biomateriales: solo una parte pasa un filtro "sin sobrecosto ni riesgo normativo".** Hormigón con adiciones y CarbonCure (Polpaico) están en el mercado; LC3 no tiene oferta comercial localizada; CLT en Chile cuesta más que hormigón en los estudios hallados; tierra cruda no tiene norma para obra nueva; cáñamo exige autorización del SAG; micelio es de investigación.
9. **Economía circular chilena en marcha pero incipiente:** Red ECC (BID, piloto RM), REM Circular (foto → inventario → emparejamiento), Pasaporte P+ (Chile GBC + CTEC, "en desarrollo / por validar"). RCD: ≥7 Mt/año solo por vivienda (hasta ≥20 Mt/año según el MMA) y meta de valorizar 70% al 2035.
10. **15 funcionalidades evaluadas.** Las cinco mejores (Score 7,5-8,05): motor de sustituciones presupuesto-neutro (8,05), prueba de neutralidad con probabilidad (7,85), itemizado→carbono con IA y revisión (7,60), libro de dos columnas (7,55) y elegibilidad financiera T-MAS/CEV/CES (7,50).

---

## 2. Hallazgos principales

### 2.1 Competidores y herramientas de carbono en edificación

Precio = lista pública consultada el 2026-12-05; "cotización" = el proveedor no publica monto. Detalle completo, fuentes y clasificación en `data/competitors_carbon_tools.json`.

| Herramienta | Qué hace | Precio publicado | Chile | Limitación para ZEB | ¿Mismo presupuesto, menos carbono? |
|---|---|---|---|---|---|
| **One Click LCA** (FI) | ACV en la nube, 20+ integraciones BIM, Carbon Designer 3D (con generativo en Power Pack AI), LCC en Expert Pack AI, Sustainable Planner (calor, verde, agua), importación de itemizado con IA | Solo cotización (Business ≤5 proyectos/usuario/año; Expert Pack ≤20; Power Pack sin límite). Gratis: prueba 14 días, Planetary (10 materiales, A1-A3) | Alianza con Chile GBC (sept-2024); MINVU lo recomienda; B-green lo usa | Mide y compara; sin CAPEX como restricción; LCC mezcla ciclo de vida | Parcial |
| **EC3** (Building Transparency, ONG) | Base abierta de EPD y calculadora; meta "low or zero added cost" | Gratis | Global; cobertura de EPD chilenas no verificada | Sin optimización ni precios | Parcial |
| **Tally** (C.Scale desde 7-abr-2026) | ACV en Revit | Prueba 10 días y luego licencia (monto no publicado) | No verificada | Solo Revit; requiere BIM | No |
| **C.Scale** | Línea base ML con 6 parámetros y 3 escenarios en 10 min | Cuenta gratuita de organización (abr-2025); planes de pago no verificados | No verificada | Sin presupuesto ni precios locales | No |
| **Preoptima CONCEPT** (UK) | Optioneering de carbono temprano con estructura no lineal; compara retención/retrofit/reconstrucción | No encontrado | No | Datos UK; sin CAPEX | No verificado |
| **cove.tool / cove** (US) | Energía, luz, costo vs desempeño, carbono con EC3 | Cotización; sin prueba salvo educación | No verificada | Optimización costo-desempeño es de energía | Parcial |
| **Sefaira** (Trimble) | Energía y luz anuales | Suscripción anual (monto no obtenido) | Genérico | Sin carbono incorporado | No |
| **Autodesk Forma** | Sitio y edificio; sol, viento, ruido, carbono; Building Design (abr-2026) | Site Design US$700/año; Forma for Buildings US$1.000/año (≈ CLP 1.026.100 ≈ 24,7 UF); AEC Collection US$3.675/año | No verificada | Evalúa lo dibujado; sin CAPEX | No |
| **TestFit** | Cabida y rentabilidad generativa | Urban Planner US$75/mes; Site Solver desde US$15.000/año (≈ CLP 15,4 M ≈ 371 UF) | No | Sin carbono | No |
| **Giraffe** (AU) | Urbano con finanzas, IFC | Core US$45/mes; Teams US$1.500-2.250/usuario/año (fuentes discrepan) | No verificada | Cabida y finanzas | No |
| **Archistar** (AU) | Cumplimiento normativo y generativo | Basic A$95/mes; Pro A$345/mes; Nacional A$595/mes | No (solo datos de Australia) | Norma, no desempeño | No |
| **Arup ACT / PECC** | Carbono desde BIM, código abierto GPL-3.0 | Gratis | Genérico | Requiere BIM y Speckle | No |
| **Structural PANDA** (UK) | Miles de esquemas estructurales, costo vs carbono | No publicado; prueba de 2 semanas | No (Eurocódigos, costos UK) | Solo estructura | **Sí, en estructura (declarado)** |
| **Vitru** (AU) | Pareto costo-carbono por elemento | No encontrado | No | Escala elemento | Parcial |
| **Tangible** (US) | Revit/PDF → cantidades → EPD → carbono y costo | No encontrado | No | Taxonomías EE. UU. | Parcial |
| **Madaster** (NL) | Pasaporte de materiales | Starter €3.500/año (≈ CLP 3,88 M ≈ 94 UF) + €800 de alta; Medium €7.500; Premium €15.000 | No localizado | Caro por activo | No |
| **Huella Construcción** (CL) | Calculadora pública de carbono de ciclo de vida | Gratuita (anunciada) | Sí; piloto Araucanía | Solo mide | No |
| **ÁBACO-Chile** (CL) | Banco público de costos y carbono por partida | Gratuita | Sí; estado actual no verificado (portal de 2018) | Sin optimización | Parcial |
| **Consultoras CES/ACV** (CL) | ACV por proyecto, evaluación CES | Sin tarifas públicas | Sí | Manual; semanas | No verificado |

**Consultoras chilenas (CES).** 88 Limitada (294 procesos: 251 precertificaciones + 43 certificaciones), EBP Chile (114: 97 + 17) y Ecosustenta (103: 64 + 39) concentran 70% de las evaluaciones CES desde dic-2014 (CES, jun-2025). EBP además hace WbLCA para LEED y huella de carbono; B-green hace ACV A1-D con One Click LCA e IES-VE; Applus+ ofrece ACV con SimaPro u One Click LCA; Wiche Sustentabilidad ofrece huella de carbono y ACV ISO 14044. Un ACV internacional de edificio toma 3 a 6 semanas según Buro Happold (referencia de un solo caso). Ninguna publica tarifas.

**Sobre CES.** CES v1.1 cuantifica solo emisiones operacionales frente a un edificio de referencia; el alcance de ciclo de vida completo está en desarrollo (primero CES Aeropuertos). **CES Inmobiliario** (anunciada dic-2025; Manual v1.0 presentado en ENAMAC el 30-jul-2026) agrega una etapa de Registro para dar antecedentes al sector financiero, las categorías Resiliencia (incluye reducción de isla de calor) y Emisiones (huella de carbono contenida y en operación, voluntaria) y plan de residuos obligatorio; CES trabaja con BancoEstado para calibrar créditos de construcción verdes con mejor tasa. Su jefe de certificación afirma que podría incluso "salir más barato" desarrollar la obra: no hay cifras públicas que lo respalden.

**Estudio piloto MINVU (resumen ejecutivo, 4 págs.).** Sobre el edificio Goycolea 100 (precertificado CVS, sin BIM) recomienda RICS "Whole life carbon assessment" como método base para Chile y One Click LCA como software de más fácil implementación; **pide una herramienta gratuita semiprestacional tipo EDGE para iterar soluciones en etapas iniciales** (hueco que NETEO-ZEB puede ocupar, y que Huella Construcción cubre solo en parte), y que CVS suba la exigencia de valorización de RCD porque tiene impacto no menor en carbono.

### 2.2 ¿Alguien ofrece "mismo presupuesto, menos carbono"?

| Evidencia | Qué dice | Alcance | Clasificación | Observación |
|---|---|---|---|---|
| RMI + Skanska (2021) | −19% a −46% de carbono incorporado con <1% de sobrecosto; medidas más fuertes: optimizar dosificación del hormigón, terminaciones de bajo carbono, aislación de bajo carbono | 3 edificios del Noroeste del Pacífico de EE. UU. | C | RMI lo llama "evidencia anecdótica fuerte". El CLF cita 24%-46%: inconsistencia entre fuentes |
| Tesis U. de Chile sobre Echeverría Izquierdo (2024) | −13,86% de GEI con +0,61% del costo del ítem | 1 proyecto, 1 ítem (compras) | B (tesis) | Único dato chileno hallado con carbono y costo juntos; **no es costo cero** |
| CLF-BC, Surrey | −14,1% en carbono del hormigón (análisis direccional con EC3) | Proyecto cancelado | C | |
| Cenamad (FONDEF ID20I10312) | Losas industrializables de madera y hormigón-madera: −40% peso, −10% masa sísmica, −10% a −15% costo de obra gruesa, hasta −50% de residuos | Proyecto de I+D chileno | C | Anuncio del proyecto, no auditado |
| Structural PANDA | Hasta −70% carbono y −20% costo | 1 laboratorio de 4 pisos, solo estructura | C | Declaración del proveedor |
| EC3 / Building Transparency | "Target specifications for low or zero added material cost"; 30%+ de reducción donde hay EPD | Global | C | Declaración del proveedor |
| **Contraevidencia** | UNAB 2019: hormigón armado 10,2% más barato que CLT en edificio de 6 pisos (CLT ahorra un mes); UdeC 2025: hipótesis de +25% de costo y −40% de plazo para CLT (resultado no capturado); Meridian Water: reuso de acero descartado por costo y plazo | Chile (CLT) / UK (acero) | B / C | La madera masiva y el reuso **no son automáticamente neutros** |

Conclusión: la tesis ZEB tiene respaldo anecdótico serio y una gran ventana (nadie vende la restricción dura de CAPEX en Chile), pero **NETEO debe demostrarla con datos chilenos** (un itemizado real y precios), porque hoy la única cifra local es de una tesis.

### 2.3 Ecosistema chileno de medición que NETEO-ZEB debe respetar

- **Huella Construcción:** lanzada el 14-abr-2026 en la CChC La Araucanía; 50 proyectos CES de piloto; normaliza cubicaciones e itemizados con nomenclaturas distintas a un estándar común (avance mostrado en Edifica 2026); estima con lo que haya (si solo hay estructura, mide esa partida); resultados preliminares muestran el peso del carbono incorporado en edificios ya eficientes; datos migrables a la Global Building Database Initiative. Línea base nacional de carbono apuntada a **2027** (Hoja de Ruta de Huella de Carbono 2030). La Estrategia Climática de Largo Plazo exige que todas las edificaciones nuevas alcancen emisiones netas cero al 2050.
- **ÁBACO-Chile (UBB/Corfo/MOP/MDS):** banco público con costo y parámetros ambientales por partida. Su portal indica "2018": hay que **verificar si el banco sigue vivo y descargable** antes de depender de él.
- **Declaraciones de producto (EPD/DAP):** el International EPD System tiene EPD de empresas chilenas; MINVU reconoce que falta una base nacional de desempeño ambiental de productos y pide incentivar DAP de los productos más usados.

### 2.4 Economía circular

| Tema | Hallazgo | Fuente (clasif.) |
|---|---|---|
| Volumen de RCD | ≥7,0-7,46 Mt/año solo vivienda (proyección 2023, MINVU 2019); el MMA estima al menos 20 Mt/año totales; 34% de los residuos sólidos; la RM genera 1.151.299 m³/año (41% del país) y tiene 931 sitios de disposición no autorizados; nueve regiones sin lugares autorizados (2020) | Hoja de Ruta RCD (B); MMA (B); Delphi RM (B) |
| Metas | 70% de valorización al 2035 (30% estimado al 2025); 100% de obras nuevas con plan de gestión de RCD | Hoja de Ruta RCD 2035 (B) |
| Red ECC | Proyecto BID (seleccionado entre 162 propuestas) con Construye2025, Corfo, Gobierno de Santiago, CDT y CChC; piloto en la RM; presentación del modelo de red territorial de RCD convocada para fines de oct-2026 (aviso del 19-oct-2026) | Construye2025, Red ECC (C) |
| REM Circular | Foto de un trabajador → visión computacional cuantifica excedentes → emparejamiento con demanda local; trazabilidad para Ley REP/ESG | Green Product Award (C) |
| Pasaporte P+ | Chile GBC + CTEC, cinco partidas, piloto con Falabella, Aceros AZA y Volcán; el sitio de CTEC lo marca "En desarrollo / Por validar" | CTEC, Chile GBC (C) |
| Madaster | €3.500-15.000/año según plan | Madaster (C) |
| Mercados de reuso | EME (suscripción B2B), Salvoweb, Material Reuse Portal, HTS Stockmatcher (acero, gratis); 50 plataformas en NO de Europa en 4 tipologías | ASBP, IOP 2025 (B/C) |
| Diseño para desmontaje | No encontré cifras chilenas; el CES y la T-MAS piden plan de residuos (PGRCD) y declaración en SINADER | CES Inmobiliario, T-MAS (B) |
| Demolición como fuente | Meridian Water: 1.100 t de acero en 8 galpones, 720 t reutilizables estimadas, descartado por mayor tiempo y costo y por acero anterior a 1970 (no cumple protocolo P427) | ASBP (C) |

Para NETEO-ZEB: el reuso solo debe entrar como medida presupuesto-neutra **con cotización de un comprador/proveedor real**; si no, queda en la columna de beneficios potenciales.

### 2.5 Financiamiento

**Hipotecarios verdes (Chile GBC, nov-2026; sitios de los bancos).**

| Institución | Producto / requisito | Nota |
|---|---|---|
| BancoEstado | EcoVivienda: CEV D o superior; hasta 90% de financiamiento; plazos 8-30 años; con subsidio, vivienda de UF 2.000-2.600 | Respaldado por préstamo del BEI (EUR 200 M) |
| BICE | "BICE más Verde": CEV C o superior | Bonifica tasación y estudios legales |
| BCI | CEV A o B y proyecto aprobado por su Gerencia de Sostenibilidad | Tasa desde 3,72% (ago-2025) y descuento en gastos operacionales |
| Coopeuch | Proyectos sustentables en convenio | Hasta 90% de financiamiento, 30 años |
| Santander | CVS, CEV A+/A/B, LEED Silver o superior, EDGE o Passivhaus | Tasa fija hasta 30 años; bono verde de JPY 8.000 MM (≈ US$53 M) en 2023 para hipotecas verdes |
| Hipotecaria Security | CEV B o superior | Cartera administrada por BICE Hipotecaria desde ene-2026 (por confirmar) |
| Scotiabank | Proyectos sustentables con CEV, en convenio con inmobiliarias | Hasta 89%, gracia de 6 meses, gastos operacionales $0 |
| Itaú | Sin requisito de certificación verde para hipotecario residencial | Marco de Financiamiento Sostenible (jul-2025, "Strong" de S&P) alineado con T-MAS |

- **Magnitud del descuento:** no la publican los bancos. Un blog de una inmobiliaria habla de "hasta 0,3 puntos porcentuales" (fuente D/E, comercial). BCI publica un piso de tasa, no un descuento. No usar cifras de rebaja en el MVP sin cotización.
- **Todos premian CEV (operacional), ninguno carbono incorporado.** La CEV es obligatoria para obra nueva desde oct-2025 según El Diario Inmobiliario/Transsa (fuente C; **Z08 debe confirmarlo en la norma**).
- **Taxonomía T-MAS (Hacienda, 29-may-2025; fuente B).** Para *construcción de nuevas edificaciones residenciales*: (a) en diseño, precalificación CEV B o mejor, o LEED hasta v4.1 Silver, EDGE Advanced, Minergie o CVS, y declarar emisiones operacionales B6; (b) en construcción, al menos uno de: documentar maquinaria de baja emisión (Decreto 39 MMA) o reportar A1-A3 con DAP de al menos 2 materiales estructurales y 2 de otros elementos; (c) No Hacer Daño Significativo: reglamentación térmica OGUC 4.1.10, calefacción sin biomasa en zona urbana, refrigerantes (DS 3/2019); (d) economía circular: DAP de al menos un producto instalado o documentar % de industrialización (prefabricados, madera, acero, BIM, etc.), y en obra un PGRCD con declaración en SINADER. En esta primera versión la contribución sustancial solo se evalúa para Mitigación y Adaptación.
- **Bonos verdes:** Chile fue el primer país de las Américas en emitir bonos verdes soberanos (2019); el marco se actualizó en 2026; el aporte de DA MOP (edificación certificada CES) fue 38% de ~US$4.250 M en la emisión de 2021 (según CES); Parque Arauco emitió US$42 M en 2025 (primera emisión verde del retail inmobiliario de Sudamérica, según La Tercera). Hay inmobiliarias emitiendo o preparando bonos con respaldo T-MAS/ICMA (sin cifras).
- **Mercados de carbono.** El Sistema de Compensación de Emisiones (SCE, Ley 20.780 art. 8 modificada por Ley 21.210; DS 4/2023 MMA) permite a contribuyentes del impuesto verde compensar emisiones gravadas con certificados de proyectos aprobados por el MMA que sean adicionales a sus obligaciones legales, medibles, verificables y permanentes; para MP, NOx y SO₂ el proyecto debe estar en la misma zona. Programas externos reconocidos: VCS, MDL, Gold Standard, Cercarbono, BioCarbon; ciclo 1 (2023): 260 mil tCO₂e; ciclo 2 (2024): 4,4 MtCO₂e (IETA). **Por qué no aplica a un edificio** (mi análisis, fuente D): el comprador es un emisor gravado y el certificado exige una metodología aprobada y verificación externa; una reducción de carbono incorporado es contra un diseño hipotético, con adicionalidad débil porque el desarrollador la adopta sin sanción legal y quizá con ahorro; y las toneladas de un edificio (decenas a cientos) no cubren los costos de validación y verificación. No encontré metodología chilena que reconozca reducciones de carbono incorporado en edificación.
- **Seguros.** No encontré productos de seguro "verde" para edificación en Chile (Chubb Climate+ en Chile apunta a asegurar actividades de construcción ambiental, no a descuentos por diseño). Referencias internacionales: GBCE-ASEFA en España otorga bonificación en el seguro decenal de obra nueva a proyectos certificados VERDE/DGNB o alineados con la taxonomía europea (nov-2026); Travelers (EE. UU.) ofrece hasta 5% de descuento a viviendas LEED. Por ahora es una **oportunidad no explotada**, no un beneficio que se pueda afirmar en Chile.
- **Plusvalía verde (valorización).** Transsa: +3% a +7% en tasaciones de viviendas con eficiencia energética y 10%-15% de venta/arriendo más rápido (con CEV obligatoria desde oct-2025). Metaanálisis: 4,3% ± 0,6% (más de 20 estudios, Brown et al.) y 4,2% (66 documentos, Cespedes-Lopez et al., 2019). Estudios chilenos (Encinas et al.): sin efecto en los proyectos más baratos, efecto relevante en ingresos medios, hasta +15% en algunos segmentos de Santiago; en una encuesta de valoración contingente en Santiago, una proporción significativa de los encuestados estaba dispuesta a pagar más que el costo de la inversión en eficiencia energética. **Ninguno de estos estudios mide carbono incorporado**; es premio por eficiencia y certificado.
- **Regla ZEB:** ninguno de estos beneficios puede reducir el CAPEX ni financiar una mejora. Posible excepción: reducción del costo financiero de construcción por créditos verdes (CES Inmobiliario/BancoEstado). Es costo de financiamiento del proyecto, no de obra: **mostrar aparte y solo con cotización del banco.**

### 2.6 Biomateriales y materiales emergentes con presencia en Chile

| Material | Estado en Chile | Evidencia de costo | Semáforo ZEB | Fuente (clasif.) |
|---|---|---|---|---|
| Hormigón con adiciones (cenizas, escoria, puzolana; NCh 148, NCh 170) | Disponible; riesgo de suministro de cenizas por cierre de centrales a carbón; fraguado y ganancia de resistencia más lentos | No cuantificada aquí (Z01/Z02) | Verde-amarillo | E3 Ingeniería (C) |
| CarbonCure (CO₂ en el hormigón) | Polpaico BSA licenció en 2021; instalado en Lonquén y La Divisa; meta >60% del hormigón de la RM en 2022; inversión US$100 mil por planta | No verificada; magnitud de reducción por m³ no verificada aquí | Verde-amarillo | Polpaico, DF (C) |
| Cemento LC³ | Estudios (CEDEUS, IDIEM; memoria UTFSM-GIZ); reducción de hasta 40% de la huella del cemento según E3; no encontré oferta comercial | — | Rojo para MVP | E3, GIZ (C) |
| CLT y madera laminada de pino radiata | Arauco Hilam fabrica CLT de 60-280 mm (hasta 13,5 × 3,4 m); NCh 433 se actualiza para incluir madera masiva (nov-2025) | UNAB 2019: hormigón 10,2% más barato; UdeC 2025 plantea +25% de costo y −40% de plazo (hipótesis) | Amarillo-rojo en neutralidad; losas híbridas amarillo (Cenamad −10-15% obra gruesa, declarado) | Arauco, CIM UC, tesis (B/C) |
| Quincha liviana / paja-barro | Estudios ante normas chilenas permiten ingresar en cualquier DOM y a SERVIU; paneles de paja con certificación IDIEM F120 (ficha del proveedor); requieren estructura resistente | No verificada | Amarillo (nicho, vivienda baja) | MINVU (B), Strawbox (C) |
| Tierra cruda / adobe | No hay norma para obra nueva de tierra cruda (solo reparación de patrimonio) | — | Rojo | Hábitat Sustentable 2016 (B; antiguo) |
| Cáñamo (hempcrete, fibra) | Proyectos de I+D (Cenamad, Corfo/UDT, Arquifonía 2025); cultivo requiere autorización del SAG bajo la Ley 20.000 (DS 867/2007) y solicitud con 4 meses de antelación; marco para cáñamo industrial descrito "en evaluación" por una fuente secundaria | — | Rojo | Cenamad, SAG, CannaTech (B/C) |
| Micelio | Proyecto UTEM 2025 y Hypha (Maule); "altos costos y ausencia de normativas" | — | Rojo | UTEM, Hypha (C) |
| Panel aislante de paja (Paille Panel) | Constructora Ayma, Peñalolén; Corfo (CLP 33.333.333, 2024-2025); capacidad inicial instalada | No publicada | Amarillo | Gedes/Corfo (C) |

Un estudio de ÁBACO comparó muro de pino radiata y muro de hormigón armado y concluyó que los indicadores ambientales del segundo superan "casi 70 veces" los del primero (comparación muro contra muro; magnitud sospechosa, método no verificado: no usar la cifra sin revisión).

### 2.7 Tecnologías

- **Diseño generativo:** One Click LCA (generativo estructural en Power Pack AI), Preoptima, Structural PANDA, TestFit (solo plan Site Solver). Madurez alta en el exterior; ninguna con normas ni precios chilenos.
- **IA para ACV:** el patrón dominante es *LLM para mapear partidas a EPD + cálculo determinista*. One Click LCA ofrece importación con IA que produce un archivo de revisión y advierte que "no es un ACV final"; Buro Happold construyó un flujo LLM + Materials API; 2050 Materials ofrece una API de "Best Match" con puntaje de confianza. Evidencia de precisión: un benchmark académico (Sust. Prod. Consum., 23-nov-2026) con Qwen2.5-7B logró 67,9% de selección exacta de proceso en 28 casos frente a 39,3% de un recuperador clásico, y 23 de 35 filas de un edificio dependieron de entradas no verificadas. **Conclusión:** el LLM sugiere y un humano revisa; el cálculo nunca depende del LLM (coincide con el principio de DISENO §5).
- **Lectura de planos con visión:** Togal.AI (US$299 por asiento/mes ≈ CLP 306.800), Kreo (precio por asiento), Beam AI (desde US$8.000/año por oficio según un comparador). "La IA cuenta, tú sigues poniendo el precio." Útil, pero fuera del MVP; el itemizado Excel/IFC da mejor relación esfuerzo/valor.
- **Gemelos digitales:** no encontré evidencia de que un gemelo digital cambie una decisión de carbono por sí mismo (AccessChile 09 ya advirtió que el término está sobreusado en Chile). Riesgo de adorno.
- **Verificación en obra con fotos:** OpenSpace y Buildots verifican avance físico y no la especificación; REM Circular ya usa una foto para cuantificar excedentes. Hueco: verificar guías de despacho/certificados del hormigón para pasar de "carbono diseñado" a "as-built".

### 2.8 Fuentes de información poco convencionales

| Fuente | Qué trae | Acceso verificado | Uso en ZEB | Clasif. |
|---|---|---|---|---|
| **INE, permisos de edificación georreferenciados** (versión 21-jul-2026) | 11 variables: región, comuna, año, unidades, pisos, destino (glosa y HABITACIONAL/NO HABITACIONAL/MIXTO), superficie (m²), precisión; 163.486 registros válidos 2010-2025 (p. ej. 9.274 en 2025); capitales regionales, provinciales y comunas >50 mil habitantes; GDB/SHP | Ficha PDF descargada y leída (HTTP 200). **No** trae materialidad ni número de permiso (INE eliminó el número desde 2020) | Dimensionar el mercado de obra nueva por comuna/destino; semilla de tipologías; no sirve para enlazar con DOM | B |
| INE y MINVU, estadísticas de permisos | Oct-2026: superficie autorizada −7,4% interanual; vivienda obra nueva −6,9%; MINVU publica series 2002-oct-2026 | Páginas consultadas | Contexto: un mercado que cae empuja a cuidar el CAPEX | A/B |
| **SII, detalle catastral** (rol semestral) | Por línea de construcción: material estructural (código), calidad (código), año, superficie, destino, pisos; avalúo fiscal | Estructura de archivo descargada del SII; el rol nacional viene en texto de ancho fijo de 3 GB. **catastral.cl** (Tremen) lo vende procesado: 0,5-1 UF por comuna, API/MCP 1 UF/mes, plataforma 3 UF/mes; licencia gratuita no comercial para academia/ONG/gobierno | Estimar stock existente y carbono almacenado (F08) | B (SII) / C (reventa) |
| **MINVU, Res. exenta 2.016** (30-dic-2025; DO 8-ene-2026) | Valores unitarios $/m² por clasificación estructural (A acero, B hormigón armado, C-D albañilería, E madera, F adobe...) y categoría 1-5 (1T 2026, base ene-2025). Ej.: B-3 $296.572/m²; A-3 y C-3 $259.511; E-3 (madera) $185.333; F-3 $129.746 | Descargada y leída (requirió User-Agent y Referer; sin ellos devuelve HTML) | **Solo relaciones entre sistemas** (E-3 vale 0,62 de B-3), nunca costo de mercado: son valores administrativos para derechos municipales | B |
| **ChileCompra / Mercado Público** | API con ticket (Clave Única); descarga OCDS en CC0 desde 2022 (actualizada a nov-2026; API lenta); licitaciones con indicador de "Obras", monto estimado e ítems codificados UNSPSC | Página de descargas OCDS cargó como aplicación de JavaScript sin enlaces (1 KB); API no probada (exige registro) | Para licitaciones de obra el **itemizado de partidas suele ir en bases adjuntas**, no en campos estructurados (inferencia mía); la nueva API de 2026 prometía incluir adjuntos (estado no verificado) | A |
| **SEIA / e-SEIA** | Buscador con exportación a Excel (29.202 proyectos en el instantánea consultada), DIA/EIA y adendas en PDF, capas SIG | Servicio ArcGIS `ProyectosSEIA/MapServer`: **HTTP 500 en dos pruebas (2026-12-05)**; el buscador sí aparece indexado | Las "descripciones de proyecto" de DIA/EIA suelen traer superficies y obras principales; cubicaciones de material no verificadas; extracción pesada | B/E |
| **Catálogos de proveedores** | Fichas técnicas con dimensiones y certificaciones (Arauco Hilam CLT, Strawbox, plantas de hormigón de Polpaico) | Páginas leídas | Alimentar el catálogo de alternativas con atributos reales; **no encontré listas de precios abiertas** | C |
| **Base de proyectos CES** | Lista de proyectos en proceso, precertificados y certificados; Huella Construcción trabaja con esos datos | Sitio CES leído (no se descargó el listado) | Posible fuente de casos reales y contactos | B |

### 2.9 Las 15 funcionalidades candidatas, ordenadas

Score = Impacto×0,35 + Creatividad×0,25 + Funcionalidad×0,25 + Implementación técnica×0,15 (notas 1-10; en "Técnica", 10 = muy fácil). Las notas son **juicio del agente** (tipo estimado, confianza baja a media) y se explican en `data/feature_candidates_scored.json`.

| # | Funcionalidad | Impacto | Creatividad | Funcionalidad | Técnica | **Score** | Qué la hace valiosa o riesgosa |
|---|---|---|---|---|---|---|---|
| 1 | **F01** Motor de sustituciones con presupuesto neutro | 9 | 7 | 9 | 6 | **8,05** | Es la propuesta de valor; el cuello de botella es el precio chileno por alternativa |
| 2 | **F04** Prueba de neutralidad (auditoría por cambio + probabilidad de CAPEX neutro) | 8 | 8 | 8 | 7 | **7,85** | Ataca la credibilidad del "cero costo"; ningún competidor visto publica probabilidad |
| 3 | **F02** Itemizado → carbono con IA y revisión | 8 | 6 | 9 | 7 | **7,60** | Evita depender de BIM; LLM solo propone |
| 4 | **F05** Libro de dos columnas (CAPEX vs beneficios) | 7 | 7 | 8 | 9 | **7,55** | Hace regla de interfaz la restricción dura del briefing |
| 5 | **F06** Elegibilidad financiera: T-MAS, CEV, hipotecario verde, CES Inmobiliario | 7 | 8 | 8 | 7 | **7,50** | Nuevo (T-MAS 2025); sin tasa cuantificada públicamente |
| 6 | **F03** IFC → cubicación → costo y carbono | 8 | 5 | 8 | 7 | **7,10** | Paridad con competidores; ya parcial en el repo |
| 7 | **F07** RFQ de bajo carbono con precios reales | 7 | 7 | 7 | 6 | **6,85** | Convierte supuesto en cotización |
| 8 | **F14** Semáforo de materiales emergentes | 6 | 6 | 7 | 9 | **6,70** | Barato y evita greenwashing |
| 9 | **F08** Stock existente y retrofit vs demolición (catastro SII) | 7 | 7 | 6 | 6 | **6,60** | Respalda "no demoler" con dato abierto |
| 10 | **F13** Optimizador generativo de grilla/espesores | 8 | 7 | 6 | 3 | **6,50** | Alto potencial, riesgo estructural/sísmico |
| 11 | **F12** Lectura de planos PDF con visión | 8 | 6 | 6 | 4 | **6,40** | Amplía alcance; paridad con takeoff |
| 12 | **F15** Benchmark kgCO₂e/m² con p10-p90 y exportación a Huella Construcción/EC3 | 6 | 5 | 7 | 7 | **6,15** | La línea base chilena aún no existe |
| 13 | **F11** Verificación con fotos/OCR de guías de despacho | 6 | 8 | 5 | 5 | **6,10** | Nicho sin competidor visto |
| 14 | **F10** Pasaporte de materiales exportable | 5 | 5 | 6 | 7 | **5,55** | "Madaster gratis", poco diferencial |
| 15 | **F09** Plan de demolición y banco de materiales recuperables | 6 | 6 | 5 | 4 | **5,45** | Depende de oferta/demanda local; integrar con REM |

---

## 3. Fuentes verificadas

Clasificación: A oficial estructurado directo · B oficial que requiere extracción · C abierto no oficial o declaración de proveedor · D estimado o inferido · E inaccesible o incompleto.

| # | Fuente | Organismo | URL exacta | Clasif. | Consulta |
|---|---|---|---|---|---|
| 1 | Pricing de diseño y construcción | One Click LCA | https://oneclicklca.com/pricing/design-and-construction-pricing | C | 2026-12-05 |
| 2 | One Click LCA pricing: what is published | Hedgehog (terceros) | https://www.hhc.earth/knowledge-base/articles/one-click-lca-pricing | C | 2026-12-05 |
| 3 | Early design decarbonization | One Click LCA | https://oneclicklca.com/software/design-construction/early-design-decarbonization | C | 2026-12-05 |
| 4 | Alianza One Click LCA – Chile GBC | One Click LCA | https://oneclicklca.com/en/resources/press-release/one-click-lca-chilegbc-partner-to-advance-sustainable-construction | C | 2026-12-05 |
| 5 | BoM AI Import | One Click LCA | https://help.oneclicklca.com/en/articles/754530-bill-of-materials-ai-import | C | 2026-12-05 |
| 6 | Caso Buro Happold | One Click LCA | https://oneclicklca.com/en/resources/case-studies/how-buro-happold-is-scaling-whole-life-carbon-assessments-with-ai | C | 2026-12-05 |
| 7 | EC3 tool y 5 años de EC3 | Building Transparency | https://www.buildingtransparency.org/tools/ec3/ ; https://www.buildingtransparency.org/happy-birthday-were-celebrating-five-years-of-ec3/ | C | 2026-12-05 |
| 8 | C.Scale adquiere Tally; FAQ Tally 2.0 | Building Transparency; C.Scale | https://www.buildingtransparency.org/c-scale-acquires-tally/ ; https://www.cscale.io/insights/faqs-on-c-scale-tally-integration | C | 2026-12-05 |
| 9 | Preoptima CONCEPT y FAQ | Preoptima | https://www.preoptima.com/concept ; https://www.preoptima.com/faqs | C | 2026-12-05 |
| 10 | cove (carbono incorporado) | cove | https://cove.inc/products/embodied-carbon/ | C | 2026-12-05 |
| 11 | Sefaira | Trimble | https://sketchup.trimble.com/en/products/sefaira | C | 2026-12-05 |
| 12 | Precios AEC Collection / Forma | Autodesk; ArchiGen | https://www.autodesk.com/collections/architecture-engineering-construction/architects ; https://archigenai.com/autodesk-forma-ai-architects-2026.html | C | 2026-12-05 |
| 13 | TestFit pricing | TestFit | https://www.testfit.io/pricing | C | 2026-12-05 |
| 14 | Archistar pricing | Archistar | https://www.archistar.ai/pricing/ | C | 2026-12-05 |
| 15 | AI masterplan generators (Giraffe) | Archipractica | https://archipractica.ai/tools/ai-masterplan-generators/ | C | 2026-12-05 |
| 16 | Arup ACT | OSArch Wiki | https://wiki.osarch.org/a-carbon-tool-act/ | C | 2026-12-05 |
| 17 | Structural PANDA | Structural Panda | https://www.structuralpanda.co.uk/software/ | C | 2026-12-05 |
| 18 | Vitru; Tangible | Vitru; YesPress | https://vitru.app/ ; https://yespress.io/tangible | C | 2026-12-05 |
| 19 | Madaster pricing | Madaster | https://madaster.com/pricing/ | C | 2026-12-05 |
| 20 | RMI: Reducing Embodied Carbon in Buildings | RMI | https://rmi.org/app/uploads/dlm_uploads/2021/08/Embodied_Carbon_full_report.pdf | C | 2026-12-05 |
| 21 | Estrategia de diferenciación para Echeverría Izquierdo (memoria de título) | Univ. de Chile | https://repositorio.uchile.cl/handle/2250/204059 | B | 2026-12-05 |
| 22 | Huella Construcción en Edifica 2026 | Instituto de la Construcción | https://www.iconstruccion.cl/2026/11/10/huella-construccion-presento-en-edifica-2026-sus-avances-para-ampliar-la-medicion-del-carbono-en-edificaciones/ | C | 2026-12-05 |
| 23 | Resumen ejecutivo Piloto Cálculo de Huella CO₂ Residencial | MINVU | https://www.minvu.gob.cl/wp-content/uploads/2025/11/2176-2179-Doc-expediente-recibido-etapas-previas-Resumen-Ejecutivo_Piloto-HdC.pdf | B | 2026-12-05 |
| 24 | ÁBACO-Chile | UBB / Corfo / MOP | https://abacochile.cl/ | C | 2026-12-05 |
| 25 | Las tres evaluadoras de CES | CES | https://www.certificacionsustentable.cl/las-tres-evaluadoras-que-han-marcado-la-pauta-en-los-10-anos-de-ces/ | B | 2026-12-05 |
| 26 | CES Inmobiliario (varios) | CES | https://www.certificacionsustentable.cl/ces-inmobiliario-una-version-ajustada-al-sector-y-conectada-con-financiamiento-verde/ ; https://www.certificacionsustentable.cl/certificacion-edificio-sustentable-presento-manual-ces-inmobiliario-en-enamac-2026/ | B | 2026-12-05 |
| 27 | CES y la contribución a los bonos verdes | CES | https://www.certificacionsustentable.cl/ces-y-la-contribucion-a-los-bonos-verdes/ | B | 2026-12-05 |
| 28 | B-green, EBP, Applus+ (servicios de ACV) | Consultoras | https://www.b-green.cl/consultoria/analisis-del-ciclo-de-vida- ; https://www.ebp.global/cl-es/especialidades/entorno-construido-sustentable/huella-de-carbono ; https://www.applus.com/cl/es/what-we-do/service-sheet/an%C3%A1lisis-del-ciclo-de-vida-(acv) | C | 2026-12-05 |
| 29 | Reporte Estado de Finanzas Sostenibles en Construcción (Ch, Ar, Ur), nov-2026 | Chile Green Building Council | https://www.chilegbc.cl/assets/images/documentos/Reporte%20Estado%20de%20finanzas%20sostenibles%20en%20construccion%20(Ch,%20Ar,%20Ur).pdf | C | 2026-12-05 |
| 30 | Taxonomía T-MAS (documento completo, 442 págs.) | Ministerio de Hacienda | https://data.sbfnetwork.org/sites/default/files/2025-10/2025.05.29%20-%20Sistema%20de%20Clasificacion%20T-MAS%20VF%20%281%29.pdf | B | 2026-12-05 |
| 31 | Hipotecarios verdes (BCI, Scotiabank, Santander) | Bancos | https://www.bci.cl/personas/credito-hipotecario/credito-hipotecario-verde ; https://www.scotiabankchile.cl/credito-hipotecario/proyectos-sustentables ; https://saladecomunicacion.santander.cl/noticias/negocios/detalles/santander-lanza-credito-hipotecario-verde-hasta-30-anos-para-viviendas-sustentables | C | 2026-12-05 |
| 32 | EcoVivienda BancoEstado | Ministerio de Energía | https://pfinanciamiento.minenergia.cl/?financiamiento=ecovivienda | B | 2026-12-05 |
| 33 | El "efecto verde" (Transsa) | El Diario Inmobiliario | https://eldiarioinmobiliario.cl/noticias/el-efecto-verde-que-impulsa-el-mercado-inmobiliario-viviendas-mas-valiosas-ventas-rapidas-y-creditos-preferenciales/ | C | 2026-12-05 |
| 34 | Green premium meta-análisis (Brown et al.); EPC meta-análisis | Academia | http://martinjohnbrown.net/wp-content/uploads/2016/02/green-premium-metaanalysis-2015-10-24-for-researchgate.pdf ; https://www.mdpi.com/2071-1050/11/22/6303 | B | 2026-12-05 |
| 35 | Atributos sustentables en el mercado inmobiliario (Encinas et al.) | La Tercera; Hábitat Sustentable | https://www.latercera.com/pulso/los-atributos-sustentables-llegan-al-mercado-inmobiliario/ ; https://doi.org/10.5821/ace.12.35.5141 | C/B | 2026-12-05 |
| 36 | Sistema de Compensación de Emisiones: preguntas frecuentes; Ley 21.210 | MMA; BCN | https://portalcompensaciones.mma.gob.cl/preguntas-frecuentes/ ; https://www.bcn.cl/leychile/Navegar?idNorma=1142667&idParte=10103172&idVersion=2024-11-01 | B | 2026-12-05 |
| 37 | IETA: Chile, instrumentos de mercado | IETA | https://www.ieta.org/uploads/wp-content/Resources/Busines-briefs/2025/IETA_Business_ChileFinal-finalAug2025.pdf | C | 2026-12-05 |
| 38 | GBCE y ASEFA (seguro decenal); Travelers (descuento LEED) | GBC España; Travelers | https://gbce.es/gbce-y-asefa-unen-fuerzas-para-impulsar-la-sostenibilidad-en-el-sector-de-la-edificacion/ ; https://sustainability.travelers.com/drivers-of-sustained-value/climate-strategy/products-services | C | 2026-12-05 |
| 39 | Hoja de Ruta RCD Economía Circular 2035 | MINVU / Construye2025 | https://www.minvu.gob.cl/wp-content/uploads/2021/04/HOJA-DE-RUTA-RCD-ECONOMIA-CIRCULAR.pdf | B | 2026-12-05 |
| 40 | Red ECC; REM Circular | Red ECC; Green Product Award | https://www.redecc.cl/ ; https://www.gp-award.com/es/projects/REMCircular-Construction-AI | C | 2026-12-05 |
| 41 | Pasaporte de Materiales P+ | Chile GBC / CTEC | https://pasaportemateriales.cl/ ; https://ctecinnovacion.cl/proyectos-parque-innovacion/plataforma-pasaporte-de-materiales/ | C | 2026-12-05 |
| 42 | Plataformas de reuso; caso Meridian Water | ASBP | https://asbp.org.uk/article/reuse-digital-platforms-and-physical-hubs ; https://asbp.org.uk/case-studies/meridian-water | C | 2026-12-05 |
| 43 | Tendencias en hormigón de bajo carbono en Chile | E3 Ingeniería | https://www.e3ingenieria.cl/blog/posts/tendencias-en-hormigon-de-bajo-carbono-alternativas-al-cemento-portland-disponibles-en-chile | C | 2026-12-05 |
| 44 | Polpaico y CarbonCure | Polpaico; DF | https://www.polpaicosoluciones.cl/noticia/polpaico-bsa-fue-protagonista-de-edifica-2022/ ; https://www.df.cl/df-lab/sostenibilidad/polpaico-producira-hormigon-que-encapsula-carbono-para-reducir-sus | C | 2026-12-05 |
| 45 | CLT vs hormigón: Zurita (UNAB 2019); Sepúlveda (UdeC 2025) | Universidades | https://repositorio.unab.cl/items/e4cacf82-7823-4ba2-af8c-04c9591b8f5d ; https://doi.org/10.29393/tmudec-64sf1cc64 | B | 2026-12-05 |
| 46 | Catálogo CLT Hilam; NCh433 y madera | Arauco; CIM UC | https://arauco.com/hilam/wp-content/uploads/sites/29/2025/06/Catalogo_Hilam_2025.pdf ; https://madera.uc.cl/noticias/cinco-claves-para-entender-la-nch433-y-su-actualizacion-para-la-construccion-en-madera | C | 2026-12-05 |
| 47 | Construcción en quincha liviana | MINVU | https://csustentable.minvu.gob.cl/wp-content/uploads/2020/03/CONSTRUCCION_CON_QUINCHA_LIVIANA_1a_edicion.pdf | B | 2026-12-05 |
| 48 | Cáñamo: solicitud de siembra; hempcrete (Cenamad) | SAG; Cenamad | https://www.sag.gob.cl/ambitos-de-accion/solicitud-siembra-cannabis ; https://cenamad.cl/development-of-lightweight-and-sustainable-concrete-from-chilean-forest-fiber-waste-and-hemp-fiber-waste-and-assessment-of-its-potential-as-structural-and-non-structural-material-in-timber-buildings-a/ | B/C | 2026-12-05 |
| 49 | Micelio (UTEM, Hypha) | UTEM; Hypha | https://genero.utem.cl/wp-content/uploads/2026/07/Segeur.pdf ; https://hypha.cl/materiales/ | C | 2026-12-05 |
| 50 | Losas industrializables de baja huella de carbono | Cenamad | https://cenamad.cl/proyecto-de-losas-industrializables-de-baja-huella-de-carbono-cerrara-con-evento-online/ | C | 2026-12-05 |
| 51 | Togal, Pilars, SkillMammoth (takeoff IA) | Proveedores/terceros | https://www.togal.ai/blog/best-estimating-software-for-construction-takeoffs ; https://pilars.ai/how-much-does-takeoff-software-cost | C | 2026-12-05 |
| 52 | LLM para cribado de carbono incorporado | Sustainable Production and Consumption | https://doi.org/10.1016/j.spc.2026.11.008 | B | 2026-12-05 |
| 53 | OpenSpace; Buildots | Proveedores | https://www.openspace.ai/pricing/ ; https://www.4analytics.com/compare/buildots-vs-openspace/ | C | 2026-12-05 |
| 54 | INE: ficha de permisos de edificación georreferenciados | INE | https://geodatos.ine.cl/Geografia_APPS/Fichas_GDA/Ficha_base_datos_PE_2010_2doSemestre2025.pdf | B | 2026-12-05 |
| 55 | INE: permisos de edificación; MINVU Centro de Estudios | INE; MINVU | https://www.ine.gob.cl/estadisticas-por-tema/industria-energia-y-construccion/permisos-de-edificacion ; https://centrodeestudios.minvu.gob.cl/resultados/?_sft_categoria_repositorio=estadisticas | A/B | 2026-12-05 |
| 56 | SII: estructura de detalle catastral; catastral.cl | SII; Tremen | https://www.sii.cl/bbrr/descargas/estructura_detalle_catastral.pdf ; https://catastral.cl/ | B/C | 2026-12-05 |
| 57 | Resolución exenta 2.016: valores unitarios de construcción 2026 | MINVU (Diario Oficial) | https://www.diariooficial.interior.gob.cl/publicaciones/2026/01/08/44343/01/2750584.pdf | B | 2026-12-05 |
| 58 | ChileCompra: API, datos abiertos y consulta pública de APIs; OCDS | ChileCompra; Open Contracting Partnership | https://www.chilecompra.cl/api/ ; https://data.open-contracting.org/es/publication/144 ; http://www.chilecompra.cl/wp-content/uploads/2026/01/2025-12-23-Consulta-Publica-Evolucion-de-APIS.pdf | A/C | 2026-12-05 |
| 59 | SEIA: buscador y servicios SIG; SEA-Conect | SEA; terceros | https://seia.sea.gob.cl/busqueda/buscarProyecto.php ; https://arcgisv11.sea.gob.cl/server/rest/services/WEBServices/ProyectosSEIA/MapServer ; https://github.com/Flarraguibel/SEA-Conect | B/E | 2026-12-05 |
| 60 | Tipos de cambio y noticias (ticker) | El Diario Inmobiliario | https://eldiarioinmobiliario.cl/ | C | 2026-12-05 |

---

## 4. Datos efectivamente disponibles

| Dato | Estado | Dónde está |
|---|---|---|
| Tabla de 28 herramientas, servicios y evidencias con precio, cobertura en Chile, limitaciones y traslape | Entregado | `data/competitors_carbon_tools.json` |
| 15 funcionalidades con notas y score | Entregado | `data/feature_candidates_scored.json` |
| Texto extraído de T-MAS (442 págs.), reporte de finanzas Chile GBC (77 págs.), resumen piloto MINVU, valores unitarios 2026, ficha INE | Extraído a texto | `scratch/Z11/*.txt` |
| Valores unitarios MINVU 1T 2026 por clasificación A-I y categoría 1-5 | Transcritos en este informe (§2.8) | `scratch/Z11/minvu_valores_2026.txt` |
| Precios de herramientas | Solo de lista web | JSON de competidores (campo `precio`) |
| INE permisos: estructura de variables | Verificada (11) | Ficha INE |
| Descargas masivas de INE, SII, ChileCompra, SEIA | **No descargadas** (ni verificadas con muestra real) | — |

## 5. Pruebas de acceso

| Consulta o comando | Fecha | Resultado |
|---|---|---|
| `mcp_list_tools server_name=croma` | 2026-12-05 | **Error: "Server croma not found in configuration"**. Se usó `web_search` y `webfetch` nativos más `curl` y `pypdf` |
| `web_search` (≈45 consultas: competidores, circular, financiamiento, materiales, datos) | 2026-12-05 | OK; extractos largos con fechas de hasta dic-2026 |
| `webfetch` de PDFs | 2026-12-05 | Devuelve flujo binario del PDF: se reemplazó por `curl` + `uv run --with pypdf` |
| `curl` T-MAS (7,7 MB), reporte Chile GBC, resumen MINVU, ficha INE | 2026-12-05 | OK (442, 77, 4 y 8 páginas). Primer intento del reporte Chile GBC con URL mal escrita ("Uy") devolvió HTML; con "Ur" devolvió PDF |
| `curl` Res. 2.016 del Diario Oficial | 2026-12-05 | Sin cabeceras devuelve HTML (bloqueo); con `-A "Mozilla/5.0..." -e <referer>` devuelve PDF de 6 págs. |
| `curl` `arcgisv11.sea.gob.cl/.../ProyectosSEIA/MapServer?f=pjson` y capa 1 | 2026-12-05 | **HTTP 500** (39 KB de HTML de error) ambas veces |
| `curl` `datos-abiertos.chilecompra.cl/descargas/procesos-ocds` | 2026-12-05 | HTTP 200, página de 1 KB que carga por JavaScript; enlaces de descarga no visibles |
| API Mercado Público | — | No probada: exige ticket por Clave Única (registro) |
| EC3 API | — | No probada: requiere cuenta/clave (no se registró) |
| One Click LCA, Madaster, Autodesk | 2026-12-05 | Páginas leídas; precios de Autodesk con variables sin resolver, por eso se usó extracto + reseña independiente |

## 6. Ejemplos reales

- **Piloto MINVU:** edificio residencial Goycolea 100 (precertificado CVS, sin BIM) como caso para comparar metodologías (RICS vs CLF) y software (One Click LCA vs EDGE).
- **Echeverría Izquierdo (Santiago):** torres de 14 pisos con 286 departamentos (22.630 m², 19 meses) con seis innovaciones de industrialización y BIM (2020); su política de compra de materiales con indicador costo-emisión redujo 13,86% los GEI con +0,61% de costo del ítem (tesis 2024).
- **RMI + Skanska:** 3 edificios del Noroeste del Pacífico de EE. UU. con reducciones de 19%-46% y sobrecosto <1%.
- **Polpaico BSA:** licencia de CarbonCure desde 2021, equipos en Lonquén y La Divisa (inversión de US$100 mil por planta), meta de más de 60% del hormigón de la RM con huella reducida en 2022.
- **Pasaporte P+:** piloto con Falabella, Aceros AZA y Volcán (2023).
- **REM Circular:** emparejamiento de excedentes por foto, caso de éxito de Red ECC en la RM.
- **Meridian Water (Londres):** reuso de acero de 8 galpones evaluado y descartado (1.100 t de acero, 720 t reutilizables).
- **Buro Happold:** flujo LLM + API para pasar partidas de plan de costos a EPD.
- **Huella Construcción:** 50 proyectos CES de La Araucanía en el piloto.

## 7. Cobertura

- **Geográfica:** Chile para ecosistema, financiamiento, materiales y datos; EE. UU., Reino Unido, Países Bajos, Australia y España para competidores y referencias.
- **Temporal:** fuentes de 2019 a dic-2026; precios y estados de producto al 2026-11/12. Varias fuentes chilenas son de 2020-2023 (Hoja de Ruta RCD 2020, pasaporte P+ 2023, Polpaico 2021-2022, quincha MINVU 2020): su vigencia debe confirmarse.
- **Sectorial:** edificación (vivienda y no residencial); infraestructura, minería e industria solo de pasada.

## 8. Limitaciones

1. **Croma MCP no estaba disponible**; no pude usar `extract_markdown` con efecto máximo ni navegador remoto, por lo que varias páginas dinámicas (OCDS de ChileCompra, EC3, algunas páginas de bancos) no se inspeccionaron a fondo.
2. **Precios de lista, no cotizaciones.** Los proveedores clave (One Click LCA, cove, Preoptima, Structural PANDA, Tangible, Sefaira) no publican monto o no lo encontré. Algunos precios provienen de reseñas de terceros (Forma Site Design US$700, Giraffe, Beam AI) con riesgo de error.
3. **Cifras de desempeño de productos son declaraciones del proveedor** (PANDA −70%/−20%, Preoptima >85%, EC3 30%+).
4. **No verifiqué** cobertura de EPD chilenas en EC3 ni en One Click LCA (exige cuenta), si Forma/Tally/cove tienen datos de carbono para Chile, ni el estado actual del banco de datos ÁBACO.
5. **El efecto de la T-MAS en tasas** no está cuantificado públicamente; la rebaja de CES Inmobiliario para constructoras tampoco.
6. **Magnitud de reducción de CarbonCure por m³ y precio por m³ de hormigón con adiciones en Chile:** no verificadas (pendiente para Z01/Z02).
7. **Mi lectura del repo fue de los tres archivos asignados**: no revisé `_casos_chile_y_costos.md`, `coeficientes.json` ni `intervenciones.json`.
8. **Inferencias (clasificación D):** por qué no aplican los mercados de carbono a un edificio; que el itemizado de licitaciones va en adjuntos; que Tally/Forma no cubren Chile.

## 9. Oportunidades de innovación

1. **La capa de decisión faltante:** la CChC financia el "medir" (Huella Construcción) y MINVU pide una herramienta gratuita para iterar soluciones; NETEO-ZEB puede ser el "decidir con presupuesto fijo".
2. **Estándar de cubicación chileno:** Huella Construcción está normalizando itemizados; alinear la ingesta (F02) a esa nomenclatura evita construir otra taxonomía.
3. **Informe de elegibilidad T-MAS/CEV/CES Inmobiliario** (F06): nadie lo ofrece como salida de un diseño.
4. **Probabilidad de neutralidad** (F04): diferenciador de credibilidad frente a "cero costo" sin respaldo.
5. **Stock existente con catastro SII** (F08) como línea base en el modo 1: dato local que ningún competidor extranjero tiene.
6. **Seguro y tasa verde como beneficio futuro:** el espacio está abierto en Chile (sin producto de seguro encontrado; tasa de construcción verde en calibración).
7. **Verificación as-built con fotos/OCR** (F11): une REM-like visión con control del carbono ofrecido.
8. **Interoperabilidad:** exportar a Huella Construcción/EC3 y a pasaporte P+ para entrar al ecosistema en vez de competir con él.

## 10. Recomendaciones para el MVP (cómo encaja en Zero Extra Budget)

1. **Posicionamiento en el pitch:** "No medimos otra huella: decidimos qué cambiar para bajarla sin subir el presupuesto." Citar Huella Construcción y EC3 como compatibles, no como competidores; abrir con la evidencia (RMI 19%-46% a <1%; Echeverría 13,86% a +0,61%) y decir explícitamente que NETEO la **reproduce con datos chilenos**.
2. **Núcleo del MVP:** F01 (sustituciones) + F04 (prueba de neutralidad) + F05 (dos columnas) + F02 (entrada de itemizado con IA y revisión). F06 como informe de salida.
3. **Demostración honesta:** usar **un itemizado real chileno** (de un proyecto público o cedido por un socio) y marcar como `supuesto` cualquier precio de alternativa sin cotización. Si no hay datos reales, decirlo en pantalla.
4. **Catálogo de alternativas del MVP:** solo materiales en verde/amarillo del §2.6 (hormigón con adiciones, CarbonCure donde exista, losas aligeradas/híbridas como candidatas, optimización de refuerzo); mostrar los rojos (LC3, tierra cruda, cáñamo, micelio) con la razón de por qué no se recomiendan (F14).
5. **Beneficios fuera del CAPEX:** CEV/hipotecario verde, plusvalía 3%-7%, T-MAS, CES Inmobiliario, seguros: siempre en la columna de beneficios, con rangos y fuente; sin sumar al ahorro.
6. **No prometer créditos de carbono** ni reducción de tasa. Sí listar "elegibilidad" según criterios publicados.
7. **Plan B de datos:** si Ábaco no es descargable, usar factores de literatura con rango y marcarlos `estimado`; si EC3 exige clave, no depender de él en vivo.

## 11. Preguntas pendientes

1. ¿Está **ÁBACO-Chile** vivo y se puede descargar el banco de costos y carbono? ¿Con qué licencia?
2. ¿Cuándo abre **Huella Construcción** y en qué formato recibirá cubicaciones (¿habrá API?)?
3. ¿Qué descuento de tasa dan realmente BancoEstado/BICE/BCI/Santander con CEV A/B y qué rebaja habrá en créditos de construcción con **CES Inmobiliario**?
4. ¿Cuánto reduce **CarbonCure** el carbono por m³ en Chile y qué sobrecosto tiene? ¿Hay EPD de Polpaico?
5. ¿Hay oferta comercial de cemento **LC³** o de cemento con alta sustitución en Chile con EPD?
6. ¿La **CEV obligatoria** desde oct-2025 está en norma (decreto/OGUC) y qué exige exactamente en el ingreso del permiso? (Z08)
7. ¿Se puede obtener un **itemizado real** (presupuesto por partidas) de una licitación MOP/SERVIU o de una inmobiliaria socia de la CChC para la demo?
8. ¿Qué datos de **precios de proveedores** (hormigón con adiciones, acero) puede conseguir el equipo por cotización directa?
9. ¿Cuántas **EPD chilenas** válidas hay en EC3 y en One Click LCA?
10. ¿Los titulares del 5-dic-2026 del Diario Inmobiliario sobre la salida del ministro de Vivienda (Iván Poduje) tienen consecuencias sobre CEV, CES o T-MAS? (solo vi titulares; Z08)

## 12. Qué confirma, corrige o refuta del repo

| Dato del repo | Verificación | Resultado |
|---|---|---|
| `_borrador_sota.md` §3.1-3.2: "ningún producto … genera opciones optimizando simultáneamente carbono incorporado y operacional, isla de calor, escorrentía, biodiversidad y riego; el verde no es variable de diseño" | One Click LCA Power Pack AI incluye Sustainable Planner (isla de calor, verde, agua) y generativo; Preoptima, Structural PANDA, Tangible, C.Scale y cove no estaban en la tabla | **Corrige (matiz):** hay evaluación de calor/verde/agua en One Click LCA; sigue sin evidencia de optimización conjunta bajo tope de CAPEX en Chile. Agregar esas herramientas a la tabla SOTA |
| `_borrador_sota.md`: TestFit "no verificado si tiene carbono"; generative design desde jul-2024 para todo tipo de edificio | Generative design solo en Site Solver (desde US$15.000/año) | **Confirma y precisa** |
| `_borrador_sota.md`: Forma incluye carbono total | Forma Site Design sigue con carbono; Building Design se lanzó el 7-abr-2026 | **Confirma; actualiza** |
| `DISENO.md` §3: CES/CVS como palanca de la inmobiliaria | CES v1.1 mide solo operación; carbono incorporado voluntario; CES Inmobiliario trae categoría Emisiones voluntaria; CVS no exige carbono incorporado | **Corrige:** estas certificaciones no premian carbono incorporado; el financiamiento verde actual se ata a CEV |
| `DISENO.md` §3: "incentivos del PRC (art. 184 LGUC)", Ley 20.958 | No es de mi área | **No verificado** |
| `DISENO.md` §9.1: "ninguno trata el verde como variable con su costo en agua" (Forma, TestFit, Delve) | Forma/TestFit/Delve: confirmado en lo consultado; One Click LCA Sustainable Planner: no se ve costo de agua en la descripción | **Confirma con matiz** |
| `DISENO.md` §9.1: validar contra edificio real medido (Consorcio Las Condes o proyecto CES) | Huella Construcción ya recoge datos de 50 proyectos CES | **Apoya y sugiere una vía:** contactar a CES/CDT |
| `DISENO.md` Principio 1: no demoler es la palanca más grande | Preoptima y CONCEPT comparan retención vs reconstrucción; no tengo cifras chilenas de carbono evitado | **Confirma como idea; sin dato chileno propio** |
| AccessChile `09-competidores.md` §1.5 (Hack CChC 2026, rúbrica distinta, tracks de agentes) | No verificado por mí | **No verificado**; si esa fuera la hackathon objetivo, encuadrar ZEB como un agente (p. ej. "agente de presupuesto neutro de carbono") |

---

## Notas para otros agentes

- **Z01 (materiales):** hay un filtro "verde/amarillo/rojo" en §2.6; faltan precios por m³ de hormigón con adiciones, magnitud de CarbonCure, EPD de Polpaico/Aceros AZA, y factores de emisión de cementos chilenos (NCh 148). CLT: UNAB 2019 halló hormigón 10,2% más barato; la tesis UdeC 2025 aún por leer completa.
- **Z02 (presupuesto):** la **Res. exenta 2.016 MINVU** (1T 2026) da relaciones entre sistemas: madera E-3 = 0,62 × hormigón B-3; acero A-3 = 0,875 × B-3; solo para razones relativas, no costo de mercado (base ene-2025). Ver §2.8.
- **Z03 (carbono/ACV):** MINVU recomienda RICS "Whole life carbon assessment for the built environment" como método base para Chile; la T-MAS pide A1-A3 con DAP de 2+2 materiales; Huella Construcción está construyendo el estándar de cubicación y líneas base (meta 2027).
- **Z08 (normativa e incentivos):** verificar **CEV obligatoria desde oct-2025**, T-MAS (adopción por bancos), CES Inmobiliario (Manual v1.0 preliminar, jul-2026), cambio de ministro de Vivienda (titular del 5-dic-2026), y el estado de la nueva reglamentación térmica.
- **Z09 (datos/APIs):** INE permisos georreferenciados: 11 variables, sin materialidad ni número de permiso; SII detalle catastral y su reventa (catastral.cl, 0,5-1 UF por comuna, API/MCP 1 UF/mes) con licencia gratuita no comercial; ArcGIS de SEIA devolvió HTTP 500; la página OCDS de ChileCompra exige JavaScript; API Mercado Público requiere ticket por Clave Única.
- **Z10 (optimización técnica):** Structural PANDA enumera esquemas estructurales válidos y los grafica en costo-carbono; Vitru usa Pareto con lenguaje natural; Arup ACT es GPL-3.0 (copyleft); la literatura de mapeo con LLM muestra errores altos: mantener el cálculo determinista.
- **Z12 (casos chilenos):** tesis de Echeverría Izquierdo (−13,86% GEI, +0,61% costo), Cenamad (losas), Pasaporte P+ (Falabella, Aceros AZA, Volcán), Polpaico/CarbonCure, y el piloto MINVU Goycolea 100.
- **Para el orquestador:** el mayor riesgo narrativo es la superposición con Huella Construcción (CChC/CDT). Recomiendo citarla y consumir su estándar. El hueco defendible es "decidir bajo presupuesto fijo" y el informe de elegibilidad T-MAS/CEV.
