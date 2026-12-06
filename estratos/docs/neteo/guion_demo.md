# Guion de demo · NETEO · 3:00 · jurado CChC (Infra Futuro)

Versión definitiva (G1 del PLAN), 05-12-2026 23:00. Reemplaza la versión centrada en Renca.
Rúbrica: **Impacto 35** · Creatividad 25 · Funcionalidad 25 · Técnica 15. Por eso el modo 1 se lleva 1:50 de los 3:00: es
donde está la historia de impacto (la "calle vivible"); los modos 2 y 3 prueban que la misma máquina sirve a la constructora.

**Historia central: el arco honesto.** Le pedimos a NETEO lo que pediría un técnico ("solo fachadas y techos, mismo
presupuesto que repavimentar") y se lo mostramos a 200 vecinos sintéticos antes de gastar un peso. Mismos vecinos en todas las rondas:
- **Solo verde, mismo presupuesto: 41 %.** 21 de 26 frases en contra pedían veredas; ninguna habló de calor.
- **La calle que escucha (veredas primero, verde con lo que sobra), mismo presupuesto: 68 % (61–74).** Repavimentar igual tiene
  75 % (69–80): los intervalos se cruzan, o sea, queda estadísticamente cerca. Y además refresca la vereda, conecta las rutas
  al CESFAM, al paradero y a la plaza, y captura carbono.
- **Todas las veredas más el verde: 65 % (58–71), pero cuesta 6.200 UF, 2,6 veces más.** Pagar 2,6 veces no suma apoyo.

**No se dice "ganamos" ni "le gana a repavimentar".** El aprendizaje: la gente quiere veredas primero y verde después, y NETEO
permite medir ese trade-off (apoyo, sombra, rutas y plata) antes de gastar.

**Reglas de cifras.** Solo se dice en voz alta lo que está en esta tabla de cifras y aparece en pantalla con su fuente.
`[PENDIENTE]` = no se dice hasta tenerla. Nunca se redondea hacia arriba. Rangos p10–p90 cuando la ficha los muestra.

---

## 0. Cifras de la demo (con fuente)

| # | Cifra que se dice | Valor exacto y confianza | Fuente |
|---|---|---|---|
| C1 | 465 personas, 104 de 60 años o más, 35 con dificultad para moverse | 465 / 104 / 35 · medido | INE Censo 2024 por manzana, `data/neteo/escenas/m1-cerro-navia/linea_base.json` (`poblacion`). El Censo por manzana publica 60+, no 65+ |
| C2 | "40 grados de superficie" | LST media **40,3 °C** (p10–p90 39,4–40,7) · medido | Landsat 8/9 ST_B10, mediana dic-2025 a mar-2026, 30 m; `linea_base.json` `calor.lst_verano_c`. **Ojo:** el pedido decía 40,2 (valor viejo de PEDIDOS.md); la línea base vigente dice 40,3. Es temperatura de superficie a las ~10:30, no del aire |
| C3 | "el 10 % tiene copa de árboles" | **10,5 %** del área con copa ≥ 2 m · modelado | Meta/WRI Canopy Height 1 m (imágenes ~2018-2020), `linea_base.json` `verde.copa_pct` |
| C4 | 1,1 millones de personas en la RM viven en manzanas con veredas malas o inexistentes | 1,10 M (809 mil MALAS + 289 mil INEXISTENTES) · medido, **dato de 2011** | Precenso INE 2011 (GORE RM) cruzado con las 66.867 manzanas del Censo 2024; `investigacion/accesschile/B_edificios_calles_inversion.md` |
| C5 | Repavimentar igual = 2.352 UF | 2.352,5 UF = 2.332 m² × 1,0089 UF/m² · estimado | Acera de hormigón SERVIU Valparaíso 2025; anchos de vereda estimados (28 de 28 tramos sin dato OSM). `restricciones.json` referencia X |
| C6 | 20.000 propuestas en ~2 s | 20.201 evaluadas, 2.002 ms (modo 1 precalculado) | `resultado.json` (`evals`, `ms`); el panel muestra "N evaluadas" y "s desde el clic" |
| C7 | Vecinos: repavimentar igual 75 % (69–80); NETEO solo verde 41 % (34–48) | 0,75 y 0,41 · n = 200 · IC 95 % de Wilson · exploración, no encuesta | 75 %: corrida final `data/sim/asamblea/web/grabaciones/neteo_m1_final.json`. 41 %: corrida anterior con los mismos 200 agentes (`neteo_m1_vivible.json`, `apoyos` [0,75, 0,41, 0,62]); el "solo verde" no entró en la corrida final. Decirlo así si preguntan |
| C8 | 21 de 26 frases en contra del "solo verde" pedían arreglar las veredas; ninguna habló de calor | 26 frases de agentes con puntaje ≤ 3; 21 piden veredas; 0 mencionan calor, sombra o frescor | `neteo_m1.json`, eventos `voces` del caso B cruzados con `respuestas` (recontado). |
| C9 | 200 vecinos sintéticos | 159 de Cerro Navia, 34 de Renca, 7 de Pudahuel (radio 1,5 km) | Misma grabación, `agentes` |
| C10 | Ruta al CESFAM: 15 obras, $22,9 millones | 660 m al CESFAM Dr. Adalberto Steeger; 12 rebajes + 3 ensanches; CLP 22.944.240 (escenario pesimista CLP 57,9 M) · estimado, **modo escenario** | `data/neteo/accesibilidad/paquetes_cerro-navia.json`, paquete `p_escena_cesfam`; costos SERVIU Valparaíso Res. Ex. 3803/2025. En Cerro Navia no hay etiquetas de Project Sidewalk: obras inferidas de la red y del precenso 2011 |
| C11 | Calle vivible, mismo presupuesto (~2.400 UF): completa las rutas al CESFAM, al paradero y a la plaza; ~150 personas con dificultad para caminar ganan ruta; vereda en sombra de 3,5 % a 16 %; ΔUTCI −0,78 °C; 184 árboles nativos (159 en orejas de la calzada); −73 tCO₂e a 30 años | CAPEX 2.400 (1.800–3.000); 34 obras de acceso (25 rebajes, 2 cruces elevados, 7 ensanches) ≈ 1.200 UF; ruta continua de 30 m a ~2.900 m; ΔUTCI −0,78 (−1,1 a −0,58) · estimado; sombra 0,035 → 0,16 · modelado; carbono −73 (−83 a −44), captura 3,2 t/año, neteo en el año 7; riego de verano 350 m³; NETEO ×2,9 frente a la regla simple | Congelado: `data/neteo/escenas/m1-cerro-navia/demo/``resultado_calle_vivible.json` (motor 23:09:38); el texto votado en `data/sim/asamblea/web/grabaciones/neteo_m1_final.json` usa exactamente estas cifras. Ese archivo **no** se regenera; el de la carpeta de arriba sí y puede diferir |
| C12 | Vecinos: calle vivible 68 % (61–74), y su IC se cruza con el de repavimentar (69–80) | 0,68 · n = 200 | `data/sim/asamblea/web/grabaciones/neteo_m1_final.json` (`apoyos` [0,75, 0,68, 0,65]). Las 18 frases en contra de la calle vivible hablan de otras prioridades y del gasto público (12), no de calor; solo 3 piden veredas, como «No me convence: arregla solo 6 de 55 tramos malos y gasta lo mismo.» |
| C20 | Calle vivible v2: todas las veredas en mal estado (55 tramos) más el verde; cuesta 6.200 UF, 2,6 veces repavimentar; vecinos 65 % (58–71): pagar 2,6× no suma apoyo | CAPEX 6.200 (4.700–7.800); 97 obras; 230 personas ganan ruta; ruta continua ~7.100 m; sombra 3,5 % → 13 %; −0,55 °C; −52 tCO₂e; 250 m³ de riego; NETEO ×1,0 frente a la regla simple | `data/neteo/escenas/m1-cerro-navia/demo/``resultado_calle_vivible_v2.json` y `data/sim/asamblea/web/grabaciones/neteo_m1_final.json`. (El "16 de 18 frases hablan del gasto" era de la corrida anterior, `neteo_m1_v2.json`: ya no se dice) |
| C13 | Solo verde (la ronda 1): ΔUTCI −0,15 °C, sombra 3,5 % → 6 %, −13 tCO₂e, mismo presupuesto | Tal como se votó | Congelado: `data/neteo/escenas/m1-cerro-navia/demo/``resultado_solo_fachadas.json` (coincide con el texto B de `neteo_m1.json`) |
| C19 | Ambiciosa (solo en preguntas): 23.000 UF, unas 10 veces la referencia; vereda en sombra de 3,5 % a 22 %, UTCI −1,1 °C, −290 tCO₂e | CAPEX 23.000 (18.000–29.000); ΔUTCI −1,1 (−1,5 a −0,81); carbono −290 (−480 a −200); 330 personas ganan ruta; riego 790 m³; NETEO ×1,3 | `data/neteo/escenas/m1-cerro-navia/resultado_ambiciosa.json` (23:01) |
| C14 | 1 m² de hormigón que no se construye evita 167 kgCO₂e; capturarlo toma 250 m² de copa durante un año | 167 kgCO₂e/m² (rango 167–600) / 0,667 kgCO₂/m² de copa·año | Felmer et al. 2022 (doi:10.3390/su14031249); Nowak et al. 2013 con descuento 0,65 para Santiago; `coeficientes.json`. Lo dibuja `comparadorHTML` en la ficha |
| C15 | Red eléctrica 0,20 tCO₂e/MWh, y la contamos bajando | 0,2017 en 2024 → 0,03 en 2050 (el 2050 es **supuesto**) | Cochilco 2025 (factor SEN); `coeficientes.json` `fe_sen_2024`, `fe_sen_2050` |
| C16 | IFC: mismos 5.722 m², hasta 1.500 UF más, netea en unos 10 años, paneles 30.000 kWh/año | Superficie ≥ 5.722 m²; CAPEX 1.400 UF (1.100–1.800); carbono neto 30 años −45 tCO₂e (−76 a −35); año de neteo 10 (7–13) según `carbono.anioNeteo` (la curva acumulada central cruza el cero en el año 9: decir "unos 10 años"); PV 30.000 kWh/año (con sombra de vecinos) · estimado/modelado | `data/neteo/escenas/m2-ifc/resultado.json` y `restricciones.json` |
| C17 | Colina: 20 casas de 60 m² en 2 pisos con patio y parque de 2.000 m²; la obra parte debiendo 150 tCO₂e | 20 casas exactas, parque 2.000 m², 27 especies; incorporado 150 tCO₂e; neto 30 años −280 (−520 a −170) **gracias a 5,5 ha de bosque nativo denso que pide 11.000 m³ de riego en verano** | `data/neteo/escenas/m3-eriazo/resultado.json`; prueba `scripts/neteo/pruebas/programa_m5.mjs` |
| C18 | Pudahuel: la zona L del PRC prohíbe «Residencial (todos)» | Cita textual del motor | PRC/PRMS RM vía MINVU IDE; `data/neteo/escenas/m3-eriazo-pudahuel/base.json`; mensaje de `motor/programa.ts` |

Cifras que **no** se dicen en el pitch aunque estén en los archivos: la cifra grande de carbono de Colina sin su riego al lado;
el −300 tCO₂e del sustituto del modo 2 (la ficha con el evaluador completo dice −45); cualquier cifra de las tarjetas de
"Alternativas" (salen del sustituto rápido y no calzan con la ficha; ver R4).

---

## 1. Requisitos de pantalla antes del ensayo 1 (si alguno falta, se usa el plan B de ese tramo)

| Id | Qué tiene que existir | Dueño | Estado a las 23:00 | Si no está |
|---|---|---|---|---|
| R1 | Línea base del modo 1 visible en el panel o en el sondaje: 465 · 104 · 35 · LST 40,3 °C · copa 10,5 %, con fuente | C | No la vi en `panel.ts`; la inmersión sí muestra "superficie hoy 40,3 °C (Landsat)" | Se dicen C1–C3 sobre la captura `visor/capturas/sim-neteo-cn-antes-aereo.png` con un rótulo pegado |
| R2 | Rótulo de C4 (1,1 M, precenso 2011) en el encuadre de apertura | C (o coordinador) | No existe capa de calidad de veredas en el visor | Se dice C4 solo en las preguntas, no en el pitch |
| R3 | Modo 1 con las corridas congeladas de `data/neteo/escenas/m1-cerro-navia/demo/` cargables desde el panel: `resultado_solo_fachadas.json`, `resultado_calle_vivible.json`, `resultado_calle_vivible_v2.json` | C | `index.ts` solo carga `resultado.json` de la carpeta de arriba | Capturas de las tres fichas, o solo el panel de asamblea |
| R4 | Tarjetas de Alternativas con cifras del evaluador (las mismas de la ficha) | C | `tarjetaHTML` usa `f.sus` (sustituto): en el modo 2 dice −300 tCO₂e y la ficha −45 | No se leen cifras de las tarjetas; se hace clic directo en "ficha ›" |
| R5 | Panel de asamblea enchufado al panel NETEO y leyendo `data/sim/asamblea/web/grabaciones/neteo_m1_final.json` (repavimentar, calle vivible, v2) | C + I | `asamblea.ts` apunta a `neteo_m1.json` | `panelHTML` de la grabación final en una pestaña aparte, o captura |
| R6 | Preset del modo 2 con presupuesto adicional ≤ **1.500 UF** (como `restricciones.json`) | C | `index.ts` dice ≤ 8.000 UF | Antes de NETEAR, editar el chip a 1.500 |
| R7 | Preset del modo 1 con `suelo` mutable (como `restricciones.json`), para que la corrida en vivo se parezca a la precalculada | C | `presetR` deja solo fachadas y techos | Usar la corrida precalculada (sin red) |
| R8 | Escena de Pudahuel accesible desde el modo Armar (o la planta `pudahuel-rechazo`) | C / A | El panel solo tiene Colina; `programa_planta.mjs` genera la planta del rechazo | Captura `sim-neteo-programa-pudahuel-*.png` o se dice sin imagen (8 s) |

---

## 2. Guion cronometrado (3:00)

Preparación: build de producción (`npm run build` y `vite preview` en un puerto propio, nunca el 5170), 1440×900 o proyector
1920×1080, GPU real, navegador con caché caliente (Three.js, web-ifc y teselas ya cargadas una vez con red), `example.ifc`
(el de Revit) en el escritorio, visor abierto en NETEO · modo **Reestructurar**, vista **Encargo**. Una persona habla y otra
maneja el mouse; la que habla no toca nada.

### Tramo 1 · 0:00–0:20 · El barrio (Impacto)
- **Pantalla:** NETEO, modo **Reestructurar** → clic en **Ir a la escena** (la cámara vuela a las 6 manzanas de Cerro Navia).
  Línea base visible (R1) y rótulo de C4 (R2).
- **Se dice:** «Seis manzanas de Cerro Navia. 465 vecinos: 104 de más de 60 años y 35 con dificultad para moverse. En verano,
  la superficie llega a 40 grados y solo un 10 % tiene sombra de árboles. Y en la Región Metropolitana, 1,1 millones de
  personas viven en manzanas con veredas malas o sin vereda.»
- **Cifras en pantalla:** C1, C2, C3, C4.

### Tramo 2 · 0:20–0:40 · El encargo y NETEAR (Funcionalidad)
- **Pantalla:** el textarea ya trae «Solo fachadas y techos, sin tocar calles, con el mismo presupuesto que repavimentar las
  veredas igual que antes». Señalar los chips: **Inversión (CAPEX) = repavimentar (2.352 UF) ± 2 %**, **Normativa PRC + OGUC 🔒**,
  **Vereda libre ≥ 1,20 m (OGUC 2.2.8)**, **Ningún tramo empeora**, **Solo nativas**. Objetivos: **Calor en la vereda** y
  **Acceso a pie**. Clic en **NETEAR →**. Se llena el mapa de élites y el mini-Pareto.
- **Se dice:** «La municipalidad tiene 2.352 UF para repavimentar igual. Le pedimos a NETEO lo que pediría un técnico: solo
  fachadas y techos, sin tocar la calle, mismo presupuesto. *(clic)* Prueba veinte mil versiones en dos segundos, todas dentro
  de la norma y sin empeorar una sola vereda.»
- **Cifras en pantalla:** C5 (chip), C6 ("20.201 evaluadas", "2,0 s desde el clic").

### Tramo 3 · 0:40–1:00 · Ronda 1: solo verde, 41 % (Impacto)
- **Pantalla:** cargar `demo/resultado_solo_fachadas.json` (R3) → tarjeta A → **ficha ›**. Panel de asamblea (R5): **Repavimentar
  igual 75 %** y **Solo verde 41 %**, con frases rotuladas "generada por el modelo, no es una cita".
- **Se dice:** «Antes de gastar, se lo preguntamos a 200 vecinos sintéticos de What If, hechos con el Censo. Repavimentar igual:
  75 % a favor. Solo verde: 41. Y leímos por qué: 21 de las 26 frases en contra pedían veredas. Adultos mayores, gente con
  discapacidad. Ninguna habló de calor.»
- **Cifras en pantalla:** C7, C8, C13 (dejar visible una frase como «Con 82 años y sin nadie que me cuide, necesito veredas firmes,
  no árboles.»).

### Tramo 4 · 1:00–1:30 · Rondas 2 y 3: la calle que escucha, y lo que no compra la plata (Impacto + Creatividad)
- **Pantalla:** cargar `demo/resultado_calle_vivible.json` (R3): encargo «calle vivible…», **calles** desbloqueado. Tarjeta A →
  **ficha ›** (sombra 16 %, −0,78 °C, −73 tCO₂e). Panel de asamblea con la grabación final: **75 %** contra **68 %**, con sus IC.
  Luego `demo/resultado_calle_vivible_v2.json` → **ficha ›** (CAPEX 6.200 UF) → asamblea: **65 %**.
- **Se dice:** «NETEO escucha. Mismo presupuesto, otro encargo: primero la ruta accesible al CESFAM, al paradero y a la plaza; con
  lo que sobra, sombra. Unas 150 personas con dificultad para caminar ganan una ruta, la vereda en sombra pasa de 3,5 a 16 %, y en
  30 años retira 73 toneladas de CO₂. Apoyo: 68. Repavimentar tiene 75, y los intervalos se cruzan: queda cerca, y además refresca.
  ¿Y si arreglamos todas las veredas? 6.200 UF, 2,6 veces más, y el apoyo no sube: 65. Lo que aprendimos: veredas primero, verde
  después, y ese trade-off se mide antes de gastar.»
- **Cifras en pantalla:** C11, C12 (ficha y asamblea de la calle vivible), C20 (ficha y asamblea de la v2).
- **Regla:** nunca "ganamos" ni "le gana". La frase es "queda cerca, y además refresca".

### Tramo 5 · 1:30–1:50 · Mirar desde aquí (Creatividad)
- **Pantalla:** con la calle vivible elegida, **MIRAR DESDE AQUÍ ↓** → baja a la vereda. **Antes**: tarjeta «Ruta accesible al
  CESFAM · no · 660 m · faltan 15 obras de rebaje y vereda». **Después**: la transformación crece desde el observador; la tarjeta
  pasa a «sí · por diseño (OGUC 2.2.8)». Clic en un árbol → **POR QUÉ ESTÁ AQUÍ**. **SALIR · ESC**. (Sin recorrido de 20 s.)
- **Se dice:** «Bajemos a la vereda. *(Antes)* A la ruta al CESFAM le faltan 15 obras para una silla de ruedas: 22,9 millones.
  *(Después)* Mismas casas: la vereda primero, la sombra después. *(árbol)* Y cada árbol dice qué regla lo puso aquí.»
- **Cifras en pantalla:** C10 y C11 (tarjetas de la inmersión: «UTCI en esta vereda −0,78 °C vs. hoy»), siempre que la inmersión
  cargue la corrida congelada de `demo/`.

### Tramo 6 · 1:50–2:20 · Modo 2: el IFC de una constructora (Funcionalidad + Técnica)
- **Pantalla:** modo **Optimizar** → **Ir a la escena** (predio residencial de Cerro Navia). **Subir IFC** (o arrastrar
  `example.ifc` al mapa). Aviso ámbar: «Este modelo no sabe dónde está (Revit lo deja en Boston). Ubícalo tú.» Clic para soltar
  en el predio, girar con **−1° / +1°** (teclas `[` `]`), semáforo verde. Chips: **Superficie útil ≥ la base**, **Inversión ≤ 1.500
  UF** (R6). **NETEAR →** → tarjeta A → **ficha ›**: «Carbono neto 30 años −45 tCO₂e (p10–p90 −76 a −35)», y debajo el
  comparador «frente a evitar cemento».
- **Se dice:** «Si eres constructora, subes tu IFC tal como sale de Revit. Revit lo deja en Boston; lo ubicamos, lo validamos
  contra los vecinos y la norma, y lo neteamos: los mismos 5.722 metros, hasta 1.500 UF más. Netea su carbono en unos diez años,
  con una red que hoy emite 0,20 toneladas por megawatt-hora y que contamos bajando. Y ojo: el carbono no se netea plantando.
  Un metro de hormigón que no se construye son 167 kilos; capturarlos toma 250 metros de copa un año entero. Se netea reusando.»
- **Cifras en pantalla:** C16, C15 (fuente de la ficha), C14 (comparador).
- **Si el IFC en vivo falla** (sin red, web-ifc no carga): se salta la subida y se dice «este es el IFC ya leído», con la
  corrida precalculada del modo 2; el resto del tramo es igual.

### Tramo 7 · 2:20–2:45 · Modo 3: un sitio vacío, y la norma que dice que no (Funcionalidad)
- **Pantalla:** modo **Armar** → **Ir a la escena** (Colina · 10,7 ha en zona que permite vivienda). Chips de **PROGRAMA**:
  **20 casas · 2 pisos · 60 m² · patio ≥ 20 m²** y **Parque ≥ 2000 m²**. **NETEAR →** → **ficha ›**. Luego, 8 segundos:
  Pudahuel (R8) con el aviso «La zona L del PRC prohíbe «Residencial (todos)». No se pueden armar 20 casas…».
- **Se dice:** «Y en un sitio vacío: 20 casas con patio y un parque de 2.000 metros en un eriazo de Colina. Las dispone, las viste
  y te dice la verdad: aquí no hay qué reusar, la obra parte debiendo 150 toneladas, y pagarlas con bosque cuesta agua. *(Pudahuel)*
  El mismo encargo en Pudahuel: rechazado. La zona L prohíbe vivienda, y NETEO lo cita.»
- **Cifras en pantalla:** C17, C18.

### Tramo 8 · 2:45–3:00 · Cierre
- **Pantalla:** volver al modo **Reestructurar**, vista aérea con la calle vivible (selector global en **B = Después**).
- **Se dice:** «Un solo motor para tres preguntas: qué le hago a mi barrio, a mi proyecto y a mi sitio. Con la plata que hay,
  dentro de la norma, y midiendo lo que quiere quien camina la vereda antes de gastar. NETEO: la ciudad, con las cuentas claras.»

**Cortes si vamos atrasados** (en este orden): el clic en el árbol del tramo 5; la frase del comparador de cemento del tramo 6
(queda para las preguntas); la mitad de Colina (se dice solo Pudahuel). Nunca se cortan los tramos 3 y 4: son la historia.

**Conteo:** ~410 palabras habladas en 180 s (2,3 palabras/s) con ~25 s de silencio para animaciones. Cronometrar en los dos
ensayos; meta ≤ 2:55 para tener margen.

---

## 3. Pitch de 30 segundos

«En la Región Metropolitana, 1,1 millones de personas viven en manzanas con veredas malas o sin vereda. NETEO toma tu barrio,
tu proyecto BIM o tu sitio, le dices qué no se toca y cuánta plata hay, y en dos segundos prueba veinte mil rediseños dentro de la
norma. En Cerro Navia propusimos verde y 200 vecinos sintéticos le dieron 41 %: pedían veredas. Con el mismo presupuesto, veredas
primero y verde después: 68, cerca del 75 de repavimentar igual, y además más fresca y con rutas al CESFAM. Gastar 2,6 veces más
no subió el apoyo. Ese trade-off ahora se mide antes de gastar. NETEO: la ciudad, con las cuentas claras.»

(~95 palabras; leído en 30 s a ritmo de pitch. Cifras: C4, C6, C7, C12, C20.)

---

## 4. Preguntas probables del jurado (con lo débil dicho de frente)

1. **«¿Los vecinos sintéticos son una encuesta?»** No. Son 200 agentes de What If Chile construidos con el Censo (159 de
   Cerro Navia), que responden con un modelo de lenguaje. Están validados a nivel nacional y por grupos (error medio 8,2 puntos),
   **no por comuna**; el IC 95 % solo cubre el muestreo, no el error del modelo, y la posición política es imputada (correlación
   con SERVEL 0,49). Por eso decimos "cerca": 68 % (61–74) y 75 % (69–80) se cruzan, y 65 % (58–71) también se cruza con 68.
   El 41 % del "solo verde" viene de una corrida anterior con los mismos agentes, no de la final. Entre corridas, repavimentar se
   movió entre 74 y 75 %. Lo usamos para encontrar lo que se nos pasó (las veredas), no para decir cuánta gente apoya. La
   participación real sigue siendo necesaria.
2. **«−0,78 °C es poco.»** Sí, y lo decimos: es el UTCI medio de **toda** la vereda a las 15:00 del 21 de enero. Bajo cada árbol la
   baja es de varios grados; el promedio se diluye. La cifra que cambia la vida de alguien es la sombra: de 3,5 % a 16 % de la
   vereda. La temperatura de 40,3 °C es de superficie (Landsat), no del aire, y su modelo es asociación, no causa.
   *Si preguntan «¿y con más plata?»:* la variante ambiciosa cuesta 23.000 UF, unas 10 veces la referencia, y lleva la sombra al
   22 % y el UTCI a −1,1 °C. Lo débil: con 10 veces la plata solo rinde 1,3 veces más que la regla simple, y riega 790 m³ en
   verano. La calle vivible es la que cabe en el presupuesto que existe.
3. **«¿Cómo saben el estado real de las veredas de Cerro Navia?»** No lo sabemos del todo. El único dato oficial por manzana es el
   precenso **2011**; Project Sidewalk no tiene etiquetas en esa zona, así que la ruta al CESFAM está en **modo escenario**: 15 obras
   inferidas de la red y del precenso, $22,9 M en el escenario base y $57,9 M en el pesimista. Los 28 anchos de vereda son
   estimados por clase de calle y las 100 alturas de edificio también. Por eso la herramienta diseña, no audita: el paso
   siguiente es una caminata con la junta de vecinos o Project Sidewalk.
4. **«¿De dónde salen los costos?»** Acera de hormigón a 1,0089 UF/m² y rebajes con baldosa táctil de la resolución del SERVIU
   Valparaíso 2025 (no de Santiago); el resto, de `intervenciones.json`, con varios costos convertidos o supuestos. Por eso el
   CAPEX va con rango: 2.400 UF, entre 1.800 y 3.000. La igualdad de presupuesto es ±2 % sobre el valor central.
5. **«¿De verdad netea carbono?»** En un barrio que ya existe, el carbono es chico: −73 tCO₂e en 30 años con la calle vivible,
   −45 en el IFC. La palanca grande es **no demoler**: rehacer las 21.898 m² de Cerro Navia en hormigón costaría del orden de 3.700
   tCO₂e (21.898 × 167 kg; hasta 13.000 con el techo del rango, 600 kg/m²). Contamos la red bajando de 0,20 a 0,03 tCO₂e/MWh al
   2050; ese 0,03 es un supuesto de la ley de carbono neutralidad. Contarla fija inflaría el ahorro de los paneles.
6. **«¿Y el agua?»** No se netea, y la ficha lo dice: la calle vivible riega 350 m³ en verano y no retiene lluvia en invierno.
   Para netearla hace falta cosecha con estanque, con su volumen y su costo; no está en esta versión. En Colina, el bosque que paga
   el carbono pide 11.000 m³ de riego: si se le pone tope al agua, el frente cambia y la cifra de carbono baja.
7. **«¿Funciona con un IFC real?»** Lee IFC2X3 e IFC4 con web-ifc 0.0.81 en el navegador (el archivo no sale del computador),
   detecta el "Boston de Revit", ubica, rota y valida. Probado con dos muestras (Revit IFC2X3 e IFC4); un IFC real de 50 a 200 MB
   tarda más y no lo medimos. Devuelve los cambios por GUID de elemento (CSV), no un IFC modificado.
8. **«¿Quién lo usa y qué pasa con la norma?»** La constructora, con su IFC, para llegar al permiso y a la participación con un
   proyecto que netea; la DOM y la SEREMI, para decidir dónde invertir. La norma es una restricción dura: el motor lee la zona del
   PRC (MINVU IDE) y rechaza lo que no cabe, como las casas en Pudahuel, citando el texto. Lo débil: muchas zonas no traen altura
   máxima abierta (la ordenanza está en PDF) y el motor no la inventa; y la accesibilidad (OGUC 2.2.8, DS 30/2023) la aplicamos
   por diseño porque hoy nadie la revisa en el permiso.

---

## 5. Plan B sin red

Principio: la demo entera corre sin red si se prepara bien; lo único que depende de la red es lo que se carga por CDN, las
teselas del mapa base y la asamblea en vivo.

| Pieza | Sin red | Preparación |
|---|---|---|
| Visor | **Build de producción** (`npm run build` + `vite preview --port <propio>`) servido local; nada de HMR | Probarlo con el Wi-Fi apagado en el ensayo 2 |
| Three.js (`three@0.160.0`), astronomy-engine, web-ifc@0.0.81 | Vienen por CDN (jsdelivr): sin red **no cargan** salvo que estén en la caché del navegador | Abrir la demo completa una vez con red en el mismo perfil del navegador y no limpiar caché. Si no basta: el video de respaldo |
| Mapa base (OpenFreeMap) | Sin red no hay teselas: fondo vacío, edificios Overture locales sí | Caché caliente recorriendo las tres escenas con red; si falla, la demo se hace en la escena 3D, que no depende del mapa base |
| Motor | Corre en un Worker local; si no está, el panel usa la **corrida precalculada** y lo dice («Repetición de la corrida precalculada (sin red ni motor en vivo)») | `resultado.json` de m1, m2, m3 y `resultado_calle_vivible.json` en `data/neteo/escenas/` (el build los copia) |
| Asamblea What If | **Grabación final** `data/sim/asamblea/web/grabaciones/neteo_m1_final.json` (75 / 68 / 65) y, para el 41 % del solo verde, `neteo_m1_vivible.json`; rotuladas "corrida previa grabada" con su fecha | `asamblea.ts` hoy apunta a `neteo_m1.json` (`GRABACION`): debe leer la final (R5) |
| IFC en vivo | Si web-ifc no carga, se usa la escena m2 ya convertida | Tener `example.ifc` igual, por si hay red |
| Inmersión (GPU débil o sin Three.js) | **Video de respaldo** de 1:25–1:50 (antes/después en la vereda de Cerro Navia, con la calle vivible) | Grabarlo en la ola 3 con la máquina de la demo |
| Último recurso | Capturas en `visor/capturas/`: `sim-neteo-panel-{reestructurar,optimizar,armar}-*.png`, `sim-neteo-cn-{antes,despues}-{aereo,cerca}.png`, `sim-neteo-ifc-0{1..4}-*.png`, `sim-neteo-programa-{colina-*,pudahuel-*}.png` | Ordenarlas en una carpeta con el orden del guion; el guion hablado no cambia |

Regla del plan B: se dice en voz alta qué es grabado o precalculado ("esta es la corrida de esta tarde"). Nunca se presenta una
grabación como en vivo.

---

## 6. Ensayos

- **Ensayo 1** (con red): cronometrar cada tramo; anotar dónde se pasa. Comprobar que el visor carga los tres archivos congelados de `demo/` (C11, C13, C20) y la grabación final.
- **Ensayo 2** (sin red, Wi-Fi apagado, build de producción): mismo guion; verificar que cada cifra dicha aparece en pantalla.
- Criterio G1: dos ensayos completos ≤ 3:00 sin red, y cada cifra dicha visible con su fuente.
