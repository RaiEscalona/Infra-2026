# NETEO · Arquitectura del sistema de generación y optimización

v1 · 2026-12-05. Decisiones y estado del arte en `generacion_optimizacion.md`. El evaluador completo lo define
`evaluador_diseno.md`; aquí se usa como "verificador" de las finalistas. Implementación de referencia que ya corre:
`scripts/neteo/prototipo/` (`motor.ts`, `restricciones.ts`, `correr.ts`).

## 1. Diagrama de componentes

```
┌──────────────────────── NAVEGADOR (visor, Vite) ────────────────────────────────────────────────┐
│                                                                                                   │
│  UI NETEO (panel)          ┌───────────── Web Worker "neteo" ──────────────┐                      │
│  · entrada: zona / proyecto│  preparar(escena)            ~7 ms            │                      │
│    / terreno               │  reparar(genoma, R)          imp. duras       │                      │
│  · frase de restricciones ─┼─►parsearRestricciones(texto) respaldo         │                      │
│  · catálogo de propuestas ◄┼──mapElites(...)              ~3 s, avance    │                      │
│  · comparar A/B           ◄┼──evaluarCompleto(top10)      evaluador.ts    │                      │
│                            │  materializar(genoma)        escena+anim     │                      │
│                            └──────────────▲────────────────────┬─────────┘                      │
│  MapLibre                                 │ postMessage         │ Float32Array transferibles     │
│  · fill-extrusion edificios (feature-state)                    ▼                                 │
│  · capa custom Three.js (InstancedMesh: PV, jardineras, plantas) ── animación en shader (uT)      │
│  · módulos sim/* (normativa, barrio, fuego-aire…) aportan contexto: altura máx., ICU, viento     │
└──────────────────────────────────────────┬──────────────────────────────────────────────────────┘
                                           │ HTTPS (solo texto e imágenes; la API key nunca va al navegador)
┌──────────────────────── BACKEND pequeño (Python FastAPI o Node) ────────────────────────────────┐
│  POST /neteo/restricciones   Claude tool use → neteo-restricciones/0.1 (validado con JSON Schema) │
│  POST /neteo/conceptos       Claude → 2-4 conceptos → genomas semilla (validados por reparar())   │
│  POST /neteo/explicar        Claude, streaming, recibe SOLO métricas calculadas                   │
│  POST /neteo/plano-imagen    Claude visión → polígonos en píxeles → georef_2puntos                │
│  (fuera de línea) ingesta IFC/DXF → escena JSON  (scripts/neteo/ingesta/)                         │
└──────────────────────────────────────────────────────────────────────────────────────────────────┘
```

Flujo de una corrida:

```
1 entrada ─► 2 escena base ─► 3 restricciones (parser ∥ Claude; si difieren, gana la más restrictiva y se avisa)
                                   │
4 conceptos de Claude (opcional, en paralelo) ─► genomas semilla
                                   ▼
5 MAP-Elites en el Worker: inicial 200 aleatorios + semillas → 20.000 iteraciones (mutación 70 %, cruce 30 %)
     cada propuesta: reparar (duras) → sustituto (métricas) → aptitud (blandas) → celda (descriptores)
6 finalistas: mejor global + extremos de cada descriptor + frente de Pareto (máx. 10)
7 evaluador completo (Monte Carlo, p10–p90) sobre finalistas → reordenar
8 materializar la elegida → animación en el visor
9 Claude explica (citando ids de métricas) ─► el usuario cambia una restricción ─► vuelve a 3 con el archivo actual como semilla
```

## 2. Representación de la escena (grafo)

Coordenadas locales en metros (UTM 19S, EPSG:32719, con origen en el centroide de la zona) para que la geometría sea simple
y exacta; `origen_utm` permite volver a lon/lat para MapLibre. Los nodos se referencian por `id`; las relaciones (qué
edificio está en qué parcela, qué arista es medianera con quién, qué calle bordea qué parcela) se calculan en `preparar()` y
no se guardan, para que la escena siga siendo editable a mano.

