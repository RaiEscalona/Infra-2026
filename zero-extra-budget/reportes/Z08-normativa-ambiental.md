# Z08 — Normativa chilena, certificaciones e incentivos ambientales en la construcción (al 2026-12-05)

**Agente Z08 · Proyecto Zero Extra Budget / NETEO · Fecha de consulta: 2026-12-05 · Versión 1.0**

Archivos: `data/env_regulations_cl.json` y `.csv` (65 registros), auxiliares en `scratch/Z08/` (textos BCN en XML y TXT, PDF del Diario Oficial, tablas OGUC extraídas como imagen, `build_dataset.py`, `fetch.sh`).

Convenciones: "verificado" = leí el texto oficial vigente (BCN, Diario Oficial, MINVU) con la fecha indicada. "No verificado" = no pude leer la fuente primaria. Los números de artículo y las tablas OGUC los leí del texto consolidado de Ley Chile (OGUC versión 2026-10-02, LGUC con modificaciones hasta 2026-06-24).

---

## 1. Resumen ejecutivo

1. **El marco ambiental duro que hoy toca el CAPEX de un proyecto de vivienda es chico y está en dos lugares: la reglamentación térmica (OGUC 4.1.10, vigente para permisos ingresados desde 2025-11-28) y la Calificación Energética de Viviendas obligatoria (DS 5/2024 MINVU, desde 2025-10-05).** Todo lo demás (carbono incorporado, techos verdes, arbolado, paisajismo de bajo riego, plan RCD) es voluntario, local o condición de una certificación. Eso fija el espacio de maniobra de NETEO: lo exigido no se puede recortar y lo voluntario solo se justifica si se paga con algo del mismo proyecto.
2. **La palanca de "presupuesto neutro" más concreta que encontré es normativa, no técnica: los PRC que pagan sostenibilidad con m² edificables.** Providencia (Modificación N.º 7 Barrio El Aguilucho, DO 2025-05-29) da **+30% de constructibilidad** por vivienda con Certificación de Vivienda Sustentable (CVS) y **+20% de densidad** por ≥50% de techo verde o ≥20% de área libre plantada a nivel; Lo Barnechea (PRC vigente desde 2025-10-30) también incluye un incentivo CVS. La base legal es el art. 184 de la LGUC (el decreto de Providencia cita también el 184 bis), hoy en el texto reemplazado por la Ley 21.807 (DO 2026-02-16), que lista expresamente "equipamiento y obras que aporten al cuidado ambiental y a la eficiencia energética".
3. **Los incentivos económicos directos para obra nueva privada casi no existen.** La franquicia tributaria de colectores solares (Ley 20.365) **venció** para viviendas con recepción posterior al 2020-12-31 y no encontré prórroga. El DS 27 (ex DS 255) y los subsidios fotovoltaico (75 UF) y solar térmico (59 UF) son para viviendas **existentes** de familias vulnerables (modo 1 "reestructurar", no obra nueva). El impuesto verde no toca a un proyecto inmobiliario (≥100 t MP o ≥25.000 tCO₂/año; US$5/tCO₂).
4. **Los incentivos financieros sí son reales, pero los captura el comprador o el crédito del proyecto.** BancoEstado EcoVivienda (CEV D o mejor), Scotiabank y BCI ofrecen hipotecarios con condiciones preferentes; la taxonomía T-MAS (mayo 2025) fija el umbral computable de "verde" para construcción residencial (CEV B o mejor, o CVS, EDGE Advanced, LEED Silver). Un piloto CES Inmobiliaria en Puerto Varas declaró ~2.000 UF de inversión adicional contra ~5.000 UF de ahorro en costo financiero (dato único, no auditado).
5. **Reglas duras que NETEO puede computar con datos que ya tiene o puede extraer del IFC:** U máximo por zona térmica (techo/muro/piso/puerta), % máximo de ventanas por orientación, umbrales SEIA (≥80 viviendas; ≥300 en zona saturada), aguas grises obligatorias (≥5.000 m² no residencial o carga de ocupación sobre umbral), cesión de áreas verdes (fórmula de densidad), aporte de espacio público (% = densidad × 11/2.000, tope 44%), azotea (≤25% de construcciones sobre la altura máxima) e intersección con humedales urbanos. En el dataset hay 30 registros computables, 16 parciales y 19 no computables.
6. **Hay documentos que parecen norma y no lo son.** El Plan Sectorial de Mitigación del MINVU (DS 40/2024) fue **retirado de Contraloría el 2026-03-27**; la Estrategia Nacional de Construcción Sustentable 2026-2050 es **anteproyecto**; la Hoja de Ruta RCD 2035, la NCh 3562 y la NCh 3626 son voluntarias salvo que una licitación o una certificación las citen. Ninguna impone carbono incorporado a un proyecto privado hoy.
7. **El repo contiene una atribución errónea**: DISENO.md y RESUMEN.md dicen que la Ley 21.770 obliga a hacer los planes reguladores en 18 a 24 meses. La Ley 21.770 es la Ley Marco de Autorizaciones Sectoriales; los plazos de planificación están en la Ley 21.807 (DO 2026-02-16), que fija un máximo de 3 años entre el acto de inicio y la consulta pública del anteproyecto. No verifiqué los "18 a 24 meses" (ver §12).

---

## 2. Hallazgos principales (cuantificados)

### 2.1 Reglamentación térmica OGUC 4.1.10 (DS 15/2024 MINVU) — la restricción de envolvente

- Publicada 2024-05-27, en vigor desde **2025-11-28** para todo permiso de edificación ingresado a partir de esa fecha. Alcanza uso residencial y equipamiento de educación y salud. En zonas con PDA que fija estándar propio, rige el PDA.
- Nueva zonificación **A-I** (NCh 1079:2019) en lugar de las 7 zonas del 2007. Santiago/Rancagua/Talca son **zona D**; la altura 2.000 msnm es el límite D/H en la RM.
- **Tabla 1 (U máx., W/m²K)**, leída de la imagen del texto BCN y confirmada en el Diario Oficial y en la presentación DITEC:

  | Zona | Techo | Muro | Piso vent. | Puerta |
  |---|---|---|---|---|
  | A | 0,84 | 2,10 | 3,60 | — |
  | B | 0,47 | 0,80 | 0,70 | 1,70 |
  | C | 0,47 | 0,80 | 0,87 | 1,70 |
  | **D** | **0,38** | **0,80** | **0,60** | 1,70 |
  | E | 0,33 | 0,60 | 0,60 | 1,70 |
  | F | 0,28 | 0,45 | 0,50 | 1,70 |
  | G | 0,28 | 0,40 | 0,39 | 1,70 |
  | H | 0,25 | 0,30 | 0,32 | 1,70 |
  | I | 0,25 | 0,35 | 0,32 | 1,70 |

  Alternativa por R100 del aislante (Tabla 2, ×100 m²K/W): zona D techo 263, muro 125, piso 167.
