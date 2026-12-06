# Decisiones de la fusión ZEB (agente M6, 05-12-2026)

Fusión de `coeficientes_parche.json` (ZEB-A) y `coeficientes_impacto_parche.json` (ZEB-B) en `data/neteo/coeficientes.json`
(versión `neteo-coeficientes/0.2`). La versión anterior quedó en `data/neteo/coeficientes.v1.json`. El script es
`data/neteo/zeb/fusionar_coeficientes.py`: siempre parte de v1, así que se puede volver a correr. Cada coeficiente tocado lleva un
campo `zeb` con el origen (A o B), el informe, el veredicto y el valor de v1. Hay 56 ids procesados: 54 aplicados y 2 descartados por
duplicados. El archivo queda con 140 coeficientes.

## Donde A y B discrepan

| Tema | A | B | Decisión | Por qué |
|---|---|---|---|---|
| Rendimiento FV (`pv_rendimiento_santiago`) | 1.510 kWh/kWp·año, energía AC (Explorador Solar) | 1.730 (PVGIS) | **1.730**, rango [1.510; 1.830] | El render pone los paneles a 20° al norte. Nuestro `data/neteo/solar` (PVGIS con 14 % de pérdidas de sistema, que ya es energía entregada) da 1.763 a 20° N y 1.587 en plano. 1.730 queda un poco bajo lo nuestro inclinado. El 1.510 de A es el p-bajo (plano o Explorador Solar) y 1.830 es el p-alto (inclinación óptima). |
| Factor de red 2024 (`fe_sen_2024`) | 0,2131, rango [0,2017; 0,2468] | 0,2131, rango [0,2017; 0,2559] | **0,2131 con el rango de A** | El techo del rango es el dato 2025 (0,2468). El 0,2559 es de 2023, una serie más vieja. |
| Trayectoria de la red | `fe_sen_trayectoria_S2` y `_S3` (tabla anual) | — | **Se agregan las dos.** `feRed()` lee S2 como central y escala el nivel por `fe_sen_2024` muestreado / 0,2131. S3 (carbón fuera en 2040) se reporta aparte en `carbono.neto_30a_red_s3_t` | Si S3 se mezcla en el Monte Carlo, el central (S2) queda en el borde de la banda p10–p90 y la prueba de bandas falla. Además RICS pide reportar el escenario conservador por separado, no mezclarlo. |
| Hormigón (`ef_hormigon_cl`) | 320, rango [272; 365] | 320, rango [179; 330] | **320 con el rango de A** | El 179 de B es la DAP del hormigón bajo carbono, que ya tiene su propio id (`ef_hormigon_dap_bajo_carbono`). No es incertidumbre de la línea base. |
| Acero EAF (`ef_acero_eaf`) | Reemplaza 0,69 por **0,287** (EPD AZA) | No reemplaza; agrega `ef_acero_barra_cl_eaf` = 0,287 | **`ef_acero_eaf` = 0,287**, rango [0,287; 0,767]. El id de B **no se agrega** | Dos ids con el mismo número confunden. El 0,69 de worldsteel (acero crudo global) queda en v1 y en la nota. El 0,287 es de mercado (contrato 100 % renovable). |
| FV incorporada (`ei_pv`) | 1.050 | 1.050 | **1.050**, rango [800; 1.500] | Coinciden (IEA PVPS 2023). |
| Riego | `riego_techo_extensivo_mm_anio` = 520 (442–598, techo UCEN medido); ET0 1.320 | `riego_neto_ks_0_1…0_8` (48 / 154 / 272 / 520 / 910); ET0 1.320 | **Se agregan los dos**: suelo y fachadas con la tabla por ks; techo extensivo y biosolar con lo medido; ET0 anual 1.320 y de enero 6,0 | Son complementarios: B cubre el suelo según el coeficiente ks y A el techo medido. Ver la fórmula nueva en `metricas.md`. |
| Precipitación efectiva | 0,45, rango [0,3; 0,5] | 0,45, rango [0,25; 0,65] | **0,45 con el rango de B** | El balance diario de Z07 depende del ks: el rango más ancho es honesto. |
| BAF pavimento permeable | `baf_permeable_sin_vegetacion` = 0,2 | `baf_pavimento_permeable_sin_veg` = 0,2 | **Id de B**; el de A se descarta | Es el mismo concepto. El evaluador usa 0,2 para `pavimento_permeable` (antes 0,5 con `baf_semiabierto`). |
| BAF césped (`baf_cesped_cortado`) | 0,5 | 0,5 | **0,5**; se usa para `parque` | El césped no vale 1,0. La pradera usa `baf_pradera_extensiva` = 0,6. `miyawaki` y `jardin_lluvia` quedan en 1,0 (`baf_veg_conectada_suelo`). |
| BAF parcialmente sellado | 0,1, rango [0,1; 0,3] | 0,1, rango [0,1; 0,2] | **Rango de B** (BAF Berlín 2022) | — |
| Trepadoras | `baf_muro_trepadora_suelo` = 0,5 | `baf_muro_verde` 0,7 con rango [0,5; 0,7] | **Las dos**: `enredadera_cables` usa 0,5 y los paneles 0,7 | — |
| Sombra de árbol (`dutci_sombra_arbol`) | — | −5 °C UTCI (−8 a −3) | **−5** | Pendiente de 0,25 × ΔTmrt de −25 K (Lisboa). |
| Ahorro de enfriamiento por sombra | 0,10, rango [0; 0,18] | 0,06, rango [0,026; 0,097] | **0,06**, rango [0,026; 0,18] | El central es el medido (Tsiros 2010). El techo de A (árbol de 30 años al poniente) se conserva como máximo. El evaluador no lo usa. |
| Madera biogénica | 0,787 | 0,79, rango [0,75; 0,92] | **0,787 con el rango de B** | Es el mismo cálculo; A tiene un decimal más. |

