# Arquitectura biofílica para NETEO: casos con cifras, costos chilenos y lecciones para el generador

Documento maestro del tema "arquitectura biofílica y catálogos" (05-12-2026). Reúne los casos de referencia con cifras y fuentes,
los costos chilenos que alimentan `data/neteo/intervenciones.json`, y cómo cada caso se traduce en tipologías del catálogo.
Va junto con:
- `data/neteo/intervenciones.json` (49 tipologías; lo genera `scripts/neteo/intervenciones_catalogo.py`),
- `data/neteo/especies.json` (59 especies, 43 nativas; lo genera `scripts/neteo/especies_build.py`),
- `investigacion/neteo/estetica.md` (gramática de composición, paleta, luz y puntaje de atractivo).

**Cómo leer las cifras.** Las referencias `[In]` son de la sección de casos internacionales y `[Cn]` de la de casos chilenos y
costos; cada sección trae su lista de fuentes con URL. Marcas: **[no verificado]** = circula pero no se confirmó en fuente
confiable; **(autodeclarado)** = viene del arquitecto u operador; **(cálculo propio)** = división simple sobre datos de la fuente;
**estimado** = sin fuente directa, con el método explicado. Advertencia honesta: buena parte de las cifras internacionales se
confirmó con resúmenes de búsqueda y no leyendo la fuente primaria completa (la excepción es la ficha de Landscape Performance
Series de Cheonggyecheon). Antes de poner un número en el pitch, abrir su enlace.

---

## 1. Síntesis: las cifras que sí se pueden defender

| Caso | Qué demuestra | Cifra clave | Solidez |
|---|---|---|---|
| Cheonggyecheon, Seúl | Agua + vegetación es lo que más enfría | −3,3 a −5,9 °C junto al arroyo vs vía paralela; plantas 62 → 308 especies; MP −35 %; ~US$ 380 M; 64.000 visitas/día [I18] | Alta (LAF, Landscape Performance Series) |
| Superilles, Barcelona | Pacificar calles rinde en salud más que el verde solo | 667 muertes prematuras evitables/año con 503 supermanzanas (solo 60 atribuidas al verde) [I16] | Media (modelo, no medición) |
| LUSH 2.0/3.0, Singapur | La norma puede exigir "devolver" el verde | LRA 100 % del terreno en zonas estratégicas, ≥ 40 % softscape, GnPR mínimo 3–4 [I1][I2] | Alta (norma URA) |
| Oasia Hotel, Singapur | Trepadoras sobre malla rinden más que árboles en altura | GnPR 1.100 %; 21 especies de trepadoras + 33 de plantas y árboles; ~25.000 m² de malla [I7] | Alta (NParks, WOHA) |
| Kampung Admiralty | Programa social apilado con verde | Reemplazo de paisaje > 100 %, GnPR 110 %, 53 % del terreno verde [I5] | Media-alta |
| Bosco Verticale, Milán | Árbol en altura es caro y requiere ingeniería | ~800 árboles; gastos comunes ~€63/m²/año; CO2 19–30 t/año (autodeclarado, inconsistente) [I13] | Baja en CO2, alta en cantidades |
| Biblioteca degli Alberi | Parque "herbario" con mantención alta | ~10 ha, 22 bosques circulares, ~€14 M de inversión y ≥ €3 M/año de mantención [I14] | Media |
| Medellín, Corredores Verdes | Red continua de sombra barata | 30 corredores, 8.300 árboles de 72 especies, ~US$ 16–17 M; −2 °C sin estudio primario [I17] | Media (costo), baja (ΔT) |
| CopenHill | Infraestructura dura como parque | 10.000 m² de cubierta verde a 85 m; energía para ~150.000 hogares [I15] | Media |
| Miyawaki | Densidad y cuidado, no magia | "10× más rápido" solo parcialmente respaldado (Morales et al. 2026); supervivencia 79 % vs 47 % en sequía (Natural England, interino) [I20] | Media |
| Parque de la Familia, Santiago | Costo real de parque fluvial | ~20 ha, laguna 25.000 m², $25.900 M (≈ $129.500/m², cálculo propio) [C10][C11] | Media-alta |
| Parque Mapocho Río | Costo real de parque fluvial grande | 52 ha, 9 km, > $115.000 M (≈ $221.000/m², cálculo propio) [C14][C15] | Media-alta |
| Mapocho 42K | Costo de corredor ribereño | Tramo Vitacura 3,16 km por $4.700 M (≈ $1.490 M/km) [C6][C7] | Alta |
| Parque Kaukari, Copiapó | Parque = obra de mitigación de crecidas en clima árido | 3,8 + 11 ha construidas, 58–60 ha proyectadas; Premio PAU 2020 [C1][C2] | Alta |
| PRES Constitución (Elemental) | Bosque de mitigación de tsunami | Etapa 2: 5,1 ha por $7.548 M (≈ $148.000/m², cálculo propio) [C22] | Alta |
| Desigualdad verde en Santiago | El déficit está en el sur y poniente | Vitacura 18,67 m² de área verde/hab vs comunas < 5 % de cobertura arbórea (Lo Espejo, San Ramón) [C27][C28] | Alta (MMA) / media (prensa) |
| Ley 21.202 Humedales Urbanos | Palanca legal para humedales | 135 humedales urbanos declarados a sept. 2025 [C33] | Alta |
| Parquemet | Demanda de naturaleza en Santiago | > 700 ha, ~5,5 M visitas/año; bosque Miyawaki inaugurado en nov. 2025 [C40][C41][C42] | Alta |

## 2. De los casos a las tipologías del catálogo

| Lección (casos) | Cómo quedó en `intervenciones.json` |
|---|---|
| Medir verde contra el terreno, no como decoración (LUSH, Oasia) | `reglas_combinacion` exige ≥ 4 tipologías, ≥ 3 categorías, ninguna > 50 % del área; el evaluador mide Factor de Biotopo (`baf_*` en coeficientes.json) |
| Apilar capas: suelo, podio, terraza, fachada, cubierta (Kampung, Pickering) | `edificio_podio_escalonado`, `edificio_terrazas_cielo`, `techo_bosquete_podio` y las `recetas` |
| Trepadoras masivas, árbol en altura escaso (Oasia vs Bosco Verticale) | `fachada_trepadora_cables` y `fachada_medianero_ciego_verde` baratas y de bajo riego; `fachada_muro_vivo_modular` limitado a 5 % del verde (`max_fraccion_verde_zona`) |
| El agua enfría pero cuesta (Cheonggyecheon bombea agua) | Toda tipología de agua declara su fuente permitida; el humedal y el muro vivo prohíben agua potable; `agua_lecho_seco_piedra` evoca agua sin gastarla |
| El CO2 del verde es chico; el neteo viene de energía y materiales | `techo_solar_fv`, `techo_biosolar`, `edificio_reuso_adaptativo`, `edificio_madera_masiva`, `edificio_hormigon_bajo_carbono` cargan el carbono; el verde carga calor, agua y biodiversidad |
| Conectar antes que concentrar (Medellín, Bishan) | `calle_ciclovia_sombreada`, `agua_renaturalizacion_cauce`, `edificio_primer_piso_permeable`; regla de continuidad ≤ 30 m |
| Proteger antes de plantar (TCA de Singapur) | El generador debe tratar los árboles existentes como restricción (no está como tipología: es un candado) |
| Presupuestar mantención (BAM, Miyawaki) | Cada tipología trae `mantencion`; las de áreas verdes usan el dato chileno de 1.625–2.700 CLP/m²/año [C49][C50] |
| Parque como infraestructura de riesgo (Kaukari, PRES) | `agua_renaturalizacion_cauce` y `calle_bandejon_miyawaki` documentan su función hidráulica o de barrera |
| La desigualdad verde está en el sur y poniente de Santiago | Recetas `avenida_periferia_HW_menor_0_5` y `barrio_sin_tocar_edificios`, pensadas para comunas con < 5 % de copa |

## 3. Costos: qué tiene fuente chilena y qué no

Con fuente chilena: FV por kWp (Casa Solar, MinEnergía), espacio público MINVU por m² (4–5,5 UF), parques reales por m² (cálculo
propio), mantención municipal de áreas verdes, estanques, riego por goteo, plantas nativas pequeñas en retail. **Sin fuente chilena
(convertidos desde EE. UU. o España):** techo verde extensivo e intensivo, muro verde, jardín de lluvia y biozanja. **Sin fuente
alguna (estimados por partidas en el catálogo):** fachadas con cables, celosías, pérgolas, suelo estructural, nidales, pasarelas,
rehabilitación profunda por m², sobrecosto de madera masiva. **Pendientes de alto valor:** precio unitario de plantación de árbol
urbano en licitaciones municipales (Mercado Público) y tarifa oficial de Aguas Andinas del Decreto 47/2025.

