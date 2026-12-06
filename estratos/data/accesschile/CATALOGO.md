# data/accesschile · Catálogo

Accesibilidad peatonal y costos de obras de accesibilidad para NETEO (la calle neteada y la calle accesible son la misma
obra). Origen de las fuentes: investigación AccessChile de Rai (`~/proyectos/Infra-2026/accesschile/`, informes 04-07);
análisis en `investigacion/accesschile/B_edificios_calles_inversion.md`. Descarga del 2026-12-05.

Scripts (viven aquí porque este agente solo podía escribir en `data/accesschile/`; mover a `scripts/accesschile/` si se
quiere seguir la convención):
- `scripts/01_descargar_arcgis.py` → `raw/*.geojson` (ArcGIS REST paginado, 6 páginas en paralelo; ~5 min, casi todo la capa de veredas).
- `scripts/02_procesar.py` → GeoParquet (geometría WKB, EPSG:4326) + `web/*.geojson` (DuckDB spatial).

`uv run --with requests python data/accesschile/scripts/01_descargar_arcgis.py && uv run --with duckdb python data/accesschile/scripts/02_procesar.py`

| Dataset | Fuente + URL | Licencia | Cobertura | Fecha | Formato / archivo | Filas | Campos clave | Para qué sirve en el track |
|---|---|---|---|---|---|---|---|---|
| Estado de veredas por manzana | INE Precenso 2011 (= SIEDU IS_40) publicado por el GORE RM: https://geo.gobiernosantiago.cl/server/rest/services/Hosted/BAS_calidad_veredas/FeatureServer/0 | servicio público, licencia no declarada | RM, 48 comunas urbanas | dato 2011, descargado 2026-12-05 | `calidad_veredas_manzana_2011.parquet`, `web/calidad_veredas_manzana_2011.geojson` | 60.466 | `cut`, `manzent_2011`, `veredas_estado` (EXCELENTE, BUENO, REGULAR, MALO, NO EXISTE, SIN DATO), `veredas_puntaje` 0-4, `viviendas_2011` | "Antes" de la calle en NETEO; manzanas donde rehacer la vereda es obligatorio. Dato histórico: rotular siempre "2011" |
| Estado de veredas en manzanas Censo 2024 | Derivado: punto interior de cada manzana Censo 2024 (`data/social/censo/censo2024_manzanas_rm.parquet`) dentro del polígono 2011 | derivado | RM | 2026-12-05 | `calidad_veredas_censo2024.parquet` (sin geometría) | 66.867 (4.737 fuera de la cobertura 2011) | `manzent` (Censo 2024), `cut`, `n_per`, `manzent_2011`, `veredas_estado`, `veredas_puntaje` | Une directo con `escena_base_*.json` (`origen.manzent`) y con el Censo. Los `manzent` 2011 y 2024 **no coinciden** como código: por eso la unión es espacial |
| Cruces semaforizados UOCT | GORE RM: https://geo.gobiernosantiago.cl/server/rest/services/Hosted/MOV_cruces_semaforizados_uoct/FeatureServer/0 | ídem | RM | vigente 2026 | `cruces_uoct.parquet`, `web/cruces_uoct.geojson` | 3.291 | `cut`, `codigo_uoct` (J00xxxx), `acceso_1`, `acceso_2`, `mantenedor`, `tipo_conex`, `semaforo_sonoro` (siempre null: no hay registro) | Nodos fijos de la escena donde van rebajes y semáforo sonoro |
| Proyectos BIP de veredas | GORE RM: https://geo.gobiernosantiago.cl/server/rest/services/Hosted/Veredas/FeatureServer/0 | ídem | RM | BIP, varios años | `bip_veredas.parquet`, `web/bip_veredas.geojson` | 133 | `codigo_bip`, `nombre`, `comuna`, `etapa`, `costo_total` (CLP), `magnitud` (km de vereda), `costo_clp_por_m_lineal` (mediana 167 mil; p25-p75 111-319 mil). Todos en etapa EJECUCION. Hay magnitudes dudosas (Alhué: 79 km por 170 MM) | Costos locales de vereda; "dónde ya se invirtió" |
| Veredas y calzadas por comuna | GORE RM: https://geo.gobiernosantiago.cl/server/rest/services/Hosted/Veredas_y_calzadas/FeatureServer/0 | ídem | RM, 52 comunas | sin fecha | `veredas_y_calzadas_comuna.parquet`, `web/veredas_y_calzadas_comuna.geojson` | 52 | `cut`, `pav_aceras`, `pav_calle`, `repav_acer`, `repav_call` | **Semántica no documentada.** Los valores (~62.800 a 66.900 casi iguales entre comunas) parecen precios unitarios CLP/m² de pavimentar y repavimentar aceras y calzadas, no déficit. No usar en cifras hasta confirmar |
| Parques urbanos MINVU con accesibilidad | MINVU IDE: https://geoide.minvu.cl/server/rest/services/Catastros/Catastro_de_parques_urbanos/FeatureServer/1 | servicio público MINVU | Chile | catastro MINVU | `parques_minvu.parquet`, `web/parques_minvu.geojson` | 1.705 | `CUT`, `ROL` (rol SII), `COSTO_CONS`, `AGNO_APERT`, `RUTA_ACCES` (Sí 373, No 502, vacío 830), `BAÑO_DISC`, `JUEGOS_ACC` | Estado de accesibilidad de parques en la zona; base de `parque_*` |
| Intervenciones de accesibilidad con costo | SERVIU Valparaíso Res. Ex. 3803/2025, licitaciones, GEO-CGR y BIP citados por Rai (informe 07 §6.2) | — | Chile | 2017-2026 | `intervenciones_accesibilidad.json` | 10 | esquema de `data/neteo/intervenciones.json` + `restriccion_ds50` | Propuesta para fusionar en el catálogo NETEO |

Advertencias:
- "Sin dato" no es "inaccesible". `semaforo_sonoro` y gran parte de los parques vienen vacíos.
- La capa de parques trae `ROL`: es la única de este set unible por rol SII.
- Los costos traen `concepto` e `incluye_iva`; no sumar conceptos distintos.
- No se descargó la capa MINVU `Planes_Programas/Llamado_2025` (trae nombres y RUT de personas).
