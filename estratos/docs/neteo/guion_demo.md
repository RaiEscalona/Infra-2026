# Guion de demo · NETEO · 3 minutos · jurado CChC

Eje: **no demoler, transformar.** Lugar: **Renca**, la comuna caliente y pobre. Modo principal: **"Mirar desde aquí"** con el
interruptor **ANTES / DESPUÉS**. Cierre: dos capas de validación, **What If** (qué opinan los vecinos) y **Normativa** (qué permite la ley).

Regla: solo se dicen en voz alta cifras marcadas **[dato]** (están en `data/`). Las marcadas **[motor]** se leen del resultado del
optimizador el día de la demo; si el motor no las tiene, se dicen como rango modelado o no se dicen. Nada de cifras de la maqueta.

Preparación: modo demo con la alternativa precalculada de la zona (JSON en `data/neteo/`), red apagada salvo What If (o su resultado
guardado y marcado como tal), GPU real, 1440×900 o proyector 1920×1080, el IFC de ejemplo ya descargado en el escritorio.

---

| Tiempo | Pantalla | Qué hace quien presenta | Qué dice |
|---|---|---|---|
| **0:00–0:20** · El problema | Visor en Santiago, capa de temperatura superficial por comuna. Clic en **Renca**: el pilar se enciende | Clic en Renca; el panel muestra las 3 cifras de partida | «Este verano, los techos y calles de Renca llegaron a **40,6 °C** de temperatura superficial; Vitacura, **34,7**. Casi **6 grados** de diferencia **[dato: Landsat 8/9, verano 2025-26]**. En Renca la pobreza por ingresos es **18,7 %**, en Vitacura **0,8 %** **[dato: CASEN SAE 2024]**, y cada vecino tiene **3,4 m²** de verde **[dato]**. El calor en Santiago lo pagan los que menos tienen.» |
| **0:20–0:35** · La tentación | Mismas cuadras de Renca a pitch 62, el Cerro Renca atrás | Nada se mueve | «La respuesta habitual es demoler y construir de nuevo. Pero el cemento es una de las mayores fuentes de CO₂ del mundo: cada edificio nuevo parte con una deuda de carbono. Nosotros hicimos lo contrario: **no demoler, transformar**.» |
| **0:35–0:55** · El encargo | Modo **Netear**. Se dibujan 6 manzanas. En el campo de texto se escribe (ya tipeado, se pega) la frase del vecino | Pegar texto; aparecen los chips; tocar el chip de agua y bajarlo | «Le pedimos al sistema lo que pediría la junta de vecinos: *"bajar el calor sin tocar las calles ni demoler casas, con poca agua"*. La frase se vuelve restricciones que se pueden editar: **no tocar calles, no demoler, agua de secano, normativa siempre**. Y elegimos qué nos importa: carbono, calor, agua, biodiversidad, belleza.» |
| **0:55–1:15** · Netear | Botón **NETEAR**: escaneo térmico, des-construcción fantasma del pavimento y techos de zinc, la ola verde desde el cerro | Clic y silencio 6 s; dejar que la animación hable | «Primero mide. Lo fantasma es lo que cambia; lo sólido, las casas y las calles, se queda. Y desde el Cerro Renca baja vegetación nativa: quillay, peumo, espino, especies que viven con el agua que hay.» |
| **1:15–1:30** · Tres caminos | Tres tarjetas del frente de Pareto + el marcador de neteo | Pasar el mouse por B y C, elegir A | «No hay una respuesta: hay un frente de opciones. Equilibrada, máximo clima, mínimo costo. Esta, la equilibrada, **netea su huella en [motor: año]**, baja **[motor: rango] °C** y suma **[motor] especies nativas**. Cada cifra dice si es medida, modelada o estimada.» |
| **1:30–2:05** · Mirar desde aquí | **Mirar desde aquí**: bajamos a la vereda de Av. Condell. ANTES: pavimento, zinc, sol. Clic en **DESPUÉS**: la transformación crece alrededor nuestro | Clic en "Mirar desde aquí"; esperar la bajada; clic en DESPUÉS; arrastrar para mirar las fachadas; clic en un árbol | «Así se ve desde la vereda. *(Después)* Mismas casas, mismas calles. Lo que cambió es la piel de la ciudad. *(Clic en el árbol)* ¿Por qué un quillay aquí? Porque esta vereda está entre las más calientes de la cuadra **[dato: píxel Landsat]**, da sombra al paradero en la tarde y gasta poca agua. Cada decisión se puede preguntar.» |
| **2:05–2:20** · La noche | Barra de hora a las 23:00. Luces de 2.700 K, apantalladas. Mirar arriba | Arrastrar la hora; levantar la mirada | «Y de noche, luz cálida que no ilumina el cielo. Con la reforma, desde esta vereda se ven **[motor: Cielo Común] estrellas** en vez de **[dato del módulo: hoy]**. La ciudad netea su carbono y también su cielo.» |
| **2:20–2:35** · BIM *(si hay tiempo; si no, se salta)* | Volver al mapa. Arrastrar `proyecto.ifc` al visor: aparece flotando, aviso "Revit lo dejó en Boston" | Soltar en un sitio eriazo de Renca, rotar con la manija, validar (semáforo verde), Netear | «Y si eres constructora: subes tu modelo BIM tal como sale de Revit, lo ubicas, lo validamos contra los vecinos y la norma, y te devolvemos qué cambiar, elemento por elemento.» |
| **2:35–2:50** · ¿Y los vecinos? | Capa **What If**: 300 agentes del Censo 2024 de Renca responden la propuesta | Clic en "¿Qué opinan los vecinos?" (resultado guardado si no hay red) | «¿Lo quieren los vecinos? Se lo preguntamos a **What If Chile**: agentes construidos con el Censo 2024 que responden como la gente de Renca. **[What If: % apoyo]** apoya; los que no, temen perder estacionamientos. Eso vuelve al diseño como una restricción más.» |
| **2:50–3:00** · ¿Y la ley? | Capa **Normativa**: volumen fantasma rojo, todo dentro; chips de permisos | Clic en "¿Qué permite la ley?" | «Y todo cabe en la norma vigente: lo que hicimos se puede pedir mañana en la municipalidad. **Netear Renca no es un render: es un plan que se puede votar y aprobar.**» |

---

## Frases de respaldo (si preguntan)

- *¿Los °C son de aire?* «No: lo medido es temperatura **superficial** de Landsat. La baja en °C del resultado es modelada y la mostramos en rango.»
- *¿Por qué Renca?* «Es la segunda más caliente del Gran Santiago (la primera, Quilicura, es industrial) y la octava más pobre de las 32 comunas urbanas que cruzamos (18,7 %); está pegada al Cerro Renca, un corredor natural de biodiversidad.» **[dato: `data/ambiente/cruces_por_comuna.parquet`]**
- *¿Qué es el frente de Pareto?* «Las opciones donde no puedes mejorar un objetivo sin empeorar otro. Elegir entre ellas es una decisión política, no técnica: por eso se la mostramos a los vecinos.»
- *¿Se puede usar con un proyecto real?* «Sí: IFC de Revit o ArchiCAD. Leemos muros, losas y techos con web-ifc en milisegundos; si el archivo no trae ubicación, se ubica a mano en el mapa.»

## Plan B

- Si la GPU del proyector no da: video grabado de 1:30–2:20 (inmersión) con el mismo guion.
- Si What If no responde: resultado guardado, dicho en voz alta como "corrida de esta mañana".
- Si el IFC falla: se salta 2:20–2:35 sin decirlo; el guion cierra igual en 3:00.
