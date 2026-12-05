# Módulo `barrio`: impacto en el barrio

**Pregunta.** ¿Cuánto aprieta este proyecto al transporte, qué tan seguras son sus esquinas, qué servicios le faltan y quién llega al barrio?
Estratos: `ciudad` (servicios, transporte, seguridad vial) y `gente` (quién llega y cómo, viajes que agrega el proyecto).

## Qué calcula (radios de 500 m y 1 km alrededor del punto, zona o proyecto)
1. **Transporte, carga frente a oferta.** Para las estaciones de Metro y tren a menos de 1 km se muestran las subidas Bip! en punta AM (06:30 a 08:30), los trenes por hora del GTFS y el percentil de carga, que son las subidas por tren frente a las 126 estaciones. También se muestran el perfil de 48 medias horas de la estación más cercana, los paraderos a menos de 500 m con sus subidas, los buses por hora y el percentil dentro de todos los paraderos.
   **Lo que agrega el proyecto** (◐ modelado): superficie construida (huella × pisos) por la tasa de generación de viajes del ITE Trip Generation Manual, 11.ª ed. Para vivienda se usa el LUC 221, 0,37 viajes en auto por vivienda en punta AM, con viviendas de 70 m² como supuesto. Para oficinas, el LUC 710, 1,52 por cada 1.000 pies². El uso mixto se calcula como 50/50. Para pasar de viajes en auto a viajes de personas se divide por la partición en auto de la zona EOD, suponiendo 1 persona por auto, y luego se aplica el porcentaje de TP. Para equipamiento no hay una tasa verificada, así que no se muestra ninguna cifra.
2. **Seguridad vial.** Siniestros CONASET 2020-2025 en 1 km y en 500 m, agregados en celdas de unos 40 m: total, fallecidos, graves, atropellos y con bicicleta. También se listan las esquinas críticas, que son los pares de calles con 3 o más siniestros, agrupados por los nombres de calle_1 y calle_2.
3. **Servicios frente a los estándares SIEDU.** Distancia en línea recta a la plaza más cercana (estándar de 400 m), al parque de 2 ha o más (3.000 m), al colegio de educación básica (1.000 m, que es la propuesta del CNDU de 2018) y al CESFAM o CECOSF y al paradero (solo se informa la distancia, porque el estándar final no pudo verificarse). Además, los m² de áreas verdes públicas de OSM en 1 km divididos por las personas del Censo 2024 en ese mismo radio (estándar de 10 m²/hab), los colegios con su matrícula, los centros de salud y el comercio de Overture.
4. **Quién llega y cómo.** Se toma la zona EOD 2012 que contiene el punto: viajes atraídos, partición modal, tiempo medio y las 6 comunas de origen principales según la matriz OD por zona.
5. **Isócrona a pie de 10 minutos** sobre la red vial real (Overture, sin autopistas ni ferrocarril). Usa Dijkstra en el navegador con teselas de unos 1 km (`isocrona.ts` y `scripts/sim/barrio/02_red_peatonal.py`). La velocidad de 1,25 m/s es un supuesto.
6. **Tiempo real.** Llegadas de los buses Red al paradero más cercano mediante el proxy, y disponibilidad de Bike Santiago, que se consulta directamente al GBFS porque tiene CORS abierto.

## Tiempo real: el proxy va en el puerto 8788
El puerto 8787 lo ocupa What If, así que el proxy se levanta así:
```
timeout 3h python3 scripts/movilidad/proxy_tiempo_real.py --port 8788
```
El módulo llama a `http://127.0.0.1:8788/red/prediccion?paradero=PA…`. Si el proxy no está corriendo, el panel muestra el comando para levantarlo. Bike Santiago se lee directamente de `https://santiago.publicbikesystem.net/customer/gbfs/v2/en/station_{information,status}`.

## Visual
- **Venas.** Las líneas de Metro y tren, y los recorridos de bus con 4 o más buses por hora, se dibujan como líneas de luz. El color y el grosor dependen de la carga en la media hora del escenario (`k` = perfil[slot]). La rampa parte del gris de `ciudad`, pasa por blanco y llega al rosa de `gente` cuando la línea va llena. El halo late como un pulso cardíaco de unos 0,8 Hz.
- **Paraderos.** Su radio es proporcional a la raíz de las subidas en esa media hora. Los que están en el radio de la selección emiten anillos de pulso.
- **Esquinas críticas.** Puntos rojos con halo. Las que están en el radio de 1 km se destacan y llevan el nombre del cruce desde zoom 14.
- **Isócrona.** Un borde lila luminoso más la red de calles alcanzada en tono tenue.
- **Servicios.** Íconos sobrios: E para colegio, + para salud y círculos verdes para las áreas verdes, con tamaño según su superficie.

**Para el guion:** "Pinchamos el edificio y el barrio se enciende: las venas del Metro laten con la gente de las 8 de la mañana, las esquinas donde ha muerto gente brillan en rojo, el borde lila es hasta donde llegas caminando 10 minutos, y el panel te dice cuántos pasajeros más le mete el proyecto a Los Leones y de qué comunas viene la gente."

## Datos
`scripts/sim/barrio/01_preparar.py` genera `data/sim/barrio/web/{venas.geojson, paradas.json, siniestros.json, esquinas.json, servicios.json, poblacion.json, eod.geojson, perfil_modos.json}`, unos 7 MB en total, a partir de `data/movilidad`, `data/social` y `data/ambiente`. El script porta a TypeScript los análisis de `scripts/movilidad/06_impacto_barrio.py`. `02_red_peatonal.py` genera `data/sim/barrio/web/red/` con 1.579 teselas que suman 19 MB.
Las referencias verificadas están en `data/sim/barrio/refs_verificadas.json`.

## Limitaciones
- La EOD es de 2012: sirve como patrón de quién llega, no como cifra actual. La OD Bip! de 2026 (Viajes_2026-04.zip) no alcanzó a descargarse.
- Las tasas ITE son de EE.UU. y miden viajes en auto, así que probablemente sobreestiman el auto en Santiago. Las tasas IMIV chilenas (DS 30/2017, Res. Ex. MTT 2.625/2020) no se pudieron extraer.
- El perfil de cada línea de Metro es la suma de las subidas de sus estaciones; las estaciones de combinación se reparten en partes iguales entre sus líneas. Son subidas, no carga en el tramo, que necesitaría etapas Bip!. Metrotren usa la forma del perfil del sistema de buses porque 8 estaciones de EFE no cruzaron con metro_carga.
- Para buses se usa un solo perfil de 48 medias horas para todo el sistema, escalado por los buses por hora de cada recorrido. No hay perfiles por servicio.
- Las distancias a servicios se miden en línea recta (a pie son aproximadamente 20 a 30 % más; ver isócrona). Las áreas verdes se cuentan por su centroide y "plaza" significa un área verde pública de 500 m² o más (criterio del módulo).
- Siniestros: las coordenadas de Carabineros a veces caen fuera de la comuna declarada. Los nombres de calles no están normalizados, así que un mismo cruce puede aparecer dividido.
