# Construcción de NETEO, ola 1 (desde las 22:35)
- La especificación es investigacion/neteo/PLAN.md (v1.2). El diseño y el esquema de restricciones están en DISENO.md §2b. La arquitectura está en arquitectura_sistema.md, el evaluador en evaluador_diseno.md, y la UX y el 3D en ux_3d.md. Los datos están en data/neteo/: coeficientes.json, intervenciones.json, especies.json, pilotos/ y CATALOGO.md. El prototipo está en scripts/neteo/prototipo/.
- Reglas obligatorias: REGLAS_MODULOS.md (seguridad, timeout, borrado, docker, sin commits ni perfiles AWS) y AYUDANTES.md (puedes lanzar ayudantes con esas reglas).
- **Propiedad de archivos.** Escribe SOLO en los archivos que te asigna la tabla del PLAN §3. `visor/src/sim/neteo/index.ts` es del agente C. Si necesitas algo de otro agente, deja el pedido en `visor/src/sim/neteo/PEDIDOS.md` con la sección `## Para <agente>`; puedes agregar texto ahí, pero nunca borres lo de otro.
- **Contrato.** Ya está aplicado en contrato.ts: `Seleccion.neteo`, `Escenario.etiquetasAB` y `Escenario.variante`.
- **Contratos compartidos** que se fijan antes, para que nadie espere a nadie (PLAN §5): escena `neteo-escena/0.1`, mensajes del Worker, la forma `Metrica` e `instancias(THREE, escena, aMundo)`, que es de D.
- **Puertos vite:** A=5211, A2=5212, C=5213, D=5214, G=5215, H=5216, E=5217. El 5170 es de Jean: no lo toques. Usa `visor/src/inmersion/vite.verif.config.ts` o un config sin HMR propio para que las ediciones de otros no te recarguen la página.
- **Dependencias.** Three.js y web-ifc@0.0.81 se cargan por CDN con `import()` diferido; no se instalan paquetes npm.
- **Verifica.** `npm run typecheck` debe quedar limpio en tus archivos. Haz pruebas con criterio de aceptación medible (PLAN §3) y capturas en visor/capturas/sim-neteo-*. Mira tus capturas y corrige.
- **Plazo de la ola 1: 90 minutos.** Hito: "NETEAR" de punta a punta en el modo 1 (Cerro Navia) con animación. Entrega un informe breve: qué cumple, qué no y qué cifras salieron.
