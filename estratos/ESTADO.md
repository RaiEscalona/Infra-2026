# Estado de Estratos / NETEO (se actualiza en cada subida)

Última actualización: 2026-12-05 22:57

## Terminado y en el repo
- Visor 3D (núcleo, 8 módulos de Estratos, iteración 2 de UX y rendimiento, cámara por escala de módulo).
- Modo inmersivo «Mirar desde aquí» (cielo real, contaminación lumínica, transición mapa → primera persona, API de antes/después).
- NETEO, investigación y plan: `docs/neteo/` (DISENO.md, PLAN.md, métricas, generación, biofilia, UX, guion) y `docs/accesschile/` (análisis del material de Rai).
- NETEO, datos: `data/neteo/` (coeficientes, 49 intervenciones, 59 especies, escenas de los 3 modos con línea base y resultados precalculados, accesibilidad: reglas OGUC, costos SERVIU, Project Sidewalk, rutas como paquetes), `data/accesschile/` (estado de veredas 2011 por manzana).
- NETEO, motor (`visor/src/sim/neteo/motor/`): Worker con el esquema de restricciones 0.2 (3 modos), evaluador científico corregido (sombra, red decreciente, agua por estación, UTCI, p10–p90), accesibilidad como restricción dura, programa del modo 3 (casas, parque, rechazo por norma). 30 pruebas en `scripts/neteo/pruebas/`.
- NETEO, capa 3D y animación de reconstrucción (`capa3d.ts`, `vegetacion.ts`, `fachadas.ts`, `shaders.ts`).

- NETEO, IFC/BIM en vivo (`visor/src/sim/neteo/ifc/`): carga con web-ifc por CDN, detecta «Boston de Revit», ubica, rota, valida con semáforo y exporta cambios por GUID. Muestras en `data/neteo/ifc_muestras/`.

## En curso (aún no está en el repo)
- Panel NETEO (selector de modo, objetivos, encargo, alternativas, ficha «manzana neta»): `index.ts`, `panel.ts`, `ficha.ts`.

- Antes/después en primera persona (`inmersion.ts`) y asamblea antes/después (`asamblea.ts`).
- Motor: eje «Acceso» con paquetes de ruta y alternativa ambiciosa.
- 3D: calidad visual del «después» y LOD.
- Inmersión: fundido con la misma cámara y sin tirón.
