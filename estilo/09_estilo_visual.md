# 09 · Estilo visual y posiciones: tema claro "mapa protagonista"

Commit de main revisado: `3a3646a` (Limpieza final V5). Se revisaron contra ese commit los ids de capa de `estratos/visor/src/basemap.ts`, las anclas que usan `datalayers.ts`, `buildings.ts` y `main.ts`, y el alternador `VECTOR_ONLY`. El resto es agnóstico y no depende del commit.

**Para:** Jean y su agente.
**Qué es:** el estilo y las reglas de posición que se iteraron en el prototipo (5 rondas, 6 de diciembre de 2026).
**Qué no es:** una lista de cambios por archivo ni por función. Las funciones de Estratos siguen cambiando, así que todo aquí se escribe por **roles** (`data-ui`), **zonas** (`data-zona`) y **reglas**. Las funciones solo aparecen como ejemplo.

## 0. Paquete

| Archivo | Qué trae | Cómo se usa |
|---|---|---|
| `tema/tema.css` | Tokens, roles, zonas, móvil, accesibilidad y alias a los tokens de `06` | Se importa una vez. Después, cada pieza de la interfaz se etiqueta con su `data-ui` y su `data-zona` |
| `tema/mapa_base_claro.ts` | Mapa base claro por id de capa, orden de anclas, estilo de selección y rampas para fondo claro | `ordenarAnclas(map)` y `pintarMapaBase(map, 'claro')` al cargar el estilo |
| Prototipo (artefacto del equipo) | Cómo se ve y se comporta, con cifras ficticias | Solo de referencia. **No se copia su código**: es otro motor de plantillas |

Si el prototipo y este documento dicen cosas distintas, manda este documento.

## 1. Principios

1. **El mapa es el protagonista.** La interfaz es blanca, opaca y liviana, y flota sobre el mapa. No lleva desenfoque ni bloques oscuros; el único bloque oscuro es el aviso breve (toast).
2. **Hay tres canales de color y no se mezclan:**

   | Canal | Uso | Color |
   |---|---|---|
   | **Acento** (`--acc`, violeta) | Solo para "hacer": el relleno del botón primario | `#6b21a8` |
   | **Tinta** (`--ink`, casi negro con halo blanco) | Lo elegido: selección en el mapa, opción marcada, foco | `#202124` |
   | **Datos** (`--est-*`) | Solo los estratos y sus capas | Ver §3 |

   Nada que no sea un estrato usa un color de estrato. Nada que no sea un botón primario usa el acento.
3. **La navegación y las herramientas no se mueven** cuando se abre o se cierra un panel.
4. **Nada se pierde.** Cada función que se pliega o sale de la vista conserva un segundo camino, normalmente la paleta de comandos.
5. **El estado se lee de ARIA**, no de clases: `aria-pressed`, `aria-current="page"`, `aria-selected`, `aria-expanded` y `aria-disabled`. El CSS del tema ya reacciona a esos atributos.

## 2. Tokens

Están todos en `tema.css` §1. Los principales:

| Grupo | Tokens | Nota |
|---|---|---|
| Superficies | `--sf-0` #f3f2ee (tierra), `--sf-1` #fff, `--sf-2` #f1f3f4, `--sf-3` #e8eaed, `--sf-inv` #303134 | `--sf-inv` solo para el toast |
| Texto | `--tx-1` #202124, `--tx-2` #5f6368, `--tx-3` #6b6f75, `--tx-dis` #9aa0a6 | `--tx-3` nunca va sobre `--sf-3` (4,19:1) |
| Líneas | `--ln-1` #e8eaed (decorativa), `--ln-ctl` #80868b (borde de control, 3,7:1) | |
| Acento | `--acc` #6b21a8, `--acc-hover` #581c87, `--acc-press` #4c1d95 | 8,7:1 con blanco |
| Tinta | `--ink` #202124, `--ink-halo` #fff, `--ink-fill` 8 % | |
| Sombras | `--e-1`, `--e-2`, `--e-3` en rgba(60,64,67,…) | Sin sombras de color |
| **Radios** | `--r-1` 4, `--r-2` 8, `--r-3` 10, `--r-4` 12, `--r-pill` 999 | Ver la regla de abajo |
| Tipografía | Inter para todo. Plex Mono solo en coordenadas, atajos y anotaciones | Rótulos de sección en frase, 600 13 px |
| Medidas | `--h-ctl` 40 (48 en táctil), `--h-busca` 48, `--top` 68, `--bot` 44, `--w-der` 384 | |
| Área visible | `--vis-l`, `--vis-r`, `--vis-b` | Ver §5 |

