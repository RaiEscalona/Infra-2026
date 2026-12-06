# Z09 — Datos y APIs ambientales integrables al software (NETEO / Zero Extra Budget)

Agente Z09 · Fecha de consulta: 2026-12-05 · Registro completo: `data/env_source_registry.json` y `.csv` (63 fuentes). Auxiliares y respuestas crudas en `scratch/Z09/` (`_log.txt` lista cada consulta).

## 1. Resumen ejecutivo

Se inventariaron **63 fuentes** en seis áreas (clima/energía, materiales/ACV, precios, flora/biodiversidad, agua, BIM). Se hicieron **~150 peticiones reales** con pausas. Resultado: 39 fuentes probadas de punta a punta, 19 de forma parcial (portal o documentación, sin credenciales) y 5 sin probar.

Clasificación: A=25, B=11, C=11, D=6, E=10. **24 fuentes se pueden bajar hoy sin registro** (lista en la sección 4.1).

Lo más importante para Zero Extra Budget:

1. **Hay EPD chilenas verificadas y abiertas, sin clave.** El nodo soda4LCA de EPD International (`data.environdec.com`) con `location=CL` devuelve **14 EPD**. La barra de acero de AZA (Chile, EPD válida a 2027) declara **287 kgCO2e/t** en A1-A3. El repo usa 690 kgCO2e/t (worldsteel, horno eléctrico global). La diferencia es de **-58 %**, con la salvedad de que las bases son distintas: el repo usa tCO2/t de acero crudo (global) y la EPD declara A1-A3 de una tonelada de barra (Chile, 2022).
2. **ARClim (MMA) tiene API abierta sin clave** con 69 indicadores por comuna, presente y futuro (2035-2065). Para la comuna de Santiago, los días >30 °C pasan de **63 a 123 al año** (SSP5-8.5). Providencia pasa de 35 a 101 y Las Condes de 18 a 60.
3. **El factor de emisión eléctrico oficial se descarga en un CSV de 12 KB.** Valores ponderados SEN: **2023 = 0,2559, 2024 = 0,2131, 2025 = 0,2468 tCO2/MWh**. El repo usa 0,2017 para 2024 (Cochilco), que queda 5,7 % bajo el dato de la CNE. HuellaChile publica exactamente los mismos valores.
4. **Hay un CSV abierto (CC BY 4.0) de precios de 20 materiales en las 16 regiones** (Market Radar Chile, 320 filas, noviembre 2026), con precios retail con y sin IVA. Es la única fuente de precio de materiales descargable hoy. ONDAC es de pago y no tiene API.
5. **Las licitaciones siguen sin servir para precio unitario.** La API OCDS responde sin ticket (10.049 procesos en octubre 2026), pero el ítem de la licitación probada viene como "1 Global". Esto confirma la advertencia del repo.
6. **Varias fuentes que parecían clave son inaccesibles o restringidas:** ICE de Bath prohíbe integrarlo en software sin licencia de pago, EC3 exige correo corporativo y no tiene EPD chilenas conocidas, CicloData (base chilena abierta) pide registro y tiene términos vacíos, Carbon Minds cuesta 1.700-3.000 EUR/año y es solo de químicos, y SIMBIO responde 503.
7. **Hay un espejo funcional de los pisos vegetacionales del MMA** en el servidor de la SMA. Una consulta por punto devuelve el ecosistema: el centro de Santiago es "Bosque espinoso mediterráneo interior de Acacia caven – Prosopis chilensis" (P32).
8. **Modelos IFC abiertos con cantidades:** `AC20-FZK-Haus.ifc` (2,5 MB) trae 372 `IfcQuantityVolume`. `Duplex_A` (2,4 MB) trae solo áreas (0 volúmenes). Sirve para probar la ingesta con cubicación completa e incompleta.

## 2. Hallazgos principales (cuantificados)

| # | Hallazgo | Cifra | Fuente |
|---|---|---|---|
| 1 | Acero de refuerzo chileno (EPD AZA, EAF) A1-A3 | **287 kgCO2e/t** (A1 136, A2 68,2, A3 82,7) | EPD-IES-0006700:002, vía `data.environdec.com` |
| 2 | Placa fibrocemento VOLCANBOARD (Volcán), A1-A3 | 3,48 kgCO2e/m² (GWP-fósil 4,02; biogénico -0,547) | EPD-IES-0005622:001 |
| 3 | EPD con geografía Chile en el nodo abierto | 14 (acero, paneles, perfiles, adhesivos Henkel, yeso-cartón/fibrocemento) | `location=CL` |
| 4 | Hormigón C30/37 alemán (ÖKOBAUDAT), A1-A3 | 117 y 167 kgCO2e/m³ en dos recetas de la misma planta | ÖKOBAUDAT 2025 |
| 5 | Factor eléctrico SEN ponderado | 0,2559 (2023), 0,2131 (2024), 0,2468 (2025) tCO2/MWh | CNE/Energía Abierta; igual a HuellaChile |
| 6 | Hormigón (DEFRA vía HuellaChile) | 118,79 kgCO2e/t, es decir 273-285 kgCO2e/m³ con 2,3-2,4 t/m³ | HuellaChile 2025 v2 |
| 7 | Días >30 °C, Santiago | 63 → 122,6 al año (hist. 1980-2010 → SSP5-8.5 2035-2065) | ARClim |
| 8 | Grados-día bajo 15 °C, Santiago | 1.351 → 1.063 | ARClim |
| 9 | Producción FV (PVGIS, 30° norte, 1 kWp, 14 % pérdidas) | 1.787,17 kWh/kWp/año | PVGIS 5.2 |
| 10 | Tarifa de agua Aguas Andinas G1 (vigente 17-nov-26) | agua potable 634,75 + alcantarillado 804,17 = **1.438,92 $/m³** no punta; cargo fijo 973 $/mes | SISS (PDF) |
| 11 | Consumo por cliente urbano 2024 | 16,83 m³/mes; 152 L/hab/día | Informe SISS 2024 (cifras citadas por BCN) |
| 12 | Aguas Andinas: agua potable con huella | 0,362 kgCO2e/m³ | HuellaChile (DEFRA) |
| 13 | IPMIC junio 2026 | +4,7 % anual (UF +3,9 %); edificación +5,0 %; obras civiles +6,4 % | CChC (INE) |
| 14 | Saco de cemento 25 kg, RM, noviembre 2026 | 4.735 CLP promedio (28 ofertas); mín. 3.500, máx. 5.990 | Market Radar |
| 15 | Plantas vasculares de Chile | 5.471 especies: 4.655 nativas, 2.145 endémicas, 816 introducidas | Catálogo UdeC 2018/2019 |
| 16 | Observaciones de plantas en Chile en GBIF | 876.742 | GBIF |
| 17 | Observaciones research-grade de quillay a 30 km de Santiago | 624 | iNaturalist |
| 18 | Procesos de compra en octubre 2026 (OCDS) | 10.049 | ChileCompra |
| 19 | Diccionarios bSDD | 432, incluidos "LCA indicators and modules v5" y "Sustainability Information Requirements" | bSDD |
| 20 | Estaciones DMC | 149 (catastro abierto sin token) | DMC |

