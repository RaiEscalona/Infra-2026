# NETEO · V3 · «Mirar desde aquí»: el antes y el después a pie de calle

Archivo: `inmersion.ts` (agente E). Exporta `entrarNeteo(ctx, sel, arg, resultado?)`. `index.ts` (C) la conecta como `entrar`.
`arg` puede ser la escena materializada o el objeto `{ escena, base, variante, alternativa, metricas? }` que pasa `index.ts`.
Si falta algo, toma lo que tiene el panel (`__neteo.S`) o, como último recurso, la primera finalista de `resultado.json`.

**Pregunta que responde:** ¿cómo se ve y cómo se siente esta calle con la alternativa elegida, comparada con hoy?

**Frase para el guion:** «Bajamos a la calle en Cerro Navia un 21 de enero a las 15:00. Con DESPUÉS, el cambio se despliega
desde donde estoy parado: fachadas verdes, celosías y techos. Si mantengo B, vuelvo a ver la calle de hoy. Abajo, lo que cambia
para quien camina: −1,3 °C de UTCI en las veredas, el verde visible pasa de 0 % a 10–16 %, y la ruta accesible al CESFAM
todavía no existe: faltan 15 obras.»

## Cómo funciona

- **Motor:** `entrarInmersion({ construir })` de `src/inmersion`, que hace la transición desde el mapa. Usa `rapido: true`
  para que la primera persona aparezca en ≤ 4 s después del clic.
- **Escena de día (estilo maqueta):**
  - cielo limpio de verano con el sol en su posición real (`geo.sunPosition`, 21 de enero a las 15:00 hora de Chile);
  - tone mapping ACES y una niebla muy leve.
- **Edificios:** los de la escena (exactos, porque son los que D viste) y, alrededor, los del mapa (`edificiosDelMapa`).
  - Muros de arcilla mate y ventanas como recortes oscuros.
  - Las ventanas se dibujan con la coordenada del mundo, así que dos muros coincidentes dibujan lo mismo y no parpadean.
- **Suelos:** calzada gris, vereda de baldosa con juntas suaves y tierra en ocre.
- **La propuesta:** las `instancias()` de D (`vegetacion.ts` y `fachadas.ts`), sin copiarlas. Lo nuevo se lee por color:
  - paneles solares en azul oscuro;
  - agua de los jardines de lluvia en azul;
  - pavimento permeable en verde grisáceo;
  - techos y muros verdes, jardineras y celosías con los colores de D.
- **ANTES / DESPUÉS:** se usa el frente de `e.antesDespues` del motor (onda desde el observador de unos 4 s, vuelta en 1,5 s).
  - A los materiales de D se les inyectan `uFrente`, `uLado` y `uCentro`. Las instancias (árboles, jardineras, paneles) brotan
    al pasar el frente; las superficies se revelan por distancia con un retardo por altura, así que las fachadas se visten piso
    a piso y los techos llegan al final.
  - Los árboles existentes (`existente`) se ven en los dos estados.
  - Mantener **B** muestra el antes al instante.
- **Punto de vista por visibilidad real:**
  - Candidatos en el eje de las calzadas cada 8 m, a ≥ 6 m de los muros (hasta 56 repartidos) y sin plantas en ≥ 2,2 m. Cada uno se prueba con
    8 rumbos a 8° de altura, renderizando ids a 80×50 px.
  - Puntaje: píxeles de fachadas intervenidas + 1,5 × los de techos intervenidos o paneles, menos una penalización cuando los
    árboles ocupan más del 12 % del cuadro.
  - La captura del techo usa el punto y el rumbo con más techo intervenido visible.
- **Recorrido:** 20 s por un riel Catmull-Rom de 24 m a lo largo de la calle elegida, mirando hacia el cambio. Al final gira hacia
  el mejor techo. También se puede caminar con WASD o las flechas.
- **Cifras de abajo**, con su confianza (● medido, ◐ modelado, ○ estimado):
  - **UTCI en esta vereda:** `calor.utci_vereda_c` del motor, delta con p10–p90. Es el promedio de las veredas de la zona, no
    de un punto, y la letra chica lo dice. Agrega la LST de Landsat de la línea base (medida) y la sombra en veredas (modelada).
  - **Verde visible (GVI):** método de Li et al. 2015 (Urban For. Urban Green. 14:675, doi:10.1016/j.ufug.2015.06.006) aplicado
    al render desde los ojos: 6 rumbos × 3 inclinaciones y fracción de píxeles verdes, en ANTES y en DESPUÉS. Es modelado: el
    motor no calcula GVI.
  - **Ruta accesible al CESFAM:** paquetes de H (`data/neteo/accesibilidad/paquetes_cerro-navia.json`). Dice «sí» solo si la
    escena incluye las obras de rebaje o vereda. Agrega `acceso.tramos_empeorados` y aclara que es un escenario (en Cerro Navia
    no hay auditoría de veredas).

## Verificación (23:50, GPU real con Vulkan, m1-cerro-navia, alternativa «La recomendada» de `resultado_ambiciosa.json`)

- **Tiempo a primera persona:** 2,5 a 3,3 s en las corridas con el mapa cargando con normalidad. Con la búsqueda de vista
  activa llegó a 4,2 s (260 candidatos) y a 7 s en una corrida en que el mapa tardó en cargar; desde entonces la búsqueda cede
  el hilo cada 12 candidatos.
- **60 fps** durante la onda, con B apretada y en el recorrido.
- **Capturas:** `visor/capturas/sim-neteo-inm-{antes,despues}.png` desde el mismo punto, y `sim-neteo-inm-techo.png`.

## Limitaciones

- **Sin mapa de sombras:** en Chromium con ANGLE Vulkan, activar `renderer.shadowMap` pierde el contexto WebGL, con PCF o con
  PCFSoft, a 2048 o menos, e incluso si se activa después de compilar. Queda opcional (`window.__neteoInmSombras = true`); por
  defecto se usan los discos de sombra de contacto de D.
- **Techos poco visibles:** los techos verdes de casas de 1 a 2 pisos casi no se ven desde 1,7 m. Por eso la captura del techo
  puede mostrar el borde con jardinera y no la cubierta.
- **Cambios en `vegetacion.ts` (de D):** copas con un nivel más de subdivisión y normales suaves, sin las flores sueltas (se
  leían como rombos flotantes). La API de `instancias()` y el LOD no cambian.
- **Cambio en `inmersion/motor.ts`:** al salir ya no se llama `forceContextLoss()`; con él, el mapa perdía sus capas custom.
- **Depuración:** quedan los interruptores `window.__neteoInmSin` y `window.__neteoInmHojas` (tarjetas de hojas, apagadas
  por defecto).
