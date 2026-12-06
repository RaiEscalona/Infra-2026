# Diseño técnico: escena base y corte libre de "El sector 2050"

Documento autocontenido para el agente que implementa sobre Estratos. Cubre la **etapa ① de la tubería** (escena base con objetos e ID) y todo lo que el corte libre por comuna le exige. Las etapas ② a ⑧ (candidatos, filtro, optimizador, plan, escena 2050, recálculo, trazabilidad) se diseñan en documentos siguientes. Aquí solo se fija lo que ellas necesitan recibir.

Fecha: 5-dic-2026. Fuentes de contexto, si hace falta profundizar: `ideas_torneo/11_sector_2050_brief.md` (la idea), `reports/Capa de decisión con peso real.md` (informe completo) y `research_notes/Capa de decisión con peso real/escena_base_parametros.md` (fuentes por atributo).

---

## 0. Lo primero que se resuelve: dos investigaciones de acceso a datos

Son lo primero que se pone en marcha, pero **no bloquean el generador**. Las dos cambian la confianza de toda la ciudad de una sola vez, y el diseño funciona con o sin ellas. El generador parte con los respaldos (`height_src` de Estratos, Overture y OSM), y las columnas de Google y del SII se agregan cuando lleguen, regenerando el snapshot.

**Requieren una persona.** Un agente no puede crear una cuenta de Earth Engine ni entrar al SII con RUT y clave. El agente deja listo todo lo demás (consulta de exportación, script de muestreo, parser del TXT del SII, prueba de unión) y le pide a una persona del equipo que haga solo el paso con credenciales. Cada investigación tiene un **tope de 2 horas** de trabajo del agente. Si al tope no hay acceso, se queda el respaldo y se anota como pendiente en `snapshot.json`.

### 0.1 Alturas: Google Open Buildings 2.5D Temporal

**Por qué importa.** En Gran Santiago solo el **1,8 %** de los edificios de Estratos tiene altura real (0,2 % `overture` + 1,6 % `pisos`). El 73,6 % sale de GHSL, que **sobreestima las casas** (mediana 9,6 m frente a 6,5 m reales) y **aplana las torres** (21,7 m frente a 45 m reales) (`Infra-2026/estratos/data/base/CATALOGO.md`). La sombra, que es el indicador de calor del producto, depende directamente de la altura. Con alturas malas, la matriz de sombra y la verificación quedan mal en todos los cortes.

**Qué averiguar:**
1. Si alguien del equipo tiene o puede crear una cuenta de Google Earth Engine (uso no comercial o de investigación) y cuánto tarda en activarse.
2. Cómo exportar `GOOGLE/Research/open-buildings-temporal/v1` para el bbox de Gran Santiago (-70.85, -33.65, -70.45, -33.30), año 2023, banda de altura. Hay que conocer el tamaño del raster de 4 m efectivos, el tiempo de exportación y la licencia que se debe citar.
3. Cómo muestrear ese raster por huella de Overture (mediana o percentil 90 de los píxeles dentro de la huella) y con qué regla gana sobre la jerarquía actual de `scripts/base/03_buildings_heights.py`.
4. Validar contra los 23.246 edificios con altura real que Estratos ya usa para validar GHSL, y reportar el error mediano y el error en torres de 30 m o más.

**Respaldo si no se consigue:** se usa la jerarquía actual de Estratos (`height_src`), que se muestra como confianza C en el 3D. El texto de la ficha de modelo dice "altura estimada; sombra con error conocido".

**Resultado esperado:** una columna `h_google2023` y un `height_src = 'google25d'` en el parquet de edificios, con la validación escrita en el `CATALOGO.md` del generador.

### 0.2 SII Detalle Catastral

**Por qué importa.** Es la única fuente oficial con **destino** (incluidos H habitacional, Z estacionamiento y edificios públicos), **material estructural**, **año**, **pisos** y **m²** por línea de construcción. De ahí salen el atributo `dominio` (sección 4.4), los pisos cuando no hay altura y la distribución de población por edificio. Sin el SII, `dominio` y material quedan en confianza C.

**Qué averiguar:**
1. Si alguien del equipo puede descargar con su RUT y clave el "detalle catastral y rol de cobro vigentes por comuna" en `https://www4.sii.cl/sismunInternet6/?caller=DETALLE_CAT_Y_ROL_COBRO`. Hay que confirmar si sirve cualquier RUT, qué semestre está vigente y si la descarga es por comuna (habría que bajar las ~34 comunas de Gran Santiago).
2. Las condiciones de uso en una aplicación para municipios: licencia y si se pueden redistribuir derivados agregados por edificio.
3. El formato real: TXT sin encabezados separado por "|", con las tablas BRTMPCATASN (rol) y BRTMPCATASNL (línea), según `https://www.sii.cl/bbrr/descargas/estructura_detalle_catastral.pdf`.
4. **El puente geométrico.** El archivo **no trae coordenadas**. Hay que probar tres vías y medir qué fracción de edificios se une bien en una comuna de prueba:
   - (a) geocodificar la dirección del SII y cruzar el punto con la huella;
   - (b) usar la manzana SII (comuna + manzana) como agregado; ojo, la manzana SII no es la manzana INE y el código de comuna SII no es el CUT;
   - (c) usar los polígonos prediales de SII Mapas, cuyo uso automatizado no está documentado como abierto.
