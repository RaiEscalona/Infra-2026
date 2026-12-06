# Borrador: ingesta de planos y proyectos → escena de volúmenes

Fecha: 2026-12-05. Prueba práctica en Node 26, carpeta de dependencias `~/.cache/claude-tmp/neteo-ingesta`.
Scripts en `scripts/neteo/ingesta/` (ver su README). Ejemplo de salida: `data/neteo/ingesta_ejemplo_ifc.json`.

## Formato de escena propuesto (común a todos los caminos)

```json
{ "version": 1, "unidades": "m",
  "georef": { "metodo": "...", "lat": -33.44, "lon": -70.66, "norte_grados": 0 },
  "pisos": [{ "nombre": "Level 1", "elevacion": 0 }],
  "volumenes": [{ "id": "ifc-158", "tipo": "muro|losa|techo|espacio|otro", "nombre": "...", "piso": "...",
                  "huella": [[x,y], ...], "area_huella_m2": 0.36, "base": -0.25, "tope": 3.376 }] }
```

`huella` en metros locales (X este, Y norte después de aplicar `norte_grados`), antihoraria, sin repetir el
primer punto. Encaja sin Three.js en lo que el visor ya hace: cada volumen pasa a un `Feature<Polygon>` en
lon/lat con `fill-extrusion-base = base` y `fill-extrusion-height = tope` (como `project.ts`, que hoy usa
`footprint + altura`). Three.js solo hace falta si se quiere la malla real (techos inclinados, aberturas).

## 1. IFC con web-ifc: funciona

- Paquete: `web-ifc@0.0.81` (última, fijada). Instalación ~25 MB en node_modules.
- Peso para el navegador: `web-ifc.wasm` 1,72 MB (620 KB gzip) + `web-ifc-api.js` 6,1 MB (539 KB gzip).
  Total ~1,15 MB comprimido: cargarlo con `import()` diferido solo cuando el usuario sube un IFC.
  Hay versión multihilo (`web-ifc-mt.wasm`), que exige `crossOriginIsolated` (cabeceras COOP/COEP);
  en Vite usar `api.Init(undefined, true)` (un hilo) y `SetWasmPath('/wasm/')` con el wasm copiado a `public/`.
- Muestras probadas (descargadas con `timeout 60 curl`):
  - `example.ifc` (ThatOpen/engine_web-ifc, IFC2X3 exportado de Revit, 414 KB): 17 IfcWall (todos
    IfcWallStandardCase), 9 IfcSlab, 1 IfcSpace, 2 IfcBuildingStorey → 27 volúmenes, 858 triángulos.
  - `Building-Architecture.ifc` (buildingSMART/Sample-Test-Files, IFC4, 142 KB): 4 muros, 3 losas (2 son
    partes del techo), 1 IfcRoof, 2 espacios, 1 piso → 9 volúmenes, 225 triángulos.
  - Las URL de IFCjs/test-ifc-files y del Duplex de buildingSMART que tenía en mente ya no existen (404).
- Tiempos (Node, en caliente): iniciar wasm ~12 ms, abrir 4 a 8 ms, metadatos ~5 ms, geometría 8 a 18 ms;
  total 35 a 50 ms por archivo. Para estos tamaños es instantáneo; un IFC real de 50 a 200 MB tardará
  segundos y conviene correrlo en un Web Worker.
- Geometría: `StreamAllMeshesWithTypes` + `GetGeometry` + `GetVertexArray` (6 floats por vértice:
  posición y normal) + `flatTransformation` (4x4 por columnas). La malla sale con **Y hacia arriba**
  (convención Three.js): para la planta, X = x, Y = -z, Z = y.
- Huella: casco convexo de la proyección XY. Exacto para muros rectos, losas y espacios rectangulares;
  **sobreestima** formas en L o U. Mejora pendiente: unir los triángulos con normal hacia abajo de la cara
  inferior (huella exacta) o usar la `IfcExtrudedAreaSolid.SweptArea` cuando exista.
- Alturas: base/tope = Z mín/máx de la malla; elevación de pisos desde `IfcBuildingStorey.Elevation`.
  Pertenencia a piso desde `IfcRelContainedInSpatialStructure` y `IfcRelAggregates`.
