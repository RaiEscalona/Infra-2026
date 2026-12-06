# 07 — Presupuesto, licitaciones e inversión pública en accesibilidad universal

Agente 07 · AccessChile · Investigación del 2026-12-05 (hora de Chile, UTC-3). Todas las pruebas se hicieron desde esta máquina; los scripts y salidas intermedias quedaron en `research/scratch/07/`. Muestra entregada: `research/data/procurement_sample.json` (56 registros reales, JSON validado con Python).

Convención: **[V]** = lo comprobé yo con una consulta real (comando, fecha y resultado en la sección 5). **[S]** = solo lo leí en una fuente secundaria o en un extracto de búsqueda, sin descargarlo yo. **[I]** = inferencia mía.

---

## 1. Resumen ejecutivo

En Chile **no existe una cuenta presupuestaria que diga "accesibilidad universal"**. Ese gasto está repartido en miles de licitaciones municipales, proyectos SERVIU/MINVU, obras de la Dirección de Arquitectura del MOP, universidades, servicios de salud, EFE/Metro y un puñado de programas de SENADIS. Para medirlo hay que **reconstruirlo desde abajo**: clasificar el texto de cada proceso de compra o proyecto de inversión y ubicarlo en el territorio. Esta investigación muestra que eso **se puede hacer hoy con datos abiertos y sin clave**, y que las piezas encajan entre sí porque comparten identificadores.

Cuatro fuentes oficiales funcionan sin clave y bastan para un MVP:

1. **ChileCompra, datos abiertos** **[V]**: descarga masiva mensual de licitaciones (CSV de 110 columnas, 12–24 MB comprimido por mes, hasta octubre de 2026) y de órdenes de compra (~100 MB por mes). A esto se suma la **API OCDS** (`api.mercadopublico.cl/APISOCDS/...`), que entrega licitación, adjudicación y partes de cada proceso. Cubre los montos **estimado → adjudicado → comprometido (OC)**.
2. **GEO-CGR / SISGEOB de Contraloría** **[V]**: una API no documentada pero pública (`/opencgrapp/geocgr/api/comunas/{CUT}/newobras`) devuelve **obras públicas georreferenciadas** con monto contratado, monto vigente, avance físico y financiero, código BIP e ID de Mercado Público. En 26 comunas descargué 11.862 registros: el 68,6 % trae un punto y el 30,6 % una línea o multigeometría. Ojo: un 5,9 % (`NOUBICATION`) son puntos por defecto sin ubicación real. Es **la mejor fuente para ubicar la inversión en el mapa**.
3. **Banco Integrado de Proyectos (BIP/BIDAT)** **[V]**: CSV anuales 2019–2027 y un datastore CKAN con búsqueda de texto. Trae costo total, solicitado, **asignado vigente** y **gasto del año** en M$, más la comuna y una ficha técnica larga con magnitudes (m², metros lineales). El datastore está **truncado** (2020 y desde 2023) y el CSV trae comillas sueltas que rompen un lector CSV estándar. Con un lector propio recuperé el total de registros y los nombres; los montos de los registros mal formados todavía no son fiables.
4. **DIPRES / Presupuesto Abierto / SINIM** **[V]**: Ley de Presupuestos por asignación (SENADIS), una API de pagos devengados y pagados por partida, capítulo y asignación, e inversión municipal total por comuna (SINIM, exportable).

Hallazgos cuantitativos (cotas inferiores; la clasificación se hace solo por el título):

- En el **BIP**, entre 44 y 79 iniciativas de infraestructura al año (2019–2026) tienen la accesibilidad como propósito explícito en su nombre. Son apenas el **0,24–0,48 % de todas las iniciativas**. En cambio, entre el **9,8 % (2019) y el 13,5 % (2026)** mencionan algún término de accesibilidad en sus textos (accesibilidad universal, Ley 20.422, DS 50, ruta accesible, rebaje, podotáctil, baño accesible, juegos inclusivos…), lo que confirma que la accesibilidad aparece sobre todo **como componente de otros proyectos**.
- En **GEO-CGR** (26 comunas, sobre todo capitales regionales), 128 de 10.716 obras únicas, por **CLP 36.797 millones**, son de accesibilidad por título. Equivalen al **0,4 % del monto contratado** de esas comunas.
- En **ChileCompra** (dic-2025 y oct-2026), unas 5–6 licitaciones al mes tienen la accesibilidad como objeto explícito y en total 28–39 la mencionan en la descripción o en las líneas.
- **SENADIS 2026** **[V]**: el "Programa de Apoyo a Instituciones para la Inclusión", que agrupa la línea de accesibilidad en instituciones públicas, tiene **M$ 797.518**. Desarrollo Inclusivo Territorial tiene M$ 1.350.883 y FONAPI M$ 1.876.705. Son montos **marginales** frente a la inversión sectorial y municipal.

Para el jurado esto se traduce en un producto concreto: "**seguir el dinero de la accesibilidad**" desde la Ley de Presupuestos o el BIP hasta la licitación, la adjudicación, el contrato georreferenciado y su avance. Con eso se pueden calcular indicadores por comuna (inversión por habitante y por persona con discapacidad, brecha frente a la necesidad) y estimar cuánto costaría cerrar brechas con costos unitarios oficiales: rebaje de solera 0,9171 UF/ml (≈ CLP 35.444) y dispositivo de rodado con baldosa táctil 9,0355 UF (≈ CLP 349.203), según SERVIU Valparaíso 2025 **[V]**.

---

## 2. Hallazgos principales

1. **La cadena del dinero se puede reconstruir con identificadores compartidos [V].** El código de Mercado Público (`NNNN-NN-XX25`) une ChileCompra, la API OCDS, GEO-CGR y las órdenes de compra. El código BIP une el BIP con GEO-CGR (37,4 % de las obras de GEO-CGR traen código BIP: 4.437 de 11.862). Casos verificados:
   - BIP **40041269** "Conservación veredas rutas accesibles, Región de Coquimbo" (asignado M$ 1.769.103; gasto del año M$ 1.769.103; contratado vigente M$ 2.187.102) ↔ GEO-CGR **894863-49-O124** (SERVIU Coquimbo, CLP 301.540.050, con coordenadas).
   - BIP **40068261** "Reposición veredas y accesibilidad universal Av. Balmaceda, Rauco" (costo M$ 193.808) ↔ licitación **1133353-49-LP26** (monto estimado CLP 193.807.959, oct-2026).
   - GEO-CGR **2423-81-LQ25** (Puente Alto) ↔ OCDS: estimado CLP 153.866.471 → adjudicado CLP 123.139.615 → contratado en GEO-CGR CLP 146.536.142, que es exactamente el adjudicado × 1,19 (IVA).
2. **El IVA y la moneda no son homogéneos [V].**
   - En OCDS el monto adjudicado suele ser neto. En GEO-CGR el "monto contratado" a veces incluye IVA (Puente Alto) y a veces no (Coyhaique 2494-33-LQ23: adjudicado OCDS = contratado GEO-CGR = CLP 142.135.620).
   - Hay adjudicaciones en **UF (CLF)**: SERVIU Coquimbo 894863-54-O125 por 20.997,65 UF; Providencia 2490-149-LE22 por 337,5988 UF.
   - En el CSV de ChileCompra, `MontoEstimado` viene a veces en **notación científica redondeada** ("1,59e+08").
   - Conclusión: hay que normalizar moneda, IVA y año (UF/IPC) antes de sumar.