5. La agregación de varios roles en un edificio (copropiedad): sumar m², tomar el máximo de pisos y el material de la línea dominante.

**Respaldo si no se consigue:** `dominio` sale de `class` de Overture y de etiquetas OSM (`amenity`, `operator`) con confianza C. La población se reparte por volumen dentro de la manzana.

**Resultado esperado:** una tabla `sii_por_edificio.parquet` con el `bld_id`, el destino dominante, el material, el año, los pisos, los m² habitacionales, la vía de unión usada y su confianza.

---

## 1. Qué se construye y por qué

"El sector 2050" elige el mejor conjunto de acciones sobre **objetos que ya existen** en un corte de ciudad, dentro de la ley y del presupuesto, y muestra el antes y el después. Para elegir sobre objetos, cada objeto necesita un **ID estable**. Sobre ese ID se arman los candidatos (objeto × medida), el plan como lista de cambios, la escena 2050 y la trazabilidad. Hoy Estratos no tiene objetos: lee los edificios de las teselas cargadas, cuyo resultado cambia con el zoom, y no tiene árboles, luminarias, veredas ni estacionamientos con ID.

Esta etapa produce **la escena base de Gran Santiago completo**, más la operación que, dado un corte libre, entrega los objetos, los receptores y las entradas por comuna que necesitan las etapas siguientes.

### Decisiones del usuario (5-dic-2026)

| # | Decisión | Consecuencia de diseño |
|---|---|---|
| D1 | Debe funcionar **por lo menos para todo Santiago** (leído como Gran Santiago; Chile después) | Nada se transcribe a mano para un sector. Todo atributo sale de una fuente con cobertura de Gran Santiago o de una regla de generación con confianza |
| D2 | **Corte libre**: cualquier polígono, crucial para el usuario | No hay celdas fijas de selección. Todo lo que depende del objeto se precalcula para la ciudad, y lo que depende del corte se calcula en el navegador |
| D3 | Si el corte cruza comunas: **presupuesto y cálculo por comuna**, agregados al pedazo comuna ∩ corte | Cada pedazo usa reglas, presupuesto y mantención de su comuna. El MILP lleva restricciones por comuna y sale una ficha por municipio |
| D4 | El presupuesto del pedazo es una **referencia proporcional editable**, con la **curva valor-presupuesto** como explicación | La fórmula de la sección 5.4 y un slider por comuna |
| D5 | Las alturas (Earth Engine) y el SII son **lo primero que resuelve el agente**, como investigación | Sección 0 |
| D6 | La **ventana del plan** por defecto es de **4 años (periodo alcaldicio)**: suma 4 años de presupuesto y solo admite medidas ejecutables en ese plazo | 5.4; el horizonte 2050 queda para los efectos |

### Objetivos, no objetivos y anti-objetivos

- **Objetivos:** que los ID sean estables al regenerar la escena y al cambiar el corte; que cada atributo diga de dónde viene y cuánto se confía en él; que cualquier polígono de Gran Santiago se resuelva en segundos; y que los indicadores por comuna sumen exactamente el total del corte.
- **No objetivos de esta etapa:** el catálogo de medidas con costos, las reglas, el MILP y el render 2050. Se nombran solo para fijar sus entradas.
- **Anti-objetivos**, que serían un fracaso aunque el código funcione:
  - Que un objeto generado (luminaria, sitio, cable) se vea como dato real.
  - Que una medida salga "permitida" porque falta el dato que la prohibiría.
  - Que un número de comuna se calcule sobre la comuna entera en vez del pedazo.
  - Que el mismo objeto cambie de ID según dónde se corte.

---

## 2. Arquitectura: qué se precalcula y qué se calcula al cortar

### Enfoques considerados

| Enfoque | Descripción | Por qué se descartó o se eligió |
|---|---|---|
| Celdas fijas precalculadas | Escena, matriz y Pareto por celda de la grilla; el usuario elige celdas | **Descartado por D2**: no permite corte libre |
| Servicio Python a pedido | Un servidor arma la escena del corte en el momento | Descartado: Estratos no tiene backend, depende de la red de la hackathon y suma una pieza que puede caerse |
| **Precálculo por objeto + cálculo por corte en el navegador** | La ciudad entera como objetos con ID, guardados en trozos geográficos; el corte selecciona, genera receptores y calcula lo local | **Elegido.** Funciona sin servidor y con corte libre. Se apoya en que la física de las medidas es local: una sombra cae a pocas veces la altura y el ruido de un tramo pesa en las fachadas cercanas |

### La línea divisoria

