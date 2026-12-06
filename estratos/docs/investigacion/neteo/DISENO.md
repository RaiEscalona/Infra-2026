# NETEO · Documento de diseño

v4 · 22:28 · cierre: nueva columna vertebral del equipo, tres modos con un solo motor de objetivos y restricciones (§2b). v3 · 22:27 · ronda 3 (con el análisis C de AccessChile): suma la accesibilidad universal (sección 10) por pedido del coordinador, con la investigación AccessChile de Rai. v2 · 22:13 · ronda 2: incorpora las decisiones del equipo de las 22:10 (antes y después en la inmersión, IFC como entrada
estándar, estrellas y transición a cargo del agente de inmersión) y las tres críticas del abogado del diablo (sección 9),
con sus correcciones ya aplicadas en las secciones 2 a 8. El plan de construcción está en `PLAN.md` (ronda 3).

Leído para esta versión: BRIEF.md (pivote 21:59), ideas/FINALISTAS.md, investigacion/RESUMEN.md, los README de
`visor/src/sim/*/` y de `visor/src/inmersion/`, `visor/src/sim/contrato.ts`, `project.ts`, `sim-core.ts`; de los otros agentes:
`generacion_optimizacion.md`, `arquitectura_sistema.md`, `evaluador_diseno.md`, `estetica.md`, `_borrador_ingesta.md`,
`_borrador_sota.md`, `_casos_chile_y_costos.md`, `_casos_internacionales.md`; y en `data/neteo/`: `coeficientes.json` (115
coeficientes: 45 de confianza alta, 35 media, 35 baja), `icu_calibracion.json`, `especies.json`, `escena_base_13101021005024.json`,
`escena_resultado_{A,B,C}.json` e `ingesta_ejemplo_ifc.json`. `metricas.md` seguía en borrador.

---

## 1. Nombre

| Opción | A favor | En contra |
|---|---|---|
| **NETEO** | Doble sentido chileno: *neto* (el balance que se lleva a cero o a positivo) y *netear* (hablar claro, sin rodeos). Las dos mitades del producto son esas: un balance y una conversación honesta con el barrio. Ya es el nombre de trabajo del equipo. | Fuera de Chile no se entiende el juego de palabras. |
| **Manzana Neta** | Dice la unidad (la manzana del Censo, la misma clave de los datos) y la meta. Suena a certificado. | Largo como marca; reduce el producto a la manzana cuando también trabaja con un edificio o un terreno. |
| **Quillay** | Árbol nativo de Santiago, resistente a la sequía, símbolo de lo que propone el diseño. | No dice qué hace. |

**Recomendación: NETEO** como producto, y **"manzana neta"** como nombre de la ficha que entrega (el balance de una manzana,
un edificio o un terreno, antes y después). Cierre: *"NETEO: la ciudad, con las cuentas claras."*

## 2. Tesis en una frase

**NETEO toma una manzana, un proyecto en BIM o un terreno, genera decenas de rediseños construibles que bajan su huella
(carbono, calor, agua lluvia, biodiversidad) y dejan la calle accesible para todos, sin salirse de la norma, el presupuesto ni el
agua disponible, muestra cuánto
mueve cada uno con cifras citadas y su incertidumbre, y deja caminar el antes y el después en primera persona.**

Tres principios que salieron de la ronda 2 y ordenan todo:

1. **Cada intervención se juzga donde de verdad mueve la aguja.** El carbono se netea con energía solar, envolvente y, sobre
   todo, **no demoliendo**; los árboles y techos verdes casi no mueven el carbono (el secuestro de copa es del orden de 1 kgCO₂
   por m² de copa al año, `seq_copa_kgC_m2` = 0,28 kgC × 3,67, con un descuento de 0,65 para Santiago), pero sí la sombra
   peatonal, la retención de lluvia y el hábitat. NETEO lo muestra así, aunque le quite épica.
2. **"Neto" solo donde la contabilidad cierra.** Para el carbono hay un balance de verdad (tCO₂e en 30 años, operacional más
   incorporado, con el factor de la red que baja de 0,20 tCO₂e/MWh en 2024 a ~0,03 en 2050). Para calor, agua y biodiversidad
   no se inventa un "neto": se muestra **la mejora contra la línea base** en indicadores que ya usan ciudades reales (factor de
   biotopo de Berlín, Índice de Singapur, regla 3-30-300, UTCI bajo sombra). Nunca un puntaje verde único.
3. **Lo que no se puede netear se dice.** Si una restricción hace imposible netear ("solo fachadas"), el sistema lo informa y
   dice qué restricción liberar. El caso B del prototipo ya lo muestra: con solo fachadas, el optimizador gasta 280 de 2.000 UF
   porque cada m² extra empeora el balance de agua.

## 2b. Columna vertebral: tres modos, un motor de objetivos y restricciones

