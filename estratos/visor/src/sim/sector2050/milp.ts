// El sector 2050 · etapa ④ optimizador (doc 14 §8.1-8.4, §8.7). Dueño: P1.
// Construye el MILP en formato LP (CPLEX) y lo resuelve con highs-js en un Worker (milp.worker.ts).
// Puro salvo el Resolver inyectado: la misma entrada da el mismo LP, byte a byte (criterio 7).
//
// Modelo (unidades): costos en millones de CLP; ADAPT en horas·m ponderadas al año (EAE); MITIG en millones CLP/año (EAE).
//   v ∈ {0,1}        una variable por (candidato k, tramo b, variante rs): x_{k,b} = x⁰ + x¹ (§8.2, 5.000 UTM)
//   s_g ∈ [0,1]      sombra del grupo de cobertura comprimido g (§5.2; bloques de años si la matriz los trae)
//   z_f ∈ {0,1}      la fachada f pasa a cumplir Ld 65 / Ln 55 (§5.3, energía normalizada por fachada)
//   e_p ∈ {0,1}      el proyecto p = (comuna, familia) cruza 5.000 UTM
//   h_m ≥ 0          holgura de meta elástica, resuelta antes del frente (lexicográfico, §8.2)
import type {
  Actor, Candidato, Horizontes, Indicador, MatrizImpacto, Medida, Moneda, Opcion, Pedazo, Rango, Receptor, Tramo, Veredicto,
} from './tipos';
import { tramos as tramosDe } from './tipos';

