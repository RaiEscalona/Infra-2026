// NETEO · panel en 3 estados (Encargo → Alternativas → Detalle), selector de modo, chips editables, catálogo de objetivos,
// mapa de élites en vivo y mini-Pareto. Solo dibuja: el estado y las acciones viven en index.ts. Dueño: agente C · visor.
import type { CeldaMapa, EscenaNeteo, IdObjetivo, ModoNeteo, Objetivo, Ranura, Restriccion, RestriccionesNeteo } from './motor/tipos';
import { esc } from '../../datalayers';
import { sinJerga } from '../../fuentes';
import { ESTRATOS } from '../contrato';
import { METR, METRICA_DE, comparadorHTML, esFrac, fichaHTML, fmt, fmtM, supuestoHumano, type FinVista, type TablaCoef } from './ficha';

export type Vista = 'encargo' | 'alternativas' | 'detalle';
export interface InfoEscena { id: string; nombre: string; lugar: string; centro: [number, number]; zoom: number; respaldo?: string; X?: number | null; normaAviso?: string }
export interface Corrida { id: string; t0: number; evals: number; celdas: number; mejor: number; mapa: CeldaMapa[]; ms: number; fin?: number; origen: 'motor' | 'precalculado'; total?: number }
export interface EstadoNeteo {
  modo: ModoNeteo; vista: Vista; texto: string; R: RestriccionesNeteo; sinInterpretar: string[];
  escena: InfoEscena; motor: 'listo' | 'cargando' | 'ausente' | 'error'; motorMsg?: string;
  corrida: Corrida | null; fins: FinVista[]; elegida: number; avisos: string[]; descartadas: number;
  variante: 'A' | 'B'; coef: TablaCoef | null; escenaRes: EscenaNeteo | null; base: EscenaNeteo | null; ifcNombre?: string; trabajando?: string; ifcError?: string; ifcPendiente?: string;
  encargo: string; encargos: { id: string; n: string }[];   // encargos de demo del modo (resultado y restricciones precalculados)
  lineaBase: any | null;                                     // linea_base.json de la escena
  asamblea?: string;                                         // HTML del panel de vecinos (asamblea.ts) para la ficha
}
export interface Acciones {
  /** F13: vuelve a cargar la escena en el motor tras un plazo vencido */
  reintentarMotor?: () => void;
  modo(m: ModoNeteo): void; irEscena(): void; netear(): void; interpretar(t: string): void; elegir(i: number): void;
  vista(v: Vista): void; mirar(): void; cambio(): void; cargarIfc(f: File): void; reproducir(): void; encargo(id: string): void;
}

export const MODOS: { id: ModoNeteo; n: string; q: string }[] = [
  { id: 'reestructurar', n: 'Reestructurar', q: 'una zona existente' },
  { id: 'optimizar', n: 'Optimizar', q: 'un edificio o IFC' },
  { id: 'armar', n: 'Armar', q: 'un proyecto en un sitio' },
];
const COL = Object.fromEntries(ESTRATOS.map((e) => [e.id, e.color]));
/** Catálogo de objetivos de DISENO §2b. */
export const OBJETIVOS: { id: IdObjetivo; n: string; dir: 'min' | 'max'; color: string; u: string; honesto: string }[] = [
  { id: 'calor', n: 'Calor en la vereda', dir: 'min', color: COL.luz, u: '°C UTCI', honesto: 'LST es temperatura de superficie y su modelo es asociación, no causa' },
  { id: 'acceso', n: 'Acceso a pie', dir: 'max', color: COL.gente, u: 'personas', honesto: 'Diseña, no audita: el estado actual de la vereda es desconocido donde no hay dato' },
  { id: 'carbono_neto_30a', n: 'Carbono neto 30 años', dir: 'min', color: COL.ciudad, u: 'tCO₂e', honesto: 'Barra apilada: energía, evitar cemento y verde' },
  { id: 'evitar_cemento', n: 'Evitar cemento', dir: 'max', color: COL.ciudad, u: 'tCO₂e', honesto: 'La palanca más grande: 167 a 420 kgCO₂e por m² de hormigón nuevo' },
  { id: 'captura_co2', n: 'Captura de CO₂', dir: 'max', color: COL.suelo, u: 'tCO₂/año', honesto: 'Siempre junto a evitar cemento' },
  { id: 'produccion_o2', n: 'Producción de O₂', dir: 'max', color: COL.aire, u: 't O₂/año', honesto: 'Se ofrece porque lo piden, no como meta' },
  { id: 'agua', n: 'Agua de lluvia', dir: 'max', color: COL.agua, u: 'm³/año', honesto: 'Solo se netea si hay cosecha y estanque con su volumen y costo' },
  { id: 'agua_riego', n: 'Riego de verano', dir: 'min', color: COL.agua, u: 'm³/año', honesto: 'Invierno y verano por separado' },
  { id: 'biodiversidad', n: 'Biodiversidad', dir: 'max', color: COL.suelo, u: 'BAF 0–1', honesto: 'Condiciones para la biodiversidad, no especies observadas' },
  { id: 'aire', n: 'Aire', dir: 'max', color: COL.aire, u: 'kg/año', honesto: 'En calles estrechas los árboles pueden empeorar el NO₂ a nivel de calle' },
  { id: 'belleza', n: 'Belleza', dir: 'max', color: COL.gente, u: '0–1', honesto: 'Los pesos son una decisión nuestra y el usuario los mueve' },
  { id: 'costo', n: 'Costo', dir: 'min', color: COL.ciudad, u: 'UF', honesto: 'Cuántos costos tienen fuente chilena y cuántos son conversiones' },
  { id: 'superficie', n: 'Superficie útil', dir: 'max', color: COL.ciudad, u: 'm²', honesto: 'Modos 2 y 3' },
];
const RANURAS: Ranura[] = ['calles', 'arboles_vereda', 'edificios', 'fachadas', 'techos', 'volumen', 'suelo', 'programa'];   // volumen: Edificio → Optimizar (U)
const REGLAS: Record<string, string> = {
  normativa: 'Normativa PRC + OGUC', ruta_accesible: 'Primero la ruta accesible (CESFAM, paradero, plaza)', accesibilidad_oguc_2_2_8: 'Vereda libre ≥ 1,20 m (OGUC 2.2.8)', solo_nativas: 'Solo nativas',
  no_empeorar_acceso: 'Ningún tramo empeora', termica_ds15: 'Aislación térmica (DS 15)', norma_luminica: 'Norma lumínica (cielos oscuros)',
  humedales_urbanos: 'Respeta humedales urbanos (Ley 21.202)', alerta_seia: 'Aviso si requiere evaluación ambiental (SEIA)', programa: 'Cumplir el programa',
};
/** Nombre humano de una regla: nunca el id interno (QA2). */
const nombreRegla = (id: string) => REGLAS[id] ?? (id.charAt(0).toUpperCase() + id.slice(1)).replace(/_/g, ' ');
const OP: Record<string, string> = { '<=': '≤', '>=': '≥', '<': '<', '>': '>', '==': '=' };
const PIEZA: Record<string, string> = { casa: 'casas', parque: 'parque', edificio: 'edificio' };

