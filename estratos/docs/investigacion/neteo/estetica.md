# Gramática estética de NETEO: cómo componer naturaleza y ciudad sin "pegote verde"

Este documento es la gramática que sigue el generador procedural para que una zona rediseñada se vea como arquitectura integrada
con naturaleza (Singapur, Milán, Medellín) y no como una capa verde pegada encima. Va en paralelo con
`data/neteo/intervenciones.json` (qué se puede poner) y `data/neteo/especies.json` (con qué plantas). Al final hay una función de
puntaje de atractivo, con sus términos explicados, que sirve para defender ante un jurado por qué una propuesta es "más bonita".

Estado de las fuentes: los marcos (Kellert, Browning et al., Kaplan, Taylor, Li et al.) son publicaciones conocidas y se citan por
autor y año. Los umbrales de la Norma Lumínica están verificados contra el texto del DS 1/2022 MMA en
`data/sim/normativa/raw/cl__leychile__norm__v1/a36ec643a5aa6f10.json` (art. 6). Los pesos del puntaje son una decisión de diseño
nuestra y se marcan como tal.

---

## 1. Marcos de diseño biofílico

### 1.1 Kellert y Calabrese (2015), *The Practice of Biophilic Design*
Tres tipos de experiencia y 25 atributos. Lo que importa para el generador:
- **Experiencia directa de la naturaleza**: luz, aire, agua, plantas, animales, clima, paisajes, fuego.
- **Experiencia indirecta**: imágenes, materiales naturales, colores naturales, formas que evocan la naturaleza (biomorfismo),
  geometrías naturales, patina del tiempo.
- **Experiencia del espacio y el lugar**: prospecto y refugio, complejidad organizada, integración de las partes en un todo,
  espacios de transición, movilidad y orientación, **apego cultural y ecológico al lugar**.
La última es la que justifica privilegiar especies nativas de Chile central y materiales locales: un "Singapur en Santiago"
con heliconias sería biofilia genérica y no apego al lugar.

### 1.2 Browning, Ryan y Clancy (2014), *14 Patterns of Biophilic Design* (Terrapin Bright Green)
Cada patrón se traduce en una regla verificable del generador:

| # | Patrón | Regla del generador en NETEO |
|---|---|---|
| 1 | Conexión visual con la naturaleza | Toda fachada intervenida debe dar vista a vegetación desde ≥ 1 ventana por piso. Medimos el Green View Index (GVI) a 1,6 m de altura en la calle. |
| 2 | Conexión no visual (sonido, olor, tacto) | Sumar al menos una fuente de sonido natural (agua en movimiento, aves atraídas por especies con fruto) y especies aromáticas (boldo, peumo, romero, salvia) junto a recorridos. |
| 3 | Estímulos sensoriales no rítmicos | Vegetación que se mueve con el viento (gramíneas como coirón, follaje fino del pimiento), sombras móviles en el pavimento. |
| 4 | Variabilidad térmica y de flujo de aire | Gradiente sombra → media sombra → sol en cada espacio público; evitar el 100 % de sombra uniforme. |
| 5 | Presencia de agua | Agua visible con poco consumo: canales de aguas lluvia, jardines de lluvia, espejos de agua recirculada con agua no potable; en verano seco se acepta agua "evocada" (lechos secos de piedra). |
| 6 | Luz dinámica y difusa | Celosías, pérgolas con trepadoras caducas (sombra en verano, sol en invierno). |
| 7 | Conexión con sistemas naturales | Floración y caída de hojas por mes: la animación estacional del visor muestra el ciclo. Escorrentía visible que llega a un humedal. |
| 8 | Formas y patrones biomórficos | Curvas en bordes de plantación, pérgolas ramificadas, pavimentos con juntas orgánicas; no en todas las piezas (ver 2.4). |
| 9 | Conexión con materiales | Madera, piedra local, ladrillo, cobre, tierra; máximo 3 materiales dominantes por pieza. |
| 10 | Complejidad y orden | Jerarquía fractal: árbol → arbusto → cubresuelo, repetida en escalas de manzana, calle y fachada (D fractal objetivo 1,3–1,5). |
| 11 | Prospecto | Terrazas y miradores en techos con vista a la cordillera (orientación oriente); recorridos con remates visuales. |
| 12 | Refugio | Nichos con sombra y respaldo (bancas bajo copa, galerías). |
| 13 | Misterio | Senderos que doblan y revelan, vegetación semitransparente, nunca un remate completamente visible. |
| 14 | Riesgo/peligro (controlado) | Pasarelas en altura, puentes sobre agua, miradores en voladizo, con barandas. |

