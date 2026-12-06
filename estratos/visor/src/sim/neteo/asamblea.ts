// NETEO · W1 · Asamblea antes y después (modo 1, Cerro Navia). Dueño: agente I · asamblea.
// Adaptador que reproduce la grabación `data/sim/asamblea/web/grabaciones/neteo_m1.json` (corrida real de What If Chile,
// sin red) o lanza la misma corrida en vivo, usando SOLO la API pública del módulo asamblea (adaptador.ts y negociacion.ts),
// sin editarlo. Devuelve el % a favor antes (repavimentar igual) y después (propuesta NETEO con el mismo presupuesto), cada uno
// con su IC 95 % de Wilson, y 3 frases rotuladas "generada por el modelo".
// Grabación: scripts/neteo/asamblea/grabar_w1.mjs (texto B armado solo con métricas de resultado.json).
// Es una exploración con agentes sintéticos, NO una encuesta: ver ADVERTENCIAS.
import { correr, estado, reproducir, type Agente, type Caso, type Evento, type Flujo, type Grabacion } from '../asamblea/adaptador';
import { posturaDe, resumir, wilson, type Resp } from '../asamblea/negociacion';

export const GRABACION = 'sim/asamblea/web/grabaciones/neteo_m1.json';
export const ROTULO_FRASE = 'generada por el modelo, no es una cita';
export const ADVERTENCIAS = [
  'Exploración de escenarios con agentes sintéticos de What If Chile, no una encuesta: respuestas simuladas por un modelo de lenguaje.',
  'Validado a nivel nacional y por grupos (error medio 8,2 puntos), no por comuna; el IC 95 % solo cubre el muestreo, no el error del modelo.',
  'La posición política de los agentes es imputada (CEP) y no sigue el patrón real por comuna (correlación con SERVEL 0,49).',
  'Los vecinos se ubican en puntos de hogares del Censo dentro de 1,5 km, no en su domicilio; las comunas chicas traen pocos agentes.',
];

export interface GrabacionNeteo extends Grabacion {
  negociacion: { casos: Caso[]; eventos: Evento[]; mitig: string[] };
  neteo?: { escena: string; finalista: string; resultado_generado: string; nota: string };
}
export interface Apoyo { favor: number; indeciso: number; contra: number; n: number; ic95: [number, number] }
export type Postura = 'a favor' | 'indeciso' | 'en contra';
export interface Frase { texto: string; rotulo: string; propuesta: 'antes' | 'después'; postura: Postura; comuna: string; edad: number }
export interface ResultadoAsamblea {
  antes: Apoyo; despues: Apoyo;
  /** "Antes" repetido en la segunda corrida (sale de la caché de What If: debería coincidir con `antes`). */
  antesRepetida: Apoyo | null;
  /** Vecinos que cambian de postura entre antes y después (mismos agentes). */
  cambian: { haciaFavor: number; haciaContra: number; n: number };
  frases: Frase[];
  textos: { antes: string; despues: string };
  porComuna: { comuna: string; n: number; antes: number; despues: number }[];
  fuente: string; origen: 'grabación' | 'en vivo'; fecha: string; costoUsd: number | null; advertencias: string[];
}

const NOMBRE_POSTURA: Record<1 | 2 | 3, Postura> = { 1: 'a favor', 2: 'indeciso', 3: 'en contra' };

/** Respuestas y voces de un caso (`caso` = índice dentro de la corrida) a partir de sus eventos SSE. */
function leerCaso(eventos: Evento[], caso: number) {
  const r = new Map<number, Resp>(); const voces = new Map<number, string>();
  for (const e of eventos) {
    if (e.data?.caso !== caso) continue;
    if (e.tipo === 'respuestas') for (const [i, a, f, p] of e.data.r) r.set(i, { a, f: f ?? '', p: p ?? [a] });
    else if (e.tipo === 'voces') for (const [i, f] of e.data.r) voces.set(i, f);
  }
  return { r, voces };
}

function apoyo(ag: Agente[], r: Map<number, Resp>): Apoyo {
  const g = resumir(ag, r);
  return { favor: g.favor, indeciso: g.indeciso, contra: g.contra, n: g.n, ic95: wilson(g.favor, g.n) };
}

const costo = (ev: Evento[]) => { const f = [...ev].reverse().find((e) => e.tipo === 'fin'); return f?.data?.metricas?.costo_usd ?? null; };

/**
 * Resume la corrida: `evA` = corrida con solo "antes" (caso 0); `evAB` = corrida con antes (caso 0) y NETEO (caso 1).
 * Si solo hay `evAB` (corrida en vivo de una vez), "antes" sale de su caso 0.
 */
