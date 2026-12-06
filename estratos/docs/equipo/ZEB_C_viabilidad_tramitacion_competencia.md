# ZEB C · Viabilidad, tramitación y competencia frente a NETEO

Fecha: 2026-12-05. Fuentes: investigación Zero Extra Budget de Rai (`Infra-2026/zero-extra-budget/`: Z13, Z14, Z15, Z16 y sus
datasets; Z11 para competidores) y la de Sergio (`Infra-2026/investigacion-herramientas/herramientas-similares.md`), contrastadas
con `investigacion/neteo/DISENO.md`, `PLAN.md`, `investigacion/accesschile/C_tecnica_producto.md`, `motor/restricciones.ts`,
`motor/programa.ts`, `motor/motor.ts` (`reparar()`), `ifc/validar.ts`, `ficha.ts` y `sim/normativa/index.ts`.
Entregables de datos (parches, no se editó código): `data/neteo/zeb/restricciones_viabilidad.json` y
`data/neteo/zeb/tramitacion_por_intervencion.json`.

Aviso: la ronda de Rai se hizo sin Croma; Z15 se está rehaciendo. Las cifras con confianza media o baja lo dicen en el JSON.

---

## 1. Viabilidad: qué se puede tocar de un edificio existente

### Lo que dicen Z13 y Z14
- **Arquitectura (Z13).** 66 elementos en 4 niveles: N0 libre (1), N1 equivalencia de desempeño (16), N2 lo valida el
  arquitecto (20), N3 no modificable (29). De las 49 intervenciones del catálogo, en un predio con permiso solo 6 son N1
  (techo frío, hormigón con menos clínker, lecho seco, desellado, jardín xerófito, pradera nativa). Todas las fachadas y casi
  todos los techos son N2: cambian la imagen del edificio. Bosquete en podio, madera, terrazas del cielo, podio escalonado,
  patio y primer piso permeable son N3 (cambian el volumen o la estructura).
  Cuidado: el README de Rai dice "6 de 49", pero el dataset cuenta 18 N1 porque incluye suelo libre y espacio público.
  El JSON usa el dataset.
- **Holguras invisibles (Z13).** En el expediente real Prat-Lira (409 departamentos) la altura libre tiene **5 cm** de
  holgura sobre el mínimo de 2,30 m, y la superficie común está a **22,4 m²** del tope del 20 %. Un techo habitable o una
  capa nueva de piso puede romper la norma sin que la geometría lo muestre.
- **Estructura (Z14).** En un edificio de muros de hormigón armado (la tipología dominante sobre 4 pisos), los muros, vanos,
  subterráneos, la resistencia del hormigón y los espesores no se tocan sin ingeniero. Un mismo muro carga peso, resiste el
  sismo y separa departamentos. La norma chilena limita la deriva a 0,002 h. Lo liviano en techo y fachada sí se puede tocar.
- **El IFC miente sobre lo portante.** En el IFC Duplex, solo 7 de 57 muros tienen `LoadBearing=True`, y 20 de 21 losas lo
  tienen aunque Revit las marca como no estructurales. Ningún IFC de arquitectura trae cargas ni armaduras. Regla:
  `False` significa **desconocido**, nunca "se puede perforar".

### Cargas: el repo frente a Z14
| Intervención | Repo (`intervenciones.json`) | Z14 | Efecto |
|---|---|---|---|
| Techo extensivo | 80–150 kg/m² | 120 / 200 / 250 (sustrato de 6 / 10 / 15 cm) | Sin refuerzo solo cabe el de 6 cm |
| Semi-intensivo | 150–300 | 250–500 | Existente: solo con ingeniero |
| Intensivo/huerto | 400–700 | >500 + uso | Ídem |
| Bosquete en podio | 1.000–1.500 | 1.500–2.200 | 5 a 7 veces la losa de estacionamiento; solo obra nueva |
| FV | 15–25 | 15–25 en rieles; 30–100 lastrado | Memoria de cálculo SEC si el FV pesa ≥10 % del peso sísmico |
| Biosolar | 100–180 | 135–275 (suma propia) | Supera 133 casi siempre |
| Jardinera de balcón | 150–300 kg/ml | 175–345 kg/ml = 81–152 % del momento de diseño | Solo con ingeniero |

