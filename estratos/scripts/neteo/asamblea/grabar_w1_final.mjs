// W1 final · Asamblea para la demo: 3 propuestas en UNA corrida, MISMOS 200 agentes de neteo_m1.json, textos desde los
// resultados CONGELADOS de data/neteo/escenas/m1-cerro-navia/demo/ (no cambian):
//   a  = repavimentar igual (mismo texto grabado → caché de What If),
//   c  = calle vivible (mismo presupuesto)  ← demo/resultado_calle_vivible.json,
//   v2 = calle vivible v2 (cuesta 2,6×)     ← demo/resultado_calle_vivible_v2.json.
// Graba data/sim/asamblea/web/grabaciones/neteo_m1_final.json (formato del módulo asamblea + `tres` con la corrida completa).
// Uso: node scripts/neteo/asamblea/grabar_w1_final.mjs [--plan]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { textoCalleVivible, textoCalleVivibleV2 } from './textos.mjs';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const API = process.env.WHATIF_BACKEND ?? 'http://127.0.0.1:8701';
const leer = (r) => JSON.parse(fs.readFileSync(path.join(RAIZ, r), 'utf8'));
const DEMO = 'data/neteo/escenas/m1-cerro-navia/demo';

const g0 = leer('data/sim/asamblea/web/grabaciones/neteo_m1.json');
const viv = textoCalleVivible(leer(`${DEMO}/resultado_calle_vivible.json`));
const v2 = textoCalleVivibleV2(leer(`${DEMO}/resultado_calle_vivible_v2.json`));
const casos = [g0.negociacion.casos[0], { id: 'c', texto: viv.texto }, { id: 'v2', texto: v2.texto }];
// control: el texto v2 debe ser idéntico al ya grabado si el archivo congelado es el mismo (sale de la caché)
try { const gv2 = leer('data/sim/asamblea/web/grabaciones/neteo_m1_v2.json'); console.log('v2 igual a la grabada:', gv2.tres.casos[1].texto === v2.texto); } catch {}
console.log(`Agentes: ${g0.agentes.length} (muestra ${g0.muestra})\n\nC: ${viv.texto}\n\nV2: ${v2.texto}`);
if (process.argv.includes('--plan')) process.exit(0);

const conT = (ms) => AbortSignal.timeout(ms);
async function json(url, body, ms = 30000) {
  const r = await fetch(`${API}${url}`, body ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: conT(ms) } : { signal: conT(ms) });
  if (!r.ok) throw new Error(`${url}: HTTP ${r.status} ${(await r.text()).slice(0, 300)}`);
  return r.json();
}
async function correr(muestraId, agentes, casos) { // = asamblea/adaptador.ts: correr, con SSE leído a mano
  const t0 = performance.now(); const eventos = [];
  const { id } = await json('/api/corridas', { casos, muestra: muestraId, agentes, iteraciones: 0 });
  const r = await fetch(`${API}/api/corridas/${id}/eventos`, { signal: conT(360_000) });
  const dec = new TextDecoder(); let buf = '';
  for await (const chunk of r.body) {
    buf += dec.decode(chunk, { stream: true }); let k;
    while ((k = buf.indexOf('\n\n')) >= 0) {
      const bloque = buf.slice(0, k); buf = buf.slice(k + 2); let tipo = 'message', data = '';
      for (const l of bloque.split('\n')) { if (l.startsWith('event:')) tipo = l.slice(6).trim(); else if (l.startsWith('data:')) data += l.slice(5).trim(); }
      if (!data || !['inicio', 'respuestas', 'voces', 'caso_listo', 'aviso', 'fin', 'falla'].includes(tipo)) continue;
      const e = { t: Math.round(performance.now() - t0), tipo, data: JSON.parse(data) }; eventos.push(e);
      if (tipo === 'respuestas') process.stdout.write('.');
      if (tipo === 'falla') throw new Error(e.data.mensaje);
      if (tipo === 'fin') { console.log(` fin en ${(e.t / 1000).toFixed(0)} s, apoyos ${JSON.stringify(e.data.apoyos)}, US$ ${e.data.metricas?.costo_usd}`); return eventos; }
    }
  }
  throw new Error('El flujo SSE terminó sin evento fin');
}

const est = await json('/api/estado', null, 5000);
// la muestra vive en memoria del backend: se pide de nuevo (determinista; mismo cuerpo que asamblea/adaptador.ts) y se verifica el id
const m = await json('/api/muestra', { filtros: { region: [6], edadMin: 18, edadMax: 85, reduccion: 10 }, tamano: 10000 });
if (m.id !== g0.muestra) throw new Error(`La muestra cambió: ${m.id} ≠ ${g0.muestra}`);
const ev = await correr(g0.muestra, g0.agentes.map((a) => a.i), casos);
// vistas compatibles con el módulo asamblea (que solo conoce A y B)
const soloCasos = (keep, mapa) => ev.filter((e) => e.data?.caso === undefined || keep.includes(e.data.caso))
  .map((e) => (e.data?.caso === undefined ? e : { ...e, data: { ...e.data, caso: mapa[e.data.caso] } }));
const fecha = new Date();
const g = {
  version: 1, fecha: fecha.toISOString(), titulo: 'NETEO · Cerro Navia: repavimentar igual vs. calle vivible vs. calle vivible v2 (demo)',
  motor: est.motor, muestra: g0.muestra, lugar: g0.lugar, agentes: g0.agentes,
  casos: [casos[0]], eventos: soloCasos([0], { 0: 0 }),
  negociacion: { casos: [casos[0], casos[1]], eventos: soloCasos([0, 1], { 0: 0, 1: 1 }), mitig: [] },
  tres: { casos, eventos: ev, etiquetas: ['Repavimentar igual', 'Calle vivible (mismo presupuesto)', 'Calle vivible v2 (cuesta 2,6×)'] },
  neteo: { escena: 'm1-cerro-navia', congelado: DEMO, finalista: { c: viv.finalista, v2: v2.finalista }, resultado_generado: { c: viv.generado, v2: v2.generado },
    nota: 'a: mismo texto de neteo_m1.json; c y v2 armados solo con métricas de los resultados congelados de demo/ (scripts/neteo/asamblea/textos.mjs). Exploración con agentes sintéticos, no encuesta.' },
};
const dest = path.join(RAIZ, 'data/sim/asamblea/web/grabaciones/neteo_m1_final.json');
fs.writeFileSync(dest, JSON.stringify(g));
console.log('Grabada en', dest);