// ---------------------------------------------------------------- render principal
export function render(root: HTMLElement, s: EstadoNeteo, a: Acciones) {
  const modoH = `<div class="seg ne-modos" role="tablist" aria-label="Modo">${MODOS.map((m) => `<button role="tab" aria-selected="${m.id === s.modo}" data-modo="${m.id}" class="${m.id === s.modo ? 'on' : ''}"><b>${m.n}</b><small>${m.q}</small></button>`).join('')}</div>`;
  const escH = `<div class="ne-escena"><div><span class="mono ne-k">ESCENA</span> <b>${esc(s.escena.nombre)}</b><div class="ne-dim">${esc(s.escena.lugar)}</div>
      ${s.escena.respaldo ? `<div class="ne-pre-l">${esc(s.escena.respaldo)}</div>` : ''}</div>
      <button class="btn sec2" data-a="ir" title="Lleva la cámara a la escena de demostración de este modo">Ir a la escena</button></div>`;
  const pasos: [Vista, string][] = [['encargo', 'Encargo'], ['alternativas', 'Alternativas'], ['detalle', 'Detalle']];
  const encH = s.encargos.length > 1 ? `<div class="ne-k mono">Encargo de ejemplo</div><div class="seg ne-encargos" role="group" aria-label="Encargo de demostración">${s.encargos.map((e) => `<button data-encargo="${esc(e.id)}" class="${e.id === s.encargo ? 'on' : ''}" aria-pressed="${e.id === s.encargo}">${esc(e.n)}</button>`).join('')}</div>` : '';
  const navH = `<nav class="ne-pasos">${pasos.map(([v, n], i) => `<button data-vista="${v}" class="${s.vista === v ? 'on' : ''}" ${v !== 'encargo' && !s.fins.length && !(v === 'alternativas' && s.corrida) ? 'disabled' : ''}><i>${i + 1}</i>${n}</button>`).join('')}</nav>`;
  const demo = !!(window as any).__neteoDemo?.();
  const motorH = s.motor === 'listo' || demo ? '' : s.motor === 'cargando' ? `<div class="nx-cargando ne-motor"><i class="nx-spin"></i><span>Preparando el motor para esta escena…</span></div>`
    : (s as any).viva ? `<div class="nx-aviso error ne-motor"><b>No se puede netear esta selección</b><span>El motor en vivo no respondió${s.motorMsg ? ` (${esc(s.motorMsg)})` : ''}.</span><button class="nx-btn sec" data-a="reintentar-motor">Reintentar</button></div>`
    : `<div class="nx-aviso info ne-motor"><span>${s.motor === 'ausente' ? 'El motor en vivo no está disponible: se muestra la corrida ya calculada de esta escena.' : s.motorMsg?.startsWith('sin respuesta') ? `El motor en vivo tardó más de ${esc(s.motorMsg.replace(/\D+/g, ''))} s: se muestra la corrida ya calculada de esta escena.` : `El motor falló (${esc(s.motorMsg ?? '')}): se muestra la corrida ya calculada de esta escena.`}</span></div>`;
  let cuerpo = '';
  if (s.vista === 'encargo') cuerpo = lineaBaseHTML(s) + encargoHTML(s);
  else if (s.vista === 'alternativas') cuerpo = alternativasHTML(s);
  else cuerpo = detalleHTML(s);
  // F10 (V3): al reemplazar el HTML con el encargo enfocado, el blur dispara «change» → interpretar → repintar dentro del mismo
  // innerHTML (NotFoundError «node to be removed is no longer a child»): se suelta el handler antes de reemplazar
  root.querySelectorAll<HTMLTextAreaElement>('.ne-frase').forEach((t) => (t.onchange = null));
  root.innerHTML = `<div class="neteo" data-estado="${s.vista}">${modoH}${escH}${encH}${navH}${motorH}${s.trabajando ? `<div class="nx-cargando ne-motor"><i class="nx-spin"></i><span>${esc(s.trabajando)}</span></div>` : ''}<div class="ne-cuerpo">${cuerpo}</div>
    <p class="ne-sr" aria-live="polite">${esc(resumenTexto(s))}</p></div>`;
  enlazar(root, s, a);
}

/** Piezas montables por paso (para el stepper de U): cada una dibuja solo su parte, con los mismos eventos. */
export type Parte = 'encargo' | 'alternativas' | 'ficha' | 'lineaBase';
export function renderParte(el: HTMLElement, parte: Parte, s: EstadoNeteo, a: Acciones) {
  const html = parte === 'encargo' ? encargoHTML(s) : parte === 'alternativas' ? alternativasHTML(s) : parte === 'ficha' ? detalleHTML(s) : lineaBaseHTML(s);
  el.querySelectorAll<HTMLTextAreaElement>('.ne-frase').forEach((t) => (t.onchange = null));   // F10: ver render()
  el.innerHTML = `<div class="neteo" data-estado="${parte}">${html}</div>`;
  enlazar(el, s, a);
}

/** Resumen textual de la vista (V6: accesibilidad de la propia app; lo leen los lectores de pantalla). */
export function resumenTexto(s: EstadoNeteo): string {
  const m = MODOS.find((x) => x.id === s.modo)!.n;
  if (s.vista === 'encargo') return `Modo ${m}. Escena ${s.escena.nombre}. ${s.R.restricciones.length} restricciones y ${s.R.objetivos.length} objetivos. Botón NETEAR.`;
  if (s.vista === 'alternativas') return `${Math.min(3, s.fins.length)} alternativas. ${s.corrida ? s.corrida.evals + ' propuestas evaluadas.' : ''}`;
  const f = s.fins[s.elegida]; return f ? `Detalle de la alternativa ${f.etiqueta}.` : '';
}

// ---------------------------------------------------------------- Línea base (R5 del guion: C1–C4)
/** C4 del guion: Precenso INE 2011 (GORE RM) cruzado con las manzanas del Censo 2024 (investigacion/accesschile/B_edificios_calles_inversion.md). */
const C4 = { valor: '1,1 M', texto: 'personas en la RM viven en manzanas con veredas malas o sin vereda', fuente: 'Precenso INE 2011 (GORE RM) × Censo 2024: 809 mil en veredas malas + 289 mil sin vereda · medido, dato de 2011' };
export function lineaBaseHTML(s: EstadoNeteo): string {
  const lb = s.lineaBase; if (!lb) return '';
  const v = (o: any) => (o == null ? null : typeof o.valor === 'object' && o.valor ? o.valor.media ?? null : o.valor);
  const k = (o: any, n: string, u = '') => {
    const x = v(o); if (x == null) return '';
    return `<div class="kpi" title="${esc(o.fuente ?? '')}"><div class="v">${Number(x).toLocaleString('es-CL', { maximumFractionDigits: 1 })}${u ? `<small> ${esc(u)}</small>` : ''}</div><div class="l">${esc(n)} <span class="chip ${esc(o.confianza ?? '')}">${esc(o.confianza ?? '')}</span></div></div>`;
  };
  const P = lb.poblacion ?? {};
  const ve = lb.veredas_estado_2011;
  const veH = ve?.valor && typeof ve.valor === 'object' ? Object.entries(ve.valor).map(([e, n]) => `${n} ${String(e).toLowerCase()}`).join(' · ') : '';
  const kpis = [k(P.n_per, 'personas'), k(P.n_edad_60_mas, '60 años o más'), k(P.n_dificultad_mover, 'con dificultad para moverse'),
    k(lb.calor?.lst_verano_c, 'superficie en verano', '°C'), k(lb.verde?.copa_pct, 'copa de árboles', '%'), k(P.n_discapacidad, 'con discapacidad')].join('');
  const fuentes = [P.n_per, lb.calor?.lst_verano_c, lb.verde?.copa_pct, ve].filter(Boolean).map((o: any) => `<li>${esc(o.fuente ?? '')} · ${esc(o.confianza ?? '')}</li>`).join('');
  return `<section class="ne-lb" aria-label="Línea base"><div class="mono ne-k">LÍNEA BASE · HOY</div><div class="kpis">${kpis}</div>
    ${veH ? `<div class="ne-dim">Veredas en 2011 (manzanas): ${esc(veH)}</div>` : ''}
    <div class="ne-lb-rm" title="${esc(C4.fuente)}"><b>${C4.valor}</b> ${esc(C4.texto)} <span class="chip medido">2011</span></div>
    <details class="metodo"><summary>ⓘ Fuentes</summary><ul class="lst">${fuentes}<li>${esc(C4.fuente)}</li></ul></details></section>`;
}

