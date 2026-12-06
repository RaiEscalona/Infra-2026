# 19 · Escena 3D: qué sabe dibujar hoy, qué le falta, cómo evitar que todas las reconstrucciones se parezcan, y pruebas para la máquina de Jean

**Commit de main revisado:** `d540431` ("Sector 2050: datos del doc 17…"), para el código del visor (`visor/src`). Los catálogos de datos (`data/neteo/intervenciones.json`, `especies.json` y `data/sim/sector2050/web/catalogo.json`) y la corrida local de las pruebas son de `fd0c64c`. Entre los dos commits no cambió ningún archivo de catálogo. **La §6 (fuentes) se revisó contra `c4eb406`.**

Para Jean. Complementa el doc 18, que trata los respaldos cuando falta un dato; este no lo reemplaza. La idea guía: **la simulación literal importa menos que los datos que la escena entrega**. Por eso cada cosa que se dibuja debería corresponder a un dato, y cada dato con efecto debería tener una forma visible.

---

## 1. Qué sabe dibujar el 3D hoy

### 1.1 Por sistema

| Sistema | Dónde | Qué dibuja |
|---|---|---|
| **Plan del sector 2050** (MapLibre nativo) | `sim/sector2050/plan.ts` + `catalogo.json` → `medidas[].geometria` | Diez medidas, como **símbolos de mapa**: <br>- árbol de vereda y árbol de porte bajo (`copa`, un color fijo cada uno); <br>- toldo (`prisma` de 3,1 m); <br>- FV y techo frío (`capa_techo`); <br>- zona 30 y asfalto silencioso (`linea`); <br>- LED (`circulo`); <br>- retiro de cables (`linea_retirada`); <br>- estacionamiento → plaza (`poligono`). <br>No son modelos 3D |
| **NETEO: vegetación** (Three.js) | `sim/neteo/vegetacion.ts`, `data/neteo/especies.json` | **59 especies**, nativas y urbanas: quillay, peumo, boldo, maitén, litre, jacarandá, plátano oriental, etc. <br>**13 siluetas:** globosa densa, globosa abierta, péndula, parasol, columnar, palma, arbusto, arbusto columnar, mata, junco, roseta, tapiz y colgante. <br>Árboles existentes; color de follaje por mes (fenología); árboles "realistas" con atlas por especie (`render/fotorreal_arboles.ts`); crecimiento por año (`ponerAnio`) |
| **NETEO: techos** | `fachadas.ts`, `vegetacion.ts` | FV en filas; techo frío; biosolar (FV sobre capa verde); techo verde extensivo, semiintensivo y de hábitat árido; techo parque (parche y maceteros) |
| **NETEO: fachadas** | `fachadas.ts` | Jardineras o brise con jardinera; muro vivo de bordes irregulares (`fachada_verde`); cables de acero con trepadoras que suben por piso. **Posterior, no revisado:** `c4eb406` (02:54) agrega brise-soleil con lamas y jardineras, trepadoras en dos capas, FV en hileras y la piel nueva del edificio en foco |
| **NETEO: suelos** | `vegetacion.ts` (`construirSuelos`) | Bosquete miyawaki (mulch); jardín de lluvia (borde de bolones, grava); pavimento permeable (textura de adoquín); cubresuelos (dichondra, frankenia); agua |
| **NETEO: volumen** | `motor/tipos.ts` → `EdificioNeteo.volumen` | Terrazas en cascada y podio escalonado (el tipo existe; no verifiqué cómo se dibuja) |
| **BIM / IFC** | `sim/neteo/ifc/*` | La geometría y los materiales reales del IFC; fachada verde en IfcWall y techo en IfcSlab o IfcRoof |
| **ZEB** (un edificio) | `sim/zeb/*` | Paneles y techo verde en la azotea, brise-soleil y cubierta según su carga admisible |
| **Ciudad base** | `render/fotorreal_procedural.ts`, `inmersion/*` | Edificios con ventanas por piso, zócalo con vitrinas, cornisa, balcones, material PBR por uso y techo a dos aguas en casas; suelo satelital; relieve; luminarias cada 28 m; ventanas encendidas de noche; cielo |
| **Fotorrealista** (con llave) | `render/fotorreal.ts` | La malla de Google: geometría y textura reales |

### 1.2 Catálogo declarado frente a lo dibujado

`data/neteo/intervenciones.json` declara **49 intervenciones**, cada una con su `forma_3d`: geometría, parámetros **en rangos** y materiales con color. Busqué cada una en el código de dibujo (`sim/neteo`, `sim/zeb`, `sim/sector2050`, `render`, `inmersion`):

- **Con forma propia (unas 17):** las de techos, fachadas (jardinera, muro vivo, cables), árboles de calle, miyawaki, jardín de lluvia, pavimento permeable, humedal y pradera (como suelo o vegetación).
- **Sin geometría propia encontrada (unas 30)**, aunque el motor las evalúa:
  - **Fachadas:** celosía, nidales, parasol FV.
  - **Techos:** huerto en bancales, techo azul.
  - **Edificios:** madera masiva, terrazas al cielo, patio, pilotis, hormigón de bajo carbono.
  - **Calle:** suelo estructural, biozanja, superilla, ciclovía, pérgola, luz cálida.
  - **Parques:** plaza de bolsillo, bosque esclerófilo, jardín de polinizadores, huerto comunitario, patio escolar, sendero.
  - **Agua:** cauce, estanque, aguas grises, lecho seco.
  - **Suelo:** despavimentación, rocalla, pirca.

  Puede que algunas caigan en una forma genérica (por ejemplo, como "suelo"). Hay que confirmarlo en la máquina de Jean con la prueba T5 (§4).

**Lectura:** el catálogo ya está diseñado para la variedad: trae rangos, materiales y especies. El dibujo usa un subconjunto. La brecha más grande está en **la calle**: zona 30, cruces, ciclovía, pérgola, mobiliario y postes.

---

## 2. Qué debería incluir el 3D (y qué dato lo respalda)

**Regla:** se agrega una forma solo si representa un dato que ya existe o que el plan cambia. Lo puramente decorativo no se agrega, porque cuesta rendimiento y no informa nada.

Revisado contra el doc 17 (se asume implementado) y contra lo que `escena_viva.ts` y `corte.ts` ya cargan. **Respaldo:**
- **A**: dato oficial o medido, por objeto o por manzana.
- **M**: modelado o estimado. Se dibuja, pero marcado como modelado (doc 18 §5).
- **—**: hoy no hay fuente. No se dibuja como dato.

| Grupo | Elemento | Dato que lo respalda | Respaldo | Por qué importa |
|---|---|---|---|---|
| **Calle** | Zona 30 en 3D: resaltos, orejas, demarcación, señal | Medida `zona30` (el plan la decide); siniestros CONASET 2020-2025, **contados por intersección o eje, no por tramo** (md 17, B §8) | **A** (el plan) | Hoy es una línea de color: el jurado no ve la calle calmada |
| | Paradero, con sombra si el plan la agrega | Paradas y `buses_h` del GTFS DTPM (md 17, B §3; ya en `escena_viva`) | **A** | Une la sombra con el lugar donde la gente espera |
| | Alcorque bajo cada árbol nuevo | `calle_arbol_*` del catálogo (1,2-2,0 m) | **A** (lo decide el plan) | Sin alcorque, el árbol parece pegado sobre el pavimento |
| | Vereda con su ancho y su franja libre | Calzada medida con el hueco entre manzanas INE (B). Vereda = (ancho entre predios − hueco INE) / 2, con los predios 2015 de la cuenca del Maipo; error +0,2 m contra Providencia (§6, G §2). R15 (1,20 m) verificada | Calzada **B**; vereda **C** (C− en el centro) | Muestra por qué un árbol cabe o no cabe |
| | Ciclovía y bandejón | **Catastro oficial del GORE RM "Ciclovías existentes dic 25"** (599 tramos, 932,7 km, con emplazamiento y sentido). OSM como doble chequeo (§6, G §3) | **A** | Cambia el perfil de la calle |
| | Cruces peatonales | OSM `highway=crossing` (43.158 en Gran Santiago; el 91 % de los pasos de Barrio República tiene nodo a ≤ 10 m) + semáforos UOCT que Estratos ya tiene (§6, G §1) | **B** centro / **C** Cerro Navia | La ruta accesible se ve |
| **Aéreo** | Postes y cables | Catastros municipales de alumbrado: cada luminaria trae su poste y si la alimentación es **aérea o subterránea** (Cerro Navia: 108 postes y 144 de 176 aéreas en el radio). Subtel "Chao Cables": puntos por comuna. En Santiago centro y Providencia sigue el cable generado (§6, H §1) | Postes **B** y cable **C** donde hay catastro; **M** en el resto | El retiro de cables se apoya en postes reales donde existen; donde la red es subterránea, no se dibujan cables |
| | Luminarias existentes | **Catastros municipales públicos en ArcGIS** de 10 comunas (Cerro Navia 11.648, con lámpara y potencia). Santiago: tecnología por barrio. Providencia: nada. OSM como respaldo (§6, H §2) | **A** en 10 comunas; **C** en Santiago; **M** en el resto | La luz de noche (LED blanco o sodio ámbar) sale del dato |
| **Edificio** | Material del techo existente | Censo 2024, `n_techo_liviano` por manzana (md 17, cambio 18). Es una proporción por manzana: se asigna por sorteo con semilla, no edificio por edificio | **A** (por manzana) | Distingue Cerro Navia (77,5 % liviano) de Santiago (14,9 %) |
| | Fachada patrimonial sobria | ZCH y monumentos de `normativa_rm.pmtiles`, ya en `escena_viva` (R06, R07) | **A** | Muestra por qué ahí no hay fachada verde |
| | Toldos en primer piso comercial | Overture places ∪ OSM `shop`/`amenity` dentro de la huella (en el centro coinciden en 39 edificios; recuperan el 53-59 % del destino SII de Providencia) (§6, I §3) | **C** en centro y Providencia; **sin dato abierto** en Cerro Navia | Da vida a los ejes comerciales; en comunas sin dato, el visor dice "sin dato abierto" |
| | Antejardines | Medidos como fachada Overture − línea de predio: 4,6 m en Providencia y 2,3 m en Cerro Navia (§6, G §4) | **C** | La calle residencial chilena se reconoce |
| | Rejas y muros de deslinde | OSM `barrier` cubre el 16 % del frente en el centro y el **0,1 %** en Cerro Navia; solo el PRC de Lo Barnechea trae la altura de cierro | **—** (C en el centro) | Si se dibujan, como contexto neutro marcado "modelado" |
| **Espacio público** | Plaza con bancas, juegos y bebedero | Medidas del plan + Censo 2024 por manzana: 0-5 años, 60+ y discapacidad, sin supresión (md 17, cambio 17) | **A** | La plaza para niños se ve distinta de la plaza para mayores |
| | Patio escolar oasis | MINEDUC, ya en `escena_viva` | **A** | Une el plan con un equipamiento real |
| **Agua** | Biozanja, jardín de lluvia, humedal | Catálogo NETEO + riesgo del PRMS (capas `prms_inundacion` y napas, en el visor). Es zonificación normativa, no un modelo hidrológico | **A** (normativo) | El agua del plan solo aparece donde el PRMS marca riesgo |
| **Vida** | Personas | Índice "peatones relativos" por tramo: subidas Bip DTPM abr-2026, places de Overture, Censo y EOD (§6, I §1). No hay conteos peatonales públicos | **C**, solo como quintil | Más o menos gente, nunca una cifra |
| | Buses | `buses_h` del GTFS por tramo | **A** | Frecuencia real en la hora punta |
| | Autos | Sin flujos públicos por calle. Velocidad: ley (50 km/h) y límites de Overture. Autopistas: TMD de la DGC. La densidad por clase es un supuesto (§6, I §2) | Velocidad **A**; densidad **S/C**; cifra por calle **—** | El "después" de la zona 30 se muestra como velocidad |
| **Tiempo** | Árboles de distintas edades según la etapa | Año de cada medida en el MILP (salida del modelo) | **A** (lo decide el plan) | Un plan de 4 años no aparece entero el día 1 |

**Balance (20 filas, después de la búsqueda de fuentes de la §6):**
- **Con dato A o B:** 13. A los 10 de antes se suman la ciclovía (A), los cruces (B en el centro) y las luminarias (A en 10 comunas).
- **Derivados o con cobertura parcial (C):** 6. Son la vereda, los postes y cables donde hay catastro, el comercio, los antejardines, las personas como quintil y la velocidad de los autos (que es A, aunque su densidad es S).
- **Sin fuente:** 1, las rejas en las comunas sin OSM. Además, la cifra de autos por calle y todo lo de Santiago centro y Providencia que depende de un catastro municipal que no publican.

**Lo que cambia el mapa:** la falta de dato **no sigue la línea rica/pobre**. Cerro Navia tiene catastro de luminarias y postes; Santiago centro y Providencia no. En cambio, el comercio abierto es 3 veces más escaso en las comunas pobres (I §3).

---

## 3. Por qué las reconstrucciones se parecen, y cómo evitarlo

### 3.1 Causas encontradas en el código

1. **El respaldo de especie es siempre el mismo.** `especie()` (`vegetacion.ts:54-65`) devuelve **quillay** cuando no reconoce el nombre, colliguay en el miyawaki y juncus en el jardín de lluvia. Si el plan no trae especie, todos los árboles son quillay.
2. **Un color fijo por medida** en el plan del sector 2050: cada árbol de vereda es `#3f8f4a` y cada toldo `#d9a441` (`catalogo.json` → `geometria.color`), en cualquier barrio.
3. **Los rangos del catálogo no se recorren.** `forma_3d.parametros` trae rangos (separación de 6-10 m, alto de jardinera de 0,4-0,6 m, cada 1-3 pisos), pero no encontré dónde se muestrean por objeto. Si se usa un valor fijo, el resultado es un patrón repetido.
4. **El optimizador elige lo más eficiente, y eso es parecido en todas partes:** FV y techo frío en techos planos, y árboles donde cabe. Es correcto como decisión, pero produce escenas iguales.
5. **El catálogo dibujado es chico** (§1.2): con pocas formas, las combinaciones también son pocas.

### 3.2 Principio: la variedad sale de los datos, nunca del azar

La variedad al azar **miente**: una escena distinta en cada recarga hace pensar que el plan cambió. La variedad correcta tiene dos propiedades:
- es **determinista**: la misma zona siempre se ve igual, usando como semilla el ID estable del objeto (`bld:<id>`, `seg:<id>`);
- es **explicable**: cada diferencia viene de un dato distinto del lugar.

Siete fuentes de variedad, todas con dato:

| Fuente | Qué cambia en la escena | Dato |
|---|---|---|
| **1. Contexto físico → especie y forma** | Vereda angosta o con cables → columnar o de porte bajo. Vereda ancha → copa grande. Sombra de torres → especie tolerante a la sombra. Escasez hídrica → nativas de bajo riego. Ladera → pirca y pradera | Ancho de vereda, cables (corte), sombra (física), R17, pendiente |
| **2. Contexto social → programa** | Muchos niños de 0-5 → juegos y patio oasis. Muchos mayores de 60 → bancas con respaldo y sombra cada 50-80 m. Discapacidad → ruta accesible y rampas visibles | Censo 2024 por manzana |
| **3. Tipología urbana → lenguaje** | La misma medida se ve distinta según el barrio. El toldo es marquesina en un eje comercial y pérgola en una plaza. La FV va sobre zinc a dos aguas en casas y sobre losa en torres. La fachada verde no aparece en zona patrimonial | `class`, material del techo (Censo), altura, ZCH y CMN |
| **4. Rangos del catálogo** | Separación entre árboles, alto de las jardineras, cada cuántos pisos, especie dentro del grupo permitido, edad. Se muestrean dentro del rango con semilla por ID | `forma_3d.parametros` |
| **5. Firma del objetivo** | Un plan de calor (copa, toldos, techo frío) se ve distinto de uno de ruido (zona 30, asfalto, menos autos) y de uno de carbono (FV y árboles). Conviene que la leyenda lo diga | Pesos y metas del plan |
| **6. Tiempo** | Etapas de obra: árboles de 1 a 4 años de diferencia. Fenología por mes y por especie | MILP por año; `especies.json` |
| **7. Paleta local** | Los colores de lo nuevo se ajustan a los del barrio: techos muestreados del satélite y materiales del Censo. Las intervenciones armonizan en vez de pegarse igual en todos lados | Satélite, Censo |

**Respaldo de las fuentes de variedad:** la escasez hídrica (R17) está verificada pero **hoy no rige en la RM**, así que no diferencia nada. La sombra viene del modelo físico, no de una medición. La paleta del satélite es una imagen real, pero su color no es el material. El resto (Censo, catálogo, MILP, tipología Overture/Censo) tiene dato.

**Límite honesto:** si dos lugares tienen los mismos datos, **deben** verse parecidos. Por eso la prueba de diversidad (T6b) compara lugares que sí difieren: centro, Providencia y Cerro Navia.

### 3.3 Cómo se nota que funcionó

Cada propuesta tiene una **firma**: el conteo por especie, tipo de techo, tipo de fachada, tipo de suelo e intervención. La firma de tres lugares distintos debe diferir, con una distancia de Jaccard ponderada media mayor o igual a 0,3. Dentro de una propuesta con 20 o más plantas debe haber variedad de especies (Shannon mayor o igual a 1,0, es decir, unas 3 o más especies con peso real). Son las pruebas T6a y T6b de abajo.

---

## 4. Pruebas para correr en la máquina de Jean

**Script:** `anexos/escena_3d/pruebas_escena_3d.mjs`. Sigue el estilo de `visor/scripts/recorrido_neteo.mjs`: Playwright con GPU real, una línea OK o FALLA por prueba, y capturas más un resumen JSON en `./capturas_fidelidad/`.

```bash
cd estratos/visor && cp <investigacion>/ideas_torneo/anexos/escena_3d/pruebas_escena_3d.mjs scripts/
npm run dev &                                                     # puerto 5180
node scripts/pruebas_escena_3d.mjs http://127.0.0.1:5180 stgo,provi,cnavia
SIN=buildings node scripts/pruebas_escena_3d.mjs http://127.0.0.1:5180 stgo   # T8: simula que falta buildings.pmtiles
```

Lugares predefinidos: `stgo`, `provi`, `cnavia`, `pintana` y `barnechea`, cada uno con un radio de 230 m. Usa los ganchos que ya existen: `__visor.map`, `__visor.shell`, `__neteo.S.{base,escenaRes,fins}` y `__neteo3d.stats()`.