Definición final del equipo (22:25). **Manda sobre el resto del documento**: si algo de las secciones 4 a 10 no calza, vale esto.
Decisiones de Jean: modo 1 en **Cerro Navia**; rúbrica de Infra Futuro (Impacto 35, Creatividad 25, Funcionalidad 25,
Técnica 15; la Hack CChC 2026 es otro evento); **web-ifc por CDN aprobado**, con versión fija y carga diferida solo en el modo 2;
sin Higgsfield (todo procedural).

| Modo | Qué recibe | Qué es mutable por defecto | Qué viene fijo | Restricciones típicas |
|---|---|---|---|---|
| **1. Reestructurar una zona existente** | Manzana o polígono | `fachadas`, `techos`, `suelo`; `calles` y `edificios` solo si el usuario los libera | Volumen de los edificios, trazado de calles | "No modificar calles"; "solo fachadas y techos"; "gastar el mismo presupuesto que X" (igual al de una referencia) |
| **2. Optimizar una estructura dada** | Edificio, plano o proyecto: IFC (estándar), dibujo o GeoJSON | `fachadas`, `techos`, `suelo` del predio, y `edificios` (volumen) dentro de la superficie pedida | Calles, vecinos, superficie objetivo | m² objetivo (mínimo o exacto), presupuesto, normativa, accesibilidad |
| **3. Armar un proyecto en una zona vacía o concreta** | Polígono + **programa** ("N casas de tales características", edificios, parques o combinaciones) | `programa` (dónde y cómo va cada pieza), y luego `fachadas`, `techos`, `suelo` de lo armado | Calles del borde, normativa del predio | Cumplir el programa exacto, presupuesto, normativa, accesibilidad |

Los tres usan **el mismo motor y el mismo esquema**: cambia solo qué ranuras son mutables y qué viene fijado. Los objetivos se
eligen y combinan igual en los tres.

### Esquema `neteo-restricciones/0.2` (reemplaza al 0.1 de `arquitectura_sistema.md` §3.1, compatible hacia atrás)

```jsonc
{
  "version": "neteo-restricciones/0.2",
  "modo": "reestructurar" | "optimizar" | "armar",
  "mutable": ["fachadas", "techos", "suelo"],          // subconjunto de calles|edificios|fachadas|techos|suelo|programa; default según el modo
  "referencias": {                                       // contra qué se miden las restricciones relativas
    "base":  { "tipo": "linea_base" },                   // la escena tal como está
    "X":     { "tipo": "escena", "id": "repavimentacion_convencional" }   // u otra propuesta o proyecto guardado
  },
  "restricciones": [
    { "metrica": "costo.capex_uf",        "op": "<=", "valor": 30000 },                               // rango (cota)
    { "metrica": "costo.capex_uf",        "op": "==", "relativo_a": "X", "factor": 1.0, "tol": 0.02 }, // igual a una referencia
    { "metrica": "superficie.util_m2",    "op": ">=", "relativo_a": "base", "factor": 1.0 },           // m² mínimo (modo 2)
    { "metrica": "superficie.util_m2",    "op": "entre", "min": 3900, "max": 4100 },                   // m² exacto con tolerancia
    { "metrica": "agua.riego_verano_m3",  "op": "<=", "valor": 800 },
    { "metrica": "acceso.tramos_empeorados", "op": "==", "valor": 0 },                                 // accesibilidad: no empeorar
    { "regla": "normativa" }, { "regla": "accesibilidad_oguc_2_2_8" }, { "regla": "solo_nativas" }    // reglas con nombre, duras
  ],
  "programa": [                                          // modo 3 (y opcional en 2): piezas a construir
    { "pieza": "casa",   "cantidad": 20, "caracteristicas": { "m2": 60, "pisos": 2, "dormitorios": 3, "patio_min_m2": 20 } },
    { "pieza": "parque", "cantidad": 1,  "caracteristicas": { "m2_min": 2000 } },
    { "pieza": "edificio", "cantidad": 1, "caracteristicas": { "uso": "equipamiento", "m2": 800, "pisos_max": 3 } }
  ],
  "objetivos": [                                         // múltiples, con dirección y peso; el frente de Pareto se calcula sobre ellos
    { "id": "calor",          "dir": "min", "peso": 3 },
    { "id": "acceso",         "dir": "max", "peso": 2 },
    { "id": "carbono_neto_30a", "dir": "min", "peso": 1 }
  ],
  "texto_original": "solo fachadas y techos, mismo presupuesto que repavimentar", "notas": ["supuestos del traductor"]
}
```

Cómo lo trata el motor (`arquitectura_sistema.md` §5, sin cambiar el algoritmo):
- **Duras** (todas las `restricciones` y `reglas`): por reparación. Las de rango se imponen escalando como hoy; las de **igualdad**
  (presupuesto = el de X ± tol) se reparan escalando hacia arriba o hacia abajo hasta la banda, y si no se puede, la propuesta se
  descarta y se informa; las **relativas** se resuelven evaluando primero la referencia con el mismo evaluador.
