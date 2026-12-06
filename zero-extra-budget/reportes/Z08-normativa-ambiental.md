# Z08 — Normativa chilena, certificaciones e incentivos ambientales en la construcción (al 2026-12-05)

**Agente Z08 · Proyecto Zero Extra Budget / NETEO · Fecha de consulta: 2026-12-05 · Versión 2.0 (ronda 2, con Croma)**

Archivos: `data/env_regulations_cl.json` y `.csv` (82 registros; 44 con `verificado_croma: true`), auxiliares en `scratch/Z08/` (v1: textos BCN, PDF del Diario Oficial, `build_dataset.py`, `fetch.sh`) y `scratch/Z08/r2/` (ronda 2: XML oficiales descargados de Croma, imágenes de tablas del DS 15/2024 y del PDA de Quillota, `build_r2.py`, `build_report_r2.py`). Respaldos de la v1: `reports/Z08-normativa-ambiental.v1.md`, `data/env_regulations_cl.v1.json` y `.v1.csv`.

Convenciones: "verificado" = leí el texto oficial vigente (BCN, Diario Oficial, MINVU) con la fecha indicada. "No verificado" = no pude leer la fuente primaria. Los números de artículo y las tablas OGUC los leí del texto consolidado de Ley Chile (OGUC versión 2026-10-02, LGUC con modificaciones hasta 2026-06-24).

---

## Cambios en la ronda 2 (con Croma)

**Herramientas usadas (todas respondieron):** `leychile_norm`, `leychile_norms_search`, `leychile_articles_search`, `contraloria_cl_dictamenes_search`, `contraloria_cl_dictamen`, `pjud_supreme_court_rulings_search`, `pjud_supreme_court_ruling`, `tc_cl_rulings_search`, `tc_cl_ruling`, `web_search` y `extract_markdown`. Los XML de BCN que Croma entrega con URL firmada (`files.croma.run`) se descargaron con `curl` a `scratch/Z08/r2/` y se leyeron en local; incluyen las imágenes de las tablas del DS 15/2024 en base64, que se extrajeron y se leyeron en alta resolución.

**Premisa de la tarea que no se cumple:** la v1 no citó ningún dictamen de Contraloría (se hizo sin Croma y lo dijo en §8), así que no había dictámenes que reemplazar desde sitios espejo. Lo que hice fue buscar dictámenes relevantes y leerlos en la fuente oficial: quedaron 10 en el dataset (7 leídos en texto: OF186904/2026, E92692/2025, 2.745/2019, E187635/2022, E123808/2021, 5.359/2019 y 11.397/2018; 3 solo por asunto y metadatos: E10856/2025, E26971/2025 y E240671/2022). Todos llevan la URL `contraloria.cl/pdfbuscador/dictamenes/<ID>/html` (ENV-070 a 072, 076 y 077, más los citados dentro de ellos).

### Confirmado (leído en texto oficial vía Croma)
- **Ley 21.455** arts. 4, 8, 12, 25, 30, 40, 43 y 4.º transitorio (el art. 40 sobre SEIA solo rige cuando se dicte su reglamento, y no lo encontré). **Ley 21.305** art. 3. **Ley 21.118** (tope 300 kW). **Ley 20.958** (arts. 168-179). **Ley 21.075** arts. 3 y 9. **Ley 21.202** arts. 3, 4 y 5. **Ley 20.920** arts. 9-10. **DS 40/2024 MINSAL** art. 52. **DS 10/2020 MINVU** (art. 4.1.17 y transitorios). **DS 15/2020 MMA** (publicado 2020-11-24).
- **DS 15/2024 (OGUC 4.1.10):** la Tabla 1 (U y Rt, zonas A-I) coincide al 100% con la v1, y la Tabla 3 de la zona D también. El transitorio 1.º (vigencia 18 meses después de la publicación, 2025-11-28) y el 2.º (valor de demanda de energía, 36 meses después, 2027-05-27) están en el texto oficial.
- **Ley 21.807** art. 5 N.º 38 reemplaza el art. 184 LGUC con el texto que cité en la v1 (incluye "equipamiento y obras que aporten al cuidado ambiental y a la eficiencia energética", recepción condicionada y no aplicación de los arts. 63, 107, 108 y 109). **Ley 21.770** sí es la Ley Marco de Autorizaciones Sectoriales y sí modificó la Ley 21.075 (versión 2025-09-29).
- **Ley 19.300 art. 10 letra s)** (humedales urbanos, "indistintamente de su superficie"): el texto literal está en el art. 4 N.º 4 de la Ley 21.202.

### Corregido
| # | Dato de la v1 | Corrección | Registro |
|---|---|---|---|
| 1 | CEV "obligatoria desde 2025-10-05 para toda vivienda nueva" | El transitorio del DS 5/2024 la hace obligatoria solo para "proyectos nuevos" (permiso o anteproyecto ingresado tras la entrada en vigencia del reglamento) y para permisos previos que reingresan por cambio de destino. Hay una ambigüedad de redacción (2024-10-05 o 2025-10-05) que ningún dictamen resuelve | ENV-013 |
| 2 | "DS 58/2019" (techos verdes) | Es el **DS 58 de 2018**, promulgado 2018-12-20 y publicado 2019-02-28. La Contraloría tomó razón con alcance (dictamen 5.359/2019) | ENV-047, 076 |
| 3 | PPDA RM "DS 31/2016" | Promulgado 2016-10-11, **publicado 2017-11-24**. Confirmado que no fija U de envolvente propios | ENV-020 |
| 4 | Ley 21.455 art. 12: plazo del Plan de Acción Comunal | Es de **cuatro** años (la Ley 21.755 cambió "tres" por "cuatro"); venció el 2026-06-13 | ENV-003 |
| 5 | "Plazos de 18 a 24 meses" para los PRC (no verificado) | **No existen en la Ley 21.807.** Sus transitorios fijan: primer informe de monitoreo en 1 año, luego cada 2 años; actualización máxima de 10 años; 18 meses solo para que el MINVU informe programas de formación; y el art. 27 ter (3 años entre acto de inicio y consulta pública, con una prórroga de hasta la mitad). El "18" del repo parece venir de ese plazo de formación | ENV-080 |
| 6 | Aporte al espacio público: "avalúo fiscal del suelo a ceder" y pago en obras "por el mismo valor" | La Contraloría (E92692/2025) exige calcularlo sobre el terreno completo, también en copropiedad; no se descuenta la carga de edificaciones existentes aunque se demuelan; y el art. 179 exige que las obras estén en el plan comunal de inversiones o las apruebe el concejo municipal. Pagar el aporte con arbolado no es automático | ENV-050, 051, 071 |
| 7 | Ley 21.118: "pago para residenciales ≤20 kW" | El texto de la ley solo trae el tope de 300 kW; el umbral de 20 kW no figura en ella | ENV-022 |
| 8 | LEED Chile: 301 proyectos (2S 2024) | El informe Cierre 2025 muestra 118 + 11 + 5 = 134 certificados por versión; no reconcilié ambas cifras. Confianza baja | ENV-038 |
| 9 | La v1 nombra los decretos por su año de publicación (DS 5/2024, DS 15/2024, DS 40/2024, DS 10/2020) | Sus números oficiales llevan el año de promulgación: **DS 5 de 2022 MINVU** (CEV), **DS 15 de 2021 MINVU** (4.1.10), **DS 40 de 2022 MINSAL** (aguas grises) y **DS 10 de 2019 MINVU** (4.1.17). Conviene citarlos así ante una DOM o la Contraloría; en este informe se mantiene el nombre de la v1 para no romper referencias | ENV-013, 014, 053, 054 |
| 10 | Escasez hídrica en RM y Valparaíso (abril 2026, una nota de prensa) | La lista oficial de la DGA (a septiembre-octubre 2026) tiene solo 5 decretos: Elqui, Limarí, Choapa, Lluta Bajo y Chiloé. No hay RM ni Valparaíso. Sí hay un área de restricción de pozos en Melipilla/Talagante/San Antonio (Res. DGA 1/2025) | ENV-057 |

