# Ronda 3: dos finalistas y recomendación (5-12-2026)

Viene de `ronda2.md`. Relectura al empezar y al cerrar esta ronda (19:14): `investigacion/noticias_y_redes.md` (norma lumínica,
Rubin, ALeRCE); `data/ambiente/web/` ya publica los riesgos listos para web (PRMS, fallas GEM, amenaza de la falla San Ramón,
sismos, FIRMS); `data/cielo/raw/` trae TLE de satélites y Starlink, la serie de luces nocturnas armonizadas 2014–2024, los textos
de la Norma Lumínica y Globe at Night 2025; `data/territorio/raw/` está bajando suelo, agua, minería y agro. Aún no hay
`CATALOGO.md` ni `manifest.json` en ninguna categoría: se citan las rutas que existen hoy y se marca **(pendiente)** lo que falta.

**Recomendación (detalle al final):** construir **A, Cielo Común**, como producto, y usar la escala territorial de **B, Bóveda**,
como apertura y cierre de la demo. Comparten la variable central (el brillo del cielo y cuánto cielo queda a la vista), el mismo
visor y la misma integración con What If. Si el equipo solo tiene tiempo para una cosa, es A.

---

## Finalista A: Cielo Común

**Una frase:** cada edificio le quita a su barrio un pedazo de cielo; Cielo Común lo mide del suelo a las estrellas, compara
diseños y pregunta a la población simulada del Censo cuál acepta y por qué.

**Usuario real y decisión:**
- Director de Obras (DOM) y equipo de urbanismo de una comuna en densificación (Ñuñoa, Estación Central, San Miguel, La Florida):
  qué pedir a un anteproyecto antes de aprobarlo, y cómo explicarlo a los vecinos.
- Inmobiliaria socia de la CChC: qué variante de diseño (altura, escalonamiento, orientación, separación, plaza) consigue la misma
  superficie vendible con menos impacto y menos rechazo, **antes** de entrar a la participación ciudadana formal.
- Vecinos y juntas de vecinos: entender con números qué cambia en su calle.

### Guion de demo (3:00)

| Tiempo | Qué se ve en el visor 3D | Qué se dice |
|---|---|---|
| 0:00–0:15 | Globo de noche: Chile iluminado con VIIRS Black Marble (`visor/src/night.ts`), haces violetas sobre Paranal, ELT, ALMA, Rubin, La Silla, Tololo, y trazas de satélites Starlink cruzando (TLE reales de `data/cielo/raw/espacio/tle_starlink.txt`). | "Chile tiene el cielo más valioso del planeta, y desde el 19 de octubre una norma nacional que lo protege. Pero quien decide qué se construye no ve el cielo. Ni el suelo." |
| 0:15–0:35 | Vuelo a Santiago, de noche a día, hasta una manzana real en densificación. Clic en un lote: sube el **Testigo**, una columna translúcida con tres franjas. Abajo (tierra): riesgo PRMS, napa somera, distancia a la falla San Ramón. Medio (barrio): paradas y viajes BIP, servicios, viviendas del Censo. Arriba (cielo): SVF 0,58, 3,9 h de sol el 21 de junio, brillo de cielo, estrellas visibles. | "Este es el lote. Todo lo que hoy está en cinco servicios distintos, en una columna: del suelo a las estrellas." |
| 0:35–1:10 | Modo proyecto (`visor/src/project.ts`): se dibuja una torre de 24 pisos. La sombra se mueve por el día; el suelo de las calles se tiñe con las **horas de sol perdidas el 21 de junio**; las fachadas vecinas se colorean por pérdida de SVF. Contador: "312 viviendas pierden más de 2 h de sol en invierno". | "El plano de la DOM dice que cumple. El barrio dice otra cosa. Aquí se ve qué pierde cada vivienda, con geometría exacta, no con opiniones." |
| 1:10–1:35 | Vista de peatón en la plaza de enfrente, mirando hacia arriba, de noche: cielo con las estrellas reales de esa fecha y hora. Al activar la torre, la Cruz del Sur queda detrás del edificio; contador "estrellas visibles: 214 → 131". | "No es una metáfora: es el catálogo estelar real a las 22:00 de hoy, menos el horizonte que dibujan los edificios y el brillo del alumbrado." |
| 1:35–2:00 | Botón **Variante B**: misma superficie, torre escalonada y girada 30°, plaza en el primer piso. Pantalla dividida A/B con los mismos contadores. | "Mismo negocio, la mitad del impacto. Esto es lo que una inmobiliaria quiere saber antes de la primera reunión con vecinos." |
| 2:00–2:35 | **Asamblea**: los agentes de What If de la comuna aparecen como puntos sobre las manzanas (ubicados según viviendas del Censo). Cada uno recibe la propuesta **con sus impactos calculados** y responde de 1 a 7. Panel: apoyo A vs. B con intervalo, por edad, tenencia y nivel socioeconómico, y las frases de quienes cambian de opinión. | "No es un sí o un no. Es qué grupo cambia de opinión y por qué. Esta población simulada queda a unos 7 puntos de encuestas reales." |
| 2:35–2:50 | Zoom out a Coquimbo: un loteo de 2.000 viviendas a 40 km de Cerro Pachón; un domo de luz crece sobre él y una barra muestra cuánto del "presupuesto de brillo" de Rubin consume, con y sin luminarias que cumplen el DS 1. | "La misma herramienta, a escala región: cada proyecto con alumbrado exterior es sujeto de la Norma Lumínica." |
| 2:50–3:00 | Vuelta al globo. Logo y una línea. | "Cielo Común: decidir antes, con todo el territorio a la vista." |

