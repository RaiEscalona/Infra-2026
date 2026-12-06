# Inmersión · pararse en la calle y mirar el cielo

Motor inmersivo en primera persona sobre el visor. El primer módulo que lo usa es **Cielo Común**
(`src/sim/cielo-comun/inmersion.ts`): bajas a la calle, a 1,7 m de altura, y miras el cielo real de esa noche en ese lugar,
con la contaminación lumínica que sale de los datos.

**Para el guion de la demo:** «Bajamos a una calle de Providencia a las once de la noche y levantamos la vista: se ven
2 estrellas de las ~270 que habría sin luz artificial. Ese cielo es el que midieron los vecinos con Globe at Night. Con un
clic apagamos la ciudad. Y en Vicuña, entre los cerros reales del Elqui, se ven 470 estrellas; sin luz serían 2.600 y
aparecería la Vía Láctea.»

## Cómo se usa

- **Desde la interfaz:** el núcleo llama `modulo.entrar(ctx, sel)` cuando el módulo lo implementa (botón «Entrar»; lo agrega el
  agente del visor). Devuelve la función para salir.
- **Para probar desde la consola:** `await __inmersion.entrar(lon, lat, { fecha: '2026-12-05', hora: 23, modo: 'hoy' | 'natural' | 'proyecto', constelaciones: true, proyecto })`.
  Ya adentro, `__inmersion.estado` expone `n`, `ponerModo`, `ponerHora`, `mirar(alt, az, fov)`, `constelaciones(on)`, `luz`, `sqmCenit` y `nelmHoy`.
- **Controles:** arrastrar para mirar, rueda para el campo de visión (12° a 100°), Esc o «Salir» para volver. Al salir, el mapa
  queda en la misma vista que tenía antes de entrar.
- **Interfaz:** arriba, el lugar, la fecha y la hora. Abajo, la cifra de estrellas visibles, el interruptor
  hoy / sin luz artificial / proyecto A o B, la hora de la noche (19:00 a 06:00) con time-lapse, y las constelaciones con nombres
  en español. La fuente y la confianza de cada cifra van en letra chica, abajo a la derecha.

## Transición (motor.ts)

Todo ocurre en un solo hilo, que nunca se congela, y en un único `requestAnimationFrame`. La fase actual queda en
`__inmersion.fase`.

1. **vuelo.** El mapa desciende al punto con `easeTo` y easing, mientras crece el pitch. En paralelo el módulo arranca
   `construir()` y precarga Three.js, el catálogo, la textura de la Vía Láctea y las teselas del relieve.
2. **descenso.** Cuando el módulo llama `ojoEn()`, el mapa sigue bajando hasta la pose de entrega: centro en el
   observador, zoom 17,6, pitch 74 y rumbo de la calle. No se usa más zoom ni más inclinación porque, con el relieve
   activo, MapLibre se cuelga o mete la cámara bajo el suelo; lo medí. Mientras tanto, el módulo arma las mallas en trozos
   con `await e.ceder()`, que usa requestIdleCallback.
3. **espera.** Si la escena aún no está lista, el mapa orbita lento, sin quedar congelado, y a los 2 s aparece «preparando
   el cielo». Los shaders se compilan con `renderer.compileAsync` y las texturas se suben con `initTexture` antes de mostrar
   nada, así que nunca se ve un cuadro a medio construir.
4. **fundido.** La cámara de Three se calcula con el transform de MapLibre en ese cuadro: `cameraToCenterDistance`, metros
   por píxel del zoom, pitch, rumbo y fov. Three dibuja esa misma vista y se funde encima del mapa en 0,7 s. Después el mapa
   se pausa.
5. **primera persona.** Una sola curva: la posición baja a los ojos (s1, easeInOut) y, solapada, la mirada sube al cielo
   mientras anochece (s2, easeSine). No hay pausas entre ambas.
6. **libre.** Se dibuja solo cuando cambia la cámara o la escena (los callbacks devuelven `true`). En reposo se dibuja a
   30 Hz, solo por el centelleo, que corre en la GPU con `uTiempo`.
7. **salida.** Es la misma secuencia al revés: Three sube a la pose de entrega, el mapa se pone en esa cámara, se dibuja,
   Three se desvanece y el mapa vuela de vuelta a la vista anterior.

