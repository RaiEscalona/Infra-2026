// El sector 2050 · etapa ④ optimizador (doc 14 §8.1-8.4, §8.7; doc 15 §A1-A5). Dueño: P1.
// Construye el MILP como matriz dispersa (CSR) y lo resuelve con highs-js en un modelo PERSISTENTE (motor_highs.ts, en un Worker):
// entre resoluciones solo cambian costos, cotas y el arranque. Determinista: la misma entrada da la misma matriz (criterio 7).
//
// Modelo (unidades): costos en millones de CLP; ADAPT en horas·m ponderadas al año (EAE); MITIG en millones CLP/año (EAE).
//   x ∈ {0,1}        una variable por (candidato k, tramo b); con RS liberado (contrafactual §A2) lleva la demora y el estudio
//   s_g ∈ [0,1]      sombra del grupo de cobertura comprimido g (§5.2; bloques de años si la matriz los trae)
//   z_f ∈ [0,1]      progreso de la fachada f hacia Ld 65 / Ln 55 (doc 15 §A1: continua en el lazo, binaria solo en la resolución
//                    final del plan elegido; el conteo de residentes que cumplen se hace SIEMPRE exacto ex post desde E_f)
//   h_m ≥ 0          holgura de meta elástica, resuelta antes del frente (lexicográfico, §8.2)
//   5.000 UTM: fila dura Σ capex ≤ U por proyecto (doc 15 §A2); la evaluación ex ante es un contrafactual (contrafactualRS).
import type {
  Actor, Candidato, Horizontes, Indicador, MatrizImpacto, Medida, Moneda, Opcion, Pedazo, Rango, Receptor, Tramo, Veredicto,
} from './tipos';
import { tramos as tramosDe } from './tipos';
import type { Motor, ModeloCSR, ResCorrida, FilaTemp } from './motor_highs';

// ── Entradas ─────────────────────────────────────────────────────────────────────────────────────
export interface ParamsMilp {
  /** Capacidad anual adicional de mantención = f_margen × Mant_ref (§8.2, S). */
  f_margen: number;
  /** CLP por UTM para los umbrales de 2026: UTM de diciembre del año anterior (69.542, SII), como fijan la NIP y la glosa PMU (doc 17 C §4-5). */
  utm_clp: number; utm_fuente: string;
  /** Tope duro por proyecto (comuna, familia) sin evaluación ex ante, en UTM (doc 15 §A2, doc 17 C §4): 2.500 = glosa 05 del PMU,
   *  el único fondo de obras menores abierto a las comunas urbanas (el FRIL 2026 las excluye). La NIP exime hasta 5.000 UTM a los
   *  proyectos solo con subtítulo 31 propio: poner 5000 para ese caso. */
  umbral_rs_utm: number; umbral_rs_fuente: string;
  /** Demora de la evaluación ex ante (RS) y costo del estudio preinversional como fracción del CAPEX (S). */
  demora_RS_meses: number; estudio_frac: number;
  /** Transmisividad por medida (§5.2). */
  tau: Partial<Record<string, number>>;
  vida_util_def: number;
  Lstar_d: number; Lstar_n: number;
  /** Metas elásticas (§8.3). null = sin meta. */
  metas: { ruido_residentes: number | null; area_verde_m2: number | null; luz_pct: number | null; cubierta_fresca_m2: number | null };
  /** Piso de equidad φ por manzana (§8.6); null = sin piso. */
  phi: number | null;
  /** Multiplicador del presupuesto por comuna (slider; 1 = B_ref). */
  B_factor: Record<string, number>;
  /** Presupuesto de la bolsa única para organismo/privado (millones CLP, ventana completa). */
  presupuesto_bolsa_mclp: number | null;
  gap: number; time_limit_s: number;
  /** Límites por etapa en segundos (doc 15 §A4) y gap de la resolución final. */
  lim: { holguras: number; pagos: number; frente: number; navegar: number; final: number };
  /** Determinismo (criterio 7): cada etapa corta por NODOS (reproducible) y el tiempo queda como respaldo ×2.
   *  Si una resolución corta por tiempo, el registro lo marca y ese plan puede no repetirse. null = solo tiempo. */
  nodos: { holguras: number; pagos: number; frente: number; navegar: number; final: number } | null;
  /** Gap por etapa (§A4). En el corte real los puntos del frente parten de un incumbente a 3-4 % (arranque en caliente):
   *  con 5 % terminan en la raíz, rápido y reproducible; la interfaz muestra "a lo más X % del óptimo". */
  gaps: { holguras: number; pagos: number; frente: number; navegar: number; final: number };
  gap_final: number;
  /** Proyectos 'cut|familia' a los que se les levanta el tope de umbral_rs_utm (con demora RS y estudio): contrafactual §A2. */
  rs_libres: string[];
  /** z_f binaria (solo para la resolución final del plan elegido, §A1). */
  z_binaria: boolean;
  n_frente: number;
  /** Fondo externo "girado" (§8.5, respaldo determinista): las medidas elegibles pueden pagarse con el fondo después de su demora;
   *  el municipio pone el aporte mínimo de su comuna como contraparte. null = sin fondo. */
  fondo: { id: string; monto_mclp: number; elegibles: string[]; demora_meses: number; aporte: Record<string, number>; cuts?: string[] } | null;
  /** Peso del desempate de costo (fracción del rango del objetivo). */
  peso_costo: number;
}
export const PARAMS_DEF: ParamsMilp = {
  f_margen: 0.05, utm_clp: 69542, utm_fuente: 'UTM diciembre 2025 = 69.542 CLP (SII), la que valoriza los umbrales 2026 (NIP 2026; glosa PMU)',
  umbral_rs_utm: 2500, umbral_rs_fuente: 'Ley de Presupuestos 2026, 05-05-03 glosa 05 (PMU): exentos del informe MDSF bajo 2.500 UTM (B, proyecto de ley). NIP 2026 §2.1.2: 5.000 UTM para subt. 31 propio',
  demora_RS_meses: 9, estudio_frac: 0.02,
  tau: { arbol_vereda: 0.2, arbol_porte_bajo: 0.2, toldo: 0, parking_a_plaza: 0.2 },
  vida_util_def: 20, Lstar_d: 65, Lstar_n: 55,
  metas: { ruido_residentes: null, area_verde_m2: null, luz_pct: null, cubierta_fresca_m2: null },
  phi: null, B_factor: {}, presupuesto_bolsa_mclp: null,
  gap: 0.02, time_limit_s: 10, n_frente: 7, peso_costo: 1e-4, fondo: null,
  lim: { holguras: 10, pagos: 5, frente: 3, navegar: 3, final: 10 }, gap_final: 0.01,
  nodos: { holguras: 400, pagos: 200, frente: 60, navegar: 60, final: 400 },
  gaps: { holguras: 0.02, pagos: 0.02, frente: 0.05, navegar: 0.05, final: 0.01 }, rs_libres: [], z_binaria: false,
};

export interface EntradaMilp {
  actor: Actor;
  horizontes: Horizontes;
  moneda: Moneda;
  candidatos: Candidato[];
  veredictos: Veredicto[];
  matriz: MatrizImpacto;
  pedazos: Pedazo[];
  receptores: Receptor[];
  catalogo?: Medida[];
  opciones?: Opcion[];
  /** Grupos de cobertura ya comprimidos por fisica.ts (P2): cands = '<cand>' o '<cand>@<b>' (copa según el tramo), coef = 1 − τ.
   *  Si vienen, reemplazan a matriz.cobertura. `bloques[y].W` = peso descontado y anualizado del bloque (§5.2). */
  grupos?: { id: string; bloque: number; peso: number; cut: string; mz?: string; cands: string[]; coef: number[] }[];
  bloques?: { y: number; W: number }[];
  /** Total de luminarias del corte (para la meta de % que cumple el DS 1). */
  n_luminarias?: number;
  params?: Partial<ParamsMilp>;
}

// ── Solver: motor persistente inyectable (Worker en el navegador, highs-js directo en Node) ─────────
export type { Motor } from './motor_highs';

