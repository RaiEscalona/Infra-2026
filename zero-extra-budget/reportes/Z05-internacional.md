# Z05 — Iniciativas internacionales replicables y de bajo costo para reducir el impacto ambiental de la edificación

**Agente:** Z05 · **Fecha:** 2026-12-05 · **Proyecto:** NETEO / Zero Extra Budget (Hackathon Infra Futuro, CChC)
**Entregables:** este informe, `data/international_policies.json` (+ `.csv`, 53 iniciativas y 3 tablas auxiliares) y auxiliares en `scratch/Z05/`.
**Convenciones:** costo = clase `negativo | neutro | bajo | alto | sin_dato` (definidas en la sección 2.7). Replicabilidad en Chile = `alta | media | baja` (definidas en la sección 2.8). Todas las cifras llevan su fuente en el JSON; las marcadas «autodeclarado» provienen del propio proyecto o programa.

---

## 1. Resumen ejecutivo

Se revisaron **53 iniciativas** (13 regulaciones de carbono incorporado, 3 de carbono operacional, 7 sistemas de certificación o política, 13 de factores verdes, techos, agua lluvia e isla de calor, 7 estudios de costo, 5 herramientas públicas, 4 de incentivos o compras públicas y 1 tabla de benchmarks) de Europa, Singapur, Australia, Norteamérica y Colombia/IFC. Conclusión central para «Zero Extra Budget»: **sí existe evidencia internacional de reducciones grandes de carbono incorporado sin sobrecosto, pero se concentra en pocas palancas (hormigón, volumen de material, reuso de estructura, desperdicio); las metas profundas (operacional + incorporado, techos verdes, Passivhaus) sí cuestan entre 3% y 19%.**

Los 8 hallazgos más importantes:

1. **Especificar el hormigón por desempeño y por GWP reduce 10–35% bajo el benchmark regional «sin costo adicional»** (torre de oficinas de Bellevue, Washington; Helen Sommers Building: −27% frente al promedio regional, ~1.300 tCO2e evitadas). RMI/Skanska (2021) reporta reducciones de **19–46% con sobrecosto <1%** en tres tipologías.
2. **El reuso de estructura es la única medida con ahorro de CAPEX demostrado:** −46% de costo y −77% de carbono incorporado frente a demoler y reconstruir (RMI/Skanska 2026, caso UW). Madera masiva: **−78% de carbono por +1,25% de costo inicial** (caso escolar, Washington).
3. **El esquema de cumplimiento más compatible con «mismo proyecto, mismo presupuesto» es la ruta de «línea base funcionalmente equivalente»** (Vancouver, Green Star Buildings, CALGreen −10%): se compara el rediseño con el mismo programa, tamaño, forma y vidrios «sin trabajo de reducción». En Vancouver, un caso real (1210 Seymour St) bajó **14–22% el GWP sin costo adicional proyectado**.
4. **Los reguladores líderes empiezan fácil y suben después:** Suecia y Noruega (2022) solo piden declarar; Dinamarca fijó el límite 2023 en el percentil 90 (1 de cada 10 edificios debía mejorar) y el de 2025 en el percentil 15; Finlandia fija límites 2026 «moderados» (la mayoría cumple sin medidas). Costo medido de la declaración: **0,11–0,21% del costo de obra** de un multifamiliar (Suecia).
5. **No todo es gratis, y la evidencia lo dice:** RE2020 francesa +4,5% observado (16 operaciones; mezcla energía y carbono; +11% proyectado a 2031); Toronto Tier 3–4 +3,0–6,0% (retail hasta +16,9%); UKGBC +3,5% a +19% según meta; Passivhaus 8–9% hoy y ~4% a escala; Singapur Green Mark Platinum 2,3–5,8%.
6. **Los techos verdes casi nunca se pagan solos:** Toronto cobra **C$200/m²** de pago en lugar de construirlos (≈ US$145/m², tipo de cambio 0,73 supuesto) y subsidia C$100/m²; Hamburgo subsidia 30–60%; Londres estima £41,50/m² de «greening premium» y un promotor industrial +15% de costo de desarrollo para llegar al 0,3. Mantención de techo verde ~10% del capex al año (5% si >100 m²). Para NETEO conviene priorizar **suelo vivo, árboles, plantación y superficies frías** antes que techos verdes.
7. **Hay mecanismos de financiamiento que no tocan el presupuesto del proyecto:** bonus de edificabilidad (Singapur: hasta +2% GFA por Green Mark Platinum), condición de venta de suelo público (Singapur: Platinum SLE), reembolso de cargos de desarrollo (Toronto: 20%, pero cubre solo 23% del sobrecosto de Tier 2), fondos de «pago en lugar» (Toronto, autofinanciado), crédito condicionado a límite de ACV (KfW), descuento de tarifa de aguas lluvia (Hamburgo 50%). Para Chile los más viables son los de compra pública y suelo público.
8. **Las herramientas públicas gratuitas preceden a toda obligación** (IEA): LCAbyg (Dinamarca), CO2data.fi (Finlandia), clima-base de Boverket con datos genéricos «conservadores» (+25% sobre el promedio), SBCC (Singapur), calculadora NABERS, EC3 (250.000+ EPD). Chile no tiene ninguna, y **ese es el hueco que NETEO puede llenar**.

Honestidad metodológica: las políticas son reversibles (Nueva Zelanda abandonó Building for Climate Change tras gastar NZ$6,2 M; el Reino Unido rechazó la Part Z; Toronto volvió voluntarias medidas de GEI con Bill 98) y los modelos ex ante sobreestiman el ahorro real (BASIX: <40% de ~1.000 viviendas alcanzó su meta; promedio 16% frente a 40%). Por eso la propuesta de valor de NETEO debe apoyarse en medidas de costo bajo o negativo y no en que exista una regulación.

Evaluación agregada del dataset (53 iniciativas): costo **negativo 4 · neutro 13 · bajo 16 · alto 7 · sin dato 13**; replicabilidad en Chile **alta 23 · media 21 · baja 9**; como método o dato dentro de NETEO **alta 37 · media 13 · baja 3**.

---

## 2. Hallazgos principales (cuantificados)

### 2.1 Qué reduce el carbono incorporado sin aumentar el CAPEX (evidencia por palanca)

| Palanca | Efecto medido | Costo medido | Fuente (id) |
|---|---|---|---|
| Hormigón especificado por desempeño y GWP (menos cemento, adiciones) | −10% a −35% bajo benchmark regional; Helen Sommers −27% regional / −31% nacional (~1.300 tCO2e) | «sin costo adicional» (Bellevue 2019); ~30% posible «sin costo» (UW) | Z05-038 |
| Paquete de especificación (hormigón, acabados, aislación) | −19% a −46% de carbono inicial | <1% | Z05-036 |
| Optimización estructural, aislación y estacionamiento (caso real) | −14% a −22% de GWP | 0% proyectado (autodeclarado del diseñador) | Z05-011 |
| Reuso adaptativo de estructura | −77% de carbono incorporado de cuna a puerta | **−46%** frente a demoler y rehacer | Z05-037 |
| Madera masiva en vez de acero | −78% | +1,25% | Z05-037 |
| Losas aligeradas / con relleno (EDGE) | 25–40% menos hormigón en losas; 33% de ahorro de materiales en un hotel colombiano | sobrecosto del paquete EDGE ~1% (IFC); hotel colombiano US$159.900, retorno 1,7 años | Z05-043 |
| Menos desperdicio en obra | costo de residuos de 5,34% a 2,32% del valor de obra | **−2,2% neto** (caso de £3,2 M) | Z05-044 |
| Reducción de 10% del hormigón premezclado en compras públicas (Canadá) | −21% en un proyecto (2024-25) | sin cifra | Z05-049 |
| «Ahorro gratis» identificado por BUILD (Dinamarca) | 1,8 kg CO2e/m²/año (15% del límite 2023 de 12; cálculo propio) | sin costo | Z05-001 |

Lectura para NETEO: el primer tramo de reducción (típicamente 15–35%) proviene de **especificación de materiales y de menor volumen**, que se ejecutan en diseño y licitación, justo donde NETEO tiene datos (cubicación y presupuesto). Los mayores ahorros de CAPEX vienen de **no construir** (reuso, menos hormigón, menos desperdicio), no de comprar «materiales verdes».

### 2.2 Cómo regulan los países que van adelante (patrones replicables)

