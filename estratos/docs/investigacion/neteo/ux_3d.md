# NETEO · experiencia, visor 3D y UX

Diseño de cómo cambia el visor (Chile3D · Estratos) para el pivote NETEO. Todavía no hay implementación: aquí van las decisiones,
los flujos, la coreografía y el presupuesto. El mockup está en `scripts/neteo/mockup/` (3 pantallas a 1440×900 sobre capturas reales
del visor en Renca). El guion de demo está en `guion_demo.md`.

Cifras: toda cifra marcada **[dato]** sale de `data/` (fuente al lado). Lo marcado **[ejemplo]** es un valor de maqueta para mostrar
la interfaz: el motor de NETEO todavía no lo calcula y no puede aparecer así en la demo.

---

## Ejes decididos por el equipo (mandan sobre el resto del documento)

1. **La inmersión es EL modo para ver el antes y el después.** Se conserva la forma actual: mapa 3D y botón **"Mirar desde aquí"**
   (hoy "Entrar ↓", `entrarInmersion`), que baja a primera persona. Ahí adentro vive el interruptor **ANTES / DESPUÉS**: al cambiarlo,
   la transformación se anima *alrededor del observador* (fachadas que se visten, árboles que brotan, techos que se cubren, pavimento
   que cambia), y se puede caminar o mirar. El cielo y la contaminación lumínica siguen como capa: una reforma con luz cálida de
   2.700 K y apantallada cambia las estrellas visibles, y eso se cuenta con la cifra de Cielo Común. El divisor deslizante aéreo (§2.8)
   queda como apoyo para la vista de pájaro; la experiencia principal es la de la calle (§2.10).
2. **IFC/BIM es entrada de primera clase** para "edificio / plano / proyecto" (pedido de Rai: así se arman las estructuras). Flujo:
   subir el IFC → verlo como volumen real en el mapa → **ubicarlo y rotarlo** (casi siempre hay que hacerlo: Revit trae Boston por
   defecto) → validar contra el terreno, los vecinos y la normativa → Netear (mejorarlo) → Mirar desde aquí. Detalle en §2.2 B. La
   ingesta con web-ifc ya funciona en 35–50 ms por archivo (`_borrador_ingesta.md`).

---

## 0. La idea en una línea

**No demoler, transformar.** El usuario elige un lugar, escribe qué no se puede tocar y qué le importa, aprieta **Netear** y ve cómo
la ciudad que ya existe se transforma en 3D, fase por fase, hasta que su balance de carbono llega a cero. Luego camina adentro.

Cambios respecto del visor actual (`visor/src/main.ts`, `sim-core.ts`, `project.ts`, `inmersion/`):

| Hoy | Con NETEO |
|---|---|
| Explorar / Sondear / Polígono / Radio / Proyecto (barra derecha) | Se agrega un sexto modo, **Netear**, que agrupa las tres entradas. Los demás quedan iguales |
| Panel izquierdo: 8 simulaciones | NETEO se vuelve el módulo protagonista. Las simulaciones pasan a ser **capas de validación** del resultado (calor, aire, sombra, cielo, opinión, norma) |
| Panel derecho: sondaje de la roca a las estrellas | Panel derecho en 3 estados: **Encargo** (restricciones + objetivos) → **Alternativas** (3 tarjetas de Pareto) → **Detalle** (marcador + porqué) |
| Línea de tiempo: fecha, hora, año, A/B | Se mantiene. A/B pasa a ser **Antes / Después** con divisor deslizante. El año recorre la transformación (2026 → año en que se netea) |
| Proyecto = prisma lila `fill-extrusion` | Proyecto = escena Three.js con fachadas, techos, árboles y agua (formato `neteo-escena/0.1`, ya en `data/neteo/escena_base_*.json`) |
| Inmersión: calle de noche, mirar estrellas | Misma inmersión, con la escena transformada adentro, de día o de noche, y la sombra de los árboles en el suelo |

---

## 1. Referencias de interfaz (solo patrones; no se copia estética ni assets)

| Referencia | Patrón que tomamos | Cómo lo usamos |
|---|---|---|
| **Autodesk Forma** (ex Spacemaker) | Análisis "en vivo" pintado sobre la escena (sol, viento, ruido, microclima) con una leyenda única; propuestas como variantes lado a lado con métricas en tarjetas | Cada capa de validación (calor, sombra, aire) se pinta sobre la escena con la rampa de su estrato; las alternativas en tarjetas con 4 métricas iguales |
| **Sidewalk Labs Delve** | Generación de *muchas* opciones y un **gráfico de dispersión de Pareto** donde cada punto es un diseño; filtrar por objetivo; "favoritos" | Mostramos solo 3 tarjetas (equilibrada, máximo clima, mínimo costo), pero detrás hay un mini-diagrama del frente con los puntos descartados en gris |
| **TestFit** | Restricciones como parámetros que se mueven con sliders y el resultado se recalcula al instante; tabla de rendimiento siempre visible | Chips editables: tocar un chip abre su slider o lista. Al cambiar uno, la alternativa activa se recalcula y el marcador se mueve con animación |
| **Giraffe** | Dibujar y subir geometría directo sobre el mapa; "propiedades" de cada objeto en un panel lateral; capas por uso con colores | Entrada 2 (subir IFC/DXF/imagen o dibujar) y el "porqué" al hacer clic en un objeto |
| **URA Space / Virtual Singapore** | Contexto normativo sobre el 3D: altura permitida como volumen fantasma, uso de suelo por parcela, plan maestro consultable por punto | "Normativa" como volumen fantasma (rojo, estrato norma) que muestra el máximo legal alrededor de cada edificio; el resultado nunca lo atraviesa |
| **Comparadores antes/después** (juxtapose, sliders de imágenes satelitales, Google Earth timelapse) | Un divisor arrastrable; tecla para alternar; etiqueta de fecha a cada lado | Divisor vertical en 3D real (dos escenas recortadas por un plano de corte, no dos imágenes) |
| **Cities: Skylines** | Vistas de información (info views) que recolorean la ciudad entera por un indicador; ciclo día-noche; el "chirper" con la reacción de la gente | Info views = capas de validación. La reacción de la gente = What If Chile (voces breves al final) |
| **Townscaper** | Construcción que **crece con rebote suave** y se acomoda al vecino; cero menús; sonido y animación premian cada clic | El crecimiento de jardineras, pérgolas y techos verdes con un pequeño *overshoot* (ease-out-back, 1,05 → 1,0) y escalonado por distancia |
| **Terra Nil** | Renaturalizar como **ola que se expande**: el suelo cambia de color desde un punto, la vegetación brota con retraso por celda, el agua aparece y la fauna llega al final como recompensa; la UI muestra condiciones que se van cumpliendo | La fase "crecer" es una ola desde los puntos de intervención; el suelo pasa de gris a ocre a verde; al final aparecen aves/insectos como partículas y el marcador de biodiversidad sube |

