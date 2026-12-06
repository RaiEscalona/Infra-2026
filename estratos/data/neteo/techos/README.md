# Techos del Gran Santiago
- Fuente: huellas Overture 2026-11 (`data/base/edificios_santiago.parquet`). Script: `scripts/neteo/techos_santiago.py`; versión web: `techos_web.py`.
- `techos_santiago.parquet`: área del techo (= huella), azimut del eje mayor del rectángulo mínimo (0-180°, desde el norte), lados, compacidad,
  `faldon_norte_posible` (eje 45-135°: un faldón miraría al norte), `apto_pv` (≥ 20 m², lado menor ≥ 3 m), `apto_techo_verde` (≥ 50 m², lado menor ≥ 5 m, no inclinado según OSM), `pv_kwp` = área × 0,6 utilizable × 0,18 kWp/m².
- Es un potencial técnico bruto: no tiene sombras, pendiente, estructura ni material (`roof_shape` solo en el 0,2 %). La web usa 1587 kWh/kWp/año (PVGIS, techo plano).