// ── Entradas ─────────────────────────────────────────────────────────────────────────────────────
export interface ParamsMilp {
  /** Capacidad anual adicional de mantención = f_margen × Mant_ref (§8.2, S). */
  f_margen: number;
  /** CLP por UTM citada (5.000 UTM ≈ $348,8 millones en 2026 → 69.760; verificar mes). */
  utm_clp: number; utm_fuente: string;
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
  n_frente: number;
  /** Peso del desempate de costo (fracción del rango del objetivo). */
  peso_costo: number;
}
export const PARAMS_DEF: ParamsMilp = {
  f_margen: 0.05, utm_clp: 69760, utm_fuente: 'UTM 2026 (≈ $348,8 M por 5.000 UTM; verificar mes)',
  demora_RS_meses: 9, estudio_frac: 0.02,
  tau: { arbol_vereda: 0.2, arbol_porte_bajo: 0.2, toldo: 0, parking_a_plaza: 0.2 },
  vida_util_def: 20, Lstar_d: 65, Lstar_n: 55,
  metas: { ruido_residentes: null, area_verde_m2: null, luz_pct: null, cubierta_fresca_m2: null },
  phi: null, B_factor: {}, presupuesto_bolsa_mclp: null,
  gap: 0.01, time_limit_s: 10, n_frente: 12, peso_costo: 1e-4,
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

// ── Solver inyectable ────────────────────────────────────────────────────────────────────────────
export interface SolLP { Status: string; ObjectiveValue: number; valores: Record<string, number>; ms: number; gap?: number }
export type Resolver = (lp: string, opciones: Record<string, unknown>) => Promise<SolLP>;

// ── Modelo interno ───────────────────────────────────────────────────────────────────────────────
interface VarX {
  n: string; k: number; b: number; rs: boolean;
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
  proyectos: { n: string; cut: string; familia: string; M: number; vars: string[] }[];
  filas: string[];               // restricciones duras + metas (sin objetivo)
  holguras: { n: string; meta: string; norm: number; objetivo: number }[];
  bin: string[]; cont: { n: string; ub: number; libre?: boolean }[];
  fuera_de_ventana: { candidato_id: string; motivo: string }[];
  avisos: string[];
  /** Índices: candidato → posición; precalculados para indicadores. */
  candIdx: Map<string, number>;
  efectoPorCand: Map<string, Partial<Record<Indicador, Rango>>>;
}

/** Número para el LP sin notación exponencial (el lector LP de HiGHS la confunde con nombres que empiezan con 'e'). */
const fmt = (x: number) => {
  const r = +x.toPrecision(10);
  if (r === 0 || Object.is(r, -0)) return '0';
  const s = String(r);
  if (!/e/i.test(s)) return s;
  return Math.abs(r) < 1 ? r.toFixed(20).replace(/0+$/, '').replace(/\.$/, '') : r.toFixed(0);
};
function expr(terms0: [string, number][]): string {
  // El lector LP de HiGHS NO suma una variable repetida en una fila (se queda con la última): se agregan aquí, en orden de aparición.
  const acc = new Map<string, number>();
  for (const [n, c] of terms0) acc.set(n, (acc.get(n) ?? 0) + c);
  const terms = [...acc];
  const out: string[] = []; let line = '';
  for (const [n, c] of terms) {
    if (c === 0 || !Number.isFinite(c)) continue;
    const t = (c < 0 ? ' - ' : ' + ') + fmt(Math.abs(c)) + ' ' + n;
    if (line.length > 200) { out.push(line); line = ''; }
    line += t;
  }
  out.push(line);
  const s = out.join('\n  ').trim();
  return s.startsWith('+ ') ? s.slice(2) : s;
}
/** Igual que expr, pero siempre con signo inicial (para anteponer otra variable). */
function exprS(terms: [string, number][]): string { const e = expr(terms); return e.startsWith('-') ? e : '+ ' + e; }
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
  const U = 5000 * p.utm_clp / 1e6;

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
    const probLlaves = v.estado === 'condicionada' ? v.llaves.reduce((a, l) => a * (l.prob?.v ?? 1), 1) : 1;
    const prob = probLlaves * (esIncentivo(c) ? (c.p_adopcion?.v ?? 1) : 1);
    const n = vidaUtil(e, p, c);
    const g = e.matriz.perfil_anual[c.id];
    const capexM = c.capex.c / 1e6;
    const costoBase = esIncentivo(c) ? (c.p_adopcion?.v ?? 1) * (c.costo_incentivo?.c ?? 0.3 * c.capex.c) / 1e6 : capexM;
    const opexM = esIncentivo(c) ? 0 : c.opex_anual.c / 1e6;
    const ef = efectoPorCand.get(c.id) ?? {};
    const mitigPleno = ((ef.energia?.c ?? 0) * e.moneda.clp_kwh + (ef.co2_no_elec?.c ?? 0) * e.moneda.clp_tco2_no_elec) / 1e6;
    const lleva = publico && !esIncentivo(c) && proyDe(c).some(pk => conRS.has(pk));
    const variantes: boolean[] = lleva ? [false, true] : [false];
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
    if (!lista.length) fuera.push({ candidato_id: c.id, motivo: 'sin tramo factible dentro de la ventana' });
    varsDeCand.set(k, lista);
  }

  const filas: string[] = [];
  const bin: string[] = vars.map(v => v.n);
  const cont: Modelo['cont'] = [];
  const holguras: Modelo['holguras'] = [];
  const add = (nombre: string, terms: [string, number][], sentido: '<=' | '>=' | '=', rhs: number) => {
    if (!hayTerm(terms)) { if ((sentido === '<=' && rhs < 0) || (sentido === '>=' && rhs > 0) || (sentido === '=' && rhs !== 0)) avisos.push(`restricción ${nombre} vacía e infactible`); return; }
    filas.push(` ${nombre}: ${expr(terms)} ${sentido} ${fmt(rhs)}`);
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
      for (const x of vars) if (x.b === t.b) { const fr = cands[x.k].paga.find(pg => pg.cut === pd.cut)?.frac ?? 0; if (fr) terms.push([x.n, fr * x.costo]); }
      add(`pr_${pd.cut}_${t.b}`, terms, '<=', presupuestoTramo(pd, t, p.B_factor[pd.cut] ?? 1));
    }
  } else {
    const total = p.presupuesto_bolsa_mclp ?? e.pedazos.reduce((a, pd) => a + pd.B_ref, 0);
    for (const t of T) add(`pr_bolsa_${t.b}`, vars.filter(x => x.b === t.b).map(x => [x.n, x.costo]), '<=', total * t.anios / e.horizontes.H_ejec);
  }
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
      filas.push(` c${n}: ${n} ${exprS(terms.map(([a, c]) => [a, -c]))} <= 0`);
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
    filas.push(` c${n}: ${n} ${exprS(terms.map(([a, c]) => [a, -c]))} <= 0`);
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
    bin.push(n);
    add(`r${n}`, [...terms, [n, -(1 - T_f)]], '>=', 0);
  }

  // 5.000 UTM por proyecto (comuna, familia) sobre TODA la ventana (§8.2).
  const proyectos: Modelo['proyectos'] = [];
  i = 0;
  for (const key of [...conRS].sort()) {
    const [cut, fam] = key.split('|');
    const terms: [string, number][] = []; const vs: string[] = [];
    for (const x of vars) { const c = cands[x.k]; if (familiaDe(e, c) !== fam || esIncentivo(c)) continue; const fr = c.paga.find(pg => pg.cut === cut)?.frac ?? 0; if (fr) { terms.push([x.n, fr * x.capex]); vs.push(x.n); } }
    if (!terms.length) continue;
    const M = Math.max(0, (capexProy.get(key) ?? 0) - U);
    const n = `up${i++}`;
    proyectos.push({ n, cut, familia: fam, M, vars: vs });
    bin.push(n);
    add(`u${n}`, [...terms, [n, -M]], '<=', U);
    for (const vn of vs) { const x = vars.find(y => y.n === vn)!; filas.push(x.rs ? ` u${n}_${vn}: ${vn} - ${n} <= 0` : ` u${n}_${vn}: ${vn} + ${n} <= 1`); }
  }

  // Metas elásticas (§8.3).
  const meta = (nombre: string, terms: [string, number][], objetivo: number | null) => {
    if (objetivo === null || !(objetivo > 0)) return;
    const h = `h_${nombre}`;
    cont.push({ n: h, ub: Infinity });
    holguras.push({ n: h, meta: nombre, norm: objetivo, objetivo });
    filas.push(` m_${nombre}: ${expr([...terms, [h, 1]])} >= ${fmt(objetivo)}`);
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

  return { e, p, tramos: T, vars, grupos, fachadas, proyectos, filas, holguras, bin, cont, fuera_de_ventana: fuera, avisos, candIdx, efectoPorCand };
}

