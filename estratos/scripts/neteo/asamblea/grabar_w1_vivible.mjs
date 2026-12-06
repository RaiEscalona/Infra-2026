// W1b · Asamblea con 3 propuestas en UNA corrida y con los MISMOS 200 agentes de neteo_m1.json:
//   a = repavimentar igual, b = NETEO original (mismo texto grabado en neteo_m1.json → sale de la caché de What If),
//   c = NETEO "calle vivible" (texto armado solo con métricas de resultado_calle_vivible.json, finalista recomendada).
// Graba data/sim/asamblea/web/grabaciones/neteo_m1_vivible.json. Formato compatible con el módulo asamblea:
//   `casos`/`eventos` = solo "antes"; `negociacion` = antes vs calle vivible (caso c reindexado a 1);
//   `tres` = la corrida completa con los 3 casos (la usa visor/src/sim/neteo/asamblea.ts).
// Uso: node scripts/neteo/asamblea/grabar_w1_vivible.mjs [--plan]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const API = process.env.WHATIF_BACKEND ?? 'http://127.0.0.1:8701';
const leer = (r) => JSON.parse(fs.readFileSync(path.join(RAIZ, r), 'utf8'));

const g0 = leer('data/sim/asamblea/web/grabaciones/neteo_m1.json');
const res = leer('data/neteo/escenas/m1-cerro-navia/resultado_calle_vivible.json');
const fin = res.finalistas.find((f) => f.nombre === 'recomendada') ?? res.finalistas[0];
const M = fin.metricas.metricas, X = res.referencias.X, esc = fin.escena;
const nf = (v, d = 0) => v.toLocaleString('es-CL', { maximumFractionDigits: d, minimumFractionDigits: 0 });
const red = (v, paso) => Math.round(v / paso) * paso;
const P = (id) => M[id].propuesta.central, B = (id) => M[id].base.central;
const obras = esc.obras_acceso.reduce((o, x) => ((o[x.tipologia] = (o[x.tipologia] ?? 0) + 1), o), {});
const enOreja = esc.vegetacion.filter((v) => v.tipo === 'arbol_calle' && v.ubicacion === 'oreja').length;
const arboles = esc.metricas.n_arboles;
const ufAcceso = esc.metricas.acceso_uf;

const textoC = `La municipalidad propone, con el mismo presupuesto que repavimentar igual las veredas de 6 manzanas de Cerro Navia ` +
  `(a menos de 1,5 km de tu casa), hacer una "calle vivible" sin tocar los edificios. Primero, unas ${nf(red(ufAcceso, 100))} UF van a completar ` +
  `las rutas accesibles desde estas manzanas al CESFAM Dr. Adalberto Steeger, al paradero y a la plaza: ${obras.calle_rebaje_accesible ?? 0} rebajes de solera, ` +
  `${obras.calle_cruce_elevado ?? 0} cruces elevados y ${obras.calle_ensanche_vereda ?? 0} tramos de vereda ensanchados y reparados. ` +
  `Según el modelo, la ruta accesible continua pasa de ${nf(B('acceso.ruta_continua_m'))} m a unos ${nf(red(P('acceso.ruta_continua_m'), 100))} m y unas ` +
  `${nf(P('acceso.personas'))} personas con dificultad para caminar ganan una ruta completa; de los ${nf(B('acceso.vereda_mal_estado_2011'))} tramos de estas rutas que ` +
  `estaban en mal estado en 2011 (último dato), se arreglan ${nf(B('acceso.vereda_mal_estado_2011') - P('acceso.vereda_mal_estado_2011'))}, y quedan resueltos ` +
  `${nf(P('acceso.cruces_accesibles_frac') * 100)} % de los cruces. El resto va a sombra: ${nf(arboles)} árboles nativos en la calle ` +
  `(${nf(enOreja)} en orejas de la calzada, porque las veredas son angostas y deben quedar 1,20 m libres), y techo frío, techo verde, paneles solares ` +
  `y jardineras en techos y fachadas, con ${nf(esc.metricas.n_especies)} especies nativas. La vereda en sombra a las 15:00 de un día de enero pasa de ` +
  `${nf(B('calor.sombra_vereda_frac') * 100, 1)} % a ${nf(P('calor.sombra_vereda_frac') * 100)} %, y la sensación térmica media en la vereda baja ` +
  `${nf(-P('calor.utci_vereda_c'), 2)} °C (bajo los árboles, varios grados). En 30 años se retiran unas ${nf(-P('carbono.neto_30a_t'))} toneladas netas de CO₂ ` +
  `y hay que regar unos ${nf(red(P('agua.riego_verano_m3'), 10))} m³ en verano. La inversión es de unas ${nf(red(P('costo.capex_uf'), 10))} UF, ` +
  `el mismo presupuesto que repavimentar (${nf(red(X['costo.capex_uf'], 10))} UF); las veredas fuera de esas rutas no se repavimentan.`;

const casos = [g0.negociacion.casos[0], g0.negociacion.casos[1], { id: 'c', texto: textoC }];
console.log(`Agentes: ${g0.agentes.length} (muestra ${g0.muestra})\n\nC: ${textoC}\n(${textoC.split(/\s+/).length} palabras)`);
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
  version: 1, fecha: fecha.toISOString(), titulo: 'NETEO · Cerro Navia: repavimentar igual vs. NETEO vs. calle vivible (mismo presupuesto)',
  motor: est.motor, muestra: g0.muestra, lugar: g0.lugar, agentes: g0.agentes,
  casos: [casos[0]], eventos: soloCasos([0], { 0: 0 }),
  negociacion: { casos: [casos[0], casos[2]], eventos: soloCasos([0, 2], { 0: 0, 2: 1 }), mitig: [] },
  tres: { casos, eventos: ev, etiquetas: ['Repavimentar igual', 'NETEO original', 'NETEO calle vivible'] },
  neteo: { escena: 'm1-cerro-navia', finalista: fin.nombre, resultado_generado: res.generado,
    nota: 'a y b: mismos textos de neteo_m1.json (b armado con resultado.json de 01:48); c armado solo con métricas de resultado_calle_vivible.json (scripts/neteo/asamblea/grabar_w1_vivible.mjs). Exploración con agentes sintéticos, no encuesta.' },
};
const dest = path.join(RAIZ, 'data/sim/asamblea/web/grabaciones/neteo_m1_vivible.json');
fs.writeFileSync(dest, JSON.stringify(g));
console.log('Grabada en', dest);