### Agregado
- **DS 68/2026 MINVU** (OGUC, DO 2026-10-02, norm_id 1228860): coeficiente de densidad 4 → 2,8 hab/vivienda (1,4 cerca de metro/tren o vías expresas y troncales), **rebaja de hasta 50% de estacionamientos** en esas zonas, conjuntos armónicos desde 2.500 m² con hasta +75% de constructibilidad, y régimen transitorio de 2 años (ENV-066 a 068).
- **Tribunal Constitucional, Rol 18201-2026-CDS:** el requerimiento contra el DS 68/2026 existe, fue declarado admisible el 2026-11-11 y no tiene sentencia al 2026-12-05 (ENV-069). La Contraloría tomó razón con alcances el 2026-10-01 tras forzar cambios (dictamen OF186904/2026, leído completo; ENV-070).
- **Dictámenes:** aportes al espacio público (E92692/2025, E10856/2025, E26971/2025; ENV-071), doctrina del art. 184 (2.745/2019, E123808/2021, E187635/2022, E240671/2022; ENV-072), 5.359/2019 y 11.397/2018 (ENV-076, 077).
- **Jurisprudencia:** Corte Suprema Rol 4422-2024 (humedal "Entre Cerros", Viña del Mar), Rol 6740-2024 (Pucón, SEA y humedal) y Rol 5721-2023 (fraccionamiento de proyecto inmobiliario) (ENV-073 a 075).
- **PDA de Quillota** (DS 18/2023 MMA, DO 2025-10-23) con tabla propia de U para vivienda nueva (ENV-078); **Ley 21.202 art. 5** (los IPT deben proteger los humedales urbanos; ENV-079); **Ley 21.807** transitorios (ENV-080); **OGUC 4.1.10 Tablas 6, 7, 9** (ENV-081); **Ley 21.075 art. 9** (usos prohibidos; ENV-082).
- **Tablas completas** en `tablas_referencia`: Tabla 3 (% de ventanas, zonas A-I), Tabla 5 (Upvm, zonas B-I), Tablas 6, 7 y 9, PDA Quillota, Lo Barnechea (CVS) y parámetros del DS 68/2026.
- **Lo Barnechea, Incentivo 8 (CVS):** valores leídos para 5 zonas (por ejemplo ZHE-2.1: densidad 40 → 60 hab/ha, constructibilidad 0,40 → 0,45).

### Puntos del "no verificado" resueltos o no
| Punto | Estado |
|---|---|
| Tablas 3 y 5 de la OGUC 4.1.10 completas | **Resuelto** (imágenes oficiales del XML de Croma) |
| Valor del incentivo CVS en Lo Barnechea | **Resuelto en parte** (5 zonas, desde un extracto web) |
| "18 a 24 meses" de la Ley 21.807 | **Resuelto: no existe** |
| Fórmula de exigibilidad del reuso de aguas grises (OGUC 4.1.17) | **Resuelto en parte**: la mecánica (180 días + 180 días) está en dos textos oficiales; la fecha exacta sigue siendo un cálculo y BCN registra fechas de vigencia que no cuadran con él |
| Resolución con valores límite de demanda de energía (2027) | **No encontrada**; solo el transitorio que fija la fecha |
| Dictámenes sobre acreditación de techos verdes o de incentivos de PRC con CVS | **Parcial**: no hay dictamen sobre techos verdes ni sobre CVS; sí sobre el art. 184 (ENV-072) |
| Decretos de escasez | **Resuelto** (ver corrección 10) |
| Número de proyectos EDGE certificados en Chile | **No resuelto**: el informe de Chile GBC solo lo muestra en gráficos que `extract_markdown` no recupera |
| Contenido de la NCh 3626 (cargas, fuego, mantención) | **No resuelto**: norma de pago; solo hay documentos de terceros (clase C) |
| Número de PDA con estándar térmico (11 de 17) | **No resuelto**; sí se confirmó que el de Quillota (2025) tiene estándar propio |
| Ley de Humedales, SEIA y jurisprudencia | **Resuelto**: ver ENV-073 a 075 |

