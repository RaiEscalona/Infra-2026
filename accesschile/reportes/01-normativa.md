# 01 — Normativa y legislación chilena sobre discapacidad, accesibilidad universal y construcción

**Agente 01 — Normativa y legislación** · Proyecto AccessChile (hackathon CChC) · Investigación: 2026-12-05 · Versión 1.0

Archivos auxiliares (todos en `research/scratch/01/`): `reglas_accesibilidad.json` (54 reglas legibles por máquina), `tabla_reglas.md`, `registro_pruebas.md`, textos vigentes descargados de BCN (`ley20422.txt`, `oguc.txt`, `lguc.txt`, `ds142.txt`, `ds1_2015.txt`, `transito.txt`), artículos OGUC con tablas embebidas en `arts/` (incluida la imagen de la tabla del art. 2.2.8), dictámenes en `dictamenes/`, fallos en `juris/`, y los scripts `bcn_xml2txt.py`, `bcn_json2txt.py` y `extract_articles.py`.

Convenciones: "verificado" = lo leí en el texto oficial vigente con la fecha y URL indicadas. "No verificado" = no pude leer la fuente primaria. Las sentencias se citan por tribunal y rol, sin nombres de personas naturales.

---

## 1. Resumen ejecutivo

1. **El marco es nacional y uniforme.** Las exigencias técnicas de accesibilidad física están en la **Ordenanza General de Urbanismo y Construcciones (OGUC, DS 47/1992 MINVU)**, que desarrolla los arts. 28, 29 y 31 de la **Ley 20.422**. Rigen igual en las 16 regiones. Las regiones no tienen leyes propias de accesibilidad. Los planes reguladores y las ordenanzas comunales solo pueden complementarla (hay ejemplos más exigentes, como Maipú, y otros desactualizados, como La Reina). En caso de conflicto, prevalece la OGUC.
2. **El texto que circula como "DS 50" ya no es el vigente en espacio público.** El art. 2.2.8 (veredas, cruces, mobiliario, podotáctil, estacionamientos y baños en parques) fue reemplazado por el **DS 30/2023 MINVU** (DO 2023-05-15). Cambios con efecto en las reglas: ruta accesible de **2,00 m** en circulaciones interiores de plazas y parques (antes 1,5 m); huella podotáctil obligatoria solo en veredas de **6 m o más** y circulaciones interiores de **4 m o más** (antes, más de 3 m); baños públicos accesibles obligatorios en parques urbanos de **2 ha o más** (vigente desde 2025-05-15). La copia del DS 50 en Croma es el texto histórico de 2016: no sirve como fuente de umbrales vigentes de espacio público.
3. **Los plazos legales de adecuación vencieron hace años y no encontré prórroga:**
   - Edificios existentes de uso público o con atención de público: **2019-03-04** (Ley 20.422 art. 1 transitorio inc. 3; DS 50; Circular DDU 351).
   - Transporte público y bienes nacionales de uso público (vías, pasarelas, plazas, parques): **2018-02-10** (art. 1 transitorio inc. 4).

   Sigue en el Congreso un proyecto sobre plazos (boletín 12283-31). No verifiqué en qué estado está.
4. **La fiscalización depende de que alguien denuncie.**
   - La Ley 21.718 (vigente desde ~2025-01-14) sacó del art. 28 de la Ley 20.422 la fiscalización "al otorgar el permiso y su recepción".
   - La Contraloría (dictamen E10529N25 de 2025, ratificado por D418N26 de 2026-09-17) sostiene que **la accesibilidad no es requisito del permiso de edificación ni de la recepción definitiva**. Si la DOM detecta un incumplimiento, debe denunciarlo ante el **Juzgado de Policía Local**.
   - Cualquier persona puede denunciar (art. 28 inc. final y art. 57). La multa es de **10 a 120 UTM**, se duplica si hay reincidencia y puede llegar a la clausura (art. 58).
   - SENADIS puede denunciar y hacerse parte (art. 62 j), pero no fiscaliza.
5. **Consecuencia para AccessChile.** El cumplimiento real depende de que haya denuncias con evidencia. Una plataforma que convierta la norma en reglas computables y genere evidencia georreferenciada (foto, medición, regla y artículo) llena ese vacío institucional. Eso suma a Impacto (35%) y a Creatividad (25%).
6. **Matriz de reglas: 54 reglas con artículo exacto.**

   | Automatizable | N.º de reglas | Qué tipo de reglas son |
   |---|---|---|
   | Sí | 11 | Reglas de aplicabilidad, plazos, cuotas, distancias GIS, sanciones y auditoría web |
   | Parcial | 27 | Sobre todo espacio público con OSM o imágenes, sujeto a validación |
   | No | 16 | Interior de edificios, que requiere inspección profesional |

   El espacio público es la capa más automatizable: presencia de rebajes, podotáctil, semáforos sonoros, paraderos, baños en parques y estacionamientos.
7. **La norma es casi exclusivamente física y visual.** En la OGUC vigente no aparecen "lengua de señas", "cognitivo" ni "bucle magnético", y "auditiv" aparece 3 veces (semáforos y ascensores). La accesibilidad auditiva, cognitiva y psicosocial está en la Ley 20.422 como principio (arts. 8 bis, 26, 26 ter y 8 quater) y en la Ley 21.545 (TEA), sin estándares medibles. AccessChile debe separar "cumplimiento normativo" de "buenas prácticas" para no ocultar esa brecha.

## 2. Hallazgos principales

1. **Ley 20.422 vigente** (BCN idNorma 1010903, versión 2026-02-16):
   - Arts. 23 a 33: medidas de accesibilidad.
   - Art. 28: edificios de uso público, que prestan servicio a la comunidad, nuevas edificaciones colectivas, obras en el espacio público dentro de los límites urbanos, accesos al transporte y bienes nacionales de uso público.
   - Art. 29: vivienda. Art. 30: transporte. Art. 31: estacionamientos.
   - Arts. 57 a 59: acción especial ante el JPL.
   - Art. 62 j: facultad de denuncia de SENADIS.
   - Art. 82: deroga la Ley 19.284 salvo su **art. 21**, que sigue vigente para edificaciones anteriores al 14-01-1994.
2. **Modificaciones recientes a la Ley 20.422 verificadas por la fecha de versión de cada artículo en BCN y por Croma:**

   | Ley | Qué modificó |
   |---|---|
   | 21.089/2018 | Juegos infantiles inclusivos (art. 28 inc. 2) |
   | 21.303/2021 | Lengua de señas chilena como lengua oficial de las personas sordas (art. 26) |
   | 21.403/2022 | Sordoceguera como discapacidad única; guía intérprete (arts. 6 j-k, 8 bis, 26 ter) |
   | 21.690/2024 | Inclusión laboral: cuota pública y privada de 1% a 2% sujeta a condición, según el resumen BCN en Croma |
   | 21.702/2024 | Recintos deportivos "procurarán" ajustes de accesibilidad (art. 24 inc. 3) |
   | 21.718/2024 | Fiscalización DOM "tanto en la ejecución, como durante el uso" (art. 28 inc. 5) |
   | 21.768/2025 | Atención preferente para personas con discapacidad y cuidadores (art. 8 quater) |
   | 21.805/2026 | Definición de cuidador o cuidadora (art. 6 d) |
3. **OGUC vigente** (idNorma 8201, versión 2026-10-02). Artículos clave con su fecha de versión:

   | Artículo | Fecha de versión | Materia |
   |---|---|---|
   | 1.1.2 | 2026-06-22 | Definiciones |
   | 2.2.8 | 2023-05-15 | Espacio público |
   | 2.4.2 | 2023-09-28 | Estacionamientos |
   | 2.6.17 | 2025-09-26 | Condominios |
   | 4.1.7 | 2023-05-15 | Edificios |
   | 4.1.11 | 2017-09-06 | Ascensores |
   | 4.4.1 | 2016-03-04 | Salud |
   | 4.5.1 y 4.5.8 | 2016-03-04 | Educación |
   | 4.7.3 | 2016-03-04 | Salas de espectáculos |
   | 4.8.1 y 4.8.3 | 2016-03-04 y 2018-02-22 | Deportes |
   | 4.9.14 | 2016-03-04 | Hoteles |
   | 5.1.6 n.º 14 | 2026-04-25 | Plano y memoria de accesibilidad |
   | 5.2.9 | 2016-03-21 | Fiscalización DOM posterior a la recepción |
   | 6.4.2 | 2023-05-15 | Vivienda MINVU para personas con discapacidad |
   | Artículo transitorio | 2016-03-04 | Edificaciones anteriores a 1994 y colectivas de vivienda 1994-2010 |
4. **Definiciones que hacen computable la aplicabilidad:**
   - Según OGUC 1.1.2, "edificio de uso público" es el que tiene destino de equipamiento y **carga de ocupación total superior a 100 personas**.
   - La carga de ocupación se calcula con la tabla de m² por persona del art. 4.2.4: oficinas 10; salas de venta 3; salas de clase 1,5; consultorios, salas de espera 0,8; etc.
   - Según la Circular **DDU 351** (2017), que se apoya en el dictamen CGR 81.995/2011, "presta un servicio a la comunidad" equivale a "**atiende público**", sin importar la carga de ocupación.
5. **Valores numéricos centrales** (todos en la tabla de la sección 4.2):
   - Rampas: i% = 12,8 − 0,5333·L (12% en 1,5 m y 8% en 9 m; descansos cada 9 m; menos de 5% se considera plano inclinado exento).
   - Ruta accesible: 1,10 m en interiores, 1,50 m en pasillos hacia atención de público, 1,20 m en veredas.
   - Puertas: 0,90 m.
   - Baño accesible: giro de 1,50 m e inodoro entre 0,46 y 0,48 m.
   - Cabina de ascensor: 1,10 × 1,40 m.
   - Estacionamientos para personas con discapacidad: cuota según tabla, 2,5 m más franja de 1,10 m, pendiente de 2% o menos.
6. **Para edificios anteriores a 1994 existen reglas distintas** (artículo transitorio de la OGUC). Se exigen al pedir un permiso de alteración o ampliación:
   - Rampa: i% = 13,14 − 0,57·L (12% hasta 2 m).
   - Pasillos: 1,40 m.
   - Botonera de ascensor: entre 1 y 1,40 m.

   Un motor de reglas debe **seleccionar el régimen según la fecha** de permiso y recepción.
7. **La DOM puede autorizar excepciones por topografía** con resolución fundada (2.2.8). Esa resolución debe constar en el permiso. También puede autorizar excepciones para inmuebles patrimoniales (artículo transitorio). El caso de Vallenar (sección 6) muestra que la excepción no libera al municipio de dar una solución alternativa.
8. **Contraloría:**
   - Los "sillines salvaescaleras" que dependen de terceros **no cumplen** el principio de autonomía (036415N16 y 081283N16, Las Condes, 2016).
   - La falta de una norma oficial de antideslizamiento **no excusa** el incumplimiento de la ruta accesible (025015N18, SERVIU Arica, 2018).
   - El SERVIU debe verificar el art. 2.2.8 al aprobar proyectos de pavimentación, incluidos los rebajes en repavimentaciones (E10529N25 y D418N26).
9. **Jurisprudencia de policía local con efectos reales:**
   - CA Copiapó, rol 55-2023 (2023-12-26): confirmó una multa de 15 UTM a una municipalidad y daño moral por $1.500.000. Le **ordenó ejecutar obras de accesibilidad** con carta Gantt e informes cada 30 días.
   - CA Coyhaique, rol 29-2020 (2021-01-06): revocó una absolución contra un hospital por baños no utilizables en forma autónoma. Razonó que el plazo de adecuación venció el 04-03-2019.
10. **Transporte, DS 142 MIDEPLAN** (promulgado 2010-11-08, DO 2011-07-09, última versión 2013-03-20):
    - 10% de asientos preferentes (máximo 4 por carro en trenes y Metro).
    - Espacio para silla de ruedas de 900 × 1.400 mm.
    - Buses urbanos nuevos de más de 9 m con rampa o elevador, según un calendario fijado por resolución del MTT. No verifiqué esa resolución.
    - Trenes: 1 espacio por cada 100 m, con un máximo de 4.
    - Naves: 1 espacio por cada 50 asientos.
11. **Accesibilidad digital:** el DS 1/2015 SEGPRES obliga a los órganos de la Administración a aplicar estándares de accesibilidad del W3C (art. 5). **No fija versión ni nivel de WCAG.** Es automatizable como auditoría técnica, pero sin un umbral legal cuantificado.
12. **Estacionamientos para personas con discapacidad:** ocupar indebidamente uno es infracción **grave** (Ley de Tránsito, art. 200 n.º 28, Ley 21.201). La multa es de **1 a 1,5 UTM** (art. 204).
13. **LGUC:**
    - Art. 20: multas de 0,5% a 20% del presupuesto de la obra (o de 1 a 100 UTM). Esta acción prescribe con la recepción de la obra, por eso para accesibilidad la vía más útil es la de la Ley 20.422.
    - Ley 21.763/2025: incorporó el art. 27 bis (espacios públicos seguros y accesibles en la Política Nacional de Desarrollo Urbano) y modificó el 28 decies. Son principios de planificación, sin estándares numéricos.
14. **Hay más de 30 proyectos de ley en trámite que modifican la Ley 20.422** (listado BCN generado el 2026-12-05). Entre ellos: baños para personas ostomizadas (18823-35), señalización auditiva de paraderos (18509-35), disponibilidad de estacionamientos (17695-35), señales auditivas en escaleras mecánicas (17128-35), aumento de sanciones (16456-35), plazo de accesibilidad de edificios (12283-31) y áreas de descanso (15169-11). No verifiqué su estado de tramitación.
15. **Ámbito regional:**
    - Atacama presentó en junio de 2026 los resultados del proceso participativo de su "primera Política Regional de Discapacidad y Accesibilidad Universal", todavía en construcción.
    - O'Higgins creó en 2023 una línea del FNDR 8% para inclusión de personas con discapacidad.

    Ninguno de los dos instrumentos crea estándares técnicos.

## 3. Fuentes verificadas

| Fuente | Organismo | URL exacta | Clasif. | Fecha consulta |
|---|---|---|---|---|
| Ley 20.422, texto vigente (versión 2026-02-16) | BCN / Ley Chile | https://www.bcn.cl/leychile/navegar?idNorma=1010903 (XML: https://www.bcn.cl/leychile/Consulta/obtxml?opt=7&idNorma=1010903) | A (texto) / B (reglas) | 2026-12-05 |
| OGUC DS 47/1992, texto vigente (versión 2026-10-02) | BCN / MINVU | https://www.bcn.cl/leychile/navegar?idNorma=8201 (XML obtxml idNorma=8201) | B (tablas como imagen) | 2026-12-05 |
| LGUC DFL 458/1975 | BCN / MINVU | https://www.bcn.cl/leychile/navegar?idNorma=13560 | A/B | 2026-12-05 |
| DS 50/2015 MINVU (texto 2016, histórico para 2.2.8) | Croma leychile (norm_id 1088117) / BCN | https://www.bcn.cl/leychile/navegar?idNorma=1088117 | B (copia Croma con art. segundo truncado) | 2026-12-05 |
| DS 30/2023 MINVU (accesibilidad en espacios públicos) | Croma (1192183) / BCN | https://www.bcn.cl/leychile/navegar?idNorma=1192183 | A/B | 2026-12-05 |
| Ley 21.718 (art. 11 modifica art. 28 Ley 20.422) | Croma (1208743) | https://www.bcn.cl/leychile/navegar?idNorma=1208743 | A | 2026-12-05 |
| Ley 21.763 (art. 27 bis LGUC) | Croma (1216300) | https://www.bcn.cl/leychile/navegar?idNorma=1216300 | A | 2026-12-05 |
| Ley 21.201 (estacionamientos PcD, Ley de Tránsito) | Croma (1141904) | https://www.bcn.cl/leychile/navegar?idNorma=1141904 | A | 2026-12-05 |
| Ley de Tránsito DFL 1/2007 (arts. 200 y 204) | BCN JSON | https://nuevo.leychile.cl/servicios/Navegar/get_norma_json?idNorma=1007469 | B | 2026-12-05 |
| DS 142 MIDEPLAN, reglamento de transporte (DO 2011-07-09) | BCN JSON | https://www.bcn.cl/leychile/navegar?idNorma=1027577 | B | 2026-12-05 |
| DS 1/2015 SEGPRES, norma técnica de sitios web | BCN JSON | https://www.bcn.cl/leychile/navegar?idNorma=1078308 | B | 2026-12-05 |
| Ley 21.545 (TEA), art. 7 f | Croma (1190123) | https://www.bcn.cl/leychile/navegar?idNorma=1190123 | A | 2026-12-05 |
| Leyes 21.690, 21.403, 21.303, 21.702, 21.768, 21.089, 21.015, 21.805 (metadatos y resúmenes) | Croma leychile_norms_search | https://www.bcn.cl/leychile/navegar?idNorma=1206100 (21.690); …=1170743 (21.403); …=1154963 (21.303); …=1207524 (21.702); …=1217158 (21.768); …=1118806 (21.089); …=1103997 (21.015); …=1221443 (21.805) | A (metadatos) | 2026-12-05 |
| Dictamen E10529N25 (2025-01-21) | Contraloría (vía Croma) | https://www.contraloria.cl/pdfbuscador/dictamenes/E10529N25/html | B | 2026-12-05 |
| Dictamen D418N26 (2026-09-17) | Contraloría | https://www.contraloria.cl/pdfbuscador/dictamenes/D418N26/html | B | 2026-12-05 |
| Dictamen 036415N16 (2016-05-17) | Contraloría | https://www.contraloria.cl/pdfbuscador/dictamenes/036415N16/html | B | 2026-12-05 |
| Dictamen 081283N16 (2016-11-08) | Contraloría | https://www.contraloria.cl/pdfbuscador/dictamenes/081283N16/html | B | 2026-12-05 |
| Dictamen 025015N18 (2018-10-05) | Contraloría | https://www.contraloria.cl/pdfbuscador/dictamenes/025015N18/html | B | 2026-12-05 |
| Dictámenes 092312N16, 083168N16, 010353N18, 018839N17 (solo asunto y metadatos) | Contraloría | https://www.contraloria.cl/pdfbuscador/dictamenes/092312N16/html (y análogas) | E (no leídos completos) | 2026-12-05 |
| CA Copiapó rol 55-2023 (Policía Local) | Poder Judicial (vía Croma, id 53042599) | Croma `pjud_appeals_court_ruling` 53042599 (documento original "not_downloadable") | B | 2026-12-05 |
| CA Coyhaique rol 29-2020 (Policía Local) | Poder Judicial (vía Croma, id 34978529) | Croma `pjud_appeals_court_ruling` 34978529 | B (parte resolutiva no leída completa) | 2026-12-05 |
| CS rol 2847-2017 (pasarela, acción Ley 20.609) | Poder Judicial (vía Croma) | https://files.croma.run/pjud/supreme_court_rulings/2617657/sentencia.pdf (solo metadatos leídos) | E | 2026-12-05 |
| Circular DDU 351 (2017), regímenes de aplicación del DS 50 | MINVU | https://www.minvu.gob.cl/wp-content/uploads/2019/06/DDU-351.pdf (HTTP 200; contenido leído vía extracto de https://normatica.cl/ddu-351) | B/C | 2026-12-05 |
| Índice de circulares DDU de accesibilidad (DDU 54, 115, 137, 176, 351, 395, 402) | MINVU | https://www.minvu.gob.cl/elementos-tecnicos/circulares-division-de-desarrollo-urbano-ddu/accesibilidad-universal/ | B | 2026-12-05 |
| Proyectos de ley asociados a la Ley 20.422 | BCN | https://nuevo.leychile.cl/servicios/Navegar/scripts/exportarProyectos?formato=pdf&idNorma=1010903&idParte=&idVersion=2026-02-16 | B | 2026-12-05 |
| Anexo "Componente Accesibilidad para Rutas Peatonales" (incluye patrones sonoros APS de semáforos) | MDSF / SNI | https://sni.gob.cl/wp-content/uploads/Anexo_-Manual_Tec_Comp_Accesibilidad_Rutas_Peatonales.pdf | B (leído solo el extracto) | 2026-12-05 |
| Ordenanza Local PRC Maipú, art. 18 | Municipalidad de Maipú | https://www.transparenciamaipu.cl/wp-content/uploads/2022/08/1_Decreto_y_Ordenanza_PRC_Maipu.pdf (HTTP 200; texto vía extracto de búsqueda Croma) | B | 2026-12-05 |
| PRC La Reina, art. 19 | Transcripción no oficial (Urbium) | https://urbium.ai/la-reina/ordinance/articulo-19 | C | 2026-12-05 |
| Ordenanza 3046/2023 Maipú (igualdad de oportunidades PcD) | Transcripción no oficial (Normatica) | https://normatica.cl/ordenanza-3046-2023-maipu | C | 2026-12-05 |
| Ordenanza N.º 46/2024 San Bernardo | Municipalidad de San Bernardo | https://transparencia.sanbernardo.cl/ordenanzas/ORDENANZA-N46-PROT-Y-PROM-DERECHOS-PERSONAS-CON-DISCAPACIDAD.pdf (HTTP 200) | B | 2026-12-05 |
| Política Regional de Discapacidad de Atacama (en construcción) | GORE Atacama / SENADIS | https://goreatacama.gob.cl/2026/06/22/gobierno-regional-de-atacama-presenta-resultados-del-proceso-participativo-para-la-construccion-de-la-primera-politica-regional-de-discapacidad/ | E (noticia) | 2026-12-05 |
| FNDR 8% línea discapacidad O'Higgins | GORE O'Higgins | https://www.goreohiggins.cl/noticias/noticias-gore/995-core-aprobo-bases-del-fondo-8-de-inclusion-social-para-personas-en-situacion-de-discapacidad | E (noticia) | 2026-12-05 |
| Guía SENADIS de accesibilidad web (2022, WCAG 2.1) | SENADIS / Kit Digital | https://kitdigital.gob.cl/archivos/insumos/nuevos/Manual%20Accesibilidad%20Web.pdf | C (guía, no norma) | 2026-12-05 |
| Fin de plazo 2019 y dificultades de fiscalización (prensa y ONG) | Prensa / Corporación Ciudad Accesible | https://www.ciudadaccesible.cl/la-accesibilidad-universal-derecho/ ; https://www.ciudadaccesible.cl/responsabilidades-y-fiscalizaciones-sobre-accesibilidad-universal/ | C (secundaria) | 2026-12-05 |

