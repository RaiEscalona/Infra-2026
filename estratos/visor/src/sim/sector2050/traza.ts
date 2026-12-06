// El sector 2050 · etapa ⑧ trazabilidad (doc 14 §12). Dueño: P1.
// Manifiesto por corrida, plan_id determinista (criterio 7) y la cadena dato → regla → insumo → cálculo → corrida.
import type { Actor, Attr, Cambio, Candidato, Horizontes, Objeto, Plan, Veredicto } from './tipos';

/** JSON canónico: claves ordenadas, números con 10 cifras significativas, sin undefined. */
export function canon(x: unknown): string {
  if (x === null || x === undefined) return 'null';
  if (typeof x === 'number') return Number.isFinite(x) ? String(+x.toPrecision(10)) : 'null';
  if (typeof x === 'string' || typeof x === 'boolean') return JSON.stringify(x);
  if (Array.isArray(x)) return '[' + x.map(canon).join(',') + ']';
  if (typeof x === 'object') {
    const o = x as Record<string, unknown>;
    return '{' + Object.keys(o).filter(k => o[k] !== undefined && typeof o[k] !== 'function').sort().map(k => JSON.stringify(k) + ':' + canon(o[k])).join(',') + '}';
  }
  return 'null';
}
/** Hash síncrono de 64 bits (dos FNV-1a de 32 con semillas distintas) en 16 hex. No es criptográfico: identifica, no firma. */
export function hash(s: string): string {
  let a = 0x811c9dc5, b = 0x01000193 ^ 0x5bd1e995;
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    a ^= c; a = Math.imul(a, 0x01000193);
    b ^= c; b = Math.imul(b, 0x01000193); b ^= b >>> 15;
  }
  return (a >>> 0).toString(16).padStart(8, '0') + (b >>> 0).toString(16).padStart(8, '0');
}
export const hashDe = (x: unknown) => hash(canon(x));

export interface Versiones { catalogo: string; reglas: string; fisica: string; precios: string; codigo: string; milp: string }
export const VERSION_MILP = 'milp-1.0.0';
export const VERSION_PLAN = 'plan-1.0.0';

/** plan_id determinista: depende de la base, el actor, los horizontes, los parámetros, las versiones y las acciones elegidas; nunca de la hora. */
export function planId(x: { snapshot_id: string; actor: Actor; horizontes: Horizontes; params: unknown; versiones: Partial<Versiones>; elegidas: { candidato_id: string; tramo: number; rs?: boolean }[]; padre?: string }): string {
  return 'plan:' + hashDe(x).slice(0, 12);
}
/** run_id: la corrida sí lleva la hora (ver §12.1); el sufijo es el hash de la entrada, para encontrar corridas gemelas. */
export function runId(entrada: unknown, ahora = new Date()): string {
  return `run:${ahora.toISOString().replace(/\.\d+Z$/, 'Z')}:${hashDe(entrada).slice(0, 4)}`;
}

export interface Manifiesto {
  run_id: string; snapshot_id: string;
  versiones: Partial<Versiones>;
  solver: { nombre: string; version: string; gap: number; tiempo_s: number; estado: string; resoluciones?: number };
  actor: Actor; horizontes: Horizontes; corte: unknown;
  parametros_usuario: { referencia: Record<string, number>; metas: Record<string, unknown>; pesos_equidad: Record<string, unknown>; fondos: Record<string, unknown>; [k: string]: unknown };
  comunidad: { decisiones: string[]; observaciones: string[] };
  semillas: { montecarlo: number; solver: number };
  fuentes: { id: string; url?: string; fecha_descarga?: string; licencia?: string; hash?: string }[];
  planes: string[];
  entrada_hash: string;
}

export function manifiesto(x: Omit<Manifiesto, 'entrada_hash' | 'semillas'> & { semillas?: Manifiesto['semillas'] }): Manifiesto {
  const { run_id, solver, planes, ...resto } = x;
  return { ...x, semillas: x.semillas ?? { montecarlo: 42, solver: 0 }, entrada_hash: hashDe({ ...resto, solver: { ...solver, tiempo_s: 0 } }) };
}