En el JSON, cada costo tiene `estimado` (true/false), `fuente` y `metodo`. 3 de 49 tipologías tienen costo con fuente chilena
directa (`techo_solar_fv`, `parque_plaza_bolsillo`, `parque_bosque_esclerofilo`); 10 más tienen una fuente convertida o de retail.
Tipo de cambio usado en el catálogo: UF 41.474,35 y USD 1.026,1 (mindicador.cl, 05-12-2026); la sección chilena usó supuestos
distintos para sus conversiones (USD 950, EUR 1.100) que no se verificaron.

## 4. Advertencias sobre `especies.json`

El catálogo de especies se armó con conocimiento de referencia y **sin consultar la web**: todas las especies llevan
`estimado: true` y la lista `campos_estimados`. Están en null, sin inventar, `co2_kg_anio_adulto` y `area_foliar_m2_adulto`
(el evaluador usa `seq_copa_kgC_m2` por m² de copa, así que no los necesita). Las clases WUCOLS de las nativas se asignaron por
hábitat; los precios de vivero son órdenes de magnitud (el único precio verificado es el de peumo y quillay de 30 cm en Sodimac,
~$4.100 [C48]). Marcadas no recomendadas: árbol del cielo y Carpobrotus (invasoras), plátano oriental (alergenicidad alta),
litre (dermatitis de contacto; en el catálogo de intervenciones solo aparece en el bosque esclerófilo, lejos de senderos),
palqui (tóxico) y escarchada (saliniza el suelo). Siguiente paso recomendado: verificar WUCOLS y floración de las 20 especies
más usadas por el generador.

---

## Parte I. Casos internacionales

> Investigación de apoyo para el hackathon (diciembre de 2026). Cada cifra lleva su fuente [n]. Las marcas usadas son estas:
> - **[no verificado]**: la cifra circula, pero no la encontré en una fuente confiable.
> - **(autodeclarado)**: la cifra viene del arquitecto, del operador o de un dossier de premio, no de una medición independiente.
>
> Cuando las fuentes no coinciden, se muestra el rango y se dice cuál dice qué. Nota: varias fichas se verificaron con resúmenes de búsqueda y no con la lectura completa de la fuente primaria. Antes de presentar una cifra en un pitch, conviene abrir el enlace.

---

### Singapur: LUSH 1.0, 2.0 y 3.0 (URA) y Green Plot Ratio
**Qué hicieron:** LUSH (Landscaping for Urban Spaces and High-Rises) es la norma que obliga a "devolver" el verde que el edificio quita al suelo. Ese verde de reemplazo, el Landscape Replacement Area (LRA), puede ir en terrazas, cubiertas o fachadas. La norma se volvió más exigente en cada versión y en 3.0 sumó el Green Plot Ratio (GnPR), un índice de área foliar ligado a la intensidad del desarrollo.
- LUSH 1.0, de 2009: agrupó incentivos al verde en altura. En zonas estratégicas, el verde de reemplazo debía ser al menos igual al área del terreno [I1][I3].
- LUSH 2.0, vigente desde el 12-09-2014: amplió las zonas y los tipos de desarrollo cubiertos. En Strategic Areas exige un LRA del 100% del terreno (70% en Strategic Areas fuera del Central Area con altura ≤ 80 m, según la tabla residencial). Al menos el 40% del LRA debe ser plantación permanente (softscape) [I1][I4].
- LUSH 3.0, de 2017: el verde vertical y las cubiertas verdes extensivas pasan a contar como LRA. Si superan el 10% del requisito, se evalúa caso a caso. Los huertos en azotea pueden cubrir hasta el 10% del hardscape de reemplazo. Fija GnPR mínimos calibrados a la intensidad del desarrollo (Strategic Areas: softscape ≥ 40%, GnPR ≥ 4,0; fuera de ellas, 3,0, 3,5 o 4,0 según la intensidad) [I2].
- Incentivo: los usos en azotea, como huertos, jardines comunes, verde y paneles solares, califican para el incentivo de GFA de M&E [I2]. No verifiqué los montos.

### Singapur: Kampung Admiralty (WOHA, 2017)
**Qué hicieron:** es un "sándwich" vertical para adultos mayores. Abajo hay una plaza pública, al medio un centro médico y arriba un parque comunitario elevado con huertos y viviendas. Así se apilan en un mismo terreno los programas que normalmente se reparten en varios.
- Reemplazo de paisaje de más del 100%, logrado con plantación en el suelo, cubiertas verdes y muros verdes. El verde cubre el 53% de la superficie del terreno [I5a].
- Green Plot Ratio del 110% [I5b].
- Superficie construida del proyecto: 32.332 m² [I5c].

### Singapur: Parkroyal Collection Pickering (WOHA, 2013)
**Qué hicieron:** es un hotel-jardín con terrazas en voladizo escalonadas sobre el podio y "sky gardens" cada cuatro pisos. Usa energía solar, sensores, agua lluvia y agua reciclada para el riego.
- 15.000 m² de sky gardens escalonados [I6a][I6b].
- El verde equivale a más del 200% del área del terreno (autodeclarado: ficha del hotel de 2024) [I6a].

### Singapur: Oasia Hotel Downtown (WOHA, 2016)
**Qué hicieron:** es una torre roja envuelta en una malla de aluminio por la que suben trepadoras. Incluye "sky gardens" abiertos a varias alturas que funcionan como plazas ventiladas.
- Green plot ratio del 1.100%; CityGreen de NParks dice "más del 1.000%" [I7a][I7b].
- 54 especies vegetales: 21 especies de trepadoras en fachada más 33 especies de plantas y árboles [I7a][I7b].
- Malla para trepadoras de unos 25.000 m² según NParks, o 25.490 m² según WOHA [I7a][I7b].

### Singapur: Gardens by the Bay (Supertrees y Cooled Conservatories)
**Qué hicieron:** es un parque en terreno ganado al mar en Marina Bay. Los Supertrees son jardines verticales que además sirven de tomas y chimeneas de aire para los invernaderos. Los conservatorios se enfrían con un sistema de trigeneración alimentado con residuos de poda y deshumidifican con desecante líquido antes de enfriar.
- 18 Supertrees de 25 a 50 m de altura, con más de 162.900 plantas de más de 200 especies [I8a]. Otras fuentes hablan de unas 168.000 plantas.
- Unos 30% menos de energía que un edificio con enfriamiento convencional (autodeclarado en el sitio oficial) [I8b].
- Más de 10,2 millones de visitantes en el año fiscal 2017/18, y unos 45 millones acumulados hasta 2018 [I8c].
- Cloud Forest: 0,8 ha y una cascada de unos 35 m [I8d].

### Singapur: Jewel Changi (Safdie, 2019) y Rain Vortex
**Qué hicieron:** es un domo de vidrio sobre el aeropuerto con un bosque interior en terrazas (Shiseido Forest Valley). Un óculo en el techo deja caer agua lluvia recirculada. El agua refresca el aire y después se reutiliza.
- Cascada interior de 40 m, presentada como la más alta del mundo en 2019. Usa agua lluvia recirculada y alcanza hasta unos 37.850 L/min [I9a][I9b].
- Forest Valley: unos 3.000 árboles y 60.000 arbustos de unas 120 especies, según Wikipedia; es una cifra secundaria [I9a].

### Singapur: Bishan-Ang Mo Kio Park (PUB, NParks, Atelier Dreiseitl; 2012)
**Qué hicieron:** demolieron el canal de hormigón del río Kallang y lo reemplazaron por un río sinuoso de unos 3 km, con orillas de bioingeniería, dentro del parque. Es el proyecto emblema del programa ABC Waters: el parque es a la vez llanura de inundación.
- Un río naturalizado de unos 3 km sustituye al canal recto [I10c]. No encontré la cifra de 2,7 km.
- Biodiversidad +30%, con 66 especies de flores silvestres, 59 de aves y 22 de libélulas (autodeclarado: dossier del premio ASLA 2016, sin línea base pública) [I10a].
- Hoy NParks informa más de 90 especies de aves [I10b]. Hay cifras más altas en fuentes secundarias, sin verificar.

