# 02 — Demografía y distribución territorial de la población con discapacidad en Chile

Agente 02 · AccessChile · Versión 1.0 · Fecha de investigación: 2026-12-05
Archivos de apoyo: `research/scratch/02/` (scripts, muestras y salidas) · `research/data/disability_population_sample.json` (cifras reales por región, multifuente).

Convenciones: **[V]** = lo comprobé yo con una descarga o consulta real; **[L]** = solo lo leí en una fuente secundaria o en un documento sin procesar sus datos; **[NV]** = no verificado. PcD = personas con discapacidad. WG = set corto del Grupo de Washington. Todas las fechas de consulta son 2026-12-05.

---

## 1. Resumen ejecutivo

1. **El Censo 2024 cambia las reglas del juego.** Por primera vez el Censo de Chile incluyó el set corto del Grupo de Washington (ver, oír, caminar o subir escaleras, recordar o concentrarse, autocuidado, comunicarse). Resultado oficial: **1.950.388 PcD de 5 años o más (11,1%)** [V].
2. **Hay datos reales de discapacidad por tipo de dificultad a nivel de manzana censal, no solo proxies.** El INE publicó el 16-12-2025 una base "manzana-entidad" con 189 variables y la cartografía censal (GPKG, GeoParquet y GDB). Incluye `n_discapacidad` y los 6 conteos `n_dificultad_*` para **~197.000 unidades** (160.538 manzanas urbanas o de aldea y 36.494 entidades rurales). Se descargan sin registro desde un bucket público. Validé que la suma por manzanas reproduce el total nacional (1.950.382 de 1.950.388; solo 6 personas suprimidas) [V].
3. **Se puede calcular densidad real de personas con dificultades de movilidad, visión, audición, cognición, autocuidado y comunicación por manzana, zona censal, localidad, distrito, comuna y región.** La resolución efectiva es la manzana urbana: mediana de 61 habitantes [V]. El 1,4% de la población (254.224 personas) está en "contenedores comunales" sin manzana asignable [V]. Proxies como el % de personas de 60+ explican solo el 18,5% de la varianza de la tasa de discapacidad por manzana (25% en el caso de movilidad) [V]: **usar el dato real, no el proxy**.
4. **Las definiciones no son intercambiables.** Censo 2024 y CASEN 2024 usan WG con corte "mucha dificultad o no puede" (11,1% y 10,45%). El III ENDISC/ENDIDE 2022 usa la escala CIF/Encuesta Modelo de Discapacidad de la OMS y da 17,6% en adultos (11,4% severa) [V]. SENADIS declara que el 11,1% del Censo equivale aproximadamente a la discapacidad severa del ENDISC [L]. La Región Metropolitana muestra la mayor discrepancia: 9,9% en el Censo frente a 19,1% en ENDISC (18+).
5. **La dependencia funcional no existe en el Censo.** Fuentes: ENDIDE 2022, con representatividad nacional y regional (9,8% de adultos, 2,7% severa) [V, reproducido con microdatos], y el **Registro Social de Hogares** a nivel de **unidad vecinal** (297.497 personas con dependencia moderada o postradas en nov-2026) [V]. El RSH es un registro administrativo con supresión de celdas de 1-9 y sesgo de inscripción.
6. **El Registro Nacional de la Discapacidad no sirve como denominador.** Según ENDIDE 2022, solo el **11,6%** de los adultos con discapacidad está inscrito en el RND (8,8% en la RM) [V, cálculo propio con microdatos]. En el BIDAT figuran 387.860 personas del RSH inscritas en el RND, con datos a nivel de unidad vecinal (dic-2025) [V].
7. **El gradiente socioterritorial es fuerte.** A nivel comunal, la prevalencia del Censo correlaciona con pobreza por ingresos SAE 2024 (Spearman 0,68) más que con envejecimiento (0,65). Envejecimiento y pobreza juntos explican el 60% de la varianza comunal [V]. La prevalencia va de 4,4% (Lo Barnechea) a 17,0% (Lota) en comunas de 20.000 o más habitantes [V]. En el cuartil más vulnerable del IGVUST la tasa es mayor (15,2%), pero ahí vive solo el 9% de las PcD. En el cuartil menos vulnerable viven 881 mil [V]. Es una tensión clave entre tasa y volumen para priorizar inversión.

**Implicancia para AccessChile:** el MVP puede mostrar, con datos oficiales, cuántas personas con cada tipo de dificultad viven a menos de X metros de una barrera de infraestructura, con resolución de manzana, en todo Chile y sin estimaciones. Es un diferenciador de Impacto y de Creatividad muy difícil de igualar por otros equipos.

## 2. Hallazgos principales