| Prueba | Qué mide | Umbral | Detecta |
|---|---|---|---|
| **T1** sin huecos | Edificios de la escena / edificios que el mapa ya muestra en la selección, contados **antes** de construir la escena (Overture, OSM o prismas, la fuente que más tenga) | ≥ 0,6 | La zona vacía del doc 18 |
| **T2** alturas | Atípicos: más de max(6 m, 30 %) sobre la mediana de los vecinos a 50 m y más del doble de esa mediana | ≤ 5 % | Torres fantasma (Google 2.5D sobre casas) |
| **T3** árboles | Árboles cuyo punto cae dentro de una huella | 0 | Árboles atravesando edificios |
| **T4** duplicados | Pares de edificios a menos de 1 m con áreas parecidas | 0 | Doble dibujo |
| **T5** el plan se ve | Si la propuesta tiene intervenciones, `__neteo3d.stats().instancias` es mayor que 0 | > 0 | Una medida evaluada que no se dibuja (§1.2) |
| **T6a** variedad interna | Shannon de especies en la propuesta (con 20 o más plantas) | ≥ 1,0 | Todo quillay |
| **T6b** variedad entre lugares | Jaccard ponderado medio entre las firmas de los lugares | ≥ 0,3 | Reconstrucciones iguales en barrios distintos |
| **T7** no es una llanura | En la vista de calle, sin interfaz, la densidad de bordes del primer plano (cambio de luminancia mayor que 12 con el vecino a 2 px) | ≥ 3,5 % | Suelo vacío, aunque lo cruce una calzada |
| **T8** fuente ausente | Lo mismo, con un 404 simulado de `buildings`, `roads`, `sector2050` o `sat` | T1 y T7 siguen pasando | Que el respaldo del doc 18 de verdad funcione |

### 4.1 Corrida local (sin Overture, sin las celdas del sector 2050, sin llave)

En Santiago centro, Providencia y Cerro Navia:

- **T1 falla:** en Santiago centro, **0 de 161** edificios. El mapa muestra 161 edificios OSM dentro de la selección y la escena tiene cero. Las otras dos zonas también fallan.
- **T5 falla en las tres:** 1 finalista, 0 intervenciones y 0 instancias. Es la consecuencia del hueco: "no hay recomendada".
- **T7 falla en las tres:** densidad de bordes de 0,8 % en Santiago centro, 2,4 % en Providencia y 2,0 % en Cerro Navia, todas llanuras vacías. La primera versión de T7 usaba el color dominante y dio un falso negativo en Providencia, porque una calzada que cruza la llanura agrega colores. Por eso se cambió a bordes.
- **Control positivo:** el ejemplo precalculado de Cerro Navia de Jean (100 edificios, 21 árboles) da **4,5 %** de bordes y pasa. El margen contra las escenas vacías es chico (2,4 contra 4,5), así que T7 es una revisión visual secundaria y **T1 es la detección principal**. Las capturas están en `anexos/escena_3d/corrida_local_fd0c64c/`.
- **T6b no aplica:** no hubo propuestas que comparar.

Las pruebas detectan exactamente la falla que vimos a mano en el doc 18. Esa es la validación de que miden lo que deben. **El caso en que pasan no se pudo ver aquí:** hay que calibrar los umbrales de T6b y T7 en la máquina de Jean, con las cinco zonas y los datos completos. La primera corrida sirve de referencia.

---

## 5. Orden sugerido

1. **Correr el script tal cual** en la máquina de Jean (`stgo,provi,cnavia`) y guardar el resumen como línea base.
2. **El respaldo del doc 18 §4.1 hasta E4**, para que T1 y T8 pasen.
3. **Especie por contexto** en vez de quillay por defecto (§3.2, fuente 1), y **muestreo de los rangos del catálogo** con semilla por ID (fuente 4). Son los dos cambios más baratos contra la monotonía.
4. **Material de techo del Censo y color del satélite** (fuente 7): la diferencia entre barrios se ve de inmediato.
5. **La calle en 3D:** zona 30 (resaltos, orejas, señal), cruces OSM, ciclovías del GORE, alcorques y paraderos. Además, **luminarias, postes y cables desde los catastros municipales** (§6, H) donde existen, y generados con marca de modelado donde no.
6. **Vida según el dato:** personas como quintil por tramo (§6, I §1) y autos según su velocidad (50 → 30 km/h con zona 30), siempre con la marca "modelado". Es el "después" más legible para el jurado.
7. **Programa por población** (fuente 2): plaza de niños frente a plaza de mayores.

---

## 6. Fuentes para lo que no tenía respaldo

Hecho como el doc 17: tres investigaciones paralelas con el mismo brief (`anexos/escena_3d/BRIEF_fuentes.md`) y pruebas reales en Santiago centro, Providencia y Cerro Navia (radio 230 m). **Commit de main revisado:** `c4eb406`.

**Dónde están las pruebas:**
- Los scripts y sus salidas están en `anexos/datos/pruebas/<G|H|I>/`; las rutas son relativas a `investigacion/ideas_torneo/`. Las descargas se borraron; para repetir una prueba, se vuelve a bajar con el comando de cada script.
- Doble chequeo hecho por mí, fuera de los informes, el 6-dic-2026:
  - `Alumbrado_Publico/FeatureServer/0` de Cerro Navia devuelve `count 11648`;
  - `Ciclovías_existentes_dic_25` del GORE devuelve `count 599`;
  - las dos cifras coinciden con los informes.

### 6.0 Síntesis

| Elemento | Antes (§2) | Mejor fuente encontrada | Ahora | Acción para Jean |
|---|---|---|---|---|
| Cruces peatonales | — | OSM `highway=crossing` + semáforos UOCT (`data/accesschile/cruces_uoct.parquet`) | B centro / C Cerro Navia | `S.base.cruces[]` con `crossing` y `crossing:markings`; no usar Overture (pierde los nodos) |
| Ancho de calzada | S (`calzada_ancho_m[clase] ?? 7`) | Hueco entre manzanas INE 2024 (la manzana INE llega a la solera) | B (±1 m) | Guardar `calzada_ancho_m` medido |
| Ancho de vereda | M | (predios − hueco INE) / 2, con predios Maipo 2015 o municipales | C (C− en el centro) | `vereda.ancho_m` con `fuente` y `conf` |
| Ciclovías | M | GORE RM "Ciclovías existentes dic 25" | A | Usar `emplaza_te` y `carac_func`; corregir `data/movilidad/CATALOGO.md`, que dice que no hay catastro oficial |
| Antejardín | — | Fachada Overture − línea de predio | C | Franja de antejardín con marca "medido con predios 2015" |
| Rejas | — | OSM `barrier` (16 % centro, 0,1 % Cerro Navia) | — | No dibujar como dato |
| Luminarias | M | Catastros municipales en ArcGIS (10 comunas) | A donde existen | `catastro_ap.parquet`: catastro > OSM > generado; `color_luz` desde la lámpara; leer `lamp_type` de OSM, que hoy se pierde |
| Postes y cables | M | Mismos catastros (poste y alimentación aérea o subterránea); Subtel "Chao Cables" por comuna | Postes B, cable C donde hay catastro | No generar cables donde la alimentación es subterránea |
| Personas | M débil | Índice por tramo: Bip + Overture places + Censo + EOD | C, solo como quintil | `CalleNeteo.peatones_rel` 1-5 con marca "modelado"; nunca una cifra |
| Autos | — | Velocidad legal y de Overture; TMD de la DGC en autopistas | Velocidad A; densidad S/C | El "después" de la zona 30 como velocidad 50 → 30 |
| Comercio (toldos) | M | Overture places ∪ OSM dentro de la huella | C; sin dato abierto en Cerro Navia | `EdificioNeteo.comercio_pb`; donde no hay dato, decir "sin dato abierto" |

### 6.1 Correcciones a documentos anteriores

1. **Luminarias (doc 17 §4, doc 19 §2):** decían que "no hay catastro público". Eso es falso en al menos 10 comunas (H §2). En Cerro Navia, el 94,7 % ya es LED, así que el recambio LED casi no aplica ahí. **Es un dato para el pitch (Sergio).**
2. **"Caudal implícito por clase" (doc 17, B):** no es un dato del MMA. Sale de la tabla proxy de `precios.json`, marcada como supuesto; la minuta del MMA no publica caudales. En autopista queda unas 2 veces arriba de lo medido por la DGC en Autopista Central (I §2).
3. **Ciclovías:** `data/movilidad/CATALOGO.md` de Estratos dice que no existe catastro oficial, y sí existe (G §3).
4. **Manzanas INE:** no sirven para medir la vereda (llegan a la solera), pero sí la calzada. La capa "Red de Soleras RM" de OCUC es el mismo borde INE trasladado, no una fuente independiente (G §2).

### 6.2 Lo que necesita a una persona (Ley de Transparencia; nadie lo ha pedido aún)

1. **Subtel:** planes de retiro de cables de la Res. Ex. 930/2026 con el detalle por calle y cuadra (KMZ o SHP) para Santiago, Providencia y Cerro Navia.
2. **SEC:** capa "Redes de distribución eléctrica" (oct-2024) y declaraciones de alumbrado por comuna y tecnología.
3. **Municipalidad de Santiago:** capa de puntos del catastro de alumbrado (hoy pide token).
4. **Municipalidad de Providencia:** catastro de alumbrado y plan de soterramiento.
5. **Santiago y Cerro Navia:** listado de patentes comerciales con dirección y giro, sin RUT ni nombre.
6. **Licencias:** ninguna capa municipal de ArcGIS declara licencia. Hay que citarlas con fecha, congelar una copia y, para mostrarlas en público, pedir permiso como con las capas de Providencia del doc 17.

### 6.3 Informes completos

Cada parte es el informe completo de una investigación, sin recortes. Los encabezados bajan dos niveles y las rutas `pruebas/…` se reescribieron como `anexos/datos/pruebas/…`.

### 6.G Calle: cruces, ancho de vereda, ciclovías, rejas y antejardines

**Commit de main revisado:** c4eb406

Pruebas del 06-12-2026, de 03:06 a 03:40 (−03). Los scripts y sus salidas están en `anexos/datos/pruebas/G/`. Las descargas quedaron en `/tmp/claude-1000/s/856672935749/scratchpad/datos_descargas/G/` y se borraron al terminar. "Zona" significa un radio de 230 m alrededor del centro de prueba del brief.

#### Resumen

| Ítem | Mejor fuente | Prueba | Cobertura centro / Cerro Navia | Confianza propuesta | Acción para Jean |
|---|---|---|---|---|---|
| 1. Cruces peatonales | OSM `highway=crossing` (nodos). Para los semáforos: UOCT, que **Estratos ya tiene** (`data/accesschile/cruces_uoct.parquet`) | **OK.** 43.158 nodos en Gran Santiago. Doble chequeo: el 91 % de los 78 pasos observados en Barrio República tiene un nodo OSM a ≤ 10 m | 45 / 17 cruces. Cruces con cruce OSM a ≤ 25 m: 71 % / 14 % (en Cerro Navia muchas son pasajes) | **B** en el centro (validado). **C** en Cerro Navia (sin validación independiente) | Cargar los nodos OSM `crossing` en `S.base.cruces[]` con `crossing` y `crossing:markings`. Usar UOCT para marcar el semáforo. No usar Overture (pierde los nodos) |
| 2. Ancho de vereda fuera de Providencia | **Método derivado corregido:** vereda = (ancho entre líneas de predio − ancho entre manzanas INE) / 2. **La manzana INE 2024 llega a la solera, no a la línea oficial** | **El método del brief falla:** da una vereda de ≈ 0 m. **El corregido funciona:** con los predios de Providencia, error mediano 0,0 m (83 % < 1 m); con los predios 2015 de la cuenca del Maipo, +0,2 m (73 % < 1 m) | Centro: el corregido no alcanza (28 de 220 muestras). Respaldo: fachada − INE = 3,4 m. Cerro Navia: 2,8 m (140 de 272 muestras) | **B** en la calzada (hueco INE). **C** en la vereda con predios Maipo. **C−** en el centro con fachadas | Guardar `calzada_ancho_m` medido con el hueco INE (reemplaza el supuesto `calzada_ancho_m[clase] ?? 7`). Guardar `vereda.ancho_m` con el método corregido donde haya predios. Si no hay, usar fachada − INE |
| 3. Ciclovías | Catastro **GORE RM "Ciclovías existentes dic 25"** (oficial). OSM queda como doble chequeo | **OK.** 599 tramos, 932,7 km en la RM (606,6 km dentro del bbox). OSM: 707 km. Con radio 1 km: centro 13,9 km GORE vs 14,2 km OSM | 451 m GORE vs 759 m OSM / **0** en ambas (la más cercana está a 1,1 km) | **A** para trazado y tipo (oficial, con emplazamiento y año). **B** para OSM | Usar el GORE para `emplaza_te` (calzada, acera, berma, mediana, parque) y `carac_func` (uni o bidireccional). OSM sirve para la geometría fina por lado |
| 4. Rejas, muros y antejardines | Antejardín **medido** = fachada Overture − línea de predio (predios Maipo 2015 o Providencia). OSM `barrier` no sirve en Cerro Navia | Antejardín: Providencia 4,6 m (predios municipales), Cerro Navia 2,3 m (Maipo; el 56 % de los lados tiene más de 2 m). Normativa: **ninguna capa de Estratos trae el antejardín**. Rejas en OSM: 15-16 % del frente en el centro y Providencia, **0,1 % en Cerro Navia** | Antejardín: centro no confiable / Cerro Navia 2,3 m. Rejas: 16 % / 0,1 % | Antejardín **C**. Rejas **—** (sin fuente en Cerro Navia) | Dibujar el antejardín como franja (C, "medido con predios 2015"). No dibujar rejas como dato; si se dibujan, marcarlas como modelado |

**Hallazgos nuevos que conviene saber:**
- **La manzana INE 2024 es la solera, no la línea oficial.** En Providencia, el ancho entre bordes de manzana INE menos el ancho solera-solera municipal da −0,3 m de mediana (p25/p75 −1,5/+0,5; n = 138). Por eso, al restar la calzada, la vereda sale ≈ 0. En cambio, sirve para medir la **calzada** en todo Gran Santiago.
- **La capa "Red de Soleras RM" del Centro de Datos OCUC no es independiente.** Es el mismo borde de manzana INE, trasladado (−4,0; +2,5) m: en las tres zonas, el 94-98 % de sus puntos cae a < 1 m del borde INE una vez corregida esa traslación.
- **El borde INE está corrido unos 3 m en Providencia** (dx −2,5, dy +2,0 m respecto de la solera municipal). Por eso, cualquier medida por lado contra INE arrastra un error direccional. Las medidas con ambos lados promediados no se ven afectadas.
- El GORE RM publica en `geo.gobiernosantiago.cl` (Hosted, 425 servicios) cuatro capas de ciclovías con fecha dic-2025: existentes, ejecutadas, en diseño y planificadas.

---

#### 1. Cruces peatonales existentes