**Medición** (GPU real con Vulkan, 1600×900; `scripts/inmersion/medir.mjs`). Los registros completos están en
`visor/capturas/inmersion/frametimes/antes.json` y `despues.json`.

| Fase | Antes (p50 / p95 / máx, ms) | Después (p50 / p95 / máx, ms) | Cuadros dibujados por Three |
|---|---|---|---|
| Primera persona y mirada | 16,7 / 16,8 / 267 (19 cuadros > 33 ms en la entrada) | 16,7 / 16,8 / 33 (0 cuadros > 33 ms) | 411 en 411 cuadros |
| Libre (reposo y arrastre) | 16,7 / 16,7 / 67, dibujando siempre a 60 Hz | 16,7 / 16,8 / 67 | 330 en 608 cuadros (bajo demanda) |
| Salida | máx. 150 | máx. 83 | — |
| Vuelo y descenso del mapa | (no existían) | 16,7–50 / 33–83 / 83 | — |
| Fundido | — | 16,7 / 67 / 333 | — |

El tirón de unos 300 ms del fundido es el primer cuadro de Three: subida de la textura de 4k y de los buffers. Ocurre
con el mapa quieto, así que en las capturas no se nota. Los cuadros de 33 a 50 ms del descenso son del propio MapLibre a
baja altura, con relieve y edificios 3D, más los trozos de construcción.

Cuadros revisados: `visor/capturas/inmersion/transicion-00..17.png` (entrada) y `salida-00..07.png` (salida).

**Precalentamiento (después del primer cierre).** Mientras el mapa baja, el motor compila los shaders con `compileAsync`,
sube las texturas con `initTexture` y dibuja un cuadro completo a un render target oculto de 1×1, más uno en el canvas aún
oculto. Con eso el fundido bajó de un máximo de 333 ms a uno de 67 ms, medido con capturas en curso, que agregan tirones.
El trabajo se movió a la espera, con un cuadro de unos 200 ms mientras el mapa está quieto.

**Calce de cámara en el fundido.** `scripts/inmersion/fundido.mjs` fotografía el último cuadro del mapa y el primero de
Three con la misma cámara:
- `fundido-mapa.png`: último cuadro del mapa.
- `fundido-three.png`: primer cuadro de Three.
- `fundido-three-realzado.png`: el mismo cuadro con más brillo, para comparar.
- `fundido-superpuesto.png`: los dos mezclados al 50 %.
- `fundido-bordes.png`: bordes del mapa en rojo y de Three en verde.

La pose se lee del transform de MapLibre: centro, zoom, pitch, rumbo, `cameraToCenterDistance` y fov de 36,87°. Coincide
con `transform.cameraPosition`: la cámara queda 120,6 m sobre el suelo del centro y unos 425 m detrás de él.

**Cierre del fundido (decisión).** La costura entre el mapa y Three se cubre con un velo azul noche. El velo se cierra
en 175 ms, Three aparece detrás, el mapa deja de dibujarse en ese momento y el velo se abre en otros 175 ms. La salida usa
el mismo velo. Se lee como un parpadeo deliberado al caer la noche, no como un salto. Lo que se probó y se descartó:
- Llevar la exageración del relieve del mapa a 1,0 durante el descenso: `setTerrain` por pasos deja el mapa negro y a unos
  5 fps mientras recarga el relieve.
- Un desenfoque CSS del canvas: costaba unos 50 ms por cuadro en el compositor.

Medición sin capturas en paralelo, con la máquina cargada por otros agentes (load average de 17):

| Fase | Mediana | Máximo | Cuadros sobre 50 ms |
|---|---|---|---|
| Fundido | 16,7 ms | 150 ms | 3 de 33 |
| Primera persona | 16,8 ms | 16,8 ms | 0 |
| Libre | 16,8 ms | 16,8 ms | 0 |

El registro está en `frametimes/final.json`.

**Pendiente: el calce no es píxel a píxel.**
- Las torres lejanas caen en las mismas columnas de pantalla.
- En el primer plano, el mapa muestra edificios grandes junto a la cámara que en Three no calzan.
- Sospechas: el relieve del mapa va exagerado 1,3× y el suelo local de Three es plano; o faltan huellas cerca de la cámara
  de entrega (el radio de edificios ya subió a 850 m).