/** Términos de los ejes. */
export const terminosAdapt = (m: Modelo): [string, number][] => m.grupos.map(g => [g.n, g.peso]);
export const terminosMitig = (m: Modelo): [string, number][] => m.vars.map(x => [x.n, x.mitig]);
export const terminosCosto = (m: Modelo): [string, number][] => m.vars.map(x => [x.n, x.costo]);
const terminosHolg = (m: Modelo): [string, number][] => m.holguras.map(h => [h.n, 1 / h.norm]);

/** Escribe el LP completo con un objetivo y filas extra. Determinista. */
export function aLP(m: Modelo, sentido: 'Maximize' | 'Minimize', obj: [string, number][], extra: string[] = []): string {
  let o = hayTerm(obj) ? expr(obj) : (m.bin[0] ? `0 ${m.bin[0]}` : '0 dummy');
  if (!hayTerm(obj) && !m.bin[0]) extra = [...extra, ' dum: dummy >= 0'];
  const s: string[] = [sentido, ` obj: ${o}`, 'Subject To', ...m.filas, ...extra, 'Bounds'];
  for (const c of m.cont) s.push(c.libre ? ` ${c.n} free` : c.ub === Infinity ? ` ${c.n} >= 0` : ` 0 <= ${c.n} <= ${fmt(c.ub)}`);
  if (m.bin.length) { s.push('Binaries'); for (let i = 0; i < m.bin.length; i += 20) s.push(' ' + m.bin.slice(i, i + 20).join(' ')); }
  s.push('End');
  return s.join('\n');
}

// ── Resolución ───────────────────────────────────────────────────────────────────────────────────
export interface Elegida { candidato_id: string; tramo: number; rs: boolean }
export interface Solucion {
  estado: string; ms: number;
  elegidas: Elegida[];
  adapt: number; mitig: number; costo: number;
  holguras: Record<string, number>;
  /** Indicadores por comuna y total (§16 criterio 5: suma de pedazos = total). */
  indicadores: Record<string, Partial<Record<Indicador | 'adapt' | 'mitig' | 'residentes_ruido' | 'capex_mclp', number>>>;
  utm: { cut: string; familia: string; cruza: boolean }[];
  /** Restricción activa (holgura ≈ 0) por comuna, para "qué te impide llegar". */
  activas: string[];
}
const evalT = (t: [string, number][], v: Record<string, number>) => t.reduce((a, [n, c]) => a + c * (v[n] ?? 0), 0);