/** Encabezado de un paso: qué hacer y una línea de ayuda. */
export const cabPaso = (t: string, p: string) => `<header class="nx-paso"><h3>${t}</h3><p>${p}</p></header>`;
const seccion = (k: string, cuerpo: string, extra = '') => `<section class="nx-sec"><div class="ne-k">${k}${extra}</div>${cuerpo}</section>`;
const RANURA_N: Record<string, string> = { calles: 'Calles', arboles_vereda: 'Árboles en veredas', edificios: 'Edificios', fachadas: 'Fachadas', techos: 'Techos', volumen: 'Volumen', suelo: 'Suelo', programa: 'Programa' };

// ---------------------------------------------------------------- Encargo
function chipR(r: Restriccion, i: number, s: EstadoNeteo): string {
  if ('regla' in r) {
    const fija = r.regla === 'normativa';
    return `<span class="ne-chip duro ${fija ? 'fijo' : ''}">${esc(nombreRegla(r.regla))}${fija ? ' <span aria-label="no se puede quitar">🔒</span>' : `<button class="x" data-quitar="${i}" aria-label="Quitar">×</button>`}</span>`;
  }
  const d = METR[r.metrica]; const nom = d?.n ?? r.metrica; const u = d?.u ?? '';
  if (r.op === 'entre') return `<span class="ne-chip duro">${esc(nom)} <input type="number" data-r="${i}" data-k="min" value="${r.min}" aria-label="${esc(nom)} mínimo">–<input type="number" data-r="${i}" data-k="max" value="${r.max}" aria-label="${esc(nom)} máximo"> ${esc(u)}<button class="x" data-quitar="${i}" aria-label="Quitar">×</button></span>`;
  if ('relativo_a' in r) {
    const ref = r.relativo_a === 'base' ? (s.modo === 'reestructurar' ? 'la de hoy' : 'la del proyecto') : r.relativo_a === 'X' ? ((s.R.referencias as any)?.X?.tipo === 'edificio' ? 'renovar el edificio' : `repavimentar${s.escena.X ? ` (${(s as any).viva ? fmtUF(s.escena.X) : fmt(s.escena.X)} UF)` : ''}`) : r.relativo_a;
    const f = r.factor ?? 1;
    return `<span class="ne-chip duro" title="${esc(r.nota ?? '')}">${esc(nom)} ${OP[r.op] ?? r.op} ${f !== 1 ? `${fmt(f)} × ` : ''}${esc(ref)}${r.tol ? ` <span class="ne-dim">± ${fmt(r.tol * 100)} %${(s as any).viva && r.relativo_a === 'X' && r.metrica === 'costo.capex_uf' && s.escena.X ? ` · hasta ${fmtUF(s.escena.X * f * (1 + r.tol))} UF` : ''}</span>` : ''}<button class="x" data-quitar="${i}" aria-label="Quitar">×</button></span>`;
  }
  return `<span class="ne-chip duro">${esc(nom)} ${OP[r.op] ?? r.op} <input type="number" data-r="${i}" data-k="valor" value="${r.valor}" aria-label="${esc(nom)}"> ${esc(u)}<button class="x" data-quitar="${i}" aria-label="Quitar">×</button></span>`;
}
function programaHTML(s: EstadoNeteo): string {
  const P = s.R.programa ?? [];
  const filas = P.map((p, i) => {
    const c = p.caracteristicas; const inp = (k: string, v: unknown, w = 3) => `<input type="number" data-p="${i}" data-k="${k}" value="${v ?? ''}" style="width:${w + 1.4}ch" aria-label="${esc(p.pieza)} ${k}">`;
    if (p.pieza === 'casa') return `<span class="ne-chip prog">${inp('cantidad', p.cantidad, 2)} casas · ${inp('pisos', c.pisos, 1)} pisos · ${inp('m2', c.m2, 3)} m² · patio ≥ ${inp('patio_min_m2', c.patio_min_m2, 2)} m²<button class="x" data-quitarp="${i}" aria-label="Quitar">×</button></span>`;
    if (p.pieza === 'parque') return `<span class="ne-chip prog">Parque ≥ ${inp('m2_min', c.m2_min, 4)} m²<button class="x" data-quitarp="${i}" aria-label="Quitar">×</button></span>`;
    return `<span class="ne-chip prog">${inp('cantidad', p.cantidad, 1)} ${esc(PIEZA[p.pieza] ?? p.pieza)} ${esc(String(c.uso ?? ''))} · ${inp('m2', c.m2, 4)} m²<button class="x" data-quitarp="${i}" aria-label="Quitar">×</button></span>`;
  }).join('');
  return seccion('Programa', `<div class="ne-chips">${filas}
    <button class="ne-chip mas" data-addp="casa">+ casas</button><button class="ne-chip mas" data-addp="parque">+ parque</button><button class="ne-chip mas" data-addp="edificio">+ equipamiento</button></div>
    ${s.escena.normaAviso ? `<div class="nx-aviso error" style="margin-top:12px"><span>${esc(s.escena.normaAviso)}</span></div>` : ''}`);
}
function objetivosHTML(s: EstadoNeteo): string {
  const sel = new Map(s.R.objetivos.map((o, i) => [o.id, { o, i }]));
  const lleno = s.R.objetivos.length >= 4;
  const fila = (d: (typeof OBJETIVOS)[number]) => {
    const x = sel.get(d.id); const on = !!x; const o = x?.o;
    const cmp = on && (d.id === 'captura_co2' || d.id === 'produccion_o2') ? comparadorHTML(d.id, s.coef, null) : '';
    return `<li class="ne-obj ${on ? 'on' : ''} ${cmp ? 'con-cmp' : ''}" style="--c:${d.color}">
      <label><input type="checkbox" data-obj="${d.id}" ${on ? 'checked' : ''} ${!on && lleno ? 'disabled' : ''}><span>${esc(d.n)}</span></label>
      ${on ? `<button class="ne-dir" data-dir="${d.id}" aria-label="Dirección: ${o!.dir === 'min' ? 'minimizar' : 'maximizar'}" title="Cambiar dirección">${o!.dir === 'min' ? '↓ min' : '↑ max'}</button>
        <input type="range" min="1" max="5" step="1" value="${o!.peso}" data-peso="${d.id}" aria-label="Peso de ${esc(d.n)}"><output>${o!.peso}</output>` : `<span class="ne-dim ne-u">${esc(d.u)}</span>`}
      <span class="ne-i" title="${esc(d.honesto)}" aria-label="${esc(d.honesto)}">ⓘ</span>${cmp}</li>`;
  };
  const elegidos = OBJETIVOS.filter((d) => sel.has(d.id)).map(fila).join('');
  const otros = OBJETIVOS.filter((d) => !sel.has(d.id));
  return seccion('Qué mejorar', `${elegidos ? `<ul class="ne-objs">${elegidos}</ul>` : '<div class="ne-dim">Sin objetivos: elige al menos uno.</div>'}
    <details class="nx-det ne-objs-mas"><summary>${lleno ? 'Ver los demás objetivos (máximo 4)' : 'Agregar otro objetivo'}<small>${otros.length}</small></summary><ul class="ne-objs nx-det-c">${otros.map(fila).join('')}</ul></details>`,
    ` <span class="ne-dim">· hasta 4</span>`);
}
function encargoHTML(s: EstadoNeteo): string {
  const mut = new Set(s.R.mutable);
  const ranH = RANURAS.filter((r) => s.modo === 'armar' || r !== 'programa').map((r) => `<button class="ne-ran ${mut.has(r) ? 'on' : ''}" data-ran="${r}" aria-pressed="${mut.has(r)}" title="${mut.has(r) ? 'Se puede cambiar: toca para fijarlo' : 'Fijo: toca para permitir cambiarlo'}"><i aria-hidden="true">${mut.has(r) ? '✓' : '🔒'}</i>${RANURA_N[r] ?? r}</button>`).join('');
  const chips = s.R.restricciones.map((r, i) => chipR(r, i, s)).join('');
  const sinInt = s.sinInterpretar.map((t) => `<span class="ne-chip gris" title="Esta parte del encargo no se tradujo a una regla: ajústala con los controles">No entendí: «${esc(t)}»</span>`).join('');
  // F3 (QA3 B2/G1): error del IFC a la vista con «Elegir otro archivo»; mientras se ubica, el único Netear es el de la tarjeta del mapa
  const ifcErr = s.ifcError ? `<div class="ne-ifc-err" role="alert" style="border:1px solid #e0705a;background:rgba(224,112,90,.12);border-radius:8px;padding:10px 12px;margin-top:8px"><b>No se pudo leer el IFC.</b><div style="margin:4px 0 8px">${esc(s.ifcError)}</div><label class="ne-ifc"><input type="file" accept=".ifc" data-ifc hidden><span class="nx-btn" role="button" tabindex="0">Elegir otro archivo</span></label><div class="ne-dim" style="margin-top:6px">No se optimiza nada hasta que subas un IFC válido.</div></div>` : '';
  const ifcPend = s.ifcPendiente ? `<div class="ne-ifc-pend" role="status" style="border:1px solid var(--line,#3a3a48);border-radius:8px;padding:10px 12px;margin-top:8px"><b>${esc(s.ifcPendiente)} leído.</b> Ubícalo en la tarjeta del mapa y pulsa <b>«Netear este proyecto»</b>.</div>` : '';
  const ifcH = s.modo === 'optimizar' ? (s.ifcError ? ifcErr : `<label class="ne-ifc"><input type="file" accept=".ifc,.json" data-ifc hidden><span class="nx-btn sec" role="button" tabindex="0">${s.ifcNombre ? '↻ ' + esc(s.ifcNombre) : '↑ Subir IFC'}</span><span class="ne-dim">${s.ifcNombre ? `Se optimiza el modelo IFC ${esc(s.ifcNombre)}` : 'Opcional: sin IFC se usa el edificio del mapa'}</span></label>${ifcPend}`) : '';
  const listo = (!!s.base || s.motor !== 'listo') && !s.ifcError && !s.ifcPendiente;
  return `${cabPaso('Escribe el encargo', 'Di qué quieres lograr y qué no se toca. Puedes afinarlo con los controles de abajo.')}
    ${seccion('El encargo', `<textarea class="ne-frase" rows="3" aria-label="Encargo en palabras" placeholder="Qué quieres y qué no se toca">${esc(s.texto)}</textarea>${ifcH}`)}
    ${seccion('Qué se puede cambiar', `<div class="ne-rans">${ranH}</div>`)}
    ${seccion('Reglas que debe cumplir', `<div class="ne-chips">${chips}${sinInt}</div>`)}
    ${s.modo === 'armar' ? programaHTML(s) : ''}
    ${objetivosHTML(s)}
    <div class="nx-pie col">${s.ifcError || s.ifcPendiente ? '' : `<button class="ne-netear" data-a="netear" ${listo ? '' : 'disabled'}>Netear →</button>`}
    <div class="ne-meta">${(window as any).__neteoDemo?.() ? '20.000 combinaciones · 3 mejores' : s.motor === 'listo' ? 'Prueba unas 20.000 combinaciones y deja las 3 mejores · Ctrl+Enter' : 'Usa la corrida ya calculada · 3 alternativas'}</div></div>`;
}

