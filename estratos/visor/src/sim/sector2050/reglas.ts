// El sector 2050 · etapa ③: reglas en tres estados (doc 14 §6). Dueño: P3.
// Las reglas son datos (scripts/sim/sector2050/reglas.yaml → data/sim/sector2050/web/{reglas,llaves}.json); aquí solo se evalúan.
//
// Garantía central (doc 13 §6, criterio 9.4 y doc 14 §16.2): NADA SE PERMITE POR OMISIÓN.
//  · Las condiciones se evalúan en lógica de tres valores (Kleene). Un atributo null, ausente, con confianza S o con dominio
//    'desconocido' vale DESCONOCIDO. Si el resultado de la condición queda desconocido, la regla da `sin_dato`, nunca `pasa`.
//  · Agregación (§6.1): falla → excluida; sin_dato → condicionada con "verificar <dato> con <autoridad>"; condiciona →
//    condicionada con sus llaves; si no → permitida.
//  · Llaves en paralelo: plazo = máximo; probabilidad = producto (supuestos declarados).
//  · "Fuera de ventana" no es un estado legal: `fueraDeVentana()` lo reporta aparte.
import type { Actor, Candidato, Cita, Citado, EstadoRegla, Horizontes, Llave, MedidaId, Objeto, Rango, Veredicto } from './tipos';
import { tramos } from './tipos';
import { AUTORIDAD_DATO, faltante } from './politica';
import type { DecisionFormal } from './comunidad';
import { decisionesSobre } from './comunidad';
import * as geo from '../../geo';

// ─────────────────────────────────────────────── datos compilados
export type Efecto = 'excluye' | 'condiciona' | 'permite' | 'tope' | 'penaliza' | 'decision' | 'informa';
export type Confianza = 'verificada' | 'interpretada' | 'supuesto' | 'diseño' | 'verificar' | 'documento';
export interface ReglaDef {
  id: string; nombre: string; medidas: (MedidaId | '*')[]; actores?: Actor['tipo'][] | null;
  aplica_si: string; efecto: Efecto; llave?: string | null;
  constantes: Record<string, number | Record<string, number>>;
  ajuste?: Record<string, unknown> | null;
  vigencia: { desde: string | null; hasta: string | null };
  cita: Cita; extracto: string | null; confianza: Confianza; verificar: boolean; mensaje: string; tramite?: string | null;
}
export interface LlaveDef {
  id: string; autoridad: string; plazo_meses: Rango; costo: Rango; prob_clase: string; prob: Citado<number> | null;
  municipio_puede_solo: boolean | null; mecanismo: Cita; nota: string;
}
export interface Tramite { intervencion_neteo: string; tramite: string; etiqueta: string; aprueba: string[]; plazo: string; costo: string; base: string; conf: string; pasos_camino: string[] }
export interface ReglasJson {
  version: string; parametros: Record<string, any>; reglas: ReglaDef[]; tramites_por_medida: Record<string, Tramite>;
  precedentes: Record<string, { id: string; fecha: string | null; materia: string; url: string | null }[]>; avisos: string[]; brecha_declarada: string;
}
export interface Normativa { reglas: ReglasJson; llaves: Record<string, LlaveDef>; version: string }

let cache: Promise<Normativa> | null = null;
/** Carga reglas.json y llaves.json (una vez). `data` = ctx.data del ModuloSim (por defecto '/data/<ruta>'). */
export function cargarReglas(data: (ruta: string) => string = (r) => `/data/${r}`): Promise<Normativa> {
  if (!cache) cache = (async () => {
    const [r, l] = await Promise.all([fetch(data('sim/sector2050/web/reglas.json')), fetch(data('sim/sector2050/web/llaves.json'))]);
    if (!r.ok || !l.ok) { cache = null; throw new Error('reglas.json o llaves.json no disponibles'); }
    return normativaDe(await r.json(), await l.json());
  })();
  return cache;
}
/** Arma la normativa desde los JSON ya leídos (pruebas, Worker). */
export function normativaDe(reglas: ReglasJson, llaves: { version: string; llaves: LlaveDef[] }): Normativa {
  return { reglas, llaves: Object.fromEntries(llaves.llaves.map((k) => [k.id, k])), version: reglas.version };
}

