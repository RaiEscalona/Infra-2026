# Catálogo de datos de movilidad

Categoría `movilidad`. Todo en EPSG:4326. La clave territorial es `cut`, un string de 5 dígitos. Los scripts están en `scripts/movilidad/` y se corren en orden: 01, 02a, 02b, 03, 04a, 04b, 05, 07. El 06 es la ficha por punto. Las capas listas para el visor están en `manifest.json`.

## Datasets listos

| Dataset | Fuente + URL | Licencia | Cobertura | Fecha | Formato / archivo | Filas | Campos clave | Para qué sirve en el track |
|---|---|---|---|---|---|---|---|---|
| Recorridos de TP con frecuencia | GTFS DTPM (Red, Metro, EFE Metrotren, bus aeropuerto): https://www.dtpm.cl/descargas/gtfs/GTFS_20261114_v2.zip | Datos públicos DTPM | Gran Santiago, Nos y Rancagua | Vigente desde el 14-11-2026 (V171) | `tp_rutas.parquet`, `web/tp_rutas.geojson` | 851 shapes (833 de bus, 14 de metro, 4 de tren) | route_id, modo, color, veh_h_punta_am (07-09), veh_h_valle (10-12), largo_km | Oferta de transporte público y corredores cargados |
| Paraderos y andenes | El mismo GTFS | Igual | Gran Santiago | Igual | `tp_paradas.parquet`, `web/tp_paradas.geojson` | 12.495 | stop_id (= código SIMT), modo, n_rutas, rutas, veh_h_punta_am, cut | Accesibilidad a TP a pie y buses por hora en el barrio |
| Estaciones de Metro | El mismo GTFS (parent stations) | Igual | 126 estaciones | Igual | `metro_estaciones.parquet`, `web/metro_estaciones.geojson` | 126 | estacion_id, lineas, trenes_h_punta_am, cut | Capacidad ofrecida por estación |
| Subidas Bip! por paradero/estación y media hora | DTPM, Matrices de viaje: https://www.dtpm.cl/descargas/modelos_y_matrices/Subidas_Paradero_Estacion_2026.04_v3.xlsx | Datos públicos DTPM | Todo el sistema RED + Metro + Metrotren | Abril 2026 (promedio laboral del 13 al 17, sábado 11 y domingo 12) | `bip_subidas_media_hora.parquet` (tabla larga), `bip_subidas_paradas.parquet`, `web/bip_subidas_paradas.geojson` | 761.557 filas en la tabla larga; 12.073 puntos con geometría (99,9 % de las subidas) | modo, simt, sub_laboral, sub_punta_am (06:30-08:30), sub_punta_pm (17:30-19:30), sub_sabado, sub_domingo, perfil_laboral_48 | **Uso real**: carga del metro y de los paraderos cercanos, con perfil horario |
| EOD 2012: zonas | SECTRA, https://www.sectra.gob.cl/info-territorial/region-metropolitana-de-santiago/ (enlaces "Base de Datos" y "Zonificación" en Google Drive, ids 193675NwL6QNDs6VJFHU0mXiX5-6SdBPJ y 1SM2C5b3jhbmYCbAkmtg2yWRU2dMQkGRl) | Datos públicos SECTRA/MTT | 45 comunas y 866 zonas | Levantada en 2012-2013 | `eod2012_zonas.parquet`, `web/eod2012_zonas.geojson` | 866 | zona, cut, viajes_generados/atraidos, punta AM, pct_tp/auto/caminata/bici, tiempo_medio_min | Qué viajes atrae cada zona y en qué modos |
| EOD 2012: matrices OD | El mismo origen | Igual | Gran Santiago | 2012 | `eod2012_od_comuna.parquet` (comuna x comuna x modo x periodo), `eod2012_od_zona.parquet` (zona x zona), `web/eod2012_od_comuna_lineas.geojson` | 14.028 / 35.406 / líneas | cut_o, cut_d, modo, periodo (1-2 son punta AM), viajes, tiempo_medio_min | De dónde viene la gente que llega a un barrio |
| EOD 2012: resumen comunal | El mismo origen | Igual | 45 comunas | 2012 | `eod2012_comunas.parquet` | 45 | cut, partición modal, pct_intracomunal | Comparar comunas |
| Siniestros de tránsito geolocalizados | CONASET, a partir de la base de Carabineros: https://mapas-conaset.opendata.arcgis.com → FeatureServer `services3.arcgis.com/vaJl1B5HEzZj7154/arcgis/rest/services/Base_SINIESTROS_2020_2025/FeatureServer/0` | Datos abiertos CONASET | **Todo Chile, las 16 regiones** | 2020-2025 (todos los años) | `siniestros.parquet` (nacional), `web/siniestros_rm.geojson` (RM 2024-2025, para no pasar de 20 MB) | 436.521 (RM: 123.343) | anio, fecha, hora, tipo, causa, calle_1/2, fallecidos, graves, lesionados, atropello, bicicleta, moto, severidad, cut (falta el CUT de Magallanes: la cartografía R12 del Censo no estaba en data/base al procesar; basta volver a correr 04b) | Seguridad vial en el radio de un proyecto e intersecciones críticas |
| Siniestros por zona EOD | Derivado del anterior | Igual | 866 zonas | 2020-2025 | `siniestros_zona_eod.parquet`, `web/siniestros_zona_eod.geojson` | 866 | siniestros, fallecidos, atropellos, siniestros_km2 | Mapa de calor de riesgo vial |
| Ciclovías y ciclobandas | OpenStreetMap vía Overpass (bbox -33.75,-70.95,-33.25,-70.45; highway=cycleway, cycleway[:left/right/both]=lane/track) | ODbL, © colaboradores de OpenStreetMap | Gran Santiago | Descarga del 05-12-2026 | `ciclovias.parquet`, `web/ciclovias.geojson` | 2.649 vías, unos 820 km | tipo, nombre, largo_m, cut | Infraestructura ciclista en el barrio |
| Estaciones Bike Santiago | GBFS v2 PBSC: https://santiago.publicbikesystem.net/customer/gbfs/v2/gbfs.json | Términos del operador (GBFS público) | 202 estaciones | Foto del 05-12-2026 + endpoint en vivo | `bike_estaciones.parquet`, `web/bike_estaciones.geojson` | 202 | station_id, capacidad, bicis/anclajes disponibles, cut | Oferta de micromovilidad. Hay endpoint en vivo |
| Carga relativa del Metro | Cruce de las subidas Bip! con los trenes/hora del GTFS (`07`) | Derivado | 126 estaciones | Abril y noviembre de 2026 | `metro_carga.parquet`, `web/metro_carga.geojson` | 126 | sub_punta_am, trenes_h_punta_am, subidas_por_tren_punta_am, percentil_carga | Qué estaciones están más presionadas en la punta mañana |
| Indicadores por zona (síntesis) | Cruce de las capas anteriores (`07_indicadores_zona.py`) | Derivado | 866 zonas | Mixta (2012 y 2020-2026) | `movilidad_zona.parquet`, `web/movilidad_zona.geojson` | 866 | subidas_bus_dia, subidas_metro_tren_dia, buses_h_punta_am, siniestros_2020_2025, ciclovias_km, indice_oferta_tp | Capa única para comparar barrios |

