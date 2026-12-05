# Pedidos al núcleo (módulo asamblea)

1. **Proxy de What If en la demo**: el visor ya tiene `/api → WHATIF_BACKEND` en `vite.config.ts`. Para la demo con
   corridas en vivo: `WHATIF_BACKEND=http://127.0.0.1:8701 npm run dev` y levantar el backend con
   `scripts/sim/asamblea/levantar_whatif.sh`. Sin backend el módulo usa las grabaciones (no hace falta nada).
2. **A/B del proyecto**: el módulo recuerda el proyecto que llega con `variante: 'A'` y el que llega con `variante: 'B'`
   (si difieren en pisos o uso, B se arma con el proyecto B). Sería más limpio que `Seleccion.proyecto` trajera ambas
   variantes (`proyectoB?: ProyectoSel`) para no depender del orden en que el usuario toca el selector.
3. **Lecturas de otros módulos**: el módulo las obtiene llamando a `leer()` de los demás vía `window.__visor.sims.regs`.
   Si el núcleo expusiera en `Contexto` un `lecturas(sel)` (las ya calculadas para el sondaje) se evitaría leer dos veces.
4. `whatif.ts` (`WhatIfChileApiClient.simular`) espera una sola respuesta agregada; el flujo en vivo por SSE quedó en
   `src/sim/asamblea/adaptador.ts`. Si el panel de proyecto del núcleo quiere seguir usando `simular`, puede quedarse así.