- **Programa**: la cantidad es dura (igualdad); el genoma decide disposición, orientación y tipología de cada pieza con reglas tipo CGA
  (casas en hilera, pareadas o aisladas con patio; parque como ranura de suelo), y después se visten con las mismas tipologías.
- **Objetivos**: cada uno normalizado contra la base (0 = base, 1 = meta) y con signo según `dir`; la aptitud es la suma ponderada,
  y el frente de Pareto se calcula sobre los objetivos elegidos (máx. 4 para que se lea).

### Catálogo de objetivos seleccionables

Las ids de métrica se alinean con `metricas.md` §8 y `evaluador_diseno.md` (tarea M2 del PLAN). Todos se muestran como base,
propuesta y Δ con p10–p90 y confianza.

| Objetivo (`id`) | Dir. | Métrica del evaluador | Unidad | Lo honesto de mostrar al lado |
|---|---|---|---|---|
| `carbono_neto_30a` | min | Incorporado (A1–A5) + operacional con red decreciente − secuestro, acumulado a 30 años (`metricas.md` §1) | tCO₂e | Qué parte viene de energía, cuál de evitar cemento y cuál del verde (barra apilada) |
| `evitar_cemento` | max | Carbono incorporado evitado por reusar en vez de demoler, hormigón bajo en clínker o madera (§1a) | tCO₂e | Es la palanca más grande: 167 a 420 kgCO₂e por m² de hormigón nuevo |
| `captura_co2` | max | Secuestro de copa y suelo (§1c: `seq_copa_kgC_m2` × `c_a_co2`, descuento de Santiago) | tCO₂/año | **Siempre junto a `evitar_cemento`**: un árbol maduro captura ~10–30 kgCO₂/año, así que compensar 1 m² de edificio nuevo toma de 6 a 40 años-árbol |
| `produccion_o2` | max | La misma captura expresada en oxígeno: kg O₂ = kg C secuestrado × 32/12 (Nowak, Hoehn y Crane 2007, *Arboriculture & Urban Forestry* 33:220; coeficiente `o2_por_c` a agregar a `coeficientes.json`) | t O₂/año | Rótulo fijo: "el oxígeno del aire no escasea; es la captura de carbono en otra unidad". Se ofrece porque lo piden, no como meta |
| `calor` | min | UTCI en veredas a las 15:00 del 21-ene bajo sombra (`dutci_sombra_arbol`) y fracción de vereda en sombra; ΔLST del modelo local como contexto (§2) | °C UTCI; % | LST es temperatura de superficie y su modelo es asociación, no causa |
| `aire` | max | Remoción de MP2,5 y NO₂ por copa (§3) | kg/año | Aviso de cañón: árboles que cierran una calle estrecha pueden empeorar el NO₂ a nivel de calle |
| `agua` | max / min | Escorrentía evitada en invierno (max) y riego de verano (min), por separado (§4) | m³/año | Solo se "netean" si hay cosecha y estanque con su volumen y costo |
| `biodiversidad` | max | Factor de biotopo (BAF), Índice de Singapur, % nativas, regla 10-20-30 (§5) | índice 0–1 | "Condiciones para la biodiversidad", no especies observadas |
| `acceso` | max | Demanda del Censo 2024 con ruta continua, accesible y sombreada a CESFAM, paradero y plaza, con paquetes de ruta (PLAN §4) | personas | Estado actual de la vereda "desconocido" donde no hay dato; diseña, no audita |
| `belleza` | max | Puntaje de atractivo de `estetica.md` §6 (GVI, estratos, diversidad, nativas, estacionalidad, continuidad), pesos visibles | índice 0–1 | Los pesos son una decisión nuestra y el usuario los mueve |
| `costo` | min | CAPEX y mantención anual (`intervenciones.json`) | UF; UF/año | Cuántos costos tienen fuente chilena y cuántos son conversiones |
| `superficie` | max | m² útiles (modos 2 y 3) | m² | — |

### Un caso de cada modo en la demo (detalle en PLAN §1)

1. **Reestructurar** — Cerro Navia (decisión de Jean): "solo fachadas y techos, sin tocar calles, con el mismo presupuesto que repavimentar
   las veredas igual que antes" (la referencia X se calcula con la acera SERVIU, 1,0089 UF/m²). Objetivos: calor y acceso.
2. **Optimizar** — un IFC de muestra (convertido de antemano) o un edificio dibujado: "m² ≥ los del proyecto, presupuesto
   adicional ≤ N UF". Objetivos: carbono neto y calor.
