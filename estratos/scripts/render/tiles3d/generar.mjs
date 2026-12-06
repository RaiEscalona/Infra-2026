// Generador offline de Santiago 3D (R3) → 3D Tiles 1.1 en data/render/tiles3d/santiago/.
// Uso (desde la raíz del repo):  node scripts/render/tiles3d/generar.mjs [--hilos 16] [--solo c40_40,c41_40]
// Fuentes: celdas de sector2050 (data/sim/sector2050/web/celdas: Overture/OSM con ID estable, altura con fuente, tramos con
// vereda, manzanas del Censo, árboles OSM) + cota Terrarium (AWS Open Data). Nada de Google ni de ESRI se descarga.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import os from 'node:os';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { fileURLToPath } from 'node:url';
import { escribirGLB, reordenar, listo } from './glb.mjs';
import { ORIGEN, KX, KY, decodificarCelda, Malla, edificioAlto, edificioMedio, calle, manzanaBaja, torreBaja, resumenBajo, protoArbol, cuantizar } from './ciudad.mjs';
import { cargarDEM } from './dem.mjs';

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const RAIZ = path.resolve(AQUI, '../../..');
const CELDAS = path.join(RAIZ, 'data/sim/sector2050/web/celdas');
const SNAP = path.join(RAIZ, 'data/sim/sector2050/web/snapshot.json');
const OUT = path.join(RAIZ, 'data/render/tiles3d/santiago');
const BBOX = [-70.95, -33.75, -70.35, -33.2];

const ESCALA = { alto: 0.03, medio: 0.05, bajo: 0.25 };

function limites(M, extra = []) {
  let a = [Infinity, Infinity, Infinity], b = [-Infinity, -Infinity, -Infinity];
  const P = M.P;
  for (let i = 0; i < P.length; i += 3) for (let k = 0; k < 3; k++) { a[k] = Math.min(a[k], P[i + k]); b[k] = Math.max(b[k], P[i + k]); }
  for (const p of extra) for (let k = 0; k < 3; k++) { a[k] = Math.min(a[k], p[k]); b[k] = Math.max(b[k], p[k]); }
  return a[0] === Infinity ? null : { min: a, max: b };
}
/** caja de 3D Tiles (z arriba: E, N, y) desde límites en (E, y, N) */
function caja(L, margenY = 0) {
  const c = [(L.min[0] + L.max[0]) / 2, (L.min[2] + L.max[2]) / 2, (L.min[1] + L.max[1]) / 2];
  const h = [(L.max[0] - L.min[0]) / 2 + 1, (L.max[2] - L.min[2]) / 2 + 1, (L.max[1] - L.min[1]) / 2 + 1 + margenY];
  return [c[0], c[1], c[2], h[0], 0, 0, 0, h[1], 0, 0, 0, h[2]];
}
function unir(a, b) { if (!a) return b; if (!b) return a; return { min: a.min.map((x, k) => Math.min(x, b.min[k])), max: a.max.map((x, k) => Math.max(x, b.max[k])) }; }

function glbDe(M, s, inst = []) {
  const L = limites(M, inst.flatMap((it) => it.puntos ?? []));
  if (!L) return null;
  const t = [Math.round((L.min[0] + L.max[0]) / 2), Math.floor(L.min[1]), Math.round((L.min[2] + L.max[2]) / 2)];
  // escala adaptativa: la tesela entera cabe en SHORT (calles largas que salen de la celda)
  const ext = Math.max(L.max[0] - t[0], t[0] - L.min[0], L.max[1] - t[1], L.max[2] - t[2], t[2] - L.min[2]);
  s = Math.max(s, Math.ceil((ext / 32000) * 1000) / 1000);
  const prims = [];
  let fuera = 0, bytesRaw = 0;
  if (M.nv) {
    const q = cuantizar(M, t, s); fuera = q.fuera;
    const r = reordenar(q.count, q.idx, q.a, q.b, q.c);
    prims.push({ ...q, ...r });
    bytesRaw = r.count * 20 + r.idx.byteLength;
  }
  const inst2 = inst.map((it) => {
    const n = it.puntos.length; const T = new Float32Array(n * 3), S = new Float32Array(n * 3);
    it.puntos.forEach((p, i) => { T[i * 3] = p[0] - t[0]; T[i * 3 + 1] = p[1] - t[1]; T[i * 3 + 2] = -p[2] + t[2]; const sc = p[3]; S[i * 3] = sc * p[4]; S[i * 3 + 1] = sc; S[i * 3 + 2] = sc * p[4]; });
    return { proto: it.proto, T, S, nombre: it.nombre };
  });
  const buf = escribirGLB({ prims, nodo: { translation: [t[0], t[1], -t[2]], scale: s, extras: { ids: M.ids } }, inst: inst2 });
  return { buf, L, fuera, bytesRaw, nv: M.nv, nt: M.I.length / 3 };
}