### Lo que Croma no tiene (se mantiene BCN, `verificado_croma: false`)
Ley 19.300 (salvo la letra s) vía Ley 21.202), DS 40/2012 (SEIA), LGUC, OGUC, Ley 20.365, Ley 20.780, Ley 20.879, decreto exento 701 de Providencia, DS 405/2023 de Papudo, decretos exentos (NCh 3562) y DDU 540. Tampoco están DS 1/2021 MMA (O'Higgins) ni las resoluciones de llamados de subsidios; en total 38 registros de la v1 quedaron sin verificar en Croma.

### Fallas y límites de las herramientas
- `contraloria_cl_dictamenes_search` exige que todas las palabras aparezcan en el texto completo, así que las consultas largas (por ejemplo "calificación energética viviendas") devuelven resultados poco relacionados; cada resultado trae mucho metadato. Con consultas de 2-3 palabras funcionó mejor.
- `tc_cl_rulings_search` devolvió 61 resultados sin relación con "aportes al espacio público" y no indexa el Rol 18201-2026-CDS (en trámite): el dato salió del registro de ingresos del propio TC y de la tabla del pleno, vía `web_search`.
- `pjud_*` entrega extractos y el texto vía `pjud_supreme_court_ruling` (por tramos), pero no una URL pública estable (`document_status: not_downloadable`).
- Una de mis llamadas a `leychile_norms_search` (Ley 21.455) fue rechazada por el usuario antes de ejecutarse; la repetí con `leychile_norm`.

---

## 1. Resumen ejecutivo

1. **El marco ambiental duro que hoy toca el CAPEX de un proyecto de vivienda es chico y está en dos lugares: la reglamentación térmica (OGUC 4.1.10, vigente para permisos ingresados desde 2025-11-28) y la Calificación Energética de Viviendas obligatoria (DS 5/2024 MINVU, desde 2025-10-05).** Todo lo demás (carbono incorporado, techos verdes, arbolado, paisajismo de bajo riego, plan RCD) es voluntario, local o condición de una certificación. Eso fija el espacio de maniobra de NETEO: lo exigido no se puede recortar y lo voluntario solo se justifica si se paga con algo del mismo proyecto.
2. **La palanca de "presupuesto neutro" más concreta que encontré es normativa, no técnica: los PRC que pagan sostenibilidad con m² edificables.** Providencia (Modificación N.º 7 Barrio El Aguilucho, DO 2025-05-29) da **+30% de constructibilidad** por vivienda con Certificación de Vivienda Sustentable (CVS) y **+20% de densidad** por ≥50% de techo verde o ≥20% de área libre plantada a nivel; Lo Barnechea (PRC vigente desde 2025-10-30) también incluye un incentivo CVS, con valores leídos en la ronda 2: por ejemplo ZHE-2.1 sube de 40 a 60 hab/ha y de 0,40 a 0,45 de constructibilidad (+50% y +12,5%), y las zonas de desarrollo controlado ganan +20% en densidad, ocupación y constructibilidad. La Contraloría ha validado este tipo de incentivo cuando la condición es objetiva y ligada a sustentabilidad urbana (dictámenes E187635/2022 y 2.745/2019, ENV-072). La base legal es el art. 184 de la LGUC (el decreto de Providencia cita también el 184 bis), hoy en el texto reemplazado por la Ley 21.807 (DO 2026-02-16), que lista expresamente "equipamiento y obras que aporten al cuidado ambiental y a la eficiencia energética".
3. **Los incentivos económicos directos para obra nueva privada casi no existen.** La franquicia tributaria de colectores solares (Ley 20.365) **venció** para viviendas con recepción posterior al 2020-12-31 y no encontré prórroga. El DS 27 (ex DS 255) y los subsidios fotovoltaico (75 UF) y solar térmico (59 UF) son para viviendas **existentes** de familias vulnerables (modo 1 "reestructurar", no obra nueva). El impuesto verde no toca a un proyecto inmobiliario (≥100 t MP o ≥25.000 tCO₂/año; US$5/tCO₂).
4. **Los incentivos financieros sí son reales, pero los captura el comprador o el crédito del proyecto.** BancoEstado EcoVivienda (CEV D o mejor), Scotiabank y BCI ofrecen hipotecarios con condiciones preferentes; la taxonomía T-MAS (mayo 2025) fija el umbral computable de "verde" para construcción residencial (CEV B o mejor, o CVS, EDGE Advanced, LEED Silver). Un piloto CES Inmobiliaria en Puerto Varas declaró ~2.000 UF de inversión adicional contra ~5.000 UF de ahorro en costo financiero (dato único, no auditado).
5. **Reglas duras que NETEO puede computar con datos que ya tiene o puede extraer del IFC:** U máximo por zona térmica (techo/muro/piso/puerta), % máximo de ventanas por orientación, umbrales SEIA (≥80 viviendas; ≥300 en zona saturada), aguas grises obligatorias (≥5.000 m² no residencial o carga de ocupación sobre umbral), cesión de áreas verdes (fórmula de densidad), aporte de espacio público (% = densidad × 11/2.000, tope 44%), azotea (≤25% de construcciones sobre la altura máxima) e intersección con humedales urbanos. En el dataset (v2.0, 82 registros) hay 39 registros computables, 19 parciales y 24 no computables.
6. **Hay documentos que parecen norma y no lo son.** El Plan Sectorial de Mitigación del MINVU (DS 40/2024) fue **retirado de Contraloría el 2026-03-27**; la Estrategia Nacional de Construcción Sustentable 2026-2050 es **anteproyecto**; la Hoja de Ruta RCD 2035, la NCh 3562 y la NCh 3626 son voluntarias salvo que una licitación o una certificación las citen. Ninguna impone carbono incorporado a un proyecto privado hoy.
7. **El repo contiene una atribución errónea**: DISENO.md y RESUMEN.md dicen que la Ley 21.770 obliga a hacer los planes reguladores en 18 a 24 meses. La Ley 21.770 es la Ley Marco de Autorizaciones Sectoriales; los plazos de planificación están en la Ley 21.807 (DO 2026-02-16), que fija un máximo de 3 años entre el acto de inicio y la consulta pública del anteproyecto. En la ronda 2 verifiqué en el texto de la Ley 21.807 que **no existe ningún plazo de "18 a 24 meses"** para los PRC (ver "Cambios en la ronda 2" y §12).
8. **Novedad de la ronda 2: el DS 68/2026 MINVU (DO 2026-10-02) es la palanca normativa de presupuesto neutro más grande, pero está en disputa constitucional.** Permite rebajar hasta 50% los estacionamientos exigidos por el PRC y usar 1,4 hab/vivienda para calcular cabida a ≤600 m de metro/tren o junto a vías expresas y troncales. Un requerimiento de 46 diputados (TC Rol 18201-2026-CDS) fue declarado admisible el 2026-11-11 y la sentencia debería salir entre el 2026-12-11 y el 2026-12-26. Mientras tanto, NETEO debe mostrar siempre el escenario sin esas normas.
9. **La jurisprudencia confirma dos restricciones duras que la v1 solo había leído en la ley:** un permiso vigente no protege obras dentro de un humedal urbano declarado (Corte Suprema Rol 4422-2024, 110,5 m² de obra impugnados) y una DOM puede negarse a aprobar un anteproyecto sin el pronunciamiento del SEA (Rol 6740-2024). Además, dividir un conjunto en etapas para evitar el umbral SEIA de 80 viviendas tiene antecedentes de elusión (Rol 5721-2023, leído solo en extracto).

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
- **Ventanas (Tabla 3):** % máximo por orientación según U de la ventana. Zona D con U ≤3,2: Norte 80%, Oriente-Poniente 57%, Sur 44%, OGT 33% (aplica OGT si <60% del muro perimetral está expuesto). Ventanas en techo con pendiente ≤60° deben tener U ≤3,6. Alternativa: U ponderado ventana+muro (Tabla 5, zonas B-I; en la zona D con ventana de U 3,2: Norte 2,72, Oriente-Poniente 2,17, Sur 1,86 W/m²K; con U 2,4: 2,16, 1,81 y 1,62). Las Tablas 3 (A-I) y 5 (B-I) completas están ahora en `tablas_referencia` (ronda 2). Otras exigencias del mismo artículo: R100 de sobrecimiento 45 en zonas B-E y 91 en F-I; infiltración de la envolvente de 5,00 ach a 50 Pa en la provincia de Santiago (4,00 en Magallanes y Aysén, 8,00 en Antofagasta, Curicó, Biobío y otras); ventanas y puertas de clase 2 de permeabilidad al aire en las zonas D-F (ENV-081).
- Nuevas exigencias: condensación superficial e intersticial (condiciones de cálculo Res. Ex. 1802 MINVU, DO 2025-12-03), infiltración de aire por provincia, permeabilidad de ventanas y puertas, ventilación obligatoria. Desde **mayo de 2027** (art. 2.º transitorio del DS 15/2024: 36 meses desde la publicación) la vivienda podrá acreditar por demanda de energía (precalificación CEV) en vez de por componentes; la resolución MINVU con los valores límite no aparece en Croma ni en la web al 2026-12-05.
- **PDA:** hay 17 planes vigentes; según un tercero (NormaCode, clase C), 11 fijan estándar térmico propio; el considerando 5 del DS 15/2024 lista 9. El PPDA de la RM (DS 31/2016) no fija estándar térmico de edificación. Ejemplo verificado: PDA Valle Central de O'Higgins (DS 1/2021 MMA) fija tabla propia para vivienda nueva y prohíbe calefacción a leña en las nuevas. **Ronda 2:** el PDA de la Provincia de Quillota y de Catemu, Panquehue y Llaillay (DS 18/2023 MMA, publicado 2025-10-23, Croma norm_id 1217845) fija para vivienda nueva U techo 0,38, muro 0,80, piso ventilado 0,60, puerta 1,70 y ventanas 4,00, más una tabla propia de % de ventanas y la condición de no condensación bajo 76% de humedad relativa (ENV-078). Es posterior al DS 15/2024, por lo que no está en su considerando 5 (9 PDA).

### 2.2 Calificación Energética de Viviendas (CEV)

- Ley 21.305 art. 3: calificación obligatoria para obtener la recepción definitiva; etiqueta obligatoria en la publicidad de venta; es "información básica comercial" (Ley 19.496).
- DS 5/2024 MINVU (DO 2024-10-05): la obligación comienza a regir **12 meses después de la publicación (2025-10-05)** y alcanza a los "proyectos nuevos": los de vivienda cuya solicitud de permiso o anteproyecto se ingresa tras la entrada en vigencia del reglamento, y los permisos previos que reingresan por cambio de destino (artículo único transitorio; ronda 2). Evaluación individual por vivienda (cada departamento); validez 10 años; plazo de 3 años prorrogable una vez por igual plazo. Ambigüedad no resuelta: "entrada en vigencia del presente Reglamento" puede leerse como 2024-10-05 o 2025-10-05.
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
| Lo Barnechea (DA 970/2025, DO 2025-10-30), Incentivo 8 | CVS: certificado de Asesor CVS al permiso y CVS a la recepción | ZHE-2-DC1/DC2: densidad 10 → 12 hab/ha, ocupación 0,10 → 0,12, constructibilidad 0,20 → 0,24 (+20%); ZHE-2-DC3: 8 → 10 hab/ha, 0,10 → 0,12 y 0,10 → 0,12; ZHE-2.1: 40 → 60 hab/ha, 0,35 → 0,40 y 0,40 → 0,45; ZEE-3c: 60 hab/ha, 0,40 y 0,45 | Sí (5 zonas, desde un extracto web de la ordenanza de agosto 2025; las demás zonas no se leyeron) |
| Papudo (Decreto 405/2023), zona Z2b | Pasivo energético + 100% aguas grises + techos verdes en 80% de la ocupación + cesión por maremoto | Incentivos de zona | Condición sí |

Referencia de magnitud: la fusión predial da +30% (LGUC art. 63), pero queda sin aplicación donde el PRC usa el art. 184 (el texto vigente del art. 184, verificado en la Ley 21.807, lo dice expresamente). **Respaldo jurídico (ronda 2):** la Contraloría exige que el PRC ajuste sus incentivos a los arts. 183-184 (2.745/2019); objetó el PRC de Antofagasta por condicionar el incentivo a un estudio de impacto urbano (E123808/2021) y avaló el de Las Condes, que rebaja 20% la constructibilidad si el proyecto deja predios residuales (E187635/2022). El cumplimiento de la condición es requisito de la recepción y se garantiza según el art. 173.

### 2.5 Espacio público y áreas verdes

- **Loteos (OGUC 2.2.5):** cesión de área verde = 0,1×d (%) hasta 70 hab/ha y 0,003×d + 6,79 (%) sobre 70, máximo 10%; equipamiento hasta 4%; 20% del área verde se destina a deporte o recreación al aire libre; ancho mínimo 3 m; cesiones totales ≤44% (LGUC art. 70).
- **Densificación (OGUC 2.2.5 Bis, Ley 20.958):** % a ceder = densidad de ocupación × 11/2.000 hasta 8.000 personas/ha; sobre eso, 44%. Densidad = carga de ocupación (OGUC 4.2.4) × 10.000 / superficie del terreno (más franja de hasta 30 m al eje del espacio público). Solo cuenta el **incremento** de carga. Se puede pagar en dinero (avalúo fiscal del suelo a ceder) o **ejecutando estudios, proyectos, obras y medidas por el mismo valor** (LGUC art. 179), siempre previo a la recepción. Esa alternativa es la forma legal de convertir el aporte en obra, pero **no es automática** (ronda 2): las obras deben estar incluidas en el plan comunal de inversiones, o ser coherentes con él y aprobarlas el concejo municipal (con informe favorable de las SEREMI de Vivienda y de Transportes si es intercomunal), no pueden ser mitigaciones directas del proyecto y requieren presupuesto detallado (art. 179 LGUC). La Contraloría (E92692/2025) precisa que el cálculo usa el terreno completo, también en copropiedad, y que no se descuenta la carga de edificaciones existentes aunque se demuelan (ENV-071).
- **Azotea verde (OGUC 2.6.3, DS 58/2019):** elementos sobre la altura máxima ≤25% de la azotea y ≤3,5 m; el 75% restante queda libre para terraza, vegetación o paneles.
- **Arbolado:** no hay norma nacional de arbolado en proyectos; son ordenanzas comunales (Maipú Decreto 107/2026 exige paleta arbórea y certificado de ejecución de áreas verdes; Padre Las Casas y Río Claro exigen autorización y reposición o compensación).

### 2.6 Agua

- **OGUC 4.1.17 (DS 10/2020 MINVU):** reutilización de aguas grises **obligatoria** en edificaciones de ≥5.000 m² (la vivienda queda como optativa) y por carga de ocupación: hospedaje/servicios >100 personas, educación >500, comercio >250 entre Arica y Valparaíso; >250, >1.000 y >500 respectivamente entre la RM y Magallanes (área urbana); terminales con sala de espera >500. Exigible a permisos solicitados desde ~2025-05-04 (cálculo: DS 40/2024 MINSAL en vigencia 2024-11-05 + 180 días).
- **DS 40/2024 MINSAL:** aprobación sanitaria del proyecto y autorización de funcionamiento por la SEREMI de Salud para cualquier sistema de reutilización.
- **Humedales urbanos (Ley 21.202, DS 15/2020 MMA; ronda 2: jurisprudencia en §2.10):** la municipalidad puede postergar permisos mientras se tramita la declaración; las obras que alteren un humedal urbano van al SEIA "indistintamente de su superficie" (Ley 19.300 art. 10 letra s).
- **Escasez hídrica (Código de Agua art. 314):** la lista oficial de la DGA (revisada a septiembre-octubre 2026) tiene 5 decretos vigentes: Elqui (MOP 179/2026), Limarí (177/2026) y Choapa (185/2026) en Coquimbo, Lluta Bajo en Arica (184/2026) y Chiloé (93/2026). No hay decretos en la RM ni en Valparaíso (la nota de prensa de abril 2026 que la v1 citaba no se confirmó). Existe, en cambio, un área de restricción para nuevas extracciones subterráneas en el sector Melipilla (Res. DGA 1/2025, rectificada por la 65/2025, DO 2026-01-02). No restringen por sí solos el riego de un jardín privado de obra; eso depende de ordenanzas locales (no verificadas).

### 2.7 SEIA

- **Disparador g)** (DS 40/2012 art. 3 g.1): conjuntos de **≥80 viviendas** (≥160 si es vivienda social o progresiva) en zonas no cubiertas por un IPT con EAE; equipamiento con ≥5.000 m² construidos, o ≥20.000 m² de predio, o ≥800 personas, o ≥200 estacionamientos.
- **Disparador h)** (zonas latentes o saturadas): ≥7 ha o ≥300 viviendas; edificios de uso público ≥5.000 personas o ≥1.000 estacionamientos; extensión urbana con sistemas propios de agua y alcantarillado.
- **DIA vs EIA:** EIA solo si se activa al menos uno de los efectos del art. 11 (a-f); en otro caso, DIA con 60 días de pronunciamiento (art. 18).

