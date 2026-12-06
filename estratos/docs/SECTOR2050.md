# Implementación de "El sector 2050", etapas 2 a 8 (diseño de Grass, doc 14) — desde 00:40
Spec: investigacion/equipo/14_diseno_etapas_2_a_8_grass.md (léelo completo, con el Anexo A) + 13_escena_base_diseno_grass.md (etapa 1, ya construida por S en visor/src/sim/sector2050/ y data/sim/sector2050/).
Alcance: la **versión mínima** de la tabla §15.2. Contrato de datos entre etapas: §3 (todos lo respetan; los tipos van en visor/src/sim/sector2050/tipos.ts, que publica P1 en los primeros 15 min).
Relación con NETEO: sector2050 es el motor exacto (MILP) para el actor municipio/organismo/privado sobre objetos con ID; NETEO (motor MAP-Elites) sigue para el diseño generativo. Reutilizar sin duplicar:
coeficientes de data/neteo/coeficientes.json cuando calcen, sombra con cielo-comun/calc.ts (importar), normativa y precedentes de data/sim/normativa, What If grabado de data/sim/asamblea.
Propiedad de archivos (§14): P1 = tipos.ts, milp.ts, plan.ts, traza.ts, scripts de medición; P2 = candidatos.ts, fisica.ts, data/sim/sector2050/web/{catalogo,precios}.json;
P3 = reglas.ts, comunidad.ts, salidas/, data/sim/sector2050/web/{reglas,llaves,hitos,fondos}.json, scripts/sim/sector2050/reglas.yaml. index.ts (panel de la tubería) lo arma P1 al final.
Reglas: CONSTRUCCION_NETEO.md (seguridad, sin commits, solo ~/proyectos/infra-futuro). Coordinación en visor/src/sim/sector2050/PEDIDOS.md. highs-js por CDN con import() dinámico, versión fija, en Worker.
