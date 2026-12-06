// R1: cuánto cuesta en el hilo principal armar el entorno de la inmersión (consulta de teselas y extrusión)
import { chromium } from '/home/jeanfb/proyectos/infra-futuro/visor/node_modules/playwright-core/index.mjs';
const BASE = process.argv[2] ?? 'http://127.0.0.1:5220';
const b = await chromium.launch({ executablePath: '/usr/bin/chromium', headless: true, args: ['--ignore-gpu-blocklist', '--enable-gpu', '--use-angle=vulkan'] });
const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
await p.goto(`${BASE}/?sinvuelo&vista=hash#17.2/-33.4204/-70.738/-25/62`, { waitUntil: 'domcontentloaded' });
await p.waitForFunction(() => window.__visor?.ready, null, { timeout: 120000 });
await p.evaluate(() => new Promise((r) => { const m = window.__visor.map; const t = setTimeout(r, 20000); m.once('idle', () => { clearTimeout(t); r(); }); }));
await p.waitForTimeout(1500);
const r = await p.evaluate(async () => {
  const m = window.__visor.map; const out = {};
  let t = performance.now(); const f1 = m.querySourceFeatures('bld-overture', { sourceLayer: 'buildings' }); out.qsf_overture_ms = performance.now() - t; out.n_overture = f1.length;
  t = performance.now(); const f2 = m.querySourceFeatures('omt', { sourceLayer: 'building' }); out.qsf_omt_ms = performance.now() - t; out.n_omt = f2.length;
  const E = await import('/src/inmersion/entorno.ts');
  t = performance.now(); const e = E.edificiosDelMapa(m, -70.738, -33.4204, 420); out.edificiosDelMapa_ms = performance.now() - t; out.n = e.edificios.length;
  const THREE = await (await import('/src/inmersion/motor.ts')).cargarThree();
  t = performance.now(); E.calles(THREE, m, -70.738, -33.4204, 420); out.calles_ms = performance.now() - t;
  out.terreno = window.__render?.terreno?.estado?.();
  return out;
});
console.log(JSON.stringify(r, null, 1));
await b.close();