3. **Armar** — un sitio eriazo: "20 casas de 2 pisos y 60 m² con patio, y un parque de 2.000 m²". Objetivos: calor, agua,
   biodiversidad. **Ojo, hallazgo de esta ronda:** el eriazo de Pudahuel que eligió el agente de datos
   (`data/neteo/pilotos/eriazo-pudahuel.geojson`, 48,2 ha) está en zonas AVUP, L y M del PRC, que **prohíben el uso residencial**.
   La regla `normativa` del motor rechazaría las casas. Opciones: elegir otro eriazo con zona residencial de
   `data/neteo/pilotos/raw/eriazos_candidatos.parquet`, o mantener Pudahuel con un programa permitido (parque + equipamiento
   deportivo o cultural) y mostrar en la demo que el sistema avisa "aquí la norma no permite vivienda". Lo recomendado está en
   PLAN §1.

## 3. Usuarios y la decisión de cada uno

| Usuario | Decisión concreta que toma con NETEO | Qué necesita ver | Palanca legal o de negocio |
|---|---|---|---|
| **Inmobiliaria o constructora socia de la CChC** (usuario principal de la demo) | Qué versión de su proyecto en BIM construir: la que mantiene la superficie vendible, cuesta poco más, se paga sola en la parte solar, suma puntos de certificación y llega con menos rechazo a la participación. | Su IFC cargado; el catálogo de variantes; CAPEX, OPEX y retorno de la parte solar; carbono en 30 años; Asamblea antes y después. | CES y CVS; Calificación Energética; incentivos del PRC (art. 184 LGUC); aportes al espacio público (Ley 20.958) que puede pagar en obra verde en vez de dinero. |
| **DOM municipal** | Qué incentivos y condiciones escribir en el PRC que debe actualizar (Ley 21.770, plazos de 18 a 24 meses), y qué negociar como aporte al espacio público. | Línea base de la manzana y la diferencia entre el proyecto tal cual y su versión neteada, con la norma vigente como límite duro. | La DOM **no puede exigir más allá de la norma**: NETEO le sirve para diseñar el incentivo y la conversación, no para negar un permiso. |
| **SEREMI MINVU** (y el GORE que financia) | Dónde invertir primero el espacio público y el arbolado, y qué estándar pedir en los planes que revisa. | Ranking de manzanas por déficit (calor de superficie, copa, verde por habitante contra SIEDU) y mejora por UF invertida. | Programas de espacio público (4 a 5,5 UF/m² de estándar MINVU 2025), planes de inversión de la Ley 20.958, estándares SIEDU. |
| **Arquitecto o arquitecta** | Desde qué alternativa partir y qué trade-off aceptar. | Catálogo diverso (MAP-Elites), cada pieza editable, reglas explícitas, y la propuesta de vuelta en su formato (IFC o GeoJSON). | Es su herramienta de anteproyecto; NETEO propone, no firma. |
| **Vecina o vecino** | Si apoya la propuesta y qué le pediría cambiar. | Su calle en primera persona, antes y después: sombra en verano, sol en invierno, árboles, agua; y cifras simples (grados de UTCI en su vereda, no "−0,14 °C de LST promedio"). | Participación temprana; la Asamblea de What If prepara la formal, no la reemplaza. |

Quien paga es la inmobiliaria (y el municipio por licencia); quien legitima es el vecino; quien fija la regla es MINVU y la
DOM. La demo se cuenta desde la inmobiliaria con su IFC y desde la DOM con la manzana.

## 4. Las tres entradas (= los tres modos de §2b; esta sección detalla cómo entra cada uno)

Las tres terminan en la misma **escena** (`neteo-escena/0.1`, definida en `arquitectura_sistema.md` §2: parcelas, edificios
con aristas y techos, calles, superficies y vegetación, en metros locales UTM 19S) más las **restricciones**
(`neteo-restricciones/0.1`). Cambia solo qué "ranuras" del generador quedan abiertas.

| Entrada | Cómo entra | Restricciones por defecto | Ranuras abiertas |
|---|---|---|---|
| **1. Zona existente** | `Seleccion.tipo = 'zona'`: clic en una manzana (código INE) o polígono. La escena sale del Censo, Overture y `data/base` (`extraer_manzana.py`; en el visor, desde las teselas cargadas). | Calles fijas; volumen de los edificios fijo; norma; presupuesto; agua de riego máxima. | Techos, fachadas (sin medianeras), suelo libre y calles no bloqueadas. |
| **2. Proyecto en BIM (IFC), estándar** | **IFC es el formato de entrada estándar** (decisión del equipo, 22:10: así se arman las estructuras). `web-ifc@0.0.81` ya probado con IFC2X3 de Revit e IFC4 (35 a 50 ms por archivo; muros, losas, techos, espacios y pisos con alturas reales). En la demo, el IFC se convierte de antemano con `scripts/neteo/ingesta/ifc_a_escena.mjs`; en el producto, `web-ifc` en un Worker con carga diferida. **Siempre** se ofrece anclaje manual con dos puntos (`georef_2puntos.mjs`), porque Revit suele dejar la georreferencia en Boston. Respaldo: dibujar huella y altura en el mapa (`project.ts`), y DXF o imagen como borrador. | Superficie vendible ± 0 %; altura y constructibilidad del PRC (desde `normativa`); presupuesto adicional por m². | Techos por nivel, fachadas por cara, terrazas y retranqueos, primer piso, predio. |
| **3. Terreno vacío** | Polígono + número de estructuras + uso + superficie objetivo. | Norma (altura, constructibilidad, ocupación), superficie, presupuesto. | Además, las ranuras de volumen (tipología, pisos, orientación, posición) con reglas tipo CGA; luego las mismas de techo, fachada y suelo. |

