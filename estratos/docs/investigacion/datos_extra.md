# Datos extra: fuentes que probablemente no tienen los otros agentes

Revisado el 2026-12-05 (≈19:30 hora Chile) contra lo que ya existe en `data/`:
- **cielo:** luces nocturnas armonizadas (DMSP/VIIRS), TLE de CelesTrak (Starlink, activos, estaciones) y el PDF del DS 1/2022.
- **territorio:** relaves 2026 (puntos y polígonos) y geoquímica de arsénico de Sernageomin.
- **ambiente:** SINCA, NDVI Sentinel-2, clima Open-Meteo y riesgos ArcGIS.
- **urbano:** PRMS, PRC, campamentos, SIEDU, ICVU, permisos de edificación, SEIA 1996-2024 y monumentos.
- **social:** Censo 2024, electoral, servicios y What If.
- **base:** Overture y GHSL.

Todavía no hay `CATALOGO.md` en cielo ni en territorio, así que antes de bajar algo marcado "verificar duplicado" conviene revisar.

Columna "Estado": la verificación se hizo con curl o WebFetch.
- **DESCARGADO** = ya está en `data/extra/`.
- **200** = la URL respondió hoy.
- **[no verificado]** = no se pudo comprobar.

## A. Descargadas (las 5 de mayor valor y menor costo de extracción)

| # | Fuente | URL | Formato / API | Para qué sirve | Estado |
|---|---|---|---|---|---|
| 1 | **Globe at Night** (brillo del cielo medido por ciudadanos, 2006-2025) | https://globeatnight.org/maps-data/ | CSV anual, sin API | Une **participación ciudadana** con el **cielo**. Son 7.086 observaciones en Chile y 1.541 tienen lectura de fotómetro SQM. Mediana SQM en comunas con al menos 20 lecturas: Río Hurtado 21,6, Vicuña 21,3, Ovalle 21,1, La Serena 18,3, Concepción 17,4 y Antofagasta 16,6 mag/arcsec², es decir, unas 90 veces más brillo entre el extremo oscuro y el brillante. Sirve para validar el satélite en terreno y como prueba de que "la gente ya mide su cielo". | DESCARGADO |
| 2 | **NASA FIRMS VIIRS por país** (2023-2025) | https://firms.modaps.eosdis.nasa.gov/data/country/viirs-snpp/2025/viirs-snpp_2025_Chile.csv | CSV anual sin clave. La API de área necesita un MAP_KEY gratuito. | Incendios (Viña 2024: 121 detecciones en Viña del Mar y 83 en Quilpué). Además, la **industria minera vista desde el espacio**: el campo `tipo=2` (fuente industrial estática) se concentra en Machalí (Caletones/El Teniente, 2.954), Calama (Chuquicamata, 2.040), Catemu (Chagres, 1.656), Diego de Almagro (Potrerillos, 1.310) y Talcahuano (Huachipato, 317). | DESCARGADO |
| 3 | **USGS sismos M≥4,5** (2000-2026) | https://earthquake.usgs.gov/fdsnws/event/1/query | GeoJSON, **API REST sin clave**, sirve en vivo | Riesgo físico bajo la ciudad, en 3D con profundidad. Son 8.727 eventos; el mayor es de M8,8. | DESCARGADO |
| 4 | **OSM luminarias** (`highway=street_lamp`) | Overpass https://overpass-api.de/api/interpreter | CSV o JSON por API | Prueba del **dato que falta**: en todo Chile hay solo 6.859 luminarias mapeadas (Valdivia tiene 1.022), casi ninguna con tecnología o color. La norma lumínica exige controlarlas, pero no hay inventario abierto. Es un argumento para "nuestro software ordena lo que el Estado no tiene". | DESCARGADO |
| 5 | **Clima espacial**: Kp, Ap, manchas solares y F10.7 desde 1932 (GFZ) más Kp en vivo (NOAA SWPC) | https://kp.gfz-potsdam.de/app/files/Kp_ap_Ap_SN_F107_since_1932.txt · https://services.swpc.noaa.gov/products/noaa-planetary-k-index.json | TXT y JSON; SWPC es un **API en vivo sin clave** | Capa "el Sol sobre Chile". La tormenta del 2024-05-11 llegó a Kp 9, el máximo desde 2015 según el archivo. Afecta GNSS, satélites y la red eléctrica norte-sur. | DESCARGADO |

Procesado en `data/extra/` (GeoParquet, GeoJSON web y agregado por comuna con CUT). Detalle en `data/extra/CATALOGO.md` y `manifest.json`.

## B. Lista priorizada de fuentes no descargadas (valor alto → bajo)

