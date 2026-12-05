# Pedidos de materia al núcleo
1. Montar `src/sim/*/index.ts` (import.meta.glob) y pasar `ctx.data(ruta)` relativo a `data/` (materia pide `sim/materia/web/...` y `base/web/buildings.pmtiles`).
2. Al activar, materia oculta la capa `edificios` del núcleo y muestra `materia-edif` (misma fuente PMTiles, coloreada por t/m²); la restaura al apagar.
   Si el núcleo maneja la opacidad del resto de capas, que no vuelva a mostrar `edificios` mientras materia esté activo.
3. Para la tabla A vs B, llamar `leer()` con el proyecto en ambas variantes (o al cambiar el selector A/B): materia guarda el último cálculo de cada una.
4. El dibujo del proyecto (prisma) lo hace el núcleo; materia agrega al lado "su montaña" (`materia-montana`) y los arcos.
