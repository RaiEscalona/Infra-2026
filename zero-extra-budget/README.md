# Zero Extra Budget — investigación (mismo proyecto, mismo presupuesto, menor impacto ambiental)

Investigación del 2026-12-05 hecha por 16 agentes en paralelo (Claude Sonnet 5.5), orquestados con Claude Opus, como base de
conocimiento para NETEO (`estratos/docs/neteo/`). Cada misión partió de lo que ya estaba en el repo (coeficientes, especies,
intervenciones, costos) para verificarlo, corregirlo o completarlo, no para repetirlo.

**Estado:** informes completos, aún sin consolidar. Todos los agentes trabajaron **sin Croma** (error de configuración ya corregido);
Z08 y Z15 se relanzan con Croma y se actualizarán. Las cifras de este README vienen del cierre de cada agente: antes de usarlas en
el pitch, revisa el informe, su fuente y su lista de "no verificado".

## Contenido
| Carpeta | Qué hay |
|---|---|
| `reportes/` | 16 informes (Z01-Z16), cada uno con fuentes, pruebas, limitaciones y "qué confirma, corrige o refuta del repo" |
| `datos/` | Datasets JSON/CSV con fuente, fecha, unidad, tipo (medido, oficial, cotización, literatura, estimado, supuesto) y confianza |
| `misiones/` | Instrucción exacta de cada agente (`_pre.txt` es el preámbulo común) |
| `bitacoras/` | Registro de trabajo; el resumen final de cada agente está al final |
| `BRIEFING.md` | Contexto común, restricción de presupuesto y formato de datos |

Las descargas crudas y scripts (`scratch/`) quedaron en la máquina de Raimundo.

La [verificación de precios y carbono en Chile](reportes/Z01-verificacion-precios-y-carbono-chile.md) complementa Z01 con fuentes públicas, comparaciones regionales y nueve cambios de material evaluados para el simulador.

## Agentes y datasets
| N.º | Tema | Dataset principal |
|---|---|---|
| Z01 | Materiales de menor huella y costo | `materials_lowcarbon` |
| Z02 | Presupuesto y value engineering | `cost_savings_levers`, `cost_structure_reference` |
| Z03 | Carbono, ACV y tiempo de neteo | `emission_factors_cl`, `carbon_benchmarks` |
| Z04 | Flora chilena para edificios | `species_cl_verified`, `species_cl_nursery_prices` |
| Z05 | Políticas internacionales replicables | `international_policies` |
| Z06 | Diseño pasivo y eficiencia | `passive_measures_cl`, `thermal_zones_cl` |
| Z07 | Impacto ambiental (agua, calor, aire, biodiversidad) | `impact_coefficients_verified` |
| Z08 | Normativa e incentivos ambientales en Chile | `env_regulations_cl` |
| Z09 | Datos y APIs ambientales | `env_source_registry` |
| Z10 | Optimización técnica (IFC, presupuesto, solver) | `optimization_example_output` |
| Z11 | Oportunidades, competidores y funcionalidades | `competitors_carbon_tools`, `feature_candidates_scored` |
| Z12 | Casos chilenos y sobrecosto verde | `cl_green_building_cases` |
| Z13 | Viabilidad arquitectónica e intención de diseño | `element_modifiability_architecture` |
| Z14 | Viabilidad estructural | `structural_constraints` |
| Z15 | Tramitación de modificaciones de proyecto | `modification_permits_cl` |
| Z16 | Integración de las cinco dimensiones | `viability_schema` |
| Z17 | Incentivos para edificios nuevos y existentes | [Informe](reportes/Z17-incentivos-zerodelta.md) · [Datos](datos/incentivos_edificios_cl.json) · [Motor](incentivos/README.md) |

## Hallazgos principales
- **Presupuesto neutro: se sostiene en especificación, no en lo visible.** Acero de horno eléctrico (AZA 287 kgCO2e/t vs 2.550 de alto
  horno), hormigón de menor carbono (DAP Polpaico 179 vs línea base 320 kgCO2e/m³, sin precio publicado), lana de vidrio en vez de
  lana mineral (−77 % carbono, −49 % precio), orientación y menos vidrio (−33 % de demanda térmica a costo casi nulo en Santiago).
  Madera masiva, techos verdes y Passivhaus suben el costo. (Z01, Z03, Z06, Z12)
- **La palanca más grande es el estacionamiento subterráneo** (un cupo cuesta 490-650 UF y se vende en ~350 UF; mitad de cupos ahorra
  5,7-7,6 % del costo directo), pero choca con los mínimos del PRC; el DS 68 (rebaja de hasta 50 %) está ante el Tribunal
  Constitucional. (Z02, Z16)
- **Financiar sin subir el presupuesto:** incentivos de PRC (Providencia: +30 % de constructibilidad por CVS, +20 % de densidad por
  techo verde), aporte al espacio público pagado en obras, taxonomía verde T-MAS verificable por software. (Z08, Z11)
- **Hoy no existe exigencia de carbono incorporado en Chile** ni calculadora pública; el riesgo de "ya existe" es Huella Construcción
  (CChC/CDT), que mide pero no optimiza: NETEO puede ser la capa de decisión sobre esa medición. (Z05, Z08, Z11)
- **Viabilidad:** solo 6 de las 49 intervenciones de NETEO se aplican sin el arquitecto en un proyecto con permiso; 16 tocan estructura.
  El flag `LoadBearing` de los IFC no es confiable. Los techos verdes pesan 120-250 kg/m² (más que lo supuesto). El LLM no debe decidir:
  reglas deterministas y humano en el bucle. (Z13, Z14, Z16)
- **Correcciones al repo:** factor de red 2024 = 0,2131 tCO2e/MWh (no 0,2017), acero y hormigón, carbono y rendimiento FV, ET0 de
  Santiago (~1.320 mm), BAF del césped (0,5), riego de techos (442-598 mm/año), estado de conservación de la palma chilena, entre otras.
  Cada informe trae su tabla "confirma, corrige o refuta".

## Problemas conocidos
- Sin Croma en esta ronda; dictámenes de Contraloría leídos en sitios espejo (Z08, Z15 se rehacen).
- Muchos costos son declarados o modelados: ningún caso chileno tiene presupuesto auditado con y sin la medida.
- La base ICE de Bath y la API gratuita de EC3 no permiten uso comercial o caché.