// ---------------------------------------------------------------- Alternativas
const LETRA = ['A', 'B', 'C'];
function cifrasDe(f: FinVista, objs: Objetivo[]): string[] {
  // R4 del guion: primero las métricas del evaluador completo (las mismas de la ficha: UTCI de la vereda, no la superficie)
  const ev = f.ev?.metricas ?? {};
  const hay = (id: string) => ev[id] != null || (!f.ev && f.sus[id] != null);
  const ids: string[] = [];
  for (const o of objs) for (const id of METRICA_DE[o.id] ?? []) if (hay(id) && !ids.includes(id)) { ids.push(id); break; }
  for (const id of ['acceso.personas', 'calor.utci_vereda_c', 'calor.dlst_c', 'carbono.neto_30a_t', 'proto.co2_neto_t_anio', 'proto.especies_nativas', 'agua.riego_verano_m3'])
    if (ids.length < 3 && hay(id) && !ids.includes(id)) ids.push(id);
  return ids.slice(0, 3);
}
/** Etiquetas cortas para las tarjetas (QA6 B14); la ficha usa el nombre largo. */
const CORTO: Record<string, string> = { 'acceso.personas': 'Personas con ruta', 'calor.utci_vereda_c': 'Calor vereda (UTCI)', 'calor.dlst_c': 'Temp. superficie (LST)',
  'calor.dt_c': 'Temp. superficie (LST)', 'carbono.neto_30a_t': 'Carbono 30 años', 'calor.sombra_vereda_frac': 'Vereda en sombra', 'agua.riego_verano_m3': 'Riego verano' };
/** FIN · cifras de la tarjeta con plan del edificio (Edificio → Optimizar): las de la estrategia del plan de MV, nunca métricas de
 *  calle (calor de vereda, personas con ruta) que no aplican a un edificio, y nunca una cifra en 0. Orden según la estrategia. */
