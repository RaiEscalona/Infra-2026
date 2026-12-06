# Visor Chile 3D · Estratos (Infra Futuro)

Visor 3D de todo Chile en el navegador: globo → país → ciudad, terreno real, satélite, edificios 3D, capas de todas las
disciplinas leídas de `data/*/manifest.json`, selección de zonas con indicadores, modo Proyecto (volumen, sombras,
impacto en el barrio, opinión vecinal con What If Chile), modo Noche (estrellas, luces VIIRS, observatorios) y los
módulos de simulación de `src/sim/*` unidos por la **columna de estratos** (pilar 3D + sondaje de la roca a las estrellas).

## Correr

```bash
cd ~/proyectos/infra-futuro/visor
npm install            # una vez (deps: maplibre-gl, pmtiles; dev: vite, typescript, playwright-core)
npm run dev            # http://127.0.0.1:5180  (sirve ../data en /data con Range requests para PMTiles)
npm run typecheck
npm run build && npx vite preview --host 127.0.0.1 --port 5181   # build de producción (también sirve /data)
```

Detener: `Ctrl+C` en la terminal, o `pkill -f "vite.*518[01]"`.

Variables opcionales (`.env.local`):

| Variable | Efecto |
|---|---|
| `VITE_GOOGLE_MAPS_KEY` | habilita el fondo **Fotorrealista** (Google Photorealistic 3D Tiles con deck.gl `Tile3DLayer`, cargado desde CDN solo al activarlo) |
| `VITE_WHATIF=1` | usa la API real de What If Chile por el proxy de Vite `/api` → `WHATIF_BACKEND` (por defecto `http://127.0.0.1:8787`). Sin esto, el panel muestra un resultado **de ejemplo** marcado como tal |
| `VITE_WHATIF_URL` | base alternativa de la API (debe aceptar CORS) |

## Capturas de verificación

`node scripts/capturas.mjs [url] [escena...]` usa el Chromium del sistema (`/usr/bin/chromium`, WebGL por SwiftShader;
`GL=vulkan` usa la GPU NVIDIA: recomendado, porque con la máquina cargada SwiftShader no alcanza a renderizar). Con `MOCK=1` agrega la escena `07-capas-zona`, que inyecta manifests de prueba en el
navegador (apuntan a GeoJSON reales ya publicados en `data/*/web`). Para capturas usar el build (`vite preview`, puerto
5181): el dev server recarga la página cada vez que los agentes de módulos escriben en `src/sim/`.

Resultados en `capturas/`: `01-chile`, `02-santiago-3d`, `03-comuna`, `04-proyecto`, `05-noche`, `06-intro-espacio`,
`07-capas-zona`, `08-uso-overture`, `09-sondaje`, `10-modulo-activo`, `11-zona-pilares`.

## Stack y decisiones

- **MapLibre GL JS 5** nativo para todo lo que es mapa: globo (proyección que pasa de `vertical-perspective` a `mercator`
  entre z7 y z9), terreno 3D con AWS Terrain Tiles (terrarium) + hillshade, cielo/niebla, edificios `fill-extrusion`,
  capas de datos, selección, dibujo, volumen del proyecto y columna. Así todo funciona sobre el globo y el terreno sin
  desfases, y el bundle inicial es uno solo (~320 kB gzip).
- **deck.gl** solo para Google 3D Tiles, importado desde CDN al activar ese modo (la red de la hackathon era muy lenta
  y deck.gl + loaders.gl son ~100 paquetes).
- **Geometría propia** (`src/geo.ts`): subconjunto de la API de Turf (área, bbox, centroide, punto en polígono,
  intersección, círculo, casco convexo) y posición solar NOAA. Verificado: sol del 21-dic 13:40 en Santiago a 80° de
  altura y azimut 1°; 21-jun 31,6°.
- **Fondo**: ESRI World Imagery (satélite) o vector oscuro OpenFreeMap; Noche: NASA Black Marble (VIIRS, GIBS) hasta
  que `data/cielo` publique su capa (se usa automáticamente si su id/nombre contiene viirs/luz/lumin).
- **Edificios**: Overture (`data/base/web/buildings.pmtiles`, Gran Santiago) dentro de su bbox y OSM (OpenFreeMap)
  fuera de él, cambiando según el centro de la vista. Color: realista, altura, uso (campo `class` de Overture) y
  "altura real vs permitida" (se activa cuando el pmtiles traiga `altura_permitida`/`altura_max`).