// ── Modelo interno ───────────────────────────────────────────────────────────────────────────────
interface Fila { n: string; t: [string, number][]; lo: number; hi: number }
interface VarX {
  n: string; k: number; b: number; rs: boolean;
  /** Financiada por el fondo externo (§8.5). */
  fondo?: boolean;
  costo: number;          // millones CLP al presupuesto (esperado si incentivo) + estudio si rs
  capex: number;          // millones CLP (para 5.000 UTM)
  opex: number;           // millones CLP/año a la mantención (0 si incentivo)
  F: number;              // factor EAE por demora (≤ 1)
  prob: number;           // prob. de llaves × adopción
  mitig: number;          // aporte a MITIG (millones CLP/año, EAE, esperado)
}
export interface Modelo {
  e: EntradaMilp; p: ParamsMilp; tramos: Tramo[];
  vars: VarX[];
  grupos: { n: string; peso: number; peso_sin: number; cut: string; terms: [string, number][]; manzana?: string; bloque: number }[];
  fachadas: { n: string; id: string; cut: string; res: number; T: number; terms: [string, number][] }[];
  proyectos: { cut: string; familia: string; capex_potencial: number; libre: boolean; fila?: string }[];
  filas: Fila[];                 // restricciones duras + metas + filas de control (lexh, epsM) con cotas libres
  holguras: { n: string; meta: string; norm: number; objetivo: number }[];
  bin: string[]; cont: { n: string; ub: number; libre?: boolean }[];
  /** CSR y vectores por columna (se arman una vez). */
  csr: ModeloCSR; col: Map<string, number>; fila: Map<string, number>;
  vA: Float64Array; vM: Float64Array; vH: Float64Array; vC: Float64Array;
  zIdx: number[];
  /** Clave del modelo (hash de la matriz y cotas) para no recargar el motor si no cambió. */
  clave: string;
  fuera_de_ventana: { candidato_id: string; motivo: string }[];
  avisos: string[];
  /** Índices: candidato → posición; precalculados para indicadores. */
  candIdx: Map<string, number>;
  efectoPorCand: Map<string, Partial<Record<Indicador, Rango>>>;
}

const hayTerm = (t: [string, number][]) => { const acc = new Map<string, number>(); for (const [n, c] of t) acc.set(n, (acc.get(n) ?? 0) + c); return [...acc.values()].some(c => c !== 0 && Number.isFinite(c)); };

/** Factor EAE de un efecto que parte d años después de t0 (§5.1), relativo a un efecto pleno sin demora. */
export function factorEAE(r: number, n: number, d: number, g?: number[]): number {
  if (n <= 0) return 0;
  const crf = r === 0 ? 1 / n : r * (1 + r) ** n / ((1 + r) ** n - 1);
  let s = 0;
  for (let a = 0; a < n; a++) s += (g ? (g[Math.min(a, g.length - 1)] ?? 1) : 1) / (1 + r) ** (a + d);
  return s * crf;
}
/** CAE de un VAC (§4.2). */
export const cae = (vac: number, r: number, n: number) => (r === 0 ? vac / n : vac * r * (1 + r) ** n / ((1 + r) ** n - 1));

const esIncentivo = (c: Candidato) => c.relacion === 'incentivo';
const medidasDe = (e: EntradaMilp, c: Candidato): string[] => e.opciones?.find(o => o.id === c.opcion_id)?.medidas ?? c.opcion_id.split('+');
function familiaDe(e: EntradaMilp, c: Candidato): string {
  const m = medidasDe(e, c)[0];
  return e.catalogo?.find(x => x.id === m)?.familia ?? String(c.params.familia ?? m);
}
function vidaUtil(e: EntradaMilp, p: ParamsMilp, c: Candidato): number {
  if (typeof e.horizontes.H_eval === 'number') return e.horizontes.H_eval;
  const pv = Number(c.params.vida_util);
  if (pv > 0) return pv;
  const v = medidasDe(e, c).map(m => e.catalogo?.find(x => x.id === m)?.vida_util.v ?? 0).filter(v => v > 0);
  return v.length ? Math.min(...v) : p.vida_util_def;
}
function tauDe(e: EntradaMilp, p: ParamsMilp, c: Candidato): number {
  if (typeof c.params.tau === 'number') return c.params.tau;
  const ms = medidasDe(e, c);
  for (const m of ms) if (p.tau[m] !== undefined) return p.tau[m]!;
  return 0;
}
const esArbol = (e: EntradaMilp, c: Candidato) => medidasDe(e, c).some(m => m.startsWith('arbol'));
const esCable = (e: EntradaMilp, c: Candidato) => medidasDe(e, c).includes('retiro_cables_desuso');
const esLed = (e: EntradaMilp, c: Candidato) => medidasDe(e, c).includes('led_calido_fco');

/** Presupuesto de la comuna c en el tramo t (millones CLP): B_ref anual constante × años del tramo × factor del slider. */
export function presupuestoTramo(ped: Pedazo, t: Tramo, factor = 1): number {
  const anios = ped.entradas?.anios_ventana || 4;
  return ped.B_ref / anios * t.anios * factor;
}

