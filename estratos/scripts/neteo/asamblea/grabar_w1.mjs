// W1 · Asamblea antes y después de NETEO (modo 1, Cerro Navia). Graba una corrida real de What If Chile con el MISMO formato
// que las grabaciones del módulo asamblea (data/sim/asamblea/web/grabaciones/), para reproducirla sin red.
// Replica, sin editarlo, lo que hace el módulo asamblea: selección punto + radio 1,5 km → comunas con peso por puntos de hogares
// (datos.ts: comunasDe), muestra estratificada /api/muestra y reparto por resto mayor (adaptador.ts: muestraPorComunas),
// corrida A sola y luego A + B con los mismos vecinos (A sale de la caché de What If), como la "negociación" del módulo.
// Uso:  node scripts/neteo/asamblea/grabar_w1.mjs [--plan]   (con el backend de scripts/sim/asamblea/levantar_whatif.sh)
//       --plan: solo muestra comunas, agentes y textos; no lanza corridas (gratis).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as geo from '../../../visor/src/geo.ts';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const API = process.env.WHATIF_BACKEND ?? 'http://127.0.0.1:8701';
const ESCENA = 'm1-cerro-navia', RADIO_KM = 1.5, MAX = 200;
const leer = (r) => JSON.parse(fs.readFileSync(path.join(RAIZ, r), 'utf8'));

// ------------------------------------------------------------------ métricas (solo resultado.json)
const res = leer(`data/neteo/escenas/${ESCENA}/resultado.json`);
const fin = res.finalistas.find((f) => f.nombre === 'recomendada') ?? res.finalistas[0];
const M = fin.metricas.metricas, X = res.referencias.X, esc = fin.escena;
const nf = (v, d = 0) => v.toLocaleString('es-CL', { maximumFractionDigits: d, minimumFractionDigits: 0 });
const red = (v, paso) => Math.round(v / paso) * paso;
const centro = esc.origen.lonlat; // [lon, lat] de la manzana central
const areas = esc.metricas.areas;

const textoA = `La municipalidad propone repavimentar las veredas de 6 manzanas de Cerro Navia, a menos de 1,5 km de tu casa: ` +
  `cambiar unos ${nf(red(X['vereda.m2'], 10))} m² de vereda por vereda nueva de hormigón, igual que la actual, sin agregar árboles ni otros cambios. ` +
  `La inversión es de unas ${nf(red(X['costo.capex_uf'], 10))} UF.`;

const mm = (id) => M[id].propuesta;
const textoB = `La municipalidad propone, con el mismo presupuesto que repavimentar igual las veredas de 6 manzanas de Cerro Navia ` +
  `(a menos de 1,5 km de tu casa), hacer otra cosa sin tocar las calles: en los techos, techo frío, paneles solares y techo verde con plantas nativas; ` +
  `en las fachadas, jardineras con quiebravistas y enredaderas; y en el suelo disponible, un bosque nativo denso de unos ${nf(red(areas.miyawaki, 100))} m² ` +
  `y ${nf(red(areas.pradera_nativa, 10))} m² de pradera nativa, con ${nf(esc.metricas.n_especies)} especies nativas. ` +
  `Según el modelo, la vereda en sombra a las 15:00 de un día de enero pasa de ${nf(M['calor.sombra_vereda_frac'].base.central * 100, 1)} % ` +
  `a ${nf(mm('calor.sombra_vereda_frac').central * 100)} %, y la sensación térmica media en la vereda baja ${nf(-mm('calor.utci_vereda_c').central, 2)} °C ` +
  `(bajo los árboles baja varios grados, pero el promedio de toda la vereda cambia poco). ` +
  `La ruta accesible de las veredas se respeta por diseño: ningún tramo queda peor para sillas de ruedas o coches, incluido el camino al CESFAM Dr. Adalberto Steeger. ` +
  `Los paneles generan unos ${nf(red(mm('energia.pv_kwh_anio').central, 100))} kWh al año, en 30 años se retiran unas ${nf(-mm('carbono.neto_30a_t').central)} toneladas netas de CO₂, ` +
  `se evitan unos ${nf(red(mm('agua.escorrentia_invierno_m3').central, 10))} m³ de agua de lluvia que escurre en invierno y hay que regar unos ` +
  `${nf(red(mm('agua.riego_verano_m3').central, 10))} m³ en verano. ` +
  `La inversión es de unas ${nf(red(mm('costo.capex_uf').central, 10))} UF, el mismo presupuesto que repavimentar (${nf(red(X['costo.capex_uf'], 10))} UF); ` +
  `las veredas actuales no se repavimentan.`;

// ------------------------------------------------------------------ selección → comunas (igual que datos.ts: comunasDe)
const hogares = leer('data/sim/asamblea/web/hogares_rm.json');
const perfiles = leer('data/sim/asamblea/web/perfil_comunas.json');
const area = geo.circle(centro, RADIO_KM, { steps: 72 });
const bb = geo.bbox(area);
const pesos = new Map(), puntos = new Map();
for (const [cut, arr] of Object.entries(hogares)) {
  const dentro = [];
  for (let k = 0; k < arr.length; k += 2) {
    const x = arr[k], y = arr[k + 1];
    if (x < bb[0] || x > bb[2] || y < bb[1] || y > bb[3]) continue;
    if (geo.booleanPointInPolygon([x, y], area)) dentro.push([x, y]);
  }
  if (dentro.length) { pesos.set(cut, (dentro.length / (arr.length / 2)) * (perfiles[cut]?.personas_14mas ?? 0)); puntos.set(cut, dentro); }
}
const punto = (cut, i) => { const ps = puntos.get(cut) ?? [centro]; return ps[((i * 2654435761) % ps.length) >>> 0] ?? ps[0]; };
const totP = [...pesos.values()].reduce((a, b) => a + b, 0);
console.log('Comunas en 1,5 km:', [...pesos].map(([c, p]) => `${perfiles[c]?.comuna} ${(100 * p / totP).toFixed(1)} %`).join(', '));

