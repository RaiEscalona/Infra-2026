# Clima: Santiago, Quinta Normal (DMC 330020)
- **Fuentes**: Dirección Meteorológica de Chile, producto RE3006 "Datos Normales y Promedios Históricos" (https://climatologia.meteochile.gob.cl, acceso y uso público citando a la DMC). Como respaldo, NASA POWER climatology. La ET0 es un cálculo propio con Hargreaves-Samani (FAO-56).
- **Fecha**: 2026-12-05. Scripts: `scripts/neteo/clima_procesar.py` y `scripts/neteo/clima_dmc_normales.py` (parser de la tabla diaria).
- **Archivos**: `raw/dmc_RE3006_normales_330020.html` (normales diarias, mensuales y anuales de 1931-1960 a 1991-2020), `normales.json` (12 meses: precipitación, temperatura media/máxima/mínima, horas de sol, ET0, déficit hídrico) e `idf_santiago.json`.
- **IDF**: sin datos todavía. `idf_santiago.json` lista las fuentes candidatas (Pizarro et al. 2013 PHI-LAC/UNESCO, curvasIDF.cl, MOP/DGA); hay que transcribir la tabla.
