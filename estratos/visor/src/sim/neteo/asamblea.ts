// NETEO · W1 · Asamblea antes y después (modo 1, Cerro Navia). Dueño: agente I · asamblea.
// Adaptador que reproduce una grabación de What If Chile (sin red) o lanza la misma corrida en vivo, usando SOLO la API pública
// del módulo asamblea (adaptador.ts y negociacion.ts), sin editarlo. Devuelve el % a favor de cada propuesta con su IC 95 % de
// Wilson y 3 frases rotuladas "generada por el modelo".
// Grabaciones (data/sim/asamblea/web/grabaciones/):
//   neteo_m1_final.json   → LA DE LA DEMO (por defecto): 3 propuestas en UNA corrida, mismos 200 agentes: repavimentar igual,
//                           calle vivible (mismo presupuesto) y calle vivible v2 (cuesta 2,6×), con textos de los resultados
//                           congelados de data/neteo/escenas/m1-cerro-navia/demo/ (scripts/neteo/asamblea/grabar_w1_final.mjs).
//   Las de abajo son corridas previas, con cifras del motor que después cambiaron:
//   neteo_m1_vivible.json → 3 propuestas en UNA corrida, mismos 200 agentes: repavimentar igual, NETEO original, NETEO calle vivible
//                           (scripts/neteo/asamblea/grabar_w1_vivible.mjs; campo `tres`).
//   neteo_m1.json         → 2 propuestas: repavimentar igual y NETEO original (scripts/neteo/asamblea/grabar_w1.mjs).
//   neteo_m1_v2.json      → OPCIONAL: repavimentar igual vs. calle vivible v2, que cuesta 2,6 veces más (el texto lo dice);
//                           mismos agentes (scripts/neteo/asamblea/grabar_w1_v2.mjs). Ver `cargarConV2`.
// Es una exploración con agentes sintéticos, NO una encuesta: ver ADVERTENCIAS.
import { correr, estado, reproducir, type Agente, type Caso, type Evento, type Flujo, type Grabacion } from '../asamblea/adaptador';
import { posturaDe, resumir, wilson, type Resp } from '../asamblea/negociacion';

export const GRABACION = 'sim/asamblea/web/grabaciones/neteo_m1_final.json';
export const GRABACION_VIVIBLE = 'sim/asamblea/web/grabaciones/neteo_m1_vivible.json';
export const GRABACION_2 = 'sim/asamblea/web/grabaciones/neteo_m1.json';
export const GRABACION_V2 = 'sim/asamblea/web/grabaciones/neteo_m1_v2.json';
export const ROTULO_FRASE = 'generada por el modelo, no es una cita';
export const ADVERTENCIAS = [
  'Exploración de escenarios con agentes sintéticos de What If Chile, no una encuesta: respuestas simuladas por un modelo de lenguaje.',
  'Validado a nivel nacional y por grupos (error medio 8,2 puntos), no por comuna; el IC 95 % solo cubre el muestreo, no el error del modelo.',
  'La posición política de los agentes es imputada (CEP) y no sigue el patrón real por comuna (correlación con SERVEL 0,49).',
  'Los vecinos se ubican en puntos de hogares del Censo dentro de 1,5 km, no en su domicilio; las comunas chicas traen pocos agentes.',
];

export interface GrabacionNeteo extends Grabacion {
  negociacion: { casos: Caso[]; eventos: Evento[]; mitig: string[] };
  /** Corrida única con todas las propuestas (solo en neteo_m1_vivible.json). */
  tres?: { casos: Caso[]; eventos: Evento[]; etiquetas: string[] };
  neteo?: { escena: string; finalista: string; resultado_generado: string; nota: string };
}
export interface Apoyo { favor: number; indeciso: number; contra: number; n: number; ic95: [number, number] }
export type Postura = 'a favor' | 'indeciso' | 'en contra';
export interface Frase { texto: string; rotulo: string; propuesta: string; postura: Postura; comuna: string; edad: number }
export interface Propuesta {
  etiqueta: string; texto: string; apoyo: Apoyo;
  /** Cambios de postura frente a la primera propuesta ("antes"), con los mismos agentes. */
  frenteAAntes: { haciaFavor: number; haciaContra: number; n: number };
}
export interface ResultadoAsamblea {
  /** Todas las propuestas en orden: [0] = antes (repavimentar igual), luego las de NETEO. */
  propuestas: Propuesta[];
  /** Atajos: `antes` = propuestas[0], `despues` = la última (calle vivible si existe). */
  antes: Apoyo; despues: Apoyo;
  frases: Frase[];
  porComuna: { comuna: string; n: number; favor: number[] }[];
  fuente: string; origen: 'grabación' | 'en vivo'; fecha: string; costoUsd: number | null; advertencias: string[];
}

