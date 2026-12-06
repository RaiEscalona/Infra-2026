# NETEO · Cómo generar y optimizar las propuestas en 3D

v1 · 2026-12-05 · agente de generación y optimización. Complementa `DISENO.md` (producto), `evaluador_diseno.md` y
`metricas.md` (cómo se mide). La arquitectura detallada, con esquemas JSON y API, está en `arquitectura_sistema.md`.
Anexos con todas las citas: `_borrador_sota.md` (estado del arte, 16 productos y 7 familias de papers) y
`_borrador_ingesta.md` (prueba práctica de IFC, DXF, GeoJSON e imagen).

## Resumen de decisiones

1. **No generamos geometría con el LLM.** Generamos con una **gramática de tipologías parametrizada**: cada edificio, techo,
   fachada, patio y calle tiene "ranuras" y cada tipología (techo biosolar, brise-soleil con jardinera, bosque de bolsillo,
   jardín de lluvia, etc.) es una regla que llena una ranura con parámetros. Lo que sale es construible por definición.
2. **Optimizamos con MAP-Elites (calidad-diversidad), no con un solo óptimo.** El resultado es un **catálogo** de propuestas
   distintas entre sí (por ejemplo: "más vertical" contra "más de suelo", "más diversa" contra "más carbono"), cada una la
   mejor de su tipo. De ese archivo se saca además el **frente de Pareto** en carbono, enfriamiento, agua neta y biodiversidad.
3. **Dos niveles de evaluación.** Un **sustituto lineal** (coeficientes por m², ~0,15 ms por propuesta) para la búsqueda, y el
   **evaluador completo** de `evaluador_diseno.md` (Monte Carlo, < 200 ms) solo para las ~10 finalistas que se muestran.
4. **Restricciones duras por reparación, blandas por pesos.** Las duras (no tocar calles, presupuesto, agua de riego, carga
   de techo, patrimonio) se imponen reparando el genoma antes de evaluar, así que **ninguna propuesta mostrada las viola**. Las
   blandas son pesos de la aptitud.
5. **Claude como arquitecto controlado**: traduce la frase del usuario a JSON de restricciones (con un parser de reglas como
   respaldo y verificación cruzada), propone 2 a 4 **conceptos** que siembran la búsqueda, y explica la propuesta elegida
   citando solo métricas que el evaluador calculó. Nunca decide si algo cumple.
6. **Todo corre en el navegador** (Web Worker), salvo la visión de planos e imágenes y las llamadas a Claude, que van por un
   backend pequeño con la API key.
7. **Prototipo funcionando** sobre una manzana real del centro de Santiago (Ahumada, Estado y la Alameda): 20.000
   evaluaciones en 2,9 s en Node, 52 de 64 celdas del mapa llenas, 13 propuestas en el frente de Pareto, y un JSON de escena con
   intervenciones, plantas nativas y la secuencia de animación. Ver la sección 6.

## 1. Estado del arte, en corto

Detalle, URLs y verificación en `_borrador_sota.md`. Las herramientas caen en tres familias:

| Familia | Ejemplos | Qué hacen | Qué les falta para NETEO |
|---|---|---|---|
| Evaluadores rápidos de lo que el usuario dibuja | **Autodesk Forma** (ex Spacemaker), **Infrared.city** (AIT), **Ladybug Tools** | Sol, luz diurna, viento con ML, microclima, carbono total (Forma). Mapas de calor sobre el 3D y comparación lado a lado | El usuario dibuja y la herramienta mide: no generan. Sin agua lluvia, riego ni biodiversidad nativa. El verde no es variable |
| Generadores de cabida, rentabilidad o norma | **TestFit**, **Sidewalk Labs Delve**, **Archistar**, **Giraffe**, **Hypar**, **Finch3D**, **Digital Blue Foam** | Miles de opciones de masas o plantas ordenadas por rendimiento financiero, luz, espacio abierto o cumplimiento normativo | Optimizan metros cuadrados y plata, no huella ambiental. El verde es residuo |
| Motores genéricos | **Esri CityEngine** (gramática CGA), **Wallacei** (NSGA-II en Grasshopper), Octopus, **cityseer** (redes peatonales) | Generan por reglas (CityEngine) u optimizan lo que les conectes (Wallacei) | Hay que construir el modelo y las métricas a mano; no traen datos ni métricas ambientales |
| Escenarios regionales | **UrbanFootprint** | CO2e, agua y energía por escenario de uso de suelo (EE. UU.) | Sin geometría 3D, sin calor ni biodiversidad |
| Arbolado | **i-Tree** (USDA) | Servicios del arbolado por especie | Calibrado para EE. UU., no diseña |