### Arquitectura y capas de datos

```text
Navegador (visor/: MapLibre + deck.gl, ya existe)
 ├─ Edificios con altura: OSM/OpenFreeMap o Overture (visor/src/buildings.ts; data/base/web/buildings.pmtiles pendiente)
 ├─ Modo proyecto: huella, altura, sombra por hora (visor/src/project.ts, SunCalc)
 ├─ NUEVO cielo.worker.ts: horizonte por punto → SVF, horas de sol, estrellas visibles (malla de 5 m en 300 m alrededor)
 ├─ NUEVO testigo.ts: consulta punto contra capas (tierra, barrio, cielo) y dibuja la columna
 └─ whatif.ts → adaptador /simular → What If (backend propio: /api/muestra con filtro de comuna + /api/corridas con 2 versiones)
Datos estáticos (data/*/web, GeoJSON o PMTiles)
```

| Franja | Capa | Archivo hoy | Uso |
|---|---|---|---|
| Tierra | Riesgos PRMS: inundación, napas, quebradas, remoción, derrumbes, actividades peligrosas | `data/ambiente/web/riesgos_prms_{inundacion,napas,quebradas,remocion,derrumbes,act_peligrosas}.geojson` (listas para web) | intersección con el lote |
| Tierra | Fallas activas y amenaza de la falla San Ramón | `data/ambiente/web/riesgos_fallas_activas_gem.geojson`, `data/ambiente/web/riesgos_amenaza_falla_san_ramon.geojson` | distancia y franja de amenaza |
| Tierra | Sismos | `data/ambiente/web/riesgos_sismos_m4_1a.geojson`, `riesgos_sismos_m6_historico.geojson` | contexto |
| Tierra | Geología, suelos, agua, minería, agro, relaves | descargas en curso: `data/territorio/raw/dl_{suelo,agua,mineria,agro}.log`, `relaves/` **(pendiente)** | franja opcional |
| Barrio | Viviendas y personas por manzana | `data/social/raw/censo2024/Base_manzana_entidad_CPV24.zip` | viviendas afectadas, ubicación de agentes |
| Barrio | Paradas, rutas, metro | `data/movilidad/web/tp_paradas.geojson`, `tp_rutas.geojson`, `metro_estaciones.geojson` | accesibilidad |
| Barrio | Subidas BIP por paradero | `data/movilidad/raw/dtpm_bip/Subidas_Paradero_Estacion_2026.04_v3.xlsx` | uso real |
| Barrio | Servicios (salud, educación, POI) | `data/social/raw/servicios/{deis,mineduc,overture}` | cobertura |
| Barrio | Árboles y áreas verdes | `data/ambiente/raw/osm/arboles.json`, `verde.json`; `data/urbano/raw/_probe/svc_IPT_Áreas_verdes_IPT.json` | árboles como obstáculo parcial del cielo y alternativa de mitigación |
| Barrio | Ingreso y pobreza comunal | `data/social/raw/indicadores/SAE_ingresos_2024.xlsx`, `SAE_multidimensional_2024.xlsx` | segmentos |
| Cielo | Brillo de cielo local | Atlas Falchi 2016 (GFZ, por formulario, CC BY-NC) **(pendiente)**; respaldo: luces nocturnas armonizadas 2014–2024 `data/cielo/raw/ntl_harmonized/Harmonized_DN_NTL_20{14..24}_simVIIRS.tif` (Li et al. 2020, ya descargadas) | magnitud límite |
| Cielo | Catálogo estelar | Yale Bright Star Catalogue BSC5 (9.110 estrellas, dominio público) **(pendiente, 1 archivo)** | estrellas reales |
| Cielo | Satélites | `data/cielo/raw/espacio/tle_starlink.txt`, `tle_active.txt` | apertura y trazas |
| Cielo | Observatorios | lista en `visor/src/night.ts` (`OBS_REF`) | escala región |
| Normativa | Norma Lumínica: texto del DS 1/2022, DS 2/2023 Minciencia (áreas astronómicas), listado MMA 2024 de comunas a más y menos de 100 km de los sitios, resoluciones de revisión 2026 | `data/cielo/raw/norma/ds1_2022_mma.txt`, `ds2_2023_minciencia_areas_astronomicas.txt`, `mma_2024_listado_comunas_cercanas_lejanas.txt`, `do_2026_08_*.txt` (falta llevar las áreas a geometría) | ficha de cumplimiento del proyecto |
| Cielo | Mediciones ciudadanas de brillo de cielo: magnitud límite a ojo y lectura SQM (3.963 registros 2025, 8 en Chile) | `data/cielo/raw/norma/globeatnight/GaN2025.csv` | ajustar empíricamente magnitud límite vs. brillo |
| Opinión | Agentes por comuna | `data/social/whatif_agentes_por_comuna.parquet`; API What If | Asamblea |