| País | Qué exige (año) | Umbral clave | Diseño que importa |
|---|---|---|---|
| Dinamarca BR18 | ACV 50 años a todo edificio; límite >1.000 m² (2023); **incluye energía operacional (B6)** | 12 kg CO2e/m²/año → 7,1 promedio (jul-2025) → apartamentos 6,1 (2029) | límite = percentil de muestra real (P90 → P15); herramienta LCAbyg gratuita |
| Francia RE2020 | umbral de carbono + energía (2022) | colectivo 740 → 490 kg CO2e/m² (2022 → 2031) | 6 años de etiqueta voluntaria E+C- antes; base INIES |
| Países Bajos MPG | costo sombra (2018) | 0,8 €/m²/año en vivienda (desde 2021) | 1 kg CO2e = 0,05 €; base NMD; subsidio a ACV de productos |
| Suecia | declaración A1-A5 (2022) | borrador sept-2026 (límites desde 2030): multifamiliar 235 kg CO2e/m² BTA (150–250 según tipo; propuesta de 2023: 375) | datos genéricos +25%; 724 declaraciones en 2022-23 |
| Finlandia | declaración (2026) + límites (9-1-2026); **incluye B6** | apartamentos 16 → 12 kg CO2e/m²/año (2029) | etapa 1 «liviana»; base abierta CO2data.fi |
| Noruega | cuenta de materiales (2022) | sin límite | no se entrega al municipio; exigible al término |
| Londres | WLC en proyectos referibles (2021) | benchmark residencial A1-A5 <850 (aspiracional <500) | 72 de 93 solicitudes con WLC en 2023 |
| California | Buy Clean (2017/2025), CALGreen (2024) | barra de refuerzo 755 kg/t; −10% frente a línea base | tres vías de cumplimiento |
| Vancouver | límite VBBL (2023) | 800 kg CO2e/m² (2×400) o línea base +100% | ruta de línea base; meta −40% al 2030 |
| Canadá federal | −10% hormigón premezclado (2022) | −21% en un proyecto | compras públicas |
| Unión Europea | GWP en certificado (2028/2030), hojas de ruta de límites (2027) | EN 15978, 50 años, kg CO2e/m² útil | métrica común |

Patrones: (1) **primero declarar, luego limitar** (IEA: Francia tardó de 2016 a 2022; mejores prácticas: construir capacidad, empezar con alcance pequeño y límites alcanzables); (2) **herramienta y base de datos públicas antes que la obligación**; (3) **límites fijados sobre la distribución real de proyectos** (percentil); (4) **dos o tres vías de cumplimiento** (reuso, línea base, EPD).

### 2.3 Factores verdes y biodiversidad (puntaje por m² de suelo)

| Ciudad | Meta de puntaje | Costo medido de cumplir | Observación |
|---|---|---|---|
| Seattle (2006) | 0,30 comercial/NC · 0,50 media-alta altura · 0,60 baja altura | sin dato | menú ponderado; los elementos exigidos por otras normas cuentan |
| Malmö (2001) | 0,5 en Bo01 | sin dato | techos verdes solo sedum-musgo; Augustenborg conduce 90% del agua lluvia a un sistema abierto |
| Berlín BFF (2020) | 0,60 vivienda · 0,30 comercial | sin dato | los pesos son «verbal-argumentativos», sin base empírica |
| Londres UGF (2021) | 0,4 residencial · 0,3 comercial | £41,50/m² de sitio (conservador); industrial +15% | monitoreo en etapa temprana |
| Melbourne C376 (2025) | 0,55 desde >1.000 m² | 0,86–1,95% del costo de obra (prensa); 1–3% (Arup 2018) | ejemplo: 0,14 → 0,55 → 0,84 en un multifamiliar |

Techos y fachadas: Basilea (obligación desde 2002, 5,71 m² de techo verde por habitante), Copenhague (obligación desde 2010 sin subsidio; ~200.000 m² esperados), Hamburgo (subsidio 30–60%), Toronto (obligación 20–60% del techo y pago en lugar C$200/m²), Nueva York LL92/94 (100% del techo con verde y/o solar). Agua lluvia: Copenhague, solución combinada **DKK 13 mil M frente a DKK 20 mil M** solo tubos (−35% de inversión, modelo a escala ciudad); Filadelfia, verde frente a gris «miles de millones» más barato, pero con subsidio porque el ahorro de tarifa no paga los retrofits.

### 2.4 Financiamiento sin presupuesto del proyecto

| Mecanismo | Ejemplo | Cifra | ¿Compatible con Zero Extra Budget? |
|---|---|---|---|
| Bonus de edificabilidad | Singapur GM GFA | hasta +2% GFA (Platinum, tope 5.000 m²), +1% Gold PLUS | Sí: no usa el presupuesto ni gasto fiscal; compensa solo parte del sobrecosto de 2,3–5,8% |
| Condición en venta de suelo público | Singapur GLS (desde 30-6-2022), Malmö Bo01 | Platinum SLE | Sí; requiere que el Estado sea propietario |
| Reembolso de cargos de desarrollo | Toronto | 20% de DC; cubre 23% del sobrecosto (V3 Tier 2) | Parcial |
| Pago en lugar → fondo | Toronto Green Roof | C$200/m²; incentivo C$100/m² | Parcial; autofinanciado desde 2013 |
| Crédito condicionado a ACV | Alemania KfN/QNG | 24 kg CO2e/m²/año | Sí, si existe banca o subsidio |
| Descuento de tarifa | Hamburgo (−50% aguas lluvia) | + subsidio 30–60% | Requiere tarifa; en Chile no existe (por verificar, Z08) |
| Recargo en cuentas de energía | Basilea | 5% de las cuentas de energía | Requiere ley |
| Compras públicas | Buy Clean CA, Canadá federal | límites GWP por material; −10% hormigón | Sí: es presupuesto público, sin sobrecosto medido |

### 2.5 Herramientas públicas y sus modelos de datos

| Herramienta | País | Qué ofrece | Modelo de datos útil para NETEO |
|---|---|---|---|
| LCAbyg | Dinamarca | ACV gratuito BR18 2023/2025 + DGNB; GenDK; importa EPD ILCD+EPD; Revit/CSV en beta; JSON | proyecto → elementos → construcciones → productos → etapas con EPD |
| CO2data.fi | Finlandia | base abierta de emisiones, regulada por ley | metodología publicada (alcance, año, incertidumbre); GWP y «huella de mano» |
| Klimatdatabas | Suecia | datos genéricos +25% sobre el promedio; versión anual; no se mezclan versiones | versionado y recargo para estimular EPD específicas |
| SBCC/BECC | Singapur | calculadora web gratuita con factores localizados (mediana global de EPD + ACV) | factores locales + sección de carbono en certificación |
| Rating calculator + base de factores | NABERS (Australia) | calculadora pública, escala de 6 estrellas | reglas: qué debe incluirse y qué evidencia se acepta |
| EC3 | EE. UU. (global) | 250.000+ EPD, API gratuita con cuotas, openEPD | benchmark por categoría; avisar antes de integrar y atribuir |
| BASIX | NSW | certificado en línea: % frente a benchmark 2002-03 | puntaje simple por % de reducción; **brecha ex post** |
| Green Factor tool | Melbourne | herramienta web gratuita | puntaje por infraestructura verde |
| KBOB / Minergie | Suiza | lista oficial de ACV (SIA 2032), 60 años | archivo único de factores de uso público |

### 2.6 Casos de contraevidencia y riesgos de política

- **BASIX (NSW):** más de 500.000 viviendas cumplen y ahorraron 340 mil millones de litros (NSW, 2023), pero un estudio post-ocupación de ~1.000 viviendas halló que <40% alcanzaba su meta de GEI (promedio 16% bajo el benchmark frente a 40%). La revisión de agua 2023 concluye que no se logra el ahorro objetivo y que muchos sistemas de agua lluvia funcionan mal.
- **Nueva Zelanda BfCC:** NZ$6,2 M gastados; programa abandonado en 2024 aunque los briefings internos lo describían como «de bajo costo y apoyo amplio».
- **Reino Unido Part Z:** no es ley; el proyecto caducó el 29-4-2026 y el Gobierno (3-3-2026) no está de acuerdo en mandatar el WLC.
- **Toronto:** Bill 98 (2-6-2026) volvió voluntarias algunas medidas de GEI de TGS; el reembolso de cargos dejó de cubrir el sobrecosto (23% frente a 52%).
- **RE2020:** el sobrecosto es un tema político: +4,5% observado frente a RT2012, +11% proyectado; grandes promotores ya cumplen 2028 sin sobrecosto en la parte carbono, pero eso «no es la generalidad».
- **Berlín BFF:** los factores no tienen respaldo empírico (estudio 2020) y difieren hasta 0,2 entre ciudades.

### 2.7 Clasificación de costo (criterio usado)

- **negativo:** ahorro medido de costo (Z05-031 Copenhague, Z05-032 Filadelfia a escala ciudad; Z05-037 reuso; Z05-044 residuos).
- **neutro:** ≤1% o «sin costo adicional» documentado (Z05-011, 036, 038, 009…).
- **bajo:** >1% a 5%, o solo costo de trámite <0,5% (Suecia 0,11–0,21%, Melbourne 0,86–1,95%, EDGE ~1–2%, Toronto Tier 1).
- **alto:** >5% o gasto relevante (techos verdes con subsidio de 30–60%, Passivhaus, UKGBC, Tier 3-4, retrofit de LL97).
- **sin_dato:** no se encontró medición en las fuentes revisadas (13 casos): no se inventa.

El ahorro operacional **no** se usó para clasificar costo; el campo `costo_base` indica sobre qué base se midió el dato (CAPEX del proyecto, administrativo, sector público u operacional).

### 2.8 Clasificación de replicabilidad en Chile (criterio usado)

- **alta:** se puede usar hoy sin ley ni datos nacionales nuevos (voluntario, contractual, compra pública por bases, dentro de NETEO).
- **media:** requiere datos nacionales, ordenanza municipal o acuerdo institucional (1–3 años).
- **baja:** requiere ley, reforma tarifaria o infraestructura institucional inexistente (base nacional de EPD, tarifa de aguas lluvia, ley de emisiones de edificios existentes).

