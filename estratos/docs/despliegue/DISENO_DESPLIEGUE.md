# Diseño de despliegue: NETEO · Estratos en la cuenta AWS de JAPS

Estado: **diseño, nada creado**. Todo lo que muta la cuenta queda en comandos listos para cuando Jean autorice.
Fecha: 06-12-2026. Archivos de apoyo en esta carpeta:

- `infra/main.tf`: IaC mínimo (S3, OAC, CloudFront, ACM y Cloudflare).
- `publicar.sh`: build ya hecho, sync con encabezados e invalidación.
- `medicion/`: recorridos instrumentados, `analizar.py`, `conjunto_minimo.json` y `medir_carga.mjs`.

## 0. Resumen

- **Hosting.** S3 privado en `us-east-1` detrás de CloudFront con OAC, HTTP/3, Brotli y **PriceClass_All**. Esa clase es la única que usa el edge de Santiago (SCL). Las cuatro distribuciones actuales de JAPS usan PriceClass_100 o 200, y `sworn.japs.ing` respondió desde **JFK50**: con esa configuración un público chileno cruza el continente en cada petición.
- **Lo que se sube.** Solo lo propio: el build (16 MB) y una lista blanca de datos (**2,6 GB, unos 14.550 archivos**), que incluye el tileset R3 de Santiago (599 MB) y las celdas de sector2050 (141 MB).
- **Lo que no se sube: el caché de Google Photorealistic 3D Tiles.** Los términos de Google y los de Cesium para Google lo prohíben expresamente (§3). Para que lo fotorrealista *parezca* inmediato, la ciudad R3 propia hace de base instantánea desde CloudFront. Además hay preconnect, un Service Worker que respeta `Cache-Control` y un ensayo manual en el navegador del presentador.
- **Costo.** Cerca de US$0–1 al mes. El tráfico esperado cabe en la capa siempre gratuita de CloudFront, y Cesium ion Community cuesta US$0 hasta 1.000 sesiones al mes.

## 1. Diagrama

```
                   Público en Chile (navegador)
                 │                              │
 HTTPS h3/h2     │                              │ directo desde el navegador (no pasa por JAPS)
 estratos.japs.ing (Cloudflare DNS only, CNAME) │
                 ▼                              ▼
   ┌───────────────────────────┐   api.cesium.com ──► tile.googleapis.com  (Google 3D Tiles vía ion, sesión 3 h)
   │ CloudFront  edge SCL       │   server.arcgisonline.com  (satélite ESRI)
   │ PriceClass_All, HTTP/3,    │   tiles.openfreemap.org    (vector + glifos)
   │ Brotli, OAC, ACM us-east-1 │   s3.amazonaws.com/elevation-tiles-prod (Terrarium)
   │ /api/* ─► What If (opcional, sin caché)       cdn.jsdelivr.net (HiGHS, astronomy-engine, three/web-ifc de respaldo)
   └──────────┬────────────────┘   gibs.earthdata.nasa.gov, nominatim, publicbikesystem, fonts.googleapis/gstatic
              │ SigV4 (OAC), sin ListBucket
              ▼
   S3 japs-neteo-estratos-337227272524 (us-east-1, privado, SSE-S3)
     /index.html, /sw-teselas.js        no-cache
     /assets/*  /vendor/*               immutable 1 año
     /fallback/*                        1 día
     /data/**   (lista blanca 2,6 GB)   1 día + SWR 7 días; manifests 60 s; tiles3d glb 7 días
```

## 2. Inventario

### 2.1 Build (`visor-estable/`, 16 MB)

| Ruta | Tamaño | Notas |
|---|---|---|
| `assets/` | 2,6 MB | JS y CSS de Vite con hash; `maplibre-gl` en un chunk |
| `vendor/` | 12 MB | `three@0.160.0`, `3d-tiles-renderer@0.3.46`, `meshoptimizer@0.22.0`, `web-ifc@0.0.81` (3 `.wasm`); rutas versionadas |
| `fallback/` | 1,6 MB | `comunas.geojson`, `comunas_index.json` |
| `index.html`, `sw-teselas.js`, `favicon.ico` | 12 kB | |

### 2.2 Datos que el visor pide por `/data`

**Cómo se sirve hoy.** `visor/vite.config.ts` tiene un plugin `serve-data-range` que, tanto en dev como en preview, mapea `/data/*` a `../data`. Soporta `Range` (para PMTiles), bloquea `raw/` con un 403 y responde con `Cache-Control: no-cache` y CORS `*`. En producción eso se reemplaza por S3: los objetos quedan bajo `data/` en el mismo origen, así que no hace falta CORS, y S3 con CloudFront soporta `Range` de forma nativa.