export function construir(e: EntradaMilp): Modelo {
  const p: ParamsMilp = { ...PARAMS_DEF, ...(e.params ?? {}), metas: { ...PARAMS_DEF.metas, ...(e.params?.metas ?? {}) }, tau: { ...PARAMS_DEF.tau, ...(e.params?.tau ?? {}) } };
  const T = tramosDe(e.horizontes.H_ejec);
  const r = e.moneda.tasa;
  const ver = new Map(e.veredictos.map(v => [v.candidato_id, v]));
  const avisos: string[] = [];
  const fuera: Modelo['fuera_de_ventana'] = [];
  const efectoPorCand = new Map<string, Partial<Record<Indicador, Rango>>>();
  const ruidoPorCand = new Map<string, { f: string; ind: Indicador; dE: number }[]>();
  for (const ef of e.matriz.efecto) {
    if (ef.indicador === 'ruido_d' || ef.indicador === 'ruido_n') {
      const l = ruidoPorCand.get(ef.candidato_id) ?? []; l.push({ f: ef.receptor_id, ind: ef.indicador, dE: ef.valor.c }); ruidoPorCand.set(ef.candidato_id, l);
    }
    const m = efectoPorCand.get(ef.candidato_id) ?? {};
    const a = m[ef.indicador] ?? { lo: 0, c: 0, hi: 0 };
    m[ef.indicador] = { lo: a.lo + ef.valor.lo, c: a.c + ef.valor.c, hi: a.hi + ef.valor.hi };
    efectoPorCand.set(ef.candidato_id, m);
  }

  // Candidatos elegibles en orden determinista (por id).
  const cands = [...e.candidatos].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  const candIdx = new Map(cands.map((c, i) => [c.id, i]));
  const vars: VarX[] = [];
  const varsDeCand = new Map<number, VarX[]>();
  const U = p.umbral_rs_utm * p.utm_clp / 1e6;

  // Proyectos (comuna, familia) y su CAPEX potencial, para decidir quién lleva variante con RS.
  const capexProy = new Map<string, number>();
  const proyDe = (c: Candidato) => c.paga.map(pg => `${pg.cut}|${familiaDe(e, c)}`);
  const publico = e.actor.tipo !== 'privado';
  for (const c of cands) if (publico && !esIncentivo(c)) for (const pg of c.paga) {
    const key = `${pg.cut}|${familiaDe(e, c)}`; capexProy.set(key, (capexProy.get(key) ?? 0) + pg.frac * c.capex.c / 1e6);
  }
  const conRS = new Set([...capexProy].filter(([, v]) => v > U).map(([k]) => k));

  for (let k = 0; k < cands.length; k++) {
    const c = cands[k];
    const v = ver.get(c.id);
    if (!v) { fuera.push({ candidato_id: c.id, motivo: 'sin veredicto de la etapa ③' }); continue; }
    if (v.estado === 'excluida') continue;
    const ini = v.inicio_min ?? 0;
    if (ini > e.horizontes.H_ejec * 12) { fuera.push({ candidato_id: c.id, motivo: `fuera de ventana: puede iniciar en ~${Math.round(ini)} meses (> ${e.horizontes.H_ejec * 12})` }); continue; }
    // La adopción de un incentivo ya entra por p_adopcion: sus llaves de adopción (K_COPROP, K_ADOPCION) van con prob. 1 (no contar dos veces).
    const LL_ADOP = /^K_(COPROP|ADOPCION)/;
    const probLlaves = v.estado === 'condicionada' ? v.llaves.reduce((a, l) => a * (esIncentivo(c) && LL_ADOP.test(l.id) ? 1 : (l.prob?.v ?? 1)), 1) : 1;
    const prob = probLlaves * (esIncentivo(c) ? (c.p_adopcion?.v ?? 1) : 1);
    const n = vidaUtil(e, p, c);
    const g = e.matriz.perfil_anual[c.id];
    const capexM = c.capex.c / 1e6;
    const costoBase = esIncentivo(c) ? (c.p_adopcion?.v ?? 1) * (c.costo_incentivo?.c ?? 0.3 * c.capex.c) / 1e6 : capexM;
    const opexM = esIncentivo(c) ? 0 : c.opex_anual.c / 1e6;
    const ef = efectoPorCand.get(c.id) ?? {};
    const mitigPleno = ((ef.energia?.c ?? 0) * e.moneda.clp_kwh + (ef.co2_no_elec?.c ?? 0) * e.moneda.clp_tco2_no_elec) / 1e6;
    // 5.000 UTM (doc 15 §A2): sin variantes x⁰/x¹ ni e_p. Solo si el proyecto tiene el tope levantado (contrafactual con RS),
    // sus candidatos llevan la demora de la evaluación ex ante y el costo del estudio.
    const libre = publico && !esIncentivo(c) && proyDe(c).some(pk => p.rs_libres.includes(pk));
    const variantes: boolean[] = [libre];
    const lista: VarX[] = [];
    for (const rs of variantes) {
      const iniV = ini + (rs ? p.demora_RS_meses : 0);
      if (iniV > e.horizontes.H_ejec * 12) continue;   // con la demora no cabe: x¹ no existe (§8.2)
      for (const t of T) {
        if ((t.desde + t.anios) * 12 <= iniV) continue;   // no puede iniciar en este tramo
        if (v.por_tramo?.[t.b] === 'excluida') continue;
        const d = Math.max(t.desde, iniV / 12);
        const F = factorEAE(r, n, d, g);   // incluye la maduración g(a) del árbol (§5.1)
        const x: VarX = {
          n: `x${k}_${t.b}${rs ? 'r' : ''}`, k, b: t.b, rs,
          costo: costoBase * (rs ? 1 + p.estudio_frac : 1), capex: capexM, opex: opexM, F, prob,
          mitig: mitigPleno * prob * F,
        };
        lista.push(x); vars.push(x);
      }
    }
    // Variante financiada por el fondo (§8.5): solo medidas elegibles, no incentivos, después de la demora del fondo.
    const fo = p.fondo;
    if (fo && !esIncentivo(c) && medidasDe(e, c).every(md => fo.elegibles.includes(md) || fo.elegibles.includes('*')) && (!fo.cuts || c.paga.every(pg => fo.cuts!.includes(pg.cut)))) {
      const iniF = ini + fo.demora_meses;
      for (const t of T) {
        if (iniF > e.horizontes.H_ejec * 12 || (t.desde + t.anios) * 12 <= iniF || v.por_tramo?.[t.b] === 'excluida') continue;
        const F = factorEAE(r, n, Math.max(t.desde, iniF / 12), g);
        const x: VarX = { n: `x${k}_${t.b}f`, k, b: t.b, rs: false, fondo: true, costo: costoBase, capex: capexM, opex: opexM, F, prob, mitig: mitigPleno * prob * F };
        lista.push(x); vars.push(x);
      }
    }
    if (!lista.length) fuera.push({ candidato_id: c.id, motivo: 'sin tramo factible dentro de la ventana' });
    varsDeCand.set(k, lista);
  }

  const bin: string[] = vars.map(v => v.n);
  const cont: Modelo['cont'] = [];
  const holguras: Modelo['holguras'] = [];
  const filas: Fila[] = [];
  const add = (nombre: string, terms: [string, number][], sentido: '<=' | '>=' | '=', rhs: number) => {
    if (!hayTerm(terms)) { if ((sentido === '<=' && rhs < 0) || (sentido === '>=' && rhs > 0) || (sentido === '=' && rhs !== 0)) avisos.push(`restricción ${nombre} vacía e infactible`); return; }
    filas.push({ n: nombre, t: terms, lo: sentido === '<=' ? -Infinity : rhs, hi: sentido === '>=' ? Infinity : rhs });
  };

  // Exclusividad por objeto y por tiempo.
  const porObjeto = new Map<string, string[]>();
  for (const x of vars) { const o = cands[x.k].objeto_id; const l = porObjeto.get(o) ?? []; l.push(x.n); porObjeto.set(o, l); }
  let i = 0;
  for (const [, l] of [...porObjeto].sort()) if (l.length > 1) add(`ex${i++}`, l.map(n => [n, 1]), '<=', 1);

  // Presupuesto por comuna y tramo (municipio) o bolsa única.
  const cutsP = e.pedazos.map(pd => pd.cut);
  if (e.actor.tipo === 'municipio') {
    for (const pd of e.pedazos) for (const t of T) {
      const terms: [string, number][] = [];
      for (const x of vars) if (x.b === t.b) { const fr = cands[x.k].paga.find(pg => pg.cut === pd.cut)?.frac ?? 0; if (fr) terms.push([x.n, fr * x.costo * (x.fondo ? (p.fondo?.aporte[pd.cut] ?? 0) : 1)]); }
      add(`pr_${pd.cut}_${t.b}`, terms, '<=', presupuestoTramo(pd, t, p.B_factor[pd.cut] ?? 1));
    }
  } else {
    const total = p.presupuesto_bolsa_mclp ?? e.pedazos.reduce((a, pd) => a + pd.B_ref, 0);
    for (const t of T) add(`pr_bolsa_${t.b}`, vars.filter(x => x.b === t.b).map(x => [x.n, x.costo]), '<=', total * t.anios / e.horizontes.H_ejec);
  }
  // Tope del fondo (§8.5): lo que no pone la comuna como contraparte lo pone el fondo, hasta su monto.
  if (p.fondo) add('fondo', vars.filter(x => x.fondo).map(x => { const c = cands[x.k]; const ap = c.paga.reduce((a, pg) => a + pg.frac * (p.fondo!.aporte[pg.cut] ?? 0), 0); return [x.n, x.costo * (1 - ap)]; }), '<=', p.fondo.monto_mclp);
  // Mantención incremental por comuna: OPEX nuevo acumulado ≤ Mant_inc_c (basta el último tramo, el acumulado es monótono).
  for (const pd of e.pedazos) {
    const terms: [string, number][] = [];
    for (const x of vars) { const fr = cands[x.k].paga.find(pg => pg.cut === pd.cut)?.frac ?? 0; if (fr && x.opex) terms.push([x.n, fr * x.opex]); }
    add(`mt_${pd.cut}`, terms, '<=', p.f_margen * pd.Mant_ref);
  }
  // Fijas por decisión formal (R18): Σ_b x = 1. Los vetos ya llegan como 'excluida'.
  for (const v of e.veredictos) if (v.fija) {
    const k = candIdx.get(v.candidato_id); const l = k === undefined ? [] : varsDeCand.get(k) ?? [];
    if (!l.length) { avisos.push(`fija ${v.candidato_id}: sin tramo factible, no se puede fijar`); continue; }
    add(`fj${k}`, l.map(x => [x.n, 1]), '=', 1);
  }
  // Precedencia cable → árbol en el mismo sitio (params.requiere = objeto_id del cable).
  const cablePorObj = new Map<string, VarX[]>();
  for (const x of vars) if (esCable(e, cands[x.k])) { const o = cands[x.k].objeto_id; const l = cablePorObj.get(o) ?? []; l.push(x); cablePorObj.set(o, l); }
  i = 0;
  for (const x of vars) {
    const c = cands[x.k]; const req = c.params.requiere;
    if (!esArbol(e, c) || typeof req !== 'string' || !req) continue;
    const prev = (cablePorObj.get(req) ?? []).filter(y => y.b <= x.b);
    add(`pc${i++}`, [...prev.map(y => [y.n, 1] as [string, number]), [x.n, -1]], '>=', 0);
  }

  // Sombra: grupos de cobertura comprimidos (§5.2). Peso del receptor = Receptor.peso; bloque y = índice de bloque.
  const recP = new Map(e.receptores.map(rc => [rc.id, rc]));
  const manzanas = e.receptores.filter(rc => rc.tipo === 'manzana' && rc.pos);
  const manzanaDe = (rc: Receptor | undefined): string | undefined => {
    if (!rc?.pos || !manzanas.length) return undefined;
    let best: Receptor | undefined, dmin = Infinity;
    for (const m of manzanas) { if (m.cut !== rc.cut) continue; const d = (m.pos![0] - rc.pos[0]) ** 2 + (m.pos![1] - rc.pos[1]) ** 2; if (d < dmin) { dmin = d; best = m; } }
    return best?.id;
  };
  const bloques = new Set(e.matriz.cobertura.map(cv => cv.bloque ?? 0));
  const W = 1 / bloques.size;                 // peso por bloque: uniforme (anualizado), declarado
  const comp = new Map<string, { peso: number; peso_sin: number; cut: string; cands: string[]; manzana?: string; bloque: number }>();
  for (const cv of e.matriz.cobertura) {
    if (cv.base_cubierto || !cv.cands.length) continue;
    const rc = recP.get(cv.receptor_id);
    const w = rc?.peso.v ?? 1;
    const cs = [...new Set(cv.cands)].sort();
    const mz = p.phi !== null ? manzanaDe(rc) : undefined;
    const key = `${cv.bloque ?? 0}|${rc?.cut ?? ''}|${mz ?? ''}|${cs.join(',')}`;
    const gr = comp.get(key) ?? { peso: 0, peso_sin: 0, cut: rc?.cut ?? cutsP[0] ?? '', cands: cs, manzana: mz, bloque: cv.bloque ?? 0 };
    gr.peso += w * W; gr.peso_sin += 1 * W; comp.set(key, gr);
  }
  const grupos: Modelo['grupos'] = [];
  i = 0;
  const gruposP2 = e.grupos ?? e.matriz.grupos;
  if (gruposP2) {
    comp.clear();
    const Wb = new Map((e.bloques ?? []).map(b => [b.y, b.W]));
    for (const g of [...gruposP2].sort((a, b) => (a.id < b.id ? -1 : 1))) {
      const terms: [string, number][] = [];
      g.cands.forEach((cid0, j) => {
        const [cid, bs] = cid0.split('@'); const k = candIdx.get(cid); if (k === undefined) return;
        for (const x of varsDeCand.get(k) ?? []) if (bs === undefined || Number(bs) === x.b) terms.push([x.n, g.coef[j] * x.prob]);
      });
      if (!hayTerm(terms)) continue;
      const W = Wb.get(g.bloque) ?? 1;
      const n = `s${i++}`;
      grupos.push({ n, peso: g.peso * W, peso_sin: g.peso * W /* fisica.ts entrega el peso ya ponderado: el piso usa ese peso (aprox. declarada) */, cut: g.cut, terms, manzana: p.phi !== null ? g.mz : undefined, bloque: g.bloque });
      cont.push({ n, ub: 1 });
      add(`c${n}`, [[n, 1], ...terms.map(([a, c]) => [a, -c] as [string, number])], '<=', 0);
    }
  }
  for (const [, gr] of [...comp].sort((a, b) => (a[0] < b[0] ? -1 : 1))) {
    const terms: [string, number][] = [];
    for (const cid of gr.cands) {
      const k = candIdx.get(cid); if (k === undefined) continue;
      const tau = tauDe(e, p, cands[k]);
      for (const x of varsDeCand.get(k) ?? []) terms.push([x.n, (1 - tau) * x.F * x.prob]);
    }
    if (!hayTerm(terms)) continue;
    const n = `s${i++}`;
    grupos.push({ n, peso: gr.peso, peso_sin: gr.peso_sin, cut: gr.cut, terms, manzana: gr.manzana, bloque: gr.bloque });
    cont.push({ n, ub: 1 });
    add(`c${n}`, [[n, 1], ...terms.map(([a, c]) => [a, -c] as [string, number])], '<=', 0);
  }

  // Ruido (§5.3) en energía normalizada: Σ δ_{k,f} x ≥ (1 − T_f) z_f, T_f = 10^((L* − L_f)/10).
  const fachadas: Modelo['fachadas'] = [];
  i = 0;
  const baseRuido = e.matriz.base.filter(bs => bs.indicador === 'ruido_d' || bs.indicador === 'ruido_n').sort((a, b) => (a.receptor_id + a.indicador < b.receptor_id + b.indicador ? -1 : 1));
  const termsFac = new Map<string, [string, number][]>();
  for (const [cid, l] of [...ruidoPorCand].sort()) {
    const k = candIdx.get(cid); if (k === undefined) continue;
    for (const it of l) {
      const key = `${it.f}|${it.ind}`;
      const bs = baseRuido.find(b0 => b0.receptor_id === it.f && b0.indicador === it.ind); if (!bs) continue;
      const E0 = bs.valor;   // base de ruido en energía acústica E0 = 10^(L/10) (fisica.ts)
      const t = termsFac.get(key) ?? [];
      for (const x of varsDeCand.get(k) ?? []) t.push([x.n, it.dE / E0 * x.prob]);
      termsFac.set(key, t);
    }
  }
  for (const bs of baseRuido) {
    const Ls = bs.indicador === 'ruido_d' ? p.Lstar_d : p.Lstar_n;
    const L0 = 10 * Math.log10(Math.max(1e-12, bs.valor));
    if (L0 <= Ls) continue;
    const terms = termsFac.get(`${bs.receptor_id}|${bs.indicador}`) ?? [];
    if (!hayTerm(terms)) continue;
    const T_f = 10 ** ((Ls - L0) / 10);
    const rc = recP.get(bs.receptor_id);
    const n = `z${i++}`;
    fachadas.push({ n, id: `${bs.receptor_id}|${bs.indicador}`, cut: rc?.cut ?? cutsP[0] ?? '', res: rc?.peso.v ?? 0, T: T_f, terms });
    if (p.z_binaria) bin.push(n); else cont.push({ n, ub: 1 });   // §A1
    add(`r${n}`, [...terms, [n, -(1 - T_f)]], '>=', 0);
  }

  // 5.000 UTM por proyecto (comuna, familia) sobre TODA la ventana (§8.2), como tope duro (doc 15 §A2). Con el tope levantado
  // (rs_libres) el proyecto pasa por evaluación ex ante: sin fila, con demora y estudio en sus variables.
  const proyectos: Modelo['proyectos'] = [];
  i = 0;
  for (const key of [...conRS].sort()) {
    const [cut, fam] = key.split('|');
    const libre = p.rs_libres.includes(key);
    const terms: [string, number][] = [];
    for (const x of vars) { const c = cands[x.k]; if (x.fondo || familiaDe(e, c) !== fam || esIncentivo(c)) continue; const fr = c.paga.find(pg => pg.cut === cut)?.frac ?? 0; if (fr) terms.push([x.n, fr * x.capex]); }
    if (!terms.length) continue;
    const fila = libre ? undefined : `utm${i++}`;
    if (fila) add(fila, terms, '<=', U);
    proyectos.push({ cut, familia: fam, capex_potencial: capexProy.get(key) ?? 0, libre, fila });
  }

  // Metas elásticas (§8.3).
  const meta = (nombre: string, terms: [string, number][], objetivo: number | null) => {
    if (objetivo === null || !(objetivo > 0)) return;
    const h = `h_${nombre}`;
    cont.push({ n: h, ub: Infinity });
    holguras.push({ n: h, meta: nombre, norm: objetivo, objetivo });
    add(`m_${nombre}`, [...terms, [h, 1]], '>=', objetivo);
  };
  meta('ruido', fachadas.map(f => [f.n, f.res]), p.metas.ruido_residentes);
  meta('area_verde', vars.map(x => [x.n, (efectoPorCand.get(cands[x.k].id)?.area_verde?.c ?? 0) * x.prob]), p.metas.area_verde_m2);
  if (p.metas.luz_pct !== null && e.n_luminarias) meta('luz', vars.filter(x => esLed(e, cands[x.k])).map(x => [x.n, x.prob]), p.metas.luz_pct / 100 * e.n_luminarias);
  meta('cubierta_fresca', vars.map(x => [x.n, Number(cands[x.k].params.m2_frio_vulnerable ?? cands[x.k].params.m2_frio ?? 0) * x.prob]), p.metas.cubierta_fresca_m2);
  if (p.phi !== null) {
    const porMz = new Map<string, Modelo['grupos']>();
    for (const g of grupos) if (g.manzana) { const l = porMz.get(g.manzana) ?? []; l.push(g); porMz.set(g.manzana, l); }
    for (const [mz, gs] of [...porMz].sort()) {
      // u_j^max: beneficio sin peso prioritario si se ejecutaran todos los candidatos de j (§8.6).
      const umax = gs.reduce((a, g) => a + g.peso_sin * Math.min(1, g.terms.reduce((b, [, c]) => b + c, 0)), 0);
      const terms: [string, number][] = gs.map(g => [g.n, g.peso_sin]);
      meta(`eq_${mz.replace(/[^A-Za-z0-9_]/g, '_')}`, terms, p.phi * umax);
    }
  }

  // Filas de control (cotas libres por defecto; cada resolución fija las suyas): holguras lexicográficas y ε sobre MITIG.
  filas.push({ n: 'lexh', t: holguras.map(h => [h.n, 1 / h.norm]), lo: -Infinity, hi: Infinity });
  filas.push({ n: 'epsM', t: vars.map(x => [x.n, x.mitig]), lo: -Infinity, hi: Infinity });
  cont.push({ n: 'tlog', ub: Infinity, libre: true });   // función de logro de Wierzbicki (sus filas se agregan por frente)
  if (e.horizontes.H_ejec > 4 && cands.length > 1000) {
    p.gap = Math.max(p.gap, 0.05);
    avisos.push(`ventana de ${e.horizontes.H_ejec} años con ${cands.length} candidatos: gap del 5 % (doc 15 §A5); para un frente rápido, corte más chico o ventana de 4 años`);
  }
  const base = { e, p, tramos: T, vars, grupos, fachadas, proyectos, filas, holguras, bin, cont, fuera_de_ventana: fuera, avisos, candIdx, efectoPorCand };
  return { ...base, ...compilarCSR(base) };
}