### Modelo científico central

Todo sale de **un solo objeto: el horizonte urbano** γ(φ) de cada punto, el ángulo de elevación del obstáculo más alto en cada
azimut φ (36 a 72 direcciones), calculado contra los edificios (y árboles, con transmisividad) cargados en el visor.

1. **Sky View Factor** (fracción de radiación difusa isótropa que llega desde el cielo; Johnson & Watson 1984; Zakšek et al. 2011):
   `SVF = 1 − (1/n) · Σ_i sin²(γ_i)`.
2. **Horas de sol directo** el 21 de junio (y en cualquier fecha): `H = Σ_t Δt · [h_sol(t) > γ(az_sol(t))]`, con la posición solar
   de SunCalc (ya en el visor). Es geometría exacta; el resultado que el vecino entiende.
3. **Enfriamiento nocturno**: la pérdida neta de onda larga hacia el cielo es proporcional al SVF
   (`L*_noche ≈ SVF · (εσT_s⁴ − L↓_cielo)`); es física causal, no regresión. Como orden de magnitud se cita la relación empírica de
   Oke (1981) entre geometría de cañón e isla de calor máxima (forma con H/W: `ΔT_max = 7,45 + 3,97 · ln(H/W)`; la forma con SVF,
   `15,27 − 13,88 · SVF`, **verificar en el original** antes de mostrarla). No se promete °C por edificio.
