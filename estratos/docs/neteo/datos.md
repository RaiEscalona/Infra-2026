# Datos para NETEO: qué tenemos, qué sirve y qué falta

Auditoría del 05-12-2026 sobre `data/*/CATALOGO.md`, `data/sim/*` y lo extraído para NETEO en `data/neteo/`.
NETEO necesita describir una zona (lo que hay), medir su huella (calor, carbono, agua, aire, biodiversidad) y saber qué se puede hacer (normativa, costos, clima).
La calidad se califica así: **A** = medida y fina, **B** = medida pero gruesa o con vacíos, **C** = estimada o modelada, **D** = indicativa o incompleta.

## 1. Lo que ya teníamos

| Dato | Archivo | Granularidad | Cobertura | Calidad | Uso en NETEO | Ojo |
|---|---|---|---|---|---|---|
| Huellas de edificios | `data/base/edificios_santiago.parquet` (1,29 M) | Edificio (polígono) | Gran Santiago | A en huella, **C en altura** | Volumen existente, techos, sombra, carbono incorporado | Altura medida solo en el 0,2 % (Overture) y por pisos OSM en el 1,6 %; el 98 % sale de GHSL 2018 a 90 m (73,6 %), de GHSL más deptos del Censo (23 %) o un valor por defecto. `roof_shape` está en el 0,2 %. Sin material ni año |
| Altura de GHSL | `data/base/raw/ghsl` | 90 m | Chile | C | Respaldo de la altura | Es la altura media de la celda, no del edificio |
| Calles | `data/base/vialidad_santiago.parquet` (262 k) | Tramo | Gran Santiago | A en geometría, B en atributos | Restricción de no cambiar calles, ancho disponible para arbolado y pavimentos | Sin ancho ni perfil. `surface` en el 77 % (casi todo `paved`), así que no distingue asfalto de hormigón |
| Censo 2024 por manzana | `data/base/manzanas_censo2024.parquet`, `data/social/censo/` | Manzana | Chile (RM: 66.873 manzanas y 7,06 M de personas) | A | Población expuesta, mayores de 60 y niños, viviendas, hacinamiento, beneficiarios | Las manzanas grandes de la periferia diluyen la densidad |
| NDVI de Sentinel-2 | `data/ambiente/sat_ndvi_s2_2026-11.tif` | 10 m | bbox −70,85/−33,65/−70,45/−33,30 | A | Verde actual y línea base del delta de verde | Es una sola fecha (noviembre de 2026): falta la estacionalidad |
| LST de Landsat | `data/ambiente/sat_lst_landsat_verano2026.tif` | 30 m (térmica nativa 100 m) | Misma bbox | B | Isla de calor y línea base del delta de temperatura | Es temperatura de superficie, no del aire. Mediana del verano 2025-26 a la hora del paso (~10:30) |
| Cambio NDBI 2017→2025 | `data/ambiente/` | 30 m | Misma bbox | B | Urbanización reciente | El catálogo dice que el PMTiles está pendiente |
| Indicadores satelitales y cruces por comuna | `sat_por_comuna`, `cruces_por_comuna` | Comuna | 32 a 43 comunas | B | Priorizar comunas: calor × verde × pobreza | Solo sirve como contexto, porque es demasiado grueso para diseñar |
| ESA WorldCover 2021 | `data/sim/fuego-aire/raw/worldcover_stgo.tif` | 10 m | −70,9/−33,7/−70,35/−33,25 | B | Cobertura del suelo (construido, árbol, pasto, desnudo) | Es de 2021 y no separa techo de calle |
| Áreas verdes OSM | `data/ambiente/areas_verdes_osm.parquet` (20.799) | Polígono | Gran Santiago | B | Verde existente y déficit | Mezcla público y privado (hay un campo `publico`) |
| Áreas verdes IPT | `data/urbano/areas_verdes_ipt.parquet` | Polígono | Chile | B | Verde normado (donde se debe hacer parque) | Es verde de plan, no verde real |
| Árboles OSM | `data/ambiente/arbolado_osm.parquet` (77.628) | Punto | 42 comunas | **D** | Especie, cuando la hay | Muy incompleto: especie en el 9,6 %, cero árboles en Cerro Navia. Lo reemplaza la copa de Meta (ver §2) |
| Normativa PRC/PRMS | `data/urbano/zonificacion_rm_altura.parquet` (21.262 zonas) | Zona del plan regulador | RM | A en usos, **D en números** | Qué se puede construir, usos permitidos y prohibidos | Usos en el 98 % de las zonas, pero altura máxima en el 2 % (427), constructibilidad en el 3 % y densidad en el 5 %; además vienen de OCUC/ECO, de 2010, por traslape. Hay `normativa_ams_densidad_altura` (633) |
| Patrimonio: ZCH, ICH y monumentos CMN | `data/urbano/ipt_patrimonio_*`, `cmn_monumentos_*` | Polígono y punto | RM y Chile | A | Restricción dura: solo fachada o techo, no demoler | — |
| Riesgos PRMS (inundación, napas, remoción) | `data/ambiente/riesgos_prms_*`, `data/urbano/prms_riesgo*` | Polígono | RM | A | Dónde infiltrar o no (napas), dónde no construir | Infiltrar donde las napas son someras es mala idea |
| SINCA MP2,5 | `sinca_estaciones` (10), `sinca_mp25_diario` | Estación, diario | 10 estaciones de la RM | B | Línea base de aire; captura de MP por arbolado | Solo 10 puntos: hay que interpolar, porque no hay resolución de barrio |
| Viento y capa límite ERA5 | `data/sim/fuego-aire/raw/era5_stgo_2024.json` | Horario, un punto (−33,5; −70,75) | Santiago, 2024 | C | Ventilación de cañones urbanos, dispersión | Un solo punto a 25 km: es contexto, no microclima |
| Temperatura diaria por comuna | `clima_tmax_diaria_verano` | Comuna, diario | Verano 2025-26 | C | Días de calor por comuna | Reanálisis, no estación |
| Suelos CIREN | `data/territorio/suelos_capacidad_uso_ciren.parquet` | Polígono 1:20k-50k | Chile agrícola | B | Suelo agrícola de clases I-III perdido; capacidad de infiltración | Casi no cubre el suelo urbano consolidado |
| SoilGrids | `data/territorio/soilgrids_*.tif` | 1 km | Chile | C | Textura (arcilla/arena) para la infiltración de jardines de lluvia; carbono del suelo | Muy grueso |
| Agua DGA | `derechos_agua`, `dga_escasez_hidrica`, `dga_restriccion_prohibicion`, `agua_por_comuna` | Punto y polígono | Chile | B | Contexto de escasez: justifica especies de secano y reúso de agua lluvia | No dice nada del consumo urbano por m² |
| Subsuelo (pozos, SHAC) | `data/sim/subsuelo/web/agua_*` | Punto y polígono | RM | B | Profundidad de napa para infiltrar | — |
| Materia y carbono incorporado | `data/sim/materia/web/{mi.json,grilla.geojson,resumen.json}` | Tipología RASMI y celda de 500 m | Gran Santiago | C | kg de material por m² construido (hormigón, ladrillo, acero) → carbono incorporado de demoler o construir | Intensidades RASMI de la región LAM con pocos datos (n = 1 a 3 por tipo); la altura de piso es supuesta (3 m) |
| Fuentes de áridos y cemento | `data/sim/materia/web/fuentes*.geojson` | Punto y polígono | RM | B | Distancia de transporte de materiales | — |
| Siniestros | `data/movilidad/siniestros.parquet` (RM 123 k en 2024-25) | Punto | Chile | A | Calles a calmar o rediseñar (arbolado y veredas) | — |
| Movilidad (Bip, metro, EOD 2012, ciclovías) | `data/movilidad/*`, `data/sim/barrio/web/*` | Paradero, zona EOD | RM | B (EOD es de 2012) | Flujo peatonal (dónde da más valor la sombra), accesibilidad | EOD desactualizada |
| Servicios (colegios, salud, POI Overture) | `data/social/servicios/` | Punto | Chile y RM | A | Población sensible (colegios, CESFAM) cerca de las islas de calor | — |
| Pobreza CASEN SAE, delitos, SINIM | `data/social/indicadores/` | Comuna | Chile | B | Priorizar y focalizar en la equidad | Solo a nivel de comuna |
| Campamentos, condominios sociales, vivienda social | `data/urbano/*` | Polígono y punto | Chile | A | Zonas de intervención social prioritaria | — |
| Permisos de edificación | `data/urbano/permisos_*`, `mercado/ine_permisos_comuna` | Punto (2010-18) y comuna | RM y Chile | B | Dinámica inmobiliaria: qué se va a construir de todos modos | Los puntos llegan solo hasta 2018 |
| Avalúos SII | `data/urbano/mercado/sii_avaluos_comuna` | Comuna | Chile | B | Valor del suelo (plusvalía del verde) | Solo a nivel de comuna |
| Microclima/simulación de barrio | `data/sim/barrio/web/*` | Red y esquinas | Pilotos de barrio | C | Calles y esquinas para la animación | — |
| Luz nocturna | `data/cielo/*` | 500 m | Chile | B | Contaminación lumínica (un efecto de netear la iluminación) | — |
| Escenas NETEO de otros agentes | `data/neteo/escena_*.json`, `coeficientes.json`, `especies.json`, `icu_calibracion.json` | Manzana | Santiago | — | Las genera otro agente y las consumen el generador y la UI | No se tocaron |