**Regla de redondeo** (iteración 5: "abusamos de los redondeos"):

| Radio | Dónde |
|---|---|
| 8 px | Botones, chips, campos y menús |
| 10 px | Segmentados, avisos y toast |
| 12 px | Paneles, diálogos, buscador y tarjetas de la fila superior |

La píldora (999) queda **solo para insignias pequeñas**, como el "10" de un contador.

## 3. Paleta de estratos

Sobre fondo claro: glifo blanco sobre la muestra de color, y el color nunca va solo, siempre acompañado del glifo y el nombre.

| Estrato | Claro (por defecto) | Oscuro (satélite, foto 3D, noche) | Glifo |
|---|---|---|---|
| roca | `#57534e` | `#a8a29e` | ▰ |
| agua | `#3b82f6` | `#38bdf8` | ≈ |
| suelo | `#059669` | `#65a30d` | ▤ |
| ciudad | `#71717a` | `#e5e7eb` | ▦ |
| aire | `#155e75` | `#67e8f9` | ≋ |
| luz | `#b45309` | `#facc15` | ✷ |
| cielo | `#4f46e5` | `#818cf8` | ☾ |
| gente | `#ec4899` | `#f9a8d4` | ◍ |
| norma | `#991b1b` | `#f87171` | § |

- Verificado en la paleta clara:
  - la distancia mínima entre dos estratos es ΔE00 10,2, tanto en visión normal como en los 3 tipos de daltonismo (la paleta oscura de `06` queda en 8,3);
  - cada estrato tiene un contraste de al menos 3,15:1 contra blanco y contra la tierra del mapa.
