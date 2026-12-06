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

## Transición

1. El mapa vuela al punto (1,5 s) con la cámara inclinada a 74° en el sentido de la calle. El rumbo es el azimut con el
   horizonte urbano más bajo, calculado con `cielo-comun/calc.ts`.
2. El canvas de Three.js aparece con la misma pose de la cámara de MapLibre (fov, distancia y pitch convertidos a metros)
   y baja a los ojos en 2,4 s.
3. La mirada sube hasta 48° en 4,3 s, con easing, mientras el crepúsculo da paso a la noche real y se encienden las ventanas.
   Mientras tanto el mapa deja de repintarse (`pausarMapa` del núcleo, si existe).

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

## API del motor (para otros módulos)

`src/inmersion/motor.ts`:

```ts
entrarInmersion({
  map, lon, lat, ojo?: 1.7, rumbo?: grados, miradaFinal?: { alt, az }, duracionMirada?: s,
  construir: async (e: EscenaInmersion) => { /* agrega mallas a e.scene, UI a e.ui, e.alCuadro(cb) */ },
  alSalir?: () => void,
}): Promise<() => void>
```

`EscenaInmersion` trae `THREE`, `scene`, `camera`, `renderer`, `ui` (capa HTML: los controles llevan la clase `.inm-ui` para
recibir clics), `pj` (proyección local en metros), `mirada` (alt, az, fov), `progreso()` (de 0 a 1 en la fase de levantar la
mirada) y `alCuadro(cb)`. El marco del mundo es x este, y arriba, z −norte, con el origen en el suelo bajo el observador.

Piezas reutilizables:
- `entorno.ts`: `edificiosDelMapa`, `mallaEdificios` (ventanas procedurales), `relieve` (terreno y horizonte), `calles` y `suelo`.
- `cielo.ts`: `crearCielo` (bóveda, estrellas, planetas, Luna y constelaciones), `brilloNl` y `nelm`.

Ideas para otros módulos, sin implementar:
- **subsuelo**: `construir` con `ojo` negativo y un corte del terreno con capas de suelo y napa. Usa `relieve` y planos de corte.
- **fuego-aire**: noche en el borde urbano-forestal, con `relieve` y la vegetación como siluetas y el viento como partículas.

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