4. **Estrellas visibles desde la calle**: para cada estrella del BSC5 se calcula altura y azimut en la fecha y hora (tiempo sidéreo
   local); es visible si `h > γ(az)` y si su magnitud aparente, corregida por extinción `m' = m + k · X(h)` (k ≈ 0,25 mag/masa de
   aire, X ≈ 1/sin h), es menor que la **magnitud límite a ojo desnudo**. La magnitud límite sale del brillo de cielo local
   `S` (mag/arcsec²): `NELM ≈ 7,93 − 5 · log10(10^(4,316 − S/5) + 1)` (conversión de uso común para SQM; **no se encontró su fuente
   primaria**: usar en su lugar el modelo de umbral de contraste de Crumey 2014, *MNRAS* 442:2600, [arXiv:1405.4209](https://arxiv.org/pdf/1405.4209),
   que da la magnitud límite en función del brillo de fondo en banda V). Mejor aún, **ajustarla con datos**: Globe at Night trae
   pares (magnitud límite, lectura SQM) en `data/cielo/raw/norma/globeatnight/GaN2025.csv`; una regresión sobre esos registros da
   la curva y su dispersión, sin depender de una fórmula sin fuente. `S` total = natural (≈ 22,0) + artificial del atlas de Falchi et al. (2016), convertido de mcd/m².
5. **Aporte del proyecto al brillo** (escala región, cierre de la demo): ley de Walker generalizada por fuente,
   `B_art(o) = C · Σ_j E_j · d_oj^−2,5`, con `E_j` la emisión del loteo (viviendas × lúmenes por vivienda × fracción al hemisferio
   superior según cumpla o no el DS 1) y `C` **calibrada** contra el atlas de Falchi en los pixeles de los observatorios. Umbral: la
   recomendación 1 de la Comisión 50 de la IAU (Smith 1979): brillo artificial ≤ 10 % del natural a 45° de elevación, entre 300 y
   1000 nm. **Ojo:** la IAU dijo en 2025 que ese 10 % ya no basta para los sitios profesionales actuales, que están muy por debajo,
   y pide mantener el aporte artificial "sustancialmente bajo" ese límite ([IAU ann25010](https://www.iau.org/Iau/News/Ann2025/ann25010.aspx)).
   En la demo se muestra el 10 % como techo histórico y el valor actual del sitio como línea base que no debe subir.
6. **Ficha de cumplimiento de la Norma Lumínica** (no es modelo, es regla verificada en `data/cielo/raw/norma/ds1_2022_mma.txt`):
   flujo directo al hemisferio superior de 0 lúmenes; temperatura de color máxima 2.200 K en Áreas de Protección Especial y
   2.700 K en el resto del país; luminancia de fachadas iluminadas ≤ 5 cd/m² en esas áreas y ≤ 10 cd/m² en el resto; alumbrado
   ornamental apagado desde las 00:00. El proyecto declara sus luminarias y la ficha marca qué cumple según dónde está.
7. **Opinión**: What If (agentes del Censo 2024 con Casen y CEP; error medio 8,2 puntos en 82 preguntas reservadas y 6,6 a 6,9 en
   pruebas selladas, `what-if-chile/VALIDACION.md`). Se le entrega a cada agente la propuesta con los impactos numéricos de su
   versión (A o B), se usa filtro de comuna y se reporta apoyo con intervalo y por segmento.

Validación que se puede mostrar en la demo: (a) horas de sol del visor contra un caso calculado a mano o con una herramienta
estándar (por ejemplo, el análisis solar de un CAD); (b) SVF contra fotos ojo de pez si alguien del equipo toma una en el lugar;
(c) What If, variación territorial: correr la pregunta del Plebiscito 2020 por comuna y comparar con
`data/social/raw/electoral/Resultados-Plebiscito-Constitucion-Politica-2020.xlsx`.

### Qué falta construir (priorizado)

| Prioridad | Pieza | Estimado |
|---|---|---|
| P0 | `cielo.worker.ts`: horizonte por punto contra edificios cargados (raycast en 2D sobre huellas con altura), SVF y horas de sol en malla; pintar como capa deck.gl | 3–4 h |
| P0 | Contadores de impacto con Censo por manzana: viviendas que pierden >1 h y >2 h de sol (requiere extraer manzanas con viviendas de la comuna demo a GeoJSON) | 2 h |
| P0 | Adaptador What If: `/simular` del visor → `/api/muestra` (filtro de comuna) + `/api/corridas` con dos versiones y texto que incluye los impactos; **pre-correr** las dos variantes de la demo y guardar el resultado | 2–3 h |
| P0 | Variante A/B en modo proyecto y panel comparativo | 2 h |
| P1 | Testigo: consulta de punto contra PRMS, fallas, paradas, servicios; columna 3D (fill-extrusion apilada o capa deck.gl) | 2–3 h |
| P1 | Vista de peatón con estrellas: BSC5 → alt/az; recorte por horizonte; magnitud límite con brillo local | 3 h |
| P1 | Ficha de cumplimiento DS 1 en el panel del proyecto (reglas de arriba; zona según listado MMA 2024 por comuna) | 1 h |
| P2 | Escala región: suma de Walker y presupuesto de brillo de Rubin; necesita atlas de Falchi o calibración con luces VIIRS | 2–3 h |
| P2 | Trazas Starlink con satellite.js desde TLE | 1–2 h |

### Riesgos

- **Alturas de edificios**: OSM está incompleto; si Overture no llega, elegir para la demo un barrio con alturas buenas y mostrar la
  fuente. Riesgo alto si no se verifica temprano.
- **What If a escala de barrio**: está validado en preguntas de política nacional, no en reacciones locales a un edificio, y sus
  agentes viven en el centroide de la comuna. Hay que decirlo: es una hipótesis de opinión para preparar la participación, no una
  predicción de la votación de la cuadra. La validación con el Plebiscito 2020 comunal ayuda.
- **Latencia del LLM**: una corrida tarda; la demo usa corridas guardadas y deja una en vivo como apuesta.
- **Fórmulas sin verificar** (Oke con SVF; conversión SQM a magnitud límite): verificarlas antes del pitch o no mostrarlas como cifra. El umbral IAU del 10 % sí está verificado, con la salvedad de 2025.
- **Rendimiento**: el trazado de horizonte en malla fina puede tardar; usar Web Worker y malla gruesa (5–10 m) en vivo.
- **Narrativa CChC**: si suena a "herramienta para frenar proyectos", se pierde al jurado. Contar la variante B como el centro:
  aprobar mejor y más rápido.

### Pitch de 30 segundos

"En Chile los edificios se aprueban mirando un plano. Pero cada edificio le quita a su barrio un pedazo de cielo: sol en invierno,
frescor en la noche, estrellas; y se apoya en un suelo con napas, quebradas y fallas que nadie cruza con el proyecto. Cielo Común
muestra en 3D, con física exacta, del suelo a las estrellas, qué cambia en cada vivienda; compara diseños; y pregunta a la
población simulada del Censo qué versión acepta y por qué. Para que la municipalidad y la inmobiliaria se pongan de acuerdo antes,
no después."

---

## Finalista B: Bóveda

**Una frase:** el cielo de Chile como infraestructura crítica: cómo el crecimiento de las ciudades y su luz se comen el cielo de
los observatorios, y qué hacer con la Norma Lumínica para crecer sin apagarlo.

**Usuario real y decisión:**
- Municipios de las comunas protegidas (a menos de 100 km de observatorios) que deben recambiar su alumbrado hasta 2029 y no
  tienen capacidad (el 44 % de 109 licitaciones revisadas no cumplía): **qué sectores recambiar primero** para ganar más cielo por
  peso invertido.
- Seremi Minvu y MMA, y la comisión que tramita la protección de cielos (boletines 17673-12 y 17754): **dónde trazar zonas de
  amortiguación** y cuánto costaría en crecimiento urbano.
- Inmobiliarias en La Serena, Coquimbo, Vicuña, Antofagasta: cuánto aporta un loteo al brillo del observatorio y cómo cumplir.

### Guion de demo (3:00)

| Tiempo | Qué se ve | Qué se dice |
|---|---|---|
| 0:00–0:25 | Globo de noche. Deslizador de años 2014 → 2024 (1992 si se bajan los años DMSP): la luz de Chile crece (serie armonizada DMSP–VIIRS). Haces sobre los observatorios. | "En treinta años la luz nocturna de Chile creció [cifra a medir con la serie antes del pitch]. Aquí están los telescopios que hacen de Chile la mayor capacidad astronómica del mundo." |
| 0:25–0:55 | Vuelo a Coquimbo. Domos de brillo de cielo calculados sobre La Serena, Coquimbo, Ovalle, Vicuña. Sobre Cerro Pachón, una barra: "brillo artificial = X % del natural; presupuesto IAU 10 %" (X sale del modelo calibrado). Pasan trazas Starlink sobre el campo de Rubin. | "Rubin empezó en junio su película de diez años del cielo. Su enemigo no es la nube: es la luz de las ciudades y los satélites." |
| 0:55–1:30 | Deslizador a 2040: crecimiento urbano proyectado; los domos crecen y la barra de Pachón pasa el 10 %. | "Si crecemos como hasta ahora, en 2040 el cielo de Pachón pasa el umbral." (cifra sale del modelo; no afirmarla antes de calcularla) |
| 1:30–2:05 | Escenario "recambio DS 1": se prioriza recambio por sector según aporte al observatorio por peso invertido; la barra baja. Mapa de prioridades por manzana. | "No hay que dejar de crecer. Hay que iluminar mejor, y empezar por donde más rinde." |
| 2:05–2:35 | What If: "¿Apoya apagar la publicidad desde la medianoche y cambiar el alumbrado por luz cálida en su comuna?" a agentes de la Región de Coquimbo; apoyo por comuna sobre el mapa, argumentos (seguridad vs. cielo vs. turismo). | "Y preguntamos a la gente." (el resultado se cuenta tal como salga de What If) |
| 2:35–3:00 | Luz como sensor social: dispersión luz vs. ingreso por comuna (SAE) con las comunas que se salen de la recta; cierre en el globo. | "La misma luz que borra el cielo mide cómo vivimos. Bóveda: crecer sin apagar el cielo." |

### Arquitectura y capas
Visor existente en modo noche (`visor/src/night.ts`, ya tiene VIIRS de GIBS y observatorios). Capas: serie armonizada de luces
2014–2024 `data/cielo/raw/ntl_harmonized/` (descargada; la serie de Li et al. parte en 1992 con DMSP, faltarían los años previos),
Globe at Night `data/cielo/raw/norma/globeatnight/GaN2025.csv` (pocas mediciones en Chile: 8), comunas a menos de 100 km de
observatorios `data/cielo/raw/norma/mma_2024_listado_comunas_cercanas_lejanas.txt`, atlas Falchi **(pendiente)**, TLE `data/cielo/raw/espacio/`, áreas protegidas de la
norma `data/cielo/raw/norma/` **(pendiente)**, GHSL `data/base/raw/ghsl/R13_C11.zip` (hoy solo Región Metropolitana; faltaría
Coquimbo y Antofagasta), Censo, SAE, What If por comuna.

### Modelo científico central
- Emisión por pixel desde la radiancia VIIRS; propagación con suma de Walker `B_art(o) = C · Σ_j E_j · d_oj^−2,5` (Walker 1977;
  Garstang 1986 muestra que el exponente crece con la distancia; Falchi et al. 2016 hace el transporte radiativo completo), con C
  calibrada contra el atlas de Falchi. Umbral IAU: artificial ≤ 10 % del natural (Smith 1979), declarado insuficiente por la IAU en 2025 para sitios profesionales; usar la línea base actual del sitio.
- Proyección: viviendas nuevas por comuna (tendencia Censo 2017–2024 o GHSL) × emisión por vivienda calibrada.
- Prioridad de recambio: ΔB en el observatorio por luminaria recambiada / costo.
- Luz vs. desarrollo: Henderson, Storeygard y Weil (2012); comprobar con SAE ingresos por comuna y mostrar el R².
- Satélites: propagación SGP4 de TLE (satellite.js); impacto de constelaciones en LSST (Tyson et al. 2020, AJ).
- Advertencia: VIIRS no ve bien el azul de los LED (Sánchez de Miguel et al. 2021), así que subestima ciudades recién recambiadas
  a LED blanco; justamente lo que el DS 1 busca evitar.

### Qué falta (priorizado)
P0 calibración y cálculo de Walker con Falchi o VIIRS; P0 serie temporal de luces en el visor; P1 escenarios 2040 y recambio;
P1 pregunta What If regional (pre-corrida); P2 Starlink; P2 dispersión luz vs. ingreso.

### Riesgos
- Depende de datos que aún no están (Falchi por formulario, 2,9 GB; GHSL fuera de la RM; zonas de la norma).
- **Encaje CChC más débil**: el usuario principal es municipal y ambiental, no el constructor; el jurado puede verlo como un tema
  de astrónomos.
- Inventario de luminarias municipales no es abierto: la priorización por sector sería por luz satelital, no por luminaria real.

### Pitch de 30 segundos
"Chile concentra la mayor capacidad astronómica del mundo, y desde octubre una norma nacional que protege su cielo. Pero los
municipios no saben dónde empezar y las ciudades siguen creciendo hacia los observatorios. Bóveda mide, con datos satelitales y un
modelo calibrado, cuánto cielo consume cada ciudad y cada proyecto, proyecta 2040, dice qué recambio rinde más y qué opina la gente.
Crecer sin apagar el cielo."

---

## Comparación y recomendación final

| Criterio | A, Cielo Común | B, Bóveda |
|---|---|---|
| Enunciado y jurado CChC | 5: proyecto concreto, normativa, impacto en el barrio, participación | 3: normativa lumínica, usuario municipal y ambiental |
| Wow en 3 minutos | 5: torre que tapa la Cruz del Sur, A/B, asamblea | 5: 30 años de luz, domos, Starlink |
| Rigor | 5 en geometría y sol; 4 en estrellas; opinión con salvedad | 4: Walker calibrado es defendible pero grueso |
| Factibilidad con lo que hay | 4: visor ya tiene edificios, sombra y What If | 2: depende de Falchi, GHSL fuera de la RM, zonas de la norma |
| What If | 3: validado en política, no en reacción local | 5: pregunta de política pública regional, justo donde está validado |
| Diferenciación | 4 | 5 |
| **Total** | **26/30** | **24/30** |

**Recomendación: construir A, Cielo Común**, con dos préstamos de B:
1. La **apertura** (globo de noche, observatorios, Starlink) y el **cierre en Coquimbo** (presupuesto de brillo de Rubin para un
   loteo), que el visor casi tiene en `night.ts`. Eso cumple el pedido de unir universo, tierra y ciudad sin poner en riesgo el
   núcleo.
2. Una **segunda pregunta a What If** de política (la Norma Lumínica en la comuna), que es donde la simulación está validada, para
   compensar la debilidad de usarla en reacciones locales.

Orden de trabajo para las próximas horas: (1) verificar alturas de edificios en el barrio elegido; (2) `cielo.worker.ts` con SVF y
horas de sol; (3) contadores con Censo por manzana; (4) adaptador What If y corridas pre-guardadas; (5) variante A/B;
(6) Testigo; (7) estrellas; (8) apertura y cierre del cielo. Si a mitad de camino falta tiempo, se corta desde el final: lo que
convence a la CChC está en los pasos 1 a 5.