### Singapur: Tree Conservation Areas y Heritage Trees
**Qué hicieron:** hay protección legal del arbolado maduro bajo la Parks and Trees Act, más un registro de árboles patrimoniales elegidos por un panel.
- 2 Tree Conservation Areas, Central y Changi, decretadas el 2-08-1991 [I11a][I11b].
- Dentro de una TCA se protege todo árbol con perímetro mayor a 1 m, también en terreno privado. La tala sin permiso tiene una multa de hasta S$ 50.000 [I11a][I11b].
- Heritage Trees: más de 250 según NParks en 2020; eran 224 en 2014. Por lo general superan los 5 m de perímetro, pero ese valor no es un umbral estricto [I11c].

### Singapur: OneMillionTrees (NParks, 2020–2030)
**Qué hicieron:** es un movimiento para plantar 1 millón de árboles adicionales entre 2020 y 2030 con la comunidad, con foco en zonas industriales y corredores.
- Avance: más de 760.000 árboles según el Informe Anual 2024/25, con 81.000 plantados en ese año fiscal. Eran 800.868 a junio de 2025 según el Straits Times [I12a][I12b].
- NParks proyectó en 2023 llegar a la meta a fines de 2027 [I12c]. No encontré confirmación de que ya se haya alcanzado.
- Advertencia: el conteo no descuenta los árboles perdidos por obras; es una cifra bruta, no neta [I12d].

---

### Milán: Bosco Verticale (Boeri Studio, 2014)
**Qué hicieron:** son dos torres residenciales, de unos 110 y 76 a 80 m, con balcones en voladizo y jardineras profundas. Los árboles se probaron antes en túnel de viento y van anclados a la estructura. La mantención la hacen "jardineros voladores" que bajan con cuerdas.
- 800 árboles, de 3, 6 o 9 m, más unos 4.500 a 5.000 arbustos y unas 15.000 plantas. ArchDaily lo desglosa en 480 árboles grandes o medianos, 300 pequeños, 11.000 perennes y 5.000 arbustos [I13a][I13c].
- El verde equivale a unos 2 ha de bosque sobre 1.500 a 3.000 m² de suelo urbano. Hay otras versiones: 1 ha según Archello y 3 ha según Boeri en Dezeen [I13a][I13c][I13d].
- CO2: unas 30 t/año absorbidas y 19 t/año de O2 según Boeri, citado por CNN; AIPH dice unas 19 t/año de CO2. No hay medición independiente y las cifras no cuadran entre sí [I13b][I13a].
- 1.600 aves y mariposas: es una estimación inicial del proyecto, no un censo. Boeri habla de más de 15 a 20 especies de aves anidando [I13a][I13b].
- Mantención: gastos comunes de unos €63/m²/año, que incluyen calefacción, riego, seguridad y verde. La poda se hace 1 a 4 veces al año desde las fachadas [I13e][I13f].

### Milán: Biblioteca degli Alberi, BAM (Inside Outside / Petra Blaisse; 2018–2019)
**Qué hicieron:** es un parque público de unas 9,5 a 10 ha entre los rascacielos de Porta Nuova. Lo ordena una grilla de senderos y 22 "bosques circulares" de especies distintas, como un herbario urbano.
- Más de 500 árboles en 22 bosques circulares y 135.000 plantas según Google Arts & Culture. Siviaggia da otra versión: 450 árboles de 21 especies y más de 90.000 plantas, de ellas 45.000 bulbos [I14a][I14c].
- Costo de unos €14 millones, con una mantención de al menos €3 millones al año, según Artribune [I14b].

### Copenhague: CopenHill / Amager Bakke (BIG, 2019)
**Qué hicieron:** es una planta de conversión de residuos en energía cuya cubierta es un parque con pista de esquí, sendero y muro de escalada. Infraestructura dura convertida en espacio público verde.
- Cubierta verde de 10.000 m² a 85 m de altura y edificio de 41.000 m² [I15a].
- 440.000 t/año de residuos convertidas en electricidad y calefacción distrital para unos 150.000 hogares [I15a].
- Unos 300 pinos y sauces y 7.000 arbustos (una sola fuente, una cita de la oficina de paisaje) [I15b].

### Barcelona: Superilles o supermanzanas (ISGlobal)
**Qué hicieron:** agrupan 3×3 manzanas del Eixample, sacan el tráfico de paso del interior y recuperan las calles para peatones, verde y juego.
- Modelo del estudio de Mueller et al., *Environment International* 2020: implementar las 503 supermanzanas evitaría 667 muertes prematuras al año (IC95% 235–1.098). El desglose es NO2 291, ruido 163, calor 117, espacios verdes 60 y transporte activo 36 [I16a][I16b].
- Unos 200 días más de esperanza de vida en adultos y un impacto económico de unos €1.700 millones al año [I16a][I16b].
- Advertencia: es una proyección de un modelo de evaluación de impacto en salud, no un resultado observado.
- ΔT medido en supermanzanas: [no verificado]; no encontré mediciones.

### Medellín: Corredores Verdes (2016–2019)
**Qué hicieron:** convirtieron bandejones y orillas de 18 vías y 12 quebradas en 30 corredores arborizados y conectados, con unos 20 km de rutas con sombra [I17b]. Los mantienen jardineros formados en barrios vulnerables.
- Premio Ashden 2019 en la categoría "Cooling by Nature" [I17a].
- Temperatura: baja de 2 a 3 °C "en algunos lugares" según Ashden; el alcalde habló de "más de 2 °C". No encontré un estudio primario con la metodología de medición [I17a][I17b].
- Plantación: 8.300 árboles y palmas de 72 especies y 353.765 arbustos según la ficha Ashden de 2019. Telemedellín (2019) informa 8.800 árboles y palmas [I17a][I17c].
- Inversión de COP 49.091 millones, unos US$ 16 a 17 millones al tipo de cambio de 2019, según Telemedellín [I17c].

### Seúl: Cheonggyecheon (2003–2005)
**Qué hicieron:** demolieron una autopista elevada y descubrieron el arroyo que corría bajo ella, creando un corredor de 5,8 km con parque lineal. Ojo: el caudal se mantiene en gran parte con agua bombeada (del río Han y de napas), lo que tiene un costo operativo [cifra de costo: no verificado].
- Temperatura de 3,3 a 5,9 °C más baja junto al arroyo que en una vía paralela a 4 a 7 cuadras [I18].
- Biodiversidad +639% entre 2003 y 2008. Las especies pasaron de 62 a 308 en plantas, de 4 a 25 en peces, de 6 a 36 en aves y de 15 a 192 en insectos [I18].
- Material particulado: −35%, de 74 a 48 µg/m³ [I18].
- Costo total de unos US$ 380 millones, de los cuales unos US$ 120 millones fueron paisaje. Mantener segura la autopista habría costado unos US$ 90 millones [I18]. La cifra de US$ 281 millones viene de una fuente débil: [no verificado].
- Unos 64.000 visitantes diarios en promedio [I18].

### París: Cours Oasis (patios escolares, desde 2018)
**Qué hicieron:** cambian el asfalto de los patios por suelos permeables, árboles, vegetación y fuentes. Los patios abren al barrio fuera del horario escolar y sirven de refugio climático. Lo cofinanció el fondo europeo UIA a través del proyecto OASIS.
- 10 patios piloto con evaluación climática antes y después, hecha por Météo-France y el instituto de energía de París (ESPCI/LIED) con estaciones meteorológicas en los patios [I19a].
- 203 patios Oasis a enero de 2025, según la Ciudad de París [I19b].
- ΔT medido en los patios: [no verificado]. No encontré los resultados publicados de Météo-France y ESPCI. Hay un estudio de microclima de un patio piloto en arXiv, pero no revisé sus cifras [I19c].

### Bosques Miyawaki (método, evidencia y críticas)
**Qué hacen:** es plantación muy densa de especies nativas, típicamente 3 plantas por m² y a veces 3 a 5, sobre suelo muy enmendado, con riego y desmalezado los primeros 2 a 3 años.
- Densidad típica de unas 3 plantas/m²: no la verifiqué en una fuente primaria; es la que repite la literatura de divulgación.
- Morales et al. (2026, *Journal of Applied Ecology*) revisaron 51 documentos. El crecimiento "10 veces más rápido" quedó como parcialmente respaldado, y podría deberse a la preparación del suelo, el riego y la mantención más que al método. Las promesas de biodiversidad, carbono, autosuficiencia y costo-eficiencia quedaron como evidencia débil o nula [I20a].
- "30 veces más denso": [no verificado].
- Ensayo de Natural England (Reino Unido): 79% de supervivencia en parcelas Miyawaki contra 47% en las de comparación, durante la sequía de 2022. Es un resultado interino publicado en un blog del gobierno [I20b].
- Crítica ecológica: el dosel denso y uniforme sombrea el sotobosque y frena hierbas y arbustos [I20a].