### 2.8 Residuos de construcción y demolición (RCD)

- No hay norma nacional que obligue a un plan de RCD en el permiso. La NCh 3562 (Decreto 37 exento MINVU, 2019) es voluntaria. Sí hay sanción por disposición ilegal: Ley 20.879, multa de 2 a 100 UTM al que encarga o deposita (20 a 150 UTM si son residuos peligrosos).
- Metas: Hoja de Ruta RCD 2035 (70% valorizado; sectorial, 2020) y NDC 2025 M12 (40% de RCD valorizables al 2035; 60% de licitaciones públicas con criterios de economía circular al 2030).
- La Ley REP (20.920) obliga al **productor** de envases, neumáticos, aparatos eléctricos y electrónicos, baterías, pilas y aceites; no al constructor por sus escombros.

### 2.9 DS 68/2026 MINVU: densidad y estacionamientos (ronda 2)

- Publicado el 2026-10-02 (norm_id 1228860). **Densidad (OGUC 2.1.22):** el coeficiente que convierte densidad bruta (hab/ha) en número de viviendas baja de 4 a 2,8 hab/vivienda; es de 1,4 si el proyecto está a ≤600 m de recorrido peatonal de una estación de metro, tren o teleférico (existente, o proyectada con contrato adjudicado), o su acceso está dentro de 200 m a cada lado del eje de una vía expresa o de 100 m a cada lado de una troncal. Ejemplo del propio requerimiento: una hectárea con 400 hab/ha pasa de 100 a 143 viviendas (2,8) o a 286 (1,4). Los PRC que fijan densidad en viv/ha se multiplican por 4 antes de aplicar el coeficiente.
- **Estacionamientos (OGUC 2.4.1):** en esas mismas situaciones, los proyectos de vivienda y equipamiento de clase servicio pueden rebajar hasta la mitad la dotación exigida por el PRC; se excluyen los condominios de vivienda de interés público (art. 60 Ley 21.442, que exige al menos 1 estacionamiento por unidad). La versión original permitía que el PRC prohibiera la rebaja; el texto vigente ya no lo permite.
- **Conjuntos armónicos (2.6.4 a 2.6.9):** terreno mínimo de 2.500 m²; hasta +75% de constructibilidad si las viviendas no superan 90 m² y están en las situaciones del 2.1.22.
- **Transitorio:** permisos anteriores sin recepción pueden acogerse mediante modificación de proyecto (art. 5.1.17), con hasta +20% de superficie y dentro de 2 años.
- **Control de legalidad:** la Contraloría tomó razón con alcances el 2026-10-01 (dictamen OF186904/2026) después de que el MINVU retirara el decreto el 2026-09-07 y eliminara o acotara, entre otras cosas, el coeficiente de 2 hab/vivienda, el beneficio por paradas de buses y la sustitución del IMIV por un informe técnico SERVIU.
- **Requerimiento ante el TC (Rol 18201-2026-CDS):** ingresado el 2026-10-26 por 46 diputados contra los n.os 3.2, 4, 5.1, 6, 8, 9.2 y 10 y el artículo transitorio; declarado admisible el 2026-11-11. El Gobierno, la Contraloría (escrito de 13 páginas), la CChC y la ADI pidieron rechazarlo; la Fundación Defendamos la Ciudad lo apoya. Plazo de sentencia: 30 días corridos desde la admisibilidad (2026-12-11), prorrogable 15 días (2026-12-26), según la prensa. **Al 2026-12-05 no hay sentencia.** Croma no indexa aún este rol; el dato proviene del registro de ingresos del TC y de la tabla del pleno.