- **Ventanas (Tabla 3):** % máximo por orientación según U de la ventana. Zona D con U ≤3,2: Norte 80%, Oriente-Poniente 57%, Sur 44%, OGT 33% (aplica OGT si <60% del muro perimetral está expuesto). Ventanas en techo con pendiente ≤60° deben tener U ≤3,6. Alternativa: U ponderado ventana+muro (Tabla 5, zonas B-I).
- Nuevas exigencias: condensación superficial e intersticial (condiciones de cálculo Res. Ex. 1802 MINVU, DO 2025-12-03), infiltración de aire por provincia, permeabilidad de ventanas y puertas, ventilación obligatoria. Desde **mayo de 2027** la vivienda podrá acreditar por demanda de energía (precalificación CEV) en vez de por componentes (DITEC; la resolución con valores no la verifiqué).
- **PDA:** hay 17 planes vigentes; según un tercero (NormaCode, clase C), 11 fijan estándar térmico propio; el considerando 5 del DS 15/2024 lista 9. El PPDA de la RM (DS 31/2016) no fija estándar térmico de edificación. Ejemplo verificado: PDA Valle Central de O'Higgins (DS 1/2021 MMA) fija tabla propia para vivienda nueva y prohíbe calefacción a leña en las nuevas.

### 2.2 Calificación Energética de Viviendas (CEV)

- Ley 21.305 art. 3: calificación obligatoria para obtener la recepción definitiva; etiqueta obligatoria en la publicidad de venta; es "información básica comercial" (Ley 19.496).
- DS 5/2024 MINVU (DO 2024-10-05): obligatoria desde **2025-10-05** para toda vivienda nueva de constructoras e inmobiliarias; evaluación individual por vivienda (cada departamento); validez 10 años; plazo de 3 años prorrogable 3 más.
- Costo regulatorio: Ingevec (vía Diario Financiero, 2026-05-11) atribuye 3,04% de alza del costo de la vivienda a la CEV y 1,74% a RIC/SEC (4,78% energético). Dato de una constructora, clase C.

### 2.3 Certificaciones

| Sistema | Qué certifica | Costo (verificado) | Escala en Chile |
|---|---|---|---|
| **CES** (IC) | Edificios de uso público, hospitales, aeropuertos; versión Inmobiliaria en desarrollo | Arancel entidad administradora 20 UF (≤700 m²) a 550 UF (>80.000 m²) + IVA; honorarios de asesor referenciales 84-885 UF | 2025: 69 inscritos, 46 certificados; ~180 certificados acumulados (oct 2026) |
| **CVS** (MINVU, manual Res. Ex. 1.827/2025, DO 2025-12-10) | Vivienda nueva, pública o privada | Sin cobro de registro ni certificación según la minuta de la consulta de abril 2025 (no confirmado en el manual final); el mandante asume honorarios del asesor; no hay tarifa publicada | Sistema nuevo; no hay conteo verificado |
| **EDGE** (IFC) | Energía, agua y materiales ≥20% de ahorro | USD 349 + ~USD 0,22/m² (consultora); sobrecosto de obra 0-3% (consultora) | Líder en vivienda según Chile GBC; no obtuve conteo verificable |
| **LEED** | Edificios comerciales y residenciales | No encontré tarifa verificable; sobrecosto promedio LatAm 1,42% | 301 proyectos (2S 2024): 102 oficinas, 62 retail, 18 vivienda |
| Sello EE | Organizaciones, no edificios | — | No aplica a proyectos |
| ECSV/CCSV | Guías voluntarias; base de la CVS | — | Referencia técnica |

**CVS 2025:** niveles Certificado (solo obligatorios), Destacado 15-39,5, Avanzado 40-79,5, Sobresaliente ≥80 puntos. En macrozona Centro: paisajismo con evapotranspiración -30% (obligatorio en extensión y altura), riego eficiente -20% (obligatorio en extensión y altura; V1 con -50%), estudio de factibilidad de aguas grises obligatorio (V1 ≥30% y V2 ≥50% de reutilización), techo verde V1 ≥30% de la azotea sin vegetación artificial (en altura es obligatorio el informe de factibilidad según NCh 3626), plan RCD obligatorio (≥10% de valorización o ≥10% de tierra de excavación reutilizada; línea base de residuos 0,25 m³/m²).

### 2.4 Incentivos normativos en PRC (la moneda de "m² por sostenibilidad")

| PRC | Condición | Beneficio | Verificado |
|---|---|---|---|
| Providencia, Mod. 7 Aguilucho (Decreto 701 ex., 2025-05-29), art. 4.2.28 a) | CVS (precertificación al permiso, "Certificado" o más a la recepción) | **+30% del coeficiente de constructibilidad** | Sí (imagen de tabla en BCN) |
| Providencia, art. 4.2.28 b) | ≥50% techo verde (NCh 3626) o ≥20% área libre plantada a nivel; antejardín abierto | **+20% de la densidad máxima** | Sí |
| Lo Barnechea (DA 970/2025, DO 2025-10-30), Incentivo 8 | CVS | Beneficio según cuadros del cap. 2.1 | Condición sí; valores no leídos |
| Papudo (Decreto 405/2023), zona Z2b | Pasivo energético + 100% aguas grises + techos verdes en 80% de la ocupación + cesión por maremoto | Incentivos de zona | Condición sí |

Referencia de magnitud: la fusión predial da +30% (LGUC art. 63), pero queda sin aplicación donde el PRC usa el art. 184.

### 2.5 Espacio público y áreas verdes