```
PRECALCULADO PARA TODO GRAN SANTIAGO  (Python + DuckDB, una vez por versión de datos)
  objetos con ID estable, para la ciudad entera (también los generados)
  atributos {v, src, conf} por objeto
  entradas de reglas por objeto: zona PRC, ZT/ZCH/MH, altura OCUC o null, zona lumínica, dominio
  comuna de cada objeto (por ancla) o "compartido" en el límite
  guardado: un archivo por celda de 500 m (la grilla sirve para GUARDAR, no para elegir)
────────────────────────────────────────────────────────────────────────────
EN EL NAVEGADOR, AL CORTAR  (módulo sim/sector2050, TypeScript, sin dependencias nuevas)
  1. carga las celdas que toca el corte + un anillo de contexto de 150 m
  2. clasifica objetos: dentro del corte (decidibles) / anillo (solo contexto)
  3. asigna cada objeto decidible a su pedazo comunal
  4. genera receptores deterministas dentro del corte
  5. arma las entradas por comuna (presupuesto de referencia, mantención, reglas comunales)
  → entrega CorteListo a la etapa ② (candidatos)
```

La pertenencia al corte y a la comuna se decide **solo con punto en polígono** (`booleanPointInPolygon`, que ya existe en `visor/src/geo.ts`). No hace falta intersecar polígonos, y es justo lo que el helper geométrico de Estratos no sabe hacer (ver 7.2).

---

## 3. Modelo de objetos

### 3.1 Forma común

```ts
interface Attr<T> { v: T | null; src: string; conf: 'A' | 'B' | 'C' | 'S' }

interface Objeto {
  id: string;                 // determinista, ver 3.3
  tipo: TipoObjeto;
  ancla: [number, number];    // lon, lat: punto que decide pertenencia a corte, comuna y celda
  geom: GeoJSON.Geometry;     // huella, línea o punto
  cut: string | 'compartido'; // comuna por ancla; 'compartido' solo para tramos de límite (5.2)
  comunas?: string[];         // solo si cut = 'compartido'
  generado: boolean;          // true si no viene de una fuente sino de una regla de generación
  gen?: { regla: string; version: string };
  attrs: Record<string, Attr<unknown>>;
}
```

**Escala de confianza.** Es la misma de la nota de fuentes:
- **A**: oficial y probado.
- **B**: oficial no probado, o abierto pero incompleto.
- **C**: inferido.
- **S**: supuesto editable.

El 3D pinta distinto los objetos `generado = true` y los atributos con confianza S. El filtro de reglas lee `conf` (sección 6).

### 3.2 Tipos de objeto

Solo existen los tipos que alguna medida del catálogo mínimo necesita (árbol de vereda, toldo, techo frío, FV en techo, LED cálido full cut-off, zona 30, retiro de cables en desuso, estacionamiento → plaza) o que la física necesita como contexto.

| Tipo | ID | Origen | Atributos principales (fuente · confianza) | Rol |
|---|---|---|---|---|
| `edificio` | `bld:<id Overture>` | Overture buildings 2026-11-18 (`data/base/edificios_santiago.parquet`, en el release `datos`) | altura (0.1 o `height_src` · A/C), pisos (SII u OSM · A/B), `class` (Overture · B), destino, material y año (SII · A, unión C), `dominio` (4.4), zona PRC (normativa · A), ZT/ZCH/MH (normativa · A), población asignada (5.3 · C) | Contexto de sombra; dueño de techo y fachadas |
| `techo` | `roof:<bld_id>:r1` | Derivado de la huella | área (huella · A), forma plana o a dos aguas (por material y pisos · C), orientación (eje mayor · C), material y albedo (S), libre de obstáculos (S, 70 % por defecto) | FV, techo frío, techo verde |
| `fachada` | `fac:<bld_id>:<seg_id>` | Derivada: arista de la huella que enfrenta un tramo de calle a menos de 30 m | largo, altura, orientación (geometría · A/C), residentes (5.3 · C), Ld/Ln en fachada (mapa MMA · B; fuera de las 35 comunas, proxy · C) | Receptor de ruido; renovación de fachada |
| `tramo` | `seg:<id Overture>` | Overture transportation (`vialidad_santiago.parquet`) | clase (A), carriles, velocidad y superficie (OSM · B o S por defecto), ancho de faja fachada a fachada (C), buses/h (GTFS DTPM · B), siniestros por esquina (`barrio` · B) | Zona 30, asfalto silencioso; fuente de ruido |
| `vereda` | `side:<seg_id>:<L\|R>` | Overture `footway/sidewalk` si existe; si no, generada desplazada desde el eje del tramo | ancho (fachada a fachada − calzada, / 2 · S), existe en OSM (B), sombra base (calculada en el corte) | Soporta sitios, luminarias y cables |
| `sitio` | `sitio:<side_id>:<k>` | Generado cada 8 m a lo largo de la vereda (S), si el ancho de vereda supera el mínimo del parámetro | ancho libre (S), conflicto con red aérea (si hay `cable` en el mismo lado · C) | Árbol, toldo |
| `arbol` | `tree:osm:<osm_id>` o `tree:ndvi:<celda>:<k>` | OSM (`data/ambiente/arbolado_osm.parquet`); donde falta, copas detectadas en NDVI de Sentinel-2 (`sat_ndvi_s2_2026-11.tif`, release) | altura y diámetro de copa (OSM · B o S por defecto), especie (OSM · B) | Contexto de sombra (existe hoy) |
| `luminaria` | `lamp:osm:<osm_id>` o `lamp:gen:<seg_id>:<L\|R>:<k>` | OSM (`data/extra/web/osm_luminarias_chile.geojson`); si no, generada cada 30 m por lado (S) | tecnología, temperatura de color, flujo hemisférico superior (S salvo OSM), zona lumínica DS 1 (por comuna · A) | LED cálido full cut-off |
| `cable` | `cab:gen:<side_id>:<k>` | Generado entre postes cada 35 m en vías sin soterramiento conocido (S) | en desuso (S) | Retiro (Ley 21.172), soterramiento |
| `estacionamiento` | `park:osm:<osm_id>` | OSM `amenity=parking` de superficie; más SII destino Z si se consigue (0.2) | área (A), dominio (4.4) | Estacionamiento → plaza |
| `manzana` | `mz:<manzent>` | Censo 2024 (`manzanas_censo2024.parquet`) | población, 60+, hacinamiento, materialidad y demás indicadores (INE · A), `cut` (A) | Receptor de población y equidad |

