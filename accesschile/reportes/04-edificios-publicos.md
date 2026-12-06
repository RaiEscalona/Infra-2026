# 04 — Edificios públicos: catastros georreferenciados y evidencia de accesibilidad

Agente 04 · AccessChile · Investigación del 2026-12-05 · Versión 1.0

Muestra entregada: `research/data/public_buildings_sample.json` (51 edificios, 7 tipos, 48 con coordenadas). Scripts y descargas en `research/scratch/04/`.

---

## 1. Resumen ejecutivo

Chile tiene **buena cobertura de catastros georreferenciados de edificios públicos**. Los catastros de salud, educación, municipios, comisarías, bibliotecas, museos, recintos deportivos y oficinas ChileAtiende se pueden descargar o consultar por API sin clave, y en conjunto suman más de 45.000 puntos. En cambio, la **evidencia de accesibilidad por edificio es escasa, dispersa y casi siempre declarada, no verificada**.

- **Inventario de edificios (resuelto):** hay fuentes oficiales de clase A con coordenadas. DEIS/MINSAL tiene 5.887 establecimientos de salud (actualización mensual, CC0). El Directorio MINEDUC 2026 tiene 16.831 RBD. SUBDERE tiene 345 municipios. Carabineros tiene 874 cuarteles. El SNBP tiene 445 bibliotecas y la Subdirección de Museos, 444 museos. ChileAtiende tiene 401 sucursales.
- **Atributos de accesibilidad (el gran vacío):** solo tres fuentes masivas traen algún atributo por edificio:
  1. **Registro de Museos de Chile.** Unas 485 fichas con hasta 12 "servicios de accesibilidad" autodeclarados: baño PcD, ruta accesible, braille, información audible, lectura simplificada, videos accesibles y otros. Cubre discapacidad física, visual, auditiva y cognitiva.
  2. **Ministerio del Deporte, Infraestructura Deportiva.** 20.701 recintos con un campo binario `acceso_dis`: "Posee" 7.229 y "No posee" 13.472. El recurso es de 2014 y no tiene diccionario verificado.
  3. **ChileAtiende.** Piso de atención en texto libre, informado solo en 12 de 401 oficinas.
- **SENADIS (Ficha IDA):**
  - El *Informe General de Accesibilidad 2018* (814 servicios públicos) **solo publica agregados nacionales y regionales, no resultados por edificio**. Solo el 9% de los servicios supera el 70% de la Ficha IDA. El 46% tiene barreras en el ingreso y el 81% no tiene baño accesible.
  - La única evidencia por edificio publicada que encontré es el **Anexo 7 de las Bases del Programa de Accesibilidad 2017**: 54 oficinas (región + institución) con su % IDA, entre 0 y 65, sin dirección.
  - **No encontré la base por edificio ni un ranking nacional publicado.** Habría que pedirla por Ley de Transparencia.
- **Implicancia para AccessChile:**
  - El valor diferencial no está en "otro mapa de edificios", sino en **unir los catastros oficiales con la poca evidencia existente y medir explícitamente la cobertura**: "sabemos X de Y edificios".
  - También en **habilitar un flujo de captura de evidencia** (ciudadana, municipal o Ficha IDA digital) donde hoy hay "desconocido".
  - La mayoría de los atributos de la muestra quedó "desconocido" (121 de 189), lo que refleja fielmente el estado real de la información.

## 2. Hallazgos principales

1. **Salud (DEIS/MINSAL), clase A.**
   - Datos: `establecimientos_20261201.csv` en datos.gob.cl, con 5.887 registros y 33 campos.
   - Coordenadas: 5.410 registros tienen coordenadas; de 3.091 públicos vigentes, 3.066 las tienen.
   - Calidad: incluye dirección, tipo, nivel de complejidad, urgencia y certificación. Licencia CC0, frecuencia mensual.
   - **Accesibilidad: no trae ningún campo.**
2. **Educación (MINEDUC), clase A.**
   - Datos: Directorio Oficial EE 2026 (RAR), con 16.831 RBD; 12.004 están en funcionamiento y 11.966 de ellos tienen lat/lon.
   - Limitaciones: las coordenadas son "solo referenciales" según el esquema de registro, y **no incluye dirección**.
   - Sin variables de infraestructura física. Sí trae `CONVENIO_PIE` (6.161 establecimientos en funcionamiento con PIE) y códigos de Educación Especial 211-219: 1.970 establecimientos imparten educación especial, por tipo de discapacidad (auditiva, intelectual, visual, TEL, motora, autismo, múltiple, sordoceguera).
   - El **Catastro de Infraestructura Escolar 2012-2014** sí midió accesibilidad: solo el 22,8% de los locales municipales tenía acceso completo y el 40,3% ninguna solución. Pero solo encontré agregados publicados; los microdatos no están verificados.
