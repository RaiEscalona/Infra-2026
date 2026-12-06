// Prueba de la escena en vivo (agente Z): escena_viva.ts en Chromium real contra el vite del puerto 5219.
// 1) m1-cerro-navia en vivo vs Python (data/neteo/escenas/m1-cerro-navia): edificios, m² de vereda, X y personas (±10 %).
// 2) Dos lugares arbitrarios (una manzana de Ñuñoa por punto, una zona de Maipú por radio): escena + motor (worker.ts) en < 6 s.
// Uso: (cd visor && timeout 900 npx vite --host 127.0.0.1 --port 5219 --strictPort &)  y luego
//      node scripts/neteo/pruebas/escena_viva_prueba.mjs [iteraciones]
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
const R = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../../..');
const require = createRequire(path.join(R, 'visor/package.json'));
const { chromium } = require('playwright-core');
const URL0 = process.env.VIVA_URL ?? 'http://127.0.0.1:5219';
const ITER = Number(process.argv[2] ?? 6000);
const exe = process.env.CHROME ?? ['/usr/bin/chromium', '/usr/bin/google-chrome'].find(p => fs.existsSync(p));

const py = JSON.parse(fs.readFileSync(path.join(R, 'data/neteo/escenas/m1-cerro-navia/base.json')));
const pyLb = JSON.parse(fs.readFileSync(path.join(R, 'data/neteo/escenas/m1-cerro-navia/linea_base.json')));
const CASOS = [
  { nombre: 'm1-cerro-navia (6 manzanas, en vivo)', sel: { tipo: 'manzanas', manzents: py.origen.manzanas }, modo: 'reestructurar', comparar: true },
  { nombre: 'm1-cerro-navia por radio 110 m', sel: { tipo: 'radio', centro: py.origen.lonlat, radio_m: 110 }, modo: 'reestructurar' },
  { nombre: 'Ñuñoa: una manzana (punto, Plaza Ñuñoa)', sel: { tipo: 'punto', lonlat: [-70.5968, -33.4558] }, modo: 'reestructurar' },
  { nombre: 'Maipú: zona por radio 150 m (centro)', sel: { tipo: 'radio', centro: [-70.7570, -33.5115], radio_m: 150 }, modo: 'reestructurar' },
  { nombre: 'Ñuñoa: modo optimizar (edificio)', sel: { tipo: 'edificio', lonlat: [-70.5968, -33.4558] }, modo: 'optimizar' },
  { nombre: 'Maipú: modo armar (polígono)', sel: { tipo: 'poligono', anillo: [[-70.7585, -33.5125], [-70.7555, -33.5125], [-70.7555, -33.5105], [-70.7585, -33.5105], [-70.7585, -33.5125]] }, modo: 'armar' },
];