**Medición.** Envolví `playwright-core` en `medicion/pw-log.mjs`, que registra cada petición sin tocar los scripts de la app (son copias en `medicion/`). Con eso corrí tres recorridos contra `127.0.0.1:5171` en Chromium headless con GPU:

1. `recorrido_neteo.mjs`: Ñuñoa, Maipú y Santiago, en todos los pasos.
2. `recorrido_plan.mjs`: el plan municipal.
3. `explorar.mjs`: activa las 10 simulaciones y sondea 3 puntos con cada una. La segunda fase, que prendía cada capa, se cortó por una navegación de la página; esas capas quedan cubiertas por los manifests.

`analizar.py` une las rutas pedidas con las que declaran los `data/*/manifest.json`, que en `archivo_web` traen 163 archivos.

| Conjunto | Archivos | Tamaño |
|---|---|---|
| Pedido en los recorridos | 260 | 1,42 GB |
| Declarado en manifests | 163 | 1,57 GB |
| **Unión (conjunto mínimo medido)** | **275** | **1,64 GB** |
| Más R3 `render/tiles3d/santiago` (5.600 archivos, se piden por LOD) | +5.600 | +0,6 GB |
| **Lista blanca propuesta** (`*/web`, `sim/*/web`, `neteo/**` sin `raw/`, tiles3d, manifests) | 14.550 | **2,60 GB** |

Recomiendo subir la **lista blanca estructural** y no el conjunto exacto medido. La diferencia es de unos 0,8 GB, que cuestan US$0,02 al mes, y así ninguna capa, simulación o zona falla por no haber estado en el recorrido. Los 12 GB de `data/` son sobre todo `raw/` (7,3 GB) y `base/` crudo, y nunca se suben.

Los grupos más pesados del conjunto medido, con detalle en la salida de `analizar.py`:

| Grupo | MB | Notas |
|---|---|---|
| `base/web` | 941 | incluye `buildings_chile.pmtiles` (663 MB), `buildings` (118), `roads` (113) y `limites` (46); todo por Range |
| `territorio/web` | 259 | 30 capas; PMTiles de 43 a 71 MB |
| `urbano/web` | 170 | `normativa_rm.pmtiles` (36 MB) y GeoJSON de hasta 20 MB |
| `social/web`, `ambiente/web`, `movilidad/web`, `accesschile/web` | 147 | |
| `neteo/*` | 228 en total (escena_viva 21, arbolado 17, techos 125 MB que no se pidieron) | |
| `sim/*/web` | 218 en total, 141 de ellos en `sector2050/web/celdas` (6.981 archivos `.json.gz`) | |
| `render/tiles3d/santiago` | 599 | 3D Tiles 1.1, 5.598 `.glb` con meshopt y quantization, de 110 kB en promedio y 1,9 MB como máximo |

**Detalles que importan al subir:**

- **PMTiles.** Las 14 traen compresión interna gzip por tesela (header `tile_compression=2`). Se sirven como `application/octet-stream` sin `Content-Encoding`; CloudFront no comprime respuestas parciales y tampoco hace falta. En el recorrido NETEO hubo 1.736 peticiones con `Range`. La política `Managed-CachingOptimized` reenvía `Range` y cachea por rango, así que no hay nada que configurar.
- **`celdas/*.json.gz`.** El cliente los descomprime con `DecompressionStream` (`corte.ts`, `entorno_celdas.ts`). Deben ir **sin** `Content-Encoding: gzip`, porque si no el navegador los descomprime antes y el código falla al leer el magic `1f 8b`.
- **GeoJSON y JSON de más de 10 MB** (13 archivos de 11 a 21 MB). CloudFront **no comprime objetos de más de 10.000.000 bytes**, así que `publicar.sh` los sube precomprimidos con Brotli y `Content-Encoding: br`. Los demás, de más de 1 kB, los comprime CloudFront con br o gzip.
- **`.geojson`** necesita `Content-Type: application/geo+json` explícito; `aws s3 sync` no lo infiere.
- **`.wasm`** necesita `application/wasm`.

### 2.3 Servicios externos (inventario desde `visor/src` y el bundle)