## 3. Fuentes verificadas (resumen; detalle en el registro)

Clase: A oficial estructurado directo · B oficial que requiere extracción · C abierto no oficial · D estimado/modelo · E inaccesible o pendiente. Todas consultadas el 2026-12-05. "Repo" indica si ya está en `Infra-2026`.

### 3.1 Clima y energía

| Fuente | Organismo | URL / endpoint exacto | Cl. | Auth | Repo |
|---|---|---|---|---|---|
| ARClim API | MMA | `https://arclim.mma.gob.cl/api/datos/comunas/json/?attributes=...` | A | ninguna | no |
| DMC catastro de estaciones | DMC | `https://climatologia.meteochile.gob.cl/application/servicios/getEstacionesRedEma` | A | ninguna | parcial |
| DMC datos (recientes, diarios, mensuales) | DMC | `.../servicios/getDatosRecientesEma/{cod}?usuario=&token=` | A | registro gratuito | parcial |
| DMC normales RE3006 | DMC | producto HTML (repo) | B | ninguna | sí |
| Factor de emisión mensual SEN | CNE / Energía Abierta | `https://datos.gob.cl/dataset/d7703781-.../factor-de-emision-mensual-sen.csv` | A | ninguna | parcial |
| HuellaChile factores 2025 v2 | MMA | `https://huellachile.mma.gob.cl/wp-content/uploads/2026/05/HuellaChile-Factores-de-emision2025_-Org-y-Ev_v2-Version-resumen.xlsx` | A | ninguna | no |
| API Energías Renovables | MinEnergía | `https://api.minenergia.cl/api/` | A | clave por correo | no |
| Explorador Solar / Eólico | MinEnergía / U. de Chile | `https://solar.minenergia.cl/`, `https://eolico.minenergia.cl/` | B | ninguna (UI) | parcial |
| CEN SIP API | Coordinador Eléctrico | `https://sipub.api.coordinador.cl/generacion-real/v3/...&user_key=` | A | clave gratuita (60/h) | no |
| CNE API combustibles | CNE | `https://api.cne.cl/api/v4/estaciones` | A | token | no |
| Energía Abierta (portal) | CNE | `https://energiaabierta.cl/` | A | ninguna | no |
| CR2 explorador / CR2MET | CR2 | `https://explorador.cr2.cl/`; `https://zenodo.org/api/records/7529682` | C | ninguna | no |
| Open-Meteo archive / clima CMIP6 | Open-Meteo | `https://archive-api.open-meteo.com/v1/archive`; `https://climate-api.open-meteo.com/v1/climate` | D | ninguna | sí / no |
| PVGIS 5.2 | JRC | `https://re.jrc.ec.europa.eu/api/v5_2/PVcalc` | D | ninguna | sí |
| NASA POWER | NASA | `https://power.larc.nasa.gov/api/temporal/climatology/point` | D | ninguna | sí |
| ERA5 (AWS NCAR / CDS) | ECMWF | `https://nsf-ncar-era5.s3.amazonaws.com/`; `https://cds.climate.copernicus.eu/api` | D | ninguna / cuenta | no |
| Calificación Energética de Viviendas | MINVU | `https://calificacionenergeticaweb.minvu.cl/Publico/BusquedaVivienda.aspx` | E | ninguna (sin descarga masiva) | no |
| Sentinel-2 / Landsat | ESA / USGS | STAC Element84 / Planetary Computer | A | ninguna | sí |

### 3.2 Materiales y ACV

| Fuente | Organismo | URL / endpoint exacto | Cl. | Auth | Repo |
|---|---|---|---|---|---|
| EPD International soda4LCA | IES | `https://data.environdec.com/resource/processes?format=json&search=true&location=CL` | A | ninguna | no |
| ÖKOBAUDAT soda4LCA | BMWSB/BBSR | `https://oekobaudat.de/OEKOBAU.DAT/resource/processes?search=true&name=...&format=json` | A | ninguna | no |
| EPD International APIM | IES | `https://epd-apim.developer.azure-api.net/` | A | cuenta | no |
| ECO Portal API | ECO Platform | `https://api.portal.eco-platform.org/v1/search` | A | token | no |
| EC3 / OpenEPD | Building Transparency | `https://buildingtransparency.org/api/materials` | A | cuenta corporativa | no |
| ICE Database v4.1/v5.0 | Circular Ecology | formulario de descarga | C | licencia | no |
| openLCA Nexus | GreenDelta | `https://nexus.openlca.org/databases` | C | cuenta | no |
| CicloData | EcoEd / MMA / CORFO | `https://ciclodata.cl/` | E | registro | no |
| Ecobase Construcción | CDT / IDIEM | `http://www.ecobase.cl/` (403) | E | n/d | no |
| Portal Verde Chile GBC (DAP) | Chile GBC | `https://www.portalverdechilegbc.cl/index.php?sec=buscador-dap` | B | ninguna | no |
| Carbon Minds | Carbon Minds GmbH | licencia comercial | E | licencia | no |

### 3.3 Precios de construcción