Lo que **no** tomamos: estética caricaturesca, interfaz de juego con monedas, puntos o logros. El tono es el de ESTRATOS: oscuro, lila,
monoespaciada, cifras con confianza.

---

## 2. Flujo de usuario

### 2.1 Arquitectura de estados

```
Explorar ──► [Netear] ─► Entrada (zona | edificio/plano | terreno)
                          │
                          ▼
                       Encargo: restricciones (texto + chips) + objetivos (pesos)
                          │  botón NETEAR
                          ▼
                       Reconstrucción animada (4 fases, ~12 s, saltable con Espacio)
                          │
                          ▼
                       Alternativas: 3 tarjetas de Pareto  ◄──── editar chip / peso (recalcula)
                          │  elegir una
                          ▼
                       Detalle: marcador de neteo + Antes/Después + porqué por objeto
                          │                         │
                          ▼                         ▼
                   Entrar ↓ (inmersión)     Validar: What If (gente) · Normativa (norma)
```

Una sola regla de cámara (la de la iteración 2): **nada mueve la cámara sin que el usuario lo pida**, salvo dos excepciones anunciadas:
el encuadre al confirmar la entrada (una vez) y la transición de "Entrar".

### 2.2 Las tres entradas

**A. Zona existente (seleccionar en el mapa).**
- Reutiliza las herramientas que ya existen: clic en manzana (capa con "manzana" en el id), Polígono y Radio.
- Al confirmar: la zona queda con borde lila, el resto del mapa baja a 35 % de opacidad (regla "una capa protagonista").
- Tope: 1 a 12 manzanas (aprox. 25 ha). Más que eso, el panel ofrece "elegir manzanas representativas" para no prometer un render que
  no podemos sostener (ver presupuesto §3.6).
- El panel muestra el diagnóstico inmediato con lo que ya hay en `data/`: temperatura superficial (Landsat verano 2025-26), % verde
  (NDVI ≥ 0,3), m² de verde por habitante, PM2,5, pobreza, población del Censo 2024 y edificios (Overture). **Esto es la "foto de
  partida" del marcador.**

**B. Edificio o plano (IFC/BIM primero).**

*B.1 IFC / BIM: el camino principal.* Cinco pasos en una barra de progreso del panel (`1 Subir · 2 Ubicar · 3 Validar · 4 Netear · 5 Mirar`):

1. **Subir.** Arrastrar el `.ifc` sobre el mapa o el panel. `import()` diferido de web-ifc (~1,15 MB gzip, solo cuando hay archivo) en
   un worker. Mientras procesa (35–50 ms en archivos chicos; un IFC real de 50–200 MB tarda más: barra con conteo de elementos), se
   muestra la ficha: esquema (IFC2X3/IFC4), autor, pisos, n.º de muros/losas/techos/espacios, unidades. Errores conocidos se explican
   en voz de usuario: "este archivo trae dos unidades de largo; usamos la del proyecto (metros)"; "1 espacio parece una viga mal
   clasificada" (los hallazgos de `_borrador_ingesta.md`).
2. **Ubicar.** Detectar si hay georreferencia válida (`IfcMapConversion` en IFC4; `IfcSite.RefLatitude/RefLongitude` en IFC2X3).
   - Si el sitio cae en Boston (valor por defecto de Revit, ~42,21 N −71,03), o fuera de Chile, o no hay: aviso ámbar
     **"Este modelo no sabe dónde está (Revit lo deja en Boston). Ubícalo tú."** y el modelo aparece **flotando bajo el cursor**,
     en lila translúcido, con su huella proyectada en el suelo.
   - Controles de colocación sobre el mapa (patrón Giraffe/Forma): clic para soltar; **manija circular de rotación** alrededor de la
     huella (paso de 1°, con `Shift` libre, imán a 0/90° respecto de la calle más cercana de OSM); flechas para mover de a 0,5 m;
     campo numérico "norte del proyecto" que se rellena con `TrueNorth` si viene. **Imán a predio**: si la huella queda a < 3 m de un
     borde de manzana/predio, se alinea.
   - Si el IFC sí trae georreferencia, se coloca solo con una animación de aterrizaje de 600 ms y un chip "ubicación del archivo ●".
   - Opción "**reemplaza a este edificio**": clic en un edificio de Overture bajo la huella; ese edificio se oculta (resuelve el
     pendiente "el volumen del proyecto no oculta el edificio existente").