function cifrasPlan(p: any, objs?: Objetivo[]): string {
  return cifrasPlanDatos(p, 3, objs).map(([v, l, tt]) => `<div title="${esc(tt)}"><b>${v}</b><small>${esc(l)}</small></div>`).join('');
}
/** Las cifras de cifrasPlan como [valor, rótulo, explicación], en el orden de la estrategia (INM las reutiliza en «Mirar desde aquí»). */
export function cifrasPlanDatos(p: any, max = 3, objs?: Objetivo[]): [string, string, string][] {
  const t = p?.totales ?? {}; const items: any[] = p?.items ?? [];
  const n = (x: number, d = 0) => x.toLocaleString('es-CL', { maximumFractionDigits: d, minimumFractionDigits: 0 });
  const kwh = (t.kwh_e ?? 0) + (t.kwh_t ?? 0); const dT = Math.max(0, ...items.map((x) => Number(x.dT_c) || 0));
  const c: Record<string, [string, string, string] | null> = {
    carbono: Math.abs(t.co2_30a_t ?? 0) >= 0.05 ? [`${t.co2_30a_t <= 0 ? '−' : '+'}${n(Math.abs(t.co2_30a_t), Math.abs(t.co2_30a_t) < 10 ? 1 : 0)}`, 'Carbono 30 años · t CO₂e', 'Emisiones evitadas en 30 años, incluido el carbono de la obra'] : null,
    energia: kwh >= 50 ? [n(Math.round(kwh / 10) * 10), 'Energía · kWh/año', 'Electricidad generada o ahorrada más calor ahorrado, por año'] : null,
    agua: (t.agua_m3 ?? 0) >= 1 ? [n(t.agua_m3), 'Agua · m³/año', 'Agua de red ahorrada o lluvia retenida por año'] : null,
    temp: dT >= 0.5 ? [`−${n(dT, 0)}`, 'Superficie más fresca · °C', 'Baja de temperatura de la fachada o del techo intervenido en verano'] : null,
    verde: (t.verde_m2 ?? 0) >= 1 ? [n(t.verde_m2), 'Verde nuevo · m²', 'Superficie vegetal nueva en techo, fachada o vereda'] : null,
  };
  const orden: Record<string, string[]> = { energia: ['energia', 'carbono', 'temp', 'agua', 'verde'], envolvente: ['energia', 'temp', 'carbono', 'agua', 'verde'],
    clima_verde: ['temp', 'verde', 'carbono', 'agua', 'energia'], agua_calle: ['agua', 'verde', 'temp', 'carbono', 'energia'], bajo_costo: ['energia', 'carbono', 'temp', 'agua', 'verde'] };
  // ENC: primero las cifras de los objetivos del encargo, por peso (calor en la vereda → superficie más fresca en un edificio;
  // captura de CO₂ → verde nuevo, que es lo que captura; carbono → carbono 30 años); después el orden de la estrategia
  const CIFRA_DE: Partial<Record<string, string[]>> = { calor: ['temp', 'verde'], carbono_neto_30a: ['carbono', 'energia'], evitar_cemento: ['carbono'], captura_co2: ['verde', 'carbono'],
    produccion_o2: ['verde'], biodiversidad: ['verde'], agua: ['agua'], agua_riego: ['agua'], belleza: ['verde'], transformacion: ['verde', 'temp'] };
  const pri: string[] = [];
  for (const o of [...(objs ?? [])].sort((a, b) => b.peso - a.peso)) for (const k of CIFRA_DE[o.id] ?? []) if (c[k] && !pri.includes(k)) { pri.push(k); break; }
  const ord = [...pri, ...(orden[p?.estrategia] ?? orden.energia).filter((k) => !pri.includes(k))];
  return ord.map((k) => c[k]).filter((x): x is [string, string, string] => !!x).slice(0, max);
}
function tarjetaHTML(f: FinVista, i: number, s: EstadoNeteo): string {
  const plan: any = (f as any).plan;
  if (plan?.items?.length) {
    const capexP = f.ev?.metricas?.['costo.capex_uf']?.propuesta.central ?? f.sus['costo.capex_uf'] ?? plan.totales?.costo_uf;
    return `<button class="ne-card ${i === s.elegida ? 'on' : ''}" data-elegir="${i}" aria-pressed="${i === s.elegida}">
    <div class="ne-card-h"><span>${LETRA[i]} · ${esc(plan.nombre ?? f.etiqueta)}</span>${capexP != null ? `<span class="ne-capex">${fmtUF(capexP)} UF</span>` : ''}</div>
    ${plan.lema ? `<div class="ne-card-lema">${esc(plan.lema)}</div>` : ''}
    <div class="ne-cifras">${cifrasPlan(plan, s.R.objetivos)}</div>
    <div class="ne-card-p">${f.cumple ? '<span class="ok">✓ Cumple el encargo</span>' : '<span class="no">✕ No cumple</span>'}<span class="ne-dim">${plan.items.length} intervenciones</span><span class="ne-ver">Ficha ›</span></div></button>`;
  }
  const ids = cifrasDe(f, s.R.objetivos);
  // R3: las mismas cifras que la ficha (evaluador completo); si no hay, se rotula "estimación rápida"
  const evm = f.ev?.metricas ?? {};
  const cif = ids.map((id) => {
    const m = evm[id]; const b = f.base[id]; const v = f.sus[id]; const d = METR[id];
    const frac = esFrac(id, m?.unidad);
    const u = frac ? 'pp' : (d?.u ?? m?.unidad ?? '');
    const nom = CORTO[id] ?? d?.n ?? m?.nombre ?? id;
    if (m) return `<div title="${esc(d?.n ?? m.nombre)}"><b>${fmtM(id, m.delta.central, true)}</b><small>${esc(nom)}${u ? ' · ' + esc(u) : ''}</small></div>`;
    const delta = b != null && d && !id.startsWith('proto.') ? v - b : null;
    const val = delta != null ? fmtM(id, delta, true) : fmtM(id, v, !!d?.signo);
    return `<div title="${esc(d?.n ?? id)}"><b>${val}</b><small>${esc(nom)}${u ? ' · ' + esc(u) : ''}</small></div>`;
  }).join('');
  const rapida = ids.some((id) => !evm[id]);
  const capex = evm['costo.capex_uf']?.propuesta.central ?? f.sus['costo.capex_uf'];
  return `<button class="ne-card ${i === s.elegida ? 'on' : ''}" data-elegir="${i}" aria-pressed="${i === s.elegida}">
    <div class="ne-card-h"><span>${LETRA[i]} · ${esc(f.etiqueta.replace(/_/g, ' ').replace(/^./, (c: string) => c.toUpperCase()))}</span>${capex != null ? `<span class="ne-capex">${fmtUF(capex)} UF</span>` : ''}</div>
    <div class="ne-cifras">${cif}</div>
    <div class="ne-card-p">${f.cumple ? '<span class="ok">✓ Cumple el encargo</span>' : '<span class="no">✕ No cumple</span>'}${rapida ? '<span class="ne-rapida" title="Cifras del sustituto rápido; la ficha trae el evaluador completo">· cifra rápida: abre la ficha para la final</span>' : ''}<span class="ne-ver">Ficha ›</span></div></button>`;
}
/** Inversión exacta con separador de miles, redondeada hacia abajo: nunca parece pasarse del tope (QA2). */
export const fmtUF = (x: number) => Math.floor(x).toLocaleString('es-CL');
const runH = (c: Corrida) => `<span><b>${c.evals.toLocaleString('es-CL')}</b> evaluadas</span><span><b>${c.celdas.toLocaleString('es-CL')}</b> tipos de propuesta</span><span>${c.fin ? `<b>${((c.fin - c.t0) / 1000).toLocaleString('es-CL', { maximumFractionDigits: 1 })} s</b> desde el clic` : 'buscando…'}</span>`;
const progresoH = (c: Corrida) => `<b>${c.evals.toLocaleString('es-CL')}</b> combinaciones probadas${c.total ? ` de ${c.total.toLocaleString('es-CL')}` : ''}`;
/** Lee un límite de violaciones() ("∞", "-∞" o número). */
const lim = (x: string) => (x.trim() === '∞' ? Infinity : x.trim() === '-∞' ? -Infinity : Number(x));
/** Traduce un aviso del motor ("costo.capex_uf = 5397 fuera de [11883, 12368]") a lenguaje humano. */
export function humanizar(a: string): { t: string; presupuesto?: boolean } {
  const m = /^([\w.]+) = (-?[\d.]+) fuera de \[([^,]+), ([^\]]+)\]/.exec(a.trim());
  if (!m) return { t: a.charAt(0).toUpperCase() + a.slice(1) };
  const id = m[1], v = Number(m[2]), lo = lim(m[3]), hi = lim(m[4]);
  const d = METR[id]; const u = d?.u ?? ''; const N = (x: number) => `${fmt(x)}${u ? ' ' + u : ''}`;
  const rango = lo === -Infinity ? `como máximo ${N(hi)}` : hi === Infinity ? `al menos ${N(lo)}` : `entre ${N(lo)} y ${N(hi)}`;
  if (id === 'costo.capex_uf') return v < lo
    ? { t: `Con este presupuesto no hay propuestas: las intervenciones posibles cuestan ${N(v)} y el encargo pide gastar ${rango}.`, presupuesto: true }
    : { t: `Ninguna propuesta cabe en el presupuesto: la más barata cuesta ${N(v)} y el encargo permite ${rango}.`, presupuesto: true };
  return { t: `${d?.n ?? id}: la mejor propuesta llega a ${N(v)} y el encargo pide ${rango}.` };
}
/** Avisos del motor en lenguaje humano: traduce las violaciones ("costo.capex_uf = 2301 fuera de [2305, 2400]") dentro de la frase. */
export function avisoHumano(a: string): string {
  const N = (x: number) => Math.round(x).toLocaleString('es-CL');
  return a.replace(/([\w.]+) = (-?[\d.]+) fuera de \[([^,\]]+), ([^\]]+)\]/g, (_m, id: string, v: string, lo: string, hi: string) => {
    const d = METR[id]; const u = d?.u ? ' ' + d.u : ''; const L = lim(lo), H = lim(hi);
    const rango = L === -Infinity ? `como máximo ${N(H)}${u}` : H === Infinity ? `al menos ${N(L)}${u}` : `${N(L)}–${N(H)}${u}`;
    return `${d?.n ?? id} quedó en ${N(Number(v))}${u}, fuera del rango pedido (${rango})`;
  }).replace(/^./, (c) => c.toUpperCase());
}
/** Avisos técnicos que no se muestran en pantalla (o van a ⓘ): no son decisiones para quien mira la demo. */
export const avisoVisible = (a: string) => !/^PV descontado por sombra de vecinos/.test(a) && !/asociación, no causa/.test(a);
function detallesBusqueda(s: EstadoNeteo, abierto = false): string {
  const c = s.corrida; if (!c) return '';
  const tecnicos = s.avisos.filter((x) => !/^Ninguna propuesta cumple/.test(x) && avisoVisible(x));
  return `<details class="nx-det ne-busqueda" ${abierto ? 'open' : ''}><summary>Detalles de la búsqueda<small>${c.evals.toLocaleString('es-CL')}</small></summary><div class="nx-det-c">
    <div class="ne-run mono">${runH(c)}</div>
    ${c.origen === 'precalculado' ? '<div class="ne-nota">Repetición de la corrida ya calculada (sin red ni motor en vivo).</div>' : ''}
    <div class="ne-graf"><figure class="ne-elites" aria-label="Mapa de élites"><div class="ne-svg">${elitesSVG(s)}</div><figcaption>Tipos de propuesta: cada celda es una forma distinta de resolver el encargo</figcaption></figure>
      <figure class="ne-pareto" aria-label="Mejores compromisos"><div class="ne-svg">${paretoSVG(s)}</div><figcaption>Mejores compromisos <span class="ne-i" tabindex="0" title="La línea une las propuestas que no se pueden mejorar en un objetivo sin empeorar otro (o sin gastar más)">ⓘ</span></figcaption></figure></div>
    ${s.descartadas ? `<div class="ne-nota">${s.descartadas.toLocaleString('es-CL')} propuestas descartadas por no cumplir las reglas del encargo.</div>` : ''}
    ${tecnicos.length ? `<div class="ne-k" style="margin-top:12px">Avisos del motor</div><ul class="ne-avisos">${tecnicos.map((x) => `<li>${esc(supuestoHumano(x) ?? sinJerga(avisoHumano(x)))}</li>`).join('')}</ul>` : ''}
  </div></details>`;
}
function alternativasHTML(s: EstadoNeteo): string {
  const c = s.corrida;
  if (!c) return `${cabPaso('Aún no hay propuestas', 'Escribe el encargo y netea para que el motor busque alternativas.')}
    <div class="nx-pie"><button class="nx-btn" data-a="ajustar">← Ir al encargo</button></div>`;
  if (!s.fins.length && !c.fin) return `${cabPaso('Buscando propuestas', 'El motor combina fachadas, techos y suelo dentro de las reglas del encargo. Toma unos segundos.')}
    <div class="nx-cargando"><i class="nx-spin"></i><span class="ne-progreso">${progresoH(c)}</span></div>${detallesBusqueda(s)}`;
  if (!s.fins.length) {
    const motivos = s.avisos.filter((x) => !/^Ninguna propuesta cumple/.test(x)).map(humanizar);
    const pres = motivos.some((m) => m.presupuesto);
    const error = s.avisos.some((x) => /falló|no se pudo|no quedó listo/i.test(x));
    return `${cabPaso(error ? 'No se pudo netear' : 'No hay propuestas con este encargo', error ? 'El motor no terminó la búsqueda en esta selección.' : 'Ninguna combinación cumple todas las reglas. Ajusta el encargo y vuelve a netear.')}
      <div class="nx-aviso ${error ? 'error' : ''}">${motivos.length ? (motivos.length === 1 ? `<span>${esc(motivos[0].t)}</span>` : `<ul>${motivos.slice(0, 3).map((m) => `<li>${esc(m.t)}</li>`).join('')}</ul>`) : '<span>Ninguna propuesta cumple las reglas del encargo.</span>'}
        <div class="nx-acc"><button class="nx-btn" data-a="ajustar">${pres ? 'Ajustar presupuesto' : 'Ajustar el encargo'}</button></div></div>
      ${detallesBusqueda(s)}`;
  }
  const cards = s.fins.slice(0, 3).map((f, i) => tarjetaHTML(f, i, s)).join('');
  const nAlt = Math.min(3, s.fins.length);
  const mejores = nAlt === 1 ? 'La mejor' : `Las ${nAlt} mejores`;
  return `${cabPaso('Elige una alternativa', `${mejores} de ${c.evals.toLocaleString('es-CL')} combinaciones. Toca ${nAlt === 1 ? 'la tarjeta' : 'una'} para ver su ficha completa.`)}
    <div class="ne-cards">${cards}</div>
    ${detallesBusqueda(s)}
    ${accionesH(s)}`;
}
const accionesH = (_s: EstadoNeteo) => `<div class="nx-pie ne-acc"><button class="nx-btn" data-a="comparar">Comparar →</button><button class="nx-btn sec ne-mirar" data-a="mirar" title="Entrar a la calle y mirar la propuesta en 3D">Mirar desde aquí</button>${_s.modo === 'optimizar' && _s.escenaRes ? '<button class="nx-btn sec" data-a="bim" title="El edificio con esta propuesta en BIM 3D realista, con materiales y carbono incorporado (zeb)">Ver en BIM 3D</button>' : ''}</div>`;
/** BIM 06-12: Optimizar → Ver en BIM 3D, con la alternativa elegida (zeb/neteo_bim.ts). */
const verEnBim = (s: EstadoNeteo) => { const f: any = s.fins[s.elegida]; if (!s.escenaRes || !f) return;
  import('../zeb/neteo_bim').then((z) => z.abrirResultadoNeteo((r: string) => '/data/' + r.replace(/^\/+/, ''), { escena: s.escenaRes as any, fin: f, alternativa: f.etiqueta, map: (window as any).__visor?.map })).catch((e) => console.error('[bim]', e)); };