Contexto chileno verificado: la **Ley 21.305** (art. 3) exige calificación energética para la recepción final de viviendas, edificios públicos, comerciales y de oficinas, pero «no exige un estándar mínimo» (Min. Energía); el reglamento de la CEV rige desde el 5-10-2025 para proyectos nuevos según E3 Ingeniería (el diagnóstico PNAEE indica vigencia 31-3-2026: discrepancia por aclarar con Z08). MINVU publicó una hoja de ruta de huella de carbono del sector (2021), un piloto residencial que recomienda la metodología RICS y un anteproyecto de la Estrategia Nacional de Construcción Sustentable (2026) con el lineamiento «gestionar la huella de carbono incorporado» y fomento de las DAP. Existen 291 edificios LEED en Chile (>560 en proceso, abr-2026) y proyectos EDGE.

### 2.9 Cruce con reportes de otros agentes (lectura solamente; Z05 no verificó sus cifras)

- **Z03 (carbono):** línea base chilena del hormigón 320 kg CO2e/m³ frente a 179 kg CO2e/m³ de una DAP vigente (GN35, Polpaico), es decir −44%: respalda con dato chileno la palanca «hormigón por GWP» (sección 2.1). Su ejemplo de A1-A5 ≈ 377 kg CO2e/m² (rango 236–565) queda del orden del benchmark de Vancouver (400, otro alcance), bajo el benchmark residencial de Londres (850) y la mejor práctica LETI 2020 (<500), y sobre la meta LETI 2030 (<300) y el borrador sueco de 2030 (235); los alcances difieren, solo es orden de magnitud. Z03 coincide en que BR18 incluye energía operacional.
- **Z12 (casos chilenos):** certificar cuesta 0,2–0,5% de la obra (CES) y LEED en Latinoamérica 1,39% en promedio (63% de los proyectos <1%), pero los casos chilenos con cifra suben con la ambición: CES UACh 7–8%, net zero 8,5%, Passivhaus 37–40%. El patrón coincide con el internacional (certificar es barato; las metas profundas son caras) y refuerza que la promesa «sin sobrecosto» debe limitarse a medidas de especificación y de menor volumen.

---

## 2b. Tabla resumen de las 53 iniciativas

| Id | Iniciativa | País | Año | Cifra clave | Costo | Repl. Chile |
|---|---|---|---|---|---|---|
| Z05-001 | Dinamarca - BR18 §297-298: ACV obligatorio y límite de CO2e (Klimakrav) | Dinamarca | 2023 | 12 kg CO2e/m2/año | neutro | media |
| Z05-002 | Francia - RE2020: umbrales de carbono Ic_construction | Francia | 2022 | 740 kg CO2e/m2 | bajo | baja |
| Z05-003 | Países Bajos - MPG: Milieuprestatie Gebouwen (costo sombra ambiental) | Países Bajos | 2018 | 0.8 EUR/m2 bvo/año | neutro | baja |
| Z05-004 | Suecia - Klimatdeklaration för byggnader (Boverket) y camino a límites | Suecia | 2022 | 235 kg CO2e/m2 BTA (propuesta 2030, vivienda multifamiliar, A1-A5) | bajo | media |
| Z05-005 | Finlandia - Ley de Construcción 751/2023: declaración climática y límites de huella (Decreto 2/2026) | Finlandia | 2026 | 16 kg CO2e/m2/año | neutro | media |
| Z05-006 | Noruega - TEK17 §17-1: cuenta de gases de efecto invernadero de materiales (NS 3720) y FutureBuilt ZERO | Noruega | 2022 | — n/a (sin límite) | bajo | alta |
| Z05-007 | Reino Unido (Londres) - London Plan SI 2 F: evaluación de carbono de ciclo de vida completo (WLC) | Reino Unido | 2021 | 850 kg CO2e/m2 GIA (A1-A5) | bajo | media |
| Z05-008 | Reino Unido (Inglaterra) - Part Z: propuesta de regulación nacional de carbono incorporado (rechazada por ahora) | Reino Unido | 2024 | — n/a | sin_dato | baja |
| Z05-009 | California - Buy Clean California Act (AB 262): límites de GWP para materiales en obra pública | Estados Unidos | 2017 | 755 kg CO2e/t barra de refuerzo | neutro | media |
| Z05-010 | California - CALGreen (Título 24 Parte 11): carbono incorporado en el código de edificación | Estados Unidos | 2024 | 10 % de reducción frente a línea base (vía 'desempeño') | sin_dato | media |
| Z05-011 | Vancouver - Vancouver Building By-law: límite de carbono incorporado (VBBL, ruta absoluta o línea base) | Canadá | 2023 | 800 kg CO2e/m2 (límite = 2 x benchmark de 400) | neutro | media |
| Z05-012 | Nueva York - Local Law 97: límites de emisiones de edificios existentes grandes | Estados Unidos | 2024 | 268 US$/tCO2e (multa y precio de compensación AHRF) | alto | baja |
| Z05-013 | Toronto - Toronto Green Standard v4 (Tiers 1-4) y reembolso de cargos de desarrollo | Canadá | 2010 | 15 kg CO2e/m2/año (Tier 1 residencial) | bajo | media |
| Z05-014 | Singapur - Green Mark 2021 (GM:2021) y estándar mínimo obligatorio de sostenibilidad ambiental | Singapur | 2021 | 50 % de mejora de energía frente a 2005 (mínimo para edificios nuevos) | bajo | media |
| Z05-015 | Singapur - Green Mark Gross Floor Area Incentive (superficie adicional por certificación) | Singapur | 2009 | 2 % de GFA adicional (Platinum, tope 5.000 m2) | bajo | media |
| Z05-016 | Singapur - GreenGov.SG y venta de terrenos con requisito Green Mark Platinum SLE | Singapur | 2021 | 60 % de ahorro de energía frente al código 2005 (SLE) | alto | alta |
| Z05-017 | Singapur - Singapore Building Carbon Calculator (SBCC / BECC): calculadora nacional gratuita de carbono incorporado | Singapur | 2022 | — n/a | neutro | alta |
| Z05-018 | Australia - NABERS Embodied Carbon: calificación certificada de carbono inicial | Australia | 2024 | 6 estrellas (escala) | sin_dato | media |
| Z05-019 | Australia - Green Star Buildings: crédito de reducción de carbono inicial (referencia o benchmark) | Australia | 2021 | 20 % de reducción frente a referencia (nivel 'Credit Achievement') | sin_dato | alta |
| Z05-020 | Australia (Nueva Gales del Sur) - BASIX: índice de sostenibilidad de edificaciones (energía y agua) | Australia | 2004 | 40 % de reducción de GEI (meta Sydney, vivienda tipo) | sin_dato | alta |
| Z05-021 | Australia - NCC 2022: 7 estrellas NatHERS y presupuesto de energía en vivienda | Australia | 2022 | 7 estrellas NatHERS (mínimo) | bajo | alta |
| Z05-022 | Nueva Zelanda - Building for Climate Change (BfCC): topes de carbono operacional e incorporado (programa abandonado) | Nueva Zelanda | 2021 | 6.2 NZ$ millones gastados en el programa | bajo | baja |
| Z05-023 | Seattle - Seattle Green Factor (puntaje mínimo de paisajismo por zona) | Estados Unidos | 2006 | 0.3 puntaje mínimo (zonas comerciales y NC) | sin_dato | media |
| Z05-024 | Malmö - Grönytefaktor / Green Space Factor (Bo01 y programas Miljöbyggprogram Syd) | Suecia | 2001 | 0.5 puntaje mínimo (Bo01) | sin_dato | media |
| Z05-025 | Melbourne - Green Factor Tool y Enmienda C376 (Sustainable Building Design) | Australia | 2025 | 0.55 puntaje mínimo (requisito discrecional) | bajo | alta |
| Z05-026 | Londres - Urban Greening Factor (London Plan G5) | Reino Unido | 2021 | 0.4 puntaje mínimo recomendado (residencial) | bajo | alta |
| Z05-027 | Berlín - Biotopflächenfaktor (BFF): metas y actualización 2020 (solo agregados a lo ya recopilado) | Alemania | 1994 | 0.6 BFF objetivo (vivienda nueva) | sin_dato | alta |
| Z05-028 | Hamburgo - Gründachstrategie: subsidio, tarifa de aguas lluvia y exigencia en planes | Alemania | 2014 | 50 % de la tarifa de aguas lluvia descontado a techos verdes | alto | media |
| Z05-029 | Basilea - Obligación de techos verdes en techos planos (Baugesetz 2002, endurecida 2010) | Suiza | 2002 | 5.71 m2 de techo verde por habitante (2019) | bajo | media |
| Z05-030 | Copenhague - Obligación de techos verdes en nuevos edificios con pendiente <30 grados (planes locales) | Dinamarca | 2010 | 200000 m2 de techos verdes esperados en edificios nuevos (según los planes locales) | alto | media |
| Z05-031 | Copenhague - Cloudburst Management Plan (2012): economía de soluciones verdes y azules frente a tubos | Dinamarca | 2012 | 3 mil millones DKK de beneficio neto (solución combinada) | negativo | media |
| Z05-032 | Filadelfia - Green City, Clean Waters: infraestructura verde frente a infraestructura gris para aguas lluvias | Estados Unidos | 2011 | 250000 US$ por acre verde (en derecho de vía, estimado del plan) | negativo | baja |
| Z05-033 | Nueva York - Local Laws 92/94 (2019): zona de techo sostenible con techo verde y/o solar | Estados Unidos | 2019 | 100 % de la zona de techo sostenible | sin_dato | alta |
| Z05-034 | Nueva York - NYC CoolRoofs: recubrimiento reflectante gratuito para edificios sociales | Estados Unidos | 2009 | 9.2 millones de pies cuadrados de techo recubiertos (2009-2018) | bajo | alta |
| Z05-035 | Toronto - Green Roof Bylaw (2009) y Eco-Roof Incentive Program | Canadá | 2009 | 60 % máximo del techo disponible (edificios >=20.000 m2) | alto | media |
| Z05-036 | RMI/Skanska (2021) - Reducing Embodied Carbon in Buildings: oportunidades de bajo costo | Estados Unidos | 2021 | 46 % máximo de reducción de carbono inicial | neutro | alta |
| Z05-037 | RMI/Skanska (2026) - Estudios de caso de edificios de bajo carbono incorporado y costo-eficientes | Estados Unidos | 2026 | -46 % de costo en reuso adaptativo frente a demoler y reconstruir (con -77% de carbono incorporado) | negativo | alta |
| Z05-038 | Carbon Leadership Forum / Washington - Buy Clean Buy Fair: pilotos con reducciones sin costo adicional | Estados Unidos | 2019 | 35 % máximo de reducción (rango 10-35% bajo el benchmark regional NRMCA PNW) | neutro | alta |
| Z05-039 | UKGBC - Building the Case for Net Zero: sobrecosto de metas de carbono incorporado + operacional | Reino Unido | 2020 | 3.5 % de aumento de costo (residencial, escenario intermedio, estudio 2020) | alto | baja |
| Z05-040 | LETI y RIBA 2030 - Metas de carbono inicial para vivienda y oficinas (referencia de escala) | Reino Unido | 2020 | 500 kg CO2e/m2 (mejor práctica 2020, vivienda, A1-A5) | sin_dato | alta |
| Z05-041 | Passivhaus Trust (Reino Unido) - Costos de construir a estándar Passivhaus | Reino Unido | 2019 | 9 % de sobrecosto (mejor práctica en 2019); 4% a escala | alto | baja |
| Z05-042 | RMI - The Economics of Zero-Energy Homes (2018/2019) | Estados Unidos | 2018 | 2.5 % máximo de costo incremental para ZER (0,9-2,5%) | bajo | media |
| Z05-043 | IFC EDGE (Excellence in Design for Greater Efficiencies): estándar de 20% de ahorro en energía, agua y energía incorporada en materiales | Internacional (IFC, Grupo Banco Mundial) | 2014 | 1 % de costo adicional típico para alcanzar 20% (IFC) | bajo | alta |
| Z05-044 | WRAP (Reino Unido) - Reducción de residuos y carbono incorporado con ahorro de costo | Reino Unido | 2010 | 2.2 % neto de ahorro del costo de construcción (casos de residuos) | negativo | alta |
| Z05-045 | Colombia - Resolución 0549/2015 y Resolución 0194/2025 de construcción sostenible (ahorro mínimo de agua y energía) | Colombia | 2015 | 15 % de ahorro de energía (hoteles, hospitales, oficinas, comercio y educación, año 1 de la Res. 0549) | bajo | alta |
| Z05-046 | Alemania - QNG y Klimafreundlicher Neubau (KfN): crédito KfW condicionado a límite de GWP en ciclo de vida | Alemania | 2023 | 24 kg CO2e/(m2 NRF*año) (QNG-PLUS, desde 1-1-2023) | sin_dato | media |
| Z05-047 | Suiza - Minergie 2023 y Minergie-ECO: límite de gases de efecto invernadero de construcción y energía gris | Suiza | 2023 | 11 kg CO2-eq/m2 EBF·año (multifamiliar, sin FV) | sin_dato | media |
| Z05-048 | Unión Europea - EPBD 2024/1275: GWP de ciclo de vida obligatorio y hoja de ruta de límites | Unión Europea | 2024 | 50 años de período de referencia | sin_dato | baja |
| Z05-049 | Canadá - Standard on Embodied Carbon in Construction (compras públicas federales) | Canadá | 2022 | 10 % de reducción exigida en hormigón premezclado | neutro | alta |
| Z05-050 | LCAbyg (Dinamarca, BUILD-Aalborg): herramienta nacional gratuita de ACV de edificios y su modelo de datos | Dinamarca | 2015 | — n/a | neutro | alta |
| Z05-051 | Finlandia - CO2data.fi: base nacional abierta de emisiones de construcción (SYKE) y OneClick LCA | Finlandia | 2022 | — n/a | neutro | alta |
| Z05-052 | Suecia - Boverket Klimatdatabas: datos genéricos 'conservadores' versionados anualmente | Suecia | 2022 | 25 % por sobre el promedio (factor conservador de datos genéricos) | neutro | alta |
| Z05-053 | Building Transparency - EC3: plataforma abierta de EPD con API | Estados Unidos (alcance global) | 2019 | 250000 EPD en el catálogo (oct-2026) | neutro | alta |