## Qué es medido, modelado o estimado

| Elemento | Confianza | Fuente y método |
|---|---|---|
| Edificios: huella y altura | medido o estimado según la fuente | Overture (`data/base/web/buildings.pmtiles`) u OSM, desde las teselas que el mapa ya cargó, en un radio de 460 m |
| Relieve hasta 30 km | medido | AWS Terrain Tiles (terrarium, z10, unos 130 m por píxel). Incluye la curvatura terrestre con refracción k = 0,13 |
| Horizonte que tapa estrellas | modelado | `cielo-comun/calc.ts` (trazado de rayos, 1°) sobre los mismos edificios, combinado con el horizonte del relieve |
| Posición de las estrellas | medido | Catálogo Yale (BSC5, V ≤ 6,5) en J2000. Tiempo sidéreo de `calc.ts`. No incluye la precesión (unos 0,36° en 2026) |
| Luna (posición, fase), Sol y planetas | medido (efemérides) | astronomy-engine 2.1.19 (CDN), topocéntrico |
| Vía Láctea | medido (imagen) | NASA SVS *Deep Star Maps 2020* (Gaia DR2), en dominio público. Ver `data/inmersion/LICENCIA.md` |
| Brillo del cielo de hoy en el cenit | **medido** donde hay datos; si no, **modelado** | Si hay al menos 5 lecturas SQM de Globe at Night a menos de 3 km, se usa su mediana. Para años posteriores a 2024 se escala con la tendencia VIIRS del modelo. Si no hay lecturas, se usa la ley de Walker (1977) sobre la luz VIIRS por celda del módulo boveda, calibrada con 286 SQM de Globe at Night (C = 0,383). La interfaz dice cuál de los dos se usó y muestra el otro |
| De dónde viene el resplandor | modelado (la forma es estimada) | Aporte por azimut de las celdas a más de 8 km. Su perfil en altura es un supuesto: crece unas 3× hacia el horizonte cuando la luz es cercana y se concentra bajo los 15° cuando es lejana |
| Brillo natural y lunar del cielo | modelado | Krisciunas y Schaefer (1991, PASP 103:1033). Natural: 22,0 mag/arcsec² en el cenit (Falchi et al. 2016) |
| Magnitud límite | **estimado** | `NELM = 7,93 − 5·log10(10^(4,316 − SQM/5) + 1)` (Unihedron, derivada de Schaefer 1990). No se pudo calibrar con Globe at Night, porque su `mag_limite` sale del mismo SQM; ver `data/inmersion/calibracion_nelm.json`. Se aplica por dirección, con el brillo local del cielo |
| Extinción | estimado | 0,2 mag por masa de aire (valor típico en V). Masa de aire de Kasten y Young (1989) |
| Ventanas encendidas y luminarias | ilustrativo | Fracción de ventanas encendidas según uso (Overture `class`) y hora, como supuesto. Luminarias cada 28 m en las calles de OSM |
| Cifra «Ves N de las ~M» | modelado | Estrellas sobre el horizonte urbano y el relieve, con V + extinción menor que la magnitud límite local. M se calcula igual, pero sin brillo artificial |

**Modelo contra mediciones (SQM de Globe at Night a menos de 3 km), con fecha 5 de diciembre de 2026 a las 23:00:**

| Lugar | Modelo | Globe at Night | Estrellas visibles hoy | Sin luz artificial |
|---|---|---|---|---|
| Providencia (eje de una calle entre torres) | 16,9 mag/arcsec² | 17,25 (n = 11) | 2 | ~274 |
| Santiago centro (calle junto a la Plaza de Armas) | 18,1 | 17,0 (n = 10) | 30 | ~1.838 |
| Vicuña (plaza) | 19,5 | 19,5 (n = 24) | 469 | ~2.649 |

Con una torre de 120 m a 45 m en Providencia, en una prueba anterior en la que el observador estaba en la vereda, las estrellas
visibles bajaban de 11 a 8, y sin luz artificial bajaban de 543 a 294.

En el centro, el modelo da un cielo 1,1 mag más oscuro que lo medido. Por eso se usa la medición donde existe.

La Luna cambia mucho el resultado. El 20 de diciembre a las 23:00, con la Luna al 87 %, en Vicuña quedan 246 estrellas
visibles, y sin luz artificial serían 462.