/** Mapa de élites: una celda por nicho; se llena con los mensajes `avance` del Worker. */
export function elitesSVG(s: EstadoNeteo): string {
  const c = s.corrida; const W = 150, H = 150;
  const celdas = c?.mapa ?? [];
  const nb = Math.max(8, ...celdas.map((x) => Math.max(x.celda[0], x.celda[1]) + 1), ...s.fins.map((f) => Math.max(f.celda[0], f.celda[1]) + 1));
  const cw = W / nb, ch = H / nb;
  const apt = celdas.map((x) => x.aptitud); const lo = Math.min(...apt, 0), hi = Math.max(...apt, 1e-9);
  let g = '';
  for (let i = 0; i < nb; i++) for (let j = 0; j < nb; j++) g += `<rect x="${i * cw + 0.5}" y="${H - (j + 1) * ch + 0.5}" width="${cw - 1}" height="${ch - 1}" rx="1.5" fill="rgba(255,255,255,.04)"/>`;
  for (const x of celdas) { const t = (x.aptitud - lo) / (hi - lo || 1); g += `<rect class="ne-cel" x="${x.celda[0] * cw + 0.5}" y="${H - (x.celda[1] + 1) * ch + 0.5}" width="${cw - 1}" height="${ch - 1}" rx="1.5" fill="#a78bfa" fill-opacity="${(0.2 + 0.8 * t).toFixed(2)}"/>`; }
  s.fins.slice(0, 3).forEach((f, i) => { g += `<g><rect x="${f.celda[0] * cw}" y="${H - (f.celda[1] + 1) * ch}" width="${cw}" height="${ch}" rx="2" fill="none" stroke="#fff" stroke-width="1.4"/><text x="${f.celda[0] * cw + cw / 2}" y="${H - f.celda[1] * ch - ch / 2 + 3.5}" text-anchor="middle" font-size="9" fill="#fff" font-family="IBM Plex Mono">${LETRA[i]}</text></g>`; });
  return `<svg viewBox="0 0 ${W} ${H}" class="chart">${g}</svg>`;
}