| # | Hallazgo | Evidencia | Estado |
|---|---|---|---|
| H1 | Censo 2024 incluyó el set corto WG; 11,1% (1.950.388) de la población de 5+ tiene discapacidad; 12,6% de las mujeres y 9,6% de los hombres; 32,6% de los mayores de 65 | Nota INE 30-06-2025; tabulado P1-Discapacidad.xlsx | [V] |
| H2 | Por tipo (mucha dificultad o no puede, sobre población de 5+): caminar 5,2% (908.712), ver 4,8% (847.002), recordar 2,8% (498.237), oír 2,3% (399.070), autocuidado 1,7% (302.103), comunicarse 1,1% (199.711) | Servicio ArcGIS INE `CENSO2024_H4_gdb/FeatureServer/1` | [V] |
| H3 | Además, 2,76 millones tienen "algo de dificultad" para ver y 1,31 millones para caminar. Es la población que también se beneficia del diseño universal | P1-Discapacidad.xlsx, hoja 5 | [V] |
| H4 | Base manzana-entidad: 197.032 filas, 189 variables y conteos de discapacidad por tipo. Supresión con "*" en 1 a 13 celdas por variable a nivel nacional | `Base_manzana_entidad_CPV24.csv` | [V] |
| H5 | Regla de control de divulgación: mínimo 4 casos por celda (variables de personas). En la práctica las manzanas tienen al menos 4 personas, y 46.575 manzanas publican entre 1 y 3 PcD | Presentación INE de cartografía; análisis propio | [V] (interpretación: la regla opera sobre la población de la manzana) |
| H6 | La cartografía GPKG ya trae los atributos censales en las capas Manzanas, Zonal, Localidades, Entidades, Aldeas y Límite urbano (EPSG:4674). Las capas Distrital, Comunal, Provincial y Regional traen solo geometría | `Cartografia_censo2024_R15.gpkg` | [V] |
| H7 | Microdatos de personas (parquet, 355 MB) con las preguntas p32a-f y la variable `discapacidad`. Nivel geográfico mínimo: comuna × área urbana/rural. Edad anonimizada en 151.199 casos | Diccionario de variables Censo 2024 | [V] (no descargué el parquet completo) |
| H8 | Hay REDATAM web del Censo 2024 y un archivo `Microdatos_Redatam_Censo2024.zip` (320 MB) | Bucket INE y portal REDATAM | [V] que existen; no ejecuté consultas en REDATAM |
| H9 | ENDISC III / ENDIDE 2022: 17,6% de adultos (2.703.893); 17,0% de la población de 2+; 14,7% de NNA de 2 a 17. Prevalencias regionales de adultos entre 7,8% (Antofagasta) y 22,9% (Ñuble) | Libro III ENDISC, Tablas 5, 6, 9 | [V] (texto extraído del PDF) |
| H10 | ENDIDE 2022: 9,8% de adultos en dependencia (1.498.977), 2,7% severa. Microdatos públicos con región y zona, sin comuna. 22,2% de dependencia en mayores de 60 según el Informe de Cuidados 2024 | Microdatos .dta: reproduje 17,61%, 9,76% y 2,74%. El 22,2% viene del Informe de Cuidados 2024 (MDSF) | [V] (22,2%: [L]) |
| H11 | CASEN 2024 (WG, 5+): 10,45% (1.980.272), error estándar 0,10 pp. Serie: 7,46% (2017), 9,69% (2022). Representatividad nacional, regional y urbano/rural, **no comunal** | `discapacidad_casen_2024.xlsx`, tablas 3 a 5 | [V] |
| H12 | Pobreza comunal SAE 2024 (Fay-Herriot): 345 comunas, con intervalos de confianza; 46 comunas con estimación solo sintética | `sae_ingresos_2024.xlsx`, `sae_multidimensional_2024.xlsx` | [V] |
| H13 | RSH∩RND: 387.860 personas (dic-2025), por tramo de Calificación Socioeconómica, región, comuna y **unidad vecinal** (6.885 UV; 1.371 UV suprimidas como "Valores entre 1 y 9") | CSV `ind_278_202512.csv` | [V] |
| H14 | Dependencia en el RSH: 215.430 moderada + 82.067 postradas = 297.497 (nov-2026), por UV | CSV `ind_427_430_202611.csv` | [V] |
| H15 | Hay polígonos oficiales de unidades vecinales del MDSF (shape 2022, 2023 y 2024; espejo Esri con 6.887 UV) para unir con los datos RSH | BIDAT y ArcGIS | [V] (conteo del espejo; no descargué el shape oficial) |
| H16 | IGVUST (Índice Global de Vulnerabilidad Socioterritorial): mensual, por UV, comuna y región; 18 indicadores en 7 dimensiones, entre ellas "Salud y Dependencia" (incluye el % del RSH con dependencia, discapacidad o necesidad de cuidados) y "Accesibilidad" | Shape oct-2026; metodología MDSF extraída con Croma | [V] |
| H17 | Proyecciones INE base 2024: nacional (abril 2026) y **regional publicada el 30-11-2026** (2002-2050). Comunal base 2024: no la encontré | Nota INE 30-11-2026 | [V] regional (nota); [NV] tabulados xlsx; comunal no encontrada |
| H18 | Envejecimiento: 19,83% de la población censada tiene 60+ (3.664.998); 1.080.204 hogares compuestos solo por personas de 60+ | Base manzana-entidad | [V] |
| H19 | Censo 2017 no incluyó preguntas de discapacidad | Nota SENADIS 17-04-2017 | [L] |
| H20 | ENDIDE 2022: 5,49% de los adultos declara dificultad severa o extrema para "salir a la calle" (variable c13). Es un indicador directo de barreras de entorno | Microdatos ENDIDE, cálculo propio | [V] (estimación puntual) |

## 3. Fuentes verificadas