Referencia de comunas: hay una copia local de las comunas de la RM con `cod_comuna` en `raw/ref/caracena_13.geojson` (github.com/caracena/chile-geojson). Para Chile completo, los siniestros usan la cartografía comunal del Censo 2024 que prepara la categoría base en `data/base/raw/censo`.

## Tiempo real (para el visor)

| Fuente | Endpoint | ¿CORS? | Cómo usarlo |
|---|---|---|---|
| Llegadas de buses Red ("¿Cuándo llega?") | `https://www.red.cl/predictorPlus/prediccion?t=<jwt>&codsimt=PA433`. El jwt va en base64 en la variable `$jwt` de https://www.red.cl/planifica-tu-viaje/cuando-llega/ y vence en una hora aproximadamente | **No**: solo permite `https://www.red.cl` | `python3 scripts/movilidad/proxy_tiempo_real.py` y luego `GET http://localhost:8787/red/prediccion?paradero=PA433`. El proxy renueva el token, guarda caché de 20 s y hace como máximo 1 req/s. Se probó el 05-12-2026: devuelve servicio, destino, tiempo estimado, distancia y patente de los 2 próximos buses. Es la API interna de red.cl, no una API pública documentada. |
| Disponibilidad Bike Santiago | `https://santiago.publicbikesystem.net/customer/gbfs/v2/pt/station_status` (+ `station_information`) | **Sí** (`*`) | El visor puede llamarlo directo, o usar el proxy `GET /bikes`, que entrega un GeoJSON ya unido. |
| Posiciones GPS de buses | No hay endpoint público abierto. DTPM no publica GTFS-RT; las patentes y distancias del predictor son lo más cercano | n/a | Usar el predictor por paradero. |