3. **Museos: el Registro de Museos de Chile (RMC) es la mejor fuente por edificio.**
   - Contenido: cada ficha HTML trae lat/lon (bloque `ficha_rmc_latlong`), dirección, región/provincia/comuna, dependencia y "Servicios de accesibilidad" con identificadores estables (`pnid-1490`). Cada museo tiene además un KML (`kml-article-<id>.kml`).
   - Página de cifras (485 fichas): 183 tienen rutas accesibles, 180 baños PcD, 112 estacionamiento PcD, 31 braille, 31 audiodescripción, 5 bucle magnético, y **120 declaran no contar con servicios de accesibilidad**.
   - Cruce: la capa ArcGIS de IDE Patrimonio "Museos" (444) trae `aid_rmc`, que enlaza cada punto con su ficha RMC. Así se puede extraer de forma automática y reproducible.
4. **SENADIS: no hay base pública por edificio.**
   - Informe 2018: 814 servicios evaluados en 2017 con COARQ y Ficha IDA (87 preguntas, 11 módulos), solo con agregados.
   - Bases 2017 (`descarga/i/4583`), Anexo 7: 54 edificios con % IDA. Coquimbo tiene los más bajos: Registro Civil 9%, BancoEstado 13%, SEREMI Desarrollo Social 13%. En la RM, la SEREMI Desarrollo Social tiene 0%.
   - Estudio Universidad de Valparaíso–Lifeware 2018: 207 casos, de los cuales el 12% cumpliría al menos el 80% del DS 50; solo agregados.
   - Bases 2022: el programa evaluó 495 edificaciones desde 2017.
   - CEDETi UC (Memoria 2023): evaluó 120 edificios y 120 sitios web con una plataforma propia para SENADIS. Sus resultados por edificio no están publicados (no verificado).
5. **Deporte (Mindep), clase B.**
   - Datos: capa WFS en geoportal.cl con 20.701 recintos, públicos y privados, con `acceso_dis` y `tipo_entra`. Por región, el % que "Posee" va de 15,8% en Arica a 63,8% en Maule; esa dispersión sugiere diferencias de levantamiento más que de realidad.
   - Problemas: el campo es binario y **no tiene categoría "sin información"** (riesgo de confundir no levantado con ausente), no trae comuna y la fecha del recurso es 2014-03-21.
6. **ChileAtiende, clase B.**
   - Datos: la API oficial (`/api/sucursales`) exige `access_token` (HTTP 403 sin token). Sin embargo, la página pública `/ayuda/sucursales` incrusta un JSON con 401 oficinas, `updated_at` al 2026-12-04, lat/lon y `location_observations`.
   - Accesibilidad: el campo de observaciones informa el piso de atención solo en 12 oficinas. La documentación de la API muestra un ejemplo con "atención en lengua de señas", pero hoy ninguna oficina lo menciona.
7. **Municipalidades (SUBDERE), comisarías (Carabineros) y bibliotecas (SNBP), clase A.** Tienen coordenadas y dirección, pero ningún atributo de accesibilidad. En Carabineros, 867 de 874 cuarteles son de 2014.
8. **Bienes Nacionales, "Propiedad Fiscal Administrada" (WFS, octubre 2026).** 9.444 polígonos con rol SII, comuna y condición, sin uso ni ocupante. Sirve para huellas prediales y para cruzar con el SII (`sii_mapas_property` de Croma), no para accesibilidad.
9. **OpenStreetMap, clase C.**
   - Overpass no estuvo disponible (los espejos dieron error de base de datos y mail.ru dio 504).
   - Con Nominatim (`extratags`) verifiqué 10 edificios. Solo el Hospital Regional de Antofagasta tiene `wheelchair=yes` en la entidad del hospital; los municipios de Antofagasta, Valparaíso, Talca y Punta Arenas existen en OSM pero **sin etiqueta `wheelchair`**.
   - En OSM la cobertura de accesibilidad de edificios públicos chilenos es baja en esta muestra; no medí la cobertura nacional.
10. **Ciudad Fácil Valdivia (datos.gob.cl, clase C/E).** 97 lugares con códigos 0/1/2 de accesibilidad exterior, interior y baño, más comentarios. **No tiene diccionario**, y los códigos parecen inconsistentes con los comentarios. No lo usé en la muestra.
11. **Poder Judicial.** Según una noticia de SENADIS, hizo un diagnóstico autoaplicado en 2014 sobre 306 inmuebles, en el que el "75% cumplía". No encontré una capa geográfica ni la base publicada.
12. **Sello Chile Inclusivo.** El sitio lista instituciones reconocidas "vigentes a 2018" en las categorías "Accesibilidad física de sus oficinas" y "espacio público". Por ejemplo, en 2017 lo recibieron, entre otros, la Municipalidad de Vitacura, la de Peñalolén, el IND y el Serviu RM. Es un reconocimiento institucional, no por edificio, y no está georreferenciado.

## 3. Fuentes verificadas

Todas las fuentes se consultaron el 2026-12-05.