- **Loteos (OGUC 2.2.5):** cesión de área verde = 0,1×d (%) hasta 70 hab/ha y 0,003×d + 6,79 (%) sobre 70, máximo 10%; equipamiento hasta 4%; 20% del área verde se destina a deporte o recreación al aire libre; ancho mínimo 3 m; cesiones totales ≤44% (LGUC art. 70).
- **Densificación (OGUC 2.2.5 Bis, Ley 20.958):** % a ceder = densidad de ocupación × 11/2.000 hasta 8.000 personas/ha; sobre eso, 44%. Densidad = carga de ocupación (OGUC 4.2.4) × 10.000 / superficie del terreno (más franja de hasta 30 m al eje del espacio público). Solo cuenta el **incremento** de carga. Se puede pagar en dinero (avalúo fiscal del suelo a ceder) o **ejecutando estudios, proyectos, obras y medidas por el mismo valor** (LGUC art. 179), siempre previo a la recepción. Esa alternativa es la forma legal de que el aporte se convierta en arbolado y verde sin gasto adicional.
- **Azotea verde (OGUC 2.6.3, DS 58/2019):** elementos sobre la altura máxima ≤25% de la azotea y ≤3,5 m; el 75% restante queda libre para terraza, vegetación o paneles.
- **Arbolado:** no hay norma nacional de arbolado en proyectos; son ordenanzas comunales (Maipú Decreto 107/2026 exige paleta arbórea y certificado de ejecución de áreas verdes; Padre Las Casas y Río Claro exigen autorización y reposición o compensación).

### 2.6 Agua

- **OGUC 4.1.17 (DS 10/2020 MINVU):** reutilización de aguas grises **obligatoria** en edificaciones de ≥5.000 m² (la vivienda queda como optativa) y por carga de ocupación: hospedaje/servicios >100 personas, educación >500, comercio >250 entre Arica y Valparaíso; >250, >1.000 y >500 respectivamente entre la RM y Magallanes (área urbana); terminales con sala de espera >500. Exigible a permisos solicitados desde ~2025-05-04 (cálculo: DS 40/2024 MINSAL en vigencia 2024-11-05 + 180 días).
- **DS 40/2024 MINSAL:** aprobación sanitaria del proyecto y autorización de funcionamiento por la SEREMI de Salud para cualquier sistema de reutilización.
- **Humedales urbanos (Ley 21.202, DS 15/2020 MMA):** la municipalidad puede postergar permisos mientras se tramita la declaración; las obras que alteren un humedal urbano van al SEIA "indistintamente de su superficie" (Ley 19.300 art. 10 letra s).
- **Escasez hídrica (Código de Agua art. 314):** decretos vigentes a 2026 en Coquimbo (Elqui, Limarí, Choapa), Arica (Lluta Bajo) y Chiloé. No restringen por sí solos el riego de un jardín privado de obra; eso depende de ordenanzas locales (no verificadas).

### 2.7 SEIA

- **Disparador g)** (DS 40/2012 art. 3 g.1): conjuntos de **≥80 viviendas** (≥160 si es vivienda social o progresiva) en zonas no cubiertas por un IPT con EAE; equipamiento con ≥5.000 m² construidos, o ≥20.000 m² de predio, o ≥800 personas, o ≥200 estacionamientos.
- **Disparador h)** (zonas latentes o saturadas): ≥7 ha o ≥300 viviendas; edificios de uso público ≥5.000 personas o ≥1.000 estacionamientos; extensión urbana con sistemas propios de agua y alcantarillado.
- **DIA vs EIA:** EIA solo si se activa al menos uno de los efectos del art. 11 (a-f); en otro caso, DIA con 60 días de pronunciamiento (art. 18).

### 2.8 Residuos de construcción y demolición (RCD)

- No hay norma nacional que obligue a un plan de RCD en el permiso. La NCh 3562 (Decreto 37 exento MINVU, 2019) es voluntaria. Sí hay sanción por disposición ilegal: Ley 20.879, multa de 2 a 100 UTM al que encarga o deposita (20 a 150 UTM si son residuos peligrosos).
- Metas: Hoja de Ruta RCD 2035 (70% valorizado; sectorial, 2020) y NDC 2025 M12 (40% de RCD valorizables al 2035; 60% de licitaciones públicas con criterios de economía circular al 2030).
- La Ley REP (20.920) obliga al **productor** de envases, neumáticos, aparatos eléctricos y electrónicos, baterías, pilas y aceites; no al constructor por sus escombros.

---

## 3. Fuentes verificadas

