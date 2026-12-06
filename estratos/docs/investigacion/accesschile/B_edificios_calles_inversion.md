# AccessChile (parte B) para NETEO: edificios, calles e inversión

v1 · 2026-12-05 · Fuente revisada (solo lectura): `~/proyectos/Infra-2026/accesschile/` de Rai: `BRIEFING.md`,
`reportes/04-edificios-publicos.md`, `05-edificios-privados.md`, `06-calles-movilidad.md`, `07-inversion-publica.md` y
`datos/public_buildings_sample.json`, `private_pois_sample.json`, `street_accessibility_sample.geojson`,
`procurement_sample.json`. Contexto NETEO: `BRIEF.md` (pivote 21:59), `investigacion/neteo/DISENO.md`,
`arquitectura_sistema.md`, `data/neteo/intervenciones.json`, `data/movilidad/CATALOGO.md`, `data/social/CATALOGO.md`.
Lo marcado **[medido]** lo comprobé yo en los archivos o contra la API hoy; lo marcado **[Rai]** lo afirma su informe y
no lo repetí.

---

## 1. Resumen

**La investigación de Rai es buena como mapa de fuentes; las cuatro muestras no sirven como datos.** Los informes están
bien hechos (fuentes clasificadas A-E, pruebas de acceso con fecha, distinguen ausencia de dato de ausencia de
accesibilidad). Las muestras son eso, muestras: 51 edificios en 16 regiones, 102 POI elegidos a propósito con y sin
etiqueta, 978 elementos en un rectángulo de 0,7 × 0,8 km de Providencia y 56 procesos de compra. Para NETEO valen las
**fuentes** que señalan, no los archivos.

Hallazgos con cifra que importan para NETEO:

| # | Hallazgo | Cifra | Origen |
|---|---|---|---|
| 1 | El único dato oficial de **estado de veredas por manzana** es el Precenso INE 2011, publicado por el GORE RM como servicio ArcGIS | 60.466 manzanas de 48 comunas de la RM: EXCELENTE 2.426, BUENO 20.958, REGULAR 22.139, MALO 6.337, NO EXISTE 8.198, nulo 408 | [Rai], conteo total re-verificado por mí (60.466) [medido] |
| 2 | La brecha de veredas es socioterritorial | % manzanas bueno+excelente: Las Condes 77 %, Providencia 65,5 %, Santiago 38 %, La Pintana 11,6 %, Lo Espejo 11 % | [Rai] (SIEDU IS_40) |
| 3 | OSM tiene detalle por elemento solo en comunas ricas | km de calle con dato de vereda: Providencia 62,5 %, Puente Alto 2,4 %, La Pintana 5 %; rebajes `kerb`: Providencia 1.777, La Pintana 0 | [Rai] |
| 4 | En la muestra de Providencia, 22 de 113 cruces tienen al menos una solera elevada (barrera) | `kerb`: lowered 149, raised 38, flush 24, rolled 3; `tactile_paving` yes 16 / no 26; semáforo sonoro yes 3 / no 19 | [medido] sobre el GeoJSON |
| 5 | **Costos unitarios oficiales chilenos** de obras peatonales (SERVIU Valparaíso, Res. Ex. 3803 de 2025, con GG, utilidades e IVA) | acera HC e=0,07: 0,7933 UF/m²; e=0,10: 0,9475 UF/m²; rehacer acera 1,0089 UF/m²; rebaje de solera 0,9171 UF/ml; dispositivo de rodado con baldosa táctil 9,0355 UF/un; baldosa táctil 2,0943 UF/m² | [Rai], [V] en su informe |
| 6 | Costos por proyecto real (BIP, costo total ÷ magnitud declarada) | rutas peatonales: 90 a 240 mil CLP/m² (Rauco 90 mil, Quillón 146 mil, Coquimbo 240 mil); 15,7 a 45,8 mil CLP/m lineal (Cañete, Casablanca); plaza inclusiva Mostazal 57 mil CLP/m²; normalización DS 50 de un edificio (IND Aysén) 225 mil CLP/m² | [medido] desde `procurement_sample.json` |
| 7 | Edificios públicos: inventario resuelto, accesibilidad casi vacía | 45.000+ puntos oficiales; en la muestra, 121 de 189 atributos son "desconocido"; SENADIS 2018: solo 9 % de 814 servicios supera el 70 % de la Ficha IDA, 81 % sin baño accesible; no hay base por edificio publicada | [Rai] y [medido] |
| 8 | El permiso y la recepción **no** verifican accesibilidad | Dictámenes Contraloría E10529N25 (2025) y D418N26 (2026) | [Rai], verificado por él con Croma |
| 9 | La inversión en accesibilidad es marginal y "embebida" | 0,4 % del monto contratado en 26 comunas (GEO-CGR); 0,24-0,48 % de las IDI del BIP la tienen como propósito, 9,8-13,5 % la mencionan | [Rai] |
| 10 | GEO-CGR de Contraloría ubica obras públicas con geometría y monto, sin clave | 11.862 obras en 26 comunas; 68,6 % punto, 30,6 % línea/multigeometría; 5,9 % `NOUBICATION` (punto falso) | [Rai] |