// ------------------------------------------------------------------ backend
const conT = (ms) => AbortSignal.timeout(ms);
async function json(url, body, ms = 30000) {
  const r = await fetch(`${API}${url}`, body ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: conT(ms) } : { signal: conT(ms) });
  if (!r.ok) throw new Error(`${url}: HTTP ${r.status} ${(await r.text()).slice(0, 300)}`);
  return r.json();
}

async function muestra() { // = adaptador.ts: muestraPorComunas (solo RM → región 6)
  const m = await json('/api/muestra', { filtros: { region: [6], edadMin: 18, edadMax: 85, reduccion: 10 }, tamano: 10000 });
  const porCut = new Map();
  for (const a of m.agentes) { const cut = String(a.cod_comuna).padStart(5, '0'); if (pesos.has(cut)) (porCut.get(cut) ?? porCut.set(cut, []).get(cut)).push(a); }
  const cuota = new Map(); let asignado = 0; const resto = [];
  pesos.forEach((p, cut) => { const q = (MAX * p) / totP; const f = Math.floor(q); cuota.set(cut, f); asignado += f; resto.push([cut, q - f]); });
  resto.sort((a, b) => b[1] - a[1]).slice(0, Math.max(0, MAX - asignado)).forEach(([cut]) => cuota.set(cut, (cuota.get(cut) ?? 0) + 1));
  const kv = m.dimensiones?.indexOf('voto') ?? -1;
  const out = [];
  cuota.forEach((q, cut) => {
    const lst = porCut.get(cut) ?? []; if (!lst.length || !q) return;
    const n = Math.min(q, lst.length), paso = lst.length / n;
    for (let k = 0; k < n; k++) {
      const a = lst[Math.floor(k * paso)]; const at = a.atributos ?? {};
      const [lon, lat] = punto(cut, a.i);
      out.push({ i: a.i, cut, comuna: a.comuna, edad: a.edad, quintil: a.quintil, genero: a.genero, voto: kv >= 0 ? a.s?.[kv] : undefined,
        pol: String(at['Posición política'] ?? ''), ten: String(at['Tenencia de la vivienda'] ?? ''), lon, lat });
    }
  });
  return { id: m.id, agentes: out };
}

async function correr(muestraId, agentes, casos) { // = adaptador.ts: correr, con SSE leído a mano
  const t0 = performance.now(); const eventos = [];
  const { id } = await json('/api/corridas', { casos, muestra: muestraId, agentes, iteraciones: 0 });
  const r = await fetch(`${API}/api/corridas/${id}/eventos`, { signal: conT(360_000) });
  const dec = new TextDecoder(); let buf = '';
  for await (const chunk of r.body) {
    buf += dec.decode(chunk, { stream: true });
    let k;
    while ((k = buf.indexOf('\n\n')) >= 0) {
      const bloque = buf.slice(0, k); buf = buf.slice(k + 2);
      let tipo = 'message', data = '';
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
const m = await muestra();
console.log(`Muestra ${m.id}: ${m.agentes.length} agentes`, Object.entries(m.agentes.reduce((o, a) => ((o[a.comuna] = (o[a.comuna] ?? 0) + 1), o), {})));
console.log('\nA:', textoA, '\n\nB:', textoB, `\n(${textoB.split(/\s+/).length} palabras)`);
if (process.argv.includes('--plan')) process.exit(0);

const casosA = [{ id: 'a', texto: textoA }];
const casosAB = [{ id: 'a', texto: textoA }, { id: 'b', texto: textoB }];
const ids = m.agentes.map((a) => a.i);
console.log('\nCorrida 1 (antes: repavimentar igual)…');
const evA = await correr(m.id, ids, casosA);
console.log('Corrida 2 (antes de la caché + NETEO)…');
const evAB = await correr(m.id, ids, casosAB);

const fecha = new Date();
const g = {
  version: 1, fecha: fecha.toISOString(), titulo: 'NETEO · Cerro Navia: repavimentar igual vs. NETEO (mismo presupuesto)', motor: est.motor, muestra: m.id,
  lugar: { centro, zoom: 13.6, pitch: 55, bearing: -18, radioKm: RADIO_KM, sel: { tipo: 'punto', punto: centro, cut: esc.origen.cut } },
  agentes: m.agentes, casos: casosA, eventos: evA,
  negociacion: { casos: casosAB, eventos: evAB, mitig: [] },
  neteo: { escena: ESCENA, finalista: fin.nombre, resultado_generado: res.generado, nota: 'Texto B armado solo con métricas de resultado.json (scripts/neteo/asamblea/grabar_w1.mjs). Exploración con agentes sintéticos, no encuesta.' },
};
const sello = fecha.toISOString().slice(0, 16).replace(/[-:T]/g, '');
const dest = path.join(RAIZ, 'data/sim/asamblea/web/grabaciones/neteo_m1.json');
fs.writeFileSync(dest, JSON.stringify(g));
console.log('Grabada en', dest, sello);