| Fuente | Organismo | URL exacta | Clase | Fecha consulta |
|---|---|---|---|---|
| Establecimientos de Salud (CSV, CC0, mensual) | MINSAL/DEIS | https://datos.gob.cl/dataset/3bf4cf7c-f638-4735-9a01-f65faae4beca/resource/2c44d782-3365-44e3-aefb-2c8b8363a1bc/download/establecimientos_20261201.csv | A | 2026-12-05 |
| Ficha CKAN del dataset de salud | datos.gob.cl | https://datos.gob.cl/api/3/action/package_show?id=establecimientos-de-salud-vigentes | A | 2026-12-05 |
| Directorio Oficial EE 2026 (RAR con CSV, PDF y XLSX) | MINEDUC, Centro de Estudios | https://datosabiertos.mineduc.cl/wp-content/uploads/2026/12/Directorio-EE-oficial-2026.rar | A | 2026-12-05 |
| Índice de directorios 1992-2026 | MINEDUC | https://datosabiertos.mineduc.cl/directorio-de-establecimientos-educacionales/ | A | 2026-12-05 |
| Catastro de Infraestructura Escolar 2012-2014 (solo resumen) | MINEDUC | https://infraestructuraescolar.mineduc.cl/estudios-y-publicaciones/catastro-infraestructura-escolar/ | E | 2026-12-05 |
| Informe General de Accesibilidad 2018 | SENADIS | https://www.senadis.gob.cl/descarga/i/6661/documento | B (agregados) / E (por edificio) | 2026-12-05 |
| Bases Programa Accesibilidad 2017 (Anexo 7, % IDA de 54 edificios) | SENADIS | https://www.senadis.gob.cl/descarga/i/4583 | E (incompleto, sin ubicación) | 2026-12-05 |
| Bases Programa Accesibilidad 2022 (495 edificaciones evaluadas) | SENADIS | https://www.senadis.gob.cl/descarga/i/6850 | E | 2026-12-05 (vía Croma web_search) |
| Memoria CEDETi UC 2023 | CEDETi UC | https://www.cedeti.cl/wp-content/uploads/2024/01/Memoria_2023-final.pdf | E | 2026-12-05 (vía Croma web_search) |
| Sello Chile Inclusivo, instituciones reconocidas | SENADIS | https://sellochileinclusivo.senadis.cl/instituciones/instituciones.html | E | 2026-12-05 (vía Croma web_search) |
| Registro de Museos de Chile, ficha por museo | SERPAT, Subdirección Nacional de Museos | https://www.registromuseoschile.cl/663/w3-article-50655.html (patrón `w3-article-<id>.html`) | B | 2026-12-05 |
| RMC, cifras de servicios de accesibilidad | SERPAT | https://www.registromuseoschile.cl/663/w3-article-114878.html | B | 2026-12-05 |
| RMC, KML por museo | SERPAT | https://www.registromuseoschile.cl/663/kml-article-50655.kml | B | 2026-12-05 |
| RMC, instructivo de campos | SERPAT | https://www.registromuseoschile.cl/663/articles-115251_archivo_01.pdf | B | 2026-12-05 (vía Croma) |
| IDE Patrimonio, Museos (ArcGIS REST, 444) | SERPAT | https://idepat.patrimoniocultural.gob.cl/server/rest/services/Geodatabase_corporativa/Museos/MapServer/0 | A | 2026-12-05 |
| IDE Patrimonio, Bibliotecas SNBP (ArcGIS REST, 445) | SERPAT/SNBP | https://idepat.patrimoniocultural.gob.cl/server/rest/services/Geodatabase_corporativa/Bibliotecas/MapServer/0 | A | 2026-12-05 |
| Municipios (WFS, 345) | SUBDERE vía IDE Chile | https://geoportal.cl/geoserver/Municipios/wfs (ficha https://geoportal.cl/geoportal/catalog/35603/municipios) | A | 2026-12-05 |
| Cuarteles de Carabineros (WFS, 874) | Carabineros vía IDE Chile | https://geoportal.cl/geoserver/Cuarteles_Carabineros/wfs (ficha https://geoportal.cl/geoportal/catalog/35003/cuarteles-de-carabineros) | A | 2026-12-05 |
| Infraestructura Deportiva (WFS, 20.701) | Ministerio del Deporte vía IDE Chile | https://geoportal.cl/geoserver/Infraestructura_Deportiva/wfs (ficha https://geoportal.cl/geoportal/catalog/35034/infraestructura-deportiva) | B | 2026-12-05 |
| Propiedad Fiscal Administrada (WFS, 9.444) | Ministerio de Bienes Nacionales | https://geoportal.cl/geoserver/Propiedad_Fiscal_Adm_octubre_2026/wfs (ficha https://geoportal.cl/geoportal/catalog/42752/propiedad-fiscal-administrada) | A | 2026-12-05 |
| Sucursales ChileAtiende (JSON incrustado) | ChileAtiende/IPS | https://www.chileatiende.gob.cl/ayuda/sucursales | B | 2026-12-05 |
| API ChileAtiende sucursales (requiere token) | ChileAtiende | https://chileatiende.gob.cl/api/sucursales | E | 2026-12-05 |
| Accesibilidad de lugares en Valdivia (Ciudad Fácil) | Municipalidad de Valdivia | https://datos.gob.cl/uploads/recursos/valdivia_datos_ciudad_facil2.csv | C/E | 2026-12-05 |
| Nominatim (OSM) con extratags | OSMF | https://nominatim.openstreetmap.org/search | C | 2026-12-05 |
| Overpass, espejos | comunidad OSM | https://overpass.private.coffee/api/interpreter, https://overpass.kumi.systems/api/interpreter, https://maps.mail.ru/osm/tools/overpass/api/interpreter | E (caídos) | 2026-12-05 |
| Noticia: diagnóstico del Poder Judicial (306 inmuebles) | SENADIS | https://www.senadis.gob.cl/sala_prensa/d/noticias/7905/director-de-la-capj-y-directora-nacional-de-senadis-se-reunen-para-definir-nuevos-desafios-de-acceso-para-personas-con-discapacidad | E (secundaria) | 2026-12-05 (vía Croma) |
| Noticia: "solo 12% de edificios públicos cumple" | La Tercera | https://www.latercera.com/nacional/noticia/senadis-calcula-solo-12-edificios-publicos-cumple-ley-accesibilidad/560149/ | E (secundaria) | 2026-12-05 (vía Croma) |

