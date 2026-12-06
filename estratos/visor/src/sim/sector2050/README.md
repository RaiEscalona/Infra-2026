# El sector 2050 · etapa ① escena base (agente S)

**Qué responde.** Dado un corte libre de Gran Santiago, ¿qué objetos existen ahí (con ID estable), de qué comuna es cada pedazo, cuánta gente vive en cada uno, con qué presupuesto de referencia y qué tan buenos son los datos? Es la entrada de las etapas ② a ⑧ (candidatos, filtro, optimizador).

**Método.** Diseño de Grass (`investigacion/equipo/13_escena_base_diseno_grass.md`). Precalculado en Python para toda la ciudad (`scripts/sim/sector2050/generar.py`, ver su `CATALOGO.md`); en el navegador, `corte.ts` carga las celdas de 500 m del corte y su anillo de 150 m, decide pertenencia solo por ancla (punto en polígono), genera sitios, luminarias, cables y receptores desde el padre completo, y reparte por comuna.

**Archivos.**
- `tipos.ts`: `Objeto`, `Attr {v, src, conf}`, `CorteListo`, `Pedazo`.
- `corte.ts`: `cortar(poligono)`, `pilaresPorPedazo(poligono)` (bug del pilar §7.2), `pedazoDe(cut)`, `objetosDelPedazo(cut)`.
- `politica.ts`: dato faltante ⇒ nunca "permitida" (§6); `nivelConDatos` para el semáforo de M6.
- `aneteo.ts`: objetos → `EdificioNeteo` de `neteo-escena/0.1` con campos opcionales; lo usa `../neteo/escena_viva.ts`.
- `diagnostico.ts`: capa MapLibre por tipo, trama para generados, opacidad por confianza y ficha al clic.
- `prueba.html`: página de prueba (no es parte de la app).

**Limitaciones.** Sin SII (dominio y material en C o S), sin Google 2.5D todavía (alturas de Estratos), sin mapa de ruido MMA, sin copas NDVI, inversión y mantención SINIM como supuesto S (`f_inv`, `mant_clp_m2_anio`). Las celdas pesan ~130 MB (sobre la meta de 100 MB).

**Para el guion.** "Cualquier polígono de Santiago se convierte en menos de un segundo en una lista de objetos con nombre propio, cada dato con su fuente y su confianza, repartidos por comuna."