3. **GEO-CGR es la fuente geoespacial clave [V].** Trae Point (8.133), Polyline (1.188) y Multigeometry (2.445), en un formato JSON propio (no GeoJSON: `Polyline` es un arreglo plano lon,lat,…). Los registros con `SPATIAL_TOOL=NOUBICATION` (5,9 %) traen un punto por defecto repetido y hay que descartarlos. Las rutas peatonales y veredas de SERVIU vienen como **líneas sobre las calles intervenidas**, lo que permite cruzarlas con datos de veredas (agente 06). Es un portal de **declaración de los servicios**: el 59 % de las obras de mi descarga tiene avance físico 0 o vacío, lo que en muchos casos significa "no actualizado", no "no ejecutado".
4. **El BIP es la mejor fuente de "presupuesto aprobado" y "gasto del año" por proyecto [V].** Además trae magnitudes técnicas (m², ml, beneficiarios) útiles para costos unitarios. Sus datos abiertos tienen problemas serios:
   - El **datastore CKAN está truncado** en 2020 y desde 2023: 4.000 filas en 2026 contra 21.563 registros en el CSV; 13.500 contra 18.668 en 2023; 9.000 contra 16.502 en 2020. En 2019, 2021 y 2022 coincide exactamente con mi lector (15.806, 16.293 y 17.218).
   - Datastore y CSV **no contienen los mismos registros**: el 40076899 (EFE) está en el datastore y no en el CSV 2026; el 40069719 está en ambos.
   - El CSV trae **comillas sueltas** que hacen que `csv.DictReader` fusione filas (en 2026 lee 6.710 filas en vez de 21.563).
   - `EBI_DEVENGO_SIGFE` viene en 0 en todos los registros revisados.
   - Las **coordenadas BIP no están en los datos abiertos**: solo hay un indicador `EBI_TIENE_GEO`.
5. **La accesibilidad está mayoritariamente "embebida" [V].** Las licitaciones de obras de accesibilidad usan códigos UNSPSC genéricos como **72131702 "Construcción de obras civiles"**. Los pocos códigos específicos son 72101703 (aceras, veredas, cunetas), 24101601 (ascensores), 22101801/22101802 (elevador para personas / plataforma elevadora), 72101506 (mantenimiento de ascensores) y 30221010 (zona de juegos infantiles). **El UNSPSC no basta**: hace falta clasificar texto (palabras clave + embeddings + LLM con esquema).
6. **Hay falsos positivos frecuentes y bien caracterizados [V]**:
   - "Rampa" portuaria de la Dirección de Obras Portuarias: 14 obras por título solo en Puerto Montt y Chaitén.
   - "Accesibilidad" vial: "Accesibilidad par vial O'Higgins-Bulnes", "Mejoramiento accesibilidad y conectividad Tadeo Haenke" de Vialidad.
   - Ascensores-funiculares patrimoniales de Valparaíso.
   - Mantención de ascensores.
   - "Ciclovía inclusiva".
   - Menciones normativas genéricas: una licitación de arriendo de local y banquetería que exige accesibilidad; esterilización de mascotas.
   - Servicios no infraestructurales: transporte accesible, capacitación en Diseño Universal para el Aprendizaje, baños químicos.
7. **SERVIU ejecuta una línea grande y georreferenciada de "Normalización y mejoramiento de rutas peatonales" y "Conservación de veredas rutas accesibles" [V].** Ejemplos en GEO-CGR: Iquique (CLP 1.784 millones, 6-10-O122), Copiapó (CLP 1.107 millones), La Serena (CLP 1.507 millones), Illapel, Temuco, Coyhaique (CLP 1.597 millones, 657-43-O125), San Bernardo y Chillán. Estas obras son el **núcleo del gasto en accesibilidad del espacio público** y vienen con línea georreferenciada. El nombre exacto del programa MINVU que las financia no está verificado.
8. **SENADIS es pequeño y casi todo son transferencias [V].** Ley 2026 (Partida 21, Capítulo 07, Programa 01), gasto total M$ 43.473.599. Lo que tiene que ver con accesibilidad física se reduce al Programa de Apoyo a Instituciones (M$ 797.518, glosa 11: "acciones de accesibilidad en instituciones públicas, apoyo a la inclusión laboral y apoyo a instituciones educativas"). La glosa 15 obliga a informar "el número de edificios que cumplen o no cumplen la norma" de accesibilidad en edificios públicos, un **dato potencialmente valioso que no encontré publicado** (no verificado). En Presupuesto Abierto, los pagos 2025 de la asignación 24.03.006 "Aplicación Ley 20.422" suman CLP 2.352.195.235, frente a M$ 2.452.736 en la Ley 2025 (~96 % pagado) **[V]**.
9. **La inversión municipal total sirve como denominador [V].** SINIM exporta la variable IADM22 "Inversión Municipal": la suma de 344 municipios da M$ 606.403.308 en 2024 y M$ 469.226.297 en 2023, además de las transferencias SUBDERE PMU (M$ 123.148.512) y PMB (M$ 51.248.336) en 2024. La definición contable exacta de IADM22 y el efecto del parámetro `corrmon=1` no están verificados.
10. **Contraloría ha fijado criterios relevantes [V]** (`contraloria_cl_dictamenes_search`):
    - E10529N25 y D418N26 (2025–2026): el SERVIU debe exigir rebajes de vereda con sus rampas en los proyectos de pavimentación que revisa, pero el cumplimiento de la accesibilidad universal no es requisito del permiso de edificación ni de la recepción definitiva. Esto implica que la recepción de una obra **no certifica accesibilidad**.
    - E226686N22 sobre los planes de inversiones en infraestructura de movilidad y espacio público (PIIMEP) de la Ley 20.958, otra fuente de inversión local en espacio público.
    - En su CIC N°17 (18-11-2025), Contraloría analizó 166.786 obras en SISGEOB (2015–mayo 2025) y detectó 812 contratos con término anticipado **[S]**.

---

## 3. Fuentes verificadas