const NOMBRE_POSTURA: Record<1 | 2 | 3, Postura> = { 1: 'a favor', 2: 'indeciso', 3: 'en contra' };
type Caso2 = { r: Map<number, Resp>; voces: Map<number, string> };

/** Respuestas y voces de un caso (`caso` = índice dentro de la corrida) a partir de sus eventos SSE. */
function leerCaso(eventos: Evento[], caso: number): Caso2 {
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

/** Una propuesta = su etiqueta, su texto y de qué eventos/caso salen sus respuestas. */
export interface Fuente { etiqueta: string; texto: string; eventos: Evento[]; caso: number }

/** Resume N propuestas respondidas por los mismos agentes. La primera es la referencia ("antes"). */
export function resumirPropuestas(ag: Agente[], fuentes: Fuente[], origen: ResultadoAsamblea['origen'], fecha: string, motor?: any, costoUsd: number | null = null): ResultadoAsamblea {
  const C = fuentes.map((f) => leerCaso(f.eventos, f.caso));
  const quien = new Map(ag.map((a) => [a.i, a]));
  const pos = (k: number, i: number) => (C[k].r.has(i) ? posturaDe(C[k].r.get(i)!.a) : 0);
  const propuestas: Propuesta[] = fuentes.map((f, k) => {
    let haciaFavor = 0, haciaContra = 0, n = 0;
    for (const a of ag) { const p0 = pos(0, a.i), pk = pos(k, a.i); if (!p0 || !pk) continue; n++; if (pk < p0) haciaFavor++; else if (pk > p0) haciaContra++; }
    return { etiqueta: f.etiqueta, texto: f.texto, apoyo: apoyo(ag, C[k].r), frenteAAntes: { haciaFavor, haciaContra, n } };
  });

  // 3 frases: (1) alguien que pasa a apoyar la última propuesta, (2) alguien que la sigue rechazando,
  // (3) una objeción a la propuesta del medio (NETEO original) o, si solo hay 2, a "antes".
  const ult = C.length - 1, medio = C.length > 2 ? 1 : 0;
  const elegidas: Frase[] = []; const usados = new Set<number>();
  const tomar = (k: number, ok: (i: number) => boolean) => {
    for (const i of C[k].voces.keys()) {
      if (usados.has(i) || !ok(i)) continue;
      const a = quien.get(i), r = C[k].r.get(i), t = C[k].voces.get(i) || r?.f; if (!a || !r || !t) continue;
      elegidas.push({ texto: t, rotulo: ROTULO_FRASE, propuesta: fuentes[k].etiqueta, postura: NOMBRE_POSTURA[posturaDe(r.a)], comuna: a.comuna, edad: a.edad });
      usados.add(i); return true;
    }
    return false;
  };
  tomar(ult, (i) => pos(ult, i) === 1 && (pos(0, i) > 1 || pos(medio, i) > 1)) || tomar(ult, (i) => pos(ult, i) === 1);
  tomar(ult, (i) => pos(ult, i) === 3) || tomar(ult, (i) => pos(ult, i) === 2);
  tomar(medio, (i) => pos(medio, i) === 3) || tomar(medio, () => true);
  while (elegidas.length < 3 && tomar(ult, () => true));

  const comunas = [...new Set(ag.map((a) => a.comuna))];
  const porComuna = comunas.map((c) => {
    const f = (x: Agente) => x.comuna === c;
    return { comuna: c, n: resumir(ag, C[0].r, f).n, favor: C.map((cc) => resumir(ag, cc.r, f).favor) };
  }).sort((x, y) => y.n - x.n);

  return {
    propuestas, antes: propuestas[0].apoyo, despues: propuestas[ult].apoyo, frases: elegidas.slice(0, 3), porComuna,
    fuente: `What If Chile · ${ag.length} agentes sintéticos de ${comunas.join(', ')} (radio 1,5 km)${motor ? ` · ${motor.nombre ?? ''} ${motor.modelo ?? ''}` : ''}`,
    origen, fecha, costoUsd, advertencias: ADVERTENCIAS,
  };
}

/** Fuentes de una grabación: la corrida única `tres` si existe; si no, "antes" (corrida 1) y NETEO (caso 1 de la negociación). */
export function fuentesDe(g: GrabacionNeteo): Fuente[] {
  if (g.tres) return g.tres.casos.map((c, k) => ({ etiqueta: g.tres!.etiquetas[k] ?? c.id, texto: c.texto, eventos: g.tres!.eventos, caso: k }));
  return [
    { etiqueta: 'Repavimentar igual', texto: g.casos[0].texto, eventos: g.eventos, caso: 0 },
    { etiqueta: 'NETEO original', texto: g.negociacion.casos[1].texto, eventos: g.negociacion.eventos, caso: 1 },
  ];
}

/** Carga una grabación (archivo estático del visor: sin red). `url` = `ctx.data`. Si falta la final, cae a la de 2. */
export async function cargarGrabacion(url: (r: string) => string, ruta = GRABACION): Promise<GrabacionNeteo> {
  let r = await fetch(url(ruta));
  if (!r.ok && ruta === GRABACION) r = await fetch(url(GRABACION_2));
  if (!r.ok) throw new Error(`grabación: HTTP ${r.status}`);
  return r.json();
}

/** Resultado inmediato de la grabación, sin animación. */
export function resultadoDeGrabacion(g: GrabacionNeteo): ResultadoAsamblea {
  const c = g.tres ? costo(g.tres.eventos) : (costo(g.eventos) ?? 0) + (costo(g.negociacion.eventos) ?? 0);
  return resumirPropuestas(g.agentes, fuentesDe(g), 'grabación', g.fecha, g.motor, c);
}

/**
 * Suma la propuesta opcional "calle vivible v2" (otro presupuesto: cuesta más) al resultado principal. Son los mismos agentes;
 * su "frente a repavimentar" se mide contra el "repavimentar igual" de SU corrida. Las frases siguen siendo las del principal.
 */
export function sumarV2(principal: ResultadoAsamblea, v2: ResultadoAsamblea): ResultadoAsamblea {
  const extra = v2.propuestas.slice(1);
  const porComuna = principal.porComuna.map((c) => ({ ...c, favor: [...c.favor, ...extra.map((_, k) => v2.porComuna.find((x) => x.comuna === c.comuna)?.favor[k + 1] ?? NaN)] }));
  return { ...principal, propuestas: [...principal.propuestas, ...extra], porComuna,
    costoUsd: principal.costoUsd !== null || v2.costoUsd !== null ? (principal.costoUsd ?? 0) + (v2.costoUsd ?? 0) : null };
}

/**
 * Corridas previas: "calle vivible" de neteo_m1_vivible.json (con NETEO original) + v2 de neteo_m1_v2.json. La final ya trae la v2
 * en la misma corrida: para la demo usar `cargarGrabacion` + `resultadoDeGrabacion`.
 */
export async function cargarConV2(url: (r: string) => string): Promise<ResultadoAsamblea & { frasesV2: Frase[] }> {
  const r = resultadoDeGrabacion(await cargarGrabacion(url, GRABACION_VIVIBLE));
  try {
    const v2 = resultadoDeGrabacion(await cargarGrabacion(url, GRABACION_V2));
    return { ...sumarV2(r, v2), frasesV2: v2.frases };
  } catch { return { ...r, frasesV2: [] }; }
}

export interface Control { cancelar(): void; fin: Promise<ResultadoAsamblea> }

/**
 * Reproduce la grabación con sus tiempos reales (× `vel`). `on(caso, evento)` recibe cada evento con el índice de propuesta
 * (0 = antes, 1 = NETEO original, 2 = calle vivible; eventos sin caso → -1) para animar a los vecinos.
 */
export function reproducirGrabacion(g: GrabacionNeteo, on: (caso: number, e: Evento) => void = () => {}, vel = 4): Control {
  let parado = false; let actual: Flujo | null = null;
  const fin = (async () => {
    if (g.tres) {
      const f = reproducir({ ...g, eventos: g.tres.eventos }, (e) => on(e.data?.caso ?? -1, e), vel); actual = f; await f.fin;
    } else {
      const f0 = reproducir(g, (e) => on(e.data?.caso ?? -1, e), vel); actual = f0; await f0.fin;
      if (!parado) {
        const f1 = reproducir({ ...g, eventos: g.negociacion.eventos }, (e) => { if (e.data?.caso !== 0) on(e.data?.caso ?? -1, e); }, vel);
        actual = f1; await f1.fin;
      }
    }
    return resultadoDeGrabacion(g);
  })();
  return { fin, cancelar() { parado = true; actual?.cancelar(); } };
}

/**
 * Corrida EN VIVO con los mismos vecinos y las mismas propuestas de la grabación (o `textos` propios, en el mismo orden),
 * por el proxy /api del vite hacia el backend de What If (scripts/sim/asamblea/levantar_whatif.sh). Tiene costo
 * (~US$ 0,11–0,13 por propuesta nueva con 200 agentes; lo repetido sale de la caché del backend). Sin backend lanza un error.
 * Nota: si el backend se reinició, la muestra debe pedirse de nuevo (el módulo asamblea lo hace al elegir el lugar).
 */
export function correrEnVivo(g: GrabacionNeteo, on: (e: Evento) => void = () => {}, textos?: string[]): Control {
  let f: Flujo | null = null; let cancelado = false;
  const fin = (async () => {
    const e = await estado(); if (!e) throw new Error('Sin backend de What If: reproduce la grabación.');
    if (cancelado) throw new Error('cancelada');
    if (!g.muestra) throw new Error('La grabación no trae id de muestra');
    const base = fuentesDe(g);
    const casos: Caso[] = base.map((b, k) => ({ id: String.fromCharCode(97 + k), texto: textos?.[k] ?? b.texto }));
    const flujo = correr(g.muestra, g.agentes.map((a) => a.i), casos, on); f = flujo;
    await flujo.fin;
    const fuentes = base.map((b, k) => ({ etiqueta: b.etiqueta, texto: casos[k].texto, eventos: flujo.eventos, caso: k }));
    return resumirPropuestas(g.agentes, fuentes, 'en vivo', new Date().toISOString(), e.motor, costo(flujo.eventos));
  })();
  return { fin, cancelar() { cancelado = true; f?.cancelar(); } };
}

/** Atajo: en vivo si se pide y hay backend; si no, la grabación (por defecto, sin costo ni red). `vel: 0` = sin animación. */
export async function asambleaNeteo(url: (r: string) => string, opc: { vivo?: boolean; vel?: number; on?: (caso: number, e: Evento) => void } = {}): Promise<ResultadoAsamblea> {
  const g = await cargarGrabacion(url);
  if (opc.vivo && (await estado())) return correrEnVivo(g, (e) => opc.on?.(e.data?.caso ?? -1, e)).fin;
  if (opc.vel === 0) return resultadoDeGrabacion(g);
  return reproducirGrabacion(g, opc.on, opc.vel ?? 4).fin;
}

// ------------------------------------------------------------------ panel (HTML listo para que C lo inserte)
const pct = (x: number) => `${Math.round(x * 100)} %`;
const ic = (a: Apoyo) => `${Math.round(a.ic95[0] * 100)}–${Math.round(a.ic95[1] * 100)} %`;
const escH = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

/** Tarjeta: % a favor de cada propuesta con IC 95 %, movimientos frente a "antes", 3 frases rotuladas y advertencias. */
export function panelHTML(r: ResultadoAsamblea): string {
  const fila = (p: Propuesta, k: number) => `<div class="nt-asm-fila"><b>${escH(p.etiqueta)}</b><span class="nt-asm-v">${pct(p.apoyo.favor)} a favor</span>
    <small>IC 95 % ${ic(p.apoyo)} · ${pct(p.apoyo.indeciso)} indecisos · ${pct(p.apoyo.contra)} en contra · n = ${p.apoyo.n}${k ? ` · frente a repavimentar: ${p.frenteAAntes.haciaFavor} suben, ${p.frenteAAntes.haciaContra} bajan` : ''}</small>
    <div class="nt-asm-bar" role="img" aria-label="${escH(p.etiqueta)}: ${pct(p.apoyo.favor)} a favor"><i style="width:${(p.apoyo.favor * 100).toFixed(1)}%"></i></div></div>`;
  return `<section class="nt-asm" aria-label="Asamblea simulada de las propuestas">
  <h4>¿Qué dirían los vecinos? <small>(exploración, no encuesta · mismos ${r.antes.n} vecinos sintéticos · frases generadas por el modelo)</small></h4>
  ${r.propuestas.map(fila).join('')}
  <ul class="nt-asm-frases">${r.frases.map((f) => `<li title="${escH(f.rotulo)}">«${escH(f.texto)}» <small>${escH(f.postura)} · ${escH(f.propuesta)} · ${escH(f.comuna)}, ${f.edad} años</small></li>`).join('')}</ul>
  <p class="nt-asm-nota">${escH(r.fuente)} · ${r.origen === 'grabación' ? `corrida previa grabada (${escH(new Date(r.fecha).toLocaleString('es-CL', { dateStyle: 'medium', timeStyle: 'short' }))})` : 'corrida en vivo'}.</p>
  <details><summary>Límites</summary><ul>${r.advertencias.map((a) => `<li>${escH(a)}</li>`).join('')}</ul></details>
</section>`;
}

// ------------------------------------------------------------------ asamblea por encargo (F6 · QA6 B12): las rondas del guion
/** Encargo del modo 1 → ronda. '' = solo verde (ronda 1), calle_vivible (ronda 2), calle_vivible_v2 (ronda 3). */
const RONDA_DE: Record<string, number> = { '': 1, calle_vivible: 2, calle_vivible_v2: 3 };
/** C8 del guion (recontado sobre neteo_m1.json, caso B): por qué perdió el solo verde. */
const C8 = '21 de 26 frases en contra pedían arreglar las veredas; ninguna habló de calor.';

function frasesDe(g: GrabacionNeteo, caso: number, prioridad: RegExp | null, n = 3): Frase[] {
  const f = fuentesDe(g)[caso]; if (!f) return [];
  const { r, voces } = leerCaso(f.eventos, caso);
  const quien = new Map(g.agentes.map((a) => [a.i, a]));
  const todas: Frase[] = [];
  // voces (frases destacadas) y, si faltan, la justificación de cada respuesta
  const textos = new Map<number, string>([...[...r].map(([i, x]) => [i, x.f] as [number, string]), ...voces]);
  for (const [i, t] of textos) {
    const a = quien.get(i), x = r.get(i); if (!a || !x || !t) continue;
    todas.push({ texto: t, rotulo: ROTULO_FRASE, propuesta: f.etiqueta, postura: NOMBRE_POSTURA[posturaDe(x.a)], comuna: a.comuna, edad: a.edad });
  }
  const out: Frase[] = [];
  const primero = (x: Frase) => Number(/82 años/.test(x.texto));
  if (prioridad) for (const x of [...todas].sort((a, b) => primero(b) - primero(a))) if (out.length < 2 && prioridad.test(x.texto) && x.postura === 'en contra') out.push(x);
  for (const p of ['a favor', 'en contra', 'indeciso'] as Postura[]) { const x = todas.find((y) => y.postura === p && !out.includes(y)); if (x && out.length < n) out.push(x); }
  return out.slice(0, n);
}

/**
 * Panel de vecinos que sigue al encargo elegido: siempre muestra las cuatro cifras del arco (repavimentar 75 %, solo verde 41 %,
 * calle vivible 68 %, v2 65 %) y resalta la ronda del encargo activo, con frases de ESA propuesta. El 41 % sale de la corrida
 * anterior con los mismos 200 agentes (neteo_m1_vivible.json); el resto, de la corrida final (neteo_m1_final.json).
 */
export async function asambleaDeEncargo(url: (r: string) => string, encargo: string, alternativa = 0): Promise<string> {
  const [gF, gV] = await Promise.all([cargarGrabacion(url, GRABACION), cargarGrabacion(url, GRABACION_VIVIBLE).catch(() => null)]);
  const rF = resultadoDeGrabacion(gF); const rV = gV?.tres ? resultadoDeGrabacion(gV) : null;
  const ronda = RONDA_DE[encargo] ?? 0;
  const filas: { r: number; et: string; sub: string; p: Propuesta | undefined; nota?: string }[] = [
    { r: 0, et: 'Repavimentar igual', sub: 'la referencia · mismo presupuesto', p: rF.propuestas[0] },
    { r: 1, et: 'Solo verde (fachadas y techos)', sub: 'ronda 1 · mismo presupuesto', p: rV?.propuestas[1], nota: 'corrida anterior, mismos 200 vecinos' },
    { r: 2, et: 'Calle vivible', sub: 'ronda 2 · mismo presupuesto', p: rF.propuestas[1] },
    { r: 3, et: 'Calle vivible v2', sub: 'ronda 3 · cuesta 2,6 veces más', p: rF.propuestas[2] },
  ];
  const fila = (x: (typeof filas)[number]) => {
    if (!x.p) return '';
    const a = x.p.apoyo;
    return `<div class="nt-asm-fila ${x.r === ronda ? 'on' : ''} ${x.r === 0 ? 'ref' : ''}" ${x.r === ronda ? 'aria-current="true"' : ''}><b>${escH(x.et)}<small>${escH(x.sub)}</small></b><span class="nt-asm-v">${pct(a.favor)}</span>
    <small>a favor · IC 95 % ${ic(a)}${x.nota ? ` · ${escH(x.nota)}` : ''}</small>
    <div class="nt-asm-bar" role="img" aria-label="${escH(x.et)}: ${pct(a.favor)} a favor"><i style="width:${(a.favor * 100).toFixed(1)}%"></i></div></div>`;
  };
  const frases = ronda === 1 && gV ? frasesDe(gV, 1, /82 años|vereda/i) : ronda === 2 ? frasesDe(gF, 1, null) : ronda === 3 ? frasesDe(gF, 2, null) : [];
  const titulo = ronda === 1 ? 'Solo verde: 41 % frente a 75 %' : ronda === 2 ? 'Calle vivible: queda cerca de repavimentar, y además refresca'
    : ronda === 3 ? 'Pagar 2,6 veces más no suma apoyo' : 'Las tres rondas con los mismos vecinos';
  const sinVoto = encargo && !(encargo in RONDA_DE) ? `<p class="nt-asm-nota">Este encargo no se votó: se muestran las rondas votadas como referencia.</p>` : '';
  const alt = alternativa > 0 && ronda ? `<p class="nt-asm-nota">Los vecinos votaron la alternativa A de este encargo.</p>` : '';
  return `<section class="nt-asm" aria-label="Asamblea simulada de vecinos">
  <h4>¿Qué dirían los vecinos? <small>${escH(titulo)}${frases.length ? ' · frases generadas por el modelo' : ''}</small></h4>
  ${sinVoto}${alt}
  ${filas.map(fila).join('')}
  ${ronda === 1 ? `<p class="nt-asm-clave">${escH(C8)}</p>` : ''}
  ${frases.length ? `<ul class="nt-asm-frases">${frases.map((f) => `<li title="${escH(f.rotulo)}">«${escH(f.texto)}» <small>${escH(f.postura)} · ${escH(f.comuna)}, ${f.edad} años</small></li>`).join('')}</ul>` : ''}
  <p class="nt-asm-nota" title="What If Chile · Cerro Navia, Renca y Pudahuel, a 1,5 km">${rF.antes.n} vecinos sintéticos · exploración, no encuesta</p>
  <details><summary>Límites</summary><ul>${rF.advertencias.map((a) => `<li>${escH(a)}</li>`).join('')}</ul></details>
</section>`;
}