export function leer(m: Modelo, sol: SolLP): Solucion {
  const v = sol.valores;
  const cands = [...m.e.candidatos].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  const elegidas: Elegida[] = m.vars.filter(x => (v[x.n] ?? 0) > 0.5).map(x => ({ candidato_id: cands[x.k].id, tramo: x.b, rs: x.rs }));
  const ind: Solucion['indicadores'] = { total: {} };
  const sum = (cut: string, k: string, val: number) => { const o = (ind[cut] ??= {}) as Record<string, number>; o[k] = (o[k] ?? 0) + val; const t = ind.total as Record<string, number>; t[k] = (t[k] ?? 0) + val; };
  for (const g of m.grupos) sum(g.cut, 'adapt', g.peso * Math.min(1, Math.max(0, v[g.n] ?? 0)));
  for (const f of m.fachadas) sum(f.cut, 'residentes_ruido', (v[f.n] ?? 0) > 0.5 ? f.res : 0);
  for (const x of m.vars) if ((v[x.n] ?? 0) > 0.5) {
    const c = cands[x.k]; const ef = m.efectoPorCand.get(c.id) ?? {};
    for (const pg of c.paga) {
      sum(pg.cut, 'mitig', x.mitig * pg.frac); sum(pg.cut, 'capex_mclp', x.costo * pg.frac);
      for (const k of ['energia', 'co2_no_elec', 'area_verde', 'luz_fhs', 'cable'] as Indicador[]) if (ef[k]) sum(pg.cut, k, ef[k]!.c * x.prob * pg.frac);
    }
  }
  const activas: string[] = [];
  for (const pd of m.e.pedazos) for (const t of m.tramos) {
    const usado = m.vars.filter(x => x.b === t.b && (v[x.n] ?? 0) > 0.5).reduce((a, x) => a + x.costo * (cands[x.k].paga.find(pg => pg.cut === pd.cut)?.frac ?? 0), 0);
    if (m.e.actor.tipo === 'municipio' && usado > 0.97 * presupuestoTramo(pd, t, m.p.B_factor[pd.cut] ?? 1)) activas.push(`presupuesto de ${pd.nombre} en el tramo ${t.b + 1}`);
  }
  return {
    estado: sol.Status, ms: sol.ms, elegidas,
    adapt: evalT(terminosAdapt(m), v), mitig: evalT(terminosMitig(m), v), costo: evalT(terminosCosto(m), v),
    holguras: Object.fromEntries(m.holguras.map(h => [h.meta, v[h.n] ?? 0])),
    indicadores: ind,
    utm: m.proyectos.map(p => ({ cut: p.cut, familia: p.familia, cruza: (v[p.n] ?? 0) > 0.5 })),
    activas,
  };
}

const OPC = (p: ParamsMilp) => ({ mip_rel_gap: p.gap, time_limit: p.time_limit_s, output_flag: false, random_seed: 0, threads: 1 });
/** Hay solución utilizable: óptima o factible al tope de tiempo (objetivo finito). */
const buenoS = (s: SolLP) => (s.Status === 'Optimal' || s.Status === 'Time limit reached' || s.Status === 'Target for objective reached' || s.Status.startsWith('Interrupt')) && Number.isFinite(s.ObjectiveValue);

export interface Frente {
  ideal: { adapt: number; mitig: number }; nadir: { adapt: number; mitig: number };
  holgura_min: number; holguras: Record<string, number>;
  planes: Solucion[];
  ms_total: number; resoluciones: number; ms_max: number;
}

/** Fila que fija las holguras en su mínimo lexicográfico (+1 %). */
function filaHolg(m: Modelo, hmin: number): string[] {
  const t = terminosHolg(m);
  return hayTerm(t) ? [` lexh: ${expr(t)} <= ${fmt(hmin * 1.01 + 1e-6)}`] : [];
}

/** Paso 1 (§8.2): minimizar la suma normalizada de holguras. */
export async function holgurasMin(m: Modelo, res: Resolver): Promise<{ hmin: number; sol: Solucion | null }> {
  const t = terminosHolg(m);
  if (!hayTerm(t)) return { hmin: 0, sol: null };
  const s = await res(aLP(m, 'Minimize', t), OPC(m.p));
  if (!buenoS(s)) return { hmin: 0, sol: null };
  return { hmin: Math.max(0, s.ObjectiveValue), sol: leer(m, s) };
}

