# Solar: Santiago centro (-33,45, -70,66)
- **Fuentes**: PVGIS 5.2 (JRC/Comisión Europea, base PVGIS-ERA5 2005-2020, https://re.jrc.ec.europa.eu/api/v5_2/; uso libre citando JRC) y NASA POWER climatology (https://power.larc.nasa.gov, dominio público, citar NASA POWER). Explorador Solar (solar.minenergia.cl) no se usó: no tiene API pública documentada.
- **Fecha de descarga**: 2026-12-05. Script: `scripts/neteo/solar_procesar.py`.
- **Archivos**: `raw/pvgis_tmy.json` (TMY horario 8760 h), `raw/pvgis_mrcalc.json` (mensual 2005-2020), `raw/pvgis_pvcalc_<orient>_<incl>.json` (1 kWp, pérdidas 14 %), `raw/nasa_power_climatology.json`; `tmy_santiago.csv` (8760 filas: GHI/DNI/DHI W/m², T2m, HR, viento); `solar_santiago.json` (resumen mensual + kWh/kWp por orientación); `web/solar_mensual.json` (liviano).
- **Ojo**: ERA5 es reanálisis de ~30 km; NASA POWER usa una celda con elevación media de 1154 m, así que para temperatura conviene usar `clima/normales.json` (DMC).