- Georreferencia:
  - IFC2X3 (Revit): `IfcSite.RefLatitude/RefLongitude` como ángulo compuesto `(42,12,46,804504)` =
    grados, minutos, segundos, millonésimas, todos con el mismo signo → 42,2130 / -71,0330. Ojo: es el
    valor por defecto de Revit (Boston). Un sitio con lat/lon de Boston en un proyecto chileno significa
    "sin georreferencia", hay que detectarlo y pedir anclaje manual.
  - IFC4: `IfcMapConversion` (este, norte, altura, eje X, escala) + `IfcProjectedCRS` (`EPSG:32760` en la
    muestra). Para pasar a lat/lon hace falta proj4 (no está en el visor; añadirlo requiere aprobarlo en el
    núcleo, regla 2 de REGLAS_MODULOS) o precalcular offline. Para Chile, EPSG:32719 (UTM 19S).
  - Norte verdadero: `IfcGeometricRepresentationContext.TrueNorth`.
- Problemas encontrados (y corregidos en el script):
  1. `StreamAllMeshesWithTypes([IFCWALL])` **no incluye subtipos**: los 17 muros de Revit son
     IfcWallStandardCase y salían 0 muros. Hay que pasar también IFCWALLSTANDARDCASE, IFCSLABSTANDARDCASE,
     etc. (en cambio `GetLineIDsWithType(..., true)` sí los incluye).
  2. Un IFC puede declarar varias `IfcSIUnit` de longitud (Revit trae MILLI y METRE): solo vale la de
     `IfcProject.UnitsInContext`. Con la otra, la elevación del piso 2 salía 3140 m en vez de 3,14 m.
     La malla ya viene en metros (`applyLinearScalingFactor` por defecto).
  3. Datos sucios del autor: el único IfcSpace de `example.ifc` es en realidad una viga mal clasificada
     ("NZ-SHS beam"). No confiar ciegamente en la clase IFC.
  4. Las partes de un IfcRoof son IfcSlab; se reclasifican como techo vía `IfcRelAggregates`.

## 2. DXF con dxf-parser: funciona, con supuestos

- Paquete: `dxf-parser@1.1.2`, 360 KB instalado, 25 KB el bundle; trivial para el navegador.
- Probado con un DXF generado (`generar_dxf_ejemplo.mjs`: casa 10 x 8 m, capas A-MUROS, A-LOSA,
  A-ESPACIOS, A-TECHO, A-COTAS) → 9 volúmenes en ~1,3 ms; y con `polylines.dxf` real del repo de
  dxf-parser (27 KB) → 12 polígonos cerrados en ~6 ms.
- Qué se extrae: LWPOLYLINE/POLYLINE cerradas (flag 70 o primer = último vértice) → polígono; tipo por regex
  sobre el nombre de capa (muro/wall, losa/slab/piso, techo/cubierta/roof, espacio/recinto/room).
  Altura = espesor (código 39) si existe, si no un valor por defecto (muro 2,6 m, espacio 2,4 m, losa y
  techo 0,2 m); base = elevación (código 38). Unidades desde `$INSUNITS` (4 mm, 5 cm, 6 m).
- Limitaciones:
  - Un DXF de planta **no trae alturas ni georreferencia**; hay que anclar (`--origen lat,lon --rotacion`
    o `georef_2puntos.mjs`).
  - Los muros en planos reales casi nunca son polilíneas cerradas: son pares de LINE paralelas, hatch o
    bloques (`INSERT`). Este script ignora LINE, HATCH e INSERT. Lo que sí suele venir cerrado: contorno
    del edificio, recintos y losas. Para la demo: pedir al usuario la capa del contorno.
  - Sin `$INSUNITS` (la muestra real no lo trae) se asumen metros; un DXF en mm sale 1000 veces más grande.
    Heurística: si el bbox mide más de 2 km, asumir mm.
  - Arcos (bulge) se aproximan por la cuerda.
  - DWG no: requiere conversión previa (ODA File Converter o LibreDWG), fuera de alcance del navegador.

## 3. GeoJSON: trivial

Polígonos ya en lon/lat; altura desde propiedades (`height`, `altura`, `levels × 3 m`). Va directo a
`fill-extrusion`. Es la salida natural de los otros caminos y el formato a pedir si alguien trae SIG.

## 4. Imagen de plano → polígonos con visión de Claude (no probado: sin llamadas pagadas)