---

### Lecciones de diseño para el generador procedural

1. **Medir el verde en relación al terreno, no en "decoración".** El parámetro central puede ser el Green Plot Ratio o el reemplazo de paisaje: el área verde (con su índice de área foliar) dividida por el área del terreno. Las metas de referencia salen de LUSH: 100% del terreno en zonas densas y GnPR de 3 a 4 según la intensidad, con más del 1.000% como extremo icónico en Oasia. Que al menos el 40% sea softscape permanente, para que el verde no se resuelva solo con maceteros [I1][I2][I7].
2. **Combinar tipologías en capas, no elegir una.** Los casos que mejor funcionan apilan suelo, podio, terraza intermedia, fachada y cubierta (Kampung, Pickering, Oasia) o mezclan verde con agua (Bishan, Cheonggyecheon, Jewel). Para el generador conviene un "kit" por edificio con proporciones configurables: cubierta verde, sky garden cada N pisos, fachada con trepadoras y patio permeable.
3. **El agua es la que más enfría, pero tiene un costo de operación.** El mayor ΔT medido viene de un corredor de agua más vegetación: 3,3 a 5,9 °C en Cheonggyecheon. Ese caudal se bombea, y en Santiago, con su déficit hídrico, el agua visible tiene que ser agua lluvia, agua gris o un cauce real como el Mapocho o un canal, nunca agua potable. Cada pieza de agua del generador debería llevar un "costo de agua" anual.
4. **Las trepadoras rinden más que los árboles en altura.** Oasia llega a más del 1.000% de GnPR con trepadoras sobre malla y jardineras en las sky terraces, mientras que el Bosco Verticale necesitó árboles probados en túnel de viento, jardineras profundas, estructura reforzada y mantención con escaladores, con gastos comunes de unos €63/m²/año. En el generador, el árbol en altura debería ser un elemento escaso y caro, y la fachada de trepadoras el elemento masivo [I7][I13].
5. **Cuidado con los cálculos de CO2: son pequeños y suelen ser autodeclarados.** Las 19 a 30 t de CO2 al año del Bosco Verticale equivalen a las emisiones de pocos autos. El aporte climático real del verde urbano está en el enfriamiento, la salud, el agua lluvia y la biodiversidad, más que en el secuestro de carbono. La lección para NETEO: el "neteo" de carbono tiene que venir sobre todo de energía, transporte y materiales, y el verde mostrarse por sus cobeneficios. Superilles es el ejemplo: el modelo atribuye solo 60 de las 667 muertes evitadas al verde, y la mayoría a NO2, ruido y calor [I13][I16].
6. **Para corredores, conectar antes que concentrar.** Medellín (30 corredores con 2 a 3 °C menos en algunos tramos) y Bishan (+30% de biodiversidad, autodeclarado) muestran que una red continua de sombra y hábitat que siga vías y cauces rinde más que un parque aislado. El generador debería tratar los ejes viales y los cauces como "ejes verdes" de grafo, con continuidad medible [I10][I17].
7. **Proteger antes de plantar.** Singapur protege todo árbol de más de 1 m de perímetro en sus TCA y suma Heritage Trees al registro, porque un árbol maduro no se reemplaza con 10 plantines. El conteo de OneMillionTrees es bruto y no descuenta árboles perdidos. El generador debería penalizar la tala de árboles existentes por sobre los que se plantan [I11][I12].
8. **Hay que presupuestar mantención y manejo de plagas desde el día uno.** BAM cuesta unos €3 millones al año de mantención sobre €14 millones de inversión, y en Miyawaki la ventaja de crecimiento parece venir del riego y el cuidado, no del método. El verde denso con agua estancada también trae mosquitos: no encontré cifras para estos casos, pero Singapur lo controla con normativa sanitaria. Las piezas del generador deberían llevar un "OPEX verde" estimado y un indicador de riesgo de agua estancada [I14][I20].

---

### Lo que no se pudo verificar
- El ahorro de 30% de energía en Gardens by the Bay aparece solo en su propio sitio; no hay estudio independiente.
- No hay ΔT medido publicado para Superilles ni para Cours Oasis (se esperaban datos de Météo-France y ESPCI).
- El −2 °C de Medellín no tiene estudio primario con metodología; viene de Ashden y del alcalde.
- El costo de US$ 281 millones de Cheonggyecheon no aparece en fuentes confiables; la Landscape Performance Series da unos US$ 380 millones.
- No encontré cifras de mosquitos ni de consumo de agua de riego del Bosco Verticale.
- La densidad de 3 plantas/m² de Miyawaki no la confirmé en una fuente primaria.

### Fuentes
I1. URA, circular LUSH 2.0 (DC14-12): https://www.ura.gov.sg/guidelines/archived-circulars/dc14-12/
I2. URA, circular LUSH 3.0 (DC17-06): https://www.ura.gov.sg/guidelines/archived-circulars/dc17-06/
I3. URA, circular de 2009 (DC09-09): https://www.ura.gov.sg/guidelines/archived-circulars/dc09-09/
I4. URA, manual residencial, sección Greenery: https://www.ura.gov.sg/guidelines/development-control/development-control-handbooks/residential/flats-condominiums/greenery/
I5. Kampung Admiralty:
   - I5a. Biophilic Cities: https://biophiliccities.org/case-study-kampung-admiralty
   - I5b. Henning Larsen: https://henninglarsen.com/projects/kampung-admiralty
   - I5c. ULI: https://knowledge.uli.org/de-de/case-studies/2023/kampung-admiralty
I6. Parkroyal Collection Pickering:
   - I6a. Ficha del hotel (2024): https://visitsingapore.com/content/dam/mice2-0/venues/parkroya-collection-pickering/PARKROYAL-COLLECTION-Pickering_Sustainable-and-Green-Features_Jan-2024.pdf
   - I6b. Wikipedia: https://en.wikipedia.org/wiki/Parkroyal_Collection_Pickering
I7. Oasia Hotel Downtown:
   - I7a. NParks CityGreen #15: https://www.nparks.gov.sg/-/media/cuge/ebook/citygreen/cg15/cg15_10.pdf
   - I7b. World-Architects (WOHA): https://world-architects.com/en/projects/view/oasia-hotel-downtown
I8. Gardens by the Bay:
   - I8a. Supertree Grove: https://www.gardensbythebay.com.sg/supertreegrove
   - I8b. Sustainability: https://www.gardensbythebay.com.sg/sustainability
   - I8c. Informe Anual 2018: https://www.gardensbythebay.com.sg/content/dam/gbb-2021/documents/annual-reports/gbtb-annual-report-2018.pdf
   - I8d. Wikipedia: https://en.wikipedia.org/wiki/Gardens_by_the_Bay
I9. Jewel Changi:
   - I9a. Wikipedia: https://en.wikipedia.org/wiki/Jewel_Changi_Airport
   - I9b. Changi Airport: https://www.changiairport.com/corporate/media-centre/changijourneys/the-airport-never-sleeps/behind-the-rain-vortex.html
I10. Bishan-Ang Mo Kio Park:
    - I10a. ASLA 2016: https://www.asla.org/2016awards/169669.html
    - I10b. NParks: https://www.nparks.gov.sg/visit/parks/bishan-ang-mo-kio-park
    - I10c. NParks CityGreen #5: https://www.nparks.gov.sg/-/media/cuge/ebook/citygreen/cg5/cg5_09.pdf
I11. Conservación de árboles en Singapur:
    - I11a. NParks Tree Conservation: https://nparks.gov.sg/trees/learn/tree-conservation
    - I11b. NParks TCA: https://nparks.gov.sg/gardens-parks-and-nature/tree-conservation-areas
    - I11c. NParksBuzz 2020: https://www.nparks.gov.sg/nparksbuzz/issue-45-vol-2-2020/lifestyle/recreation-and-activities/stories-behind-our-new-heritage-trees
I12. OneMillionTrees:
    - I12a. NParks, Informe Anual 2024-25: https://www.nparks.gov.sg/portals/annualreport/assets/pdf/NParks%20Annual%20Report%202024-2025.pdf
    - I12b. Straits Times vía NTU: https://www3.ntu.edu.sg/CorpComms2/Documents/2025/08_Aug/ST_250804_verge.pdf
    - I12c. NParks 2023: https://nparks.gov.sg/news/2023/4/more-than-half-a-million-trees-planted-with-the-community
    - I12d. MND: https://www.mnd.gov.sg/newsroom/speeches/view/written-answer-by-ministry-of-national-development-on-the-impact-of-onemilliontrees-movement-when-trees-are-lost-from-redevelopment-or-infrastructure-works