## 4. Datos efectivamente disponibles

En la tabla, "Coord." indica si la fuente trae coordenadas y "Atributo de accesibilidad" indica qué trae sobre accesibilidad.

| Catastro | Formato / acceso | Registros | Campos clave | Coord. | Atributo de accesibilidad | Licencia | Actualización |
|---|---|---|---|---|---|---|---|
| DEIS establecimientos de salud | CSV `;` UTF-8 + diccionario PDF | 5.887 (5.410 con coord.) | código, tipo, dependencia, nivel, complejidad, urgencia, dirección (vía, número), comuna, región, lat/lon, estado | Sí (WGS84) | **Ninguno** | CC0 (CKAN `cc-zero`) | Mensual; corte 2026-12-01 |
| MINEDUC Directorio EE 2026 | RAR → CSV `;` UTF-8 BOM, 58 columnas | 16.831 (12.004 en funcionamiento, 11.966 con coord.) | RBD, nombre, dependencia, SLEP, rural, comuna, lat/lon (decimal con coma), enseñanzas, matrícula por nivel, PIE, PACE | Sí ("solo referencial") | Indirecto: `CONVENIO_PIE`, códigos de educación especial 211-219 | No verificada en el sitio | Anual (corte 30 de abril; archivo del 2026-10-13) |
| Registro de Museos de Chile | HTML por ficha + KML por ficha; sin API | ≈485 fichas | nombre, dirección, región/provincia/comuna, lat/lon, dependencia, servicios, "última modificación" | Sí | **Sí, 12 servicios autodeclarados** (`pnid-1490`) | Términos de uso DIBAM/SERPAT; sin licencia abierta explícita | Continua (fichas modificadas en 2025-2026) |
| IDE Patrimonio Museos | ArcGIS REST (JSON/GeoJSON/PBF), máx. 2.000 por consulta | 444 | nombre, dependencia, temática, servicios educativos, protección patrimonial, `aid_rmc`, `web_rmc` | Sí | Ninguno (sí enlace a ficha RMC) | No verificada | `actualiza` 2022-2024 |
| IDE Patrimonio Bibliotecas (SNBP) | ArcGIS REST | 445 | código, recinto, tipo, dirección, comuna, lat/lon, estado operativo | Sí | Ninguno | No verificada | 2023-05 a 2024-07 |
| SUBDERE Municipios | WFS GeoJSON | 345 | dirección, comuna, CUT 2018, región | Sí | Ninguno | No verificada (IDE Chile pide citar a la institución) | Direcciones SINIM 24/04/2020 (V03) |
| Carabineros cuarteles | WFS GeoJSON | 874 (370 retenes, 192 comisarías, 170 tenencias…) | unidad, tipo, dirección, comuna, prefectura, x/y | Sí | Ninguno | No verificada | Datos 2014 (867 de 874), publicados 2018-05-09 |
| Mindep Infraestructura deportiva | WFS GeoJSON (paginar con `count`/`startIndex`; una descarga completa llegó truncada) | 20.701 | nombre, región, tipo de instalación (texto), sector, `acceso_dis`, `tipo_entra` | Sí | **Sí, binario `acceso_dis`** (Posee 7.229 / No posee 13.472) | No verificada | Recurso 2014-03-21 |
| Bienes Nacionales, propiedad fiscal | WFS GeoJSON | 9.444 polígonos | iduc, rol SII, comuna, región, condición | Sí (polígonos) | Ninguno | No verificada | Octubre 2026 |
| ChileAtiende sucursales | JSON incrustado en HTML (`:data`) | 401 (332 fijas, 69 móviles, 128 municipales) | nombre, dirección, horarios, lat/lng (367), comuna, `location_observations` | Sí | Piso de atención en 12 oficinas (texto libre) | No verificada | `updated_at` hasta 2026-12-04 |
| SENADIS Anexo 7 (Bases 2017) | PDF (tabla) | 54 | región, institución, % IDA | **No** | % IDA global (0-65) | Documento público | Bases 2017; año de la medición no explícito |
| SENADIS Informe 2018 | PDF | 814 (solo agregados) | % por región y criterio (11 indicadores) | No | Agregados regionales | Documento público | 2018 |
| Ciudad Fácil Valdivia | CSV | 97 | lugar, dirección, 3 códigos, comentario | Sí | Códigos 0/1/2 sin diccionario | No verificada | Ficha de 2015 |