Lo que bajé hoy (sección 3, ~5 min de descarga): las cinco capas ArcGIS del GORE RM y del MINVU que sostienen la idea de
"la calle accesible" de NETEO, procesadas con clave CUT y traspasadas a manzanas del Censo 2024. Cifras nuevas [medido]:

- Cruzando el estado de veredas 2011 con las 66.867 manzanas del Censo 2024 de la RM: **1,10 millones de personas viven
  en manzanas con veredas MALAS (809 mil) o INEXISTENTES (289 mil)**; 2,9 millones en REGULAR. El % bueno+excelente
  que obtengo reproduce SIEDU IS_40: Santiago 38,0 %, Providencia 65,5 %, Lo Espejo 10,9 %.
- La manzana de la demo NETEO (`13101021005024`) figura con veredas **BUENO** en 2011.
- 133 proyectos BIP de veredas en ejecución en la RM: costo mediano **167 mil CLP por metro lineal de vereda** (p25-p75:
  111-319 mil). La capa comunal "Veredas y calzadas" trae valores de ~62.800-66.900 que parecen precios CLP/m² de
  pavimentar o repavimentar aceras (sin diccionario).

---

## 2. Qué sirve para NETEO y para el visor

### 2.1 Por qué la accesibilidad entra en NETEO (y no es un desvío)

NETEO intervino hasta ahora techos, fachadas, suelo y calle para carbono, calor, agua y biodiversidad. Casi todas las
intervenciones de calle del catálogo (`calle_arbol_copa_grande`, `calle_biozanja`, `calle_bandejon_miyawaki`,
`calle_pergola_sombra`, `calle_pavimento_permeable`, `calle_superilla_pacificada`, `suelo_despavimentacion`) **ocupan la
vereda**. El DS 50 (OGUC 2.2.8) exige una ruta accesible continua de 1,20 m libres en cada vereda, rebajes en cada cruce
(pendiente ≤ 12 %, largo ≤ 1,5 m, encuentro 0 cm) y podotáctil. Un generador que pone árboles y jardines de lluvia sin
esa regla **produce propuestas que la DOM o el SERVIU deberían rechazar** (Contraloría, E10529N25: el SERVIU debe exigir
rebajes en los proyectos de pavimentación). Y al revés: rehacer la vereda es la ocasión natural de plantar, abrir suelo
permeable y dejarla accesible en la misma obra, con el mismo costo de rotura y reposición. Ese es el argumento: **la
calle neteada y la calle accesible son la misma obra.**

También responde la crítica del jurado CChC (DISENO §9.1, "¿cuánto cuesta en la vida real?"): estos son los primeros
costos unitarios **chilenos y oficiales** que tendría el catálogo para obras de vereda.

### 2.2 Capa del "antes": estado de veredas y cruces

