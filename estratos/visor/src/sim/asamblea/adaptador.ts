// Adaptador a la API real de What If Chile (/api/estado, /api/muestra, /api/corridas + SSE), por el proxy /api del
// vite del visor (What If no tiene CORS; ver data/social/WHATIF_INTEGRACION.md). El cliente `whatIf.simular()` del
// núcleo espera una sola respuesta agregada; aquí hace falta el flujo en vivo, por eso este adaptador propio.
// También reproduce grabaciones de corridas reales (data/sim/asamblea/web/grabaciones/) para la demo sin backend.

export const BASE = '/api';
// Región CUT (2 dígitos) → índice de región de What If (de norte a sur), igual que src/whatif.ts.
const REGION_IDX: Record<number, number> = { 15: 0, 1: 1, 2: 2, 3: 3, 4: 4, 5: 5, 13: 6, 6: 7, 7: 8, 16: 9, 8: 10, 9: 11, 14: 12, 10: 13, 11: 14, 12: 15 };

export interface Agente {
  i: number; cut: string; comuna: string; edad: number; quintil: number; genero: number;
  pol: string; ten: string; lon: number; lat: number;
  voto?: number; // 2ª vuelta 2025 imputado: 0 Jara, 1 Kast, 2 blanco/nulo, 3 no votó (opción `voto` de /api/muestra)
}
export interface Caso { id: string; texto: string }
export interface Evento { t: number; tipo: string; data: any }
export interface Grabacion {
  version: 1; fecha: string; titulo: string; motor: any; muestra?: string;
  lugar: { centro: [number, number]; zoom: number; pitch: number; bearing: number; sel: any; radioKm: number };
  agentes: Agente[]; casos: Caso[]; eventos: Evento[];
}

const conTimeout = (ms: number) => { const c = new AbortController(); setTimeout(() => c.abort(), ms); return c.signal; };

// F13: el build de producción (CloudFront) no tiene backend de What If: /api/estado respondía 403 y dejaba un error en consola.
// En producción solo se consulta si el build se armó con VITE_WHATIF_API=1; si no, se usa la grabación. Una respuesta no OK
// (403/404/5xx) se recuerda en la sesión y no se vuelve a pedir.
const CON_BACKEND = !import.meta.env.PROD || import.meta.env.VITE_WHATIF_API === '1';
let sinBackend = !CON_BACKEND;
export async function estado(): Promise<{ motor: { nombre: string; modelo: string }; agentes: number } | null> {
  if (sinBackend) return null;
  try {
    const r = await fetch(`${BASE}/estado`, { signal: conTimeout(2500) });
    if (!r.ok) { sinBackend = true; return null; }
    return await r.json();
  } catch { return null; }
}

/**
 * Agentes de una muestra estratificada de What If (10.000 por región, proporcional a la población, determinista) que
 * viven en las comunas pedidas, repartidos según `pesos` (largest remainder) hasta `max`. Dentro de cada comuna se
 * toman parejos (paso fijo) para conservar la proporción de la muestra.
 */