Papers que usamos directamente:

- **Calidad-diversidad en urbanismo**: Galanos, Liapis, Yannakakis y Koenig (2021), *ARCH-Elites*, GECCO Companion,
  arXiv:2104.08774 (MAP-Elites sobre layouts reales con sustituto de viento). Hagg, Guerrero y Reith (2026),
  arXiv:2606.04658 (MAP-Elites con U-Net que reemplaza un simulador de aire frío; herramienta OpenSKIZZE).
- **Multiobjetivo urbano**: Koenig et al. (2020), *EPB* 47(6):997 (análisis urbano + diseño generativo + evolutivo);
  NSGA-II de Deb et al. (2002). El patrón típico es 2 a 4 objetivos con simulación lenta; casi nunca agua ni biodiversidad.
- **Sustitutos**: InFraRed (AIT) para viento y sol; Briegel et al. (2024), *GMD* 17:1667, emulador de SOLWEIG para confort
  térmico (advierte que el emulador nunca supera al modelo del que aprende). No encontramos optimización bayesiana aplicada a
  masas urbanas: es un hueco, pero no lo necesitamos porque nuestro sustituto es analítico.
- **LLM y planificación**: Zhou et al. (2024), arXiv:2402.17161 (agentes LLM como planificador y residentes, Tsinghua);
  PlanGPT (ACL 2025 Industry); Text2BIM (Du et al. 2024, arXiv:2408.08054: agentes que escriben código BIM y se corrigen
  con un verificador de reglas). Conclusión de esa literatura: **el LLM planifica y explica; la geometría la hace una
  gramática y la valida un verificador**. El paper de *Nature Computational Science* de ese grupo (Zheng et al. 2023,
  DOI 10.1038/s43588-023-00503-5) es de aprendizaje por refuerzo, no de LLM.
- **Gramáticas de forma**: Stiny y Gips (1972); Wonka et al. (2003, split grammars); Müller et al. (2006, CGA, base de
  CityEngine). Una gramática es la forma más barata de garantizar que cada opción sea construible.
- **Miyawaki**: Morales et al. (2026), *J. Applied Ecology*, DOI 10.1111/1365-2664.70242, encontró poca evidencia controlada de
  crecimiento acelerado, carbono o biodiversidad. Lo usamos como tipología con coeficientes conservadores y lo decimos.

**Dónde nos diferenciamos** (los diez huecos están en `_borrador_sota.md` §3; los que más pesan en la demo):
(a) **balance neto** en carbono operacional e incorporado, calor, agua lluvia, riego y biodiversidad a la vez, que ninguna
herramienta revisada cruza; (b) **el verde como variable de diseño** con su costo en agua; (c) **agua escasa**: el riego es
restricción dura, cosa que ninguna herramienta biofílica tipo Singapur considera; (d) **catálogo diverso** en vez de un solo
óptimo, que hoy solo existe en papers; (e) **tres entradas con la misma métrica**; (f) **retrofit**: reverdecer lo existente
contra demoler, con carbono incorporado; (g) honestidad: cada cifra con fuente y confianza.

## 2. Arquitectura recomendada (resumen; detalle en `arquitectura_sistema.md`)

```
 frase del usuario ──► Claude (traductor) ──► restricciones.json ◄── parser de reglas (respaldo y verificación)
 entrada (zona | proyecto | terreno) ──► ingesta ──► escena base (grafo) ──► preparar() ──► ranuras optimizables
 Claude (arquitecto) ──► 2-4 conceptos ──► genomas semilla ─┐
                                                             ▼
          Web Worker:  MAP-Elites ◄─► reparar() ◄─► sustituto lineal (0,15 ms)   [~3 s, avance cada 250 ms]
                                │
                                ▼ 10 finalistas (celdas extremas + Pareto)
                        evaluador completo (Monte Carlo, < 200 ms c/u) ──► materializar() ──► escena resultado
                                                                                    │
                     visor (MapLibre fill-extrusion + capa Three.js) ◄── animación  ◄┘
                     Claude explica la elegida citando solo las métricas calculadas
```