const RESUMEN_DE: Record<string, keyof CeldaMapa['m']> = {
  'calor.utci_vereda_c': 'utci_vereda_c', 'calor.sombra_vereda_frac': 'sombra_vereda_frac', 'carbono.neto_30a_t': 'carbono_neto_30a_t',
  'agua.neta_m3': 'agua_neta_m3', 'biodiversidad.baf': 'baf', 'acceso.personas': 'acceso_personas',
};
/** Mini-Pareto: inversión (X) contra el primer objetivo con dato (Y). Gris = nichos, lila = frente no dominado, letras = finalistas. */
export function paretoSVG(s: EstadoNeteo): string {
  const W = 180, H = 150, P = 18;
  let yId = '';
  for (const o of s.R.objetivos) { for (const id of METRICA_DE[o.id] ?? []) if (RESUMEN_DE[id] && s.corrida?.mapa.length || s.fins.some((f) => f.sus[id] != null)) { yId = id; break; } if (yId) break; }
  if (!yId) yId = s.fins.some((f) => f.sus['carbono.neto_30a_t'] != null) ? 'carbono.neto_30a_t' : 'proto.co2_neto_t_anio';
  const mejorMayor = METR[yId]?.mejor === 'mayor';
  const pts: { x: number; y: number; k: string }[] = [];
  const rk = RESUMEN_DE[yId];
  if (rk) for (const c of s.corrida?.mapa ?? []) pts.push({ x: c.m.capex_uf, y: c.m[rk], k: 'c' });
  const fin = s.fins.slice(0, 3).map((f, i) => ({ x: f.sus['costo.capex_uf'], y: f.sus[yId], k: LETRA[i] })).filter((p) => Number.isFinite(p.x) && Number.isFinite(p.y));
  const todos = [...pts, ...fin];
  if (!todos.length) return `<svg viewBox="0 0 ${W} ${H}" class="chart"><text x="${W / 2}" y="${H / 2}" text-anchor="middle" font-size="9" fill="#8a869a">aparece con las propuestas</text></svg>`;
  const xs = todos.map((p) => p.x), ys = todos.map((p) => p.y);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  const X = (v: number) => P + ((v - x0) / (x1 - x0 || 1)) * (W - P - 6), Y = (v: number) => H - P - ((v - y0) / (y1 - y0 || 1)) * (H - P - 8);
  // frente no dominado: menos inversión y mejor objetivo
  const ord = [...todos].sort((a, b) => a.x - b.x); const frente: typeof todos = []; let best = mejorMayor ? -Infinity : Infinity;
  for (const p of ord) if (mejorMayor ? p.y > best : p.y < best) { frente.push(p); best = p.y; }
  let g = `<line x1="${P}" y1="${H - P}" x2="${W}" y2="${H - P}" stroke="#333"/><line x1="${P}" y1="0" x2="${P}" y2="${H - P}" stroke="#333"/>`;
  for (const p of pts) g += `<circle cx="${X(p.x).toFixed(1)}" cy="${Y(p.y).toFixed(1)}" r="1.6" fill="#8a869a"/>`;
  if (frente.length > 1) g += `<polyline points="${frente.map((p) => `${X(p.x).toFixed(1)},${Y(p.y).toFixed(1)}`).join(' ')}" fill="none" stroke="#a78bfa" stroke-width="1.4"/>`;
  for (const p of fin) g += `<circle cx="${X(p.x)}" cy="${Y(p.y)}" r="6" fill="#0a0a0e" stroke="#a78bfa"/><text x="${X(p.x)}" y="${Y(p.y) + 3}" text-anchor="middle" font-size="8" fill="#fff" font-family="IBM Plex Mono">${p.k}</text>`;
  g += `<text x="${W}" y="${H - 5}" text-anchor="end" font-size="8.5" fill="#8a869a" font-family="IBM Plex Mono">inversión UF →</text>`;
  g += `<text x="${P + 3}" y="8" font-size="8.5" fill="#8a869a" font-family="IBM Plex Mono">${esc(METR[yId]?.n ?? yId)} ${mejorMayor ? '↑' : '↓'}</text>`;
  return `<svg viewBox="0 0 ${W} ${H}" class="chart">${g}</svg>`;
}