Un buen diseño de zona activa al menos **9 de 14 patrones** (regla nuestra, ver sección 6).

### 1.3 Teoría de preferencia del paisaje (Kaplan y Kaplan, 1989)
Las personas prefieren paisajes con **coherencia** (se entienden de un vistazo), **complejidad** (hay cosas que mirar),
**legibilidad** (uno se orienta) y **misterio** (promete más si se avanza). Esto sostiene dos reglas: diversidad con repetición,
y caminos que doblan.

### 1.4 Fractales (Taylor et al., estudios de preferencia y estrés, 2000s–2011)
Los patrones con dimensión fractal media (D ≈ 1,3–1,5) son los preferidos y los que más reducen el estrés fisiológico. Los
árboles de copa irregular (quillay, peumo, algarrobo) están en ese rango; los setos podados y los muros verdes de módulo cuadrado,
no. Se mide sobre la silueta de la vista renderizada con box-counting (ver sección 6).

---

## 2. Reglas de composición

### 2.1 Capas de vegetación (estratos)
El bosque esclerófilo de Chile central tiene estratos claros y el generador los reproduce:
1. **Dosel** (8–20 m): quillay, peumo, litre, boldo, belloto, algarrobo, maitén, molle, en las calles y parques.
2. **Sotodosel y arbustos** (1–5 m): colliguay, tevo, huingán, guayacán, maqui, salvia blanca, chilca (esta última en zonas húmedas).
3. **Herbáceas y gramíneas** (0,2–1 m): coirón (Nassella), alstroemerias, añañucas, bulbos.
4. **Cubresuelos y suculentas** (< 0,2 m): pata de guanaco (Cistanthe), Sedum, Frankenia, Phyla, rocas y mulch mineral.
5. **Trepadoras** (verticales): soldadito (Tropaeolum), clavel del campo (Mutisia), Bomarea; Parthenocissus solo en muros ciegos.

Regla: cada polígono plantado con más de 50 m² lleva **al menos 3 estratos**; cada manzana, **al menos 4**. Un polígono con un
solo estrato es lo que llamamos "pegote".

### 2.2 Diversidad (la regla 10-20-30 y Shannon)
- Regla de Santamour (1990) para arbolado urbano: **no más de 10 % de una especie, 20 % de un género, 30 % de una familia**.
  Esta regla es estándar en manejo de arbolado y protege contra plagas (la pérdida masiva de olmos por la grafiosis es el
  ejemplo clásico). En Santiago el arbolado está dominado por pocas exóticas (plátano oriental, acacia de Constantinopla, olmo,
  aromo): la regla corrige eso.
- Índice de Shannon H' de especies por manzana: objetivo H' ≥ 2,0 (≈ 8 especies equitativas). Es una meta nuestra, no una norma.
- Proporción de nativas: **≥ 70 % de los individuos** en espacio público (meta `meta_frac_nativas` de `data/neteo/coeficientes.json`).

### 2.3 Proporción y ritmo
- **Ritmo de calle**: árboles de calle a distancia de 1 a 1,5 veces el diámetro de copa adulta (6–10 m para peumo o quillay)
  para lograr copas que se tocan a los 15 años. Alternar 2 o 3 especies en secuencia A-B-A-C para que haya ritmo sin monotonía.
- **Relación altura/ancho de calle** (H/W): para calles con H/W > 1,5 (cañón profundo, centro de Santiago) priorizar fachadas
  verdes y árboles de copa columnar o pequeña; con H/W < 0,5 (avenidas anchas de la periferia) priorizar árboles de copa grande
  y bosquetes Miyawaki en bandejones.
- **Proporción de verde en fachada**: entre 30 % y 60 % de la superficie de fachada. Por debajo se ve como "parche"; por encima
  se pierde la lectura del edificio (y el costo de mantención crece). En torres, verde concentrado en **bandas cada 3–5 pisos**
  (estilo Oasia, Pickering) mejor que cobertura uniforme.
- **Proporción áurea y tercios**: las masas de vegetación en techos y plazas ocupan aproximadamente 2/3 del área y el tercio
  restante queda para estancia y circulación; los planos de agua, ≤ 1/10 en Santiago por el costo hídrico.