### Carga admisible por cubierta (regla `1,2·W ≤ 1,6·L`, NCh3171 + NCh1537)
| Cubierta | L de diseño | W máximo agregado sin refuerzo |
|---|---|---|
| Losa HA, techo solo de mantención (caso típico) | 100 kg/m² | **133 kg/m²** |
| Losa HA con sobrecarga reducida por pendiente o área | 30 | 40 |
| Azotea o terraza transitable de vivienda | 200 | 267 |
| Balcón ≤10 m² / podio de estacionamiento | 300 | 400 |
| Techumbre liviana (cerchas, zinc), casas de 1–2 pisos | 30 (**supuesto**) | 40: solo FV en rieles y techo frío |

### Qué cambia en el motor (parche en `restricciones_viabilidad.json`)
1. `carga_techo_max_kg_m2: 150` no sale de ninguna norma. Debe pasar a un **tope por cubierta, con 133 por defecto**. Con 133,
   `techo_verde_nativo` (120) sigue pasando, pero `biosolar` (140) queda fuera sin cálculo; hoy `reparar()` lo deja pasar.
2. Con la frase "con cálculo estructural" el tope sube a 600 sin dejar rastro. Debe seguir subiendo, pero la propuesta tiene
   que quedar marcada como `requiere_tramite`.
3. El filtro debe usar la carga saturada máxima, menos la grava retirada (90–100 kg/m²).
4. Hay que agregar `contexto_obra`: obra nueva / anteproyecto / permiso sin recepción / existente. El mismo cambio puede ser
   `no_viable` en un edificio existente y `requiere_tramite` en obra nueva. Se pregunta en el paso 1 del flujo IFC.
5. Diez reglas deterministas, con fórmula y fuente: reserva de la cubierta, fracción del peso sísmico (<10 %), LoadBearing
   como desconocido, muros y subterráneos bloqueados, momento de la jardinera, grado del hormigón (Pu ≤ 0,35 f'c Ag),
   anclaje de fachada, holguras (2,30 m y 20 %), "proponer, no aplicar" y volumen según la norma urbanística.
6. Nivel por intervención, combinado por la dimensión más restrictiva (regla de Z16). **Existente:** 17 condicionadas,
   25 requieren trámite y 7 no son viables. **Obra nueva:** 42 condicionadas y 7 requieren trámite.

`validar.ts` ya revisa escala, predio, vecinos, altura del PRC y sombra. Le falta un sexto chequeo, **"Estructura (orden de
magnitud)"**: densidad de muros por piso con el material de las capas (`REGLA-05/06`), reserva de la cubierta y peso sísmico.
Siempre en ámbar como mucho, nunca en verde, porque el IFC no permite certificar capacidad.

---

## 2. Tramitación por intervención (`tramitacion_por_intervencion.json`)

Para cada una de las 49 intervenciones y cada etapa (existente con recepción, permiso sin recepción, obra nueva), el archivo
trae el trámite, quién aprueba, el plazo, el costo en derechos, la fila de Z15 y las condiciones que se suman (copropiedad,
patrimonio, SEC, vecino, SEREMI de Salud, DGA).

**Edificio existente con recepción:**
- **Sin trámite (16):** techo frío, trepadoras sobre cables (son un elemento sobrepuesto sin cimientos, OGUC 5.1.2 n.2),
  nidales y todo el paisajismo del predio.
- **Aviso (14):**
  - Expediente a la DOM al terminar, del que las viviendas están exentas: muro vivo, celosía, extensivo dentro de la carga.
  - FV: expediente, más la distribuidora y la SEC.
  - Declaración jurada con calculista (3 días hábiles, 0,75 %): semi-intensivo, huerto, biosolar, jardineras y reuso.
- **Permiso de obra menor (1)** y **permiso de edificación o solo en proyecto nuevo (7)**.
- **Bien nacional de uso público (11 `calle_*` y cauce):** municipio, más SERVIU si se toca pavimento. Z15 no cubre este
  caso, así que va con confianza baja.

**Con permiso vigente y sin recepción**, cualquier cambio es **modificación de proyecto** (OC-01: 25 días hábiles, 15 con revisor
independiente, 0,75 % prorrateado). Las variaciones menores se informan con la recepción (OC-04). Todo cabe en **un solo
ingreso**, y NETEO debe agruparlo. Plazo real promedio: **147 días** (GPS Property, primer semestre de 2026).

**Antes de la DOM:** si el edificio está en copropiedad, la asamblea extraordinaria va primero (Ley 21.442). Basta mayoría
absoluta para alterar una fachada o un techo, y se exige 66 % para construir en un bien común (huerto, terrazas). En
patrimonio, el CMN o la SEREMI convierten cualquier aviso en permiso (reglas D1 y D2).