/** Matriz CSR, índices y vectores por columna. Columnas: binarias (x, y z si es binaria) y luego continuas, en orden de creación. */
function compilarCSR(m: Omit<Modelo, 'csr' | 'col' | 'fila' | 'vA' | 'vM' | 'vH' | 'vC' | 'zIdx' | 'clave'>) {
  const names = [...m.bin, ...m.cont.map(c => c.n)];
  const col = new Map(names.map((n, i) => [n, i]));
  const nC = names.length;
  const colLower = new Float64Array(nC), colUpper = new Float64Array(nC), integ = new Int32Array(nC);
  m.bin.forEach((_, i) => { colUpper[i] = 1; integ[i] = 1; });
  m.cont.forEach((c, j) => { const i = m.bin.length + j; colLower[i] = c.libre ? -Infinity : 0; colUpper[i] = c.ub; });
  const starts = [0], indices: number[] = [], values: number[] = [];
  const rowLower = new Float64Array(m.filas.length), rowUpper = new Float64Array(m.filas.length);
  const fila = new Map<string, number>();
  m.filas.forEach((f, r) => {
    const acc = new Map<number, number>();   // suma las variables repetidas en la fila
    for (const [n, v] of f.t) { const i = col.get(n); if (i === undefined || !Number.isFinite(v)) continue; acc.set(i, (acc.get(i) ?? 0) + v); }
    for (const [i, v] of [...acc].sort((a, b) => a[0] - b[0])) if (v !== 0) { indices.push(i); values.push(v); }
    starts.push(indices.length); rowLower[r] = f.lo; rowUpper[r] = f.hi; fila.set(f.n, r);
  });
  const vec = (t: [string, number][]) => { const v = new Float64Array(nC); for (const [n, c] of t) { const i = col.get(n); if (i !== undefined) v[i] += c; } return v; };
  const csr: ModeloCSR = {
    numCols: nC, numRows: m.filas.length, colCost: new Float64Array(nC), colLower, colUpper, rowLower, rowUpper,
    matrix: { format: 'csr', numRows: m.filas.length, numCols: nC, starts: Int32Array.from(starts), indices: Int32Array.from(indices), values: Float64Array.from(values) },
    integrality: integ, colNames: names, rowNames: m.filas.map(f => f.n),
  };
  // Hash rápido de la matriz (FNV sobre los arreglos) como clave del motor.
  let h = 0x811c9dc5;
  const mez = (x: number) => { h ^= x | 0; h = Math.imul(h, 0x01000193); h ^= Math.round((x % 1) * 1e9); h = Math.imul(h, 0x01000193); };
  for (const a of [csr.matrix.indices, csr.matrix.values, rowLower, rowUpper, colUpper]) { mez(a.length); for (let i = 0; i < a.length; i++) mez(Number.isFinite(a[i]) ? a[i] : 1e30); }
  return {
    csr, col, fila,
    vA: vec(m.grupos.map(g => [g.n, g.peso])), vM: vec(m.vars.map(x => [x.n, x.mitig])), vH: vec(m.holguras.map(h => [h.n, 1 / h.norm])), vC: vec(m.vars.map(x => [x.n, x.costo])),
    zIdx: m.fachadas.map(f => col.get(f.n)!).filter(i => i !== undefined),
    clave: `m:${(h >>> 0).toString(16)}:${nC}x${m.filas.length}`,
  };
}

