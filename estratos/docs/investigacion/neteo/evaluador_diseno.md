# Diseño del módulo evaluador de NETEO: `evaluar(escena) → métricas`

Estado: borrador v1 (2026-12-05). Autor: agente de métricas. Lee los coeficientes de `data/neteo/coeficientes.json`
(cada número tiene `id`, y el evaluador nunca lleva constantes escritas a mano: todo sale de ahí por `id`).
La ciencia detrás de cada fórmula está en `investigacion/neteo/metricas.md`.
La calibración local de la isla de calor está en `data/neteo/icu_calibracion.json` (script `scripts/neteo/calibrar_icu.py`).

## Principios
1. **Siempre contra una línea base.** El evaluador corre dos veces: la escena actual (derivada de `data/`) y la propuesta.
   Todo indicador se reporta como *base*, *propuesta* y *Δ*. Sin línea base, una cifra absoluta no dice nada.
2. **Rápido.** Todo es álgebra por elemento o por celda de 30 m (sin CFD ni simulación energética horaria).
   Objetivo: < 200 ms para una zona de 20 ha con 500 elementos, en el navegador, sin red. Un Web Worker basta.
3. **Con incertidumbre.** Cada coeficiente trae `rango` (p10–p90 o min–max). El evaluador propaga con Monte Carlo
   liviano (N = 200 muestras, uniformes o triangulares en el rango) y devuelve `{central, p10, p90}`. 200 × 500 elementos
   × 30 indicadores son ~3 M operaciones: decenas de ms.
4. **Confianza explícita.** Cada métrica hereda la peor confianza de sus entradas: `medido` > `modelado` > `estimado`
   (mismo vocabulario que `Lectura.confianza` en `visor/src/sim/contrato.ts`).
5. **Fuera de rango = aviso, no extrapolación silenciosa.** Si una variable sale del `rango_validez` del coeficiente
   o del `rangos_entrenamiento` del modelo de ICU, la métrica se marca `fueraDeRango: true` y se recorta.

## Tipos (TypeScript, compatible con `contrato.ts`)

```ts
type Confianza = 'medido' | 'modelado' | 'estimado';
type Dist = { central: number; p10: number; p90: number };          // resultado con incertidumbre

// ---------- ENTRADA ----------
interface Escena {
  id: string;
  zona: Feature<Polygon | MultiPolygon>;      // EPSG:4326
  cut: string;                                // comuna (CUT)
  horizonteAnios: number;                     // 30 por defecto
  anioInicio: number;                         // 2027
  edificios: Edificio[];
  superficies: Superficie[];                  // suelo no edificado: calles, veredas, plazas, patios
  arboles: Arbol[];                           // árboles individuales (o grupos con n)
  agua?: CuerpoAgua[];
  restricciones?: Restricciones;              // las valida el generador; el evaluador solo las informa
}

interface Edificio {
  id: string;
  huella: Feature<Polygon>;
  pisos: number; alturaM: number;
  uso: 'residencial' | 'oficina' | 'comercio' | 'educacion' | 'salud' | 'industrial' | 'otro';
  accion: 'conservar' | 'rehabilitar' | 'demoler' | 'nuevo' | 'demoler_y_reconstruir';
  estructura: 'hormigon' | 'albanileria' | 'acero' | 'madera_clt' | 'mixta_madera_hormigon';
  cementoBajoCarbono?: boolean;              // reemplazo de clínker (escoria/puzolana) ≥ 30 %
  techo: { tipo: 'convencional' | 'frio' | 'verde_extensivo' | 'verde_intensivo' | 'solar_pv' | 'verde_solar'; areaM2: number };
  fachadaVerdeM2?: number;                    // muros vegetales/enredaderas sobre fachada
  envolvente?: 'actual' | 'mejorada' | 'pasiva'; // rehabilitación energética
  pvKWp?: number;
}

interface Superficie {
  id: string; poligono: Feature<Polygon>;
  tipo: 'asfalto' | 'hormigon' | 'pavimento_frio' | 'adoquin_permeable' | 'maicillo' | 'pasto_riego'
      | 'jardin_seco_nativo' | 'pradera_nativa' | 'suelo_desnudo' | 'biofiltro_suds' | 'humedal';
  esCalzada?: boolean;                        // la restricción "no cambiar calles" la bloquea
}

interface Arbol {
  id: string; punto: [number, number];
  especieId: string;                          // id de data/neteo/especies.json (catálogo de otro agente)
  edadAnios: number;                          // 0 = recién plantado (vivero 2–3 m)
  n?: number;                                 // grupos (alineación) para no explotar en elementos
  existente: boolean;
}

interface CuerpoAgua { poligono: Feature<Polygon>; tipo: 'estanque' | 'canal' | 'fuente' | 'humedal' }

// ---------- SALIDA ----------
interface Metrica {
  id: string;                                 // 'carbono.neto_30a', 'icu.dlst_media', ...
  nombre: string; unidad: string;
  base: Dist; propuesta: Dist; delta: Dist;
  mejorEs: 'mayor' | 'menor';
  confianza: Confianza;
  fuentes: string[];                          // ids de coeficientes usados
  fueraDeRango?: boolean;
  detalle?: string;                           // frase para un vecino
}

interface ResultadoEvaluacion {
  escenaId: string;
  metricas: Record<string, Metrica>;
  carbono: SerieCarbono;                      // curva para el gráfico de neteo
  puntaje: Puntaje;                           // compuesto, con los pesos del usuario
  avisos: string[];                           // "árboles altos en cañón H/W>1: empeora NO2 (Janhäll 2015)"
  ms: number;
}

interface SerieCarbono {
  anios: number[];                            // 0..horizonte
  acumuladoNeto: Dist[];                      // tCO2e acumuladas (incorporado + operacional − secuestro), vs base
  anioNeteo: Dist | null;                     // primer año en que acumuladoNeto ≤ 0 (payback); null si no ocurre
}
```

