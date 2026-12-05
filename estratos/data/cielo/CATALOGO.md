# CATÁLOGO data/cielo — cielo y espacio relacionables con ciudades (Chile)

Generado 2026-12-05. Scripts en `scripts/cielo/`. Crudo en `data/cielo/raw/` (no versionar). Clave territorial: `cut` (5 dígitos, string).
Límites comunales usados: `data/ambiente/raw/dpa/fcortes_comunas.geojson` (346 comunas, BCN/SUBDERE); los scripts usan
automáticamente `data/base/limites_comunas.parquet` (INE Censo 2024) si existe. Entorno: venv con geopandas, rasterio, pandas, pillow
(`uv run --with geopandas,rasterio,pillow,pyarrow python scripts/cielo/<script>.py`).

## 1. Contaminación lumínica

| dataset | fuente + URL | licencia | cobertura | fecha | archivo | filas | campos clave | para qué sirve |
|---|---|---|---|---|---|---|---|---|
| Luz nocturna VIIRS armonizada, raster Chile | Li, Zhou, Zhao, Zhao (2020) *Sci. Data* 7:168, serie extendida a 2024 — https://doi.org/10.6084/m9.figshare.9828827 | CC BY 4.0 | Chile continental + insular (bbox -110,-56.6,-66,-17), 30" (~1 km) | anual 2014-2024 | `ntl_chile_2014_2024.tif` (COG, 11 bandas uint8, banda i = 2013+i) | 11 bandas | DN 0-63 (escala DMSP simulada desde VIIRS DNB) | base de todo el análisis de luz; mapa de brillo y cambio |
| Luz por comuna 2014-2024 (ancho) | derivado del anterior (`04_ntl_comunas.py`) | CC BY 4.0 | 345 comunas con superficie | 2014-2024 | `ntl_comunas_2014_2024.parquet` · web `web/ntl_comunas.geojson` | 345 | `cut, sol_2014…sol_2024` (suma DN≥7), `crec_pct_2014_2024`, `crec_relativo_pais_pct`, `cuota_pais_pct_2024`, `area_iluminada_km2_*`, `pendiente_sol_anual`, `sol_por_1000hab_2024`, `poblacion_censo2024` | crecimiento de la luz por comuna; colorear por crecimiento relativo |
| Luz por comuna (serie larga) | idem | CC BY 4.0 | 345 comunas × 11 años | 2014-2024 | `ntl_comunas_serie.parquet` | 3.795 | `cut, anio, sol_dn, dn_medio, area_iluminada_km2, pct_area_iluminada, px_saturados` | gráficos de serie por comuna |
| PNG georreferenciados de luz | idem | CC BY 4.0 | Chile continental (bounds en `web/ntl_png_bounds.json`) | 2024 y Δ2014-2024 | `web/ntl_2024.png`, `web/ntl_crecimiento_2014_2024.png` | — | rojo = aumento, azul = disminución | capa raster liviana para el visor 3D |
| Indicadores luz + distancia a observatorio | `06_cruces.py` | — | 345 comunas | 2024 | `ntl_comunas_indicadores_obs.parquet` | 345 | `dist_obs_km`, `obs_cercano` + indicadores NTL | cruce cielo↔ciudad |

**Advertencias del producto de luz (importante para no sobreinterpretar):**
- Es VIIRS convertido a escala DMSP (DN 0-63): **satura en 63** en núcleos urbanos (Santiago centro sale constante 2014-2024). No usar para radiancia absoluta.
- La suma nacional salta en 2017 (+30 %) y 2022-2024 por cambios de procesamiento VIIRS (VNL v1→v2, filtrado de fondo). Por eso se entrega
  `crec_relativo_pais_pct` (cambio de la cuota de la comuna en la luz nacional), robusto a esos saltos; preferirlo a `crec_pct_2014_2024`.
- VIIRS DNB (500-900 nm) es casi ciego al azul de los LED blancos: la transición a LED puede *bajar* la luz medida mientras sube el brillo del cielo percibido (Kyba et al. 2017, *Sci. Adv.*; Sánchez de Miguel et al. 2021).
- Umbral de píxel iluminado DN ≥ 7 (ruido de fondo del producto).