// ── Lectura de una solución ─────────────────────────────────────────────────────────────────────
export interface Elegida { candidato_id: string; tramo: number; rs: boolean; fondo?: string }
export interface Solucion {
  estado: string; ms: number;
  /** Gap relativo informado por HiGHS (null si no hay): la interfaz lo muestra como "a lo más X % del óptimo" (§A4). */
  gap: number | null;
  elegidas: Elegida[];
  adapt: number; mitig: number; costo: number;
  holguras: Record<string, number>;
  /** Indicadores por comuna y total (§16 criterio 5: suma de pedazos = total). residentes_ruido es EXACTO (recalculado desde E_f);
   *  residentes_ruido_cota es Σ residentes·z_f con z continua (cota superior, §A1). */
  indicadores: Record<string, Partial<Record<Indicador | 'adapt' | 'mitig' | 'residentes_ruido' | 'residentes_ruido_cota' | 'capex_mclp', number>>>;
  utm: { cut: string; familia: string; capex_mclp: number; tope_mclp: number | null; con_rs: boolean }[];
  activas: string[];
  /** Vector de columnas (para arrancar en caliente la resolución siguiente). */
  x?: Float64Array;
}
const dot = (a: Float64Array, x: Float64Array) => { let s = 0; for (let i = 0; i < a.length; i++) if (a[i]) s += a[i] * x[i]; return s; };
const candsOrden = (m: Modelo) => [...m.e.candidatos].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));

export function leer(m: Modelo, r: ResCorrida): Solucion {
  const x = r.x;
  const vacia: Solucion = { estado: r.estado, ms: r.ms, gap: r.gap, elegidas: [], adapt: 0, mitig: 0, costo: 0, holguras: {}, indicadores: { total: {} }, utm: [], activas: [] };
  if (!x) return vacia;
  const v = (n: string) => { const i = m.col.get(n); return i === undefined ? 0 : x[i]; };
  const cands = candsOrden(m);
  const sel = m.vars.filter(xv => v(xv.n) > 0.5);
  const elegidas: Elegida[] = sel.map(xv => ({ candidato_id: cands[xv.k].id, tramo: xv.b, rs: xv.rs, ...(xv.fondo ? { fondo: m.p.fondo?.id } : {}) }));
  const ind: Solucion['indicadores'] = { total: {} };
  const sum = (cut: string, k: string, val: number) => { const o = (ind[cut] ??= {}) as Record<string, number>; o[k] = (o[k] ?? 0) + val; const t = ind.total as Record<string, number>; t[k] = (t[k] ?? 0) + val; };
  // ADAPT exacto desde las x (no desde s_g): min(1, Σ coef·x) por grupo.
  for (const g of m.grupos) { let c = 0; for (const [n, a] of g.terms) c += a * (v(n) > 0.5 ? 1 : 0); sum(g.cut, 'adapt', g.peso * Math.min(1, c)); }
  // Ruido exacto ex post (§A1): la fachada cumple si Σ δ·x ≥ 1 − T_f con las x del plan.
  for (const f of m.fachadas) {
    let d = 0; for (const [n, a] of f.terms) d += a * (v(n) > 0.5 ? 1 : 0);
    sum(f.cut, 'residentes_ruido', d >= (1 - f.T) - 1e-9 ? f.res : 0);
    sum(f.cut, 'residentes_ruido_cota', f.res * Math.min(1, Math.max(0, v(f.n))));
  }
  for (const xv of sel) {
    const c = cands[xv.k]; const ef = m.efectoPorCand.get(c.id) ?? {};
    for (const pg of c.paga) {
      sum(pg.cut, 'mitig', xv.mitig * pg.frac); sum(pg.cut, 'capex_mclp', xv.costo * pg.frac);
      for (const k of ['energia', 'co2_no_elec', 'area_verde', 'luz_fhs', 'cable'] as Indicador[]) if (ef[k]) sum(pg.cut, k, ef[k]!.c * xv.prob * pg.frac);
    }
  }
  const activas: string[] = [];
  if (m.e.actor.tipo === 'municipio') for (const pd of m.e.pedazos) for (const t of m.tramos) {
    const usado = sel.filter(xv => xv.b === t.b).reduce((a, xv) => a + xv.costo * (cands[xv.k].paga.find(pg => pg.cut === pd.cut)?.frac ?? 0), 0);
    if (usado > 0.97 * presupuestoTramo(pd, t, m.p.B_factor[pd.cut] ?? 1)) activas.push(`presupuesto de ${pd.nombre} en el tramo ${t.b + 1}`);
  }
  const U = m.p.umbral_rs_utm * m.p.utm_clp / 1e6;
  const utm = m.proyectos.map(pj => {
    const cap = sel.filter(xv => !xv.fondo && familiaDe(m.e, cands[xv.k]) === pj.familia && !esIncentivo(cands[xv.k])).reduce((a, xv) => a + xv.capex * (cands[xv.k].paga.find(pg => pg.cut === pj.cut)?.frac ?? 0), 0);
    if (!pj.libre && cap > U * 0.98) activas.push(`tope de ${m.p.umbral_rs_utm.toLocaleString('es-CL')} UTM del proyecto ${pj.cut}/${pj.familia}`);
    return { cut: pj.cut, familia: pj.familia, capex_mclp: cap, tope_mclp: pj.libre ? null : U, con_rs: pj.libre };
  });
  return {
    estado: r.estado, ms: r.ms, gap: r.gap, elegidas,
    adapt: (ind.total as any).adapt ?? 0, mitig: (ind.total as any).mitig ?? 0, costo: dot(m.vC, x),
    holguras: Object.fromEntries(m.holguras.map(h => [h.meta, v(h.n)])),
    indicadores: ind, utm, activas, x,
  };
}