3. **Validar.** Al soltar, chequeos instantáneos con semáforo en el panel, cada uno con su fuente y confianza:
   - escala plausible (el edificio mide entre 3 m y 300 m; si no, sugerir mm↔m);
   - choca o no con vecinos (huellas de Overture) y deja o no la vereda;
   - altura y rasantes contra la normativa del predio (módulo `normativa`; volumen fantasma rojo);
   - sombra a vecinos (`computeProject`, horas de sombra 8–20 h);
   - cota del terreno (apoyado en el DEM, sin flotar ni enterrarse).
   El botón "Netear" se habilita cuando no hay rojos (los ámbar se aceptan con un clic).
4. **Netear.** Igual que en la zona, pero las intervenciones operan sobre los **elementos BIM**: muros de cara N/O → fachada
   biofílica o celosía; IfcRoof/losas de techo → techo verde o solar; muros cortina → protección solar; espacios en planta baja →
   jardín de lluvia o permeabilidad. Cada cambio guarda el GUID del elemento IFC, así se puede exportar como **propuesta de cambios por
   elemento** (CSV/BCF) para que el arquitecto la abra en Revit. (Exportar un IFC modificado completo queda fuera del alcance.)
5. **Mirar desde aquí.** Entrar a la calle frente al edificio y alternar ANTES/DESPUÉS (§2.10).

*B.2 Otros caminos para la misma entrada:*
  1. **DXF** (polilíneas cerradas = huellas; texto con "P" o "pisos" = altura; capa con "arbol" = árboles existentes).
  2. **Imagen** de un plano (foto o PDF rasterizado): se muestra encima del mapa con 3 puntos de anclaje que el usuario arrastra
     (mover, rotar, escalar) y luego se calca la huella (dibujar).
  3. **Dibujar**: la herramienta Polígono existente + "pisos" con la rueda del mouse sobre el volumen (patrón TestFit).
- Alternativa más rápida: **clic en un edificio existente** del mapa → "mejorar este edificio" (usa la huella y altura de Overture).
- Si el archivo no trae georreferencia, se pide el punto (clic en el mapa) y el norte (arrastrar flecha).

**C. Terreno vacío.**
- Clic en un sitio o dibujar el predio. Pregunta mínima: **¿cuántas estructuras?** (1–20, stepper) y **¿para qué?** (vivienda,
  equipamiento, mixto). Opcional: superficie a construir.
- El sistema genera masas que cumplen la normativa del predio (módulo `normativa`) y las "netea" igual que en A y B.

### 2.3 Panel de encargo: restricciones en lenguaje natural + chips

Arriba, un campo de texto grande con placeholder en voz de vecino:
> *"Quiero bajar el calor de estas cuadras sin tocar las calles ni demoler casas. Tenemos 800 millones y casi nada de agua."*

Al escribir (o dictar), un intérprete (LLM con salida JSON validada contra un esquema cerrado) convierte la frase en **chips**. El texto
no manda: mandan los chips, que se ven y se editan. Si el intérprete no entiende algo, lo deja como chip gris "sin interpretar: …".

| Chip | Tipo | Edición al tocarlo | Efecto en el optimizador |
|---|---|---|---|
| `Presupuesto ≤ $800 M` | número | slider logarítmico 50 M – 20.000 M CLP + "sin tope" | restricción dura sobre costo CAPEX |
| `No tocar calles` | booleano | on/off; variante "solo veredas" | bloquea calzadas; permite arbolado en veredas ≥ 2,5 m |
| `Solo fachadas` / `No demoler` | enum | no demoler · solo fachadas y techos · se puede reconstruir | define qué familias de intervenciones entran |
| `Agua ≤ 300 L/m²·año` | número | slider + preset "secano de Santiago" | filtra especies y riego; suma captación de agua lluvia |
| `Respetar normativa` | booleano fijo (no se puede apagar) | muestra la fuente (PRC, OGUC) | volumen fantasma rojo como techo duro |
| `Sombra a vecinos ≤ 2 h` | número | slider | usa `computeProject` de `project.ts` |
| `Especies nativas ≥ 70 %` | número | slider | composición del catálogo de especies (`data/neteo/`) |
| `Plazo 5 años` | número | slider | fases de obra; mueve el año de neteo |

Detalles de interacción:
- Los chips duros (normativa, presupuesto) tienen borde lleno; los blandos (preferencias), borde punteado.
- Cada chip muestra su conflicto si lo hay: "con $800 M y sin tocar calles, el máximo de árboles es ~…": aparece en ámbar.
- Un chip se puede arrastrar fuera para quitarlo (con deshacer de 5 s).

### 2.4 Panel de objetivos (pesos)

Seis objetivos con su estrato y color:

| Objetivo | Estrato / color | Métrica |
|---|---|---|
| Carbono | ciudad `#e5e7eb` | tCO₂e neto (incorporado + operacional − capturado − evitado) |
| Calor | luz `#fbbf24` (rampa a rojo) | °C de temperatura superficial y de aire estimada a 1,5 m |
| Aire | aire `#5eead4` | PM2,5 depositado, ventilación de la calle |
| Agua | agua `#38bdf8` | m³/año infiltrados o captados; demanda de riego |
| Biodiversidad | suelo `#84cc16` | n.º de especies nativas, conectividad con cerros (Cerro Renca) |
| Belleza | gente `#f472b6` | proxy: verde visible desde la calle, variedad, y luego What If |

Interacción: **un triángulo/hexágono de pesos** es bonito pero difícil de leer; usamos **6 barras horizontales arrastrables** que
suman 100 % (al subir una, las otras bajan proporcionalmente, como en una mezcla). Tres presets arriba: *Equilibrado*, *Clima primero*,
*Barrio primero*. Al cambiar pesos después del resultado, la tarjeta activa se mueve sobre el frente de Pareto (no se recalcula todo).