---

## 3. Fuentes verificadas

Fecha de consulta de todas: **2026-12-05**. Clasificación A–E según el briefing. En el JSON, cada registro incluye además `fuentes_adicionales` (179 URLs únicas en total).

| Id | Fuente primaria | País / jurisdicción | URL exacta | Clase | Consulta |
|---|---|---|---|---|---|
| Z05-001 | Social- og Boligstyrelsen: Klimakrav (LCA) i bygningsreglementet | Dinamarca / Nacional | https://www.sbst.dk/byggeri/baeredygtigt-byggeri/national-strategi-for-baeredygtigt-byggeri/klimakrav-lca-i-bygningsreglementet | A | 2026-12-05 |
| Z05-002 | Decreto 2021-1004 (RE2020) vía Journal du BTP y navegador RE2020; Informe Rivaton (MTE, jul-2025) | Francia / Nacional | https://www.ecologie.gouv.fr/sites/default/files/documents/10.07.2025_Rapport__Robin_Rivaton_RE2020.pdf | A | 2026-12-05 |
| Z05-003 | RVO: Berekening Milieuprestatie gebouwen (MPG); Staatsblad 2025, 432 | Países Bajos / Nacional | https://www.rvo.nl/onderwerpen/wetten-en-regels-gebouwen/milieuprestatie-gebouwen-mpg | A | 2026-12-05 |
| Z05-004 | Boverket: Om deklarationen - Klimatdeklaration; Boverket rapport 2023:20 | Suecia / Nacional | https://www.boverket.se/sv/klimatdeklaration/om-klimatdeklaration/ | A | 2026-12-05 |
| Z05-005 | Finlex: Valtioneuvoston asetus uuden rakennuksen hiilijalanjäljen raja-arvoista 2/2026 | Finlandia / Nacional | https://www.finlex.fi/fi/lainsaadanto/saadoskokoelma/2026/2 | A | 2026-12-05 |
| Z05-006 | DiBK: Veileder for utarbeidelse av klimagassregnskap (ago-2023) | Noruega / Nacional | https://www.dibk.no/byggtekniske-omrader/veileder-om-klimagassregnskap/Veileder%20for%20utarbeidelse%20av%20klimagassregnskap_august%202023.pdf | A | 2026-12-05 |
| Z05-007 | GLA: London Plan Guidance, Whole Life-Cycle Carbon Assessments | Reino Unido / Gran Londres (proyectos referibles al Alcalde) | https://www.london.gov.uk/programmes-strategies/planning/implementing-london-plan/london-plan-guidance/whole-life-cycle-carbon-assessments-guidance | A | 2026-12-05 |
| Z05-008 | UK Parliament: Written Statement HCWS1445 (24-3-2026) / Part Z campaign; Fabrick Pulse | Reino Unido / Inglaterra | https://pulse.fabrick.agency/knowledge/part-z-explained | C | 2026-12-05 |
| Z05-009 | California DGS: Buy Clean California Act (EPD compliance guide 2026) | Estados Unidos / California | https://www.dgs.ca.gov/-/media/Divisions/PD/Engineering/EPP/Buy-Clean-California-Act/BCCA-EPD-compliance-guide_2026Final.pdf | A | 2026-12-05 |
| Z05-010 | IEA EBC WG on Building Energy Codes: International Survey of Mandatory Whole Life/Embodied Carbon Requirements (jun-2025) | Estados Unidos / California | https://www.iea-ebc.org/Data/publications/EBC_WG_BECs_Mandatory_Whole_Life_Embodied_Carbon_Report_June_2025.pdf | B | 2026-12-05 |
| Z05-011 | City of Vancouver: Zero emissions buildings / Embodied Carbon in VBBL | Canadá / Vancouver, Columbia Británica | https://vancouver.ca/green-vancouver/zero-emissions-buildings.aspx | A | 2026-12-05 |
| Z05-012 | NYC DOB: LL97 Greenhouse Gas Emissions Reductions | Estados Unidos / Ciudad de Nueva York | https://www.nyc.gov/site/buildings/codes/ll97-greenhouse-gas-emissions-reductions.page | A | 2026-12-05 |
| Z05-013 | City of Toronto: Toronto Green Standard Version 4; informe PG 2017 (TGS V3) | Canadá / Toronto, Ontario | https://www.toronto.ca/city-government/planning-development/official-plan-guidelines/toronto-green-standard/toronto-green-standard-version-4/ | A | 2026-12-05 |
| Z05-014 | BCA Singapore: Green Mark 2021; The myth of costly green buildings (2020) | Singapur / Nacional (BCA) | https://www1.bca.gov.sg/sustainability/greenmark/green-mark-2021/ | A | 2026-12-05 |
| Z05-015 | URA: Circular DC09-04 Green Mark GFA Incentive Scheme | Singapur / Nacional (BCA + URA) | https://www.ura.gov.sg/guidelines/archived-circulars/dc09-04/ | A | 2026-12-05 |
| Z05-016 | National Climate Change Secretariat: Factsheet on GreenGov.SG; SSO Singapur (Reglamentos 2022) | Singapur / Sector público / Government Land Sales | https://www.nccs.gov.sg/files/annex%20b%20-%20factsheet%20on%20greengovsg.pdf | A | 2026-12-05 |
| Z05-017 | Singapore Green Building Council: SG Building Carbon Calculator | Singapur / Nacional (JTC, BCA, SGBC) | https://www.sgbc.sg/sg-building-carbon-calculator/ | B | 2026-12-05 |
| Z05-018 | NABERS: Embodied Carbon rating tool released (29-11-2024) | Australia / Nacional | https://www.nabers.gov.au/news/nabers-embodied-carbon-rating-tool-released | A | 2026-12-05 |
| Z05-019 | GBCA: Green Star Buildings v1.1 - Credit 24 Upfront Carbon Reduction | Australia / Nacional (GBCA) | https://greenstarresources.gbca.au/greenstarresources.gbca.au_ratingtools/green-star-buildings/v1.1/categories-and-credits/positive-3/24-or-upfront-carbon-reduction | A | 2026-12-05 |
| Z05-020 | NSW Planning: A comprehensive guide to BASIX (sep-2023); BASIX Water Review Stage 1 (2023) | Australia / Nueva Gales del Sur | https://www.planning.nsw.gov.au/sites/default/files/2023-09/residential-building-sustainability-basix-faq.pdf | A | 2026-12-05 |
| Z05-021 | ABCB: Decision RIS - Energy Efficiency 2022 | Australia / Nacional (ABCB) | https://www.abcb.gov.au/resource/regulation-impact-statements/decision-ris-energy-efficiency-2022 | A | 2026-12-05 |
| Z05-022 | BusinessDesk NZ: Govt spent $6.2m on now defunct building for climate change programme | Nueva Zelanda / Nacional (MBIE) | https://www.businessdesk.co.nz/investigations/govt-spent-62m-on-now-defunct-building-for-climate-change-programme/3SJGOU4KABKGJEMF5UT5DQ5ZIM/ | C | 2026-12-05 |
| Z05-023 | Seattle SDCI: Seattle Green Factor | Estados Unidos / Seattle, Washington | https://www.seattle.gov/construction-and-inspections/codes/codes-we-enforce-(a-z)/seattle-green-factor | A | 2026-12-05 |
| Z05-024 | Malmö stad: Green City, Western Harbour | Suecia / Malmö | https://malmo.se/Welcome-to-Malmo/Sustainable-Malmo/Sustainable-Urban-Development/Western-Harbour/Green-City.html | A | 2026-12-05 |
| Z05-025 | City of Melbourne: Green factor tool / Amendment C376 | Australia / Ciudad de Melbourne, Victoria | https://participate.melbourne.vic.gov.au/amendment-c376/green-factor-tool | A | 2026-12-05 |
| Z05-026 | GLA: Urban Greening Factor LPG (feb-2023) | Reino Unido / Gran Londres | https://www.london.gov.uk/sites/default/files/2023-02/London%20Plan%20Guidance%20-%20Urban%20Greening%20Factor.pdf | A | 2026-12-05 |
| Z05-027 | Senatsverwaltung Berlin: BFF - Anwendungsbereiche; Gesamtbericht BFF 2020 (IASP) | Alemania / Berlín | https://www.berlin.de/sen/uvk/natur-und-gruen/landschaftsplanung/bff-biotopflaechenfaktor/anwendungsbereiche/ | A | 2026-12-05 |
| Z05-028 | Freie und Hansestadt Hamburg: Auf die Dächer – fertig – grün! (2014); Gründächer rechnen sich (2017) | Alemania / Hamburgo | https://www.hamburg.de/politik-und-verwaltung/behoerden/bukea/themen/hamburgs-gruen/gruendach-und-gruene-fassaden/mediathek/bue-gruendachfoerderung-pressemitteilung-281780 | A | 2026-12-05 |
| Z05-029 | Climate-ADAPT (EEA): Green roofs in Basel, Switzerland | Suiza / Cantón de Basilea-Ciudad | https://climate-adapt.eea.europa.eu/de/metadata/case-studies/green-roofs-in-basel-switzerland-combining-mitigation-and-adaptation-measures-1 | A | 2026-12-05 |
| Z05-030 | Københavns Kommune: Retningslinjer for grønne tage (2010); POCACITO Green Roofs Copenhagen | Dinamarca / Copenhague | https://www.pocacito.eu/sites/default/files/GreenRoofs_Copenhagen_POCACITO.pdf | B | 2026-12-05 |
| Z05-031 | Climate-ADAPT (EEA): The economics of managing heavy rains and stormwater in Copenhagen | Dinamarca / Copenhague | https://climate-adapt.eea.europa.eu/en/metadata/case-studies/the-economics-of-managing-heavy-rains-and-stormwater-in-copenhagen-2013-the-cloudburst-management-plan | C | 2026-12-05 |
| Z05-032 | NRDC: Creating Clean Water Cash Flows; William Penn Foundation: Philadelphia's Green City Clean Waters (2022) | Estados Unidos / Filadelfia, Pensilvania | https://www.nrdc.org/sites/default/files/green-infrastructure-pa-IB.pdf | C | 2026-12-05 |
| Z05-033 | NYC DOB: Local Laws 92/94 Solar & Green Roofs | Estados Unidos / Ciudad de Nueva York | https://www.nyc.gov/site/buildings/codes/ll92-solar-green-roofs.page | A | 2026-12-05 |
| Z05-034 | NYC SBS: CoolRoofs press release (2018) / NYC Business: CoolRoofs | Estados Unidos / Ciudad de Nueva York | https://www.nyc.gov/site/sbs/about/pr20180821_CoolRoofs.page | A | 2026-12-05 |
| Z05-035 | City of Toronto: Green Roof Bylaw; C40: Eco-Roof Incentive Program and Green Roof Bylaw | Canadá / Toronto, Ontario | https://www.toronto.ca/city-government/planning-development/official-plan-guidelines/green-roofs/green-roof-bylaw/ | A | 2026-12-05 |
| Z05-036 | RMI: Reducing Embodied Carbon in Buildings - Low-Cost, High-Value Opportunities (2021) | Estados Unidos / EE. UU. (3 tipologías) | https://rmi.org/app/uploads/dlm_uploads/2021/08/Embodied_Carbon_full_report.pdf | B | 2026-12-05 |
| Z05-037 | RMI: Case Studies in Cost-Effective Low Embodied Carbon Buildings (25-2-2026) | Estados Unidos / Washington (EE. UU.) | https://rmi.org/resources/case-studies-in-the-economics-of-low-embodied-carbon-buildings/ | B | 2026-12-05 |
| Z05-038 | UW Carbon Leadership Forum / Washington Commerce: Buy Clean Buy Fair Washington Project progress report | Estados Unidos / Washington | https://www.commerce.wa.gov/wp-content/uploads/2022/01/UW-Carbon-Leadership-Forum-SEEP-BCBF-Progress-Report-final.pdf | B | 2026-12-05 |
| Z05-039 | UKGBC: Building the Case for Net Zero (2020) y Homes Technical Report (2022) | Reino Unido / Inglaterra | https://ukgbc.org/wp-content/uploads/2020/09/Building-the-Case-for-Net-Zero_UKGBC.pdf | B | 2026-12-05 |
| Z05-040 | LETI: Climate Emergency Design Guide; RIBA 2030 Climate Challenge v2 | Reino Unido / Inglaterra | https://www.leti.uk/_files/ugd/252d09_3b0f2acf2bb24c019f5ed9173fc5d9f4.pdf | B | 2026-12-05 |
| Z05-041 | Passivhaus Trust: Passivhaus Construction Costs (2019); Costs and value of Passivhaus (jul-2026) | Reino Unido / Inglaterra y Escocia | https://passivhaustrust.org.uk/UserFiles/File/research%20papers/Costs/2019.10_Passivhaus%20Construction%20Costs.pdf | B | 2026-12-05 |
| Z05-042 | RMI: The Economics of Zero-Energy Homes (2018, upd. 2019) | Estados Unidos / Houston, Atlanta, Baltimore y Chicago | https://rmi.org/app/uploads/2018/10/RMI_Economics_of_Zero_Energy_Homes_2018.pdf | B | 2026-12-05 |
| Z05-043 | IFC: Sustainable Buildings Finance Reference Guide (2025); GBCI EDGE pricing | Internacional (IFC, Grupo Banco Mundial) / Global, con proyectos en Chile | https://www.ifc.org/content/dam/ifc/doc/2025/sustainable-buildings-finance-reference-guide.pdf | B | 2026-12-05 |
| Z05-044 | WRAP: Assessing the costs and benefits of reducing waste in construction (Blaise Farm); Cutting embodied carbon in construction projects | Reino Unido / Inglaterra | https://www.wrap.ngo/sites/default/files/2020-09/WRAP-Blaise%20Farm%20waste%20CBA_FINAL1.pdf | B | 2026-12-05 |
| Z05-045 | Minvivienda Colombia: Resolución 0194 de 2025 / Construcción sostenible | Colombia / Nacional (Minvivienda) | https://minvivienda.gov.co/construccion-sostenible-y-cambio-climatico/construccion-sostenible | A | 2026-12-05 |
| Z05-046 | KfW: Klimafreundlicher Neubau - Wohngebäude (297, 298) / Anlage Technische Mindestanforderungen | Alemania / Nacional (BMWSB, KfW) | https://www.kfw.de/inlandsfoerderung/Privatpersonen/Neubau/F%C3%B6rderprodukte/Klimafreundlicher-Neubau-Wohngeb%C3%A4ude-(297-298)/ | A | 2026-12-05 |
| Z05-047 | Minergie: Berechnungsmethodik Grenzwerte THGE in Erstellung (2023) | Suiza / Nacional (estándar privado con cantones) | https://www.minergie.ch/media/231205_gw-berechnung_thge_in_erstellung_2023.2.pdf | B | 2026-12-05 |
| Z05-048 | IEA EBC: International Survey of Mandatory Whole Life/Embodied Carbon Requirements (2025); Directiva (UE) 2024/1275 | Unión Europea / UE (27 Estados miembros) | https://www.iea-ebc.org/Data/publications/EBC_WG_BECs_Mandatory_Whole_Life_Embodied_Carbon_Report_June_2025.pdf | B | 2026-12-05 |
| Z05-049 | Treasury Board of Canada: Standard on Embodied Carbon in Construction | Canadá / Gobierno federal (TBS) | https://www.tbs-sct.canada.ca/pol/doc-eng.aspx?id=32814 | A | 2026-12-05 |
| Z05-050 | LCAbyg (BUILD, Aalborg Universitet) | Dinamarca / Nacional (BUILD, U. de Aalborg) | https://lcabyg.dk/en/ | A | 2026-12-05 |
| Z05-051 | SYKE: Emissions database for building construction (CO2data) | Finlandia / Nacional (SYKE, Ministerio del Medio Ambiente) | https://www.syke.fi/en/environmental-data/calculators-and-tools/co2data-service/emissions-database-building-construction | A | 2026-12-05 |
| Z05-052 | Boverket: Klimatdatabas | Suecia / Nacional (Boverket) | https://www.boverket.se/sv/klimatdeklaration/klimatdatabas/ | A | 2026-12-05 |
| Z05-053 | Building Transparency: EC3 2.0 | Estados Unidos (alcance global) / Organización sin fines de lucro | https://www.buildingtransparency.org/ec3-2-0-modernizing-open-infrastructure-for-embodied-carbon/ | A | 2026-12-05 |