| Fuente | Organismo | URL exacta | Clase | Fecha consulta |
|---|---|---|---|---|
| Datos abiertos licitaciones (descarga masiva mensual) | Dirección ChileCompra | https://transparenciachc.blob.core.windows.net/lic-da/2025-12.zip y …/lic-da/2026-10.zip | A | 2026-12-05 |
| Datos abiertos órdenes de compra (descarga masiva) | Dirección ChileCompra | https://transparenciachc.blob.core.windows.net/oc-da/2026-10.zip (solo encabezado vía Range) | A | 2026-12-05 |
| API OCDS Mercado Público (sin ticket) | Dirección ChileCompra | https://api.mercadopublico.cl/APISOCDS/OCDS/listaOCDSAgnoMes/2024/03/0/10 ; …/OCDS/tender/{id} ; …/OCDS/award/{id} ; …/ocds/contract/{id} ; …/ocds/planning/{id} | A | 2026-12-05 |
| API Mercado Público v1 (con ticket) | Dirección ChileCompra | https://www.chilecompra.cl/api/ ; https://desarrolladores.mercadopublico.cl/ (no usada: requiere ticket) | E (para nosotros) | 2026-12-05 |
| Ficha pública de licitación | Dirección ChileCompra | http://www.mercadopublico.cl/fichaLicitacion.html?idLicitacion={id} (SPA, 200) ; DetailsAcquisition.aspx?idlicitacion= (403.18 con curl) | B | 2026-12-05 |
| GEO-CGR / SISGEOB API por comuna | Contraloría General de la República | https://www.contraloria.cl/opencgrapp/geocgr/api/comunas/{CUT5}/newobras | A (no documentada) | 2026-12-05 |
| Servicio MOP de geometrías para GEO-CGR | MOP – IDE | https://rest-sit.mop.gob.cl/arcgis/rest/services/IDE_MOP/GEOCGR_DATA_WFS/MapServer?f=json (metadatos OK; /query timeout) | B/E | 2026-12-05 |
| BIP – Iniciativas de inversión (CSV anuales y datastore) | MDSF – Subsecretaría de Evaluación Social | https://bid-ckan.ministeriodesarrollosocial.gob.cl/api/3/action/package_show?id=registro-de-proyectos-de-inversion | B | 2026-12-05 |
| BIP – Diccionario de datos | MDSF | datastore resource 71e4255f-4d5c-4315-827c-45559c6153dc | A | 2026-12-05 |
| Ley de Presupuestos 2026 SENADIS (PDF) | DIPRES | https://www.dipres.gob.cl/597/articles-397339_doc_pdf.pdf | B | 2026-12-05 |
| Ley de Presupuestos 2025 SENADIS (PDF) | DIPRES | https://www.dipres.gob.cl/597/articles-355166_doc_pdf.pdf | B | 2026-12-05 |
| API Presupuesto Abierto (pagos) | DIPRES | https://api.presupuestoabierto.gob.cl/api/v1/data/pagos?group-by=[...]&where={...} | A | 2026-12-05 |
| SINIM datos municipales (export) | SUBDERE | https://datos.sinim.gov.cl/datos_municipales/obtener_datos_municipales.php?... | B | 2026-12-05 |
| Portal Ciudadano de Inversión Local (PMU/PMB/FRC) | SUBDERE | https://inversionmunicipal.subdere.gov.cl/login (protegido con reCAPTCHA) | E | 2026-12-05 |
| Copia no oficial agregada SUBDERE | GitHub bastianolea | https://github.com/bastianolea/subdere_inversion_local (parquet de 5.414 filas comuna-año, solo agregados) | C | 2026-12-05 |
| Precios unitarios referenciales 2025 (Res. Ex. 3803) | SERVIU Región de Valparaíso | https://serviuvalparaiso.minvu.gob.cl/wp-content/uploads/2025/04/RES.-EX.-N%C2%B0-3803-DE-FECHA-17-04-2025-LISTADO-OBRAS-NUEVAS.pdf | B | 2026-12-05 |
| Tabla precios referenciales DS27 Coquimbo 2025 | MINVU | https://www.minvu.gob.cl/wp-content/uploads/2025/10/TABLA-DE-PRECIOS-REFERENCIALES-DS27-REGION-DE-COQUIMBO-2025.pdf (solo extracto vía Croma) | B [S] | 2026-12-05 |
| Dictámenes Contraloría | CGR (vía Croma) | https://www.contraloria.cl/pdfbuscador/dictamenes/E10529N25/html ; …/D418N26/html ; …/E226686N22/html ; …/081283N16/html | B | 2026-12-05 |
| CIC N°17 SISGEOB | CGR | https://www.contraloria.cl/web/cgr/-/cic-n17 | B [S] | 2026-12-05 |
| Informes Contraloría a SENADIS | SENADIS | https://www.senadis.gob.cl/pag/404/1672/informes_de_contraloria | E [S] | 2026-12-05 |
| Agregador de licitaciones (contraste) | todolicitaciones.cl (privado) | https://www.todolicitaciones.cl/licitacion/2422-693-LE24/... | C [S] | 2026-12-05 |

---

## 4. Datos efectivamente disponibles

### 4.1 Qué fuente entrega cada concepto de monto

| Concepto | Definición operativa | Fuente y campo | Granularidad | Verificado |
|---|---|---|---|---|
| **Presupuesto aprobado (ley)** | Monto autorizado por la Ley de Presupuestos | DIPRES Ley de Presupuestos (PDF/Excel por partida, capítulo, programa, subtítulo, ítem y asignación) | Institución/programa, sin proyecto ni comuna | [V] SENADIS 2025/2026 |
| **Presupuesto identificado/asignado del proyecto** | Recursos asignados al proyecto en el año | BIP `EBI_ASIGNADO_VIGENTE` (M$); `EBI_SOLICITADO` = pedido | Proyecto (código BIP), comuna | [V] |
| **Costo estimado del proyecto** | Costo total de la etapa postulada | BIP `EBI_COSTO_TOTAL`, `EBI_COSTO_INICIAL`, `EBI_COSTO_MODIFICADO` (M$) | Proyecto | [V] |
| **Monto licitado (estimado)** | Valor referencial publicado al licitar | ChileCompra CSV `MontoEstimado` (+ `VisibilidadMonto`, `Estimacion`); OCDS `tender.value` | Proceso | [V] (a veces oculto o en notación científica) |
| **Adjudicado** | Valor de las ofertas seleccionadas | ChileCompra CSV `MontoLineaAdjudica` con `Oferta seleccionada = Seleccionada` (por línea); OCDS `awards[].value` (CLP o CLF) | Proceso/línea/proveedor | [V] |
| **Comprometido (OC/contrato)** | Orden de compra emitida o contrato firmado | ChileCompra OC: `MontoTotalOC`, `TotalNetoOC`, `Impuestos`, `CodigoLicitacion`, `Financiamiento` (imputación presupuestaria); GEO-CGR `MONTO_CONTRATADO` y `MONTO_VIGENTE`; BIP `EBI_COSTO_LICITACION` ("monto contratado vigente"); OCDS `contracts[]` (vacío en las pruebas) | OC/contrato | [V] columnas OC; [V] GEO-CGR y BIP |
| **Ejecutado (devengado)** | Gasto devengado | BIP `EBI_GASTO_VIGENTE` (año), `EBI_GASTO_ANTERIOR`; `EBI_DEVENGO_SIGFE` (en 0); Presupuesto Abierto (devengo por documento según su documentación de integración [S]); SINIM IADM22 (probablemente devengado, no verificado) | Proyecto / institución / municipio | [V] BIP; [S] PA |
| **Pagado** | Pago efectivo | Presupuesto Abierto `/data/pagos` (suma por partida, capítulo, subtítulo, ítem y asignación; también por beneficiario RUT); GEO-CGR `AVANCE_FINANCIERO` (declarado por el servicio) | Institución/asignación; obra (declarado) | [V] |

Supuesto de trabajo: **nunca sumar conceptos distintos**. El indicador estándar del MVP debe usar "comprometido" (contrato/OC) para obras y "asignado/gasto del año" (BIP) para la planificación. Para la ejecución, GEO-CGR (avance) es una aproximación declarada, no contable.

### 4.2 Campos útiles por fuente (verificados)