| Fuente | Organismo | URL exacta | Clas. | Consulta |
|---|---|---|---|---|
| Tabulado Censo 2024 "P1-Discapacidad" (región y comuna, 6 tipos × 4 grados, sexo, edad quinquenal) | INE | https://censo2024.ine.gob.cl/wp-content/uploads/2025/06/P1-Discapacidad.xlsx | A | 2026-12-05 |
| Página de estadísticas Censo 2024 (todos los tabulados) | INE | https://censo2024.ine.gob.cl/estadisticas/ | A | 2026-12-05 |
| Base manzana-entidad Censo 2024 (CSV, 189 variables) | INE | https://storage.googleapis.com/bktdescargascenso2024/Datos_agregados/Base_manzana_entidad_CPV24.zip | A | 2026-12-05 |
| Diccionario base manzana-entidad | INE | https://storage.googleapis.com/bktdescargascenso2024/Datos_agregados/diccionario_variables_glosas_censo2024.xlsx | A | 2026-12-05 |
| Cartografía censal 2024 GPKG (por región y país) | INE | https://storage.googleapis.com/bktdescargascenso2024/Cartografia/GPKG/Cartografia_censo2024_R15.zip (patrón `_R01`…`_R16`, `_Pais`; también `/GEOPARQUET/` y `/GDB/`) | A | 2026-12-05 |
| Listado del bucket de descargas Censo 2024 (1.308 objetos) | INE | https://storage.googleapis.com/bktdescargascenso2024 | A | 2026-12-05 |
| Microdatos Censo 2024 (personas, hogares, viviendas; parquet) | INE | https://storage.googleapis.com/bktdescargascenso2024/viv_hog_per_censo2024.zip | A | 2026-12-05 (solo HEAD: 393.635.173 bytes) |
| Diccionario de microdatos Censo 2024 | INE | https://censo2024.ine.gob.cl/wp-content/uploads/2025/12/diccionario_variables_censo2024.xlsx | A | 2026-12-05 |
| Manual de uso de microdatos | INE | https://censo2024.ine.gob.cl/wp-content/uploads/2025/12/manual_uso_microdatos_censo2024.pdf | B | 2026-12-05 |
| Presentación de cartografía y control de divulgación | INE | https://storage.googleapis.com/bktdescargascenso2024/Datos_agregados/Presentacion_cartografia_base%20manzana_entidad_CPV2024.pdf | B | 2026-12-05 |
| Notas técnicas N5 (indeterminación geográfica) y N6 (no respuesta) | INE | https://storage.googleapis.com/bktdescargascenso2024/Datos_agregados/N6_Nota_tecnica_Tratamiento_no_respuesta_al_item.pdf | B | 2026-12-05 |
| Servicio ArcGIS Censo 2024 H4 (país, región y comuna, indicadores de discapacidad) | INE (org ArcGIS "INE-CHILE") | https://services5.arcgis.com/hUyD8u3TeZLKPe4T/arcgis/rest/services/CENSO2024_H4_gdb/FeatureServer | A | 2026-12-05 |
| Espejo FeatureServer INE_CPV2024 (manzanas, zonas, etc. con todas las variables) | MINVU (republica datos INE) | https://geoide.minvu.cl/server2/rest/services/INE_CPV2024/FeatureServer/8 | A | 2026-12-05 |
| REDATAM Censo 2024 | INE / CELADE | https://redatam.ine.gob.cl/redbin/RpWebEngine.exe/Portal?BASE=CENSO_2024&lang=esp | B | 2026-12-05 (portal responde 200; no consultado) |
| Nota de prensa: 4.ª entrega de resultados (discapacidad) | INE | https://censo2024.ine.gob.cl/censo-2024-aumenta-la-escolaridad-a-121-anos-superando-el-umbral-de-educacion-obligatoria-en-chile/ | B | 2026-12-05 |
| Nota de prensa: base manzana y cartografía (16-12-2025) | INE | https://censo2024.ine.gob.cl/ine-publica-bases-de-datos-a-nivel-de-manzana-y-cartografia-del-censo-de-poblacion-y-vivienda-2024/ | B | 2026-12-05 |
| Libro III ENDISC 2022 | SENADIS | https://www.senadis.gob.cl/descarga/i/7442/documento | B | 2026-12-05 |
| Resultados regionales III ENDISC | SENADIS | https://www.senadis.gob.cl/descarga/i/7208 | B | 2026-12-05 |
| Nota SENADIS sobre Censo 2024 y ENDISC severa | SENADIS | https://www.senadis.gob.cl/sala_prensa/d/noticias/9568/senadis-presenta-los-principales-resultados-del-censo-2024-respecto-a-la-poblacion-con-discapacidad | B | 2026-12-05 |
| Microdatos ENDIDE 2022 (Stata; también SPSS y RData) | MDSF | https://bid-ckan.ministeriodesarrollosocial.gob.cl/dataset/f07a7497-3b7c-42ca-90bd-e5b7d7dcb17c/resource/cbe2759c-c1c3-4e85-8000-3787e4e71cba/download/230630_base_de_datos_endide_2022_adultos_cuidadores_y_nna.dta.dta.zip | B | 2026-12-05 |
| Libro de códigos ENDIDE 2022 | MDSF | https://bid-ckan.ministeriodesarrollosocial.gob.cl/dataset/f07a7497-3b7c-42ca-90bd-e5b7d7dcb17c/resource/9bb635fe-1dcf-48f1-844e-8e084635c1bd/download/230630_libro_de_codigos_base_de_datos_endide-2022_adultos_cuidadores_y_nna.pdf | B | 2026-12-05 |
| Presentación de resultados ENDIDE 2022 (adultos) | MDSF | https://observatorio.ministeriodesarrollosocial.gob.cl/storage/docs/endide/Presentacion_resultados_ENDIDE_2022_Poblacion_adulta_version_mayo_2023.pdf | B | 2026-12-05 (leído en el extracto de búsqueda) |
| Estadísticas CASEN 2024: discapacidad (74 tablas, 2017-2022-2024) | MDSF | https://bid-ckan.ministeriodesarrollosocial.gob.cl/dataset/00c0df1f-a85c-4c6f-959d-e6c1d5305167/resource/28fbd616-50d8-402c-a0a3-656180f07170/download/discapacidad_casen_2024.xlsx | A | 2026-12-05 |
| Estimaciones comunales SAE 2024 (pobreza por ingresos y multidimensional) | MDSF | https://bid-ckan.ministeriodesarrollosocial.gob.cl/dataset/base-de-datos-pobreza-comunal-2024 | D | 2026-12-05 |
| RSH: personas inscritas en el RND, según CSE (dic-2025) | MDSF (BIDAT) | https://bid-ckan.ministeriodesarrollosocial.gob.cl/dataset/ebe9238b-a63f-4b26-936f-2e0ef5387624/resource/d52bb085-102e-4491-a15e-c3846dabf286/download/ind_278_202512.csv | A | 2026-12-05 |
| RSH: personas con dependencia funcional, según CSE (nov-2026) | MDSF (BIDAT) | https://bid-ckan.ministeriodesarrollosocial.gob.cl/dataset/284d542e-899e-41b6-baa5-71ccb7c992bb/resource/f3f79078-7e7d-444c-b23f-cc553ab32c56/download/ind_427_430_202611.csv | A | 2026-12-05 |
| Shape de unidades vecinales del RSH (2022-2024) | MDSF | https://bid-ckan.ministeriodesarrollosocial.gob.cl/dataset/65358355-8f0c-4f9b-98fb-3a7ee5435387/resource/b8b93fc2-1a58-4b87-84e4-824a450ce3f4/download/unidades-vecinales_2024.zip | A | 2026-12-05 (metadatos; no descargado) |
| Espejo Esri: Unidades Vecinales 2024 | Esri Chile (fuente MDSF) | https://services.arcgis.com/r7t1P5pnkoOLRdhr/arcgis/rest/services/Unidades_Vecinales___2024/FeatureServer | C | 2026-12-05 |
| IGVUST comunal oct-2026 (shape) | MDSF (SIVUST) | https://bid-ckan.ministeriodesarrollosocial.gob.cl/dataset/6790faa1-c377-4913-bee1-080e745df64b/resource/79321a0e-d1b1-4bfc-8478-e21ef6787363/download/202610_igvust_comunal_cuartil.zip | D | 2026-12-05 |
| Informe metodológico SIVUST (ene-2026) | MDSF | https://bid-ckan.ministeriodesarrollosocial.gob.cl/dataset/8923ba6a-cd0a-4a68-b60c-47d024e5b97b/resource/8982bfd9-d37e-4be1-be6e-c87e51acad8d/download/informe-metodologico-sivust-2025-actualizado-a-enero-2026.pdf | B | 2026-12-05 (vía Croma `extract_markdown`) |
| Proyecciones base 2024, nivel regional (nota y PDF) | INE | https://www.ine.gob.cl/sala-de-prensa/prensa/general/noticia/2026/11/30/estimaciones-y-proyecciones-de-poblaci%C3%B3n-base-2024-todas-las-regiones-del-pa%C3%ADs-tendr%C3%ADan-crecimiento-total-negativo-hacia-2050 | B | 2026-12-05 |
| Proyecciones comunales base 2017 (2002-2035), vigentes hasta su reemplazo | INE | https://www.ine.gob.cl/estadisticas-por-tema/demografia-y-poblacion/estimaciones-y-proyecciones-de-poblacion | B | 2026-12-05 [L] (no descargadas) |
| II ENDISC 2015 | SENADIS | https://observatorio.ministeriodesarrollosocial.gob.cl/storage/docs/endisc/2015/Libro_Resultados_II_Estudio_Nacional_de_la_Discapacidad.pdf | B | 2026-12-05 [L] |
| I ENDISC 2004 | FONADIS | Sin URL primaria verificada; cifra 12,9% citada por U. de Chile: https://web.uchile.cl/archivos/VAEC/Informes/InclusionDiscapacidad2016/files/assets/basic-html/page-18.html | E | 2026-12-05 [L] |
| Índice de Prioridad Social RM 2024 | SEREMI MDSF RM | https://nubeinversiones.cl/webnube/wp-content/uploads/2024/04/INDICE-DE-PRIORIDAD-SOCIAL-2024.pdf | B | 2026-12-05 [L] (solo RM) |
| Estadísticas del RND directamente desde Registro Civil o COMPIN | Registro Civil / MINSAL | No localizadas | E | 2026-12-05 |