Fuentes adicionales de apoyo leídas completas en PDF (en `scratch/Z05/`): IEA EBC (2025), WorldGBC (2024), informe DK Timber (2024), informe Rivaton (2025) y folleto BFF Berlín (2020).

---

## 4. Datos efectivamente disponibles

| Conjunto | Contenido | Formato / acceso | Reutilizable por NETEO |
|---|---|---|---|
| `data/international_policies.json/.csv` | 53 iniciativas con exigencia, métrica, cifra, costo, financiamiento, replicabilidad, fuente | JSON y CSV (39 columnas) | Catálogo de reglas y argumentos |
| Tabla auxiliar `umbrales_carbono_comparados` | 15 umbrales (DK, FI, FR, SE, UK, Vancouver, Suiza, DE) con advertencia de alcance | dentro del JSON | Escala de benchmarks |
| Tabla auxiliar `factores_verdes_comparados` | pesos BFF 2020 frente a UGF y repo | dentro del JSON | Calibrar pesos de verde |
| Límites GWP por material (Buy Clean California) | barra de refuerzo 755; perfiles 1.010; HSS 1.710; plancha 1.490; vidrio 1.430 kg CO2e/t | guía del DGS (PDF) | Filtro de factores del catálogo |
| Umbrales RE2020, Finlandia, Dinamarca por tipo | ver sección 2.2 y anexo A | tablas oficiales | Benchmarks por tipología |
| EC3 / LCAbyg / CO2data.fi / Klimatdatabas | bases de EPD y factores | web y API (con cuotas) | Factores de referencia |