- **ChileCompra licitaciones (CSV `;`, latin-1, 110 columnas)**: `CodigoExterno`, `Link` (ficha oficial), `Nombre`, `Descripcion`, `Tipo de Adquisicion`, `Estado`, `NombreOrganismo`, `sector`, `NombreUnidad`, `DireccionUnidad`, `ComunaUnidad`, `RegionUnidad`, `Obras`, `FechaPublicacion`, `FechaAdjudicacion`, `MontoEstimado`, `FuenteFinanciamiento` (texto libre: "Proyecto MINCAP folio…", "SUBDERE"…), `NumeroOferentes`, `CodigoProductoONU` (UNSPSC), `Nombre linea Adquisicion`, `Descripcion linea Adquisicion`, `Cantidad`, `UnidadMedida`, `RutProveedor`, `RazonSocialProveedor`, `MontoUnitarioOferta`, `MontoLineaAdjudica`, `Oferta seleccionada`, y criterios sociales y ambientales. Una fila corresponde a una línea por oferta. Dic-2025: 98.204 filas y 7.070 procesos. Oct-2026: 136.491 filas y 9.193 procesos.
- **ChileCompra OC (CSV `;`)**: 79 columnas, incluidas `Codigo`, `Link`, `Estado`, `MontoTotalOC`, `TotalNetoOC`, `Impuestos`, `CodigoLicitacion`, `Financiamiento`, `CiudadUnidadCompra`, `RegionUnidadCompra`, `codigoProductoONU`, `precioNeto`, `totalLineaNeto`, `EsTratoDirecto` y `EsCompraAgil`. Este archivo permite capturar **compra ágil y trato directo**, que no aparecen en el archivo de licitaciones.
- **GEO-CGR**: `ID_MERCADO_PUB`, `CODIGO_BIP`, `TITULO`, `DESCRIPCION`, `SERV_CONTR`, `SERV_MAND`, `COMUNA` (CUT), `TCOMUNA`, `REGION`, `MONTO_CONTRATADO`, `MONTO_CONTRATADO_MP`, `MONTO_VIGENTE`, `AVANCE_FINANCIERO`, `AVANCE_FIS`, `FLAG_PARALIZADO`, `T_ANTICIPADO`, fechas (adjudicación, inicio, término, recepción, liquidación), `TIPO_FIN` ("Presupuesto propio", FNDR, etc.), `MOD_CONTRATAC`, `RUT_CONTRATIS`/`NOMBRE_CONTRATIS`, `URL_ACTA` y `SPATIAL_OBJECT`. También trae **nombres de inspectores fiscales**, que no se deben almacenar ni mostrar.
- **BIP**: 87 columnas (diccionario descargado), incluidas `EBI_CODIGO`, `EBI_NOMBRE`, `EBI_DESCRIPCION`, `EBI_DESCRIPCION_ETAPA`, `EBI_ETAPA_POSTULA`, `CMN_CLAVE` (CUT), `REG_CLAVE` (clave interna: 169=Tarapacá … 186=Ñuble, mapeo deducido por mí), `EBI_RATE` (RS = recomendado satisfactoriamente), `EBI_OBSERVACIONES_RATE` (texto evaluativo con VAC/CAE), `EBI_FUENTES_FINAN` (FNDR, SECTORIAL, MUNICIPAL…), montos en M$, `EBI_MAGNITUD`/`EBI_VALOR_MAGNITUD`, `EBI_BENEFICIARIOS`, `EBI_LOCALIZACION_GEOGRAFICA` (texto) y `EBI_TIENE_GEO`. También trae nombres de usuarios evaluadores, que excluí.
- **Presupuesto Abierto**: agregaciones de pagos por `partida`, `capitulo`, `area`, `subtitulo`, `item` y `asignacion` (`count`, `sum`).
- **SINIM**: unas 345 comunas × variables × años (2001–2025), entre ellas IADM22, IADM14/15/16 (participación de la inversión), RPMU11 (PMU), RPMB10 (PMB), FIGEM y FRC.

### 4.3 Esquema de extracción propuesto (clasificación semántica + extracción estructurada)

Pipeline en cascada (supuesto de diseño; probé la etapa 1 con regex en `scratch/07/kw.py`):

1. **Filtro de alta exhaustividad (regex/BM25)** sobre título, descripción, líneas y glosa RATE. Términos positivos: accesibilidad universal, acceso universal, diseño universal, DS 50 / Decreto 50, Ley 20.422, rebaje de solera, rebaje peatonal, rebaje de vereda, dispositivo de rodado, rampa, ruta accesible, ruta peatonal, circuito accesible, podotáctil, baldosa táctil o guía, huella táctil, ascensor, plataforma elevadora, salvaescaleras, baño o servicio higiénico accesible, universal o inclusivo, plaza, juegos o playa inclusivos, semáforo sonoro, dispositivo acústico, DAPS, botonera acústica, personas ciegas o invidentes, movilidad reducida, discapacidad. Señales negativas: accesibilidad vial, portuaria, digital o web, "conectividad", camino, ruta X-NN, puente, rampa de embarcaciones o transbordadores (servicio = Obras Portuarias), funicular patrimonial, mantención de ascensores, ciclovía "inclusiva", capacitación, transporte y arriendo.
2. **Re-ranking con embeddings** (modelo multilingüe) contra prototipos por tipo de intervención, con un umbral calibrado sobre unos 300 casos etiquetados a mano.
3. **LLM con salida estructurada** (JSON Schema) solo para los candidatos (~1–3 % del total), con este esquema:

```json
{
  "id": "string (código Mercado Público o BIP)",
  "fuente": "chilecompra_lic | chilecompra_oc | ocds | geocgr | bip | dipres",
  "es_accesibilidad": "principal | componente | mencion_normativa | no_relacionado | falso_positivo",
  "falso_positivo_tipo": "vial | portuario | digital | mantencion | transporte_servicio | capacitacion | otro | null",
  "tipos_intervencion": ["rebaje_solera","vereda_ruta_peatonal","ruta_accesible_interior","rampa","podotactil","ascensor","plataforma_elevadora_salvaescalera","bano_accesible","estacionamiento_accesible","senaletica_braille_audio","semaforo_sonoro","plaza_juegos_inclusivos","playa_inclusiva","adecuacion_edificio_DS50","transporte_accesible","otro"],
  "discapacidades_beneficiadas": ["motora","visual","auditiva","cognitiva_intelectual","psicosocial","personas_mayores","cuidadores","no_especificado"],
  "tipo_activo": "espacio_publico | edificio_publico | establecimiento_educacional | salud | transporte | deportivo | cultural | vivienda | otro",
  "cantidades": [{"item":"rebaje_solera","cantidad":8,"unidad":"un|ml|m2","texto_fuente":"..."}],
  "ubicacion_textual": ["calle X entre Y y Z", "Escuela N°..."],
  "comuna_obra": "string|null", "cut_obra": "string|null",
  "montos": [{"concepto":"estimado|adjudicado|comprometido|devengado|pagado|asignado|costo_total","valor":0,"moneda":"CLP|CLF|USD","incluye_iva":"si|no|desconocido","fecha_ref":"YYYY-MM-DD","fuente_campo":"..."}],
  "proporcion_accesibilidad_estimada": "0-1|null (si es componente)",
  "evidencia": [{"campo":"descripcion","fragmento":"..."}],
  "confianza": 0.0
}
```

Reglas: los proyectos donde la accesibilidad es solo un **componente** no deben sumarse al 100 %. Si las bases o el itemizado permiten estimar la proporción, se usa; si no, se reportan por separado como "inversión con componente de accesibilidad". El LLM debe citar el fragmento de evidencia. Las bases en PDF (itemizados) solo están en la ficha de Mercado Público y su descarga automatizada no fue probada.

---

## 5. Pruebas de acceso realizadas