| Fuente | Organismo | URL / endpoint exacto | Cl. | Auth | Repo |
|---|---|---|---|---|---|
| Market Radar, 20 materiales × 16 regiones | DPOV Systems | `https://raw.githubusercontent.com/gasparcaceresh-source/dpov-indice-precios-construccion-chile/main/data/latest.csv` | C | ninguna | no |
| Informe IPMIC | CChC (INE) | `https://contenido-api.cchc.cl/api/portal/files/.../precio-materiales-junio-2026.pdf` | B | ninguna | no |
| ICE Altura | CChC | `https://old.cchc.cl/centro-de-informacion/indicadores/indice-costo-de-edificacion-en-altura` | B | ninguna | parcial |
| IPMIC (INE) | INE | `https://www.ine.gob.cl/estadisticas-por-tema/precios-e-inflacion/indice-de-precios-de-productor` | B | ninguna | no |
| INE.Stat SDMX | INE | `https://sdmx.ine.gob.cl/rest/dataflow/all/all/latest` | A | ninguna | no |
| BCCh API Siete | Banco Central | `https://si3.bcentral.cl/SieteRestWS/SieteRestWS.ashx` | A | registro | no |
| mindicador.cl | tercero | `https://mindicador.cl/api` | C | ninguna | sí |
| ONDAC DATA | Ondac | `https://ondac.com/ondac-data/` | E | suscripción | no |
| Retail (Easy/Sodimac) | Cencosud | sin API oficial | E | n/a | no |
| API Mercado Público v1 | ChileCompra | `https://api.mercadopublico.cl/servicios/v1/publico/licitaciones.json?...&ticket=` | A | ticket (Clave Única) | sí |
| OCDS ChileCompra | ChileCompra | `https://api.mercadopublico.cl/APISOCDS/OCDS/listaOCDSAgnoMes/{año}/{mes}/{offset}/{limit}` | A | ninguna | parcial |
| OCDS descarga masiva / OCP | ChileCompra / OCP | `https://data.open-contracting.org/es/publication/144` | A | ninguna | no |

### 3.4 Flora y biodiversidad

| Fuente | Organismo | URL / endpoint exacto | Cl. | Auth | Repo |
|---|---|---|---|---|---|
| GBIF API | GBIF | `https://api.gbif.org/v1/species/match`, `/occurrence/search`, `/species/{key}/distributions` | C | ninguna | no |
| iNaturalist API | iNaturalist | `https://api.inaturalist.org/v1/observations?taxon_id=&lat=&lng=&radius=` | C | ninguna | no |
| Catálogo de Plantas Vasculares (UdeC) | U. de Concepción / IEB | `http://catalogoplantas.udec.cl/base_catalogo_plantas.pdf`; `https://herbariodigital.cl/catalog/` | B | ninguna | no |
| IDE SMA - pisos vegetacionales | SMA (capas MMA) | `https://ideserver.sma.gob.cl/arcgis/rest/services/IDE/Biodiversidad/MapServer/23/query` | A | ninguna | no |
| SIMBIO | MMA | `https://arcgis.mma.gob.cl/server/rest/services/SIMBIO/SIMBIO_ECOS_TERRESTRES/MapServer` (503) | E | ninguna | no |
| IDE MMA centro de descargas | MMA | `https://ide.mma.gob.cl/centro-de-descargas` | A | ninguna | no |
| Inventario Nacional de Especies | MMA | `https://especies.mma.gob.cl/` (DNS) | E | n/d | no |
| IUCN Red List API v4 | IUCN | `https://api.iucnredlist.org/api/v4/...` | A | token | no |
| Arbolado Las Condes | Municipalidad de Las Condes | `https://datos.lascondes.cl/datos` | B | ninguna | no |
| Árboles GORE Santiago | Gobierno Regional RM | `https://geo.gobiernosantiago.cl/server/rest/services/Hosted/Arboles_OSM/FeatureServer/0/query` | C | ninguna | parcial |

### 3.5 Agua y BIM

| Fuente | Organismo | URL / endpoint exacto | Cl. | Auth | Repo |
|---|---|---|---|---|---|
| DGA ArcGIS REST | DGA | `https://rest-sit.mop.gob.cl/arcgis/rest/services/DGA/Red_Hidrometrica/MapServer/0/query` | A | ninguna | sí |
| DGA SNIA / DGASAT | DGA | `https://snia.mop.gob.cl/dgasat/` (404) | E | n/d | no |
| SISS tarifas vigentes | SISS | `https://www.siss.gob.cl/586/articles-4625_Andinas_G1_oct2026.pdf` | B | ninguna | no |
| SISS Informe de Gestión 2024 | SISS | `https://www.siss.gob.cl/589/articles-23506_recurso_1.pdf` (29,6 MB) | B | ninguna | no |
| SISS en datos.gob.cl | SISS | CKAN `organization_show` (0 datasets) | E | ninguna | no |
| buildingSMART sample files | buildingSMART / comunidad | `https://media.githubusercontent.com/media/buildingsmart-community/Community-Sample-Test-Files/main/...` | C | ninguna | parcial |
| KIT AC20-FZK-Haus | KIT | `https://www.steptools.com/docs/stpfiles/ifc/AC20-FZK-Haus.ifc` | C | ninguna | no |
| bSDD API | buildingSMART | `https://api.bsdd.buildingsmart.org/api/Dictionary/v1` | A | ninguna (v1) | no |

## 4. Datos efectivamente disponibles

### 4.1 Descargable de inmediato (sin registro; tamaño razonable)