## 4. Datos efectivamente disponibles

### 4.1 Matriz fuente × nivel geográfico

Leyenda de variables: M = movilidad (caminar o subir escaleras), V = visión, A = audición, C = cognición (recordar o concentrarse), AC = autocuidado, CO = comunicación, D = indicador global de discapacidad, DEP = dependencia, E = edad (al menos 60+). "—" = no disponible.

| Fuente (año) | País | Región | Provincia | Comuna | Ciudad / localidad / entidad | Distrito censal | Zona censal | Manzana | Unidad vecinal |
|---|---|---|---|---|---|---|---|---|---|
| Censo 2024 tabulado P1 | M V A C AC CO D, E quinquenal, sexo, 4 grados | ídem | Agregable (las filas comunales traen código de provincia) | ídem región (346 comunas) | — | — | — | — | — |
| Censo 2024 base manzana-entidad y GPKG | M V A C AC CO D E(60+) | agregable | agregable | agregable | **Sí** (capas Localidades, Entidades, Aldeas, Límite urbano con atributos) | agregable (ID_DISTRITO; capa Distrital solo con geometría) | **Sí** (capa Zonal con atributos; solo urbano) | **Sí** (M V A C AC CO D, E 60+, hogares solo de 60+). Sin cruce tipo × edad | Agregable por intersección espacial con el shape de UV del MDSF [NV en la práctica] |
| Censo 2024 microdatos | M V A C AC CO D × edad simple × sexo × educación, etc. | Sí | Sí | **Sí (comuna × urbano/rural)** | — | — | — | — | — |
| Censo 2024 REDATAM web | Igual que microdatos (procesamiento en línea) | Sí | Sí | Sí | [NV] si baja de comuna | [NV] | [NV] | [NV] | — |
| ArcGIS INE H4 | D y 6 tipos (n y %), edad en 3 tramos, sexo | Sí | — | Sí (con geometría) | — | — | — | — | — |
| ENDIDE 2022 / III ENDISC | D (CIF, grados), DEP (grados), 23 dificultades CIF (c2-c24), condiciones de salud (c26), inscripción RND | **Sí (adultos 18+ y 60+)** | — | — (no hay variable de comuna en la base pública) | urbano/rural | — | — | — | — |
| CASEN 2017 / 2022 / 2024 | D (WG) y 6 tipos × grado (nacional) | Sí | — | **No representativa** (comunas no son dominio de estudio) | urbano/rural | — | — | — | — |
| SAE MDSF 2024 | — (pobreza) | — | — | Pobreza por ingresos y multidimensional | — | — | — | — | — |
| RSH ∩ RND (BIDAT) | D (inscritos) por tramo CSE y sexo | Sí | — | Sí | — | — | — | — | **Sí** (supresión 1-9) |
| RSH dependencia (BIDAT) | DEP (moderada, postrados) por tramo CSE | Sí | — | Sí | — | — | — | — | **Sí** (supresión 1-9) |
| IGVUST (SIVUST) | Índice compuesto (incluye dependencia/discapacidad del RSH) | Sí | — | Sí | — | — | — | — | **Sí** |
| Proyecciones INE base 2024 | E (sexo × edad simple) | Sí (publicada 30-11-2026) | — | No publicada [NV] | urbano/rural [L] | — | — | — | — |

### 4.2 Matriz variable × fuente × año (resumen)

| Variable | Censo 2024 | CASEN | ENDIDE / ENDISC | RSH (registro) |
|---|---|---|---|---|
| Movilidad | `p32c` / `n_dificultad_mover`: manzana | 2017, 2022, 2024 (WG) nacional y regional | c4 caminar, c9 moverse en la casa, c13 salir a la calle, c21 equilibrio (2022) | — |
| Visión | `p32a` / `n_dificultad_ver`: manzana | ídem | c2; condiciones c26_1-2 (ceguera, pérdida de visión) | — |
| Audición | `p32b` / `n_dificultad_oir`: manzana | ídem | c3; c26_3-5 (sordera, sordoceguera) | — |
| Cognición | `p32d` / `n_dificultad_cogni`: manzana | ídem | c5; condiciones (demencia, TEA, Down, etc.) | — |
| Autocuidado | `p32e` / `n_dificultad_cuidado`: manzana | ídem | c6-c8 | — |
| Comunicación | `p32f` / `n_dificultad_comunic`: manzana | ídem | c20 llamadas; NNA n33 | — |
| Discapacidad global | `discapacidad` / `n_discapacidad`: manzana | Sí | `disc_adulto`, `disc_grado_adulto`, `disc_nna` | Inscripción en el RND: UV |
| Dependencia | — | Informe Dependencia y Cuidados CASEN 2024 (mayo 2026) [L] | `depen_adulto`, `depen_grado_adulto`, `depen_edpm` | Moderada / postrados: UV, mensual |
| Edad | Edad simple (microdatos); 7 tramos y 60+ por manzana | Sí | Sí | Por tramo CSE, no por edad en estos CSV |
| Año | 2024 (abril-julio) | 2017, 2022, 2024 | 2022 (anteriores: 2015, 2004) | Mensual (2016 a nov-2026) |

## 5. Pruebas de acceso realizadas

Todas el 2026-12-05 desde esta máquina. Scripts en `research/scratch/02/`.