/** Actualización en vivo sin re-dibujar todo el panel (mensajes `avance` cada 250 ms). */
export function pintarAvance(root: HTMLElement, s: EstadoNeteo) {
  const e = root.querySelector('.ne-elites .ne-svg'); if (e) e.innerHTML = elitesSVG(s);
  const p = root.querySelector('.ne-pareto .ne-svg'); if (p) p.innerHTML = paretoSVG(s);
  const r = root.querySelector('.ne-run'); const c = s.corrida;
  if (r && c) r.innerHTML = runH(c);
  const g = root.querySelector('.ne-progreso'); if (g && c) g.innerHTML = progresoH(c);
}

// ---------------------------------------------------------------- Detalle
function detalleHTML(s: EstadoNeteo): string {
  const f = s.fins[s.elegida]; if (!f) return `${cabPaso('Elige una alternativa', 'Vuelve a la lista y toca una tarjeta.')}<div class="nx-pie"><button class="nx-btn" data-vista="alternativas">‹ Alternativas</button></div>`;
  const otras = s.fins.slice(0, 3).map((x, i) => `<button class="${i === s.elegida ? 'on' : ''}" data-elegir-d="${i}" aria-pressed="${i === s.elegida}" aria-label="Alternativa ${LETRA[i]}">${LETRA[i]}</button>`).join('');
  return `<div class="ne-det-h"><button class="nx-btn sec" data-vista="alternativas">‹ Alternativas</button><span class="seg ne-letras" role="group" aria-label="Cambiar de alternativa">${otras}</span></div>
    ${fichaHTML(f, { escena: s.escenaRes, coef: s.coef, objetivos: s.R.objetivos.map((o) => o.id), titulo: `${LETRA[s.elegida]} · ${f.etiqueta}`, asamblea: s.asamblea && s.elegida > 0 ? s.asamblea.replace('<h4>', '<p class="nt-asm-nota">Los vecinos votaron la alternativa A de este encargo.</p><h4>') : s.asamblea })}${accionesH(s)}`;
}

// ---------------------------------------------------------------- eventos
function enlazar(root: HTMLElement, s: EstadoNeteo, a: Acciones) {
  const $$ = <T extends HTMLElement>(q: string) => root.querySelectorAll<T>(q);
  $$('[data-modo]').forEach((b) => (b.onclick = () => a.modo(b.dataset.modo as ModoNeteo)));
  $$('[data-encargo]').forEach((b) => (b.onclick = () => a.encargo(b.dataset.encargo!)));
  $$('[data-vista]').forEach((b) => (b.onclick = () => a.vista(b.dataset.vista as Vista)));
  // con el shell de NETEO (window.__visor.shell) "Comparar" y "Ajustar" mueven el stepper; sin él, la vista del panel
  const sh = () => (window as any).__visor?.shell;
  const comparar = () => { if (sh()?.irPaso) sh().irPaso('comparar'); else a.mirar(); };
  const ajustar = () => { if (sh()?.irPaso && sh().estado?.().modo) sh().irPaso('encargo'); else a.vista('encargo'); };
  $$('[data-a]').forEach((b) => (b.onclick = () => ({ ir: a.irEscena, netear: a.netear, mirar: a.mirar, anim: a.reproducir, comparar, ajustar, bim: () => verEnBim(s), 'reintentar-motor': () => a.reintentarMotor?.() } as Record<string, () => void>)[b.dataset.a!]?.()));
  $$('[data-elegir]').forEach((b) => (b.onclick = () => { a.elegir(Number(b.dataset.elegir)); a.vista('detalle'); }));
  $$('[data-elegir-d]').forEach((b) => (b.onclick = () => a.elegir(Number(b.dataset.elegirD))));
  const ta = root.querySelector<HTMLTextAreaElement>('.ne-frase');
  if (ta) {
    ta.onchange = () => a.interpretar(ta.value);
    ta.onkeydown = (e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); s.texto = ta.value; a.interpretar(ta.value); a.netear(); } };
    // ISS2 (#3): el blur del encargo dispara «change» → interpretar → repinta el panel en el mousedown, y el click se perdía
    // (mousedown y mouseup en nodos distintos). El botón no le quita el foco y, al clic, hace lo mismo que Ctrl+Enter.
    const nb = root.querySelector<HTMLButtonElement>('.ne-netear');
    if (nb) {
      nb.onmousedown = (e) => e.preventDefault();
      nb.onclick = () => { if (ta.value !== s.texto) { s.texto = ta.value; a.interpretar(ta.value); } a.netear(); };
    }
  }
  $$('[data-ran]').forEach((b) => (b.onclick = () => {
    const r = b.dataset.ran as Ranura; const m = new Set(s.R.mutable); m.has(r) ? m.delete(r) : m.add(r); s.R.mutable = RANURAS.filter((x) => m.has(x)); a.cambio();
  }));
  $$<HTMLInputElement>('input[data-r]').forEach((inp) => (inp.onchange = () => { const r = s.R.restricciones[Number(inp.dataset.r)] as any; r[inp.dataset.k!] = Number(inp.value); a.cambio(); }));
  $$('[data-quitar]').forEach((b) => (b.onclick = () => { s.R.restricciones.splice(Number(b.dataset.quitar), 1); a.cambio(); }));
  $$<HTMLInputElement>('input[data-p]').forEach((inp) => (inp.onchange = () => {
    const p = s.R.programa![Number(inp.dataset.p)]; const k = inp.dataset.k!; const v = Number(inp.value);
    if (k === 'cantidad') p.cantidad = v; else p.caracteristicas[k] = v; a.cambio();
  }));
  $$('[data-quitarp]').forEach((b) => (b.onclick = () => { s.R.programa!.splice(Number(b.dataset.quitarp), 1); a.cambio(); }));
  $$('[data-addp]').forEach((b) => (b.onclick = () => {
    const t = b.dataset.addp!; s.R.programa ??= [];
    s.R.programa.push(t === 'casa' ? { pieza: 'casa', cantidad: 10, caracteristicas: { m2: 60, pisos: 2, patio_min_m2: 20 } }
      : t === 'parque' ? { pieza: 'parque', cantidad: 1, caracteristicas: { m2_min: 1000 } } : { pieza: 'edificio', cantidad: 1, caracteristicas: { uso: 'equipamiento', m2: 800, pisos_max: 3 } });
    a.cambio();
  }));
  $$<HTMLInputElement>('input[data-obj]').forEach((c) => (c.onchange = () => {
    const id = c.dataset.obj as IdObjetivo;
    if (c.checked) { if (s.R.objetivos.length < 4) s.R.objetivos.push({ id, dir: OBJETIVOS.find((o) => o.id === id)!.dir, peso: 2 }); }
    else s.R.objetivos = s.R.objetivos.filter((o) => o.id !== id);
    a.cambio();
  }));
  $$('[data-dir]').forEach((b) => (b.onclick = () => { const o = s.R.objetivos.find((x) => x.id === b.dataset.dir); if (o) { o.dir = o.dir === 'min' ? 'max' : 'min'; a.cambio(); } }));
  $$<HTMLInputElement>('input[data-peso]').forEach((r) => {
    r.oninput = () => { (r.nextElementSibling as HTMLElement).textContent = r.value; };
    r.onchange = () => { const o = s.R.objetivos.find((x) => x.id === r.dataset.peso); if (o) { o.peso = Number(r.value); a.cambio(); } };
  });
  const fi = root.querySelector<HTMLInputElement>('input[data-ifc]');
  if (fi) fi.onchange = () => { const f = fi.files?.[0]; if (f) a.cargarIfc(f); };
}
