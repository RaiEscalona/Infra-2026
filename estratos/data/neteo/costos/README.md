# Costos NETEO

Costos unitarios para valorizar las intervenciones de NETEO (techos verdes, arbolado, pavimentos permeables, fachadas y PV). Datos al 05-12-2026.

| Archivo | Contenido |
|---|---|
| `costos_unitarios.json` | Tiene 84 filas: UF y dólar del día (mindicador.cl) y la tabla MINVU de costos unitarios por m² para permisos de edificación (Res. Ex. 2016/2025, 1er trimestre de 2026, clases A a I y categorías 1 a 5, más galpones). Cada fila trae su valor reajustado al 3er trimestre (×1,0265, Oficio 1226) y su equivalente en UF. El ICE de la CChC y ONDAC quedan vacíos, con nota. |
| `costos_referencia.json` | Tiene 16 rangos con fuente: techo verde extensivo e intensivo, muro verde, pavimento permeable, jardín de lluvia, techo frío, PV por tamaño (Ministerio de Energía, 2025) y arbolado. Los rangos en USD por pie² se pasaron a USD/m² y a CLP. |
| `licitaciones_neteo.json` | Tiene 27 licitaciones de 2026 de Mercado Público (arbolado, PV y muro verde) con montos e ítems. Solo 3 tienen costo unitario revisado a mano. |
| `raw/` | Respuestas crudas: indicadores, PDF del MINVU, Ley Chile y Ministerio de Energía, HTML del buscador y JSON de la API de Mercado Público. |

Scripts (en `scripts/neteo/`):
- `costos_tablas.py` genera `costos_unitarios.json` y `costos_referencia.json`.
- `costos_mercadopublico.py` genera `licitaciones_neteo.json`. Con `SOLO_CACHE=1` usa solo `raw/`.

Advertencias:
- La tabla MINVU es un valor fiscal que se usa para calcular los derechos municipales. No es un precio de mercado: sirve como piso y orden de magnitud del costo de edificar.
- Varias referencias internacionales salen de resúmenes de búsqueda (`verificacion` lo indica). Hay que confirmarlas antes de citarlas en público.
- El buscador de Mercado Público solo devolvió licitaciones de 2026. No apareció ninguna de techo verde, pavimento permeable ni jardín de lluvia. La mayoría de las licitaciones se compran como "1 Global", y en ese caso la cantidad está en las bases (PDF), no en la API. La API de demostración respondió 429 después de unas 20 consultas.
- No se encontró la mantención de un árbol por 3 años: queda en `null`.