- **Continuidad**: cada intervención debe conectar con al menos otra (techo con fachada, fachada con calle, calle con parque).
  Un corredor verde continuo vale más que la misma superficie en parches (lógica de Medellín y de los conectores de Singapur).

### 2.4 Contraste controlado
Mezclar lo orgánico con lo geométrico es lo que hace que Kampung Admiralty o el Bosco Verticale se vean como arquitectura y no
como jardín: **estructura ortogonal y limpia, vegetación libre**. Reglas:
- Jardineras, losas y pérgolas: geometría recta, materiales honestos (hormigón visto con árido local, madera, acero corten o cobre).
- Plantación: libre, en manchas (drifts) de 5 a 15 ejemplares de una especie, con bordes irregulares.
- Nunca formas orgánicas en la estructura Y en la vegetación a la vez (se vuelve kitsch).

### 2.5 Agua escasa como lenguaje
Santiago tiene clima mediterráneo con ~300 mm/año de lluvia concentrada en invierno y sequía estival. La estética debe asumirlo:
- **Jardín seco de alta textura** (xeriscape): gravilla, piedra laja, suculentas, gramíneas, con floración de primavera intensa.
- **Agua que se ve cuando llueve**: biozanjas y canales de piedra que en invierno corren y en verano son lechos secos bellos.
- **Humedales urbanos** donde hay agua (napas, canales de regadío como el San Carlos o el Las Perdices), conectando con la Ley de Humedales Urbanos.
- Prohibido en el generador: césped en bandejones, techos con césped, fuentes de agua potable sin recirculación.

---

## 3. Paleta cromática por estación (hemisferio sur)

Base: follaje esclerófilo nativo verde oliva y verde grisáceo (no el verde saturado de Singapur). Acentos estacionales con la
floración de especies nativas y unas pocas exóticas adaptadas.