Salida simétrica (para el arquitecto, P2): la propuesta se devuelve como GeoJSON por capa y, si hay tiempo, como IFC
(`web-ifc` también escribe), para seguir en Revit o Archicad. Sin eso, el arquitecto la ve como una maqueta ajena.

## 5. El ciclo: analizar → restringir → generar → evaluar → elegir → recorrer

1. **Analizar (línea base).** El sondaje del núcleo (`sim-core.ts`, `sondear`) ya junta las lecturas de todos los módulos.
   NETEO las ordena como el **estado de cuenta** de la escena: `materia` (carbono incorporado del stock), `cielo-comun` (horas de
   sol por techo y fachada: dónde rinde un panel, dónde vive una enredadera), `fuego-aire` (corredor de ventilación, MP2,5),
   `subsuelo` (napa somera, acuífero cerrado, decretos de escasez), `barrio` (m² de verde por habitante contra SIEDU),
   `normativa` (altura y patrimonio), y `data/ambiente/web/` (temperatura de superficie de verano Landsat y NDVI Sentinel-2).
2. **Restringir.** Frase en español ("no cambiar calles, presupuesto 30.000 UF, agua < 800 m3") → parser de reglas siempre, y
   Claude con esquema como traductor opcional; si difieren, gana la más restrictiva y se le pregunta al usuario. Además,
   candados visibles en el panel. El cumplimiento nunca depende del LLM: `reparar()` impone las duras sobre cada genoma.
3. **Generar.** Gramática de tipologías parametrizada (techo frío, verde nativo extensivo, techo-parque, PV, biosolar,
   brise-soleil con jardinera, fachada modular, enredadera en cables, bosque de bolsillo, jardín de lluvia, pavimento
   permeable, pradera nativa, árbol de calle; y para obra nueva: torre con terrazas en cascada, patio ventilado, corredor verde,
   quebrada restaurada). Especies de `especies.json`, nativas por defecto, con la regla 10-20-30 contra el monocultivo.
4. **Evaluar.** Dos niveles: sustituto lineal para la búsqueda (0,15 ms por propuesta; 20.000 evaluaciones en 2,9 s en la
   manzana real) y evaluador completo con Monte Carlo (p10 a p90) para las 10 finalistas, leyendo solo `coeficientes.json` por
   `id`. Correcciones de la ronda 2 que el evaluador debe aplicar (sección 9): sombra sobre los techos antes de contar PV;
   factor de la red decreciente; agua separada en invierno y verano; enfriamiento reportado como UTCI en veredas además de LST.