// ================================================================== trabajador: un grupo de 4×4 celdas (tesela media)
async function trabajar() {
  await listo;
  const { grilla } = workerData;
  const dem = await cargarDEM(BBOX);
  const proto = protoArbol();
  parentPort.on('message', (tarea) => {
    if (tarea === 'fin') { process.exit(0); }
    const { gf, gc, celdas } = tarea;
    const res = { gf, gc, hojas: [], medio: null, bajo: { manzanas: [], torres: [] }, stats: { eds: 0, tramos: 0, arboles: 0, bytes: 0, fuera: 0, nv: 0 } };
    const todos = [];
    for (const { id, fila, col } of celdas) {
      const doc = JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(CELDAS, id + '.json.gz'))).toString());
      const d = decodificarCelda(doc, fila, col, grilla, dem.cota);
      todos.push(...d.eds);
      const b = resumenBajo(d.eds, d.manzanas); res.bajo.manzanas.push(...b.manzanas); res.bajo.torres.push(...b.torres);
      const M = new Malla();
      for (const e of d.eds) edificioAlto(M, e);
      for (const t of d.tramos) calle(M, t, dem.cota);
      const puntos = d.arboles.map((a) => { const s = 0.75 + ((a.s & 1023) / 1023) * 0.6; return [a.p[0], a.cota, a.p[1], s, 0.85 + ((a.s >> 10) & 255) / 255 * 0.3]; });
      const out = glbDe(M, ESCALA.alto, puntos.length ? [{ proto, puntos, nombre: 'arboles' }] : []);
      res.stats.eds += d.eds.length; res.stats.tramos += d.tramos.length; res.stats.arboles += d.arboles.length;
      if (!out) continue;
      // los árboles suben la caja ~7 m
      if (puntos.length) out.L.max[1] = Math.max(out.L.max[1], ...puntos.map((p) => p[1] + 7));
      fs.writeFileSync(path.join(OUT, 'alto', id + '.glb'), out.buf);
      res.stats.bytes += out.buf.length; res.stats.fuera += out.fuera; res.stats.nv += out.nv;
      res.hojas.push({ id, L: out.L, bytes: out.buf.length, n: M.ids.length });
    }
    if (todos.length) {
      const M = new Malla(); for (const e of todos) edificioMedio(M, e);
      const out = glbDe(M, ESCALA.medio);
      if (out) {
        const nombre = `m${gf}_${gc}`;
        fs.writeFileSync(path.join(OUT, 'medio', nombre + '.glb'), out.buf);
        res.medio = { id: nombre, L: out.L, bytes: out.buf.length }; res.stats.bytes += out.buf.length; res.stats.fuera += out.fuera;
      }
    }
    // el resumen bajo viaja sin los anillos originales pesados: ya vienen como E, N
    parentPort.postMessage(res);
  });
  parentPort.postMessage('listo');
}

