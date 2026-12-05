# Integración con What If Chile (simulación de opinión por comuna)

Repositorio: `~/japs/venture-what-if/what-if-chile` (solo lectura para la hackathon). Todo lo de abajo se verificó leyendo
`FUNCIONAMIENTO.md`, `backend/servidor/*.py` y `backend/contexto/`, y levantando una copia del backend con un motor
falso (sin LLM) el 05-12-2026: `/api/estado` y `/api/muestra` responden como se describe. **No se lanzó ninguna corrida.**

## 1. Qué es

- Población: 15.463.163 personas de 14+ años del Censo 2024, reducidas a **1.546.322 agentes** (1 agente ≈ 10 personas),
  con niveles anidados 1:100, 1:1.000 y 1:10.000. Archivos: `backend/data/agentes/region_NN.parquet` (234 columnas).
- Cada agente es una persona real del censo (comuna, sexo, edad, educación, trabajo, hogar, vivienda) con variables
  **imputadas** de Casen 2024 (ingreso, previsión, pobreza) y de la Encuesta CEP 96 (posición política, evaluación del
  gobierno, confianza en instituciones, opiniones de fondo) para mayores de 18. Lo imputado no describe a la persona
  censada: es de un donante parecido.
- Una corrida pregunta una propuesta a N agentes; cada uno contesta una **encuesta fija de 5 preguntas, 1 a 7**:
  p1 apoyo, p2 justicia, p3 confianza en que el Estado la implemente, p4 efectividad, p5 influencia en el hogar.
  p1 decide la postura: 5–7 a favor, 4 indeciso, 1–3 en contra. Índice de aceptación = media p1..p4.
- Respuestas: Claude Haiku por lotes; un analista (Opus, «ancla») estima el nivel nacional y por grupos y los agentes lo
  reparten sin cambiar su orden. Validación: error medio 8,2 pts en % de acuerdo (6,6–6,9 con referencias) contra 82
  preguntas de encuestas reales (`VALIDACION.md`). **No está validado a nivel comunal**: las diferencias entre comunas
  salen de la composición de su población (edad, NSE, política imputada), no de datos locales del proyecto.

## 2. Levantar el backend localmente

```bash
cd ~/japs/venture-what-if/what-if-chile/backend
uv run python -m servidor                          # http://127.0.0.1:8787
LOTE=20 CONCURRENCIA=50 uv run python -m servidor  # configuración de la demo
PUERTO=8790 MOTOR=claude uv run python -m servidor # forzar motor
# frontend propio (opcional): cd ../frontend && npm install && npm run dev  -> http://127.0.0.1:5280 (proxy /api -> 8787)
# o ambos: ./iniciar.sh
```

- Motor (se elige al partir, en este orden): `LLAMA_URL` (llama-server local, gratis, sin ancla ni frases) →
  `ANTHROPIC_API_KEY` + paquete `anthropic` (Haiku 5.5, el más rápido) → CLI `claude` con sesión iniciada (lo que usa el
  sitio publicado). **Sin motor no arranca.**
- Para probar solo muestras sin gastar: un stub que responda `GET /v1/models` con `{"data":[{"id":"stub"}]}` y
  `MOTOR=local LLAMA_URL=http://127.0.0.1:<puerto>`. Así se probó esta guía (las corridas fallarían, las muestras no).
- Ojo: el servidor escribe en `backend/data/` (caché `cache/respuestas.jsonl`, `historial/`, `uso/visitas.sqlite3`).
  Para no tocar el repo se puede correr una copia de `servidor/ scripts/ contexto/` con `data/agentes` enlazado
  (así se hizo: `data/social/raw/whatif_prueba/`) y `WATIS_USO_DB` apuntando fuera.
- Sin CORS: el visor debe llamar desde el mismo origen (proxy de Vite/Next `/api -> 127.0.0.1:8787`) o vía un backend propio.
- Arranque ~10 s (resume la tabla en memoria); una muestra de 10.000 de la RM tarda < 1 s.

## 3. Endpoints