I13. Bosco Verticale:
    - I13a. AIPH: https://aiph.org/wp-content/uploads/2020/12/AIPH_Case-Studies_Bosco-Verticale_FINAL.pdf
    - I13b. CNN: https://amp.cnn.com/cnn/style/article/riba-vertical-forest-stefano-boeri
    - I13c. ArchDaily: https://www.archdaily.com/777498/bosco-verticale-stefano-boeri-architetti
    - I13d. Dezeen: https://www.dezeen.com/2025/01/20/bosco-verticale-stefano-boeri-21st-century-architecture/
    - I13e. World-Architects, "An Expensive Forest": https://www.world-architects.com/nl/architecture-news/number/an-expensive-forest
    - I13f. Euronews: https://www.euronews.com/green/2021/12/25/flying-gardeners-defy-gravity-to-keep-milan-s-vertical-forest-alive
I14. Biblioteca degli Alberi:
    - I14a. Google Arts & Culture: https://artsandculture.google.com/partner/library-of-trees
    - I14b. Artribune: https://www.artribune.com/progettazione/architettura/2018/10/nasce-la-biblioteca-degli-alberi-di-milano-ecco-le-immagini/
    - I14c. Siviaggia: https://siviaggia.it/idee-di-viaggio/biblioteca-degli-alberi-milano-parco-innovativo/301876/
I15. CopenHill:
    - I15a. BIG: https://big.dk/projects/copenhill-2391
    - I15b. PMI: https://www.pmi.org/learning/library/peak-energy-11921
I16. Superilles:
    - I16a. ISGlobal: https://www.isglobal.org/en/-/el-proyecto-original-de-las-supermanzanas-podria-evitar-cerca-de-700-muertes-prematuras-anuales-en-barcelona
    - I16b. Mueller et al. 2020 (PubMed): https://pubmed.ncbi.nlm.nih.gov/31515043/
I17. Corredores Verdes de Medellín:
    - I17a. Ashden: https://ashden.org/winners/alcaldia-de-medellin/
    - I17b. WEF: https://www.weforum.org/stories/2021/08/colombias-medellin-plants-green-corridors-to-beat-rising-heat/
    - I17c. Telemedellín: https://telemedellin.tv/corredores-verdes-medellin-3/319329/
I18. Cheonggyecheon, Landscape Performance Series: https://landscapeperformance.org/node/382
I19. Cours Oasis:
    - I19a. EEA Climate-ADAPT: https://climate-adapt.eea.europa.eu/en/metadata/case-studies/paris-oasis-schoolyard-programme-france
    - I19b. Ciudad de París: https://www.paris.fr/pages/les-cours-oasis-7389
    - I19c. arXiv 2408.07284: https://arxiv.org/abs/2408.07284
I20. Bosques Miyawaki:
    - I20a. Mongabay (2026), sobre Morales et al.: https://news.mongabay.com/2026/05/popular-miyawaki-reforestation-method-lacks-evidence-study-finds/
    - I20b. Natural England: https://naturalengland.blog.gov.uk/2024/09/19/testing-the-miyawaki-method-in-our-urban-greenspaces/


---

## Parte C. Casos chilenos y costos de referencia

Investigación de escritorio hecha el 05-12-2026 para el hackathon NETEO. Todas las cifras vienen de la fuente que se cita entre corchetes [n]. Lo que no se pudo confirmar va marcado como **[no verificado]**. Las cifras marcadas como **(cálculo propio)** son divisiones simples hechas por nosotros a partir de datos de la fuente. **(estimado: conversión desde X)** quiere decir que no se encontró una fuente chilena y que se convirtió una cifra internacional.

**Supuestos de conversión** (aproximados; verificarlos antes de presentar):
- 1 UF ≈ $41.450 CLP. Es el valor de diciembre de 2026 según uf-hoy [C30], dentro del rango de $41.446 a $41.502. No se contrastó con la tabla del SII [C31].
- 1 USD ≈ $950 CLP y 1 EUR ≈ $1.100 CLP. **[no verificado]**: son supuestos de trabajo y no se buscó el tipo de cambio oficial del día.
- 1 ft² = 0,0929 m², así que USD/ft² × 10,76 = USD/m².

---

### Casos chilenos

#### Parque Kaukari (Copiapó, Atacama)
- **Qué es:** parque fluvial en la ribera del río Copiapó, diseñado por Teodoro Fernández Arquitectos (Premio Nacional de Arquitectura 2014). Además de parque, es una obra hidráulica que protege de inundaciones a las zonas residenciales [C1][C2].
- **Superficie:** la 1ª etapa tiene 3,8 ha y se abrió en diciembre de 2014. La 2ª tiene 11 ha y se inauguró en enero de 2018. El MINVU da para el proyecto total unas 58 a 60 ha [C1]. Otra fuente habla de recuperar 160 ha de ribera, de las cuales 54 serían áreas verdes [C2]. La 3ª etapa A incluye un rediseño fluvial [C4].
- **Costo:** la 1ª fase (desde el acceso sur hasta el puente La Paz) costó $4.642 millones según La Tercera, en una nota antigua cuyo año no se precisa [C3]. La 3ª etapa A tiene un presupuesto de $4.960 millones (DIPRES 2025; se asume que la tabla está en miles de pesos) y llevaba 45,8 % ejecutado [C4]. Desde 2018 el parque recibe cerca de $900 millones al año del Programa de Conservación del MINVU [C5]. **No se encontró un costo total consolidado verificado.**
- **Premios:** Premio PAU 2020 a Mejor Espacio Público de escala comunal [C2]. Según el MINVU (abril de 2026), obtuvo el 1er lugar en un certamen internacional de parques urbanos en México [C5].
- **Uso para NETEO:** es el referente chileno de un parque que también funciona como infraestructura de mitigación de crecidas en clima árido.

#### Mapocho 42K (corredor del río Mapocho, Santiago)
- **Qué es:** cicloparque y paseo continuo por la ribera del Mapocho que atraviesa varias comunas. El nombre alude a unos 42 km de recorrido proyectado.
- **Cifras:** la SUBDERE financió con un crédito de $4.700 millones un tramo de 3,16 km en Vitacura, entre los puentes Centenario y Lo Curro [C6][C7]. Vitacura dijo que con ese tramo completa el 60 % de los 10 km que le corresponden [C7]. En otro momento (fecha no precisada) había 9 km continuos entre Santiago, Quinta Normal y Providencia, más 6,8 km en segmentos sueltos, en total 15,8 km [C8]. **El avance actual al km no está verificado.**
- **Costo por km:** unos $1.490 millones por km en el tramo de Vitacura (cálculo propio: 4.700 / 3,16).
- **No confundir** con el proyecto "Mapocho Pedaleable", que es otro: más de $6.000 millones para 5,4 km, con FNDR [C9].

#### Parque de la Familia (ex Parque Fluvial Renato Poblete, Quinta Normal)
- **Qué es:** parque en la ribera sur del Mapocho, entre los puentes Bulnes y La Máquina. Se inauguró en 2015 y se le cambió el nombre el 9 de abril de 2019 [C10].
- **Superficie:** unas 20 ha [C10][C11]. La Tercera habla de 13 ha, probablemente por otra forma de medir [C12]. Tiene una laguna artificial de unos 25.000 m² [C13] y tres zonas de juegos de agua con chorros [C12].
- **Costo:** inversión de $25.900 millones en pesos de 2019 [C11]. Eso da unos $129.500 por m², alrededor de 3,1 UF/m² (cálculo propio).
- **Playa artificial:** **[no verificado]**. Ninguna fuente revisada menciona una playa; lo que hay es una laguna y juegos de agua.
- **Proyecto vecino:** el Parque Mapocho Río tiene 52 ha y 9 km, costó más de $115.000 millones y abrió completo el 04-03-2025, con dos lagunas [C14][C15]. Eso son unos $221.000 por m², alrededor de 5,3 UF/m² (cálculo propio).