| Host | Para qué | Bytes en el recorrido NETEO | ¿Lo controlamos? |
|---|---|---|---|
| `api.cesium.com`, luego `tile.googleapis.com` | Google Photorealistic 3D Tiles (asset 2275207) con `VITE_CESIUM_ION_TOKEN` | 8.863 peticiones, **245 MB** | No; ver §3 |
| `server.arcgisonline.com` | satélite ESRI World Imagery | 19 MB | No |
| `tiles.openfreemap.org` | vector, glifos y respaldo con fecha | 9 MB | No |
| `s3.amazonaws.com/elevation-tiles-prod` | terreno Terrarium (AWS Open Data) | 12 MB | No (es de AWS, pero no es nuestro) |
| `cdn.jsdelivr.net` | `highs` (MILP de sector2050), `astronomy-engine`, three y web-ifc de respaldo | bajo | Se podría vendorizar (§9) |
| `fonts.googleapis.com`, `fonts.gstatic.com` | IBM Plex Mono e Inter | 0,3 MB | Se podría autoalojar |
| `gibs.earthdata.nasa.gov` | VIIRS Black Marble (modo noche) | bajo | No |
| `nominatim.openstreetmap.org` | buscador de direcciones (máximo 1 req/s, política de uso de OSMF) | bajo | No |
| `santiago.publicbikesystem.net` | GBFS de Bike Santiago (módulo barrio) | bajo | No |
| `pelican-public.s3.amazonaws.com` | tileset de muestra (`?fotorreal=muestra`) | 0 | No |
| `/api/*` (proxy hacia What If, `:8787`) | Asamblea: `/api/estado`, `/muestra`, `/corridas` con SSE. Solo si el build usa `VITE_WHATIF=1`; si no, `MockWhatIfClient` | 0 | Opcional (§4.4) |
| `http://127.0.0.1:8788` | proxy de buses (`sim/barrio/index.ts`, **fijo en el código**) | 0 | En producción apunta al PC del visitante: falla y el panel muestra el aviso |

Secretos: Croma solo aparece en `scripts/` (Python, en el servidor). El visor consume `data/sim/normativa/web/` ya precomputado. Revisé el bundle y no hay credencial de Croma ni `AIza…`. `visor/.env.local` define solo `VITE_CESIUM_ION_TOKEN`, que termina en `assets/fotorreal-*.js`.

## 3. Análisis legal: el caché de lo fotorrealista de Google

Revisé las fuentes oficiales vigentes el 06-12-2026. Las citas van textuales, en inglés.

**Google Maps Platform Terms of Service**, <https://cloud.google.com/maps-platform/terms> (modificados el 26-08-2026):

- §3.2.3(a): *"Customer will not export, extract, or otherwise scrape Google Maps Content for use outside the Services. For example, Customer will not: (i) pre-fetch, index, store, reshare, or rehost Google Maps Content outside the services; (ii) bulk download Google Maps tiles…"*
- §3.2.3(b): *"Customer will not cache Google Maps Content except as expressly permitted under the Maps Service Specific Terms."*
- §3.2.3(e): *"Customer will not use the Google Maps Core Services with or near a non-Google Map in a Customer Application."*

**Map Tiles API Policies**, <https://developers.google.com/maps/documentation/tile/policies>:

- *"you must not pre-fetch, index, store, or cache any Content except under the limited conditions stated in the terms… You may not use Map Tiles API for any non-visualization use cases, such as: … Offline uses"*
- *"Map Tiles API responses may include Cache-Control headers which should be implemented according to the HTTP protocol documentation. As an example, your client must respect the max-age value, the stale-while-revalidate value, the must-revalidate directive, and the private directive"*

**Service Specific Terms**, <https://cloud.google.com/maps-platform/terms/maps-service-terms> (modificados el 24-11-2026): **no tienen sección de Map Tiles API**. Las excepciones de caché, como lat/lng por 30 días o `place_id`, son de Geocoding, Places, Routes y otros servicios, no de teselas.

**Cesium ion**, <https://cesium.com/legal/terms-of-service/>, §2.2.2: *"You may not copy, store, or redistribute any portion of Cesium Data Output in, or for use in, an offline, disconnected, or local computer environment. However, client-side and proxy-based caching are allowed as long as it is a general caching mechanism for performance that caches other internet traffic as well, and not just Cesium Data Output."*

**Cesium, Appendix B-2 (Google Maps Content)**, <https://cesium.com/legal/terms-for-google/>. Esta es la cláusula decisiva para el camino por ion:

- Schedule I §3.a: *"You will not … (iii) download Google Maps tiles or Street View tiles for storage or rehosting"*
- §3.b: *"You will not cache Google Maps Content except as expressly permitted under the Maps Service Specific Terms"*
- §3.d: *"(i) redistribute the Google Maps Content, including but not limited to Google Map Tiles API Services"*
- §3.f: *"You will not circumvent fees … prevent Google from accurately calculating Cesium's or Your usage levels"*

