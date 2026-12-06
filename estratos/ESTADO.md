# Estado de Estratos / NETEO (se actualiza en cada subida)

Última actualización: 2026-12-05 23:00

## Terminado y en el repo
- Visor 3D (núcleo, 8 módulos de Estratos, iteración 2 de UX y rendimiento, cámara por escala de módulo).
- Modo inmersivo «Mirar desde aquí» (cielo real, contaminación lumínica, transición mapa → primera persona, API de antes/después).
- NETEO, investigación y plan: `docs/neteo/` (DISENO.md, PLAN.md, métricas, generación, biofilia, UX, guion) y `docs/accesschile/` (análisis del material de Rai).
- NETEO, datos: `data/neteo/` (coeficientes, 49 intervenciones, 59 especies, escenas de los 3 modos con línea base y resultados precalculados, accesibilidad: reglas OGUC, costos SERVIU, Project Sidewalk, rutas como paquetes), `data/accesschile/` (estado de veredas 2011 por manzana).
- NETEO, motor (`visor/src/sim/neteo/motor/`): Worker con el esquema de restricciones 0.2 (3 modos), evaluador científico corregido (sombra, red decreciente, agua por estación, UTCI, p10–p90), accesibilidad como restricción dura, programa del modo 3 (casas, parque, rechazo por norma). 30 pruebas en `scripts/neteo/pruebas/`.
- NETEO, capa 3D y animación de reconstrucción (`capa3d.ts`, `vegetacion.ts`, `fachadas.ts`, `shaders.ts`).

- NETEO, IFC/BIM en vivo (`visor/src/sim/neteo/ifc/`): carga con web-ifc por CDN, detecta «Boston de Revit», ubica, rota, valida con semáforo y exporta cambios por GUID. Muestras en `data/neteo/ifc_muestras/`.

- NETEO, módulo en el visor (`visor/src/sim/neteo/index.ts`, `panel.ts`, `ficha.ts`): selector de los 3 modos, objetivos con peso y comparación honesta CO₂/O₂ vs evitar cemento, encargo con chips, mapa de élites en vivo, 3 alternativas y ficha «manzana neta» (base/propuesta/Δ con p10–p90, quién paga, quién aprueba). Con respaldo precalculado si el motor tarda. Activa «NETEO» en Simulaciones.

## En curso (aún no está en el repo)

- Antes/después en primera persona (`inmersion.ts`) y asamblea antes/después (`asamblea.ts`).
- Motor: eje «Acceso» con paquetes de ruta y alternativa ambiciosa.
- 3D: calidad visual del «después» y LOD.
- Inmersión: fundido con la misma cámara y sin tirón.

## Problemas conocidos
- Algunas métricas del motor salen con unidades erróneas (fracción de vereda en sombra > 1, ΔT del modo 2); se están corrigiendo.
- El modo 3 tarda > 8 s en vivo: el panel muestra la corrida precalculada.
- El «después» de la escena de mismo presupuesto se ve con poco verde; vienen las variantes «calle vivible» y «ambiciosa».