### 2.5 Botón "Netear"

- Ancho completo al pie del panel, lila `#a78bfa` sobre negro, monoespaciada en mayúsculas: `NETEAR ⟶`.
- Debajo, en letra chica, el costo de la corrida: "≈ 12 s · 3 alternativas · 480 evaluadas".
- Deshabilitado (con motivo) si falta zona o un chip duro está en conflicto.
- Atajo: `Ctrl+Enter` desde el campo de texto.

### 2.6 Animación de reconstrucción por fases (≈ 12 s, saltable)

Coreografía con la regla de ESTRATOS (300–800 ms por gesto, ease-out, nada parpadea), pero encadenada en una secuencia que cuenta
la historia "no demoler, transformar".

| Fase | Tiempo | Qué se ve | Técnica |
|---|---|---|---|
| **0. Encuadre** | 0–1,2 s | La cámara orbita 20° y baja a pitch 62 sobre la zona (única vez que la cámara se mueve sola) | `map.easeTo` |
| **1. Análisis (escaneo)** | 1,2–3,5 s | Un **plano de escaneo** lila recorre la zona de norte a sur; a su paso los techos se tiñen con la temperatura superficial (rampa luz→rojo) y aparecen etiquetas de 3 cifras de partida (40,6 °C, 3,4 m²/hab, 0,25 NDVI) | Three.js: plano con shader de borde brillante + recolor de techos por `lst` (textura de datos). En MapLibre: capa raster LST con opacidad animada |
| **2. Des-construcción fantasma** | 3,5–5,5 s | Lo que **cambia** se vuelve fantasma: pavimento que se despavimenta, techos de zinc que se reemplazan, estacionamientos que se liberan. Se ven como alambre lila translúcido que se levanta 0,5 m y se disuelve en partículas hacia arriba. Lo que **se conserva** (casas, calles) queda sólido, con un borde blanco tenue: el mensaje es "esto no se toca" | Material fresnel/alambre + `discard` por ruido (dissolve), partículas `Points` (≤ 5.000) |
| **3. Crecimiento** | 5,5–10 s | Ola desde los puntos de intervención (patrón Terra Nil): el suelo cambia de gris a ocre a verde; brotan árboles por especie con overshoot (Townscaper), las fachadas reciben jardineras y celosías que suben piso por piso, los techos se cubren (verde extensivo o solar), aparecen el agua (biofiltros, jardines de lluvia) con reflejo | Instancias con `scale` animada por atributo `tNacimiento = distancia/velocidad + jitter`; todo en el vertex shader, una sola llamada de dibujo por especie |
| **4. Estaciones y día-noche** | 10–12 s (y luego en bucle opcional) | El tiempo corre: verano → otoño (hojas ocres del caducifolio, perennes siguen verdes) → invierno (lluvia que se infiltra) → primavera (floración); y del atardecer a la noche, con luz cálida de 2.700 K | Uniforme `estacion` en el shader de follaje (tinte + densidad); sol de `sunAt`; luces puntuales falsas (sprites + decal en el suelo) |
| **Fin** | — | El **marcador de neteo** cuenta hasta su valor y aparecen las 3 tarjetas | — |

- **Saltable**: Espacio o clic en "Saltar ›" lleva al estado final en 400 ms.
- **Reproducible**: un botón "▶ Ver transformación" vuelve a correrla (para la demo).
- **Sonido opcional** (silenciado por defecto): un tono suave por fase.

### 2.7 Tres alternativas del frente de Pareto como tarjetas

Tres tarjetas apiladas en el panel derecho (o en fila abajo en pantallas anchas), con la **misma estructura** para que se comparen
con la vista:

```
┌ A · EQUILIBRADA ───────────── ● elegida ┐
│ miniatura 3D (render del mismo encuadre) │
│ Netea en 2038   −2,1 °C   +18 especies   │
│ $ 760 M        agua 240 L/m²             │
│ barras de 6 objetivos (colores estrato)  │
│ "Pocos cambios visibles, mucho efecto"   │
└──────────────────────────────────────────┘
```

- A: **Equilibrada** (la de mayor puntaje con los pesos actuales), B: **Máximo clima**, C: **Mínimo costo**. Las etiquetas salen del
  objetivo en que cada una es extrema, no se inventan.
- Encima de las tarjetas, un **mini-gráfico de dispersión** (costo en X, CO₂ neto en Y) con las ~480 evaluadas en gris, el frente en lila
  y las 3 elegidas numeradas (patrón Delve). Pasar el mouse por un punto muestra su miniatura.
- Hover en una tarjeta = la escena 3D cambia a esa alternativa en 300 ms (crossfade de instancias). Clic = la fija.
- Comparar 2: casilla en dos tarjetas → el divisor antes/después pasa a ser A | B.

### 2.8 Comparador antes/después con divisor deslizante en 3D

- No son dos imágenes: es **una escena con dos estados y un plano de corte vertical** que el usuario arrastra. Del lado izquierdo,
  el estado "hoy" (edificios Overture tal cual, satélite); del derecho, el resultado.
- Implementación: en Three.js, `renderer.localClippingEnabled = true`, dos grupos con `clippingPlanes` opuestos (normal ±). El plano se
  orienta perpendicular a la cámara y se ancla en el suelo; el usuario arrastra una manija vertical (línea lila con brillo + etiqueta
  "HOY 2026 │ NETEADO 2038").