No se descargaron bases de EPD completas (no necesario para el entregable; EC3 exige cuenta, y el briefing prohíbe registros).

---

## 5. Pruebas de acceso

| Consulta o comando | Fecha | Resultado |
|---|---|---|
| `mcp_list_servers` | 2026-12-05 | Solo `Playwright` y `linear`; **el servidor Croma no está configurado**. Se usaron `web_search`, `webfetch` y `curl` nativos |
| `web_search` (~60 consultas, múltiples idiomas: es, en, da, sv, fi, nb, fr, nl, de) | 2026-12-05 | Todas respondieron con extractos largos; se priorizó el sitio oficial |
| `curl` PDF IEA EBC (jun-2025) | 2026-12-05 | 200, 1,9 MB; texto extraído con `uv run --with pypdf` (36 páginas) |
| `curl` PDF WorldGBC GWP (oct-2024) | 2026-12-05 | 200, 9,0 MB (19 páginas) |
| `curl` PDF DK Timber (may-2024) | 2026-12-05 | 200, 3,3 MB (51 páginas) |
| `curl` PDF Rivaton RE2020 (jul-2025) | 2026-12-05 | 200, 2,0 MB (68 páginas) |
| `curl` PDF folleto BFF Berlín | 2026-12-05 | 200, 7,2 MB (13 páginas); factores BFF 2020 extraídos |
| `curl` PDF Boverket 2023:20 | 2026-12-05 | **403** incluso con User-Agent de navegador; se usaron extractos del buscador |
| `webfetch` RMI «Case Studies in Cost-Effective Low Embodied Carbon Buildings» | 2026-12-05 | OK, texto completo |
| `webfetch` PDF MINVU piloto de huella de carbono | 2026-12-05 | Contenido binario ilegible; se usó el extracto del buscador |
| Verificación de las 179 URLs del dataset (`curl -r 0-2000`) | 2026-12-05 | 138 accesibles (200/206), 3 redirecciones, 2 con código 202, 23 con 403 (bloqueo de bots), 9 sin conexión (000: fallas intermitentes de DNS/TLS), 3 con 503 (Climate-ADAPT) y 1 con 404 (NCCS GreenGov; el contenido se leyó en el buscador y `webfetch` responde 403) |
| API de EC3 | — | **No probada**: requiere cuenta y correo institucional; el briefing prohíbe registros. Documentadas condiciones y cuotas |

---

## 6. Ejemplos reales

1. **Vancouver, 1210 Seymour St (ZGF, 2023):** vivienda de arriendo mid-rise; −14% (Tally) a −22% (OneClick) de GWP con mejores mezclas de hormigón y aislación, menor estacionamiento y optimización estructural; «sin costo adicional proyectado» (autodeclarado).
2. **Helen Sommers Building (Olympia, 2017):** −27% de carbono en hormigón frente al promedio regional, ~1.300 tCO2e; 90 EPD nuevas publicadas; el requisito de EPD movió a los proveedores.
3. **Centro para jóvenes sordos (Vancouver, Washington):** madera masiva frente a acero: −78% de carbono incorporado, +1,25% de costo inicial; decisión del cliente con criterios acústicos y de bienestar.
4. **Reuso adaptativo (Univ. de Washington):** −77% de carbono incorporado y −46% de costo frente a demoler y reconstruir.
5. **Somma Inés de Suárez (Santiago, EDGE Advanced, 2023):** 391 departamentos; 40% de ahorro de energía, 39% de agua, 50,4% de energía incorporada en materiales (consultora SUMAC, autodeclarado). Greystar: primera empresa chilena EDGE Champion (8 edificios, abr-2026).
6. **Hotel de 4 estrellas en Colombia (EDGE):** sobrecosto US$159.900, ahorro de servicios US$7.900/mes, retorno 1,7 años; 23% de energía, 20% de agua, 33% de materiales.
7. **Copenhague, Plan de Aguaceros (2012):** ~300 proyectos de superficie, solución combinada DKK 13 mil M frente a DKK 20 mil M solo con tubos.
8. **Augustenborg (Malmö):** 90% del agua lluvia de techos y superficies duras al sistema abierto (6 km de canales); fin de las inundaciones.
9. **Dinamarca BR18:** límite 2023 = percentil 90; apartamentos 7,5 kg (2025) → 6,1 (2029).

---

## 7. Cobertura

