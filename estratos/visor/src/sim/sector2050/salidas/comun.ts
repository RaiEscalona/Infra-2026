// El sector 2050 · salidas (doc 14 §13): piezas comunes. Dueño: P3.
// Cada salida es una plantilla que LEE el plan y el manifiesto de P1 (plan.ts, traza.ts) y no cambia la tubería.
// Formato: HTML imprimible sin dependencias + CSV. Todas llevan el ID del plan, la fecha y las versiones.
import type { Cambio, Candidato, CorteListo, Hito, Medida, MedidaId, Plan, Rango, Veredicto } from '../tipos';
import type { Manifiesto } from '../traza';
import type { Normativa } from '../reglas';
import type { RespuestaFundada } from '../comunidad';

export interface HitoJ extends Omit<Hito, 'meta'> { nombre: string; tipo: string; meta: number | null; unidad: string; linea_base?: { v: number | null; fuente: string; conf: string; verificar?: string }; verificar?: string; estado?: string; fecha?: string; version_consultada?: string }
export interface FondoJ { id: string; nombre: string; administra: string; modelado: boolean; exige: string[]; elegibles: string[]; p_adjudicacion: { v: number; fuente: string; conf: string }; verificar?: string[] }

/** Lo que recibe toda salida. Solo `plan` es obligatorio; el resto enriquece y, si falta, la salida lo dice. */
export interface EntradaSalida {
  plan: Plan;
  manifiesto?: Manifiesto;
  candidatos?: Candidato[];
  veredictos?: Veredicto[];
  normativa?: Normativa;
  catalogo?: Pick<Medida, 'id' | 'familia' | 'nombre_idi'>[];
  corte?: Pick<CorteListo, 'pedazos' | 'objetos'>;
  hitos?: HitoJ[];
  fondos?: FondoJ[];
  respuestas?: RespuestaFundada[];
  /** Valor del indicador de cada hito en la línea base (t0) y con el plan en el año del hito; sin él no se calcula "encaminado". */
  avance?: Record<string, { base: number; con_plan: number; unidad?: string }>;
  /** Fecha impresa (AAAA-MM-DD); por defecto, hoy. Fijarla hace la salida determinista. */
  fecha?: string;
  /** CLP por UTM (por defecto reglas.json → parametros.utm_clp). */
  utm_clp?: number;
}
export interface Salida { id: string; titulo: string; nombre: string; html: string; csv: string; avisos: string[] }