// ── Etapas (doc 15 §A3-A4) ──────────────────────────────────────────────────────────────────────
export interface Frente {
  ideal: { adapt: number; mitig: number }; nadir: { adapt: number; mitig: number };
  holgura_min: number; holgura_cota: number | null; holguras: Record<string, number>;
  planes: Solucion[];
  ms_total: number; resoluciones: number; ms_max: number;
  /** Registro de cada resolución (etapa, tiempo, estado, gap) para la interfaz y las mediciones. */
  registro: { etapa: string; ms: number; estado: string; gap: number | null }[];
  avisos: string[];
  /** Filas de Wierzbicki ya agregadas al modelo (índices), con las escalas con que se armaron. */
  wz?: { fa: number; fm: number; rA: number; rM: number; clave: string; carga: number };
}
const tieneX = (r: ResCorrida) => !!r.x;
type Etapa = keyof ParamsMilp['lim'];
/** Límites de una etapa: nodos (deterministas) con el tiempo ×2 de respaldo, o solo tiempo si nodos = null (§A4, criterio 7). */
const lim = (m: Modelo, k: Etapa) => ({ gap: Math.max(m.p.gaps[k], k === 'final' ? 0 : m.p.gap > 0.02 ? m.p.gap : 0), ...(m.p.nodos ? { nodos: m.p.nodos[k], time_limit: m.p.lim[k] * 3 } : { time_limit: m.p.lim[k] }) });
async function asegurar(m: Modelo, motor: Motor) { if (motor.clave() !== m.clave) await motor.cargar(m.csr, m.clave); }
const filaLex = (m: Modelo, hmin: number) => (m.holguras.length ? [{ i: m.fila.get('lexh')!, lo: -Infinity, hi: hmin * 1.05 + 1e-6 }] : []);
function conDesempate(m: Modelo, eje: Float64Array, escala: number): Float64Array {
  const btot = Math.max(1, m.vC.reduce((a, b) => a + b, 0));
  const c = new Float64Array(eje.length);
  for (let i = 0; i < c.length; i++) c[i] = eje[i] / Math.max(escala, 1e-9) - m.p.peso_costo * m.vC[i] / btot;
  return c;
}

/** Etapa 1 (§8.2): minimizar la suma normalizada de holguras. Tope = mejor incumbente + 5 % (§A4); cota dual a la vista. */
export async function holgurasMin(m: Modelo, motor: Motor): Promise<{ hmin: number; cota: number | null; sol: Solucion | null; r?: ResCorrida }> {
  if (!m.holguras.length) return { hmin: 0, cota: 0, sol: null };
  await asegurar(m, motor);
  const r = await motor.correr({ sentido: 'min', costo: m.vH, ...lim(m, 'holguras') });
  if (!tieneX(r)) return { hmin: 0, cota: null, sol: null, r };
  return { hmin: Math.max(0, dot(m.vH, r.x!)), cota: r.cota, sol: leer(m, r), r };
}

/**
 * Tabla de pagos + barrido ε DESCENDENTE con arranque en caliente (§A3, §A4):
 *  1. holguras (10 s), 2. max ADAPT y max MITIG (5 s cada una, sin el paso lexicográfico: el nadir aproximado basta para escalar),
 *  3. n_frente puntos con MITIG ≥ ε desde ε alto a ε bajo (3 s cada uno), cada uno partiendo del anterior, que sigue siendo factible.
 */
export async function frente(m: Modelo, motor: Motor, onPlan?: (s: Solucion, i: number) => void): Promise<Frente> {
  const t0 = Date.now(); const registro: Frente['registro'] = []; const avisos: string[] = [...m.avisos];
  const R = async (etapa: string, c: Parameters<Motor['correr']>[0]) => { const r = await motor.correr(c); registro.push({ etapa, ms: Math.round(r.ms), estado: r.estado, gap: r.gap }); return r; };
  await asegurar(m, motor);
  let hmin = 0, hcota: number | null = 0, prev: Float64Array | null = null;
  if (m.holguras.length) {
    const r = await R('holguras', { sentido: 'min', costo: m.vH, ...lim(m, 'holguras') });
    if (r.x) { hmin = Math.max(0, dot(m.vH, r.x)); hcota = r.cota; prev = r.x; } else avisos.push('las metas no encontraron incumbente en el tiempo: se ignoran en el frente');
  }
  const lex = filaLex(m, hmin);
  const escA = Math.max(1e-9, m.vA.reduce((a, b) => a + b, 0)), escM = Math.max(1e-9, m.vM.reduce((a, b) => a + Math.max(0, b), 0));
  const rA1 = await R('max_ADAPT', { sentido: 'max', costo: conDesempate(m, m.vA, escA), filas: lex, arranque: prev, ...lim(m, 'pagos') });
  const rM1 = await R('max_MITIG', { sentido: 'max', costo: conDesempate(m, m.vM, escM), filas: lex, arranque: rA1.x ?? prev, ...lim(m, 'pagos') });
  const sA = leer(m, rA1), sM = leer(m, rM1);
  const ideal = { adapt: sA.adapt, mitig: sM.mitig };
  const nadir = { adapt: rM1.x ? sM.adapt : 0, mitig: rA1.x ? sA.mitig : 0 };
  const planes: Solucion[] = [];
  const clave = (s: Solucion) => s.elegidas.map(e => `${e.candidato_id}@${e.tramo}`).join(',');
  const pushU = (s: Solucion) => { if (!s.x) return; const k = clave(s); if (!planes.some(p => clave(p) === k)) { planes.push(s); onPlan?.(s, planes.length - 1); } };
  if (rM1.x) pushU(sM);
  const rA = Math.max(ideal.adapt - nadir.adapt, 1e-6), rM = ideal.mitig - nadir.mitig;
  if (rM > 1e-9 && escA > 1e-9) {
    // objetivo AUGMECON: ADAPT/rA + 1e-3·MITIG/rM (sin variable de holgura: la segunda parte desempata a favor de MITIG)
    const augm = new Float64Array(m.vA.length); for (let i = 0; i < augm.length; i++) augm[i] = m.vA[i] / rA + 1e-3 * m.vM[i] / rM;
    prev = rM1.x ?? prev;
    const N = Math.max(2, m.p.n_frente);
    for (let i = N; i >= 1; i--) {   // de ε alto a ε bajo
      const eps = nadir.mitig + (i / (N + 1)) * rM;
      const r = await R(`frente_${N - i + 1}`, { sentido: 'max', costo: augm, filas: [...lex, { i: m.fila.get('epsM')!, lo: eps, hi: Infinity }], arranque: prev, ...lim(m, 'frente') });
      if (!r.x) { avisos.push(`punto ε=${eps.toFixed(2)} sin incumbente en ${m.p.lim.frente} s: se salta`); continue; }
      prev = r.x; pushU(leer(m, r));
    }
  }
  if (rA1.x) pushU(sA);
  for (const p of planes) { ideal.adapt = Math.max(ideal.adapt, p.adapt); ideal.mitig = Math.max(ideal.mitig, p.mitig); }
  const tol = (x: number) => 1e-6 * Math.max(1, Math.abs(x));
  const domina = (q: Solucion, p: Solucion) => q.adapt >= p.adapt - tol(p.adapt) && q.mitig >= p.mitig - tol(p.mitig) && (q.adapt > p.adapt + tol(p.adapt) || q.mitig > p.mitig + tol(p.mitig));
  const nd = planes.filter(p => !planes.some(q => q !== p && domina(q, p))).sort((p, q) => q.adapt - p.adapt || q.mitig - p.mitig);
  if (rM <= 1e-9) avisos.push('sombra y energía no compiten en este corte (el presupuesto no se agota): el frente es un punto');
  return {
    ideal, nadir, holgura_min: hmin, holgura_cota: hcota, holguras: nd[0]?.holguras ?? {}, planes: nd,
    ms_total: Date.now() - t0, resoluciones: registro.length, ms_max: Math.max(0, ...registro.map(r => r.ms)), registro, avisos,
  };
}