| # | Comando / consulta | Resultado real |
|---|---|---|
| 1 | `curl -sL https://censo2024.ine.gob.cl/estadisticas/` y extracción de enlaces .xlsx | 200; 20 tabulados, entre ellos `P1-Discapacidad.xlsx` |
| 2 | `curl -o P1-Discapacidad.xlsx https://censo2024.ine.gob.cl/wp-content/uploads/2025/06/P1-Discapacidad.xlsx` | 200, 581.552 bytes; 6 hojas + nota; procesado con `parse_censo_p1.py` → 16 regiones y 346 comunas |
| 3 | WP REST `https://censo2024.ine.gob.cl/wp-json/wp/v2/media?search=diccionario` | 200; `diccionario_variables_censo2024.xlsx` y manual de microdatos |
| 4 | `curl -sI https://storage.googleapis.com/bktdescargascenso2024/viv_hog_per_censo2024.zip` | 200, content-length 393.635.173, last-modified 13-12-2025 |
| 5 | `curl https://storage.googleapis.com/bktdescargascenso2024?max-keys=1000[&marker=…]` (2 páginas) | Listado XML: 1.308 objetos (GPKG, GeoParquet y GDB por región; bases agregadas; REDATAM; microdatos) → `gcs_listing_full.tsv` |
| 5b | Primer intento de listado con `urllib` en Python | **Error**: `URLError <urlopen error [Errno -3] Temporary failure in name resolution>`; reintento con curl OK |
| 6 | Descarga `Datos_agregados/Base_manzana_entidad_CPV24.zip` | 200, 25.468.009 bytes → CSV de 115,9 MB, 197.032 filas; `analyze_manzana.py` |
| 7 | Descarga `Cartografia/GPKG/Cartografia_censo2024_R15.zip` (Arica y Parinacota) | 200, 4.734.850 bytes; 10 capas (Manzanas 3.377, Zonal 72, Distrital 37…), EPSG:4674 |
| 8 | `density_arica.py` (geopandas, reproyección a EPSG:32719) | Densidades por manzana y zona de Arica (ver §6) |
| 9 | `GET geoide.minvu.cl/server2/rest/services/INE_CPV2024/FeatureServer/8?f=json` | 200; capa "Manzanas", maxRecordCount 2000, ~230 campos incluidos `n_dificultad_*` |
| 10 | `…/FeatureServer/8/query?where=CUT=15101&outFields=MANZENT,n_per,n_discapacidad,n_dificultad_mover,n_edad_60_mas&returnGeometry=false&resultRecordCount=3&f=json` | 200; 3 registros reales, `exceededTransferLimit: true` |
| 11 | `…/FeatureServer/8/query?where=1=1&outStatistics=[sum n_discapacidad]` | 1.669.974 (solo manzanas urbanas y de aldea; excluye entidades rurales y contenedores) |
| 12 | ArcGIS `sharing/rest/search?q=owner:publicaciones_geodatos censo 2024` | 56 ítems del INE: web maps "Censo 2024_Discapacidad", "Personas mayores · Censo 2024", servicios H2/H3/H4 |
| 13 | `GET services5.arcgis.com/hUyD8u3TeZLKPe4T/…/CENSO2024_H4_gdb/FeatureServer?f=json` | Capas 0 COMUNA, 1 PAIS, 2 REGION con campos `dis_*`; org = "Instituto Nacional de Estadísticas" (urlKey INE-CHILE) |
| 14 | `…/FeatureServer/0/query?outFields=CUT,REGION,COMUNA,dis_*` | **Error 400**: `'outFields' parameter is invalid` (no acepta comodín parcial). Con la lista explícita de campos: 200, 346 comunas |
| 15 | REDATAM `GET …/RpWebEngine.exe/Portal?BASE=CENSO_2024` | 200 (7.478 bytes, frameset/JS). No automatizable con curl; no se ejecutaron consultas |
| 16 | CKAN `bid-ckan…/api/3/action/package_show?id=estadisticas-casen-2024` | 200; 15 recursos XLSX, entre ellos `discapacidad_casen_2024.xlsx` (446.657 bytes) |
| 17 | CKAN `package_search?q=discapacidad` | 67 datasets (RSH∩RND 2016-2025, ENDISC 2015, ENDIDE 2022, etc.) |
| 18 | Descarga `ind_278_202512.csv` (RSH∩RND) con `--max-time 60` | **Truncado**: 2.506.752 de 4.829.283 bytes (solo regiones 1-9). Lo detecté por el content-length y lo redescargué completo: 7.229 filas, 16 regiones, 345 comunas, 6.885 UV |
| 19 | Descarga `ind_427_430_202611.csv` (dependencia RSH) | 1.er intento truncado (2.981.888 de 14.011.821); 2.º intento en segundo plano completo; 7.198 filas |
| 20 | Descarga microdatos ENDIDE .dta.zip | 1.er intento: **curl exit 18** (archivo parcial, 1.671.168 bytes). Con reanudación `-C -`: completo (10.981.270); 1.394 variables |
| 21 | `endide_regional.py` (pandas `read_stata`, ponderado por `fexp`) | Nacional 17,61% discapacidad, 9,76% dependencia, 2,74% severa: **igual a las cifras oficiales** |
| 22 | CKAN `package_show?id=base-de-datos-pobreza-comunal-2024` + descarga de 3 XLSX | 200; SAE ingresos (60.618 bytes) y multidimensional (56.485 bytes), 345 comunas |
| 23 | Descarga IGVUST comunal oct-2026 | 8 reanudaciones (`-C -`) hasta 82.025.558 bytes; shapefile de 346 comunas, EPSG:3857 |
| 24 | Croma `extract_markdown` sobre el PDF metodológico SIVUST | OK, ~309.000 caracteres → `sivust_metodologia_croma.md` |
| 25 | `webfetch` (nativo) sobre el PDF del IGVUST | Devolvió el binario del PDF sin extraer texto (no útil) |
| 26 | `curl` página de proyecciones INE + nota 30-11-2026 | 200; enlaces a PDF regional base 2024; no encontré xlsx comunal base 2024 |
| 27 | `pdftotext` | **No instalado** (`which pdftotext` exit 1); usé `pypdf` |
| 28 | Unión INE ArcGIS ↔ tabulado por nombre de región | Mi primer emparejamiento asignó Los Ríos a Los Lagos (bug propio, detectado por diferencia 12,2 vs 11,0). Corregido con emparejamiento exacto y aserción de conteos iguales en las 16 regiones |

## 6. Ejemplos reales

### 6.1 Prevalencia por región (Censo 2024, población de 5+, porcentaje oficial INE)

Fuente: servicio ArcGIS INE H4 (capa 2) y P1-Discapacidad.xlsx, consultados el 2026-12-05. Movilidad = caminar o subir escaleras; tipos calculados por INE (dis_22_por_*).