#### Obras de Elemental (Alejandro Aravena)
- **Quinta Monroy (Iquique, 2003–2004):** reubicó a 93 familias de un campamento en un terreno de unos 5.000 m² del centro. Con un subsidio de unas 300 UF por familia (~US$7.500 de la época) se pagó el terreno, la urbanización y la construcción. El modelo es la "media casa" que cada familia amplía por su cuenta [C16][C17].
- **Villa Verde (Constitución, 2012–2013):** 484 viviendas encargadas por Arauco. Cada casa parte con 56,88 m² y puede crecer hasta 85,1 m². El financiamiento fue de unos USD 13 millones del MINVU [C18][C19].
- **Plan PRES Constitución (2010):** plan maestro de reconstrucción sostenible después del terremoto 8,8 y el tsunami del 27-02-2010. Lo hicieron Elemental, Arup y otros [C20]. Su pieza central es el **Parque Fluvial de Constitución**, que usa un **bosque de mitigación** como barrera vegetal frente al tsunami:
  - La 1ª etapa se inauguró en 2019, con 7 ha y casi $8.000 millones [C21].
  - La 2ª etapa fue confirmada por el MINVU en noviembre de 2026: 5,1 ha y $7.548 millones, con bosque de mitigación incluido [C22]. Eso da unos $148.000 por m², alrededor de 3,6 UF/m² (cálculo propio; incluye todo el espacio público, no solo el bosque).
  - La literatura critica que las medidas de mitigación del PRES no son vinculantes [C23].

#### Techos y fachadas verdes en Santiago
- **Edificio Consorcio (Las Condes, Enrique Browne y Borja Huidobro, 1990–1993):** es el ejemplo más emblemático de fachada vegetal en Chile. Una tesis de la U. de Chile sobre muros verdes colgantes como doble piel, que toma este edificio como caso, plantea ahorros de energía que en algunos casos se acercan al **50 %** del consumo [C24]. *Esta es la estimación de la tesis, no una medición publicada por el edificio.* Que el edificio tenga además un techo verde **[no verificado]**.
- **Estudios de efecto térmico:** hay una tesis de la U. de Chile que modela techos y fachadas vegetales y concluye que la capa vegetal aporta gran parte de la aislación [C25]. **No se encontró un estudio de la PUC con un ΔT medido en Santiago [no verificado].** Como referencia internacional, un techo verde en la UNAM (Ciudad de México) bajó **4,03 °C** la temperatura interior media diaria, y en Mexicali se midió un **46 %** menos de energía para enfriar [C24].
- **Normativa:** el MINVU presentó un decreto que fomenta los techos verdes en edificios, "la quinta fachada" [C26]. El número del decreto, la fecha y el incentivo exacto **[no verificado]**. CEDEUS publicó una propuesta de política de techos y muros verdes, pero el enlace devolvió 404 y no se pudo leer.
- **Centro cultural o mall con techo verde:** **[no verificado]**, no se encontraron fuentes en el tiempo disponible.

#### Arbolado urbano y desigualdad verde (Santiago)
- **Áreas verdes públicas por habitante** (MMA, 6º Reporte del Estado del Medio Ambiente, 2021): Vitacura tiene 18,67 m²/hab, Lo Barnechea 15,21 y Providencia 14,94. Las tres están entre las cinco comunas con más áreas verdes del país y entre las diez de mayores ingresos [C27]. La referencia de la OMS que suele citarse es de 9 m²/hab.
- **Cobertura arbórea:** según la U. Mayor (citada por The Clinic, 2019), Lo Barnechea, Vitacura, Las Condes, La Reina, Providencia y Ñuñoa concentran más del 43 % de la vegetación de Santiago en cerca del 21 % de su superficie. Vitacura y La Reina superan el 50 % de cobertura arbórea, mientras Lo Espejo y San Ramón no llegan al 5 % [C28]. Vitacura tiene 4.400 m² de árboles por hectárea y San Ramón 380, unas 11 veces menos [C29].
- **Accesibilidad:** el 74,1 % de los habitantes de Vitacura tiene un área verde a menos de 300 m, contra el 45,3 % en San Miguel [C27].
- **Número total de árboles en Providencia y Vitacura:** **[no verificado]**.
- **Atención:** algunas notas de prensa presentan las cifras de 18,67 y 14,94 como "árboles por habitante". En realidad son m² de área verde por habitante.

#### Ley 21.202 de Humedales Urbanos (enero de 2020)
- **Qué es:** ley que protege los humedales urbanos. Se declaran por resolución del MMA, de oficio o a pedido de un municipio, y quedan reconocidos en los instrumentos de planificación territorial [C32].
- **Cifra:** con la declaración del Río Maipo de Melipilla (Diario Oficial, 16-09-2025) se llegó a **135 humedales urbanos declarados** en el país. El de Melipilla, con **2.321 ha**, es el más grande protegido por esta ley [C33]. **El conteo a diciembre de 2026 no está verificado.** En 2025 siguieron llegando solicitudes: en la RM, Quilicura fue reconocido en abril de 2025, y el Río Mapocho en Lo Barnechea y Aculeo estaban en trámite [C32].

#### Programa de Arborización Urbana de CONAF ("Un Chileno, Un Árbol" / "+Árboles")
- **Qué es:** programa de CONAF que empezó en 2010 y entrega plantas gratis a municipios, organizaciones y personas, priorizando las comunas vulnerables [C34][C35].
- **Cifras:** la meta original de 17 millones se cumplió en 2017. Para 2019 se habían superado los 18 millones, y en 2021 iban casi 19,5 millones de árboles y arbustos entregados. CONAF tiene 30 viveros con capacidad para unos 4 millones de plantas al año [C34]. Solo en 2018 se entregaron 745.523 ejemplares [C36]. CONAF estima que entre el 85 % y el 90 % se planta [C34]. El presupuesto cayó de unos $5.800 millones en 2014 a $1.516 millones en 2019 [C37].
- **"+Árboles para Chile" como nombre oficial:** **[no verificado]**. El nombre que aparece en la Ley de Presupuestos 2026 es "Programa de Arborización Urbana" [C34].
- **Plan de arbolado del MINVU o de la RM:** en 2023 se anunció la plantación de 30.000 árboles nativos en la capital, 3.000 de ellos en el eje Alameda–Providencia [C38]. También existe un plan para dar sombra a 34 comunas de la RM [C39], cuyo detalle **[no verificado]**.

#### Parque Metropolitano de Santiago (Parquemet, cerro San Cristóbal)
- **Superficie:** más de 700 ha según una resolución de 2023 [C40]. Otras fuentes dan entre 722 y 737 ha, según el año y lo que cuentan.
- **Visitas:** unos **5,5 millones al año** según el MINVU [C41]. Un informe de 2015 hablaba de unos 4 millones.
- **Novedades:** la ampliación Parque Metbicentenario suma 9,5 ha, de las cuales 2,3 ha son de "Chile Nativo" [C41]. En noviembre de 2025 se inauguró un área de bosque nativo plantada con la técnica japonesa Miyawaki [C42].

---

### Costos

Están en CLP con IVA cuando la fuente lo indica. El valor central es un punto medio razonable para el simulador, no un dato de la fuente.