| # | Fuente | Organismo | URL exacta | Clase | Consulta |
|---|---|---|---|---|---|
| 1 | Ley 21.455 Marco de Cambio Climático (v. 2025-07-11) | BCN | https://www.bcn.cl/leychile/navegar?idNorma=1177286 | A | 2026-12-05 |
| 2 | Ley 21.305 Eficiencia Energética | BCN | https://www.bcn.cl/leychile/navegar?idNorma=1155887 | A | 2026-12-05 |
| 3 | DS 5/2024 MINVU, Reglamento CEV | BCN | https://www.bcn.cl/leychile/navegar?idNorma=1207208 | A | 2026-12-05 |
| 4 | DS 15/2024 MINVU (OGUC 4.1.10) | BCN / Diario Oficial 2024-05-27 | https://www.bcn.cl/leychile/navegar?idNorma=1203817 ; https://www.minvu.gob.cl/wp-content/uploads/2024/10/Modificacion-art-4110-OGUC_Reglamentacion-Termica.pdf | A | 2026-12-05 |
| 5 | DITEC: Actualización art. 4.1.10 OGUC | MINVU | https://www.minvu.gob.cl/wp-content/uploads/2026/01/Art-4-1-10-OGUC_RES-EDU-SAL_DITEC.pdf | B | 2026-12-05 |
| 6 | OGUC (DS 47/1992), texto consolidado v. 2026-10-02 (arts. 2.2.5, 2.2.5 Bis, 2.6.3, 4.1.10, 4.1.17) | BCN | https://www.bcn.cl/leychile/navegar?idNorma=8201 | A | 2026-12-05 |
| 7 | LGUC (DFL 458/1975), arts. 63, 70, 118, 179, 184 | BCN | https://www.bcn.cl/leychile/navegar?idNorma=13560 | A | 2026-12-05 |
| 8 | Ley 20.958 Aportes al Espacio Público | BCN | https://www.bcn.cl/leychile/navegar?idNorma=1095541 | A | 2026-12-05 |
| 9 | Ley 20.920 REP | BCN | https://www.bcn.cl/leychile/navegar?idNorma=1090894 | A | 2026-12-05 |
| 10 | Ley 21.075 aguas grises (v. 2025-09-29) | BCN | https://www.bcn.cl/leychile/navegar?idNorma=1115066 | A | 2026-12-05 |
| 11 | DS 10/2020 MINVU (OGUC 4.1.17) | BCN | https://www.bcn.cl/leychile/navegar?idNorma=1153728 | A | 2026-12-05 |
| 12 | DS 40/2024 MINSAL reglamento aguas grises | BCN | https://www.bcn.cl/leychile/navegar?idNorma=1203416 | A | 2026-12-05 (texto no descargado; leído en extractos de búsqueda) |
| 13 | Ley 21.202 humedales urbanos | BCN | https://www.bcn.cl/leychile/navegar?idNorma=1141461 | A | 2026-12-05 |
| 14 | DS 15/2020 MMA reglamento humedales urbanos | BCN | https://www.bcn.cl/leychile/navegar?idNorma=1152029 | A | 2026-12-05 (extracto) |
| 15 | Ley 19.300 Bases Generales del Medio Ambiente (v. 2026-10-17) | BCN | https://www.bcn.cl/leychile/navegar?idNorma=30667 | A | 2026-12-05 |
| 16 | DS 40/2012 Reglamento SEIA (v. 2026-01-21) | BCN | https://www.bcn.cl/leychile/navegar?idNorma=1053563 | A | 2026-12-05 |
| 17 | Ley 20.365 franquicia SST | BCN | https://www.bcn.cl/leychile/navegar?idNorma=1005169 | A | 2026-12-05 |
| 18 | Ley 21.118 net billing | BCN | https://www.bcn.cl/leychile/navegar?idNorma=1125560 | A | 2026-12-05 |
| 19 | Ley 20.780 art. 8 impuesto verde | BCN | https://www.bcn.cl/leychile/navegar/imprimir?idNorma=1067194&idParte=9509251 | A | 2026-12-05 (extracto) |
| 20 | Decreto 701 exento Providencia, Mod. 7 Aguilucho | BCN / DO 2025-05-29 | https://www.bcn.cl/leychile/navegar?idNorma=1213740 | A | 2026-12-05 |
| 21 | Ordenanza Local PRC Lo Barnechea 2025 | Municipalidad | https://lobarnechea.cl/wp-content/uploads/2025/10/ORDENANZA-LOCAL_SIN-FIRMA.pdf | B | 2026-12-05 (extracto) |
| 22 | Decreto 405/2023 PRC Papudo | BCN | https://www.bcn.cl/leychile/navegar?idNorma=1190551 | A | 2026-12-05 (extracto) |
| 23 | DS 58/2019 MINVU (techos verdes, OGUC 2.6.3) | BCN | https://www.bcn.cl/leychile/navegar?idNorma=1129304 | A | 2026-12-05 (extracto) |
| 24 | DDU 540 (2026-03-10), arts. 183-184 LGUC | MINVU | https://www.minvu.gob.cl/wp-content/uploads/2019/06/DDU-540.pdf | B | 2026-12-05 |
| 25 | Manual CVS 2025 (Res. Ex. 1.827; DO 2025-12-10) | MINVU | https://www.minvu.gob.cl/wp-content/uploads/2025/12/Manual-de-Certificacion-de-Vivienda-Sustentable-2025.pdf | B | 2026-12-05 |
| 26 | CES aranceles | Instituto de la Construcción | https://www.certificacionsustentable.cl/aranceles-2/ | A | 2026-12-05 |
| 27 | CES balance 2025 | CES | https://www.certificacionsustentable.cl/ces-cierra-un-2025-marcado-por-la-descentralizacion-y-el-liderazgo-en-salud/ | B | 2026-12-05 |
| 28 | Edifica 2026: piloto CES Inmobiliaria | Instituto de la Construcción | https://www.iconstruccion.cl/2026/10/23/ic-y-ces-destacaron-en-edifica-2026-el-valor-de-la-colaboracion-y-la-certificacion-sustentable-para-el-sector-construccion/ | C | 2026-12-05 |
| 29 | Taxonomía T-MAS (versión final 2025-05-29) | Min. Hacienda | https://data.sbfnetwork.org/sites/default/files/2025-10/2025.05.29%20-%20Sistema%20de%20Clasificacion%20T-MAS%20VF%20%281%29.pdf | B | 2026-12-05 |
| 30 | Plan sectorial MINVU y expediente (DS 40/2024 retirado) | MINVU | https://www.minvu.gob.cl/ditec/plan-sectorial-de-mitigacion-y-adaptacion-al-cambio-climatico-para-ciudades/ | B | 2026-12-05 |
| 31 | Anteproyecto ENCS 2026-2050 | MINVU | https://territoriociudadano.minvu.gob.cl/sites/default/files/2026-07/01_anteproyecto_encs.pdf | B | 2026-12-05 |
| 32 | NDC 2025 (resumen sector privado) | Unidos por la Acción Climática | https://unidosporlaaccionclimatica.cl/pdfs/NDC%203.0%20Hoja%20de%20Ruta%20Clim%C3%A1tica%20para%20el%20Sector%20Privado%20de%20Chile%202025-2035.pdf | C | 2026-12-05 |
| 33 | PDA/PPDA con estándar térmico (17 planes) | NormaCode | https://normacode.cl/blog/pda-exigencias-termicas-comuna/ | C | 2026-12-05 |
| 34 | PDA Valle Central O'Higgins (DS 1/2021 MMA) | MMA | https://ppda.mma.gob.cl/wp-content/uploads/2023/03/DS-N%C2%B01-2021-Establece-Plan-de-Descontaminacion-Atmosferica-para-el-Valle-Central-de-la-Region-del-Libertador-General-Bernardo-O%C2%B4Higgins-1.pdf | B | 2026-12-05 |
| 35 | PPDA RM (DS 31/2016) | MMA | https://ppda.mma.gob.cl/wp-content/uploads/2018/05/DTO-31_24-Establece-plan-de-prevencion-y-descontaminacion-atmosferica-para-la-Region-Metropolitana-de-santiago.pdf | B | 2026-12-05 |
| 36 | Llamado DS 27 cap. IV 2026 (Res. Ex. 1048) | MINVU / SERVIU Valparaíso | https://valpo.serviu.cl/portalep/wp-content/uploads/2026/01/2026.07.22-Llamados-DS27-2026-DPH-NACIONAL.pdf | B | 2026-12-05 |
| 37 | Llamado especial DS 19 2026 | MINVU | https://www.minvu.gob.cl/postulacion/llamado-especial-a-concurso-ano-2026-para-proyectos-habitacionales-ds-19/ | B | 2026-12-05 |
| 38 | EcoVivienda BancoEstado | Ministerio de Energía | https://pfinanciamiento.minenergia.cl/?financiamiento=ecovivienda | B | 2026-12-05 |
| 39 | Hoja de Ruta RCD 2035 | Construye2025 | https://construye2025.cl/wp-content/uploads/2022/07/Hoja-de-Ruta-RCD-Economia-Circular-en-Construccion.pdf | C | 2026-12-05 |
| 40 | NCh 3562 (Decreto 37 exento) | BCN | https://www.bcn.cl/leychile/navegar?idNorma=1136693 | A | 2026-12-05 (extracto) |
| 41 | Decretos de escasez hídrica | DGA | https://dga.mop.gob.cl/derechos-de-agua/proteccion-de-las-fuentes/decretos-de-escasez-2/ | B | 2026-12-05 |
| 42 | Maipú, Decreto Alcaldicio 107/2026 (arbolado) | Municipalidad de Maipú | https://www.transparenciamaipu.cl/wp-content/uploads/2026/01/ordenanza-arbolado-urbano-2026.pdf | B | 2026-12-05 |
| 43 | Informe Chile GBC (Green Building Market Report) y notas de prensa | Chile GBC / El Diario Inmobiliario | https://eldiarioinmobiliario.cl/noticias/chile-se-ubica-cuarto-en-proyectos-leed-a-nivel-regional/ | C | 2026-12-05 |
| 44 | Ingevec / costo energético en vivienda | Diario Financiero | https://www.df.cl/empresas/construccion/normativas-costos-laborales-y-escenario-global-las-cinco-variables-que | C | 2026-12-05 (extracto) |