- **Geográfica:** Dinamarca, Francia, Países Bajos, Suecia, Finlandia, Noruega, Reino Unido, Alemania, Suiza, UE, EE. UU. (California, Washington, Nueva York, Seattle, Filadelfia), Canadá (Vancouver, Toronto, federal), Singapur, Australia (NSW, Melbourne, nacional), Nueva Zelanda y Colombia, más IFC (global). Sin cobertura detallada de Asia del Este (Japón, Corea), África, India ni Brasil/México/Perú (solo IFC).
- **Temporal:** 1996 (Basilea) a dic-2026; foco 2021-2026. Varias fuentes llevan fecha de 2026 (BCA, Toronto, EC3, Finlandia): se tomaron como vigentes al 2026-12-05.

---

## 8. Limitaciones

1. **Chile:** las evaluaciones de replicabilidad usan el contexto chileno verificado en la sección 2.8 y suponen que Z08 confirmará las atribuciones legales (OGUC, planes reguladores, bonos de constructibilidad, ley de aguas lluvias): **no se pudo verificar la OGUC** (no está en la copia de BCN y Croma no está configurado).
2. **Costos de otras monedas y años:** las cifras se conservan en su moneda original (EUR, SEK, DKK, CAD, AUD, GBP, USD) y **no se convirtieron a CLP**; la única conversión (C$200/m² ≈ US$145) usa un tipo de cambio supuesto de 0,73 USD/CAD.
3. **Evidencia de costo débil:** muchas cifras de «costo cero» son casos de diseñadores o constructores (autodeclarados) y no muestras estadísticas. 13 de 53 iniciativas quedan en `sin_dato`.
4. **Alcances no comparables:** los umbrales de carbono difieren en módulos, años y superficie; la tabla comparativa lleva la advertencia.
5. **Extractos de buscador:** varias cifras se leyeron en extractos (RIS NCC 2022, Boverket 2023:20, IFC, Finlex); los PDFs completos del RIS (9 MB) y del informe Boverket no se leyeron enteros.
6. **Fuentes secundarias:** Reino Unido Part Z (Fabrick), NZ BfCC (BusinessDesk), Copenhague Cloudburst (adaptationfinance.org) y Passivhaus recientes son secundarias; ver `clasificacion_fuente` C.
7. **Brecha ex ante-ex post:** salvo BASIX, casi ninguna iniciativa tiene medición posterior del ahorro real.
8. Los límites daneses 2025/2027/2029 provienen del comunicado del acuerdo político de mayo de 2024; no se verificó su incorporación final en BR18.
9. El contenido web se trató como información; no se encontraron instrucciones dentro de las páginas.

---

## 9. Oportunidades de innovación

1. **«Calculadora nacional gratuita» chilena:** modelo SBCC/LCAbyg/NABERS con factores locales y datos versionados; NETEO puede ser el motor de cálculo y el CChC el publicador.
2. **Protocolo de línea base funcional (Vancouver/Green Star/CALGreen):** NETEO puede definirse como la herramienta que genera la línea base y la reducción porcentual verificable, sin que exista regla chilena.
3. **Datos genéricos «conservadores» + premio a EPD específicas** (Boverket): incentiva a proveedores chilenos a publicar EPD sin cambiar el presupuesto.
4. **Informe nativo EN 15978/EPBD + export EDGE:** un solo cálculo, tres salidas (EPBD, EDGE, CEV).
5. **Índice «costo neto de la medida»:** mostrar para cada intervención el CAPEX incremental, la compensación y el beneficio operacional por separado, para no mezclar lo que paga el proyecto con lo que ahorra el usuario.
6. **Propuesta de política para el pitch:** bonus de edificabilidad o prioridad de compra pública para proyectos con puntaje NETEO (mecanismos sin gasto fiscal: Singapur GFA, Singapur GLS, Canadá/California).
7. **Alerta de brecha de desempeño:** NETEO reporta rangos (BASIX) y no cifras exactas.
8. **Calibración empírica del puntaje verde** con mediciones chilenas (los factores BFF/UGF no tienen respaldo empírico).

---

## 10. Recomendaciones para el MVP (encaje en «Zero Extra Budget»)

**R1. Usar la ruta de línea base como protocolo de cumplimiento.** Línea base = mismo programa, superficie vendible, forma, ubicación y vidrios, «sin trabajo de reducción» (definición de Green Star); resultado = % de reducción de A1-A5 (y, opcionalmente, 50 años según EN 15978/EPBD) con el presupuesto del proyecto como restricción dura. (Z05-011, 019, 010, 048)

**R2. Biblioteca de reglas ordenada por evidencia y costo** (de más a menos prioritaria):

| Orden | Regla | Evidencia | Costo esperado | Estado de evidencia |
|---|---|---|---|---|
| 1 | Reuso de estructura o fundaciones existentes | −77% carbono, −46% costo | negativo | un caso (UW) |
| 2 | Hormigón por desempeño y GWP (menos cemento, adiciones), nivelación de ofertas con carbono | −10% a −35% | neutro | pilotos de WA, Vancouver |
| 3 | Menos volumen: losas aligeradas, optimización estructural, menos estacionamiento subterráneo | −25% a −40% de hormigón en losas | negativo o neutro | EDGE, ZGF |
| 4 | Menos desperdicio por partida | −2,2% de costo neto | negativo | WRAP (caso único) |
| 5 | Aislación y acabados de menor GWP | parte de 19–46% | neutro | RMI |
| 6 | Superficies frías (color de membrana) y suelo vivo, árboles, plantación | bajo | bajo | NYC CoolRoofs (autodeclarado) |
| 7 | Madera masiva (solo con restricción de costo) | −78% | +1,25% | un caso |
| 8 | Techos verdes (solo con compensación o incentivo) | alto | alto | Toronto, Hamburgo, Londres |

**R3. Puntaje verde por m² de suelo con tabla de pesos marcada como «supuesto»** (tabla comparativa Berlín BFF 2020 / Londres UGF; meta 0,4 residencial y 0,3 comercial como referencia; 0,55 de Melbourne para escala alta). Priorizar suelo natural, árboles y plantación; el techo verde extensivo vale 0,5 (Berlín) a 0,7 (Londres), pero cuesta ~US$145/m² (precio de pago en lugar en Toronto).

**R4. Modelo de datos:** adoptar la estructura de LCAbyg (elemento → construcción → producto → etapa/EPD) y el versionado de Boverket (no mezclar versiones; recargo conservador +25% a factores de confianza baja o genéricos), con importación openEPD y CSV de EC3/EPD.

**R5. Salidas del informe:** (a) EN 15978/EPBD (kg CO2e/m² útil, 50 años); (b) paquete EDGE (energía, agua y materiales, ≥20%); (c) enlace a la CEV (Ley 21.305). El beneficio operacional se muestra aparte del presupuesto.

**R6. Mensaje para el jurado:** (1) hay evidencia internacional de reducciones de 15–35% de carbono incorporado a costo neutro o negativo; (2) el requisito es la medición, no una ley; (3) los países con regulación empezaron declarando y los más ambiciosos pagan 3–19%, por eso Zero Extra Budget limita su promesa al primer tramo; (4) incluir una diapositiva de incentivo (bonus de edificabilidad, compras públicas) como hoja de ruta.

**R7. Qué no prometer:** techos verdes, Passivhaus, FV (+6–8% en ZE) ni metas de cero emisiones con el presupuesto fijo.

---

## 11. Preguntas pendientes

1. ¿Qué atribuciones tienen los municipios chilenos para exigir puntaje verde o dar bonos (OGUC, LGUC, PRC)? (Z08)
2. ¿Existen en Chile EPD de acero (barras, perfiles), cemento/hormigón y vidrio que permitan benchmarks? (Z01, Z03)
3. ¿Cuál es la fecha efectiva de la CEV obligatoria (5-10-2025 o 31-3-2026) y qué incluye? (Z08)
4. ¿Qué costo real tiene en Chile un techo extensivo, losa aligerada y hormigón con adición (cotizaciones)? (Z01, Z02)
5. ¿Existe una «hipoteca verde» de BancoEstado ligada a EDGE? Solo la menciona una consultora. (Z08, Z11)
6. ¿Se incorporaron en el texto de BR18 los tramos 2025, 2027 y 2029 de Dinamarca (acordados políticamente el 30-5-2024; el FAQ de SBST aún decía «no implementados»)? Confirmar en el reglamento.
7. ¿Se aprobó la Enmienda C376 de Melbourne (gazetteo)? ¿Qué dicen las evaluaciones SGS?
8. ¿Hay datos de costo de la declaración climática en Finlandia y Noruega?
9. ¿Cómo se alcanzaron los 230 kg CO2e/m² de los Kombohusen suecos y a qué costo? (Sveriges Allmännytta)
10. Verificar el alcance exacto de Bill 98 (Toronto).

---

## 12. Qué confirma, corrige o refuta del repo