### 2.10 Dictámenes y jurisprudencia (ronda 2)

| Fuente | Qué dice | Registro |
|---|---|---|
| CGR OF186904/2026 (2026-10-01) | Toma de razón con alcances del DS 68/2026; lista las observaciones que forzaron cambios | ENV-070 |
| CGR E92692/2025, E10856/2025, E26971/2025 | Aportes al espacio público: terreno completo, sin descuento de demoliciones; carga de ocupación | ENV-071 |
| CGR 2.745/2019, E240671/2022, E123808/2021, E187635/2022 | Doctrina del art. 184 LGUC: incentivos de PRC, validez y límites | ENV-072 |
| CGR 5.359/2019; 11.397/2018 | Toma de razón del DS 58/2018 (techos verdes) y rechazo del primer reglamento de aguas grises | ENV-076, 077 |
| Corte Suprema Rol 4422-2024 (2024-10-24) | Un proyecto habitacional con permisos no puede construir dentro del humedal urbano declarado "Entre Cerros" (110,5 m² de 6.342 m²) | ENV-073 |
| Corte Suprema Rol 6740-2024 (2024-12-18) | La DOM de Pucón podía rechazar un anteproyecto sin pronunciamiento del SEA (art. 10 letra s); se rechazaron las casaciones | ENV-074 |
| Corte Suprema Rol 5721-2023 (2023-08-04) | Fraccionamiento de un proyecto inmobiliario, consulta de pertinencia y efecto sinérgico (solo extracto leído) | ENV-075 |
| TC Rol 18201-2026-CDS | Requerimiento contra el DS 68/2026, sin sentencia | ENV-069 |

No encontré dictámenes ni fallos sobre techos verdes (NCh 3626), la CEV como requisito de recepción, la reglamentación térmica 4.1.10 ni la reutilización de aguas grises en edificios. En el TC no hay un rol sobre aportes al espacio público en la primera página de resultados (búsqueda no concluyente por el ruido de `tc_cl_rulings_search`).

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
| 45 | Decreto 68/2026 MINVU (OGUC), texto vía Croma | BCN | https://www.bcn.cl/leychile/navegar?idNorma=1228860 | A | 2026-12-05 |
| 46 | Dictamen OF186904/2026 (toma de razón DS 68) | Contraloría | https://www.contraloria.cl/pdfbuscador/dictamenes/OF186904N26/html | A | 2026-12-05 |
| 47 | Dictamen E92692/2025 (aportes al espacio público) | Contraloría | https://www.contraloria.cl/pdfbuscador/dictamenes/E92692N25/html | A | 2026-12-05 |
| 48 | Dictámenes 2.745/2019, E187635/2022, E123808/2021, E240671/2022 (art. 184 LGUC) | Contraloría | https://www.contraloria.cl/pdfbuscador/dictamenes/002745N19/html ; .../E187635N22/html ; .../E123808N21/html ; .../E240671N22/html | A | 2026-12-05 |
| 49 | Dictámenes 5.359/2019 (DS 58/2018) y 11.397/2018 (aguas grises) | Contraloría | https://www.contraloria.cl/pdfbuscador/dictamenes/005359N19/html ; .../011397N18/html | A | 2026-12-05 |
| 50 | TC Rol 18201-2026-CDS: registro de ingresos y tabla del pleno | Tribunal Constitucional | https://tcchile.cl/registro-ingresos/ | B | 2026-12-05 |
| 51 | Prensa sobre el requerimiento ante el TC (plazos, posturas) | Emol 2026-11-11 y 2026-11-23; DF 2026-11-11 y 2026-11-23 | https://www.emol.com/noticias/Economia/2026/11/23/1217879/batalla-oguc-descargos-tribunal-constitucional.html | C | 2026-12-05 |
| 52 | Corte Suprema Rol 4422-2024 (id Croma 7569123), Rol 6740-2024 (7626856), Rol 5721-2023 (6589809) | Poder Judicial vía Croma | https://www.pjud.cl/ (sin URL estable; ver ids) | B | 2026-12-05 |
| 53 | Ley 21.807 (norm_id 1221500) y Ley 21.755 (1214890), texto completo | BCN vía Croma | https://www.bcn.cl/leychile/navegar?idNorma=1221500 ; ...idNorma=1214890 | A | 2026-12-05 |
| 54 | PDA Provincia de Quillota, DS 18/2023 MMA (norm_id 1217845) y PPDA RM, DS 31 (1111283) | BCN vía Croma | https://www.bcn.cl/leychile/navegar?idNorma=1217845 ; ...idNorma=1111283 | A | 2026-12-05 |
| 55 | DS 15/2020 MMA reglamento humedales (1152029), Ley 21.455 y demás normas de la v1 verificadas en Croma | BCN vía Croma | https://www.bcn.cl/leychile/navegar?idNorma=1152029 | A | 2026-12-05 |
| 56 | Ordenanza Local PRC Lo Barnechea (extracto con Incentivo 8 y cuadros) | Municipalidad de Lo Barnechea vía Croma `web_search` | https://lobarnechea.cl/wp-content/uploads/2025/10/ORDENANZA-LOCAL_SIN-FIRMA.pdf | B | 2026-12-05 |
| 57 | Decretos de escasez hídrica vigentes | DGA | https://dga.mop.gob.cl/derechos-de-agua/proteccion-de-las-fuentes/decretos-de-escasez-2/ | B | 2026-12-05 |
| 58 | Green Building Market Report Chile GBC, cierre 2025 | Chile GBC | https://www.chilegbc.cl/assets/images/documentos/Reporte%20de%20construccion%20Sostenible%20Cierre%202025_V3.pdf | C | 2026-12-05 |

---

## 4. Datos efectivamente disponibles

- `data/env_regulations_cl.json` (+ `.csv`): **82 registros** (v2.0; 17 nuevos en la ronda 2) con norma, artículo, exigencia o incentivo, ámbito y condición, valor o umbral, computable (sí/parcial/no) y dato necesario, monto del incentivo, regla en pseudocódigo (cuando es computable), relevancia para Zero Extra Budget, URL y fecha.
  - Por categoría: energía 15, clima 13, certificación 9, incentivo normativo 8, agua 7, financiero 6, dictamen 5, área verde 4, residuos 4, SEIA 4, jurisprudencia 4, urbanismo 3.
  - Campos nuevos: `verificado_croma` (44 true, 38 false), `verificacion_croma` (herramienta e identificador consultado) y `cambio_ronda2` (15 confirmados, 4 corregidos, 8 ampliados, 17 nuevos, 38 sin verificar en Croma).
  - Por computabilidad: sí 39, parcial 19, no 24.
  - Por clasificación de fuente: A 48, B 25, C 9. Por confianza: alta 53, media 24, baja 5.