/** Maximiza un eje con desempate por costo mínimo. */
async function maxEje(m: Modelo, res: Resolver, eje: [string, number][], escala: number, extra: string[]): Promise<{ s: SolLP; sol: Solucion }> {
  const btot = Math.max(1, m.vars.reduce((a, x) => a + x.costo, 0));
  const obj: [string, number][] = [...eje.map(([n, c]) => [n, c / Math.max(escala, 1e-9)] as [string, number]), ...terminosCosto(m).map(([n, c]) => [n, -m.p.peso_costo * c / btot] as [string, number])];
  const s = await res(aLP(m, 'Maximize', obj, extra), OPC(m.p));
  return { s, sol: leer(m, s) };
}

/** Tabla de pagos lexicográfica + AUGMECON2 (§8.4 pasos 1-2). */
export async function frente(m: Modelo, res: Resolver, onPlan?: (s: Solucion, i: number) => void): Promise<Frente> {
  const t0 = Date.now(); let n = 0, msMax = 0;
  const R = async (lp: string, o: Record<string, unknown>) => { const s = await res(lp, o); n++; msMax = Math.max(msMax, s.ms); return s; };
  const { hmin } = await holgurasMin(m, R);
  const base = filaHolg(m, hmin);
  const A = terminosAdapt(m), Mi = terminosMitig(m);
  const escA = Math.max(1e-9, A.reduce((a, [, c]) => a + c, 0)), escM = Math.max(1e-9, Mi.reduce((a, [, c]) => a + Math.max(0, c), 0));
  // ADAPT primero, luego MITIG con ADAPT ≥ A*(1−gap).
  const a1 = await maxEje(m, R, A, escA, base);
  const Astar = a1.sol.adapt;
  const a2 = buenoS(a1.s) ? await maxEje(m, R, Mi, escM, [...base, ` lexa: ${expr(A)} >= ${fmt(Astar * (1 - 2 * m.p.gap))}`]) : a1;
  const m1 = await maxEje(m, R, Mi, escM, base);
  const Mstar = m1.sol.mitig;
  const m2 = hayTerm(A) && hayTerm(Mi) && Mstar > 0 ? await maxEje(m, R, A, escA, [...base, ` lexm: ${expr(Mi)} >= ${fmt(Mstar * (1 - 2 * m.p.gap))}`]) : m1;
  const okA2 = buenoS(a2.s), okM2 = buenoS(m2.s);
  const ideal = { adapt: Astar, mitig: Mstar };
  const nadir = { adapt: okM2 ? Math.min(m2.sol.adapt, Astar) : 0, mitig: okA2 ? Math.min(a2.sol.mitig, Mstar) : 0 };
  const planes: Solucion[] = [];
  const pushU = (s: Solucion) => { const key = s.elegidas.map(e => `${e.candidato_id}@${e.tramo}${e.rs ? 'r' : ''}`).join(','); if (!planes.some(p => p.elegidas.map(e => `${e.candidato_id}@${e.tramo}${e.rs ? 'r' : ''}`).join(',') === key)) { planes.push(s); onPlan?.(s, planes.length - 1); } };
  if (buenoS(a2.s)) pushU(a2.sol);
  // AUGMECON2: max ADAPT + eps·sl/rango s.t. MITIG − sl = ε_i, con salto (bypass) por la holgura.
  const rango = ideal.mitig - nadir.mitig;
  const G = Math.max(2, m.p.n_frente);
  if (rango > 1e-9 && hayTerm(A) && hayTerm(Mi)) {
    const paso = rango / (G - 1);
    for (let i = 1; i < G - 1; i++) {
      const eps = nadir.mitig + i * paso;
      const ext = [...base, ` aug: ${expr(Mi)} - slm = ${fmt(eps)}`];
      const mm: Modelo = { ...m, cont: [...m.cont, { n: 'slm', ub: Infinity }] };
      const obj: [string, number][] = [...A.map(([n0, c]) => [n0, c / escA] as [string, number]), ['slm', 1e-3 / rango]];
      const s = await R(aLP(mm, 'Maximize', obj, ext), OPC(m.p));
      if (!buenoS(s)) break;
      pushU(leer(mm, s));
      const sl = s.valores.slm ?? 0;
      i += Math.floor(sl / paso);            // bypass de AUGMECON2
    }
  }
  if (buenoS(m2.s)) pushU(m2.sol);
  if (buenoS(a1.s)) pushU(a1.sol);
  planes.sort((p, q) => q.adapt - p.adapt || p.mitig - q.mitig);
  // Con el límite de 10 s una resolución puede devolver una incumbente subóptima: el ideal es el mejor valor visto en cualquier plan.
  for (const p of planes) { ideal.adapt = Math.max(ideal.adapt, p.adapt); ideal.mitig = Math.max(ideal.mitig, p.mitig); }
  const hol = planes[0]?.holguras ?? {};
  return { ideal, nadir, holgura_min: hmin, holguras: hol, planes, ms_total: Date.now() - t0, resoluciones: n, ms_max: msMax };
}