Todas el 2026-12-05, hora de Chile.

| # | Comando / consulta | Resultado real |
|---|---|---|
| 1 | `curl https://api.mercadopublico.cl/APISOCDS/OCDS/listaOCDSAgnoMes/2024/03/0/10` (20:16) | 200, JSON OCDS 1.2, `pagination.total = 13413`, URLs de tender, award, planning y contract por proceso |
| 2 | `curl …/APISOCDS/OCDS/tender/926-4-LP24` | 200, releases con parties, items (UNSPSC), tenderPeriod y procurementMethodDetails |
| 3 | `curl …/OCDS/award/5251-22-LE24` y `…/ocds/contract/5251-22-LE24` | Award 200: CLP 31.808.159, Ingeniería Barreto y Cía. Ltda. Contract: 200 con 67 bytes (sin contrato) |
| 4 | `curl …/ocds/{planning,tender,award,contract}/2423-81-LQ25` | Tender: CLP 153.866.471 (LQ); award: CLP 123.139.615; planning y contract vacíos (67 bytes) |
| 5 | OCDS tender/award de 9 IDs de GEO-CGR (21:01) | 6 awards con valor (2 en CLF/UF); 3 IDs sin `releases` en award (2342-52-LP25, 1658-317-LE25, 2422-693-LE24) |
| 6 | `curl -I …/lic-da/{2024-3,2025-1,2025-6,2025-12,2026-1,2026-6,2026-9,2026-10}.zip` | Todos 200; 12–24 MB; Last-Modified hasta 2026-12-05 |
| 7 | Descarga `lic-da/2026-9.zip` con `curl -C -` | Se cortó en 7,6 MB; reanudar falló con **exit 33** (Range no soportado con la `x-ms-version` por defecto) |
| 8 | `curl -H "x-ms-version: 2020-04-08" -r 0-99 …/lic-da/2025-12.zip` | **206** (Range sí funciona con cabecera de versión moderna) |
| 9 | Descarga completa `lic-da/2025-12.zip` (20:39) y `2026-10.zip` (20:55) | OK, 12.180.712 y 17.023.460 bytes; CSV interno de 195 MB (procesado en streaming desde el zip y luego borrado) |
| 10 | `curl -r 0-400000 -H "x-ms-version: 2020-04-08" …/oc-da/2026-10.zip` + inflado parcial con zlib | 206; se leyó el encabezado del CSV de OC (79 columnas) sin descargar los 107 MB |
| 11 | `curl -A Mozilla …/DetailsAcquisition.aspx?idlicitacion=1039532-38-LE22` | **403.18 Forbidden** (IIS) |
| 12 | `curl …/fichaLicitacion.html?idLicitacion=1039532-38-LE22` | 200 (1.749 bytes, SPA); Croma `extract_markdown effort=max` → "No readable content was found" |
| 13 | `curl …/opencgrapp/geocgr/api/comunas/13101/newobras` (1.er intento) | Timeout (000) |
| 14 | Mismo, con `-m 80 -A Mozilla` | 200, 1.897.209 bytes, 732 obras, 31,5 s |
| 15 | `fetch_geocgr.py` sobre 28 comunas, con 6 s de pausa | 26 OK; 13110 y 15101 fallaron una vez (`Temporary failure in name resolution`, `IncompleteRead`) y funcionaron al reintentar. Total 11.862 filas |
| 16 | `curl https://rest-sit.mop.gob.cl/…/GEOCGR_DATA_WFS/MapServer?f=json` | 1.º: curl exit 6 (DNS); 2.º: 200 con capas PuntoAdjudicacionType y LineaAdjudicacionType. `/0/query?...` → timeout (000) |
| 17 | `package_show?id=registro-de-proyectos-de-inversion` (bid-ckan) | 200; 11 recursos (diccionario, 2019–2027, combinado de 380.905.685 bytes) |
| 18 | `datastore_search?resource_id=<2026>&q=accesibilidad universal&limit=50` | 200, total 385 |
| 19 | `datastore_search … limit=0` por año (2019–2027) | Totales 15.806 / 9.000 / 16.293 / 17.218 / 13.500 / 9.250 / 7.000 / 4.000 / 1.500; `total_was_estimated: false` |
| 20 | Lectura en streaming de los CSV BIP con `csv.DictReader` (bip_stream.py) | 2026: 6.710 filas, 2021: 915 filas → **fusión de filas por comillas sueltas** |
| 21 | Lector por líneas (bip_stream2.py, el registro empieza con `^\d{7,8};\d+;\d{4};`) | 2019: 15.806, 2020: 16.502, 2021: 16.293, 2022: 17.218, 2023: 18.668, 2024: 16.702, 2025: 14.924, 2026: 21.563 registros. Coincide con el datastore en 2019, 2021 y 2022 |
| 22 | `datastore_search filters={"EBI_CODIGO":40055601}` (2026) | 0 resultados, aunque el código está en el CSV 2026; el 40076899 está en el datastore pero en ninguna línea del CSV |
| 23 | `curl https://www.dipres.gob.cl/597/articles-397339_doc_pdf.pdf` + pypdf | 200, 147.091 bytes; texto "LEY DE PRESUPUESTOS AÑO 2026", asignaciones SENADIS |
| 24 | `GET api.presupuestoabierto.gob.cl/api/v1/data/pagos?group-by=["partida","capitulo","subtitulo"]&where={"periodo":2025,"partida":"21","capitulo":"07"}` | 200; subtítulo 24: CLP 30.225.253.902; subtítulo 22: CLP 1.019.820.896 |
| 25 | Ídem, `group-by=["subtitulo","item","asignacion"]`, subtítulo 24 | 24.03.006: CLP 2.352.195.235; 24.03.002: CLP 1.320.081.984; 24.09.001: CLP 4.170.901.127 |
| 26 | POST `datos.sinim.gov.cl/datos_municipales/obtener_datos_filtros.php` sin cookie | 200 con HTML vacío; con cookie de sesión y `X-Requested-With`: JSON de subáreas y variables |
| 27 | GET `obtener_datos_municipales.php?area[]=1&subarea[]=170,485&variables[]=1103,3893,3883&periodos[]=25,24&regiones[]=T&municipios[]=T&corrmon=1` | 200, XML Excel 2003; 345 comunas (convertido a `scratch/07/sinim_inversion_2023_2024.csv`) |
| 28 | Nueva consulta a SINIM (área 07, población) | **Llamada rechazada por el entorno ("User rejected this tool call")**; no la repetí |
| 29 | `curl https://inversionmunicipal.subdere.gov.cl/login` | 200; formulario con **Google reCAPTCHA** (`data-callback="enableBtn"`); no lo automaticé |
| 30 | `curl -L github.com/bastianolea/…/datos_subdere.parquet` | 81.149 bytes; 5.414 filas × 5 columnas (comuna, año, monto, días, n), solo agregados |
| 31 | `curl` PDF de SERVIU Valparaíso, Res. Ex. 3803/2025 + pypdf | 200, 1.359.305 bytes; partidas 9.6, 9.7, 10.7 y 10.9 confirmadas (sección 6) |
| 32 | Croma `contraloria_cl_dictamenes_search("accesibilidad universal municipalidad obras veredas")` | 4 resultados (D418N26, E10529N25, E226686N22, 081283N16) |
| 33 | Croma `web_search` (GEO-CGR, API ticket, BIP, SUBDERE, costos) | Útil para encontrar la API GEO-CGR (gist de un tercero) y la Res. 3803 |
| 34 | `curl https://observatoriofiscal.cl/` | 000 (sin respuesta, exit 6). No se investigó más el Observatorio del Gasto Fiscal |