| Región | PcD 5+ | % disc. | % movilidad | % visión | % audición | % cognición | % autocuidado | % comunic. |
|---|---|---|---|---|---|---|---|---|
| Arica y Parinacota | 23.875 | 10,4 | 4,5 | 4,6 | 2,2 | 2,7 | 1,6 | 1,2 |
| Tarapacá | 32.671 | 9,5 | 3,9 | 4,3 | 1,7 | 2,4 | 1,4 | 1,1 |
| Antofagasta | 49.876 | 8,3 | 3,4 | 3,8 | 1,7 | 2,0 | 1,3 | 1,0 |
| Atacama | 29.182 | 10,3 | 4,5 | 4,8 | 2,1 | 2,3 | 1,5 | 1,1 |
| Coquimbo | 86.646 | 11,0 | 4,9 | 4,7 | 2,2 | 2,8 | 1,7 | 1,2 |
| Valparaíso | 210.218 | 11,7 | 5,6 | 4,8 | 2,4 | 3,0 | 1,9 | 1,2 |
| Metropolitana | 694.469 | 9,9 | 4,5 | 4,1 | 2,0 | 2,7 | 1,5 | 1,0 |
| O'Higgins | 118.376 | 12,6 | 6,2 | 5,5 | 2,6 | 3,1 | 1,9 | 1,2 |
| Maule | 139.705 | 13,1 | 6,5 | 5,9 | 2,7 | 3,1 | 2,0 | 1,3 |
| Ñuble | 74.711 | 15,3 | 7,6 | 7,0 | 3,1 | 3,9 | 2,3 | 1,4 |
| Biobío | 198.990 | 13,0 | 6,2 | 5,7 | 2,7 | 3,3 | 2,1 | 1,3 |
| La Araucanía | 127.007 | 13,3 | 6,2 | 6,3 | 3,0 | 3,2 | 2,1 | 1,3 |
| Los Ríos | 46.185 | 12,2 | 5,8 | 5,4 | 2,6 | 2,9 | 1,9 | 1,3 |
| Los Lagos | 93.441 | 11,1 | 5,0 | 5,0 | 2,4 | 2,6 | 1,7 | 1,2 |
| Aysén | 10.321 | 10,8 | 4,5 | 5,2 | 2,3 | 2,4 | 1,4 | 1,1 |
| Magallanes | 14.715 | 9,3 | 4,3 | 3,7 | 1,9 | 2,2 | 1,5 | 1,0 |
| **País** | **1.950.388** | **11,1** | **5,2** | **4,8** | **2,3** | **2,8** | **1,7** | **1,1** |

Nota: el INE calcula el % sobre la población de 5+ que respondió (excluye 97.995 casos de no respuesta en la variable `discapacidad`). Si se usa el total de 5+ como denominador (17.609.739), el resultado nacional es 11,08%. Ambos valores están en el JSON.

### 6.2 Misma región, cuatro fuentes (no comparables entre sí; ilustra el efecto de las definiciones)

| Región | Censo 2024 (WG, 5+) | CASEN 2024 (WG, 5+; ±1,96 EE) | ENDISC III 2022 (CIF, 18+) | RSH∩RND dic-2025 (personas) | Dependencia RSH nov-2026 |
|---|---|---|---|---|---|
| Metropolitana | 9,9% | 9,79% (±0,39) | 19,1% (severa 12,4%) | 93.361 | 110.649 |
| Ñuble | 15,3% | 16,75% (±1,02) | 22,9% (severa 16,6%) | 19.394 | 10.344 |
| Antofagasta | 8,3% | 8,41% (±0,65) | 7,8% (severa 5,1%) | 13.723 | 6.518 |
| Magallanes | 9,3% | 7,90% (±0,95) | 9,3% (severa 6,0%) | 4.927 | 2.075 |

Lectura: Censo y CASEN (misma definición WG) son cercanos, aunque no siempre dentro del margen de error de CASEN (por ejemplo Ñuble 15,3 frente a 16,75 ±1,02; Magallanes 9,3 frente a 7,9 ±0,95). La equivalencia "Censo ≈ ENDISC severa" (11,1 frente a 11,4 a nivel nacional) **no se sostiene región por región**: la severa del ENDISC (18+) queda por debajo del Censo (5+) en Antofagasta (5,1 frente a 8,3) y Magallanes (6,0 frente a 9,3), y por encima en la RM (12,4 frente a 9,9) y Ñuble (16,6 frente a 15,3). Los universos de edad también difieren (18+ frente a 5+).

### 6.3 Comunas (Censo 2024, población de 5+)

- Prevalencia más alta (comunas de 20.000 o más habitantes de 5+): Lota 17,0% (6.499 PcD), Carahue 16,8%, Laja 16,7%, Collipulli 16,5%, Cartagena 16,3%.
- Prevalencia más baja: Lo Barnechea 4,4%, Vitacura 4,6%, Las Condes 5,5%, Providencia 6,2%, Ñuñoa 6,7%.
- Mayor número absoluto: Puente Alto 58.502 (25.574 con dificultad para caminar), Maipú 46.354, La Florida 35.839, Viña del Mar 34.458, Valparaíso 33.565.
- Rango comunal completo: 1,67% a 22,55% (incluye comunas muy pequeñas).

Fuente: `scratch/02/censo2024_discapacidad_comunal.csv`, derivado de P1-Discapacidad.xlsx, hojas 2 y 6.

### 6.4 Densidad real por zona censal (Arica, CUT 15101)

Cálculo propio con la capa `Zonal_CPV24` del GPKG del INE, reproyectada a UTM 19S. Datos de zona, no de manzana, para no exponer unidades pequeñas.

- 71 zonas urbanas; mediana de 2.643 habitantes por zona; mediana de 435 personas con dificultad para caminar por km²; máximo 988 por km².
- Zona con mayor densidad de movilidad reducida (ID_ZONA 1510111…): 1.778 habitantes, 504 de 60+, 242 PcD (13,6%), 124 con dificultad para caminar y 106 para ver, en 0,125 km² (988 por km²).
- A nivel de manzana (3.340 manzanas): mediana de 359 personas con dificultad para caminar por km² y p99 de 2.570 por km². La tasa de PcD por manzana va de 0% a 54%.
- Correlación de conteos por manzana en Arica: `n_discapacidad` vs `n_edad_60_mas` r = 0,81; `n_dificultad_mover` vs `n_discapacidad` r = 0,91.

### 6.5 Validez de los proxies (todo Chile, 153.383 manzanas o entidades con 30 o más personas)

- La tasa de discapacidad por manzana tiene mediana de 10,7% (p10 3,6%, p90 20,0%).
- Correlación de la tasa de discapacidad con el % de 60+: r = 0,43 (R² 0,185). En movilidad: r = 0,50 (R² 0,25).
- Razón nacional n_discapacidad / n_60+ = 0,532.
- Nivel comunal (346 comunas): % de 60+ solo explica R² 0,385; % de 60+ más pobreza SAE explica R² 0,60.

Conclusión: estimar la discapacidad con la edad pierde la mayor parte de la variación local. Hoy no hace falta, porque existe el dato real por manzana.

### 6.6 Indicadores ENDIDE 2022 calculados con los microdatos (puntuales, sin error de diseño)

Nacional: 11,6% de los adultos con discapacidad está inscrito en el RND. Un 5,49% de los adultos tiene dificultad severa o extrema para salir a la calle.

Por región, % inscrito en el RND entre adultos con discapacidad: RM 8,8%, Maule 8,5%, Atacama 10,3% y Antofagasta 21,6%. Dependencia: Ñuble 13,1%, Los Ríos 11,6% y Antofagasta 4,5%. Detalle en `scratch/02/endide2022_estimaciones_regionales_agente.json` y en el JSON de datos.