---

## 4. Datos efectivamente disponibles

- `data/env_regulations_cl.json` (+ `.csv`): **65 registros** con norma, artículo, exigencia o incentivo, ámbito y condición, valor o umbral, computable (sí/parcial/no) y dato necesario, monto del incentivo, regla en pseudocódigo (cuando es computable), relevancia para Zero Extra Budget, URL y fecha.
  - Por categoría: energía 13, clima 12, certificación 9, incentivo normativo 8, financiero 6, agua 5, área verde 4, residuos 4, SEIA 4.
  - Por computabilidad: sí 30, parcial 16, no 19.
  - Por clasificación de fuente: A 32, B 24, C 9. Por confianza: alta 40, media 21, baja 4.
- Bloque `tablas_referencia` del JSON, listo para cargar como tabla: U máx. y R100 por zona A-I, % de ventanas zona D por orientación, fórmulas de cesión (2.2.5 y 2.2.5 Bis), niveles CVS y aranceles CES.
- Textos fuente en `scratch/Z08/`: XML y TXT de BCN (Ley 21.455, 21.305, 20.920, 21.075, 21.202, 20.958, 20.365, 21.118, 19.300, DS 40/2012, DS 5/2024, DS 15/2024, DS 10/2020, Decreto 701 Providencia), copia de OGUC y LGUC, PDF del Diario Oficial del DS 15/2024, manual CVS 2025, taxonomía T-MAS, ENCS, plan sectorial MINVU, DDU 540, y las imágenes de tablas (`arts/`, `prov/`).

**Lo que NO está en mi dataset:** el mapa comuna → zona térmica A-I (lo publicó el agente Z06 en `data/thermal_zones_cl.json`, clave `tabla_comunas`, fuente MINVU/CEV NCh 1079:2019; no lo verifiqué); tablas U de cada PDA; cuadros del cap. 2.1 de Lo Barnechea; contenido de NCh 3626 y de NCh 1079 (normas de pago).

---

## 5. Pruebas de acceso

| # | Consulta o comando | Fecha | Resultado |
|---|---|---|---|
| 1 | Servidores MCP disponibles (`mcp_list_servers`) | 2026-12-05 | Solo `linear` y `Playwright`. **Croma no estaba disponible en esta sesión**, por lo que no pude usar `leychile_norms_search`, `leychile_articles_search` ni `contraloria_cl_dictamenes_search`. Sustituí por `curl` sobre la exportación XML de BCN, `web_search` y `webfetch` |
| 2 | `curl https://www.leychile.cl/Consulta/obtxml?opt=7&idNorma=1180924` sin User-Agent | 2026-12-05 | HTTP 401, 0 bytes |
| 3 | `curl -A "Mozilla/5.0 ..." https://www.bcn.cl/leychile/Consulta/obtxml?opt=7&idNorma=<id>` (script `fetch.sh`, 4 reintentos con pausa de 12 s) | 2026-12-05 | 200 en: 1177286, 1090894, 1155887, 1115066, 1141461, 1095541, 1005169, 30667, 1125560 (tras reintento), 1203817, 1207208, 1053563, 1213740, 1153728; XML convertido con `bcn_xml2txt.py` (copia del script de AccessChile) |
| 4 | OGUC y LGUC: reuso de `bcn_8201.xml`, `oguc.txt`, `lguc.txt` del agente de accesibilidad (solo lectura) y `extract_articles.py` para art. 4.1.10 | 2026-12-05 | 20 imágenes de tablas del art. 4.1.10 extraídas; tablas 1, 2 y 3 leídas visualmente; imagen del 2.2.5 Bis leída |
| 5 | Descarga de PDF con `curl -A` y extracción con `uv run --with pypdf` / `pymupdf`: DS 15/2024 (DO), DITEC 4.1.10, CVS 2025, T-MAS (442 págs.), ENCS (66 págs.), plan sectorial MINVU (277 págs.), DDU 540, Chile GBC 2025 | 2026-12-05 | OK. El PDF de Chile GBC es casi todo gráfico: no se extrajeron cifras de EDGE |
| 6 | Tabla 1 del DS 15/2024 en el PDF del Diario Oficial: `pypdf` no extrae tablas (son imágenes) | 2026-12-05 | Renderizado con `pymupdf` a PNG y lectura visual; coincide con el texto BCN y con DITEC. Verificación cruzada: los 27 valores U (9 zonas × techo, muro, piso ventilado) coinciden con `data/thermal_zones_cl.json` de Z06, transcrito de forma independiente desde la lámina DITEC |
| 7 | `web_search` (≈30 consultas) y `webfetch` (MINVU plan sectorial, NormaCode, IC) | 2026-12-05 | OK. Sin fallos de DNS relevantes |
| 8 | Texto de DS 40/2024 MINSAL, DS 15/2020 MMA, Decreto 405/2023 Papudo, DS 58/2019, DS 10/2020: solo DS 10/2020 descargado completo | 2026-12-05 | DS 40/2024 y los demás: leí extractos que devuelve la búsqueda, no el texto completo; marcados con confianza media donde corresponde |
| 9 | Firecrawl | — | No configurado (según BRIEFING) |