## 2. Lo nuevo extraído para NETEO (`data/neteo/`)

Ver `data/neteo/CATALOGO.md` para fuentes y licencias completas.

| Dato nuevo | Archivo | Granularidad | Calidad | Uso en NETEO | Cifras y advertencias |
|---|---|---|---|---|---|
| **Escenas de demo por modo** | `data/neteo/escenas/{m1-cerro-navia,m2-ifc,m3-eriazo,stgo-centro}/` (+ `m3-eriazo-pudahuel`) | Edificio, manzana, tramo de vereda | Mixta, con fuente y confianza (medido / modelado / estimado) por número | Entrada del motor y del visor; `resultado.json` precalculado (`node scripts/neteo/escenas/precalcular.mjs <id>`, 1 a 8 s) | m1: 6 manzanas con 465 personas, 104 de 60+, 35 con dificultad para moverse y 63 con discapacidad; LST 40,2 °C; NDVI 0,10; copa 10 %; X = 2.352,5 UF (2.332 m² de vereda estimada × 1,0089) |
| **Altura de copa Meta/WRI** | `data/neteo/arbolado/raw/chm_<zona>.tif` | 1 m | B: modelo de IA sobre imágenes de ~2018-2020; los árboles existentes los detecta por máximos locales | Árboles existentes con altura, sombra base, CO₂ de copa | Solo están recortadas las 3 zonas piloto: el tile completo (332 MB) no bajó porque la red estaba saturada. Cerro Navia: 8 % de copa y 168 copas detectadas en 26 ha. El script de Santiago completo ya existe (`arbolado_chm.py`) y se corre cuando haya red |
| Cobertura arbórea 10 m (sin altura) | `data/neteo/arbolado/copa_ndvi_*` | 10 m, manzana, comuna | B | Déficit de copa por manzana en toda la ciudad | Cerro Navia 10,7 %, Santiago 11,7 % y Renca 12,1 %, frente a Providencia 43 % y Vitacura 55 % |
| Catastros municipales de árboles | — | — | **vacío** | Especie real | La API de datos.gob.cl devolvió 0 resultados para "arbolado" o falló; no se encontró un catastro abierto descargable |
| Techos | `data/neteo/techos/techos_santiago.parquet` | Edificio | B en área, **C en aptitud** (sin pendiente ni material) | Superficie de techo, orientación del eje, aptitud PV y techo verde | 199 km² de techo; potencial bruto de 21 GWp (técnico, sin sombras ni estructura: no es un potencial realista). `roof_shape` solo en el 0,2 % |
| Albedo Sentinel-2 | `data/neteo/superficie/albedo_s2_verano.tif` | 20 m | B | Techos y pavimentos fríos | Media de la ciudad 0,18 (de 0,148 en Vitacura a 0,204 en Lo Espejo). Las comunas pobres son más claras, no más oscuras |
| Impermeable | `data/neteo/superficie/impermeable_*` | 10 m / 100 m | C | Escorrentía y desellado | Urbano 61 %. A 10 m la clase "construido" incluye patios, así que Cerro Navia sale con 99,6 %, una sobreestimación |
| Solar (PVGIS TMY) | `data/neteo/solar/` | Horario, un punto | B | PV y sombra | GHI 2083 kWh/m²/año; 1587 kWh/kWp en techo plano y 1763 al norte con 20° |
| Factores de emisión y consumos | `data/neteo/emisiones/factores.json` | Nacional | B (IPCC transcrito sin verificar) | CO₂e operacional | SEN 2024: 0,2017 tCO₂e/MWh (era 0,4187 en 2018); 8083 kWh por vivienda al año; agua 150 L/hab/día (SISS 2007-08, antiguo) |
| Clima Quinta Normal | `data/neteo/clima/normales.json` | Mensual | A en lluvia y temperatura, C en ET0 (Hargreaves) | Riego | 286 mm/año (1991-2020); ET0 de 1440 mm/año |
| Costos | `data/neteo/costos/` | Partida | B (MINVU, MinEnergía), C (referencias de EE.UU.) | CAPEX | UF 41.474 CLP; árbol plantado unos 200.000 CLP (un solo caso); PV residencial de 1.429 a 1.544 USD/kWp |
| Humedales urbanos | `data/neteo/humedales/` | Polígono | B (copia de UdeC del MMA, hasta sep-2025) | Restricción dura y conexión azul | 126 en Chile, 12 en la RM |
| POI turísticos | `data/neteo/turismo/` | Punto, comuna | C (proxy) | Atractivo | 5.201 puntos en la RM; pageviews solo para 69 |
| Gemelos piloto | `data/neteo/pilotos/*.geojson` | Vector + grilla de 10 m | Mixta | Generador | Santiago centro, Cerro Navia y eriazo de Pudahuel; la grilla trae NDVI, LST, WorldCover, albedo, impermeable y copa |
| Eriazos candidatos | `data/neteo/pilotos/raw/eriazos_candidatos.parquet` | Polígono | C (detección automática) | Modo 3 | 15 sitios de 9 a 48 ha. Solo Colina (id 61, zona AC) permite vivienda. Pudahuel (48 ha) es AVUP/L/M, que prohíben vivienda |
| Estado de veredas 2011 | `data/accesschile/calidad_veredas_censo2024.parquet` (de otro agente), integrado en `linea_base.veredas_estado_2011` | Manzana | B (medido en 2011) | Línea base de accesibilidad | m1: 4 manzanas BUENO, 1 REGULAR y 1 MALO |


