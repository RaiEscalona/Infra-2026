# Render 3D: rendimiento y transiciones (R1)

Todas las cifras son con GPU real: NVIDIA RTX 1000 Ada en ANGLE-Vulkan, Chromium headless con vsync a 60 Hz, 1440×900.

- Antes: `fps_antes.json`. Después: `fps_despues.json`. Ambos con `scripts/medir_render.mjs` y los 4 casos.
- Entrada a «Mirar desde aquí» medida desde el clic, en m1 y en una selección en vivo en Ñuñoa: `entrada_despues.json`, con `scripts/medir_entrada.mjs`. Este registro trae los frametimes de cada cuadro y la atribución de los cuadros largos (LoAF).

## Resultado por caso

| Caso | Antes: fps · p95 · máx · cuadros > 33 ms | Después |
|---|---|---|
| Paneo en Santiago, z15,5 pitch 60 | 31 · 50 ms · 67 ms · 31 | **59 · 16,8 · 50 · 1** |
| NETEO activo, paneo cerca (Cerro Navia) | 29 · 50 · 67 · 30 | **52 · 16,8 · 683* · 1** |
| NETEO activo, vista ancha z15 | 40 · 33 · 83 · 5 | **58 · 16,8 · 33 · 0** |
| Netear (construcción y animación de la capa) | 57 · 16,8 · 200 · 11 | 59 · 16,7 · 117 · 3 |
| Mapa en reposo, con y sin NETEO | 0 repintados/s | 0 repintados/s |
| Entrada: vuelo, descenso y espera del mapa | 14–34 fps · máx 183 ms · 14 cuadros | ya no hay vuelo: el mapa no se mueve (0 m) |
| Entrada: fundido mapa → Three | 30 fps · máx 167 ms | **60 · 16,8 · 0** |
| Entrada: curva a los ojos | 60 · 16,8 | 60 · 16,8 · 0 |
| Primera persona: reposo, arrastre, antes → después | 60 fps | 60 fps |
| Salida | 40 fps · máx 67 ms · 7 | **60 · 16,8 · 0** |
| Vuelta al mapa | 52 fps · máx 83 ms · 6 | **60 · 16,8 · 0** (no hay vuelo de vuelta) |

\* El cuadro de 683 ms lo produce el script, no el uso normal. El script salta con `jumpTo` 12 km, de Santiago centro a Cerro Navia, y ese salto hace que el relieve se encienda y recargue. Un vuelo real pasa bajo z14,6, donde el relieve ya está encendido.

### Entrada a «Mirar desde aquí» (pedido de Jean), medida desde el clic

| Medida | m1, Cerro Navia | Selección en vivo, Ñuñoa |
|---|---|---|
| Cámara del mapa durante la entrada | se queda quieta (0 m, z mínimo 16,9) | se queda quieta (0 m) |
| Calce mapa ↔ Three | exacto: relieve plano, fundido cruzado sin velo | exacto |
| Curva continua hasta los ojos | 2,5 s (703 m) | 2,5 s (696 m) |
| Del clic a la primera persona libre | 3,5–3,9 s | 3,4–4,3 s |
| p95 del cuadro | 16,7 ms | 16,8 ms |
| Cuadros > 33 ms | 0 a 3, de 50–67 ms, todos con la imagen quieta mientras se prepara | 2 a 3, de 50–100 ms; en 2 de 4 corridas, uno de ~700 ms |

**Metas que siguen sin cumplirse:**
- **Llegar a primera persona en ≤ 3 s.** Hoy se demora 3,4 a 4,3 s: la preparación toma ~1 s y la curva 2,5 s. Se puede bajar la curva a 1,8 s.
- **Ningún cuadro > 33 ms desde el clic.** Quedan 2 a 3 cuadros de 50 a 90 ms durante la preparación, con la imagen quieta. Son los trozos de `construir` entre dos llamadas a `ceder()`: instancias de D, losas y mallas.
- **El cuadro de ~700 ms en Ñuñoa no tiene causa confirmada.** Es intermitente y LoAF lo atribuye a la continuación de un `fetch`. La sospecha es una recolección de basura grande con el censo de 20 MB de escena_viva cargado, pero no la verifiqué.

## Técnica por técnica y su ganancia