**Áreas verdes existentes:** se cargan como contexto (polígonos con sombra y verde base) desde `data/ambiente/areas_verdes_osm.parquet`, y si se alcanza, desde la capa MINVU–INE 2023 (`geoide.minvu.cl/.../Catastros/Áreas_Verdes_MINVU_INE_2023/FeatureServer/0`). No son objetos con medida en la versión mínima.

### 3.3 Reglas de ID

1. **El ID sale de la fuente, nunca de un número aleatorio.** Se usa el ID de Overture para edificios y tramos, el ID OSM para árboles, luminarias y estacionamientos, y `manzent` para manzanas.
2. **Los objetos derivados heredan el ID del padre** más un sufijo con significado: `roof:<bld>:r1`, `side:<seg>:L`.
3. **Una fachada se identifica por el tramo que enfrenta**, no por el índice de la arista. El orden de los vértices de una huella puede cambiar entre versiones, y con él el número de la arista. El tramo enfrentado es estable y deja lista la relación fachada ↔ fuente de ruido. Si una huella enfrenta dos veces el mismo tramo (esquina en L), se agrega `:<n>` ordenado por distancia al inicio del tramo.
4. **Los objetos generados se generan para la ciudad entera, una vez por objeto padre completo**, nunca por corte. `lamp:gen:<seg>:L:3` es la tercera luminaria del lado izquierdo **del tramo completo**, contada desde su inicio. Si se generara dentro del corte, el índice cambiaría según dónde corte el usuario y la trazabilidad se rompería.
5. **El lado L/R** se define respecto del sentido de digitalización del tramo de Overture. Si Overture invierte un tramo entre versiones, los lados se invierten. Esto se detecta al comparar snapshots (criterio 9.1).
6. **Verificar** en la documentación de Overture la garantía de estabilidad de sus ID (GERS) entre releases. Si no la hay, el snapshot fija el release y regenerar con otro release es un cambio de versión declarado.

### 3.4 Ancla y pertenencia

- **El ancla** de un edificio, techo, estacionamiento o manzana es su *point on surface* (un punto garantizado dentro del polígono, no el centroide, que puede caer fuera en formas en L). La de una fachada es el punto medio de la arista. La de un tramo, el punto medio de la línea. La de un sitio, luminaria o cable, su posición.
- **Un objeto está dentro del corte si su ancla cae dentro del polígono.** Un edificio cortado a la mitad entra o sale entero: así nunca hay medio techo con FV.
- **Un objeto del anillo** (ancla fuera del corte, a menos de 150 m) es contexto: da sombra y ruido de base, pero no crea candidatos.
- **La celda de almacenamiento** de un objeto es la celda de la grilla que contiene su ancla.

### 3.5 Dominio: quién decide sobre el objeto

| Valor | Cómo se infiere (en orden) | Efecto en la etapa ② y ③ |
|---|---|---|
| `bnup` | Calles, veredas, sitios, luminarias, cables, plazas MINVU y áreas verdes públicas | El municipio actúa directo (sujeto a reglas) |
| `fiscal_municipal` | SII destino y rol municipal (si 0.2 sale); si no, OSM `operator` o `amenity=townhall` (C) | Acción directa; permite FV vía Techos Solares Públicos (≥ 30 kWp) |
| `fiscal_otro` | SII u OSM: colegio público, hospital, etc. (C) | Condicionada: convenio con el órgano dueño |
| `privado` | SII destino con un solo rol | Condicionada: decisión del dueño; entra como incentivo, no como obra municipal |
| `copropiedad` | SII: varios roles en la huella, o `class = apartments` (C) | Condicionada: asamblea de copropietarios (50 % + 1 o 66 % según materia) |
| `desconocido` | No se pudo inferir | **Condicionada con "verificar dominio"**; nunca permitida (sección 6) |