## 7. Cobertura geográfica

- **Censo 2024:** cobertura nacional completa, residentes habituales (metodología de derecho), incluidas viviendas colectivas y personas en situación de calle. En la base manzana-entidad hay 160.282 manzanas urbanas, 8.013 de aldea y el resto entidades rurales. 385 "contenedores comunales" agrupan 254.224 personas (1,4%) sin manzana asignable por indeterminación geográfica. En la mitad de las comunas ese porcentaje es menor a 0,95%, pero llega a 15,8% en Colchane (1403) y es 100% en Antártica (12202). Las zonas censales existen solo en el área urbana; en el área rural la unidad fina es la entidad o la localidad.
- **ENDIDE / ENDISC:** nacional y regional (16 regiones) para adultos; solo nacional para NNA. Muestra de 35.536 personas de 2+. Sin comuna.
- **CASEN 2024:** 78.654 hogares en 335 comunas [L]. Representativa nacional, regional y urbano/rural. Las cifras comunales directas no son confiables (CV alto). Para pobreza comunal existe SAE.
- **RSH / BIDAT:** 16 regiones, 345 comunas y ~6.850-6.885 unidades vecinales. Cubre a la población inscrita en el RSH; la cobertura reportada es de alrededor del 85% de la población nacional [L, SUBDERE]. Supresión de celdas de 1-9 a nivel de UV.
- **Códigos territoriales:** el Censo 2024 usa CUT de 4-5 dígitos (346 comunas, incluida Antártica). SAE y RSH usan 345 (sin Antártica). La Región de Ñuble (16) existe desde 2018. ENDISC II (2015) es anterior a esa división, y CASEN 2017 aparece ya recodificada con Ñuble en las tablas 2024 [V]. Los identificadores de manzana (MANZENT, 13-14 dígitos) son nuevos en 2024; la compatibilidad con las manzanas de 2017 no está verificada (existe el campo `MZ_BASE_CENSO`, de significado [NV]).

## 8. Limitaciones

1. **Definición WG:** el set corto captura limitaciones funcionales severas, autodeclaradas o declaradas por un informante del hogar, en personas de 5+. Subestima la discapacidad psicosocial, intelectual leve, neurodivergente y la discapacidad en menores de 5 años, y no mide barreras del entorno. SENADIS lo advierte expresamente [L].
2. **Sin cruce tipo × edad por manzana:** la base manzana-entidad tiene conteos por tipo y edad por separado, no cruzados. Ese cruce solo existe a nivel comuna × área en los microdatos.
3. **Tipos no excluyentes:** una persona puede contar en varias dificultades. La suma de los 6 tipos (3,15 millones) supera las 1,95 millones de PcD.
4. **Privacidad:** se publican manzanas con 1-3 PcD (46.575). Aunque son datos agregados oficiales, mostrarlos manzana por manzana en un mapa público tiene riesgo de reidentificación en manzanas pequeñas. Ver §10.
5. **Desfase temporal:** el Censo se levantó entre abril y julio de 2024. No hay actualización intercensal de discapacidad bajo la comuna. Las proyecciones base 2024 existen a nivel regional por sexo y edad; la comunal no la encontré.
6. **No respuesta:** 97.995 personas (0,56%) sin dato de discapacidad; entre 98.880 y 104.943 según la pregunta. El INE imputó sexo y edad, no las preguntas de discapacidad [L, nota N6].
7. **Registros administrativos (RND, RSH):** miden inscripción, no prevalencia. Hay sesgo hacia hogares vulnerables (la mayoría de los inscritos en el RND está en el tramo CSE 0-40%: 284.584 de 387.860). La subcobertura del RND es enorme (11,6% de los adultos con discapacidad).
8. **ENDIDE regional:** n muestral de 900 a 6.600 por región. Mis cifras regionales de dependencia e inscripción no traen error estándar de diseño (no apliqué estrato ni UPM), y no son cifras oficiales publicadas.
9. **REDATAM** no fue probado (interfaz web con frames y JavaScript). No sé si permite bajar de comuna.
10. **Servidor BIDAT inestable:** corta descargas largas (3 truncamientos silenciosos detectados). Cualquier pipeline debe verificar content-length o usar reanudación.
11. **Espejo MINVU:** es un republicador oficial de los datos del INE, pero sin garantía de sincronía. Para producción conviene descargar del bucket del INE.
12. **IGVUST y SAE son modelos (clase D):** traen intervalos de confianza (SAE) o ponderadores factoriales (IGVUST); no son mediciones directas.

## 9. Oportunidades de innovación

1. **"Personas afectadas por barrera":** para cada cruce, paradero, rampa faltante o edificio público, calcular cuántas personas con dificultad para caminar o ver viven en un radio de 400 m (o de 5-10 minutos a pie), usando conteos reales por manzana. Esto convierte un catastro de infraestructura en impacto social cuantificado (Impacto 35%).
2. **Mapa por tipo de discapacidad, no solo silla de ruedas:** capas separadas para visión (pavimento podotáctil, semáforos sonoros), audición (señalética visual), cognición (señalética simple), movilidad y autocuidado. El dato existe por manzana para los 6 dominios.
3. **Índice "necesidad × vulnerabilidad":** combinar la densidad de PcD por tipo (Censo) con IGVUST o pobreza SAE para priorizar inversión, mostrando ambos ejes (tasa y volumen) en lugar de un único puntaje opaco.
4. **"Algo de dificultad" como demanda de diseño universal:** 2,76 millones tienen algo de dificultad para ver y 1,31 millones para caminar. Sirve para argumentar beneficio amplio (personas mayores, cuidadores, movilidad temporal).
5. **Capa de dependencia y cuidados:** dependencia RSH por UV (mensual) y hogares solo de personas de 60+ por manzana (1,08 millones de hogares) para planificar accesibilidad de centros de salud, CESFAM y transporte de apoyo.
6. **Brecha de registro:** comparar las PcD del Censo con las inscritas en el RND por comuna o UV (cobertura del registro). Hay brechas muy grandes, por ejemplo en la RM. Sirve como insumo para SENADIS y municipios.
7. **Proyección 2026-2035:** aplicar tasas de discapacidad por edad (microdatos, por comuna × área) a las proyecciones INE base 2024 por edad para estimar el crecimiento de la demanda por envejecimiento, con incertidumbre explícita.

## 10. Recomendaciones para el MVP

**Datos núcleo (prioridad 1, todo clase A, sin claves ni registro):**
1. `Base_manzana_entidad_CPV24` + GPKG o GeoParquet por región (empezar con RM, Valparaíso y Biobío). Columnas: `MANZENT, ID_ZONA, ID_DISTRITO, CUT, AREA_C, n_per, n_edad_60_mas, n_discapacidad, n_dificultad_{ver,oir,mover,cogni,cuidado,comunic}, n_hog_60`.
2. Tabulado P1-Discapacidad (región y comuna, con grado "algo de dificultad").
3. CASEN 2024 discapacidad (contexto socioeconómico regional, con error estándar) y SAE 2024 (pobreza comunal).
4. RSH dependencia por UV y shape de UV del MDSF (capa de cuidados).