const browser = await chromium.launch({ executablePath: exe, headless: true, args: ['--use-gl=swiftshader'] });
const page = await browser.newPage();
page.on('pageerror', e => console.log('[pageerror]', e.message));
await page.goto(URL0 + '/data/neteo/coeficientes.json', { timeout: 30000 });
const salida = [];
for (const c of CASOS) {
  const r = await page.evaluate(async ({ sel, modo, iter }) => {
    const t0 = performance.now();
    const M = await import('/src/sim/neteo/escena_viva.ts');
    const tImp = performance.now() - t0;
    const t1 = performance.now();
    const v = await M.escenaDesdeSeleccion(null, sel, modo);
    const tEsc = performance.now() - t1;
    // motor en su Worker
    const w = new Worker('/src/sim/neteo/motor/worker.ts', { type: 'module' });
    const espera = (tipo) => new Promise((ok, mal) => { const h = (ev) => { if (ev.data.tipo === tipo) { w.removeEventListener('message', h); ok(ev.data); } else if (ev.data.tipo === 'error') { w.removeEventListener('message', h); mal(new Error(ev.data.mensaje)); } }; w.addEventListener('message', h); });
    const t2 = performance.now();
    w.postMessage({ tipo: 'cargar', escena: v.escena, extras: { paquetesAcceso: v.paquetesAcceso } });
    const prep = await espera('preparada');
    const tCargar = performance.now() - t2;
    const t3 = performance.now();
    w.postMessage({ tipo: 'optimizar', restricciones: v.restriccionesPorDefecto, iter, semilla: 7, idCorrida: 'p1' });
    let fin = null, err = null;
    try { fin = await espera('finalistas'); } catch (e) { err = String(e.message); }
    const tMotor = performance.now() - t3;
    w.terminate();
    const e = v.escena;
    return {
      ms: { importar: Math.round(tImp), escena: Math.round(tEsc), cargarWorker: Math.round(tCargar), motor: Math.round(tMotor), total_sin_importar: Math.round(tEsc + tCargar + tMotor) },
      tiempos: v.tiempos, id: e.id, nombre: e.nombre, manzanas: e.parcelas.length, edificios: e.edificios.length, calles: e.calles.length, veredas: e.veredas.length,
      m2_vereda: v.lineaBase.veredas.area_m2.valor, X: v.lineaBase.referencia_X.capex_uf.valor, personas: e.censo.n_per, n60: e.censo.n_edad_60_mas, dif: e.censo.n_dificultad_mover,
      lst: v.lineaBase.calor.lst_verano_c.valor, ndvi: v.lineaBase.verde.ndvi.valor, zona: e.parcelas[0].normativa?.zona ?? null,
      huella: v.lineaBase.edificios.huella_m2.valor, salud: v.lineaBase.servicios.salud_1km.valor.length, paraderos: v.lineaBase.servicios.paraderos_500m.valor.length,
      cobertura: v.cobertura, prep: prep.resumen, motorError: err,
      finalistas: fin ? fin.lista.map(f => ({ nombre: f.nombre, cumple: f.cumple, capex: Math.round(f.sustituto['costo.capex_uf']), acceso_personas: f.sustituto['acceso.personas'], evidencia: f.metricas.acceso?.modo_evidencia ?? null, paquetes: f.metricas.acceso?.paquetes_completos ?? null, conf_acceso: f.metricas.metricas?.['acceso.personas']?.confianza ?? null })) : [],
      paquetes: (v.paquetesAcceso?.paquetes ?? []).map(k => `${k.destino_tipo} ${k.largo_m} m${k.dentro_de_umbral ? '' : ' (fuera de umbral)'}`), idEscena: e.id, pasosAcceso: v.restriccionesPorDefecto.paquetes_acceso,
      evals: fin?.evals ?? 0,
    };
  }, { sel: c.sel, modo: c.modo, iter: ITER });
  salida.push({ caso: c.nombre, ...r });
  console.log(`\n=== ${c.nombre}`);
  console.log(`  ${r.nombre} · ${r.manzanas} manzanas, ${r.edificios} edificios, ${r.calles} calles, ${r.veredas} veredas, ${r.m2_vereda} m² → X ${r.X} UF, ${r.personas} personas (${r.n60} 60+, ${r.dif} dificultad), zona ${r.zona}, LST ${JSON.stringify(r.lst)}, NDVI ${JSON.stringify(r.ndvi)}`);
  console.log(`  ms: ${JSON.stringify(r.ms)} pasos ${JSON.stringify(r.tiempos)}`);
  console.log(`  motor: ${r.evals} evals, ${r.finalistas.length} finalistas ${JSON.stringify(r.finalistas)} ${r.motorError ? 'ERROR ' + r.motorError : ''}`);
  console.log(`  acceso: id ${r.idEscena}, paquetes_acceso=${r.pasosAcceso}, paquetes estimados: ${r.paquetes.join('; ')}`);
  const fa = r.finalistas[0]; if (fa) console.log(`  eje Acceso en la recomendada: evidencia=${fa.evidencia}, paquetes completos=${JSON.stringify(fa.paquetes)}, acceso.personas=${fa.acceso_personas}, confianza=${fa.conf_acceso} → ${fa.evidencia && /estimado/.test(fa.evidencia) ? 'ACTIVO, ESTIMADO' : 'REVISAR'}`);
  console.log(`  cobertura: ${r.cobertura.map(x => `${x.dato}=${x.estado}`).join(', ')}`);
  if (c.comparar) {
    const pyVals = { edificios: py.edificios.length, m2_vereda: pyLb.veredas.area_m2.valor, X: pyLb.referencia_X.capex_uf.valor, personas: py.censo.n_per, huella: pyLb.edificios.huella_m2.valor,
      lst: pyLb.calor.lst_verano_c.valor?.media, ndvi: pyLb.verde.ndvi.valor?.media };
    const vivo = { edificios: r.edificios, m2_vereda: r.m2_vereda, X: r.X, personas: r.personas, huella: r.huella, lst: r.lst?.media, ndvi: r.ndvi?.media };
    console.log('  comparación con Python (m1-cerro-navia/base.json):');
    for (const k of Object.keys(pyVals)) {
      const d = pyVals[k] ? (100 * (vivo[k] - pyVals[k])) / pyVals[k] : NaN;
      console.log(`   ${k.padEnd(10)} python ${String(pyVals[k]).padStart(8)}  vivo ${String(vivo[k]).padStart(8)}  Δ ${d.toFixed(1)} % ${Math.abs(d) <= 10 ? 'OK' : 'FUERA ±10 %'}`);
    }
  }
}
fs.writeFileSync(path.join(R, 'scripts/neteo/pruebas/escena_viva_ultima.json'), JSON.stringify(salida, null, 1));
await browser.close();
