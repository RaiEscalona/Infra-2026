# Croma en Infra Futuro: qué usamos, cuánto cuesta y qué funcionó

Guía del sponsor: https://usecroma.com/es/blog/croma-en-hack-infra-futuro · Docs: https://docs.usecroma.com (índice para agentes: `/llms.txt`;
guías por fuente en `/guides/chile/<fuente>.md`).

## Lo básico
- Base `https://api.croma.run`, todo `POST` con JSON y cabeceras `Authorization: Bearer $CROMA_API_KEY` y `Content-Type: application/json`.
  La key vive solo en `~/proyectos/infra-futuro/.env`; el cliente `scripts/sim/normativa/croma.py` la lee de ahí y nunca la escribe.
- Toda respuesta trae el contenido en `data`. Las búsquedas paginan con `page`/`per_page` (máx. 50) y devuelven `total`, `total_pages`.
  En PJUD `total` se corta en 1000 (`total_is_exact: false`).
- `found: false` llega con HTTP 200 (no es error) cuando una ficha no existe.
- MCP: `https://api.croma.run/mcp` expone cada endpoint como herramienta.

## Costos medidos (plan Hobby, 20.000 créditos para toda la hackathon)
| Tipo | Créditos | Ejemplos | Latencia medida |
|---|---|---|---|
| Dataset (copia que Croma mantiene) | **1** por llamada | Ley Chile, Contraloría, Poder Judicial, SII oficios, CMF, DT | 0,5–1,5 s |
| Live lookup (consulta la fuente en vivo) | **10** | `/global/extract/*`, SII Mapas por rol, Research | extract 3,8–14,8 s |
| Respuesta en caché (`x-cache: HIT`) o fallida | 0 | | |

Confirmado con la cabecera `x-ratelimit-remaining` (baja 1 por búsqueda de dataset y 10 por extract). Ojo: el saldo es **por organización**,
así que lo comparten todos los módulos; `croma.py` atribuye gasto sumando el costo de sus propias llamadas en `raw/_creditos.jsonl`
y corta en `TOPE_CREDITOS` (4000).

**Gasto del módulo normativa: 206 créditos** (corpus 71: 4 extract + ~30 consultas Ley Chile; precedentes 135: 61 búsquedas Contraloría +
77 búsquedas PJUD). Todo quedó cacheado en `data/sim/normativa/raw/<endpoint>/<sha1 del body>.json`: volver a correr los scripts cuesta 0.

## Endpoints que usamos y ejemplos que funcionaron

### Ley Chile (`/cl/leychile/{norms-search,norm,articles-search}/v1`, 1 crédito)
```json
POST /cl/leychile/norms-search/v1   {"type":"ley","number":"21450","per_page":5}
→ results[0]: norm_id "1176603", "Ley 21450", "APRUEBA LEY SOBRE INTEGRACIÓN SOCIAL EN LA PLANIFICACIÓN URBANA…", article_count 42
POST /cl/leychile/norm/v1           {"norm_id":"1197027","limit":500}
→ DS 1 MMA (norma lumínica), articles[] con part_id, name, text: todo el texto en 1 crédito
POST /cl/leychile/articles-search/v1 {"query":"rasante","per_page":10}
→ 32 artículos, sobre todo decretos que modifican la OGUC
```
**Hallazgo importante:** el dataset de Ley Chile de Croma **no trae normas anteriores a ~2000** (`norms-search` con `to_date: 1999-12-31`
da 0; `norm/v1` con `13560`, `DFL 458`, `Ley 19300` devuelve `found: false`). Quedan fuera la LGUC (DFL 458/1975), la OGUC (DS 47/1992),
la Ley 17.288 de Monumentos y la Ley 19.300. Solución que funcionó: **Extract sobre el XML oficial de BCN**:
```json
POST /global/extract/markdown/v1 {"url":"https://www.leychile.cl/Consulta/obtxml?opt=7&idNorma=13560","include_metadata":true}
→ markdown de 334 KB con el texto consolidado vigente de la LGUC (10 créditos). OGUC idNorma 8201 (1,7 MB), Ley 17.288 → 28892, Ley 19.300 → 30667.
```
Limitación: las tablas que BCN publica como imagen (p. ej. la tabla de ángulos de rasante de la OGUC art. 2.6.3) llegan como base64 de un
JPEG, no como texto; por eso el visor no muestra un ángulo de rasante como cifra.