## Geometría de los edificios

- **Una sola versión por edificio.** `querySourceFeatures` devuelve el mismo edificio desde teselas de varios zoom, y las de
  zoom bajo vienen simplificadas, lo que producía cuñas falsas. Por cada id de Overture se conserva solo el zoom más alto
  cargado. Las huellas de OSM no tienen id, así que de ellas se usan solo las teselas del zoom máximo.
- **Teselas.** Cada pieza se recorta a su tesela (Sutherland–Hodgman), porque las teselas traen un búfer que se solapa con la
  vecina. Las piezas repetidas se descartan y no se levantan muros en las líneas de corte.
- **Patios y triangulación.** Los patios (huecos) se triangulan con `ShapeUtils.triangulateShape` y tienen sus propios muros.
  El anillo exterior va antihorario y los patios horarios, así que la cara visible de cada muro queda hacia afuera.
- **Observador.** Se ubica en el eje de la calle de OSM más cercana (a menos de 60 m), fuera de toda huella y del proyecto, y
  mira a lo largo de la calle, en el sentido con el horizonte más bajo.

## Rendimiento

- Las estrellas son un solo `Points` con shader. Su posición, magnitud límite, extinción y centelleo se calculan en la GPU con
  una matriz ecuatorial→mundo, así que mover la hora no reconstruye geometría.
- Los edificios se fusionan en una malla y las ventanas se generan en el fragment shader, sin texturas. A distancia, la grilla
  se reemplaza por su promedio para evitar muaré.
- El relieve es una malla polar de unos 25 mil triángulos.
- La bóveda, las estrellas y la Luna no escriben profundidad y se dibujan primero, así que los edificios y los cerros las tapan
  sin conflictos de precisión.

## API del motor (para otros módulos, NETEO incluido)

`src/inmersion/motor.ts`:

```ts
const salir = await entrarInmersion({
  map, lon, lat,
  ojo?: 1.7,                       // altura de los ojos (m)
  rumbo?: number,                  // azimut estimado para el primer vuelo; el definitivo llega con ojoEn
  miradaFinal?: { alt: 48, az? },  // hacia dónde termina mirando (por defecto, a lo largo de la calle)
  duracionMirada?: 4.2,            // s de la subida de la mirada
  rapido?: boolean,                // pruebas: transiciones a un cuarto del tiempo
  construir: async (e: EscenaInmersion) => {
    await e.teselas();             // el mapa llegó al punto y cargaron las teselas de edificios y calles
    // ...consultar edificios y calles, decidir dónde se para la persona...
    e.ojoEn(x, z, rumboCalle);     // desbloquea el descenso del mapa: llamarlo lo antes posible
    await e.ceder();               // entre trozos pesados (mallas, horizontes, relieve)
    e.scene.add(...);              // nada se ve hasta que construir termina y los shaders están compilados
    e.alCuadro((t, dt) => { /* animar uniforms */ return huboCambio; });
  },
  alSalir?: () => void,
});
```

`EscenaInmersion` trae lo siguiente:
- `THREE`, `scene`, `camera`, `renderer`.
- `ui`: capa HTML; los controles llevan la clase `.inm-ui` para recibir clics.
- `pj`: proyección local en metros.
- `mirada`: alt, az y fov.
- `progreso()`: va de 0 a 1 mientras la mirada sube; sirve para el crepúsculo, las ventanas, etc.
- `alCuadro(cb)`: el callback devuelve `true` si hay que dibujar.
- `sucio()`: pide un cuadro nuevo.
- `ojoEn(x, z, rumbo)`, `teselas()`, `ceder()`, `salir()`.
- `antesDespues(antes, despues, { duracion, radio })`.

El marco del mundo es x este, y arriba, z −norte, con el origen en el suelo del punto elegido.

### Interruptor antes/después (para NETEO)

