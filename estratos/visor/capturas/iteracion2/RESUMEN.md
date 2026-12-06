# Iteración 2 · resumen de fps

Build de producción, Chromium headless con GPU real (NVIDIA RTX 1000 Ada, ANGLE Vulkan), 1440×900, Santiago z15,5 pitch 60.
`fps` = cuadros por segundo de la página; `renders/s` = cuadros que el mapa vuelve a dibujar (en reposo debería ser 0).
"Moviendo" gira y desplaza la cámara en cada cuadro (prueba dura). Script: `scripts/medir_fps.mjs`.

| Caso | Reposo antes (fps / renders/s) | Reposo después | Moviendo antes (fps) | Moviendo después | renders/s tras apagar (antes → después) |
|---|---|---|---|---|---|
| sin_modulo | 58.4 / 0 | 58.5 / 0 | 35.5 | 32.5 | — → — |
| subsuelo | 60.3 / 60.3 | 58.2 / 0 | 33.5 | 32.1 | 0 → 0 |
| cielo-comun | 58.7 / 0 | 58.8 / 0 | 39.4 | 43.1 | 8.3 → 0 |
| boveda | 58.4 / 0 | 58.7 / 0 | 30.5 | 40.9 | 73.8 → 0 |
| fuego-aire | 12.8 / 12.8 | 69.1 / 0 | 8.9 | 29.7 | 12.3 → 0 |
| barrio | 57.6 / 57.6 | 58.5 / 0 | 33.5 | 35.2 | 0 → 3 |
| materia | 67 / 67 | 58.1 / 0 | 38.8 | 32.3 | 7 → 0 |
| normativa | 58.2 / 0 | 58.4 / 0 | 43.8 | 29.9 | 0 → 0 |
| asamblea | 58.5 / 0 | — / — | 43.2 | — | 0 → — |

Hallazgos:
- **fuego-aire** pasaba de 58 a 12 fps en reposo (4,5–6 fps tras el primer arreglo): miles de `map.project` por cuadro con terreno
  (cada uno consulta la elevación) y un halo que repintaba el mapa a 12 Hz. Ahora una homografía por cuadro y halo estático → 69 fps.
- **subsuelo, barrio, materia** repintaban el mapa sin parar (49–67 renders/s en reposo): las animaciones ahora duran unos segundos
  tras activar o sondear y se pausan mientras la cámara se mueve. **cielo-comun, bóveda y fuego-aire** seguían repintando tras apagarse
  (8–74 renders/s); ahora todos vuelven a 0.
- **Al mover el mapa** el costo dominante es el terreno 3D: sin terreno, 140 fps; con terreno, 30–43 fps (bajar la resolución del DEM
  no cambió nada). La meta de más de 40 fps al mover solo se cumple con cielo-comun y bóveda. Para el resto, apagar "Terreno 3D" en
  Capas de datos.
- Las mediciones son ruidosas (±5 fps al mover) porque la máquina tenía otros agentes corriendo.
