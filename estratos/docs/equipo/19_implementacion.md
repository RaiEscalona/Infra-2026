# 19 · Implementación (G19): variedad de la escena 3D según los datos, y respaldos (docs 18 y 19 de Grass)

Fecha: 06-12-2026. Agente G19. Material: `19_escena_3d_catalogo_variedad_pruebas_grass.md` y anexos; `18_fidelidad_3d_y_respaldos_grass.md` (llegó durante el trabajo).
Sin commits (el repo no tiene historial). Archivos tocados: `visor/src/sim/neteo/motor/motor.ts` (solo `balancearEspecies` y su llamada), `vegetacion.ts`, `fachadas.ts`, `PEDIDOS.md` y `visor/scripts/pruebas_escena_3d.mjs` (copia del anexo de Grass, sin cambios).

## 1. Tabla de propuestas

| Propuesta (doc) | ¿Tiene sentido? | ¿Hecho? | Archivos |
|---|---|---|---|
| 19 §3.1-1 Especie de respaldo siempre quillay | Sí | **Hecho hoy**: el respaldo elige dentro del grupo apto por tipo (uso_neteo), con semilla por posición | `vegetacion.ts` (`especie`, `RESPALDO`) |
| 19 §3.1 (causa nueva, no la nombra Grass) `balancearEspecies` recorría el grupo siempre en el mismo orden: dos zonas con igual nº de árboles recibían **las mismas especies** | Sí, es la causa principal de la monotonía | **Hecho hoy** | `motor/motor.ts` |
| 19 §3.2 fuente 1: contexto físico → especie (vereda angosta → copa chica; agua) | Sí | **Hecho hoy** con ancho de vereda (dato o supuesto por clase), ubicación (oreja), WUCOLS y riesgos del catálogo. Cables y sombra de torres: no (no hay dato cargado) | `motor/motor.ts` |
| 19 §3.2 fuente 3: tipología → lenguaje | Sí | **Parcial hoy**: lamas del brise-soleil según orientación (N horizontales, O verticales densas, E verticales ralas); trepadoras y jardineras según orientación; plantas del techo según el tipo de techo | `fachadas.ts`, `vegetacion.ts` |
| 19 §3.2 fuente 4: recorrer los rangos del catálogo con semilla | Sí | **Hecho para árboles de calle**: altura y radio de copa del rango adulto de la especie (35-65 %, semilla por posición); la sombra usa el mismo radio. Rangos de `intervenciones.json` (separación, alto de jardinera): pendiente | `motor/motor.ts`, `vegetacion.ts` |
| 19 §3.2 fuente 2: programa por población (Censo) | Sí | No (requiere programa nuevo de plaza) | — |
| 19 §3.2 fuente 5: firma del objetivo en la leyenda | Sí | No | panel (F5) |
| 19 §3.2 fuente 6: tiempo/etapas MILP | Sí | Ya existe fenología y `ponerAnio`; etapas por medida: no | — |
| 19 §3.2 fuente 7 / 18 §4.3 T2: color del techo desde el satélite; material Censo | Sí, alto impacto | No (toca la ciudad base, `render/`, de F1) | `render/fotorreal_procedural.ts` |
| 19 §1.2 ~30 intervenciones sin geometría propia | Sí, pero caro | No | `fachadas.ts`, `vegetacion.ts` |
| 19 §5.5 calle 3D (zona 30, cruces, ciclovías GORE, alcorques, paraderos, postes) | Sí (lo que más falta) | No: necesita datos nuevos en `S.base` (cruces, ciclovías) | escena_viva + capa nueva |
| 19 §5.6 vida (personas por quintil, autos 50→30) | Sí, marcado "modelado" | No | — |
| 19 §2 Fachadas visibles (brise, trepadoras, FV en hileras, piel) | — | **Ya hecho esta noche (D2)** | `fachadas.ts` |
| 18 §4.1 escalera de edificios E0-E5 | Sí | Parcial previo (prismas, procedural). E4/E5: no | escena_viva |
| 18 §4.5 objeto del plan sin altura confiable → ficha, nunca perderlo | Sí, **mejor que lo actual** | **No editado** (archivo de F3b): pedido en `PEDIDOS.md` | `calibrar.ts` |
| 18 §4.6 / inmersión: respaldo procedural con aviso, vista dron | Sí | **Ya hecho esta noche**; coincide con el criterio de Grass | `inmersion/*`, `sim/neteo/inmersion.ts` |
| 19 §4 pruebas T1-T8 | Sí | Copiadas y corridas (ver §3) | `visor/scripts/pruebas_escena_3d.mjs` |

## 2. Qué cambió (y el dato detrás de cada forma)

1. **Árbol de calle según la vereda** (`motor.ts`, `balancearEspecies(veg, anchoDe)`):
   - copa objetivo D = 2,4 × ancho de vereda (4-12 m); oreja en la calzada → D = 5 m;
   - filtros duros: WUCOLS H fuera de la calle (clima ≈ 280 mm/año); en vereda < 3 m u oreja, fuera ramas péndulas bajas (ACC-03, 2,1 m libres) y raíces superficiales/invasivas; copa media ≤ 1,6·D;
   - ventana [0,6·D; 1,3·D]; si deja < 10 especies se completa con las de copa más cercana para que la regla 10-20-30 siga siendo alcanzable;
   - desempate por cercanía de copa a D (dato), no por el orden del catálogo;
   - altura y `radio_copa_m` desde el rango adulto de la especie: lo usa la sombra (`sombra.ts`) y el dibujo (`vegetacion.ts`). Antes, todo árbol de calle medía 8 m (7 en locales), fuera espino o lingue.
