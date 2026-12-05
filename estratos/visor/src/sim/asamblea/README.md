# Asamblea de 1,5 millones: participación que negocia, no que vota (estrato gente)

**Pregunta:** ¿quién vive alrededor de este proyecto o zona, qué opinaría de él y qué cambio de la propuesta movería más apoyo, y en quién?

**Frase para el guion:** "Ubicamos la torre y convocamos a los vecinos que el Censo dice que viven ahí: cada punto rosa es una persona sintética
que lee la propuesta y responde en vivo. Su luz sube a la columna de apoyo o de rechazo de su comuna. Les leemos las objeciones, les
ofrecemos bajar la torre y ceder una plaza, y vemos quién se cambia de columna."

## Cómo funciona

1. **Selección → comunas (sin LLM).** Zona: el polígono. Proyecto o punto: círculo de 1 / 1,5 / 2 km. Cada comuna pesa según cuántos
   puntos de hogares caen dentro del área: 700 puntos por comuna de la RM sorteados entre las manzanas del Censo 2024 con
   probabilidad proporcional a su población (`scripts/sim/asamblea/preparar.py`, semilla fija). Fuera de la RM: comunas que tocan el área.
2. **Quién vive ahí (sin LLM).** Perfil ponderado desde `data/social/whatif_agentes_por_comuna.parquet` (personas 14+, edad, quintil,
   vivienda propia, política imputada, confianza en el municipio). Va al panel y al sondaje como lecturas `estimado`.
3. **Vecinos.** `POST /api/muestra` (gratis, < 1 s): muestra estratificada de 10.000 de la región; se filtra por `cod_comuna` y se
   reparte el tope de agentes (50–250) entre comunas según el peso (resto mayor). Cada agente se dibuja en un punto de hogar de su
   comuna dentro del área (no es su domicilio).
4. **Propuesta en lenguaje natural** (`negociacion.ts`): uso, pisos, altura, planta y m² del proyecto; largo de la sombra a mediodía
   del 21 de junio (posición solar NOAA de `src/geo.ts`, L = h / tan(altitud)); y las lecturas de los otros módulos (leídas con su
   `leer()`, con su confianza). Editable.
5. **Corrida en vivo** (`adaptador.ts`): `POST /api/corridas` con los índices de esos agentes y SSE `/api/corridas/<id>/eventos`
   por el proxy `/api` del vite. Cada `respuestas` enciende al agente y lanza un cubo de luz que vuela en arco a la columna de su comuna.
6. **Negocia, no vota.** Se cuentan las frases (generadas) de quienes no apoyan A (p1 ≤ 4) que tocan cada tema (expresiones regulares
   a la vista en `MITIGACIONES`: altura/sombra, plaza, autos, vivienda asequible, servicios, reglas de obra). El tema más citado
   arma la variante B (chips para agregar o quitar). "Negociar" corre B con **los mismos vecinos** (A sale de la caché de What If, gratis).
   Los que cambian de postura vuelan de una columna a otra; el selector A/B (global o del panel) transforma las columnas.
   Si el usuario definió un proyecto B distinto (selector A/B del núcleo con otros pisos/uso), B se arma con ese proyecto.
7. **Resultados:** % a favor (5–7), indeciso (4), en contra (1–3) de la pregunta "¿estás de acuerdo?"; IC 95 % de Wilson (solo
   muestreo); tabla A vs B por edad, NSE, posición política, tenencia y comuna (comunas con < 15 agentes se agrupan); qué segmentos
   se movieron más; frases rotuladas "generada por el modelo, no es una cita".
8. **Corrección opcional por voto real** (casilla): dentro de cada comuna repondera a los agentes Jara/Kast (voto imputado 2ª vuelta
   2025) para igualar el resultado SERVEL de esa comuna (`data/social/electoral/electoral_comunas.parquet`). Rotulada como corrección.

## Datos

- What If Chile (`~/japs/venture-what-if/what-if-chile`, solo lectura): 1.546.322 agentes = 15,5 M personas 14+ del Censo 2024, con
  Casen 2024 y CEP N° 96 imputados. Ver `data/social/WHATIF_INTEGRACION.md`.
- `data/sim/asamblea/web/perfil_comunas.json` (346 comunas + voto real 2025) y `hogares_rm.json` (52 comunas × 700 puntos).
- `data/sim/asamblea/web/grabaciones/`: corridas reales grabadas (eventos SSE con sus tiempos) para la demo sin backend.

## Limitaciones (se muestran en el panel)

- Respuestas simuladas por un modelo de lenguaje; validadas a nivel nacional y por grupos (error medio 8,2 pts, VALIDACION.md),
  **no por comuna**. Las diferencias entre comunas salen de la composición de su población, no de datos locales del proyecto:
  léase como exploración de escenarios.
- La política de los agentes es imputada (CEP no es representativa por comuna): Kast sobre válidos, agentes vs SERVEL: Las Condes
  48 % vs 78 %, Vitacura 49 % vs 87 %; correlación entre comunas 0,49. La pobreza sí sigue la realidad (0,84).
- Comunas chicas traen ~20 agentes en una muestra de 10.000 de la RM: el IC y la agrupación lo hacen visible.
- La detección de objeciones es por palabras clave sobre frases generadas: orienta la variante B, no la prueba.
- Tope de 250 agentes por corrida (decisión de la hackathon, `MAX_AGENTES` en index.ts); el backend acepta hasta 10.000.

## Cómo correrlo en la demo

```bash
# 1) backend en vivo (copia en data/sim/asamblea/raw/whatif_backend; no toca el repo de What If). Motor: el mejor disponible
#    (ANTHROPIC_API_KEY → API; si no, la CLI `claude` con sesión iniciada). Caché propia: repetir una propuesta es gratis.
scripts/sim/asamblea/levantar_whatif.sh            # PUERTO=8701 por defecto
# 2) visor con el proxy apuntando ahí
cd visor && WHATIF_BACKEND=http://127.0.0.1:8701 npm run dev
```

Sin backend el panel dice "Sin backend de What If" y ofrece las **grabaciones** (▶ 1× o 3×), que mueven la cámara al lugar, reproducen
la corrida A con sus tiempos reales y luego "▶ Reproducir la negociación grabada". Prueba automática y capturas:
`node scripts/sim/asamblea/probar.mjs http://127.0.0.1:5196 vista|correr|grabacion` → `visor/capturas/sim-asamblea-*.png`.

## Corridas de verificación (05-12-2026, motor Claude Code: Haiku + ancla Opus)

Edificio residencial de 22 pisos (66 m) cerca de Plaza Ñuñoa, radio 1,5 km, 200 agentes (Ñuñoa 92 %, Providencia 8 %):
- A: 37 % a favor (IC 95 % 31–44), 83 s, 55 llamadas, US$ 0,11 equivalente.
- B sugerida por las objeciones (altura: 13 pisos escalonado, sombra 102 → 62 m): 47 % a favor (IC 40–54), A repetida 38 %, 108 s, US$ 0,11.
- Grabada en `data/sim/asamblea/web/grabaciones/nunoa_202612052306.json`. Un primer intento se cortó antes de terminar
  (el navegador de prueba se cerró). En total fueron 3 lanzamientos.
- Para probar sin que las recargas de otros agentes corten la corrida: `npx vite --config ../scripts/sim/asamblea/vite.sin-hmr.mjs`.
