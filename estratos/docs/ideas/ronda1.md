# Ronda 1: diez conceptos (19:05–19:08, 5-12-2026)

Datos que ya existían al empezar la ronda (data/ aún sin CATALOGO.md, investigacion/ vacía):
GTFS y paradas DTPM, subidas BIP por paradero (abr-2026), Censo 2024 por manzana y zona, GHSL (R13), SAE de ingresos y pobreza
multidimensional 2024, plebiscitos 2020, servicios (DEIS, Mineduc, Overture), riesgos del PRMS (inundación, napas, quebradas,
remoción, derrumbes, actividades peligrosas), fallas activas GEM, sismos USGS, focos de incendio FIRMS (VIIRS y MODIS, 7 días),
árboles y áreas verdes de OSM, estaciones SINCA, catastro de campamentos y áreas verdes de los IPT, What If Chile por comuna.
`data/cielo` y `data/territorio` todavía vacías.

Hilo común que Jean pidió: cielo (astronomía, satélites, luz) + tierra (suelo, geología, agua, minería) + ciudad (normativa,
barrio, opinión). La pregunta que filtra todo: **¿qué decide mejor un planificador o una inmobiliaria con esto que sin esto?**

---

## 1. Cielo Común: el factor de cielo visible como normativa
- **Frase:** cuánto cielo le deja cada edificio a la calle, y lo que eso significa en sol, calor nocturno y estrellas.
- **Usuario:** arquitecto o DOM que revisa un anteproyecto; vecinos de un barrio en densificación.
- **Decide:** altura y escalonamiento de un edificio, dónde exigir retranqueos o arborizar.
- **Datos:** edificios con altura (OSM/GHSL), terreno, árboles OSM, Censo por manzana, rasantes de la OGUC (art. 2.6.3).
- **Wow 3D:** en el modo proyecto, al subir la torre, el suelo de las calles vecinas se tiñe con el Sky View Factor (SVF): se ve
  la "cúpula" de cielo de un peatón en un ojo de pez y cómo la torre se come un trozo; un contador dice "−1,2 °C de enfriamiento
  nocturno perdido, −2 h de sol en invierno, −40 % de estrellas visibles".
- **Ciencia:** Oke (1981), isla de calor nocturna máxima ΔT ≈ 15,27 − 13,88·SVF en cañones urbanos; SVF por trazado de rayos
  sobre modelo de superficie (Zakšek et al. 2011). Las rasantes de la OGUC ya son, literalmente, una regla sobre ángulo de cielo.
- **Por qué gana:** traduce una norma abstracta (rasante, distanciamiento) en consecuencias físicas que un vecino entiende.

## 2. Bóveda Oscura: el cielo de Chile como infraestructura crítica
- **Frase:** simula cómo el crecimiento urbano y la iluminación de cada proyecto apagan el cielo de los observatorios.
- **Usuario:** Seremi MMA y municipios de Antofagasta, Atacama y Coquimbo (Norma Lumínica DS 1/2022 MMA; en la Ronda 2 se corrigió: tiene alcance nacional, plena vigencia desde 19-10-2026); inmobiliarias
  en La Serena, Vicuña, Antofagasta; Fundación Cielos de Chile.
- **Decide:** dónde crecer, qué luminaria exigir, cuánto "presupuesto de brillo" consume un loteo nuevo frente a Tololo, Pachón,
  La Silla, Paranal/ELT.
- **Datos:** VIIRS DNB (Black Marble, NASA) radiancia nocturna, Atlas mundial de brillo de cielo (Falchi et al. 2016), GHSL
  crecimiento 1975–2030, ubicación de observatorios (ESO, AURA, Rubin), Censo de viviendas.
- **Wow 3D:** se vuela de La Serena a Cerro Pachón (Rubin) de noche; un domo luminoso sale de cada ciudad; al deslizar el año a
  2040 los domos crecen y el cielo de Rubin pasa de 21,9 a 21,6 mag/arcsec². Al soltar un loteo de 2.000 casas se ve su
  aporte en el observatorio.