### 3.6 Receptores

Los receptores son donde se miden los indicadores, y sin ellos no hay matriz de impacto. **No se guardan: se generan al cortar**, de forma determinista y con ID estable.

| Receptor | ID | Generación | Peso |
|---|---|---|---|
| Punto de vereda | `rec:<side_id>:<k>` | Cada 2 m a lo largo de la vereda **completa**, contados desde su inicio; se queda con los que caen dentro del corte | Peatones (proxy por clase de vía y paraderos GTFS · C) |
| Fachada | = `fac:<…>` | Objeto existente | Residentes de la fachada (5.3) |
| Pedazo de manzana | `mz:<manzent>@<corte>` | Manzanas con algún edificio residencial dentro del corte | Población del pedazo (5.3) |
| Cielo | `sky:<corte>` | Uno por corte | Flujo hemisférico superior total |

---

## 4. Fuentes por atributo y cobertura en Gran Santiago

Todo lo que el generador usa tiene que cubrir el bbox de Gran Santiago o tener un respaldo declarado.

| Insumo | Archivo o fuente | En disco hoy | Cobertura | Respaldo |
|---|---|---|---|---|
| Edificios | `data/base/edificios_santiago.parquet` | **No: release `datos`** | 1,29 M edificios | — (descargar del release) |
| Calles y veredas | `data/base/vialidad_santiago.parquet` | **No: release `datos`** (no está en el clon) | Todas las clases en Gran Santiago | — |
| Manzanas Censo 2024 | `data/base/manzanas_censo2024.parquet` | **No: release o raw** (no está en el clon) | RM completa, ~250 indicadores | — |
| Árboles OSM | `data/ambiente/arbolado_osm.parquet` | Sí | 77.628, muy desigual (0 en varias comunas) | Copas desde NDVI (S) |
| NDVI 10 m | `sat_ndvi_s2_2026-11.tif` | No: release | Gran Santiago | Árboles solo OSM, con advertencia |
| LST 30 m | `data/ambiente/sat_lst_landsat_verano2026.tif` | Sí | Gran Santiago | — |
| Luminarias OSM | `data/extra/web/osm_luminarias_chile.geojson` | Sí | 556 en Santiago; casi vacío en el resto | Generadas (S) |
| PRC usos | `data/sim/normativa/web/prc/<cut>.geojson` | Sí | 43 comunas | Sin dato → regla de la sección 6 |
| Altura normativa OCUC | `data/sim/normativa/web/altura_lite.geojson` | Sí | 25 comunas, base ~2010 | Sin dato → sección 6 |
| ZCH y monumentos | `data/urbano/web/ipt_patrimonio_zch.geojson`, `cmn_monumentos_poligonos.geojson` | Sí (los usa `normativa`) | RM | — |
| Zona lumínica DS 1 | `data/sim/normativa/web/luminica_cut.json` | Sí | Por comuna | — |
| SINIM 2024 | `data/social/indicadores/sinim.parquet` | Sí | 345 comunas | Ver 5.4 |
| Ruido Ld/Ln | Mapa de Ruido MMA 2023 | **No** (formato de descarga sin verificar) | 35 comunas | Proxy por clase de vía + buses/h, rotulado "proxy, no CNOSSOS" |
| Buses por hora | GTFS DTPM | No (descarga manual) | Red RED | Clase de vía |
| SII | Sección 0.2 | No | Por comuna, con login | Sección 0.2 |
| Alturas Google 2.5D | Sección 0.1 | No | Chile | Jerarquía `height_src` |

---

## 5. Corte libre y comunas

### 5.1 De polígono a pedazos

```
corte (polígono del usuario)
  └─ comunas que toca: booleanIntersects(comuna, corte)
       └─ pedazo c = objetos con ancla dentro del corte Y dentro de la comuna c
```

El pedazo **se define por sus objetos, no por un polígono recortado**. Su área para mostrar (m² del pedazo) se estima con una grilla de puntos de 10 m dentro del corte, clasificados por comuna. No se usa para ningún cálculo que entre al optimizador.

### 5.2 Calles del límite comunal

En Santiago el límite comunal suele ir por el eje de una calle. Un tramo se marca `cut = 'compartido'` si su eje queda a menos de 5 m del límite comunal en más del 50 % de su largo (parámetro).

- Sus veredas, luminarias y sitios **sí tienen comuna**: la del lado en que cae su ancla.
- Las medidas sobre el tramo mismo (zona 30, asfalto) quedan **condicionadas** con la llave "convenio entre municipios" (autoridad: ambos alcaldes; plazo: supuesto) y el costo se reparte **50/50 como supuesto editable**.

### 5.3 Población y residentes: la población sigue a los edificios