| Capa | Archivo (ya en `data/accesschile/`) | Uso en NETEO | Uso en el visor actual |
|---|---|---|---|
| Estado de veredas por manzana, 2011 | `calidad_veredas_manzana_2011.parquet`, `web/calidad_veredas_manzana_2011.geojson` | Línea base de cada manzana: `veredas_estado` ∈ {EXCELENTE, BUENO, REGULAR, MALO, NO EXISTE}. MALO y NO EXISTE marcan las manzanas donde la reconstrucción de vereda es obligatoria y no opcional | Capa coropleta de la RM (campo `veredas_puntaje` 0-4), rotulada "Precenso 2011, dato histórico" |
| Mismo dato en manzanas Censo 2024 | `calidad_veredas_censo2024.parquet` (sin geometría, une por `manzent`) | Se une directo a `escena_base_*.json` por `origen.manzent` y a la población de la manzana (`n_per`) | Cruce con `data/social/censo` (personas mayores por manzana) para priorizar |
| Cruces semaforizados UOCT | `cruces_uoct.parquet`, `web/cruces_uoct.geojson` (3.291) | Nodos fijos de la escena (no se mueven); en ellos el generador coloca el `calle_rebaje_podotactil` y, si está en vía de mayor flujo, el semáforo sonoro | Puntos sobre la capa de movilidad |
| Proyectos BIP de veredas | `bip_veredas.parquet`, `web/bip_veredas.geojson` (133, todos en ejecución) | Calibración de costos (sección 2.4): `costo_clp_por_m_lineal`, mediana 167 mil | "Dónde ya se invirtió" |
| Veredas y calzadas por comuna | `veredas_y_calzadas_comuna.parquet` (52 comunas) | Pendiente: `pav_aceras`, `repav_acer` sin diccionario; los valores (~62.800-66.900, casi iguales entre comunas) parecen precios CLP/m², no déficit. No usar hasta confirmar | No mostrar |
| Parques urbanos MINVU | `parques_minvu.parquet`, `web/parques_minvu.geojson` (1.705, todo Chile) | `RUTA_ACCES` (Sí 373, No 502, vacío 830), `BAÑO_DISC`, `JUEGOS_ACC`, además `COSTO_CONS`, `AGNO_APERT` y `ROL` SII: en entrada 1, si la zona tiene parque, su estado de accesibilidad es parte de la base; `COSTO_CONS` ÷ `SUPERFICIE` es otra fuente de costo de parque para `parque_*` | Capa de parques con estado ("sin dato" visible) |

Para la manzana de la demo (`13101021005024`, Santiago centro) hay que bajar además el **detalle OSM** del entorno
(veredas `footway=sidewalk`, cruces con `kerb`, `tactile_paving`, `traffic_signals:sound`, `width`), con el mismo método
de Rai (`api.openstreetmap.org/api/0.6/map?bbox=`, una sola llamada por escena, sin Overpass). Santiago centro tiene
cobertura OSM intermedia (Rai no lo midió; Providencia sí, y es la mejor). La extracción debería vivir en
`scripts/neteo/ingesta/extraer_manzana.py` y escribir en la escena, no en una capa nacional.

### 2.3 Restricción y objetivo del generador

Propuesta concreta para `neteo-restricciones/0.1` y el evaluador:

**Restricción dura nueva** `accesibilidad_ds50` (activa por defecto en las tres entradas; `reparar()` la impone):

```jsonc
"accesibilidad_ds50": {
  "ancho_libre_min_m": 1.20,        // OGUC 2.2.8: banda de ruta accesible continua, sin árboles, jardineras ni bancos
  "altura_libre_min_m": 2.10,       // ramas y pérgolas por encima
  "rebaje_en_cada_cruce": true,     // en cada extremo de cada cruce de la escena
  "pendiente_rebaje_max": 0.12,
  "podotactil_en_cruces": true,
  "fuente": "DS 50/2015 MINVU, OGUC art. 2.2.8"
}
```

Efecto en el generador: las ranuras de calle se dividen en **banda de servicio** (donde van alcorques, biozanjas,
jardineras, pérgolas, bancos) y **banda de circulación** (≥ 1,20 m, pavimento firme, puede ser permeable si es estable).
Si la vereda existente tiene menos de 1,20 m + banda mínima de servicio (~0,8 m para un alcorque), el árbol de vereda no
cabe y el generador debe ofrecer las salidas que ya tiene el catálogo: ensanchar sobre la calzada
(`calle_superilla_pacificada`, que cambia la restricción "no tocar calles"), árbol en bandejón o en estacionamiento, o
trepadoras. Esto es exactamente el tipo de "lo que no se puede netear se dice" (DISENO principio 3): *"en esta cuadra no
caben árboles sin quitar un carril de estacionamiento"*.

