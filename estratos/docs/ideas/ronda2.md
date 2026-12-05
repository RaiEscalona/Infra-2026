# Ronda 2: puntaje, ataque y combinación (19:09–19:10, 5-12-2026)

Relectura al empezar: `investigacion/` sigue vacía; ningún `data/*/CATALOGO.md` ni `manifest.json` existe aún; `data/cielo/raw` y
`data/territorio/raw/_probe` recién creados, sin datos. Lo que sí hay y pesa en la factibilidad: edificios con altura en el visor
(OSM/OpenFreeMap y detector de Overture en `visor/src/buildings.ts`), `visor/src/whatif.ts` con la interfaz `PropuestaProyecto`
ya definida, riesgos PRMS en `data/ambiente/raw/riesgos/minvu/`, fallas GEM y sismos USGS, FIRMS 7 días, Censo 2024 por manzana,
plebiscitos 2020 por comuna, SAE ingresos.

Dos datos verificados en esta ronda que cambian el análisis:
- **La Norma Lumínica (DS 1/2022 MMA) tiene alcance nacional**, a diferencia de su antecesora (DS 43/2012, solo Antofagasta,
  Atacama y Coquimbo). Línea de tiempo corregida con `investigacion/noticias_y_redes.md`: vigencia 19-10-2024 en Áreas de
  Protección Especial (astronómicas y de biodiversidad) → **plena vigencia nacional 19-10-2026** para instalaciones nuevas y
  recambios → comunas a menos de 100 km de observatorios recambian todo su parque hasta 19-10-2029. La SMA exige reportar en
  SISAT Lumínica; el 44 % de 109 licitaciones municipales de alumbrado en comunas protegidas no cumple (Fundación Cielos de Chile,
  El Desconcierto 6-12-2025); el MMA abrió la revisión de la norma en julio de 2026 porque los municipios dicen no tener capacidad
  para cumplir. Es decir: **todo proyecto con alumbrado exterior es sujeto de esa norma y los municipios necesitan herramientas**;
  el cielo es normativa urbana, no un tema de astrónomos. Fuentes: [BCN](https://www.bcn.cl/leychile/navegar?idNorma=1197027),
  [MMA](https://luminica.mma.gob.cl/wp-content/uploads/2024/09/01-Nueva-Norma-Luminica.pdf),
  [Sky & Telescope](https://skyandtelescope.org/astronomy-news/chiles-light-pollution-standard-takes-full-effect/),
  [Diario Constitucional 24-10-2026](https://www.diarioconstitucional.cl/2026/10/24/nueva-norma-luminica-rige-en-todo-chile-sma-exige-adecuar-luminarias-y-apagar-avisos-publicitarios-desde-la-medianoche/).
- **Ley de Walker** confirmada (brillo artificial = C · población · distancia^−2,5; Garstang mostró que el exponente crece con la
  distancia). La constante C no es universal: hay que calibrarla. Fuentes: [Physics Today](https://physicstoday.aip.org/features/lighting-and-astronomy),
  [NPS](https://www.nps.gov/subjects/nightskies/lightpollution.htm), [Garstang en arXiv](https://ar5iv.arxiv.org/html/astro-ph/9811293).
- La fórmula de Oke ΔT_max = 15,27 − 13,88·SVF no quedó confirmada en la búsqueda (sí la forma con H/W: 7,45 + 3,97·ln(H/W)).
  Hay que verificarla en Oke (1981), *Journal of Climatology* 1:237-254, antes de usarla en el pitch.

## Puntaje (1 a 5)

| # | Concepto | Enunciado y CChC | Wow 3 min | Rigor | Factibilidad con data/ | What If | Diferenciación | Total /30 |
|---|---|---|---|---|---|---|---|---|
| 1 | Cielo Común (SVF) | 5 | 5 | 4 | 4 | 3 | 4 | **25** |
| 2 | Bóveda Oscura | 4 | 5 | 4 | 2 | 3 | 5 | **23** |
| 9 | Asamblea de 1,5M | 5 | 4 | 3 | 4 | 5 | 4 | **25** |
| 4 | Testigo (sondaje) | 5 | 4 | 2 | 4 | 3 | 3 | 21 |
| 3 | Resonancia | 4 | 4 | 3 | 2 | 1 | 4 | 18 |
| 6 | Interfaz de fuego | 4 | 4 | 3 | 3 | 2 | 3 | 19 |
| 5 | Luz que delata | 3 | 4 | 4 | 2 | 2 | 3 | 18 |
| 7 | Agua bajo los pies | 4 | 3 | 4 | 1 | 1 | 3 | 16 |
| 8 | Corredores de aire | 3 | 4 | 2 | 2 | 2 | 3 | 16 |
| 10 | De la cantera a la manzana | 4 | 3 | 2 | 1 | 1 | 4 | 15 |

Notas de puntaje:
- Bóveda Oscura sube en enunciado (de 3 a 4) por la plena vigencia nacional del DS 1 (19-10-2026), y baja en factibilidad porque ni VIIRS ni el
  atlas de Falchi están aún en `data/cielo`; ambos se pueden bajar (Falchi 2016 en GFZ Data Services, VIIRS anual de EOG con
  registro), pero es trabajo pendiente.
- Resonancia pierde factibilidad: no hay Vs30 ni microzonificación en `data/`, y el periodo T ≈ 0,1·N es muy grueso.
- Testigo es la mejor metáfora visual pero no tiene ciencia propia: es un envoltorio.

## Ataque a los tres mejores

### Cielo Común (25)
**Jurado escéptico CChC:** "Las rasantes ya las verifica el arquitecto en su CAD y la DOM al aprobar. ¿Qué agregan?"
→ Respuesta: el CAD revisa un proyecto contra la norma; nadie mira el **efecto acumulado** de los diez proyectos aprobados en la
misma cuadra, ni lo traduce a algo que un vecino entienda. La conversación de la densificación (Estación Central, Ñuñoa) se pelea
justamente por sol y cielo, sin números.
**Jurado:** "Si muestran que una torre le quita sol a los vecinos, nos están dando munición para que nos frenen proyectos."
→ Respuesta: la misma herramienta muestra qué diseño (escalonado, orientación, separación) logra la misma superficie con menos
impacto. Es un instrumento para **aprobar mejor y más rápido**, no para frenar. Hay que contarlo así.
**Científico escéptico:** "La relación de Oke es una regresión entre ciudades, en noches despejadas y sin viento. Usarla para el
efecto marginal de una torre es extrapolar."
→ Correcto. Se corrige así: no prometer °C. Reportar tres magnitudes que son geometría o radiación pura y no regresión:
  1. **Horas de sol directo** en invierno (solsticio, 21-jun) en fachadas y veredas: trazado de rayos exacto con la posición del sol.
  2. **SVF**, y con él la **pérdida radiativa nocturna de onda larga**, que es físicamente proporcional al SVF
     (L↑ neto ≈ SVF · (εσT⁴ − L↓_cielo)). Eso sí es causal; Oke queda como referencia de orden de magnitud, con su rango.
  3. **Estrellas visibles desde la calle** = fracción visible de la bóveda × número de estrellas por estereorradián más brillantes
     que la magnitud límite que permite el brillo del cielo local. Une SVF (geometría urbana) con brillo de cielo (luz) en una sola
     cifra que cualquiera entiende.
**Científico:** "¿Las alturas de OSM son confiables?" → No en todas partes; Overture trae altura de Microsoft/Google en mucha
Santiago. Se muestra la fuente y la incertidumbre por edificio; la demo se hace en un barrio verificado.

### Asamblea de 1,5M (25)
**Jurado:** "Una encuesta simulada no reemplaza la participación ciudadana que exige la ley (Ley 21.078 y consultas del EIA)."
→ No la reemplaza: la **prepara**. Le dice al desarrollador y al municipio qué grupos van a reaccionar, por qué, y qué mitigación
cambia el apoyo, antes de la primera reunión con vecinos. Es participación temprana, no sustituto.
**Científico:** "What If está validado en preguntas nacionales de política pública, no en la reacción de una manzana a un edificio.
El n por comuna es chico y el LLM puede repetir estereotipos."
→ Es el ataque más fuerte. Mitigaciones: (a) validar la **variación geográfica** con un dato real que ya tenemos: el resultado del
Plebiscito 2020 por comuna (`data/social/raw/electoral/`); si What If reproduce el % Apruebo comunal con un error acotado, hay
evidencia de que captura diferencias territoriales; (b) reportar intervalos, no un número; (c) presentar argumentos y segmentos
más que un porcentaje.
**Ambos:** "Sin cielo ni tierra no es lo que Jean quiere." → Correcto: Asamblea no es un concepto por sí solo, es la **capa de
decisión** que va encima de cualquier finalista.

### Bóveda Oscura (23)
**Jurado CChC:** "Nosotros no construimos en Pachón."
→ Desde el 19-10-2026 el DS 1/2022 rige para todo alumbrado exterior nuevo y todo recambio del país; cada loteo, condominio, estacionamiento y fachada iluminada
es fuente regulada. Además La Serena–Coquimbo, Vicuña y Antofagasta crecen hacia los valles de los observatorios, y el
astroturismo es industria. El constructor necesita saber cuánto aporta su proyecto y cómo cumplir.
**Científico:** "VIIRS no ve el azul (sensible de ~500 a 900 nm) y subestima los LED blancos, justo la tecnología del recambio
(Sánchez de Miguel et al. 2021). Walker es tosco."
→ Se reconoce en pantalla. Método defendible: emisión por píxel desde VIIRS corregida por fracción LED cuando se sepa; propagación
con suma de Walker por píxel (cada píxel como fuente); **calibración de C contra mediciones reales** de brillo de cielo (SQM de
redes ciudadanas o el atlas de Falchi en los sitios de observatorios). Se muestra el error de calibración.
**Factibilidad:** depende de que `data/cielo` tenga VIIRS y Falchi. Es el riesgo principal.

## Combinación y mejoras

Ningún concepto gana solo, pero tres encajan como capas de un mismo producto:

1. **Cielo Común se queda con el modo proyecto** (escala manzana): sol, SVF, estrellas visibles. Física pura, demo directa sobre el
   visor que ya existe (edificios con altura + modo proyecto con sombra).
2. **Bóveda Oscura aporta la escala territorial y el "universo"**: el mismo cielo, visto desde los observatorios, y la Norma
   Lumínica como regla. Comparte la variable central con Cielo Común: el **brillo del cielo** que fija cuántas estrellas se ven.
3. **Asamblea es la capa de decisión de ambos**: los agentes del barrio reciben los impactos calculados (no una pregunta vacía de
   sí/no) y responden con apoyo condicionado a mitigaciones.
4. **Testigo es la interfaz**: el sondaje vertical que, en un punto, apila tierra (riesgos PRMS, napas, fallas), barrio
   (servicios, transporte, Censo) y cielo (sol, SVF, brillo, estrellas). La tierra entra aquí como restricción dura, con datos que
   ya están.
5. Se descartan como ejes: Agua, Aire, Cantera (sin datos o sin ciencia verificable en horas). Resonancia y Fuego quedan como
   franjas opcionales del Testigo si aparecen Vs30 o cicatrices CONAF.

De ahí salen las dos finalistas para la Ronda 3:
- **Finalista A, "Cielo Común"**: evaluador de proyectos de escala barrio, del suelo al cielo, con opinión simulada que negocia.
  Micro, muy CChC, ciencia física exacta.
- **Finalista B, "Bóveda"**: planificación territorial nocturna de Chile; el crecimiento urbano y su luz contra el cielo de los
  observatorios, con la Norma Lumínica como instrumento y el apagón medido desde el espacio. Macro, la más futurista.