```jsonc
// neteo-escena/0.1  (lo que producen extraer_manzana.py, la ingesta y materializar())
{
  "version": "neteo-escena/0.1",
  "entrada": "zona" | "proyecto" | "terreno",
  "origen": { "manzent": "13101021005024", "cut": "13101", "comuna": "SANTIAGO",
              "crs_local": "EPSG:32719 relativo a origen_utm", "origen_utm": [346630.2, 6298460.41] },
  "censo": { "n_per": 17, "n_hog": 8 },
  "parcelas": [{ "id": "mz-…", "tipo": "manzana|predio|terreno", "poligono": [[[x,y],…]], "area_m2": 27291,
                 "normativa": { "altura_max_m": 30, "constructibilidad": 4.0, "ocupacion": 0.8 } }],   // opcional, del módulo normativa
  "edificios": [{
    "id": "08b…", "clase": "commercial", "huella": [[[x,y],…]], "area_m2": 878, "altura_m": 38, "pisos": 13,
    "altura_fuente": "censo_deptos", "patrimonio": false,
    "techo":    { "tipo": "plano" | "<tipología>", "fraccion": 0.8, "area_m2": 527, "kwp": 70.2, "habitat": "pradera_xerofita" },
    "fachadas": [{ "arista": [[x,y],[x,y]], "orientacion": "N|O|E|S", "tipo": "brise_jardinera", "z_desde": 4, "z_hasta": 38,
                   "habitat": "jardinera_nativa" }],
    "intervenciones": [{ "elemento": "techo|fachada|volumen", "tipo": "biosolar" }]
  }],
  "calles": [{ "id": "…", "clase": "pedestrian", "nombre": "Ahumada", "eje": [[x,y],…], "bloqueada": true }],
  "superficies": [{ "tipo": "miyawaki|jardin_lluvia|pavimento_permeable|pradera_nativa|pavimento_permeable_calle",
                    "area_m2": 245, "habitat": "bosque_esclerofilo", "poligono": "(opcional; v0.1 solo área)" }],
  "vegetacion": [{ "pos": [x,y], "tipo": "miyawaki|arbol_calle|…", "especie": "Quillaja saponaria (quillay)",
                   "altura_m": 6.5, "t_aparicion": 11.2 }],
  "animacion": { "duracion_s": 16, "fases": [{ "fase": "desconstruir|techos|fachadas|suelo|crecer", "t0": 0, "dur": 2,
                 "objetivos": ["id", …], "efecto": "texto" }] },
  "metricas": { /* salida del sustituto; el evaluador completo agrega {central,p10,p90} */ },
  "restricciones": { /* neteo-restricciones/0.1 usada */ },
  "optimizacion": { "metodo": "…", "evaluaciones": 20201, "celdas_llenas": 52, "en_pareto": 13, "historial": [], "alternativas": [] },
  "confianza": "texto"
}
```

Para el evaluador completo, la escena se adapta a la interfaz `Escena` de `evaluador_diseno.md` (mismos conceptos:
edificios, superficies, árboles); el adaptador es una función pura en el Worker.

## 3. Restricciones

### 3.1 Esquema (`neteo-restricciones/0.1`)

```jsonc
{
  "version": "neteo-restricciones/0.1",
  "duras": {
    "bloquear": ["edificios_volumen", "calles", "techos", "fachadas", "suelo"],   // subconjunto
    "presupuesto_uf": 30000,
    "agua_riego_max_m3_anio": 800,
    "carga_techo_max_kg_m2": 150,           // sin cálculo estructural, techos existentes: solo extensivo
    "solo_nativas": true,
    "edificios_excluidos": ["id-patrimonio"],
    // terreno vacío / proyecto (v0.2): "altura_max_m", "constructibilidad_max", "ocupacion_max", "pisos_min", "m2_programa"
  },
  "blandas": [{ "metrica": "carbono|enfriamiento|agua|biodiversidad|costo", "peso": 0-3 }],
  "texto_original": "…", "notas": ["supuestos del traductor"]
}
```

