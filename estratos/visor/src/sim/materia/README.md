# materia · De la cantera a la manzana

**Pregunta:** ¿cuánto material pesa lo construido aquí, cuántos áridos sacados de pozos y ríos guarda, cuánto CO₂ trajo consigo y de dónde sale?
Estratos: **suelo** (áridos, pozos, origen) y **ciudad** (stock construido, carbono incorporado).

**Frase para el guion:** "Esta torre de 24 pisos se come una montaña de áridos del Maipo, ahí al lado en fantasma, y de esos pozos llegan los arcos verdes. Si baja a 8 pisos, la montaña se encoge a un tercio."

## Método
1. **Stock construido** (`scripts/sim/materia/procesar.py`, DuckDB espacial): por cada uno de los 1,29 millones de edificios de
   `data/base/edificios_santiago.parquet`: huella (UTM 19S) × pisos (altura / 3 m) = superficie construida.
2. **Tipología** por uso de Overture y altura: ≤2 pisos → unifamiliar albañilería (RS-M), 3–4 → multifamiliar albañilería (RM-M),
   5+ → multifamiliar hormigón armado (RM-C); industrial → no residencial acero (NR-S); comercio/educación/salud → NR-C.
3. **Intensidad material** (kg/m² construido, 8 materiales, p25–p50–p75) de **RASMI** para la región R32 `LAM-M` (Latinoamérica).
   Masa = superficie × suma de materiales. Rango de confianza = p25–p75. Confianza: *modelado*.
4. **Áridos** = 70–85 % de la masa del hormigón (central 78 %; PCA 2016). Camiones = áridos / 20 t (supuesto de conversión).
   **Su montaña**: volumen suelto con densidad aparente 1,5 t/m³ (PCA: 1,2–1,75) como cono con ángulo de reposo 35°.
5. **Carbono incorporado (upfront, A1–A5 de EN 15978)** = superficie × 167–600 kgCO₂e/m². Piso: edificio residencial de hormigón medido en
   Santiago, 167 kgCO₂e/m² de la cuna a la construcción (Felmer et al. 2022, doi:10.3390/su14031249). Central 420 = 70 % de 600, promedio
   europeo (Le Den et al. 2022). Confianza *estimado*. No se usó ICE (su licencia educativa prohíbe herramientas).
   **Escala de áridos**: la RM demanda ~28,3 Mt/año (CChC 2022, reparto por población de 68 Mt nacionales; cota inferior), así que el stock
   se expresa también en "años de demanda regional" y un proyecto en "días de demanda".
6. **Origen**: pozos/canteras (`landuse=quarry`), rellenos, relaves/estériles y plantas de hormigón/cemento de OpenStreetMap (Overpass),
   + caliza/puzolana activa de SERNAGEOMIN (instalaciones mineras 2025) + relaves RM del catastro 2026 (contexto minero).
   Los arcos reparten el árido entre los 4 pozos más cercanos con peso ∝ 1/d²: **ilustrativo**, el origen real de cada camión no es dato abierto.
   La distancia al pozo más cercano es en línea recta (*medido* sobre OSM).

## Datos (data/sim/materia/web)
`mi.json` (RASMI por tipología), `comunas.json` (totales por CUT), `grilla.geojson` (celdas 500 m, 4.777, 1,2 MB),
`fuentes.geojson` (198 puntos), `fuentes_pol.geojson` (152 polígonos). Totales: 529 millones de m² y ~662 Mt (370–969 Mt) en el Gran Santiago.

## Cómo se ve
- Zoom ciudad: columnas verdes de 500 m cuya altura es la masa construida de la celda.
- Zoom barrio: cada edificio coloreado por toneladas de material por m² de suelo (verde oscuro → blanco cálido).
- Pozos de áridos (verde), caliza/cemento (blanco), plantas de hormigón, rellenos (ocre) y relaves (naranja roca) con halo.
- Selección: cada flujo es una línea en el suelo con halo difuso y un pulso de luz animado (line-gradient sobre line-progress) que viaja
  del pozo al destino, más una cinta 3D en arco hecha de tramos de ~10 m (sin escalones) con el mismo pulso; grosor ∝ toneladas.
  La cinta 3D solo aparece a escala ciudad (zoom ≤ 14,5 y sin proyecto); con un proyecto queda solo la línea con pulso en el suelo.
  En un proyecto, "su montaña" fantasma (cono de árido, opacidad 0,8) al oeste, lejos del pilar, con halo en la base. Si mide menos de
  ~60 m se dibuja exagerada (×2 a ×4 en radio y alto) y la etiqueta lo dice ("dibujada ×k para verla"); las cifras son las reales.
  Panel con barras por material y tabla A vs B.

## Limitaciones
- Alturas mayormente estimadas (GHSL/censo): la superficie construida total parece alta; las cifras son orden de magnitud.
- RASMI no tiene celda chilena (Chile cae en LAM-M y la mayoría de sus valores son imputados de regiones vecinas).
- Albañilería vs hormigón por número de pisos es una regla simple; edificios de 3–4 pisos de hormigón quedan subestimados.
- Faltan los pozos de áridos de cauce sin mapear en OSM y los permisos municipales/DOH de extracción (no abiertos).
- `demo.html` es un banco de pruebas aislado (de antes de que el núcleo montara `src/sim/*`); la verificación vigente es en el visor real:
  `npx vite --config ../scripts/sim/materia/vite.sinhmr.ts --port 5195` y `node scripts/sim/materia/capturas.mjs` (escenas A, B, comuna).

## Referencias
Ver `ciencia.refs` en `index.ts` (RASMI doi:10.1038/s41597-024-03190-7; Heeren & Fishman 2019 doi:10.1038/s41597-019-0021-x;
Le Den et al. 2022 doi:10.5281/zenodo.6397514; Felmer et al. 2022 doi:10.3390/su14031249; CChC 2022 demanda de áridos; PCA 2016; EN 15978; OSM ODbL; SERNAGEOMIN).