## Funciones

```ts
// Punto de entrada. Puro: sin efectos, sin red, determinista dado `semilla`.
export function evaluar(escena: Escena, base: Escena, coef: Coeficientes, ctx: CtxEval, opts?: OptsEval): ResultadoEvaluacion;

interface CtxEval {                           // datos de la celda, precargados por el visor (no por el evaluador)
  icu: ModeloICU;                             // data/neteo/icu_calibracion.json
  celdas30m?: CeldaBase[];                    // NDVI, λp, f_vial, LST medidos de la zona (de data/ambiente)
  clima: { et0MmAnio: number; et0MmEnero: number; ppMmAnio: number; iDisenoMmH_T10: number }; // Santiago
  mp25UgM3: number; no2UgM3?: number;         // estación SINCA más cercana (data/ambiente/sinca_estaciones)
  svf?: (p: [number, number]) => number;      // de visor/src/sim/cielo-comun (opcional; si falta, proxy por H/W)
  hw?: number;                                // razón alto/ancho media de los cañones de la zona
  rugosidadZ0?: { base: number; propuesta: number }; // de visor/src/sim/fuego-aire (calc.ts)
  carbonoIncorporadoMateria?: (e: Edificio) => Dist; // de visor/src/sim/materia: si existe, manda sobre el genérico
  especies: Record<string, Especie>;          // data/neteo/especies.json
  areasVerdesPublicas: Feature<Polygon>[];    // data/ambiente/areas_verdes_osm (para 3-30-300)
}
interface OptsEval { muestras?: number /*200*/; semilla?: number; pesos?: Pesos; normalizacion?: 'objetivo' | 'minmax' }

// Submodelos (cada uno exportado para pruebas y para el panel de detalle)
export function carbonoIncorporado(e: Escena, c: Coeficientes, ctx: CtxEval): Dist;            // tCO2e, una vez (año 0)
export function carbonoEvitadoPorReuso(e: Escena, base: Escena, c: Coeficientes): Dist;        // tCO2e no emitidas al rehabilitar
export function carbonoOperacional(e: Escena, c: Coeficientes, ctx: CtxEval, anio: number): Dist; // tCO2e/año (red se descarboniza)
export function secuestro(e: Escena, c: Coeficientes, ctx: CtxEval, anio: number): Dist;       // tCO2e/año (crece con la edad)
export function serieCarbono(e: Escena, base: Escena, c: Coeficientes, ctx: CtxEval): SerieCarbono;
export function islaDeCalor(e: Escena, base: Escena, c: Coeficientes, ctx: CtxEval): { dLstMedia: Dist; dTaireMedia: Dist; areaCaliente: Dist; mapa?: Float32Array };
export function aire(e: Escena, c: Coeficientes, ctx: CtxEval): { mp25KgAnio: Dist; no2KgAnio: Dist; avisoCanon: string | null };
export function agua(e: Escena, c: Coeficientes, ctx: CtxEval): { qPicoLs: Dist; volRetenidoM3Anio: Dist; riegoM3Anio: Dist; aguaPorM2Verde: Dist };
export function biodiversidad(e: Escena, c: Coeficientes, ctx: CtxEval): { factorBiotopo: number; shannon: number; regla102030: Cumple; fracNativas: number; conectividad: Dist; castigoMonocultivo: number };
export function confort(e: Escena, c: Coeficientes, ctx: CtxEval): { dUtciSombra: Dist; fracSombraPeatonal: Dist; gvi: Dist; regla33030: { tres: boolean; treinta: number; trescientos: number } };
export function atractivo(e: Escena, c: Coeficientes, ctx: CtxEval): { dValorPropiedadPct: Dist; preferenciaVisual: Dist };
export function puntaje(m: Record<string, Metrica>, pesos: Pesos, norm: Normalizacion): Puntaje;
export function frentePareto(candidatas: ResultadoEvaluacion[], ejes: string[]): string[];     // ids no dominados
```