**Objetivos e indicadores nuevos** (mejora contra la base, nunca un puntaje único):

| Indicador | Cálculo | Base de datos |
|---|---|---|
| `m_ruta_accesible_continua` | metros de vereda de la escena con banda libre ≥ 1,20 m y sin solera elevada en sus cruces | OSM de la escena + la propuesta |
| `cruces_accesibles_pct` | cruces con rebaje en ambos extremos ÷ cruces de la escena | OSM `kerb` (base) |
| `ruta_accesible_sombreada_pct` | fracción de la ruta accesible con sombra a las 15:00 de enero | cruza con UTCI/sombra que NETEO ya calcula; habla directo a personas mayores, el grupo más expuesto al calor |
| `veredas_estado` antes → después | MALO o NO EXISTE → BUENO si la propuesta rehace la vereda | capa 2011 |

El de la sombra sobre la ruta accesible es el puente más fuerte entre los dos proyectos: une calor (NETEO) con movilidad
reducida y vejez (AccessChile).

### 2.4 Costos reales para el catálogo `data/neteo/intervenciones.json`

Dejé las intervenciones de accesibilidad en el mismo esquema del catálogo, en
`data/accesschile/intervenciones_accesibilidad.json`, para que el dueño de `data/neteo/` las fusione (no edito
`data/neteo/`). UF del 05-12-2026: 41.474,35 CLP (`data/neteo/costos/raw/mindicador.json`).

| id propuesto | Unidad | Costo central | Rango | Fuente |
|---|---|---|---|---|
| `calle_vereda_accesible_hc` | m² de vereda | 1,01 UF (41.843 CLP) | 0,79-1,01 UF/m² (acera e=0,07 nueva a rehacer) | SERVIU Valparaíso Res. Ex. 3803/2025 ítems 9.2-9.4; incluye 40 % GG y utilidades + IVA |
| `calle_rebaje_podotactil` | un (dispositivo de rodado con baldosa táctil) | 9,04 UF (374.700 CLP) | 9,04 UF (oficial) a ~12,4 UF (Quintero, 515 mil CLP todo incluido, 2022) | Res. Ex. 3803 ítem 9.6; licitación 1039532-38-LE22 |
| `calle_rebaje_solera` | ml | 0,92 UF (38.000 CLP) | | Res. Ex. 3803 ítem 10.9 |
| `calle_baldosa_podotactil` | m² | 2,09 UF | 0,96-2,09 UF | Res. Ex. 3803 ítem 9.7; DS27 Coquimbo |
| `calle_semaforo_sonoro` | intersección | 1,75 MM CLP neto (~42 UF) | 1,69-1,75 MM CLP | Osorno 2297-35-LE26; Puente Alto 2422-693-LE24 |
| `calle_ruta_peatonal_integral` (vereda + rebajes + mobiliario, obra completa) | m² | 146 mil CLP (3,5 UF) | 90-240 mil CLP/m² | BIP 40068261 Rauco, 40069730 Quillón, 40041269 Coquimbo (costo total ÷ m² declarados; costo postulado, no contratado) |
| (contraste) reposición de vereda RM, por metro lineal | m lineal | 167 mil CLP | p25-p75 111-319 mil | 133 BIP de la capa GORE `Veredas` [medido]; con una vereda de ~2,5 m equivale a ~67 mil CLP/m², coherente con SERVIU (42 mil) y la capa comunal (~63 mil) |
| `edificio_normalizacion_ds50` | m² construido | 225 mil CLP (5,4 UF) | un solo caso | BIP 40081583 (IND Aysén, 400 m², rampa, vanos, cubierta) |
| `edificio_bano_accesible` | obra | 19,1 MM CLP | 18,9-19,1 MM CLP | GEO-CGR 1658-317-LE25 (Temuco), 2490-55-LE18 (Providencia) |
| `edificio_plataforma_elevadora` | un | 35 MM CLP | 31,8-38,5 MM CLP | GEO-CGR 5251-22-LE24, 2889-11-LE25 |
| `edificio_ascensor_existente` | obra | 220 MM CLP | 109,6 (equipo 31,9 + obra civil 77,7) a 260 MM CLP | GEO-CGR 825-29-O117, 825-21-O117, 5756-1-LE21 + 5756-5-LP22 |