**Duras vs blandas**: es dura todo lo que, si se viola, invalida la propuesta ante quien decide (calles, presupuesto, agua,
estructura, patrimonio, norma). Todo lo demás es preferencia y se pondera.

### 3.2 Gramática de la frase (lo que entiende el parser de reglas y lo que se le pide a Claude)

```
frase        := cláusula ("," | " y " cláusula)*
cláusula     := bloqueo | solo | presupuesto | agua | estructura | prioridad | especies
bloqueo      := "no" ("cambiar"|"tocar"|"modificar") ELEMENTO            → duras.bloquear += ELEMENTO
solo         := "solo" ELEMENTO                                           → bloquear todos los demás
presupuesto  := "presupuesto" NÚMERO ("UF" | "millones")                  → duras.presupuesto_uf (CLP → UF al valor del día)
agua         := "agua" ("<" | "menos de" | "máximo" | "hasta") NÚMERO ("m3" | "litros")  → duras.agua_riego_max_m3_anio
estructura   := "sin techos intensivos" | "con refuerzo estructural"     → carga_techo_max_kg_m2 = 150 | 600
prioridad    := "prioriza" ("carbono"|"calor"|"agua"|"biodiversidad")    → blandas[métrica].peso = 3
especies     := "exóticas permitidas"                                     → solo_nativas = false
ELEMENTO     := "calles" | "techos" | "fachadas" | "suelo" | "edificios"
```

### 3.3 Cómo Claude traduce (y por qué no se le cree a ciegas)

- **Tool use** con el JSON Schema anterior como `input_schema` de una herramienta `fijar_restricciones` (salida
  estructurada garantizada). Prompt de sistema: `PROMPT_RESTRICCIONES` en `restricciones.ts` (interpretación
  conservadora, no inventar cifras, convertir CLP a UF y litros a m³, explicar supuestos en `notas`).