/** Navegación por punto de referencia (§8.4 paso 3, Wierzbicki): un MILP, 3 s, arranque desde el plan del frente más cercano. */
export async function navegar(m: Modelo, motor: Motor, fr: Frente, ref: { adapt: number; mitig: number }, extra: { cols?: { i: number; lo: number; hi: number }[]; filasTemp?: FilaTemp[]; arranque?: Float64Array | null; time_limit?: number } = {}): Promise<Solucion> {
  await asegurar(m, motor);
  const rA = Math.max(1e-9, fr.ideal.adapt - fr.nadir.adapt), rM = Math.max(1e-9, fr.ideal.mitig - fr.nadir.mitig);
  const t = m.col.get('tlog')!;
  const filasN: FilaTemp[] = [];
  // t + A/rA ≥ refA/rA ; t + M/rM ≥ refM/rM. Las filas se agregan una vez por frente (las escalas son del frente) y luego solo cambian cotas.
  if (!fr.wz || fr.wz.rA !== rA || fr.wz.rM !== rM || fr.wz.clave !== m.clave || fr.wz.carga !== motor.carga()) {
    const mk = (v: Float64Array, r: number): FilaTemp => { const idx: number[] = [], val: number[] = []; v.forEach((c, i) => { if (c) { idx.push(i); val.push(c / r); } }); idx.push(t); val.push(1); return { lo: -Infinity, hi: Infinity, idx, val }; };
    filasN.push(mk(m.vA, rA), mk(m.vM, rM));
  }
  const costo = new Float64Array(m.vA.length); costo[t] = 1;
  for (let i = 0; i < costo.length; i++) if (i !== t) costo[i] = -1e-3 * (m.vA[i] / rA + m.vM[i] / rM);
  const cerca = extra.arranque ?? fr.planes.slice().sort((a, b) => Math.hypot((a.adapt - ref.adapt) / rA, (a.mitig - ref.mitig) / rM) - Math.hypot((b.adapt - ref.adapt) / rA, (b.mitig - ref.mitig) / rM))[0]?.x ?? null;
  const filasBounds = (fa: number, fm: number) => [...filaLex(m, fr.holgura_min), { i: fa, lo: ref.adapt / rA, hi: Infinity }, { i: fm, lo: ref.mitig / rM, hi: Infinity }];
  if (filasN.length) {
    // primero se agregan libres; después se fijan sus cotas en la misma resolución vía filasNuevas con lo definitivo
    filasN[0].lo = ref.adapt / rA; filasN[1].lo = ref.mitig / rM;
    const r = await motor.correr({ sentido: 'min', costo, filas: filaLex(m, fr.holgura_min), filasNuevas: filasN, cols: extra.cols, filasTemp: extra.filasTemp, arranque: cerca, ...lim(m, 'navegar'), ...(extra.time_limit !== undefined ? { time_limit: extra.time_limit, nodos: undefined } : {}) });
    const [fa, fm] = r.filasNuevas!;
    fr.wz = { fa, fm, rA, rM, clave: m.clave, carga: motor.carga() };
    // Las filas nuevas quedan con estas cotas en el modelo base del motor: se relajan en la próxima con 'filas'.
    return leer(m, r);
  }
  const r = await motor.correr({ sentido: 'min', costo, filas: filasBounds(fr.wz!.fa, fr.wz!.fm), cols: extra.cols, filasTemp: extra.filasTemp, arranque: cerca, ...lim(m, 'navegar'), ...(extra.time_limit !== undefined ? { time_limit: extra.time_limit, nodos: undefined } : {}) });
  return leer(m, r);
}

/** Resolución final del plan elegido con z_f binaria (§A1), en segundo plano, partiendo del plan elegido (10 s, gap 1 %). */
export async function resolverFinal(m: Modelo, motor: Motor, fr: Frente, elegido: Solucion, ref?: { adapt: number; mitig: number }): Promise<Solucion> {
  if (!m.zIdx.length || !elegido.x) return elegido;
  await asegurar(m, motor);
  // z binaria desde el plan elegido: z_f = 1 solo donde ya cumple (arranque factible)
  const x0 = Float64Array.from(elegido.x);
  m.fachadas.forEach((f, j) => { let d = 0; for (const [n, a] of f.terms) d += a * (x0[m.col.get(n)!] > 0.5 ? 1 : 0); x0[m.zIdx[j]] = d >= (1 - f.T) - 1e-9 ? 1 : 0; });
  const p = ref ?? { adapt: elegido.adapt, mitig: elegido.mitig };
  await navegar(m, motor, fr, p, { arranque: x0, time_limit: 0.01 });   // asegura las filas de Wierzbicki en el modelo
  const rA = Math.max(1e-9, fr.ideal.adapt - fr.nadir.adapt), rM = Math.max(1e-9, fr.ideal.mitig - fr.nadir.mitig);
  const t = m.col.get('tlog')!;
  const costo = new Float64Array(m.vA.length); costo[t] = 1;
  for (let i = 0; i < costo.length; i++) if (i !== t) costo[i] = -1e-3 * (m.vA[i] / rA + m.vM[i] / rM);
  const r = await motor.correr({ sentido: 'min', costo, enteras: m.zIdx, filas: [...filaLex(m, fr.holgura_min), { i: fr.wz!.fa, lo: p.adapt / rA, hi: Infinity }, { i: fr.wz!.fm, lo: p.mitig / rM, hi: Infinity }], arranque: x0, ...lim(m, 'final') });
  const sf = leer(m, r);
  const k = (x: Solucion) => x.elegidas.map(e => `${e.candidato_id}@${e.tramo}`).join(',');
  const mejor = sf.x && (sf.indicadores.total.residentes_ruido ?? 0) >= (elegido.indicadores.total.residentes_ruido ?? 0) && sf.adapt + sf.mitig >= elegido.adapt + elegido.mitig - 1e-9;
  return mejor && k(sf) !== k(elegido) ? sf : elegido;   // solo se cambia el plan si es otro y no peor
}

/** Un solo objetivo (criterio 6): maximizar ADAPT con las metas lexicográficas. */
export async function maxAdapt(m: Modelo, motor: Motor): Promise<Solucion> {
  const h = await holgurasMin(m, motor);
  const esc = Math.max(1e-9, m.vA.reduce((a, b) => a + b, 0));
  return leer(m, await motor.correr({ sentido: 'max', costo: conDesempate(m, m.vA, esc), filas: filaLex(m, h.hmin), arranque: h.r?.x ?? null, ...lim(m, 'pagos') }));
}

// ── Contrafactual (§7.2, §8.7): forzar o quitar candidatos y re-resolver el mismo punto de referencia ─────────
export interface Contrafactual { delta_adapt: number; delta_mitig: number; delta_costo_mclp: number; run_id: string; base: { adapt: number; mitig: number; costo: number }; forzado: { adapt: number; mitig: number; costo: number }; estado: string }
function forzar(m: Modelo, f: { incluir?: string[]; excluir?: string[] }): { cols: { i: number; lo: number; hi: number }[]; filasTemp: FilaTemp[] } | null {
  const cols: { i: number; lo: number; hi: number }[] = []; const filasTemp: FilaTemp[] = [];
  const porCand = (id: string) => { const k = m.candIdx.get(id); return k === undefined ? [] : m.vars.filter(x => x.k === k).map(x => m.col.get(x.n)!); };
  for (const id of f.incluir ?? []) { const vs = porCand(id); if (!vs.length) return null; if (vs.length === 1) cols.push({ i: vs[0], lo: 1, hi: 1 }); else filasTemp.push({ lo: 1, hi: 1, idx: vs, val: vs.map(() => 1) }); }
  for (const id of f.excluir ?? []) for (const i of porCand(id)) cols.push({ i, lo: 0, hi: 0 });
  return { cols, filasTemp };
}
/** delta = forzado − base; las dos con la misma función de logro, el mismo punto y arranque desde el plan elegido. */
export function crearContrafactual(m: Modelo, motor: Motor, fr: Frente, elegido: Solucion, run_id: string) {
  const ref = { adapt: elegido.adapt, mitig: elegido.mitig };
  let base: Promise<Solucion> | null = null;
  return async (f: { incluir?: string[]; excluir?: string[] }): Promise<Contrafactual | null> => {
    const fz = forzar(m, f); if (!fz) return null;
    base ??= navegar(m, motor, fr, ref, { arranque: elegido.x ?? null }).then(b => (b.adapt + b.mitig >= elegido.adapt + elegido.mitig ? b : elegido));
    const b = await base;
    const s = await navegar(m, motor, fr, ref, { ...fz, arranque: null });
    if (!s.x) return null;
    return { delta_adapt: s.adapt - b.adapt, delta_mitig: s.mitig - b.mitig, delta_costo_mclp: s.costo - b.costo, run_id, base: { adapt: b.adapt, mitig: b.mitig, costo: b.costo }, forzado: { adapt: s.adapt, mitig: s.mitig, costo: s.costo }, estado: s.estado };
  };
}