---

## 6. Ejemplos reales

1. **Regla térmica en Santiago (zona D):** muro ≤0,80 W/m²K, techo ≤0,38, piso ventilado ≤0,60, puerta ≤1,70; ventana de U 3,2 puede ocupar hasta 80% del muro norte, 57% oriente-poniente y 44% sur.
2. **Cálculo de aporte al espacio público:** para una densidad de ocupación de 2.000 personas/ha, % a ceder = 2.000×11/2.000 = 11% del terreno (o su avalúo fiscal). Para 8.000 personas/ha, 44%. Pagar el aporte con obras de espacio público (arbolado, jardines de lluvia) es una alternativa legal.
3. **Providencia, Aguilucho:** un proyecto residencial con CVS "Certificado" gana +30% de constructibilidad; con ≥50% de azotea verde (NCh 3626) o ≥20% de área libre plantada a nivel gana +20% de densidad máxima.
4. **SEIA:** un conjunto de 90 viviendas privadas en una zona cuyo IPT no tiene EAE entra al SEIA (≥80 viviendas); con 79 no entra. En una zona saturada o latente el umbral pasa a 300 viviendas o 7 ha.
5. **Piloto CES Inmobiliaria, Puerto Varas (Ensamble Desarrollos Inmobiliarios):** ~2.000 UF de inversión adicional; ~5.000 UF de menor costo financiero; neto 2.000-3.000 UF (declaración pública del jefe de CES, 2026-10-22, no auditada).
6. **EDGE Advanced, Somma Vista Calán (Greystar, Las Condes, 14.404 m², ~US$40 millones):** ahorros estimados de 28% en energía, 25% en agua y 43% en materiales.

---

## 7. Cobertura (geográfica y temporal)

- **Geográfica:** nacional para ley, OGUC, CEV, taxonomía y certificaciones. Local solo para tres PRC (Providencia, Lo Barnechea, Papudo) y tres ordenanzas de arbolado (Maipú, Padre Las Casas, Río Claro). **No hay un catálogo nacional de incentivos PRC**: encontré dos en la RM y uno en el litoral por búsqueda web, y otras comunas pueden tener casos que no vi.
- **Temporal:** vigente al 2026-12-05. Fechas de versión: OGUC 2026-10-02, LGUC con modificaciones hasta 2026-06-24, Ley 19.300 2026-10-17, DS 40/2012 2026-01-21. Incluí las normas nuevas relevantes del 2025-2026 (RT 4.1.10, CEV obligatoria, CVS 2025, T-MAS, Ley 21.807, DDU 540). No busqué proyectos de ley en trámite salvo mención de la Ley de Residuos Orgánicos (no tratada).
- **Fuera de alcance de este informe:** accesibilidad (AccessChile), normas de seguridad estructural y de incendio, norma lumínica DS 1/2022 (en el repo), ruido de obra (DS 38/2011 MMA: no verifiqué sus umbrales), áridos y concesiones de extracción (no encontré norma relevante a escala de proyecto).

---

## 8. Limitaciones

1. **Croma no estuvo disponible**, así que no consulté dictámenes de Contraloría ni usé la búsqueda de artículos de BCN. Sin dictámenes no puedo decir cómo interpretan las DOM temas como la medianería en el cálculo de ventanas o la acreditación de techos verdes.
2. **Tablas OGUC leídas desde imágenes de 500 px.** Las tablas 1, 2 y 3 se contrastaron con el Diario Oficial y con DITEC. La Tabla 3 la verifiqué solo para la zona D; las demás zonas están en `scratch/Z08/arts/` como imágenes.
3. **Normas de pago no leídas**: NCh 3626 (techos verdes), NCh 1079 (zonificación), NCh 853 (cálculo de U), NCh 3562. No puedo afirmar cargas, fuego ni mantención de techos y fachadas verdes; solo que la CVS y los PRC exigen cumplir NCh 3626.
4. **EDGE y LEED:** no obtuve el número de proyectos EDGE certificados en Chile (el reporte Chile GBC lo entrega en gráficos) ni tarifas LEED verificables. Los costos EDGE vienen de una consultora (clase C).
5. **Costos de cumplimiento y de certificación** son rangos publicados, no cotizaciones a un proyecto concreto. El 0-3% de sobrecosto EDGE y el 1,42% de LEED son literatura; el 3,04% de CEV es de una sola constructora.
6. **PDA:** el conteo 11 de 17 viene de un tercero; no revisé los 17 decretos. Solo O'Higgins fue leído (parcialmente).
7. **Reglamentos pendientes** que no encontré: art. 40 de la Ley 21.455 (cambio climático en SEIA), art. 30 (certificación voluntaria de GEI), resolución de demanda de energía para 4.1.10 (2027).
8. **Incentivos en PRC:** los beneficios de Lo Barnechea (cuadros del cap. 2.1) no se leyeron; los de Providencia están leídos de imágenes y se limitan a un polígono.
9. **Las fechas de exigibilidad de OGUC 4.1.17** (2025-05-04) son un cálculo mío a partir de dos plazos de 180 días; no hay publicación oficial que lo confirme.
10. **Decretos de escasez en RM/Valparaíso (abril 2026):** solo una nota de prensa; no figura en la página de la DGA consultada.

---

## 9. Oportunidades de innovación