- **Verificación cruzada**: el parser de reglas corre siempre. Si Claude y el parser difieren en una dura, se toma la
  **más restrictiva** y la diferencia se muestra al usuario ("entendí 'no tocar edificios' como sin techos ni fachadas;
  ¿quieres permitir fachadas?").
- **El cumplimiento nunca depende del LLM**: `reparar()` impone las duras sobre cada genoma y el evaluador las vuelve a
  comprobar sobre la escena materializada.
- Modelo: uno chico y rápido basta para traducir (latencia < 3 s); uno grande para conceptos y explicación.

## 4. Generador: gramática de tipologías

Cada tipología es una regla `ranura × parámetros → geometría + coeficientes`. La ranura limita dónde puede ir; los parámetros
son lo que optimiza el genoma.

| Tipología | Ranura | Parámetros (genoma) | Geometría que produce | Condiciones de la regla |
|---|---|---|---|---|
| Techo frío | techo | fracción | material de techo | — |
| Techo verde nativo extensivo | techo | fracción | losa verde 15 cm, matas de pradera xerófita | carga ≤ 150 kg/m² |
| Techo-parque intensivo | techo | fracción | jardín con árboles chicos, senderos | carga ≥ 450 kg/m² (refuerzo) |
| Solar PV / biosolar | techo | fracción | filas de módulos a 20° al norte (sobre verde en biosolar) | sin sombra (v0.2) |
| Brise-soleil con jardinera | fachada | fracción (N→O→E→S) | lamas horizontales cada piso + jardinera corrida | no medianera, desde 4 m |
| Fachada verde modular | fachada | fracción | paneles vegetales por piso | no medianera |
| Enredadera nativa en cables | fachada | fracción | cables verticales + trepadoras | no medianera |
| Bosque de bolsillo (Miyawaki) | suelo libre | fracción del área libre | 3 plantas/m² en 3 estratos de especies esclerófilas | ≥ 30 m² contiguos (v0.2) |
| Jardín de lluvia | suelo libre | fracción | depresión con juncos, recibe bajadas de techo | cerca de bajadas (v0.2) |
| Pavimento permeable | suelo, calle | fracción | adoquín drenante | calle no bloqueada |
| Pradera nativa | suelo libre | fracción | matas bajas | — |
| Árbol de calle nativo | calle peatonal | densidad | quillay, maitén, peumo cada 9 m | calle no bloqueada |
| **Obra nueva** (terreno o proyecto) | | | | |
| Torre biofílica con terrazas en cascada | parcela | pisos, retranqueo por tramo, orientación, % terraza | volumen escalonado; cada retranqueo abre una ranura de techo-parque | altura y constructibilidad de la norma |
| Patio ventilado | parcela | ancho del patio, orientación | bloque perimetral con vacío central; el patio es ranura de suelo | relación alto/ancho ≤ 2 |
| Corredor verde | conjunto de parcelas | ancho, continuidad | franja continua que une áreas verdes | conectividad (biodiversidad) |
| Quebrada restaurada | cauce | ancho de ribera | ribera con especies de humedal | solo donde hay cauce en `data/territorio` |

Para obra nueva la regla es tipo CGA (Müller et al. 2006): `Parcela → Volumen(tipología, pisos) → split por pisos → caras →
ranuras`. Así el genoma de un terreno vacío es "tipología de volumen + parámetros" y **las mismas ranuras de techo,
fachada y suelo** se llenan después con las tipologías de arriba. Un solo motor sirve para las tres entradas.

## 5. Optimizador

- **MAP-Elites** (Mouret y Clune 2015; aplicado a urbanismo por Galanos et al. 2021). Archivo de 8 × 8 celdas.
  - Descriptor 1: fracción del gasto en fachadas (de "todo horizontal" a "todo vertical").
  - Descriptor 2: diversidad de hábitats nativos (Shannon normalizado).
  - Alternativas para la demo: % de verde vs costo; carbono vs agua. Los descriptores son configurables.
- **Aptitud** = suma ponderada (pesos de `blandas`) de las métricas normalizadas contra la propuesta "todo al máximo".
- **Operadores**: mutación por gen (tipología o fracción ± 0,3), cruce uniforme por edificio, sembrado con conceptos del LLM.
- **Reparación**: bloqueos → cero; presupuesto y agua son lineales en las fracciones, así que se escala todo por
  `k = min(presupuesto/costo, agua_max/riego)` (cerrado, sin bisección; bajó el tiempo de 11,3 s a 2,9 s).
- **Frente de Pareto** sobre (CO2 neto, enfriamiento, agua neta, Shannon) entre las élites.
- **Por qué no NSGA-II solo**: entrega un frente, no un catálogo legible; MAP-Elites da propuestas que se ven distintas y se
  pueden nombrar ("la vertical", "la de suelo"), que es lo que un vecino o un jurado entiende. El Pareto sale gratis.
- **Por qué no optimización bayesiana**: el sustituto ya cuesta 0,15 ms; BO conviene cuando cada evaluación cuesta segundos.

## 6. El LLM como arquitecto (controlado por métricas)

| Rol | Entrada | Salida | Control |
|---|---|---|---|
| Traductor | frase del usuario | `neteo-restricciones/0.1` | JSON Schema + parser de reglas + gana la más restrictiva |
| Conceptualizador | escena resumida (n.º de edificios, orientaciones, área libre, alturas, norma) + restricciones | 2 a 4 conceptos: `{nombre, idea, genoma_parcial: {techos: {tipo, f}, fachadas: {tipo, f, orientaciones}, suelo: {…}}}` | Se pasan por `reparar()`; son semillas, el optimizador puede descartarlos |
| Explicador | propuesta elegida + métricas con id, fuente y confianza + alternativas | 4-6 frases para un vecino | Solo puede citar números presentes en la entrada (se valida que cada cifra del texto exista en las métricas) |
| Crítico estético (opcional) | captura del visor de las 3 finalistas | puntaje 1-5 y razones (variedad, ritmo de fachadas, monocultivo) | Desempata; nunca saca a una propuesta del catálogo |

## 7. API entre generador, evaluador y visor

Mensajes del Worker (`postMessage`, estructurado y con transferibles):

```ts
// visor → worker
type AlWorker =
  | { tipo: 'cargar'; escena: Escena; coef: Coeficientes }
  | { tipo: 'optimizar'; restricciones: Restricciones; iter: number; semilla: number; semillas?: GenomaParcial[]; idCorrida: string }
  | { tipo: 'cancelar'; idCorrida: string }
  | { tipo: 'materializar'; idCorrida: string; celda: [number, number] };   // el usuario eligió una propuesta del mapa

// worker → visor
type DelWorker =
  | { tipo: 'preparada'; resumen: { edificios: number; aristas: number; medianeras: number; areaLibre: number } }
  | { tipo: 'avance'; idCorrida: string; evals: number; celdas: number; mejor: number;
      mapa: { celda: [number, number]; aptitud: number; m: MetricasResumen }[] }        // cada 250 ms: dibuja el mapa de élites en vivo
  | { tipo: 'finalistas'; idCorrida: string; lista: { nombre: string; celda: [number, number]; metricas: ResultadoEvaluacion }[];
      pareto: [number, number][] }
  | { tipo: 'escena'; idCorrida: string; escena: EscenaResultado;
      buffers: { pv: Float32Array; fachadas: Float32Array; plantas: Float32Array } }     // instancias listas para Three.js
  | { tipo: 'error'; mensaje: string };
```

Funciones puras (las de `motor.ts`, mismas firmas en el Worker):

```ts
preparar(escena): Prep
reparar(g: Genoma, p: Prep, R: Restricciones, C): Genoma
evaluar(g, p, C): Metricas                             // sustituto
mapElites(p, R, C, { iter, semilla, bins, semillas }): { elites, pareto, evals, ref, historial }
materializar(escena, p, g, m, C, semilla): EscenaResultado
evaluarCompleto(escenaResultado, escenaBase, coefCompletos, ctx): ResultadoEvaluacion   // de evaluador_diseno.md
```

Integración con el visor: NETEO es un módulo más de `src/sim/neteo/index.ts` que implementa `ModuloSim` (`contrato.ts`):
`leer()` devuelve lecturas en los estratos `ciudad`, `aire` (ΔT), `agua` (retención) y `suelo` (hábitats); `panel()` dibuja el
mapa de élites y las finalistas; `entrar()` reutiliza `src/inmersion/` para caminar por la propuesta. El selector A/B global
(`Escenario.variante`) alterna base y propuesta.

## 8. Latencias objetivo

| Paso | Dónde | Objetivo | Estado |
|---|---|---|---|
| Restricciones por reglas | Worker | < 5 ms | hecho |
| Restricciones por Claude | backend | < 3 s | diseñado |
| `preparar` | Worker | < 20 ms | 6,9 ms (37 edificios) |
| MAP-Elites, 20.000 evaluaciones | Worker | < 4 s, con el mapa en vivo | 2,9 s en Node |
| Evaluador completo, 10 finalistas | Worker | < 2 s | según `evaluador_diseno.md` |
| `materializar` + buffers | Worker | < 100 ms | hecho (sin buffers aún) |
| Animación | GPU | 16 s a 60 fps, ≤ 8 draw calls extra | diseñado |
| Explicación | backend | primera frase < 2 s | diseñado |

Para una zona de 20 ha (~500 edificios) el sustituto escala lineal: ~2 ms por evaluación, así que se bajan las
iteraciones a 5.000 (~10 s) o se agrupan edificios parecidos en un mismo gen.

## 9. Qué falta para la demo (en orden)

1. Mover `motor.ts` a `visor/src/sim/neteo/worker.ts` (sin cambios de código) y dibujar el mapa de élites en el panel.
2. Capa custom Three.js con `InstancedMesh` para PV, fachadas y plantas, animada con `uT` (sección 4 de
   `generacion_optimizacion.md`).
3. Factor de sombra por techo (horizonte de `cielo-comun/calc.ts`) para no sobreestimar el PV.
4. Leer `data/neteo/coeficientes.json` del agente de métricas en vez de `coeficientes_prototipo.json`.
5. Backend con las tres llamadas a Claude (restricciones, conceptos, explicación).
6. Polígonos reales de superficies (hoy solo áreas) y exclusión de galerías y pasajes.