| Ítem | Unidad | Rango CLP | Valor central | Fuente | Año | Nota |
|---|---|---|---|---|---|---|
| Techo verde extensivo | m² instalado | 100.000 – 205.000 | 150.000 | [C43][C44] | 2024–25 | **Estimado: conversión desde EE. UU.** (USD 10–20/ft² = USD 108–215/m²). No se encontró precio chileno de proveedores. Baja con la escala: según MPCA, hasta 3 veces más barato entre 1.000 y 20.000 ft² [C45] |
| Techo verde intensivo | m² instalado | 205.000 – 410.000 | 300.000 | [C43][C44] | 2024–25 | **Estimado: conversión desde EE. UU.** (USD 20–40/ft²) |
| Mantención techo verde extensivo | m²/año | 1.000 – 20.000 | 8.000 | [C43][C45] | 2024–25 | **Estimado: conversión desde EE. UU.** (USD 0,10–2/ft²/año) |
| Muro verde / jardín vertical (natural) | m² instalado | 88.000 – 495.000 | 290.000 | [C46] | 2025 | **Estimado: conversión desde España** (80–450 €/m², media 265 €/m²). En Chile solo hay precios de paneles artificiales del retail (Sodimac, $7.000–$53.000 por panel) |
| Pavimento permeable / adocésped | m² (solo material) | ~15.000 | 15.000 | [C47] | 2026 | Cálculo propio: adocésped de 30,1×44,9 cm a $2.090 la unidad (Easy) × ~7,4 unidades/m². **Falta base, cama drenante e instalación [no verificado]** |
| Plantación de árbol urbano (con suministro) | unidad | — | **[no verificado]** | — | — | No se encontró precio unitario en Mercado Público. Para sacarlo hay que revisar el cuadro de ofertas de licitaciones municipales de "plantación/arbolado" |
| Árbol nativo de vivero (quillay, peumo, 30 cm) | unidad | 3.990 – 4.190 | 4.100 | [C48] | ~2025 | Precio retail de Sodimac para plantas pequeñas. Un ejemplar urbano grande (2–3 m) cuesta mucho más **[no verificado]**. CONAF entrega plantas gratis a municipios y organizaciones [C35] |
| Mantención de áreas verdes municipales | m²/mes | 135 – 224 | 180 | [C49][C50] | 2018–2021 | Cálculos propios: el informe UC da un promedio nacional de $1.625/m²/año, o sea ~$135 al mes [C49]. La concesión de La Serena paga $234,5 MM al mes por ~1,05 MM m², o sea ~$224 [C50]. En el Gran Santiago se paga más **[no verificado]** |
| Parque o espacio público MINVU (estándar del programa) | m² construido | 166.000 – 228.000 (4–5,5 UF) | 197.000 | [C51][C52] | 2023–2025 | Rango de calidad que exige la convocatoria de Espacios Públicos del MINVU: 3,8–4,5 UF/m² en 2023 y 4–5,5 UF/m² en 2025 |
| Parque urbano grande (casos reales) | m² | 129.500 – 221.000 | 150.000 | [C11][C14][C22] | 2019–2026 | Cálculos propios: Parque de la Familia ~$129.500/m², Parque Fluvial de Constitución etapa 2 ~$148.000/m² y Parque Mapocho Río ~$221.000/m² |
| Ciclopaseo ribereño (Mapocho 42K) | km | ~1.490 MM | 1.490 MM | [C6][C7] | 2022–2023 | Cálculo propio: $4.700 MM / 3,16 km |
| Riego por goteo (instalación) | m² | 2.000 – 4.000 | 3.000 | [C53] | ~2025 | Cronoshare Chile: un ejemplo de 25 m² cuesta $100.000. Un kit retail de 40–50 m cuesta $16.000–$47.000 [C54] |
| Jardín de lluvia / biozanja | m² | 31.000 – 410.000 | 60.000 | [C55][C56] | 2008–2024 | **Estimado: conversión desde EE. UU.** Jardín de lluvia simple en Chicago: USD 3–4/ft² (~USD 32–43/m²). Bioinfiltración con estructuras: USD 10–40/ft². Florida: USD 3–15/ft² |
| Panel solar fotovoltaico (residencial) | kWp instalado | 1.000.000 – 4.000.000 | 1.500.000 | [C57][C58][C59] | 2024–2026 | Con compra agregada, el programa Casa Solar llegó a $1.256.520 por kWp. El estudio del Ministerio de Energía con GIZ da un máximo de USD 2.668/kWp para sistemas de 1–5 kWp. Desglose del costo: paneles 33 %, materiales eléctricos 28 %, instalación 24 % e inversor 15 % |
| Estanque de aguas lluvia | m³ (1.000 L) | 100.000 – 160.000 | 140.000 | [C60] | 2026 | Estanque tricapa de 1.000 L en el retail (Easy y Paris). No incluye canaletas, filtro ni bomba |
| Agua potable + alcantarillado, Gran Santiago | m³ | ~1.200 – 1.470 | 1.300 | [C61][C62] | 2026 | **Estimado:** es el valor implícito de una boleta de $18.000–$22.000 por 15 m³ al mes (cuantomecuesta), cargo fijo incluido. El valor oficial por m³ del sistema Gran Santiago está en el Decreto 47/2025 (Diario Oficial, 22-08-2025) y **no se extrajo [no verificado]**. En el verano hay un cargo de sobreconsumo más alto |

---

### Fuentes