| Fuente | Qué se obtiene | Tamaño / límite | Comando mínimo |
|---|---|---|---|
| `cne_factor_emision_sen` | Factor SEN/SIC/SING mensual 2010-2025 | 12 KB, 288 filas | `curl -O https://datos.gob.cl/dataset/d7703781-166a-4b9e-8d4b-57bbc6192a0a/resource/2120fb5e-00c2-4de6-9871-65578effa3f4/download/factor-de-emision-mensual-sen.csv` |
| `huellachile_factores` | 696 factores (combustibles, electricidad por sistema, materiales DEFRA, residuos) | 189 KB | `curl -O https://huellachile.mma.gob.cl/wp-content/uploads/2026/05/HuellaChile-Factores-de-emision2025_-Org-y-Ev_v2-Version-resumen.xlsx` |
| `arclim_api` | 69 indicadores por comuna, presente/futuro | ~20 KB por consulta de comunas | ver sección 6 |
| `envdec_soda4lca` | 14 EPD chilenas (metadatos y GWP A1-A3 por módulo) | 1-20 KB cada una | ver sección 6 |
| `okobaudat_soda4lca` | Miles de procesos ILCD+EPD con módulos A-D | 2-60 KB cada uno | ver sección 6 |
| `marketradar_precios` | 320 precios de 20 materiales por región | 74 KB | `curl -O https://raw.githubusercontent.com/gasparcaceresh-source/dpov-indice-precios-construccion-chile/main/data/latest.csv` |
| `cchc_ipmic_informe` | Variaciones del IPMIC por categoría (PDF) | 1,09 MB | `curl -O https://contenido-api.cchc.cl/api/portal/files/centro-de-informacion/sin-categoria/f2dbb441-5233-5bdc-b042-ba2bc71fdcf1/precio-materiales-junio-2026.pdf` |
| `siss_tarifas_vigentes` | Tarifas Aguas Andinas G1 y G2 (PDF de una página) | ~50 KB | `curl -O https://www.siss.gob.cl/586/articles-4625_Andinas_G1_oct2026.pdf` |
| `ide_sma_biodiversidad` | Piso vegetacional por punto (también Pliscoff completo vía `ide.mma.gob.cl`, 18,19 MB) | <2 KB por consulta | ver sección 6 |
| `catalogo_plantas_udec` | Catálogo de 5.471 especies (PDF, abril 2019) | 2,66 MB | `curl -O http://catalogoplantas.udec.cl/base_catalogo_plantas.pdf` |
| `gbif_api`, `inaturalist_api` | Taxonomía, estado IUCN, rango nativo y observaciones | JSON | ver sección 6 |
| `dmc_estaciones` | 149 estaciones EMA | 52 KB | `curl https://climatologia.meteochile.gob.cl/application/servicios/getEstacionesRedEma` |
| `mercadopublico_ocds` | Listas y detalle de procesos de compra | JSON | ver sección 5 |
| `mindicador_cl` | UF, dólar, UTM, IPC | JSON | `curl https://mindicador.cl/api` |
| `ine_stat_sdmx` | Catálogo de 204 dataflows (costo laboral por rama, remuneraciones) | 266 KB | `curl https://sdmx.ine.gob.cl/rest/dataflow/all/all/latest` |
| `pvgis`, `nasa_power`, `openmeteo_*` | TMY, radiación, clima histórico y proyectado | JSON | ver sección 5 |
| `buildingsmart_sample_files`, `kit_fzk_haus` | IFC de prueba | 2,4 y 2,5 MB | `curl -L -o Duplex_A.ifc "https://media.githubusercontent.com/media/buildingsmart-community/Community-Sample-Test-Files/main/IFC%202.3.0.1%20(IFC%202x3)/Duplex%20Apartment/Duplex_A_20110907.ifc"` |
| `bsdd_api` | Diccionarios y clases IFC/LCA | 295 KB la lista | `curl https://api.bsdd.buildingsmart.org/api/Dictionary/v1` |
| `arbolado_gore_santiago` | 81.943 árboles OSM y conteos por comuna | JSON paginado (2.000 por página) | ver registro |

Ya descargados en `scratch/Z09/` por si se necesitan: `fe_sen_csv.out`, `huella2025_resumen.json` (696 factores en JSON), `marketradar.out`, `envdec_cl14_list.json`, `AC20-FZK-Haus.ifc`, `Duplex_A.ifc`, `udec_cat.out` (PDF), `cchc_ipmic.txt`.

### 4.2 Requiere registro gratuito (documentado, no realizado)

DMC (usuario y token), API Energías Renovables (clave por correo), CEN SIP (clave, 60 consultas/h), CNE combustibles (token), BCCh Siete (usuario), ECO Portal (token), EC3 (correo corporativo; 45/min, 400/h, 2.000/día, 10.000/mes), IUCN (token no comercial), Mercado Público v1 (ticket con Clave Única, 10.000/día), CicloData (registro).

### 4.3 De pago o con licencia restrictiva

ONDAC DATA (suscripción), Carbon Minds (1.700-3.000 EUR/año), ICE de Bath (solo educativo; integrar en software exige licencia IC+), ecoinvent vía openLCA Nexus (de pago).

## 5. Pruebas de acceso (comando, fecha, resultado)

Todas del 2026-12-05. Respuestas crudas en `scratch/Z09/<nombre>.out`.