## Encontrado pero no descargado o no utilizable (URL y motivo)

| Dataset | URL | Motivo |
|---|---|---|
| Tabla de viajes Bip! (OD por tarjeta), abril 2026 | https://www.dtpm.cl/descargas/modelos_y_matrices/Viajes_2026-04.zip (1,66 GB); etapas: Etapas-2026-04.zip (2,0 GB); estructura: `raw/dtpm_bip/estructura_viajes_2026_04.txt` | El servidor de DTPM entregaba entre 6 y 60 KB/s, así que no alcanzaba en el plazo. Es la mejor fuente de OD real actual: queda para la próxima corrida, con `curl -C -`. |
| Zonificación ADATRAP 777 | https://www.dtpm.cl/descargas/tablas/Zona777_ADATRAP.rar (descargado en `raw/dtpm_bip/zona777`) | Viene en formato TransCAD (.cdf/.bin), que GDAL no lee. Sirve para usar la tabla de viajes Bip!. |
| Subidas/bajadas y viajes de años anteriores (2020-2025) | Página https://www.dtpm.cl/index.php/documentos/matrices-de-viaje | No se descargaron por prioridad. Mismo formato, sirven para series de tiempo. |
| EOD más reciente de Santiago | No se encontró una EOD de Santiago posterior a 2012 publicada por SECTRA (la página de la RM solo ofrece la de 2012) | No existe o no es pública. Las tablas de viajes Bip! de DTPM son el reemplazo para TP. |
| GTFS de otras ciudades | Mobility Database (`raw/gtfs_otros/mobilitydatabase_feeds_v2.csv`): Coquimbo, Temuco, Rancagua y Talca en datos.gob.cl (2016, estado `inactive`) | Desactualizados (2016) y los enlaces de datos.gob.cl no son estables. No hay GTFS vigente de Gran Valparaíso ni de Concepción (Biotren) en el catálogo. |
| Conteos de flujo vehicular UOCT | https://chileatiende.gob.cl/fichas/23628-solicitar-informacion-de-transito | No son abiertos: la UOCT los vende (ventas@uoct.cl, unas 7,36 UF por intersección). |
| Censos de tránsito de la Dirección de Vialidad (Plan Nacional de Censos) | vialidad.cl | Se publican como informes o planillas de rutas interurbanas, sin API. No se procesaron en este plazo y su utilidad urbana es baja. |
| Velocidades de tráfico (Waze/UOCT "Traffic UOCT") | Mencionadas en los informes de evaluación de Dipres | No son públicas. Como alternativa están las velocidades comerciales de buses que DTPM publica en informes de gestión (PDF). |
| Meta Data for Good, Movement Range Maps | https://dataforgood.facebook.com | Se discontinuaron en 2022. Los nuevos datasets requieren convenio. |
| Movilidad Telefónica/Entel (big data de telefonía) | Estudios puntuales (p. ej., la EOD con datos de telefonía de SECTRA o UDD) | No hay datos abiertos. |
| Google/Uber Movement | Uber Movement cerró en 2023 | No disponible. |
| Catastro oficial de ciclovías MINVU/GORE RM | Visualizadores de ide.minvu.cl | No se encontró una descarga directa estable. Se usó OSM, que es más completo y actualizado en Santiago. |

## Notas de método

- La frecuencia GTFS se calcula para un día laboral de lunes a jueves (servicios `L` y `LJ`). En los viajes por frecuencia es 3600/headway, ponderado por el traslape con la ventana. En los viajes con horario (Metro, EFE) son los viajes que parten en la ventana divididos por 2 horas. En cada paradero se suma la frecuencia de todos los viajes que pasan por él.
- La expansión de la EOD 2012 es `Persona.Factor_LaboralNormal × Viaje.FactorLaboralNormal`. Suma 18,46 millones de viajes por día laboral, igual que la cifra oficial. La partición modal (ModoDifusion) da 34,5 % caminata, 25,7 % auto y 25 % Bip! (sumando combinaciones).
- La geometría de las subidas Bip! sale de `simt` = `stop_id` del GTFS en buses (99,8 % de las subidas) y del nombre normalizado de la estación en Metro y tren (100 %). Que la estación de Metro con más subidas sea Tobalaba confirma el cruce.
- En siniestros: las coordenadas son de Carabineros y algunas caen fuera de la comuna declarada. El CUT se asigna espacialmente y, si no cae en ninguna, por el nombre de la comuna.