Esquema de salida: `scripts/neteo/ingesta/imagen_a_escena.schema.json` (coordenadas en **píxeles**,
`sistema: "imagen"`, Y hacia abajo). El paso a metros y lat/lon es determinista, fuera del modelo:
`georef_2puntos.mjs` (similitud con 2 puntos de control, probado con datos sintéticos: escala y rotación
salen bien, Y invertida corregida).

Prompt propuesto (usar con salida estructurada o *tool use* con el esquema anterior):

```
Eres un extractor de geometría de planos de arquitectura. Recibes UNA imagen de una planta.
Devuelve SOLO JSON que cumpla el esquema entregado. Reglas:
1. Coordenadas en píxeles de la imagen (origen arriba a la izquierda, Y hacia abajo). Informa ancho y alto.
2. Extrae: contorno exterior del edificio (tipo "losa"), cada recinto cerrado (tipo "espacio", con su
   rótulo si se lee, p. ej. "ESTAR", "D1", y su superficie escrita si aparece) y los muros como
   rectángulos delgados (tipo "muro"). No extraigas mobiliario, cotas, ejes ni textos como volúmenes.
3. Polígonos cerrados sin repetir el primer punto, con vértices en las esquinas reales; no suavices.
4. Escala: busca primero una escala gráfica, luego una cota con número legible entre dos puntos
   identificables, y mide su largo en píxeles. Si no hay evidencia, metros_por_px = null y método
   "desconocida". Nunca supongas una escala. Escribe en "evidencia" qué usaste.
5. Alturas solo si están escritas (corte, nivel +2,60). Si no, null.
6. Si ves el norte, informa el ángulo. Marca confianza "baja" en todo lo que adivinaste
   y explica en "advertencias" lo dudoso (zonas ilegibles, plano girado, varias plantas en una lámina).
```

Limitaciones conocidas:
- **Escala**: el modelo puede leer cotas y escalas gráficas, pero mide píxeles con error de varios
  porcentajes; validar contra `area_rotulada_m2` de los recintos y, mejor, que el usuario marque una cota
  conocida (dos clics + largo) en la interfaz.
- **Georreferenciación**: una imagen no trae coordenadas. Con 2 puntos de control (esquinas del edificio
  marcadas sobre el mapa base) se resuelve escala + rotación + traslación, pero sin redundancia no se puede
  estimar el error; con 3 o más, ajuste por mínimos cuadrados y residuo visible.
- **Precisión de vértices**: los modelos de visión no son precisos a nivel de píxel; esperar esquinas
  desplazadas y muros no paralelos. Post-proceso: ortogonalizar (encajar ángulos a 90°) y fusionar vértices.
- **Planos densos** (muchas capas, achurados, mobiliario) degradan la extracción; sirve para esquemas
  y plantas limpias, no para planos de construcción completos.
- Costo y latencia por imagen; requiere API key en un backend, no en el navegador.

## Recomendación ordenada (para la hackathon, hoy)

1. **GeoJSON / dibujo directo en el mapa** (ya existe `Proyecto.footprint + altura`): cero riesgo; es el
   camino de la demo y el destino común de los demás.
2. **IFC con web-ifc** en el navegador, cargado diferido y en Web Worker: funciona con IFC2X3 e IFC4, da
   muros, losas, techos y espacios con alturas reales y pisos. Riesgos: ~1,15 MB comprimidos extra, nueva
   dependencia (hay que aprobarla en el núcleo) y georreferencia muchas veces ausente o falsa (Boston de
   Revit) → siempre ofrecer anclaje manual. Alternativa sin dependencia en el visor: convertir offline con
   `ifc_a_escena.mjs` y cargar el JSON.
3. **DXF con dxf-parser**: liviano y rápido, pero solo rinde si el usuario indica la capa del contorno o de
   recintos; alturas por defecto y anclaje manual obligatorio.
4. **Imagen → visión**: el más vistoso para la demo y el menos confiable; usarlo como "borrador editable"
   (polígonos que el usuario corrige) con 2 puntos de control y una cota para escala. Requiere backend.

Pendientes si se sigue: huella exacta (no convexa) para losas y espacios en L; proj4 o tabla UTM 19S para
`IfcMapConversion`; detección de georreferencia por defecto (Boston) y heurística de unidades en DXF.