| Prueba | Resultado |
|---|---|
| `GET api.gbif.org/v1/species/match?name=Quillaja saponaria&strict=true` | 200 (1,1 s): usageKey 3029379, ACCEPTED, confianza 99 |
| `GET api.gbif.org/v1/occurrence/search?country=CL&kingdomKey=6&limit=0` | 200: count 876.742 |
| `GET api.gbif.org/v1/species/3029379/iucnRedListCategory` | 200: `{"category":"LEAST_CONCERN","code":"LC"}` |
| `GET api.gbif.org/v1/species/3029379/distributions` | 200: nativa "Chile (Coquimbo, Valparaíso, Metropolitana, O'Higgins, Maule, Ñuble, Biobío, Araucanía)" |
| `GET api.inaturalist.org/v1/observations?taxon_id=181934&lat=-33.45&lng=-70.66&radius=30` | 200: 624 observaciones research-grade. Con `place_id=7215` devolvió 0 (ese id no es Chile) |
| `GET herbariodigital.cl/catalog/` y PDF UdeC | 200; PDF 2.659.739 B |
| `GET ideserver.sma.gob.cl/.../Biodiversidad/MapServer/23/query?geometry=-70.66,-33.45&...&outFields=codigo,piso,formacion` | 200: P32 Bosque espinoso mediterráneo interior de Acacia caven – Prosopis chilensis. Con `outFields` en mayúscula: 400 |
| `GET arcgis.mma.gob.cl/.../SIMBIO...` y `simbio.mma.gob.cl` | 503 "Server-unavailable!" (tres intentos) |
| `GET especies.mma.gob.cl` | DNS no resuelve |
| `GET api.iucnredlist.org/api/v4/taxa/scientific_name?...` | 403 `{"error":"Forbidden"}` |
| `GET climatologia.meteochile.gob.cl/.../getEstacionesRedEma` | 200: 149 estaciones (también con usuario/token falsos) |
| `GET .../getDatosRecientesEma/330020?usuario=test@test.cl&token=abc` | 200 con `"mensaje":"False indicar el usuario y/o el token de consulta"` |
| `GET arclim.mma.gob.cl/api/capas` y `/api/indicadores_climaticos` | 200 (5,4 KB y 15,6 KB; 69 indicadores) |
| `GET arclim.mma.gob.cl/api/datos/comunas/json/?attributes=NOM_COMUNA,$CLIMA$hot_days$annual$present,...` | 200 (21,7 KB). Con `degdays_below_17_heating`: **500** |
| `GET arclim.mma.gob.cl/api/daily_series/tasmax/ssp585/?lon=-70.66&lat=-33.45` | 200 CSV de 14 MB, 36.501 filas × 28 GCM (28,7 s) |
| `GET solar.minenergia.cl`, `eolico.minenergia.cl`, `explorador.cr2.cl` | 200 HTML (SPA, sin endpoint JSON) |
| `GET api.minenergia.cl/` | 200 portal; API requiere clave (no solicitada) |
| `GET sipub.api.coordinador.cl/generacion-real/v3/getDailySum?date=2026-11-20` | 403 "Authentication parameters missing" |
| `GET datos.gob.cl/.../factor-de-emision-mensual-sen.csv` | 200, 12.040 B, 288 filas |
| `GET datos.gob.cl/api/3/action/datastore_search?resource_id=2120fb5e...` | 502 Bad Gateway |
| HuellaChile XLSX 2025 v2 (resumen) | 200, 188.774 B; leído con openpyxl: 696 factores |
| `GET re.jrc.ec.europa.eu/api/v5_2/PVcalc?lat=-33.45&lon=-70.66&peakpower=1&loss=14&angle=30&aspect=180` | 200: E_y = 1.787,17 kWh/kWp, **idéntico a N_30 del repo** |
| `GET power.larc.nasa.gov/api/temporal/climatology/point?...` | 200: ANN 5,418 kWh/m²/día |
| `GET climate-api.open-meteo.com/v1/climate?...2040-01-01` | 200: tmax 26,1 / 26,3 / 28,5 °C |
| `GET archive-api.open-meteo.com/v1/archive?...2025-01-15` | 200: tmax 32,0 / 32,4 °C |
| `GET nsf-ncar-era5.s3.amazonaws.com/?list-type=2&delimiter=/` | 200 listado S3 |
| `GET data.environdec.com/resource/processes?...&location=CL` | 200: 14 EPD; sin `location`: 21.941 EPD en total; `name=cement`: 534 |
| `GET data.environdec.com/resource/processes/1a3296c4-...?format=json&view=extended` | 200: GWP-total A1-A3 = 287 |
| `GET oekobaudat.de/OEKOBAU.DAT/resource/processes?search=true&name=Transportbeton C30` | 200: 93 resultados; proceso extendido con GWP por módulo |
| `GET api.portal.eco-platform.org/v1/search?q=cement` | 401 `{"error":"Unauthorized"}` |
| `GET buildingtransparency.org/api/materials?page_size=1` y `openepd.../api/epds` | 401 "Authentication credentials were not provided." |
| `GET ciclodata.cl/`, `/terminos-de-uso/`, `/base-de-datos/` | 200 / 200 vacío ("Contenido en preparación") / 404 |
| `GET ecobase.cl` | 403 |
| `GET portalverdechilegbc.cl/...buscador-dap` | 200 (panel dinámico) |
| `GET mindicador.cl/api` | 200: UF 41.474,35 y dólar 1.026,1 |
| `GET si3.bcentral.cl/SieteRestWS/...user=test&pass=test` | 200 con `Invalid username or password` |
| `GET sdmx.ine.gob.cl/rest/dataflow/all/all/latest` | 200: 266 KB, 204 dataflows (sin IPMIC) |
| `GET www.ine.gob.cl/.../indice-de-precios-de-productor` | 200 (solo boletines PDF del IPP industrias) |
| CChC `precio-materiales-junio-2026.pdf` | 200, 1.091.449 B |
| Market Radar `latest.csv` | 200, 74.410 B, 320 filas |
| `GET api.mercadopublico.cl/servicios/v1/publico/licitaciones.json?fecha=05122026&ticket=TEST` | 203 `{"Codigo":203,"Mensaje":"Ticket no válido."}` |
| `GET api.mercadopublico.cl/APISOCDS/OCDS/listaOCDSAgnoMes/2026/10/0/2` | 200: total 10.049 |
| `GET api.mercadopublico.cl/APISOCDS/OCDS/tender/2409-58-LE26` | 200: 24.100.000 CLP; ítems "Global" |
| `GET siss.gob.cl/586/w3-article-4625.html` y PDF G1 | 200; PDF de 1 página leído |
| `HEAD siss.gob.cl/589/articles-23506_recurso_1.pdf` | 200, 29.605.706 B (no descargado) |
| `GET datos.gob.cl/api/3/action/organization_show?id=superintendencia_de_servicios_sanitarios` | 200 con `package_count: 0` |
| `GET rest-sit.mop.gob.cl/.../DGA/Red_Hidrometrica/MapServer/0/query?...` | 200 (1 MB) |
| `GET snia.mop.gob.cl/dgasat/pages/dgasat_main/dgasat_main.jsp` | 404 |
| `GET geo.gobiernosantiago.cl/.../Arboles_OSM/FeatureServer/0/query?returnCountOnly=true` | 200: 81.943 |
| `GET geo.gobiernosantiago.cl/.../Arbolado_9_marzo_26/...` | 200: 5 registros, son inversión BIP |
| `GET datos.lascondes.cl/datos` | 200: ficha "Arbolado Urbano… actualizado 15 de noviembre de 2026", CC BY 4.0 |
| `GET api.bsdd.buildingsmart.org/api/Dictionary/v1` | 200: 295 KB, 432 diccionarios |
| `GET api.bsdd.buildingsmart.org/api/TextSearch/v1?SearchText=wall&TypeFilter=Classes` | 200: 441 KB en 15,9 s |
| `GET api.github.com/repos/buildingSMART/Sample-Test-Files/...` | 403 (rate limit sin autenticar) |
| `raw.githubusercontent.com/.../Duplex_A_20110907.ifc` | 200 pero 132 B: puntero de Git LFS. Con `media.githubusercontent.com`: 2.380.763 B |
| `GET steptools.com/docs/stpfiles/ifc/AC20-FZK-Haus.ifc` | 200, 2.526.544 B |
| `GET epdlatinamerica.com/app/blog/use-epds/EPD-Search` | sin respuesta en 40 s (cortado) |