- **Escena**: grafo con parcelas, edificios (huella, altura, aristas con orientación y medianera, techo), calles, superficies
  y vegetación, en metros locales UTM 19S con origen en la manzana, más el origen para volver a lon/lat.
- **Genoma** (lo que el optimizador mueve): por edificio una tipología de techo con su fracción y una de fachada con su
  fracción (se cubren primero las caras con más sol: N, O, E, S, saltando medianeras y el primer piso); para el espacio libre,
  la fracción de cada tipología de suelo; para las calles peatonales, densidad de árboles y de pavimento permeable.
- **Tipologías** (reglas de la gramática): techo frío, techo verde nativo extensivo, techo-parque intensivo, PV, biosolar
  (PV sobre techo verde); brise-soleil con jardinera, fachada verde modular, enredadera nativa en cables; bosque de bolsillo,
  jardín de lluvia, pavimento permeable, pradera nativa; árbol de calle nativo. Las de obra nueva o terreno vacío (torre
  biofílica con terrazas en cascada, patio ventilado, quebrada restaurada, corredor verde) se agregan como reglas que
  generan el volumen además de vestirlo (sección 2 de `arquitectura_sistema.md`).
- **Tres entradas, un solo motor**: cambia qué ranuras están abiertas.
  - *Zona existente*: volumen bloqueado; ranuras de techo, fachada, suelo y calle.
  - *Edificio o proyecto*: ranuras del edificio importado (techos por nivel, fachadas por cara, terrazas) y del predio.
  - *Terreno vacío*: se abren también las ranuras de volumen (tipología de edificio, pisos, orientación, posición dentro del
    predio), acotadas por la normativa (altura máxima, coeficiente de constructibilidad, rasantes) que entrega el módulo
    `normativa` del visor.

## 3. Entrada de planos y proyectos: qué es viable hoy

Probado en Node por el ayudante de ingesta (`_borrador_ingesta.md`, scripts en `scripts/neteo/ingesta/`):

| Camino | Estado | Costo | Riesgo | Para la demo |
|---|---|---|---|---|
| Dibujo en el mapa o GeoJSON | Ya existe (`Proyecto.footprint + altura` en `project.ts`) | 0 | Ninguno | **Sí, camino principal** |
| IFC con `web-ifc@0.0.81` | **Funciona**: IFC2X3 de Revit y IFC4 de buildingSMART, 35 a 50 ms por archivo, muros, losas, techos, espacios y pisos con alturas reales | ~1,15 MB gzip (cargar diferido en Worker, un hilo) | Georreferencia a menudo ausente o falsa (Revit deja Boston por defecto); `StreamAllMeshesWithTypes` no incluye subtipos; dos unidades de longitud en Revit. Todo resuelto en el script | Sí, convertido fuera de línea a JSON (`ifc_a_escena.mjs`), con anclaje manual |
| DXF con `dxf-parser@1.1.2` | Funciona con polilíneas cerradas (1 a 6 ms) | 25 KB | Sin alturas ni georreferencia; los muros reales vienen como líneas, achurados o bloques | Solo si el usuario indica la capa del contorno |
| Imagen de plano → Claude visión | Especificado (prompt y esquema en píxeles), sin llamada pagada | Una llamada por imagen, backend | Escala y vértices imprecisos | Como borrador editable, con 2 puntos de control (`georef_2puntos.mjs`) y una cota para la escala |

Recomendación: la demo usa dibujo en el mapa y la manzana existente; IFC se muestra con un archivo convertido de antemano.
Agregar `web-ifc` o `proj4` al visor requiere aprobación del núcleo (regla 2 de `REGLAS_MODULOS.md`).

## 4. Animación de la reconstrucción a 60 fps

Secuencia (16 s, ya incluida en el JSON de salida del prototipo como `animacion.fases` y `vegetacion[].t_aparicion`):