- En MapLibre (vista lejana): dos capas por estado con `filter` por lado de una línea en coordenadas de pantalla no es posible;
  usamos el truco de **dos mapas sincronizados** no; mejor: el raster de LST "antes/después" se recorta con una máscara de canvas. Para
  la demo basta la versión Three.js (la escena NETEO siempre es Three.js, §3.1).
- Teclas: `←/→` mueven el divisor, `B` alterna 0 %/100 % (parpadeo controlado de 300 ms, útil para que el jurado note la diferencia).
- El divisor también funciona **dentro de la inmersión** (§2.10).

### 2.9 Marcador de neteo

Una barra horizontal fija abajo a la izquierda (sobre la línea de tiempo), el elemento más "de juego" de la interfaz, pero sobrio:

```
BALANCE CO₂  ████████████████▌░░░░░│░░  −180 tCO₂e  → 0 en 2038 ◐ modelado
             incorporado obra ▲     cero   captura+evitado ▼
−2,1 °C (superficie, verano)   +4.300 m³/año agua lluvia   +18 especies nativas   ◐
```

- La barra parte en la deuda de carbono de la **obra** (lo que emite construir: cemento, acero, transporte) y avanza con lo capturado
  y lo evitado año a año; el cursor de **año** de la línea de tiempo la mueve. Cuando cruza el cero, la marca del cero se enciende y el
  año queda fijo: "netea en 2038". Si pasa a positivo, la barra sigue en verde.
- Debajo, tres cifras con su chip de confianza (● medido ◐ modelado ○ estimado) y "ⓘ" con método y fuente, igual que el panel actual.
- Animación: al terminar la reconstrucción, la barra se llena en 1,2 s con un contador; al cambiar de alternativa, se interpola.
- Regla dura: el marcador muestra **rangos** cuando el modelo los tiene (p. ej. "−1,6 a −2,4 °C"), y la cifra central grande.

### 2.10 "Mirar desde aquí": el modo principal del antes y el después (reutiliza `src/inmersion`)

**Decisión del equipo:** el antes/después se vive en la calle, no en un panel. Diseño del modo:

- **Entrada**: botón **"Mirar desde aquí"** en la tarjeta de la alternativa elegida, en el panel IFC (paso 5) y con clic derecho en
  cualquier punto de la zona. El observador queda en la vereda más cercana (lógica actual del motor: eje de calle OSM, fuera de huellas),
  mirando hacia el cambio más grande (el azimut con más volumen intervenido, en vez del horizonte más bajo que usa Cielo Común).
- **Interruptor ANTES / DESPUÉS** (abajo al centro, en el mismo lugar y estilo que hoy/sin luz/proyecto): al pasar a DESPUÉS, la
  transformación se anima **en ondas desde el observador hacia afuera** (≈ 4 s): primero el suelo que pisa (pavimento → permeable),
  luego los árboles de la vereda brotan, después las fachadas se visten piso por piso y al final los techos. Al volver a ANTES, la
  onda se recoge en 1,5 s (des-construcción fantasma, para que se note qué se quita). Mantener `B` apretado = mirar el antes mientras se
  aprieta (patrón "comparar manteniendo").
- **Barra de tiempo** existente reutilizada con dos modos: **hora** (de 06:00 a 06:00: sombra de los árboles al mediodía, luz cálida a
  la noche) y **años** (2026 → año de neteo: los árboles crecen de 2 m a su tamaño adulto; el marcador de carbono acompaña).
- **Cifras en pantalla** (la cifra grande del motor, abajo al centro): en DESPUÉS de día, "**−2,1 °C** en esta vereda" ◐; de noche,
  "**N estrellas visibles** · antes M" ◐ (sale del modelo de Cielo Común con las luminarias nuevas). Letra chica abajo a la derecha:
  fuente y confianza, como hoy.
- **Capa cielo y luz** (se conserva): interruptor "Constelaciones" y "sin luz artificial" siguen; la reforma con luminarias 2.700 K
  apantalladas cambia el brillo local del cielo, así que el conteo de estrellas cambia entre ANTES y DESPUÉS. Se dice siempre que es
  modelado.
- **Caminar o mirar**: arrastrar para mirar (como hoy), WASD/flechas o clic en el suelo para ir; en la demo, recorrido guionado.
- **Por qué está aquí** funciona adentro: clic en un árbol o una fachada abre la misma tarjeta (§2.11), anclada en 3D.
- **IFC adentro**: el edificio del IFC se dibuja con su geometría real (muros, losas, techo de web-ifc) en vez de la huella extruida, y
  en DESPUÉS lleva las intervenciones por elemento.

Implementación sobre el motor:

`entrarInmersion({ map, lon, lat, construir })` ya resuelve la transición (vuelo, bajar a 1,7 m, levantar la mirada), los edificios del
mapa (`edificiosDelMapa`, `mallaEdificios`), el relieve, las calles y el cielo nocturno. NETEO agrega un `construir` propio:

1. Toma la escena del resultado (`neteo-escena/0.1`: parcelas, edificios, calles + las intervenciones) y la agrega a `e.scene` con la
   proyección `e.pj`.
2. Reemplaza la malla de los edificios **intervenidos** por su versión con fachada (los demás siguen con `mallaEdificios`).
3. Añade los árboles (instancias), techos verdes, agua y luminarias de 2.700 K.
4. Cambia el interruptor existente (hoy / sin luz artificial / proyecto) por **ANTES · DESPUÉS** + "sin luz artificial" como capa aparte; la noche sale de la barra de hora.
5. **Caminar**: hoy el motor solo mira. Se agrega WASD/flechas y clic-para-ir en el suelo (raycast a la malla del suelo, mover a
   1,4 m/s con easing), con colisión simple contra huellas (punto en polígono, ya en `geo.ts`). En la demo, un **recorrido guionado**
   de 20 s por un riel (Catmull-Rom) evita que alguien se pierda.