export function resumirCorrida(ag: Agente[], casos: Caso[], evA: Evento[] | null, evAB: Evento[], origen: ResultadoAsamblea['origen'], fecha: string, motor?: any): ResultadoAsamblea {
  const A = leerCaso(evA ?? evAB, 0), A2 = evA ? leerCaso(evAB, 0) : null, B = leerCaso(evAB, 1);
  const quien = new Map(ag.map((a) => [a.i, a]));
  // cambios de postura entre antes y después, con los mismos agentes
  let haciaFavor = 0, haciaContra = 0, n = 0;
  for (const a of ag) {
    const ra = A.r.get(a.i), rb = B.r.get(a.i); if (!ra || !rb) continue;
    n++; const pa = posturaDe(ra.a), pb = posturaDe(rb.a);
    if (pb < pa) haciaFavor++; else if (pb > pa) haciaContra++;
  }
  // 3 frases: alguien que se mueve a favor con NETEO, alguien que sigue en contra con NETEO, y una voz de "antes"
  const frase = (k: 'antes' | 'después', c: ReturnType<typeof leerCaso>, i: number): Frase | null => {
    const a = quien.get(i), r = c.r.get(i), t = c.voces.get(i) || r?.f; if (!a || !r || !t) return null;
    return { texto: t, rotulo: ROTULO_FRASE, propuesta: k, postura: NOMBRE_POSTURA[posturaDe(r.a)], comuna: a.comuna, edad: a.edad };
  };
  const vocesB = [...B.voces.keys()], vocesA = [...A.voces.keys()];
  const elegidas: Frase[] = []; const usados = new Set<number>();
  const tomar = (k: 'antes' | 'después', c: ReturnType<typeof leerCaso>, ids: number[], ok: (i: number) => boolean) => {
    for (const i of ids) { if (usados.has(i) || !ok(i)) continue; const f = frase(k, c, i); if (f) { elegidas.push(f); usados.add(i); return true; } }
    return false;
  };
  const pA = (i: number) => (A.r.has(i) ? posturaDe(A.r.get(i)!.a) : 0), pB = (i: number) => (B.r.has(i) ? posturaDe(B.r.get(i)!.a) : 0);
  tomar('después', B, vocesB, (i) => pB(i) === 1 && pA(i) > 1) || tomar('después', B, vocesB, (i) => pB(i) === 1);
  tomar('después', B, vocesB, (i) => pB(i) === 3) || tomar('después', B, vocesB, (i) => pB(i) === 2);
  tomar('antes', A, vocesA, (i) => pA(i) === 3) || tomar('antes', A, vocesA, () => true);
  while (elegidas.length < 3 && tomar('después', B, vocesB, () => true));

  const comunas = [...new Set(ag.map((a) => a.comuna))];
  const porComuna = comunas.map((c) => {
    const f = (x: Agente) => x.comuna === c;
    const ga = resumir(ag, A.r, f), gb = resumir(ag, B.r, f);
    return { comuna: c, n: ga.n, antes: ga.favor, despues: gb.favor };
  }).sort((x, y) => y.n - x.n);

  const cA = evA ? costo(evA) : null, cB = costo(evAB);
  return {
    antes: apoyo(ag, A.r), despues: apoyo(ag, B.r), antesRepetida: A2 ? apoyo(ag, A2.r) : null,
    cambian: { haciaFavor, haciaContra, n }, frases: elegidas.slice(0, 3),
    textos: { antes: casos[0]?.texto ?? '', despues: casos[1]?.texto ?? '' }, porComuna,
    fuente: `What If Chile · ${ag.length} agentes sintéticos de ${comunas.join(', ')} (radio 1,5 km)${motor ? ` · ${motor.nombre ?? ''} ${motor.modelo ?? ''}` : ''}`,
    origen, fecha, costoUsd: cA !== null || cB !== null ? (cA ?? 0) + (cB ?? 0) : null, advertencias: ADVERTENCIAS,
  };
}

/** Carga la grabación (sin red: es un archivo estático del visor). `url` = `ctx.data`. */
export async function cargarGrabacion(url: (r: string) => string, ruta = GRABACION): Promise<GrabacionNeteo> {
  const r = await fetch(url(ruta)); if (!r.ok) throw new Error(`grabación: HTTP ${r.status}`);
  return r.json();
}

/** Resultado inmediato de la grabación, sin animación. */
export function resultadoDeGrabacion(g: GrabacionNeteo): ResultadoAsamblea {
  return resumirCorrida(g.agentes, g.negociacion.casos, g.eventos, g.negociacion.eventos, 'grabación', g.fecha, g.motor);
}

export interface Control { cancelar(): void; fin: Promise<ResultadoAsamblea> }

/**
 * Reproduce la grabación con sus tiempos reales (× `vel`): primero "antes", luego "antes + NETEO".
 * `on(fase, evento)` recibe cada evento (fase 0 = antes, 1 = corrida con NETEO) para animar a los vecinos.
 */