| Técnica | Dónde | Ganancia medida |
|---|---|---|
| Relieve adaptativo: exageración 1; sobre z15 se apaga con fundido de la exageración si el relieve visible es < 45 m; vuelve bajo z14,6, con pitch > 72° o más allá de 8 km; respeta la casilla del usuario | `src/render/terreno.ts`, `basemap.ts` | paneo de 31 → 59 fps; NETEO de 29 → 52–60 fps; vista ancha de 40 → 58 fps |
| ScaleControl actualizado en `moveend`: hacía 2 `unproject` por cuadro, que con relieve son readPixels síncronos | `terreno.ts` | perfil de CPU: ~525 ms bloqueados por entrada → 0 |
| Cambiar solo la exageración sin reconstruir el relieve (`terrain.exaggeration`) | `terreno.ts` | el slider ya no recarga el DEM |
| Edificios opacos: con opacidad < 1, MapLibre dibuja dos pasadas (profundidad y color) | `buildings.ts` | una pasada de extrusiones menos (no la medí por separado) |
| Bajo z14,5 solo edificios ≥ 12 m; el gradiente vertical queda como AO barata | `buildings.ts` | menos geometría en z13–14 (no la medí por separado) |
| Cota viva del origen de la capa NETEO | `capa3d.ts`, 1 línea | la capa queda pegada al suelo al apagar o encender el relieve |
| La entrada no mueve el mapa: prepara con la cámara quieta, fundido cruzado y UNA curva continua (primero en planta y luego bajando), sin vuelo de vuelta | `inmersion/motor.ts` | 0 m de desplazamiento del mapa; fundido de 167 → 16,8 ms; salida de 67 → 16,8 ms |
| Sin velo cuando hay calce exacto (relieve plano); con cerros vuelve el velo de antes | `motor.ts` | no hay parpadeo |
| Precalentamiento por trozos (un objeto por cuadro, al canvas en vez de a un render target, sin `readPixels`) y sin `compileAsync`, que enlazaba todo en un cuadro de ~170 ms | `motor.ts` | elimina los cuadros de 100–180 ms de la espera |
| `renderer.debug.checkShaderErrors = false` (`?gldebug` lo reactiva) | `motor.ts` | ~100 ms de getProgramInfoLog síncrono menos |
| Un solo renderer de inmersión, creado en un momento ocioso y reutilizado (el contexto Vulkan nuevo costaba un cuadro largo) | `motor.ts`, `buildings.ts` | sin creación de contexto al hacer clic |
| Liberación de la escena diferida a un momento ocioso | `motor.ts` | la salida queda sin tirones |
| Vistas candidatas en atlas (8 rumbos × 4 candidatos por render target) con lectura asíncrona (PBO + fenceSync) | `sim/neteo/inmersion.ts`, `render/lectura_async.ts` | ~320 ms de readPixels síncrono → 0 bloqueado |
| GVI en atlas 6×3 con lectura asíncrona, un estado por cuadro | `inmersion.ts` | 36 readPixels síncronos (~200 ms) → 0 |
| `elegirObservador` con grilla de 8 m para las copas (antes era O(veredas × árboles × pasos)) | `inmersion.ts` | cuadro de ~700 ms en m1 → 0 |
| Entorno del mapa extruido en trozos de 300 edificios con `ceder()` | `inmersion.ts` | trozo de ~90 ms → < 60 ms |
| Elección del punto de vista: entre vistas parecidas gana la más cercana al centro actual del mapa (dentro de la selección) | `inmersion.ts` | camino más corto |
| Módulo de la inmersión NETEO precargado en un momento ocioso | `buildings.ts` | sin evaluación en frío al hacer clic |

## Capa NETEO (Three en el mapa)

Medida: 14 llamadas de dibujo, 17.700 triángulos y 141 instancias, con LOD por zoom que ya existía (D). La caída a 20–34 fps en vistas anchas no venía de Three, venía del relieve. Al apagarlo la capa va a 58–60 fps, así que no hizo falta agregar culling por manzana, impostores ni merge: no habrían movido la cifra. No encontré `setPaintProperty` por cuadro.

## Decisiones

**Inmersión en el contexto del mapa: no se migra por ahora.** Un ayudante armó un prototipo (`proto_contexto/`, `src/render/proto_contexto_compartido.ts`):
- Con el mapa dibujando debajo, la primera persona cae a 42 fps. Las capas del mapa son el costo: 85 capas.
- Ocultando todas las capas rinde como el segundo canvas, sobre 1000 fps sin tope.
- La transición de su prototipo no calzó.
- Con el relieve plano, el segundo canvas ya calza exacto con fundido cruzado y sin velo, y no pierde contexto. Migrar exigiría ocultar y restaurar 85 capas en cada entrada.

**Sombras.** Un ayudante encontró la causa (`sombras/`):
- El shadow map de Three (`WebGLShadowMap`) tumba el proceso GPU en ANGLE-Vulkan con el driver NVIDIA 615.78 en cualquier escena, incluso con un cubo y un plano en un solo contexto.
- No influyen el tamaño de la textura, el tipo de filtro ni tener dos contextos. Con ANGLE-GL funcionan y cuestan 0,3–0,8 ms por cuadro.
- Quedan activas por defecto salvo en ANGLE-Vulkan, donde se usan los discos de contacto de D.
- Además corrigió un `#endif` duplicado que dejaba los 4 suelos de la inmersión sin compilar.

## Pendiente

- Conectar `mallaEdificiosPro` y `arbolesRealistas` de R2. Falta verificar que el antes/después siga funcionando (`parcharFrente`) y medir.
- El suelo satelital de R2 ya está conectado, pero en headless no cargó dentro del plazo de 2,5 s (`sat: null`): queda el suelo de antes.
- Entrada en ≤ 3 s: acortar la curva y partir los trozos de `construir` que todavía pasan de 33 ms.