6. **Mirar el cielo**: el mismo `crearCielo`. Con luminarias de 2.700 K y apantalladas (DS 1/2022), el cielo del modo "neteado noche"
   gana estrellas: conecta NETEO con Cielo Común sin forzarlo (el número sale del módulo, no se inventa).
7. Divisor antes/después también dentro: una línea vertical en pantalla, arrastrable.

### 2.11 "Por qué está aquí" (explicabilidad por objeto)

- Clic en un árbol, una fachada, un techo o un jardín de lluvia → **tarjeta anclada** al objeto (línea fina al punto, como las
  etiquetas del pilar):

```
QUILLAY · Quillaja saponaria                  nativo · ● catálogo
Por qué aquí
 · Esta vereda tiene 41,8 °C en verano (Landsat, píxel de 30 m) ●
 · Da sombra al paradero de Av. Condell de 15 a 18 h ◐
 · Necesita 1/4 del agua de un plátano oriental ○
 · Conecta con el Cerro Renca: corredor de aves a 220 m ◐
Si lo quitas: −0,1 °C menos en la cuadra · netea 4 meses después
[ Quitar ]  [ Cambiar especie ▾ ]  [ Ver fuente ]
```

- Las razones son **las restricciones activas y los términos de la función objetivo** que más pesaron para ese objeto (atribución
  marginal: se calcula quitando el objeto y re-evaluando; barato porque el evaluador es lineal por objeto). No es texto libre de un LLM;
  un LLM solo redacta en "voz de vecino" a partir de esos números.
- "Quitar" y "Cambiar especie" convierten la explicación en edición: el marcador se mueve y la tarjeta muestra el costo de la decisión.
- Modo "rayos X de razones": tecla `R` recolorea todos los objetos por su razón principal (calor, agua, biodiversidad…), patrón de las
  info views de Cities: Skylines.

### 2.12 Capas de validación: What If (gente) y Normativa (norma)

Al final del flujo, dos botones en el panel de detalle:
- **¿Qué opinan los vecinos?** → `whatif.ts` (`WhatIfClient.simular`) con un texto del resultado (qué cambia, cuánto cuesta, qué se
  pierde: p. ej. estacionamientos) a ~300 agentes de la comuna. Muestra apoyo/rechazo por edad, quintil y tenencia y 3 voces. La
  belleza deja de ser un proxy: se valida con gente.
- **¿Qué permite la ley?** → módulo `normativa`: altura máxima PRC, OGUC, y qué permisos requiere cada familia de intervención (techo
  verde: sin permiso mayor; fachada: permiso de obra menor; arbolado en BNUP: municipio). Volumen fantasma rojo; las piezas fuera de
  norma se marcan con borde rojo y la tarjeta dice por qué.

---

## 3. Render 3D del resultado

### 3.1 Qué va en MapLibre y qué en Three.js

| Escala | Motor | Por qué |
|---|---|---|
| País → comuna (z < 14) | **MapLibre** (como hoy) | Globo, terreno, satélite, coropletas de calor por comuna/manzana, pilar de estratos |
| Zona NETEO (z 14–18) | **Three.js como capa personalizada de MapLibre** (`CustomLayerInterface`, misma cámara y mismo contexto WebGL) | Los objetos NETEO (árboles, fachadas, agua) necesitan instancing, shaders y materiales PBR que `fill-extrusion` no tiene. Con custom layer el mapa sigue siendo el fondo y no hay desfase |
| Calle (1,7 m) | **Three.js del motor de inmersión** (canvas propio, `entrarInmersion`) | Ya existe y resuelve la transición y el cielo |

Detalles:
- La custom layer usa la matriz de MapLibre (`modelViewProjection` en el `render`) con origen en el centro de la zona en
  `MercatorCoordinate`; geometría en metros locales (como `pj` del motor). Three r160 ya se carga por CDN en `motor.ts`; la custom
  layer reutiliza `cargarThree()` para no duplicar.
- Con terreno 3D activo hay que sumar la elevación del suelo (consulta una vez por zona; la zona es plana a escala de manzanas).
- Los edificios **intervenidos** se ocultan de la capa `fill-extrusion` con un `filter` por id de Overture y se dibujan en Three.js; los
  demás siguen en MapLibre (ya optimizados).
- La custom layer **solo pide repintado mientras anima** (regla de la iteración 2: 0 renders/s en reposo).

### 3.2 Vegetación creíble y performante

Decisión: **árboles procedurales low-poly por especie, con instancing y 3 niveles de detalle**, no modelos generados por IA para la
masa. Razón: necesitamos miles de árboles, variación por especie y estación, y crecimiento animado; todo eso es trivial con
instancias procedurales y caro con mallas importadas.

- **Catálogo de especies nativas** (de `data/neteo/` cuando exista; parámetros de forma por especie): quillay, peumo, maitén, boldo,
  litre, espino, algarrobo, molle (pimiento), y arbustos (romerillo, chagual, salvia). Por especie: altura adulta, diámetro de copa,
  forma (globular, columnar, paraguas, irregular), perenne/caducifolio, color de hoja por estación, floración.
- **Generador**: tronco = cilindro de 6 lados con 1–2 bifurcaciones; copa = 3–7 "nubes" (icosaedros de detalle 1 deformados con ruido)
  distribuidas según la forma. ~300–600 triángulos por árbol LOD0. Variación por instancia: escala, rotación, tono y semilla.
- **LOD**: LOD0 malla (< 60 m de la cámara), LOD1 copa en 1 icosaedro + tronco (60–250 m, ~80 tri), LOD2 **impostor/billboard** con
  el atlas de la especie renderizado al vuelo desde el LOD0 (8 ángulos, 128 px) (> 250 m). En la vista aérea casi todo es LOD1/LOD2.