### Contraloría (`/cl/contraloria-cl/{dictamenes-search,dictamen}/v1`, 1 crédito)
```json
POST /cl/contraloria-cl/dictamenes-search/v1 {"query":"agrupamiento continuo","page":1,"per_page":50}
→ total 442; incluye E552568N24 (2024-10-15) "Permisos de edificación aprobados bajo el sistema de agrupamiento continuo en la comuna de
  Estación Central…" con descriptors, recipients, legal_sources y official_url
POST /cl/contraloria-cl/dictamenes-search/v1 {"query":"permiso de edificación Estación Central","per_page":5}
→ total 78; E92705N25 (2025) responde a la Comisión de Vivienda del Senado sobre esos permisos ("guetos verticales")
```
Cada palabra del `query` debe aparecer (AND), así que las consultas cortas rinden más.

### Poder Judicial (`/cl/pjud/{supreme,appeals,civil,…}-court-rulings-search/v1` y `…-ruling/v1`, 1 crédito)
```json
POST /cl/pjud/supreme-court-rulings-search/v1 {"query":"reclamo de ilegalidad permiso de edificación","page":1,"per_page":50}
→ total 535; "INMOBILIARIA DALMACIA LTDA./ILUSTRE MUNICIPALIDAD DE ESTACIÓN CENTRAL", outcome "RECHAZA CASACION EN EL FONDO"
POST /cl/pjud/appeals-court-rulings-search/v1 {"query":"Andes Iron","page":1,"per_page":50}
→ total 17 (Dominga: buscar por el titular, "Dominga" solo trae personas con ese nombre)
```
`document_url` suele venir null (el PJUD no da enlace público permanente): citamos rol + tribunal.

### No usados (y por qué)
- **SII Mapas** `/cl/sii-mapas/property/v1` (10 créditos por rol: comuna SII + manzana + predio → avalúo, destino, superficie, punto).
  Útil para proyectos con rol conocido (`permisos_edificacion_grandes_2015_2022` trae `rol_sii`), pero no hay búsqueda por coordenada
  y 10 créditos por predio no escala a una capa: se deja para fichas puntuales.
- **SII oficios/circulares** y **CMF** (sanciones, normas): no aportan nada espacial a la pregunta urbana.
- **Research / Web Search**: 10 créditos y sin estructura; los datasets de Contraloría y PJUD responden lo mismo con cita exacta.

## Fuentes de Croma que podrían servir a otros módulos
| Módulo | Fuente Croma | Para qué |
|---|---|---|
| urbano / materia | SII Mapas (`/cl/sii-mapas/property/v1`) | avalúo fiscal, destino y m² construidos de un rol (p. ej. los 3.070 permisos grandes con `rol_sii`) |
| urbano | Contraloría + PJUD (ya en `data/sim/normativa/web/precedentes.json`) | conflicto por comuna; reusar `conflicto_comunas.json` |
| movilidad | Red Movilidad (`/cl/red-movilidad/{stops-search,route,stop-arrivals}/v1`) | paraderos, rutas y llegadas en vivo de buses RED; ej. github.com/croma-labs/santiago-3d |
| movilidad | Ley Chile `articles-search` "impacto vial" + Contraloría "IMIV" | quién exige mitigaciones viales (Ley 20.958) |
| ambiente / fuego-aire | PJUD "resolución de calificación ambiental", Contraloría "plan de descontaminación"; Ley Chile `norms-search` "plan de prevención y descontaminación" | conflictos ambientales y normas de calidad del aire vigentes por zona |
| cielo / boveda | Ley Chile `norm/v1` `1197027` (DS 1/2022 MMA, texto completo, 1 crédito); PJUD/Contraloría "contaminación lumínica" | texto oficial de la norma y casos donde se discutió |
| territorio / subsuelo | Ley Chile `norms-search` "código de aguas" (solo normas desde ~2000: reformas, no el Código de 1981), PJUD "derechos de aprovechamiento de aguas", Contraloría "DGA" | conflictos por agua y minería por comuna |
| asamblea | Dirección del Trabajo (`/cl/dt-cl/pronouncements-search/v1`), Contraloría "participación ciudadana plan regulador", PJUD "consulta indígena" | qué derechos de participación existen y cuándo se judicializó su falta |

## Reproducir
```bash
python3 scripts/sim/normativa/corpus.py      # corpus.json (LGUC, OGUC, Ley 20.958, 21.450, 21.718, DS 1/2022, Ley 17.288, Ley 19.300)
python3 scripts/sim/normativa/conflictos.py  # precedentes.json + conflicto_comunas.json
python3 scripts/sim/normativa/prep_zonas.py  # prc/<cut>.geojson, altura_lite.geojson, luminica_cut.json (desde data/urbano y data/cielo, sin Croma)
```