- **Ciencia:** ley de Walker (brillo artificial ∝ población · distancia^−2,5); modelo de propagación de Garstang (1986);
  Falchi 2016. Radiancia VIIRS vs población y PIB (Elvidge et al.; Henderson et al. 2012).
- **Por qué gana:** es único de Chile, futurista y cuantitativo; ningún equipo de hardware lo cruza con normativa.

## 3. Resonancia: el suelo y la altura que se amplifican
- **Frase:** marca dónde el periodo del suelo coincide con el periodo del edificio que se quiere construir.
- **Usuario:** ingeniero estructural, DOM, CChC (seguridad sísmica, NCh433 y DS 61).
- **Decide:** pisos recomendables por tipo de suelo, dónde pedir estudio de sitio más exigente.
- **Datos:** Vs30 de USGS (proxy por pendiente, Wald & Allen 2007) o microzonificación de Santiago (Leyton et al.),
  edificios con pisos, fallas GEM, sismos USGS.
- **Wow 3D:** un sismo simulado: los edificios oscilan con amplitud según la razón T_edificio/T_suelo; los que entran en
  resonancia se ponen rojos.
- **Ciencia:** periodo del suelo T_s = 4H/Vs; periodo del edificio T ≈ 0,1·N pisos; amplificación por doble resonancia
  (México 1985). 
- **Por qué gana:** ultra relevante para constructores. Débil en cielo y en participación.

## 4. Testigo: un sondaje del cielo a la roca en cualquier punto
- **Frase:** haz clic en cualquier punto de Chile y sube una columna que lee todas las capas, del basamento a las estrellas.
- **Usuario:** quien evalúa un terreno (inmobiliaria, SERVIU, municipio).
- **Decide:** si el terreno sirve y qué estudios pedir antes de invertir.
- **Datos:** todos los de data/: riesgos PRMS, napas, fallas, Vs30, normativa, servicios, transporte, brillo de cielo, sol.
- **Wow 3D:** una columna translúcida emerge del terreno como un testigo de perforación: abajo capas de suelo y agua, en medio el
  barrio, arriba el cielo con estrellas visibles y satélites; cada franja se puede abrir.
- **Ciencia:** integración multicriterio (no es un modelo nuevo; es el envoltorio de los demás).
- **Por qué gana:** metáfora visual muy fuerte y fácil de explicar; responde "datos desconectados" literalmente.

## 5. Luz que delata: la ciudad vista de noche desde el espacio
- **Frase:** usa la luz nocturna satelital como sensor del uso real de la ciudad: dónde se vive, dónde se trabaja, dónde falta.
- **Usuario:** Minvu, municipios, SECTRA.
- **Decide:** dónde la actividad real se separa de lo planificado (zonas dormitorio, centros que se vacían, campamentos).
- **Datos:** VIIRS DNB mensual y diario (Black Marble VNP46), Censo, SAE ingresos, catastro de campamentos, subidas BIP.
- **Wow 3D:** Chile de noche en 3D, columnas de luz por manzana; al cruzar con ingreso se ve la recta luz–ingreso y los que se
  salen de ella; el apagón del 25-2-2025 como animación.
- **Ciencia:** Henderson, Storeygard & Weil (2012, AER) luz y PIB; Jean et al. (2016, Science) pobreza con imágenes.
- **Por qué gana:** es "uso real de la ciudad" con satélite; menos ligado a un proyecto concreto.

