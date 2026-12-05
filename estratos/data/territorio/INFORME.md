# Informe — data/territorio (la tierra bajo la ciudad)

Fecha: 2026-12-05. Scripts en `scripts/territorio/` (descarga `arcgis_dl.py` + `capas_*.json`, `procesar.py`, `cruces.py`, `catalogo.py`, `soilgrids.py`). Detalle de cada dataset en `CATALOGO.md`; capas del visor en `manifest.json`.

## Datasets listos (GeoParquet EPSG:4326 con `cut`, versión web en `web/`)
- **Minería (SERNAGEOMIN):** 839 depósitos de relaves 2026 (puntos y huellas, con estado y tonelaje), geoquímica de 2.607 muestras de relaves (55 elementos: As, Pb, Hg, Cu, tierras raras), 28.999 instalaciones mineras, 5.422 pasivos ambientales con riesgo AHP, 119.237 concesiones mineras (PMTiles), 273 depósitos de minerales críticos y 45 comunas del Fondo de Comunas Mineras.
- **Geología:** mapa geológico 1:1.000.000 (18.935 polígonos, PMTiles), hoja Santiago de detalle y un sector 1:10.000.
- **Suelos:** capacidad de uso CIREN clases I-VIII, 90.440 polígonos de Atacama a Aysén (PMTiles) y tabla de hectáreas por comuna. SoilGrids 0-5 cm a ~1 km (COG): carbono orgánico, arcilla, arena y pH.
- **Agricultura y uso de suelo:** CONAF uso de suelo 2001→2019 para RM y Valparaíso (147.066 polígonos), Censo Agropecuario 2021 agregado a 343 comunas (riego, frutales, hortalizas, cereales, viñas, bovinos, forestal).
- **Agua:** decretos de escasez hídrica (627, 2008-2023), red hidrométrica DGA (5.084 estaciones), agotamiento, restricción/prohibición de acuíferos, acuíferos protegidos, caudales de reserva, APR (2.500), embalses (1.370), cuencas (139) y subcuencas (489) BNA, Inventario Público de Glaciares 2022 (26.180 glaciares), 62.591 derechos de agua concedidos de las regiones XV, I, II, III, IV, V, VI y XIII (42.796 con coordenadas de captación; el resto de las regiones quedó pendiente porque el servidor de la DGA es lento).
- **Energía:** 1.046 centrales de generación (OSM). Las líneas de transmisión no se pudieron bajar (Overpass saturado).

## Cruce 1. Relaves cerca de escuelas (`cruce_relaves_escuelas.*`)
**Qué se midió:** los 839 relaves contra los establecimientos MINEDUC con matrícula, en buffers de 1, 2 y 5 km, más la distancia a la escuela más cercana.
**Resultado:**
- 204 relaves tienen al menos una escuela a menos de 1 km, 370 a menos de 2 km y 625 a menos de 5 km.
- 368 escuelas distintas, con 122.052 estudiantes, están a menos de 2 km de algún relave; a menos de 5 km hay 763 escuelas.
- De los 370 relaves con una escuela a menos de 2 km, 198 están abandonados y 127 inactivos: no tienen operador que los mantenga.
- Las comunas más expuestas son Copiapó (57 escuelas y 33.453 estudiantes a menos de 2 km), Coquimbo (67 y 23.131), Vallenar, La Calera, San Felipe e Illapel.
- Casos puntuales: los relaves abandonados Papapietro, Victoria y Ojancos (Copiapó) y Planta Guayacán (Coquimbo) tienen 20 a 55 escuelas a menos de 2 km; la escuela más cercana está a entre 260 y 530 m.

**Base científica:**
- Los relaves son material molido fino. Cuando no tienen cubierta, el viento levanta y dispersa ese polvo.
- La geoquímica oficial del mismo catastro (`relaves_geoquimica`, campos `con_as` y `con_pb`) muestra qué depósitos concentran arsénico y plomo.
- Los niños son el grupo más expuesto, porque ingieren polvo de suelo por la conducta de mano a boca.
- Andacollo, con relaves contiguos a la ciudad, fue declarada zona saturada por material particulado. Chañaral es el caso emblemático de relaves vertidos en la bahía.
- Los umbrales de 1, 2 y 5 km son de tamizaje (screening), no una dosis.

**Limitación:** la población por manzana del Censo 2024 (`poblacion_manzanas_*`) solo cubre las regiones 05, 08 y 13 de data/base.

## Cruce 2. Suelo agrícola clase I-III perdido por la expansión urbana (`cruce_suelo_agricola_urbanizado_*`)
**Qué se midió:** los polígonos CIREN de clase I-III intersectados con los polígonos CONAF que pasaron a "Asentamientos" entre 2001 y 2019.
**Resultado:**
- En la Región Metropolitana se urbanizaron 24.275 ha de suelo clase I-III entre 2001 y 2019, de las 209.358 ha de clase I-III cartografiadas por CIREN en la región.
- En Valparaíso, el mismo cálculo da 5.528 ha.
- Por comuna, las mayores pérdidas son Melipilla (2.543 ha), Colina (2.105 ha, 15 % de su suelo I-III), Paine (1.881 ha), Lampa (1.517 ha) y Talagante (1.503 ha, 19 %).
- Las mayores proporciones perdidas están en Pudahuel (30 %) y Calera de Tango (22 %).

**Base científica:**
- Las clases I a III son las únicas aptas para cultivos anuales sin restricciones severas (sistema de capacidad de uso del USDA que usa CIREN), y en Chile central son escasas.
- La expansión de Santiago sobre los suelos del valle del Maipo está documentada en estudios de expansión urbana y en el debate del PRMS 100.
- Este cruce lo mide con dos catastros oficiales independientes.

**Limitación:** la intersección se calculó con geometrías generalizadas a ~8 m. Además, CIREN no cartografía el área que ya era urbana al hacer su estudio, así que el área "urbana 2019" sobre clase I-III subestima lo perdido antes de 2001.

## Cruce 3. Estrés hídrico por comuna (`agua_por_comuna.*`)
**Qué se midió:** por comuna, el número de decretos de escasez 2008-2023, las estaciones DGA vigentes, los sistemas APR, la superficie regada del Censo 2021, los derechos concedidos cuando se descargaron y la población del Censo 2024.
**Resultado:**
- 108 comunas tuvieron al menos un decreto de escasez.
- Los Vilos acumula 11. Tiltil, La Higuera, Vicuña y La Serena tienen 10 cada una. Salamanca, Ovalle, Combarbalá, Illapel y Punitaqui tienen 9.
- Son comunas con muchos APR, como Ovalle (38) e Illapel (27), y con agricultura de riego relevante: Ovalle riega 23.440 ha.

**Base científica:**
- La megasequía de Chile central desde 2010 está documentada por el CR2 (Garreaud et al., HESS 2017 y IJC 2020).
- Los APR dependen de pozos someros y de fuentes locales, lo que los hace los primeros en fallar.
- Cruzar escasez con riego y derechos muestra la competencia por el agua entre el campo y los asentamientos.

## No descargado
Microzonificación sísmica de Santiago, Cochilco, SEIA, catastro frutícola por especie, CR2, Energía Abierta y Explorador Solar, y líneas de transmisión. Las URL y los motivos están en `CATALOGO.md`.
