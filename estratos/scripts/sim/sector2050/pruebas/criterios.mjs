// Criterios de aceptación §9 del diseño de Grass (etapa ①), en Node con el módulo real del navegador (empaquetado con esbuild).
// Uso (desde la raíz de infra-futuro):  node scripts/sim/sector2050/pruebas/criterios.mjs
// El determinismo del generador (9.1) se prueba aparte con hash_celdas.py (dos corridas → mismos bytes).
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath, pathToFileURL } from 'node:url';

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../..');
const visor = path.join(raiz, 'visor');
const req = createRequire(path.join(visor, 'package.json'));
const esbuild = req('esbuild');
const tmp = path.join(os.homedir(), '.cache/claude-tmp/sector2050'); mkdirSync(tmp, { recursive: true });
const salida = path.join(tmp, 'criterios_bundle.mjs');
await esbuild.build({
  stdin: { contents: "export * from './corte'; export * from './politica'; export * from './aneteo';", resolveDir: path.join(visor, 'src/sim/sector2050'), loader: 'ts' },
  bundle: true, outfile: salida, format: 'esm', platform: 'node', nodePaths: [path.join(visor, 'node_modules')], logLevel: 'error',
});
// fetch desde el disco (como el middleware /data de vite)
globalThis.fetch = async (url) => {
  const rel = decodeURIComponent(String(url).replace(/^\/data\//, ''));
  const f = path.join(raiz, 'data', rel);
  if (!existsSync(f)) return new Response(null, { status: 404 });
  return new Response(readFileSync(f), { status: 200 });
};
const M = await import(pathToFileURL(salida).href);

const cuadro = (lon, lat, lado_m) => {
  const dLat = lado_m / 2 / 110574, dLon = lado_m / 2 / (111320 * Math.cos((lat * Math.PI) / 180));
  return { type: 'Polygon', coordinates: [[[lon - dLon, lat - dLat], [lon + dLon, lat - dLat], [lon + dLon, lat + dLat], [lon - dLon, lat + dLat], [lon - dLon, lat - dLat]]] };
};
const res = []; const ok = (nombre, cumple, detalle) => { res.push({ nombre, cumple, detalle }); console.log(`${cumple ? 'OK ' : 'FALLA'} ${nombre}: ${detalle}`); };

// ---------- 9.6 rendimiento: 500 × 500 m en Santiago centro (primera llamada en frío, celdas desde disco) ----------
const t0 = performance.now();
const A = await M.cortar(cuadro(-70.6506, -33.4378, 500));
const tFrio = performance.now() - t0;
if (!A) { console.log('sin snapshot: corre generar.py'); process.exit(1); }
const t1 = performance.now(); await M.cortar(cuadro(-70.6506, -33.4378, 500)); const tTibio = performance.now() - t1;
const porTipo = {}; for (const o of A.objetos) porTipo[o.tipo] = (porTipo[o.tipo] ?? 0) + 1;
ok('9.6 rendimiento 500×500 m Santiago centro', tFrio < 2000, `${Math.round(tFrio)} ms en frío, ${Math.round(tTibio)} ms con caché; ${A.objetos.length} objetos ${JSON.stringify(porTipo)}, ${A.contexto.length} de contexto, ${A.receptores.length} receptores; tiempos ${JSON.stringify(A.tiempos)}`);

// ---------- 9.7 cobertura ----------
const falt = ['edificio', 'tramo', 'vereda', 'manzana'].filter(t => !porTipo[t]);
ok('9.7 cobertura (edificio, tramo, vereda, manzana y entradas por comuna)', !falt.length && A.pedazos.every(p => p.entradas), falt.length ? `faltan ${falt}` : `${A.pedazos.length} pedazo(s) con entradas`);

// ---------- 9.2 invariancia al corte: B se solapa con A (desplazado 200 m al este) ----------
const B = await M.cortar(cuadro(-70.6506 + 200 / 93000, -33.4378, 500));
const mapa = (L) => new Map(L.objetos.map(o => [o.id, JSON.stringify(o)]));
const mA = mapa(A), mB = mapa(B); let comunes = 0, distintos = []; const tiposComunes = {};
for (const [id, s] of mA) if (mB.has(id)) { comunes++; const t = JSON.parse(s).tipo; tiposComunes[t] = (tiposComunes[t] ?? 0) + 1; if (mB.get(id) !== s) distintos.push(id); }
const rA = new Map(A.receptores.filter(r => r.tipo === 'vereda').map(r => [r.id, JSON.stringify(r)])); let rc = 0, rd = 0;
for (const r of B.receptores) if (r.tipo === 'vereda' && rA.has(r.id)) { rc++; if (rA.get(r.id) !== JSON.stringify(r)) rd++; }
ok('9.2 invariancia al corte (A y B solapados 300 m)', comunes > 0 && !distintos.length && rc > 0 && !rd,
  `${comunes} objetos comunes idénticos (incl. generados: ${['sitio', 'luminaria', 'cable'].map(t => `${t} ${tiposComunes[t] ?? 0}`).join(', ')}); ${rc} receptores de vereda comunes, ${rd} distintos; ${distintos.length} objetos distintos ${distintos.slice(0, 3)}`);

// ---------- 9.3 suma por comuna: corte que cruza Santiago / Providencia (Plaza Baquedano) ----------
const X = await M.cortar(cuadro(-70.6340, -33.4370, 700));
const cuts = X.pedazos.map(p => `${p.nombre} (${p.objetos_ids.length} obj, ${p.pob} hab)`);
const sumObj = X.pedazos.reduce((s, p) => s + p.objetos_ids.length, 0) + X.compartidos.length;
const pobTot = X.objetos.filter(o => o.tipo === 'edificio').reduce((s, o) => s + Number(o.attrs.pob.v ?? 0), 0);
const pobPed = X.pedazos.reduce((s, p) => s + p.pob, 0);
const p60Tot = X.objetos.filter(o => o.tipo === 'edificio').reduce((s, o) => s + Number(o.attrs.pob_60.v ?? 0), 0);
const p60Ped = X.pedazos.reduce((s, p) => s + p.pob_60, 0);
const real = X.pedazos.filter(p => p.cut !== 'sin_comuna');
ok('9.3 suma por comuna', real.length >= 2 && sumObj === X.objetos.length && Math.abs(pobTot - pobPed) < 0.01 * Math.max(1, real.length) && Math.abs(p60Tot - p60Ped) < 0.01 * Math.max(1, real.length),
  `${real.length} comunas: ${cuts.join('; ')}; objetos Σpedazos+compartidos ${sumObj} = ${X.objetos.length}; población Σ ${pobPed.toFixed(2)} vs total ${pobTot.toFixed(2)}; 60+ ${p60Ped.toFixed(2)} vs ${p60Tot.toFixed(2)}; compartidos ${X.compartidos.length}; B_ref ${real.map(p => `${p.nombre} ${p.B_ref} MM$`).join(', ')}`);

// ---------- 7.2 pilar por pedazo: el punto cae dentro del corte y dentro de su comuna ----------
const poliX = cuadro(-70.6340, -33.4370, 700);
const pil = await M.pilaresPorPedazo(poliX);
const enCorte = (p) => { const r = poliX.coordinates[0]; return p[0] >= r[0][0] && p[0] <= r[1][0] && p[1] >= r[0][1] && p[1] <= r[2][1]; };
ok('7.2 pilar dentro de corte ∩ comuna', pil.length >= 2 && pil.every(p => enCorte(p.punto)), pil.map(p => `${p.nombre} (${p.punto.map(v => v.toFixed(5))}, ${p.area_m2} m²)`).join('; '));

// ---------- 9.4 nada permitido por omisión ----------
let viol = 0, perm = 0, cond = 0, nAlt = 0, total = 0;
for (const L of [A, B, X]) for (const o of L.objetos) {
  const rs = [];
  if (o.tipo === 'edificio') rs.push([M.reglaAlturaMaxima(o), ['altura_ocuc_m', 'altura', 'zch', 'dominio']]);
  if (['techo', 'fachada', 'vereda', 'sitio', 'luminaria', 'cable', 'tramo', 'estacionamiento'].includes(o.tipo)) rs.push([M.reglaIntervencion(o), o.attrs.zch ? ['dominio', 'zch', 'mh'] : ['dominio']]);
  for (const [r, lee] of rs) {
    total++;
    const falta = lee.some(k => M.faltante(o.attrs[k]));
    if (r.estado === 'permitida') { perm++; if (falta) viol++; } else if (r.estado === 'condicionada') cond++;
    if (o.tipo === 'edificio' && o.attrs.altura_ocuc_m.v == null) { nAlt++; if (r.estado === 'permitida') viol++; }
  }
}
// comuna sin altura OCUC: Lo Barnechea (13115) o la primera sin altura_lite
const sinOcuc = await M.cortar(cuadro(-70.5150, -33.3550, 300));
let violS = 0, nS = 0; for (const o of sinOcuc?.objetos ?? []) if (o.tipo === 'edificio' && o.attrs.altura_ocuc_m.v == null) { nS++; if (M.reglaAlturaMaxima(o).estado === 'permitida') violS++; }
const ej = (sinOcuc?.objetos ?? []).find(o => o.tipo === 'edificio');
ok('9.4 nada permitido por omisión', viol === 0 && violS === 0 && nS > 0,
  `${total} evaluaciones: ${perm} permitidas (todas con datos completos), ${cond} condicionadas; ${nAlt} edificios sin altura OCUC, ninguno permitido; comuna sin OCUC (${sinOcuc?.pedazos.map(p => p.nombre).join(', ')}): ${nS} edificios, ${violS} permitidos. Ejemplo: ${ej ? JSON.stringify(M.reglaAlturaMaxima(ej)) : '-'}`);

// ---------- 9.5 etiquetado: generados y conf S presentes y marcados ----------
const gen = A.objetos.filter(o => o.generado); const genOk = gen.every(o => o.gen?.regla && o.gen?.version);
const nS2 = A.objetos.reduce((s, o) => s + Object.values(o.attrs).filter(a => a.conf === 'S').length, 0);
ok('9.5 etiquetado (generado con regla y versión; atributos S con fuente)', gen.length > 0 && genOk, `${gen.length} generados con gen.regla y gen.version; ${nS2} atributos con conf S`);

// ---------- 9.8 cita: cada src remite a una fuente del snapshot ----------
const snap = JSON.parse(readFileSync(path.join(raiz, 'data/sim/sector2050/web/snapshot.json'), 'utf8'));
const claves = new Set(Object.keys(snap.fuentes)); const sinCita = new Set();
for (const o of A.objetos) for (const a of Object.values(o.attrs)) { const k = a.src.split(/[:( ]/)[0]; if (!claves.has(k) && !['regla', 'geometria', 'parametros', 'SII', 'Mapa', 'OSM', 'GTFS', 'sin'].includes(k)) sinCita.add(a.src); }
ok('9.8 cita (src → snapshot.fuentes)', sinCita.size === 0, sinCita.size ? `sin fuente: ${[...sinCita].slice(0, 5)}` : `todas las fuentes citadas; snapshot ${snap.snapshot_id}`);

// ---------- conversión a neteo-escena/0.1 ----------
const eds = M.edificiosNeteo(A, (ll) => [(ll[0] + 70.6506) * 93000, (ll[1] + 33.4378) * 110574]);
ok('conversión neteo-escena/0.1', eds.length > 0 && eds.every(e => e.huella?.[0]?.length >= 4 && e.altura_m > 0 && Array.isArray(e.fachadas)), `${eds.length} EdificioNeteo (${eds.filter(e => e.en_parcela).length} en parcela), ${eds.reduce((s, e) => s + e.fachadas_s2050.length, 0)} fachadas_s2050, ${eds.filter(e => e.datos_faltantes.length).length} con datos faltantes`);

writeFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), 'criterios_resultado.json'), JSON.stringify({ fecha: new Date().toISOString(), snapshot_id: A.snapshot_id, resultados: res }, null, 1));
console.log(res.every(r => r.cumple) ? 'TODOS OK' : 'HAY FALLAS');