---

## 6. Ejemplos reales

### 6.1 Procesos y proyectos (extracto de `procurement_sample.json`)

| ID | Nombre | Organismo | Comuna | Monto (concepto) | Fuente |
|---|---|---|---|---|---|
| 657-43-O125 | Normalización y mejoramiento rutas peatonales Región de Aysén, comuna de Coyhaique | SERVIU Aysén | Coyhaique | CLP 1.596.721.643 (contratado / adjudicado OCDS) | GEO-CGR + OCDS |
| 4988-44-LR24 | Mejoramiento acceso universal y aceras centro norponiente Concepción | Municipalidad de Concepción | Concepción | CLP 5.631.076.912 (contratado) | GEO-CGR |
| 2342-52-LP25 | Rebaje de veredas en el centro de San Bernardo | Municipalidad de San Bernardo | San Bernardo | CLP 121.853.025 (contratado) | GEO-CGR |
| 2494-33-LQ23 | Construcción plaza inclusiva Terrazas del Sol 1 | Municipalidad de Coyhaique | Coyhaique | Estimado CLP 170.706.000 → adjudicado CLP 142.135.620 | GEO-CGR + OCDS |
| 1298357-25-LE25 | Adquisición e instalación plataforma salvaescalera (Teatro Municipal) | Corporación Cultural Municipal de Chillán | Chillán | Estimado CLP 14.710.939 → adjudicado CLP 12.176.384 (Total Access SpA) | ChileCompra |
| 2297-35-LE26 | Provisión e instalación balizas solares, dispositivos sonoros peatonales, cruce diagonal | Municipalidad de Osorno | Osorno | Adjudicado total CLP 11.336.966; línea "dispositivos sonoros peatonales inclusivos" CLP 1.747.960 | ChileCompra |
| 691944-29-L126 | Adquisición baldosas podotáctil y otros | Municipalidad de Curanilahue | Curanilahue | 526 baldosas podotáctiles MINVU a CLP 5.500 c/u (CLP 2.893.000) | ChileCompra |
| 40076899 | Normalización accesibilidad universal estaciones El Sol, El Belloto y Sargento Aldea, EFE Valparaíso | EFE | (multicomunal, Valparaíso) | Costo total etapa M$ 11.799.948; solicitado 2026 M$ 1.234.662; RATE RS (02-10-2026) | BIP (datastore) |
| 40055601 | Normalización obras menores de accesibilidad universal en recintos de la red de EFE | EFE | (nacional) | Costo M$ 766.452; asignado M$ 192.000; gasto del año M$ 94.634; contratado M$ 344.134 | BIP (CSV) |
| 40068195 | Adquisición de salvaescaleras portátiles en la red Metro S.A. | Metro S.A. | (RM) | Costo M$ 751.680; asignado M$ 734.000; gasto M$ 7.777 | BIP (CSV 2025) |

La muestra completa tiene 56 registros: 30 de GEO-CGR (27 con coordenadas reales; 3 marcados `NOUBICATION` con las coordenadas anuladas), 15 de ChileCompra y 11 del BIP. Cubre las 16 regiones y 32 tipos de intervención. Cada registro trae montos etiquetados por concepto y moneda, `source_name`, `retrieved_at` y una clasificación tentativa (principal o componente). Los proveedores que son personas naturales (RUT < 50.000.000) aparecen anonimizados.

### 6.2 Costos unitarios referenciales

| Intervención | Valor | Unidad | Fuente | Notas |
|---|---|---|---|---|
| Rebaje de soleras (incluye solera) | 0,9171 UF (≈ CLP 35.444) | ml | SERVIU Valparaíso, Res. Ex. 3803 (17-04-2025), ítem 10.9 [V] | P.U. con 40 % de gastos generales y utilidades y 19 % de IVA; UF 38.647,94 al 28-02-2025 |
| Dispositivo de rodado en hormigón con baldosa MINVU táctil (con alas o tres pendientes) | 9,0355 UF (≈ CLP 349.203) | un | Ídem, ítem 9.6 [V] | Es el "rebaje peatonal" completo |
| Baldosa MINVU táctil 40×40×3,8 (suministro y colocación) | 2,0943 UF (≈ CLP 80.940) | m² | Ídem, ítem 9.7 [V] | |
| Acera HC e=0,07 m | 0,7933 UF (≈ CLP 30.659) | m² | Ídem, ítem 9.2 [V] | Rehacer acera: 1,0089 UF (≈ CLP 38.992) |
| Acera HC e=0,10 m | 0,9475 UF (≈ CLP 36.619) | m² | Ídem, ítem 9.4 [V] | |
| Baldosa podotáctil MINVU 40×40 ocre (solo material) | CLP 5.500 neto | unidad (≈ CLP 34.375/m², 6,25 u/m²) | Licitación 691944-29-L126, Curanilahue, oct-2026 [V] | Sin instalación |
| Baldosa podotáctil guía/alerta 40×40 e=3,6 cm | 0,9754 / 0,9600 UF (zona 1) | m² | MINVU, tabla DS27 Coquimbo 2025 [S] | Solo extracto |
| Dispositivo sonoro peatonal en una intersección (global) | CLP 1.747.960 neto | intersección | Licitación 2297-35-LE26, Osorno, oct-2026 [V] | 1 cruce; alcance exacto en EETT |
| Botonera digital acústica DAPS | CLP 1.687.800 | unidad | 2422-693-LE24, Puente Alto (16 unidades) [S] | Cantidad 16 [V] por OCDS; precio solo en el agregador |
| Rebajes con baldosa táctil (8 dispositivos + demarcación + limpieza) | CLP 4.117.647 neto total (≈ CLP 515 mil por dispositivo, todo incluido) | global | 1039532-38-LE22, Quintero (OCDS award) [V] | |
| Plataforma elevadora | CLP 31.808.159 (2024) y CLP 38.453.530 (2025) | un | GEO-CGR 5251-22-LE24 (UTEM) y 2889-11-LE25 (U. del Bío-Bío) [V] | |
| Salvaescaleras (teatro) | CLP 12.176.384 neto | un | 1298357-25-LE25 [V] | |
| Ascensor en edificio público existente | CLP 186.985.500 y CLP 259.900.000 | obra | GEO-CGR 825-29-O117 (Gob. Provincial de Concepción, 2018) y 825-21-O117 (Ñuble, 2017) [V] | Incluye obras civiles; muy variable |
| Equipo de ascensor (solo suministro y montaje) | CLP 31.939.600 | un | GEO-CGR 5756-1-LE21 (U. de Chile) [V] | Obras civiles aparte: CLP 77.659.568 (5756-5-LP22) |
| Baño accesible en escuela | CLP 19.121.310 | obra | GEO-CGR 1658-317-LE25 (Temuco) [V] | Licitado por CLP 23.000.000 (OCDS) |
| Servicio higiénico inclusivo (espacio público) | CLP 18.898.351 (2018) | obra | GEO-CGR 2490-55-LE18 (Providencia) [V] | |
| Remodelación de edificio público para accesibilidad (rampa, vanos, cubierta) | M$ 90.000 por 400 m² (≈ CLP 225.000/m²) | m² | BIP 40081583 (IND Aysén) [V] | Costo postulado, no contratado |