Dos usos inmediatos en NETEO:

1. **Las obras de calle del catálogo heredan la partida de vereda.** Hoy `calle_pavimento_permeable` (35-80 mil CLP/m²)
   y `calle_arbol_copa_grande` (150-450 mil CLP/árbol) son `estimado: true`. La partida "romper y rehacer vereda" de
   SERVIU (1,01 UF/m²) es el piso chileno verificable del pavimento, y el BIP de rutas peatonales (90-240 mil CLP/m²) es
   el techo de una obra integral. Sirven como cotas para validar los rangos actuales.
2. **La ficha "manzana neta" gana una línea de "quién paga"** (DISENO 9.4 punto 4): las obras de vereda accesible tienen
   un financista público conocido (SERVIU, programa de rutas peatonales; GORE vía BIP), con proyectos reales en el
   mapa (GEO-CGR). Es un tercer camino entre "se paga sola" y "fondo público genérico".

Ojo con la mezcla de conceptos (advertencia de Rai, correcta): SERVIU trae GG + utilidades + IVA; OCDS adjudicado suele
ser neto; GEO-CGR a veces con IVA; BIP es costo postulado en M$. El JSON lleva `incluye_iva` y `concepto` por costo.

### 2.5 Edificios públicos como candidatos de reforma integral (entrada 2)

La idea es buena, pero los datos solo alcanzan para **una versión honesta y acotada**:

- **Inventario:** ya está en el repo. `data/social/web/deis_establecimientos_salud.geojson` y
  `mineduc_establecimientos.geojson` son las mismas fuentes A que Rai usa (DEIS 2026-12-01, MINEDUC 2026). No hay que
  bajarlas de nuevo.
- **Accesibilidad por edificio:** no existe como dato. Lo único utilizable a escala es el Registro de Museos (12
  servicios autodeclarados, ~444 fichas con lat/lon, extracción por scraping con pausas) y el `acceso_dis` binario de
  Mindep (20.701 recintos, 2014, sin categoría "sin información"). La Ficha IDA de SENADIS por edificio no es pública.
- **Propuesta:** en vez de "edificios con déficit", el filtro de candidatos es **edificio público + techo grande +
  antiguo + sin evidencia de accesibilidad**, y la reforma integral se propone como paquete:
  `techo_solar_fv` o `techo_extensivo_sedum_nativas` + `edificio_normalizacion_ds50` + `edificio_bano_accesible` + (si
  tiene más de un piso de atención) `edificio_plataforma_elevadora`. La ficha lo dice así: "accesibilidad: sin
  evaluación pública; costo de normalizar estimado en X UF". Un liceo o un CESFAM es un buen caso de demo para la
  SEREMI/GORE (usuario de DISENO §3), no para la inmobiliaria.
- **Unión:** por coordenada con la huella del edificio (Overture/OSM de `data/base`), no por rol. Ninguna muestra trae
  rol SII; el rol aparece en la capa Propiedad Fiscal de Bienes Nacionales (9.444 polígonos con rol), en el catastro de
  parques MINVU que bajé (`ROL`) y por la herramienta `sii_mapas_property` de Croma, que nosotros no tenemos conectada.

### 2.6 Inversión pública como capa (contexto y "quién paga")

Valor para NETEO: **GEO-CGR** pone en el mapa las obras públicas contratadas en la zona (punto o línea sobre las calles
intervenidas), con monto y avance. En la entrada 1 responde "¿hay una obra de veredas ya contratada en esta cuadra?",
lo que cambia la propuesta (no rehacer lo que el SERVIU acaba de hacer) y da costos locales. Integración: script
`scripts/neteo/ingesta/geocgr_comuna.py` que baje `GET /opencgrapp/geocgr/api/comunas/{CUT}/newobras` solo para la
comuna de la escena (7-110 s por comuna según Rai), descarte `NOUBICATION`, y escriba
`data/accesschile/geocgr_<cut>.parquet` con `id_mercado_publico`, `codigo_bip`, `nombre`, `monto_contratado`,
`monto_vigente`, `avance_fis`, `geom`. No lo bajé hoy para Santiago (13101) por el plazo; es la descarga siguiente más
valiosa.