- Bloque `tablas_referencia` del JSON, listo para cargar como tabla: U máx. y R100 por zona A-I, % de ventanas por orientación para todas las zonas A-I (Tabla 3) y Upvm B-I (Tabla 5), Tablas 6, 7 y 9, PDA de Quillota, incentivo CVS de Lo Barnechea, parámetros del DS 68/2026, fórmulas de cesión (2.2.5 y 2.2.5 Bis), niveles CVS y aranceles CES.
- Textos fuente en `scratch/Z08/`: XML y TXT de BCN (Ley 21.455, 21.305, 20.920, 21.075, 21.202, 20.958, 20.365, 21.118, 19.300, DS 40/2012, DS 5/2024, DS 15/2024, DS 10/2020, Decreto 701 Providencia), copia de OGUC y LGUC, PDF del Diario Oficial del DS 15/2024, manual CVS 2025, taxonomía T-MAS, ENCS, plan sectorial MINVU, DDU 540, y las imágenes de tablas (`arts/`, `prov/`).

**Lo que NO está en mi dataset (todo sigue pendiente en la ronda 2):** el mapa comuna → zona térmica A-I (lo publicó el agente Z06 en `data/thermal_zones_cl.json`, clave `tabla_comunas`, fuente MINVU/CEV NCh 1079:2019; no lo verifiqué); tablas U de cada PDA; cuadros del cap. 2.1 de Lo Barnechea; contenido de NCh 3626 y de NCh 1079 (normas de pago).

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

**Pruebas de la ronda 2 (Croma disponible, 2026-12-05):**

| # | Consulta | Resultado |
|---|---|---|
| R1 | `mcp_list_tools` (server croma) | OK: aparecen `leychile_*`, `contraloria_cl_*`, `pjud_*`, `tc_cl_*`, `web_search`, `extract_markdown` |
| R2 | `leychile_norm` (limit 1) para 1203817, 1177286, 1155887, 1207208, 1125560, 1129304, 1095541, 1153728, 1203416, 1141461, 1090894, 1115066 | `found: true` en todas; metadatos y versiones vigentes confirmados |
| R3 | `leychile_norm` para 8201 (OGUC), 13560 (LGUC), 30667 (Ley 19.300), 1053563 (DS 40/2012), 1005169 (Ley 20.365), 1067194 (Ley 20.780), 1213740 (Providencia), 1190551 (Papudo) | `found: false` (copia parcial de BCN) |
| R4 | `leychile_norms_search` (type, number): Ley 21.807 → 1221500; Ley 21.755 → 1214890; DS 68/2026 → 1228860; DS 15/2020 humedales → 1152029; PDA (query) → 1217845, 1111283, 1130135, 1088773, 1140121; Ley 19.300, 20.365 y 20.879 → 0 resultados | OK / vacío según el caso |
| R5 | Descarga con `curl` de `xml_url` firmadas (files.croma.run) de 16 normas | HTTP 200; algunos XML pesan 11 MB (PPDA RM); las imágenes de tablas vienen en base64 y se extrajeron con Python |
| R6 | `leychile_articles_search` en DS 5/2024, Ley 21.305, DS 10/2020 y DS 40/2024 MINSAL | Texto de arts. 3, 4, 5, transitorio, 4.1.17 y 52 leído |
| R7 | `contraloria_cl_dictamen` OF186904/2026, E92692N25, E187635N22, 002745N19, E123808N21, 005359N19, 011397N18 | Texto leído (completo o parcial); URL oficial `contraloria.cl/pdfbuscador/dictamenes/<ID>/html` |
| R8 | `contraloria_cl_dictamenes_search` (12 consultas: CEV, acondicionamiento térmico, techos verdes, aguas grises, humedal urbano, art. 184, aportes al espacio público, plan sectorial, etc.) | Hallazgos útiles en art. 184, aportes, DS 58/2018 y aguas grises; nada útil sobre CEV, RT 4.1.10 ni techos verdes |
| R9 | `pjud_supreme_court_rulings_search` ("humedal urbano permiso de edificación inmobiliaria"; "conjunto habitacional elusión fraccionamiento") y `pjud_supreme_court_ruling` 7569123 | 3 + 1 fallos relevantes; lectura completa de la parte resolutiva del Rol 4422-2024 |
| R10 | `tc_cl_rulings_search` / `tc_cl_ruling` (rol 18201, 18201-26-CDS, consultas por texto) | Sin el rol 18201 (en trámite); resultados no relacionados para "aportes al espacio público" |
| R11 | `web_search`: TC Rol 18201 (3 consultas), Lo Barnechea CVS, EDGE Chile, NCh 3626, demanda de energía 4.1.10, decretos de escasez | Datos del TC, valores de Lo Barnechea, transitorios del DS 15/2024 y lista DGA |
| R12 | `extract_markdown` del informe Chile GBC cierre 2025 | Texto OCR parcial (LEED por versión); EDGE y CVS/CEV en gráficos no recuperables |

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

1. **(Actualizado en la ronda 2)** Croma ya estuvo disponible y se usó, pero la búsqueda de dictámenes por texto completo es estricta y ruidosa: no encontré dictámenes sobre medianería en el cálculo de ventanas, acreditación de techos verdes, CEV ni 4.1.10, lo que no prueba que no existan. 38 de los 65 registros de la v1 no pudieron verificarse en Croma porque sus fuentes no están en sus bases.
2. **Tablas OGUC 4.1.10 (actualizado en la ronda 2).** Las Tablas 1, 3 (A-I), 5 (B-I), 6, 7 y 9 se leyeron de las imágenes del XML oficial de BCN en Croma a 700 px (y a 1400 px las de la Tabla 3), con chequeo de monotonía por fila de la Tabla 3. Son transcripciones manuales: un error de digitación es posible; las imágenes están en `scratch/Z08/r2/ds15img/`.
3. **Normas de pago no leídas**: NCh 3626 (techos verdes), NCh 1079 (zonificación), NCh 853 (cálculo de U), NCh 3562. No puedo afirmar cargas, fuego ni mantención de techos y fachadas verdes; solo que la CVS y los PRC exigen cumplir NCh 3626.
4. **EDGE y LEED:** no obtuve el número de proyectos EDGE certificados en Chile (el reporte Chile GBC lo entrega en gráficos) ni tarifas LEED verificables. Los costos EDGE vienen de una consultora (clase C).
5. **Costos de cumplimiento y de certificación** son rangos publicados, no cotizaciones a un proyecto concreto. El 0-3% de sobrecosto EDGE y el 1,42% de LEED son literatura; el 3,04% de CEV es de una sola constructora.
6. **PDA:** el conteo 11 de 17 viene de un tercero; no revisé los 17 decretos. Solo O'Higgins fue leído (parcialmente).
7. **Reglamentos pendientes** que no encontré (reconfirmado en la ronda 2): art. 40 de la Ley 21.455 (cambio climático en SEIA; el 4.º transitorio condiciona su vigencia), art. 30 (certificación voluntaria de GEI), resolución de demanda de energía para 4.1.10 (2027).
8. **Incentivos en PRC:** los beneficios de Lo Barnechea se leyeron en la ronda 2 solo para 5 zonas y desde un extracto web; los de Providencia siguen leídos de imágenes y se limitan a un polígono. Croma no tiene ninguno de los dos decretos de PRC.
9. **La fecha de exigibilidad de OGUC 4.1.17** (2025-05-04) sigue siendo un cálculo a partir de dos plazos de 180 días, ahora confirmados en el texto oficial (DS 40/2024 MINSAL art. 52 y DS 10/2020 art. 1.º transitorio). BCN registra el DS 40 vigente desde 2024-11-06 y el DS 10 desde 2024-11-09, lo que no cuadra con la aritmética; no hay publicación oficial de la fecha.
10. **Decretos de escasez en RM/Valparaíso (abril 2026):** no figuran en la lista oficial de la DGA (ronda 2); la nota de prensa no se pudo confirmar.
11. **DS 68/2026 y TC (ronda 2):** el estado del Rol 18201-2026-CDS se basa en el registro de ingresos del TC y en prensa; Croma no lo indexa. No leí los escritos de las partes. La fecha de sentencia es la que fija la ley orgánica según la prensa.
12. **Jurisprudencia (ronda 2):** de los fallos de la Corte Suprema solo leí completa la parte resolutiva del Rol 4422-2024; los Roles 6740-2024 y 5721-2023 los conozco por extracto y metadatos. No busqué jurisprudencia en Cortes de Apelaciones ni en tribunales ambientales.