## 4. Datos efectivamente disponibles

### 4.1 Mapa normativo: qué regula cada cuerpo

| Nivel | Instrumento | Qué regula (accesibilidad) | Estado al 2026-12-05 |
|---|---|---|---|
| Tratado | Convención ONU sobre los Derechos de las Personas con Discapacidad (DS 201/2008 RREE, citado por la CGR y el DS 142) | Ajustes razonables, accesibilidad | Vigente (texto no revisado) |
| Ley | Ley 20.422 | Principios (art. 3); exigencias de accesibilidad y ajustes (art. 8); edificios, espacio público y transporte (arts. 28-31); lengua de señas (art. 26); acción ante el JPL (arts. 57-59); SENADIS (arts. 61-62) | Vigente, versión 2026-02-16 |
| Ley | Ley 19.284, art. 21 (vigente por el art. 82 de la Ley 20.422) | Edificaciones anteriores al 14-01-1994 | Vigente para ese régimen (texto no leído) |
| Ley | LGUC, DFL 458 | Permisos (art. 116), fiscalización DOM (art. 142), recepción (art. 144), multas y JPL (arts. 20-21), estándares en la OGUC (art. 105, citado en el DS 30/2023), PNDU accesible (art. 27 bis) | Vigente |
| Ley | Ley de Tránsito (DFL 1/2007) | Infracción grave por estacionamiento de PcD (art. 200 n.º 28) | Vigente |
| Reglamento | OGUC (DS 47/1992) | Estándares técnicos: espacio público (2.2.8), estacionamientos (2.4.2), condominios (2.6.17), edificios (4.1.7), ascensores (4.1.11), destinos especiales (4.4.1, 4.5.x, 4.7.3, 4.8.x, 4.9.14), expedientes (5.1.6), vivienda (6.4.2), régimen transitorio | Vigente, versión 2026-10-02 |
| Reglamento modificatorio | DS 50/2015 MINVU (DO 2016-03-04) | Introdujo el régimen actual de edificios y el plazo de 3 años | Vigente (2.2.8 luego reemplazado) |
| Reglamento modificatorio | DS 30/2023 MINVU (DO 2023-05-15) | Nuevo 2.2.8, definiciones de ruta accesible, huella podotáctil y SIA (NCh 3180) | Vigente; baños en parques desde 2025-05-15 |
| Reglamento | DS 142 MIDEPLAN (DO 2011-07-09; mod. DS 33/2013) | Transporte público accesible | Vigente |
| Reglamento | DS 1/2015 SEGPRES | Sitios web del Estado accesibles (W3C) | Vigente |
| Instrucción | Circulares DDU MINVU (351, 395, 402 y anteriores) | Interpretación obligatoria para DOM y SEREMI (LGUC art. 4) | DDU 351 leída por extracto; 395 y 402 no leídas |
| Norma técnica | NCh 3180 (SIA), NCh 440/1 y 440/2 (ascensores) | Referenciadas por la OGUC | **No verificado** (INN, de pago) |
| Norma técnica extranjera | UNE EN 81-40 y 81-41 | Salvaescaleras y plataformas, mientras no exista NCh | Referenciada en 4.1.7; no leída |
| Manual | Manual de Señalización de Tránsito (DS 78/2012 MTT) | Demarcación y señalización de estacionamientos PcD (referido en 2.2.8 n.º 11 y 2.4.2) | **No verificado** |
| Comunal | Ordenanzas locales de PRC y ordenanzas municipales | Complementos (estacionamientos, mobiliario) y declaraciones de principios | Ejemplos en la sección 6 |
| Regional | Políticas regionales, FNDR | Financiamiento y planificación; sin estándares técnicos | Ejemplos en la sección 6 |

### 4.2 Valores numéricos exactos por tema (texto vigente)

**Rampas y pendientes**

| Elemento | Valor | Artículo |
|---|---|---|
| Rampa de edificio (régimen vigente) | i% ≤ 12,8 − 0,5333·L; 8% hasta 9 m, 12% en 1,5 m; L > 9 m: tramos con descansos ≥ 1,5 m; < 5% = plano inclinado exento | OGUC 4.1.7 n.º 2 |
| Planos horizontales de inicio y fin | ≥ 1,50 m de largo, fuera del barrido de puertas | 4.1.7 n.º 2 |
| Ancho de rampa | El de la vía de evacuación; fuera de ella ≥ 0,90 m | 4.1.7 n.º 2 |
| Pasamanos | Rampas > 1,50 m: ambos costados, a 0,95 m y 0,70 m, prolongación ≥ 0,20 m; rampas ≤ 1,50 m: borde ≥ 0,10 m o baranda ≥ 0,95 m | 4.1.7 n.º 2 |
| Rebaje de vereda | ≤ 12% para L ≤ 1,5 m (más largo: fórmula de 4.1.7); ancho = vereda, mín. 1,20 m; encuentro con la calzada 0 cm (máx. 1 cm fundado) | 2.2.8 n.º 2 a), b), e) |
| Transiciones en vereda / vereda < 1,2 m rebajada | ≤ 10% (num. 4: puede excederse con autorización DOM) | 2.2.8 n.º 3 y 4 |
| Paraderos sobre o bajo el nivel de vereda | Rampa ≤ 10% | 2.2.8 n.º 9 c) |
| Escenarios | Rampa ≥ 0,90 m de ancho, ≤ 10%, protección lateral ≥ 10 cm, o elevador | 4.7.7 (texto DS 50; no releído en la versión vigente) |
| Estacionamientos en niveles | Rampas peatonales ≥ 1,5 m de ancho | 2.4.2 |
| Régimen pre-1994 (art. transitorio) | i% ≤ 13,14 − 0,57·L; 12% hasta 2 m; 8% en 9 m; ancho ≥ 0,90 m; pasamano ≥ 0,95 m si L > 2 m; juntas ≤ 2 cm | OGUC art. transitorio n.º 4 |
| Rampa móvil de trenes | ≤ 15% | DS 142 art. 20 |

**Ascensores**

| Elemento | Valor | Artículo |
|---|---|---|
| Cuándo se exigen | Vivienda ≥ 6 pisos; otros usos ≥ 5 pisos; asistencia hospitalaria y ELEAM ≥ 2 pisos | 4.1.11 n.º 1 a) |
| Cabina mínima | 1,40 m de profundidad × 1,10 m de ancho × 2,20 m de alto; puerta 0,90 m; automáticas, de deslizamiento horizontal | 4.1.11 n.º 1 c) |
| Existentes y especiales | Cabina reducible a 1,00 × 1,25 m y puerta a 0,80 m (puertas automáticas) | 4.1.7 n.º 3; 4.1.11 |
| Área frente al ascensor | ≥ 1,50 × 1,50 m; ancho ≥ profundidad de la cabina | 4.1.7 n.º 3 |
| Botonera | Entre 0,90 y 1,20 m de altura; ≥ 0,40 m del vértice; botones ≥ 2 cm, en relieve, con contraste y braille | 4.1.7 n.º 3 a) |
| Pasamano de cabina | Diámetro 3,5-5 cm; ≥ 3,5 cm de la pared; a 0,90 m de altura | 4.1.7 n.º 3 b) |
| Espejo (si no hay giro) | Desde 0,30 m de altura; no exigible con doble embarque | 4.1.7 n.º 3 c) |
| Señal audible de piso; sensor de reapertura; desnivel cabina-piso | Obligatorios; ≤ 1 cm | 4.1.7 n.º 3 d), e), f) |
| Plataformas elevadoras | Solo en edificios existentes; verticales ≤ 1,5 m de desnivel; velocidad ≤ 0,15 m/s; salvaescaleras solo en vivienda | 4.1.7 n.º 3 |

**Puertas, circulaciones y mesones**

| Elemento | Valor | Artículo |
|---|---|---|
| Ruta accesible interior | ≥ 1,10 m (= vía de evacuación); altura ≥ 2,10 m | 4.1.7 n.º 1 |
| Pasillos hacia recintos con atención de público | ≥ 1,50 m | 4.1.7 n.º 1 |
| Juntas de pisos / alfombras | ≤ 0,5 cm / espesor ≤ 0,13 cm, adheridas | 4.1.7 n.º 1 |
| Frente a escaleras | Franja con contraste y textura distinta ≥ 0,60 m | 4.1.7 n.º 1 |
| Puertas | Ancho libre 0,90 m; manilla de palanca a 0,95 m; entre puertas dobles ≥ 1,20 m más barridos; puerta giratoria exige una abatible contigua | 4.1.7 n.º 4 |
| Fondo de saco | Círculo de 1,50 m | 4.1.7 n.º 4 |
| Mesón de atención | Tramo de 1,2 m de ancho, altura ≤ 0,80 m, libre bajo 0,70 × 0,60 m; torniquetes con paso ≥ 0,90 m | 4.1.7 n.º 5 |
| Barandas en edificios | ≥ 0,95 m de altura; desnivel lateral > 0,30 m protegido | 4.2.7 |

**Baños**

| Elemento | Valor | Artículo |
|---|---|---|
| Dotación | ≥ 1 baño accesible si el edificio tiene baños; si hay un recinto con > 50 personas, baño independiente en el mismo piso | 4.1.7 n.º 6 y 7 |
| Giro | Diámetro 1,50 m (puede incluir el área bajo el lavamanos) | 4.1.7 n.º 6 a) |
| Puerta | Vano ≥ 0,90 m, ancho libre ≥ 0,80 m | 4.1.7 n.º 6 b) |
| Lavamanos | A 0,80 m; libre bajo 0,70 m; grifería ≤ 0,45 m del borde; espejo ≤ 3 cm sobre la cubierta | 4.1.7 n.º 6 c) |
| Inodoro | Asiento a 0,46-0,48 m; transferencia lateral 0,80 × 1,20 m; eje a 0,40 m del muro | 4.1.7 n.º 6 c) |
| Barras | A 0,75 m; largo ≥ 0,60 m; abatible a 0,40 m del eje | 4.1.7 n.º 6 c) |
| Accesorios | ≤ 1,20 m; accesorios del inodoro entre 0,40 y 0,80 m | 4.1.7 n.º 6 c) |
| Salud | 1 por piso con baños; 1 por cada 50 pacientes hospedados | 4.4.1 |
| Parques ≥ 2 ha | Baños públicos con diseño universal; ≤ 50 m de estacionamientos PcD y de un paradero; ≤ 100 m de juegos; ≥ 5 ha: distancias al doble; mudador sin distinción de sexo | 2.2.8 n.º 10 (desde 2025-05-15) |
| Vivienda MINVU | Ducha 0,90 × 1,20 m sin reborde; desnivel ≤ 0,5 cm; asiento a 0,46 m | 6.4.2 n.º 7 |

**Estacionamientos**

| Elemento | Valor | Artículo |
|---|---|---|
| Cuota en edificios | 1-20: 1; 21-50: 2; 51-200: 3; 201-400: 4; 401-500: 5; > 500: 1% redondeado hacia arriba. Edificios colectivos: ≥ 1 entre los de visitas | 2.4.2 |
| Dimensiones (edificio) | 2,5 m más franja de circulación segura de 1,10 m (compartible); pendiente ≤ 2%; SIA en el pavimento | 2.4.2 |
| Espacio público | ≥ 1%, mín. 2; 5 × 2,5 m más franja de 1,10 m; pendiente ≤ 2%; la calzada no cuenta como zona segura | 2.2.8 n.º 11 |
| Recintos deportivos | 50% de los espacios para silla de ruedas, mín. 2 | 4.8.3 |
| Uso indebido | Infracción grave: 1 a 1,5 UTM | Ley de Tránsito, arts. 200 n.º 28 y 204 |

**Pavimento podotáctil, señalización y semáforos**

| Elemento | Valor | Artículo |
|---|---|---|
| Huella podotáctil | Obligatoria en veredas ≥ 6 m y en circulaciones interiores ≥ 4 m; guía de 0,40 m; alerta de 0,40-0,80 m; sobrerrelieve ≤ 5 mm (embebido) o ≤ 6 mm (sobrepuesto); eje ≥ 1 m de la línea oficial (1-1,5 m si la fachada es discontinua) o ≥ 3 m de la solera | 2.2.8 n.º 5 y 6 |
| Alerta antes del rebaje | 0,4-0,6 m en todo el ancho; puede ir sobre la rampa solo si su pendiente es ≤ 6% | 2.2.8 n.º 2 e) |
| Bordes sin baranda en parques y costaneras | Alerta de 0,4-0,6 m más señal vertical | 2.2.8 n.º 1 |
| Edificios | No se les exige huella podotáctil (sí la franja frente a escaleras) | 4.1.7, inciso final |
| Semáforos | En "vías de mayor flujo peatonal", la municipalidad debe dotarlos de señal auditiva y luminosa; dispositivo ≤ 1 m; braille y flecha; vibración; volumen autorregulable y voz | 2.2.8 n.º 9 g) |
| Patrones sonoros APS (no normativo) | Rojo: 1 pulso cada 1,5 s; verde: 8 pulsos/s; destello: 8 pulsos/s con pausas; ~880 Hz (definido por UOCT, Providencia y MINVU según el manual SNI) | Anexo SNI (C/B, no reglamento) |
| SIA | NCh 3180, silueta blanca sobre fondo azul Pantone 294C | OGUC 1.1.2 (DS 30/2023) |
| Transporte | SIA de ≥ 15 cm en asientos preferentes; aviso de parada ≤ 1,5 m con sonido y luz; información sonora y en texto | DS 142, arts. 5, 9 y 12 |

### 4.3 Responsabilidades institucionales