**Conclusión.** Subir el caché 3D de Google a S3 o CloudFront está **prohibido** tanto por Google directo como por ion: es *"storage or rehosting"* y además oculta uso facturable. Ninguna forma de caché del lado del servidor está permitida para nosotros:

- El Cache-Control de Google trae `private`, lo que excluye cachés compartidas como un CDN.
- La excepción de ion §2.2.2 cubre solo un proxy *genérico* que cachea todo el tráfico de internet. Un CDN que sirve solo estas teselas no lo es, y además B-2 §3.a la cierra.

**Lo único permitido es la caché del navegador** según los encabezados. Las `.glb` de Google traen `Cache-Control: private, max-age=14400, must-revalidate`, es decir 4 h; `root.json` trae `max-age=0`. El diseño no incluye redistribuir esas teselas.

**Sobre `sw-teselas.js`.** Cumple: guarda en Cache Storage del navegador, nunca más que `max-age`, no guarda `root.json` ni nada con `no-store`, `no-cache` o `max-age=0`, y no descarga en masa. Hay un punto gris: la clave de caché quita `key` y `session` para reutilizar entre sesiones dentro de las 4 h. Es defendible, porque respeta `max-age` y `must-revalidate` y no evita el cobro (cada visita igual pide `root.json` y abre una sesión facturable), pero queda anotado.

**Riesgo legal aparte, que Jean debe conocer.** §3.2.3(e) y B-2 §3.e prohíben usar el contenido de Google *"with or near a non-Google map"*. El visor muestra los 3D Tiles de Google sobre MapLibre con satélite ESRI y OpenFreeMap. No encontré si Google lo aplica a renderizadores 3D de terceros. Para una demo de hackathon el riesgo es bajo, pero en el modo Fotorrealista conviene ocultar el fondo no-Google bajo la malla. Además hay que mostrar el **logo de Google Maps y la línea de atribuciones agregada** de las teselas visibles (*"You must aggregate, sort, and display in a line, all attributions for displayed tiles"*), separada del logo de MapLibre y de Cesium.