## 3. Vacíos que siguen abiertos

- **Altura de edificios**: el 98 % es estimada. No hay LiDAR abierto de Santiago; la mejora posible es el Censo de pisos o una fotogrametría propia.
- **Altura máxima normativa**: solo el 2 % de las zonas PRC la trae (la zona H1 de Cerro Navia no la tiene). Está en las ordenanzas en PDF.
- **Ancho de vereda**: sin dato OSM en las escenas, así que se usa un supuesto por clase de calle igual al del motor. X depende de eso: se puede medir en una ortofoto.
- **Copa de Meta para todo Santiago**: falta bajar el tile completo (332 MB). La red de la sesión no alcanzó; se corre con `scripts/neteo/arbolado_bajar_chm.py` y luego `arbolado_chm.py`.
- **Catastros municipales de arbolado** con especie: no se encontraron abiertos.
- **Curvas IDF de Santiago**: sin tabla. La fuente candidata es Pizarro et al. 2013 (UNESCO PHI-LAC).
- **Consumo de energía en kWh/m² de la zona térmica 3 y de agua por m²**: no se encontraron (está en el informe CDT de 16 MB).
- **Material de techos**: no existe en datos abiertos; hay que inferirlo del albedo.
- **Predios (catastro SII)**: el predio de m2 es aproximado.
- **Censo 65+ por manzana**: no se publica; se usa 60+.
- **Mercado Público**: solo 3 casos con costo unitario. Faltan las búsquedas de accesibilidad (rampa, baldosa táctil, ruta accesible, DS 50): quedaron pendientes, porque la API de demostración cortó por exceso de peticiones.
- **Microclima**: el viento es de un solo punto ERA5 y SINCA tiene 10 estaciones. No hay temperatura del aire a escala de calle.