| Actor | Rol en accesibilidad | Base legal verificada |
|---|---|---|
| MINVU | Dicta los estándares en la OGUC para obras nuevas y la adecuación gradual de las existentes; subsidios para viviendas de PcD | Ley 20.422 arts. 28 inc. 4 y 29 |
| División de Desarrollo Urbano (MINVU) | Interpreta la LGUC y la OGUC mediante circulares DDU | LGUC art. 4 (citado en DDU 351) |
| SEREMI MINVU | Recibe de la DOM el acta de permisos de adecuación; puede denunciar infracciones LGUC ante el JPL | DS 50 disp. transitoria; LGUC art. 20 inc. 2 |
| SERVIU | Aprueba, fiscaliza y recibe proyectos de pavimentación; debe verificar el art. 2.2.8 y los rebajes | Ley 8.946 arts. 11 y 77 (citados en E10529N25); OGUC 3.2.5; D418N26 |
| Municipalidad / DOM | Fiscaliza la accesibilidad "en la ejecución y durante el uso"; debe denunciar ante el JPL; puede fiscalizar después de la recepción; autoriza excepciones por topografía o patrimonio; puede celebrar convenios de colaboración para fiscalizar | Ley 20.422 art. 28 inc. 5; OGUC 5.2.9; 2.2.8; art. transitorio |
| Municipalidad (alcaldía) | Debe dotar de semáforos accesibles las vías de mayor flujo peatonal; vela por las cuotas de estacionamientos (art. 31); recibe las multas del art. 58 para programas de PcD | OGUC 2.2.8 n.º 9 g); Ley 20.422 arts. 31 y 58 |
| Juzgado de Policía Local | Conoce las denuncias y la acción especial; multa de 10 a 120 UTM; providencias para restablecer el derecho, incluida la orden de obras (jurisprudencia); clausura | Ley 20.422 arts. 57-59; Ley 18.287 |
| SENADIS | Coordina, financia y asesora; vela por el cumplimiento y puede denunciar y hacerse parte; **no tiene facultad fiscalizadora** (lo reconoció su directora en 2019, según prensa) | Ley 20.422 art. 62 a)-j) |
| MTT | Dicta, junto con MIDEPLAN/MDSF, el reglamento de transporte; fiscaliza a los operadores para que no discriminen; incorpora la accesibilidad en las licitaciones | Ley 20.422 art. 30; DS 142 |
| MDSF (sucesor de MIDEPLAN) | Normas y programas para la accesibilidad de BNUP y transporte (art. 1 transitorio inc. 4); Comité de Ministros | Ley 20.422 art. 1 trans. y art. 60 |
| Contraloría | Dictámenes obligatorios para la Administración (municipios, SERVIU); investigaciones especiales | Dictámenes citados |
| Cualquier persona y juntas de vecinos | Denuncia ante el JPL; las juntas de vecinos pueden pedir la adecuación de juegos infantiles | Ley 20.422 art. 28 incs. 2 y final; art. 57 |
| Arquitecto y revisor independiente | El arquitecto firma la Memoria de Accesibilidad; responsabilidad por errores (Ley 21.718, según la ONG Ciudad Accesible: no verificado en el texto) | OGUC 5.1.6 n.º 14 |

### 4.4 Regímenes temporales y plazos (estado a diciembre de 2026)

| Caso | Norma aplicable | Plazo / momento | Estado |
|---|---|---|---|
| Edificación nueva de uso público, con atención de público o colectiva, permiso solicitado desde 2016-03-04 | 4.1.7 vigente (DS 50, ajustes 2023) | Vigencia del permiso | Exigible; la DOM no puede rechazar el permiso por accesibilidad, solo denunciar (E10529N25) |
| Edificio existente de uso público o con atención de público, recepción antes de 2016-03-04 (posterior a 1994) | 4.1.7 y normas modificadas por el DS 50 | **2019-03-04**; permisos a más tardar el 2018-09-04 | **Vencido**, sin prórroga encontrada |
| Edificación anterior al 1994-01-14 | Ley 19.284 art. 21 + art. transitorio OGUC | Al pedir permiso de alteración o ampliación. Plazo histórico al 31-12-2003 según DDU 351 | Vencido / exigible al intervenir |
| Edificios colectivos solo de vivienda, permiso 1994-01-14 a 2010-02-10 | Art. transitorio OGUC | Al pedir alteración o ampliación | Exigible al intervenir |
| Espacio público nuevo o remodelado | 2.2.8 (DS 30/2023) | Desde 2023-05-15; baños en parques desde 2025-05-15 | Vigente |
| BNUP existentes administrados por el Estado o municipios, y transporte | Ley 20.422 art. 1 trans. inc. 4 | **2018-02-10** | **Vencido** |
| Estacionamientos (art. 31) | Ley 20.422 art. 1 trans. inc. 5 | 2012-02-10 (2 años) | Vencido |
| Buses urbanos nuevos > 9 m | DS 142 art. 11 | Según resolución-calendario MTT | No verificado |

### 4.5 Matriz de reglas computacionales (resultado clave)

Cada regla tiene artículo exacto y fecha de versión. La versión completa, legible por máquina, está en el **Anexo A** y en `research/scratch/01/reglas_accesibilidad.json`.

| Automatizable | N.º de reglas | Qué se puede afirmar |
|---|---|---|
| Sí | 11 | Aplicabilidad, cuotas, distancias, plazos, sanciones y auditoría web. Permite afirmar "exigible / no exigible" o calcular una brecha |
| Parcial | 27 | Se puede detectar presencia o ausencia con OSM o visión computacional, pero la medida exacta requiere terreno |
| No | 16 | Interiores, mobiliario fino y servicios: solo con inspección profesional o un checklist asistido |