**Campos de accesibilidad del RMC** (instructivo oficial; las etiquetas de la ficha coinciden):

- Baños para personas con discapacidad, Estacionamientos PcD, Rutas accesibles, Guía podotáctil.
- Braille, Información audible, Láminas táctiles, Lectura simplificada.
- Mudadores, Servicios en otros idiomas, Traductores, Videos accesibles (lengua de señas o subtítulos).

La página de cifras usa además categorías como "Bucle magnético", "Audiodescripciones", "Planos hápticos" y "Elementos visuales accesibles". Eso indica un formulario más nuevo que el instructivo.

## 5. Pruebas de acceso realizadas

Todas las pruebas se hicieron el 2026-12-05 desde esta máquina. Los comandos completos están en `scratch/04/`.

| # | Consulta | Resultado real |
|---|---|---|
| 1 | `curl "https://datos.gob.cl/api/3/action/package_search?q=establecimientos%20salud&rows=10"` | 200; 53 datasets; el primero es MINSAL, modificado el 2026-12-02 |
| 2 | `curl -L -o salud_establecimientos.csv <URL CSV DEIS>` | 2,57 MB; 5.888 líneas; separador `;` |
| 3 | `package_search` para museos, bibliotecas, municipalidades, comisarias, tribunales, accesibilidad | Datasets antiguos (2015) o municipales. "comisarias" apunta a `geoportal.cl/ArcGIS/rest/.../chile_minterior_carabineros_cuarteles/MapServer`, que devolvió **HTTP 404** (servicio migrado) |
| 4 | `curl -L -o mineduc_2026.rar .../Directorio-EE-oficial-2026.rar` | 977 KB, RAR v5. No había `unrar`/`7z`; lo descomprimí con `node-unrar-js@2.0.2` (WASM, instalado local en scratch) → CSV 4,6 MB, esquema PDF y frecuencias XLSX |
| 5 | `curl https://www.senadis.gob.cl/descarga/i/6661/documento` | **curl exit 6** (no resolvió DNS, transitorio). Alternativa: Croma `extract_markdown` → 39.203 caracteres, guardado en `senadis_informe_2018.md`. Un reintento de DNS minutos después funcionó |
| 6 | `curl -L https://www.senadis.gob.cl/descarga/i/4583` | 200, PDF de 34 páginas, "Bases de convocatoria Programa Accesibilidad 2017.pdf"; Anexo 7 parseado → 54 filas (`parse_senadis_anexo7.py`) |
| 7 | `curl registromuseoschile.cl/663/w3-article-50655.html` + `museos_scrape.py` | Ficha con lat/lon `-39.869964, -73.402720` y 5 servicios. Bajé y parseé 36 fichas (pausa de 2 s); 1 falló por DNS transitorio y la recuperé con reintento |
| 8 | `kml-propertyvalue-137521.kml` y `w3-propertyvalue-137521.html` (listado por servicio "baño PcD") | KML con solo 1 Placemark; HTML vacío (220 bytes). **No sirven para listar**. La taxonomía antigua `w3-propertyvalue-75572.html` sí lista 150 museos y la página regional `74008` lista 24 |
| 9 | Overpass `amenity=townhall` en Chile (private.coffee y kumi) | HTTP 200 con error `open64: 2 No such file or directory /opt/osm/db//osm3s_osm_base` (2 intentos espaciados) |
| 10 | Overpass en maps.mail.ru | **HTTP 504** |
| 11 | Nominatim `search?q=...&extratags=1` (10 consultas, 1,5 s entre cada una) | OK. `wheelchair=yes` solo en Hospital Regional de Antofagasta (way 234844823) y en un `building` de la Municipalidad de Valparaíso (way 332224163; no es la entidad `townhall`, así que lo descarté) |
| 12 | `geoportal.cl/geoserver/wfs?request=GetCapabilities` (global) | `No workspace specified`: hay que consultar por workspace |
| 13 | `geoportal.cl/geoportal/catalog?action=search&searchText=<q>` | Encontré las fichas 35003 (Carabineros), 35603 (Municipios), 35034 (Deportes) y 42752 (Propiedad fiscal). "tribunales" y "museos" no dieron resultados |
| 14 | WFS `GetFeature` Cuarteles_Carabineros / Municipios / Infraestructura_Deportiva / Propiedad_Fiscal | 874 / 345 / 20.701 / 9.444 features. La descarga completa de Deportes llegó truncada (JSON inválido en el byte 7.187.472); la repetí paginando 5 × 5.000 con `sortBy=nombre` → 20.701 IDs únicos |
| 15 | `idepat.patrimoniocultural.gob.cl/server/rest/services?f=json` | 17 carpetas; `Geodatabase_corporativa` con Museos, Bibliotecas, Monumentos, etc. `returnCountOnly`: Museos 444, Bibliotecas 445 |
| 16 | `curl https://chileatiende.gob.cl/api/sucursales` | **HTTP 403** `"Usted no está autorizado para realizar esta petición"` (requiere `access_token` que "se debe solicitar"; no me registré) |
| 17 | `curl https://www.chileatiende.gob.cl/ayuda/sucursales` | 200; JSON en el atributo `:data` del componente Vue, con 401 oficinas |
| 18 | `package_show?id=establecimientos-de-salud-vigentes` | Licencia `cc-zero`, frecuencia `1m` |
| 19 | Validación de la muestra: `python3 validate_sample.py` + `python3 -m json.tool` | 51 registros, 0 errores, `json.tool OK` |