- **Qué se dibujaría y con qué campo:** un cruce existente, como demarcación de cebra o de líneas, por nodo. Iría en `S.base.cruces[]` con `{id: 'osm:n<id>', tipo: crossing, marcas: crossing:markings, semaforo: bool, uoct: codigo_uoct|null, rebaje: kerb}`. Hoy el visor solo dibuja el cruce que el plan **agrega** (doc 19 §2, fila "Cruces peatonales").
- **Estado hoy:** — (doc 19).
- **Opciones de fuente:**

  | Opción | URL exacta | Quién publica | Licencia | Cobertura (Gran Santiago / centro / Cerro Navia) | Formato | Fecha | Acceso |
  |---|---|---|---|---|---|---|---|
  | **OSM `highway=crossing` (nodos)** | Overpass `node[highway=crossing](-33.654,-70.855,-33.296,-70.445)` en https://maps.mail.ru/osm/tools/overpass/api/interpreter | Colaboradores OSM | ODbL | 43.158 / 45 / 17 | JSON | base OSM 2026-12-06T06:06Z | Libre |
  | OSM `footway=crossing` (ways) | ídem, `way[footway=crossing]` | OSM | ODbL | 8.593 / 1 / 0 | JSON | ídem | Libre |
  | Overture `transportation/segment` `subclass='crosswalk'` | `s3://overturemaps-us-west-2/release/2026-11-18.0/theme=transportation/type=segment/*` | Overture (derivado de OSM) | ODbL | — / 1 / 0 | GeoParquet | 2026-11-18 | Libre |
  | **Cruces semaforizados UOCT** (ya en Estratos) | `data/accesschile/cruces_uoct.parquet`, de https://geo.gobiernosantiago.cl/server/rest/services/Hosted/MOV_cruces_semaforizados_uoct/FeatureServer/0 | GORE RM / UOCT | no declarada | 3.291 en la RM / 13 / **0** (el más cercano está a 288 m: J040122 Huelén con Mapocho Norte) | GeoParquet | vigente 2026 | Libre |
  | OSM `highway=traffic_signals` | Overpass | OSM | ODbL | 9.938 / 25 / 6 | JSON | ídem | Libre |
  | Pasos peatonales observados, Barrio República (doble chequeo) | https://services7.arcgis.com/MctdWKU5v7nr3tDy/arcgis/rest/services/Pasos_peatonales/FeatureServer/0 | cuenta `republicacircular` (ArcGIS Online) | no declarada | 78 puntos, solo en Barrio República (Santiago) | Feature Service | 2022-12-14 | Libre |
  | Catastro oficial de demarcación (UOCT, CONASET, municipios) | **[no encontrado]**. No hay ninguna capa de demarcación ni de pasos peatonales entre los 425 servicios Hosted del GORE (https://geo.gobiernosantiago.cl/server/rest/services/Hosted?f=json). La búsqueda en ArcGIS Online por bbox con "paso peatonal", "pasos peatonales", "cruce peatonal", "demarcación" y "semáforos" (`anexos/datos/pruebas/G/g5_buscar_arcgis.sh`) solo devuelve la capa de República, "Rampas peatonales" (también de República), "Semaforos_Las_Condes" (2022) y formularios Survey123 privados | — | — | — | — | — | — |

- **Prueba realizada:**
  - `bash anexos/datos/pruebas/G/g1_overpass_cruces.sh <dir>` (06-12 03:09). `overpass-api.de` respondió primero **HTTP 406** (al user-agent de curl) y después **"Failed to connect"**. `overpass.private.coffee` y `overpass.kumi.systems` devolvieron "runtime error: open64 … osm3s_osm_base" (base caída). Se usó `maps.mail.ru` (HTTP 200: crossing 8,2 MB; signals 1,5 MB; footway=crossing 1,75 MB).
  - `uv run --with duckdb python3 -I anexos/datos/pruebas/G/g1_contar.py <dir> data/accesschile/cruces_uoct.parquet` → `g1_contar.salida.txt`:
    - Gran Santiago, `crossing`: uncontrolled 23.960, traffic_signals 9.611, sin etiqueta 5.394, marked 1.917, zebra 1.365, unmarked 901.
    - Gran Santiago, `crossing:markings`: zebra 22.963, lines 8.151, yes 1.564, no 339, sin etiqueta 10.061.
    - Gran Santiago, `kerb`: solo 568 nodos lo traen (lowered 441, flush 82, raised 42, normal 3).
    - Centro: 45 cruces (35 con semáforo; markings lines 24). Providencia: 16. Cerro Navia: 17 (8 uncontrolled con zebra, 8 con semáforo).
    - El 32 % de los cruces OSM está al poniente de −70,70.
    - Cruce con UOCT: en el centro, 11 de los 13 cruces UOCT tienen un semáforo OSM a < 40 m; en Providencia, 3 de 3. En Cerro Navia hay 6 nodos `traffic_signals` OSM a 109-160 m del centro de la zona (ids 13331433440-48, recientes) y ningún cruce UOCT a menos de 288 m: **[no verificado]** si es un cruce nuevo o uno que no administra la UOCT.
    - Muestra: nodo 386147 (−70,65038, −33,44367) `crossing=traffic_signals`.
  - `g1b_cobertura_cruces.py` (completitud): cruces vehiculares con ≥ 3 ramas a ≤ 230 m que tienen un nodo `crossing` a ≤ 25 m: centro 15/21 (71 %), Providencia 8/15 (53 %), Cerro Navia 5/35 (14 %). Ojo: en Cerro Navia la mayoría son cruces de pasajes, donde normalmente no hay demarcación. Overture `crosswalk` a ≤ 230 m: 1 / 1 / 0.
  - **Doble chequeo independiente** (`g1c_republica_vs_osm.py`): de los 78 pasos de República, **71 (91 %) tienen un nodo OSM a ≤ 10 m**. Al revés, de los 145 nodos OSM del área, el 53 % tiene un paso República cerca: OSM registra más (cruces sin marcar, ambas calzadas) o el levantamiento de 2022 es parcial.
- **Cómo se lee:**
  ```python
  for e in overpass["elements"]:            # node[highway=crossing]
      cruces.append({"id": f"osm:n{e['id']}", "lonlat": (e["lon"], e["lat"]),
                     "marcas": e["tags"].get("crossing:markings") or ("zebra" if e["tags"].get("crossing") == "zebra" else None),
                     "semaforo": e["tags"].get("crossing") == "traffic_signals",
                     "rebaje": e["tags"].get("kerb")})
  # semáforo oficial: el codigo_uoct más cercano a <= 40 m (cruces_uoct.parquet)
  ```
- **Confianza propuesta:** **B** en el centro (el 91 % coincide con un levantamiento independiente). **C** en Cerro Navia: no hay validación independiente, y el atributo `kerb` existe en el 1,3 % de los nodos, así que el rebaje accesible queda S. Que haya semáforo: A donde coincide con UOCT.
- **Cómo entra al código:** una capa nueva `osm_cruces` en la tubería de la escena base (`generar.py`) → `S.base.cruces[]`. `escena_viva.ts` la dibuja como franjas en la calzada, orientadas perpendiculares al tramo más cercano. `acceso.ts` puede reemplazar el supuesto `CRUCE_CADA_M = 100` por los cruces reales y contar `cruces_accesibles_frac` solo con `kerb=lowered|flush`.
- **Riesgos y límites:** OSM no distingue entre demarcación vigente y borrada. En los pasajes no hay cruces porque no hay demarcación (no es un hueco del dato). Overture no trae los nodos y no sirve. Overpass público es inestable: conviene bajar una vez el extracto de Geofabrik/BBBike para la RM.

#### 2. Ancho de vereda fuera de Providencia

- **Qué se dibujaría y con qué campo:** `side:<seg>:L|R.attrs.ancho_m` (hoy `A(w,'parametros:vereda_ancho_m','S')` en `sector2050/corte.ts`, y `VEREDA_SUP` en `neteo/escena_viva.ts`). Hay un campo nuevo útil, `tramo.attrs.calzada_ancho_m`: `corte.ts` hoy usa `C.P.calzada_ancho_m[clase] ?? 7`, que es S.
- **Estado hoy:** M (ancho estimado por clase de calle).
- **Opciones de fuente:**

  | Opción | URL exacta | Quién publica | Licencia | Cobertura (Gran Santiago / centro / Cerro Navia) | Formato | Fecha | Acceso |
  |---|---|---|---|---|---|---|---|
  | **Manzanas INE Censo 2024** (borde ≈ solera) | https://storage.googleapis.com/bktdescargascenso2024/Cartografia/GEOPARQUET/Cartograf%C3%ADa_censo2024_R13.zip (63,6 MB; capa `_Manzanas`, 66.873 polígonos, EPSG:4674) | INE | CC BY-SA 4.0 (según `data/social/CATALOGO.md`) | RM / 129 manzanas en la caja ±0,006° / 234 | GeoParquet | dic-2025 | Libre |
  | **División predial 2015, cuenca del Maipo** | https://services7.arcgis.com/UeyripQFTg6pfUe5/arcgis/rest/services/PrediosCuencaMaipo/FeatureServer/0 (ítem `427cd0cbfb194260ac2163a732065467`) | cuenta `DirectorEjecutivo`; fuente declarada: Ministerio de Economía, Fomento y Turismo (organización dueña **[no verificado]**) | "Dato abierto" (licenseInfo) | 26 comunas, entre ellas Santiago, Providencia y Cerro Navia / 134 predios en 230 m / 479 | Feature Service | predios 2015; servicio 2021-04-20 | Libre |
  | Solera + predios de Providencia (verdad de campo, doc 17 A §7a) | https://services5.arcgis.com/HBydSh3UXvRchl5X/arcgis/rest/services/TERRAZAS_EN_BNUP_23042026_WFL1/FeatureServer (capas 2 y 1) | Municipalidad de Providencia | sin declarar | solo Providencia | Feature Service | 2025-12-30 / 2026-04-23 | Libre |
  | "Red de Soleras en la RM" | https://services9.arcgis.com/kKJR3Qt68ohAWuet/arcgis/rest/services/Soleras_RM/FeatureServer/0 (71.663 líneas, campo `descriptor` = "CAMINO PRINCIPAL") | Centro de Datos OCUC; "fuente original no documentada" | CC BY-NC 4.0 | RM / 27 / 36 líneas en 230 m | Feature Service | dato 2020-01-09 | Libre. **No independiente: es el borde INE trasladado** |
  | Subdivisión predial 2019 RM (MINVU) | https://services9.arcgis.com/kKJR3Qt68ohAWuet/arcgis/rest/services/Predios_RM_2019/FeatureServer/0 (1.432.752 polígonos) | OCUC, fuente MINVU | CC BY-NC 4.0 | RM / 127 / 479 en 230 m | Feature Service | 2019 | Libre. **No calza con los predios municipales** (ver la prueba) |
  | OSM `footway=sidewalk` + `width` | Overpass | OSM | ODbL | 11.552 ways, solo **61 con width** (mediana 2,0 m) / 2 / 2 (ninguno con width). `sidewalk:*:width`: 0 | JSON | 2026-12-06 | Libre |
  | Catastro de veredas SERVIU / MINVU / GORE | **[no encontrado]**. Las capas `15_04_2026_Veredas` y `15_04_2026_Calzadas` del GORE (https://geo.gobiernosantiago.cl/server/rest/services/Hosted/15_04_2026_Veredas/FeatureServer/0) son **9 polígonos con `gridcode` y `precio`** (zonas de precio, no veredas). "Las Condes vias_menor7metros" ("vías con ancho menor a 7 m entre línea de cierro") existe, pero solo para Las Condes | — | — | — | — | — | — |

- **Prueba realizada (06-12 03:11-03:38):**
  1. `g2a_recortar_manzanas.py` recorta las manzanas INE de las 3 zonas: 129 / 104 / 234. `g2_descargar_calles.sh` baja los ejes OSM con geometría (radio 600 m) y la solera y los predios de Providencia (HTTP 200; 155 y 1.135 polígonos). `g2d_descargar_soleras.sh` baja las soleras OCUC (105 / 71 / 189). `g2g_descargar_predios_*.sh` baja los predios MINVU 2019 (312 / 308 / 1.119) y los Maipo 2015. `g0_overture_zonas.py` baja los edificios Overture (1.680 / 1.409 / 4.415).
  2. `g2b_ancho_vereda.py <zona> <dir> [predios]` muestrea cada 10 m los ejes vehiculares OSM a ≤ 230 m, a más de 15 m de las intersecciones, y lanza normales de 45 m a cada lado. Salidas: `g2b_ancho_vereda.salida.txt` (con predios MINVU) y `g2b_ancho_vereda_maipo.salida.txt` (con predios Maipo).
  3. `g2c_ine_vs_municipal.py`, `g2f_ine_a_fachada.py` y `g2h_registro.py` responden a ojo y con números qué línea es cada capa. `g2e_mapa_capas.py` hace los PNG de revisión.
- **Resultados:**

  | Medida | Providencia (verdad municipal) | Santiago centro | Cerro Navia |
  |---|---|---|---|
  | **Método del brief:** (ancho entre manzanas INE − pistas OSM × 3,0 m) / 2 | **≈ 0 m** (primer intento: mediana 0,0) | −0,2 m | 0,0 m |
  | Ancho entre manzanas INE − calzada solera-solera municipal | **−0,3 m** (p25/p75 −1,5/+0,5; n = 138) → **el hueco INE es la calzada** | — | — |
  | Calzada = ancho entre manzanas INE, por clase | primary 13,3; secondary 14,2; tertiary 11,3; residential 6,2 m | primary 16,0; secondary 10,8; residential 7,5; unclassified 9,1 m | tertiary 6,6; residential 5,9; pasaje (living_street) **3,0** m |
  | Calzada por pista OSM (solera municipal / `lanes`) | **3,8 m** (p25 3,0 / p75 4,3; n = 144) | — | — |
  | **Método corregido:** (ancho entre predios − ancho entre manzanas INE) / 2 | Predios municipales: error **0,0 m** (p25/p75 −0,3/+0,7), 83 % < 1 m. Predios Maipo: error **+0,2 m** (−0,2/+0,9), **73 % < 1 m** (n = 115) | Predios Maipo: **no alcanza** (28 de 220 muestras; la capa está corrida unos 9 m y tiene huecos). Mediana 6,5 m, no confiable | Predios Maipo: **2,8 m** (p25/p75 1,5/3,2; n = 140 de 272). Pasaje 1,6; residential 3,2; tertiary 8,6 m |
  | Vereda real (solera → predio municipal, promedio de lados) | **4,6 m** (p25/p75 2,5/7,4); por lado 5,0 m. El doc 17 A §7a daba 5,1 m | — | — |
  | Respaldo: (ancho entre fachadas Overture − ancho entre manzanas INE) / 2 = vereda + antejardín | 8,2 m (supera la verdad en 3,9 m: el antejardín) | **3,4 m** (p25/p75 2,6/5,1) | 5,3 m (incluye antejardín) |
  | Solera OCUC vs solera municipal | 14 % a < 1 m. Con la traslación (−6,5; +4,5) m → 57 % | La solera OCUC calza con el borde INE trasladado (−4,0; +2,5): **94 %** < 1 m | ídem: **97 %** |
  | Predios MINVU 2019 vs predios municipales | mediana 11,2 m; < 1 m: 6 % (no mejora con traslación) | — | — |

- **Cómo se lee (snippet mínimo):**
  ```python
  # por muestra del eje: normales a ambos lados; d_ine y d_pre = distancia al primer borde INE / de predio
  calzada = d_ine_L + d_ine_R                              # B: hueco entre manzanas INE ≈ solera-solera
  vereda  = ((d_pre_L + d_pre_R) - calzada) / 2            # C: no depende de una traslación de INE ni de los predios
  if no hay predios a ambos lados: vereda_mas_antejardin = ((d_fach_L + d_fach_R) - calzada) / 2   # C−, solo con fachada continua
  ```
- **Confianza propuesta:**
  - Calzada (hueco INE): **B**, error de ±1 m validado en Providencia.
  - Vereda con predios Maipo: **C**, porque solo se validó en una comuna; en Cerro Navia no hay verdad independiente.
  - Vereda en el centro con fachadas: **C−**.
  - Providencia con capa municipal: sigue como **B**, por la licencia sin declarar (doc 17).
- **Cómo entra al código:**
  - En `generar.py`, agregar `calzada_ancho_m` por tramo: la mediana del hueco INE a lo largo del tramo. En `corte.ts`, usarlo en vez de `calzada_ancho_m[clase] ?? 7` para desplazar las veredas.
  - Agregar `vereda_ancho_m` por lado con el método corregido donde haya predios a ambos lados. Si no los hay, usar fachada − INE con la marca C−, y si tampoco hay fachada, volver a `VEREDA_SUP`.
  - Las tablas de manzanas y predios de la RM se bajan una vez (INE 63 MB; Maipo por bbox).
- **Riesgos y límites:**
  - En los pasajes, INE dibuja un hueco fijo de ≈ 3,0 m, no la solera real **[no verificado en terreno]**.
  - El borde INE está corrido unos 3 m en Providencia, así que no conviene usar medidas de un solo lado. La traslación de INE en el centro y en Cerro Navia es **[no verificada]**.
  - La capa Maipo es de 2015, la organización dueña no está identificada y en el centro está corrida y tiene huecos.
  - Las capas OCUC son CC BY-NC.
  - Se descartan las muestras con otra calzada en la normal (bandejón) o sin borde a ambos lados. Con el método corregido quedan 138 de 178 muestras en Providencia, 140 de 272 en Cerro Navia y 28 de 220 en el centro; con el respaldo de fachadas, 84 de 220 en el centro.

#### 3. Ciclovías

- **Qué se dibujaría y con qué campo:** una ciclovía existente en el perfil de la calle: `tramo.attrs.ciclovia = {tipo, emplazamiento (calzada|acera|berma|mediana|parque), sentido (uni|bi), anio, fuente}`. La versión 3D va en el lado y la franja que corresponden.
- **Estado hoy:** M (OSM).
- **Lo que Estratos ya tiene:** `data/movilidad/ciclovias.parquet` (+ `web/ciclovias.geojson`).
  - Fuente: OSM vía Overpass, descargado el 05-12-2026 (bbox −33,75/−70,95/−33,25/−70,45; `highway=cycleway` o `cycleway[:left/right/both]=lane/track`). Licencia ODbL.
  - Columnas: `osm_id, tipo, nombre, superficie, largo_m, cut, comuna, geom`.
  - 2.649 tramos y 820,7 km: ciclovía segregada 993 tramos / 459,6 km, segregada en calzada 1.034 / 219,2 km, ciclobanda 622 / 141,9 km. Dentro del bbox de Gran Santiago son 679,7 km.
  - El `CATALOGO.md` dice que no se encontró el catastro oficial ("visualizadores de ide.minvu.cl … sin descarga directa"). **Ahora sí está** (ver la tabla).
- **Opciones de fuente:**

  | Opción | URL exacta | Quién publica | Licencia | Cobertura (Gran Santiago / centro 230 m / Cerro Navia 230 m) | Formato | Fecha | Acceso |
  |---|---|---|---|---|---|---|---|
  | **Ciclovías existentes dic 25** | https://geo.gobiernosantiago.cl/server/rest/services/Hosted/Ciclov%C3%ADas_existentes_dic_25/FeatureServer/0 (ítem `a8d85a679f6f4f928a0d78ec9c69a09b`) | GORE RM (`siteadmin`). `fuente_act`: "GORE shp oct-2024", "Seremitt dic-24 / jun-25", "MOP mar-25", "Revisión Sectra Centro jun-25", "Timeline Google Earth" | no declarada | 599 tramos, 932,7 km en la RM; 606,6 km en el bbox / 451 m / 0 | Feature Service (GeoJSON con `f=geojson`) | dic-2025 (ítem 2026-02-27) | Libre |
  | Ciclovías ejecutadas / en diseño / planificadas dic 25, eliminadas | mismo servidor: `Ciclov%C3%ADas_ejecutadas_dic_25` (28), `Ciclov%C3%ADas_dise%C3%B1o_dic_25` (460), `Ciclov%C3%ADas_planificadas_dic_25` (494), `Ciclov%C3%ADas_eliminadas` (1) | GORE RM | no declarada | RM | Feature Service | dic-2025 | Libre |
  | MOV_ciclovias_existentes_20feb (con evaluación de estándar) | https://geo.gobiernosantiago.cl/server/rest/services/Hosted/MOV_ciclovias_existentes_20feb/FeatureServer/0 | GORE RM | no declarada | 291 tramos / 480,9 km en el bbox. Campo `estandar`: BUENA, REGULAR, MALA, MUY MALA, NO HAY CICLOVÍA | Feature Service | ítem 2024-07-19 | Libre |
  | OSM fresco | Overpass (`g1_overpass_cruces.sh`, consulta `gs_cycle`) | OSM | ODbL | 2.488 ways / 707,3 km en el bbox / 759 m / 0 | JSON | 2026-12-06 | Libre |
  | MINVU "FL_Cobertura_Ciclovias" (Medida Presidencial) | ítem `931b90dde26045d99ddcf15eb2b089f7` en ArcGIS Online (cuenta `minvu_produccion`) | MINVU | — | **[no verificado]**: no se abrió; es de 2022-03 | — | 2022 | — |

- **Prueba realizada (06-12 03:20):** descarga completa por `query?where=1=1&outSR=4326&f=geojson` (HTTP 200; 1,86 MB con 599 tramos y 0,57 MB con 291). Después, `uv run --with duckdb python3 -I anexos/datos/pruebas/G/g3_ciclovias.py …` → `g3_ciclovias.salida.txt`.
  - Campos del GORE dic 25: `identifica, comuna, eje_via, inicio, fin, km, tipo, carac_func, emplaza_te, emplaza_n, urbana, etapa, etapa_det, cartera, bip_o_pmu, nombre_pro, normativa, resolucion, cut_com, year_ejecu, fuente_act`.
  - `tipo`: ciclovía 452, smp 80 (241,6 km), Cicloparque 42, temporal/piloto 17.
  - `emplaza_te`: calzada 227 (241,2 km), acera 141 (210,5 km), parque 72, berma 71 (217,9 km), sin información 57, mediana 27.
  - `year_ejecu`: 2017 (181 tramos), 2014 (98), 2019 (69), …
  - Muestra: Alameda, Matucana–Vicuña Mackenna, calzada, "unidireccional por costados", 4,53 km, Res. 2932/2024, "Plan Maestro de ciclovías de Santiago", año 2026, fuente "Seremitt dic-24".
  - Comparación en metros:

  | Zona | GORE dic 25 | OSM Estratos (05-12) | OSM fresco (06-12) |
  |---|---|---|---|
  | Centro, 230 m | 451 | 759 | 759 |
  | Centro, 1 km | 13.854 (incluye 880 de cicloparque y 285 de zona 30) | 14.172 | 14.172 |
  | Providencia, 230 m | 278 | 376 | 287 |
  | Providencia, 1 km | 13.340 | 13.522 | 13.724 |
  | Cerro Navia, 230 m / 1 km | 0 / 0 | 0 / 0 | 0 / 0 |
  | Comuna de Cerro Navia | 4 tramos, 6,8 km | 28 tramos, 9,9 km | — |

  Lo más cercano a Cerro Navia está a ≈ 1,1 km (Costanera Sur y Mapocho, en ambas fuentes; en OSM, "Ciclovía Mapocho 42k").
- **Cómo se lee:**
  ```python
  gore = gpd.read_file(URL + "/query?where=1%3D1&outFields=*&outSR=4326&f=geojson")
  tramo.attrs["ciclovia"] = A({"tipo": g.tipo, "emplaza": g.emplaza_te, "sentido": g.carac_func, "anio": g.year_ejecu},
                              "GORE RM ciclovías existentes dic-25", "A")   # unión: eje GORE a <= 15 m y |cos| > 0,9 del tramo
  ```
- **Confianza propuesta:** **A** para la existencia, el tipo y el emplazamiento: es el catastro oficial del GORE, con resolución y fuente por tramo. **B** para la posición exacta por lado: el GORE dibuja un solo eje por corredor ("unidireccional por costados") y OSM dibuja cada lado. Por eso en el centro, a 230 m, OSM da 759 m contra 451 m del GORE.
- **Cómo entra al código:** en `generar.py`, una capa nueva `gore_ciclovias` unida al tramo Overture. `escena_viva.ts` dibuja la franja según `emplaza_te`: calzada → al borde de la calzada; acera → dentro de la vereda; mediana → en el bandejón. Hay que actualizar `data/movilidad/CATALOGO.md` (la fila "Catastro oficial … no se encontró").
- **Riesgos y límites:** licencia no declarada; 57 tramos sin emplazamiento; `km` del atributo ≠ largo geométrico (GORE 932,7 km por atributo). En Cerro Navia, el "0" es real: ambas fuentes coinciden.

#### 4. Rejas, muros de deslinde y antejardines

- **Qué se dibujaría y con qué campo:** una franja de antejardín entre la línea oficial y la fachada (`EdificioNeteo.antejardin_m` o `lote.antejardin_m`) y un cierro de frente (`side:<seg>:L|R.attrs.cierro = {tipo: reja|muro, altura}`).
- **Estado hoy:** — (doc 19: "Ninguna fuente abierta").
- **Opciones de fuente:**

  | Opción | URL exacta | Quién publica | Licencia | Cobertura (Gran Santiago / centro / Cerro Navia) | Formato | Fecha | Acceso |
  |---|---|---|---|---|---|---|---|
  | **Antejardín medido** = fachada Overture − línea de predio | predios Maipo 2015 (ítem 2) + `s3://overturemaps-us-west-2/release/2026-11-18.0/theme=buildings/type=building/*` | ver ítem 2 / Overture | Dato abierto / ODbL | 26 comunas / no confiable / 296 lados medidos | GeoParquet + Feature Service | 2015 / 2026-11 | Libre |
  | Antejardín exigido por el PRC (capas de Estratos) | `data/urbano/web/normativa_rm.pmtiles`: capas `zonificacion_altura, prms_uso_suelo, normas_densidad_altura, prc_riesgo, prms_riesgo, zch, monumentos`. **Ningún campo de antejardín** (solo altura, coeficientes de ocupación y constructibilidad, densidad, subdivisión mínima y usos). `prc_rm_zonificacion.geojson`: solo zona, nombre y usos | MINVU / OCUC | — | — | PMTiles | — | — |
  | PRC MINVU IDE | https://geoide.minvu.cl/server/rest/services/IPT/PRC_RM_Norte/FeatureServer/4 (Cerro Navia) y `/31` (Santiago) | MINVU | uso libre con atribución | campos `ZONA, NOM, UPERM, UPROH, P_DO, N_DOC`: **sin antejardín** (está en el texto de la Ordenanza) | Feature Service | 2019 / 1990 | Libre |
  | Ejemplo de que la capa puede existir: PRC 2030 de Lo Barnechea | https://services6.arcgis.com/QoM3UgCxXDQaDkj4/arcgis/rest/services/ZONIFICACI%C3%93N_Y_NORMAS_URBAN%C3%8DSTICAS/FeatureServer/0 | Municipalidad de Lo Barnechea (`admin_sitmlb`) | no declarada | trae **`ANTJ`** (antejardín, p. ej. 5 m) y **`ALT_CIERR`** (altura de cierro), pero solo para Lo Barnechea | Feature Service | 2025-11-14 | Libre |
  | OSM `barrier=fence|wall|retaining_wall|hedge` | Overpass | OSM | ODbL | 19.901 ways (wall 14.823, fence 4.744) / 1.094 m de frente / **12 m** | JSON | 2026-12-06 | Libre |
  | Catastros de rejas | Vitacura "Rejas" (https://services3.arcgis.com/5vLt4epekc6aLljO/arcgis/rest/services/Rejas/FeatureServer/0): **2 puntos de rejas de plazas**. San Miguel "GEOLOCALIZACON DE REJAS": **HTTP 499 Token Required** | municipios | — | no cubren las zonas | — | 2024-2025 | La de San Miguel exige login |

- **Prueba realizada:**
  - `g4_barreras.py <dir>` → `g4_barreras.salida.txt`. Barreras OSM a ≤ 230 m, comparadas con el frente de manzana INE (cerco o muro a ≤ 8 m del borde INE):
    - Centro: 1.094 m de 6.693 m de frente = **16,4 %**.
    - Providencia: 722 m de 4.677 m = **15,4 %**.
    - Cerro Navia: 12 m de 7.962 m = **0,1 %**.
    - En Gran Santiago, el 95 % de los ways no tiene material ni tipo; el 26 % está al poniente de −70,70.
  - Antejardín medido (`g2b_ancho_vereda.py`):
    - Providencia, fachada − predio municipal por lado: p25/p50/p75 = 1,6/**4,6**/8,3 m (n = 152).
    - Providencia, con predios Maipo: 4,3 m (el 71 % de los lados tiene más de 2 m).
    - Cerro Navia, con predios Maipo: 0,9/**2,3**/5,4 m (n = 311; el 56 % de los lados tiene más de 2 m).
    - Centro: la capa Maipo está corrida unos 9 m (`g2i_registrar_predios.py`; registro débil, 5 % de coincidencia), así que no hay medida confiable.
  - Normativa: lectura de metadatos de `normativa_rm.pmtiles` con `uv run --with pmtiles` (z8-16, generado por tippecanoe v2.79.0) y de los campos de las capas MINVU y municipales citadas.
- **Cómo se lee:**
  ```python
  # por lado de calle: normal desde el eje; d_pre = primer borde de predio, d_fach = primer borde de edificio Overture
  antejardin = d_fach - d_pre if 0 < d_fach - d_pre < 20 else None      # C
  cierro = None   # OSM barrier solo en el centro y Providencia; en Cerro Navia no hay dato -> no dibujar (o "modelado")
  ```
- **Confianza propuesta:** antejardín medido **C** (predios de 2015, de una sola fuente y validados solo en Providencia). Antejardín exigido: **—**, salvo en Lo Barnechea (A). Rejas: **—** en Cerro Navia y **C** en el centro y Providencia (OSM, sin altura ni tipo).
- **Cómo entra al código:** en `generar.py`, `lote.antejardin_m` por predio que da a la calle. `escena_viva.ts` dibuja el suelo del antejardín (pasto o pavimento neutro) entre la línea de predio y la fachada. `programa.ts` puede reemplazar el supuesto `ANTEJARDIN_M = 3` por la mediana medida de la manzana. Rejas: no dibujar, o dibujarlas como modelado (doc 19).
- **Riesgos y límites:**
  - La "fachada" de Overture puede ser un alero o una ampliación en el antejardín: en Cerro Navia muchos antejardines están construidos, y el dato mide lo que hay, no lo que exige el PRC.
  - El antejardín exigido solo está en el texto de cada Ordenanza Local: extraerlo requiere leer los PDF por comuna.
  - Para rejas, la vía realista es la visión sobre Street View o Mapillary (requiere token o pago; no probado).

#### Scripts de prueba (`anexos/datos/pruebas/G/`)

| Script | Qué hace |
|---|---|
| `g0_overture_zonas.py` | Segmentos y edificios Overture 2026-11-18.0 por zona |
| `g1_overpass_cruces.sh` | Overpass (Gran Santiago): crossing, traffic_signals, footway=crossing, barrier, sidewalk, width/lanes, ciclovías |
| `g1_contar.py`, `g1b_cobertura_cruces.py`, `g1c_republica_vs_osm.py` | Conteos de cruces, completitud y doble chequeo contra República |
| `g2_descargar_calles.sh`, `g2d_descargar_soleras.sh`, `g2g_descargar_predios_minvu.sh`, `g2g_descargar_predios_maipo.sh` | Descargas por zona |
| `g2a_recortar_manzanas.py` | Recorte de las manzanas INE R13 |
| `g2b_ancho_vereda.py` | Perfil por normales: calzada, vereda, antejardín; verdad de Providencia |
| `g2c_ine_vs_municipal.py`, `g2f_ine_a_fachada.py`, `g2h_registro.py`, `g2i_registrar_predios.py`, `g2e_mapa_capas.py` | Qué línea es cada capa; traslaciones; mapas de revisión |
| `g3_ciclovias.py` | GORE vs OSM (Estratos y fresco), km por zona |
| `g4_barreras.py` | Rejas y muros OSM vs frente de manzana |
| `g5_buscar_arcgis.sh` | Búsqueda en ArcGIS Online por bbox y palabra clave |

### 6.H Red aérea (postes y cables) y alumbrado existente
**Commit de main revisado:** c4eb406

Pruebas hechas el 6-dic-2026 entre 03:06 y 03:35 (−03). Scripts en `anexos/datos/pruebas/H/`. Descargas en `/tmp/claude-1000/s/856672935749/scratchpad/datos_descargas/H/` (borradas tras contar).

#### Resumen

| Ítem | Mejor fuente | Prueba OK/falla | Cobertura centro / Cerro Navia (radio 230 m) | Confianza propuesta | Acción para Jean |
|---|---|---|---|---|---|
| 1. Postes y cables existentes | (a) **Catastros municipales de alumbrado en ArcGIS** (cada luminaria trae tipo de poste, altura y si la alimentación es **aérea o subterránea**; Cerro Navia trae además el N° del poste de la distribuidora). (b) **Plan "Chao Cables" de Subtel** (Res. Ex. 930/2026): puntos a intervenir por comuna. (c) OSM: solo transmisión | **OK** (ArcGIS y Subtel); OSM sin red de distribución en las 3 zonas; Mapillary **falla** sin token | Centro: **0** postes (OSM), sin catastro municipal público. Cerro Navia: **108 postes distintos con luminaria, 144 de 176 luminarias con conexión aérea** (catastro municipal) | Postes con luminaria: **B** (posición medida; es poste de la red). Cable entre ellos: **C**, se infiere de "conexión aérea". Calles sin catastro: siguen **S** | Donde exista catastro: postes = puntos del catastro con `poste` de hormigón y conexión aérea, y el cable une postes consecutivos de la misma vereda. Donde no: mantener `cab:gen:*` con marca de modelado. Pedir por transparencia la capa SEC de redes de distribución y el plan Subtel por cuadra |
| 2. Luminarias existentes | **Catastros municipales en ArcGIS Online** (públicos, sin login): Cerro Navia 11.648, Ñuñoa 20.554, Peñalolén 22.104, Lo Barnechea 19.141, Cerrillos 11.551, Renca 11.470, La Pintana 11.154, La Cisterna 8.539, Vitacura 8.735, Lo Prado 8.105 (este, de un curso USACH de 2020). Tipo de lámpara por comuna: estos mismos catastros, más la tabla SEC 2012-2023 (vía Fundación Cielos de Chile) | **OK** (10 capas descargadas y contadas). Santiago: polígonos por barrio de "Luminarias LED 2020-2021" (OK); su capa de puntos pide token (**falla**). Providencia: **no encontrado** | Centro: **12** (OSM; no hay catastro municipal de puntos abierto). El punto de prueba cae en el barrio "Santa Lucía Forestal", marcado LED 2020-2021. Providencia: **0** (OSM). Cerro Navia: **176** (catastro municipal; OSM 0) | Cerro Navia y las otras 9 comunas: **A** (catastro municipal por objeto, con lámpara y potencia). Santiago, tecnología por barrio: **C**. OSM: B solo donde existe | Nueva fuente `catastro_ap_<comuna>` con prioridad sobre OSM y sobre lo generado. `tecnologia` y `color_luz` salen del campo de lámpara (LED → blanco, sodio/NA/VSAP → ámbar). En la noche, el color de la luz se toma del catastro |

**Lo nuevo y más útil:** la idea de que "no hay catastro público de luminarias" (doc 17 §4, doc 19 §2) es **falsa para al menos 10 comunas del Gran Santiago**. Varias publican su inventario en ArcGIS Online con acceso `public`. **Cerro Navia**, la comuna pobre de prueba, tiene mejor dato que Santiago centro y que Providencia: 11.648 luminarias levantadas en terreno (may-ago 2023), con 99,3 % de los puntos dentro de la comuna. El hueco de datos abiertos, en este tema, **no sigue la línea rica/pobre**: depende de qué municipio sube su capa.

#### Lo que Estratos ya tiene

- `data/extra/osm_luminarias_chile.parquet` (CATALOGO de `data/extra`, Overpass del 2026-12-05). Columnas: `osm_id, tipo, color_luz, tecnologia, montaje, geometry, cut, comuna`. Prueba (`anexos/datos/pruebas/H/luminarias_osm_estratos.py`):
  - Por comuna: Santiago (13101) **556**; Providencia (13123) **175**; Cerro Navia (13103) **1**. RM (cut 13*) 1.890.
  - En radio 230 m: Santiago centro **12**, Providencia **0**, Cerro Navia **0**.
  - `tecnologia` solo viene llena en **18** filas de todo Chile (14 LED blanco + 4 LED). El script de Estratos no lee `lamp_type`, aunque el doc 17 contó 174 nodos OSM con `lamp_type=LED/led` en Gran Santiago. Es una pérdida de dato: Jean puede mapear `lamp_type` → `tecnologia`.
- `corte.ts` (visor `d540431`):
  - Cables: `cab:gen:<vereda>:<k>` entre "postes" cada `P.cable_paso_m` (35 m), en un solo lado de la vereda. Lleva `conflicto_red_aerea: A(true, 'regla:cable generado en el mismo lado', 'C')`.
  - Luminarias: `lamp:gen:<seg>:<L|R>:<k>` cada `P.luminaria_paso_m` (30 m) si no hay una OSM a 20 m.
  - Luminarias OSM: `lamp:osm:*`, con `tecnologia` y `color_luz` (B si vienen, S si no).
- `visor/src/inmersion/entorno.ts` (función `calles`): luminarias "ilustrativas" cada ~28 m.
- `data/cielo/norma/norma_luminica_comunas.parquet`: la zona DS 1/2022 por comuna (no es inventario).
- **No hay** en `data/` nada de postes, cables, red de distribución ni catastros municipales.

---

#### 1. Postes y cables existentes

##### 1. Postes y cables existentes
- **Qué se dibujaría y con qué campo:** objetos `poste` (hoy implícitos en `cadaPaso(lo, P.cable_paso_m, 0)`) y `cab:*` de `corte.ts`, más el atributo `conflicto_red_aerea` de la vereda. En el doc 18: nivel "aéreo". Para la medida "retiro de cables" (`linea_retirada`) el "antes" debe salir de aquí.
- **Estado hoy:** **M** (doc 19 §2: "No hay catastro público de la red aérea").
- **Opciones de fuente:**

| Opción | URL exacta | Quién publica | Licencia | Cobertura (Gran Santiago / centro / Cerro Navia) | Formato | Fecha | Acceso |
|---|---|---|---|---|---|---|---|
| A. OSM `power=pole`, `man_made=utility_pole`, `power=minor_line`, `telecom=line` (**ya medido en doc 17 §7d**: 2.287 postes y 272 líneas en Gran Santiago; 0 en el centro) | Overpass `https://maps.mail.ru/osm/tools/overpass/api/interpreter` (espejo; `overpass-api.de` no respondió: HTTP 000) | OpenStreetMap | ODbL | En el radio de 230 m: centro **0** postes y 0 líneas; Providencia **0/0**; Cerro Navia **0** postes de distribución, pero sí **2 líneas aéreas de transmisión (110 kV y 220 kV), 3 tramos de cable subterráneo de 220 kV y 5 torres** | JSON | vivo (base 2026-12-06 06:09 UTC) | Libre |
| B. Overture `base/infrastructure` (control independiente del formato) | `s3://overturemaps-us-west-2/release/2026-11-18.0/theme=base/type=infrastructure/*` | Overture Maps Foundation | ODbL (los datos vienen de OSM) | Bbox Estratos: `power_pole` 1.785, `power_tower` 1.728, `utility_pole` 490, `power_line` 235, `minor_line` **19**, `cable` 9. Todo con `sources[1].dataset = OpenStreetMap`. Zonas: centro 0 postes; Cerro Navia 5 torres y 2 cables | GeoParquet | 2026-11-18 | Libre |
| C. **Catastros municipales de alumbrado** (cada luminaria lleva su poste: material y altura, y la alimentación aérea o subterránea) | Cerro Navia: `https://services3.arcgis.com/SBWHXS79v5wWJGZ9/arcgis/rest/services/Alumbrado_Publico/FeatureServer/0` · Cerrillos: `https://services3.arcgis.com/8za6672iwOmwYofx/arcgis/rest/services/DB_LUMINARIAS/FeatureServer/99` · Peñalolén: `https://services5.arcgis.com/tMnQZWqq1DRlX2Yk/arcgis/rest/services/Parque_alumbrado_comunal_actualizado/FeatureServer/0` · Lo Barnechea: `https://arcgis.lobarnechea.cl/server/rest/services/Hosted/CATASTRO_LBM_2026_JUNIO/FeatureServer/645` · Lo Prado (curso USACH): `https://services1.arcgis.com/PRbPsCbRWXrN5OXD/arcgis/rest/services/Luminarias_Terea_WFL1/FeatureServer/0` | Municipios. Cerrillos, Peñalolén, Renca, Ñuñoa y La Cisterna se confirman por el nombre de la organización ArcGIS. Cerro Navia (cuenta `Estudios_01`) se identifica por la geografía: 99,3 % de los puntos cae en Cerro Navia | **Sin licencia declarada** (`licenseInfo` vacío en todas) | 10 comunas (ver ítem 2). Centro: **no**. Cerro Navia: **sí**. Ver la tabla de red aérea más abajo | ArcGIS REST → GeoJSON | 2020 a 2026 | Libre, sin login |
| D. Plan anual de retiro y ordenación de cables de telecomunicaciones (Ley 21.172, DS 176/2023): **puntos a intervenir por comuna** | Res. Ex. 930/2026 Subtel (DO 19-05-2026): https://www.subtel.gob.cl/wp-content/uploads/2026/05/Publicacion_DO_RE_930_19mayo26.pdf · Oficio 4.603/2026: https://www.subtel.gob.cl/wp-content/uploads/2026/04/Of_4603_modifica_metas_30_marzo_26.pdf | Subtel | Documento público | Nacional: 66.225 puntos en 319 comunas. Gran Santiago, primer plan (2026): **Santiago 473**, Ñuñoa 585, Maipú 651, La Florida 466, Puente Alto 465, San Joaquín 417, La Reina 428. Segundo plan (2027): **Cerro Navia 437**, **Providencia 354**, Las Condes 496, Vitacura 452, Estación Central 569, Quinta Normal 568, Recoleta 548, Independencia 532, Cerrillos 450, Lo Barnechea 389. Tercer plan (2028): Peñalolén 530, Renca 464, Pudahuel 458, Lo Prado 396 | PDF (tabla) | 2026-05 | Libre. **El detalle por calle y cuadra no es público** |
| E. Detalle por cuadra del plan Subtel | El Oficio 4.603 exige que los planes traigan "Zonas intervenir, por calle, cuadra, numeración, comuna y región" y la "ubicación exacta y su propietario". La Res. Ex. 848/2025 (https://www.subtel.gob.cl/wp-content/uploads/2025/10/DO_resolucion_N848_7_junio_25.pdf, art. 4) pide además "archivos por comuna en formato Google Earth o ShapeFile que contengan los polígonos" | Subtel (lo reciben los operadores, Idicam y los GORE) | — | Nacional | Excel + KMZ/SHP | 2025-2026 | **Solicitud por Ley de Transparencia a Subtel** (o al GORE RM, que recopiló los datos de los municipios: art. 3 de la Res. 848) |
| F. Capa SEC "Redes de distribución eléctrica" | Citada en la metodología del Mapa de Vulnerabilidad Energética 2025 (Ministerio de Energía): https://energia.gob.cl/sites/default/files/documento_de_metodologia_y_resultados_1.pdf, que dice literalmente "Redes de distribución eléctrica (octubre 2024) – Fuente: SEC" y "Zonas de concesión de distribución eléctrica (octubre 2024) – Fuente: SEC" | SEC | — | Nacional (BT) | GIS | oct-2024 | **No publicada.** Solicitud por transparencia a la SEC. No sé si distingue aérea de subterránea **[no verificado]** |
| G. Proyectos municipales de soterramiento | Lo Barnechea, "Proyectos de Soterramiento" (4 tramos, p. ej. "Sector Av. la Dehesa", 1.137 m): `https://services6.arcgis.com/QoM3UgCxXDQaDkj4/arcgis/rest/services/Proyectos_de_Soterramiento/FeatureServer/1`. Lo Barnechea, "Limpieza Cables Telecomunicaciones" (248 tramos con `Ejecutados`): `https://services6.arcgis.com/QoM3UgCxXDQaDkj4/arcgis/rest/services/Limpieza_Cables_Telecomunicaciones/FeatureServer/0` | Municipalidad de Lo Barnechea (cuentas `*_sitmlb`) | Sin licencia | Solo Lo Barnechea; 0 en las 3 zonas | ArcGIS | 2022 y 2026 | Libre |
| H. Mapillary, detecciones `object--support--utility-pole`, `object--support--pole` y `object--street-light` (no hay clase para cable) | API: `https://graph.mapillary.com/map_features?bbox=...&object_values=object--support--utility-pole,object--street-light` · teselas: `https://tiles.mapillary.com/maps/vtp/mly_map_feature_point/2/14/{x}/{y}?access_token=...` (doc: https://www.mapillary.com/developer/api-documentation, clases: https://www.mapillary.com/developer/api-documentation/points) | Mapillary (Meta) | Imágenes CC BY-SA ("está sujeto a la licencia Creative Commons Compartir Igual (CC BY-SA)", https://www.mapillary.com/terms §3.2). Para los datos extraídos, el §11 exige mostrar el logo de Mapillary y enlazar su portada | **[no verificado]**: sin token no se puede ver la cobertura | JSON / MVT z14 | vivo | **Exige token** |
| I. KartaView (ex OpenStreetCam) | `https://api.openstreetcam.org/2.0/photo/?lat=..&lng=..&radius=230` | Grab | CC BY-SA 4.0 **[no verificado]** | — | — | — | **Falla**: HTTP 000 (sin conexión), 03:15 |

- **Prueba realizada:**
  1. `bash anexos/datos/pruebas/H/overpass_zonas.sh <dir> https://maps.mail.ru/osm/tools/overpass/api/interpreter` (03:10). Resultados en radio 230 m (orden: luminarias, postes, líneas o cables, nodos `power`, nodos con `lamp_type` o `light_source`):
     - centro `[12, 0, 0, 0, 5]`;
     - Providencia `[0, 0, 0, 0, 0]`;
     - Cerro Navia `[0, 0, 6, 5, 0]`.
     
     El detalle de Cerro Navia (`out tags`) trae 5 `tower`, 2 `line` de 220 kV, 1 `line` de 110 kV y 3 `cable` de 220 kV `location=underground`: es **red de transmisión, no de distribución**. Las consultas por comuna (`area[name=...]`) fallaron con HTTP 504 en el espejo: para los totales por comuna se usa el parquet de Estratos.
  2. `uv run --with duckdb python3 -I anexos/datos/pruebas/H/overture_infra.py 2026-11-18.0` (03:15, 11 s): da la tabla de la fila B.
  3. Catastros municipales: `python3 -I anexos/datos/pruebas/H/arcgis_barrido.py <dir>` (03:18) encontró **97 ítems ArcGIS con extensión dentro del bbox** de Estratos. Después:
     - `python3 -I anexos/datos/pruebas/H/arcgis_capas.py <dir> <url…>` saca conteo, campos, muestra y radio;
     - `python3 -I anexos/datos/pruebas/H/arcgis_descarga.py <url> <geojson>` descarga cada capa completa;
     - `uv run --with duckdb python3 -I anexos/datos/pruebas/H/catastros_resumen.py data/ambiente/comunas_ref.parquet <geojson> <campos…>` asigna cada punto a su comuna, cuenta en el radio y reparte por campo.
     
     **Red aérea según los catastros de alumbrado:**

     | Comuna | Filas | Alimentación aérea | Subterránea | Poste | En las zonas de prueba |
     |---|---|---|---|---|---|
     | **Cerro Navia** (`conexion1`) | 11.648 | 9.189 (78,9 %) | 1.542 (13,2 %) | `poste1`: hormigón armado 8.704, metálico galvanizado 2.772 | radio Cerro Navia: 176 luminarias, **144 aéreas**, 22 soterradas; `n_poste` (N° de placa del poste) **108 distintos** |
     | Cerrillos (`TIPO_Red`) | 11.551 | 8.706 (75,4 %) | 2.772 (24,0 %) | altura 8 m: 4.578, 11 m: 2.733 | 0 |
     | Peñalolén (`ALIMENTACI`) | 22.104 (10.044 con dato) | 8.220 | 1.824 | "H.A.8,7m (BT)" 6.351, "H.A.11,5m (MT)" 1.859 | 0 |
     | Lo Barnechea (`conexion`) | 19.141 | 5.141 (26,9 %) | **13.741 (71,8 %)** | — | 0 |
     | Lo Prado (`ALIMENTACI`, 2020) | 8.105 | 6.392 | 1.656 | `PROP_POSTE`: COMPAÑÍA 6.331, MUNICIPAL 1.514 | 0 |
     
     Muestra de Cerro Navia (radio de prueba):
     ```
     n_poste  lampara potencia conexion1 poste1           luminaria  x           y
     771341   led     50       aerea     hormigon_armado  calzada    -70.743069  -33.422706
     248921   led     150      aerea     hormigon_armado  calzada    -70.743057  -33.422695
     249782   led     150      aerea     hormigon_armado  calzada    -70.743394  -33.422821
     ```
     Fechas de creación (`CreationDa`) de Cerro Navia: 2023-05-02 a 2023-08-08.
  4. Subtel: `curl` de los tres PDF (HTTP 200: 491.212 B, 607.783 B y 168.001 B) más `pdftotext -layout`. La tabla del anexo de la Res. 930 sale como texto: se citan las filas de arriba.
  5. Mapillary sin token (03:14):
     - `curl "https://graph.mapillary.com/map_features?fields=id,object_value,geometry&bbox=-70.6485,-33.4442,-70.6435,-33.4402&object_values=object--support--utility-pole,object--street-light"` responde `{"error":{"message":"Invalid OAuth 2.0 Access Token","type":"MLYApiException","code":190,...}}` (HTTP 500);
     - la tesela `mly_map_feature_point/2/14/4977/9802` responde **HTTP 403**.
  6. Enel: la nota "80 % de la red de distribución ... es aérea" (https://www.enel.cl/content/dam/enel-cl/conoce-enel/reforma-distribucion/20240525-DF-Cortes-de-Luz-Santiago.pdf) devuelve **HTTP 403** a `curl`. La cifra queda **[no verificado]** (solo la vi en el extracto del buscador).
- **Camino Mapillary (lo que haría una persona; no lo hice):**
  1. Crear una cuenta en mapillary.com.
  2. En https://mapillary.com/dashboard/developers registrar una app y copiar el "client token".
  3. Pedir `map_features` por bbox menor de 0,01 grado² (≈0,1° × 0,1°; `limit` máx. 5000), o bien teselas z14 `mly_map_feature_point`, filtrando `value` por `object--support--utility-pole`.
  4. Cruzar con la cobertura de imágenes (`mly1_public`) para distinguir "no hay postes" de "no pasó la cámara".

  Mapillary no detecta cables. Un poste de distribución sí implica red aérea: es un proxy C.
- **Ortofotos para detectar postes:** no lo probé **[no verificado]**. No encontré una ortofoto abierta de Santiago con licencia que permita extraer objetos. Además, desde arriba un poste de 8,7 m se confunde con su sombra.
- **Calles ya soterradas ("aquí no hay cables"):**
  - No existe un listado oficial de calles soterradas de Santiago, Providencia ni Las Condes. Busqué en la web y en ArcGIS (término "soterramiento": 4 ítems, solo Lo Barnechea).
  - El indicador más fino disponible es **la alimentación de cada luminaria** (columna "Subterránea" de la tabla de arriba). Si las luminarias de una cuadra son "soterrado" o "subterránea" y están sobre poste metálico, lo probable es que la cuadra no tenga red aérea municipal. Es un proxy C: la red de la distribuidora o de telecomunicaciones podría ir aérea igual.
  - La Ordenanza N°48 de Ñuñoa (Decreto 146/2026, https://www.nunoa.cl/app/uploads/2026/01/Ordenanza-N%C2%B048.pdf) obliga a los operadores a informar cada trimestre sus proyectos "en formato del sistema GIS" y el estado de sus postes (art. 4). El art. 26 dice que la información georreferenciada que mandan a Subtel queda "disponible para consulta de autoridades comunales". Ese dato existe, pero no es público.
- **Cómo se lee** (Cerro Navia; vale igual para Cerrillos o Peñalolén cambiando los nombres de campo):
  ```python
  # anexos/datos/pruebas/H/arcgis_descarga.py <url_capa> cn.geojson ; luego:
  import json
  for f in json.load(open('cn.geojson'))['features']:
      a, (x, y) = f['properties'], f['geometry']['coordinates']
      aereo = a['conexion1'] == 'aerea'
      poste = {'id': f"poste:cn:{a['n_poste']}" if a['n_poste'] else None,
               'material': a['poste1'], 'pos': (x, y), 'red_aerea': aereo}
      # cable: unir postes con red_aerea=True consecutivos sobre la misma vereda (proyectar al eje del tramo de corte.ts)
  ```
- **Confianza propuesta:**
  - Postes con luminaria en las comunas con catastro: **B**. La posición está levantada en terreno y es la de un poste real; faltan los postes sin luminaria.
  - Presencia de cable aéreo en la cuadra: **C**. Se infiere de "conexión aérea".
  - Trazado exacto del cable: sigue **S**.
  - Conteo de puntos "Chao Cables" por comuna: **A**, pero no sirve para dibujar.
- **Cómo entra al código** (sin editar):
  1. Nuevo insumo `data/sim/sector2050/catastro_ap.parquet` (una fila por luminaria) con columnas `id, comuna, x, y, n_poste, material_poste, altura_poste, alimentacion (aerea/subterranea/solar), lampara, potencia_w, fuente_url, fecha`.
  2. En `corte.ts`, junto a `luminaria_osm_20m`, calcular `alimentacion_catastro` por vereda (mayoría a ≤20 m).
  3. Si hay catastro y es "aérea": los postes salen del catastro y `cab:*` une postes consecutivos con `A(true,'catastro_ap','C')`. Si es "subterránea": **no generar cable** (`conflicto_red_aerea: A(false,'catastro_ap','C')`). Si no hay catastro: dejar `cab:gen:*` como está, con la marca de modelado.
  4. El número de puntos Subtel por comuna puede ir como texto en el panel de la medida "retiro de cables" ("Cerro Navia: 437 puntos en el plan 2027, Subtel Res. 930/2026").
- **Riesgos y límites:**
  - El catastro de alumbrado solo ve los postes que tienen luminaria: un poste MT sin luminaria no aparece.
  - "Conexión aérea" describe el empalme de la luminaria, no todo lo que cuelga del poste (telecomunicaciones).
  - Las capas no declaran licencia: hay que pedir permiso o citarlas como "publicado por la Municipalidad de X en ArcGIS Online, consultado el 6-12-2026".
  - Santiago centro y Providencia, justo las zonas más vistosas, no tienen nada público.
  - `n_poste` viene vacío o en 0 en 5.698 de las 11.648 filas de Cerro Navia.
  - Los espejos de Overpass fallaron a ratos (504 y 000).

#### 2. Luminarias existentes

##### 2. Luminarias existentes
- **Qué se dibujaría y con qué campo:** `lamp:osm:*` y `lamp:gen:*` en `corte.ts`, con `tecnologia`, `color_luz` y `tipo`; luminarias de `inmersion/entorno.ts`; de noche, el color de la luz. Doc 18: nivel calle.
- **Estado hoy:** **M** (ilustrativas cada 28 m en la inmersión; generadas cada 30 m en el corte).
- **Opciones de fuente:**

| Opción | URL exacta | Quién publica | Licencia | Cobertura (Gran Santiago / centro / Cerro Navia) | Formato | Fecha | Acceso |
|---|---|---|---|---|---|---|---|
| A. OSM `highway=street_lamp` (**doc 17 §4**: 160 en el bbox chico del centro y 1.869 en Gran Santiago) | parquet de Estratos `data/extra/osm_luminarias_chile.parquet`; Overpass en vivo | OSM | ODbL | Providencia **175** (comuna) y 0 en el radio; Cerro Navia **1** (comuna) y 0 en el radio; centro **12** en el radio (Overpass vivo y Overture coinciden: 12) | parquet | 2026-12-05 | Libre |
| B. **Cerro Navia**, "Alumbrado_Publico" / "Mapa de tramos en lista de espera y catastro de alumbrado público" | `https://services3.arcgis.com/SBWHXS79v5wWJGZ9/arcgis/rest/services/Alumbrado_Publico/FeatureServer/0` (ítem `8036ae9713f84f209c727f1dba7436e6`; mapa `2c63a3a6273d43f2b37d5ea4643f74af`) | Cuenta `Estudios_01`. El 99,3 % de los puntos cae en Cerro Navia y el mapa usa la capa "Territorios comunales"; atribuirla a la Municipalidad de Cerro Navia es mi inferencia **[no verificado con el municipio]** | sin licencia | **11.648** (Cerro Navia 11.571; Lo Prado 44; Pudahuel 18; Quinta Normal 15). Radio Cerro Navia: **176** | ArcGIS REST | levantado may-ago 2023 | Libre |
| C. Ñuñoa, "Luminarias_2026_ARCGIS_ONLINE_Georreferenciada 2.0" | `https://services6.arcgis.com/wXIYE6xA1E2Vw4Je/arcgis/rest/services/Luminarias_2026_ARCGIS_ONLINE_Georreferenciada_2.0/FeatureServer/0` | Municipalidad de Ñuñoa (organización ArcGIS) | sin licencia | **20.554** (Ñuñoa 20.499) | ArcGIS | 2026-08 | Libre |
| D. Peñalolén, "Parque alumbrado comunal actualizado" | `https://services5.arcgis.com/tMnQZWqq1DRlX2Yk/arcgis/rest/services/Parque_alumbrado_comunal_actualizado/FeatureServer/0` | Municipalidad de Peñalolén | sin licencia | **22.104** | ArcGIS | 2026-10 | Libre |
| E. Lo Barnechea, "CATASTRO_LBM_2026" ("Actualización a junio 2026 del catastro de luminarias, liderado por Infraestructura de la DAEP") | `https://arcgis.lobarnechea.cl/server/rest/services/Hosted/CATASTRO_LBM_2026_JUNIO/FeatureServer/645` | Municipalidad de Lo Barnechea (servidor propio) | sin licencia | **19.141** | ArcGIS | 2026-06 | Libre |
| F. Cerrillos, "DB_LUMINARIAS" / "Luminarias_2022" | `https://services3.arcgis.com/8za6672iwOmwYofx/arcgis/rest/services/DB_LUMINARIAS/FeatureServer/99` · `.../Luminarias_2022/FeatureServer/102` | "SISTEMA DE INFORMACIÓN GEOGRÁFICO DE CERRILLOS" | sin licencia | **11.551** / 12.205 | ArcGIS | 2022 (republicado 2025-26) | Libre |
| G. Renca, "Luminaria Observatorio" | `https://services8.arcgis.com/CJQ7PpMeSTG9TsFK/arcgis/rest/services/Luminaria_Observatorio/FeatureServer/0` | Ilustre Municipalidad de Renca | sin licencia | **11.470** | ArcGIS | 2024-09 | Libre |
| H. La Pintana, "INVENTARIO_LUMINARIAS_EQUANS_2024" y "ALUMBRADO PÚBLICO EDITADO" (2022) | `https://services7.arcgis.com/Jc7ZuHKHcN6HGMlG/arcgis/rest/services/INVENTARIO_LUMINARIAS_EQUANS_2024/FeatureServer/0` · `.../ALUMBRADO_PÚBLICO_EDITADO/FeatureServer/0` | Cuenta `Lapintana_Catastro` ("Catastro de alumbrado público correspondiente al año 2024") | sin licencia | **11.154** (2024) / 15.038 (2022) | ArcGIS | 2024 / 2022 | Libre |
| I. La Cisterna, "Luminarias_LC" | `https://services3.arcgis.com/afkqYCqZYuS7bAao/arcgis/rest/services/Luminarias_LC/FeatureServer/0` | "Sistema de Información Territorial - La Cisterna" | sin licencia | **8.539** (campo `Mac`: nodo de telegestión; **sin tipo de lámpara**) | ArcGIS | 2022 | Libre |
| J. Vitacura, "Postes totales Municipales" | `https://services3.arcgis.com/5vLt4epekc6aLljO/arcgis/rest/services/Postes_totales_Municipales/FeatureServer/73` | Cuenta `gerardo.contreras_MVitacura` | sin licencia | **8.735** postes municipales con luminaria | ArcGIS | 2026-06 | Libre |
| K. Lo Prado (trabajo de alumnos, Diplomado USACH) | `https://services1.arcgis.com/PRbPsCbRWXrN5OXD/arcgis/rest/services/Luminarias_Terea_WFL1/FeatureServer/0` | "Departamento de Ingeniería Geoespacial y Ambiental" USACH (tags "Diplomado Usach", "Alumnos") | sin licencia | **8.105** | ArcGIS | 2020-12 | Libre |
| L. **Santiago**, "Luminarias LED 2020-2021" (polígonos de barrios recambiados, no puntos) | ítem `08a7a83394124d4e998726bc312f00a9` (cuenta `munistgo`); 37 Feature Collections públicas | Municipalidad de Santiago (cuenta `munistgo`) | sin licencia | 31 barrios "… LED" (Yungay, Brasil, Centro Histórico, Santa Lucía, Meiggs, Matta Sur, Franklin…). El punto de prueba del centro cae en **"Santa Lucía Forestal"**, barrio recambiado | ArcGIS (JSON) | 2021-01 | Libre |
| M. Santiago, puntos del visor interno de alumbrado | `https://services9.arcgis.com/zqDAjElD9y8GPDk4/arcgis/rest/services/GDB_ALUMBRADO_PUBLICO_PRIORITARIO_09_01_23_gdb/FeatureServer/1` y `https://services7.arcgis.com/rZkaHtMVepIHYAqJ/.../GDB_ALUMBRADO_PUBLICO_MEJORA_09_01_23_gdb/FeatureServer/0` | Municipalidad de Santiago (cuentas `IMS_Observatorio`, `OBS.INFRAESTRUCTURA`) | — | son "solicitud de mejora", no inventario | — | 2023 | **Falla: `{"code":499,"message":"Token Required"}`** |
| N. Tipo de lámpara por comuna según la SEC (declaraciones 2012-2023) | Presentación "Cielos de Chile", Fundación Cielos de Chile, ACHM, jun-2024: https://achm.cl/wp-content/uploads/2024/05/Cielos-de-Chile-Daniela-Gonzalez.pdf (pág. 24) | Fundación Cielos de Chile, con datos de la SEC | — | RM: **48,7 % LED, 47,9 % sodio alta presión, 3,1 % haluro metálico** ("SEC, 2012-2023"). Tabla por comuna alfabética, de Alhué a Ñuñoa: Cerro Navia 0 / 30 / **1.490** (HM / LED / SAP), Ñuñoa 185 / 329 / 24.596, Las Condes 2.484 / 48.301 / 1.155, La Florida 2.621 / 5.666 / 58.532. **Providencia y Santiago no salen** (la lámina se corta en Ñuñoa) | PDF (lámina) | 2024 | Libre. La base SEC de origen se pide por transparencia |
| O. Municipalidad de Santiago, recambio LED | Prensa 2020-2021 (Mediabanco, que republica comunicados municipales): https://www.mediabanco.com/parte-el-plan-de-recambio-de-luminarias-de-santiago-instalaran-23-500-nuevas-luces-led/ y https://www.mediabanco.com/aprueban-mejoramiento-de-luminarias-publicas-para-toda-la-comuna-de-santiago/ · SUBDERE, 1.031 LED en Portales-Matucana: https://www.subdere.gov.cl/node/80417 | Municipalidad / SUBDERE | — | Comuna de Santiago: **37.054 luminarias, 23.500 a LED con telegestión** (2020-2021) | web | 2020-21 | Mediabanco devuelve un *challenge* anti-bots a WebFetch: cifras solo del extracto del buscador **[no verificado directo]** |

- **Prueba realizada:**
  1. `python3 -I anexos/datos/pruebas/H/arcgis_barrido.py <dir>` (03:18; 14 términos con paginación): **97 ítems** dentro del bbox. Lista en `datos_descargas/H/arcgis/barrido.json`, borrada; el script la regenera.
  2. `python3 -I anexos/datos/pruebas/H/arcgis_capas.py <dir> <url…>` (03:17-03:21) y `catastros_resumen.py` (03:23-03:26). Resultado por comuna:

     | Comuna | Filas | % en la comuna | Tecnología / lámpara | Otros campos útiles |
     |---|---|---|---|---|
     | **Cerro Navia** | 11.648 | 99,3 % | `lampara`: led **11.026 (94,7 %)**, vapor_de_sodio 150, otra 93, vacío 331 | `potencia` W: 50 → 7.108, 150 → 1.278, 100 → 985; `luminaria`: calzada 6.760, peatonal 3.195, ornamental 672, fotovoltaica 329 |
     | Cerrillos | 11.551 | 98,8 % | LED 7.607 (65,9 %), VSAP 2.574 (22,3 %), HM 1.367 (11,8 %) | `TIPO_Luminaria`: Vial 10.305 |
     | Ñuñoa | 20.554 | 99,7 % | `POTENCIA1` = W + tecnología. Sodio todavía frecuente: 100NA 3.352, 250NA 2.201, 150NA 1.267; LED: 60LED 4.359, 76LED 1.437, 110LED 972… | `USO`: PEATONAL 10.582, VIAL-PEATONAL 4.094, VIAL 3.665 |
     | Peñalolén | 22.104 | 99,8 % | `TIP_LAMP`: LED 10.043, vacío 12.061 | `Tipo_dispo`: Meshnode 10.599 (telegestión) |
     | Lo Barnechea | 19.141 | 99,9 % | `vapor_lum`: LED 14.132 (73,8 %), HM 3.631, NA 1.228 | — |
     | Renca | 11.470 | ~100 % | `POTENCIA1`: 90LED 4.885, 62LED 2.674, 150LED 939, 32LED 921, 150NA 565, 100NA 387 | `ALTURA`: 8,7 m → 5.911, 11 m → 3.005 |
     | La Pintana (2024) | 11.154 | 99,4 % | `TENOLOGIA`: LED 10.163 (91,1 %), SODIO 991 | (2022: LED 9.339, SODIO 5.580) |
     | La Cisterna | 8.539 | 99,9 % | sin campo de lámpara | — |
     | Lo Prado (USACH, 2020) | 8.105 | 99,3 % | mayoría sodio (NA) y haluro (HM): 0150NA 2.042, 0100NA 1.934, 0250NA 878, 0100HM 682; LED marginal | — |
     | Vitacura | 8.735 | — | `Tecnologia`: LED 7.363, Tradicional 1.361 | — |

     **Ninguna de estas capas cubre el centro ni Providencia (0 en sus radios).** La única con puntos en una zona de prueba es Cerro Navia: **176** luminarias en el radio, 156 LED, 8 sodio, 11 sin dato; potencia 50 W (93) y 150 W (45).
  3. `python3 -I anexos/datos/pruebas/H/santiago_led_2020_2021.py` (03:27): las 37 colecciones son polígonos (EPSG:3857). El punto de Santiago centro cae dentro de "Santa Lucia LED" ("SANTA LUCIA FORESTAL", N° unidad 1).
  4. ACHM (03:13): `curl` HTTP 200, 39.367.587 B; `pdftotext` más una vista de la pág. 24 en imagen. La tabla RM de la lámina llega solo hasta Ñuñoa.
- **Contraste entre fuentes (doble chequeo):** para Cerro Navia, la tabla SEC 2012-2023 da 30 LED y 1.490 sodio. El catastro municipal levantado en 2023 da 11.026 LED y 150 sodio. La SEC solo cuenta lo **declarado** (TE2), no el parque. Sirve como tendencia regional, no por comuna. Para el color de la luz de noche, manda el catastro.
- **Tipo de lámpara por comuna (resumen para el color nocturno):**
  - **Mayoría LED (luz blanca):** Cerro Navia (2023, 95 %), La Pintana (2024, 91 %), Lo Barnechea (2026, 74 %), Cerrillos (66 %), Renca (mayoría LED), Vitacura (84 %), Las Condes (SEC: 48.301 LED declaradas frente a 1.155 SAP).
  - **Mezcla con sodio todavía visible (ámbar):** Ñuñoa (2026; además SEC 24.596 SAP), Lo Prado (2020; probablemente ya cambió **[no verificado]**).
  - **Santiago:** LED por barrio desde 2020-2021 (31 barrios en el mapa municipal).
  - **Providencia:** **[no verificado]**. No hay capa ni cifra pública: ArcGIS (doc 17 revisó los 162 servicios del municipio; mi barrido no encontró nada en su extensión) y la web no dieron nada.
  - **Temperatura de color (K):** ningún catastro la trae **[no verificado]**.
- **Cómo se lee:**
  ```python
  TEC = lambda s: 'LED' if 'led' in (s or '').lower() else ('sodio' if any(k in (s or '').upper() for k in ('NA','SAP','VSAP','SODIO')) else ('haluro' if 'HM' in (s or '').upper() or 'haluro' in (s or '') else None))
  COLOR = {'LED': 'blanco', 'sodio': 'ambar', 'haluro': 'blanco_frio'}
  # Cerro Navia: tec = TEC(a['lampara'].replace('vapor_de_sodio','SODIO')); Ñuñoa/Renca: TEC(a['POTENCIA1']); Cerrillos: TEC(a['TIPO_Lámp'])
  obj = {'id': f"lamp:ap:{cut}:{a['FID']}", 'tipo': 'luminaria', 'ancla': (x, y), 'generado': False,
         'attrs': {'tecnologia': A(tec, 'catastro_ap_'+comuna, 'A'), 'color_luz': A(COLOR.get(tec), 'catastro_ap_'+comuna, 'B'),
                   'potencia_w': A(w, 'catastro_ap_'+comuna, 'A')}}
  ```
- **Confianza propuesta:**
  - Posición, tecnología y potencia en las 10 comunas con catastro: **A** (levantamiento municipal por objeto). Lo Prado: **B**, por ser un trabajo de curso de 2020.
  - Color de luz derivado de la tecnología: **B**.
  - Santiago, LED por barrio: **C**.
  - El resto: OSM **B** donde existe; **S** si se genera.
- **Cómo entra al código** (sin editar):
  1. Un script `scripts/sim/sector2050/prep_catastro_ap.py` que use `arcgis_descarga.py` con la lista de URLs de arriba y normalice a `catastro_ap.parquet` (columnas del ítem 1).
  2. En `corte.ts`: prioridad **catastro_ap > OSM > generado**. `luminaria_osm_20m` pasa a `luminaria_real_20m`. Si la vereda tiene catastro, no se generan `lamp:gen:*`.
  3. Arreglar en `data/extra` la lectura de `lamp_type` → `tecnologia` (OSM).
  4. En la inmersión (`entorno.ts`), usar los puntos del catastro cuando el radio de 380 m los tenga y el color según `tecnologia`.
  5. Para la medida LED (`led_calido_fco`): excluir del recambio las luminarias ya LED. **En Cerro Navia es casi todo el parque**, así que la medida casi no aplica allí; es un hallazgo para el pitch, que el caller tendrá que relevar a Sergio.
- **Riesgos y límites:**
  - Ninguna capa declara licencia ni términos: usar con cita y fecha, y pedir autorización si se publica el derivado.
  - Las capas pueden cambiar o desaparecer: hay que congelar una copia con fecha.
  - Los esquemas de campos difieren entre comunas: cada una necesita su mapeo.
  - Varias tienen campos vacíos (Peñalolén: 12.061 filas sin `TIP_LAMP`).
  - Hay puntos duplicados por luminaria doble (Cerrillos: 2A/2B en el mismo poste).
  - Cerro Navia se atribuye al municipio por la geografía, sin confirmación institucional.
  - Santiago centro y Providencia quedan sin dato por punto: allí la escena sigue siendo OSM (12 en el centro) más lo generado.

#### Solicitudes que vale la pena hacer (Ley de Transparencia; no las hice)

1. **Subtel:** planes anuales de retiro y ordenación aprobados por la Res. Ex. 930/2026, con el detalle "por calle, cuadra, numeración" y los KMZ o SHP por comuna (Res. Ex. 848/2025 art. 4), para Santiago, Providencia y Cerro Navia.
2. **SEC:** capa "Redes de distribución eléctrica" (oct-2024) entregada al Ministerio de Energía para el Mapa de Vulnerabilidad Energética, y la base de declaraciones TE2 de alumbrado público por comuna y tecnología (la que usó la Fundación Cielos de Chile).
3. **Municipalidad de Santiago:** la capa de puntos de su catastro de alumbrado (el visor interno pide token) y el estado del contrato de 23.500 LED.
4. **Municipalidad de Providencia:** catastro de alumbrado y plan de soterramiento.

#### Pruebas (archivos)

| Archivo | Qué hace | Cómo se corre |
|---|---|---|
| `anexos/datos/pruebas/H/luminarias_osm_estratos.py` | Cuenta las luminarias OSM que Estratos ya tiene, por comuna y en el radio | `uv run --with duckdb python3 -I luminarias_osm_estratos.py <ruta osm_luminarias_chile.parquet>` |
| `anexos/datos/pruebas/H/overpass_zonas.sh` | Conteos OSM vivos (luminarias, postes, líneas, nodos `power`) en el radio y por comuna | `bash overpass_zonas.sh <dir> [endpoint]` |
| `anexos/datos/pruebas/H/overture_infra.py` | Overture `base/infrastructure` en el bbox y en las zonas | `uv run --with duckdb python3 -I overture_infra.py 2026-11-18.0` |
| `anexos/datos/pruebas/H/arcgis_busqueda.sh` | Búsqueda simple en ArcGIS Online por término | `bash arcgis_busqueda.sh <dir>` |
| `anexos/datos/pruebas/H/arcgis_barrido.py` | Barrido paginado de ArcGIS Online; deja solo los ítems dentro del bbox | `python3 -I arcgis_barrido.py <dir>` |
| `anexos/datos/pruebas/H/arcgis_items.sh`, `arcgis_capas_de_items.py` | Metadatos y capas de ítems ArcGIS | `bash arcgis_items.sh <dir> <id…>` · `python3 -I arcgis_capas_de_items.py <id…>` |
| `anexos/datos/pruebas/H/arcgis_capas.py` | Conteo, campos, muestra, radio y estadística por campo de cada capa | `python3 -I arcgis_capas.py <dir> <url…>` |
| `anexos/datos/pruebas/H/arcgis_descarga.py` | Descarga una capa completa a GeoJSON | `python3 -I arcgis_descarga.py <url> <salida.geojson>` |
| `anexos/datos/pruebas/H/catastros_resumen.py` | Comuna de cada punto, conteo en el radio y reparto por campo | `uv run --with duckdb python3 -I catastros_resumen.py <comunas_ref.parquet> <geojson> <campo…>` |
| `anexos/datos/pruebas/H/santiago_led_2020_2021.py` | Barrios LED de Santiago y si la zona centro cae dentro | `python3 -I santiago_led_2020_2021.py` |

### 6.I Vida y uso de la calle: personas, autos y comercio en primer piso

**Commit de main revisado:** c4eb406

Investigación del 6-dic-2026, de 03:00 a 03:40 (hora de Chile). Los scripts están en `anexos/datos/pruebas/I/` y sus salidas en `anexos/datos/pruebas/I/*_salida.txt`. Las descargas (solo muestras) quedaron en `/tmp/claude-1000/s/856672935749/scratchpad/datos_descargas/I/` y se borraron al terminar. Los datos de Estratos se leyeron de la copia de solo lectura `estratos_run/estratos/data/`. Zonas de prueba (radio 230 m): Santiago centro (−70,6460, −33,4422), Providencia (−70,6105, −33,4255) y Cerro Navia (−70,7445, −33,4230).

#### Resumen

| Ítem | Mejor fuente | Prueba | Cobertura centro / Cerro Navia | Confianza propuesta | Acción para Jean |
|---|---|---|---|---|---|
| 1. Personas en la calle | Lo que Estratos ya tiene: subidas Bip! DTPM abr-2026 por paradero (`bip_subidas_paradas.parquet`), EOD 2012 (% caminata por zona) y Censo 2024. A eso se suman los places de Overture como atractores. **No existen conteos peatonales públicos ni población flotante abierta** | **OK.** Índice prototipo calculado sobre 236 tramos: separa bien las zonas, pero ordena mal los tramos dentro de una misma zona | Centro: 13 paraderos y 1 estación de metro, con 52.179 subidas por día laboral a 230 m. Cerro Navia: 2 paraderos con **578** subidas (90 veces menos) | **C**, usado solo como quintil por tramo | Agregar `CalleNeteo.peatones_rel` = quintil 1-5 con `conf: 'C'` y dibujar figuras proporcionales al quintil, siempre con la marca "modelado". **Nunca mostrar una cifra de personas** |
| 2. Autos en la calle | Clase de vía (Overture) y `buses_h` GTFS (doc 17 B §3). Para autopistas, TMD medido por la DGC (MOP). El "caudal implícito" **no es un dato del MMA**: sale de la tabla proxy S de Estratos | **OK.** El Q implícito para motorway duplica lo medido en Autopista Central. El PNCV 2025 RM solo trae caminos interurbanos y no tiene coordenadas | Centro: 37 de 53 tramos con límite de velocidad en Overture. Cerro Navia: 26 de 100. Ningún tramo urbano de las tres zonas tiene conteo | Densidad relativa por clase: **S/C**. Velocidad legal: **A** (ley). Autopistas: **A** por autopista, no por tramo | Dibujar los autos como densidad relativa por clase, con la marca "modelado". El "después" se muestra con la velocidad (50 → 30). Pedir los conteos a la UOCT solo si se elige una comuna piloto |
| 3. Comercio en primer piso (toldos y marquesinas) | Overture places ∪ OSM `shop`/`amenity` cruzados con las huellas. En Providencia, el destino SII por predio publicado por la municipalidad sirve de verificación | **OK** en centro y Providencia. En Cerro Navia las fuentes abiertas **casi no tienen datos**. Patentes: Santiago y Cerro Navia publican **decretos sueltos en PDF** y no un listado. La Reina sí publica el listado y el **83 %** de sus direcciones calza exacto con Overture addresses. Al comparar con las empresas del SII por comuna, Overture ve 0,21 places por empresa en Santiago y **0,07 en Cerro Navia** | Centro: 66 edificios con comercio según Overture y 52 según OSM, con Jaccard 0,49. Cerro Navia: 0 edificios según Overture y 2 según OSM, de 444 | **C** en centro y Providencia. **Sin dato** en Cerro Navia, lo que no es lo mismo que "sin comercio" | `EdificioNeteo.comercio_pb` = {n Overture, n OSM, conf}. Poner toldo o marquesina donde coinciden las dos fuentes (C+) o donde hay al menos una (C). En comunas como Cerro Navia, decir "sin dato abierto" en vez de dejar la calle vacía |

---

##### 1. Personas en la calle

- **Qué se dibujaría y con qué campo:** figuras de peatones a lo largo de la vereda de cada tramo, con una densidad proporcional a un índice relativo. Propongo el campo nuevo `CalleNeteo.peatones_rel = { quintil: 1..5, componentes: {tp, poi, res, eod}, conf: 'C' }`. Hoy `escena_viva.ts` solo usa el Censo por manzana (residentes), según la línea 499.
- **Estado hoy:** M (débil), según el doc 19 §2.

###### 1a. Lo que Estratos ya tiene (`estratos/data/movilidad/`)

| Archivo | Fuente / fecha | Columnas útiles | Qué dice de peatones |
|---|---|---|---|
| `bip_subidas_paradas.parquet` (12.073 filas) | DTPM, "Subidas por paradero/estación", abril de 2026 (laboral del 13 al 17, sábado 11 y domingo 12): https://www.dtpm.cl/descargas/modelos_y_matrices/Subidas_Paradero_Estacion_2026.04_v3.xlsx | `modo, simt, sub_laboral, sub_punta_am, sub_punta_pm, sub_sabado, sub_domingo, perfil_laboral_48, geom` | Cada subida supone una caminata hasta el paradero y cada bajada una desde él. Es la mejor señal **medida** de gente a pie cerca de un punto. No cuenta a quien camina sin usar transporte público |
| `bip_subidas_media_hora.parquet` (761.557 filas) | La misma | `tipo_dia, modo, simt, media_hora, subidas` | Perfil horario medido para animar la escena según la hora (día laboral, sábado y domingo) |
| `metro_carga.parquet` (126) | Bip! × GTFS (abril y noviembre de 2026) | `sub_laboral, sub_punta_am, subidas_por_tren_punta_am, percentil_carga` | Subidas por estación de metro |
| `eod2012_zonas.parquet` (866) | SECTRA, EOD 2012 | `viajes_generados, viajes_atraidos, pct_caminata` (en %), `atraidos_por_km2` | Viajes a pie por zona y día (2012) |
| `movilidad_zona.parquet` (866) | Síntesis de lo anterior | `subidas_bus_dia, subidas_metro_tren_dia, buses_h_punta_am, atropellos, indice_oferta_tp` | Agregado por zona EOD. Ojo: en la zona 22, la de la prueba del centro, `subidas_metro_tren_dia = 0` aunque Santa Lucía está a 102 m, porque la estación cae en la zona vecina. **Hay que usar distancia, no zona** |
| `social/censo/censo2024_zonas_rm.parquet` (2.309) | INE, Censo 2024 por zona censal | `n_per, area_km2`, `n_transporte_camina/publico/auto` (modo de traslado al trabajo de los ocupados) | Residentes. **No mide a quienes están en la calle.** Sí actualiza la EOD 2012 en un punto: la proporción de residentes que caminan al trabajo. En la zona de la prueba del centro son 226 de 1.275 ocupados (18 %), en Providencia 192 de 1.130 (17 %) y en Cerro Navia 173 de 2.220 (8 %) |

**Prueba (`anexos/datos/pruebas/I/i1_estratos_zonas.py`, 03:06):**

| Zona | Bip! a 230 m (puntos, subidas por día laboral) | Bip! a 500 m | Metro más cercano | Zona EOD: % caminata y viajes a pie/km²/día |
|---|---|---|---|---|
| Santiago centro | Bus: 13 puntos, 18.622 subidas. Metro: 1 punto, 33.557 subidas | Bus: 30 puntos, 33.606. Metro: 2, 84.089 | Santa Lucía a 102 m (33.557 subidas/día; 41,8 subidas por tren en punta, percentil 42) | Zona 22: 37,6 %, **94.505** (percentil 99 de las 866 zonas) |
| Providencia | Bus: 5 puntos, 4.859 subidas | Bus: 21 puntos, 21.180. Metro: 1, 43.354 | Pedro de Valdivia a 310 m | Zona 497: 19,5 %, 26.628 (percentil ~92) |
| Cerro Navia | Bus: 2 puntos, **578** subidas | Bus: 14 puntos, 5.696. Sin metro | Ninguno a menos de 800 m | Zona 72: 31,9 %, 11.668 (percentil ~70) |

Percentiles de viajes a pie/km²/día en las 866 zonas EOD: p10 58, p25 2.013, p50 7.106, p75 13.981, p90 21.931, p99 55.743.

###### 1b. Fuentes nuevas buscadas

| Opción | URL | Quién | Licencia | Cobertura | Formato | Fecha | Acceso / resultado |
|---|---|---|---|---|---|---|---|
| Conteos peatonales municipales o SECTRA/MINVU | datos.gob.cl CKAN `q=peatones` → 1 resultado (semáforos de Valdivia, 2015). `q=conteo%20peatonal` → 0 (03:20) | — | — | — | — | — | **No hay**. Hay cifras sueltas en prensa, por ejemplo más de 70 mil personas al día en el eje Ahumada-Puente (https://www.emol.com/noticias/Economia/2019/03/15/941185/Estudio-ubica-al-eje-comercial-AhumadaPuente-como-el-mas-caro-de-Latinoamerica.html), sin método publicado |
| "Reporte Alameda Caminable" (conteo de 12 h de peatones y ciclistas) | https://www.santiagoresiliente.cl/wp-content/uploads/2017/05/Reporte_Alameda_Caminable.pdf | Santiago Resiliente | — | Alameda | PDF | 2017 | **[no verificado]**: el certificado TLS no corresponde al dominio, por http da 404 y la copia en Wayback también da 404 (03:15) |
| EOD nueva de Santiago | https://www.sectra.gob.cl/info-territorial/region-metropolitana-de-santiago/ (según `CATALOGO.md`, solo ofrece la de 2012) | SECTRA | — | — | — | — | **No publicada.** La "Encuesta de Movilidad de Santiago 2024" (MTT con CEDEUS) tiene 2.217 encuestados y no incluye menores de 18 años (https://www.emol.com/noticias/Nacional/2024/08/22/1140510/uso-medios-de-transporte-santiago.html). No sirve por zona |
| Viajes Bip! por tarjeta (OD real) | https://www.dtpm.cl/descargas/modelos_y_matrices/Viajes_2026-04.zip (1,66 GB) | DTPM | Datos públicos DTPM | Transporte público | ZIP | Abril de 2026 | Ya está anotado en `CATALOGO.md` como pendiente por la velocidad del servidor. Daría **bajadas** por paradero, que hoy faltan: solo hay subidas |
| Población flotante por telefonía | Entel Ocean con el MTT Lab y la ISCI: https://informacioncorporativa.entel.cl/press-releases/ministry-of-transport-and-telecommunications-and-entel-ocean-analyzed-experience-of-the-data-laboratory-on-mobility-patterns-in-pandemics ; reportes ISCI 2020-2021 por zona censal: https://isci.cl/wp-content/uploads/2020/07/Reporte-ISCI-Territorial-N%C2%B03-RM-junio.pdf | Entel Ocean (privado) | Comercial | Zona censal o comuna | Agregado | 2020-2021 publicado | **Pago o convenio.** Lo publicado es de la pandemia, agregado por zona censal o comuna, y no tiene escala de tramo. Camino: cotizar con Entel Ocean "población flotante" por zona censal; los datos llegan anonimizados y agregados, según la ISCI |
| Overture places como atractores | `s3://overturemaps-us-west-2/release/2026-11-18.0/theme=places/type=place/*` | Overture (Meta, Foursquare, Microsoft, etc.) | CDLA-Permissive 2.0 / ODbL según la fuente | Mundial | GeoParquet | 18-11-2026 | **OK**: 968 places a 230 m en el centro (537 con confidence ≥ 0,5), 827 en Providencia (383) y **12** en Cerro Navia (7) |
| Atropellos CONASET (validación) | Ya en `siniestros.parquet` | CONASET | Abierta | Nacional | Parquet | 2020-2025 | Sirve como **validación independiente** de la exposición peatonal (no como fuente del índice) |

###### 1c. Índice "peatones relativos" por tramo (propuesta reproducible)

```
tp  = Σ sub_laboral(paradero o estación a ≤ 400 m) · exp(−d/150 m)      DTPM abril de 2026 (medido)
poi = n.º de places Overture con confidence ≥ 0,5 a ≤ 50 m del punto medio Overture 2026-11-18.0
res = residentes/km² de la zona censal (n_per / area_km2)                Censo 2024
eod = (gen + atr) · pct_caminata / 2 / km² de la zona EOD                EOD 2012
I   = 0,40·r(tp) + 0,30·r(poi) + 0,15·r(res) + 0,15·r(eod)
r   = rango percentil sobre TODOS los tramos del Gran Santiago (en la prueba: sobre los tramos de las 3 zonas)
peatones_rel.quintil = quintil de I
```
Los pesos son un supuesto (S). El índice no estima personas por hora. El perfil horario de `bip_subidas_media_hora` se puede usar para animar la escena según la hora, escalando por la curva del paradero más cercano.

**Prueba (`anexos/datos/pruebas/I/i1b_peatones_relativos.py`, 03:20):** 236 tramos Overture `road` a 230 m (121 en el centro, 54 en Providencia, 61 en Cerro Navia).

| Zona | Mediana tp | Mediana poi | Mediana res (hab/km²) | Mediana eod | Mediana I | Quintiles 1/2/3/4/5 |
|---|---|---|---|---|---|---|
| Santiago centro | 19.921 | 13 | 9.515 | 94.659 | 0,63 | 0 / 10 / 34 / 37 / 40 |
| Providencia | 11.197 | 15,5 | 11.769 | 26.621 | 0,50 | 0 / 24 / 13 / 10 / 7 |
| Cerro Navia | 442 | 0 | **12.609** | 11.668 | 0,23 | 48 / 13 / 0 / 0 / 0 |

- Cerro Navia tiene **más residentes por km²** que el centro, pero 45 veces menos subidas cercanas. Por eso el Censo solo no basta: reproduce el sesgo que señala el doc 19.
- Los tramos con el índice más alto son la Alameda (I 0,86, 12 atropellos), Enrique Mac Iver, la calle peatonal San Isidro y Santa Rosa (centro).
- **Doble chequeo con atropellos 2020-2025** (≤ 15 m, tramos vehiculares de 20 m o más): Spearman ρ = **0,53** (p = 2e-10, n = 127) con las tres zonas juntas. **Dentro de cada zona la correlación es débil**: centro ρ = 0,18 (n.s., n = 39), Providencia 0,33 (p = 0,08) y Cerro Navia 0,30 (p = 0,02). El índice distingue bien un barrio de otro, pero ordena mal los tramos dentro de un mismo barrio.
- **Cómo se lee:**
  ```python
  df = pd.read_csv("peatones_relativos_3zonas.csv")   # zona,id,class,nombre,largo_m,tp,poi,res,eod,atrop,I,quintil
  calle.peatones_rel = {"quintil": int(df.loc[df.id == seg_id, "quintil"]), "conf": "C"}
  ```
- **Confianza propuesta:** **C** (proxy compuesto de datos medidos: Bip! A, EOD B pero de 2012, Censo A para residentes, Overture C). Solo se debe usar como quintil.
- **Cómo entra al código:** un paso en la tubería de escena (Python, junto a `generar.py`/`escena.py`) que calcula `peatones_rel` por `seg:<id>` para todo el Gran Santiago (percentiles globales) y lo escribe en el JSON de calles. En `escena_viva.ts`, la cantidad de figuras por 100 m de vereda sería `[1, 2, 4, 8, 16][quintil-1]`, que es una escala visual (S), con la etiqueta "peatones: modelado (Bip! + atractores), no conteo".
- **Riesgos y límites:** no hay ningún conteo peatonal público para calibrar. En el centro, las subidas pesan más en los tramos cercanos al metro aunque la calle sea hostil. Faltan las bajadas y la caminata que no va al transporte público. La EOD es de 2012. Overture casi no tiene datos en Cerro Navia, así que `poi` empuja hacia abajo a las comunas pobres. **Este sesgo es del dato, no del barrio**, y conviene que el visor lo diga.

##### 2. Autos en la calle

- **Qué se dibujaría y con qué campo:** autos en la calzada con una densidad relativa por clase, a partir de `CalleNeteo.clase` y `buses_h`. Propongo `CalleNeteo.autos_rel = { factor: Q_clase/Q_residential, conf: 'S' }` y `CalleNeteo.vel_max_kmh = { v, fuente: 'ley' | 'overture' | 'plan' }`.
- **Estado hoy:** — como cifra y M como densidad por clase (doc 19 §2).

###### 2a. Verificación del "caudal implícito por clase" (doc 17, B §2 y §4)

- **Lo que dice B:** B §2, diagnóstico punto 4: "Tabla por clase: es coherente con CRTN, según el cual Leq a unos 10 m ≈ 37,2 + 10·log10(Q veh/h) a 50 km/h. Primary 72 dB implica unos 3.000 veh/h, secondary 69 unos 1.500 y residential 59 unos 150". B §4: "Propongo seguir con el proxy por clase y exponer el Q implícito (`Q_clase = 10^((L_clase − 37,2)/10)`) como dato S editable".
- **Verificación:** **el Q implícito no viene del mapa de ruido MMA.** Se calcula invirtiendo la tabla `ruido.proxy_ld10m_por_clase_db` de `precios.json`, que el propio archivo describe así: "PROXY, no CNOSSOS: Ld a 10 m del eje por clase de vía (**supuesto calibrado a ojo con rangos típicos de mapas estratégicos europeos**); reemplazar por Mapa MMA 2023 donde exista", con `conf: "S"`. La minuta del MMA (https://ruido.mma.gob.cl/wp-content/uploads/2024/04/Minuta_Mapa_de_Ruido_Gran_Santiago_DRLO_MMA_2024.pdf, leída a las 03:17) dice que el tránsito se caracterizó "mediante cámaras de vigilancia (39), conteos vehiculares (66) de la [UOCT] … datos de pórticos de peaje (50) … e información del sistema … RED", y que se usó la clasificación expresa, troncal, colectora, servicio y local más autopistas. **No publica ningún caudal por clase.** Ese insumo existe dentro del estudio del MMA, pero no es público (el informe tiene el uuid `ac1616ad…`, que da 404, según B §1).
- **Prueba (`anexos/datos/pruebas/I/i2a_autos_por_clase.py`, 03:20):**

  | Clase | Ld10m proxy (S) | Q implícito (veh/h) | Relativo a residential |
  |---|---|---|---|
  | motorway | 78 | 12.023 | 79 |
  | trunk | 75 | 6.026 | 40 |
  | primary | 72 | 3.020 | 20 |
  | secondary | 69 | 1.514 | 10 |
  | tertiary | 66 | 759 | 5 |
  | unclassified | 62 | 302 | 2 |
  | residential | 59 | 151 | 1 |
  | service | 55 | 60 | 0,4 |
  | living_street | 54 | 48 | 0,3 |

  **Contraste con un dato medido (doble chequeo):** Autopista Central registró 50.344.536 transacciones en noviembre de 2024 en 32 puntos de cobro (DGC, https://concesiones.mop.gob.cl/uploads/sites/4/2025/01/Diptico_SNS_2024_11.pdf), es decir, unas **52.442 por punto y por día**. El informe trimestral 2T-2024 da 1.522.199 transacciones diarias, que equivalen a 47.569 por punto (https://concesiones.mop.gob.cl/uploads/sites/4/2024/12/INFORME_2T_2024.pdf). Suponiendo que el 90 % del tránsito ocurre entre las 07 y las 23 h (S), resultan unos 2.950 veh/h por punto. Si cada punto cubre un sentido, son unos 5.900 veh/h en ambos sentidos. **El Q implícito de motorway (12.023) es el doble del medido (+3,1 dB).** Si cada punto cubre los dos sentidos, la diferencia sube a 4 veces (+6 dB) **[no verificado: el díptico no dice si un "punto de cobro" es por sentido]**. Esto coincide con el sesgo de +3,6 a +7,8 dB que B §2 midió contra la red MMA.
- **Conclusión:** el Q por clase **sirve para ordenar las clases** (más autos en una primary que en una residential), pero las magnitudes son S y en autopista están sobrestimadas unas 2 veces. Se puede usar como **densidad relativa visual por clase**, nunca como "N autos/h" en un tramo.

###### 2b. Fuentes buscadas

| Opción | URL exacta | Quién | Licencia | Cobertura (GS / centro / Cerro Navia) | Formato | Fecha | Acceso / resultado |
|---|---|---|---|---|---|---|---|
| Plan Nacional de Censo Vial (PNCV) 2025, RM | https://vialidad.mop.gob.cl/uploads/sites/9/2026/01/PNCV2025-MetropolitanaRM-1.xls (página: https://vialidad.mop.gob.cl/plan-nacional-de-censo-vial/; históricos 2014-2023 en ZIP en la misma página) | MOP, Dirección de Vialidad | Sin licencia explícita | **Solo caminos interurbanos con rol G** de la RM: 218 estaciones con tres muestras (V/I/P). Los nombres más cercanos son de borde: "BIF. RENCA", "TIL TIL - LAMPA", "CERRILLOS-LONQUÉN". **0 en el centro, 0 en Providencia y 0 en Cerro Navia** | XLS (Crystal Reports) | Archivo de feb-2026 con datos de 2025 | **OK** (`i2b_pncv_rm.py`: 654 filas). Columnas: estación, camino, rol, muestra, autos, camionetas, camiones, buses, motos, bicicletas, total y tránsito anterior. **No trae coordenadas.** No sirve para calles urbanas |
| TMD por autopista urbana | Informe trimestral DGC 2T-2024 (URL arriba): Autopista Central 1.522.199 pasadas/día, Costanera Norte 979.971, AVS 819.973, AVN 784.895, Ruta 5 urbana 257.110, AVO 114.257, Túnel San Cristóbal 56.645 y Aeropuerto 34.029. Dípticos mensuales por concesión, por ejemplo https://concesiones.mop.gob.cl/uploads/sites/4/2026/03/Diptico_VS_2026_01.pdf | MOP-DGC (Reportes SICE 28/29) | Sin licencia explícita | Las 7 autopistas urbanas, por autopista. **Por pórtico solo en un gráfico** ("Gráfico 3: Distribución de Transacciones Vehiculares por Pórtico de Cobro", que es una imagen) | PDF | Mensual y trimestral | **OK** por autopista. Por pórtico: **[no verificado]**. El informe menciona un "Anexo del Informe Trimestral" en Excel que no encontré |
| Encuesta INE de plazas de peaje y pórticos | datos.gob.cl, "Encuesta mensual de plazas de peaje y pórticos de autopistas" (búsqueda CKAN `q=autopista`, 03:22) | INE | — | Regional | — | Ficha de 2021 | Ficha **sin recursos descargables**. Agregado regional |
| Conteos UOCT | https://www.chileatiende.gob.cl/fichas/23628/1/pdf | UOCT / MTT | Pago | Por intersección | — | — | Ya documentado en B §4: 7,36 UF por intersección |
| Estudios SECTRA/MOP con conteos | Por ejemplo https://planeamiento.mop.gob.cl/Carpeta/sites/3/2023/06/Cap_07_Mediciones.pdf | MOP Planeamiento / SECTRA | — | Puntos de estudios específicos | PDF | Varios años, en general antiguos | Conteos puntuales en PDF, **sin una capa** reutilizable. En datos.gob.cl, `q=conteo%20vehicular` y `q=censo%20transito` dan 0 (03:22) |
| Waze for Cities | https://www.waze.com/es-419/wazeforcities ("free data-sharing partnership between waze and municipal governments or transit agencies"; entrega "anonymized driver speed and traffic flow data") | Waze (Google) | Acuerdo de partner. La página no dice si los datos se pueden republicar **[no verificado]** | Gran Santiago (velocidad y congestión, no conteos) | Feed / BigQuery | Continua | **Convenio.** Camino: la municipalidad o la UOCT se registra en https://www.waze.com/partnerhub. Un equipo de hackatón no puede pedirlo por sí mismo. No encontré qué comunas de Santiago son partners [no verificado] |
| Velocidad legal | Ley de Tránsito art. 145 (50 km/h urbano), ya citada en B §6 | BCN | Pública | Todo | — | — | **A** como regla por defecto |
| `speed_limits` de Overture | `theme=transportation/type=segment`, columna `speed_limits` | Overture (OSM `maxspeed`) | ODbL | Centro: 37/53 tramos vehiculares (valor 50). Providencia: 15/49 (30 y 80). Cerro Navia: 26/100 (20 y 50) | GeoParquet | 18-11-2026 | **OK** (`i2a_autos_por_clase.py`) |

- **Qué se puede mostrar honestamente:**
  - **Sí:** (1) la densidad **relativa** por clase (primary más cargada que residential), con la marca "modelado: clase de vía", y con los buses del GTFS (B, B §3) dibujados por separado, porque esos sí son dato. (2) La **velocidad**: el límite legal de 50 km/h (A), los límites mapeados en Overture u OSM donde existan (C) y la velocidad del plan, por ejemplo una zona 30 (dato del plan). El "después" de una zona 30 se muestra como menos velocidad, no como menos autos. (3) En autopistas, "≈ 1,5 millones de pasadas al día en Autopista Central" como dato **por autopista** (A).
  - **No:** "N autos/h" en una calle urbana, porque no hay ningún conteo público por tramo. Tampoco "el plan saca X autos", porque no hay un modelo de demanda.
- **Cómo se lee:** `autos_rel = 10**((tabla[clase] - tabla['residential'])/10)`. Es la misma tabla de `precios.json`, así que no hace falta un dato nuevo.
- **Confianza propuesta:** densidad por clase **S** (orden C). Velocidad legal **A**. `speed_limits` **C**. TMD por autopista **A**.
- **Cómo entra al código:** en `escena_viva.ts`, la cantidad de autos visibles por tramo sería `round(k · autos_rel · largo/100)` con un `k` visual fijo (S) y un tope por carril. El texto de la leyenda diría "autos: densidad relativa por clase de vía (supuesto), no conteo".
- **Riesgos y límites:** la clase de Overture u OSM no siempre refleja el uso (doc 17 B §2: San Miguel y San Bernardo). Una calle `secondary` sin buses en Cerro Navia puede tener muchos menos autos que una del centro. Ver si `pct_auto` de la EOD 2012 por zona puede escalar la densidad: hoy es [no verificado] como predictor por tramo.

##### 3. Comercio en primer piso, para toldos y marquesinas

- **Qué se dibujaría y con qué campo:** un toldo o marquesina sobre la fachada a la calle de los edificios con comercio a nivel de calle. Propongo `EdificioNeteo.comercio_pb = { n_overture, n_osm, conf }`, que complementa `uso`/`clase` (`motor/tipos.ts:33`). Hoy se usa el `class` de Overture: en el centro, 614 de 739 huellas vienen con `class` vacío y solo 12 son `commercial`.
- **Estado hoy:** M, solo donde `class` existe.
- **Opciones de fuente:**

| Opción | URL exacta | Quién | Licencia | Cobertura (GS / centro / Cerro Navia) | Formato | Fecha | Acceso |
|---|---|---|---|---|---|---|---|
| Overture places | `s3://overturemaps-us-west-2/release/2026-11-18.0/theme=places/type=place/*` (campos `basic_category`, `taxonomy.hierarchy`, `confidence`, `addresses`) | Overture (Meta 89 %, Foursquare 8 % y Microsoft en el centro) | CDLA-Permissive 2.0 / según la fuente | Centro 3.351 / Cerro Navia **78** en un cuadro de ±400 m | GeoParquet | 18-11-2026 | Libre |
| OSM `shop=*`, `amenity=*` | Overpass (`overpass-api.de` no respondía a las 03:07: "Failed to connect"; usé `https://maps.mail.ru/osm/tools/overpass/api/interpreter`, base del 06-12-2026 06:07Z) | OSM | ODbL | Centro 163 elementos / Cerro Navia **8** a 230 m | JSON | 06-12-2026 | Libre |
| Destino SII por predio (solo Providencia) | https://services5.arcgis.com/HBydSh3UXvRchl5X/arcgis/rest/services/Predios_vista/FeatureServer/0 (documentado en A §2) | Municipalidad de Providencia (rol SII) | Sin licencia explícita | Solo Providencia | Feature Service | Modificado el 07-09-2026 | Libre |
| Patentes de Santiago (MU308) | https://www.portaltransparencia.cl/PortalPdT/pdtta/-/ta/MU308/AR/AREST/58656122?estadoItem=Publicado | Municipalidad de Santiago | — | Comuna | **Decretos sueltos en PDF**, uno por fila (por ejemplo `http://transparencia.munistgo.cl/web2/file/tei/INFORMATICA%202014/DECRETOS%202DA/2019/05_2019/5597.pdf`), solo de 2016 a 2019. Desde 2020 están "consolidado[s] en el acápite Decretos Sección 2da Municipal" | 2016-2019 | **No hay un listado** con dirección |
| Patentes de Cerro Navia (MU035) | https://www.portaltransparencia.cl/PortalPdT/pdtta/-/ta/MU035/AR/AREST/58549716?estadoItem=Publicado → 2026 → octubre: https://www.portaltransparencia.cl/PortalPdT/pdtta/-/ta/MU035/AR/AREST/62768004?estadoItem=Publicado | Municipalidad de Cerro Navia | — | Comuna | Tabla de decretos alcaldicios con un enlace a **Google Drive por decreto**. El PDF de prueba (decreto 4544) es una **imagen escaneada** sin texto (`pdftotext` → 1 byte) | 2018-2026 | **No hay un listado.** En octubre de 2026: 14 "Apruébase Patente Comercial", 22 "Elimínese del Rol de patente C.I.P.A.", 2 clausuras |
| Patentes de La Reina (control) | https://datos.gob.cl/dataset/b749ec08-39be-483f-904c-9493100d3b5c/resource/c2d015de-90d2-4779-8780-9a0f775703b9/download/patentes-comerciales-segundo-sem-2026.xlsx | Municipalidad de La Reina | datos.gob.cl | Solo La Reina | XLSX: `CALLE, NRO, ACLAR, NOMBRE GIRO, T PAT` (además de RUT y nombre: datos personales) | 2.º semestre de 2026 | Libre. En datos.gob.cl, de las comunas del Gran Santiago solo aparecen **La Reina** (2024 y 2026), PAC (2016) y La Florida (2015, solo S.A.) |
| SII, estadística de empresas por comuna y rubro (control comunal) | https://www.sii.cl/sobre_el_sii/empresas/PUB_COMU_RUBR.xlsb | SII | Pública | Todas las comunas, por **domicilio** de la empresa | XLSB (17 MB) | 2005-2025 | Libre, sin clave |
| SII, detalle catastral por rol | Ver A §2 | SII | — | — | — | — | **Necesita RUT y Clave Tributaria** (A §2). No existe un catastro público sin clave |

- **Prueba realizada:**
  - `i3a_overture_bajar.py` (03:07): places y buildings en ±400 m alrededor de cada zona. Centro: 3.351 places y 739 buildings. Providencia: 3.056 y 604. Cerro Navia: **78** y 1.810.
  - `i3c_overpass_comercio.sh` (03:07-03:09): `shop`, `amenity`, `office`, `craft` y `building=retail|commercial` a 230 m. El espejo `overpass.private.coffee` devolvió una base de julio de 2026 para el centro y error en las otras dos zonas, así que **se descartó**.
  - `i3b_comercio_edificios.py` (03:10). Comercio de calle Overture = taxonomía `shopping` o `food_and_drink`, o bien banco, peluquería o farmacia, con confidence ≥ 0,5. Comercio OSM = `shop` o `amenity` ∈ {restaurant, cafe, fast_food, bar, pub, ice_cream, bank, pharmacy, …}. Un edificio "tiene comercio" si un punto cae dentro de su huella o a 3 m o menos de ella.

  | Zona (230 m) | Huellas | Places (conf ≥ 0,5) | Comercio Overture | Edificios con comercio: Overture / OSM / ambos / Jaccard | POI OSM con su par Overture (≤ 30 m y nombre) |
  |---|---|---|---|---|---|
  | Santiago centro | 157 | 968 (537) | 251 (24 con "of./piso" y 21 con "local" en la dirección) | **66 / 52 / 39 / 0,49** | 44 de 95 (46 %) |
  | Providencia | 148 | 827 (383) | 108 (16 con "of./piso") | 34 / 31 / 23 / 0,55 | 24 de 66 (36 %) |
  | Cerro Navia | 444 | **12 (7)** | **1** ("La Pica De Galvarino", Galvarino 1794) | **0 / 2 / 0** | 0 de 2 |

  Muestra del centro: Overture "Classic Café" (coffee_shop, 0,98, Calle San Isidro 43) y "Maicao" (personal_care_and_beauty_store, 0,77). OSM: Starbucks (cafe), SalcoBrand (pharmacy) y Farmacias del Dr. Simi.
  - **Doble chequeo en el centro:** de los edificios marcados por alguna de las dos fuentes, el 49 % lo marcan ambas. Entre los 27 marcados solo por Overture hay oficinas en altura que el filtro por dirección ("Of. 310", "Piso") no alcanza a sacar.
  - **Doble chequeo en Providencia con el SII (`i3e_providencia_predios_sii.py`, 03:15):** a 230 m hay 118 predios, de los cuales 13 tienen destino C (comercio), 39 O, 35 H, 12 E y 9 G. Hay 17 huellas sobre predios C. Overture marca 34 edificios: 9 están sobre predio C (precisión 26 %) y recupera 9 de los 17 (sensibilidad 53 %). OSM marca 31: 10 sobre C (32 %, 59 %). La unión marca 42 (24 %, 59 %). De los marcados fuera de un predio C, 14 caen en predios O, 7 en H y 5 en G. El destino SII es el **principal** del predio, así que el local de primer piso de una torre de oficinas o de vivienda aparece como O u H. La "baja precisión" se debe en buena parte a eso y no necesariamente a un error.
  - **Patentes (03:12-03:14):** Santiago y Cerro Navia publican **decretos individuales** (PDF, y escaneados en Cerro Navia), no un rol con direcciones. Para medir cuántas cuadran por dirección usé el listado de La Reina (`i3d_patentes_lareina_geocod.py`, 03:13). Tiene 6.402 patentes (5.061 comerciales, 1.050 profesionales, 193 de alcoholes y 98 industriales). Las comerciales y de alcoholes suman 5.254 en **2.869 direcciones únicas**. Contra **Overture addresses** (58.054 direcciones en el bbox, fuente `cl/countrywide`): **2.369 calzan exacto en calle y número (83 %)**, 190 en la misma calle con el número a 20 o menos (7 %) y 310 no calzan. Ojo: muchos giros son "OF. ADM. SOCIEDAD DE INVERSIÓN" u "OFP. SERVICIOS MÉDICOS", que son domicilios tributarios y no locales a la calle. Hay que **filtrar por giro** (restaurant, almacén, botillería, farmacia, etc.).
  - **Control comunal SII contra Overture (`i3f_cobertura_comunal_sii_overture.py`, 03:24-03:30):** se compararon los places de Overture dentro del polígono comunal (`estratos/data/social/comunas.parquet`) con las empresas del SII de los rubros G (comercio) e I (alojamiento y comidas), año comercial 2025, contadas por comuna del domicilio.

    | Comuna | Places Overture (total / conf ≥ 0,5) | Overture comercio, comida y alojamiento (conf ≥ 0,5) | Empresas SII G+I 2025 | Razón Overture/SII |
    |---|---|---|---|---|
    | Santiago | 26.849 / 14.931 | 6.430 | 30.784 | 0,21 |
    | Providencia | 18.413 / 9.838 | 3.793 | 23.150 | 0,16 |
    | Las Condes | 15.089 / 8.289 | 3.018 | 17.582 | 0,17 |
    | La Reina | 2.404 / 1.651 | 633 | 2.230 | 0,28 |
    | Puente Alto | 6.005 / 3.979 | 1.441 | 12.921 | 0,11 |
    | **Cerro Navia** | 912 / 599 | 199 | 2.802 | **0,07** |
    | La Pintana | 1.307 / 776 | 233 | 3.192 | **0,07** |

    Las comunas de menores ingresos tienen, en proporción, **unas 3 veces menos** cobertura en Overture que el centro. Hay que tomarlo con cuidado: el SII cuenta empresas por domicilio y no locales, y en Santiago y Providencia muchas son casas matrices. Aun así, el orden coincide con la prueba por zona. Esta razón sirve como **factor de corrección comunal** o, al menos, como aviso en el visor: "en esta comuna los datos abiertos ven ~7 % del comercio registrado". Estratos ya tiene `n_comercio_ov` por comuna en `comunas.parquet`, que se puede dividir por la cifra del SII.
- **Cómo se lee:**
  ```python
  # por edificio (huella Overture, EPSG:32719)
  com = places[(places.confidence >= .5) & places.jerarquia.str.split('>').str[0].isin(['shopping','food_and_drink'])]
  n_ov  = sum(huella.buffer(3).contains(p) for p in com.geometry)
  n_osm = sum(huella.buffer(3).contains(p) for p in osm_shop_amenity.geometry)
  edificio.comercio_pb = {"n_overture": n_ov, "n_osm": n_osm, "conf": "C+" if n_ov and n_osm else ("C" if n_ov or n_osm else None)}
  ```
- **Confianza propuesta:** **C+** cuando las dos fuentes coinciden y **C** cuando hay una sola. En Providencia, **B** donde además el predio SII es C. En Cerro Navia y comunas parecidas, **sin dato**: no hay que dibujar "sin toldos" como si fuera un hecho.
- **Cómo entra al código:** en la tubería de escena, unir los places de Overture (release fijo) y OSM `shop`/`amenity` a las huellas con un búfer de 3 m. El toldo se pone en la fachada que da a la calle (`FachadaNeteo` hacia el `CalleNeteo` más cercano) del edificio con `comercio_pb.conf ∈ {C+, C}`. Para comunas con listado de patentes (hoy solo La Reina en datos.gob.cl): geocodificar con Overture addresses (83 % exacto), filtrar por giro y subir a B.
- **Riesgos y límites:** (1) **Sesgo territorial fuerte**: en Cerro Navia Overture tiene 12 places a 230 m contra 968 en el centro, y OSM tiene 8 elementos. Los almacenes de barrio dentro de una casa no aparecen. Las 14 patentes nuevas aprobadas en octubre de 2026 muestran que el comercio existe. (2) Overture mezcla oficinas en altura (dentistas, abogados) con locales a la calle; el filtro por taxonomía y dirección ayuda pero no basta. (3) Los places de Meta tienen confidence baja (media 0,51 en el centro). (4) Las patentes traen RUT y nombre: no hay que guardarlos (los scripts no los imprimen). (5) Pedir por Ley 20.285 a las municipalidades de Santiago y Cerro Navia "el rol de patentes comerciales y de alcoholes vigentes con dirección comercial y giro, sin RUT ni nombre, en formato Excel". El plazo legal es de 20 días hábiles.

#### Archivos de prueba
- `anexos/datos/pruebas/I/i1_estratos_zonas.py` (+ `i1_salida.txt`): lo que Estratos ya tiene en las tres zonas.
- `anexos/datos/pruebas/I/i1b_peatones_relativos.py` (+ `i1b_salida.txt`): índice de peatones relativos por tramo y su validación con atropellos.
- `anexos/datos/pruebas/I/i2a_autos_por_clase.py` (+ `i2a_salida.txt`): Q implícito, contraste con Autopista Central y `speed_limits` de Overture.
- `anexos/datos/pruebas/I/i2b_pncv_rm.py` (+ `i2b_salida.txt`): PNCV 2025 RM.
- `anexos/datos/pruebas/I/i3a_overture_bajar.py`: places y buildings de Overture por zona.
- `anexos/datos/pruebas/I/i3b_comercio_edificios.py` (+ `i3b_salida.txt`): comercio por edificio, Overture contra OSM.
- `anexos/datos/pruebas/I/i3c_overpass_comercio.sh`: OSM `shop`/`amenity`/`office`/`craft` (acepta un espejo como segundo argumento).
- `anexos/datos/pruebas/I/i3d_patentes_lareina_geocod.py` (+ `i3d_salida.txt`): geocodificación de las patentes de La Reina con Overture addresses.
- `anexos/datos/pruebas/I/i3e_providencia_predios_sii.py` (+ `i3e_salida.txt`): destino SII contra Overture y OSM en Providencia.
- `anexos/datos/pruebas/I/i3f_cobertura_comunal_sii_overture.py` (+ `i3f_salida.txt`): empresas SII contra places de Overture por comuna.