## 6. Ejemplos reales

**ARClim, días calurosos y grados-día por comuna (Santiago 13101):**

```
curl 'https://arclim.mma.gob.cl/api/datos/comunas/json/?attributes=NOM_COMUNA,$CLIMA$hot_days$annual$present,$CLIMA$hot_days$annual$future$ssp585,$CLIMA$degdays_below_15C$annual$present,$CLIMA$degdays_below_15C$annual$future$ssp585'
13101 SANTIAGO    [63.0, 122.6333, 1351.1694, 1063.0867]
13123 PROVIDENCIA [35.4833, 101.05, 1230.0802, 948.5156]
13114 LAS CONDES  [18.4889, 60.3389, 1497.7022, 1170.3038]
```

`hot_days` = días con máxima >30 °C. `degdays_below_15C` = grados-día bajo 15 °C. Periodo histórico 1980-2010, futuro 2035-2065.

**EPD chilena abierta (acero de refuerzo AZA):**

```
curl 'https://data.environdec.com/resource/processes/1a3296c4-2619-4140-723b-08da598ce856?format=json&view=extended'
Reinforcing steel bar · unidad declarada 1000 kg
GWP-total  A1=136  A2=68,2  A3=82,7  A1-A3=287 kgCO2e
GWP-fossil A1-A3=286 · GWP-biogenic 0,737 · GWP-GHG A1-A3=309
```

**EPD con geografía Chile (`location=CL`):** Bekron (adhesivos cementicios), Bemezcla (hormigón seco, nivelantes, estucos), Henkel; CINTAC (perfiles galvanizados, paneles de acero con EPS y PIR); CAP Acero (pernos helicoidales); AZA (barra, perfil, pernos SAFEROCK); VOLCANBOARD (Volcán). Todas EN 15804+A2.

**ÖKOBAUDAT, hormigón C30/37 (Alemania):**

```
GET https://oekobaudat.de/OEKOBAU.DAT/resource/processes/68ff24ff-8906-459c-89a2-6111e100d76d?format=json&view=extended
GWP-total  A1-A3=117,23  A4=3,41  A5=5,10  B1=-1,52  C1=8,64  C2=9,52  C3=4,60  D=-9,50 kgCO2e (masa 2.307 kg/m³)
Misma planta, receta ECOPact (63d70e15-…): A1-A3 = 167,24
```

Dos recetas C30/37 de la misma planta difieren 43 % (no son comparables uno a uno: cambian consistencia y tipo de mezcla). Es un ejemplo de estructura de datos, no un valor chileno.

**Factor SEN (CNE):**

```
2024,12,SEN,"0,1548","7335,573",2026-01-23
2025,12,SEN,"0,2128","7515,437",2026-01-23
Promedio ponderado por generación: 2023 = 0,2559 · 2024 = 0,2131 · 2025 = 0,2468 tCO2/MWh
```

**Tarifa de agua (SISS, Aguas Andinas G1, vigente 17-nov-26):**

```
Cargo fijo cliente 973 $/mes · Agua potable no punta 634,75 $/m3 · punta 628,28
Alcantarillado 804,17 $/m3 · Sobreconsumo agua potable punta 1.803,54 $/m3
```

**Pisos vegetacionales por punto (SMA/MMA):**

```
curl 'https://ideserver.sma.gob.cl/arcgis/rest/services/IDE/Biodiversidad/MapServer/23/query?geometry=-70.66,-33.45&geometryType=esriGeometryPoint&inSR=4326&spatialRel=esriSpatialRelIntersects&outFields=codigo,piso,formacion&returnGeometry=false&f=json'
{"codigo":"P32","piso":"Bosque espinoso mediterráneo interior de Acacia caven - Prosopis chilensis","formacion":"Bosque espinoso"}
(-71.55,-33.02) -> P40 Bosque esclerófilo mediterráneo costero de Lithrea caustica - Cryptocarya alba
```

**Precios retail (Market Radar, RM, noviembre 2026, CLP con IVA):** saco cemento 25 kg 4.735 · hormigón seco H-30 25 kg 4.976 · fierro estriado 10 mm 6 m 4.591 · OSB 11,1 mm 17.071 · volcanita ST 10 mm 7.284 · pintura látex 5 gal 55.375. No incluye hormigón premezclado por m³, ladrillo ni aislación térmica.

**IFC con y sin cantidades:**

| Modelo | Muros | Losas | Puertas | Ventanas | Materiales | IfcQuantityVolume |
|---|---|---|---|---|---|---|
| `Duplex_A_20110907.ifc` (IFC2X3, Revit) | 56 | 21 | 26 | 36 | 18 | 0 (solo 21 conjuntos de área) |
| `AC20-FZK-Haus.ifc` (IFC4, ArchiCAD) | 13 | 4 | 5 | 11 | 6 | 372 |

**GBIF, ejemplo de validación de especie nativa:** `species/match` → `species/3029379/distributions` (nativa de Chile central) → `iucnRedListCategory` (LC) → `occurrence/search?geometry=POLYGON(...)` (2.478 plantas en un polígono de ~8×7 km del centro de Santiago).

## 7. Cobertura

| Fuente | Geográfica | Temporal |
|---|---|---|
| ARClim | 345 comunas y grilla de 5 km | 1980-2010 y 2035-2065; diario 1970-2070 |
| Factor SEN | SEN (SIC y SING hasta 2017) | 2010-2025 mensual |
| EPD Chile | 14 EPD de 5 titulares (acero, paneles, adhesivos, yeso-cartón) | validez 2027-2030 |
| Market Radar | 16 regiones, 20 materiales | noviembre 2026 (instantánea) |
| IPMIC | nacional | mensual, junio 2026 en el informe |
| GBIF / iNaturalist | todo Chile, sesgo urbano y de accesibilidad | continuo |
| Pisos vegetacionales | Chile continental | 2017 |
| SISS | tarifas por empresa y grupo | vigentes a noviembre 2026 |
| DMC | 149 estaciones EMA | actual; normales en repo |
| IFC de prueba | 2 modelos de vivienda | n/a |