**Cómo calza con lo que existe:**
- `camino()` en `normativa/index.ts`: cada registro trae `pasos_camino` con las mismas claves de sus 11 pasos (CIP, CMN,
  SEREMITT, permiso, recepción, SMA). Basta prender los pasos que correspondan. Hay que sumar a `AUT` 4 autoridades que hoy no
  están: Asamblea, SEC, distribuidora y SERVIU.
- `ficha.ts`, sección "Quién aprueba": `aprueba_ficha` trae el texto listo, por ejemplo "Copropietarios (Ley 21.442) · DOM
  (expediente al terminar) · CMN o SEREMI si es patrimonio". Hay **dos correcciones** a `REGLAS_PAGO`:
  1. FV no lo aprueba la DOM, solo lo archiva: lo que corresponde es "expediente + distribuidora + SEC".
  2. "Revisar carga ≤ 150 kg/m²" debe decir ≤ 133.

---

## 3. Las cinco dimensiones de Z16 frente a nuestros ejes

Nuestros ejes son objetivos: carbono, calor, agua, biodiversidad, acceso, costo y superficie. Las cinco dimensiones de Z16 son
**filtros de viabilidad**. Son cosas distintas y nos faltan los filtros.

| Dimensión Z16 | Qué tiene NETEO hoy | Qué falta |
|---|---|---|
| Arquitectónica | `mutable` por ranura y "solo fachadas" | Nivel N0–N3 por elemento; holguras (altura libre, % común); "proponer con dossier" en vez de aplicar |
| Estructural | Un solo tope `carga_techo_max_kg_m2 = 150` | Tope por cubierta, peso sísmico, LoadBearing como desconocido, bloqueo de muros y subterráneos |
| Normativa | Altura del PRC y patrimonio (`normativa`), accesibilidad 2.2.8, `camino()` genérico | Trámite **por intervención y por etapa**; copropiedad; estacionamientos mínimos (fue lo que mató el subterráneo en Z16); vigencia de reglas (DS 68 ante el TC) |
| Económica | CAPEX y mantención con p10–p90 | **"Zero Extra Budget" como restricción explícita**: ahorro de CAPEX que financie la mejora, con el ahorro operacional aparte. Z16 muestra que lo proponible hoy cuesta +675 UF y que sin la palanca grande (estacionamientos) no cierra |
| Ambiental | Fuerte: carbono a 30 años, calor, agua, biodiversidad, acceso | Carbono incorporado del hormigón y el acero (correcciones de Z03: red 0,2131 tCO2e/MWh, no 0,2017 ni el 0,3 del prototipo) |

Lo que más falta: **(a)** un nivel de viabilidad por propuesta, a la vista en la ficha
(`automatico < condicionado_revision < requiere_tramite < no_viable`); **(b)** `conflictos[]` cuando las fuentes discrepan. El
hormigón bajo carbono es N1 para Z13, "permitir con chequeo" para Z14 y "modificación con cálculo" para Z15, y debe mostrarse
el más restrictivo; **(c)** la política de Z16 de que el LLM no decide: extrae, conversa y redacta desde el JSON. Esto ya
calza con `restricciones.ts`, donde el parser es determinista y "el optimizador nunca confía en el texto".

---

## 4. Competencia

| Herramienta | Qué hace | Qué no hace (según lo encontrado) |
|---|---|---|
| **Autodesk Forma Site Design** (ex Spacemaker) | Sol, luz diurna, viento, **ruido** de calles (en beta, con tráfico promedio diario), microclima y carbono sobre masas. Lee IFC. US$ 700 al año | Sin normas chilenas, sin luz nocturna, no genera alternativas verdes con su costo en agua, no dice quién aprueba. Desde el 16-dic-2026 pausa nuevas extensiones |
| **Revi** (CChC + CENIA) | IA que revisa expedientes **de texto** para la DOM: checklist, consultas normativas, consistencia. 1.500 expedientes y 17 municipios (ago-2026) | No lee planos ni IFC; nada ambiental; no propone cambios. **La CChC es sponsor: es complemento, nunca rival** |
| Huella Construcción (CDT/CChC) | Mide el carbono del ciclo de vida, gratis | Mide, no optimiza (Z11) |
| TestFit, Giraffe, Archistar | Cabida, rentabilidad, verificación de normas en otros países | Sin verde, agua ni accesibilidad |
| One Click LCA, EC3, Tally, Preoptima | ACV y opciones de carbono | Sin presupuesto neutro, sin trámite chileno, sin 3D urbano |
| AGi32, DIALux, CadnaA, SoundPLAN | Luz invasiva y ruido, para especialistas | No son de anteproyecto ni para el vecino |