| Dato del repo | Veredicto | Evidencia |
|---|---|---|
| `baf_meta_residencial` = 0,6; comercial 0,3 (Berlín) | **Confirma** | Berlín BFF: vivienda nueva 0,60, comercial 0,30 (Z05-027) |
| `baf_techo_verde_extensivo` 0,5; `semiintensivo` 0,7; `intensivo` 0,8; `muro_verde` 0,7; `infiltracion` 0,2; `cuerpo_agua` 0,5; `veg_conectada_suelo` 1,0 | **Confirma** | Folleto oficial BFF 2020 (13 págs.) |
| `baf_parcialmente_sellado` = 0,3 | **Corrige** | BFF 2020: parcialmente sellado 0,1; permeable sin vegetación 0,2; pavimento con césped 0,4 (el 0,3 corresponde al BAF antiguo) |
| `baf_veg_sin_suelo_menos_80cm` 0,5 y `mas_80cm` 0,7 | **Matiza** | BFF 2020 separa 20–40 cm 0,5; 41–80 cm 0,6; 81–150 cm 0,7; >150 cm 0,9; el repo (confianza «baja») agrupa |
| Lección 1: «medir el verde frente al terreno» | **Confirma** | Seattle, Malmö, Londres, Melbourne y Berlín usan puntaje por área de terreno |
| Los pesos de BAF tratados como dato | **Matiza** | BFF 2020 admite que son «verbal-argumentativos»; los pesos difieren hasta 0,2 entre ciudades: marcar como `supuesto` |
| Costo central del techo extensivo: CLP 152.500/m² (conversión USD 10–20/ft²) | **Confirma el orden de magnitud** | Toronto pago en lugar C$200/m² ≈ US$145/m² ≈ CLP ~150.000/m² (con USD 1.026,1 del repo y 0,73 USD/CAD supuesto); es un precio de política, no un costo medido |
| Mantención de techo verde 1.000–20.000 CLP/m²/año (estimado) | **Complementa** | Melbourne/Arup 2018: ~10% del capex al año (5% si >100 m²); fachada verde 8–10% |
| `techo_frio_alto_albedo` 8.000–25.000 CLP/m² (estimado) | **Sin refutar** | NYC CoolRoofs lo respalda como medida de bajo costo (sin costo unitario) |
| LUSH «No verifiqué los montos» del incentivo de GFA | **Complementa** | Singapur Green Mark GFA: hasta +2% de GFA (Platinum, tope 5.000 m²), +1% Gold PLUS (URA, 2009) |
| Lección 5: «el neteo viene de energía, transporte y materiales; el verde por cobeneficios» | **Confirma** | Reducciones de carbono incorporado de 19–46% a <1% (RMI) frente a CO2 de verde de pocas toneladas |
| Lección 8: «presupuestar mantención» | **Confirma y cuantifica** | Melbourne: 5–10% del capex/año en techos verdes |

---

## Notas para otros agentes

- **Z01 (materiales):** priorizar cotizar hormigón con adiciones y especificación por desempeño; losas aligeradas (EDGE: 25–40% menos hormigón en losas); EPD chilenas de acero y cemento; límites GWP por tonelada de Buy Clean California (acero perfiles 1.010; barras 755; HSS 1.710; plancha 1.490; vidrio 1.430 kg CO2e/t).
- **Z02 (presupuesto y value engineering):** probar la hipótesis «19–46% de reducción con <1% de sobrecosto» con cotizaciones chilenas; usar la definición de línea base de Green Star para el «proyecto original»; la lista de reglas ordenada de R2.
- **Z03 (carbono y ACV):** unidades y alcance: kg CO2e/m² útil, 50 años, EN 15978 (EPBD); tabla comparativa de umbrales en el JSON; reglas de NABERS sobre qué incluir; versionado de Boverket y recargo +25% a datos genéricos.
- **Z04 (flora):** tablas de pesos BFF 2020 y UGF; necesidad de calibrar con datos chilenos; árboles puntúan por tamaño de copa (UGF).
- **Z06 (diseño pasivo y eficiencia):** NCC 2022 pasar de 6 a 7 estrellas: promedio A$2.058 por casa (A$11,65/m²); EDGE: medidas de bajo costo (sombreado externo, ventanas menores).
- **Z07 (impacto ambiental):** BASIX mostró brecha ex post (<40% cumplió); presentar rangos. Techos verdes: mantención 5–10% del capex/año.
- **Z08 (normativa e incentivos Chile):** verificar OGUC (envolvente térmica, bonos de constructibilidad), planes reguladores, ley de aguas lluvias y Ley 20.571 (net billing); discrepancia en fecha de CEV; si municipios pueden condicionar bonos; Colombia Res. 0194/2025 como precedente regional.
- **Z09 (datos y APIs):** LCAbyg (JSON y Revit en beta), EC3 API (cuotas y aviso previo), CO2data.fi, Boverket Klimatdatabas, KBOB.
- **Z10 (BIM/presupuesto):** LCAbyg importa Revit, schedules, CSV; modelo elemento→construcción→producto→etapa.
- **Z11 (oportunidades y competidores):** OneClick LCA (origen finlandés, ahora global), Tally, EC3, EDGE App (gratuita) y SBCC como referentes.
- **Z12 (casos chilenos):** Somma Inés de Suárez (EDGE Advanced) y Greystar EDGE Champion como casos chilenos; verificar con fuentes oficiales de IFC/GBCI.

---

## Anexo A. Umbrales de carbono comparados (orden de magnitud)

Advertencia: No son directamente comparables: difieren el alcance de módulos (A1-A5 frente a A-D), el período (50, 60 o 75 años), la superficie de referencia (útil, bruta, EBF) y si incluyen operación (QNG). Úsese solo como orden de magnitud y siempre con la nota de alcance.

| Iniciativa | Tipo | Valor | Unidad | Equivalente 50 años (kg CO2e/m²) | Alcance | Id |
|---|---|---|---|---|---|---|
| Dinamarca BR18 (2023) | todos >1.000 m2 | 12 | kg CO2e/m2/año | 600 | A1-A3, B4, B6 (incluye energía operacional), C3-C4; 50 años | Z05-001 |
| Dinamarca BR18 (1-7-2025) | apartamentos | 7.5 | kg CO2e/m2/año | 375 | +A4-A5 e incluye B6; 50 años | Z05-001 |
| Dinamarca BR18 (2029) | apartamentos | 6.1 | kg CO2e/m2/año | 305 | +A4-A5 e incluye B6; 50 años | Z05-001 |
| Finlandia Decreto 2/2026 (2026-2028) | apartamentos >=3 pisos | 16 | kg CO2e/m2/año | 800 | A1-A5, B4, B6 (incluye energía operacional), C1-C4, D1; 50 años | Z05-005 |
| Finlandia Decreto 2/2026 (2029) | apartamentos >=3 pisos | 12 | kg CO2e/m2/año | 600 | ídem | Z05-005 |
| Francia RE2020 Ic_construction (2022-2024) | logement collectif | 740 | kg CO2e/m2 | 740 | A-D (con módulo D), ACV dinámico, 50 años | Z05-002 |
| Francia RE2020 Ic_construction (2031) | logement collectif | 490 | kg CO2e/m2 | 490 | ídem | Z05-002 |
| Suecia propuesta Boverket 2023 (superada) | multifamiliar | 375 | kg CO2e/m2 BTA | 375 | solo A1-A5 | Z05-004 |
| Suecia borrador Boverket sept-2026 (para 2030) | multifamiliar | 235 | kg CO2e/m2 BTA | 235 | solo A1-A5 (sin operación) | Z05-004 |
| Londres GLA benchmark | residencial | 850 | kg CO2e/m2 GIA | 850 | solo A1-A5; aspiracional <500 | Z05-007 |
| LETI | vivienda | 500 | kg CO2e/m2 | 500 | solo A1-A5; mejor práctica 2020 (línea base 800; 2030 <300) | Z05-040 |
| RIBA 2030 v2 | vivienda | 800 | kg CO2e/m2 | 800 | A1-A5, B1-B5, C1-C4 con secuestro; meta 2025 (BAU 1.200; 2030 <625) | Z05-040 |
| Vancouver VBBL | Part 3 | 800 | kg CO2e/m2 | 800 | A1-A5, B1-B5, C1-C4; 60 años; ruta absoluta (benchmark 400) | Z05-011 |
| Suiza Minergie 2023 | multifamiliar | 11 | kg CO2-eq/m2 EBF/año | 550 | construcción, 60 años (SIA 2032); base EBF | Z05-047 |
| Alemania QNG-PLUS | vivienda | 24 | kg CO2e/m2 NRF/año | 1200 | incluye energía operacional (no comparable con el resto) | Z05-046 |

## Anexo B. Pesos de superficies verdes comparados

Advertencia: Los pesos difieren entre ciudades y no se derivan de mediciones; deben recalibrarse con datos chilenos. Repo = data/neteo/coeficientes.json (Infra-2026).

| Superficie | Berlín BFF 2020 | Londres UGF | Repo (coeficientes.json) |
|---|---|---|---|
| sellada | 0 | 0 | 0 |
| parcialmente sellada | 0.1 | — | 0.3 |
| vegetación sobre suelo natural | 1 | 1 | 1 |
| vegetación sobre losa 41-80 cm (Berlín) / sin suelo <80 cm (repo) | 0.6 | — | 0.5 |
| vegetación sobre losa 81-150 cm (Berlín) / sin suelo >80 cm (repo) | 0.7 | — | 0.7 |
| techo extensivo | 0.5 | 0.7 | 0.5 |
| techo intensivo | 0.8 | 0.8 | 0.8 |
| infiltración de lluvia de otras superficies | 0.2 | — | 0.2 |
| agua de lluvia (estanque) | 0.5 | 1 | 0.5 |
| muro vivo (wandgebunden) | 0.7 | — | 0.7 |