| Método y ruta | Uso |
|---|---|
| `GET /api/estado` | motor, población, niveles (10/100/1000/10000), parámetros de filtro con sus opciones, preguntas y escalas, `maximo_muestra` (10.000) |
| `POST /api/muestra` | `{"filtros": {...}, "tamano": N}` → muestra estratificada y determinista |
| `POST /api/corridas` | crea la corrida → `201 {"id", "motor", "agentes", "preguntas"}` |
| `GET /api/corridas/<id>/eventos` | SSE `text/event-stream` con los resultados |
| `POST /api/corridas/<id>/cancelar` | detiene |
| `GET /api/historial`, `GET /api/historial/<id>` | corridas terminadas (resumen; vista completa con muestra y eventos) |
| `POST /api/documentos` | cuerpo binario + cabecera `X-Nombre` (txt, md, html, docx, pdf) → texto para usar como `documento` del caso |

### 3.1 `POST /api/muestra`

```json
{"filtros": {"region": [6], "edadMin": 18, "edadMax": 85, "reduccion": 10,
             "quintil": [0,1], "politica": [0,1,2,3,4,5]}, "tamano": 10000}
```

- Filtros disponibles (índices de opción, varios por parámetro): `region` (índice **de norte a sur**: 0 Arica, 1 Tarapacá,
  2 Antofagasta, 3 Atacama, 4 Coquimbo, 5 Valparaíso, **6 Metropolitana**, 7 O'Higgins, 8 Maule, 9 Ñuble, 10 Biobío,
  11 Araucanía, 12 Los Ríos, 13 Los Lagos, 14 Aysén, 15 Magallanes), `genero`, `educacion`, `nacionalidad`, `trabajo`,
  `menores`, `vivienda`, `salud`, `quintil`, `politica`, `gobierno`, `voto` (2ª vuelta 2025), `confianza`; además
  `edadMin`, `edadMax`, `reduccion`.
- **No hay filtro por comuna en el servidor.** Se filtra por región y el cliente elige agentes por `cod_comuna`.
- Respuesta: `{"id", "disponibles", "representadas", "dimensiones", "retrato", "agentes": [...]}`. Cada agente:

```json
{"i": 0, "id": "p12361583", "region": 6, "comuna": "Las Condes", "cod_comuna": 13114,
 "lon": -70.4975, "lat": -33.4182, "edad": 52, "genero": 1, "quintil": 4, "educacion": 3, "politica": 0,
 "representa": 10, "s": [6,1,2,0,0,0,0,1,4,0,1,0,1],
 "atributos": {"Edad": "52 años", "Género": "Masculino", "Comuna": "Las Condes", "Zona": "Urbana",
   "Nivel educacional": "Superior", "Situación laboral": "Asalariado con contrato", "Tramo socioeconómico": "Quintil 5",
   "Previsión de salud": "Fonasa C o D", "Tipo de hogar": "Compuesto", "Menores en el hogar": "Con menores de 6 a 17 años",
   "Tenencia de la vivienda": "Propia", "Religión": "Católica", "Posición política": "Izquierda (1 a 4)",
   "Evaluación del gobierno": "Desaprueba"}}
```

  `i` = índice dentro de la muestra (es lo que se manda en la corrida y lo que vuelve en los eventos); `cod_comuna` =
  CUT entero (13114 → "13114", 5101 → "05101"); `lon/lat` = **centroide de la comuna** (no domicilio); `quintil` 0–4;
  `politica` 0 izq … 4 der, 5 sin identificación/menor; `s` = opción en cada parámetro en el orden de `dimensiones`.
- La muestra se reparte por región × comuna × zona en proporción a la población: con `region=[6]` y 10.000 agentes,
  Santiago trae 622, Las Condes 414, Ñuñoa 341, Lo Barnechea 148, Providencia 206 (medido). Para una comuna chica de la
  RM (≈ 0,2 % de la región) quedan ~20 agentes; si hace falta más, no hay forma sin cambiar el backend (agregar un
  parámetro `comuna` en `servidor/sociedad.py` sería el cambio natural, pero no se hace en la hackathon).

### 3.2 `POST /api/corridas`

```json
{"casos": [{"id": "parque", "texto": "Construir un parque lineal de 3 km sobre el canal San Carlos ..."},
           {"id": "parque-b", "texto": "Variante: ... con ciclovía y sin quitar estacionamientos"}],
 "muestra": "15c2cdfd5319",
 "agentes": [0, 3, 17, 25],
 "iteraciones": 0}
```