| Prioridad | Fuente | URL | Formato / API | Para qué serviría | Costo | Estado |
|---|---|---|---|---|---|---|
| 1 | **World Atlas of Artificial Night Sky Brightness** (Falchi et al. 2016) | https://doi.org/10.5880/GFZ.1.4.2016.001 | GeoTIFF global (~30 arcsec) | Brillo del **cielo**, no luz emitida. Es la capa científica canónica para observatorios. Verificar duplicado con cielo. | Bajo y medio (recorte) | 200 |
| 2 | **Radiance Light Trends** (Kyba / lightpollutionmap) | https://lighttrends.lightpollutionmap.info/ | Web con consulta por polígono; no confirmé un API documentado | Tendencia de radiancia VIIRS por zona (ej. La Serena vs. el valle del Elqui) | Bajo | 200 |
| 3 | **SMA, datos abiertos SNIFA**: unidades fiscalizables, fiscalizaciones, sancionatorios, sanciones firmes, termoeléctricas, RILES, monitoreo de biodiversidad | https://snifa.sma.gob.cl/DatosAbiertos | Carpetas de Google Drive (XLSX o CSV, sin API). No confirmé si traen coordenadas. | **Normativa → cumplimiento**: qué proyecto cerca de tu barrio fue fiscalizado o sancionado. Se cruza con SEIA (urbano) y relaves (territorio). | Medio | 200 (página) |
| 4 | **RETC** (registro de emisiones y transferencia de contaminantes, MMA) | https://datosretc.mma.gob.cl/ | CKAN, CSV por establecimiento con coordenadas [no verificado hoy] | Emisiones industriales por punto: aire, agua y residuos. Es la "tierra industrial" sobre la ciudad y valida la capa FIRMS tipo 2. | Bajo | 503 hoy |
| 5 | **Meta High Resolution Population Density** (Chile) | https://data.humdata.org/dataset/chile-high-resolution-population-density-maps-demographic-estimates | GeoTIFF y CSV de 30 m, con grupos de edad | Población expuesta a cielo brillante, fuego o sismos a escala de manzana. Complementa al Censo (verificar con base/GHSL). | Medio | 200 |
| 6 | **Explorador Solar** (Ministerio de Energía y U. de Chile) | https://solar.minenergia.cl/ | Web con reportes por punto; no confirmé API | El cielo como recurso: radiación solar en techos. Une cielo, ciudad y energía. | Medio | 200 |
| 7 | **CNE Energía Abierta / API CNE** (centrales, capacidad instalada, PMGD) | http://energiaabierta.cl/ · https://api.cne.cl/ | API REST (requiere registro y token [no verificado]) | Plantas solares y eólicas, y líneas: el "otro uso" del cielo del norte compite con los observatorios por luz y terreno. | Bajo y medio | 200 |
| 8 | **Data Observatory, catálogo** | https://catalogo.dataobservatory.net/datos-y-recursos | Descarga manual con DOI, **sin API pública** (ver estado_del_arte.md) | Data Cube Chile (series satelitales), GEO-sismos, IDEOS (océano) y biodiversidad. Para el pitch, usar 1 dataset de DO **con su DOI**. | Medio (manual) | 200 |
| 9 | **ALeRCE API** (alertas ZTF y Rubin) | https://api.alerce.online/ztf/v1/ | API REST sin clave | El cielo transitorio "en vivo" procesado en Chile. Es un gancho narrativo, no un dato urbano. | Bajo | 200 (raíz); el agente de estado del arte vio lentitud |
| 10 | **MapBiomas Chile** (cobertura de suelo anual) | https://chile.mapbiomas.org/ | GeoTIFF anual (GEE o descarga) | Expansión urbana sobre suelo agrícola o natural, año a año | Medio y alto | 200 |
| 11 | **ESA WorldCover 10 m** | https://esa-worldcover.org/en | COG en AWS (STAC) | Suelo construido, verde y agua a 10 m | Medio | 200 |
| 12 | **Microsoft Planetary Computer STAC** | https://planetarycomputer.microsoft.com/api/stac/v1 | API STAC sin clave para buscar; firmar para leer | Landsat (temperatura superficial → islas de calor), Sentinel-2 y otros, sin Google Earth Engine | Medio | 200 |
| 13 | **GBIF ocurrencias Chile** | https://api.gbif.org/v1/occurrence/search?country=CL | API REST sin clave | Biodiversidad nocturna (polillas, murciélagos, aves migratorias) vs. luz artificial | Medio | 200 |
| 14 | **CR2MET / CR2** (precipitación y temperatura en grilla) | https://www.cr2.cl/datos-productos-grillados/ | NetCDF | Sequía y temperatura histórica por comuna | Medio | 403 al bot (probar en navegador) |
| 15 | **DGA, Catastro Público de Aguas y estaciones** | https://dgasatel.mop.gob.cl/ | Web o XLS | Agua: derechos vs. consumo urbano y minero | Alto | no respondió |
| 16 | **Sernageomin, geología y concesiones mineras** | portal GEOMIN | ArcGIS REST | Concesiones bajo y alrededor de ciudades (verificar duplicado con territorio) | Medio | no respondió hoy |
| 17 | **DarkSky International, lugares certificados** | https://www.darksky.org/ | Web | El Santuario Gabriela Mistral y otros lugares en Chile como capa de "cielo protegido" | Bajo (manual) | 403 al bot |
| 18 | **datos.gob.cl, inventarios de alumbrado municipal** | https://datos.gob.cl/api/3/action/package_search?q=luminarias | CKAN | Hoy **no hay** inventarios de luminarias publicados: la búsqueda solo devuelve un KMZ deportivo de Valdivia. Esto confirma el hueco. | — | 200 |

## Recomendación para el producto
- La combinación más fuerte y barata para una demo es **luces nocturnas (cielo) + Globe at Night (ciudadanos) + norma DS 1/2022 + observatorios + What If**. Permite mostrar "lo que dice el satélite", "lo que mide la gente" y "lo que opinaría Chile".
- Para el eje tierra, lo más vistoso son **FIRMS tipo 2 + relaves + RETC**: fundiciones y relaves vistos desde el espacio junto a la ciudad.
- Las únicas fuentes que responden **en vivo** sin clave son USGS, NOAA SWPC, ALeRCE y CelesTrak. Sirven para que el visor "respire" durante el pitch.
