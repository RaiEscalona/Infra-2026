# fuego-aire: Interfaz de fuego (#6) + Corredores de aire (#8)

Estratos: **suelo** (borde ciudad-bosque, brasas, focos) y **aire** (rugosidad, viento, MP2,5).

## Qué pregunta responde
- ¿Dónde la ciudad toca el bosque y cuántas viviendas y personas quedan expuestas al fuego, por comuna?
- ¿Un edificio nuevo aumenta la rugosidad de su celda y tapa un corredor de ventilación del valle?

## Método
**Interfaz urbano-forestal (WUI)**, siguiendo Radeloff et al. 2005 (doi:10.1890/04-1413) y 2018 (doi:10.1073/pnas.1718850115):
- Unidades: manzanas (urbanas) y entidades (rurales) del Censo 2024 del INE, con viviendas (`n_vp`) y personas (`n_per`).
- Una unidad es WUI si tiene ≥ 6,17 viviendas/km². Es **mezcla** (intermix) si la vegetación silvestre supera el 50 %. Es **interfaz** si no lo supera, pero está a ≤ 2,4 km de una mancha de ≥ 5 km² con más de 75 % de vegetación.
- Vegetación silvestre: ESA WorldCover 10 m 2021 v200 (doi:10.5281/zenodo.7254221), clases árboles, matorral, pastizal y humedal, en fracción por celda de 100 m (UTM 19S). Cultivos y suelo desnudo no cuentan.
- Pendiente media por unidad: Copernicus DEM GLO-30. Es solo descriptiva y no entra en la clasificación.
- **Primera línea**: unidades WUI a ≤ 500 m de la mancha, o en mezcla. Es un subindicador propio, no parte de Radeloff.
- Borde ciudad-bosque: contorno de las manchas grandes a ≤ 600 m de manzanas WUI habitadas.
- Focos: NASA FIRMS VIIRS de 375 m (Schroeder et al. 2014). Se usan los últimos 7 días y 2023–2025.
- Huella de Viña 2024: unión de los píxeles de 375 m de las detecciones del 2 al 6 de febrero de 2024. Es una estimación, no el perímetro de CONAF.

**Rugosidad y corredores** (solo Gran Santiago, grilla de 250 m, edificios Overture de `data/base`):
- λp es el área de planta y λf el área frontal perpendicular al viento, ambas sobre el área de la celda (Grimmond & Oke 1999).
- zd y z0 salen de Macdonald et al. 1998 (doi:10.1016/S1352-2310(97)00403-2), con A = 4,43, β = 1, Cd = 1,2 y κ = 0,4. Las celdas sin edificios usan z0 = 0,1 m, un supuesto.
- Viento de diseño: dirección modal de 12 a 18 h en ERA5 2024 vía Open-Meteo. Para Santiago es OSO, 247,5°.
- **Canal de ventilación**: z0 ≤ 0,5 m en un tramo de ≥ 1 km alineado con el viento (Gál & Unger 2009). **Bloqueo**: z0 > 1 m.
- Proyecto: se suman su planta y su fachada frontal (ancho perpendicular al viento × altura) a su celda y se recalcula z0. "Bloquea" significa que la celda era canal y queda con z0 > 0,5 m.
- MP2,5: estación SINCA más cercana (≤ 8 km), promedio anual (medido).
- Altura de la capa de mezcla de ERA5 (mediana de invierno por la tarde: 395 m; de noche: 20 m; de verano por la tarde: 1480 m). Es un sustituto de la altura de inversión porque no hay radiosondeo abierto procesado (modelado).

## Resultados clave (`data/sim/fuego-aire/web/fuego_resumen.json`)
- Gran Santiago, dentro del área de estudio: 859.885 viviendas en WUI, el 36 % (101.932 en mezcla y 190.640 a ≤ 500 m del bosque).
- Valparaíso y Viña: 400.397 de 408.749 viviendas están en WUI, porque toda la conurbación está a menos de 2,4 km de matorral o bosque.
- Prueba retrospectiva en Viña 2024: dentro de la huella VIIRS (~4.936 ha de píxeles) había 23.719 viviendas y 55.102 personas.
  - Con la cobertura de 2021, de antes del incendio, el 87,5 % de esas viviendas estaba en primera línea.
  - En el resto del área de estudio, esa cifra es 49,8 %.

- Prueba de proyecto: una torre de 80 m y unos 37 × 24 m en una celda canal de Providencia (−70,6171; −33,4153) sube z0 de 0,44 a 1,52 m y **corta el corredor**.
- En celdas ya muy densas, z0 puede bajar al sumar volumen (flujo rasante, Macdonald 1998). El panel lo explica en vez de esconderlo.
- Viento de la tarde, ERA5 2024: OSO 247,5° en Santiago y SO 225° en Valparaíso.
- Grilla de Santiago: 14.518 celdas canal, 4.838 de transición y 1.880 de bloqueo.

## Datos
- `data/sim/fuego-aire/web/`: `wui_{stgo,valpo}.geojson`, `borde_*.geojson`, `firms_*.geojson`, `huella_vina2024.geojson`, `fuego_resumen.json`, `aire_grid.json`.
- Scripts en `scripts/sim/fuego-aire/`:
  - `00_worldcover.py` y `00_dem.py`: recortes remotos de COG públicos.
  - `01_fuego.py`, `02_aire.py`.
  - `capturas.mjs`.
- Crudos en `data/sim/fuego-aire/raw/`.

## Limitaciones
- Radeloff se definió para EE. UU. y para manzanas censales. Aquí las manzanas urbanas son muy densas, así que casi todo lo urbano supera el umbral y la interfaz depende sobre todo de la distancia de 2,4 km. Por eso se muestra además la "primera línea".
- WorldCover 2021 tiene errores de clasificación, por ejemplo pastizal en sitios eriazos. Además, la vegetación cambió después de 2024.
- Áreas de estudio: Gran Santiago (−70,85 a −70,40 / −33,65 a −33,30) y Valparaíso–Viña. El resto del país no está cubierto.
- z0 es morfométrico: no incluye árboles ni topografía, y supone una sola dirección de viento. Las partículas son ilustrativas (perfil logarítmico a 30 m), no CFD.
- Cada edificio se asigna a la celda de su centroide. Un proyecto se suma a su celda sin restar lo que reemplaza.

## En la demo (una frase)
"En Viña, la franja incandescente marca dónde la ciudad toca el bosque: 9 de cada 10 casas que ardieron en 2024 estaban en esa primera línea. Ya se veía con datos de 2021. En Santiago, el viento de la tarde corre turquesa por los corredores y se frena donde una torre nueva sube la rugosidad."