## 6. Ejemplos reales

**Museo con servicios autodeclarados (RMC 50655):** Museo de Sitio Castillo de Niebla, Calle del Castillo s/n, Valdivia (Los Ríos). Coordenadas -39.869964, -73.402720. Dependencia pública (SERPAT). Servicios: Baño PcD, Mudadores, Rutas accesibles, Información audible, Servicios en otros idiomas. Ficha modificada el 15-08-2026.

**Museo sin bloque de accesibilidad (RMC 50759):** Museo de la Catedral de Valdivia. Tiene coordenadas pero no informa ningún servicio, así que en la muestra todo queda "desconocido", no "ausente".

**Mindep, recinto público con `acceso_dis = "No posee"`:** "Escuela Estacion Nuevo Porvenir", Los Lagos, -40.69466, -72.60686 (instalaciones: "Pabellón o Gimnasio y Sala de uso múltiple"). En la muestra quedó "ausente" con confianza "baja" por la ambigüedad del campo binario.

**SENADIS Anexo 7 (% IDA, extracto literal):**

| Nº | Región | Institución | % IDA |
|---|---|---|---|
| 6 | Tarapacá | Registro Civil | 48 |
| 7 | Tarapacá | SEREMI Desarrollo Social | 65 (el máximo de la lista) |
| 18 | Coquimbo | Registro Civil | 9 |
| 9 | Antofagasta | FONASA | 19 |
| 53 | Metropolitana | Instituto de Previsión Social | 50 |
| 54 | Metropolitana | SEREMI Desarrollo Social | 0 |

**SENADIS 2018, tabla regional (extracto):**

| Región | Servicios evaluados | Ingreso accesible | Baño accesible | No accesibles (<50%) |
|---|---|---|---|---|
| Los Ríos | 56 | 18% | 23% | 91% |
| Maule | 56 | 36% | 5% | 27% |
| Metropolitana | 53 | 30% | 13% | 64% |

**Cruce OSM y DEIS:** el Hospital Dr. Leonardo Guzmán (DEIS 103100, Azapa 5935, Antofagasta) coincide a 81 m con OSM way 234844823, que tiene `wheelchair=yes`. Es accesibilidad observada colaborativa, sin fecha.

**ChileAtiende 6 (Antofagasta):** `location_observations: "2º piso."`, que se traduce en atención en primer piso "ausente" (declarada). Es un indicador indirecto del criterio SENADIS "ascensor o atiende público en primer piso".

**Resumen de la muestra** (`public_buildings_sample.json`):

- 51 registros: cultura 15 (13 museos y 2 bibliotecas), salud 11, educación 8, servicio público 6 (3 ChileAtiende y 3 SENADIS-IDA), municipal 5, deporte 4, seguridad 2.
- 48 tienen coordenadas; los 3 SENADIS-IDA no, porque la fuente no publica la ubicación.
- Estados de atributo: 121 desconocido, 50 presente-declarada, 14 ausente-declarada, 1 presente-observada, 3 parcial-observada.
- Cada atributo lleva `fuente`, `evidencia`, `nota` y, cuando aplica, `valor_original`.

## 7. Cobertura geográfica

- **Nacional (16 regiones) con coordenadas:** DEIS (incluye Ñuble), MINEDUC, SUBDERE Municipios (345 comunas), ChileAtiende y SNBP.
  - Carabineros tiene datos de 2014: Ñuble no existe como región y aparece dentro de Biobío.
  - Mindep también usa 15 regiones (pre-Ñuble) y **no trae comuna**, por lo que requiere un cruce espacial con los límites comunales.
- **Museos (RMC):** 16 regiones, concentrados en RM y Valparaíso. Algunos museos rurales o comunitarios (p. ej. en Mariquina) no tienen bloque de accesibilidad.
- **Evidencia de accesibilidad por región:**
  - SENADIS 2018 cubrió 15 regiones, con 41 a 65 servicios por región, sobre todo capitales regionales y pocas municipalidades (3%).
  - Mindep cubre todas las regiones, pero con tasas de "Posee" muy dispares: Maule 63,8% frente a Arica 15,8%. Sin un control de calidad no se deben comparar regiones.
  - OSM: muy baja cobertura de `wheelchair` en edificios públicos en mi muestra (1 de 9 entidades encontradas).
- **Brechas territoriales:** zonas rurales con postas (1.186 PSR en DEIS) y escuelas rurales (4.939 RBD rurales en MINEDUC). Ahí la evidencia de accesibilidad es prácticamente nula.

## 8. Limitaciones