La manzana del Censo no se corta por geometría. Su población se reparte entre sus edificios residenciales, y el pedazo recibe la de los edificios cuyo ancla cae dentro.

```
peso_e = m² habitacionales SII del edificio e          (si 0.2 sale; conf A/C)
       | volumen del edificio e si es residencial probable (respaldo; conf C)

residencial probable = class ∈ {residential, apartments, house, …}
                       o class nulo y la manzana tiene viviendas en el Censo
                       (se excluyen solo las clases claramente no residenciales:
                        commercial, industrial, school, hospital, garage, etc.)
pob_e  = pob_manzana × peso_e / Σ peso de la manzana
pob_pedazo(c) = Σ pob_e  para e en el pedazo c
residentes_fachada f = pob_e × largo_f / perímetro expuesto de e
```

Las manzanas INE traen `cut` y no cruzan comunas, así que la agregación por comuna es exacta. La misma regla vale para 60+, discapacidad y hacinamiento.

### 5.4 Presupuesto y mantención de referencia por pedazo (D4)

```
B_ref(c)    = inversión_municipal_anual(c) × pob_pedazo(c) / pob_comuna(c) × años_ventana
Mant_ref(c) = gasto_anual_mantención(c)    × pob_pedazo(c) / pob_comuna(c)
```

- **`años_ventana` = 4 por defecto (D6): un periodo alcaldicio.** Es la misma ventana que fija qué es ejecutable: una medida condicionada cuyo plazo esperado excede la ventana queda fuera del plan, con su motivo. La ventana es editable. **2050 no es la ventana: es el horizonte de los efectos** (crecimiento de árboles, trayectoria del precio del carbono, normas con `vigencia` futura).
- **Dato faltante:** `sinim.parquet` de Estratos trae ingresos, gastos y disponibilidad presupuestaria por habitante, pero **no trae el gasto en inversión ni el de mantención de áreas verdes**. El generador debe bajar esos dos indicadores de `datos.sinim.gov.cl` (verificar sus nombres y años disponibles).
- **Respaldo mientras no estén:** `inversión ≈ disponibilidad_presupuestaria_por_hab × pob_comuna × f_inv`, con `f_inv` como supuesto editable (valor inicial a definir con la cifra SINIM de una comuna conocida). Se rotula S en pantalla.
- **En pantalla:** un slider por comuna, inicializado en `B_ref(c)`, con la leyenda "referencia: X % de la inversión comunal anual, proporcional a la población del pedazo". El panel muestra la **curva valor-presupuesto** de esa comuna: reoptimizar con B ∈ {0,5; 0,75; 1; 1,25; 1,5; 2} × B_ref, dejando fijas las demás comunas.

### 5.5 Qué se agrega a quién

| Magnitud | Se asigna a | Por qué |
|---|---|---|
| Costo (CAPEX, OPEX) | Comuna del **objeto** (o 50/50 si es compartido) | Paga quien es dueño del espacio |
| Beneficio físico (sombra, ruido, luz) | Comuna del **receptor** | Lo recibe quien vive o camina ahí |
| Presupuesto y mantención | Restricción **por comuna** | Cada municipio responde por su plata |
| Umbral de 5.000 UTM | Por proyecto de **cada municipio** | El SNI evalúa proyectos de una institución |
| Ficha IDI y matriz PACCC | Una **por comuna**, más una vista conjunta | Cada municipio postula lo suyo |

Cada ficha comunal muestra el beneficio **recibido** y el **generado**. Cuando una comuna financia sombra que disfruta la vecina, esa es la base de un convenio.

**Invariante:** para todo indicador aditivo, la suma de los pedazos es igual al total del corte (criterio 9.3).

### 5.6 Entradas por comuna que la etapa ② recibe

| Entrada | Fuente |
|---|---|
| PRC: zona, usos permitidos y prohibidos | `normativa/web/prc/<cut>.geojson` (por objeto) |
| Altura OCUC o null | `altura_lite.geojson` (por objeto) |
| Zona lumínica DS 1 | `luminica_cut.json` |
| B_ref, Mant_ref | 5.4 |
| Aporte municipal mínimo a Espacios Públicos | Res. Ex. 1323/2025 (Santiago 5 %, Providencia 11 %, La Pintana 0 %); tabla por comuna a transcribir del documento |
| Cobertura del mapa de ruido | Sí o no (35 comunas) |
| PACCC vigente | Por verificar; se muestra como contexto, no como regla |
| Calidad de datos del pedazo | Calculada: % de atributos por nivel de confianza, por tipo de objeto |

---

## 6. Política de datos faltantes

Una regla cuya entrada es `null` o tiene confianza S **no puede producir "permitida"**. Produce **condicionada**, con autoridad y llave **"verificar <dato> con <autoridad>"** (p. ej. "verificar altura máxima con DOM", "verificar dominio con SII o DOM") y el dato faltante nombrado en el registro. Esto mantiene los tres estados acordados (permitida, condicionada, excluida) y hace que el sistema nunca afirme lo que no sabe. El panel muestra, por pedazo, cuántos candidatos están condicionados solo por falta de datos: esa es la lista de qué catastro conviene levantar primero.