// ── 5.000 UTM como contrafactual (doc 15 §A2) ───────────────────────────────────────────────────
export interface ResultadoRS { proyectos: string[]; adapt: number; mitig: number; delta_adapt: number; delta_mitig: number; demora_meses: number; estado: string }
/**
 * Para los proyectos que podrían cruzar 5.000 UTM: re-resolver con el tope levantado (demora RS y estudio). Si son ≤ 3 se enumeran
 * las 2^n combinaciones (exacto respecto de la disyunción del doc 14); si son más, uno a la vez (aviso). Va en segundo plano.
 */
export async function contrafactualRS(e: EntradaMilp, motor: Motor, fr: Frente, elegido: Solucion): Promise<{ resultados: ResultadoRS[]; mejor: ResultadoRS | null; aviso?: string }> {
  const m0 = construir(e);
  const keys = m0.proyectos.filter(p => p.capex_potencial > m0.p.umbral_rs_utm * m0.p.utm_clp / 1e6).map(p => `${p.cut}|${p.familia}`);
  if (!keys.length) return { resultados: [], mejor: null };
  const combos: string[][] = keys.length <= 3 ? Array.from({ length: (1 << keys.length) - 1 }, (_, b) => keys.filter((_, i) => ((b + 1) >> i) & 1)) : keys.map(k => [k]);
  const ref = { adapt: elegido.adapt, mitig: elegido.mitig };
  const out: ResultadoRS[] = [];
  for (const c of combos) {
    const m = construir({ ...e, params: { ...(e.params ?? {}), rs_libres: c } });
    const s = await navegar(m, motor, { ...fr, wz: undefined }, ref);
    out.push({ proyectos: c, adapt: s.adapt, mitig: s.mitig, delta_adapt: s.adapt - elegido.adapt, delta_mitig: s.mitig - elegido.mitig, demora_meses: m.p.demora_RS_meses, estado: s.estado });
  }
  await asegurar(m0, motor);   // deja cargado el modelo principal
  const mejor = out.filter(r => r.delta_adapt > 0 || r.delta_mitig > 0).sort((a, b) => (b.delta_adapt / Math.max(1e-9, fr.ideal.adapt) + b.delta_mitig / Math.max(1e-9, fr.ideal.mitig)) - (a.delta_adapt / Math.max(1e-9, fr.ideal.adapt) + a.delta_mitig / Math.max(1e-9, fr.ideal.mitig)))[0] ?? null;
  return { resultados: out, mejor, ...(keys.length > 3 ? { aviso: `${keys.length} proyectos pueden cruzar ${m0.p.umbral_rs_utm.toLocaleString('es-CL')} UTM: se evalúan de a uno (no exacto)` } : {}) };
}

/** Curva valor-presupuesto (§8.3, §A7): etapa 1 a 3 s y arranque desde el factor anterior. */
export const FACTORES_CURVA = [0.5, 0.75, 1, 1.25, 1.5, 2];
export async function curvaPresupuesto(e: EntradaMilp, motor: Motor, cut: string, fr: Frente, ref: { adapt: number; mitig: number }): Promise<{ factor: number; B_mclp: number; adapt: number; mitig: number; costo: number; gap: number | null }[]> {
  const out = [];
  const ped = e.pedazos.find(p => p.cut === cut);
  let prev: Float64Array | null = null;
  for (const f of FACTORES_CURVA) {
    const B_factor = { ...(e.params?.B_factor ?? {}), [cut]: f };
    const m = construir({ ...e, params: { ...(e.params ?? {}), B_factor, lim: { ...PARAMS_DEF.lim, ...(e.params?.lim ?? {}), holguras: 3 } } });
    const h = await holgurasMin(m, motor);
    const s = await navegar(m, motor, { ...fr, holgura_min: h.hmin, wz: undefined }, ref, { arranque: prev && prev.length === m.csr.numCols ? prev : null });
    prev = s.x ?? prev;
    out.push({ factor: f, B_mclp: (ped?.B_ref ?? 0) * f * e.horizontes.H_ejec / (ped?.entradas?.anios_ventana || 4), adapt: s.adapt, mitig: s.mitig, costo: s.costo, gap: s.gap });
  }
  return out;
}

// ── Fondos externos (§8.5), respaldo determinista ───────────────────────────────────────────────
export interface FondoDef { id: string; nombre: string; modelado: boolean; elegibles: string[];
  /** Comunas que pueden postular (doc 17 C §2a); ausente = todas. */ elegibles_cut?: string[]; no_elegible_motivo?: string; demora_meses: { c: number }; p_adjudicacion: { v: number; conf: string }; tope: { v?: number | null; hi?: number; unidad: string }; aporte_municipal_min?: { v?: number; por_cut?: Record<string, number> } }
export interface ValorFondo { id: string; nombre: string; p: number; monto_mclp: number; demora_meses: number; si_gana: { adapt: number; mitig: number; costo: number; acciones_fondo: number }; delta_adapt: number; delta_mitig: number; esperado_adapt: number; esperado_mitig: number; nota: string }
export function montoFondoMclp(f: FondoDef, utm_clp: number, uf_clp = 39500): number {
  const u = f.tope.unidad ?? '';
  const v = f.tope.v ?? f.tope.hi ?? 0;
  return (/UF/.test(u) ? v * uf_clp : v * utm_clp) / 1e6;
}
/** Valor de postular a cada fondo modelado (máx. 4): el mismo punto con el fondo ganado; valor esperado = p × Δ (p es S). */
export async function valorFondos(e: EntradaMilp, motor: Motor, fr: Frente, ref: { adapt: number; mitig: number }, fondos: FondoDef[], uf_clp = 39500, elegido?: Solucion): Promise<{ base: Solucion; fondos: ValorFondo[]; no_disponibles: { id: string; nombre: string; motivo: string }[] }> {
  const p0: ParamsMilp = { ...PARAMS_DEF, ...(e.params ?? {}) } as ParamsMilp;
  const m0 = construir({ ...e, params: { ...(e.params ?? {}), fondo: null } });
  const nb = await navegar(m0, motor, { ...fr, wz: undefined }, ref, { arranque: elegido?.x ?? null });
  const base = elegido && elegido.adapt + elegido.mitig >= nb.adapt + nb.mitig ? elegido : nb;
  const out: ValorFondo[] = [];
  const no_disponibles: { id: string; nombre: string; motivo: string }[] = [];
  const cutsCorte = e.pedazos.map(p => p.cut);
  // Un fondo que ninguna comuna del corte puede postular no se gira (FRIL 2026 en el Gran Santiago); su motivo queda a la vista.
  const disponibles = fondos.filter(x => x.modelado).filter(f => {
    if (!f.elegibles_cut || cutsCorte.some(c => f.elegibles_cut!.includes(c))) return true;
    no_disponibles.push({ id: f.id, nombre: f.nombre, motivo: f.no_elegible_motivo ?? `ninguna comuna del corte (${cutsCorte.join(', ')}) puede postular` });
    return false;
  });
  for (const f of disponibles.slice(0, 4)) {
    const cuts = cutsCorte.filter(c => !f.elegibles_cut || f.elegibles_cut.includes(c));
    const aporte = Object.fromEntries(cuts.map(c => [c, f.aporte_municipal_min?.por_cut?.[c] ?? f.aporte_municipal_min?.v ?? 0]));
    const monto = montoFondoMclp(f, p0.utm_clp, uf_clp);
    const m = construir({ ...e, params: { ...(e.params ?? {}), fondo: { id: f.id, monto_mclp: monto, elegibles: f.elegibles, demora_meses: f.demora_meses.c, aporte, ...(f.elegibles_cut ? { cuts } : {}) } } });
    const s = await navegar(m, motor, { ...fr, wz: undefined }, ref);
    const p = f.p_adjudicacion.v;
    const nf = s.elegidas.filter(x => x.fondo).length;
    const dA = nf ? Math.max(0, s.adapt - base.adapt) : 0, dM = nf ? Math.max(0, s.mitig - base.mitig) : 0;
    out.push({ id: f.id, nombre: f.nombre, p, monto_mclp: monto, demora_meses: f.demora_meses.c,
      si_gana: { adapt: s.adapt, mitig: s.mitig, costo: s.costo, acciones_fondo: nf },
      delta_adapt: dA, delta_mitig: dM, esperado_adapt: p * dA, esperado_mitig: p * dM,
      nota: `prob. de adjudicación ${p} (${f.p_adjudicacion.conf}${f.p_adjudicacion.conf === 'S' ? ': sin datos' : ''}); monto = tope del fondo; contraparte = aporte mínimo de la comuna${f.elegibles_cut && cuts.length < cutsCorte.length ? `; solo postulan ${cuts.join(', ')}` : ''}` });
  }
  await asegurar(m0, motor);
  return { base, fondos: out, no_disponibles };
}