- **Instancing**: un `InstancedMesh` por especie y LOD; atributos por instancia: posición, escala, semilla, `tNacimiento` (para la ola
  de crecimiento) y `estado` (existente/nuevo). Al cambiar de LOD se reordena el buffer por distancia (cada 250 ms, no por cuadro).
- **Viento**: desplazamiento en el vertex shader proporcional a la altura dentro de la copa (barato, da vida en la inmersión).
- **Sombras**: en vista aérea, sombra "decal" (disco oscuro proyectado según el sol de `sunAt`) en vez de shadow map; en la inmersión,
  un shadow map de 2.048 px solo para los ~200 árboles cercanos.
- **Árboles existentes**: si hay catastro de arbolado (o se detectan con NDVI alto en píxeles de 10 m de Sentinel-2), se dibujan en gris
  verde "existente"; los nuevos llevan un anillo lila tenue en la fase de crecimiento.

### 3.3 Fachadas biofílicas procedurales

Familias de intervención y su representación (todas sobre la huella y altura real del edificio, sin cambiar el volumen salvo cuando la
restricción lo permite):

| Familia | Geometría | Material |
|---|---|---|
| Jardineras por piso (estilo Singapur) | Bandejas extruidas a lo largo de las caras con orientación N/O (las más asoleadas en Santiago), cada 3 m de alto, con arbustos instanciados | Hormigón claro + follaje instanciado |
| Celosía con enredadera | Malla de cables (líneas) + cobertura de hojas con un shader de **máscara procedural** que crece de abajo hacia arriba (uniforme `crecimiento`) | Textura de hojas alfa 256 px en atlas |
| Fachada ventilada clara / alto albedo | Cambio de material de la cara | PBR: albedo 0,6–0,7, rugosidad 0,8 |
| Pérgola o toldo vegetal sobre vereda | Vigas instanciadas + plano de follaje | — |
| Techo verde extensivo / solar | Plano en la cubierta con borde; paneles como instancias | Sedum (verde-ocre), paneles azul oscuro metálico 0,6 |
| Muro de agua o captación | Canaleta + estanque | Agua (§3.4) |

Las ventanas procedurales del motor (`mallaEdificios`, en el fragment shader) se mantienen; las capas biofílicas van **encima** como
mallas aparte, así se puede hacer el fade de la fase "des-construcción fantasma" sin tocar los edificios base.

### 3.4 Agua y materiales PBR

- **Agua** (jardín de lluvia, biofiltro, estanque, canal): plano con normal animada (2 octavas de ruido en el shader), Fresnel con el
  color del cielo, reflejo en espacio de pantalla barato (no `Reflector`, que duplica el render). En invierno, "lluvia que se infiltra":
  el suelo se oscurece y las superficies permeables brillan.
- **Pavimentos**: asfalto (albedo 0,08) → adoquín permeable / maicillo (0,3–0,4): el cambio de color en la fase 3 *es* el dato (albedo).
- **Entorno**: un `PMREMGenerator` desde un cielo procedural (Preetham/`Sky` de three) según `sunAt`, no HDRIs descargados.
- Tonemapping ACES, exposición atada a la altura del sol.

### 3.5 Iluminación nocturna cálida 2.700 K

- 2.700 K ≈ `#FFA757` en RGB lineal aprox. (Tanner Helland); usar `THREE.Color().setRGB` desde la conversión, sin copiar a ojo.
- Luminarias **apantalladas** (0 lm al hemisferio superior, DS 1/2022): conos con haz hacia abajo representados como **decal de luz en
  el suelo** (círculo con caída) + un punto brillante; nada de cientos de `PointLight` reales (máximo 8 luces reales cercanas en la
  inmersión).
- Ventanas: las del motor (`pEncendidas(hora)`), con tono 2.700–3.000 K.
- Contraste con "hoy": luminarias de sodio/LED frío (4.000 K+) con resplandor hacia arriba. En el comparador nocturno se nota el cielo.
- Bloom: **no**, o muy suave solo en la inmersión (la iteración del motor ya decidió no usar bloom para no perder lectura).

### 3.6 Presupuesto de rendimiento

Referencia medida (iteración 2, RTX 1000 Ada, 1440×900): mapa en reposo ~58 fps y **0 renders/s**; moviendo con terreno 30–43 fps.
Inmersión: 60 fps. Metas NETEO:

| Recurso | Vista aérea (zona ≤ 12 manzanas) | Inmersión |
|---|---|---|
| fps moviendo la cámara | ≥ 30 (no peor que hoy con terreno) | ≥ 50 |
| fps durante la animación de reconstrucción | ≥ 40 (la cámara está quieta) | — |
| Renders/s en reposo | **0** | — |
| Llamadas de dibujo Three.js | ≤ 120 | ≤ 200 |
| Triángulos | ≤ 1,5 M | ≤ 2,5 M |
| Árboles | ≤ 8.000 instancias (casi todo LOD1/2) | ≤ 3.000 (≤ 400 en LOD0) |
| Texturas | ≤ 32 MB GPU (atlas de hojas 1.024², impostores 2.048²) | ≤ 64 MB |
| Descarga adicional | ≤ 1,5 MB (procedural: código + atlas pequeños) | + 0 |
| Tiempo de "Netear" a primera animación | ≤ 1,5 s (el escaneo tapa el cálculo real) | — |
| Memoria JS | ≤ 150 MB adicionales | — |