- **Sombras del proyecto**: casco convexo de la planta y su proyección según el sol (exacto para plantas convexas);
  se calculan también las de los edificios vecinos y las horas de sombra (8–20 h) que el proyecto agrega a cada vecino.

## Capas desde `data/<cat>/manifest.json`

Categorías: base, urbano, movilidad, ambiente, social, cielo, territorio (se releen cada 60 s y con ↻). Lectura
tolerante: lista en `capas` / `layers` o arreglo raíz; por capa `id`, `nombre`, `archivo` (o `archivo_web`, `file`,
`url`; relativo a `data/<cat>/` o a `data/<cat>/web/`), `tipo_geom` (point/line/polygon/raster), `campo` (o
`campo_color`), `unidades`, `disciplina` (normativa, movilidad, ambiente, social, riesgos, participacion, cielo,
tierra, base), `dominio` `[min,max]`, `categorias`, `agregacion` (`suma`/`promedio`), `source_layer`, `descripcion`,
`fuente`. PMTiles: geometría, source-layer y dominio salen de los metadatos (tilestats) si no vienen; ráster si el
tipo de tesela es imagen. Si no hay `disciplina`, se deduce por categoría y palabras clave (riesgo, inundación,
incendio… → Riesgos).

## Zonas e indicadores

Explorar: clic en comuna (o manzana si hay una capa visible con "manzana" en el id). Polígono y Radio dibujados.
Buscador: 346 comunas locales (`public/fallback/`, generado con `scripts/comunas_fallback.py` desde
`data/ambiente/raw/dpa`) y direcciones con Nominatim (1 consulta/s). El panel cruza la zona con **todas** las capas
vectoriales (las inactivas se cargan invisibles): conteos, sumas (polígonos ponderados por fracción dentro de la zona),
promedios, categorías; edificios (cantidad, altura media/máx., ocupación y constructibilidad aprox., histograma).

## Módulos de simulación (contrato `src/sim/contrato.ts`)

`src/sim-core.ts` descubre `src/sim/*/index.ts` con `import.meta.glob`, crea un `Contexto` por módulo
(`data(ruta)` → `/data/ruta`, escenario global, `panel()`, cliente What If) y llama `init()` con try/catch por módulo
(un módulo roto aparece atenuado con su error y no rompe el visor). La lista "Simulaciones · Estratos" activa un módulo
protagonista a la vez (`activar`). Controles globales abajo: fecha, hora (mueve la luz del sol), año 2014–2040 y A/B
(`Escenario.variante`, extensión opcional del contrato); se notifican con `alCambiarEscenario`.

**Columna**: herramienta *Sondear* (clic en cualquier punto), selección de zona (un pilar por comuna, máx. 12) o
proyecto → `leer()` de todos los módulos en paralelo (plazo 15 s c/u). Pilar `fill-extrusion` con una sección por
estrato sobre tierra (orden de `ESTRATOS`, alto ∝ nivel máximo, animación de crecimiento ease-out 700 ms, halo); los
estratos bajo tierra se dibujan como anillos en superficie. En el panel, el sondaje SVG (roca abajo, estrellas arriba)
y la lista de lecturas con valor, unidad, confianza (● medido ◐ modelado ○ estimado) y fuente; hover sincronizado con
el pilar. Cada módulo se lee una sola vez por selección (caché compartida); `ctx.lecturas(sel)` (extensión opcional
del contrato) entrega a un módulo las lecturas de los demás sin volver a leerlos. Tras cada selección se llama
`panel?()` del módulo protagonista. Verificado con los 8 módulos presentes (asamblea, barrio, boveda, cielo-comun,
fuego-aire, materia, normativa, subsuelo): todos cargan (`init` sin errores) y cada sondeo reúne lecturas de los 9
estratos (de roca a norma). Sondear desde lejos acerca a z15 antes de leer (los módulos usan teselas de edificios).
Con un comuna seleccionada hay un solo pilar; con un polígono dibujado, uno por comuna intersectada.

## What If Chile

`src/whatif.ts` define `WhatIfClient.simular(PropuestaProyecto) → ResultadoOpinion`. Con `VITE_WHATIF=1` sigue la
receta de `data/social/WHATIF_INTEGRACION.md`: `/api/muestra` por región → agentes de la comuna del proyecto (máx.
300) → `/api/corridas` con un texto del proyecto (altura, uso, sombras, contexto) → SSE hasta `fin`; agrega apoyo /
rechazo (p1 5–7 / 1–3) por edad, quintil y tenencia, y las voces. Pide confirmación porque tiene costo. Muestra las
advertencias y citas (INE Censo 2024, Casen 2024, CEP N° 96).

