# Cielo Común (`cielo-comun`) · estratos cielo, ciudad y luz

## Qué pregunta responde
Para un punto de calle, una zona o un proyecto (variante A o B):
- **Factor de cielo visible (SVF)** a nivel de calle: qué fracción del cielo dejan ver los edificios.
- **Horas de sol directo** el 21 de junio y en la fecha del escenario global.
- **Sombra que agrega el proyecto**: horas de sol del 21-jun que pierde cada edificio vecino, con un histograma (¼–1, 1–2, 2–3 y ≥ 3 h) y una comparación A/B.
- **Estrellas y constelaciones reales** sobre esa calle esa noche (catálogo Yale BSC5), cuáles tapan los edificios y si la Cruz del Sur se ve.
- **Ficha de la Norma Lumínica DS 1/2022**: la zona de la comuna y los requisitos de los artículos 5 a 9, 11, 12, 15 y 17, con campos donde se escriben los valores declarados para que la ficha marque ✓ o ✗.

## Método
1. **Horizonte urbano γ(φ)** por trazado de rayos 2D contra las huellas extruidas de los edificios que el visor tiene cargados (`querySourceFeatures`: Overture + altura estimada de `data/base/web/buildings.pmtiles`; si no, OSM/OpenFreeMap). Usa 180 azimuts en el punto principal (alcance 450 m) y 36 en la malla y en las fachadas (220 m), con el ojo a 1,6 m. El cálculo corre en un Web Worker (`horizonte.worker.ts`).
2. **SVF** = 1 − (1/n)·Σ sin²γᵢ (Johnson & Watson 1984; Zakšek et al. 2011). Se comparó con el cañón infinito, donde la teoría da SVF = cos(atan(2H/W)): coincide hasta el tercer decimal con H/W = 0,5, 1 y 2 (`scripts/sim/cielo-comun/prueba_calc.ts`).
3. **Horas de sol** = Σ Δt·[h_sol > γ(az_sol)], con Δt = 10 min y la posición solar NOAA de `geo.sunPosition`. Para el 21 de junio en Santiago verificado: altura a mediodía de 33,1° (la teórica es 90 − 33,45 − 23,44).
4. **Sombra del proyecto**: se toman hasta 6 puntos (el punto medio de las aristas, desplazado 1,5 m según la normal exterior) en un radio de 220 m (hasta 260 edificios) y se calculan las horas del 21-jun con y sin el proyecto. Los edificios cuyo centroide cae en el predio se quitan, así que el escenario "sin proyecto" es el predio vacío y no lo construido hoy, y la pérdida es la del volumen completo. El punto de calle principal se busca primero hacia el sur, el lado de la sombra en el hemisferio sur. **Variante B**, que define este módulo: podio de 4 pisos sobre toda la huella más una torre al 70 % lineal (49 % de la planta) girada 30°, con los pisos necesarios para igualar la superficie edificada de A.
5. **Estrellas**: posiciones J2000 de BSC5 convertidas a altura y azimut con el tiempo sidéreo local, sin precesión (unos 0,36° en 2026, invisible a ojo). Una estrella es visible si h > γ(az). La hora es la del escenario si el Sol está bajo −12°; si no, la primera hora oscura desde las 21:00. Las figuras de las constelaciones vienen de Stellarium "modern", cruzando HR con HIP mediante HYG v4.
6. **Brillo del cielo: solo cualitativo.** La conversión de brillo a magnitud límite no está verificada (Crumey 2014 da un modelo, falta calibrarlo con Globe at Night), así que el conteo es de **lo que tapan los edificios bajo cielo oscuro (V ≤ 6)**. Como contexto se muestra el percentil nacional de luz nocturna de la comuna (`data/cielo/web/ntl_comunas.geojson`, Li et al. 2020).
7. **Norma**: la zona sale de `data/cielo/web/norma_luminica_comunas.geojson` (por CUT o punto en polígono) y los requisitos del texto del DS en `data/cielo/raw/norma/ds1_2022_mma.txt`. Las Tablas 1 a 4 están como imagen en el Diario Oficial, así que se citan y no se transcriben.

## Datos
- `data/sim/cielo-comun/web/estrellas.json`: 8.404 estrellas con V ≤ 6,5 y 692 segmentos de 88 constelaciones. Lo genera `scripts/sim/cielo-comun/catalogo_estrellas.py`. Fuentes crudas en `data/sim/cielo-comun/raw/`: BSC5 en JSON (brettonw/YaleBrightStarCatalog), HYG v4 (CC BY-SA 4.0) y Stellarium `modern_index.json` (GPL-2).
- Edificios: las teselas cargadas en el visor. Norma, luz nocturna y comunas: `data/cielo/web/`.

## Limitaciones
- No incluye la cordillera, el relieve ni los árboles. La cordillera recorta el sol de la mañana en el oriente de Santiago, así que las horas son un máximo urbano.
- Las alturas de Overture o GHSL son estimadas en parte (campo `height_src`). Donde la altura es "defecto", el SVF sale optimista.
- Sin refracción atmosférica: el día del 21-jun dura unos 9,7 h contra unas 10,1 h de salida a puesta oficial.
- Solo usa edificios de teselas ya cargadas: hay que sondear con zoom ≥ 15. Puntos dentro de un edificio se mueven a la calle más cercana.
- Las fachadas se representan con pocos puntos a 1,6 m del suelo (el caso más desfavorable, primer piso), no piso por piso.
- La torre B se gira 30° sobre el centroide sin recortarla al predio: en lotes alargados puede sobresalir unos metros.
- La ficha de la norma no reemplaza el certificado SEC ni la medición de la SMA: ordena lo que el proyecto debe declarar.

## Cómo se ve en la demo
Sobre el punto aparece una **cúpula de cielo 3D**: celdas lilas donde hay cielo, grises donde lo tapan los edificios, el arco del Sol en ámbar y las estrellas reales brillando sobre ella. Las calles se tiñen con el cielo visible o con las horas de sol perdidas, y los vecinos sombreados se encienden de ámbar a rojo. En el panel va el ojo de pez con la Cruz del Sur.

**Frase para el guion:** "Esta es la cúpula de cielo de esta vereda: la torre se come este gajo, 38 vecinos pierden más de una hora de sol el 21 de junio, y la Cruz del Sur queda detrás del edificio. La variante B cuesta lo mismo y devuelve el cielo."
(Las cifras se reemplazan por las que dé el caso real de la demo.)