Para pasar a precios del año hay que usar la UF de la fecha de referencia. Los precios de licitación son netos o brutos según la fuente (ver hallazgo 2).

---

## 7. Cobertura geográfica

- **ChileCompra y OCDS**: nacional, todos los organismos que compran por Mercado Público (municipios, servicios, universidades estatales, GORE). La ubicación es solo la **comuna de la unidad compradora** (`ComunaUnidad`, a veces vacía: 3 de 15 casos en la muestra). La dirección de la obra está únicamente en las bases o anexos PDF. Precisión: comuna, con riesgo de error cuando un organismo regional o nacional compra para otra comuna.
- **GEO-CGR**: nacional según Contraloría [S]; yo descargué 26 comunas (las 16 capitales regionales y 10 más, incluidas comunas rurales como Alto Biobío, Illapel y Chaitén). Cubre **obras** contratadas por organismos que usan Mercado Público y marcan "obra". Precisión: punto o línea ingresado por el servicio. `SPATIAL_TOOL` vale `DRAW` (dibujado) en 10.489 casos, `KML` (archivo cargado) en 670 y `NOUBICATION` en 703 (5,9 %). Verifiqué que `NOUBICATION` corresponde a **puntos por defecto repetidos**: la misma coordenada aparece 113, 109 y 106 veces en Santiago, Temuco y Puente Alto. Esas obras **no tienen ubicación real** y hay que descartar sus coordenadas (en la muestra lo hice en 3 de 30 registros). Es georreferencia de obra, no de comuna. El 0,8 % no tiene geometría.
- **BIP**: nacional. La comuna viene en `CMN_CLAVE` (en la muestra: 5 de 11 sin comuna por ser proyectos regionales, intercomunales o nacionales). Según el indicador `EBI_TIENE_GEO`, el sistema tiene coordenadas, pero estas no se publican en los datos abiertos [I].
- **SINIM**: las 345 comunas, con dato anual.
- **DIPRES y Presupuesto Abierto**: nivel institucional y programa; sin territorio salvo que la institución sea regional (GORE, SERVIU y servicios de salud regionales).

---

## 8. Limitaciones

1. **No hay etiqueta presupuestaria de accesibilidad**: toda cifra agregada depende de un clasificador y es una **estimación (clase D)**. Las cotas por título subestiman; las cotas por mención en el texto sobreestiman, porque incluyen menciones normativas.
2. **Componentes no separables**: en un "Mejoramiento integral Av. X" no se puede saber qué parte es accesibilidad sin el itemizado del PDF.
3. **Datos BIP abiertos inconsistentes** (datastore truncado, CSV mal formado, conjuntos distintos). Mi lector robusto recupera los registros y los nombres, pero **la mayoría de los registros tiene un número de columnas distinto al encabezado** (por ejemplo, 755 de 21.563 bien formados en 2026). Los **montos de esos registros no son fiables** sin un lector más fino (por ejemplo, reconocer campos entrecomillados con `;` internos). Esto quedó pendiente.
4. **GEO-CGR** es declarativo: avance físico 0 en el 59 %, montos simbólicos (CLP 1, 2, 18…) en contratos a precios unitarios, IVA heterogéneo y filas duplicadas por multi-ubicación. La API no está documentada y puede cambiar o limitar el acceso; tarda 7–110 s por comuna.
5. **ChileCompra**: el archivo de licitaciones no incluye compra ágil, trato directo ni convenio marco (para eso está el archivo OC de ~100 MB/mes, no descargado completo). `MontoEstimado` puede estar oculto o redondeado. La ficha web bloquea a curl (403.18) y es SPA.
6. **SUBDERE (PMU/PMB/FRIL)**: el portal oficial está detrás de reCAPTCHA. No hay descarga masiva libre verificada. FRIL es un fondo de los GORE y no lo investigué en detalle.
7. **Contraloría**: no encontré (ni busqué a fondo) informes de auditoría específicos sobre la inversión en accesibilidad. Croma cubre dictámenes, no informes de fiscalización.
8. **MINVU/SERVIU**: no verifiqué datos abiertos de Pavimentación Participativa, Quiero Mi Barrio ni Espacios Públicos (listados de proyectos). Sus obras sí aparecen en GEO-CGR y en el BIP.
9. **Población con discapacidad por comuna** no la verifiqué yo (es tarea del agente 02). Los indicadores per cápita quedan como fórmulas.
10. **Privacidad**: GEO-CGR y BIP traen nombres de funcionarios y ChileCompra trae proveedores que son personas naturales. Hay que filtrarlos en la ingesta.

---

## 9. Oportunidades de innovación

1. **"Sigue el peso de la accesibilidad"**: una línea de tiempo por proyecto que une Ley de Presupuestos/BIP (asignado) → licitación (estimado) → adjudicación (OCDS) → contrato y OC (comprometido) → GEO-CGR (avance y ubicación) → Presupuesto Abierto (pagado), con alertas de proyectos paralizados (`FLAG_PARALIZADO`, `T_ANTICIPADO`) o con sobrecosto (`MONTO_VIGENTE`/`MONTO_CONTRATADO` > 1,3). Ninguna plataforma chilena lo hace hoy para accesibilidad (no verificado de forma exhaustiva; ver agente 09).
2. **Mapa de inversión georreferenciada sobre la brecha observada**: las líneas de rutas peatonales SERVIU de GEO-CGR superpuestas a las veredas y cruces sin rebaje (agente 06/08) permiten ver dónde se invirtió y dónde no.
3. **Calculadora de cierre de brechas** con costos SERVIU por región: N cruces sin rebaje × 9,0355 UF por dispositivo de rodado + m² de vereda × 0,79–1,01 UF, comparada con la inversión histórica de la comuna (años para cerrar la brecha al ritmo actual).
4. **Clasificador abierto "¿es accesibilidad?"** con un conjunto etiquetado de falsos positivos chilenos (rampas portuarias, accesibilidad vial, funiculares): un aporte reutilizable de valor técnico para el jurado.
5. **Benchmark de precios**: distribución de precios adjudicados por tipo de intervención (salvaescaleras, plataformas, baños accesibles) para que municipios pequeños estimen presupuestos, y detección de precios atípicos.
6. **Radar de licitaciones abiertas** (estado "Publicada") con accesibilidad, para que organizaciones de personas con discapacidad participen en consultas o fiscalicen.
7. **Cumplimiento de la glosa 15 de SENADIS**: pedir por Ley de Transparencia el informe semestral de edificios públicos que cumplen o no la norma y georreferenciarlo.

---

## 10. Recomendaciones para el MVP

1. **Ingesta mínima (todo sin clave)**:
   - GEO-CGR para las comunas piloto (por ejemplo, la RM y 3 regiones), con caché diaria.
   - BIP con el lector robusto, 2019–2026 (solo nombres y códigos para conteos; montos desde el datastore cuando exista el registro).
   - Licitaciones de ChileCompra de los últimos 12–24 meses, en streaming desde el zip, guardando solo los candidatos.
   - OCDS award y tender para los candidatos (1 petición/s).
   - SINIM IADM22 como denominador.
   - Ley de Presupuestos y Presupuesto Abierto para el contexto nacional (SENADIS, MINVU).