// ─────────────────────────────────────────────── expresiones en lógica de tres valores
const DESC = Symbol('desconocido');
type Val = number | string | boolean | null | Val[] | typeof DESC;
type Nodo =
  | { t: 'lit'; v: Val } | { t: 'id'; p: string[] } | { t: 'lista'; xs: Nodo[] }
  | { t: 'no'; x: Nodo } | { t: 'neg'; x: Nodo } | { t: 'bin'; op: string; a: Nodo; b: Nodo };

const TOK = /\s*(?:(\d+(?:\.\d+)?)|('(?:[^'\\]|\\.)*'|"(?:[^"\\]|\\.)*")|(==|!=|>=|<=|[<>()[\],+\-*/])|([A-Za-z_áéíóúñ][\w.áéíóúñ]*))/y;
function tokens(s: string): string[] {
  const out: string[] = []; TOK.lastIndex = 0; let m: RegExpExecArray | null;
  while (TOK.lastIndex < s.length && (m = TOK.exec(s))) out.push(m[0].trim());
  if (TOK.lastIndex < s.trimEnd().length) throw new Error(`expresión inválida cerca de «${s.slice(TOK.lastIndex)}»`);
  return out.filter(Boolean);
}
const parseCache = new Map<string, Nodo>();
export function parsear(s: string): Nodo {
  const c = parseCache.get(s); if (c) return c;
  const tk = tokens(s); let i = 0;
  const ver = () => tk[i]; const tomar = (x?: string) => { const t = tk[i++]; if (x && t !== x) throw new Error(`se esperaba ${x} en «${s}»`); return t; };
  const or = (): Nodo => { let a = and(); while (ver() === 'or') { tomar(); a = { t: 'bin', op: 'or', a, b: and() }; } return a; };
  const and = (): Nodo => { let a = no(); while (ver() === 'and') { tomar(); a = { t: 'bin', op: 'and', a, b: no() }; } return a; };
  const no = (): Nodo => (ver() === 'not' ? (tomar(), { t: 'no', x: no() }) : cmp());
  const cmp = (): Nodo => {
    const a = suma(); const op = ver();
    if (op && ['==', '!=', '>', '<', '>=', '<='].includes(op)) { tomar(); return { t: 'bin', op, a, b: suma() }; }
    if (op === 'in') { tomar(); return { t: 'bin', op: 'in', a, b: suma() }; }
    if (op === 'not' && tk[i + 1] === 'in') { i += 2; return { t: 'no', x: { t: 'bin', op: 'in', a, b: suma() } }; }
    return a;
  };
  const suma = (): Nodo => { let a = mul(); while (ver() === '+' || ver() === '-') { const op = tomar(); a = { t: 'bin', op, a, b: mul() }; } return a; };
  const mul = (): Nodo => { let a = un(); while (ver() === '*' || ver() === '/') { const op = tomar(); a = { t: 'bin', op, a, b: un() }; } return a; };
  const un = (): Nodo => (ver() === '-' ? (tomar(), { t: 'neg', x: un() }) : prim());
  const prim = (): Nodo => {
    const t = tomar(); if (t === undefined) throw new Error(`expresión incompleta «${s}»`);
    if (t === '(') { const x = or(); tomar(')'); return x; }
    if (t === '[') { const xs: Nodo[] = []; while (ver() !== ']') { xs.push(or()); if (ver() === ',') tomar(); } tomar(']'); return { t: 'lista', xs }; }
    if (/^\d/.test(t)) return { t: 'lit', v: Number(t) };
    if (/^['"]/.test(t)) return { t: 'lit', v: t.slice(1, -1) };
    if (t === 'true' || t === 'false') return { t: 'lit', v: t === 'true' };
    if (t === 'null') return { t: 'lit', v: null };
    return { t: 'id', p: t.split('.') };
  };
  const n = or(); if (i < tk.length) throw new Error(`sobra «${tk.slice(i).join(' ')}» en «${s}»`);
  parseCache.set(s, n); return n;
}

/** Resolución de un identificador: valor conocido, o desconocido con el nombre del dato que falta. */
export interface Resuelto { conocido: boolean; v: unknown; dato?: string }
export type Resolutor = (p: string[]) => Resuelto;

function evaluar(n: Nodo, r: Resolutor, faltan: Set<string>): Val {
  switch (n.t) {
    case 'lit': return n.v;
    case 'lista': return n.xs.map((x) => evaluar(x, r, faltan));
    case 'id': { const x = r(n.p); if (!x.conocido) { if (x.dato) faltan.add(x.dato); return DESC; } return (x.v ?? null) as Val; }
    case 'no': { const v = evaluar(n.x, r, faltan); return v === DESC ? DESC : !v; }
    case 'neg': { const v = evaluar(n.x, r, faltan); return v === DESC ? DESC : -Number(v); }
    case 'bin': {
      if (n.op === 'or' || n.op === 'and') {
        const a = evaluar(n.a, r, faltan), b = evaluar(n.b, r, faltan);
        if (n.op === 'or') { if (a === true || b === true) return true; if (a === DESC || b === DESC) return DESC; return false; }
        if (a === false || b === false) return false; if (a === DESC || b === DESC) return DESC; return true;
      }
      // `x == null` / `x != null` pregunta si el dato existe: es conocido aunque el dato falte.
      if ((n.op === '==' || n.op === '!=') && (n.b.t === 'lit' && n.b.v === null) && n.a.t === 'id') {
        const x = r(n.a.p); const nulo = x.v === null || x.v === undefined || !x.conocido;
        return n.op === '==' ? nulo : !nulo;
      }
      const a = evaluar(n.a, r, faltan), b = evaluar(n.b, r, faltan);
      if (a === DESC || b === DESC) return DESC;
      switch (n.op) {
        case '==': return a === b; case '!=': return a !== b;
        case '>': return Number(a) > Number(b); case '<': return Number(a) < Number(b);
        case '>=': return Number(a) >= Number(b); case '<=': return Number(a) <= Number(b);
        case '+': return Number(a) + Number(b); case '-': return Number(a) - Number(b);
        case '*': return Number(a) * Number(b); case '/': return Number(a) / Number(b);
        case 'in': return Array.isArray(b) ? b.includes(a as never) : String(b).includes(String(a));
      }
    }
  }
  throw new Error('nodo desconocido');
}
/** Evalúa una condición: true / false / 'desconocido' (con los datos que faltaron). */
export function condicion(expr: string, r: Resolutor): { valor: boolean | 'desconocido'; faltan: string[] } {
  const faltan = new Set<string>();
  const v = evaluar(parsear(expr), r, faltan);
  return v === DESC ? { valor: 'desconocido', faltan: [...faltan].sort() } : { valor: !!v, faltan: [] };
}

// ─────────────────────────────────────────────── contexto de evaluación
export interface CtxReglas {
  actor: Actor;
  horizontes: Horizontes;
  /** Comunas con decreto de escasez hídrica vigente (módulo subsuelo). Ausente = dato desconocido. */
  escasez_hidrica?: Record<string, boolean>;
  /** Decisiones comunitarias formales (comunidad.ts). */
  decisiones?: DecisionFormal[];
  /** Opción → medidas (catálogo de P2); si falta, se deduce del id de opción separado por '+'. */
  opciones?: Record<string, MedidaId[]>;
  /** p_adopcion por defecto si el candidato no la trae (doc 14 §4.4, S). */
  p_adopcion_defecto?: { privado: number; copropiedad: number };
}

export const medidasDe = (c: Candidato, ctx?: CtxReglas): MedidaId[] =>
  ctx?.opciones?.[c.opcion_id] ?? (c.opcion_id.split('+') as MedidaId[]);

function resolutor(c: Candidato, o: Objeto, ctx: CtxReglas, regla: ReglaDef, anio: number, N: Normativa): Resolutor {
  const meds = medidasDe(c, ctx);
  return (p) => {
    const [raiz, ...resto] = p; const nombre = resto.join('.');
    if (raiz === 'true' || raiz === 'false') return { conocido: true, v: raiz === 'true' };
    if (raiz === 'objeto') {
      if (['tipo', 'cut', 'generado', 'id'].includes(nombre)) return { conocido: true, v: (o as any)[nombre] };
      const a = o.attrs[nombre];
      if (faltante(a)) return { conocido: false, v: a?.v ?? null, dato: nombre };
      return { conocido: true, v: a!.v };
    }
    if (raiz === 'candidato') {
      const v = resto[0] === 'params' ? c.params?.[resto[1]] : (c as any)[resto[0]];
      return v === undefined || v === null ? { conocido: false, v: null, dato: `candidato.${nombre}` } : { conocido: true, v };
    }
    if (raiz === 'relacion') return { conocido: true, v: c.relacion };
    if (raiz === 'actor') return { conocido: true, v: (ctx.actor as any)[nombre] };
    if (raiz === 'ctx') {
      if (nombre === 'anio') return { conocido: true, v: anio };
      if (nombre === 'fin_periodo') { const f = N.reglas.parametros.fin_periodo_alcaldicio; return { conocido: f?.v != null, v: f?.v, dato: 'fin_periodo_alcaldicio' }; }
      if (nombre === 'escasez_hidrica') { const cut = o.cut === 'compartido' ? undefined : o.cut; const v = cut ? ctx.escasez_hidrica?.[cut] : undefined;
        return v === undefined ? { conocido: false, v: null, dato: 'escasez_hidrica' } : { conocido: true, v }; }
      return { conocido: false, v: null, dato: nombre };
    }
    if (raiz === 'regla') {
      const k = regla.constantes[nombre];
      if (k === undefined) return { conocido: false, v: null, dato: `regla.${nombre}` };
      if (typeof k === 'number') return { conocido: true, v: k };
      const m = meds.find((x) => k[x] !== undefined); return m ? { conocido: true, v: k[m] } : { conocido: false, v: null, dato: `regla.${nombre}` };
    }
    return { conocido: false, v: null, dato: p.join('.') };
  };
}

// ─────────────────────────────────────────────── llaves
const r0: Rango = { lo: 0, c: 0, hi: 0 };
function llaveDe(id: string, N: Normativa, c: Candidato, o: Objeto, ctx: CtxReglas): Llave {
  const d = N.llaves[id];
  if (!d) throw new Error(`llave ${id} no existe en llaves.json`);
  let prob: Citado<number>;
  if (d.prob) prob = d.prob;
  else {
    // 'adopcion': la probabilidad de la asamblea o del dueño ES la p_adopcion del candidato (D8). El MILP ya la multiplica
    // una vez (milp.ts: prob = prob(llaves) × p_adopcion), así que la llave lleva 1 para no contarla dos veces y la cita.
    const def = ctx.p_adopcion_defecto ?? { privado: 0.3, copropiedad: 0.15 };
    const p = c.p_adopcion?.v ?? (o.attrs.dominio?.v === 'copropiedad' ? def.copropiedad : def.privado);
    prob = { v: c.relacion === 'incentivo' ? 1 : p, fuente: `p_adopcion ${p} (doc 14 §4.4, S)${c.relacion === 'incentivo' ? ': se aplica una sola vez, como p_adopcion del candidato' : ''}`, conf: 'S' };
  }
  return { id: d.id, autoridad: d.autoridad, mecanismo: d.mecanismo, plazo_meses: d.plazo_meses, costo: d.costo ?? r0, prob, municipio_puede_solo: !!d.municipio_puede_solo };
}
function llaveVerificar(dato: string, N: Normativa): Llave {
  const d = N.llaves.K_VERIFICAR; const aut = AUTORIDAD_DATO[dato] ?? AUTORIDAD_DATO[dato.replace(/^candidato\.params\./, '')] ?? 'DOM';
  return { id: `K_VERIFICAR:${dato}`, autoridad: aut, mecanismo: d.mecanismo, plazo_meses: d.plazo_meses, costo: d.costo ?? r0,
    prob: d.prob ?? { v: 0.9, fuente: 'S', conf: 'S' }, municipio_puede_solo: /municipio|DOM/.test(aut) };
}
/** Llave de la relación actor × dominio (tabla 2.1, regla R20). */
function llavesRelacion(c: Candidato, o: Objeto): string[] {
  const dom = o.attrs.dominio?.v as string | undefined;
  if (c.relacion === 'permiso') return ['K_PERMISO_BNUP'];
  if (c.relacion === 'convenio') return [dom === 'fiscal_otro' ? 'K_CONVENIO_ORGANO' : 'K_CONVENIO_MUNI'];
  if (c.relacion === 'incentivo') return [dom === 'copropiedad' ? 'K_COPROP' : 'K_ADOPCION'];
  return [];
}
/** Plazo y probabilidad conjuntos de varias llaves (en paralelo: máximo y producto). */
export function combinarLlaves(ll: Llave[]): { plazo_meses: Rango; prob: number } {
  if (!ll.length) return { plazo_meses: { ...r0 }, prob: 1 };
  return {
    plazo_meses: { lo: Math.max(...ll.map((k) => k.plazo_meses.lo)), c: Math.max(...ll.map((k) => k.plazo_meses.c)), hi: Math.max(...ll.map((k) => k.plazo_meses.hi)) },
    prob: ll.reduce((p, k) => p * k.prob.v, 1),
  };
}

// ─────────────────────────────────────────────── evaluación
export type ResultadoR = Veredicto['reglas'][number]['resultado'];
export interface EvalRegla { regla_id: string; resultado: ResultadoR; cita: Cita; llaves: string[]; faltan: string[]; nota?: string }

const vigente = (r: ReglaDef, anio: number) =>
  (!r.vigencia?.desde || anio >= Number(r.vigencia.desde.slice(0, 4))) && (!r.vigencia?.hasta || anio <= Number(r.vigencia.hasta.slice(0, 4)));

export function reglasQueAplican(c: Candidato, ctx: CtxReglas, N: Normativa): ReglaDef[] {
  const meds = medidasDe(c, ctx);
  return N.reglas.reglas.filter((r) => (r.medidas.includes('*') || r.medidas.some((m) => meds.includes(m as MedidaId)))
    && (!r.actores?.length || r.actores.includes(ctx.actor.tipo)));
}

/** Evalúa una regla sobre (candidato, objeto) en el año de ejecución `anio`. */
export function evaluarRegla(r: ReglaDef, c: Candidato, o: Objeto, ctx: CtxReglas, anio: number, N: Normativa): EvalRegla {
  const base = { regla_id: r.id, cita: r.cita, llaves: [] as string[], faltan: [] as string[] };
  if (!vigente(r, anio)) return { ...base, resultado: 'pasa', nota: 'no vigente en el año de ejecución' };
  if (r.efecto === 'decision') {
    const ds = decisionesSobre(c, o, ctx.decisiones ?? [], medidasDe(c, ctx));
    const veto = ds.find((d) => d.efecto === 'vetar'); const fija = ds.find((d) => d.efecto === 'fijar');
    const cita = (d: DecisionFormal): Cita => ({ norma: `${d.tipo} (${d.id})`, articulo: d.fecha, url: d.url, version_consultada: d.hash });
    if (veto) return { ...base, resultado: 'falla', cita: cita(veto), nota: `vetada por ${veto.tipo} ${veto.id}` };
    if (fija) return { ...base, resultado: 'pasa', cita: cita(fija), nota: `fijada por ${fija.tipo} ${fija.id}` };
    return { ...base, resultado: 'pasa' };
  }
  const k = condicion(r.aplica_si, resolutor(c, o, ctx, r, anio, N));
  if (k.valor === 'desconocido') {
    // Para reglas que solo permiten o informan, no saber si aplican no condiciona nada: no prohíben.
    if (r.efecto === 'permite' || r.efecto === 'informa' || r.efecto === 'penaliza') return { ...base, resultado: 'pasa', faltan: k.faltan, nota: 'condición desconocida en una regla que no restringe' };
    return { ...base, resultado: 'sin_dato', faltan: k.faltan };
  }
  if (!k.valor) return { ...base, resultado: 'pasa' };
  switch (r.efecto) {
    case 'excluye': case 'tope': return { ...base, resultado: 'falla' };
    case 'condiciona':
      // R20 con dominio desconocido: además de la llave de la relación, "verificar dominio con SII o DOM" (doc 13 §3.5).
      if (r.llave === 'POR_RELACION') return { ...base, resultado: 'condiciona', llaves: llavesRelacion(c, o), faltan: faltante(o.attrs.dominio) ? ['dominio'] : [] };
      return { ...base, resultado: 'condiciona', llaves: [r.llave!] };
    case 'penaliza': return { ...base, resultado: 'pasa', nota: `ajuste: ${JSON.stringify(r.ajuste)}` };
    default: return { ...base, resultado: 'pasa' };
  }
}

interface EvalAnio { estado: EstadoRegla; evals: EvalRegla[]; llaves: Llave[]; faltan: string[]; fija: boolean }
function evaluarEnAnio(c: Candidato, o: Objeto, ctx: CtxReglas, anio: number, N: Normativa): EvalAnio {
  const evals = reglasQueAplican(c, ctx, N).map((r) => evaluarRegla(r, c, o, ctx, anio, N));
  const falla = evals.some((e) => e.resultado === 'falla');
  const faltan = [...new Set(evals.filter((e) => e.resultado === 'sin_dato' || e.resultado === 'condiciona').flatMap((e) => e.faltan))].sort();
  const ids = [...new Set(evals.filter((e) => e.resultado === 'condiciona').flatMap((e) => e.llaves))];
  const llaves = falla ? [] : [...ids.map((id) => llaveDe(id, N, c, o, ctx)), ...faltan.map((d) => llaveVerificar(d, N))];
  const estado: EstadoRegla = falla ? 'excluida' : (faltan.length || ids.length) ? 'condicionada' : 'permitida';
  return { estado, evals, llaves, faltan, fija: evals.some((e) => e.regla_id === 'R18' && /fijada/.test(e.nota ?? '')) };
}

/** Veredicto de un candidato (§6.1). Evalúa cada tramo de ejecución en su año: si cambia, llena `por_tramo`. */
export function evaluarCandidato(c: Candidato, o: Objeto, ctx: CtxReglas, N: Normativa): Veredicto {
  const tr = tramos(ctx.horizontes.H_ejec);
  const porT = tr.map((t) => ({ b: t.b, r: evaluarEnAnio(c, o, ctx, ctx.horizontes.t0 + t.desde, N) }));
  const e = porT[0].r;
  const comb = combinarLlaves(e.llaves);
  const fallas = e.evals.filter((x) => x.resultado === 'falla').map((x) => x.regla_id);
  const motivo = e.estado === 'excluida'
    ? `excluida por ${fallas.join(', ')}${e.fija ? ' (una decisión formal la fija, pero la ley la excluye)' : ''}`
    : e.estado === 'condicionada'
      ? [e.faltan.length ? `falta ${e.faltan.join(', ')}` : '', e.llaves.filter((k) => !k.id.startsWith('K_VERIFICAR')).map((k) => k.id).join(' + ')].filter(Boolean).join('; ')
        + ` · ~${comb.plazo_meses.c} meses, p=${comb.prob.toFixed(2)}`
      : 'permitida: ninguna regla la restringe y no falta ningún dato';
  const v: Veredicto = {
    candidato_id: c.id, estado: e.estado,
    reglas: e.evals.map((x) => ({ regla_id: x.regla_id, resultado: x.resultado, cita: x.cita })),
    llaves: e.estado === 'permitida' ? [] : e.llaves,
    datos_faltantes: e.faltan, inicio_min: e.estado === 'excluida' ? 0 : comb.plazo_meses.c, motivo,
  };
  if (porT.some((p) => p.r.estado !== e.estado)) v.por_tramo = Object.fromEntries(porT.map((p) => [p.b, p.r.estado]));
  if (e.fija && e.estado !== 'excluida') v.fija = true;
  return v;
}

/** "Fuera de ventana" (§6.1): legalmente condicionada, pero sus llaves tardan más que la ventana de ejecución. */
export function fueraDeVentana(v: Veredicto, H_ejec: number): string | null {
  if (v.estado !== 'condicionada' || v.inicio_min <= H_ejec * 12) return null;
  const k = [...v.llaves].sort((a, b) => b.plazo_meses.c - a.plazo_meses.c)[0];
  return `fuera de ventana: la llave ${k?.id ?? '?'} tarda ~${v.inicio_min} meses (ventana ${H_ejec * 12})`;
}

/** Ajustes de las reglas que penalizan (R17) para la etapa ② (especie, OPEX, copa). */
export function ajustes(c: Candidato, o: Objeto, ctx: CtxReglas, N: Normativa): { regla_id: string; ajuste: Record<string, unknown> }[] {
  return reglasQueAplican(c, ctx, N).filter((r) => r.efecto === 'penaliza' && r.ajuste)
    .filter((r) => condicion(r.aplica_si, resolutor(c, o, ctx, r, ctx.horizontes.t0, N)).valor === true).map((r) => ({ regla_id: r.id, ajuste: r.ajuste! }));
}

export interface Filtrado {
  veredictos: Veredicto[];
  fuera_de_ventana: { candidato_id: string; motivo: string }[];
  conteo: Record<EstadoRegla, number>;
  /** Condicionadas SOLO por datos faltantes, por dato: la lista de catastros a levantar primero (doc 13 §6). */
  solo_por_datos: Record<string, number>;
  version_reglas: string;
}
/** Filtra todos los candidatos del corte. `objetos` por id (decidibles del CorteListo). */
export function filtrar(cands: Candidato[], objetos: Map<string, Objeto> | Record<string, Objeto>, ctx: CtxReglas, N: Normativa): Filtrado {
  const get = (id: string) => (objetos instanceof Map ? objetos.get(id) : objetos[id]);
  const out: Filtrado = { veredictos: [], fuera_de_ventana: [], conteo: { permitida: 0, condicionada: 0, excluida: 0 }, solo_por_datos: {}, version_reglas: N.version };
  for (const c of cands) {
    const o = get(c.objeto_id);
    if (!o) {   // sin objeto no hay datos: nunca permitida
      const v: Veredicto = { candidato_id: c.id, estado: 'condicionada', reglas: [], llaves: [llaveVerificar('objeto', N)], datos_faltantes: ['objeto'], inicio_min: N.llaves.K_VERIFICAR.plazo_meses.c, motivo: `objeto ${c.objeto_id} no está en el corte` };
      out.veredictos.push(v); out.conteo.condicionada++; continue;
    }
    const v = evaluarCandidato(c, o, ctx, N);
    out.veredictos.push(v); out.conteo[v.estado]++;
    const f = fueraDeVentana(v, ctx.horizontes.H_ejec); if (f) out.fuera_de_ventana.push({ candidato_id: c.id, motivo: f });
    if (v.estado === 'condicionada' && v.llaves.every((k) => k.id.startsWith('K_VERIFICAR'))) for (const d of v.datos_faltantes) out.solo_por_datos[d] = (out.solo_por_datos[d] ?? 0) + 1;
  }
  return out;
}

// ─────────────────────────────────────────────── enriquecimiento: patrimonio de objetos de calle
/** Los objetos de calle (sitio, tramo, luminaria, cable, estacionamiento, vereda) no traen ZCH ni MH/ZT del generador.
 *  Se cruzan por punto en polígono (ancla) con las mismas capas que usa el generador para edificios (conf A).
 *  Sin las capas, el atributo queda null y las reglas R06/R07 dan `sin_dato` (nunca `pasa`). */
export async function enriquecerPatrimonio(objs: Objeto[], data: (ruta: string) => string = (r) => `/data/${r}`): Promise<number> {
  const get = async (r: string) => { try { const x = await fetch(data(r)); return x.ok ? await x.json() : null; } catch { return null; } };
  const [zch, cmn] = await Promise.all([get('urbano/web/ipt_patrimonio_zch.geojson'), get('urbano/web/cmn_monumentos_poligonos.geojson')]);
  return marcarPatrimonio(objs, zch, cmn);
}
export function marcarPatrimonio(objs: Objeto[], zch: GeoJSON.FeatureCollection | null, cmn: GeoJSON.FeatureCollection | null): number {
  const conBbox = (fc: GeoJSON.FeatureCollection | null) => (fc?.features ?? []).filter((f) => f.geometry && /Polygon/.test(f.geometry.type))
    .filter((f) => !/Santuario/i.test(String((f.properties as any)?.categoria ?? (f.properties as any)?.CATEGORIA ?? '')))
    .map((f) => ({ f, b: geo.bbox(f) }));
  const Z = conBbox(zch), M = conBbox(cmn);
  const dentro = (L: { f: any; b: number[] }[], p: [number, number]) => L.some(({ f, b }) => p[0] >= b[0] && p[0] <= b[2] && p[1] >= b[1] && p[1] <= b[3] && geo.booleanPointInPolygon(geo.point(p), f));
  let n = 0;
  for (const o of objs) {
    if (o.attrs.zch && o.attrs.mh) continue;
    o.attrs.zch = zch ? { v: dentro(Z, o.ancla), src: 'reglas:pip(ancla, ipt_patrimonio_zch)', conf: 'A' } : { v: null, src: 'ipt_patrimonio_zch (no cargada)', conf: 'S' };
    o.attrs.mh = cmn ? { v: dentro(M, o.ancla), src: 'reglas:pip(ancla, cmn_monumentos_poligonos: MH y ZT)', conf: 'A' } : { v: null, src: 'cmn (no cargada)', conf: 'S' };
    n++;
  }
  return n;
}

/** Texto corto para el registro "¿por qué no?" de un veredicto, con la cita de la primera regla que pesa. */
export function porQue(v: Veredicto, N: Normativa): string {
  const r = v.reglas.find((x) => x.resultado === 'falla') ?? v.reglas.find((x) => x.resultado === 'sin_dato') ?? v.reglas.find((x) => x.resultado === 'condiciona');
  if (!r) return v.motivo;
  const def = N.reglas.reglas.find((x) => x.id === r.regla_id);
  return `${v.motivo} — ${r.regla_id} ${def?.nombre ?? ''} (${r.cita.norma} art. ${r.cita.articulo}${def?.verificar ? ', verificar' : ''})`;
}