### 2.7 Resumen de integración (archivos, campos, módulo)

1. **Datos** (hecho): `data/accesschile/` con 5 capas en GeoParquet + GeoJSON web, `manifest.json`, `CATALOGO.md`.
2. **Catálogo** (hecho como propuesta): `data/accesschile/intervenciones_accesibilidad.json`, mismo esquema que
   `intervenciones.json`, para fusionar.
3. **Escena** (por hacer): `extraer_manzana.py` agrega a `neteo-escena/0.1` un bloque
   `"accesibilidad": {"veredas_estado_2011": "...", "cruces": [{id, geom, kerb_a, kerb_b, tactile, sonoro}], "veredas": [{id, geom, ancho_m, fuente}]}`
   desde `calidad_veredas_censo2024.parquet` (por `manzent`) y OSM del bbox.
4. **Módulo** (por hacer): `visor/src/sim/neteo/accesibilidad.ts` con `reparar()` de la banda libre de 1,20 m y los 4
   indicadores de 2.3; en el panel, un candado "Accesibilidad DS 50" encendido por defecto.
5. **Visor**: capa "Veredas 2011" (coropleta) y "Cruces UOCT" desde `manifest.json`.

---

## 3. Qué datos conviene extraer completos y cómo

| Dato | Cómo | Costo | Tiempo | Estado |
|---|---|---|---|---|
| Estado de veredas por manzana RM (GORE `Hosted/BAS_calidad_veredas`) | ArcGIS REST, paginado de a 2.000, `f=geojson`, `outSR=4326`; 6 páginas en paralelo | gratis, sin clave | ~5 min (el servidor tarda ~50 s por página) | **Bajado** |
| Cruces semaforizados UOCT (GORE) | ídem, 3.291 puntos | gratis | < 1 min | **Bajado** |
| Proyectos BIP de veredas (GORE `Hosted/Veredas`) | ídem, 133 puntos | gratis | segundos | **Bajado** |
| Veredas y calzadas por comuna (GORE) | ídem, 52 polígonos | gratis | segundos | **Bajado** (semántica por confirmar) |
| Parques urbanos MINVU (`geoide.minvu.cl … Catastro_de_parques_urbanos/FeatureServer/1`) | ídem, 1.705 | gratis | segundos | **Bajado** |
| Red peatonal OSM detallada (vereda, cruce, `kerb`, `tactile_paving`, `width`) | Para la escena: `api.openstreetmap.org/api/0.6/map?bbox=` (una llamada, < 0,25 grados²). Para la RM: PBF Geofabrik de Chile (353 MB) + pyosmium, ~5 min (scripts de Rai en `research/scratch/06/` de su máquina) | gratis, ODbL | 1 s por escena; ~10 min RM | Pendiente, por escena |
| GEO-CGR obras públicas de la comuna de la escena | `contraloria.cl/opencgrapp/geocgr/api/comunas/{CUT}/newobras` | gratis, API no documentada | 7-110 s por comuna; RM (52 comunas) ~30-60 min | **Siguiente**: Santiago 13101 y Providencia 13123 |
| Licitaciones con costos de obras verdes y de vereda | API OCDS sin clave (`api.mercadopublico.cl/APISOCDS/OCDS/award/{id}`); descarga mensual `transparenciachc.blob.core.windows.net/lic-da/AAAA-MM.zip` (12-24 MB/mes) | gratis | 1 h para 12 meses filtrando por texto | Otro agente ya está en esto: `data/neteo/costos/raw/mercadopublico/` tiene 41 respuestas y `licitaciones_neteo.json` está vacío. Coordinar para no duplicar; sumarle las palabras clave de accesibilidad (rebaje, podotáctil, ruta accesible, DS 50) |
| Res. Ex. 3803/2025 SERVIU Valparaíso (precios unitarios completos con coeficientes por provincia) | PDF (URL en el informe 07 de Rai) | gratis | 15 min de extracción manual | Pendiente; da todos los ítems de pavimento, no solo los de accesibilidad |
| BIP 2019-2026 completo | CSV anual (381 MB combinado) con lector robusto; datastore CKAN truncado | gratis | 1-2 h por los problemas de formato | No vale la pena para NETEO |
| Registro de Museos (accesibilidad declarada) | scraping de ~444 fichas con pausas | gratis | ~30 min | Bajo valor para NETEO |
| Ficha IDA de SENADIS por edificio | Solicitud por Ley de Transparencia | gratis | 20 días hábiles | Fuera del plazo de la hackathon |