2. **Modelo de datos**: la tabla `inversion_evento(id_proceso, id_bip, concepto, monto, moneda, incluye_iva, fecha_ref, fuente, url)` se separa de `proyecto(id, nombre, tipo_intervencion, proposito, geometria, cut, precision_ubicacion, confianza)`. Así se evita mezclar conceptos.
3. **Normalización**: UF/IPC a pesos del año más reciente; marcar IVA "desconocido" cuando no se sepa; deduplicar por (ID_MERCADO_PUB, código BIP).
4. **Indicadores** (fórmulas; se reportan siempre con la cobertura y la confianza):
   - **Inversión en accesibilidad por habitante** (comuna c, período t) = Σ monto_comprometido de los proyectos con propósito "principal" ubicados en c y adjudicados en t ÷ población(c, t). Datos: GEO-CGR y ChileCompra (comprometido), BIP (alternativa: asignado), población INE (agente 02).
   - **Inversión por persona con discapacidad** = el mismo numerador ÷ PcD estimadas(c) (ENDIDE/Censo, agente 02). Si no hay dato comunal, usar una estimación regional y marcarla como D.
   - **Intensidad relativa** = inversión en accesibilidad(c, t) ÷ inversión municipal total IADM22(c, t) (o ÷ inversión total GEO-CGR(c, t)). Referencia observada: 0,4 % en las 26 comunas analizadas.
   - **Evolución histórica** = serie anual de (a) número de IDI BIP con accesibilidad en el título, (b) porcentaje de IDI que mencionan accesibilidad (9,8 % en 2019 → 13,5 % en 2026) y (c) monto comprometido en GEO-CGR por año de adjudicación. Se muestra la variación interanual y la tendencia a 3 años.
   - **Brecha necesidad–inversión** = costo estimado de cerrar los déficits observados (Σ cantidad_déficit_i × costo_unitario_i, con costos SERVIU regionales) − inversión comprometida en los últimos N años. Variante: **años para cerrar la brecha** = costo de la brecha ÷ inversión anual promedio. Datos: inventario de déficits (agentes 04/06/08) y costos unitarios (sección 6.2).
   - **Distribución territorial** = índice de concentración (Gini o curva de Lorenz) de la inversión per cápita entre comunas, y mapa de proyectos (puntos/líneas de GEO-CGR) contra la densidad de población con discapacidad.
   - **Seguimiento de ejecución** = el porcentaje de avance financiero (AVANCE_FINANCIERO ÷ MONTO_VIGENTE), el porcentaje de avance físico (AVANCE_FIS), los proyectos paralizados o con término anticipado, el sobrecosto (MONTO_VIGENTE ÷ MONTO_CONTRATADO − 1) y el retraso (fecha real o actual menos la fecha de término estimada).
   - **Eficacia de la licitación** = la tasa de licitaciones desiertas o revocadas en accesibilidad frente al total y el número promedio de oferentes (`NumeroOferentes`). En la muestra hay casos desiertos (Peñalolén 2403-114-LE25) y revocados (Angol 2744-76-LE25).
5. **Mensajes al usuario**: mostrar siempre "inversión identificada" (no "inversión total"), con la fuente, el concepto del monto y la confianza del clasificador. Que no aparezca inversión no significa que no la haya.
6. **Ticket de Mercado Público**: obtenerlo solo si se necesitan OC en tiempo real o búsqueda por fecha. Es gratis, requiere ClaveÚnica y RUT real, hay un ticket por persona y un límite de 10.000 solicitudes diarias, y se recomienda la carga nocturna (22:00–07:00) [S: chilecompra.cl/api y desarrolladores.mercadopublico.cl]. No me registré.

---

## 11. Preguntas que todavía deben investigarse

1. ¿Cómo leer correctamente todos los campos del CSV BIP? ¿Hay un delimitador o entrecomillado consistente, o conviene el archivo combinado 2019–2027 (381 MB)? ¿Se pueden obtener las coordenadas BIP (BIP Consulta, Tablero de gestión)?
2. ¿GEO-CGR tiene un límite de uso o un endpoint nacional (no por comuna)? ¿El campo `MONTO_CONTRATADO` incluye IVA según el tipo de servicio? ¿Qué significan exactamente `RECEPCION`, `LIQUIDACION` (-1) y `MULTIREG`/`MULTICOM`?
3. ¿Qué proporción de las obras de accesibilidad se compra por compra ágil o trato directo (archivo OC)? Requiere procesar en streaming 1–2 meses del archivo OC (~100 MB cada uno).
4. ¿Cuál es el programa MINVU que financia la "Normalización y mejoramiento de rutas peatonales" de los SERVIU, y cuál es su presupuesto anual en la Ley (Partida 18)?
5. ¿Existen datos abiertos de Pavimentación Participativa, Quiero Mi Barrio y Espacios Públicos con listados de proyectos y montos?
6. ¿Cómo acceder a los proyectos PMU/PMB/FRIL sin pasar por el reCAPTCHA (solicitud por transparencia, IDE SUBDERE "Descargas con filtros")?
7. ¿SENADIS publica el informe de la glosa 15 (edificios públicos que cumplen la norma)? ¿Y las bases y resultados de EDLI (Desarrollo Inclusivo Territorial) por comuna?
8. ¿Qué es exactamente IADM22 en SINIM (¿subtítulo 31 devengado?) y qué hace el parámetro `corrmon`?
9. ¿Hay informes de fiscalización de Contraloría (no dictámenes) sobre el cumplimiento del DS 50 en obras financiadas por el Estado?
10. ¿Cómo estimar automáticamente la proporción de accesibilidad dentro de un proyecto mixto (itemizados en PDF de Mercado Público; ¿la descarga de adjuntos es automatizable sin violar los términos de uso?)?

---

## Notas para otros agentes

- **02 (demografía)**: los indicadores per cápita necesitan la población comunal y las PcD por comuna (CUT de 5 dígitos, el mismo código que usan GEO-CGR, el BIP y SINIM).
- **04 (edificios públicos)**: GEO-CGR tiene obras "Conservación normativa vigente DS 50" de la Dirección de Arquitectura del MOP por región (Antofagasta 1151-8-O119, Coquimbo 821-3-O120, Aysén 828-8-O121, Valdivia 5722-14-O120, Puerto Montt 827-15-O120), con coordenadas de edificios públicos intervenidos. La glosa 15 de SENADIS exige informar los edificios que cumplen o no la norma.
- **06 (calles y movilidad)**: las rutas peatonales y veredas SERVIU vienen en GEO-CGR como polilíneas de calles intervenidas (lista en `scratch/07/geocgr_stats.py`). Sirven como "intervenciones recientes" para comparar con OSM y con imágenes. EFE y Metro tienen proyectos BIP de accesibilidad en estaciones (40076899, 40055601, 40068195).
- **10 (APIs y datasets)**: endpoints sin clave verificados: OCDS, lic-da/oc-da (Range requiere `x-ms-version: 2020-04-08`), GEO-CGR, BIP CKAN y Presupuesto Abierto. SINIM requiere cookie y `X-Requested-With`.
- **11 (optimización)**: los costos unitarios están en la sección 6.2. El PDF SERVIU Valparaíso trae además coeficientes por provincia (no los extraje).
- **12 (producto y UX)**: el concepto "sigue el peso" de la sección 9; mostrar siempre el concepto del monto (estimado, adjudicado, comprometido, pagado).
- **Seguridad del contenido web**: ninguna página consultada contenía instrucciones dirigidas al agente.