## 6. Interfaz de fuego: dónde la ciudad toca el bosque
- **Frase:** mide la exposición al fuego de cada proyecto en la interfaz urbano-forestal.
- **Usuario:** DOM y Seremi Minvu en Valparaíso, Viña, Biobío; CChC; aseguradoras.
- **Decide:** dónde no lotear, cortafuegos y distancia mínima a vegetación.
- **Datos:** FIRMS (ya bajado), CONAF cicatrices de incendio, PRMS riesgo, OSM vegetación, viento Open-Meteo, Censo.
- **Wow 3D:** reproducción del incendio de Viña 2024 sobre el 3D con focos FIRMS reales; luego "¿y si aquí construyo?".
- **Ciencia:** definición WUI de Radeloff et al. (2005, 2018); propagación Rothermel.
- **Por qué gana:** dolor real reciente; cielo solo vía satélite.

## 7. Agua bajo los pies: lo que el satélite dice de las napas
- **Frase:** cruza subsidencia por InSAR, napas del PRMS y derechos de agua con los permisos de edificación.
- **Usuario:** DGA, sanitarias, municipios con megasequía.
- **Decide:** si hay agua para un loteo y dónde el suelo se está hundiendo.
- **Datos:** Sentinel-1 InSAR (no hay producto listo para Chile; habría que procesarlo), GRACE (resolución ~300 km), DGA, PRMS napas.
- **Wow 3D:** el terreno se hunde en exageración vertical con los años.
- **Ciencia:** InSAR de Sentinel-1; GRACE (Rodell et al. 2009).
- **Por qué gana:** tema clave en Chile, pero el dato no está listo y procesarlo no cabe en la hackathon.

## 8. Corredores de aire: altura, viento y la capa de inversión
- **Frase:** muestra si un edificio tapa la ventilación del valle y empeora la contaminación de su barrio.
- **Usuario:** Seremi MMA RM (PPDA), DOM.
- **Decide:** orientación y altura en zonas críticas de MP2,5.
- **Datos:** SINCA, Open-Meteo, edificios, terreno.
- **Wow 3D:** partículas de viento que fluyen y se frenan contra la torre.
- **Ciencia:** índice de área frontal λf (Grimmond & Oke 1999); rugosidad urbana.
- **Por qué gana:** bonito pero difícil de validar en horas; riesgo de "pseudo CFD".

## 9. Asamblea de 1,5 millones: participación que negocia, no que vota
- **Frase:** cada proyecto se presenta a los agentes del Censo de su barrio y ellos negocian condiciones (sombra, áreas verdes,
  tráfico) hasta una versión que acepta la mayoría.
- **Usuario:** inmobiliaria que prepara un proceso de participación temprana; municipio que diseña una consulta.
- **Decide:** qué mitigaciones cambian el apoyo y para quién.
- **Datos:** What If Chile, Censo por manzana, impactos físicos calculados (sombra, tráfico, verdes).
- **Wow 3D:** miles de puntos sobre las manzanas (un agente por hogar) se encienden verde/rojo; al cambiar la torre de 20 a 12
  pisos y agregar una plaza, el barrio se reverdece en tiempo real.
- **Ciencia:** What If validado a ~7 puntos de encuestas reales (VALIDACION.md); curva de disposición a aceptar.
- **Por qué gana:** "más que un sí/no" literal y es nuestra ventaja injusta; solo, no usa cielo ni tierra.

## 10. De la cantera a la manzana: lo que pesa un edificio en el territorio
- **Frase:** cada metro cuadrado construido trae áridos de un río, cobre de una mina, agua y carbono; el mapa los une.
- **Usuario:** CChC (construcción sustentable, huella de carbono), mandantes públicos.
- **Decide:** materiales, origen de áridos, diseño con menos carbono incorporado.
- **Datos:** extracciones de áridos (DOM/Sernageomin), catastro minero, factores de carbono incorporado (ICE de Bath, Huella Chile).
- **Wow 3D:** desde la torre salen arcos de luz hacia el río Maipo (áridos), la cementera y la mina.
- **Ciencia:** análisis de ciclo de vida (EN 15978).
- **Por qué gana:** muy CChC; datos de origen de áridos no abiertos con precisión, el arco sería ilustrativo.