## Cambios de código que acompañan la fusión (evaluador.ts y restricciones.ts)

- **MP2,5:** el ×3 fijo pasa a `c_pm25_santiago / c_pm25_eeuu_ref` = 22/10 = 2,2.
- **Pesos BAF:** se leen sin muestrear (`Mundo.fijo`). Son pesos de política de Berlín, no incertidumbre física (ZEB-B los llama "verbal-argumentativos"). Si se muestrean, el central queda en el borde de la banda.
- **Carga del techo:** el tope va por tipo de cubierta (`CUBIERTAS` en `restricciones.ts`, desde `restricciones_viabilidad.json`). Es 133 kg/m² en un edificio existente y 600 en obra nueva. Un valor antiguo de 150 en un JSON se acota a 133, salvo que se pida "con cálculo estructural": eso deja la intervención como trámite. Con 133 el biosolar (140) queda fuera sin refuerzo.
- **Obra:** campo nuevo `obra: 'existente' | 'nueva'` en la escena y en las restricciones. Sin dato, los modos 1 y 2 se toman como existente y el modo 3 como obra nueva.
- **"Mismo presupuesto":** la tolerancia se configura con `tolerancia_presupuesto`. El parser entiende "tolerancia 0,5 %", "±0,5 %" y "presupuesto neutro" (este último fija ±0,5 %). Sin indicación sigue en ±2 %.

## Genes nuevos de "mismo presupuesto" (modo 2): documentados, no implementados

`intervenciones_nuevas.json` trae 20 genes de obra gruesa, especificación y diseño pasivo: acero EAF, hormigón DAP, optimización estructural, aleros, redistribución de vidrio y otros. Todos se aplican sobre un **inventario de partidas** (m³ de hormigón, t de acero, m² de vidrio por orientación, cupos subterráneos). **Ninguna escena de `data/neteo/escenas` lo trae**: `m2-ifc/base.json` solo tiene geometría, y ZEB-B §1 encontró 0 % de `IfcElementQuantity` en los IFC de prueba. Por eso no se implementaron, para no inventar cantidades. Para activarlos hace falta:

1. Un campo `partidas` en la escena: cubicación con la cascada Qto → pset → geometría, con costo directo, GG y utilidad separados.
2. Los genes con ΔCAPEX con signo, aplicados sobre `partidas`.
3. La regla `regla_presupuesto_neutro`: Σ ΔCAPEX ≤ 0 con tolerancia de ±0,5 %.

## Lo que no se tocó

- `especies_parche.json`: los cambios de RCE, nombres y precios son para `especies.json`, que no está en el alcance de M6.
- `correcciones_a_existentes` de `intervenciones_nuevas.json`: cargas, riego y costos del catálogo. El sustituto rápido (`COEF_PROTOTIPO`) sigue con sus cifras para no romper la reproducción del prototipo. El evaluador completo ya usa las cifras nuevas de riego y BAF.
- `data/neteo/escenas/m1-cerro-navia/demo/` (congelada).