C1. MINVU (12-01-2018). *Minvu inaugura segunda etapa del parque más grande de la Región de Atacama.* https://www.minvu.gob.cl/noticia/minvu-inaugura-segunda-etapa-del-parque-mas-grande-de-la-region-de-atacama/
C2. Pauta (20-12-2020). *Proyecto Parque Kaukari, premios PAU.* https://www.pauta.cl/ciudad/2020/12/20/proyecto-parque-kaukari-copiapo-premios-pau.html
C3. La Tercera. *Copiapó: primera etapa del Parque Kaukari abrirá al público antes de fin de año.* https://www.latercera.com/diario-impreso/copiapo-primera-etapa-del-parque-kaukari-abrira-al-publico-antes-de-fin-de-ano/
C4. DIPRES. *Informe de ejecución de inversiones MINVU* (Kaukari 3ª etapa A). https://www.dipres.gob.cl/597/articles-407746_doc_pdf.pdf
C5. MINVU (10-04-2026). *Parque Urbano Kaukari obtiene el 1° lugar en certamen internacional de parques urbanos de México.* https://www.minvu.gob.cl/noticia/parque-urbano-kaukari-obtiene-el-1-lugar-en-certamen-internacional-de-parques-urbanos-de-mexico/
C6. SUBDERE. *Vitacura anuncia nuevo tramo del proyecto Mapocho 42K con recursos del programa.* https://www.subdere.gov.cl/sala-de-prensa/vitacura-anuncia-nuevo-tramo-del-proyecto-mapocho-42k-con-recursos-del-programa-de
C7. BioBioChile (21-12-2022). *Vitacura anuncia nuevo tramo de 3,16 km del Mapocho 42K.* https://www.biobiochile.cl/noticias/nacional/region-metropolitana/2022/12/21/amp/municipalidad-de-vitacura-anuncia-nuevo-tramo-de-316-kilometros-del-mapocho-42k.shtml
C8. Pauta (21-04-2025). *Mapocho 42K: el renacer del río como columna verde de Santiago.* https://www.pauta.cl/actualidad/2025/04/21/mapocho-42k-el-renacer-del-rio-como-columna-verde-de-santiago.html
C9. La Tercera. *Costo del Mapocho Pedaleable definitivo llegará a los 6 mil millones.* https://www.latercera.com/noticia/costo-del-mapocho-pedaleable-definitivo-llegara-los-6-mil-millones/
C10. Wikipedia. *Parque de la Familia.* https://en.wikipedia.org/wiki/Parque_de_la_Familia
C11. Emol (27-01-2021). *Parque Mapocho Río.* https://www.emol.com/noticias/Nacional/2021/01/27/1010496/Parque-Mapocho-Rio.html
C12. La Tercera, Finde. *Todas las razones por las que tienes que conocer el increíble Parque de la Familia.* https://www.latercera.com/finde/noticia/todas-las-razones-por-las-que-tienes-que-conocer-el-increible-parque-de-la-familia/
C13. En Cancha (17-05-2026). *El gigantesco pulmón verde de la RM que tiene una laguna de 25.000 m².* https://www.encancha.cl/enlahora/panoramas/2026/05/17/ideal-para-visitar-en-otono-el-gigantesco-pulmon-verde-de-la-rm-que-tiene-una-laguna-de-25000-m-y-entrada-a-costo-0/
C14. MINVU (04-03-2025). *Gobierno entrega Parque Mapocho Río a la ciudadanía.* https://www.minvu.gob.cl/noticia/gobierno-entrega-parque-mapocho-rio-a-la-ciudadania-tras-inauguracion-de-ultima-etapa-en-cerro-navia
C15. CNN Chile. *Inauguran Parque Mapocho Sur.* https://www.cnnchile.com/pais/inauguran-parque-mapocho-sur/
C16. Wikipedia. *Quinta Monroy.* https://en.wikipedia.org/wiki/Quinta_Monroy
C17. Engineering for Change. *ELEMENTAL Quinta Monroy.* https://www.engineeringforchange.org/solutions/product/elemental-quinta-monroy/
C18. ArchDaily. *Villa Verde Housing / ELEMENTAL.* https://www.archdaily.com/447381/villa-verde-housing-elemental
C19. Arquitectura Viva. *Viviendas Villa Verde, Constitución.* https://arquitecturaviva.com/obras/viviendas-villa-verde
C20. Holcim Foundation. *Sustainable post-tsunami reconstruction master plan.* https://www.holcimfoundation.org/projects/sustainable-post-tsunami-reconstruction-master-plan
C21. MINVU (08-04-2019). *Ministro inaugura primera etapa del Parque Fluvial de Constitución.* https://www.minvu.gob.cl/noticia/agenda-ministerial/ministro-de-vivienda-y-urbanismo-inaugura-primera-etapa-del-parque-fluvial-de-constitucion/
C22. MINVU (20-11-2026). *Ministro Poduje confirma ejecución de etapa pendiente del Parque Fluvial de Constitución.* https://www.minvu.gob.cl/noticia/ministro-poduje-confirma-ejecucion-de-etapa-pendiente-del-parque-fluvial-de-constitucion/
C23. Revista de Urbanismo (U. de Chile). *Intervenciones en paisajes urbanos residuales en el contexto del proceso de reconstrucción.* https://revistaurbanismo.uchile.cl/index.php/RU/article/download/36172/38289
C24. Repositorio U. de Chile. Tesis sobre muros verdes colgantes y el Edificio Consorcio. https://repositorio.uchile.cl/handle/2250/130221. Los datos de México salen de una tesis de la UNAM: https://ru.dgb.unam.mx/bitstream/20.500.14330/TES01000806431/3/0806431.pdf
C25. Repositorio U. de Chile. *Efectos del uso de techos y fachadas vegetales en el comportamiento térmico de edificios.* https://repositorio.uchile.cl/handle/2250/130298
C26. CNN Chile. *Ministro de Vivienda y Urbanismo presentó nuevo decreto que fomenta la construcción de techos verdes en edificios.* https://www.cnnchile.com/pais/ministro-de-vivienda-y-urbanismo-presento-nuevo-decreto-que-fomenta-la-construccion-de-techos-verdes-en-edificios/
C27. MMA, SINIA (2021). *REMA 2021, cap. 9: Infraestructura verde urbana.* https://sinia.mma.gob.cl/wp-content/uploads/2022/01/C9-infraestructura-verde-urbana-rema-2021.pdf
C28. The Clinic (17-12-2019). *Columna de Ignacio Fernández: la desigualdad verde de Santiago.* https://www.theclinic.cl/2019/12/17/columna-de-ignacio-fernandez-la-desigualdad-verde-de-santiago/
C29. Radio U. de Chile (07-05-2010). *Santiago: ciudad gris y egoísta.* https://radio.uchile.cl/2010/05/07/santiago-ciudad-gris-y-egoista/
C30. UF Hoy. *Valor UF diciembre 2026.* https://www.uf-hoy.com/valor-uf-diciembre-2026.html
C31. SII. *Valores UF 2026.* https://www.sii.cl/valores_y_fechas/uf/uf2026.htm
C32. BCN, Ley Chile. *Ley 21.202.* https://www.bcn.cl/leychile/navegar?idLey=21202. Reconocimiento de Quilicura: https://www.bcn.cl/leychile/navegar?idNorma=1212867
C33. 24horas. *Río Maipo de Melipilla* (135 humedales urbanos). https://www.24horas.cl/conciencia-24-7/sostenibilidad/rio-maipo-de-melipilla
C34. DIPRES. Ficha del Programa de Arborización de CONAF. https://www.dipres.gob.cl/597/articles-387044_doc_pdf.pdf. Cifras 2021: https://www.radioagricultura.cl/noticias/nacional/conaf-celebra-dia-mundial-del-arbol-impulsando-la-creacion-de-areas-verdes_20210628/
C35. ChileAtiende. *Solicitar plantas del Programa de Arborización.* https://www.chileatiende.gob.cl/fichas/72039-solicitar-plantas-programa-de-arborizacion
C36. El Dínamo (14-12-2018). *Plan de arborización de CONAF llegó a 745.523 ejemplares.* https://www.eldinamo.cl/ambiente/2018/12/14/plan-de-arborizacion-de-conaf-llego-a-745-523-ejemplares-29-mas-de-la-meta/
C37. The Clinic (28-01-2021). *Un chileno, un árbol: recordada promesa de Piñera llega a su recta final.* https://www.theclinic.cl/2021/01/28/un-chileno-un-arbol-recordada-promesa-de-pinera-llega-a-su-recta-final-bajo-el-ojo-de-expertas/
C38. El Mostrador (18-05-2023). *Plantarán 30 mil árboles nativos en la capital.* https://www.elmostrador.cl/noticias/pais/2023/05/18/plantaran-30-mil-arboles-nativos-en-la-capital-3-mil-estaran-en-eje-alameda-providencia/
C39. Infraestructura Pública. *Plan de árboles del Gobierno busca dar sombra a 34 comunas de la RM.* https://www.infraestructurapublica.cl/?p=66746
C40. Diario Oficial (21-09-2023). Resolución del Parque Metropolitano. https://www.diariooficial.interior.gob.cl/publicaciones/2023/09/21/43657/01/2378524.pdf
C41. MINVU. *Ampliación Parquemet.* https://www.minvu.gob.cl/ampliacion-parquemet/
C42. The Clinic (18-11-2025). *Parquemet inauguró nueva área de bosque nativo con técnica japonesa.* https://www.theclinic.cl/2025/11/18/parquemet-inauguro-nueva-area-de-bosque-nativo-con-tecnica-japonesa-en-el-cerro-san-cristobal-cuenta-con-audioguias-y-estara-abierto-de-martes-a-domingo/
C43. Angi. *Green roof installation cost.* https://www.angi.com/articles/green-roof-installation-cost.htm
C44. Fixr. *Green roof cost.* https://www.fixr.com/resources/everything-to-know-about-green-roofs
C45. Minnesota Pollution Control Agency. *Cost-benefit considerations for green roofs.* https://stormwater.pca.state.mn.us/index.php/Cost-benefit_considerations_for_green_roofs
C46. Habitissimo (España). *Presupuesto para diseñar un jardín vertical.* https://www.habitissimo.es/presupuestos/disenar-jardin-vertical. Retail chileno: https://www.sodimac.cl/sodimac-cl/lista/CATG34858/Jardin-vertical
C47. Easy.cl. *Adocésped 30,1×44,9×8 cm.* https://www.easy.cl/adocesped-301x449x8-cm-1441072/p
C48. Sodimac. *Árboles* (peumo y quillay de 30 cm). https://www.sodimac.cl/sodimac-cl/lista/CATG10543/arboles/
C49. Centro de Políticas Públicas UC. *Informe sobre la administración de áreas verdes.* https://politicaspublicas.uc.cl/web/content/uploads/2018/05/INFORME_Administracion-Áreas-verdes-3.pdf
C50. Municipalidad de La Serena (2023). *Informe sobre la concesión de áreas verdes.* https://transparencia.laserena.cl/documentos/doc_72__04042023115035.pdf
C51. SEREMI MINVU RM. *Res. 358/2023, Convocatoria Regular Espacios Públicos.* https://seremirm.minvu.gob.cl/wp-content/uploads/2023/04/Res_358_03042023_CRegular2023_Esp_Publicos.pdf
C52. SEREMI MINVU RM. *Res. Ex. 1323/2025, Llamado Regular 2025.* https://seremirm.minvu.gob.cl/wp-content/uploads/2025/06/Res_Ex_1323_30052025_Llamado_Regular_2025_comp.pdf
C53. Cronoshare Chile. *¿Cuánto cuesta instalar riego por goteo?* https://www.cronoshare.cl/cuanto-cuesta/instalar-riego-por-goteo
C54. Easy.cl. *Sistema de riego automático por goteo 40 m.* https://www.easy.cl/sistema-de-riego-automatico-goteo-40m-164pcs-mkbnrfuoc8/p
C55. City of Chicago. *Bioinfiltration: Rain Gardens.* https://www.chicago.gov/city/en/depts/water/supp_info/conservation/green_design/bioinfiltration_raingardens.html
C56. U. of Florida IFAS. *Fact sheet: Bioretention Basins / Rain Gardens.* https://buildgreen.ifas.ufl.edu/Fact_sheet_Bioretention_Basins_Rain_Gardens.pdf
C57. Ministerio de Energía. *Programa Casa Solar ha logrado más de un 30 % de descuento.* https://www.energia.gob.cl/noticias/nacional/programa-casa-solar-ha-logrado-mas-de-un-30-de-descuento-en-la-compra-agregada-de-paneles-solares
C58. Ministerio de Energía. *Precios de sistemas fotovoltaicos bajan hasta 13,6 % en el último año.* https://energia.gob.cl/node/20283
C59. 2x3.cl. *¿Cuánto cuesta instalar paneles solares?* https://www.2x3.cl/p/precios-instalacion-paneles-solares
C60. Easy.cl. *Estanque tricapa 1000 litros antibacterial.* https://www.easy.cl/estanque-tricapa-1000-litros-antibacterial-1355812/p
C61. Cuánto Me Cuesta (abril de 2026). *Agua.* https://cuantomecuesta.com/cl/agua/
C62. Diario Oficial (22-08-2025). *Decreto 47/2025, fórmulas tarifarias de Aguas Andinas 2025–2030.* https://www.diariooficial.interior.gob.cl/publicaciones/2025/08/22/44231/01/2688387.pdf