## 2. Observatorios

| dataset | fuente + URL | licencia | cobertura | fecha | archivo | filas | campos clave | para qué sirve |
|---|---|---|---|---|---|---|---|---|
| Catálogo de observatorios | compilación manual desde sitios oficiales (ESO, ALMA, NOIRLab, LCO, GMTO, CTAO, MPIfR, NAOJ, U. Tokio, UChile, UC, municipios); URL por fila | datos factuales | 24 sitios (16 profesionales grandes/medianos, docentes y 2 turísticos municipales) | 2026-12 | `observatorios.parquet` · web `web/observatorios.geojson` | 24 | `id, nombre, lat, lon, altitud_m, institucion, telescopios, tipo, estado, inicio_operacion, inversion_musd_aprox, cut, comuna, confianza_coord, url` | ubicar observatorios en el 3D; unir con comunas |
| Zonas de influencia de observatorios | buffers 30/100/200 km (UTM 19S) | — | 22 observatorios no turísticos | 2026-12 | `observatorios_buffers.parquet` · web `web/observatorios_buffers.geojson` | 66 | `id, radio_km` | radio de influencia lumínica (referencia: estudios de impacto usan 100-200 km para cielo de calidad) |
| Luz alrededor de observatorios 2014-2024 | `06_cruces.py` (raster NTL ∩ buffers 50/100/200 km) | CC BY 4.0 | 10 grandes observatorios | 2014-2024 | `cruce_luz_observatorios.parquet` · web `web/cruce_luz_observatorios.json` | 330 | `observatorio_id, radio_km, anio, sol_dn, sol_relativo_pais` | serie de "luz que amenaza a cada observatorio" |

Inversiones: orden de magnitud de costos públicos de construcción (ELT ~1.450 M EUR, ALMA ~1.400 MUSD, GMT ~2.540 MUSD, Rubin ~800 MUSD, VLT ~500 M EUR, CTAO-Sur ~250 MUSD); no auditadas.
Coordenadas: precisión ~100-500 m (`confianza_coord`). Algunos puntos caen en comuna vecina por estar en el límite (Pachón: Rubin→Río Hurtado, Gemini→Vicuña).

## 3. Archivos públicos y condiciones de sitio

| dataset | fuente + URL | licencia | cobertura | fecha | archivo | filas | campos clave | para qué sirve |
|---|---|---|---|---|---|---|---|---|
| Transientes recientes ALeRCE (broker chileno) | ALeRCE ZTF API https://api.alerce.online/ztf/v1 (clasificador `lc_classifier_BHRF_forced_phot` 2.1.0 + `stamp_classifier` SN) | abierto (citar Förster et al. 2021, *AJ* 161:242) | cielo (RA/Dec J2000) | primera detección últimos 180 días (SN de estampilla: 7 días), consultado 2026-12-05 | `alerce_transientes_recientes.parquet` · web `web/alerce_transientes_recientes.json` | 175 | `oid, ra, dec, clase (SNIa, SNII, SESN, SLSN, TDE, SN), probabilidad, primera_deteccion_utc, alt_max_pachon_deg, url` | "qué explotó en el cielo esta semana" — supernovas detectadas y clasificadas en Chile; 171 de 175 visibles desde Pachón |
| Objetivos ALMA 2025-2026 | ALMA Science Archive TAP https://almascience.eso.org/tap (ivoa.obscore, t_min > 2025-01-01) | datos públicos tras período propietario; metadatos abiertos | cielo | 2025-01 → 2026-11 | `alma_objetivos_2025.parquet` · web `web/alma_objetivos_2025.json` | 9.914 | `proposal_id, target_name, ra, dec, bandas, categoria, liberacion, n_obs, fecha_obs` | mapa del cielo que mira ALMA; categorías científicas (histórico por categoría incluido) |
| Actividad ESO 2025 | ESO Science Archive TAP https://archive.eso.org/tap_obs (dbo.raw, mjd en 2025) | ESO data policy (metadatos abiertos) | Paranal, La Silla y otros | 2025 | web `web/eso_actividad_2025.json` · crudo `raw/archivos/eso_raw_2025_por_instrumento.csv` | 52 instrumentos | `telescope, instrument, n, observatorio_id` | "cuántos datos produce Chile": 2,15 M cuadros crudos en 2025 (Paranal 0,91 M, La Silla 0,35 M) |
| Seeing Paranal (MASS-DIMM) | ESO Astronomical Site Monitor https://archive.eso.org/wdb/wdb/asm/mass_paranal/form | ESO, abierto | Cerro Paranal | últimos 30 días | `sitio_paranal_seeing_diario.parquet` · web `web/condiciones_sitio.json` | 31 noches | `noche, seeing_med_arcsec, tau0_med_ms` | calidad del cielo en vivo (mediana 0,73") |
| Vapor de agua APEX (PWV) | ESO ASM https://archive.eso.org/wdb/wdb/asm/meteo_apex/form | ESO, abierto | Chajnantor (5.064 m) | días disponibles (servicio lento, ~1 min/consulta, corta respuestas) | `sitio_apex_pwv_diario.parquet` · web `web/condiciones_sitio.json` | ver archivo | `dia, pwv_med_mm, temp_med_c, viento_med_ms` | por qué el desierto: PWV de pocos mm |
| Cruces cielo↔ciudad | `06_cruces.py` | — | nacional | 2014-2024 | `cruce_norma_crecimiento.csv`, `cruce_luz_por_habitante.csv` | 2 / 345 | ver informe | base del informe final |