- **No existe una base nacional pública de accesibilidad por edificio público.** Lo que hay son agregados SENADIS de 2018, 54 puntajes de 2017 sin ubicación y autodeclaraciones de museos.
- **Declarado no es verificado:**
  - RMC son autodeclaraciones del museo, sin auditoría.
  - Mindep no tiene metodología ni diccionario verificados.
  - ChileAtiende es texto libre.
  - SENADIS IDA es una evaluación observada por evaluadores (COARQ), pero SENADIS aclara que "no es un instrumento definitivo sobre la conformidad" con el DS 50.
- **Campos binarios sin "sin dato":** `acceso_dis` (Mindep) obliga a leer "No posee" con cautela. Recomiendo mostrarlo como "declarado ausente, confianza baja".
- **Antigüedad:** Mindep es de 2014, Carabineros de 2014, SENADIS de 2017-2018 y el Catastro de Infraestructura Escolar de 2012-2014. Solo DEIS (mensual), MINEDUC (anual), ChileAtiende y RMC están al día.
- **MINEDUC:** coordenadas "solo referenciales" y sin dirección. Un RBD puede tener varios locales (el catastro 2012 registró 5.156 locales para 4.986 establecimientos).
- **Normalización:** en la muestra, `region` y `comuna` se copian literalmente de cada fuente ("AYP", "REGION ATACAMA", "Metropolitana de Santiago"…), por eso el validador cuenta 32 "regiones". El MVP debe normalizar a código CUT (DEIS, MINEDUC y SUBDERE lo traen; Mindep no).
- **Identificación de edificios:** no hay un ID de edificio común entre fuentes. El rol SII (Bienes Nacionales) o la geometría OSM podrían servir de puente, pero requieren matching espacial con un umbral; usé menos de 150 m.
- **Herramientas:**
  - Overpass, caído en los tres espejos probados.
  - API ChileAtiende, con token.
  - Servicio ArcGIS antiguo de geoportal.cl, 404.
  - DNS intermitente hacia senadis.gob.cl y registromuseoschile.cl.
  - Faltaba `unrar`; lo resolví con WASM.
- **Licencias:** solo DEIS tiene licencia abierta explícita (CC0). En las demás fuentes no está verificada; el RMC tiene términos de uso genéricos DIBAM.
- **Privacidad:** las fichas RMC y SNBP incluyen nombres de directores y correos personales. Los excluí de la muestra y no deben exponerse.

## 9. Oportunidades de innovación

1. **"Mapa de lo que no sabemos" (Impacto + Creatividad).** Visualizar por comuna los edificios públicos que existen (catastros A), cuántos tienen evidencia de accesibilidad y de qué tipo (observada, declarada o verificada). El indicador honesto de *cobertura de evidencia* es en sí un hallazgo de política pública.
2. **Ficha IDA digital abierta.** SENADIS ya tiene un instrumento homologado (87 preguntas, 11 módulos) que universidades como la USS aplican con estudiantes de Terapia Ocupacional y Arquitectura. AccessChile podría ofrecer un formulario móvil compatible con la IDA, georreferenciado al ID DEIS, RBD, CUT o RMC, y generar datos abiertos, que es justamente el objetivo 8 "Open Data" de la Estrategia Chile Accesible.
3. **Accesibilidad multidiscapacidad desde el RMC.** Es la única fuente con atributos para discapacidad visual (braille, láminas táctiles, audio), auditiva (videos en lengua de señas, bucle magnético) y cognitiva (lectura simplificada). Sirve para demostrar un modelo de datos que no se limita a la silla de ruedas.
4. **Priorización de inversión con criterio SENADIS.** Reutilizar la regla oficial de "prioridad de inversión" del Informe 2018 (ingreso accesible, baño, ascensor o primer piso, ruta interior, estacionamiento) como modelo transparente, ponderado por la demanda: matrícula, nivel de complejidad hospitalaria o población con discapacidad comunal (agente 02).
5. **Cruce escuela-PIE/educación especial con accesibilidad física.** 1.970 establecimientos imparten educación especial y 6.161 tienen PIE, pero no hay datos de su infraestructura. Es un candidato prioritario para levantar evidencia, de alto impacto en niños y niñas.
6. **Enriquecimiento OSM bidireccional.** Proponer contribuciones `wheelchair=*` y `toilets:wheelchair=*` desde las evaluaciones, y consumir OSM como evidencia observada de clase C con fecha de edición.
7. **Solicitud por Transparencia como entregable del MVP.** Pedir a SENADIS la "sábana de datos" de la Ficha IDA (Hoja de uso SENADIS) de 2016-2018 y del Programa 2017-2024 (495 edificaciones o más), a CEDETi/SENADIS las 120 evaluaciones de 2023, y al MINEDUC los microdatos del Catastro de Infraestructura Escolar.

## 10. Recomendaciones para el MVP

1. **Capa base de edificios** (descarga automática, todo clase A):
   - DEIS (público vigente, 3.091), MINEDUC (públicos en funcionamiento, 5.180).
   - SUBDERE (345), ChileAtiende (332 fijas), SNBP (445), Carabineros (874) e IDE Patrimonio Museos (444).
   - Usar un esquema común con `source_id` estable (DEIS:código, MINEDUC-RBD, CUT, RMC:aid…).