---

## 4. Lo que no sirve o está débil

**Las cuatro muestras, como datos:**

| Archivo | Problema | Detalle [medido] |
|---|---|---|
| `public_buildings_sample.json` | Muestra de 51 edificios dispersos en todo Chile; no cubre ninguna zona de NETEO | Solo 4 en Santiago comuna. **Región en 4 formatos distintos** ("Metropolitana de Santiago", "RM", "METROPOLITANA", "REGION ATACAMA", "ANTOF"…); comuna en mayúsculas y minúsculas mezcladas, 7 sin comuna; **sin CUT** a nivel de registro (solo en `raw` de 7); 3 registros SENADIS sin coordenadas; ninguno con rol SII. Atributos: 121 de 189 "desconocido". El esquema por atributo (`estado`, `evidencia`, `fuente`, `confianza`) sí es reutilizable |
| `private_pois_sample.json` | Sesgada a propósito (1 con y 1 sin etiqueta por comuna y categoría); sirve para la UI, no para contar | 102 POI de 6 comunas; sin CUT, solo nombre de comuna. Los conteos nacionales (`cobertura_nacional_resumen`: 2 % de 32.670 POI con `wheelchair`) son lo valioso. Comercio privado no es objeto de NETEO |
| `street_accessibility_sample.geojson` | Buena calidad, pero 0,7 × 0,8 km de Providencia | **`manzent` guardado como float** con error de redondeo (`13123011000999.998`); y es código del **Precenso 2011**, que no coincide con el `manzent` del Censo 2024 (los códigos 2011 terminan en 000; los de 2024 numeran la manzana): hay que unir por geometría, como hice en `calidad_veredas_censo2024.parquet`. Paraderos Red: 16 de 16 con `wheelchair_boarding` nulo. `width` en 2 de 158 veredas: **no hay anchos**, justo el dato que NETEO necesita para la banda de 1,20 m |
| `procurement_sample.json` | 56 procesos curados a mano en 16 regiones | `cut_comuna` en 36 de 56, y **4 sin el cero inicial** (`5102`, `6110`, `7305`, `8203`, todos del BIP): romperían un join por CUT de 5 dígitos. `codigo_bip` en dos formatos (`40041269-0` y `40041269`, el mismo proyecto aparece con ambos). Monedas mezcladas: CLP, M$, CLF, UTM y "no documentada". Coordenadas en 27 de 56 (las 3 `NOUBICATION` bien anuladas) |

**Datos débiles de las fuentes:**

- **Veredas 2011 tiene 15 años** y solo la RM (48 comunas) como capa; el resto del país solo como % comunal (SIEDU).
  Se muestra rotulada como histórica; nunca como estado actual.
- **No hay anchos de vereda** en ninguna fuente abierta (OSM `width` < 2,5 % en todas las comunas). Para NETEO hay que
  **medirlos desde la geometría**: distancia entre la línea de edificación (huella de `data/base`) y la solera (borde de
  calzada de OSM), o desde ortofoto. Es la pieza que falta para la restricción de 1,20 m.
- **OSM confunde actividad de mapeo con accesibilidad** (Pedro Aguirre Cerda 46,9 % por un solo mapeador). Fuera de
  Providencia, Las Condes y Santiago, "sin dato" domina.
- **Semáforos sonoros:** no hay registro oficial; la capa UOCT no lo dice. Queda `semaforo_sonoro = null`.
- **Inversión:** los totales son clasificaciones por texto (clase D), con IVA y moneda heterogéneos. Para NETEO solo
  sirven los **costos unitarios** y la **ubicación de obras** (GEO-CGR), no los totales.
- **Edificios privados (informe 05):** casi nada aplica a NETEO. La excepción útil es la nota normativa: el permiso y
  la recepción no certifican accesibilidad, así que NETEO no puede suponer que un edificio con recepción final es
  accesible.
- **Google Places** `accessibilityOptions` no se puede almacenar ni usar en análisis espacial (términos de uso):
  descartado.