1. **"Calculadora de monedas urbanísticas".** NETEO puede cruzar dos bases que ya tiene (normativa por manzana y medidas verdes) con los incentivos del art. 184: "con este techo verde y esta área plantada tu PRC te da +X m²". Hoy cada DOM publica esto en PDF y no hay una herramienta que lo calcule. Es el único mecanismo que paga la sostenibilidad con ingresos del mismo proyecto.
2. **Optimizador de la CVS por puntos por UF.** La CVS 2025 publica puntajes por requisito y macrozona (tabla 3 del manual). Maximizar puntos sujeto a CAPEX neutro es un problema de mochila resoluble; el resultado se traduce en nivel (Destacado, Avanzado, Sobresaliente) y, donde hay PRC, en constructibilidad.
3. **Chequeo ambiental previo al permiso.** Un solo panel que responde, para un predio y un programa: ¿entra al SEIA?, ¿hay humedal urbano?, ¿zona saturada con PDA térmico propio?, ¿aguas grises obligatorias?, ¿qué aporte de espacio público paga? Todo con reglas computables del dataset.
4. **Aporte al espacio público convertido en obra verde.** Con el avalúo fiscal del SII y la carga de ocupación del programa, calcular el aporte en dinero y proponer obras equivalentes (arbolado, jardín de lluvia, pavimento permeable) a precio unitario, como oferta a la DOM.
5. **Plan RCD automático.** Con cubicación de demolición/excavación y la línea base de 0,25 m³/m² del MINVU, generar un plan NCh 3562 y una meta de valorización ≥10% para la CVS.
6. **Pre-llenado de taxonomía T-MAS.** Declaración B6 desde la CEV, A1-A3 desde NETEO y DAP: lista para entregar a un banco que financie con etiqueta verde.

---

## 10. Recomendaciones para el MVP (cómo encaja en "Zero Extra Budget")

**Principio:** lo que la norma exige entra al CAPEX base como restricción dura (no se negocia ni se "paga" con ahorro operacional); lo que la norma premia entra como moneda de intercambio.

1. **Capa de reglas duras (implementar primero):**
   - Envolvente: `U_muro ≤ T1[zona].muro`, `U_techo ≤ T1[zona].techo`, `U_piso ≤ T1[zona].piso`, `U_puerta ≤ 1,70`; ventanas por orientación (Tabla 3) con el azimut de cada cara del IFC; verificación de condensación como bandera (no se resuelve sin capas).
   - SEIA: 80 viviendas, 300 en zona saturada, equipamiento 5.000 m²/20.000 m²/800 personas/200 estacionamientos.
   - Aguas grises: ≥5.000 m² no residencial o carga sobre umbral por región.
   - Cesión y aporte de espacio público con las dos fórmulas.
   - Azotea: ≤25% de construcciones sobre la altura máxima.
   - Humedales: intersección con la capa SIMBIO (MMA).
   - Fuente: `tablas_referencia` y registros ENV-014, 015, 049, 050, 053, 055, 062, 063.
2. **Capa de monedas (segunda prioridad):** CVS → constructibilidad (+30% en Aguilucho), techo verde ≥50% → +20% densidad. Fórmula de equilibrio (supuesto de trabajo, a calibrar con el cliente): `ΔCAPEX_verde + costo_asesor_CVS ≤ Δm²_vendibles × (precio_neto_m² − costo_marginal_m²)`. Si se cumple, la mejora es CAPEX-neutra o mejor; si no, se reporta como "necesita incentivo".
3. **Aporte al espacio público como obra verde:** presentar siempre las dos alternativas (dinero vs obra equivalente) y marcar la segunda como "reubicación de gasto", no como ahorro.
4. **Objetivo CEV B o mejor por defecto:** es el umbral de la taxonomía T-MAS, suma puntos en DS 19 (≥B) y es el gatillo habitual de tasa preferencial. Cualquier rediseño de NETEO debe mostrar la letra CEV antes/después; un rediseño que la empeore es descartado.
5. **Mostrar los beneficios operacionales y financieros aparte** (netbilling, menor tasa, ahorro de calefacción), nunca como pago de la mejora. El caso de Puerto Varas es una historia útil pero de un solo proyecto sin auditar.
6. **No presentar como disponible lo que no lo está:** franquicia Ley 20.365 (vencida), subsidios DS 27 (vivienda existente), plan sectorial MINVU (retirado), carbono incorporado como exigencia (no existe).
7. **Para el modo 1 (reestructurar zona existente):** el DS 27 cap. IV (acondicionamiento térmico 151-578 UF según zona, SST 59 UF, FV 75 UF) es la única fuente pública concreta aplicable a retrofit de viviendas sociales.

---

## 11. Preguntas pendientes

1. ¿Existe la resolución MINVU con los valores límite de demanda de energía para la vía "precalificación" de 4.1.10 (mayo 2027)? Es la que abriría el trade-off envolvente vs sistemas.
2. ¿Cuántas comunas más tienen incentivos de constructibilidad por CVS, CES o techos verdes en su PRC? Hace falta recorrer los PRC aprobados desde 2025 (varios deben estar adaptándose a la Ley 21.807).
3. ¿Cuál es el valor del incentivo en Lo Barnechea (cuadros del cap. 2.1)?
4. ¿Cuál es el plazo real de la Ley 21.807 para que los PRC se actualicen (el repo dice "18 a 24 meses", no lo pude confirmar)?
5. ¿Cuántos proyectos EDGE hay certificados en Chile y cuánto cuesta realmente certificar LEED en proyectos residenciales?
6. ¿Qué dicen las DOM y Contraloría sobre acreditar techos verdes para incentivos (NCh 3626)? Sin Croma no consulté dictámenes.
7. ¿Cuál es la lista actualizada de decretos de escasez que afectan a RM y Valparaíso y qué restricciones de riego traen?
8. ¿Cuál es el contenido exacto de NCh 3626 sobre cargas, fuego y mantención? Habría que comprar o consultar la norma.

---

## 12. Qué confirma, corrige o refuta del repo