// ─────────────────────────────────────────────── formato
export const esc = (s: unknown) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
export const mclp = (clp: number) => `${(clp / 1e6).toLocaleString('es-CL', { maximumFractionDigits: Math.abs(clp) < 1e7 ? 2 : 1 })} M$`;
export const num = (n: number, d = 1) => n.toLocaleString('es-CL', { maximumFractionDigits: d });
export const rango = (r: Rango | undefined, f: (n: number) => string = (n) => num(n)) => (!r ? '—' : r.lo === r.hi ? f(r.c) : `${f(r.c)} (${f(r.lo)}–${f(r.hi)})`);
export const pct = (x: number) => `${num(x * 100, 0)} %`;
const celdaCsv = (v: unknown) => { const s = String(v ?? ''); return /[",;\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
/** CSV con separador ';' (Excel en español) y BOM. */
export function csv(cols: string[], filas: Record<string, unknown>[]): string {
  return '﻿' + [cols.join(';'), ...filas.map((f) => cols.map((c) => celdaCsv(f[c])).join(';'))].join('\r\n') + '\r\n';
}

export function fechaDe(e: EntradaSalida) { return e.fecha ?? new Date().toISOString().slice(0, 10); }
/** Pie de trazabilidad: ID del plan, corrida, snapshot, versiones y fecha (§13, §12.1). */
export function trazaHtml(e: EntradaSalida): string {
  const v = e.manifiesto?.versiones ?? {};
  const vs = Object.entries(v).map(([k, x]) => `${esc(k)} ${esc(x)}`).join(' · ') || 'versiones: sin manifiesto (pedir a traza.ts)';
  return `<p class="traza">Plan <b>${esc(e.plan.plan_id)}</b> · corrida ${esc(e.plan.run_id)} · snapshot ${esc(e.plan.snapshot_id)}${e.plan.padre ? ` · deriva de ${esc(e.plan.padre)}` : ''} · ${vs}${e.normativa ? ` · reglas ${esc(e.normativa.version)}` : ''} · emitido ${esc(fechaDe(e))}</p>`;
}
export function documento(titulo: string, cuerpo: string, e: EntradaSalida): string {
  return `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(titulo)}</title>
<style>
:root{--t:#1c1b22;--m:#5d5a6b;--l:#d9d6e0;--a:#b4532a;--f:#fff}
body{font:13px/1.45 system-ui,-apple-system,"Segoe UI",sans-serif;color:var(--t);background:var(--f);margin:24px auto;max-width:980px;padding:0 16px}
h1{font-size:20px;margin:0 0 4px}h2{font-size:15px;margin:22px 0 6px;border-bottom:1px solid var(--l);padding-bottom:3px}
table{border-collapse:collapse;width:100%;margin:6px 0 10px}th,td{border:1px solid var(--l);padding:4px 6px;text-align:left;vertical-align:top}
th{background:#f4f2f7;font-weight:600}td.n{text-align:right;font-variant-numeric:tabular-nums}
.traza{color:var(--m);font-size:11px;border-top:1px solid var(--l);padding-top:6px;margin-top:18px}
.aviso{border-left:3px solid var(--a);padding:4px 8px;background:#fbf3ee;margin:8px 0}.sub{color:var(--m)}
.verif{color:var(--a);font-weight:600}.inc{background:repeating-linear-gradient(45deg,#fff,#fff 6px,#f6efe6 6px,#f6efe6 12px)}
@media print{body{margin:0;max-width:none}h2{break-after:avoid}tr{break-inside:avoid}}
</style></head><body><h1>${esc(titulo)}</h1>${cuerpo}${trazaHtml(e)}</body></html>`;
}

// ─────────────────────────────────────────────── lectura del plan
const FAMILIA: Record<MedidaId, string> = { arbol_vereda: 'arbolado', arbol_porte_bajo: 'arbolado', toldo: 'sombra_vereda', fv: 'energia_techos', techo_frio: 'techos_frios',
  zona30: 'calmado_transito', asfalto_silencioso: 'calmado_transito', led_calido_fco: 'alumbrado', retiro_cables_desuso: 'cables', parking_a_plaza: 'espacio_publico' };
export const familiaDe = (a: Cambio, e: EntradaSalida) => e.catalogo?.find((m) => m.id === a.medida[0])?.familia ?? FAMILIA[a.medida[0]] ?? a.medida[0];
export const nombreIdi = (familia: string, medidas: MedidaId[], e: EntradaSalida) =>
  e.catalogo?.find((m) => m.id === medidas[0])?.nombre_idi ?? `Proyecto ${familia.replace(/_/g, ' ')}`;
export const candidatoDe = (a: Cambio, e: EntradaSalida) => e.candidatos?.find((c) => c.id === a.candidato_id);
/** ¿Es un programa de incentivo a privados (D8)? Por el candidato o por params.relacion que copia plan.ts. */
export const esIncentivo = (a: Cambio, e: EntradaSalida) => (candidatoDe(a, e)?.relacion ?? a.params.relacion) === 'incentivo';
/** Probabilidad de adopción de una acción de incentivo: la del candidato (Citado) o, si falta, la que plan.ts deja en params. */
export function adopcion(a: Cambio, e: EntradaSalida): { v: number; texto: string } {
  const c = candidatoDe(a, e);
  if (c?.p_adopcion) return { v: c.p_adopcion.v, texto: `p_adopción ${num(c.p_adopcion.v, 2)} (${c.p_adopcion.conf}: ${c.p_adopcion.fuente})` };
  const p = Number(a.params.p_adopcion ?? a.params.prob ?? NaN);
  return Number.isFinite(p) ? { v: p, texto: `p_adopción ${num(p, 2)} (S; probabilidad de la acción según el plan)` } : { v: NaN, texto: 'p_adopción sin dato (verificar)' };
}
export const cutsDe = (a: Cambio) => a.costo.paga.map((p) => p.cut);
export const nombreComuna = (cut: string, e: EntradaSalida) => e.corte?.pedazos.find((p) => p.cut === cut)?.nombre ?? cut;
export const utmDe = (e: EntradaSalida) => e.utm_clp ?? Number(e.normativa?.reglas.parametros.utm_clp?.v ?? 69760);
/** Años del tramo de ejecución b (tramos de hasta 4 años, §2.2). */
export function aniosTramo(b: number, e: EntradaSalida): string {
  const t0 = e.plan.horizontes.t0; let d = 0;
  for (let i = 0; i < b; i++) d += Math.min(4, e.plan.horizontes.H_ejec - d);
  const a = Math.min(4, e.plan.horizontes.H_ejec - d);
  return `${t0 + d}–${t0 + d + a - 1}`;
}
/** CAE de la acción: el del candidato (tasa del actor) o, sin candidato, null (no se inventa). */
export const caeDe = (a: Cambio, e: EntradaSalida): Rango | null => candidatoDe(a, e)?.cae ?? null;

/** "Encaminado" (§2.3): fracción de la trayectoria lineal base → meta que el plan cubre. null si falta algún dato. */
export function encaminado(h: Pick<HitoJ, 'meta'>, base: number | null | undefined, conPlan: number | null | undefined): number | null {
  if (h.meta == null || base == null || conPlan == null || h.meta === base) return null;
  return (conPlan - base) / (h.meta - base);
}
export function tablaHitos(e: EntradaSalida): string {
  if (!e.hitos?.length) return '<p class="sub">Sin hitos cargados (data/sim/sector2050/web/hitos.json).</p>';
  return `<table><tr><th>Hito</th><th>Año</th><th>Meta</th><th>Avance del plan</th><th>Fuente</th></tr>${e.hitos.map((h) => {
    const a = e.avance?.[h.id]; const f = a ? encaminado(h, a.base, a.con_plan) : null;
    const meta = h.meta != null ? `${num(h.meta)} ${esc(h.unidad)}` : h.tipo === 'meta' ? '<span class="verif">verificar</span>' : `<span class="sub">${esc(h.tipo === 'regla_vigencia' ? `vigencia ${h.fecha ?? h.anio}` : h.tipo === 'plazo_legal' ? `plazo ${h.fecha ?? h.anio}` : '—')}</span>`;
    const av = f == null ? `<span class="sub">${h.tipo === 'meta' ? 'sin línea base o sin valor del plan' : esc(h.estado ?? '—')}</span>` : `${pct(f)} de la trayectoria (${num(a!.base)} → ${num(a!.con_plan)})`;
    return `<tr><td>${esc(h.nombre)}</td><td class="n">${h.anio}</td><td>${meta}</td><td>${av}</td><td>${esc(h.fuente)}${h.conf === 'S' || h.verificar ? ` <span class="verif">verificar${h.verificar ? `: ${esc(h.verificar)}` : ''}</span>` : ''}</td></tr>`;
  }).join('')}</table>`;
}

// ─────────────────────────────────────────────── integración con el panel (index.ts de P1)
/** Arma la entrada de una salida desde lo que pasa el panel de P1 ({ plan, manifiesto, corte, entrada, veredictos, … }) y
 *  carga reglas, llaves, hitos y fondos servidos en /data. Las respuestas fundadas vienen en `respuestas` si las hay. */
export async function entradaDesde(x: any, data: (r: string) => string = (r) => `/data/${r}`): Promise<EntradaSalida> {
  const { cargarReglas } = await import('../reglas');
  const getJ = async (r: string) => { try { const q = await fetch(data(r)); return q.ok ? await q.json() : null; } catch { return null; } };
  const [normativa, hitos, fondos] = await Promise.all([cargarReglas(data).catch(() => undefined), getJ('sim/sector2050/web/hitos.json'), getJ('sim/sector2050/web/fondos.json')]);
  return {
    plan: x.plan, manifiesto: x.manifiesto, corte: x.corte, candidatos: x.candidatos ?? x.entrada?.candidatos, veredictos: x.veredictos ?? x.entrada?.veredictos,
    catalogo: x.catalogo ?? x.entrada?.catalogo, normativa: x.normativa ?? normativa, hitos: x.hitos ?? hitos?.hitos, fondos: x.fondos ?? fondos?.fondos,
    respuestas: x.respuestas, avance: x.avance,
  };
}
/** Abre la salida en una pestaña (HTML imprimible) y deja el CSV a un clic, sin dependencias. */
export function abrirSalida(s: Salida): void {
  const csvUrl = URL.createObjectURL(new Blob([s.csv], { type: 'text/csv;charset=utf-8' }));
  const barra = `<div style="position:sticky;top:0;background:#fff;padding:6px 0;border-bottom:1px solid #ddd;font:12px system-ui"><a href="${csvUrl}" download="${esc(s.nombre)}.csv">Descargar CSV</a> · <a href="#" onclick="window.print();return false">Imprimir</a></div>`;
  const html = s.html.replace('<body>', `<body>${barra}`);
  const w = window.open(URL.createObjectURL(new Blob([html], { type: 'text/html;charset=utf-8' })), '_blank');
  if (!w) { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([html], { type: 'text/html' })); a.download = `${s.nombre}.html`; a.click(); }
}