---

## 9. Oportunidades de innovación

1. **"Calculadora de monedas urbanísticas".** NETEO puede cruzar dos bases que ya tiene (normativa por manzana y medidas verdes) con los incentivos del art. 184: "con este techo verde y esta área plantada tu PRC te da +X m²". Hoy cada DOM publica esto en PDF y no hay una herramienta que lo calcule. Es el único mecanismo que paga la sostenibilidad con ingresos del mismo proyecto.
2. **Optimizador de la CVS por puntos por UF.** La CVS 2025 publica puntajes por requisito y macrozona (tabla 3 del manual). Maximizar puntos sujeto a CAPEX neutro es un problema de mochila resoluble; el resultado se traduce en nivel (Destacado, Avanzado, Sobresaliente) y, donde hay PRC, en constructibilidad.
3. **Chequeo ambiental previo al permiso.** Un solo panel que responde, para un predio y un programa: ¿entra al SEIA?, ¿hay humedal urbano?, ¿zona saturada con PDA térmico propio?, ¿aguas grises obligatorias?, ¿qué aporte de espacio público paga? Todo con reglas computables del dataset.
4. **Aporte al espacio público convertido en obra verde.** Con el avalúo fiscal del SII y la carga de ocupación del programa, calcular el aporte en dinero y proponer obras equivalentes (arbolado, jardín de lluvia, pavimento permeable) a precio unitario, como oferta a la DOM.
5. **Plan RCD automático.** Con cubicación de demolición/excavación y la línea base de 0,25 m³/m² del MINVU, generar un plan NCh 3562 y una meta de valorización ≥10% para la CVS.
6. **Pre-llenado de taxonomía T-MAS.** Declaración B6 desde la CEV, A1-A3 desde NETEO y DAP: lista para entregar a un banco que financie con etiqueta verde.

7. **Simulador "con y sin DS 68".** Con la geometría del terreno y la red de metro/tren y vías expresas/troncales, NETEO puede calcular cabida y estacionamientos exigidos bajo la OGUC vigente antes y después del decreto, y mostrar el ahorro de plazas como CAPEX evitado. Es una función inexistente que además se actualiza sola cuando el TC falle (ENV-066, 069).
8. **Vigilancia del Rol 18201-2026-CDS.** Una marca en el motor de reglas ("condicional a fallo TC") que se resuelva con la sentencia.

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
7. **Tratar el DS 68/2026 como palanca condicional (ronda 2).** Calcular siempre dos escenarios: con las normas del DS 68 (rebaja de hasta 50% de estacionamientos, 1,4 hab/vivienda, +75% de constructibilidad en conjuntos armónicos ≤90 m²) y sin ellas. Marcar los ahorros que dependen del decreto como "sujetos al fallo del TC (sentencia esperada 2026-12-11 a 2026-12-26)". Un proyecto ya aprobado puede acogerse por modificación (art. transitorio), con hasta +20% de superficie y 2 años.
8. **Interpretar los PRC con la doctrina de la Contraloría (ronda 2).** Un incentivo por CVS o techo verde es sólido si la condición es objetiva y está ligada a sustentabilidad urbana; se exige a la recepción. Antes de prometer m² extra, verificar el PRC vigente y su toma de razón.
9. **Aporte al espacio público en obras (ronda 2):** ofrecerlo como propuesta sujeta a aprobación del concejo municipal, no como ahorro; usar para el cálculo el terreno completo y no descontar la carga de edificaciones demolidas.
10. **Para el modo 1 (reestructurar zona existente):** el DS 27 cap. IV (acondicionamiento térmico 151-578 UF según zona, SST 59 UF, FV 75 UF) es la única fuente pública concreta aplicable a retrofit de viviendas sociales.

---

## 11. Preguntas pendientes

1. ¿Qué resolverá el TC sobre el DS 68/2026 (Rol 18201-2026-CDS) y desde cuándo? Define si la rebaja de estacionamientos y el coeficiente de 1,4 pueden entrar en el presupuesto base.
2. ¿Existe (o cuándo saldrá) la resolución MINVU con los valores límite de demanda de energía para la vía "precalificación" de 4.1.10 (desde 2027-05-27)? Abriría el trade-off envolvente vs. sistemas.
3. ¿Cuántas comunas más tienen incentivos de constructibilidad por CVS, CES o techos verdes en su PRC? Falta recorrer los PRC aprobados desde 2025 y completar las demás zonas de Lo Barnechea (solo leí 5).
4. ¿Cuántos proyectos EDGE hay certificados en Chile y cuánto cuesta realmente certificar LEED en vivienda? (El informe de Chile GBC solo los muestra en gráficos.)
5. ¿Qué dicen las DOM sobre acreditar techos verdes (NCh 3626) y existe dictamen o DDU sobre la CEV? Búsqueda por texto en Contraloría sin resultados útiles.
6. ¿Cuál es el contenido exacto de la NCh 3626 sobre cargas, fuego y mantención? Habría que comprar o consultar la norma.
7. ¿Cómo interpreta el MINVU la entrada en vigencia de la CEV obligatoria (permisos ingresados entre 2024-10-05 y 2025-10-05)?
8. ¿Cuántos de los 17 PDA tienen estándar térmico propio? Se confirmaron O'Higgins y Quillota; el resto sigue sin revisión decreto por decreto.
9. ¿Qué criterio aplicó la Corte Suprema en el Rol 5721-2023 sobre fraccionamiento de proyectos inmobiliarios y el umbral de 80 viviendas? Solo leí el extracto.

---

## 12. Qué confirma, corrige o refuta del repo