/** Fuentes del snapshot (corte.ts → Snapshot.fuentes) en la forma del manifiesto. */
export function fuentesDeSnapshot(fuentes: Record<string, any> | undefined): Manifiesto['fuentes'] {
  return Object.entries(fuentes ?? {}).sort(([a], [b]) => (a < b ? -1 : 1)).map(([id, f]) => ({ id, url: f?.url, fecha_descarga: f?.fecha ?? f?.fecha_descarga, licencia: f?.licencia, hash: f?.hash ?? f?.sha256 }));
}

// ── Cadena de trazabilidad (§12.1, criterio 10) ─────────────────────────────────────────────────
export interface Eslabon { paso: 'dato' | 'regla' | 'insumo' | 'calculo' | 'corrida'; titulo: string; detalle: string; fuente?: string; conf?: string; url?: string }

export function cadena(cambio: Cambio, ctx: { plan: Plan; objeto?: Objeto; candidato?: Candidato; veredicto?: Veredicto; fuentes?: Record<string, any>; manifiesto?: Manifiesto }): Eslabon[] {
  const out: Eslabon[] = [];
  const o = ctx.objeto;
  if (o) for (const [k, a] of Object.entries(o.attrs).sort(([x], [y]) => (x < y ? -1 : 1))) {
    const at = a as Attr;
    out.push({ paso: 'dato', titulo: `${o.id} · ${k}`, detalle: at.v === null ? 'sin dato' : String(at.v), fuente: at.src, conf: at.conf, url: ctx.fuentes?.[at.src]?.url });
  }
  const v = ctx.veredicto;
  if (v) {
    out.push({ paso: 'regla', titulo: `veredicto: ${v.estado}`, detalle: v.motivo });
    for (const r of v.reglas) out.push({ paso: 'regla', titulo: `${r.regla_id}: ${r.resultado}`, detalle: `${r.cita.norma} art. ${r.cita.articulo} (consultada ${r.cita.version_consultada})`, url: r.cita.url });
    for (const l of v.llaves) out.push({ paso: 'regla', titulo: `llave ${l.id}`, detalle: `${l.autoridad}; ~${l.plazo_meses.c} meses; prob. ${l.prob.v} (${l.prob.conf})`, url: l.mecanismo.url });
  }
  for (const ins of cambio.procedencia.insumos) out.push({ paso: 'insumo', titulo: ins, detalle: 'insumo comunitario o paramétrico' });
  const c = ctx.candidato;
  out.push({ paso: 'calculo', titulo: `${cambio.medida.join(' + ')} (${cambio.op} ${cambio.target_id})`,
    detalle: `CAPEX ${fmtM(cambio.costo.capex.c)} · OPEX ${fmtM(cambio.costo.opex_anual.c)}/año${c ? ` · CAE ${fmtM(c.cae.c)}/año · relación ${c.relacion}${c.p_adopcion ? ` · adopción ${c.p_adopcion.v} (${c.p_adopcion.conf})` : ''}` : ''} · tramo ${cambio.tramo + 1}`
      + Object.entries(cambio.efectos_estimados).map(([k, r]) => ` · ${k} ${r!.c.toFixed(1)}`).join('') });
  out.push({ paso: 'corrida', titulo: cambio.procedencia.run_id, detalle: `plan ${ctx.plan.plan_id} · snapshot ${ctx.plan.snapshot_id}${ctx.manifiesto ? ` · solver ${ctx.manifiesto.solver.nombre} ${ctx.manifiesto.solver.version} gap ${ctx.manifiesto.solver.gap}` : ''}` });
  return out;
}
const fmtM = (clp: number) => `$${(clp / 1e6).toLocaleString('es-CL', { maximumFractionDigits: 1 })} M`;

/** Descarga de datos abiertos del plan (§13): plan.json, run_manifest.json. */
export function descargar(nombre: string, datos: unknown): void {
  const blob = new Blob([JSON.stringify(datos, null, 2)], { type: 'application/json' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = nombre; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