## Pendiente / límites conocidos

- Estadísticas de edificios y de capas PMTiles usan las teselas cargadas en pantalla (acercar a z13+ para edificios).
- El volumen del proyecto no oculta el edificio existente bajo su planta.
- En swiftshader (capturas) el fps es 1–2; en GPU real el mapa corre a 60 fps.

## Iteración 2 (orden, cámara y rendimiento)

- **Vista inicial**: siempre Santiago centro (z13,5, pitch 55). El hash de la URL solo se respeta con `?vista=hash`;
  `?intro=1` o el botón "✦ Ver Chile desde el espacio" hacen el vuelo desde el espacio.
- **Cámara del usuario**: nada la mueve solo. Cada módulo tiene escala natural (`ModuloSim.escala`, o la tabla `ESCALAS`
  de `sim-core.ts`); al cambiar de módulo, si el zoom está fuera de su escala se ajusta al borde más cercano sobre el
  ancla (selección actual o centro de la vista), y se recuerda la vista de cada módulo por ancla (ida y vuelta A→B→A
  restaura). Sondear acerca solo hasta z15 (nunca aleja); seleccionar comuna solo encuadra si hace falta y aleja como
  máximo 1,5 niveles; dibujar y proyectos no mueven la cámara. "↶ volver a mi vista" guarda las últimas 3 vistas
  previas a cualquier movimiento automático. Prueba: `node scripts/prueba_camara.mjs`.
- **Interfaz**: izquierda Simulaciones (nombre, estratos y pregunta en una línea) + "Capas de datos" en acordeón
  cerrado; derecha el resultado (3–4 cifras con chip de confianza, sondaje, lecturas y "ⓘ Método y fuentes"
  colapsado); abajo la línea de tiempo. Onboarding de 3 pasos que se cierra. Botón "Entrar ↓" cuando el módulo
  activo implementa `entrar` (durante la inmersión se ocultan los paneles y el mapa deja de repintar).
- **Scroll**: los paneles ya no se reconstruyen al recargar manifests, cambiar escenario ni al pasar el mouse.
  Prueba: `node scripts/prueba_scroll.mjs` (espera 65 s).
- **Rendimiento**: `node scripts/medir_fps.mjs [url] [salida.json] [módulo…]` (GPU real). Ver
  `capturas/iteracion2/fps_*.json` y `capturas/iteracion2/RESUMEN.md`.

## Shell NETEO (experiencia principal, `src/shell/`)

- El visor parte en **NETEO**: mapa 3D a pantalla completa en Santiago y una barra compacta con herramientas de selección (Punto, Polígono,
  Radio, Edificio), "Subir IFC", "Ejemplos" (Cerro Navia, IFC, Colina: solo atajos) y "Explorar datos", que abre el explorador de 9
  simulaciones de siempre (también con `?explorar=1`).
- Al seleccionar en cualquier lugar, la torre de estratos se levanta **ahí** (un solo pilar) y junto a la selección aparece "¿Qué hacer aquí?":
  Reestructurar / Optimizar (con edificio o IFC) / Armar. El panel derecho lleva un stepper discreto Diagnóstico · Encargo · Netear · Comparar ·
  Validar. Diagnóstico: torre + línea base (si hay) + chips de capas por eje (calor, verde, agua, riesgos, accesibilidad con Project Sidewalk,
  transporte, PRC, población). Comparar: tabla base/propuesta/Δ, "Mirar desde aquí" y divisor deslizante si la capa 3D expone `ponerCorte`
  (si no, interruptor Antes/Después). Validar: camino del permiso, vecinos (What If, corrida grabada) y exportar JSON/CSV.
- La escena del motor sale de `sim/neteo/escena_viva.ts` (`escenaDesdeSeleccion`) cuando exista; mientras, se usa la escena de ejemplo del modo
  con el aviso "Escena de ejemplo". La cámara solo se mueve cuando el usuario elige un ejemplo o "Ver la escena de ejemplo".
- Recorrido con GPU real: `node scripts/recorrido_neteo.mjs http://127.0.0.1:5218` (manzana de Ñuñoa) → `capturas/ux-neteo/`.