2. **Capa de evidencia de accesibilidad**, con el modelo de la muestra: atributo → `estado`, `evidencia`, `fuente`, `valor_original`, `nota` y `confianza`.
   - Integrar ya: RMC (vía `aid_rmc`, unas 444 fichas con extracción automatizada y pausas), Mindep `acceso_dis` (con advertencia) y ChileAtiende piso.
   - Agregados SENADIS 2018 por región como contexto.
3. **No mostrar puntajes únicos de accesibilidad** donde no hay datos. Mostrar cobertura ("3 de 12 criterios informados, autodeclarado, 2026").
4. **Demo territorial acotada** para el jurado: una región (sugiero **Los Ríos**, que tiene el peor resultado SENADIS 2018 con 91% no accesibles, buena cobertura RMC y el dataset Ciudad Fácil), con todos los catastros y la cobertura de evidencia por tipo de edificio.
5. **Formulario de captura compatible con la IDA** como prototipo funcional (Funcionalidad 25%): módulos ingreso, baño, ascensor o primer piso, mesón y ruta interior, más señalética, información en lengua de señas y lectura fácil.
6. **Pipeline reproducible:** los scripts de `scratch/04` (`build_sample.py`, `museos_scrape.py`, `geoportal_probe.py`, `wfs_sample.sh`) sirven como prototipo de ingestión. Para el WFS de Mindep, paginar siempre.

## 11. Preguntas que todavía deben investigarse

1. ¿Conserva SENADIS la sábana de datos por edificio de la Ficha IDA 2016-2018 (814-821 edificios) y del Programa 2018-2024, con dirección? ¿Se entregaría por Transparencia o caería en alguna causal de reserva? (Solicitud por formulario en portaltransparencia.cl; no la hice.)
2. ¿Qué significa exactamente `acceso_dis` en el catastro del Mindep, cómo se levantó y en qué año? ¿Hay una versión más nueva del Catastro Nacional de Infraestructura Deportiva? No verificado.
3. ¿Existen microdatos del Catastro de Infraestructura Escolar (2012-2014) o de catastros posteriores (p. ej., SLEP o Dirección de Educación Pública) con variables de accesibilidad por local?
4. ¿Publican las 120 evaluaciones de CEDETi UC (2023) o la plataforma de reportabilidad de la USS (piloto 2023) resultados por edificio?
5. ¿Tiene el Poder Judicial (CAPJ) la base del diagnóstico 2014 de 306 inmuebles y una capa de tribunales con coordenadas? No encontré ninguna capa de tribunales en geoportal.cl.
6. ¿Cómo se pasa del formulario antiguo del RMC (instructivo, 12 servicios) al nuevo (bucle magnético, audiodescripción, planos hápticos)? ¿Cuántas fichas usan cada uno? ¿Los 120 que "no cuentan con servicios" se identifican en la ficha?
7. Cobertura real de `wheelchair=*` en OSM para hospitales, escuelas y municipios de Chile, a medir cuando Overpass o un extracto de Geofabrik estén disponibles.
8. Licencias de uso de IDE Chile (geoportal.cl), IDE Patrimonio, MINEDUC y RMC. Falta verificarlas formalmente.
9. Universidades estatales, Registro Civil (unas 326 oficinas según un directorio no oficial basado en un documento de junio de 2022), JUNJI/Integra y centros culturales: catastros georreferenciados oficiales por verificar.
10. ¿Lleva el MINVU algún registro de edificios accesibles o de recepciones finales con accesibilidad (DOM)? Un informe del Estado ante la ONU (OHCHR) lo menciona, pero no lo verifiqué.

---

### Notas para otros agentes

- **02 demografía:** el MINEDUC permite contar por comuna la matrícula en educación especial por tipo de discapacidad (códigos 211-219) y los establecimientos PIE. Es un proxy territorial de demanda infantil.
- **05 edificios privados:** Mindep `infraestructura_deportiva` incluye 9.954 recintos privados con `acceso_dis`. El RMC incluye museos privados (269 en IDE Patrimonio). DEIS incluye 2.427 establecimientos privados.
- **06 calles y movilidad:** SENADIS 2018 midió la "aproximación peatonal" (veredas y cruces) alrededor de cada servicio: solo el 23% está en un entorno accesible. Los catastros de edificios sirven como destinos para análisis de rutas.
- **07 inversión pública:** el Informe 2018 tiene una regla explícita de "prioridad de inversión" (46% alta, 54% media). La capa de Propiedad Fiscal (Bienes Nacionales, 9.444 polígonos con rol) permite cruzar con BIP o Mercado Público por rol SII.
- **10 APIs y datasets:** el GeoServer de geoportal.cl funciona por workspace (`/geoserver/<Workspace>/wfs`); el catálogo se busca con `?action=search&searchText=`. El ArcGIS de IDE Patrimonio tiene 17 carpetas. ChileAtiende expone JSON incrustado sin token.
- **11 optimización:** las variables de demanda disponibles son la matrícula (MINEDUC), el nivel de complejidad y urgencia (DEIS) y el tipo de cuartel (Carabineros).
- **12 producto y UX:** el modelo de atributo `estado + evidencia + fuente + nota + confianza` de la muestra está listo para reutilizar.