| Dato del repo | Estado | Detalle |
|---|---|---|
| DISENO.md §3: inmobiliaria usa "CES y CVS; Calificación Energética; incentivos del PRC (art. 184 LGUC); aportes al espacio público (Ley 20.958) que puede pagar en obra verde" | **Confirma y precisa** | El art. 184 (v. 2026-02-16) nombra "obras que aporten al cuidado ambiental y a la eficiencia energética"; el art. 179 permite materializar el aporte en obras. Pero la CES es para edificios de uso público (hay versión inmobiliaria en desarrollo) y la CEV ya no es opcional: es obligatoria desde 2025-10-05 |
| DISENO.md §3 y RESUMEN.md: "Ley 21.770, plazos de 18 a 24 meses [para planes reguladores]" | **Corrige y refuta (ronda 2)** | La Ley 21.770 es la Ley Marco de Autorizaciones Sectoriales (DO 2025-09-29), que además modifica la Ley 21.075. Los plazos de planificación están en la Ley 21.807 (DO 2026-02-16): proceso termina automáticamente si pasan más de 3 años entre el acto de inicio y la consulta pública del anteproyecto. "18 a 24 meses" no aparece en la Ley 21.807 (ronda 2; ver ENV-080): sus plazos son 3 años (art. 27 ter), 1 año para el primer informe de monitoreo y 18 meses solo para programas de formación |
| `intervenciones.json` → `techo_solar_fv`: normativa "Ley 21.118 Net Billing" | **Confirma y corrige (ronda 2)** | Tope de 300 kW por inmueble y descuento de remanentes en facturas confirmados en el texto de la ley (Croma). El umbral de pago "residenciales ≤20 kW" que había anotado no figura en la ley (sería del reglamento) |
| `intervenciones.json` → `agua_reuso_aguas_grises`: Ley 21.075, reglamento y autorización de SEREMI Salud | **Confirma y completa** | Falta que OGUC 4.1.17 hace obligatorio el reuso en edificios de ≥5.000 m² no residenciales y por carga de ocupación, vigente para permisos solicitados desde ~mayo de 2025 |
| `intervenciones.json` → `techo_extensivo_sedum_nativas`: carga saturada 80-150 kg/m² | **Refuta en parte (ronda 2, clase C)** | NCh 3626 sigue sin leerse (pago). Documentos chilenos de terceros dan cargas saturadas de 100-250 kg/m² para techos extensivos (VerdeActivo) y 120-250 kg/m² con 6-15 cm de sustrato (manual de la U. Central): el rango 80-150 del repo queda por debajo y sin fuente |
| DISENO.md §9.1: "techos existentes solo admiten extensivo (≤150 kg/m²)" | **No verificado (ronda 2)** | La fuente de terceros sugiere que un extensivo de 10-15 cm de sustrato carga 200-250 kg/m² saturado; requiere verificación estructural (Z14) y la norma NCh 3626 |
| DISENO.md: "se paga sola en la parte solar" (retorno 6-10 años) | **Sin cambios** | Es ahorro operacional; en ZEB se reporta aparte. La franquicia Ley 20.365 que cubría solar térmico está vencida |
| DISENO.md §6 y §10: normativa por Croma | **Completa** | Sumar la tabla térmica por zona y el override por PDA; hoy el motor `normativa` parece cubrir altura y patrimonio (según DISENO), no la envolvente |
| DISENO.md §3: "CES y CVS" como sellos que suma el proyecto | **Actualiza** | El manual CVS cambió en dic-2025 (Res. Ex. 1.827), pasa a ser administrado por MINVU (sin cobro de registro según la minuta de consulta), y sus niveles son 15-39,5/40-79,5/≥80 puntos; fuentes de consultoras todavía citan 30-59,5/≥60 de 2020 |
| DISENO.md §3: "aportes al espacio público (Ley 20.958) que puede pagar en obra verde" | **Matiza (ronda 2)** | La Contraloría y el art. 179 LGUC limitan la modalidad en obras: debe estar en el plan comunal de inversiones o ser aprobada por el concejo municipal; el cálculo usa el terreno completo y no descuenta demoliciones (ENV-051, 071) |
| DISENO.md: normativa por Croma (altura y patrimonio) | **Completa (ronda 2)** | Croma tiene BCN parcial (sin OGUC ni LGUC), dictámenes, PJUD y TC. Los dictámenes sirven para validar reglas urbanísticas (art. 184, aportes) y el DS 68/2026 ya está en `leychile_norm` |
| Cualquier supuesto del repo sobre estacionamientos mínimos del PRC | **Actualiza (ronda 2)** | Desde 2026-10-02 el DS 68/2026 permite rebajar hasta 50% en zonas cercanas a metro/tren y vías expresas/troncales, sujeto al fallo del TC |
| `_casos_chile_y_costos.md` y otros: costos convertidos de EE. UU./España | **Aporta** | Datos chilenos con fuente: aranceles CES (UF), costo CEV (3,04% según Ingevec), subsidios DS 27 (UF), línea base RCD (0,25 m³/m²) |

---

## Notas para otros agentes

- **Z02 (presupuesto, value engineering):** el costo regulatorio ya está en la base (CEV 3,04% según Ingevec, RIC/SEC 1,74%); la RT 2025 sube U exigido sin cifra oficial de sobrecosto (solo tesis UC sin cifras). Costos de certificación en UF: CES arancel 20-550 UF + asesor 84-885 UF; CVS sin cobro de registro según la minuta de consulta (honorarios de asesor aparte, sin tarifa publicada); EDGE ~USD 349 + 0,22/m².
- **Z03 (carbono y ACV):** la taxonomía T-MAS ya pide EN 15978: B6 desde la CEV (kgCO₂e/m² año) y A1-A3 desde DAP de ≥2 materiales estructurales y ≥2 otros. MINVU trabaja en adoptar EN 15978. Las metas ECLP piden reporte público de huella total de toda vivienda nueva al 2030 y -10% operacional vs línea base 2025.
- **Z04 (flora):** la CVS exige paisajismo con evapotranspiración -30% y riego -20% (obligatorio en extensión y altura); Maipú exige paleta arbórea y certificado de ejecución de áreas verdes. La lista de especies debe cruzarse con paletas municipales y con el requisito "sin vegetación artificial" del techo verde V1.
- **Z05 (políticas internacionales):** Chile ya tiene un esquema de "incentivo urbanístico por sustentabilidad" (art. 184 LGUC) comparable a los bonos de densidad de otras ciudades; la novedad es la Ley 21.807 (2026) que lo amplía incluso a zonas típicas.
- **Z06 (diseño pasivo y eficiencia):** U máximos por zona y % de ventanas por orientación (Tabla 3, zonas A-I completas en `tablas_referencia` desde la ronda 2), alternativa Upvm (Tabla 5, zonas B-I, ahora extraída), condensación e infiltración (Tabla 7). El mapa comuna → zona está en `data/thermal_zones_cl.json` (Z06); mis U por zona coinciden 27 de 27 con el suyo.
- **Z02 y Z12 (ronda 2):** el DS 68/2026 permite rebajar hasta 50% de estacionamientos cerca de metro/tren y vías expresas/troncales (ENV-066); cuantificar UF por plaza evitada es el siguiente paso. Está bajo requerimiento del TC (sentencia esperada 2026-12-11 a 2026-12-26).
- **Z06 (ronda 2):** las Tablas 3 y 5 completas del 4.1.10 y las Tablas 6, 7 y 9 están en `tablas_referencia` del dataset (zonas A-I); el PDA de Quillota tiene tabla propia (ENV-078), con las mismas U que la zona D pero ventanas hasta U 4,00.
- **Z15 (tramitación):** los dictámenes sobre aportes al espacio público (E92692/2025), art. 184 y la toma de razón del DS 68/2026 están resumidos en ENV-070 a 072; el transitorio del DS 68 permite modificar proyectos ya aprobados con hasta +20% de superficie.
- **Z07 (impacto ambiental):** umbrales SEIA (80/160 viviendas; 5.000 m²/20.000 m²/800 personas/200 estacionamientos; 300 viviendas o 7 ha en zona saturada), DIA con 60 días, línea base RCD de 0,25 m³/m².
- **Z09 (datos y APIs):** BCN exporta XML con `https://www.bcn.cl/leychile/Consulta/obtxml?opt=7&idNorma=<id>` **solo con User-Agent de navegador**; sin él devuelve 401; con límite de tasa (reintentar con pausa de ≥10 s). La capa de humedales urbanos está en `https://arcgis.mma.gob.cl/server/rest/services/SIMBIO/SIMBIO_HUMEDALES/FeatureServer/1`. Decretos de escasez: página DGA con mapa y planilla.
- **Z10 (BIM / presupuesto):** para evaluar la RT, el IFC debe entregar: azimut y área de cada muro perimetral, área de vanos por cara, U de cada complejo, piso ventilado y áreas de techo; para PRC, carga de ocupación y m² por destino.
- **Z11 (competidores):** NormaCode (normacode.cl) ofrece un evaluador térmico/CEV enfocado en PDA y 4.1.10; es competencia indirecta en la capa normativa.
- **Z12 (casos chilenos):** casos con fuente: Providencia Aguilucho (CVS +30%), Lo Barnechea (CVS), Papudo (techos verdes 80% como condición), Somma Vista Calán (EDGE Advanced, Greystar), piloto CES Puerto Varas (2.000 UF → 5.000 UF).