/** Navegación por punto de referencia (§8.4 paso 3): función de logro de Wierzbicki, un solo MILP. */
export async function navegar(m: Modelo, res: Resolver, fr: Pick<Frente, 'ideal' | 'nadir' | 'holgura_min'>, ref: { adapt: number; mitig: number }, lambda = { adapt: 1, mitig: 1 }, rho = 1e-3): Promise<Solucion> {
  const rA = Math.max(1e-9, fr.ideal.adapt - fr.nadir.adapt), rM = Math.max(1e-9, fr.ideal.mitig - fr.nadir.mitig);
  const A = terminosAdapt(m), Mi = terminosMitig(m);
  // min t + ρ Σ(−f_g/r_g)  s.t. t ≥ λ_g (ref_g − f_g)/r_g  ⇔  t + λ_g f_g/r_g ≥ λ_g ref_g/r_g
  const mm: Modelo = { ...m, cont: [...m.cont, { n: 'tlog', ub: Infinity, libre: true }] };
  const ext = [...filaHolg(m, fr.holgura_min)];
  ext.push(` wa: tlog ${hayTerm(A) ? exprS(A.map(([n, c]) => [n, lambda.adapt * c / rA])) : ''} >= ${fmt(lambda.adapt * ref.adapt / rA)}`);
  ext.push(` wm: tlog ${hayTerm(Mi) ? exprS(Mi.map(([n, c]) => [n, lambda.mitig * c / rM])) : ''} >= ${fmt(lambda.mitig * ref.mitig / rM)}`);
  const obj: [string, number][] = [['tlog', 1], ...A.map(([n, c]) => [n, -rho * c / rA] as [string, number]), ...Mi.map(([n, c]) => [n, -rho * c / rM] as [string, number])];
  const lp = aLP(mm, 'Minimize', obj, ext);
  return leer(mm, await res(lp, OPC(m.p)));
}

/** Curva valor-presupuesto (§8.3): re-resolver con B ∈ {0,5…2} × B_ref en la comuna `cut`, las demás fijas. */
export const FACTORES_CURVA = [0.5, 0.75, 1, 1.25, 1.5, 2];
export async function curvaPresupuesto(e: EntradaMilp, res: Resolver, cut: string, fr: Pick<Frente, 'ideal' | 'nadir' | 'holgura_min'>, ref: { adapt: number; mitig: number }): Promise<{ factor: number; B_mclp: number; adapt: number; mitig: number; costo: number }[]> {
  const out = [];
  const ped = e.pedazos.find(p => p.cut === cut);
  for (const f of FACTORES_CURVA) {
    const B_factor = { ...(e.params?.B_factor ?? {}), [cut]: f };
    const m = construir({ ...e, params: { ...(e.params ?? {}), B_factor } });
    const { hmin } = await holgurasMin(m, res);
    const s = await navegar(m, res, { ...fr, holgura_min: hmin }, ref);
    out.push({ factor: f, B_mclp: (ped?.B_ref ?? 0) * f * e.horizontes.H_ejec / (ped?.entradas?.anios_ventana || 4), adapt: s.adapt, mitig: s.mitig, costo: s.costo });
  }
  return out;
}

/** Un solo objetivo (criterio 6): maximizar ADAPT con las metas lexicográficas. */
export async function maxAdapt(m: Modelo, res: Resolver): Promise<Solucion> {
  const { hmin } = await holgurasMin(m, res);
  const A = terminosAdapt(m);
  return (await maxEje(m, res, A, Math.max(1e-9, A.reduce((a, [, c]) => a + c, 0)), filaHolg(m, hmin))).sol;
}

/** IIS (§8.7): solo si las restricciones duras chocan. Delegado al worker (highs createModel().getIis()). */
export interface ResolverIIS { iis(lp: string): Promise<{ filas: string[] } | null> }