**Cuotas y costos** (<https://developers.google.com/maps/billing-and-pricing/pricing>, <https://developers.google.com/maps/documentation/tile/usage-and-billing>, <https://cesium.com/platform/cesium-ion/pricing/>):

- **Google directo.** Se cobra por *root tileset request*, que es una sesión de hasta 3 h con teselas ilimitadas. Las primeras 1.000 al mes son gratis; después cuestan US$6,00 por cada 1.000 hasta 100k y bajan hasta US$2,40. El máximo es 10.000 roots al día.
- **Vía ion**, que es lo que usa el build hoy:
  - **Community**: gratis, 1.000 roots al mes, *"Personal and non-commercial use … Exploratory commercial or government development"*. Una demo de hackathon personal cabe ahí.
  - **Commercial**: US$149 al mes, con 5.000 roots.
  - **Premium**: US$499 al mes, con 10.000 roots.
- **Conclusión de costos.** Un precaché no ahorraría casi nada, porque se paga por sesión y no por tesela. Con 1.000 sesiones al mes alcanza para unos 30 visitantes al día.

## 4. Arquitectura elegida

### 4.1 Hosting: S3 privado + CloudFront

- **OAC con SigV4.** El bucket tiene Block Public Access completo y su política solo concede `s3:GetObject` a esta distribución, por `AWS:SourceArn`. Sin `s3:ListBucket`, una ruta inexistente responde 403 y no lista nada.
- **PriceClass_All.** Es la única clase con edges en Sudamérica (SCL y GRU). Medí desde este PC: `api.cesium.com` sale por **SCL51** con 6 a 14 ms de conexión; `sworn.japs.ing` y `projectcheck.japs.ing`, con PriceClass_100, salen por **JFK50**, con 150 a 680 ms de conexión y un TTFB de 0,6 a 2,5 s en frío. El sobrecosto es US$0,110 por GB en Sudamérica contra US$0,085 en Norteamérica, irrelevante con la capa gratuita.
- **`http2and3`.** HTTP/3 (QUIC) mejora sobre todo en redes móviles con pérdida, que es el caso de una demo con wifi de evento. Ya se usa en `sworn`.
- **Compresión.** `compress=true` con `Managed-CachingOptimized`, que normaliza `Accept-Encoding` en la clave y sirve br o gzip. Los archivos de más de 10 MB van precomprimidos.
- **Comportamientos.** Uno por defecto hacia S3 y, si Jean decide exponerlo, `/api/*` hacia el backend de What If con `CachingDisabled` y `AllViewerExceptHostHeader`. No hace falta función de reescritura: es una SPA de un solo `index.html` con parámetros en la query.
- **Convenciones de JAPS reutilizadas.** Las tomé de `tramo/despliegue/plataforma/{sitio,dominio}.tf`: OAC, managed policies, `TLSv1.2_2021`, ACM validado por DNS en Cloudflare con `proxied=false`, etiquetas JAPS-379 y estado en `japs-terraform-state-337227272524`.

### 4.2 Región y latencia

- **Con caché (hit en SCL).** El origen no importa: el TTFB es el RTT al edge más el procesamiento, unos 10 a 30 ms en Santiago.
- **Sin caché (miss).** SCL va al Regional Edge Cache de São Paulo y de ahí al origen. Contra `us-east-1` eso suma unos 110 a 130 ms de RTT GRU–IAD por miss. Contra `sa-east-1`, unos 0 a 10 ms. Desde este PC, el TTFB en frío a los endpoints S3 fue de 0,77 a 0,96 s en `us-east-1` y de 0,39 a 0,66 s en `sa-east-1` (handshake completo, red con ruido).
- **Decisión.** `us-east-1`, por convención de la cuenta, porque los créditos son los mismos y por simplicidad. Para la demo, el **calentamiento del edge con nuestros propios assets** (§6.4) deja hits en SCL y GRU, cosa que sí está permitida porque el contenido es nuestro. Si la medición muestra misses dolorosos en PMTiles, la alternativa es un bucket en `sa-east-1`: cambia una línea, la región del provider del bucket, y almacenar 2,6 GB cuesta US$0,04 más al mes. No propongo Origin Shield porque, con un solo REC relevante (GRU), no aporta.

### 4.3 Dominio

El subdominio sería `estratos.japs.ing` (o `neteo.japs.ing`; lo decide Jean) en la zona `japs.ing` de Cloudflare (`9b979c08…`, la misma que usa Tramo):

- Un CNAME a la distribución con DNS only, para que TLS y HTTP/3 los termine CloudFront.
- Un certificado ACM en `us-east-1` validado por DNS desde Terraform con el provider de Cloudflare.
- El token sale de `japs-os/cloudflare` en Secrets Manager a `CLOUDFLARE_API_TOKEN`, solo en el entorno, según `japs-infra`.

### 4.4 Backends opcionales

- **What If (`/api/*`).** Hoy existe una EC2 `t3a.small` en ejecución (infra en `~/japs/venture-what-if/what-if-chile/infra`, dominio `watis.cl`). Recomiendo **no exponerlo en la v1**: el build sale sin `VITE_WHATIF` y la Asamblea usa el cliente simulado. Exponerlo abre un endpoint público con costo por corrida (Haiku). Si Jean lo quiere en vivo, basta con `whatif_origen = "<host https>"` en Terraform y un build con `VITE_WHATIF=1`; antes conviene limitar las corridas por IP en el backend.
- **Proxy de buses (8788): nada en la v1.** La URL está fija a `127.0.0.1` en el código, así que en producción falla y el panel lo dice. Para tenerlo habría que cambiar el código a una ruta relativa `/red/*` y desplegar `proxy_tiempo_real.py` como Lambda con Function URL detrás de CloudFront. Eso es un cambio de código y no lo toqué.

## 5. Encabezados de caché

| Ruta | Cache-Control (en S3, CloudFront lo respeta) | Content-Type y encoding |
|---|---|---|
| `/index.html`, `/` | `no-cache` (revalida por ETag) | `text/html; charset=utf-8` |
| `/sw-teselas.js` | `no-cache` (el SW debe actualizarse siempre) | `text/javascript` |
| `/assets/*` (con hash) | `public, max-age=31536000, immutable` | por extensión; br o gzip en el edge |
| `/vendor/*` (rutas `@versión`) | `public, max-age=31536000, immutable` | `.wasm` como `application/wasm` |
| `/fallback/*` | `public, max-age=86400, stale-while-revalidate=604800` | `application/json` |
| `/data/*/manifest.json` | `public, max-age=60` (el cliente pide `cache:'no-cache'`) | `application/json` |
| `/data/**` (GeoJSON, JSON, CSV, PNG) | `public, max-age=86400, stale-while-revalidate=604800` | `.geojson` como `application/geo+json`; los de más de 10 MB con `Content-Encoding: br` precomprimido |
| `/data/**/*.pmtiles` | igual | `application/octet-stream`, sin encoding, con Range |
| `/data/sim/sector2050/web/celdas/*.json.gz` | igual | `application/octet-stream`, **sin** `Content-Encoding` |
| `/data/render/tiles3d/santiago/*.glb` | `public, max-age=604800` | `model/gltf-binary` (meshopt; CloudFront no lo comprime) |
| `/data/render/tiles3d/santiago/tileset.json` | `public, max-age=300` | `application/json` |

Los datos no llevan hash en el nombre. Por eso cada `publicar.sh` invalida `/data/*`, que cuenta como una sola ruta wildcard (gratis hasta 1.000 rutas al mes). Seguridad por política de respuesta:

- HSTS de 2 años.
- `nosniff`.
- `X-Frame-Options: DENY`.
- `Referrer-Policy: strict-origin-when-cross-origin`. No se puede usar `no-referrer`, porque ion con Allowed URLs **exige** Referer.
- CSP en **Report-Only** la primera semana, con la lista de hosts de §2.3.

## 6. Pasos de despliegue (cuando Jean autorice)

```bash
# 0. Identidad
timeout 20 aws sts get-caller-identity --profile japs          # debe decir 337227272524

# 1. Token de ion de PRODUCCIÓN (en ion.cesium.com → Access Tokens, a mano):
#    nombre "neteo-estratos-prod", scope assets:read, SOLO asset 2275207,
#    Allowed URLs: https://estratos.japs.ing  (sin http://, sin localhost). No reutilizar el token de desarrollo.

# 2. Build con ese token (el .env.local de desarrollo no se toca; se pasa por entorno)
cd ~/proyectos/infra-futuro/visor
read -rs ION && VITE_CESIUM_ION_TOKEN="$ION" VITE_GOOGLE_MAPS_KEY= timeout 600 npx vite build --outDir ../visor-prod --emptyOutDir; unset ION
#   (publicar.sh usa visor-prod por defecto; APP=... para otro)

# 3. Infra (Terraform con la caché de providers de ~/.terraformrc)
cd ~/proyectos/infra-futuro/investigacion/despliegue/infra
export CLOUDFLARE_API_TOKEN="$(timeout 20 aws secretsmanager get-secret-value --profile japs --region us-east-1 \
  --secret-id japs-os/cloudflare --query SecretString --output text)"    # si el secreto es JSON, extraer el campo del token
timeout 300 terraform init
timeout 300 terraform plan -out plan.tfplan     # ← Jean revisa
timeout 1800 terraform apply plan.tfplan        # ACM + CloudFront tardan ~5–15 min
BUCKET=$(terraform output -raw bucket); DIST=$(terraform output -raw distribucion)
unset CLOUDFLARE_API_TOKEN

# 4. Publicar (2,6 GB; la primera vez ~10–30 min según subida)
cd .. && BUCKET=$BUCKET DIST=$DIST timeout 3600 bash publicar.sh
#    actualizaciones posteriores solo de la app:  BUCKET=… DIST=… bash publicar.sh --solo-app

# 5. Verificación
curl -sI https://estratos.japs.ing/ | grep -iE 'x-cache|x-amz-cf-pop|alt-svc|cache-control|strict-transport'   # pop SCL*, alt-svc h3
curl -sI https://estratos.japs.ing/data/base/web/buildings.pmtiles -H 'Range: bytes=0-16383' | head -3          # 206
curl -s -o /dev/null -w '%{http_code}\n' https://estratos.japs.ing/data/base/raw/x                              # 403 (no existe/no lista)
curl -s -o /dev/null -w '%{http_code}\n' "https://japs-neteo-estratos-337227272524.s3.amazonaws.com/index.html" # 403 (bucket privado)
```

### 6.4 Calentamiento y ensayo antes de la presentación

- **Edge (legal, es contenido nuestro).** Desde Chile, una hora antes, se recorre la lista `medicion/conjunto_minimo.json` y el tileset R3 de las zonas de la demo con `curl` a la URL pública. Así quedan en caché SCL y el REC de GRU. Los PMTiles se calientan solos con el ensayo, porque el caché es por rango.
- **Navegador del presentador (Google, por la caché del navegador).** Hasta **4 h antes** (el `max-age=14400`), el presentador recorre *a mano y por la app* exactamente el guion: Ñuñoa, Maipú, Santiago centro y las mismas cámaras. Las teselas que vio quedan en la caché HTTP y en `sw-teselas.js`. No usar scripts que pidan teselas fuera de pantalla ni zonas que no se van a mostrar: eso es *pre-fetch* (§3.2.3(a)). No abrir en incógnito, no borrar datos del sitio y usar el mismo perfil de Chrome.
- **Agregar a `index.html` en un cambio de código, que no hice** (el `<head>` hoy solo tiene preconnect a fonts):
  ```html
  <link rel="preconnect" href="https://api.cesium.com" crossorigin>
  <link rel="preconnect" href="https://tile.googleapis.com" crossorigin>
  <link rel="preconnect" href="https://server.arcgisonline.com" crossorigin>
  <link rel="preconnect" href="https://tiles.openfreemap.org" crossorigin>
  <link rel="dns-prefetch" href="https://s3.amazonaws.com">
  <link rel="preload" href="/data/render/tiles3d/santiago/tileset.json" as="fetch" crossorigin>
  ```
- **Orden de carga para que se *perciba* inmediato.** R3 (propio, desde SCL) aparece al tiro como base y la malla de Google se funde encima cuando llega. El código ya hace algo así en la inmersión: "la vista dron entra AL TIRO con el respaldo R3/procedural". Habría que extenderlo al modo Fotorrealista del mapa, como cambio de código.

## 7. Seguridad

- **Token de ion en el bundle.** Es inevitable en el cliente. Las mitigaciones son un token **dedicado** a producción, limitado al asset 2275207 y con **Allowed URLs** `https://estratos.japs.ing`, y rotar el de desarrollo si alguna vez estuvo en un build publicado. Con Allowed URLs, ion exige Referer; Referer se puede falsificar fuera de un navegador, así que esto reduce el abuso pero no lo elimina. Como tope duro queda la cuota de 1.000 roots de Community, que corta en vez de cobrar.
- **`VITE_GOOGLE_MAPS_KEY` vacía en el build de producción.** Si algún día se usa, debe ir restringida por referrer HTTP y a Map Tiles API, con un tope de cuota diaria en Google Cloud. `publicar.sh` aborta si encuentra `AIza…` en el bundle.
- **Croma.** Nunca va al cliente: los datos de normativa están precomputados. `publicar.sh` aborta si detecta rastros, y `scripts/` no se sube.
- **Bucket.** Privado, con OAC, sin listado, SSE-S3 y sin website endpoint. `raw/`, `.parquet`, `.tif` y `.py` quedan excluidos de la subida.
- **What If.** No se expone en la v1. Si se expone, va con un límite de corridas por IP en el backend; sin WAF para no sumar costo, salvo que Jean lo quiera (unos US$5 al mes más reglas).
- **Encabezados.** Ver §5. La CSP queda en Report-Only y pasa a enforce después de revisar los reportes, para no romper la demo.

## 8. Costo mensual estimado (con créditos AWS; sin horas-hombre)

| Ítem | Supuesto | US$/mes |
|---|---|---|
| S3 Standard | 2,6 GB × 0,023 | 0,06 |
| S3 PUT, primera publicación | 14.550 × 0,005/1000 | 0,07 por publicación completa |
| S3 GET (misses de CloudFront) | ~100k | 0,04 |
| CloudFront, transferencia y peticiones | 300 sesiones completas × ~250 MB (el recorrido NETEO bajó 326 MB de `/data` sin comprimir y 13 MB de app) ≈ 75 GB; ~3 M peticiones | **0**: la capa siempre gratuita cubre 1 TB y 10 M peticiones al mes |
| Si se pasa la capa gratuita | Sudamérica US$0,110/GB y US$0,0220 por 10k peticiones HTTPS | ~11 por cada 100 GB extra |
| Invalidaciones | menos de 1.000 rutas | 0 |
| ACM, OAC, políticas | | 0 |
| Cloudflare DNS | | 0 |
| **Total AWS** | | **≈ US$0,1–1** (consumido con créditos) |
| Cesium ion Community | 1.000 sesiones de Google al mes | 0 (Commercial: 149) |
| What If, si se expone | EC2 ya existente más Haiku por corrida | fuera de este diseño |

## 9. Riesgos

| # | Riesgo | Mitigación |
|---|---|---|
| 1 | Alguien sube el caché de Google "para que cargue rápido" | Prohibido (§3). `publicar.sh` sube solo la lista blanca; no hay ninguna ruta `googleapis` en S3 |
| 2 | Google 3D sobre un mapa no-Google (§3.2.3(e)) y atribución incompleta | Logo de Google más atribuciones agregadas; ocultar el fondo ESRI/OFM bajo la malla en modo Fotorrealista |
| 3 | Token de ion copiado y usado en otro sitio | Allowed URLs, token dedicado, cuota Community como techo; rotar después del evento |
| 4 | Pasarse de 1.000 sesiones de ion (Community) en un evento grande | Cada sesión dura 3 h; 1.000 equivalen a unos 30 visitantes al día. Si se prevé más, plan Commercial por un mes o dejar Fotorrealista apagado por defecto |
| 5 | El público usa un ESRI u OpenFreeMap lento o caído | Fuera de nuestro control; mostrar `prismas_santiago` y R3 como respaldo. Vendorizar HiGHS y astronomy-engine en `/vendor` (cambio de código) quita jsDelivr de la ruta crítica |
| 6 | Errores de tipo de contenido (`.json.gz` con `Content-Encoding`, `.wasm` sin `application/wasm`, `.geojson` como octet-stream) | Ya contemplados en `publicar.sh` y en la verificación del paso 5 |
| 7 | Misses en PMTiles grandes (`buildings_chile`, 663 MB) por Range desde `us-east-1` | Calentar con el ensayo; si no alcanza, mover el bucket a `sa-east-1` |
| 8 | Proxy de buses fijo en `127.0.0.1:8788` | En producción el módulo de buses queda sin tiempo real (aviso visible). Requiere cambio de código |
| 9 | Publicar con `visor-estable/`, que lleva el token de desarrollo sin restricción | Build propio `visor-prod/` con el token de producción (paso 2) |
| 10 | Wifi del lugar con pérdida | HTTP/3; presentar desde el navegador ensayado; tener video de respaldo |

## 10. Plan de medición

**Métricas:**

- **T1, mapa usable**: `window.__visor.ready` y el primer `idle` de MapLibre con teselas cargadas.
- **T2, fotorrealista nítido**: después de activar *Fotorrealista*, `__fotorreal.tiles` con `root` y sin descargas ni parseos pendientes durante 1,5 s.
- Además, FCP y MB transferidos.

**Matriz:**

- Red: sin throttling, "4G" (20 Mbps, 40 ms) y "3G rápido" (1,6 Mbps, 150 ms), con CDP `Network.emulateNetworkConditions`.
- Estado: **frío**, con un perfil nuevo, contra **caché**, con el mismo perfil recargado.
- Origen: local `127.0.0.1:5171` (línea base) contra producción `https://estratos.japs.ing`, en ambos casos con el edge calentado y sin calentar.
- Cinco repeticiones por celda; se reporta la mediana y el p90.

**Herramienta:** `medicion/medir_carga.mjs <base> <sin|4g|3g> <n>` (Chromium headless, GPU, sin ventanas). Escribe `medicion/logs/carga-*.json`. Para la parte estática, sumar Lighthouse:

```bash
npx lighthouse https://estratos.japs.ing --preset=desktop --throttling-method=devtools \
  --chrome-flags="--headless=new" --only-categories=performance --output=json \
  --output-path=medicion/logs/lh.json
```

**Criterios de éxito propuestos** (en Chile, 4G):

- T1 en frío menor a 3 s y con caché menor a 1,5 s.
- T2 en frío menor a 8 s; en el navegador ensayado (menos de 4 h) menor a 3 s.
- `x-amz-cf-pop` con SCL en el 100 % de las respuestas propias.

**Línea base local (una sola corrida, 4G emulado, frío, con otros recorridos compitiendo por la GPU):** FCP 0,45 s; mapa usable 15,1 s; 18,7 MB; el criterio "fotorrealista nítido" no se alcanzó en 90 s (las descargas de Google nunca quedaron en cero 1,5 s seguidos). Hay que repetirla con la máquina libre y quizá relajar el criterio a `loadProgress ≥ 0,95`. No sirve todavía como número de referencia.

## 11. Notas de la medición

- Recorridos instrumentados:
  - `recorrido_neteo`: completo, "todo OK", 0 errores de consola.
  - `recorrido_plan`: corrió después.
  - `explorar`: las 10 simulaciones OK; la fase de capas se cortó por una navegación.
- **Peso real de Google en una sesión NETEO:** 8.863 peticiones y unos 245 MB, que es lo que más pesa del recorrido. Por eso conviene la base R3 propia y el ensayo dentro de las 4 h.
- Durante la medición se pidieron dos rutas `/data/base/web/buildings*.pmtiles` que el navegador abortó al cambiar de vista (`requestfailed`). Es normal con Range y no indica que falten archivos.