| Dato del repo | Estado | Detalle |
|---|---|---|
| DISENO.md §3: inmobiliaria usa "CES y CVS; Calificación Energética; incentivos del PRC (art. 184 LGUC); aportes al espacio público (Ley 20.958) que puede pagar en obra verde" | **Confirma y precisa** | El art. 184 (v. 2026-02-16) nombra "obras que aporten al cuidado ambiental y a la eficiencia energética"; el art. 179 permite materializar el aporte en obras. Pero la CES es para edificios de uso público (hay versión inmobiliaria en desarrollo) y la CEV ya no es opcional: es obligatoria desde 2025-10-05 |
| DISENO.md §3 y RESUMEN.md: "Ley 21.770, plazos de 18 a 24 meses [para planes reguladores]" | **Corrige** | La Ley 21.770 es la Ley Marco de Autorizaciones Sectoriales (DO 2025-09-29), que además modifica la Ley 21.075. Los plazos de planificación están en la Ley 21.807 (DO 2026-02-16): proceso termina automáticamente si pasan más de 3 años entre el acto de inicio y la consulta pública del anteproyecto. "18 a 24 meses" no lo pude verificar |
| `intervenciones.json` → `techo_solar_fv`: normativa "Ley 21.118 Net Billing" | **Confirma** | Tope de 300 kW por inmueble; remanentes se descuentan en facturas; pago para residenciales ≤20 kW |
| `intervenciones.json` → `agua_reuso_aguas_grises`: Ley 21.075, reglamento y autorización de SEREMI Salud | **Confirma y completa** | Falta que OGUC 4.1.17 hace obligatorio el reuso en edificios de ≥5.000 m² no residenciales y por carga de ocupación, vigente para permisos solicitados desde ~mayo de 2025 |
| `intervenciones.json` → `techo_extensivo_sedum_nativas`: carga saturada 80-150 kg/m² | **No verificado** | NCh 3626 es de pago y no la leí; sin fuente chilena para ese rango |
| DISENO.md §9.1: "techos existentes solo admiten extensivo (≤150 kg/m²)" | **No verificado** | Igual que arriba |
| DISENO.md: "se paga sola en la parte solar" (retorno 6-10 años) | **Sin cambios** | Es ahorro operacional; en ZEB se reporta aparte. La franquicia Ley 20.365 que cubría solar térmico está vencida |
| DISENO.md §6 y §10: normativa por Croma | **Completa** | Sumar la tabla térmica por zona y el override por PDA; hoy el motor `normativa` parece cubrir altura y patrimonio (según DISENO), no la envolvente |
| DISENO.md §3: "CES y CVS" como sellos que suma el proyecto | **Actualiza** | El manual CVS cambió en dic-2025 (Res. Ex. 1.827), pasa a ser administrado por MINVU (sin cobro de registro según la minuta de consulta), y sus niveles son 15-39,5/40-79,5/≥80 puntos; fuentes de consultoras todavía citan 30-59,5/≥60 de 2020 |
| `_casos_chile_y_costos.md` y otros: costos convertidos de EE. UU./España | **Aporta** | Datos chilenos con fuente: aranceles CES (UF), costo CEV (3,04% según Ingevec), subsidios DS 27 (UF), línea base RCD (0,25 m³/m²) |

---

## Notas para otros agentes

- **Z02 (presupuesto, value engineering):** el costo regulatorio ya está en la base (CEV 3,04% según Ingevec, RIC/SEC 1,74%); la RT 2025 sube U exigido sin cifra oficial de sobrecosto (solo tesis UC sin cifras). Costos de certificación en UF: CES arancel 20-550 UF + asesor 84-885 UF; CVS sin cobro de registro según la minuta de consulta (honorarios de asesor aparte, sin tarifa publicada); EDGE ~USD 349 + 0,22/m².
- **Z03 (carbono y ACV):** la taxonomía T-MAS ya pide EN 15978: B6 desde la CEV (kgCO₂e/m² año) y A1-A3 desde DAP de ≥2 materiales estructurales y ≥2 otros. MINVU trabaja en adoptar EN 15978. Las metas ECLP piden reporte público de huella total de toda vivienda nueva al 2030 y -10% operacional vs línea base 2025.
- **Z04 (flora):** la CVS exige paisajismo con evapotranspiración -30% y riego -20% (obligatorio en extensión y altura); Maipú exige paleta arbórea y certificado de ejecución de áreas verdes. La lista de especies debe cruzarse con paletas municipales y con el requisito "sin vegetación artificial" del techo verde V1.
- **Z05 (políticas internacionales):** Chile ya tiene un esquema de "incentivo urbanístico por sustentabilidad" (art. 184 LGUC) comparable a los bonos de densidad de otras ciudades; la novedad es la Ley 21.807 (2026) que lo amplía incluso a zonas típicas.
- **Z06 (diseño pasivo y eficiencia):** U máximos por zona y % de ventanas por orientación (Tabla 3, zona D completa en `tablas_referencia`), alternativa Upvm (Tabla 5, no extraída), condensación e infiltración. El mapa comuna → zona está en `data/thermal_zones_cl.json` (Z06); mis U por zona coinciden 27 de 27 con el suyo.
- **Z07 (impacto ambiental):** umbrales SEIA (80/160 viviendas; 5.000 m²/20.000 m²/800 personas/200 estacionamientos; 300 viviendas o 7 ha en zona saturada), DIA con 60 días, línea base RCD de 0,25 m³/m².
- **Z09 (datos y APIs):** BCN exporta XML con `https://www.bcn.cl/leychile/Consulta/obtxml?opt=7&idNorma=<id>` **solo con User-Agent de navegador**; sin él devuelve 401; con límite de tasa (reintentar con pausa de ≥10 s). La capa de humedales urbanos está en `https://arcgis.mma.gob.cl/server/rest/services/SIMBIO/SIMBIO_HUMEDALES/FeatureServer/1`. Decretos de escasez: página DGA con mapa y planilla.
- **Z10 (BIM / presupuesto):** para evaluar la RT, el IFC debe entregar: azimut y área de cada muro perimetral, área de vanos por cara, U de cada complejo, piso ventilado y áreas de techo; para PRC, carga de ocupación y m² por destino.
- **Z11 (competidores):** NormaCode (normacode.cl) ofrece un evaluador térmico/CEV enfocado en PDA y 4.1.10; es competencia indirecta en la capa normativa.
- **Z12 (casos chilenos):** casos con fuente: Providencia Aguilucho (CVS +30%), Lo Barnechea (CVS), Papudo (techos verdes 80% como condición), Somma Vista Calán (EDGE Advanced, Greystar), piloto CES Puerto Varas (2.000 UF → 5.000 UF).