| t (s) | Fase | Qué se ve | Cómo se dibuja |
|---|---|---|---|
| 0–2 | Desconstruir | Lo que cambia se pone gris y baja 0,5 m; lo que no cambia queda intacto (eso comunica la restricción) | `fill-extrusion-color` y `-height` con expresión por `id` (feature-state) |
| 2–5 | Techos | La capa de techo sube desde el borde; los paneles PV se despliegan fila a fila | Three.js `InstancedMesh` de módulos, `scale.y` y `visible` por instancia |
| 4–8 | Fachadas | Jardineras y brise-soleil crecen de `z_desde` a `z_hasta` en cada arista | Un `InstancedMesh` por tipología, una instancia por arista y piso; uniforme `uProgreso` en el shader de vértices |
| 7–9 | Suelo | Cambio de material con barrido radial desde el centro | Polígonos en MapLibre (`fill`) con opacidad animada, o una textura con máscara radial en Three.js |
| 9–16 | Crecer | Cada planta escala de 0 a su altura en su `t_aparicion` + 1,5 s, ordenadas por distancia al centro | `InstancedMesh` de árboles (2 o 3 modelos low-poly por estrato), escala por instancia calculada en el shader con `aTiempo` |

Para 60 fps:
- **Una sola capa personalizada de MapLibre** (`type: 'custom'`, `renderingMode: '3d'`) con un renderer de Three.js que comparte
  el contexto WebGL del mapa (patrón oficial de MapLibre con `map.transform` → matriz de proyección). Así la animación queda
  pegada al terreno y a los edificios `fill-extrusion` sin desfases, y no hay un segundo canvas.
- **Instancing siempre**: 400 plantas, 1.500 módulos PV y 300 jardineras son 3 a 6 draw calls, no miles.
- **La animación vive en el shader**: un solo uniforme `uT` por frame; cada instancia trae `aInicio` y `aDuracion` como
  atributos. Cero trabajo de CPU por instancia por frame.
- `map.triggerRepaint()` solo mientras dura la animación; al terminar, el mapa vuelve a pintar solo cuando cambia la cámara.
- Geometría preparada en el Worker (`Float32Array` transferibles), nunca en el hilo principal.
- Medir con `visor/scripts/medir_fps.mjs` en GPU real (SwiftShader da 1 a 2 fps y no sirve para juzgar).
- Para la vista en primera persona se reutiliza el motor de `src/inmersion/` (ya resuelve la transición mapa → Three.js y la
  geometría de edificios desde teselas); la escena NETEO solo le agrega sus capas instanciadas.

## 5. Dónde corre cada cosa y latencias objetivo

| Paso | Dónde | Latencia objetivo | Medido |
|---|---|---|---|
| Extraer escena base de una manzana | Hoy Python + DuckDB fuera de línea; en el visor, desde las teselas cargadas (como hace `inmersion`) | < 300 ms | ~2 s en Python, con carga de parquet |
| Frase → restricciones (parser de reglas) | Navegador | < 5 ms | instantáneo |
| Frase → restricciones (Claude, tool use con esquema) | Backend | < 3 s | no probado (sin llamadas pagadas) |
| Conceptos semilla del LLM | Backend, en paralelo con el arranque de la búsqueda | < 5 s | no probado |
| `preparar()` (aristas, orientaciones, medianeras) | Worker | < 20 ms | 6,9 ms (37 edificios, 415 aristas) |
| Búsqueda MAP-Elites, 20.000 evaluaciones | Worker, con avance cada 250 ms | < 4 s | **2,9 s** en Node |
| Evaluador completo de 10 finalistas | Worker | < 2 s | lo define `evaluador_diseno.md` (< 200 ms c/u) |
| `materializar()` + animación | Worker + GPU | < 100 ms + 16 s de animación a 60 fps | instantáneo en Node; fps por medir |
| Explicación de Claude | Backend, en streaming | primera frase < 2 s | no probado |

## 6. Prototipo (implementado y corriendo)

Carpeta `scripts/neteo/prototipo/`, sin dependencias, TypeScript que Node 26 corre directo y que se puede mover tal cual a
un Web Worker:

- `extraer_manzana.py`: manzana del Censo 2024 + edificios Overture con alturas de `data/base` + calles en un radio de ~90 m
  → `data/neteo/escena_base_<manzent>.json` en metros locales.
- `restricciones.ts`: esquema `neteo-restricciones/0.1`, parser de reglas en español y prompt de sistema para Claude.
- `motor.ts`: `preparar`, genoma, `reparar` (restricciones duras), `evaluar` (sustituto), `mapElites` + frente de Pareto,
  `materializar` (intervenciones por arista, puntos de plantación con especies nativas, secuencia de animación).
- `coeficientes_prototipo.json`: coeficientes con fuente y confianza (PV de PVGIS para Santiago, UF del día, el resto
  estimado). Cuando exista `data/neteo/coeficientes.json` del agente de métricas, el evaluador debe leer de ahí.
- `correr.ts`: corre todo y escribe la escena resultado.

```bash
cd ~/proyectos/infra-futuro
uv run --with duckdb python scripts/neteo/prototipo/extraer_manzana.py 13101021005024
node scripts/neteo/prototipo/correr.ts data/neteo/escena_base_13101021005024.json \
  "no cambiar calles, presupuesto 30.000 UF, agua < 800 m3" data/neteo/escena_resultado_A.json 20000
```

Manzana 13101021005024 (Santiago centro, entre la Alameda, Ahumada y Estado): 27.291 m², 37 edificios, 6.121 m² libres,
231 de 415 aristas son medianeras (centro denso), 14 tramos de calle peatonal.

| Caso | Restricciones (texto) | Recomendada | Lectura |
|---|---|---|---|
| A | "no cambiar calles, presupuesto 30.000 UF, agua < 800 m3" | 29.970 UF; **371 t CO2/año netas** (1,31 GWh/año de PV en 14 techos), 1.156 m³/año de lluvia retenida contra 373 m³ de riego, ΔT ≈ −0,14 °C, 6 hábitats y 31 especies nativas | El carbono lo domina el PV. El catálogo ofrece además "más diversa" (18.317 UF, 6 hábitats, Shannon 1,79, pero 41 t CO2) y "más vertical" |
| B | "no tocar edificios, solo fachadas, presupuesto 2.000 UF" | Gasta solo 280 UF aunque tenga 2.000 | **Hallazgo**: en Santiago, reverdecer solo fachadas consume agua de riego sin retener lluvia y ahorra poco carbono; el optimizador no gasta más porque cada m² extra empeora el balance de agua. Es justo el tipo de resultado que NETEO debe mostrar ("solo fachadas no netea; abra los techos") |
| C | "prioriza biodiversidad, presupuesto 15.000 UF, agua < 1500 m3" | 14.985 UF; 7 hábitats, 32 especies, Shannon 1,93, 1.472 m³ retenidos contra 165 de riego, 19 t CO2 | Pasa de PV a techos verdes nativos y abre las calles peatonales (pavimento permeable en Ahumada y Estado) |

Salidas: `data/neteo/escena_resultado_{A,B,C}.json` (escena con `edificios[].techo`, `edificios[].fachadas[]` por arista,
`superficies`, `vegetacion` con especie y `t_aparicion`, `animacion.fases`, `metricas`, `restricciones` y `optimizacion` con
el historial de la búsqueda y 4 alternativas).

Límites conocidos del prototipo (para no venderlo de más):
- El sustituto es lineal y sus coeficientes son en su mayoría `estimado`; ΔT es un índice de orden de magnitud.
- El área libre es "manzana − huellas" y no distingue patios de pasajes; los puntos de plantación pueden caer en galerías.
- Sin sombra entre edificios: el PV en techos bajos rodeados de torres está sobreestimado. Siguiente paso: usar
  `shadowOf` de `project.ts` o el horizonte de `cielo-comun/calc.ts` para un factor de sombra por techo.
- Las alturas de esta manzana son estimadas (`censo_deptos` / GHSL), igual que el 98 % de Santiago.
- Los árboles de calle casi no aparecen porque cada árbol cuesta 6 UF y 1,2 m³/año de riego frente a un beneficio de
  enfriamiento que el índice lineal subestima. El evaluador completo (UTCI y sombra peatonal) debería corregirlo.