| ID | Requisito | Valor / umbral | Norma y artículo | Aplica a | Discapacidad | Dato necesario | Automatizable | Cómo |
|---|---|---|---|---|---|---|---|---|
| EP-01 | Ruta accesible en veredas: ancho libre continuo igual al de la vereda | >= 1.2 m | OGUC 2.2.8 num. 1 (tabla 'Dimensiones de la ruta accesible') | espacio_publico_nuevo_o_remodelado | fisica_movilidad, visual, personas_mayores, coches_ninos | ancho efectivo libre de obstaculos por tramo de vereda | **parcial** | OSM sidewalk:width/width si existe; estimacion por segmentacion de imagenes calle/aereas; validar con medicion en terreno. Excepcion: aceras existentes que no permiten cumplir pueden bajar a 0,90 m (ver EP-14). |
| EP-02 | Altura libre de la ruta accesible | >= 2.1 m | OGUC 2.2.8 num. 1 (tabla) | espacio_publico_nuevo_o_remodelado | visual | obstaculos en altura (ramas, toldos, letreros) | **parcial** | deteccion en imagenes a nivel de calle; reporte ciudadano; inspeccion |
| EP-03 | Ruta accesible en circulaciones interiores de plazas, parques y areas verdes publicas | >= 2.0 m | OGUC 2.2.8 num. 1 (tabla) | espacio_publico_nuevo_o_remodelado | fisica_movilidad, visual, personas_mayores, coches_ninos | geometria de senderos (OSM highway=footway/path con width), poligono del parque | **parcial** | OSM width + surface; ortofoto; inspeccion. Antes de 2023-05-15 el minimo era 1,5 m (DS 50/2015). |
| EP-04 | Desnivel lateral mayor a 0,30 m junto a ruta accesible exige baranda y borde resistente | 0.3 m | OGUC 2.2.8 num. 1, incisos posteriores a la tabla | espacio_publico_nuevo_o_remodelado | visual, fisica_movilidad | modelo de elevacion fino o levantamiento; presencia de barandas | **no** | inspeccion profesional; excepciones en bordes costeros/parques con superficie blanda |
| EP-05 | Rebaje de vereda con rampa en todo paso peatonal y en cruces no demarcados | True | OGUC 2.2.8 num. 2 (encabezado) | espacio_publico_nuevo_o_remodelado | fisica_movilidad, personas_mayores, coches_ninos | nodos de cruce y bordes con kerb | **si** | OSM highway=crossing + kerb=lowered/flush/raised en los nodos de solera; deteccion de rebajes en imagenes. kerb ausente = desconocido, no incumplimiento. |
| EP-06 | Pendiente maxima del rebaje de vereda | <= 12% si L <= 1,5 m; si L > 1,5 m: i% <= 12,8 - 0,5333*L (formula de 4.1.7 num. 2) | OGUC 2.2.8 num. 2 lit. a) | espacio_publico_nuevo_o_remodelado | fisica_movilidad, personas_mayores | largo y desnivel del rebaje | **parcial** | medicion con app/inclinometro o LiDAR movil; no inferible con precision desde OSM |
| EP-07 | Ancho libre del rebaje | >= ancho de la vereda que enfrenta, minimo 1,20 m (cruces con lineas demarcadoras >= 6 m: puede reducirse hasta 30% respecto del ancho demarcado; calles peatonales sin nivelar: ancho de lineas demarcadoras o minimo 4 m) | OGUC 2.2.8 num. 2 lit. b) | espacio_publico_nuevo_o_remodelado | fisica_movilidad, coches_ninos | ancho de rebaje y de vereda | **parcial** | medicion en imagen calibrada o terreno |
| EP-08 | Encuentro rampa-calzada sin desnivel | <= 0 cm (hasta 1 cm en casos fundados por aguas lluvia, canto romo) | OGUC 2.2.8 num. 2 lit. e) | espacio_publico_nuevo_o_remodelado | fisica_movilidad | altura de resalte | **parcial** | OSM kerb=flush (0) / kerb:height; medicion en terreno |
| EP-09 | Pavimento podotactil de alerta antecediendo el rebaje, en todo su ancho | [0.4, 0.6] | OGUC 2.2.8 num. 2 lit. e) parrafo final | espacio_publico_nuevo_o_remodelado | visual | presencia de pavimento de alerta en rebaje | **si** | OSM tactile_paving=yes en nodo kerb/crossing; deteccion visual de baldosa de botones. Rango 0,4-0,6 m solo verificable en terreno. |
| EP-10 | Medianas atravesadas por pasos peatonales | ancho > 6 m: rebajes con rampa; ancho <= 6 m: rebajar a nivel de calzada (ancho de lineas demarcadoras; sin lineas max 2 m); mediana con detencion de peatones >= 1,20 m | OGUC 2.2.8 num. 2 lit. f), g), j) | espacio_publico_nuevo_o_remodelado | fisica_movilidad, personas_mayores, visual | ancho de mediana/bandejon, cruce | **parcial** | OSM traffic_island / crossing:island + ancho por geometria |
| EP-11 | Pendiente de rampas en transiciones longitudinales de vereda y en veredas angostas (< 1,2 m) rebajadas a nivel de calzada | <= 10 % | OGUC 2.2.8 num. 3 y num. 4 | espacio_publico_nuevo_o_remodelado | fisica_movilidad, personas_mayores | perfil longitudinal | **parcial** | DEM de alta resolucion como tamizaje (incline en OSM); confirmacion en terreno. Num. 4 admite exceder 10% con autorizacion DOM. |
| EP-12 | Huella podotactil obligatoria en veredas anchas y circulaciones interiores amplias | {"vereda_m": 6, "circulacion_interior_m": 4, "guia_ancho_m": 0.4, "alerta_ancho_m": [0.4, 0.8], "sobrerrelieve_embebido_mm_max": 5, "sobrerrelieve_sobrepuesto_mm_max": 6, "eje_desde_linea_oficial_m_min": 1.0, "eje_desde_solera_m_min": 3.0} | OGUC 2.2.8 num. 5 y 6 | espacio_publico_nuevo_o_remodelado | visual | ancho de vereda; presencia de huella | **parcial** | aplicabilidad automatica por ancho; presencia via OSM tactile_paving en footways o vision computacional. Puede prescindirse si fachadas/solerillas guian (debe constar en memoria). Antes de 2023: umbral 3 m. |
| EP-13 | Rejillas, tapas y juntas en veredas | <= 1.5 cm | OGUC 2.2.8 num. 8 | espacio_publico_nuevo_o_remodelado | fisica_movilidad, visual | elementos en pavimento y su orientacion | **no** | inspeccion; ademas deben estar a nivel, barras perpendiculares al flujo y fuera de la ruta accesible, rampa y huella |
| EP-14 | Excepcion de ancho en repavimentacion/remodelacion de aceras existentes con obstaculos no removibles | >= 0,90 m; si la acera existente es < 0,90 m no es exigible el ancho minimo | OGUC 2.2.8 incisos finales | espacio_publico_existente_remodelado | fisica_movilidad | ancho de acera existente, obstaculos | **parcial** | modificador de EP-01; mostrar como 'tramo bajo minimo excepcional' si < 0,90 m |
| EP-15 | Repavimentacion o reposicion de veredas/calzadas debe incluir rebajes con rampas | True | OGUC 2.2.8 inciso antepenultimo; dictamenes CGR E10529N25 y D418N26 (SERVIU debe verificarlo) | espacio_publico_existente_remodelado | fisica_movilidad, personas_mayores, coches_ninos | proyectos de pavimentacion (SERVIU, municipios, Mercado Publico, BIP) georreferenciados + estado de cruces | **parcial** | cruce entre inversion ejecutada y cruces sin rebaje registrados: alerta de 'inversion sin accesibilidad' |
| EP-16 | Bancos accesibles | {"altura_asiento_m_min": 0.45, "respaldo_angulo_max_grados": 105, "apoyabrazos": true, "espacio_lateral_m": [0.9, 1.2]} | OGUC 2.2.8 num. 9 lit. a) | espacio_publico_nuevo_o_remodelado | personas_mayores, fisica_movilidad | inventario de mobiliario | **parcial** | OSM amenity=bench (backrest=yes, armrest=yes); medidas solo en terreno |
| EP-17 | Paraderos de transporte publico conectados a ruta accesible, rampa <= 10% y pavimento de alerta en todo el borde con calzada | {"pendiente_rampa_max_pct": 10, "alerta_en_borde": true, "conectado_ruta_accesible": true} | OGUC 2.2.8 num. 9 lit. c) | espacio_publico_nuevo_o_remodelado | fisica_movilidad, visual | paraderos georreferenciados con atributos | **parcial** | GTFS/Red Movilidad wheelchair_boarding; OSM highway=bus_stop + tactile_paving + kerb; imagenes |
| EP-18 | Postes, senales y bolardos fuera de la ruta accesible, alineados a la solera, con contraste; bolardos de altura minima | >= 1.0 m | OGUC 2.2.8 num. 9 lit. e) y f) | espacio_publico_nuevo_o_remodelado | visual, fisica_movilidad | posicion de elementos verticales respecto a ruta | **parcial** | deteccion de obstaculos en imagenes de calle; OSM barrier=bollard |
| EP-19 | Semaforos con senales auditivas y luminosas en vias de mayor flujo peatonal (obligacion municipal) | {"altura_dispositivo_max_m": 1.0, "braille_y_flecha": true, "vibracion": true, "volumen_autorregulable_y_voz": true, "senal_luminosa": true} | OGUC 2.2.8 num. 9 lit. g) | espacio_publico_nuevo_o_remodelado | visual, auditiva, sordoceguera | inventario de semaforos (UOCT/municipio) y flujo peatonal | **parcial** | OSM highway=traffic_signals + traffic_signals:sound / :vibration / button_operated; la norma no define numericamente 'mayor flujo peatonal' -> priorizar con modelo de demanda |
| EP-20 | Servicios higienicos publicos accesibles en parques/plazas urbanos de 2 ha o mas, a distancia maxima de estacionamientos PcD, paraderos y juegos | {"umbral_ha": 2, "dist_max_desde_estac_pcd_m": 50, "dist_max_desde_paradero_m": 50, "dist_max_desde_juegos_m": 100, "factor_distancias_si_superficie_ge_5ha": 2, "mudador_universal": true} | OGUC + DS 30/2023 MINVU art. transitorio 2.2.8 num. 10 | espacio_publico_nuevo_o_remodelado | fisica_movilidad, personas_mayores, cuidadores, coches_ninos | poligonos de areas verdes, banos, paraderos, juegos, estacionamientos | **si** | calculo GIS de superficie y distancias (OSM leisure=park, amenity=toilets + wheelchair, leisure=playground, highway=bus_stop); aplica a nuevos o remodelados, en existentes es solo brecha referencial |
| EP-21 | Estacionamientos para personas con discapacidad en proyectos de espacio publico | >= {"porcentaje": 1, "minimo": 2, "largo_m": 5.0, "ancho_m": 2.5, "franja_segura_m": 1.1, "pendiente_max_pct": 2} | OGUC 2.2.8 num. 11 | espacio_publico_nuevo_o_remodelado | fisica_movilidad | conteo de estacionamientos y de los reservados | **parcial** | OSM amenity=parking (capacity, capacity:disabled) / parking_space=disabled; conteo en ortofoto |
| EP-22 | Juegos infantiles no mecanizados con diseno universal y conectados por ruta accesible | True | Ley 20.422 + OGUC Ley 20.422 art. 28 inc. 2 (Ley 21.089); OGUC 2.2.8 num. 12 | espacio_publico_nuevo_o_remodelado | todas, ninos, cuidadores | inventario de plazas de juego con atributos | **parcial** | OSM leisure=playground + wheelchair / playground:*; verificacion en terreno; juntas de vecinos pueden solicitar adecuacion |
| ED-01 | Determinacion de aplicabilidad del art. 4.1.7: edificio de uso publico, que presta servicio a la comunidad (= atencion de publico) o edificacion colectiva | equipamiento con carga de ocupacion total > 100 personas (OGUC 1.1.2) O atencion de publico sin importar carga (Ley 20.422 art. 28; DDU 351; CGR 81.995/2011) O edificacion colectiva | Ley 20.422 / OGUC / Circular DDU 351 Ley 20.422 art. 28 inc. 1; OGUC 1.1.2 y 4.1.7; tabla de carga de ocupacion OGUC 4.2.4 | edificio_nuevo | todas | destino del inmueble y superficie (SII), atencion de publico (catastros sectoriales) | **parcial** | carga = superficie / m2_por_persona (tabla 4.2.4, p.ej. oficinas 10, salas de venta 3, salas de clase 1,5); si destino es salud, educacion, servicios publicos, comercio con atencion -> aplica |
| ED-02 | Regimen aplicable segun fecha del permiso/recepcion | permiso solicitado desde 2016-03-04 -> regimen permanente DS 50 (4.1.7 vigente); existente con recepcion antes de 2016-03-04 -> adecuar a 4.1.7 con plazo vencido 2019-03-04; anterior a 1994-01-14 -> art. 21 Ley 19.284 y art. transitorio OGUC (exigible al pe... | Ley 20.422 art. 28 inc. 3 y art. 1 transitorio; DS 50 disp. transitoria; OGUC art. transitorio; DDU 351 ver valor | edificio_nuevo / edificio_existente | todas | ano de construccion (SII), fecha de permiso y recepcion (DOM) | **parcial** | SII da ano de construccion; fechas de permiso/recepcion requieren datos DOM (no centralizados) |
| ED-03 | Ruta accesible desde el espacio publico a todos los accesos, recintos de atencion de publico, vias de evacuacion, banos, estacionamientos PcD y ascensores | {"ancho_interior_m_min": 1.1, "altura_m_min": 2.1, "pasillos_a_atencion_publico_m_min": 1.5, "desnivel_juntas_cm_max": 0.5, "alfombra_espesor_cm_max": 0.13} | OGUC 4.1.7 num. 1 | edificio_nuevo / edificio_existente_adecuacion | fisica_movilidad, visual, personas_mayores | plano o levantamiento interior | **no** | inspeccion profesional; proxy: OSM entrance=* wheelchair=yes/limited/no y entrance:width |
| ED-04 | Pendiente maxima de rampas en edificios | i% <= 12,8 - 0,5333*L (L en m; 12% en 1,5 m; 8% en 9 m); L > 9 m: tramos con descansos >= 1,5 m; pendiente < 5% = plano inclinado exento | OGUC 4.1.7 num. 2 | edificio_nuevo / edificio_existente_adecuacion | fisica_movilidad, personas_mayores | largo y desnivel de la rampa | **parcial** | funcion deterministica a partir de medicion (app con inclinometro/LiDAR, foto con referencia); sin medicion = desconocido |
| ED-05 | Elementos de rampa: planos horizontales, ancho, pasamanos y bordes | {"plano_horizontal_inicio_fin_m_min": 1.5, "ancho_rampa_fuera_via_evacuacion_m_min": 0.9, "giro_en_descanso_diametro_m": 1.5, "pasamanos_si_L_mayor_m": 1.5, "pasamanos_alturas_m": [0.95, 0.7], "prolongacion_pasamanos_m": 0.2, "borde_si_L_hasta_1_5_m_min": 0... | OGUC 4.1.7 num. 2 | edificio_nuevo / edificio_existente_adecuacion | fisica_movilidad, visual, personas_mayores | levantamiento de la rampa | **no** | checklist de inspeccion asistido por app |
| ED-06 | Senalizacion tactil/cromatica frente a escaleras y proteccion bajo escaleras | >= {"franja_m_min": 0.6, "proteccion_bajo_escalera_altura_m_min": 0.95, "altura_libre_bajo_escalera_m": 2.1} | OGUC 4.1.7 num. 1 (incisos finales) | edificio_nuevo / edificio_existente_adecuacion | visual | inspeccion interior | **no** | inspeccion |
| ED-07 | Ascensores en la ruta accesible: area frente, botonera, pasamanos, senal audible, sensor de puertas, nivelacion | {"area_frente_m_min": [1.5, 1.5], "botones_altura_m": [0.9, 1.2], "botones_dist_vertice_m_min": 0.4, "boton_diametro_cm_min": 2, "braille_y_relieve": true, "pasamano_diametro_cm": [3.5, 5.0], "pasamano_altura_m": 0.9, "senal_audible_piso": true, "sensor_rea... | OGUC 4.1.7 num. 3 | edificio_nuevo / edificio_existente_adecuacion | fisica_movilidad, visual, auditiva | inspeccion del ascensor | **no** | inspeccion; OSM highway=elevator + wheelchair como proxy de existencia |
| ED-08 | Dimensiones minimas de cabina de ascensores requeridos | >= {"profundidad_m": 1.4, "ancho_m": 1.1, "altura_m": 2.2, "puerta_m": 0.9, "ascensor_especial_existentes_m": [1.0, 1.25], "puerta_especial_m": 0.8} | OGUC 4.1.11 num. 1 lit. c); 4.1.7 num. 3 y num. 9 | edificio_nuevo / edificio_existente_adecuacion | fisica_movilidad | ficha tecnica del ascensor | **no** | inspeccion o registro de certificacion de ascensores (no verificado si existe registro publico) |
| ED-09 | Dotacion obligatoria de ascensores segun altura | vivienda >= 6 pisos (incluye subterraneos de estacionamientos/bodegas comunes); otros usos >= 5 pisos; asistencia hospitalaria y ELEAM >= 2 pisos (hasta 2 pisos pueden usar rampas) | OGUC 4.1.11 num. 1 lit. a) | edificio_nuevo | fisica_movilidad, personas_mayores | numero de pisos y destino | **si** | SII (pisos/destino) u OSM building:levels; regla deterministica de aplicabilidad (no de cumplimiento) |
| ED-10 | Plataformas elevadoras y salvaescaleras: solo en existentes y con limites | {"solo_edificios_existentes": true, "vertical_desnivel_m_max": 1.5, "inclinada_desnivel_max": "1 piso", "velocidad_m_s_max": 0.15, "salvaescaleras_solo_vivienda": true} | OGUC + CGR 036415N16 y 081283N16 4.1.7 num. 3 (incisos finales) | edificio_existente_adecuacion | fisica_movilidad | tipo de dispositivo | **no** | inspeccion. CGR: sillines salvaescaleras que requieren ayuda de terceros no cumplen el principio de autonomia |
| ED-11 | Puertas de acceso y de recintos con atencion de publico | {"ancho_libre_m": 0.9, "manilla_palanca_altura_m": 0.95, "espacio_entre_doble_puerta_m_min": 1.2, "giratoria_requiere_puerta_abatible": true, "fondo_de_saco_giro_m": 1.5} | OGUC 4.1.7 num. 4 | edificio_nuevo / edificio_existente_adecuacion | fisica_movilidad, personas_mayores, coches_ninos | ancho de puerta, tipo de manilla | **parcial** | OSM entrance + door:width / wheelchair; reporte ciudadano con foto; inspeccion |
| ED-12 | Mesones de atencion y torniquetes | {"tramo_ancho_m": 1.2, "altura_m_max": 0.8, "espacio_libre_bajo_m": [0.7, 0.6], "giro_aproximacion_m": 1.5, "paso_alternativo_torniquete_m_min": 0.9} | OGUC 4.1.7 num. 5 | edificio_nuevo / edificio_existente_adecuacion | fisica_movilidad, personas_baja_talla | inspeccion | **no** | inspeccion |
| ED-13 | Servicio higienico accesible (al menos uno si el edificio tiene banos) | {"giro_diametro_m": 1.5, "vano_puerta_m_min": 0.9, "ancho_libre_puerta_m_min": 0.8, "lavamanos_altura_m": 0.8, "lavamanos_libre_bajo_m": 0.7, "griferia_dist_borde_m_max": 0.45, "inodoro_asiento_m": [0.46, 0.48], "transferencia_lateral_m": [0.8, 1.2], "eje_i... | OGUC 4.1.7 num. 6 | edificio_nuevo / edificio_existente_adecuacion | fisica_movilidad, personas_mayores, cuidadores | inspeccion del bano | **no** | inspeccion; proxy: OSM toilets:wheelchair=yes (declarado, no verificado) |
| ED-14 | Bano accesible independiente en el mismo piso si hay recinto con carga de ocupacion > 50 personas | 50 personas | OGUC 4.1.7 num. 7 | edificio_nuevo / edificio_existente_adecuacion | fisica_movilidad | programa arquitectonico | **no** | inspeccion/plano |
| ED-15 | Cuota de estacionamientos para personas con discapacidad en edificios | {"1-20": 1, "21-50": 2, "51-200": 3, "201-400": 4, "401-500": 5, ">500": "1% del total, redondeo al entero superior", "ancho_m": 2.5, "franja_segura_m": 1.1, "pendiente_max_pct": 2, "edificios_colectivos_visitas_min": 1, "excepcion": "viviendas unifamiliares"} | OGUC 2.4.2 (inciso sobre personas con discapacidad y tabla) | edificio_nuevo | fisica_movilidad | dotacion total de estacionamientos y reservados | **si** | funcion deterministica sobre capacity y capacity:disabled (OSM) o datos del permiso; verificacion de medidas en terreno |
| ED-16 | Espacios para usuarios de silla de ruedas en salas de espectaculos, auditorios, graderias | {"1-50": 1, "51-100": 2, "101-150": 3, "151-300": 4, "301-500": 5, "501-5000": "5 + 1 por cada 300 o fraccion", ">5000": "19 + 1 por cada 500 o fraccion", "dimension_m": [1.2, 0.9], "nota": "el texto oficial dice 'Desde 1 hasta 501' en el primer tramo (erra... | OGUC 4.7.3 inc. 3; 4.8.1 (graderias deportivas) | edificio_nuevo | fisica_movilidad | aforo/asientos | **parcial** | aplicabilidad deterministica por aforo; cumplimiento requiere inspeccion |
| ED-17 | Estacionamientos PcD en recintos deportivos con espectadores | >= 50% de los espacios para espectadores en silla de ruedas, minimo 2 | OGUC 4.8.3 inc. 1 | edificio_nuevo | fisica_movilidad | espacios silla de ruedas y estacionamientos | **parcial** | derivada de ED-16 |
| ED-18 | Establecimientos de salud: bano accesible en cada piso con banos y uno por cada 50 pacientes hospedados | {"por_piso_con_banos": 1, "pacientes_por_bano_pcd": 50} | OGUC 4.4.1 incisos 2 a 4 | edificio_nuevo / edificio_existente_adecuacion | fisica_movilidad | pisos, camas | **parcial** | aplicabilidad con datos DEIS/MINSAL (camas) - verificar con agente 04 |
| ED-19 | Hoteles: habitacion accesible con bano si > 25 habitaciones o > 50 camas | {"habitaciones": 25, "camas": 50, "boton_emergencia_altura_m_max": 0.4} | OGUC 4.9.14 | edificio_nuevo | fisica_movilidad | capacidad del hotel (SERNATUR) | **parcial** | aplicabilidad automatica; cumplimiento por inspeccion o declaracion |
| ED-20 | Condominios tipo A y B: al menos una ruta accesible desde el espacio publico a unidades, estacionamientos PcD y bienes comunes | >= {"ancho_m": 1.2, "alto_m": 2.1} | OGUC 2.6.17 inc. 5 | edificio_nuevo | fisica_movilidad | plano del condominio | **no** | inspeccion/plano |
| EX-01 | Edificios anteriores a 1994-01-14 y colectivas de vivienda con permiso 1994-2010: exigencias minimas al solicitar alteracion o ampliacion | {"puerta_acceso_m_min": 0.9, "no_giratoria": true, "rampa_formula": "i% = 13,14 - 0,57*L (12% hasta 2 m; 8% en 9 m)", "rampa_ancho_m_min": 0.9, "pasamano_si_L_mayor_m": 2, "pasillos_atencion_publico_m_min": 1.4, "frente_ascensor_m_min": 1.4, "botones_ascens... | OGUC art. transitorio (DS 50 art. segundo) + Ley 20.422 art. 28 inc. 3 + Ley 19.284 art. 21 OGUC, articulo transitorio sobre accesibilidad | edificio_existente_pre1994 / colectiva_vivienda_1994_2010 | fisica_movilidad, visual | ano de construccion, solicitud de alteracion/ampliacion | **parcial** | seleccion de regimen por ano (SII); evaluacion por inspeccion. DOM puede autorizar excepciones en inmuebles patrimoniales |
| EX-02 | Plazo de adecuacion de edificios existentes de uso publico o que prestan servicio a la comunidad | 2019-03-04 (3 anos desde DO del DS 50, 2016-03-04); permisos de obras debian pedirse a mas tardar 2018-09-04 (180 dias antes). No se encontro ley ni decreto que lo prorrogue al 2026-12-05 | Ley 20.422 art. 1 transitorio inc. 3; DS 50/2015 disposicion transitoria; Circular DDU 351 ver norma | edificio_existente_uso_publico | todas | ninguno adicional: es una regla temporal | **si** | todo edificio existente de uso publico/atencion de publico sin accesibilidad esta hoy fuera de plazo; la jurisprudencia (CA Coyhaique rol 29-2020) lo aplica |
| EX-03 | Accesibilidad de transporte publico y bienes nacionales de uso publico administrados por el Estado/municipios (vias, pasarelas, parques, plazas) | 2018-02-10 (8 anos desde DO de la Ley 20.422, 2010-02-10) | Ley 20.422 art. 1 transitorio inc. 4 | espacio_publico_existente / transporte | todas | ninguno adicional | **si** | regla temporal; combinar con EP-01..EP-21 para medir brecha en BNUP existentes |
| VI-01 | Viviendas MINVU para personas usuarias de silla de ruedas: puertas, pasillos, bano, cocina, mecanismos | {"giro_recintos_m": 1.5, "puertas_m_min": 0.8, "pasillos_m_min": 0.9, "pasillo_con_giro_m_min": 1.05, "antepecho_m_max": 0.6, "ducha_m_min": [0.9, 1.2], "desnivel_desague_cm_max": 0.5, "asiento_ducha_altura_m": 0.46, "cubierta_cocina_m_max": 0.8, "interrupt... | OGUC 6.4.2 | vivienda_minvu_pcd | fisica_movilidad | proyecto de vivienda | **no** | inspeccion; util para cruzar con subsidios (agente 07) |
| TR-01 | Asientos preferentes en transporte publico de pasajeros | >= 10% de los asientos (ferrocarril/Metro/suburbanos: pueden limitarse a 4 por carro); senalizados con SIA de al menos 15 cm por lado | DS 142/2010 MIDEPLAN (DO 2011-07-09; mod. DS 33/2013) arts. 4 y 5 | transporte | fisica_movilidad, personas_mayores | flota y configuracion de asientos | **no** | fiscalizacion MTT; no hay dato abierto verificado |
| TR-02 | Espacio reservado para silla de ruedas en buses urbanos nuevos > 9 m, Metro, trenes y naves | {"dimension_mm": [900, 1400], "bus_urbano_nuevo_mayor_9m": "rampa o elevador + 1 espacio, segun calendario MTT", "metro": "al menos 1 carro con espacio", "tren": "1 espacio por cada 100 m de tren o fraccion, max 4; rampa movil pendiente max 15%", "naves_50_... | DS 142/2010 MIDEPLAN arts. 9, 11, 16, 19, 20, 23 | transporte | fisica_movilidad, visual, auditiva | GTFS (wheelchair_accessible por viaje), registro de flota | **parcial** | GTFS trips.wheelchair_accessible y stops.wheelchair_boarding (Red Movilidad en Santiago); calendario MTT no verificado |
| DG-01 | Sitios y sistemas web de organos de la Administracion del Estado deben aplicar estandares de accesibilidad (W3C) | aplicar directrices W3C (la norma no fija version WCAG ni nivel); excluye empresas publicas creadas por ley | DS 1/2015 SEGPRES arts. 1, 3, 5 y 7 | digital | visual, auditiva, cognitiva, fisica_movilidad | URL de sitios de servicios publicos | **si** | auditoria automatica (axe-core/Lighthouse) contra WCAG 2.1/2.2 AA como referencia tecnica, reportando que el umbral legal no esta cuantificado |
| SV-01 | Atencion preferente y oportuna a personas con discapacidad y cuidadores en instituciones publicas y privadas con atencion de publico | True | Ley 20.422 (mod. Ley 21.768) art. 8 quater | servicios | todas, cuidadores | reportes de usuarios | **no** | solo reporte ciudadano; infraccion de proveedor = discriminacion arbitraria Ley 19.496 art. 3 c) |
| SV-02 | Condiciones para comparecer con interprete de lengua de senas o guia interprete | True | Ley 20.422 arts. 8 bis, 26, 26 ter | servicios | auditiva, sordoceguera | oferta de interpretacion por servicio | **no** | catastro declarativo; no hay umbral cuantitativo |
| SA-01 | Multa por acto u omision arbitraria o ilegal contra derechos de la Ley 20.422 (incluye incumplimiento de accesibilidad) | {"utm_min": 10, "utm_max": 120, "reincidencia": "se duplica", "clausura": "posible si no adopta medidas ordenadas", "destino": "municipio, programas para PcD de la comuna"} | Ley 20.422 arts. 57, 58, 59 (procedimiento Ley 18.287 ante JPL) | sancion | todas | no aplica | **si** | parametro para estimar riesgo legal/costo de no hacer |
| SA-02 | Infraccion por estacionar en espacio exclusivo para personas con discapacidad sin derecho | {"calificacion": "grave", "utm_min": 1, "utm_max": 1.5} | Ley 18.290 de Transito (DFL 1/2007) mod. Ley 21.201 art. 200 N. 28 y art. 204 N. 2 | sancion | fisica_movilidad | no aplica | **si** | parametro informativo |
| SA-03 | Multa general por infraccion a la LGUC, OGUC o instrumentos de planificacion | 0,5% a 20% del presupuesto de la obra; sin presupuesto: 1 a 100 UTM; accion prescribe con la recepcion de la obra | LGUC (DFL 458) arts. 20 y 21 | sancion | todas | presupuesto de obra | **si** | parametro informativo; para accesibilidad la via especifica es Ley 20.422 art. 28 inc. 5 + Titulo VI |

### 4.6 Síntesis: qué se puede computar y qué requiere inspección

| Categoría | Ejemplos | Dato disponible hoy | Tratamiento recomendado |
|---|---|---|---|
| Aplicabilidad (¿se exige?) | ED-01, ED-02, ED-09, EP-12 (umbral de ancho), EP-20 (superficie ≥ 2 ha), ED-16/19 (aforo, habitaciones) | SII (destino, superficie, año, pisos), OSM, catastros sectoriales | Totalmente computable; da el universo de obligados |
| Presencia/ausencia en espacio público | EP-05 rebaje, EP-09 podotáctil, EP-17 paradero, EP-19 semáforo sonoro, EP-21 estacionamientos | OSM (kerb, tactile_paving, traffic_signals:sound, wheelchair), GTFS wheelchair_boarding, imágenes | Computable con cobertura variable; ausencia de etiqueta = "desconocido" |
| Magnitudes geométricas | EP-01 ancho de vereda, EP-06 pendiente de rebaje, ED-04 rampas | Muy escaso en datos abiertos | Estimación por imágenes o LiDAR con intervalo de confianza; medición ciudadana guiada |
| Interiores de edificios | ED-03, ED-05 a ED-08, ED-11 a ED-14 | Prácticamente nulo (planos DOM no abiertos) | Checklist de inspección profesional o autodeclaración marcada como "declarada" |
| Temporales y sanciones | EX-02, EX-03, SA-01 a SA-03 | Texto legal | Computable: "deuda normativa" y costo legal de no hacer |
| Servicios y comunicación | SV-01, SV-02, DG-01 | Web pública (DG-01) | DG-01 con auditoría automática; los demás solo con reporte ciudadano |

## 5. Pruebas de acceso realizadas

Detalle completo en `research/scratch/01/registro_pruebas.md`. Todas las pruebas son del 2026-12-05 (UTC−3).

| Comando o consulta | Resultado real |
|---|---|
| Croma `leychile_norm` norm_id=1088117 (DS 50) | found=true; versión única 2016-03-04; el art. segundo viene **truncado** en "10. En cada detención … edificació" |
| `curl https://www.bcn.cl/leychile/navegar?idNorma=1010903` sin User-Agent | HTTP 401, 0 bytes |
| `curl -A "Mozilla/5.0 …" https://www.bcn.cl/leychile/Consulta/obtxml?opt=7&idNorma=1010903` | HTTP 200, 142.928 bytes XML (versión 2026-02-16) |
| `https://nuevo.leychile.cl/servicios/Navegar/get_norma_json?idNorma=1010903` | HTTP 200, 151.526 bytes JSON |
| obtxml idNorma=13560 (LGUC) | HTTP 200, 496.075 bytes |
| obtxml idNorma=8201 (OGUC) | 1.er intento HTTP 401 ("Not Allowed", 1.536 bytes); reintento HTTP 200, 5.099.942 bytes, versión 2026-10-02. Tablas como JPEG en base64 |
| obtxml idNorma=1027577 (DS 142), dos intentos espaciados | HTTP 401 "Not Allowed" (límite de tasa). Alternativa get_norma_json: HTTP 200, 31.024 bytes |
| get_norma_json idNorma=1078308 (DS 1/2015) | HTTP 200, 25.198 bytes |
| get_norma_json idNorma=1007469 (Ley de Tránsito) | 1.er intento: curl 000 (timeout); 2.º con `--max-time 120`: HTTP 200, 645.091 bytes en 13,5 s |
| Croma `leychile_norms_search` "Ordenanza General de Urbanismo y Construcciones" | 43 resultados; encontró el DS 30/2023 (1192183) |
| Croma `leychile_norms_search` "discapacidad" | 67 resultados |
| Croma `leychile_norms_search` "20.422" entre 2024-12-01 y 2025-02-28 | 0 resultados (no indexa menciones en el texto); se resolvió con `leychile_articles_search` en la Ley 21.718 → art. 11 |
| Croma `contraloria_cl_dictamenes_search` "ley 20.422 accesibilidad edificios existentes plazo" | 4 resultados |
| Croma `contraloria_cl_dictamenes_search` "ley 20.422", criterion=generates, desde 2016 | 39 resultados |
| Croma `contraloria_cl_dictamen` E10529N25, D418N26, 036415N16, 081283N16, 025015N18 | Textos completos obtenidos |
| Croma `pjud_supreme_court_rulings_search` "accesibilidad universal ley 20.422 rampa" | 1 resultado (rol 2847-2017) |
| Croma `pjud_appeals_court_rulings_search` "ley 20.422 artículo 57 policía local accesibilidad" | 12 resultados; leídos dos fallos |
| Croma `extract_markdown` de la página DDU MINVU y del export de proyectos BCN | OK |
| `curl -I` DDU-351.pdf (MINVU) | HTTP 200, application/pdf, 1.659.297 bytes |
| `curl` PRC Maipú PDF y Ordenanza 46 San Bernardo PDF | HTTP 200 (574.695 y 7.640.142 bytes). **No pude extraer el texto localmente**: no están instalados `pdftotext` ni `pypdf` |
| Conteo de términos en la OGUC vigente (tras corregir mi parser, que al principio cortaba el texto en la primera imagen embebida) | "lengua de señas" 0, "cognitiv" 0, "bucle" 0, "braille" 2, "auditiv" 3, "podotáctil" 20, "discapacidad visual" 4, 29 imágenes o tablas embebidas |

## 6. Ejemplos reales

**Dictámenes de Contraloría**

- **E10529N25 (2025-01-21), SERVIU Los Lagos.**
  - "El cumplimiento de las normas de accesibilidad universal no ha sido establecido como un requisito para el otorgamiento de un permiso de edificación ni para la recepción definitiva".
  - Ante un incumplimiento, la DOM "debe denunciar … ante el juzgado de policía local".
  - El SERVIU debe exigir los rebajes en los proyectos de repavimentación (2.2.8).
- **D418N26 (2026-09-17)** ratifica y complementa el anterior:
  - La DOM "se encuentra facultada para fiscalizar … desde el inicio de las obras, debiendo denunciar el incumplimiento … incluso respecto de aquellas ya ejecutadas".
  - El SERVIU debe verificar el 2.2.8 en las pavimentaciones exigidas por un IMIV.
- **036415N16 (2016-05-17), centro deportivo municipal.** El sillín salvaescaleras que requiere ayuda de terceros no cumple los arts. 1, 3 y 28 de la Ley 20.422. El municipio debía adecuar el edificio dentro del plazo transitorio. Los pisos sin atención de público no forman parte de la ruta accesible exigible.
- **081283N16 (2016-11-08), edificio de vivienda colectiva.** Un acceso por escaleras con salvaescaleras portátiles no cumple. La CGR ordena adecuar e informar en 30 días.
- **025015N18 (2018-10-05), SERVIU Arica.** La falta de una norma oficial de antideslizamiento no justifica instalar baldosas no antideslizantes en la ruta accesible. Se aplica "la técnica y el arte de la construcción" (OGUC 5.5.1).

**Jurisprudencia** (por rol, sin nombres de personas naturales)

- **CA Copiapó, rol Policía Local-55-2023 (2023-12-26), apelación de sentencia del JPL de Vallenar.**
  - Primera instancia: multa de 15 UTM a la municipalidad por infracción del art. 28 de la Ley 20.422 en relación con el 2.2.8 de la OGUC (reposición de escalinatas sin solución accesible) y $1.500.000 de daño moral.
  - La Corte complementó: ordenó a la municipalidad **ejecutar las obras necesarias** (rampas, pasamanos, etc.) y presentar en 10 días una carta Gantt con informes de avance cada 30 días.
  - El fallo cita un oficio previo de la CGR (2021) que exigía una resolución DOM con soluciones alternativas por topografía.
- **CA Coyhaique, rol 29-2020 (2021-01-06), apelación del JPL de Coyhaique contra un hospital regional.** Revoca la sentencia absolutoria. Razona que los derechos de la Ley 20.422 son exigibles aunque falten reglamentos, que el plazo de 3 años venció el 04-03-2019 y que los baños donde no se puede maniobrar en silla de ruedas sin ayuda constituyen discriminación. Aplica el principio pro persona y la CDPD. No leí la parte resolutiva completa: el monto de la multa no está verificado.
- Otros fallos encontrados; de ellos **solo leí los metadatos o un extracto**:
  - CA Santiago 2062-2018 (JPL Maipú, reparación de un pasamano para una persona con discapacidad visual; confirmada).
  - CA Santiago 1468-2022 (protección acogida por falta de interpretación en lengua de señas en televisión).
  - CS 2847-2017 (acción de no discriminación de la Ley 20.609 por una pasarela sin acceso en La Serena; casación acogida).

**Disposiciones comunales**

- **Maipú, Ordenanza Local del PRC, art. 18.** Su tabla de estacionamientos para PcD es más exigente que la OGUC: hasta 50: 2; 51-100: 3; 101-200: 4; más de 200: 8 o el 1%, "aplicándose la norma más exigente". También exige accesos a parques de ≥ 1,2 m y que 1 de cada 5 teléfonos esté a ≤ 1,1 m. Ojo: el mismo artículo menciona rampas de 8% máximo y juntas de 2 cm, valores heredados de normas anteriores. Fuente: PDF oficial con HTTP 200 verificado; el texto proviene del extracto de la búsqueda Croma, no lo leí completo.
- **La Reina, PRC, art. 19** (transcripción no oficial, C). Exige 1 estacionamiento por cada 100, de 3,30 × 5 m. Es un ejemplo de **ordenanza desactualizada** respecto de la OGUC vigente (2,5 m más franja de 1,10 m y tabla 2.4.2). Prevalece la OGUC.
- **Maipú, Ordenanza 3046/2023** (igualdad de oportunidades de PcD) y **San Bernardo, Ordenanza N.º 46/2024** (protección y promoción de derechos de PcD). Son ordenanzas declarativas: capacitación, atención preferente, "considerar la variable discapacidad". No contienen estándares técnicos nuevos según los extractos leídos.

**Instrumentos regionales**

- Atacama: Política Regional de Discapacidad y Accesibilidad Universal, en construcción (presentación de resultados del proceso participativo, junio de 2026).
- O'Higgins: línea del FNDR 8% para inclusión de PcD, con bases aprobadas por el CORE en 2023.

## 7. Cobertura geográfica

- **Nacional (16 regiones, todas las comunas):**
  - Ley 20.422, LGUC, OGUC, DS 142, DS 1/2015 y Ley de Tránsito tienen alcance nacional y uniforme. **No existen estándares regionales distintos de accesibilidad.**
  - Matices territoriales que sí contempla la norma:
    - El art. 28 se aplica a las obras en el espacio público "al interior de los límites urbanos".
    - Los baños de parques (2.2.8 n.º 10) se exigen dentro de los límites urbanos.
    - El DS 142 y el art. 30 de la Ley 20.422 exigen considerar la "diversidad territorial" en el calendario de buses accesibles.
- **Regional:** los GORE no dictan estándares técnicos. Influyen con políticas regionales (Atacama, en construcción), financiamiento FNDR (O'Higgins 8%) y planes reguladores intercomunales o metropolitanos, que rigen sobre todo usos de suelo y vialidad estructurante. No encontré ningún plan regulador intercomunal con exigencias de accesibilidad propias (no investigado a fondo).
- **Comunal:** las diferencias efectivas entre comunas vienen de:
  - ordenanzas locales de PRC con exigencias adicionales (Maipú) o desactualizadas (La Reina);
  - excepciones por topografía autorizadas por la DOM (relevantes en ciudades de cerros: Valparaíso, Vallenar);
  - excepciones patrimoniales;
  - la capacidad de fiscalización de cada DOM y la actividad de cada JPL;
  - la decisión municipal sobre qué vías son de "mayor flujo peatonal" para instalar semáforos sonoros.
- **Implicancia para AccessChile:** un único motor de reglas nacional, con una **capa de excepciones y complementos comunales** (ordenanzas locales, resoluciones DOM de excepción) y una capa de **contexto institucional** (denuncias en JPL, inversión). No debe tratar las regiones como regímenes legales distintos.

## 8. Limitaciones

- **BCN** aplica límites de tasa: devolvió 401 "Not Allowed" en el endpoint XML después de varias descargas. El endpoint JSON `get_norma_json` sirvió como alternativa. Una ingesta automatizada debe ser lenta y cachear.
- **Croma** tiene una copia parcial de Ley Chile:
  - No contiene la Ley 20.422, la OGUC, la LGUC, el DS 142, el DS 1/2015 ni la Ley de Tránsito.
  - El DS 50 está como texto histórico, con el art. segundo truncado.
  - `leychile_articles_search` devuelve el 2.2.8 del DS 50, **ya reemplazado**: hay que usarlo con cuidado.
- **Tablas como imágenes** en el XML de BCN (29 en la OGUC; por ejemplo, la tabla de la ruta accesible del 2.2.8). Requieren OCR o lectura visual. Las leí visualmente en `arts/art_2.2.8_img1.jpeg`.
- **Normas técnicas no verificadas:** NCh 3180, NCh 440/1-2, UNE EN 81-40/41 (son de pago o no las consulté); Manual de Señalización de Tránsito (DS 78/2012); calendario MTT de buses accesibles; circulares DDU 395 y 402.
- **No encontré una circular DDU sobre el DS 30/2023** en el índice MINVU de accesibilidad (la última listada es la DDU 402). No verifiqué si existe en otra categoría.
- **Conceptos sin umbral numérico:** "vías de mayor flujo peatonal" (semáforos), "altos flujos" y "carga desproporcionada" (art. 8, ajustes necesarios). Requieren modelos o decisiones de política, no reglas.
- **Jurisprudencia:** los documentos de Cortes de Apelaciones figuran como "not_downloadable" en Croma, aunque traen el texto. Leí completos solo 2 fallos. No hay estadísticas de causas por comuna.
- **Ordenanzas municipales:** no existe un registro oficial unificado. Normatica y Urbium son transcripciones no oficiales (C). No pude extraer localmente el texto de los PDF.
- **Ley 19.284 art. 21 y su normativa complementaria (DS 201/1998 MINVU, según DDU 351):** no los leí.
- **Proyectos de ley:** solo tengo el listado BCN; no verifiqué su estado.
- El cumplimiento normativo **no se puede declarar con datos remotos**. La plataforma debe hablar de "indicio de incumplimiento" o "compatible con la norma según los datos disponibles".

## 9. Oportunidades de innovación

1. **"Norma como código", versionada por fecha de vigencia.** El motor de reglas elige el régimen según el año de construcción y la fecha de permiso (pre-1994, 1994-2016, desde 2016, espacio público desde 2023) y muestra la cita textual del artículo. Ningún competidor chileno parece hacerlo (validar con el agente 09).
2. **Expediente de evidencia para denuncia (art. 28 inc. final y art. 57).** Como la DOM no puede negar permisos por accesibilidad y el JPL es la vía efectiva, AccessChile puede generar un "paquete de evidencia" con fotos geolocalizadas, mediciones, regla, artículo, fecha y responsable institucional (municipio, SERVIU u operador). Debe ir presentado como información, no como asesoría legal. Es un impacto directo y visible para el jurado.
3. **Radar de inversión sin accesibilidad (EP-15).** Cruzar proyectos de pavimentación y espacio público (SERVIU, municipios, BIP, Mercado Público) con cruces sin rebaje o podotáctil, para detectar obras financiadas que incumplen la obligación de incluir rebajes. Conecta norma e inversión, que es el eje CChC.
4. **Indicador de "deuda normativa vencida".** Contar los edificios de atención de público y los BNUP que siguen sin adecuarse después de 2018 o 2019, ponderados por población con discapacidad (agente 02) y por la multa potencial (10 a 120 UTM por infracción).
5. **Clasificador de obligados (ED-01).** Estimar con SII (destino y superficie) y la tabla 4.2.4 qué inmuebles superan 100 personas de carga de ocupación o atienden público. Así se obtiene el universo de edificios sujetos al 4.1.7 por comuna.
6. **Reglas 100% computables a escala nacional que sirven de demostración:** baños en parques de 2 ha o más con distancias de 50 y 100 m (EP-20); cuota de estacionamientos (ED-15/EP-21); obligación de ascensor por número de pisos (ED-09); aplicabilidad de la huella podotáctil por ancho de vereda (EP-12).
7. **Capa "más allá de la norma".** Señalética cognitiva, bucles magnéticos, LSCh y espacios sensoriales (TEA). No están en la OGUC: mostrarlos como "buenas prácticas" con otra etiqueta. Eso visibiliza la brecha regulatoria y aporta a Creatividad.
8. **Observatorio regulatorio.** Seguir los 30+ proyectos de ley y los cambios en la OGUC (Croma `modified_by`) para actualizar las reglas. No creé monitores, como pide el briefing.

## 10. Recomendaciones para el MVP

1. **Partir por el espacio público**, que es la capa más automatizable y donde el municipio y el SERVIU son responsables identificables: EP-05 (rebaje en cruces), EP-09 (alerta podotáctil), EP-12 (aplicabilidad de la huella por ancho ≥ 6 m), EP-17 (paraderos), EP-19 (semáforos sonoros), EP-20 (baños en parques ≥ 2 ha), EP-21 (estacionamientos). Agregar ED-09 y ED-15 como reglas de aplicabilidad de edificios, y EX-02/EX-03 y SA-01 como contexto.
2. **Estados por regla:** presente / ausente / parcial / desconocido / no aplicable, más un **nivel de evidencia**: observado (imagen o terreno), declarado (OSM u operador), inferido (modelo) y verificado profesionalmente. Nunca mostrar "cumple" sin inspección; usar "indicio de incumplimiento" y "compatible con la norma".
3. **Guardar las reglas como datos** (el JSON del Anexo A) con `vigencia`, `articulo`, URL BCN y `estado_verificacion`. Así se actualizan sin tocar código cuando cambie la OGUC.
4. **Mostrar la cita legal** junto a cada hallazgo, con un enlace a BCN, para dar credibilidad ante el jurado y los municipios.
5. **Piloto en 1 o 2 comunas con datos ricos.** Por ejemplo, Santiago y Providencia, por la Red Movilidad y la cobertura OSM, a validar con los agentes 06 y 10. Comparar las reglas automatizables con una muestra de terreno para medir precisión.
6. **Flujo de "reporte ciudadano con evidencia"** orientado a los arts. 28 y 57 (JPL de su domicilio), con un aviso de que no es asesoría jurídica.
7. **No usar la copia del DS 50 de Croma** como fuente de umbrales de espacio público. La fuente debe ser la OGUC vigente de BCN.

## 11. Preguntas que todavía deben investigarse

1. ¿En qué estado está el boletín 12283-31 (plazo de accesibilidad de edificios) y los otros 30+ proyectos de modificación de la Ley 20.422? ¿Hay alguno con urgencia?
2. ¿Existe una circular DDU que instruya el DS 30/2023? ¿Qué dicen las DDU 395 y 402 sobre el 4.1.7 n.º 1 y las rampas de acceso?
3. ¿Qué dice la resolución del MTT con el calendario de buses accesibles (DS 142 art. 11)? ¿Qué porcentaje de la flota cumple por región?
4. ¿Qué exige exactamente el Manual de Señalización de Tránsito para estacionamientos de PcD y semáforos (capítulos y figuras)?
5. ¿Cuántas causas por la Ley 20.422 ingresan a los JPL por comuna y año? (PJUD no las publica agregadas; explorar la búsqueda de Croma por materia).
6. ¿Publican las DOM sus denuncias por accesibilidad? ¿Existe algún convenio de colaboración en fiscalización (art. 28 inc. 5) vigente con una ONG?
7. ¿Qué especificaciones regionales de los SERVIU (manuales de pavimentación, baldosa podotáctil) agregan requisitos locales?
8. Texto de la NCh 3180 y la NCh 440: ¿hay algún requisito medible relevante?
9. ¿Cómo están implementando las DOM la Ley 21.718? ¿Cayó la revisión de los planos de accesibilidad?
10. ¿Qué exige el art. 21 de la Ley 19.284 y el DS 201/1998 para los edificios anteriores a 1994?
11. ¿Existen ordenanzas comunales de accesibilidad con estándares técnicos propios (más allá de Maipú) en otras regiones? Hace falta un catastro sistemático.

## Notas para otros agentes

- **02 y 03 (demografía, tipos de discapacidad):** la norma técnica cubre casi solo la movilidad física y la visión. La discapacidad auditiva, cognitiva y psicosocial tiene derechos, pero no estándares (Ley 20.422 arts. 8 bis, 26, 26 ter, 8 quater; Ley 21.545 art. 7 f; Ley 21.403 sordoceguera). Útil para ponderar brechas.
- **04 y 05 (edificios):** usar ED-01/ED-02 para clasificar a los obligados (carga de ocupación > 100, tabla 4.2.4, "atención de público" según DDU 351) y el régimen por fecha. Considerar los dictámenes 036415N16 y 081283N16 (salvaescaleras) y E10529N25 (la accesibilidad no condiciona el permiso).
- **06 (calles y movilidad):** los umbrales vigentes de 2.2.8 son los del DS 30/2023 (2023-05-15), no los del DS 50. Mapeo sugerido a OSM: kerb, tactile_paving, sidewalk:width, incline, traffic_signals:sound/vibration, highway=bus_stop + wheelchair. Los patrones sonoros de APS están en el anexo del SNI.
- **07 (inversión):** el SNI tiene un "Componente Accesibilidad para Rutas Peatonales" (metodología y manual técnico). Ver también EP-15 (las repavimentaciones deben incluir rebajes; el SERVIU lo verifica), la línea FNDR 8% de discapacidad en O'Higgins, y la destinación de las multas del art. 58 a programas comunales para PcD.
- **08 (visión computacional):** objetivos de detección con base normativa: rebajes, baldosa de alerta (botones) y de guía (franjas de 0,40 m), bolardos (≥ 1 m, con contraste), obstáculos en la ruta, escalones en accesos.
- **10 (APIs):** las descargas de BCN funcionan con User-Agent de navegador: `https://www.bcn.cl/leychile/Consulta/obtxml?opt=7&idNorma=<id>` (XML con tablas en base64) y `https://nuevo.leychile.cl/servicios/Navegar/get_norma_json?idNorma=<id>`. Hay límite de tasa (401 "Not Allowed"). Scripts disponibles en `scratch/01/`.
- **12 (producto y UX):** usar el lenguaje "indicio de incumplimiento / compatible con la norma / desconocido", mostrar la cita del artículo y separar "norma" de "buenas prácticas".

---

## Anexo A — Reglas en formato legible por máquina (JSON)

Esquema de campos: `id`, `requisito`, `parametro`, `operador`, `valor`, `unidad`, `norma`, `articulo`, `vigencia`, `aplica_a`, `discapacidad`, `datos_necesarios`, `automatizable` (si|parcial|no), `metodo` y `estado_verificacion`. Las fuentes de texto vigente y las advertencias están en el bloque `meta` del archivo `research/scratch/01/reglas_accesibilidad.json`; abajo va el arreglo completo de reglas (54).

```json
[
 {
  "id": "EP-01",
  "requisito": "Ruta accesible en veredas: ancho libre continuo igual al de la vereda",
  "parametro": "ancho_libre_ruta_accesible_vereda",
  "operador": ">=",
  "valor": 1.2,
  "unidad": "m",
  "norma": "OGUC",
  "articulo": "2.2.8 num. 1 (tabla 'Dimensiones de la ruta accesible')",
  "vigencia": "2023-05-15",
  "aplica_a": "espacio_publico_nuevo_o_remodelado",
  "discapacidad": [
   "fisica_movilidad",
   "visual",
   "personas_mayores",
   "coches_ninos"
  ],
  "datos_necesarios": "ancho efectivo libre de obstaculos por tramo de vereda",
  "automatizable": "parcial",
  "metodo": "OSM sidewalk:width/width si existe; estimacion por segmentacion de imagenes calle/aereas; validar con medicion en terreno. Excepcion: aceras existentes que no permiten cumplir pueden bajar a 0,90 m (ver EP-14).",
  "estado_verificacion": "verificado_texto_vigente"
 },
 {
  "id": "EP-02",
  "requisito": "Altura libre de la ruta accesible",
  "parametro": "altura_libre_ruta_accesible",
  "operador": ">=",
  "valor": 2.1,
  "unidad": "m",
  "norma": "OGUC",
  "articulo": "2.2.8 num. 1 (tabla)",
  "vigencia": "2023-05-15",
  "aplica_a": "espacio_publico_nuevo_o_remodelado",
  "discapacidad": [
   "visual"
  ],
  "datos_necesarios": "obstaculos en altura (ramas, toldos, letreros)",
  "automatizable": "parcial",
  "metodo": "deteccion en imagenes a nivel de calle; reporte ciudadano; inspeccion",
  "estado_verificacion": "verificado_texto_vigente"
 },
 {
  "id": "EP-03",
  "requisito": "Ruta accesible en circulaciones interiores de plazas, parques y areas verdes publicas",
  "parametro": "ancho_ruta_accesible_interior_espacio_publico",
  "operador": ">=",
  "valor": 2.0,
  "unidad": "m",
  "norma": "OGUC",
  "articulo": "2.2.8 num. 1 (tabla)",
  "vigencia": "2023-05-15",
  "aplica_a": "espacio_publico_nuevo_o_remodelado",
  "discapacidad": [
   "fisica_movilidad",
   "visual",
   "personas_mayores",
   "coches_ninos"
  ],
  "datos_necesarios": "geometria de senderos (OSM highway=footway/path con width), poligono del parque",
  "automatizable": "parcial",
  "metodo": "OSM width + surface; ortofoto; inspeccion. Antes de 2023-05-15 el minimo era 1,5 m (DS 50/2015).",
  "estado_verificacion": "verificado_texto_vigente"
 },
 {
  "id": "EP-04",
  "requisito": "Desnivel lateral mayor a 0,30 m junto a ruta accesible exige baranda y borde resistente",
  "parametro": "desnivel_lateral",
  "operador": "si > 0.30 m entonces baranda >= 0.95 m y borde >= 0.30 m (o antepecho >= 0.80 m alto y >= 0.40 m ancho)",
  "valor": 0.3,
  "unidad": "m",
  "norma": "OGUC",
  "articulo": "2.2.8 num. 1, incisos posteriores a la tabla",
  "vigencia": "2023-05-15",
  "aplica_a": "espacio_publico_nuevo_o_remodelado",
  "discapacidad": [
   "visual",
   "fisica_movilidad"
  ],
  "datos_necesarios": "modelo de elevacion fino o levantamiento; presencia de barandas",
  "automatizable": "no",
  "metodo": "inspeccion profesional; excepciones en bordes costeros/parques con superficie blanda",
  "estado_verificacion": "verificado_texto_vigente"
 },
 {
  "id": "EP-05",
  "requisito": "Rebaje de vereda con rampa en todo paso peatonal y en cruces no demarcados",
  "parametro": "rebaje_en_cruce",
  "operador": "presente",
  "valor": true,
  "unidad": null,
  "norma": "OGUC",
  "articulo": "2.2.8 num. 2 (encabezado)",
  "vigencia": "2023-05-15",
  "aplica_a": "espacio_publico_nuevo_o_remodelado",
  "discapacidad": [
   "fisica_movilidad",
   "personas_mayores",
   "coches_ninos"
  ],
  "datos_necesarios": "nodos de cruce y bordes con kerb",
  "automatizable": "si",
  "metodo": "OSM highway=crossing + kerb=lowered|flush|raised en los nodos de solera; deteccion de rebajes en imagenes. kerb ausente = desconocido, no incumplimiento.",
  "estado_verificacion": "verificado_texto_vigente"
 },
 {
  "id": "EP-06",
  "requisito": "Pendiente maxima del rebaje de vereda",
  "parametro": "pendiente_rampa_rebaje",
  "operador": "formula",
  "valor": "<= 12% si L <= 1,5 m; si L > 1,5 m: i% <= 12,8 - 0,5333*L (formula de 4.1.7 num. 2)",
  "unidad": "%",
  "norma": "OGUC",
  "articulo": "2.2.8 num. 2 lit. a)",
  "vigencia": "2023-05-15",
  "aplica_a": "espacio_publico_nuevo_o_remodelado",
  "discapacidad": [
   "fisica_movilidad",
   "personas_mayores"
  ],
  "datos_necesarios": "largo y desnivel del rebaje",
  "automatizable": "parcial",
  "metodo": "medicion con app/inclinometro o LiDAR movil; no inferible con precision desde OSM",
  "estado_verificacion": "verificado_texto_vigente"
 },
 {
  "id": "EP-07",
  "requisito": "Ancho libre del rebaje",
  "parametro": "ancho_rebaje",
  "operador": ">=",
  "valor": "ancho de la vereda que enfrenta, minimo 1,20 m (cruces con lineas demarcadoras >= 6 m: puede reducirse hasta 30% respecto del ancho demarcado; calles peatonales sin nivelar: ancho de lineas demarcadoras o minimo 4 m)",
  "unidad": "m",
  "norma": "OGUC",
  "articulo": "2.2.8 num. 2 lit. b)",
  "vigencia": "2023-05-15",
  "aplica_a": "espacio_publico_nuevo_o_remodelado",
  "discapacidad": [
   "fisica_movilidad",
   "coches_ninos"
  ],
  "datos_necesarios": "ancho de rebaje y de vereda",
  "automatizable": "parcial",
  "metodo": "medicion en imagen calibrada o terreno",
  "estado_verificacion": "verificado_texto_vigente"
 },
 {
  "id": "EP-08",
  "requisito": "Encuentro rampa-calzada sin desnivel",
  "parametro": "resalte_rampa_calzada",
  "operador": "<=",
  "valor": "0 cm (hasta 1 cm en casos fundados por aguas lluvia, canto romo)",
  "unidad": "cm",
  "norma": "OGUC",
  "articulo": "2.2.8 num. 2 lit. e)",
  "vigencia": "2023-05-15",
  "aplica_a": "espacio_publico_nuevo_o_remodelado",
  "discapacidad": [
   "fisica_movilidad"
  ],
  "datos_necesarios": "altura de resalte",
  "automatizable": "parcial",
  "metodo": "OSM kerb=flush (0) / kerb:height; medicion en terreno",
  "estado_verificacion": "verificado_texto_vigente"
 },
 {
  "id": "EP-09",
  "requisito": "Pavimento podotactil de alerta antecediendo el rebaje, en todo su ancho",
  "parametro": "ancho_franja_alerta_rebaje",
  "operador": "rango",
  "valor": [
   0.4,
   0.6
  ],
  "unidad": "m",
  "norma": "OGUC",
  "articulo": "2.2.8 num. 2 lit. e) parrafo final",
  "vigencia": "2023-05-15",
  "aplica_a": "espacio_publico_nuevo_o_remodelado",
  "discapacidad": [
   "visual"
  ],
  "datos_necesarios": "presencia de pavimento de alerta en rebaje",
  "automatizable": "si",
  "metodo": "OSM tactile_paving=yes en nodo kerb/crossing; deteccion visual de baldosa de botones. Rango 0,4-0,6 m solo verificable en terreno.",
  "estado_verificacion": "verificado_texto_vigente"
 },
 {
  "id": "EP-10",
  "requisito": "Medianas atravesadas por pasos peatonales",
  "parametro": "tratamiento_mediana",
  "operador": "regla",
  "valor": "ancho > 6 m: rebajes con rampa; ancho <= 6 m: rebajar a nivel de calzada (ancho de lineas demarcadoras; sin lineas max 2 m); mediana con detencion de peatones >= 1,20 m",
  "unidad": "m",
  "norma": "OGUC",
  "articulo": "2.2.8 num. 2 lit. f), g), j)",
  "vigencia": "2023-05-15",
  "aplica_a": "espacio_publico_nuevo_o_remodelado",
  "discapacidad": [
   "fisica_movilidad",
   "personas_mayores",
   "visual"
  ],
  "datos_necesarios": "ancho de mediana/bandejon, cruce",
  "automatizable": "parcial",
  "metodo": "OSM traffic_island / crossing:island + ancho por geometria",
  "estado_verificacion": "verificado_texto_vigente"
 },
 {
  "id": "EP-11",
  "requisito": "Pendiente de rampas en transiciones longitudinales de vereda y en veredas angostas (< 1,2 m) rebajadas a nivel de calzada",
  "parametro": "pendiente_rampa_vereda",
  "operador": "<=",
  "valor": 10,
  "unidad": "%",
  "norma": "OGUC",
  "articulo": "2.2.8 num. 3 y num. 4",
  "vigencia": "2023-05-15",
  "aplica_a": "espacio_publico_nuevo_o_remodelado",
  "discapacidad": [
   "fisica_movilidad",
   "personas_mayores"
  ],
  "datos_necesarios": "perfil longitudinal",
  "automatizable": "parcial",
  "metodo": "DEM de alta resolucion como tamizaje (incline en OSM); confirmacion en terreno. Num. 4 admite exceder 10% con autorizacion DOM.",
  "estado_verificacion": "verificado_texto_vigente"
 },
 {
  "id": "EP-12",
  "requisito": "Huella podotactil obligatoria en veredas anchas y circulaciones interiores amplias",
  "parametro": "huella_podotactil",
  "operador": "presente si ancho_vereda >= 6 m o ancho_circulacion_interior >= 4 m",
  "valor": {
   "vereda_m": 6,
   "circulacion_interior_m": 4,
   "guia_ancho_m": 0.4,
   "alerta_ancho_m": [
    0.4,
    0.8
   ],
   "sobrerrelieve_embebido_mm_max": 5,
   "sobrerrelieve_sobrepuesto_mm_max": 6,
   "eje_desde_linea_oficial_m_min": 1.0,
   "eje_desde_solera_m_min": 3.0
  },
  "unidad": "m/mm",
  "norma": "OGUC",
  "articulo": "2.2.8 num. 5 y 6",
  "vigencia": "2023-05-15",
  "aplica_a": "espacio_publico_nuevo_o_remodelado",
  "discapacidad": [
   "visual"
  ],
  "datos_necesarios": "ancho de vereda; presencia de huella",
  "automatizable": "parcial",
  "metodo": "aplicabilidad automatica por ancho; presencia via OSM tactile_paving en footways o vision computacional. Puede prescindirse si fachadas/solerillas guian (debe constar en memoria). Antes de 2023: umbral 3 m.",
  "estado_verificacion": "verificado_texto_vigente"
 },
 {
  "id": "EP-13",
  "requisito": "Rejillas, tapas y juntas en veredas",
  "parametro": "separacion_rejillas",
  "operador": "<=",
  "valor": 1.5,
  "unidad": "cm",
  "norma": "OGUC",
  "articulo": "2.2.8 num. 8",
  "vigencia": "2023-05-15",
  "aplica_a": "espacio_publico_nuevo_o_remodelado",
  "discapacidad": [
   "fisica_movilidad",
   "visual"
  ],
  "datos_necesarios": "elementos en pavimento y su orientacion",
  "automatizable": "no",
  "metodo": "inspeccion; ademas deben estar a nivel, barras perpendiculares al flujo y fuera de la ruta accesible, rampa y huella",
  "estado_verificacion": "verificado_texto_vigente"
 },
 {
  "id": "EP-14",
  "requisito": "Excepcion de ancho en repavimentacion/remodelacion de aceras existentes con obstaculos no removibles",
  "parametro": "ancho_minimo_excepcional_ruta",
  "operador": ">=",
  "valor": "0,90 m; si la acera existente es < 0,90 m no es exigible el ancho minimo",
  "unidad": "m",
  "norma": "OGUC",
  "articulo": "2.2.8 incisos finales",
  "vigencia": "2023-05-15",
  "aplica_a": "espacio_publico_existente_remodelado",
  "discapacidad": [
   "fisica_movilidad"
  ],
  "datos_necesarios": "ancho de acera existente, obstaculos",
  "automatizable": "parcial",
  "metodo": "modificador de EP-01; mostrar como 'tramo bajo minimo excepcional' si < 0,90 m",
  "estado_verificacion": "verificado_texto_vigente"
 },
 {
  "id": "EP-15",
  "requisito": "Repavimentacion o reposicion de veredas/calzadas debe incluir rebajes con rampas",
  "parametro": "rebajes_en_proyecto_pavimentacion",
  "operador": "presente",
  "valor": true,
  "unidad": null,
  "norma": "OGUC",
  "articulo": "2.2.8 inciso antepenultimo; dictamenes CGR E10529N25 y D418N26 (SERVIU debe verificarlo)",
  "vigencia": "2023-05-15",
  "aplica_a": "espacio_publico_existente_remodelado",
  "discapacidad": [
   "fisica_movilidad",
   "personas_mayores",
   "coches_ninos"
  ],
  "datos_necesarios": "proyectos de pavimentacion (SERVIU, municipios, Mercado Publico, BIP) georreferenciados + estado de cruces",
  "automatizable": "parcial",
  "metodo": "cruce entre inversion ejecutada y cruces sin rebaje registrados: alerta de 'inversion sin accesibilidad'",
  "estado_verificacion": "verificado_texto_vigente"
 },
 {
  "id": "EP-16",
  "requisito": "Bancos accesibles",
  "parametro": "banco",
  "operador": "regla",
  "valor": {
   "altura_asiento_m_min": 0.45,
   "respaldo_angulo_max_grados": 105,
   "apoyabrazos": true,
   "espacio_lateral_m": [
    0.9,
    1.2
   ]
  },
  "unidad": "m/grados",
  "norma": "OGUC",
  "articulo": "2.2.8 num. 9 lit. a)",
  "vigencia": "2023-05-15",
  "aplica_a": "espacio_publico_nuevo_o_remodelado",
  "discapacidad": [
   "personas_mayores",
   "fisica_movilidad"
  ],
  "datos_necesarios": "inventario de mobiliario",
  "automatizable": "parcial",
  "metodo": "OSM amenity=bench (backrest=yes, armrest=yes); medidas solo en terreno",
  "estado_verificacion": "verificado_texto_vigente"
 },
 {
  "id": "EP-17",
  "requisito": "Paraderos de transporte publico conectados a ruta accesible, rampa <= 10% y pavimento de alerta en todo el borde con calzada",
  "parametro": "paradero_accesible",
  "operador": "regla",
  "valor": {
   "pendiente_rampa_max_pct": 10,
   "alerta_en_borde": true,
   "conectado_ruta_accesible": true
  },
  "unidad": "%",
  "norma": "OGUC",
  "articulo": "2.2.8 num. 9 lit. c)",
  "vigencia": "2023-05-15",
  "aplica_a": "espacio_publico_nuevo_o_remodelado",
  "discapacidad": [
   "fisica_movilidad",
   "visual"
  ],
  "datos_necesarios": "paraderos georreferenciados con atributos",
  "automatizable": "parcial",
  "metodo": "GTFS/Red Movilidad wheelchair_boarding; OSM highway=bus_stop + tactile_paving + kerb; imagenes",
  "estado_verificacion": "verificado_texto_vigente"
 },
 {
  "id": "EP-18",
  "requisito": "Postes, senales y bolardos fuera de la ruta accesible, alineados a la solera, con contraste; bolardos de altura minima",
  "parametro": "altura_bolardo",
  "operador": ">=",
  "valor": 1.0,
  "unidad": "m",
  "norma": "OGUC",
  "articulo": "2.2.8 num. 9 lit. e) y f)",
  "vigencia": "2023-05-15",
  "aplica_a": "espacio_publico_nuevo_o_remodelado",
  "discapacidad": [
   "visual",
   "fisica_movilidad"
  ],
  "datos_necesarios": "posicion de elementos verticales respecto a ruta",
  "automatizable": "parcial",
  "metodo": "deteccion de obstaculos en imagenes de calle; OSM barrier=bollard",
  "estado_verificacion": "verificado_texto_vigente"
 },
 {
  "id": "EP-19",
  "requisito": "Semaforos con senales auditivas y luminosas en vias de mayor flujo peatonal (obligacion municipal)",
  "parametro": "semaforo_accesible",
  "operador": "presente",
  "valor": {
   "altura_dispositivo_max_m": 1.0,
   "braille_y_flecha": true,
   "vibracion": true,
   "volumen_autorregulable_y_voz": true,
   "senal_luminosa": true
  },
  "unidad": "m",
  "norma": "OGUC",
  "articulo": "2.2.8 num. 9 lit. g)",
  "vigencia": "2023-05-15",
  "aplica_a": "espacio_publico_nuevo_o_remodelado",
  "discapacidad": [
   "visual",
   "auditiva",
   "sordoceguera"
  ],
  "datos_necesarios": "inventario de semaforos (UOCT/municipio) y flujo peatonal",
  "automatizable": "parcial",
  "metodo": "OSM highway=traffic_signals + traffic_signals:sound / :vibration / button_operated; la norma no define numericamente 'mayor flujo peatonal' -> priorizar con modelo de demanda",
  "estado_verificacion": "verificado_texto_vigente"
 },
 {
  "id": "EP-20",
  "requisito": "Servicios higienicos publicos accesibles en parques/plazas urbanos de 2 ha o mas, a distancia maxima de estacionamientos PcD, paraderos y juegos",
  "parametro": "bano_publico_parque",
  "operador": "presente si superficie >= 2 ha",
  "valor": {
   "umbral_ha": 2,
   "dist_max_desde_estac_pcd_m": 50,
   "dist_max_desde_paradero_m": 50,
   "dist_max_desde_juegos_m": 100,
   "factor_distancias_si_superficie_ge_5ha": 2,
   "mudador_universal": true
  },
  "unidad": "ha/m",
  "norma": "OGUC + DS 30/2023 MINVU art. transitorio",
  "articulo": "2.2.8 num. 10",
  "vigencia": "2025-05-15 (24 meses desde DO 2023-05-15)",
  "aplica_a": "espacio_publico_nuevo_o_remodelado",
  "discapacidad": [
   "fisica_movilidad",
   "personas_mayores",
   "cuidadores",
   "coches_ninos"
  ],
  "datos_necesarios": "poligonos de areas verdes, banos, paraderos, juegos, estacionamientos",
  "automatizable": "si",
  "metodo": "calculo GIS de superficie y distancias (OSM leisure=park, amenity=toilets + wheelchair, leisure=playground, highway=bus_stop); aplica a nuevos o remodelados, en existentes es solo brecha referencial",
  "estado_verificacion": "verificado_texto_vigente"
 },
 {
  "id": "EP-21",
  "requisito": "Estacionamientos para personas con discapacidad en proyectos de espacio publico",
  "parametro": "cuota_estac_pcd_espacio_publico",
  "operador": ">=",
  "valor": {
   "porcentaje": 1,
   "minimo": 2,
   "largo_m": 5.0,
   "ancho_m": 2.5,
   "franja_segura_m": 1.1,
   "pendiente_max_pct": 2
  },
  "unidad": "%/m",
  "norma": "OGUC",
  "articulo": "2.2.8 num. 11",
  "vigencia": "2023-05-15",
  "aplica_a": "espacio_publico_nuevo_o_remodelado",
  "discapacidad": [
   "fisica_movilidad"
  ],
  "datos_necesarios": "conteo de estacionamientos y de los reservados",
  "automatizable": "parcial",
  "metodo": "OSM amenity=parking (capacity, capacity:disabled) / parking_space=disabled; conteo en ortofoto",
  "estado_verificacion": "verificado_texto_vigente"
 },
 {
  "id": "EP-22",
  "requisito": "Juegos infantiles no mecanizados con diseno universal y conectados por ruta accesible",
  "parametro": "juegos_inclusivos",
  "operador": "presente",
  "valor": true,
  "unidad": null,
  "norma": "Ley 20.422 + OGUC",
  "articulo": "Ley 20.422 art. 28 inc. 2 (Ley 21.089); OGUC 2.2.8 num. 12",
  "vigencia": "2023-05-15 (OGUC)",
  "aplica_a": "espacio_publico_nuevo_o_remodelado",
  "discapacidad": [
   "todas",
   "ninos",
   "cuidadores"
  ],
  "datos_necesarios": "inventario de plazas de juego con atributos",
  "automatizable": "parcial",
  "metodo": "OSM leisure=playground + wheelchair / playground:*; verificacion en terreno; juntas de vecinos pueden solicitar adecuacion",
  "estado_verificacion": "verificado_texto_vigente"
 },
 {
  "id": "ED-01",
  "requisito": "Determinacion de aplicabilidad del art. 4.1.7: edificio de uso publico, que presta servicio a la comunidad (= atencion de publico) o edificacion colectiva",
  "parametro": "aplica_4_1_7",
  "operador": "regla",
  "valor": "equipamiento con carga de ocupacion total > 100 personas (OGUC 1.1.2) O atencion de publico sin importar carga (Ley 20.422 art. 28; DDU 351; CGR 81.995/2011) O edificacion colectiva",
  "unidad": "personas",
  "norma": "Ley 20.422 / OGUC / Circular DDU 351",
  "articulo": "Ley 20.422 art. 28 inc. 1; OGUC 1.1.2 y 4.1.7; tabla de carga de ocupacion OGUC 4.2.4",
  "vigencia": "vigente",
  "aplica_a": "edificio_nuevo",
  "discapacidad": [
   "todas"
  ],
  "datos_necesarios": "destino del inmueble y superficie (SII), atencion de publico (catastros sectoriales)",
  "automatizable": "parcial",
  "metodo": "carga = superficie / m2_por_persona (tabla 4.2.4, p.ej. oficinas 10, salas de venta 3, salas de clase 1,5); si destino es salud, educacion, servicios publicos, comercio con atencion -> aplica",
  "estado_verificacion": "verificado_texto_vigente"
 },
 {
  "id": "ED-02",
  "requisito": "Regimen aplicable segun fecha del permiso/recepcion",
  "parametro": "regimen_accesibilidad",
  "operador": "regla",
  "valor": "permiso solicitado desde 2016-03-04 -> regimen permanente DS 50 (4.1.7 vigente); existente con recepcion antes de 2016-03-04 -> adecuar a 4.1.7 con plazo vencido 2019-03-04; anterior a 1994-01-14 -> art. 21 Ley 19.284 y art. transitorio OGUC (exigible al pedir alteracion/ampliacion); colectivas de vivienda con permiso 1994-01-14 a 2010-02-10 -> art. transitorio OGUC",
  "unidad": "fecha",
  "norma": "Ley 20.422 art. 28 inc. 3 y art. 1 transitorio; DS 50 disp. transitoria; OGUC art. transitorio; DDU 351",
  "articulo": "ver valor",
  "vigencia": "vigente",
  "aplica_a": "edificio_nuevo|edificio_existente",
  "discapacidad": [
   "todas"
  ],
  "datos_necesarios": "ano de construccion (SII), fecha de permiso y recepcion (DOM)",
  "automatizable": "parcial",
  "metodo": "SII da ano de construccion; fechas de permiso/recepcion requieren datos DOM (no centralizados)",
  "estado_verificacion": "verificado_texto_vigente"
 },
 {
  "id": "ED-03",
  "requisito": "Ruta accesible desde el espacio publico a todos los accesos, recintos de atencion de publico, vias de evacuacion, banos, estacionamientos PcD y ascensores",
  "parametro": "ruta_accesible_edificio",
  "operador": "regla",
  "valor": {
   "ancho_interior_m_min": 1.1,
   "altura_m_min": 2.1,
   "pasillos_a_atencion_publico_m_min": 1.5,
   "desnivel_juntas_cm_max": 0.5,
   "alfombra_espesor_cm_max": 0.13
  },
  "unidad": "m/cm",
  "norma": "OGUC",
  "articulo": "4.1.7 num. 1",
  "vigencia": "2023-05-15",
  "aplica_a": "edificio_nuevo|edificio_existente_adecuacion",
  "discapacidad": [
   "fisica_movilidad",
   "visual",
   "personas_mayores"
  ],
  "datos_necesarios": "plano o levantamiento interior",
  "automatizable": "no",
  "metodo": "inspeccion profesional; proxy: OSM entrance=* wheelchair=yes|limited|no y entrance:width",
  "estado_verificacion": "verificado_texto_vigente"
 },
 {
  "id": "ED-04",
  "requisito": "Pendiente maxima de rampas en edificios",
  "parametro": "pendiente_rampa_edificio",
  "operador": "formula",
  "valor": "i% <= 12,8 - 0,5333*L (L en m; 12% en 1,5 m; 8% en 9 m); L > 9 m: tramos con descansos >= 1,5 m; pendiente < 5% = plano inclinado exento",
  "unidad": "%",
  "norma": "OGUC",
  "articulo": "4.1.7 num. 2",
  "vigencia": "2023-05-15",
  "aplica_a": "edificio_nuevo|edificio_existente_adecuacion",
  "discapacidad": [
   "fisica_movilidad",
   "personas_mayores"
  ],
  "datos_necesarios": "largo y desnivel de la rampa",
  "automatizable": "parcial",
  "metodo": "funcion deterministica a partir de medicion (app con inclinometro/LiDAR, foto con referencia); sin medicion = desconocido",
  "estado_verificacion": "verificado_texto_vigente"
 },
 {
  "id": "ED-05",
  "requisito": "Elementos de rampa: planos horizontales, ancho, pasamanos y bordes",
  "parametro": "rampa_elementos",
  "operador": "regla",
  "valor": {
   "plano_horizontal_inicio_fin_m_min": 1.5,
   "ancho_rampa_fuera_via_evacuacion_m_min": 0.9,
   "giro_en_descanso_diametro_m": 1.5,
   "pasamanos_si_L_mayor_m": 1.5,
   "pasamanos_alturas_m": [
    0.95,
    0.7
   ],
   "prolongacion_pasamanos_m": 0.2,
   "borde_si_L_hasta_1_5_m_min": 0.1,
   "juntas_cm_max": 1.5
  },
  "unidad": "m",
  "norma": "OGUC",
  "articulo": "4.1.7 num. 2",
  "vigencia": "2023-05-15",
  "aplica_a": "edificio_nuevo|edificio_existente_adecuacion",
  "discapacidad": [
   "fisica_movilidad",
   "visual",
   "personas_mayores"
  ],
  "datos_necesarios": "levantamiento de la rampa",
  "automatizable": "no",
  "metodo": "checklist de inspeccion asistido por app",
  "estado_verificacion": "verificado_texto_vigente"
 },
 {
  "id": "ED-06",
  "requisito": "Senalizacion tactil/cromatica frente a escaleras y proteccion bajo escaleras",
  "parametro": "franja_frente_escalera",
  "operador": ">=",
  "valor": {
   "franja_m_min": 0.6,
   "proteccion_bajo_escalera_altura_m_min": 0.95,
   "altura_libre_bajo_escalera_m": 2.1
  },
  "unidad": "m",
  "norma": "OGUC",
  "articulo": "4.1.7 num. 1 (incisos finales)",
  "vigencia": "2023-05-15",
  "aplica_a": "edificio_nuevo|edificio_existente_adecuacion",
  "discapacidad": [
   "visual"
  ],
  "datos_necesarios": "inspeccion interior",
  "automatizable": "no",
  "metodo": "inspeccion",
  "estado_verificacion": "verificado_texto_vigente"
 },
 {
  "id": "ED-07",
  "requisito": "Ascensores en la ruta accesible: area frente, botonera, pasamanos, senal audible, sensor de puertas, nivelacion",
  "parametro": "ascensor_accesible",
  "operador": "regla",
  "valor": {
   "area_frente_m_min": [
    1.5,
    1.5
   ],
   "botones_altura_m": [
    0.9,
    1.2
   ],
   "botones_dist_vertice_m_min": 0.4,
   "boton_diametro_cm_min": 2,
   "braille_y_relieve": true,
   "pasamano_diametro_cm": [
    3.5,
    5.0
   ],
   "pasamano_altura_m": 0.9,
   "senal_audible_piso": true,
   "sensor_reapertura": true,
   "desnivel_cabina_piso_cm_max": 1
  },
  "unidad": "m/cm",
  "norma": "OGUC",
  "articulo": "4.1.7 num. 3",
  "vigencia": "2023-05-15",
  "aplica_a": "edificio_nuevo|edificio_existente_adecuacion",
  "discapacidad": [
   "fisica_movilidad",
   "visual",
   "auditiva"
  ],
  "datos_necesarios": "inspeccion del ascensor",
  "automatizable": "no",
  "metodo": "inspeccion; OSM highway=elevator + wheelchair como proxy de existencia",
  "estado_verificacion": "verificado_texto_vigente"
 },
 {
  "id": "ED-08",
  "requisito": "Dimensiones minimas de cabina de ascensores requeridos",
  "parametro": "cabina_ascensor",
  "operador": ">=",
  "valor": {
   "profundidad_m": 1.4,
   "ancho_m": 1.1,
   "altura_m": 2.2,
   "puerta_m": 0.9,
   "ascensor_especial_existentes_m": [
    1.0,
    1.25
   ],
   "puerta_especial_m": 0.8
  },
  "unidad": "m",
  "norma": "OGUC",
  "articulo": "4.1.11 num. 1 lit. c); 4.1.7 num. 3 y num. 9",
  "vigencia": "2017-09-06 (4.1.11) / 2023-05-15 (4.1.7)",
  "aplica_a": "edificio_nuevo|edificio_existente_adecuacion",
  "discapacidad": [
   "fisica_movilidad"
  ],
  "datos_necesarios": "ficha tecnica del ascensor",
  "automatizable": "no",
  "metodo": "inspeccion o registro de certificacion de ascensores (no verificado si existe registro publico)",
  "estado_verificacion": "verificado_texto_vigente"
 },
 {
  "id": "ED-09",
  "requisito": "Dotacion obligatoria de ascensores segun altura",
  "parametro": "requiere_ascensor",
  "operador": "regla",
  "valor": "vivienda >= 6 pisos (incluye subterraneos de estacionamientos/bodegas comunes); otros usos >= 5 pisos; asistencia hospitalaria y ELEAM >= 2 pisos (hasta 2 pisos pueden usar rampas)",
  "unidad": "pisos",
  "norma": "OGUC",
  "articulo": "4.1.11 num. 1 lit. a)",
  "vigencia": "2017-09-06",
  "aplica_a": "edificio_nuevo",
  "discapacidad": [
   "fisica_movilidad",
   "personas_mayores"
  ],
  "datos_necesarios": "numero de pisos y destino",
  "automatizable": "si",
  "metodo": "SII (pisos/destino) u OSM building:levels; regla deterministica de aplicabilidad (no de cumplimiento)",
  "estado_verificacion": "verificado_texto_vigente"
 },
 {
  "id": "ED-10",
  "requisito": "Plataformas elevadoras y salvaescaleras: solo en existentes y con limites",
  "parametro": "plataforma_elevadora",
  "operador": "regla",
  "valor": {
   "solo_edificios_existentes": true,
   "vertical_desnivel_m_max": 1.5,
   "inclinada_desnivel_max": "1 piso",
   "velocidad_m_s_max": 0.15,
   "salvaescaleras_solo_vivienda": true
  },
  "unidad": "m",
  "norma": "OGUC + CGR 036415N16 y 081283N16",
  "articulo": "4.1.7 num. 3 (incisos finales)",
  "vigencia": "2023-05-15",
  "aplica_a": "edificio_existente_adecuacion",
  "discapacidad": [
   "fisica_movilidad"
  ],
  "datos_necesarios": "tipo de dispositivo",
  "automatizable": "no",
  "metodo": "inspeccion. CGR: sillines salvaescaleras que requieren ayuda de terceros no cumplen el principio de autonomia",
  "estado_verificacion": "verificado_texto_vigente"
 },
 {
  "id": "ED-11",
  "requisito": "Puertas de acceso y de recintos con atencion de publico",
  "parametro": "puerta_acceso",
  "operador": "regla",
  "valor": {
   "ancho_libre_m": 0.9,
   "manilla_palanca_altura_m": 0.95,
   "espacio_entre_doble_puerta_m_min": 1.2,
   "giratoria_requiere_puerta_abatible": true,
   "fondo_de_saco_giro_m": 1.5
  },
  "unidad": "m",
  "norma": "OGUC",
  "articulo": "4.1.7 num. 4",
  "vigencia": "2023-05-15",
  "aplica_a": "edificio_nuevo|edificio_existente_adecuacion",
  "discapacidad": [
   "fisica_movilidad",
   "personas_mayores",
   "coches_ninos"
  ],
  "datos_necesarios": "ancho de puerta, tipo de manilla",
  "automatizable": "parcial",
  "metodo": "OSM entrance + door:width / wheelchair; reporte ciudadano con foto; inspeccion",
  "estado_verificacion": "verificado_texto_vigente"
 },
 {
  "id": "ED-12",
  "requisito": "Mesones de atencion y torniquetes",
  "parametro": "meson_atencion",
  "operador": "regla",
  "valor": {
   "tramo_ancho_m": 1.2,
   "altura_m_max": 0.8,
   "espacio_libre_bajo_m": [
    0.7,
    0.6
   ],
   "giro_aproximacion_m": 1.5,
   "paso_alternativo_torniquete_m_min": 0.9
  },
  "unidad": "m",
  "norma": "OGUC",
  "articulo": "4.1.7 num. 5",
  "vigencia": "2023-05-15",
  "aplica_a": "edificio_nuevo|edificio_existente_adecuacion",
  "discapacidad": [
   "fisica_movilidad",
   "personas_baja_talla"
  ],
  "datos_necesarios": "inspeccion",
  "automatizable": "no",
  "metodo": "inspeccion",
  "estado_verificacion": "verificado_texto_vigente"
 },
 {
  "id": "ED-13",
  "requisito": "Servicio higienico accesible (al menos uno si el edificio tiene banos)",
  "parametro": "bano_accesible",
  "operador": "regla",
  "valor": {
   "giro_diametro_m": 1.5,
   "vano_puerta_m_min": 0.9,
   "ancho_libre_puerta_m_min": 0.8,
   "lavamanos_altura_m": 0.8,
   "lavamanos_libre_bajo_m": 0.7,
   "griferia_dist_borde_m_max": 0.45,
   "inodoro_asiento_m": [
    0.46,
    0.48
   ],
   "transferencia_lateral_m": [
    0.8,
    1.2
   ],
   "eje_inodoro_muro_m": 0.4,
   "barras_altura_m": 0.75,
   "barras_largo_m_min": 0.6,
   "accesorios_altura_m_max": 1.2,
   "senal_SIA": true
  },
  "unidad": "m",
  "norma": "OGUC",
  "articulo": "4.1.7 num. 6",
  "vigencia": "2023-05-15",
  "aplica_a": "edificio_nuevo|edificio_existente_adecuacion",
  "discapacidad": [
   "fisica_movilidad",
   "personas_mayores",
   "cuidadores"
  ],
  "datos_necesarios": "inspeccion del bano",
  "automatizable": "no",
  "metodo": "inspeccion; proxy: OSM toilets:wheelchair=yes (declarado, no verificado)",
  "estado_verificacion": "verificado_texto_vigente"
 },
 {
  "id": "ED-14",
  "requisito": "Bano accesible independiente en el mismo piso si hay recinto con carga de ocupacion > 50 personas",
  "parametro": "bano_independiente_recinto_mayor_50",
  "operador": "presente si carga_recinto > 50",
  "valor": 50,
  "unidad": "personas",
  "norma": "OGUC",
  "articulo": "4.1.7 num. 7",
  "vigencia": "2023-05-15",
  "aplica_a": "edificio_nuevo|edificio_existente_adecuacion",
  "discapacidad": [
   "fisica_movilidad"
  ],
  "datos_necesarios": "programa arquitectonico",
  "automatizable": "no",
  "metodo": "inspeccion/plano",
  "estado_verificacion": "verificado_texto_vigente"
 },
 {
  "id": "ED-15",
  "requisito": "Cuota de estacionamientos para personas con discapacidad en edificios",
  "parametro": "cuota_estac_pcd_edificio",
  "operador": "tabla",
  "valor": {
   "1-20": 1,
   "21-50": 2,
   "51-200": 3,
   "201-400": 4,
   "401-500": 5,
   ">500": "1% del total, redondeo al entero superior",
   "ancho_m": 2.5,
   "franja_segura_m": 1.1,
   "pendiente_max_pct": 2,
   "edificios_colectivos_visitas_min": 1,
   "excepcion": "viviendas unifamiliares"
  },
  "unidad": "estacionamientos",
  "norma": "OGUC",
  "articulo": "2.4.2 (inciso sobre personas con discapacidad y tabla)",
  "vigencia": "2023-09-28",
  "aplica_a": "edificio_nuevo",
  "discapacidad": [
   "fisica_movilidad"
  ],
  "datos_necesarios": "dotacion total de estacionamientos y reservados",
  "automatizable": "si",
  "metodo": "funcion deterministica sobre capacity y capacity:disabled (OSM) o datos del permiso; verificacion de medidas en terreno",
  "estado_verificacion": "verificado_texto_vigente"
 },
 {
  "id": "ED-16",
  "requisito": "Espacios para usuarios de silla de ruedas en salas de espectaculos, auditorios, graderias",
  "parametro": "espacios_silla_ruedas",
  "operador": "tabla",
  "valor": {
   "1-50": 1,
   "51-100": 2,
   "101-150": 3,
   "151-300": 4,
   "301-500": 5,
   "501-5000": "5 + 1 por cada 300 o fraccion",
   ">5000": "19 + 1 por cada 500 o fraccion",
   "dimension_m": [
    1.2,
    0.9
   ],
   "nota": "el texto oficial dice 'Desde 1 hasta 501' en el primer tramo (errata evidente: el siguiente es 'Sobre 51')"
  },
  "unidad": "espacios",
  "norma": "OGUC",
  "articulo": "4.7.3 inc. 3; 4.8.1 (graderias deportivas)",
  "vigencia": "2016-03-04",
  "aplica_a": "edificio_nuevo",
  "discapacidad": [
   "fisica_movilidad"
  ],
  "datos_necesarios": "aforo/asientos",
  "automatizable": "parcial",
  "metodo": "aplicabilidad deterministica por aforo; cumplimiento requiere inspeccion",
  "estado_verificacion": "verificado_texto_vigente"
 },
 {
  "id": "ED-17",
  "requisito": "Estacionamientos PcD en recintos deportivos con espectadores",
  "parametro": "estac_pcd_estadios",
  "operador": ">=",
  "valor": "50% de los espacios para espectadores en silla de ruedas, minimo 2",
  "unidad": "estacionamientos",
  "norma": "OGUC",
  "articulo": "4.8.3 inc. 1",
  "vigencia": "2018-02-22",
  "aplica_a": "edificio_nuevo",
  "discapacidad": [
   "fisica_movilidad"
  ],
  "datos_necesarios": "espacios silla de ruedas y estacionamientos",
  "automatizable": "parcial",
  "metodo": "derivada de ED-16",
  "estado_verificacion": "verificado_texto_vigente"
 },
 {
  "id": "ED-18",
  "requisito": "Establecimientos de salud: bano accesible en cada piso con banos y uno por cada 50 pacientes hospedados",
  "parametro": "banos_pcd_salud",
  "operador": "regla",
  "valor": {
   "por_piso_con_banos": 1,
   "pacientes_por_bano_pcd": 50
  },
  "unidad": "banos",
  "norma": "OGUC",
  "articulo": "4.4.1 incisos 2 a 4",
  "vigencia": "2016-03-04",
  "aplica_a": "edificio_nuevo|edificio_existente_adecuacion",
  "discapacidad": [
   "fisica_movilidad"
  ],
  "datos_necesarios": "pisos, camas",
  "automatizable": "parcial",
  "metodo": "aplicabilidad con datos DEIS/MINSAL (camas) - verificar con agente 04",
  "estado_verificacion": "verificado_texto_vigente"
 },
 {
  "id": "ED-19",
  "requisito": "Hoteles: habitacion accesible con bano si > 25 habitaciones o > 50 camas",
  "parametro": "habitacion_accesible_hotel",
  "operador": "presente si habitaciones > 25 o camas > 50",
  "valor": {
   "habitaciones": 25,
   "camas": 50,
   "boton_emergencia_altura_m_max": 0.4
  },
  "unidad": "unidades",
  "norma": "OGUC",
  "articulo": "4.9.14",
  "vigencia": "2016-03-04",
  "aplica_a": "edificio_nuevo",
  "discapacidad": [
   "fisica_movilidad"
  ],
  "datos_necesarios": "capacidad del hotel (SERNATUR)",
  "automatizable": "parcial",
  "metodo": "aplicabilidad automatica; cumplimiento por inspeccion o declaracion",
  "estado_verificacion": "verificado_texto_vigente"
 },
 {
  "id": "ED-20",
  "requisito": "Condominios tipo A y B: al menos una ruta accesible desde el espacio publico a unidades, estacionamientos PcD y bienes comunes",
  "parametro": "ruta_accesible_condominio",
  "operador": ">=",
  "valor": {
   "ancho_m": 1.2,
   "alto_m": 2.1
  },
  "unidad": "m",
  "norma": "OGUC",
  "articulo": "2.6.17 inc. 5",
  "vigencia": "2025-09-26",
  "aplica_a": "edificio_nuevo",
  "discapacidad": [
   "fisica_movilidad"
  ],
  "datos_necesarios": "plano del condominio",
  "automatizable": "no",
  "metodo": "inspeccion/plano",
  "estado_verificacion": "verificado_texto_vigente"
 },
 {
  "id": "EX-01",
  "requisito": "Edificios anteriores a 1994-01-14 y colectivas de vivienda con permiso 1994-2010: exigencias minimas al solicitar alteracion o ampliacion",
  "parametro": "exigencias_transitorias",
  "operador": "regla",
  "valor": {
   "puerta_acceso_m_min": 0.9,
   "no_giratoria": true,
   "rampa_formula": "i% = 13,14 - 0,57*L (12% hasta 2 m; 8% en 9 m)",
   "rampa_ancho_m_min": 0.9,
   "pasamano_si_L_mayor_m": 2,
   "pasillos_atencion_publico_m_min": 1.4,
   "frente_ascensor_m_min": 1.4,
   "botones_ascensor_m": [
    1.0,
    1.4
   ],
   "franja_frente_escalera_m_aprox": 0.5,
   "desnivel_pisos_cm_max": 2,
   "telefonos_accesibles": "1 de cada 5, minimo 1"
  },
  "unidad": "m",
  "norma": "OGUC art. transitorio (DS 50 art. segundo) + Ley 20.422 art. 28 inc. 3 + Ley 19.284 art. 21",
  "articulo": "OGUC, articulo transitorio sobre accesibilidad",
  "vigencia": "2016-03-04",
  "aplica_a": "edificio_existente_pre1994|colectiva_vivienda_1994_2010",
  "discapacidad": [
   "fisica_movilidad",
   "visual"
  ],
  "datos_necesarios": "ano de construccion, solicitud de alteracion/ampliacion",
  "automatizable": "parcial",
  "metodo": "seleccion de regimen por ano (SII); evaluacion por inspeccion. DOM puede autorizar excepciones en inmuebles patrimoniales",
  "estado_verificacion": "verificado_texto_vigente"
 },
 {
  "id": "EX-02",
  "requisito": "Plazo de adecuacion de edificios existentes de uso publico o que prestan servicio a la comunidad",
  "parametro": "plazo_adecuacion_existentes",
  "operador": "fecha_limite",
  "valor": "2019-03-04 (3 anos desde DO del DS 50, 2016-03-04); permisos de obras debian pedirse a mas tardar 2018-09-04 (180 dias antes). No se encontro ley ni decreto que lo prorrogue al 2026-12-05",
  "unidad": "fecha",
  "norma": "Ley 20.422 art. 1 transitorio inc. 3; DS 50/2015 disposicion transitoria; Circular DDU 351",
  "articulo": "ver norma",
  "vigencia": "vencido",
  "aplica_a": "edificio_existente_uso_publico",
  "discapacidad": [
   "todas"
  ],
  "datos_necesarios": "ninguno adicional: es una regla temporal",
  "automatizable": "si",
  "metodo": "todo edificio existente de uso publico/atencion de publico sin accesibilidad esta hoy fuera de plazo; la jurisprudencia (CA Coyhaique rol 29-2020) lo aplica",
  "estado_verificacion": "verificado_texto_vigente"
 },
 {
  "id": "EX-03",
  "requisito": "Accesibilidad de transporte publico y bienes nacionales de uso publico administrados por el Estado/municipios (vias, pasarelas, parques, plazas)",
  "parametro": "plazo_bnup_transporte",
  "operador": "fecha_limite",
  "valor": "2018-02-10 (8 anos desde DO de la Ley 20.422, 2010-02-10)",
  "unidad": "fecha",
  "norma": "Ley 20.422",
  "articulo": "art. 1 transitorio inc. 4",
  "vigencia": "vencido",
  "aplica_a": "espacio_publico_existente|transporte",
  "discapacidad": [
   "todas"
  ],
  "datos_necesarios": "ninguno adicional",
  "automatizable": "si",
  "metodo": "regla temporal; combinar con EP-01..EP-21 para medir brecha en BNUP existentes",
  "estado_verificacion": "verificado_texto_vigente"
 },
 {
  "id": "VI-01",
  "requisito": "Viviendas MINVU para personas usuarias de silla de ruedas: puertas, pasillos, bano, cocina, mecanismos",
  "parametro": "vivienda_pcd",
  "operador": "regla",
  "valor": {
   "giro_recintos_m": 1.5,
   "puertas_m_min": 0.8,
   "pasillos_m_min": 0.9,
   "pasillo_con_giro_m_min": 1.05,
   "antepecho_m_max": 0.6,
   "ducha_m_min": [
    0.9,
    1.2
   ],
   "desnivel_desague_cm_max": 0.5,
   "asiento_ducha_altura_m": 0.46,
   "cubierta_cocina_m_max": 0.8,
   "interruptores_m": [
    0.4,
    1.2
   ],
   "manillas_m": [
    0.9,
    1.2
   ]
  },
  "unidad": "m",
  "norma": "OGUC",
  "articulo": "6.4.2",
  "vigencia": "2023-05-15",
  "aplica_a": "vivienda_minvu_pcd",
  "discapacidad": [
   "fisica_movilidad"
  ],
  "datos_necesarios": "proyecto de vivienda",
  "automatizable": "no",
  "metodo": "inspeccion; util para cruzar con subsidios (agente 07)",
  "estado_verificacion": "verificado_texto_vigente"
 },
 {
  "id": "TR-01",
  "requisito": "Asientos preferentes en transporte publico de pasajeros",
  "parametro": "asientos_preferentes",
  "operador": ">=",
  "valor": "10% de los asientos (ferrocarril/Metro/suburbanos: pueden limitarse a 4 por carro); senalizados con SIA de al menos 15 cm por lado",
  "unidad": "%",
  "norma": "DS 142/2010 MIDEPLAN (DO 2011-07-09; mod. DS 33/2013)",
  "articulo": "arts. 4 y 5",
  "vigencia": "vigente",
  "aplica_a": "transporte",
  "discapacidad": [
   "fisica_movilidad",
   "personas_mayores"
  ],
  "datos_necesarios": "flota y configuracion de asientos",
  "automatizable": "no",
  "metodo": "fiscalizacion MTT; no hay dato abierto verificado",
  "estado_verificacion": "verificado_texto_vigente"
 },
 {
  "id": "TR-02",
  "requisito": "Espacio reservado para silla de ruedas en buses urbanos nuevos > 9 m, Metro, trenes y naves",
  "parametro": "espacio_silla_ruedas_vehiculo",
  "operador": "regla",
  "valor": {
   "dimension_mm": [
    900,
    1400
   ],
   "bus_urbano_nuevo_mayor_9m": "rampa o elevador + 1 espacio, segun calendario MTT",
   "metro": "al menos 1 carro con espacio",
   "tren": "1 espacio por cada 100 m de tren o fraccion, max 4; rampa movil pendiente max 15%",
   "naves_50_o_mas_pax": "1 espacio por cada 50 asientos",
   "aviso_parada_altura_m_max": 1.5
  },
  "unidad": "mm",
  "norma": "DS 142/2010 MIDEPLAN",
  "articulo": "arts. 9, 11, 16, 19, 20, 23",
  "vigencia": "vigente",
  "aplica_a": "transporte",
  "discapacidad": [
   "fisica_movilidad",
   "visual",
   "auditiva"
  ],
  "datos_necesarios": "GTFS (wheelchair_accessible por viaje), registro de flota",
  "automatizable": "parcial",
  "metodo": "GTFS trips.wheelchair_accessible y stops.wheelchair_boarding (Red Movilidad en Santiago); calendario MTT no verificado",
  "estado_verificacion": "verificado_texto_vigente"
 },
 {
  "id": "DG-01",
  "requisito": "Sitios y sistemas web de organos de la Administracion del Estado deben aplicar estandares de accesibilidad (W3C)",
  "parametro": "accesibilidad_web_estado",
  "operador": "presente",
  "valor": "aplicar directrices W3C (la norma no fija version WCAG ni nivel); excluye empresas publicas creadas por ley",
  "unidad": null,
  "norma": "DS 1/2015 SEGPRES",
  "articulo": "arts. 1, 3, 5 y 7",
  "vigencia": "vigente (no derogado segun BCN)",
  "aplica_a": "digital",
  "discapacidad": [
   "visual",
   "auditiva",
   "cognitiva",
   "fisica_movilidad"
  ],
  "datos_necesarios": "URL de sitios de servicios publicos",
  "automatizable": "si",
  "metodo": "auditoria automatica (axe-core/Lighthouse) contra WCAG 2.1/2.2 AA como referencia tecnica, reportando que el umbral legal no esta cuantificado",
  "estado_verificacion": "verificado_texto_vigente"
 },
 {
  "id": "SV-01",
  "requisito": "Atencion preferente y oportuna a personas con discapacidad y cuidadores en instituciones publicas y privadas con atencion de publico",
  "parametro": "atencion_preferente",
  "operador": "presente",
  "valor": true,
  "unidad": null,
  "norma": "Ley 20.422 (mod. Ley 21.768)",
  "articulo": "art. 8 quater",
  "vigencia": "2025-10-02",
  "aplica_a": "servicios",
  "discapacidad": [
   "todas",
   "cuidadores"
  ],
  "datos_necesarios": "reportes de usuarios",
  "automatizable": "no",
  "metodo": "solo reporte ciudadano; infraccion de proveedor = discriminacion arbitraria Ley 19.496 art. 3 c)",
  "estado_verificacion": "verificado_texto_vigente"
 },
 {
  "id": "SV-02",
  "requisito": "Condiciones para comparecer con interprete de lengua de senas o guia interprete",
  "parametro": "interprete_lsch",
  "operador": "presente",
  "valor": true,
  "unidad": null,
  "norma": "Ley 20.422",
  "articulo": "arts. 8 bis, 26, 26 ter",
  "vigencia": "2022-01-03",
  "aplica_a": "servicios",
  "discapacidad": [
   "auditiva",
   "sordoceguera"
  ],
  "datos_necesarios": "oferta de interpretacion por servicio",
  "automatizable": "no",
  "metodo": "catastro declarativo; no hay umbral cuantitativo",
  "estado_verificacion": "verificado_texto_vigente"
 },
 {
  "id": "SA-01",
  "requisito": "Multa por acto u omision arbitraria o ilegal contra derechos de la Ley 20.422 (incluye incumplimiento de accesibilidad)",
  "parametro": "multa_ley_20422",
  "operador": "rango",
  "valor": {
   "utm_min": 10,
   "utm_max": 120,
   "reincidencia": "se duplica",
   "clausura": "posible si no adopta medidas ordenadas",
   "destino": "municipio, programas para PcD de la comuna"
  },
  "unidad": "UTM",
  "norma": "Ley 20.422",
  "articulo": "arts. 57, 58, 59 (procedimiento Ley 18.287 ante JPL)",
  "vigencia": "2010-02-10",
  "aplica_a": "sancion",
  "discapacidad": [
   "todas"
  ],
  "datos_necesarios": "no aplica",
  "automatizable": "si",
  "metodo": "parametro para estimar riesgo legal/costo de no hacer",
  "estado_verificacion": "verificado_texto_vigente"
 },
 {
  "id": "SA-02",
  "requisito": "Infraccion por estacionar en espacio exclusivo para personas con discapacidad sin derecho",
  "parametro": "multa_estacionamiento_pcd",
  "operador": "rango",
  "valor": {
   "calificacion": "grave",
   "utm_min": 1,
   "utm_max": 1.5
  },
  "unidad": "UTM",
  "norma": "Ley 18.290 de Transito (DFL 1/2007) mod. Ley 21.201",
  "articulo": "art. 200 N. 28 y art. 204 N. 2",
  "vigencia": "2020-02-03",
  "aplica_a": "sancion",
  "discapacidad": [
   "fisica_movilidad"
  ],
  "datos_necesarios": "no aplica",
  "automatizable": "si",
  "metodo": "parametro informativo",
  "estado_verificacion": "verificado_texto_vigente"
 },
 {
  "id": "SA-03",
  "requisito": "Multa general por infraccion a la LGUC, OGUC o instrumentos de planificacion",
  "parametro": "multa_lguc",
  "operador": "rango",
  "valor": "0,5% a 20% del presupuesto de la obra; sin presupuesto: 1 a 100 UTM; accion prescribe con la recepcion de la obra",
  "unidad": "% / UTM",
  "norma": "LGUC (DFL 458)",
  "articulo": "arts. 20 y 21",
  "vigencia": "vigente",
  "aplica_a": "sancion",
  "discapacidad": [
   "todas"
  ],
  "datos_necesarios": "presupuesto de obra",
  "automatizable": "si",
  "metodo": "parametro informativo; para accesibilidad la via especifica es Ley 20.422 art. 28 inc. 5 + Titulo VI",
  "estado_verificacion": "verificado_texto_vigente"
 }
]
```