## Cómo corre cada submodelo (resumen; detalle y fuentes en metricas.md)

| submodelo | entrada mínima | álgebra | costo |
|---|---|---|---|
| carbono incorporado | edificios (acción, estructura, m² = huella × pisos) | Σ m² × EF_estructura(kgCO2e/m²) × (1 − ahorro_cemento) ; rehabilitar = fracción_rehab × EF ; demoler = EF_demolición | O(edificios) |
| carbono operacional | m² × intensidad energética por uso y envolvente; techo verde/frío y sombra de árboles restan % de enfriamiento; PV resta kWh | kWh × EF_red(año) (descarbonización lineal hasta meta 2050) | O(edificios) |
| secuestro | árboles (especie, edad) + m² de suelo vegetado | copa(edad) por curva de crecimiento de la especie × kgC/m²copa/año × 44/12 ; suelos tC/ha/año | O(árboles × años) |
| isla de calor | celdas 30 m de la zona con NDVI, λp, f_vial | ΔLST = Σ b_k·Δx_k del modelo calibrado + ΔT de literatura para albedo, techos verdes, agua | O(celdas) |
| aire | m² de copa por especie (LAI) | remoción = copa × LAI_rel × Vd × C × t_foliar ; aviso Janhäll si H/W > 0,5 y árboles de copa densa en calzada | O(árboles) |
| agua | superficies con coef. de escorrentía C; especies con KL | Q = C·i·A/3,6 (L/s) ; riego = Σ (KL·ET0 − Pe)·A | O(superficies) |
| biodiversidad | superficies, especies | Factor de Biotopo = Σ w_i A_i / A ; Shannon ; 10-20-30 ; % nativas | O(n) |
| confort | árboles, superficies, edificios | fracción de vereda sombreada a las 15 h de enero × ΔUTCI_sombra ; GVI proxy ; distancia a verde ≥ 0,5 ha | O(n) + 1 búsqueda espacial |
| atractivo | ΔNDVI/copa, área verde nueva | Δ% valor = elasticidad hedónica × Δ ; preferencia visual ~ GVI | O(1) |

## Puntaje compuesto (normalización, pesos, Pareto)
- **Normalización por metas, no min-max de la muestra.** Cada indicador se lleva a 0–1 con dos anclas con fuente:
  `0 = línea base de la zona` y `1 = meta` (p.ej. copa 30 % de 3-30-300, Factor de Biotopo 0,6 de Berlín, neto carbono = 0,
  ΔLST = −2 °C). Esto hace comparables las propuestas entre sí y entre zonas, y no cambia si se agrega una propuesta mala.
  Fuera de [0,1] se recorta y se muestra el valor real.
- **Pesos del usuario**: siete deslizadores (carbono, calor, aire, agua, biodiversidad, confort, atractivo), suma 1,
  por defecto iguales. Se muestra el ranking con varios juegos de pesos (iguales, "clima", "agua primero", "vecino") y si el
  ganador cambia se dice explícitamente: "la mejor propuesta depende de lo que priorices".
- **Restricciones duras antes que pesos.** Agua de riego > tope (m³/año), presupuesto, normativa: una propuesta que las viola
  no entra al ranking (no se compensa con puntaje). El agua es dura en Santiago.
- **Castigos no compensables**: monocultivo (> 10 % de una especie, > 20 % de un género, > 30 % de una familia) y especies
  invasoras multiplican el puntaje de biodiversidad por 0,5 / 0; no se compensan con carbono.
- **Frente de Pareto**: el generador produce K variantes; se calculan las no dominadas en los ejes que el usuario elija (por
  defecto carbono neto a 30 años, ΔLST, riego). Se dibujan como puntos en un gráfico de dispersión 2D (y el tercero como color),
  con la propuesta elegida resaltada. Nunca se muestra solo el puntaje compuesto: el compuesto ordena, el desglose explica.

## Cómo se muestra (visor)
- **Tarjeta por indicador**: base → propuesta, Δ con barra de incertidumbre p10–p90, chip de confianza y fuente al pasar el mouse.
- **Curva de neteo**: tCO2e acumuladas vs año (0–30) con banda p10–p90; el cruce con cero es "año de neteo" (marcador animado).
  Si la banda cruza cero en un rango amplio se dice "neteo entre 2034 y 2049" y no un año único.