## 8. Limitaciones

- **EPD chilenas escasas.** No hay EPD de hormigón premezclado, cemento, ladrillo ni aislantes chilenos en el nodo abierto. Para hormigón, el repo debe seguir con FICEM/ICH (0,963 tCO2/t clínker, 354 kg cemento/m³).
- **Los factores de material de HuellaChile (sección 3.1) son DEFRA del Reino Unido**, y el aluminio es ICE. No son datos chilenos. El valor de hormigón de HuellaChile (118,79 kgCO2e/t) coincide en orden de magnitud con el repo, pero viene de DEFRA, no de datos locales.
- **ICE de Bath no se puede integrar** en el software con la licencia gratuita. Tampoco hay que copiar sus valores a datasets del proyecto.
- **ÖKOBAUDAT:** los resúmenes de terceros marcan como "poco claro" el uso embebido en un producto. Conviene preguntar a BBSR antes de redistribuir. Los datos son alemanes.
- **Precios:** Market Radar es privada, retail y no auditada. IPMIC es un índice (no un precio). ONDAC no es accesible. Mercado Público no sirve para precio unitario por ítems "Global".
- **Servicios intermitentes desde esta red:** SIMBIO (503), `especies.mma.gob.cl` (DNS), `ecobase.cl` (403), `datos.energiaabierta.cl` (DNS), `datastore_search` de datos.gob.cl (502), `epdlatinamerica.com` (sin respuesta). Pueden funcionar desde otra red.
- **ARClim:** el indicador `degdays_below_17_heating` devuelve 500. El `daily_series` pesa 14 MB por punto.
- **Sin probar por regla** (no registrarse): DMC con token, API Energías Renovables, CEN, ECO Portal, EC3, IUCN, BCCh, Mercado Público con ticket.
- **El factor SEN cambió de metodología en enero de 2026** (Res. Ex. 61/2026 según Energía Abierta). Puede haber discontinuidad con la serie anterior.
- **CEV (Calificación Energética):** no existe descarga masiva del registro; solo búsqueda por proyecto y PDF de 2015.

## 9. Oportunidades de innovación

1. **Ranking de materiales por EPD chilena verificada.** Con `location=CL`, el software puede mostrar "este acero tiene EPD AZA (287 kgCO2e/t)" y marcar con distinto nivel de confianza los materiales sin EPD. La confianza se vuelve parte del producto.
2. **Riesgo climático futuro por comuna en cada propuesta.** ARClim da días >30 °C y grados-día a 2035-2065 sin clave. Un techo frío o arbolado se justifica con el clima del proyecto, no solo con el actual.
3. **Cruce de especie sugerida con piso vegetacional.** Un punto → piso Pliscoff (P32, P40…) → lista de especies nativas del catálogo UdeC → estado IUCN (GBIF) → observaciones locales (iNaturalist). Reemplaza `especies.json`, hoy todo estimado.
4. **Escalador de costos a fecha de obra.** Market Radar (precio actual) + IPMIC (variación anual) + UF (mindicador) permiten comparar alternativas con la misma fecha de precio.
5. **Test de ingesta con cubicación incompleta.** El Duplex trae solo áreas; el software puede completar volúmenes desde la geometría y avisarlo.
6. **Valor del agua ahorrada con tarifa real.** SISS publica tarifas por grupo; 1.438,92 $/m³ en Aguas Andinas G1 sirve para reportar el ahorro operacional (aparte del CAPEX).

## 10. Recomendaciones para el MVP (cómo encaja en Zero Extra Budget)

**Principio:** la restricción es CAPEX neutro. Los datos de esta lista sirven para dos cosas: (a) estimar el carbono con la mejor fuente disponible y declarar su confianza, y (b) poner precio de referencia a cada cambio. Ninguna fuente de energía o agua entra como "ahorro" del presupuesto inicial.

**Integrar hoy (sin registro):**

| Necesidad del MVP | Fuente | Cómo |
|---|---|---|
| Factor eléctrico para operacional | `cne_factor_emision_sen` | Descargar CSV y cachear; usar 0,2468 (2025) o el último año completo |
| EPD chilenas y alternativas | `envdec_soda4lca` | Consulta `location=CL` al iniciar; cachear JSON de las 14 |
| Estructura A1-A5/C/D y alternativas bajas en carbono | `okobaudat_soda4lca` | Solo como comparativa relativa de categorías, marcada "referencia Alemania" |
| Clima de proyecto y escenarios futuros | `arclim_api` + `openmeteo_archive` | ARClim por comuna; Open-Meteo para series diarias del punto |
| Producción FV | `pvgis` | Ya en repo (confirmado) |
| Especies, piso vegetacional, estado | `ide_sma_biodiversidad`, `gbif_api`, `catalogo_plantas_udec` | Un query por punto y validación por especie |
| Precio de referencia de materiales | `marketradar_precios` + `cchc_ipmic_informe` + `mindicador_cl` | CSV regional más escalador; etiquetar `tipo: cotizacion` (retail) hasta tener cotización real |
| Costo del agua | `siss_tarifas_vigentes` | 4 valores de Aguas Andinas G1 |
| Casos de prueba | `kit_fzk_haus`, `buildingsmart_sample_files` | Ingesta IFC con y sin Qto |
| Mapeo IFC a categoría de material | `bsdd_api` | Opcional: diccionario "LCA indicators and modules" |

**Pedir registro hoy (por si hay tiempo):** token DMC, clave de `api.minenergia.cl`. Son gratuitos y mejoran clima y radiación con datos oficiales chilenos. No hacerlo no bloquea el MVP.

**Contactar (no depende de nosotros):** EcoEd/CicloData (base chilena de ICV) y CChC (descarga del ICE Altura y del Power BI de precios).