**Método de densidad recomendado (transparente):**
- *Nivel 0 (dato observado):* conteo por manzana o zona / área (km²). Mostrar por defecto a nivel de **zona censal (urbano) y entidad o localidad (rural)**, o en una grilla hexagonal H3 res 9 (~0,1 km²) con regla de supresión **k ≥ 10 PcD** por celda visible. Agregar vecinos si no se cumple. La manzana se usa solo para cálculos internos (por ejemplo, población afectada en un radio), nunca para mostrar puntos.
- *Nivel 1 (dasimétrico, opcional):* redistribuir los conteos de manzana a la huella de edificios residenciales (OSM o catastro; agente 08) para estimar población a menos de X metros de una barrera. Incertidumbre: la ubicación dentro de la manzana es desconocida. Reportar resultados como rangos (mínimo y máximo según asignación) y nunca a nivel de edificio individual.
- *Nivel 2 (actualización temporal):* PcD(t, manzana) = Σ_edad tasa_comuna×área(edad, tipo, 2024) × población_manzana(edad, 2024) × factor_regional(edad, t / 2024) de las proyecciones base 2024. Incertidumbre: supone tasas constantes por edad; la población por manzana solo trae 7 tramos de edad. Reportar el resultado como "estimado (clase D)" con banda de ±X% calibrada contra CASEN 2024 regional (EE de 0,2-0,6 pp).
- *Dependencia por zona o manzana:* no hay dato observado bajo la UV. Si se requiere, usar dependencia RSH por UV (observada, registro) o un modelo SAE Fay-Herriot con ENDIDE regional y covariables censales (tasa de autocuidado del Censo, % de 60+, pobreza). Rotularlo como estimación con intervalos.

**Reglas de producto:**
- Rotular siempre la definición: "Censo 2024, set corto WG: mucha dificultad o no puede". No mezclar en un mismo indicador con ENDISC (17,6%).
- Mostrar cobertura e incertidumbre: % de población en contenedor comunal por comuna, no respuesta y fecha del dato.
- No geolocalizar personas ni mostrar manzanas pequeñas. No cruzar el RND o el RSH con direcciones.
- Pipeline robusto: verificar content-length y usar reanudación al descargar desde el BIDAT; preferir el bucket del INE antes que los espejos.

**Por qué gana puntos:** Impacto (personas reales afectadas por cada barrera), Creatividad (6 tipos de discapacidad, tasa frente a volumen, brecha de registro), Funcionalidad (datos nacionales listos), Implementación técnica (GeoParquet y FeatureServer existentes, joins por MANZENT o CUT).

## 11. Preguntas que todavía deben investigarse

1. ¿REDATAM web del Censo 2024 permite tabular por zona, distrito o manzana? ¿Permite cruzar tipo de dificultad × edad bajo la comuna? (No probado.)
2. Significado exacto de `MZ_BASE_CENSO` y si permite comparar manzanas de 2017 y 2024.
3. ¿Cuándo publicará el INE las proyecciones comunales base 2024? Ubicar los tabulados xlsx regionales base 2024 (solo vi la nota y los PDF).
4. Estadísticas oficiales del RND directamente desde Registro Civil o COMPIN (totales por región, tipo de discapacidad y grado). No localizadas; solo existe el cruce con el RSH en el BIDAT.
5. Informe "Dependencia y Cuidados" CASEN 2024 (mayo 2026): ¿trae dependencia regional con una definición comparable a ENDIDE? (Solo leí su existencia.)
6. Error estándar de diseño para mis estimaciones regionales de ENDIDE (estrato y UPM disponibles en la base): calcular antes de publicarlas.
7. Validar el método dasimétrico con edificios (cruce con el agente 08) en una comuna piloto.
8. ¿Existen datos MINSAL de PcD atendidas en APS (programa de rehabilitación) o de pensiones de invalidez (IPS/SUSESO) a nivel comunal, útiles como validación cruzada?
9. Censo 2002: ¿qué preguntó sobre discapacidad y a qué nivel geográfico está disponible? [NV]
10. ¿Las capas Distrital y Comunal del GPKG nacional también vienen solo con geometría (como en R15)? Verificar en el GPKG país.

---

### Notas para otros agentes

- **03 (tipos de discapacidad):** el Censo trae 6 dominios WG por manzana. ENDIDE trae 23 dificultades CIF (c2-c24) y 45 condiciones de salud (c26: TEA, Down, demencia, lesión medular, sordoceguera…) a nivel regional.
- **06 (calles y movilidad):** la base manzana-entidad trae `n_transporte_camina`, `n_transporte_publico`, etc. ENDIDE c13 (dificultad para salir a la calle: 5,5% severa o extrema) es un indicador directo de barreras del entorno.
- **07 (inversión) y 11 (optimización):** usar el IGVUST (UV, mensual) y la SAE 2024 como eje de vulnerabilidad. Ojo con la tensión tasa-volumen: el cuartil más vulnerable del IGVUST tiene 15,2% de prevalencia pero 168.838 PcD; el menos vulnerable tiene 9,7% y 880.791 PcD.
- **08 (satélites y visión):** se necesitan huellas de edificios residenciales para el método dasimétrico manzana → edificio.
- **10 (APIs):** FeatureServer del INE `services5.arcgis.com/hUyD8u3TeZLKPe4T/.../CENSO2024_H4_gdb` (país, región, comuna) y espejo MINVU `geoide.minvu.cl/server2/rest/services/INE_CPV2024/FeatureServer/0-9` (manzanas y zonas, maxRecordCount 2000, consultas estadísticas habilitadas). Bucket público `storage.googleapis.com/bktdescargascenso2024`. CKAN del BIDAT con `package_show`.
- **12 (producto y UX):** aplicar la regla de privacidad k ≥ 10 en la visualización y rotular definiciones y fechas.

### Supuestos documentados

- "Movilidad" = pregunta WG "caminar o subir escaleras". "Cognición" = "recordar o concentrarse". "Comunicación" = "hablar o comunicarse en su idioma habitual".
- Consideré confiable el espejo MINVU porque sus campos y valores coinciden con la base del INE (por ejemplo, MANZENT 15101011001004: 131 personas, 12 PcD en ambas).
- Interpreté la regla de "frecuencia mínima 4" del INE como aplicada a la población de la manzana, porque observé manzanas con 1-3 PcD publicadas y ninguna manzana con 1-3 personas.
- No encontré en las páginas consultadas instrucciones dirigidas a agentes. Solo código JavaScript irrelevante en el portal REDATAM.