- **Mapa de ΔLST**: celdas de 30 m coloreadas (azul = enfría) sobre el 3D.
- **Radar de 7 ejes** solo como resumen visual, siempre junto a la tabla con unidades reales.
- **Avisos** en lenguaje de vecino: "Estos plátanos orientales en esta calle angosta atrapan el NO2 a nivel de vereda".

## Pruebas mínimas (casos borde)
1. Escena = base → todos los Δ = 0 y `anioNeteo` = null.
2. Sólo árboles nuevos, sin obras → incorporado ≈ plantación (pequeño), neteo en pocos años.
3. Demoler y reconstruir en hormigón → incorporado grande, neteo > 30 años o nunca (debe decirlo).
4. Rehabilitar vs demoler (mismo m²) → rehabilitar siempre menor incorporado.
5. Árboles de copa densa en cañón H/W = 2 → aviso de aire, remoción positiva pero marcada.
6. Pasto con riego en 100 % de la zona → riego excede tope → fuera del ranking.
7. 100 % de una especie nativa → falla 10-20-30 y castigo aplicado.
8. NDVI propuesto fuera del rango de entrenamiento → `fueraDeRango`.

## Adaptador desde `neteo-escena/0.1` (formato del agente de datos)
`data/neteo/escena_base_<manzent>.json` trae `origen` (CUT, origen UTM, CRS local en metros), `parcelas`, `edificios`
(`huella` local, `area_m2`, `altura_m`, `pisos`, `techo.tipo`, `fachadas[]`, `intervenciones[]`) y `calles` (`clase`, `eje`,
`bloqueada`). El evaluador no exige otro formato: `desdeNeteoEscena(json) → Escena` hace este mapeo.
- `edificio.accion` = 'conservar' si `intervenciones` está vacío; si hay una intervención de techo o fachada, se mantiene
  'conservar' y se cambia `techo.tipo` o `fachadaVerdeM2`. Las intervenciones con `tipo` 'rehabilitar', 'demoler' o 'nuevo'
  pasan directo.
- `m²_construidos` = `area_m2 × pisos` (igual que `materia`).
- Las `calles` se convierten en `Superficie` con `esCalzada = true` y ancho por clase (el mismo `ANCHO_VIA` de
  `scripts/neteo/calibrar_icu.py`, para que el ΔLST sea coherente con la calibración). `bloqueada` = restricción.
- El suelo de la parcela que no es edificio ni calle es `Superficie` de tipo desconocido. Se infiere del NDVI de la celda:
  NDVI > 0,3 → 'pasto_riego'; si no, 'suelo_desnudo'.
- Las coordenadas locales se pasan a celdas de 90 m del modelo de ICU (`modelo_recomendado` = 'urbano_90m' en
  `data/neteo/icu_calibracion.json`). En una zona chica (1 manzana ≈ 1–3 celdas) el ΔLST se reporta como promedio
  ponderado por área, no como mapa.

## Coeficientes por id que usa cada submodelo
- **carbono:** `ei_m2_*`, `frac_rehab_vs_nuevo`, `ei_demolicion`, `ahorro_cemento_bajo_carbono`, `ei_techo_verde_extensivo`,
  `ei_pv`, `ei_arbol_plantado`, `fe_sen_2024`, `fe_sen_2050`, `fe_gas_natural`, `dem_*`, `ahorro_*`, `pv_rendimiento_santiago`,
  `seq_copa_kgC_m2`, `descuento_seq_santiago`, `seq_suelo_*`, `factor_mantencion_cesped`, `c_a_co2`
- **calor:** `icu_b_ndvi`, `icu_b_lambda_p`, `icu_b_f_vial`, `icu_b_svf_proxy`, `icu_lst_a_taire`, `dt_albedo_*`,
  `dt_agua_urbana`, `dt_mitigacion_pico` (tope)
- **aire:** `remocion_pm25_g_m2`, `remocion_no2_g_m2`, `c_pm25_eeuu_ref`, `vd_pm25_3ms`, `regla_canon_hw`,
  `efecto_concentracion_pm25`
- **agua:** `c_escorrentia_*`, `cf_t10`, `cd1_t10`, `pd10_santiago_mm`, `pp_anual_santiago_mm`, `et0_*`, `wucols_ks`,
  `eficiencia_riego_goteo`, `precipitacion_efectiva_frac`, `retencion_techo_verde_ext`
- **biodiversidad:** `baf_*`, `si_*`, `regla_10_20_30`, `castigo_monocultivo`, `meta_frac_nativas`
- **confort:** `utci_categorias`, `dtmrt_sombra_arbol`, `dutci_sombra_arbol`, `regla_3_30_300`, `oms_verde_min_ha`
- **atractivo:** `valor_arbol_calle_pct`, `visitas_flickr_proxy`