---

## 7. Almacenamiento, versiones e integración con Estratos

### 7.1 Archivos

```
Infra-2026/estratos/  (los crea el agente del compañero; este documento no edita Estratos)
  scripts/sim/sector2050/          Python con uv + DuckDB: generador de la escena
  data/sim/sector2050/web/
    snapshot.json                  snapshot_id, versiones de fuentes, generador, parámetros
    celdas/<celda_id>.json.gz      objetos con ancla en esa celda
    comunas.json                   entradas por comuna (5.6) + B_ref y Mant_ref
  visor/src/sim/sector2050/        módulo ModuloSim
    PEDIDOS.md                     pedidos al núcleo (7.2)
```

- **La grilla de almacenamiento** usa el mismo origen y paso de 500 m que la de `materia` (`data/sim/materia/web/grilla.geojson`, bbox -70,855..-70,445 × -33,654..-33,296), para que las celdas coincidan entre módulos. Pero esa grilla **no trae ID de celda y solo tiene las 4.777 celdas con edificios**, así que el generador crea la grilla completa del bbox con ID `c<fila>_<col>` contados desde la esquina suroeste.
- **Indexación de objetos largos:** un objeto se guarda en **todas las celdas que toca su geometría** (se deduplica por ID al cargar), aunque su pertenencia al corte y a la comuna se decida por ancla. Sin esto, un tramo de calle cuyo punto medio cae en una celda no cargada desaparecería de un corte que lo atraviesa.
- **Hijos generados en el navegador:** los sitios, las luminarias generadas, los cables y los receptores se generan **en el navegador** a partir de la geometría completa del padre (vereda o tramo), con la misma regla determinista y la versión del generador citada en `snapshot.json`. No se guardan, lo que reduce mucho el peso. Las luminarias y árboles de OSM sí se guardan.
- **El anillo de contexto es de 150 m.** Con el sol sobre 20° de altura (ventana de cálculo de sombra), la sombra mide como máximo 2,75 veces la altura, y 150 m cubre un edificio de unos 55 m. Las torres más altas cerca del borde se cargan igual, porque el anillo se amplía a `2,75 × h_max` de las celdas vecinas. Es un parámetro.
- **El tamaño** por celda y total se mide en la primera corrida del generador. No hay estimación confiable sin correrlo. Regla de destino, siguiendo la regla del repo: si `celdas/` cabe en unos 100 MB en total va en `web/` y a git; si no, se publica en el release `datos` y el visor la baja igual que los PMTiles. Las coordenadas se cuantizan a 1e-6 grados (~0,1 m).
- **Tope del corte:** como máximo unos **2.000 candidatos** o **4 km²** (lo que ocurra primero) para optimizar. Sobre el tope, el corte muestra el diagnóstico y la calidad de datos, pero pide achicarse para optimizar. Con ese tope, un corte toca pocas comunas y no choca con el máximo de 12 pilares del núcleo.
- **`snapshot_id`** = hash de (versiones y hashes de cada fuente, versión del generador, parámetros de generación). Todo plan cita el `snapshot_id` sobre el que se calculó. Un plan presentado al concejo no puede cambiar solo porque se regeneró la escena.

### 7.2 Hallazgos en el núcleo y pedidos

1. **El pilar por comuna mide la comuna entera, no el pedazo.** En `visor/src/main.ts:438` se arma `{ cut, feature: c }` con el polígono de la comuna completa, y `visor/src/sim-core.ts:301` llama a cada módulo con esa zona. Hoy afecta a todos los módulos. El pilar además se dibuja en el centroide de la comuna completa, que puede caer fuera del corte.
   - **Pedido:** pasar la intersección corte ∩ comuna. Ojo: `visor/src/geo.ts` (el reemplazo mínimo de turf) **no tiene `intersect`**; el dueño del núcleo decide entre implementar el recorte de polígonos o cargar una librería por CDN con `import()` dinámico (precedente: Three.js en `src/inmersion/motor.ts`).
   - **Respaldo en el módulo, sin tocar el núcleo:** el núcleo llama primero a `leer()` con el polígono original (`leerTodos(sel)` antes de los pilares). El módulo guarda ese polígono y, en las llamadas por comuna, filtra sus objetos por ancla en el corte y por `cut`. Como la pertenencia es por punto en polígono, el módulo no necesita intersecar.
2. **La selección libre ya existe.** `Tool = 'poligono'` en `main.ts` entrega un polígono arbitrario. No hace falta pedir una herramienta "Cuadrado".
3. **Los demás pedidos ya identificados** (año hasta 2050, `Seleccion.plan?`, ocultar edificios por ID, categoría `extra` en `CATS`) siguen vigentes y no son de esta etapa.

---

### 7.3 Interfaz que entrega esta etapa

