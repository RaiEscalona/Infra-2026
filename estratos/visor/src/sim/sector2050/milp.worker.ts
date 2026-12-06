// El sector 2050 · Worker del solver (doc 14 §8.7, doc 15 §A3). highs-js por CDN con import() dinámico y versión fija.
// Modelo persistente (motor_highs.ts). Mensajes:
//   { id, op: 'cargar', md, clave } → { id, ok }
//   { id, op: 'correr', c }         → { id, ok, r: ResCorrida }   (r.x se transfiere)
//   { id, op: 'iis', cols? }        → { id, ok, r: { filas, cols } | null }
import { crearMotorLocal, type Motor } from './motor_highs';
import { HIGHS_VERSION } from './highs_version';
const BASE_CDN = `https://cdn.jsdelivr.net/npm/highs@${HIGHS_VERSION}/build/`;
// producción: copia local en /vendor (sin depender de jsDelivr); el CDN queda solo de respaldo. La ruta se arma en tiempo de
// ejecución para que vite (dev) no la intercepte como import de /public.
const BASE_LOCAL = new URL(['', 'vendor', `highs@${HIGHS_VERSION}`, 'build', ''].join('/'), location.href).href;
const cargarDe = (base: string) => import(/* @vite-ignore */ base + 'highs.mjs').then((m: any) => m.default({ locateFile: (f: string) => base + f }));

let mp: Promise<Motor> | null = null;
const motor = () => (mp ??= cargarDe(BASE_LOCAL).catch(() => cargarDe(BASE_CDN)).then(crearMotorLocal));

const OPS = new Set(['cargar', 'correr', 'iis']);
// Solo dentro de un Worker dedicado: si este módulo llegara a evaluarse en la página, self sería window y el catch de abajo
// se respondería a sí mismo con window.postMessage (bucle infinito de cargas de highs.wasm, issue #1).
const enWorker = typeof (globalThis as any).WorkerGlobalScope !== 'undefined' && typeof (globalThis as any).document === 'undefined';
if (enWorker) self.onmessage = async (ev: MessageEvent) => {
  const { id, op } = (ev.data ?? {}) as { id: number; op: string };
  if (typeof id !== 'number' || !OPS.has(op)) return;   // mensajes ajenos: se ignoran (sin cargar HiGHS ni responder)
  try {
    const M = await motor();
    if (op === 'cargar') { await M.cargar(ev.data.md, ev.data.clave); (self as any).postMessage({ id, ok: true }); return; }
    if (op === 'correr') { const r = await M.correr(ev.data.c); (self as any).postMessage({ id, ok: true, r }, r.x ? [r.x.buffer] : []); return; }
    if (op === 'iis') { (self as any).postMessage({ id, ok: true, r: await M.iis(ev.data.cols) }); return; }
    throw new Error('op desconocida ' + op);
  } catch (e) {
    mp = null;   // highs-js puede quedar inutilizable tras un error: se recarga (y con él el modelo)
    (self as any).postMessage({ id, ok: false, error: String((e as Error)?.message ?? e) });
  }
};