Tácticas: instancias con atributos en GPU (nada de `Object3D` por árbol), un solo `requestAnimationFrame` compartido con MapLibre
(custom layer), pausa total si la pestaña está oculta, `triggerRepaint` solo durante animaciones, y un **modo demo** que precalcula la
alternativa elegida (JSON en `data/neteo/`) para no depender de la red de la hackathon.

### 3.7 ¿Modelos héroe con Higgsfield `generate_3d` o procedural?

Cotización sin generar (`get_cost: true`, 5-dic-2026), por modelo, un árbol:

| Modelo Higgsfield | Entrada | Créditos por modelo | 5 modelos |
|---|---|---|---|
| `tripo_3d` (texto → 3D, 5.000 caras, textura + PBR por defecto) | texto | **5** | 25 |
| `hunyuan3d_v3_1_text_to_3d` (modo std) | texto | **7** | 35 |
| `meshy_v6_text_to_3d` (full, 5.000 polígonos, PBR) | texto | **25** | 125 |
| `meshy_v7_image_to_3d` / `tripo_h3_1_image_to_3d` | imagen (requiere generar o tener la foto) | no cotizado (necesita media) | — |

Peso glTF (**estimado**, no medido): con 5.000 triángulos y textura PBR 1.024² (base + normal + ORM), ~1–2 MB por modelo; con Draco +
KTX2, ~0,3–0,6 MB. Con los valores por defecto (30.000 polígonos, texturas 2.048²) serían 4–10 MB cada uno: inaceptable para la vista
aérea.

Recomendación:
- **Masa (miles de árboles): procedural.** Los modelos generados no se pueden animar creciendo ni cambiar de estación sin trabajo extra,
  y sus copas son mallas cerradas que no se ven bien a contraluz.
- **Héroes (3–5 piezas) opcional y barato**: si sobra tiempo, `tripo_3d` a 5.000 caras (≈ 25 créditos los cinco) para piezas que el
  jurado ve de cerca en la inmersión: **un quillay**, **un peumo**, **una palma chilena** (silueta icónica), **un módulo de jardinera de
  fachada** y **una pérgola**. Hay que revisarlos (especie correcta, escala con `auto_size`), simplificarlos con `gltf-transform`
  (`simplify`, `draco`, `ktx2`) y usarlos solo en LOD0 dentro de 30 m de la cámara.
- Riesgo: el modelo de texto a 3D no sabe cómo es un quillay; mejor `image_to_3d` desde una foto con licencia libre de la especie. No se
  gastaron créditos.

---

## 4. Guion de demo

En `guion_demo.md`.

## 5. Mockup

`scripts/neteo/mockup/index.html?p=1|2|3` (HTML estático, lenguaje de ESTRATOS). Capturas a 1440×900:
- `pantalla-1-encargo-y-alternativas.png`: Renca real (captura del visor) con la zona en escaneo térmico, panel de encargo
  (texto + chips + pesos + NETEAR), tarjetas A/B/C con mini-frente de Pareto y el marcador de neteo.
- `pantalla-2-ifc-ubicar-validar.png`: IFC flotando sobre Renca con el Cerro Renca atrás, aviso "Revit lo dejó en Boston",
  manija de rotación, imán a predio, semáforo de validación y los 5 pasos.
- `pantalla-3-mirar-desde-aqui-antes-despues.png`: inmersión de noche (fondo: captura real del motor, Santiago centro) con divisor
  ANTES/DESPUÉS, árboles, jardineras, luz 2.700 K, cifra de estrellas y la tarjeta "por qué está aquí".
Fondos reales en `fondos/` (`capturar_fondo.mjs`, vite propio en 5210, ya detenido). Todas las cifras de resultado del mockup son
**[ejemplo]** y están rotuladas así en cada pantalla.

---

## 6. Datos reales que ya sostienen la historia

`data/ambiente/cruces_por_comuna.parquet` (Landsat 8/9, mediana verano 2025-26, temperatura **superficial**, no del aire; pobreza
CASEN SAE 2024; verde SIEDU/derivado):

| Comuna | Temp. superficial verano | Pobreza por ingresos | m² verde/hab | NDVI medio |
|---|---|---|---|---|
| Quilicura | 43,5 °C | 13,7 % | 3,5 | 0,31 |
| **Renca** | **40,6 °C** | **18,7 %** | **3,4** | **0,25** |
| Cerrillos | 40,5 °C | 17,6 % | 12,3 | 0,23 |
| Maipú | 40,5 °C | 12,0 % | 4,3 | 0,36 |
| **Cerro Navia** | **40,0 °C** | **19,0 %** | 6,7 | 0,21 |
| … | | | | |
| Vitacura | 34,7 °C | 0,8 % | 19,6 | 0,47 |

Renca y Vitacura: **5,9 °C** de diferencia de superficie en verano y una pobreza 23 veces mayor. Renca es la zona de la demo: caliente,
pobre, con poco verde, pegada al Cerro Renca (corredor de biodiversidad natural) y con buena huella de Overture.

Cuidado: es **temperatura superficial** (de techos y pavimento), no la del aire; en la interfaz va como "superficie" con ● medido. La
reducción que muestre NETEO en °C será ◐ modelada y en rango.

## 7. Pendientes para implementar (orden sugerido)

1. Custom layer Three.js con `neteo-escena/0.1` (edificios + calles) y recolor por LST. → base de todo.
2. Árboles procedurales por especie con instancing y la ola de crecimiento.
3. Panel de encargo (chips sin LLM al principio: presets) + Netear + animación por fases con un resultado precalculado.
4. Marcador de neteo leyendo el resultado del optimizador (otro agente).
5. Tarjetas de Pareto + divisor antes/después.
6. `construir` NETEO para `entrarInmersion` + caminar por riel.
7. Porqué por objeto; What If y Normativa como validación.
