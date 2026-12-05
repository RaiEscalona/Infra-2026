# Bóveda · Luz que delata (`boveda`, estratos luz y cielo)

## Qué pregunta responde
- ¿Cuánto cielo les quita la luz de las ciudades a los observatorios (Paranal, ELT, ALMA, Rubin/Pachón, Tololo, La Silla, Las Campanas) y cómo se compara con el umbral IAU del 10 %?
- ¿Cómo evoluciona entre 2014 y 2040 si la luz sigue la tendencia medida, y qué recambio DS 1 rinde más cielo por unidad de luz recambiada?
- ¿Qué dice la luz nocturna por habitante de cada comuna sobre su desarrollo y su uso real?

## Método
1. **Luz**: serie armonizada DMSP–VIIRS de Li et al. (2020), simVIIRS 2014–2024 a 1 km (`data/cielo/ntl_chile_2014_2024.tif`). Se descartan los DN < 10, porque el piso del producto es 7 y entre 7 y 9 hay pixeles sueltos de ruido (por ejemplo, junto a ALMA). La luz se pasa a **habitantes equivalentes** con 1 hab-eq = Censo 2024 / Σ DN 2024 dentro de las comunas chilenas, que da 12,2 hab-eq por DN. La luz de Argentina entra con el mismo factor, porque también ilumina el cielo.
2. **Brillo artificial**: se usa la ley de Walker (1977), `I = 0,01 · P · d^-2,5`, donde I es la fracción sobre el brillo natural a 45° de altura y d está en km. Se suma sobre cada km² iluminado a menos de 400 km, con d mínima de 1 km.
3. **Calibración**: se usaron 286 mediciones SQM de Globe at Night en Chile, con cielo despejado y tomadas entre 2014 y 2025. El brillo natural de referencia es 22,0 mag/arcsec², el mismo de Falchi et al. (2016). El modelo ordena bien las mediciones (Spearman ρ = −0,76, p ≈ 1e-55). La razón medido/modelado tiene mediana **0,383**, con rango intercuartil de 0,17 a 1,45. Ese factor se aplica a todas las cifras, y la franja tenue de las barras muestra el rango intercuartil. En sitios oscuros (n = 59) el modelo no distingue entre ellos (ρ ≈ 0).
4. **Umbral**: 10 % del brillo natural (IAU Comisión 50, Smith 1979). En 2025 la IAU dijo que ese límite ya no basta para los sitios profesionales (ann25010).
5. **Proyección 2025–2040**: tendencia lineal (MCO) de la luz de cada comuna entre 2014 y 2024, extrapolada en cada celda.
6. **Recambio DS 1**: las celdas a menos de 200 km de un observatorio profesional se ordenan por su aporte al brillo de los 7 sitios por unidad de luz (Σ 0,01·d^-2,5). Se recambian las primeras hasta cubrir la fracción elegida de la luz, con avance lineal entre 2026 y 2029. El resultado se compara con recambiar la misma cantidad de luz sin priorizar. **La reducción por luminaria es un supuesto ajustable** (50 % por defecto), no un dato medido.
7. **Luz que delata**: luz por habitante (DN·1000/hab, 2024) por comuna contra Casen 2024 SAE, SINIM 2024 y Censo 2024. Se calculan Pearson sobre el log de la luz y Spearman, con n y p. También se ajusta la elasticidad luz–población en log-log y se correlaciona el residuo con la pobreza. Todo se calcula en `scripts/sim/boveda/build.py` y queda en `data/sim/boveda/web/meta.json`.

## Resultados (calibrados; salen de `build.py`)
- Luz de Chile (Σ DN): +124 % entre 2014 y 2024. Parte de ese aumento viene de los saltos del sensor; para comparar comunas está `crec_rel_pct`, que es el cambio de la cuota de cada comuna en la luz del país.
- % del natural, 2014 → 2024: Paranal 1,4 → 2,8; ELT 1,7 → 3,6; ALMA 1,4 → 3,2; **Rubin/Pachón 9,3 → 19,4**; **Tololo 13,4 → 28,4**; La Silla 2,6 → 6,2; Las Campanas 3,0 → 7,2.
- Quién aporta al brillo en 2024: en Pachón, Vicuña, La Serena y Coquimbo; en Paranal, Antofagasta (53 %); en Las Campanas, Vallenar.
- Luz por habitante: **no** se asocia con la pobreza por ingresos (ρ = −0,05; p = 0,36; n = 335), ni siquiera en las 43 comunas urbanas. Sí se asocia con los ingresos municipales propios por habitante (ρ = 0,31; p = 4e-9) y es mayor en las comunas de baja densidad. La luz escala con la población elevada a 0,62 (R² = 0,41). Las comunas con más luz de la esperada para su población tienen algo menos de pobreza (ρ = −0,16; p = 0,004). En resumen, la luz delata actividad, sobre todo faenas, puertos y rutas, más que ingreso de los hogares.

## Limitaciones
- Walker es una ley empírica para ciudades vistas a distancia. Según Garstang (1986), más allá de unos 50 km tiende a sobrestimar, y no considera la altura del sitio sobre la capa de inversión. Por eso las cifras de los observatorios son una cota alta.
- La calibración con SQM mide el cenit y Walker da el brillo a 45° hacia la ciudad. Los puntos de calibración son sobre todo urbanos y están a baja altura.
- La serie de luz satura en DN 63 en los centros urbanos, tiene saltos de calibración a nivel país en 2017 y entre 2022 y 2024, y casi no ve el azul de los LED (Sánchez de Miguel et al. 2021). La tendencia a 2040 es una extrapolación, no un pronóstico.
- Falta el atlas de Falchi para contrastar. Falchi et al. (2023) encontraron que Paranal es el gran observatorio más oscuro del mundo, con menos de 1 % en el cenit.
- Los sitios turísticos y urbanos (Mamalluca, Collowara, Calán, Santa Martina) están dentro de los pueblos, donde Walker no aplica, y no se muestran como cifra.

## Datos
- Entrada: `data/cielo/ntl_chile_2014_2024.tif`, `data/cielo/observatorios.parquet`, `data/extra/globeatnight_chile.parquet` y `data/social/comunas.parquet`.
- Salida en `data/sim/boveda/web/`:
  - `celdas_luz.geojson`: hexágonos de unos 3 km con la luz de cada año en hab-eq y la tendencia.
  - `sitios.json`: los sitios con su serie y las comunas que más les aportan.
  - `comunas_luz.json`.
  - `meta.json`: calibración y correlaciones.

## En la demo
Globo de noche: la luz de Chile sube como un relieve ámbar y salen domos lila sobre La Serena, Coquimbo y Antofagasta. Al mover el año de 2014 a 2040, la columna de Rubin pasa el disco blanco del 10 % IAU. Al activar el recambio priorizado, la columna baja más que con un recambio de la misma cantidad de luz hecho al azar.
