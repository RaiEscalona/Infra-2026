# Emisiones y consumos de referencia (Chile / Santiago)
- **Fuentes**: Cochilco 2025 (factor SEN 2018-2024, basado en CNE/Energía Abierta), Ministerio de Energía, Indicadores Ambientales (factor SEN 2010-2018), CDT/IN-DATA 2019 para MinEnergía (usos finales residenciales 2018, resumen ejecutivo), SISS 2009 (consumo de agua 2007-2008 por empresa), IPCC 2006 Vol. 2 Cap. 2 (combustión estacionaria, valores transcritos). Documentos públicos; citar la fuente.
- **Fecha**: 2026-12-05. Script: `scripts/neteo/emis_factores.py`.
- **Archivos**: `factores.json` (cada valor lleva valor, unidad, año, fuente, url y nota_calidad; `null` donde no se encontró fuente), y en `raw/` los PDF y HTML descargados.
- **Vacíos**: kWh/m²/año para la zona térmica 3 (está en el informe final CDT de 16 MB, que no se descargó) y consumo de agua por m².