`e.antesDespues(antes: Mesh[], despues: Mesh[], { duracion = 2.8, radio = 500 })` hace avanzar un frente circular desde
los ojos del observador hasta `radio` metros. Por donde pasa el frente desaparece `antes` y aparece `despues`, con un
borde lila. Para volver, se llama otra vez con los argumentos invertidos. Devuelve una promesa que resuelve al terminar.
Los materiales participan si exponen los uniforms `uFrente`, `uLado` y `uCentro` e incluyen `FRENTE_GLSL`
(`entorno.ts`): llaman `float borde = frente(posMundo);` al inicio del fragment shader, que descarta según el lado, y suman
`borde` al color. `mallaEdificios` ya los trae, así que los edificios «antes» y los modificados «después» funcionan sin
cambios. La vegetación (árboles y techos verdes, instancias del agente D) solo tiene que agregar esos tres uniforms y la
llamada a `frente()` en su shader. Si su material es de MeshStandard, eso va en `onBeforeCompile`. La vegetación no está
implementada aquí.

Piezas reutilizables:
- `entorno.ts`: `edificiosDelMapa`, que deduplica por zoom y tesela y recorta al borde de la tesela.
- `entorno.ts`: `mallaEdificios`, con ventanas en el shader y soporte del frente.
- `entorno.ts`: `relieve(THREE, lon, lat, ojo, rMax?, elevP?)`, al que se le puede pasar la elevación precargada con
  `elevaciones()`.
- `entorno.ts`: `calles` (también devuelve `ejes`), `suelo` y `FRENTE_GLSL`.
- `cielo.ts`: `crearCielo` (acepta `texVL` ya cargada), `brilloNl` y `nelm`.

## Verificación

- Typecheck limpio (`npm run typecheck`). Se mantienen 60 fps con GPU (Vulkan, NVIDIA) en los tres lugares, medidos con `requestAnimationFrame` durante 3 s.
- Capturas con GPU real (`GL=vulkan`) en `visor/capturas/inmersion/`: Providencia, Vicuña, Santiago centro, la secuencia de la
  transición (`transicion-*.png`) y el proyecto.
- Script: `scripts/inmersion/capturas.mjs`. Usa su propio vite en el puerto 5199, lanzado con `scripts/inmersion/vite5199.sh`,
  sin HMR y con `src/inmersion/vite.verif.config.ts`.

## Limitaciones

- **Error del visor al volar dos veces al mismo lugar (no es de la inmersión).** Se reproduce sin entrar: `flyTo` a un punto a
  z17,6, `jumpTo` de vuelta y otro `flyTo` al mismo punto. En el segundo vuelo `querySourceFeatures` y `queryRenderedFeatures`
  devuelven 0 edificios, y el mapa tampoco los dibuja. Mientras el núcleo no lo arregle, la inmersión fuerza cuadros, reintenta
  durante unos 3 s y, si sigue en 0, usa las huellas de antes del vuelo, que pueden venir de un zoom más bajo y más
  simplificadas. En ese caso también faltan las luminarias.

- Los edificios salen de las teselas cargadas. Si el mapa no cargó una zona, esa zona no aparece. Para mitigarlo, se unen las
  huellas de antes y de después del vuelo.
- El terreno a menos de 250 m se aplana, para que la calle no quede bajo el suelo. El relieve tiene unos 130 m de resolución.
- La magnitud límite y el perfil del resplandor sobre el horizonte son estimados. La cifra principal depende de ellos.
- No hay nubes, ni humedad o polvo variables, ni adaptación del ojo a la oscuridad.

## F4 (QA4, 06-12)
- `esc.entorno(promesa)`: condición «entorno listo». El fundido espera `construir` y todas las promesas registradas (máx. 9 s).
  NETEO registra la carga de la ciudad R3 para la pose de los ojos (antes se pedía con la cámara en el origen y la calle
  aparecía después de entrar).
- `esc.avance(f, rótulo)`: avance real del módulo. El motor muestra UNA barra en toda la preparación: parte en 0, sube de forma
  continua (curva de tiempo como piso), nunca baja, tope 97 % y 100 % solo en el cuadro del fundido. `render/barra.ts` cuenta
  la malla relativa a lo que había al empezar.
- Precalentamiento por tandas (12 ms por cuadro), resolución adaptativa en `libre` (1,75 → 0,75 según el tiempo de cuadro) y
  liberación completa de referencias al salir (`scene.clear()`, callbacks, `__inmersion.escena`).
- NETEO: vista dron inmediata con respaldo procedural; la malla real solo se muestra si queda nítida (aviso con % hasta 12 s,
  cambio con fundido si llega nítida antes de 45 s).