export async function muestraPorComunas(pesos: Map<string, number>, max: number, punto: (cut: string, i: number) => [number, number]) {
  const regiones = [...new Set([...pesos.keys()].map((c) => REGION_IDX[Math.floor(Number(c) / 1000)]).filter((x) => x !== undefined))];
  if (!regiones.length) throw new Error('Comunas sin región conocida');
  // una sola muestra con todas las regiones: los índices `i` deben venir del mismo id de muestra
  const r = await fetch(`${BASE}/muestra`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: conTimeout(30000),
    body: JSON.stringify({ filtros: { region: regiones, edadMin: 18, edadMax: 85, reduccion: 10 }, tamano: 10000 }) });
  if (!r.ok) throw new Error(`muestra: HTTP ${r.status}`);
  const m = await r.json();
  const porCut = new Map<string, any[]>();
  for (const a of m.agentes) { const cut = String(a.cod_comuna).padStart(5, '0'); if (pesos.has(cut)) (porCut.get(cut) ?? porCut.set(cut, []).get(cut)!).push(a); }
  const tot = [...pesos.values()].reduce((a, b) => a + b, 0) || 1;
  const cuota = new Map<string, number>(); let asignado = 0;
  const resto: [string, number][] = [];
  pesos.forEach((p, cut) => { const q = (max * p) / tot; const f = Math.floor(q); cuota.set(cut, f); asignado += f; resto.push([cut, q - f]); });
  resto.sort((a, b) => b[1] - a[1]).slice(0, Math.max(0, max - asignado)).forEach(([cut]) => cuota.set(cut, (cuota.get(cut) ?? 0) + 1));
  const out: Agente[] = [];
  cuota.forEach((q, cut) => {
    const lst = porCut.get(cut) ?? []; if (!lst.length || !q) return;
    const n = Math.min(q, lst.length), paso = lst.length / n;
    for (let k = 0; k < n; k++) {
      const a = lst[Math.floor(k * paso)]; const at = a.atributos ?? {};
      const [lon, lat] = punto(cut, a.i);
      const kv = (m.dimensiones as string[] | undefined)?.indexOf('voto') ?? -1;
      out.push({ i: a.i, cut, comuna: a.comuna, edad: a.edad, quintil: a.quintil, genero: a.genero, voto: kv >= 0 ? a.s?.[kv] : undefined,
        pol: String(at['Posición política'] ?? ''), ten: String(at['Tenencia de la vivienda'] ?? ''), lon, lat });
    }
  });
  return { muestra: m.id as string, agentes: out, disponibles: porCut };
}

export interface Flujo { cancelar(): void; fin: Promise<void>; eventos: Evento[] }

/** Lanza la corrida y transmite cada evento SSE a `on` (en vivo). Mantiene el flujo hasta `fin` (90 s sin oyente = se cancela). */
export function correr(muestra: string, agentes: number[], casos: Caso[], on: (e: Evento) => void): Flujo {
  const eventos: Evento[] = []; const t0 = performance.now();
  let es: EventSource | null = null; let id = ''; let cancelado = false;
  const fin = (async () => {
    const r = await fetch(`${BASE}/corridas`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: conTimeout(30000),
      body: JSON.stringify({ casos, muestra, agentes, iteraciones: 0 }) });
    if (!r.ok) throw new Error(`corrida: HTTP ${r.status} ${(await r.text()).slice(0, 200)}`);
    id = (await r.json()).id;
    if (cancelado) return;
    await new Promise<void>((res, rej) => {
      es = new EventSource(`${BASE}/corridas/${id}/eventos`);
      const tope = setTimeout(() => { es?.close(); rej(new Error('La corrida superó 6 minutos')); }, 360_000);
      const emit = (tipo: string) => (ev: MessageEvent) => {
        const e = { t: Math.round(performance.now() - t0), tipo, data: JSON.parse(ev.data) }; eventos.push(e); on(e);
        if (tipo === 'fin') { clearTimeout(tope); es?.close(); res(); }
        if (tipo === 'falla') { clearTimeout(tope); es?.close(); rej(new Error(e.data.mensaje)); }
      };
      for (const t of ['inicio', 'respuestas', 'voces', 'caso_listo', 'aviso', 'fin', 'falla']) es.addEventListener(t, emit(t) as any);
    });
  })();
  return {
    eventos, fin,
    cancelar() { cancelado = true; (es as EventSource | null)?.close(); if (id) fetch(`${BASE}/corridas/${id}/cancelar`, { method: 'POST' }).catch(() => {}); },
  };
}

/** Reproduce una grabación con sus tiempos reales (× `vel`). */
export function reproducir(g: Grabacion, on: (e: Evento) => void, vel = 1): Flujo {
  let parar = false; const timers: number[] = [];
  const fin = new Promise<void>((res) => {
    if (!g.eventos.length) return res();
    for (const e of g.eventos) timers.push(window.setTimeout(() => { if (!parar) { on(e); if (e.tipo === 'fin') res(); } }, e.t / vel));
    timers.push(window.setTimeout(res, g.eventos[g.eventos.length - 1].t / vel + 50));
  });
  return { eventos: g.eventos, fin, cancelar() { parar = true; timers.forEach(clearTimeout); } };
}

export async function grabaciones(url: (r: string) => string): Promise<{ archivo: string; titulo: string; fecha: string }[]> {
  try { const r = await fetch(url('sim/asamblea/web/grabaciones/indice.json')); return r.ok ? await r.json() : []; } catch { return []; }
}