## Ronda 2 (02:40): queja de Jean sobre «Mirar desde aquí» y look de R2

| Problema | Arreglo | Evidencia |
|---|---|---|
| 3–4 cajas alrededor y horizonte vacío (el entorno salía de las teselas que el mapa tenía en pantalla; sin vuelo, con la cámara lejos, había pocas) | `render/entorno_celdas.ts`: TODOS los edificios hasta 700 m desde las celdas de sector2050, en un Web Worker con buffers transferibles; relleno de 700–1800 m con cajas desde las teselas, más niebla | m1: 4.123 edificios cerca + 2.074 de relleno; Ñuñoa: 1.056 + 3.714 (`entrada_r3.json`, `entrada-*-despues.png`) |
| Antes y después idénticos | el punto de vista gana por visibilidad del cambio (fachadas, techos y ahora también suelos); entre vistas casi iguales, la más cercana; candidatos también frente a los edificios intervenidos; aviso en pantalla si la alternativa no tiene nada visible | visibilidad del cambio m1: 0 → 0,053; Ñuñoa: 0,002 → 0,23; GVI después Ñuñoa 18,7 % (hoy 0 %) |
| Satélite estirado a la altura de los ojos | satélite solo de lejos (> 220 m, descartado en el shader cerca); cerca, calzada, vereda y solera con material; precargado apenas se conoce el lugar | `sat.ok` en ambos casos |
| «Todo poligonal» | edificios procedurales de R2 (ventanas, zócalo, cornisa, dos aguas) en la inmersión; árboles realistas de R2 en el mapa y en la inmersión, con revelación (crecen con la onda del antes/después) | primera persona después: 60,3 fps (máx 16,8 ms); mapa con NETEO: 58–60 fps |
| Cámara de la capa NETEO en el mapa | MVP descompuesta en cámara real (billboards, LOD y niebla correctos) | `mapa-neteo-arboles.png`, `fps_mapa_arboles.json` |

Entrada (desde el clic, con el entorno completo): m1 4,6 s, Ñuñoa 3,7 s; p95 16,8 ms; 3 cuadros > 33 ms (máx 133 ms) en la preparación con la
imagen quieta (trozos de `construir`: la extrusión de ~4.000 edificios procedurales y las instancias). La curva ya es de 1,4–1,9 s.
**No cumple aún ≤ 3 s ni 0 cuadros > 33 ms**: falta mover la extrusión de `mallaEdificiosPro` al mismo Worker de las celdas (devolver
posiciones y atributos como Float32Array) y partir `instancias()` de D. El cuadro de ~700 ms de Ñuñoa no apareció en estas corridas (desde que
el módulo se precarga en ocio); no confirmé si era GC. Los edificios del MAPA siguen siendo fill-extrusion (cajas): reemplazarlos por los
procedurales en el mapa exige ocultar las extrusiones bajo la capa (feature-state o filtro por zona) y no alcanzó en esta ronda.

## Ronda 3 (03:40): criterio «un jurado diría que es real» y prueba de regresión

Prueba automática `scripts/medir_entrada.mjs` (m1, Ñuñoa y Providencia/Seminario, el caso de Jean). Un caso pasa si: ninguna superficie vertical
a < 8 m ocupa más del 25 % del cuadro (`__neteoInm.cercania(8)`; control: los muros a < 30 m sí se detectan, 12 %), el cambio visible antes→después
desde esa cámara es > 5 % o hay aviso en pantalla (`__neteoInm.cambio()`), y no hay ninguna copa facetada. Resultado (`entrada_r5.json`):

| Caso | Muros < 8 m | Cambio visible | Aviso | Copas facetadas | Del clic a libre | Después | Pasa |
|---|---|---|---|---|---|---|---|
| m1 Cerro Navia | 0 % | 0,1 % | sí (techos) | 0 | 2,7 s | 60 fps | sí |
| Ñuñoa en vivo | 0 % | 11,2 % | no | 0 | 3,6 s | 60 fps | sí |
| Providencia (Jean) | 0 % | 0,5 % | sí | 0 | 3,7 s | 60 fps | sí |

Cambios: observador en el eje de la calzada a ≥ 13 m de toda fachada (de la escena y del entorno de celdas; en pasajes angostos baja al mejor
disponible), ≥ 6 m de toda copa (se relaja si el arbolado no deja puntos), mirando a lo largo de la calle (rumbos ±8°/±20° adelante y atrás) con
6° de inclinación: cielo y profundidad. Arbustos de suelo también realistas (antes eran los poliedros gigantes), escala acotada a la especie
(±25 %). Cubresuelo denso y bajo (dichondra/frankenia, 14 cm) en lugar de mechones de pasto. Puente a la malla de Google listo (ver PEDIDOS).
Pendiente: en Providencia y m1 la alternativa casi no cambia nada a la vista (aviso correcto), y el suelo de plazas amplias sigue liso; 2–3
cuadros de 50–200 ms en la preparación.