| Estación | Meses | Base de follaje | Acentos de flor y fruto | Ejemplos |
|---|---|---|---|---|
| Invierno | jun–ago | Verde oliva oscuro (#4a5a3a) de perennes; ramas desnudas en caducas | Amarillo del aromo/espino (#e8c547) desde fines de agosto; rojo del copihue | espino, copihue, chagual en botón |
| Primavera | sep–nov | Verdes nuevos claros (#8fae5d) | Explosión: amarillo (espino, pata de guanaco magenta #c2378b), azul y celeste (Lobelia, jacarandá #7b68c9 a fines de nov), blanco (quillay, maitén) | pata de guanaco, alstroemeria, Mutisia, jacarandá |
| Verano | dic–feb | Verde grisáceo (#7d8b6a), gramíneas doradas (#d4b670) | Naranja y rojo de Tropaeolum, rosados del molle (frutos #c45a6b), amarillo de Puya | coirón dorado, chagual, molle |
| Otoño | mar–may | Perennes estables | Rojos y ocres de caducas: liquidámbar, Parthenocissus (#a63d2a), ceibo; frutos de maqui (#2b1d3a) y litre | liquidámbar, maqui, Parthenocissus |

Reglas:
- En cada estación, **al menos 2 especies en floración visible por manzana** (lo verifica el generador con `floracion_meses`).
- Acentos ≤ 15 % del área visible (el resto, base de follaje y materiales). Más que eso se ve "parque temático".
- La paleta de materiales es cálida y terrosa: ladrillo (#a0522d), piedra de cantera gris rosada de Santiago (cerros Blanco y
  San Cristóbal, #b8a89a), madera (#9c7a54), cobre oxidado verde (#5e9c8a) y cobre nuevo (#b87333), hormigón claro (#c9c4bb).
  El cobre es un guiño local: Chile es el primer productor mundial de cobre.

---

## 4. Materiales locales y por qué

| Material | Uso en NETEO | Razón |
|---|---|---|
| Madera (pino radiata certificado, lenga, CLT) | Pérgolas, revestimientos, estructuras de techo y edificios nuevos de madera en mediana altura | Carbono incorporado bajo frente al hormigón; política de construcción en madera del MINVU |
| Piedra local (cantera, bolón de río) | Muros secos (hábitat de reptiles e insectos), gaviones, biozanjas | Masa térmica, hábitat, cero cemento |
| Ladrillo (artesanal o de demolición) | Muros, pavimentos permeables con junta abierta | Tradición santiaguina (Barrio Yungay, Matta); reutilización |
| Cobre | Detalles, gárgolas, celosías, señalética | Identidad chilena; pátina verde que cambia con el tiempo (patrón "conexión con materiales") |
| Tierra (adobe, tapial, BTC) | Muros de baja altura en parques | Tradición local; ojo con la sísmica, solo no estructural |
| Hormigón | Solo donde se necesita estructura; preferir bajo clínker | Es la principal fuente de carbono incorporado que NETEO quiere netear |

---

## 5. Luz nocturna compatible con la Norma Lumínica (DS 1/2022 MMA)

Verificado en el texto oficial, artículo 6 (alumbrado ornamental y decorativo):
- **Temperatura de color correlacionada máxima: 2.700 K** en el resto del territorio (Santiago), y **2.200 K en Áreas de
  Protección Especial**; con luces multicolor en esas áreas, evitar el azul.
- **Flujo al hemisferio superior: 0 lúmenes** (nada de iluminar árboles desde abajo hacia el cielo).
- **Luminancia de fachadas iluminadas: ≤ 10 cd/m²** (≤ 5 cd/m² en Áreas de Protección Especial).
- **Apagado del alumbrado ornamental entre 00:00 y 07:00**, salvo eventos autorizados.
- Exentas de certificación: puntos de luz ≤ 1.000 lm; lineales ≤ 700 lm/m; mallas ≤ 700 lm/m².

Reglas del generador:
1. Toda luz de la escena es ≤ 2.700 K (en el visor: color ámbar #ffb46b para 2.700 K, #ff9f4a para 2.200 K).
2. Bañadores de fachada **de arriba hacia abajo**; balizas bajas (< 1 m) en senderos; nada apuntando a copas desde el suelo.
3. Animación nocturna: a las 00:00 se apaga lo ornamental y queda solo el alumbrado funcional. Mostrarlo en el visor conecta con
   el módulo del cielo (estrellas que aparecen cuando la zona se apaga) y con la fauna (aves y murciélagos insectívoros).
4. Puntaje de cielo: luminancia media de fachadas iluminadas y fracción de luz hacia arriba (ULR) de la escena, ambos visibles
   como métrica.

---

## 6. Cómo puntuar el atractivo de forma defendible

No hay un "índice de belleza" universal, así que el puntaje combina **indicadores medibles con respaldo empírico** y deja los
pesos explícitos y ajustables (los pesos son decisión nuestra, no de la literatura). Cada término va de 0 a 1.

| Término | Qué mide | Cómo se calcula en NETEO | Respaldo |
|---|---|---|---|
| GVI | Verde visible a nivel peatón | % de píxeles verdes en 6 vistas a 1,6 m cada 20 m de calle (render del visor) | Li et al. 2015, Treepedia (MIT Senseable City Lab); asociado a bienestar y caminata |
| Estratos | Complejidad vertical | nº de estratos presentes / 5, por polígono, promediado | Kellert: complejidad organizada |
| Diversidad | Shannon H' de especies | H' / ln(N especies del catálogo), con castigo si una especie > 10 % | Santamour 1990; biodiversidad |
| Nativas | Apego al lugar | fracción de individuos nativos | Kellert: apego cultural y ecológico |
| Estacionalidad | Belleza todo el año | meses con ≥ 2 especies en flor o color / 12 | Patrón 7 (sistemas naturales) |
| Fractal | Complejidad de la silueta | 1 − |D − 1,4| / 0,4 con D por box-counting sobre el render | Taylor et al. |
| Patrones | Biofilia | nº de los 14 patrones activados / 14 (reglas de la tabla 1.2) | Browning et al. 2014 |
| Continuidad | Red verde | tamaño del componente conexo verde más grande / área verde total | Ecología del paisaje; corredores de Medellín y Singapur |
| Coherencia | Orden | 1 − (nº de materiales dominantes − 3)/5, acotado a [0,1]; y repetición de módulos | Kaplan: coherencia |
| Cielo | Noche sana | 1 si cumple DS 1/2022 y ULR = 0; baja con luminancia > 10 cd/m² | DS 1/2022 MMA art. 6 |

Puntaje propuesto: `atractivo = 0,20·GVI + 0,12·Estratos + 0,12·Diversidad + 0,10·Nativas + 0,10·Estacionalidad + 0,08·Fractal + 0,10·Patrones + 0,10·Continuidad + 0,04·Coherencia + 0,04·Cielo`.

Por qué es defendible:
1. Cada término se puede recalcular y auditar (no es una opinión de un modelo).
2. El término de mayor peso (GVI) es el más estudiado y tiene datos de Santiago para comparar (estudios de GVI con Google Street View).
3. Los pesos son transparentes y el usuario los puede mover en el visor; mostramos la sensibilidad (cómo cambia el ranking de
   propuestas si se mueven ±50 %).
4. Validación opcional con **What If Chile**: los ~1,5 M agentes del Censo 2024 pueden "votar" renders A/B; si el ranking de
   los agentes coincide con el del puntaje (Spearman), es evidencia de validez. Mejor aún: una encuesta rápida a personas reales
   en la hackathon con 10 pares de renders.

Penalizaciones duras (vetos):
- Especie invasora (Carpobrotus, Ailanthus, Acacia dealbata en zonas naturales) → descarta.
- Especie muy alergénica (plátano oriental, olivo en masa, ciprés) > 10 % de los individuos → castigo fuerte (Santiago tiene alta
  prevalencia de polinosis por plátano oriental).
- Césped o agua potable ornamental sin recirculación → castigo de agua.
- Una sola tipología de intervención en más del 50 % del área intervenida → castigo "pegote".

---

## 7. Recetas de combinación (para el generador)

Ejemplos de combinaciones que siguen la gramática, con las tipologías de `intervenciones.json`:

1. **Cañón del centro (H/W > 1,5, Santiago centro)**: `fachada_trepadora_cables` en muros oriente y poniente + `fachada_jardineras_balcon`
   cada 3 pisos + `techo_extensivo_sedum_nativas` + `calle_arbol_columnar` + `calle_pavimento_permeable` + `calle_luz_calida_rasante`.
2. **Avenida ancha de periferia (H/W < 0,5, La Pintana, Puente Alto)**: `calle_bandejon_miyawaki` + `calle_biozanja` + `calle_arbol_copa_grande`
   + `calle_ciclovia_sombreada` + `parque_plaza_bolsillo` cada 400 m.
3. **Torre nueva (obra nueva)**: `edificio_madera_masiva` hasta 8 pisos o `edificio_terrazas_cielo` (bandas verdes cada 4 pisos, estilo Oasia)
   + `techo_intensivo_huerto` + `agua_cosecha_lluvia` + `techo_biosolar`.
4. **Ribera o canal (Mapocho, Zanjón de la Aguada, canal San Carlos)**: `agua_renaturalizacion_cauce` + `agua_humedal_urbano` + `parque_bosque_esclerofilo`
   + `suelo_muro_piedra_seca`.

Cada receta debe cumplir: ≥ 4 tipologías distintas, ≥ 3 estratos, ≥ 70 % nativas, 9 de 14 patrones, luz ≤ 2.700 K.

---

## Referencias
- Browning, W. D., Ryan, C. O., Clancy, J. O. (2014). *14 Patterns of Biophilic Design: Improving Health and Well-Being in the
  Built Environment*. Terrapin Bright Green. https://www.terrapinbrightgreen.com/reports/14-patterns/
- Kellert, S. R., Calabrese, E. F. (2015). *The Practice of Biophilic Design*. https://www.biophilic-design.com/
- Kaplan, R., Kaplan, S. (1989). *The Experience of Nature: A Psychological Perspective*. Cambridge University Press.
- Taylor, R. P. et al. (2011). "Perceptual and physiological responses to Jackson Pollock's fractals". *Frontiers in Human Neuroscience* 5:60.
- Li, X., Zhang, C., Li, W., Ricard, R., Meng, Q., Zhang, W. (2015). "Assessing street-level urban greenery using Google Street
  View and a modified green view index". *Urban Forestry & Urban Greening* 14(3): 675–685.
- Santamour, F. S. (1990). "Trees for urban planting: diversity, uniformity, and common sense". *Proc. 7th Conf. Metropolitan Tree Improvement Alliance*.
- Ministerio del Medio Ambiente (2022). DS 1/2022, Norma de emisión para la regulación de la contaminación lumínica (DO 18-10-2023),
  art. 6. https://www.bcn.cl/leychile/navegar?idNorma=1197027
