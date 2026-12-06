// W1c · Asamblea final: 2 propuestas en UNA corrida con los MISMOS 200 agentes de neteo_m1.json:
//   a = repavimentar igual (mismo texto grabado → caché), v2 = NETEO "calle vivible v2" (cuesta más: el texto lo dice explícito).
// Texto v2 armado solo con métricas de resultado_calle_vivible_v2.json (finalista recomendada).
// Graba data/sim/asamblea/web/grabaciones/neteo_m1_v2.json (formato del módulo asamblea + campo `tres` con la corrida completa).
// Uso: node scripts/neteo/asamblea/grabar_w1_v2.mjs [--plan]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const API = process.env.WHATIF_BACKEND ?? 'http://127.0.0.1:8701';
const leer = (r) => JSON.parse(fs.readFileSync(path.join(RAIZ, r), 'utf8'));

const g0 = leer('data/sim/asamblea/web/grabaciones/neteo_m1.json');
const res = leer('data/neteo/escenas/m1-cerro-navia/resultado_calle_vivible_v2.json');
const fin = res.finalistas.find((f) => f.nombre === 'recomendada') ?? res.finalistas[0];
const M = fin.metricas.metricas, X = res.referencias.X, esc = fin.escena;
const nf = (v, d = 0) => v.toLocaleString('es-CL', { maximumFractionDigits: d, minimumFractionDigits: 0 });
const red = (v, paso) => Math.round(v / paso) * paso;
const P = (id) => M[id].propuesta.central, B = (id) => M[id].base.central;
const obras = esc.obras_acceso.reduce((o, x) => ((o[x.tipologia] = (o[x.tipologia] ?? 0) + 1), o), {});
const nuevos = esc.vegetacion.filter((v) => v.tipo === 'arbol_calle');
const enOreja = nuevos.filter((v) => v.ubicacion === 'oreja').length;
const capex = esc.metricas.costo_uf, ref = X['costo.capex_uf'], veces = capex / ref;

const textoV2 = `La municipalidad propone, en vez de repavimentar igual las veredas de 6 manzanas de Cerro Navia (a menos de 1,5 km de tu casa), ` +
  `una "calle vivible" que cuesta más: unas ${nf(red(capex, 100))} UF, ${nf(veces, 1)} veces lo que cuesta repavimentar igual (${nf(red(ref, 10))} UF), ` +
  `es decir, unas ${nf(red(capex - ref, 100))} UF más de plata pública. Con eso arregla los ${nf(B('acceso.vereda_mal_estado_2011'))} tramos de vereda de estas manzanas ` +
  `que estaban en mal estado en 2011 (último dato): ${obras.calle_ensanche_vereda ?? 0} tramos de vereda ensanchados y reparados, ` +
  `${obras.calle_rebaje_accesible ?? 0} rebajes de solera y ${obras.calle_cruce_elevado ?? 0} cruces elevados, y completa las rutas accesibles al ` +
  `CESFAM Dr. Adalberto Steeger, al paradero y a la plaza. Según el modelo, la ruta accesible continua pasa de ${nf(B('acceso.ruta_continua_m'))} m a unos ` +
  `${nf(red(P('acceso.ruta_continua_m'), 100))} m, unas ${nf(P('acceso.personas'))} personas con dificultad para caminar ganan una ruta completa y quedan resueltos ` +
  `${nf(P('acceso.cruces_accesibles_frac') * 100)} % de los cruces. Además da sombra y verde: ${nf(nuevos.length)} árboles nativos nuevos en la calle ` +
  `(${enOreja === nuevos.length ? 'todos' : nf(enOreja)} en orejas de la calzada, para dejar 1,20 m libres en la vereda), con ${nf(esc.metricas.n_especies)} especies nativas. ` +
  `La vereda en sombra a las 15:00 de un día de enero pasa de ${nf(B('calor.sombra_vereda_frac') * 100, 1)} % a ${nf(P('calor.sombra_vereda_frac') * 100)} %, ` +
  `y la sensación térmica media en la vereda baja ${nf(-P('calor.utci_vereda_c'), 2)} °C (bajo los árboles, varios grados). ` +
  `En 30 años se retiran unas ${nf(-P('carbono.neto_30a_t'))} toneladas netas de CO₂ y hay que regar unos ${nf(red(P('agua.riego_verano_m3'), 10))} m³ en verano.`;

const casos = [g0.negociacion.casos[0], { id: 'v2', texto: textoV2 }];
console.log(`Agentes: ${g0.agentes.length} (muestra ${g0.muestra})\n\nA: ${casos[0].texto}\n\nV2: ${textoV2}\n(${textoV2.split(/\s+/).length} palabras)`);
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
  version: 1, fecha: fecha.toISOString(), titulo: 'NETEO · Cerro Navia: repavimentar igual vs. calle vivible v2 (2,6× el costo)',
  motor: est.motor, muestra: g0.muestra, lugar: g0.lugar, agentes: g0.agentes,
  casos: [casos[0]], eventos: soloCasos([0], { 0: 0 }),
  negociacion: { casos, eventos: soloCasos([0, 1], { 0: 0, 1: 1 }), mitig: [] },
  tres: { casos, eventos: ev, etiquetas: ['Repavimentar igual', 'Calle vivible v2 (cuesta más)'] },
  neteo: { escena: 'm1-cerro-navia', finalista: fin.nombre, resultado_generado: res.generado,
    nota: 'a: mismo texto de neteo_m1.json; v2 armado solo con métricas de resultado_calle_vivible_v2.json, con su costo frente a repavimentar explícito (scripts/neteo/asamblea/grabar_w1_v2.mjs). Exploración con agentes sintéticos, no encuesta.' },
};
const dest = path.join(RAIZ, 'data/sim/asamblea/web/grabaciones/neteo_m1_v2.json');
fs.writeFileSync(dest, JSON.stringify(g));
console.log('Grabada en', dest);