**No usar en el MVP:** ICE de Bath, Carbon Minds, ONDAC, EC3, CDS/ERA5 pesado, scrapers de retail.

## 11. Preguntas pendientes

- ¿Qué licencia exacta aplica a redistribuir valores de ÖKOBAUDAT dentro de un software? (preguntar a BBSR).
- ¿Hay EPD chilenas de hormigón premezclado o cemento en otros nodos (EPD Latin America, DAPCo/IDIEM) que no aparecen con `location=CL`? La búsqueda web muestra un buscador DAP de Portal Verde GBC y "EPD Chile" como licenciatario; no se pudo cargar `epdlatinamerica.com`.
- ¿La metodología del factor SEN de 2026 (Res. Ex. 61/2026) explica la diferencia con Cochilco 0,2017?
- ¿El endpoint REST del arbolado de Las Condes? El portal lo publica (CC BY 4.0) pero no lo localicé.
- ¿SIMBIO vuelve a responder desde otra red? Si no, el espejo SMA basta para pisos vegetacionales, pero no para otras capas SIMBIO.
- ¿El IPMIC tiene Excel con URL estable? No encontré el enlace en HTML estático.
- Valores de consumo SISS (16,83 m³/mes; 152 L/hab/día) los tomé de una minuta de la BCN que cita el informe; falta leer el PDF original de 29,6 MB.

## 12. Qué confirma, corrige o refuta del repo

| Dato del repo | Veredicto | Detalle |
|---|---|---|
| `solar_santiago.json` N_30 = 1787,17 kWh/kWp | **Confirma** | PVGIS 5.2 devuelve 1.787,17 con los mismos parámetros |
| `solar/README`: Explorador Solar sin API pública documentada | **Confirma, con matiz** | Sigue sin API; existe `api.minenergia.cl` con clave por correo |
| `emisiones/factores.json` `electricidad_sen_2024` = 0,2017 (Cochilco) | **Corrige** | CNE/Energía Abierta ponderado: 0,2131; HuellaChile 0,21313 (+5,7 %). Además hay 2025 = 0,2468 |
| `coeficientes.json` `ef_acero_eaf` = 0,69 tCO2/t (worldsteel, global) | **Refuta para Chile** | EPD AZA (barra, horno eléctrico, Chile) = 0,287 tCO2e/t en A1-A3 (-58 %). Mantener el global como respaldo y marcarlo "genérico" |
| `ef_hormigon_cl` = 270 kgCO2e/m³ (derivado FICEM) | **Consistente** | HuellaChile/DEFRA: 118,79 kgCO2e/t × 2,3-2,4 = 273-285 kgCO2e/m³. ÖKOBAUDAT (Alemania) muestra 117-167 kgCO2e/m³ según receta, así que el rango del repo (220-330) es razonable pero sin EPD chilena |
| `emisiones/README`: faltan kWh/m²/año y consumo de agua por m² | **Parcialmente completa** | Consumo urbano 16,83 m³/cliente/mes y 152 L/hab/día (2024). Falta por m² |
| `costos/README`: ICE CChC y ONDAC vacíos | **Confirma** | ONDAC de pago sin API; ICE Altura sin descarga estructurada. Se agregan IPMIC (PDF) y Market Radar (CSV) |
| `licitaciones_neteo.json`: mayoría "1 Global", API v1 responde 429 | **Confirma** | OCDS probado: ítem "Global". API v1 con ticket falso devuelve 203 |
| `ambiente/CATALOGO`: "Estaciones DMC requieren navegación/registro" | **Corrige** | El catastro de 149 estaciones es abierto; los datos requieren usuario y token gratuitos |
| `ambiente/CATALOGO`: catastros de arbolado "no buscados" | **Completa** | Las Condes (~90.000 árboles, CC BY 4.0), GORE Santiago (Arboles_OSM 81.943 y conteos por comuna) |
| `especies.json` todo `estimado: true` | **Habilita verificación** | GBIF (nativa, IUCN, ocurrencias), catálogo UdeC (origen, hábito, región) y pisos vegetacionales permiten reemplazar estimaciones |
| `accesschile` registry lista `chilecompra_datos_abiertos` como "no verificado" | **Completa** | OCDS responde sin ticket y hay espejo OCP 2022-nov 2026 |

## Notas para otros agentes

- **Z01 / Z03 (materiales, carbono):** usar `data.environdec.com/resource/processes?location=CL` para EPD chilenas. AZA barra 287 kgCO2e/t; VOLCANBOARD 3,48 kgCO2e/m²; hay también CINTAC (paneles de acero con EPS y PIR) y Henkel (Bemezcla, Bekron). El valor global de acero EAF del repo (0,69) está muy por encima. No usar ICE ni valores DEFRA de HuellaChile como "datos chilenos".
- **Z02 / Z12 (presupuesto, casos):** precios de referencia regional en `marketradar_precios` (CC BY 4.0). Es retail: cotizar para obra. IPMIC junio 2026: +4,7 % anual; edificación +5 %; obras civiles +6,4 %.
- **Z04 (flora):** pipeline posible: `ide_sma_biodiversidad` (piso) + catálogo UdeC (nativas por región y hábito) + GBIF (IUCN, ocurrencias). Consultas con `outFields` en minúscula.
- **Z06 (pasivo/eficiencia):** ARClim entrega `degdays_below_15C` y `hot_days` actuales y futuros por comuna. CEV no ofrece datos masivos.
- **Z07 (impacto):** factor eléctrico SEN 2025 = 0,2468 tCO2/MWh; agua potable 0,362 kgCO2e/m³; tarifa de agua 1.438,92 $/m³ (agua + alcantarillado, Aguas Andinas G1).
- **Z08 (normativa):** los PDFs de tarifas SISS salen con cada decreto tarifario; fecha de vigencia visible en el PDF.
- **Z10 (BIM):** `AC20-FZK-Haus.ifc` (372 IfcQuantityVolume) y `Duplex_A` (solo áreas) sirven de casos de prueba. El IFC de GitHub de buildingSMART usa Git LFS: bajar desde `media.githubusercontent.com`.
- **Z11 (competidores):** EC3 permite API gratis con correo corporativo (45/min, 10.000/mes); sin datos chilenos conocidos.