- `casos`: 1 a 8 variantes (letras A–H las pone el servidor), texto ≤ 8.000 caracteres; opcional `documento`
  (`{"nombre","titulo","texto"}` devuelto por `/api/documentos`; > 3.500 caracteres se resume con Sonnet).
- `muestra`: id de una muestra pedida hace poco (se guardan las 60 últimas, en memoria). `agentes`: índices `i` a
  consultar (sin repetidos); si se omite, toda la muestra.
- Topes: agentes × (variantes + iteraciones) ≤ 80.000; `iteraciones` 0–3 (Sonnet reescribe la variante con más apoyo).
  `preguntas` se ignora: la encuesta es fija.

### 3.3 SSE `GET /api/corridas/<id>/eventos`

Formato `id: n / event: <tipo> / data: <json>`; reconexión con `Last-Event-ID`. **Si nadie escucha durante 90 s la
corrida se cancela sola** (`ABANDONO`): hay que mantener el flujo abierto hasta `fin`.

| Evento | `data` |
|---|---|
| `inicio` | `{"motor", "agentes", "casos": [{"id","letra","texto","titulo","documento","iteracion","formato","temas"}], "iteraciones", "preguntas"}` |
| `respuestas` | `{"caso": k, "cache": bool, "r": [[i, acuerdo_p1, frase, [p1,p2,p3,p4,p5]], ...], "metricas"}` |
| `voces` | `{"caso": k, "r": [[i, "frase en primera persona"], ...], "metricas"}` (2 por lote; generadas, no citas) |
| `caso_listo` | `{"caso": k, "apoyo": 0.63, "respondidas": n, "ancla": [pct_acuerdo, pct_desacuerdo] or null, "metricas"}` |
| `redactando` / `caso` | iteraciones: nueva variante redactada |
| `aviso` | lote que no respondió; la corrida sigue |
| `fin` | `{"metricas", "apoyos": [..por caso..]}` |
| `falla` | `{"mensaje"}` |

`metricas` = `{"llamadas", "costo_usd", "tokens", "segundos"}`. Un mismo agente puede llegar más de una vez en
`respuestas` (reparto del ancla, caché): manda la última. La comuna de cada respuesta se obtiene cruzando `i` con la
muestra (`cod_comuna`).

## 4. Costos y tiempos por corrida (de `docs/backend/07-capacidad-y-escalado.md` y `servidor/README.md`)

| Agentes, 1 variante | Tiempo | Costo equivalente informado |
|---|---|---|
| 1.000 | ~21 s (primeras respuestas a los 3–6 s) | ~0,29 USD |
| 10.000 | ~114 s | ~2,48 USD |

- Más el ancla: 1 llamada Opus por propuesta (3–7 s, < 0,02 USD) + 4 llamadas de reparto por grupos.
- Con la CLI de Claude Code (suscripción) no hay costo por llamada, pero cada lote es un proceso de ~200–240 MB:
  1.000 agentes con 50 procesos ≈ 7 GB de RAM. Con API (Haiku 5.5: 0,10 / 0,50 USD por M de tokens de entrada/salida)
  un lote de 20 personas ≈ 9.000 tokens de entrada.
- Repetir la misma propuesta con los mismos agentes sale de la caché (gratis, segundos).
- Para el visor: 300–2.000 agentes por zona es el rango razonable (≈ 0,1–0,6 USD, 10–40 s).

## 5. Receta para el visor 3D

1. **Seleccionar zona** en el mapa 3D (polígono dibujado, buffer alrededor de un proyecto, o click en comunas).
2. **Zona → comunas**: intersectar con `data/social/comunas.parquet` (o `web/comunas.geojson`), quedarse con los CUT
   cuya intersección sea relevante; ponderar por la fracción de población afectada usando las zonas censales
   (`data/social/censo/censo2024_zonas.parquet`, `n_per` por `id_zona`) si se quiere un peso fino.
3. **Comunas → agentes**: `POST /api/muestra` con las regiones de esos CUT (`cut // 1000` → índice de región, tabla en
   `scripts/social/whatif_cliente.py`) y `tamano: 10000`; filtrar `agentes` por `cod_comuna ∈ CUTs`; si son demasiados,
   submuestrear parejo (respeta proporciones porque la muestra ya es proporcional).