// ================================================================== principal
async function principal() {
  const args = process.argv.slice(2);
  const hilos = Number(args[args.indexOf('--hilos') + 1]) || Math.max(2, os.cpus().length - 4);
  const solo = args.includes('--solo') ? new Set(args[args.indexOf('--solo') + 1].split(',')) : null;
  const t0 = Date.now();
  const snap = JSON.parse(fs.readFileSync(SNAP, 'utf8'));
  const grilla = snap.grilla;
  for (const d of ['alto', 'medio', 'bajo']) fs.mkdirSync(path.join(OUT, d), { recursive: true });
  console.log('DEM…'); const dem = await cargarDEM(BBOX); console.log(`DEM: ${dem.n}/${dem.pedidas} teselas z13`);
  const celdas = fs.readdirSync(CELDAS).filter((f) => f.endsWith('.json.gz')).map((f) => { const id = f.replace('.json.gz', ''); const m = /^c(-?\d+)_(-?\d+)$/.exec(id); return { id, fila: +m[1], col: +m[2] }; })
    .filter((c) => !solo || solo.has(c.id));
  const grupos = new Map();
  for (const c of celdas) { const k = `${Math.floor(c.fila / 4)}_${Math.floor(c.col / 4)}`; if (!grupos.has(k)) grupos.set(k, []); grupos.get(k).push(c); }
  const tareas = [...grupos.entries()].map(([k, cs]) => { const [gf, gc] = k.split('_').map(Number); return { gf, gc, celdas: cs }; });
  // grupos grandes primero (balance)
  tareas.sort((a, b) => b.celdas.length - a.celdas.length);
  console.log(`${celdas.length} celdas en ${tareas.length} grupos; ${hilos} hilos`);
  const resultados = [];
  await new Promise((fin) => {
    let i = 0, vivos = 0, hechos = 0;
    for (let h = 0; h < Math.min(hilos, tareas.length); h++) {
      const w = new Worker(fileURLToPath(import.meta.url), { workerData: { grilla }, resourceLimits: { maxOldGenerationSizeMb: 4096 } });
      vivos++;
      const siguiente = () => { if (i < tareas.length) w.postMessage(tareas[i++]); else w.postMessage('fin'); };
      w.on('message', (m) => {
        if (m !== 'listo') { resultados.push(m); hechos++; if (hechos % 20 === 0) console.log(`  ${hechos}/${tareas.length} grupos · ${((Date.now() - t0) / 1000).toFixed(0)} s`); }
        siguiente();
      });
      w.on('error', (e) => { console.error('trabajador', e); });
      w.on('exit', () => { if (--vivos === 0) fin(); });
    }
  });

  // ---- detalle bajo: grupos de 4×4 teselas medias (8 km)
  await listo;
  const bajos = new Map();
  for (const r of resultados) { const k = `${Math.floor(r.gf / 4)}_${Math.floor(r.gc / 4)}`; if (!bajos.has(k)) bajos.set(k, []); bajos.get(k).push(r); }
  const raizHijos = [];
  let total = { bytes: 0, eds: 0, tramos: 0, arboles: 0, fuera: 0, hojas: 0, nv: 0 };
  for (const [k, rs] of bajos) {
    const M = new Malla();
    for (const r of rs) { for (const m of r.bajo.manzanas) manzanaBaja(M, m); for (const t of r.bajo.torres) torreBaja(M, t); }
    const out = glbDe(M, ESCALA.bajo);
    let Lb = out?.L ?? null;
    const hijosB = [];
    for (const r of rs) {
      total.eds += r.stats.eds; total.tramos += r.stats.tramos; total.arboles += r.stats.arboles; total.bytes += r.stats.bytes; total.fuera += r.stats.fuera; total.nv += r.stats.nv;
      let Lm = r.medio?.L ?? null;
      const hojas = r.hojas.map((h) => { total.hojas++; Lm = unir(Lm, h.L); return { boundingVolume: { box: caja(h.L) }, geometricError: 0, content: { uri: `alto/${h.id}.glb` } }; });
      if (!Lm) continue;
      Lb = unir(Lb, Lm);
      const nodo = { boundingVolume: { box: caja(Lm) }, geometricError: 2.5, refine: 'REPLACE', children: hojas };
      if (r.medio) nodo.content = { uri: `medio/${r.medio.id}.glb` };
      hijosB.push(nodo);
    }
    if (!Lb) continue;
    const nb = { boundingVolume: { box: caja(Lb) }, geometricError: 18, refine: 'REPLACE', children: hijosB };
    if (out) { fs.writeFileSync(path.join(OUT, 'bajo', `b${k}.glb`), out.buf); nb.content = { uri: `bajo/b${k}.glb` }; total.bytes += out.buf.length; }
    raizHijos.push({ nb, L: Lb });
  }
  let Lr = null; for (const h of raizHijos) Lr = unir(Lr, h.L);
  // transformación raíz: ENU del ORIGEN → ECEF (para visores genéricos); el visor del repo la invierte y trabaja en metros locales
  const enu = enuAEcef(ORIGEN.lon, ORIGEN.lat, 0);
  const tileset = {
    asset: { version: '1.1', gltfUpAxis: 'Y', generator: 'infra-futuro R3 tiles3d/0.1', tilesetVersion: new Date().toISOString() },
    extras: {
      marco: 'E, N en metros equirectangulares desde el origen (kx = 111320·cos(lat0), ky = 110540), y = cota Terrarium + altura. glTF: x = E, y = arriba, z = −N.',
      origen: ORIGEN, kx: KX, ky: KY,
      atributos: { _FEATURE_ID_0: 'índice en extras.ids del nodo (ID estable de sector2050: edificio o tramo)', _FACHADA: 'u, v en dm (recorrido de fachada / altura sobre la base; en calles: a lo largo / desde el eje)',
        _DATOS: '[tipo | uso << 4, semilla o rango de vía, alto de piso en dm o semiancho de calzada en dm·10, banderas (1 sin ventanas, 2 casa)]', _COTA: '[cota del suelo en dm, altura del edificio en dm]' },
      tipos: { 0: 'muro', 1: 'techo plano', 2: 'teja', 3: 'cornisa', 4: 'calzada', 5: 'vereda', 6: 'solera', 7: 'senda', 8: 'manzana' },
      fuentes: 'Overture Maps Foundation / OpenStreetMap contributors (ODbL), Censo 2024 (INE), sector2050; relieve: Terrarium (Mapzen/AWS Open Data). Sin datos de Google ni ESRI.',
    },
    geometricError: 400,
    root: { transform: enu, boundingVolume: { box: caja(Lr, 50) }, geometricError: 120, refine: 'REPLACE', children: raizHijos.map((h) => h.nb) },
  };
  fs.writeFileSync(path.join(OUT, 'tileset.json'), JSON.stringify(tileset));
  const min = ((Date.now() - t0) / 60000).toFixed(1);
  const resumen = { ...total, MB: +(total.bytes / 2 ** 20).toFixed(1), minutos: +min, grupos: tareas.length, bajos: bajos.size };
  fs.writeFileSync(path.join(OUT, 'resumen.json'), JSON.stringify(resumen, null, 1));
  console.log(resumen);
}

function enuAEcef(lon, lat, h) {
  const a = 6378137, e2 = 6.69437999014e-3, L = lon * Math.PI / 180, B = lat * Math.PI / 180;
  const N = a / Math.sqrt(1 - e2 * Math.sin(B) ** 2);
  const x = (N + h) * Math.cos(B) * Math.cos(L), y = (N + h) * Math.cos(B) * Math.sin(L), z = (N * (1 - e2) + h) * Math.sin(B);
  const E = [-Math.sin(L), Math.cos(L), 0], No = [-Math.sin(B) * Math.cos(L), -Math.sin(B) * Math.sin(L), Math.cos(B)], U = [Math.cos(B) * Math.cos(L), Math.cos(B) * Math.sin(L), Math.sin(B)];
  return [...E, 0, ...No, 0, ...U, 0, x, y, z, 1];
}

if (isMainThread) principal().catch((e) => { console.error(e); process.exit(1); });
else trabajar();