5. **Elegir.** MAP-Elites entrega un catálogo de propuestas distintas ("la vertical", "la de suelo", "la más diversa", "la de
   más carbono") y de ahí sale el frente de Pareto. Se muestran tres con nombre, más el puntaje de atractivo de `estetica.md`
   (GVI, estratos, diversidad, nativas, estacionalidad, continuidad, con pesos explícitos que el usuario mueve), y la
   **Asamblea**: los mismos vecinos sintéticos de What If ante el antes y el después.
6. **Recorrer: antes y después en primera persona.** Decisión del equipo (22:10): la vista de recorrido es el modo inmersivo
   que ya existe, el botón **"Mirar desde aquí"** (`src/inmersion/`). En el mapa, la reconstrucción se anima en 16 s (deconstruir,
   techos, fachadas, suelo, crecer; ya descrita en `animacion.fases` de la escena resultado). Luego se entra a la calle y un
   interruptor **Antes / Después** (el mismo lugar del interruptor hoy / sin luz / proyecto A-B de Cielo Común) cambia la escena:
   aparecen los árboles, las jardineras y el pavimento, en **modo día de verano** a las 15:00 con sombras, y la cifra de abajo
   pasa de "estrellas visibles" a "UTCI en esta vereda" y "% de verde visible (GVI)". La transición de entrada y el rendimiento
   de las estrellas los está mejorando en paralelo el agente de inmersión; NETEO no los toca, solo agrega sus capas con la API
   `construir(e)` del motor.

## 6. Qué se reutiliza de lo ya construido

| Pieza existente | Rol en NETEO |
|---|---|
| Núcleo, contrato `ModuloSim` y sondaje | NETEO es `visor/src/sim/neteo/` y usa `ctx.lecturas` para la línea base de los demás. El selector A/B global (`Escenario.variante`) alterna antes (A) y después (B). |
| `project.ts` | Respaldo de la entrada 2 (dibujar huella y altura) y `shadowOf` para la sombra sobre techos. |
| `inmersion/motor.ts`, `entorno.ts` | El recorrido antes y después: `entrarInmersion({ construir })`, con edificios del mapa, relieve y calles ya resueltos. |
| `cielo-comun/calc.ts` y su worker | Horizonte por techo y fachada: factor de sombra del PV y sol de las enredaderas; la sombra de invierno que la propuesta no debe empeorar. |
| `materia` | Carbono incorporado de lo nuevo o lo demolido, y el argumento de no demoler. |
| `fuego-aire` | Que los árboles y volúmenes nuevos no tapen un corredor de ventilación (z0). |
| `subsuelo` | Dónde infiltrar (no sobre napa somera) y el costo del agua en un acuífero cerrado. |
| `barrio` | Verde por habitante y distancia a plaza contra SIEDU, antes y después. |
| `normativa` (Croma) | Altura, constructibilidad y patrimonio como restricciones duras; el camino del permiso de la propuesta. |
| `asamblea` y What If | Apoyo antes y después con los mismos agentes, IC y frases. |
| `boveda` | Fuera del núcleo; solo la luz de la propuesta cumple el DS 1/2022 (≤ 2.700 K, sin flujo al hemisferio superior). |

## 7. Qué se deja de lado

- CFD, ENVI-met, EnergyPlus y cálculo estructural: coeficientes citados con rango y confianza a la vista.
- Todo Chile: el MVP es el Gran Santiago y la demo, dos escenas (la manzana de Santiago centro, ya corrida, y un proyecto IFC).
- Leer DXF e imágenes de planos como camino de la demo (quedan de respaldo).
- Generar imágenes con IA para "embellecer": la belleza sale de reglas y especies reales.
- Presupuesto de obra y permisos reales: rangos de referencia en UF.
- El cielo nocturno y Bóveda como hilo narrativo; queda el respeto a la Norma Lumínica y las estrellas como guiño en la
  inmersión nocturna.
- Un puntaje verde único.

## 8. Qué se demuestra y con qué cifra (para no prometer de más)

| Afirmación de la demo | De dónde sale | Confianza |
|---|---|---|
| "Esta manzana del centro puede compensar del orden de X tCO₂e al año con solar en 14 techos" | Prototipo, caso A: 371 tCO₂e/año y 1,31 GWh/año **antes** de la corrección por sombra y por red decreciente; la cifra final la da el evaluador corregido | estimado; PV de PVGIS para Santiago |
| "Solo fachadas no netea en Santiago" | Prototipo, caso B | estimado, pero robusto: depende del signo, no del valor |
| "Prioriza biodiversidad: 7 hábitats, 32 especies nativas, 1.472 m³ de lluvia retenida, por 14.985 UF" | Prototipo, caso C | estimado |
| "Calle más fresca" | Calibración local LST de Santiago (Landsat verano 2026, 571.046 píxeles; `icu_calibracion.json`) y ΔUTCI bajo copa (−6 °C, `dutci_sombra_arbol`) | modelado (LST) y estimado (UTCI) |
| "La gente lo apoya más" | What If, mismos agentes antes y después | exploración de escenarios, no encuesta |

## 9. Ronda 2: el abogado del diablo

### 9.1 Jurado escéptico de la CChC

**¿Es creíble?** En parte. A favor: corre sobre una manzana real con datos abiertos chilenos, en segundos, y cada cifra trae
fuente. En contra: el 98 % de las alturas de Santiago son estimadas; 35 de 115 coeficientes son de confianza baja; varios
costos son conversiones desde EE. UU. o España (techo verde extensivo, muro verde, jardín de lluvia); no hay un caso chileno
construido contra el cual validar. **Corrección:** la demo muestra la confianza de cada cifra en el mismo lugar que la cifra,
abre con un caso donde el resultado no depende del valor exacto (B: "solo fachadas no netea") y propone como siguiente paso
validar contra un edificio real medido (por ejemplo, el Consorcio de Las Condes o un proyecto CES con datos de consumo).

**¿Es útil?** Lo es si responde una pregunta que hoy cuesta plata: "¿qué le agrego a este proyecto para que pase mejor el
permiso, la participación y la certificación, y cuánto cuesta?". Forma, TestFit y Delve evalúan lo dibujado u optimizan
rentabilidad; ninguno trata el verde como variable con su costo en agua (`_borrador_sota.md`). **Corrección:** la entrada
estrella de la demo pasa a ser el **IFC de un proyecto** (decisión del equipo) y no la manzana del centro: es el objeto con
el que trabaja el socio de la CChC. La manzana queda para la DOM y la SEREMI.

**¿Cuánto cuesta en la vida real?** Dos costos distintos:
- *Las obras*: el caso A gasta 29.970 UF (~$1.242 millones). La parte solar se paga sola (1,31 GWh/año a precio de
  autoconsumo es del orden de 3.000 a 4.000 UF/año, retorno de 6 a 10 años; a verificar con el precio regulado del día); la
  parte verde no, y necesita incentivo (art. 184, aportes de la Ley 20.958) o fondo público (4 a 5,5 UF/m² es el estándar
  MINVU de espacio público). Además, en un edificio existente cambiar el techo exige acuerdo de la asamblea de copropietarios
  (Ley 21.442) y revisar la carga: por eso los techos existentes solo admiten extensivo (≤ 150 kg/m²) salvo refuerzo.
- *El software*: datos abiertos ya procesados; por comuna nueva, extraer escenas y revisar alturas. Lo caro es mantener
  `coeficientes.json` al día y validado. **Corrección:** la ficha separa "se paga sola", "necesita incentivo" y "necesita
  fondo público", y cada propuesta dice quién debe aprobarla (DOM, asamblea de copropietarios, SEREMI).

### 9.2 Científico: ¿métricas defendibles o greenwashing con lindos gráficos?

| Riesgo | Por qué es un problema | Corrección en el diseño |
|---|---|---|
| **"Carbono neto" dominado por PV sin sombra** | En el centro, los techos bajos entre torres pierden sol; el prototipo no lo descuenta y lo reconoce. Sobrestima la cifra estrella. | P0: factor de sombra por techo con `cielo-comun/calc.ts` antes de mostrar cualquier tCO₂e. |
| **Factor de la red fijo** | Con 0,20 tCO₂e/MWh hoy y ~0,03 en 2050, el crédito del PV cae ~85 % en 25 años; contarlo fijo infla el neto a 30 años. | Serie de carbono a 30 años con factor decreciente (`fe_sen_2024` → `fe_sen_2050`); la cifra principal es el acumulado, no el año 1. |
| **"Neto" de qué** | 371 t/año sin decir cuánto emite hoy la manzana no significa nada. | Mostrar siempre base, propuesta y Δ (principio 1 del evaluador); si no hay base confiable de operación, decir "compensa X t/año", no "manzana neta". |
| **Agua neta que mezcla estaciones** | En Santiago la lluvia cae en invierno y el riego es en verano. Restar m³ retenidos en junio de m³ regados en enero solo vale si hay estanque. | Dos indicadores: escorrentía evitada (invierno, m³) y riego (verano, m³), y solo se netean si la propuesta incluye cosecha y almacenamiento de lluvia, con su volumen y costo. |
| **ΔT promedio diminuto** | −0,14 °C de LST promedio no le importa a nadie y parece un error; la LST es temperatura de piel, no del aire, de un modelo transversal (asociación, no causa). | El vecino ve UTCI en su vereda bajo sombra (que sí cambia varios grados) y la fracción de vereda sombreada a las 15:00; la LST queda como contexto, con "asociación, no causa" escrito. |
| **Biodiversidad como Shannon de hábitats** | Contar hábitats o especies plantadas no es biodiversidad resultante. | Usar índices de planificación con respaldo institucional, ya en `coeficientes.json`: factor de biotopo (BAF, Berlín, meta 0,6 residencial), Índice de Singapur (copa, permeable, área natural), regla 10-20-30 y 3-30-300; y decir "condiciones para la biodiversidad", no "biodiversidad". |
| **Coeficientes de confianza baja con apariencia de precisión** | Mostrar "371,29 t" con decimales sugiere exactitud que no hay. | Redondeo a 2 cifras significativas, siempre con p10 a p90, y un indicador visual de confianza; el Monte Carlo del evaluador ya lo produce. |
| **Miyawaki** | Morales et al. (2026) encontró poca evidencia controlada de sus beneficios. | Coeficientes conservadores y nota visible (ya decidido por el agente de generación). |

Veredicto: no es greenwashing **si** se aplican esas ocho correcciones; sin la sombra sobre el PV y sin separar el agua por
estación, sí lo sería, porque las dos cifras principales de la demo saldrían infladas.

### 9.3 Arquitecto: ¿es arquitectura o cajas con plantas?

Hoy, en la entrada 1, es honestamente **retrofit de cajas existentes**: el volumen está bloqueado. Eso no es un defecto, es
la respuesta correcta en carbono (no demoler), pero hay que decirlo y diseñarlo bien. Lo que falta para que sea arquitectura:

- **Orientación como lenguaje**, no como relleno: brise-soleil en norte y poniente, enredadera de hoja caduca donde el sol de
  invierno importa, fachada sur sin verde de riego. Ya está en la gramática (las caras se cubren por sol), hay que hacerlo
  visible en la explicación ("el poniente lleva lamas porque es la fachada que más calienta en enero").
- **El suelo y el primer piso**: patios que se abren, pasajes que se vuelven sombra, el agua visible en un jardín de lluvia.
  Es donde el peatón vive la propuesta, y donde la inmersión lo muestra.
- **Volumen, al menos en una escena:** la entrada 2 (IFC) y la 3 deben mostrar un cambio de forma (terrazas en cascada,
  escalonamiento, patio ventilado), no solo vestimenta. Cielo Común ya tiene una variante B escalonada y girada que se puede
  vestir con la misma gramática.
- **Contra el "pegote verde"**: `estetica.md` define vetos (una sola tipología en > 50 % del área, invasoras, césped regado,
  alergénicas como el plátano oriental) y recetas por tipo de calle (cañón del centro, avenida de periferia, torre nueva,
  ribera). El generador las aplica como reglas duras, no como sugerencias.
- **Calidad del render**: plantas low-poly instanciadas por estrato, con la paleta estacional de `estetica.md`; si se ven
  como bolitas verdes, el arquitecto se va. Es un riesgo de la demo (ver PLAN).
- **Devolver el control**: cada propuesta es editable y exportable (P2), con las reglas explicadas. La herramienta propone
  partidos; el arquitecto diseña.

### 9.4 Cambios que produjo la ronda 2 (resumen)

1. Entrada estrella de la demo: proyecto en IFC (CChC), la manzana para la DOM y la SEREMI.
2. "Neto" solo en carbono, con factor de red decreciente y a 30 años; calor, agua y biodiversidad como mejora contra la base
   con índices institucionales (BAF, Singapur, 3-30-300, UTCI).
3. Sombra sobre techos antes de contar PV (P0); agua separada por estación.
4. Ficha "manzana neta" con quién paga (se paga sola / incentivo / fondo público) y quién aprueba.
5. Al menos una escena con cambio de volumen, no solo vestimenta.
6. Recorrido antes y después en la inmersión existente, en modo día, con UTCI y GVI como cifras.

## 10. Ronda 3: reforma ambiental y accesible

Pedido del coordinador (22:15), con la investigación AccessChile de Rai (`~/proyectos/Infra-2026/accesschile/`, 12 informes) y la
ponderación del jurado (Impacto 35 %, Creatividad 25 %, Funcionalidad 25 %, Técnica 15 %). Decisión: **se fusiona**. El
detalle operativo (reglas, umbrales, tareas) está en `PLAN.md` §4; aquí, el porqué.

- **Es la misma vereda.** Casi todo lo que NETEO pone en la calle (árbol, alcorque, jardinera, jardín de lluvia, pavimento
  permeable, banca) puede romper la ruta accesible si se pone mal. Un generador que no la respete produce barreras con cara de
  parque; uno que la respeta convierte la reforma verde en una reforma accesible al mismo costo de diseño.
- **Son los mismos barrios.** La prevalencia comunal de discapacidad del Censo 2024 correlaciona con la pobreza (Spearman 0,68;
  AccessChile 02), igual que el calor de superficie; el Censo 2024 trae por manzana las personas con dificultad para caminar,
  ver, oír y las demás, y ya está en el repo (`data/social/censo/censo2024_manzanas_rm.parquet`).
- **Nadie la revisa hoy.** Desde la Ley 21.718 la accesibilidad no es requisito del permiso ni de la recepción (Contraloría,
  E10529N25 y D418N26). NETEO la garantiza **por diseño** antes del permiso; no audita lo existente.
- **Cómo entra:** restricción dura en el generador con los umbrales del art. 2.2.8 OGUC (DS 50/2015): vereda libre ≥ 1,20 m y
  circulación de plazas ≥ 2,00 m (texto vigente, DS 30/2023), altura libre 2,10 m por analogía (a confirmar), rebajes ≤ 12 % y
  1,5 m con podotáctil, y "no empeorar ningún tramo"; y un séptimo eje, **"Acceso"**: demanda del Censo con ruta continua,
  accesible y sombreada a CESFAM, paradero y plaza, calculada con **paquetes de ruta** (una ruta solo cuenta completa; método de
  AccessChile 11), nunca como suma lineal de obras. Costos de
  rebaje y acera del SERVIU Valparaíso 2025.
- **El usuario nuevo que gana:** la DOM y el SERVIU, que hoy no tienen con qué revisar accesibilidad en espacio público; y el
  vecino con movilidad reducida, que en la inmersión ve la cifra "ruta accesible con sombra hasta el CESFAM: sí / no".
- **Límite honesto:** el ancho de las veredas existentes casi no está en datos abiertos en las comunas pobres (OSM: 2,4 % de los
  km en Puente Alto, 5 % en La Pintana), y las pendientes de un rebaje solo se miden en terreno. Donde no hay dato, la ficha lo
  dice ("desconocido"), sin tratar la falta de dato como inaccesible ni como accesible.
- **Dato observado solo en el centro:** Project Sidewalk Santiago tiene 59 barreras etiquetadas a ≤ 300 m de la escena del
  centro y ninguna en Cerro Navia; el acceso observado se demuestra en el centro y Cerro Navia va en modo escenario, rayado.
- **Coherencia:** un producto que dice "accesible" tiene que serlo: resumen textual de cada vista, teclado, sin animación con
  `prefers-reduced-motion` (PLAN, tarea V6).