- El cambio de paleta es automático. `tema.css` restaura la oscura cuando el contenedor del mapa lleva `data-fondo="satelite|fotorrealista|noche"`.
- Se descartaron dos acentos:
  - el azul tipo Google choca con *agua*;
  - los violetas más claros (#7c3aed, #6941e0) chocan con *cielo* en daltonismo.

## 4. Roles (`data-ui`)

Cada pieza de la interfaz declara qué **es**, no qué función cumple. Si mañana cambia una función, la pieza conserva su rol.

| Rol | Para qué | Estado (ARIA) |
|---|---|---|
| `panel`, `encabezado-panel`, `seccion`, `rotulo` | Contenedor lateral y su estructura | |
| `busqueda` | Caja de búsqueda flotante (12 px de radio) | |
| `marca` | Logo + nombre de la app + **lugar que se mira** | El lugar cambia con la selección |
| `boton` + `data-variante` | `primario` (único con acento), `secundario`, `flotante`, `fantasma`, `icono` | `aria-disabled` + `motivo` visible |
| `chip`, `fila-chips` | Filtro o atajo corto; fila con scroll horizontal | `aria-pressed` |
| `segmentado` | Elegir 1 entre 2 y 5 opciones | `aria-pressed` o `aria-current` |
| `casilla` + `contador` | **Elegir varias**: casillas clásicas y, bajo el rótulo, "3 de 4 seleccionados" | `checked` |
| `valor-libre` | Cifra (presupuesto, umbral): deslizador + campo numérico | |
| `reglas` | **Restricciones fijas** (norma, condición del lugar). No son opciones | Ninguno: no se tocan |
| `tarjeta-opcion` | Alternativa grande elegible | `aria-pressed`, `aria-disabled` + `motivo` |
| `lectura`, `confianza`, `estrato`, `leyenda` | Dato de un estrato, su confianza (glifo + palabra) y su muestra | |
| `menu`, `menu-anclado`, `item` | Menú desplegable y menú pegado a un punto del mapa | `aria-expanded` en quien lo abre |
| `control-mapa`, `asa-panel` | Control sobre el mapa; lengüeta para abrir o cerrar un panel lateral | `aria-expanded` |
| `barra-estado` | Barra inferior de borde a borde | |
| `dialogo`, `toast`, `aviso` (`data-tono`), `insignia` | Bloqueo, aviso breve, banda de aviso, contador corto | |
| `vacio`, `esqueleto`, `motivo` | Estado vacío, cargando, por qué algo está deshabilitado | `aria-busy` |
| `anotacion` | Referencias de investigación (R-NN) | **No van en producción** (§9) |

## 5. Zonas (`data-zona`) y reglas de posición

```
┌───────────────────────────────────────────────────────────────────────────┐
│ [nav: logo + búsqueda]   [espacios: 4 pestañas]    [acciones: marca·⌘·?] │  fila superior (48 px)
│                          [herramientas: punto, zona, edificio…]           │
│                                                              ▐┌─────────┐ │
│                                                         asa →▐│selección│ │  panel a alto completo
│                    área visible del mapa                      │  384 px │ │
│                    (≥ 60 % del ancho)                         │         │ │
│ [fondo: Capas]                                                └─────────┘ │
├───────────────────────────────────────────────────────────────────────────┤
│ estado: ayuda · detalle · leyenda de confianza · ¿qué estoy viendo?       │  barra de borde a borde
└───────────────────────────────────────────────────────────────────────────┘
```

| Zona | Lugar | Qué va |
|---|---|---|
| `nav` | Arriba a la izquierda | Logo provisorio + búsqueda. Nada más |
| `espacios` | Arriba al centro, **fijo** | Las pestañas de espacios de trabajo |
| `herramientas` | Bajo `espacios`, **fijo** | Herramientas de selección y carga |
| `acciones` | Arriba a la derecha | **Una sola tarjeta**: `marca` · comandos (Ctrl K) · ayuda |
| `seleccion` | Derecha, alto completo | Todo lo relativo al lugar elegido |
| `asa` | Borde izquierdo del panel de selección | Lengüeta para abrir y cerrar ese panel |
| `fondo` | Abajo a la izquierda | Botón "Capas": fondos en miniatura + capas de datos con contador |
| `estado` | Abajo, de borde a borde | Ayuda, nivel de detalle, leyenda, "¿qué estoy viendo?" |
| `anclado`, `dialogo`, `aviso` | Sobre el punto, centro, abajo al centro | Menú anclado, diálogos, toast |
| `catalogo` | Izquierda | **Hoy no se usa.** Queda solo para listas largas que de verdad lo necesiten |

**Reglas** (todas están también como comentarios en `tema.css` §4):

1. **Estabilidad.** `nav`, `espacios`, `herramientas` y `acciones` no se mueven al abrir o cerrar paneles.
2. **Área visible.** `--vis-l` y `--vis-r` valen el ancho de lo que tapa cada lado. Esas mismas cifras son el `padding` de la cámara (`easeTo`/`fitBounds`), así que lo seleccionado se centra en lo que se ve, no en la ventana.
3. **Cobertura.** El mapa visible ocupa al menos el 60 % del ancho. El centro (40 % × 40 %) solo lo tapan menús anclados y diálogos. Va en línea con el "Explorar tapa ~20–37 %" del commit `3a3646a`.
4. **Inicio.** La app parte con el panel de selección abierto y una bienvenida: título "Mira qué pasa en un lugar de Santiago", acción primaria para marcar un punto, alternativa de dibujar una zona y ejemplos ya calculados. Tiene una ✕ visible para que se note que se puede cerrar.
5. **Sin lugar elegido = bienvenida.** Al limpiar la selección, o al entrar a un flujo que necesita un lugar sin tenerlo, se muestra la misma bienvenida. No se usan mensajes del tipo "Primero, un lugar".
6. **Clic en el mapa.**
   - Marcar un lugar **no abre nada flotante** sobre el mapa: el contenido va al panel de selección y el mapa queda limpio.
   - Desde cualquier otro espacio (proponer, comparar, validar), un clic en el mapa vuelve a **explorar** con el panel de ese lugar.
   - Elegir un resultado de la búsqueda hace lo mismo.
7. **Abrir y cerrar paneles.**
   - Con la lengüeta (`asa-panel`) en el borde del panel, nunca con un botón en la fila superior (ahí se sobreponía con las pestañas).
   - La ✕ del panel y la paleta son caminos alternativos.
8. **Filtros junto a lo que filtran.** El filtro por estrato es una `fila-chips` sobre la lista de datos del lugar, no un panel lateral aparte. Debajo va "solo X · ver todos".
9. **Fondo y capas en un solo control** (zona `fondo`), como el selector "Capas" de los mapas web: miniaturas de fondo arriba y casillas de capas de datos abajo, con contador.
10. **Controles de contexto dentro de su contenido.** Un control que solo afecta a un contenido (año, fecha y hora, "hoy / propuesta") vive dentro de ese contenido, no en una barra global.
11. **Listas largas plegadas.** Una sección con 10 o más elementos parte plegada, con rótulo, insignia con el total y flecha. Una acción que lleva a esa sección la **despliega y hace scroll** hasta ella; no basta con un aviso que diga dónde está.
12. **Elegir varias = casillas + contador.** Nunca candados ni chips de encendido y apagado para eso.
13. **Restricciones ≠ opciones.**
    - Las reglas fijas van en un bloque propio titulado "Reglas de esta zona", con la línea "No son opciones: vienen de la norma y del lugar, y toda propuesta las cumple".
    - Son una lista sin controles y con borde lateral. Cada regla lleva su fuente ("Fuente: plan regulador comunal", "Porque elegiste un edificio").
14. **Cifras libres.** Un valor numérico (como el presupuesto) se elige con un deslizador más un campo para escribir la cifra exacta, no con 2 o 3 valores fijos. Debajo va una línea de referencia, y un aviso cuando el valor hace probable que no haya resultado.
15. **Nombres claros de sección.** Los rótulos se escriben en lenguaje del usuario: "Cómo está este lugar" en vez de "Lecturas", y "Preguntas sobre este lugar".

## 6. Mapa base claro

Lo implementa `tema/mapa_base_claro.ts`, que pinta por id de capa y salta los ids que no existan.

| Elemento | Color | Elemento | Color |
|---|---|---|---|
| Tierra | `#f3f2ee` | Calles | blanco, borde `#e2dfd8` |
| Manzanas | `#eceae4` | Avenidas | blanco, borde `#c8c3b8` |
| Parque | `#d7ebd0` | Autopista | `#d3d8e0` |
| Agua | `#bcd9ea` / río `#9ec5dd` | Riel | `#b9b5ad` |
| Rótulos | `#3c3a36` comuna, `#66635c` calle, halo blanco | Límite | `#8e8a82` |

- **Ninguna vía es amarilla ni naranja.** Esos tonos son de *luz* y del calor.
- **Jerarquía de vías por ancho, no por color.** Las calles y avenidas llevan un borde ("casing") debajo, como en los mapas web.
- **Dos cosas a corregir en main hoy** (`basemap.ts`, commit `3a3646a`):
  1. El riel y los límites usan lila del acento. Pasan a gris (`MB.riel`, `MB.limite`).
  2. `anchor-data` está **sobre** las vías. Debe ir **bajo** ellas: datos → vías → selección → rótulos. `ordenarAnclas()` lo mueve en tiempo de ejecución; lo limpio es mover esa línea en `baseStyle()` justo después de `vec-waterway`.
- **Nueva ancla `anchor-seleccion`,** bajo los rótulos. La selección (punto, zona, edificio) se dibuja ahí con `SELECCION`: tinta `#202124` de 2,5 px sobre un halo blanco de 5,5 px, relleno al 8 %. Hoy la zona y las comunas usan `#a78bfa`, el lila del acento; pasan a tinta para no confundirse con un dato ni con "hacer".
- **Satélite y foto 3D:**
  - `pintarMapaBase(map, 'satelite')` deja los rótulos blancos con halo oscuro y las vías solo como contexto tenue;
  - el contenedor lleva `data-fondo="satelite"` para recuperar la paleta oscura de estratos.
- **Rampas en fondo claro:** más valor = más oscuro, y el primer tramo transparente (`RAMPA_CLARA`, `RAMPA_CALOR_CLARA`). Opacidades base: raster 0,6, polígono 0,55, puntos 0,9. La de confianza de `06` se multiplica encima.

## 7. Móvil (< 600 px)

- El panel de selección pasa a **hoja inferior** con 3 alturas: `data-tope="asomo|medio|lleno"`. `--vis-b` vale el alto actual de la hoja.
- `espacios` pasa a un menú dentro de la búsqueda, y `estado` al menú "Más". Ambos siguen también en la paleta.
- Los controles miden 48 px de alto.

## 8. Accesibilidad

- Contraste:
  - texto ≥ 4,5:1, salvo `--tx-dis`, que siempre va acompañado del motivo en `--tx-2`;
  - bordes de control ≥ 3:1.
- El color nunca va solo: los estratos llevan glifo + nombre, la confianza lleva glifo + palabra y los avisos llevan ícono + palabra.
- El foco es un anillo de tinta con halo blanco, visible sobre el mapa.
- `prefers-reduced-motion` y `forced-colors` están cubiertos en `tema.css` §6.
- Los controles deshabilitados muestran **por qué** (`motivo`), siempre visible y no solo en un tooltip.

## 9. Qué NO se lleva del prototipo

- **Las anotaciones R-NN.** Son referencias de investigación a `02_hallazgos.md` y `05_trazabilidad.md`. En producción no se muestran. Si se quieren dejar en el código, se apagan con `data-anot="off"` en `<html>`.
- **Las cifras** (costos, °C, %, número de combinaciones). Son ficticias.
- **El mapa dibujado.** El prototipo usa un SVG que imita el mapa base. En Estratos, el mapa base es el de §6.
- **El logo.** Es provisorio: un cuadrado oscuro con tres franjas de estratos.

## 10. Orden sugerido para aplicarlo

1. Importar `tema.css` y poner `data-fondo` en el contenedor del mapa. Solo con eso cambian los colores y los alias de `06` siguen funcionando.
2. Llamar `ordenarAnclas` y `pintarMapaBase` al cargar el estilo, y conectar `pintarMapaBase(map, vec ? 'claro' : 'satelite')` donde hoy se alterna `VECTOR_ONLY`. Va **después** del `setPaintProperty('hillshade', …)` que hace ese mismo bloque; si no, lo pisa.
3. Etiquetar las piezas existentes con `data-ui` y `data-zona`, y cambiar las clases de estado por atributos ARIA.
4. Aplicar las reglas de §5 en este orden: 1–3 (estabilidad y cobertura), 6–7 (clic en el mapa y lengüeta), 4–5 (inicio y bienvenida) y luego el resto.
5. Revisar con la lista de comprobación de abajo.

**Lista de comprobación**

- [ ] Ningún color de estrato fuera de un estrato. El acento aparece solo en el botón primario.
- [ ] Al abrir o cerrar el panel, nada de la fila superior se mueve.
- [ ] Con el panel abierto, el mapa visible ocupa al menos el 60 % del ancho y la cámara centra lo seleccionado en esa área.
- [ ] Al hacer clic en el mapa no aparece nada flotante y se pasa a explorar.
- [ ] Al partir y al limpiar se ve "Mira qué pasa en un lugar de Santiago".
- [ ] No hay píldoras salvo insignias.
- [ ] Datos bajo las vías y selección sobre los datos, en tinta.
- [ ] Con zoom al 200 % y en móvil, nada se sobrepone.

## 11. Decisiones abiertas

| Tema | Propuesta | Por qué está abierta |
|---|---|---|
| Rótulos de sección en frase (600 13 px) | Usar frase | `06 §1.4` pedía MAYÚSCULAS; esto lo reemplaza si se acepta |
| Fondo por defecto | Claro (vector) | Hoy main parte en satélite (las capas `vec-*` nacen ocultas); el claro deja leer mejor los datos |
| R-NN en producción | No mostrarlas | Falta la confirmación final del equipo |
| Nombre de "Cómo está este lugar" | Ese, o "Datos del lugar" | Elegir uno y usarlo en todos los espacios |
| Logo | Provisorio | Falta el definitivo |