Solo una **capa de diagnóstico de la escena** en MapLibre (no en la escena Three.js de `src/inmersion/`): `fill-extrusion` para edificios, `line` para tramos y veredas y `circle` para objetos puntuales, coloreados por tipo, con **borde o trama distinta si `generado = true`** y opacidad por nivel de confianza. Al hacer clic se ve la ficha del objeto con cada atributo, su fuente y su confianza. El render 2050 y el panel "¿por qué?" completo son de etapas siguientes y reutilizan esta capa.

## 8. Lo que entrega esta etapa a la siguiente

```ts
interface CorteListo {
  snapshot_id: string;
  corte: GeoJSON.Polygon;
  objetos: Objeto[];          // dentro del corte (decidibles)
  contexto: Objeto[];         // anillo
  receptores: Receptor[];
  pedazos: Array<{
    cut: string;
    objetos_ids: string[];
    pob: number;  pob_60: number;
    B_ref: number; Mant_ref: number;
    entradas: EntradasComuna;   // 5.6
    calidad: Record<TipoObjeto, Record<'A'|'B'|'C'|'S', number>>;
  }>;
  compartidos: string[];      // ids de tramos de límite
}
```

La etapa ② construye los candidatos objeto × medida sobre `objetos`. La matriz de sombra a[r,k] se calcula **en el navegador**, por proyección analítica del polígono de sombra de cada prisma o copa a N posiciones del sol sobre los receptores (se diseña en el documento de candidatos y se mide en la primera hora junto con highs-js).

---

## 9. Criterios de aceptación

1. **Determinismo:** dos corridas del generador con las mismas fuentes y parámetros producen el mismo `snapshot_id` y archivos idénticos byte a byte.
2. **Invariancia al corte:** un objeto tiene el mismo ID y los mismos atributos en dos cortes distintos que lo contengan. Prueba: un corte A, un corte B que se solapa con A, y comparar los objetos comunes, incluidos los generados y los receptores.
3. **Suma por comuna:** en un corte que cruce dos comunas, la población, la cantidad de objetos y todo indicador aditivo de los pedazos suman exactamente el total del corte.
4. **Nada permitido por omisión:** ninguna regla con entrada `null` o con confianza S produce "permitida" (prueba con una comuna sin altura OCUC).
5. **Etiquetado:** todo objeto con `generado = true` y todo atributo con confianza S se distinguen en la capa de diagnóstico y en la ficha del objeto (7.3).
6. **Rendimiento:** un corte de unos 500 × 500 m en Santiago centro pasa de polígono a `CorteListo` en menos de 2 s en un portátil normal (a medir; si no se cumple, reducir el anillo o el paso de receptores).
7. **Cobertura:** en cualquier corte dentro del bbox de Gran Santiago hay edificios, tramos, veredas, manzanas y entradas por comuna; los demás tipos pueden estar vacíos solo con aviso.
8. **Cita:** cada atributo de cada objeto se puede rastrear hasta su fuente y versión en `snapshot.json`.

---

## 10. Lo que queda al implementador

- La elección de la librería y el método para el NDVI → copas (umbral, tamaño mínimo de copa).
- El formato interno de `celdas/*.json.gz` (claves cortas, cuantización de coordenadas a 1e-6), siempre que se cumplan los criterios 9.1 y 9.2.
- Los valores por defecto de los supuestos (espaciamientos, anchos por clase de vía, alturas de copa), siempre que estén en un único archivo de parámetros versionado y citado en `snapshot.json`.
- Cómo el módulo guarda el polígono original para el respaldo de 7.2.

## 11. Decisiones tomadas por el diseñador (para revisión del usuario)

1. La pertenencia al corte y a la comuna es por **ancla** (punto en la superficie), no por recorte geométrico.
2. Las **fachadas** se identifican por el tramo que enfrentan.
3. Los **objetos generados** se generan una vez por objeto padre completo, para la ciudad entera.
4. **Los receptores** van cada 2 m de vereda y se generan al cortar.
5. **El costo va a la comuna del objeto y el beneficio a la del receptor**; los tramos de límite son compartidos, 50/50 y condicionados por convenio.
6. **La población se reparte por edificio** (m² habitacionales SII o volumen) y no por área de manzana.
7. **Faltar un dato produce "condicionada: verificar"**, nunca "permitida".
8. **Almacenamiento en la grilla de 500 m de `materia`**, con anillo de contexto de 150 m ampliable.
9. **El `dominio` es atributo obligatorio**, con seis valores.
10. **La sección 0 no bloquea**: el generador parte con respaldos; tope de 2 h por investigación; el paso con credenciales lo hace una persona.
11. **Los objetos largos se indexan en todas las celdas que tocan**, y los hijos generados (sitios, luminarias, cables, receptores) se generan en el navegador desde el padre completo.
12. **Un edificio con `class` nulo cuenta como residencial probable** si su manzana tiene viviendas.
13. **Tope del corte para optimizar**: ~2.000 candidatos o 4 km².
14. **La interfaz de esta etapa** es una capa de diagnóstico en MapLibre, no la escena Three.js.