2. **Techos verdes**: las plantas salen del tipo de techo que eligió el motor (extensivo sedum, hábitat árido, semiintensivo pradera, parque, biosolar con solo estrato bajo). Antes, la misma lista de 8 en todos.
3. **Trepadoras por orientación**: copihue solo al sur (nota del catálogo: "solo en fachadas de orientación sur con riego"); buganvilia nunca al sur (heladas); al N y O, sequía alta.
4. **Jardineras por orientación**: N/O xerófitas VL-L; E/S las de riego medio que prefieren umbría (maqui, escallonia).
5. **Brise-soleil**: N → 3 lamas horizontales por piso; O → verticales cada 0,7 m; E → cada 1,2 m (geometría solar, hemisferio sur).
6. **Respaldo de especie** sin quillay por defecto (grupo por tipo + semilla de posición).

## 3. Métricas

- **Variedad entre contextos** (motor en Node, 20 árboles por calle; `~/.cache/claude-tmp/g19/var.ts`):
  - vereda 1,8 m/oreja: chañar, boldo, molle, naranjillo, arrayán, patagua, quillay, espino, algarrobo; altura 3,5-11,6 m;
  - vereda 3 m: 12 especies, incluye maitén, peumo, belloto;
  - paseo 6 m: lingue, pimiento, peumo, belloto, maitén…; altura 8,7-23,6 m.
  - Jaccard ponderado entre los tres: 0,40 / 0,67 / 0,46 (media **0,51**, umbral T6b de Grass 0,3). **Antes: 0,00** (mismo orden de catálogo → mismas especies).
- `tsc --noEmit`: sin errores. Pruebas del motor (`correr.sh`): **69/69 OK, TODO OK** (antes y después).
- Pruebas de Grass en vite propio (5333, dev; luego build estático en 5334): ver `visor/capturas/g19/antes/` y `despues/`.
  - Antes (dev 5333): T1 OK en Santiago centro (140/161 = 0,87) y Providencia (141/124); **T1 FALLA en Cerro Navia (331/2.993 = 0,11)**: el mapa cuenta todas las casas OSM del radio, la escena no. T2-T4 OK en las tres. **T5 falla en las tres (0 finalistas)** y el `recorrido_neteo` también falla en la selección. La causa es del entorno, no de la escena: con varios agentes editando, el vite de desarrollo recarga la página en medio del flujo (el log muestra "navigated to …" a mitad del paso). T7 da 90,6 %, un número sin sentido: la captura de calle quedó sobre el mapa satelital, porque el flujo nunca llegó a la inmersión.
  - Después (build estático propio en 5334, sin recargas de HMR):
    - `recorrido_neteo.mjs` (stgo, 1440): **todo OK**, con finalistas del motor en vivo, comparar, inmersión y validar.
    - `recorrido_edificio.mjs`: **todo OK** (torre de Huérfanos, la recomendada cambia fachadas y techo, inmersión).
    - Grass: T1-T4 OK en las tres zonas (Cerro Navia 355/14: el denominador cambió con las teselas cargadas, así que T1 es inestable). **Providencia: T5 OK** (3 finalistas, 428 intervenciones, 9.277 instancias) y **T6a OK** (25 especies en 423 plantas, H = 2,90; umbral 1,0). En Santiago centro y Cerro Navia, T5 falla: 0 finalistas a los 12 s, que es la espera fija del script. El recorrido de Jean sí obtiene finalistas en Santiago centro, así que es tiempo y no rotura. Sin eso, T6b queda en N/A.
    - T7 no mide la calle: la captura `*-calle.png` sigue siendo la vista aérea, porque el script no entra a la inmersión (ver duda 3).
- **Capturas antes/después a nivel de calle en las tres zonas: no las alcancé a hacer.** En `visor/capturas/g19/{antes,despues}/capturas_fidelidad/` solo quedaron las vistas aéreas del script de Grass, y a esa escala los cambios (especie, lamas, trepadoras) no se distinguen. Está pendiente.
- Diferencias con la corrida de Grass (`fd0c64c`, sin Overture): aquí T1 pasa en centro y Providencia, así que el hueco del doc 18 §1 ya no está en esta máquina. Sigue en Cerro Navia.

## 4. No aplicado y por qué

- Calle 3D, vida, programa por población, paleta satelital: necesitan datos nuevos en la escena o archivos de otros agentes (render de F1, UI de F5). Son los siguientes por impacto.
- `calibrar.ts` (contorno → ficha): es de F3b. El pedido está en `PEDIDOS.md`.
- Sombra de torres, cables aéreos y ladera como criterio de especie: no hay dato cargado por árbol (el catastro de postes del doc 19 §6.H no está en `S.base`).
- **Doc 18 completo** llegó tarde: se usó su §4 (respaldos). Las pruebas §3 coinciden con T1-T8 del doc 19.

## 5. Dudas para Grass

1. 10-20-30 contra contexto: en una vereda de 1,8 m solo caben unas 9 nativas de copa ≤ 8 m que no sean WUCOLS H. ¿Aceptamos que el evaluador avise "no cumple 10-20-30" o sumamos especies (p. ej. `escallonia` arbórea, `corontillo`) al grupo `calle`?
2. T1 en Cerro Navia: ¿el denominador debe contar los MultiPolygon de OpenMapTiles casa por casa (2.993) cuando la escena une predios? Parece sobrecontar.
3. T7: con la UI oculta y sin inmersión, la captura mide el mapa satelital (90 %). ¿Hay que exigir `body.inmersion` antes de medir?
4. El copihue al sur y la buganvilia nunca al sur salen de las `notas` de `especies.json`. ¿Conviene un campo estructurado `orientacion_apta`?