export function reproducirGrabacion(g: GrabacionNeteo, on: (fase: 0 | 1, e: Evento) => void = () => {}, vel = 4): Control {
  let parado = false; let actual: Flujo | null = null;
  const fin = (async () => {
    const f0 = reproducir(g, (e) => on(0, e), vel); actual = f0; await f0.fin;
    if (!parado) { const f1 = reproducir({ ...g, eventos: g.negociacion.eventos }, (e) => on(1, e), vel); actual = f1; await f1.fin; }
    return resultadoDeGrabacion(g);
  })();
  return { fin, cancelar() { parado = true; actual?.cancelar(); } };
}

/**
 * Corrida EN VIVO con los mismos vecinos y los mismos textos de la grabación (o `textos` propios), por el proxy /api del vite
 * hacia el backend de What If (scripts/sim/asamblea/levantar_whatif.sh). Tiene costo (~US$ 0,11 por propuesta nueva con
 * 200 agentes; lo repetido sale de la caché). Sin backend lanza un error: usar `reproducirGrabacion`.
 */
export function correrEnVivo(g: GrabacionNeteo, on: (e: Evento) => void = () => {}, textos?: { antes?: string; despues?: string }): Control {
  let f: ReturnType<typeof correr> | null = null; let cancelado = false;
  const fin = (async () => {
    const e = await estado(); if (!e) throw new Error('Sin backend de What If: reproduce la grabación.');
    if (cancelado) throw new Error('cancelada');
    const casos: Caso[] = [{ id: 'a', texto: textos?.antes ?? g.negociacion.casos[0].texto }, { id: 'b', texto: textos?.despues ?? g.negociacion.casos[1].texto }];
    if (!g.muestra) throw new Error('La grabación no trae id de muestra');
    f = correr(g.muestra, g.agentes.map((a) => a.i), casos, on);
    await f.fin;
    return resumirCorrida(g.agentes, casos, null, f.eventos, 'en vivo', new Date().toISOString(), e.motor);
  })();
  return { fin, cancelar() { cancelado = true; f?.cancelar(); } };
}

/** Atajo: en vivo si se pide y hay backend; si no, la grabación (por defecto, sin costo ni red). */
export async function asambleaNeteo(url: (r: string) => string, opc: { vivo?: boolean; vel?: number; on?: (fase: 0 | 1, e: Evento) => void } = {}): Promise<ResultadoAsamblea> {
  const g = await cargarGrabacion(url);
  if (opc.vivo && (await estado())) return correrEnVivo(g, (e) => opc.on?.(1, e)).fin;
  if (opc.vel === 0) return resultadoDeGrabacion(g);
  return reproducirGrabacion(g, opc.on, opc.vel ?? 4).fin;
}

// ------------------------------------------------------------------ panel (HTML listo para que C lo inserte)
const pct = (x: number) => `${Math.round(x * 100)} %`;
const ic = (a: Apoyo) => `${Math.round(a.ic95[0] * 100)}–${Math.round(a.ic95[1] * 100)} %`;
const escH = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

/** Tarjeta: % a favor antes y después con IC 95 %, quiénes cambian, 3 frases rotuladas y advertencias. */
export function panelHTML(r: ResultadoAsamblea): string {
  const barra = (k: string, a: Apoyo) => `<div class="nt-asm-fila"><b>${k}</b><span class="nt-asm-v">${pct(a.favor)} a favor</span>
    <small>IC 95 % ${ic(a)} · ${pct(a.indeciso)} indecisos · ${pct(a.contra)} en contra · n = ${a.n}</small>
    <div class="nt-asm-bar" role="img" aria-label="${k}: ${pct(a.favor)} a favor"><i style="width:${(a.favor * 100).toFixed(1)}%"></i></div></div>`;
  return `<section class="nt-asm" aria-label="Asamblea simulada antes y después">
  <h4>¿Qué dirían los vecinos? <small>(exploración, no encuesta)</small></h4>
  ${barra('Repavimentar igual', r.antes)}
  ${barra('Propuesta NETEO, mismo presupuesto', r.despues)}
  <p class="nt-asm-nota">Mismos ${r.cambian.n} vecinos sintéticos: ${r.cambian.haciaFavor} se mueven hacia el apoyo y ${r.cambian.haciaContra} hacia el rechazo.</p>
  <ul class="nt-asm-frases">${r.frases.map((f) => `<li>«${escH(f.texto)}» <small>${escH(f.postura)} · ${escH(f.propuesta)} · ${escH(f.comuna)}, ${f.edad} años · <em>${escH(f.rotulo)}</em></small></li>`).join('')}</ul>
  <p class="nt-asm-nota">${escH(r.fuente)} · ${r.origen === 'grabación' ? `corrida previa grabada (${escH(new Date(r.fecha).toLocaleString('es-CL', { dateStyle: 'medium', timeStyle: 'short' }))})` : 'corrida en vivo'}.</p>
  <details><summary>Límites</summary><ul>${r.advertencias.map((a) => `<li>${escH(a)}</li>`).join('')}</ul></details>
</section>`;
}