<!-- secciones de espacio, norma y turismo se agregan abajo -->

## 4. Satélites y clima espacial (`espacio_*`, scripts `espacio_01_descargar.py` … `espacio_06_estaciones_terrenas.py`)

| dataset | fuente + URL | licencia | cobertura | fecha | archivo | filas | campos clave | para qué sirve |
|---|---|---|---|---|---|---|---|---|
| Starlink e ISS sobre 5 sitios (24 h) | CelesTrak https://celestrak.org/NORAD/elements/gp.php (grupo stations); Starlink vía espejo https://tle.ivanstanojevic.me/api/tle/ | público | Santiago, La Serena, Antofagasta, San Pedro de Atacama, Cerro Pachón | 2026-12-05 22:44 UTC +24 h, paso 2 min | `espacio/starlink_por_hora_sitios.parquet` (125), `espacio/starlink_por_minuto_sitios.parquet` (3.600), `espacio/iss_pasos_24h.csv` · web `web/espacio_satelites_cielo_chile.json` | 125 | `starlink_sobre_30_prom/max`, `starlink_distintos_sobre_30_en_la_hora`, `rastros_potenciales_prom`, `min_noche_astronomica` | satélites que cruzan el cielo de Rubin por hora. **Parcial: 4.887 de ~10.000 Starlink** (los conteos son un piso) |
| Starlink snapshot | idem | público | global | 2026-12-05 22:44 UTC | `espacio/starlink_snapshot.parquet` · web `web/espacio_starlink_snapshot.geojson` | 4.887 | `norad, alt_km, sobre_chile, elev_stgo_deg, elev_pachon_deg` | constelación en 3D sobre Chile |
| Anomalía del Atlántico Sur (IGRF-14) | cálculo local con `ppigrf` (IGRF-14, IAGA) | público | Sudamérica, grilla 0,5°, 0 y 550 km | época 2026-12-05 | `espacio/saa_igrf_F_sudamerica.tif`, `espacio/saa_igrf_grilla.parquet` (14.641), `espacio/saa_igrf_isolineas.parquet` (40), `espacio/saa_igrf_comunas.parquet` (346) · web `web/espacio_saa_isolineas.geojson`, `web/espacio_saa_comunas.geojson` | 346 comunas | `cut, F_nT, F_nT_550km, pct_vs_minimo_saa_550km` | radiación en órbita baja sobre el norte de Chile (fallas de satélites) |
| Clima espacial NOAA SWPC | https://services.swpc.noaa.gov | dominio público | global | últimos 7-30 días | `espacio/clima_espacial_kp.parquet` (679), `espacio/clima_espacial_dst.parquet` (167), `espacio/clima_espacial_alertas.parquet` (49), `espacio/aurora_ovation_sudamerica.parquet` (7.371) · web `web/espacio_clima_espacial.json`, `web/espacio_aurora_ovation_sur.geojson` | ver | `Kp, escala_G, Dst, prob_aurora_pct` | tormentas geomagnéticas (máx. Kp 5,33 el 7-11-2026) |
| Meteoritos en Chile | NASA Meteorite Landings / Meteoritical Society (espejo TidyTuesday https://raw.githubusercontent.com/rfordatascience/tidytuesday/master/data/2019/2019-06-11/meteorites.csv) | dominio público | Chile | 1822-2012 | `espacio/meteoritos_chile.parquet` (405), `espacio/meteoritos_por_comuna.parquet` (18) · web `web/espacio_meteoritos_chile.geojson` | 405 | `clase, masa_g, caida, anio, cut, comuna` | 384 en Antofagasta; Taltal 315 (4,1 t, campos San Juan y El Médano) |
| Estaciones terrenas | tabla manual con URL por fila | — | Chile + Antártica | 2026 | `espacio/estaciones_terrenas_chile.parquet` · web `web/espacio_estaciones_terrenas.geojson` | 5 | `nombre, operador, cut, confianza_existencia, confianza_coordenadas` | infraestructura espacial en territorio (coordenadas de Punta Arenas y FACh a nivel ciudad) |

## 5. Norma lumínica, sitios de cielo oscuro y mediciones ciudadanas (`norma_*.py`, `turismo_*.py`)

| dataset | fuente + URL | licencia | cobertura | fecha | archivo | filas | campos clave | para qué sirve |
|---|---|---|---|---|---|---|---|---|
| Norma lumínica DS 1/2022 MMA por comuna | DS 1/2022 MMA (DO 18-10-2023) https://www.diariooficial.interior.gob.cl/publicaciones/2023/10/18/43679/01/2391423.pdf ; DS 2/2023 MinCiencia (29 comunas astronómicas) https://www.diariooficial.interior.gob.cl/publicaciones/2023/06/27/43586/01/2334253.pdf ; Res. Ex. 455/2024 y 454/2024 MMA | normas públicas | 346 comunas | vigente dic-2026 | `norma/norma_luminica_comunas.parquet` · web `web/norma_luminica_comunas.geojson` | 346 | `cut, zona_norma (area_astronomica / area_proteccion_biodiversidad_parcial / resto_pais), subzona (cercana_<100km / lejana_>=100km), zona_ds43_2012, plazo_existentes, zona_cod` | qué exigencia lumínica rige en cada comuna. La norma aplica en todo Chile (art. 2); 29 comunas astronómicas con 1,70 M hab (9,2 %). Antártica (12202) sin geometría |
| Sitios de cielo oscuro | DarkSky (Gabriela Mistral 2015, Río Hurtado 2025), Fundación Starlight (listado jul-2026) https://fundacionstarlight.org/docs/files/255_255-1-listado-certificaciones-dtrs-actualizado.pdf , OPCC, observatorios turísticos | factual | 11 sitios | 2026 | `turismo/sitios_cielo_oscuro.parquet` · web `web/sitios_cielo_oscuro.geojson` | 11 | `tipo, organismo, anio_certificacion, cut, confianza_ubicacion, url_fuente` | santuarios y destinos certificados; sin polígonos oficiales (Río Hurtado = polígono comunal) |
| Globe at Night Chile | https://globeatnight.org/maps-data/ (NOIRLab/NSF) | abierto | 220 comunas | 2006-2025 (falta 2008; 2009-2010 truncados) | `norma/globeatnight_chile.parquet`, `norma/globeatnight_chile_por_comuna.csv` · web `web/globeatnight_chile.geojson` | ~4.500-5.700 | `limiting_mag, sqm_mag_arcsec2, nubosidad, fecha_local, cut` | brillo del cielo medido por ciudadanos; sesgo a Talca. Cielo natural ≈ 21,6 mag/arcsec² (OPCC) |
| Prestadores de astroturismo | Buscador SERNATUR https://serviciosturisticos.sernatur.cl/ (consulta 05-12-2026, ~1,5 req/s) | público | nacional | 2026-12 | `turismo/sernatur_prestadores_astro.parquet` (189), `turismo/sernatur_astro_por_comuna.csv` (346) · web `web/sernatur_astro_comunas.geojson` | 189 | `prestadores_astro, cut` | 142 con oferta astronómica estricta, 31 centros astronómicos (17 en Coquimbo); San Pedro de Atacama 10, Vicuña 9, Paihuano 7 |
| Cifras clave astroturismo | Hoja de Ruta Astroturismo 2016-2025 https://www.subturismo.gob.cl/wp-content/uploads/2020/07/Hoja-de-Ruta-Resumen.pdf ; ficha SERNATUR https://portalserviciosturisticos.sernatur.cl/wp-content/uploads/2023/11/Turismo-Astronomico.pdf | público | nacional | 2014-2025 | `turismo/astroturismo_cifras_clave.csv` | 8 | cifra, fuente, página | 262 mil visitas en 2014, meta 750 mil en 2025 |

## 6. No descargado (URL y motivo)

| dataset | URL | motivo |
|---|---|---|
| VIIRS VNL v2 anual/mensual (radiancia nW/cm²/sr) | https://eogdata.mines.edu/nighttime_light/ | requiere cuenta EOG (OAuth). Reemplazado por el producto armonizado de Li et al. Con cuenta, reemplazar en `04_ntl_comunas.py` |
| NASA Black Marble VNP46A4 (anual) | https://ladsweb.modaps.eosdis.nasa.gov/archive/allData/5200/VNP46A4/ | requiere token Earthdata; Chile = ~10 tiles h10-11 v10-14 por año |
| World Atlas of Artificial Night Sky Brightness (Falchi 2016) | https://datapub.gfz-potsdam.de/download/10.5880.GFZ.1.4.2016.001/World_Atlas_2015.zip | 684 MB; el servidor entregaba ~55 KB/s (≈3,5 h). Descargar con `curl -C -` fuera del plazo y recortar con `/vsizip/` |
| Light Pollution Map | https://www.lightpollutionmap.info | sin descarga masiva; términos de uso |
| Alertas Rubin/LSST | ALeRCE LSST, Lasair https://lasair.lsst.ac.uk | no se halló endpoint público LSST en ALeRCE; Lasair API requiere token. Rubin Data Preview requiere cuenta RSP |
| CelesTrak `starlink` / `active` | https://celestrak.org/NORAD/elements/gp.php?GROUP=starlink | 403 (límite 1 descarga/2 h, ya consumido por otro proceso). Rehacer tras 00:10 UTC: ver `espacio_01_descargar.py` |
| Meteoritical Bulletin (post-2012) | https://www.lpi.usra.edu/meteor/ | sin exportación estructurada; miles de hallazgos en El Médano/Catalina no incluidos |
| LeyChile (texto de normas) | https://www.bcn.cl/leychile | JS + API con clave; se usaron PDFs del Diario Oficial |
| Red SQM pública en Chile | — | no existe red abierta conocida |
| Llegadas de astroturismo por región | SERNATUR | no hay serie publicada |

## 7. Cruces cielo ↔ ciudad (`06_cruces.py`)
1. **Luz alrededor de observatorios**: la luz artificial dentro de 100 km creció más que el promedio nacional (+128 %) en CTAO-Sur (+198 %), GMT/Las Campanas (+173 a +182 %), ELT (+158 %), Paranal (+152 %) y ALMA (+146 %). Alrededor de Pachón y Tololo creció +138 %, y ahí está la mayor carga absoluta: ~84 mil DN, empujada por La Serena y Coquimbo a 47-51 km. Solo La Silla quedó bajo el promedio (+110 %).
2. **Norma vs crecimiento**: las 29 comunas astronómicas mantuvieron su cuota de la luz nacional (17,9 % → 17,6 %). No hay una desaceleración visible frente al resto del país bajo el DS 43/2012. VIIRS no capta bien el azul de los LED, que es justo lo que regula la norma.
3. **Luz por habitante**: la mediana es 178 DN cada 1.000 hab. Los extremos están en minería y energía: Sierra Gorda (162 veces la mediana), San Gregorio y Primavera (antorchas de gas de ENAP en Magallanes, 36 a 51 veces), María Elena y Pica. En esas comunas la luz no viene de la ciudad sino de la industria, y es un objetivo regulatorio barato.