4. **Simular**: `POST /api/corridas` con la propuesta urbana (texto concreto: qué, dónde, costo, quién paga, plazos;
   las variantes A/B permiten comparar diseños) y los índices `i`; abrir el SSE y acumular `respuestas`.
5. **Pintar**: agregar por `cod_comuna` (% a favor/en contra/indecisos, medias p1..p5) y colorear los polígonos; además
   se pueden dibujar los agentes como puntos aleatorios dentro de las zonas urbanas de su comuna (lo que hace el sitio)
   y mostrar las `voces` como globos. Antes de correr, mostrar al usuario el perfil de los vecinos con
   `data/social/whatif_agentes_por_comuna.parquet` (sin costo).

Cliente de referencia (solo biblioteca estándar): `scripts/social/whatif_cliente.py`

```bash
# sin costo: cuántos agentes por comuna se consultarían
python3 scripts/social/whatif_cliente.py --api http://127.0.0.1:8787 --cut 13101 13114 13123
# con costo (lanza la corrida y escribe el agregado por comuna)
python3 scripts/social/whatif_cliente.py --api http://127.0.0.1:8787 --cut 13101 13123 --maximo 1000 \
   --propuesta "..." --correr --salida resultado.json
```

Salida: `{"corrida", "metricas", "comunas": {"13101": {"n", "pct_a_favor", "pct_en_contra", "pct_indecisos",
"medias": {"apoyo", "justicia", "confianza", "efectividad", "influencia"}}}}`.

Advertencias para mostrar en el visor: son respuestas simuladas por un modelo, validadas a nivel nacional y por
grupos, no por comuna; los puntos no son domicilios; las frases son generadas. Citar «INE, Censo 2024», «Casen 2024» y
«Centro de Estudios Públicos, Encuesta CEP N° 96, abril-mayo 2026».

## 6. Agregado sin LLM: `data/social/whatif_agentes_por_comuna.parquet`

Script `scripts/social/whatif_agentes_por_comuna.py` (lee los Parquet de agentes, solo lectura). 346 filas (todas las
comunas), ponderado por `representa` (personas). Columnas: `n_agentes` (1:10) y `n_agentes_1en100/1000/10000`,
`personas_14mas`, `edad_media`, `pct_mujeres`, `pct_rural`, `pct_extranjeros`, `escolaridad_media`, `pct_educ_superior`,
`nse_quintil_medio` (1–5), `nse_decil_medio`, `pct_quintil_1`, `pct_quintil_5`, `pct_pobreza_ingresos`, `pct_isapre`,
`pct_vivienda_propia`, `pct_hogar_con_vehiculo`, `traslado_trabajo_min_medio`, `personas_18mas_con_opinion`,
`politica_media_1a10`, `pct_izquierda` (1–4), `pct_centro` (5–6), `pct_derecha` (7–10), `pct_no_se_ubica`,
`pct_aprueba_gobierno`, `pct_jara_sobre_validos`, `pct_kast_sobre_validos`, `pct_confia_gobierno`,
`pct_confia_municipalidad`, `pct_confia_carabineros`, `pct_confia_congreso` (mucha + bastante),
`confianza_gobierno_1a4`, `clase_subjetiva_1a10`, `pct_participa_organizacion`.
Lo socioeconómico (Casen) y lo político (CEP) es imputado: la variación entre comunas de `politica_media_1a10` es
pequeña (5,0–5,4 en la RM) porque la CEP no es representativa por comuna, y el voto imputado **no reproduce el patrón
comunal real**: Kast sobre válidos en 2ª vuelta 2025, agentes vs SERVEL: Las Condes 48 % vs 78 %, Vitacura 49 % vs 87 %,
El Bosque 58 % vs 50 %; correlación entre comunas 0,49. Lo de Casen sí sigue la realidad comunal: la pobreza por
ingresos de los agentes correlaciona 0,84 con la estimación SAE 2024 del MDSF. Para posición
política real por comuna usar los resultados electorales (`data/social/electoral/`); comparar ambos es una buena
prueba de sesgo antes de mostrar simulaciones por comuna.