**Diferencia real**: ninguno junta estas cuatro cosas.
1. **Genera** alternativas, no solo evalúa lo que se dibujó.
2. Las genera **dentro del presupuesto** y de la viabilidad estructural y de trámite.
3. Cada cambio dice **quién lo aprueba y cuánto tarda en Chile**.
4. El resultado se muestra en 3D y en primera persona.

**En el pitch:** "Forma mide lo que dibujas. Revi revisa los papeles que entregas. NETEO te dice qué cambiar en tu IFC, con el
mismo presupuesto, y qué firma necesita cada cambio: esto es aviso, esto pasa por asamblea, esto es modificación." No digan
"somos los primeros". Y presenten a Revi como el paso siguiente: "lo que sale de NETEO llega más limpio a Revi".

### ¿Sumar ruido (DS 38/2011) y luz nocturna (DS 1/2022)?
- **Luz nocturna: sí, como capa de la ficha, no como restricción del optimizador.** Casi todo ya existe:
  - `cielo-comun` tiene la ficha DS 1/2022 por zona.
  - `normativa` ya tiene el paso SMA y `luminica_cut.json`.
  - El catálogo tiene `calle_luz_calida_rasante`, y PLAN X3 contempla luminarias de 2.700 K y conteo de estrellas.

  Costo: unas **1,5 a 2 horas** de un agente del visor. Hay que mostrar en la ficha la zona lumínica y los requisitos de los
  arts. 5–6, y marcar ✓ cuando la propuesta incluye luz cálida y rasante. El brillo del cielo sigue siendo cualitativo:
  `cielo-comun` dice que la conversión a magnitud límite no está calibrada. Riesgo bajo, y suma Creatividad frente a Forma.
- **Ruido: no como restricción; a lo más una frase en la ficha.**
  - No hay mapa de ruido ni datos de tráfico en `data/`; Sergio lo confirma.
  - El DS 38/2011 regula **fuentes fijas** (equipos, faenas), no el tráfico. Un "cumple DS 38" sobre el edificio sería engañoso.
  - Modelarlo en serio (CadnaA o SoundPLAN, o un modelo tipo CNOSSOS con tráfico) cuesta días, no horas.

  Opción barata (**unos 30 minutos**): una línea en "Quién aprueba" para FV y equipos de techo, del tipo "inversores y equipos
  de climatización son fuente fija: DS 38/2011, fiscaliza la SMA". En el pitch, el ruido queda como siguiente paso, con el
  mapa de ruido del Gran Santiago (MMA) como fuente.

---

## 5. Top 5 recomendaciones para el coordinador

1. **Cambiar el tope de 150 a 133 kg/m², por cubierta, y agregar `contexto_obra`** (agente A · motor, unos 45 minutos). Es
   la corrección con mejor relación entre costo e impacto. Saca a `biosolar` y `techo_parque` de los existentes sin cálculo
   y se defiende ante un jurado de ingenieros con la norma (NCh1537 y NCh3171) en la mano.
2. **Sección "Quién aprueba" por intervención y etapa en la ficha y el camino**, leyendo `tramitacion_por_intervencion.json`
   (agente C · visor, unas 1,5 horas). Implica corregir FV (aviso, distribuidora y SEC), poner la asamblea antes de la DOM y
   mostrar "un solo ingreso, 25 días hábiles legales y 147 reales". Es lo que ningún competidor muestra.
3. **Semáforo de viabilidad en cada tarjeta** (`automatico / condicionado / trámite / no viable`) y "proponer con dossier,
   no aplicar" en el modo IFC. Con un chequeo estructural de orden de magnitud en `validar.ts` que no pase de ámbar, y con
   `LoadBearing=False` tratado como desconocido. Responde la pregunta "¿y esto lo firma alguien?".
4. **Contar Zero Extra Budget con honestidad.** Lo que hoy se puede proponer no cierra en cero (Z16: +675 UF). Hay que
   mostrar el ahorro operacional aparte y presentar la palanca grande (estacionamientos) como "bloqueada por el PRC; la
   detectamos y la dejamos fuera". Eso es una demostración de que hay reglas reales detrás. Además, corregir el factor de
   red del prototipo (0,3) a 0,2131.
5. **Pitch frente a Forma y Revi, más luz nocturna como capa**, unas 2 horas. Usar la frase de la sección 4 y presentar a Revi
   como aliado (la CChC es sponsor). Sumar la ficha DS 1/2022 reutilizando `cielo-comun`. El ruido queda fuera del
   optimizador y solo como nota de fuente fija para equipos de techo.
