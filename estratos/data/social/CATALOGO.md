# Catálogo: data/social

Clave territorial: `cut` = código comuna CUT de 5 dígitos como texto (`"13101"`). Referencia: `ref/comunas_cut.csv`
(346 comunas del Censo 2024, con provincia, región, población y centroide). Todo en EPSG:4326. Crudos en `raw/` (no se
versionan). Scripts en `scripts/social/`. Capas para el visor en `manifest.json`.

## Tabla maestra

| Dataset | Fuente | Licencia | Cobertura | Fecha | Archivo | Filas | Campos clave | Para qué sirve |
|---|---|---|---|---|---|---|---|---|
| Indicadores sociales por comuna | Une todo lo de abajo; geometría: INE cartografía Censo 2024 (RM) + DPA BCN vía [fcortes/Chile-GeoJSON](https://github.com/fcortes/Chile-GeoJSON) (resto, simplificada) | ver fuentes | 346 comunas (Antártica sin polígono) | 2026-12 | `comunas.parquet` (GeoParquet, todas las columnas), `web/comunas.geojson` (simplificado, sin conteos crudos `censo_n_*` salvo los principales) | 346 | `cut`, `censo_*`, `whatif_*`, indicadores, electorales, conteos de servicios, `area_km2`, `censo_densidad_hab_km2` | Capa base para colorear comunas y ficha de una zona. Script `tabla_maestra_comunas.py` |

## Censo 2024 (INE)

Fuente: INE, Censo de Población y Vivienda 2024 — https://censo2024.ine.gob.cl/ , descargas en
`https://storage.googleapis.com/bktdescargascenso2024/` (`Datos_agregados/Base_zona_localidad_CPV24.zip`,
`Cartografia/GEOPARQUET/Cartografía_censo2024_R13.zip`). Licencia CC BY-SA 4.0 (citar «Fuente: INE, Censo de
Población y Vivienda 2024»). Publicación de bases agregadas y cartografía: dic-2025. Valores suprimidos por el INE (`*`
o negativos) quedan NULL.

| Dataset | Cobertura | Archivo | Filas | Campos clave | Para qué sirve |
|---|---|---|---|---|---|
| Censo por comuna | Chile, 346 comunas; población cuadra exacto con la oficial (18.480.432; hogares 6.596.527; viv. particulares 7.638.396) | `censo/censo2024_comunas.parquet` | 346 | `cut`, ~180 conteos `n_*` (población por sexo y edad, inmigrantes, pueblos originarios, discapacidad, educación, ocupación, CIUO/CAENES, transporte al trabajo, hogares, tenencia, combustibles, internet, tipo de vivienda, dormitorios, `n_viv_hacinadas`, `n_viv_irrecuperables`, `n_hog_allegados`, `n_deficit_cuantitativo`, materialidad, agua, saneamiento), `prom_edad`, `prom_escolaridad18` y derivados `pct_60_mas`, `pct_0_13`, `pct_inmigrantes`, `pct_terciaria_18mas`, `tasa_desocupacion`, `pct_ocupados_transporte_publico/auto/camina_bici`, `pct_hogares_internet`, `pct_hogares_arriendo`, `pct_viv_departamento`, `pct_viv_hacinadas`, `pct_viv_irrecuperables`, `pct_hogares_calefaccion_lena`, `personas_por_hogar` | Demografía, vivienda y hacinamiento comunal. Script `censo_01_comunas_zonas.py` |
| Censo por zona censal / localidad (tabla) | Chile, 15.006 zonas urbanas y localidades rurales | `censo/censo2024_zonas.parquet` | 15.006 | `cut`, `id_zona`, `id_localidad`, `area_c` (1 urbano, 2 rural), mismos conteos y derivados | Detalle sub-comunal en todo Chile; une a la capa Zonal de la cartografía de cada región por `ID_ZONA` |
| Zonas censales RM con geometría | RM: 1.865 zonas urbanas + 444 localidades rurales (7.291.744 personas) | `censo/censo2024_zonas_rm.parquet`, `web/censo2024_zonas_rm.geojson` (4,2 MB) | 2.309 | `cut`, `tipo`, `id_zona`, `n_per`, `n_hog`, `n_vp`, `densidad_hab_km2`, derivados `pct_*` | Mapa coroplético fino del Gran Santiago; ponderar zona→comuna al seleccionar áreas. Script `censo_02_geo_rm.py` |
| Manzanas RM con geometría | RM: 66.873 manzanas/entidades (7.059.040 personas; el resto está en manzanas con datos suprimidos o fuera de manzana) | `censo/censo2024_manzanas_rm.parquet` (todas las columnas), `web/censo2024_manzanas_rm.geojson` (19,1 MB; 50.397 con población, columnas `cut`, `n_per`, `n_vp`, `pct_viv_hacinadas`) | 66.873 | `cut`, `manzent` (código de manzana INE), `ID_ZONA`, `n_per`, `n_hog`, `n_vp`, conteos y derivados | Extrusión 3D de población/viviendas por manzana. Scripts `censo_02_geo_rm.py`, `censo_03_manzanas_web.py` |
| Manzanas/entidades de todo Chile (tabla) | Chile, 346 comunas; suma 18.480.432 personas | `censo/censo2024_manzanas_chile.parquet` | 197.032 | `cut`, `manzent`, `ID_ZONA`, `AREA_C`, `TIPO_MZ`, todos los conteos `n_*` | Unir por `manzent` a la capa `_Manzanas` de la cartografía de cualquier región. Script `censo_04_manzanas_chile.py` |

Para otras regiones: la misma receta con `Cartografía_censo2024_RNN.zip` (capas `_Zonal`, `_Localidades`, `_Manzanas`
ya traen los conteos). No se bajaron por el ancho de banda compartido de la hackathon.

## What If Chile (agentes)

| Dataset | Fuente | Licencia | Cobertura | Fecha | Archivo | Filas | Campos clave | Para qué sirve |
|---|---|---|---|---|---|---|---|---|
| Población de agentes por comuna | What If Chile (`~/japs/venture-what-if/what-if-chile/backend/data/agentes`): Censo 2024 + Casen 2024 + CEP 96 imputados | proyecto propio; citar INE, MDSF Casen 2024 y CEP N° 96 | 346 comunas, 1.546.322 agentes = 15.463.163 personas de 14+ | nov-2026 | `whatif_agentes_por_comuna.parquet` (prefijo `whatif_` en la maestra) | 346 | `n_agentes`, `edad_media`, `nse_quintil_medio`, `pct_pobreza_ingresos`, `politica_media_1a10`, `pct_izquierda/centro/derecha`, `pct_confia_gobierno/municipalidad/carabineros`, … | Mostrar quiénes «responderían» en una zona antes de simular. Ojo: lo político es imputado y no reproduce el patrón electoral comunal. Script `whatif_agentes_por_comuna.py`; integración en `WHATIF_INTEGRACION.md` |

## Indicadores comunales (Casen/SAE, CEAD, SINIM)

Unidos en `indicadores/indicadores_comunales.parquet` (346 filas × 68 columnas). Scripts `indicadores_casen_sae.py`,
`indicadores_cead.py`, `indicadores_sinim.py`, `indicadores_unir.py` (normalización y match de CUT en `indicadores_comun.py`).

| Dataset | Fuente | Licencia | Cobertura | Fecha | Archivo | Filas | Campos clave | Para qué sirve |
|---|---|---|---|---|---|---|---|---|
| Pobreza comunal 2024 (estimación de áreas pequeñas sobre Casen 2024) | MDSF Observatorio Social, https://observatorio.ministeriodesarrollosocial.gob.cl/pobreza-comunal-2024 | no declarada (estadística pública) | 345 comunas (sin Antártica); CUT por código oficial, 100 % | 2024 (descarga 05-12-2026) | `indicadores/casen_sae_pobreza.parquet` | 345 | `pobreza_ingresos_2024_pct` y `pobreza_multidimensional_2024_pct` (% con `_li_pct`/`_ls_pct` del intervalo), `_personas`, `_en_muestra_casen`, `_tipo_estimacion`, `poblacion_proyectada_2024` | Vulnerabilidad por comuna. No hay ingreso comunal publicado |
| Casos policiales por familia de delito 2024 y 2025 | CEAD Subsecretaría de Prevención del Delito, https://cead.minsegpublica.gob.cl/estadisticas-delictuales/ (endpoint AJAX del portal, 36 consultas) | no declarada | 346 comunas; CUT por nombre, 100 % | 2024 y 2025 (descarga 05-12-2026) | `indicadores/cead_delitos.parquet` | 346 | `delitos_{total,vida_integridad,robos_violentos,vif,drogas,armas,propiedad_no_violentos,incivilidades,otros}_{casos,tasa100k}_{2024,2025}` | Seguridad. El CEAD cambió de taxonomía: ya no existe «DMCS»; casos policiales = denuncias + detenciones |
| Indicadores municipales SINIM 2024 | SUBDERE, https://datos.sinim.gov.cl/datos_municipales.php | CC BY 2.0 Chile | 345 comunas (Queilén sin datos, sin Antártica); CUT por código | 2024 | `indicadores/sinim.parquet` | 345 | `ingresos_municipales_total_2024_mclp`, `gastos_municipales_total_2024_mclp`, `disponibilidad_presupuestaria_por_hab_2024_mclp` (miles CLP), `dependencia_fcm_sobre_ingresos_propios_2024_pct`, `participacion_fcm/ipp_ingreso_total_2024_pct`, `participacion_programas_sociales_gasto_2024_pct`, `predios_exentos_2024_pct`, `parques_urbanos_2024_n`, `superficie_parques_urbanos_2024_m2`, `superficie_plazas_2024_m2`, `m2_areas_verdes_por_hab_2024` (derivado con Censo 2024; NULL y `areas_verdes_dato_sospechoso` en Quilicura, Villa Alegre, Corral y O'Higgins) | Capacidad municipal, áreas verdes |

No conseguidos: **Índice de Prioridad Social** (la única edición hallada, 2022, es un PDF cuyo enlace ya no existe en
midesof.gob.cl) e **IDH comunal PNUD** (página responde 403 y no hay tabla descargable).

## Participación electoral (SERVEL)

Votos emitidos en Chile (sin exterior). Cita «Fuente: SERVEL». Scripts `electoral_descargar.py` y `electoral_procesar.py`.
Cada elección tiene `<eleccion>.parquet` (comuna × opción: `cut, opcion, votos, validos, nulos, blancos, inscritos, mesas,
emitidos, pct_validos, participacion_pct`) y `<eleccion>_locales.parquet` (local de votación × opción, con `cut`).
Tabla ancha: `electoral/electoral_comunas.parquet` (346 × 57, sin nulos). CUT 100 % en todas.

| Dataset | Fuente | Licencia | Fecha | Archivo | Filas | Campos clave | Notas |
|---|---|---|---|---|---|---|---|
| Plebiscito de entrada 2020 | servel.cl `Resultados-Plebiscito-Constitucion-Politica-2020.xlsx` (por mesa, TRICEL) | información pública, sin licencia explícita | 2020-10-25 | `electoral/pleb2020.parquet`, `_locales` (5.418) | 692 | `pleb2020_apruebo_pct`, `pleb2020_rechazo_pct`, `pleb2020_participacion_pct` | Totales iguales a SERVEL |
| Tipo de órgano 2020 | servel.cl `Resultados_Plebiscito_Tipo_Organo_2020.zip` | ídem | 2020-10-25 | `electoral/pleb2020_organo.parquet`, `_locales` | 692 | `pleb2020_organo_constitucional_pct`, `_mixta_pct` | Totales iguales a SERVEL |
| Plebiscito de salida 2022 (voto obligatorio) | servel.cl `Resultados-Plebiscito-Constitucional-2022.xlsx` | ídem | 2022-09-04 | `electoral/pleb2022.parquet`, `_locales` (5.828) | 692 | `pleb2022_apruebo_pct`, `pleb2022_rechazo_pct` | Totales iguales a SERVEL |
| Plebiscito 2023 | export SERVEL reubicado en github.com/bastianolea/plebiscitos_chile (GPL-3.0) | ídem | 2023-12-17 | `electoral/pleb2023.parquet`, `_locales` (solo participación) | 692 | `pleb2023_afavor_pct`, `pleb2023_encontra_pct` | |
| Presidencial 2025 1ª vuelta | servel.cl `PRELIMINARES_PRESIDENTE_DE_LA_REPUBLICA.zip` | ídem | 2025-11-16 | `electoral/pres2025_v1.parquet`, `_locales` (27.016) | 2.768 | `pres2025_v1_{jara,kast,parisi,kaiser,matthei,mayne_nicholls,enriquez_ominami,artes}_pct` | Cómputo preliminar |
| Presidencial 2025 2ª vuelta | servel.cl `Datos_SegundaVotacion-1.zip` | ídem | 2025-12-14 | `electoral/pres2025_v2.parquet`, `_locales` (6.754) | 692 | `pres2025_v2_jara_pct`, `pres2025_v2_kast_pct` | Cómputo preliminar |
| Locales de votación 2023 | servel.cl `Locales_Plebiscito_2023.xlsx` | ídem | 2023 | `electoral/locales_votacion_2023.parquet` | 3.118 | local, dirección, mesas, `cut` | Sin coordenadas (habría que geocodificar) |

Consultas ciudadanas municipales: no hay datos abiertos por comuna (la consulta AChM de dic-2019 solo tiene informes y prensa).

## Servicios geolocalizados

Puntos GeoParquet EPSG:4326 con `cut`. Conteos por comuna en `servicios/conteos_por_comuna.parquet` (346 filas:
`n_colegios`, `n_colegios_publicos`, `n_matricula`, `n_salud`, `n_aps`, `n_hospitales`, `n_{policia,bomberos,bibliotecas,ferias}_osm`
(solo RM), `n_<grupo>_ov` de Overture con confianza ≥ 0,5, `colegios_x10k`, `salud_x10k`). Script `servicios_conteos.py`.

| Dataset | Fuente | Licencia | Cobertura | Fecha | Archivo | Filas | Campos clave | Para qué sirve |
|---|---|---|---|---|---|---|---|---|
| Establecimientos educacionales | MINEDUC Directorio Oficial EE 2026, https://datosabiertos.mineduc.cl/wp-content/uploads/2026/12/Directorio-EE-oficial-2026.rar | datos abiertos MINEDUC (licencia por confirmar) | Chile; 13.670 con coordenadas (11.965 en funcionamiento en la web); CUT por código fuente 100 % | matrícula al 30-04-2026 | `servicios/mineduc_establecimientos.parquet`, `web/mineduc_establecimientos.geojson` (3,3 MB) | 13.670 | `rbd`, `nombre`, `dependencia`, `rural`, `slep`, `matricula_total`, `estado`, `pago_mensual` | Oferta educativa, matrícula. Sin SIMCE. Script `servicios_mineduc.py` |
| Establecimientos de salud | DEIS MINSAL vía datos.gob.cl `establecimientos-de-salud-vigentes` (`establecimientos_20261201.csv`) | CC0 | Chile; 5.410 con coordenadas (5.320 vigentes en la web); CUT 100 % | 2026-12-01 | `servicios/deis_establecimientos_salud.parquet`, `web/deis_establecimientos_salud.geojson` (2,0 MB) | 5.410 | `codigo`, `tipo`, `nivel_atencion`, `nivel_complejidad`, `dependencia`, `urgencia`, `es_aps` | Acceso a salud. Script `servicios_deis.py` |
| Comisarías, bomberos, bibliotecas, ferias | OpenStreetMap vía Overpass (`amenity=police|fire_station|library|marketplace`, área CL-RM) | ODbL | Solo RM | 2026-12-05 | `servicios/osm_rm_servicios_publicos.parquet`, `web/osm_rm_servicios_publicos.geojson` | 593 | `amenity`, `grupo`, `nombre`, `operador`, `cut` (punto en polígono) | Equipamiento de seguridad y cultura. Script `servicios_osm.py` |
| Lugares (POIs) | Overture Maps places, release 2026-11-18.0 (`s3://overturemaps-us-west-2/...`) | CDLA-Permissive-2.0 | Chile 392.315; web solo RM, confianza ≥ 0,5, sin «otros» (77.640, 14 MB) | 2026-11 | `servicios/overture_places_chile.parquet`, `web/overture_places_rm.geojson` | 392.315 | `nombre`, `cat_primary`, `basic_category`, `grupo` (comercio, salud, educacion, parque_recreacion, servicios_publicos, culto, transporte, bomberos, biblioteca, seguridad, feria_mercado, otros), `confidence` | Comercio y equipamiento. `feria_mercado` incluye tiendas de segunda mano y `seguridad` algunas empresas privadas. Scripts `servicios_overture_extract.py`, `servicios_overture.py` |

## Notas

- Geometría comunal: fuera de la RM es la DPA BCN simplificada (fcortes), no la oficial del Censo; Antártica (12202) no
  tiene polígono. Los puntos de OSM y Overture se asignaron a comuna con esa geometría.
- Pendiente para la web: PMTiles de manzanas para todo Chile (tippecanoe por docker) y zonas censales de otras regiones.
