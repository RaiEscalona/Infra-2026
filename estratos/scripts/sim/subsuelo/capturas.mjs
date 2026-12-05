// Capturas del módulo subsuelo. Uso: node scripts/sim/subsuelo/capturas.mjs [base_url]
import { chromium } from '/home/jeanfb/proyectos/infra-futuro/visor/node_modules/playwright-core/index.mjs';
import fs from 'node:fs';
const BASE = process.argv[2] ?? 'http://127.0.0.1:5193';
const OUT = '/home/jeanfb/proyectos/infra-futuro/visor/capturas';
const exe = ['/usr/bin/chromium', '/usr/bin/google-chrome'].find((p) => fs.existsSync(p));
const browser = await chromium.launch({ executablePath: exe, headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
const idle = (ms = 40000) => page.evaluate((ms) => new Promise((r) => { const m = window.__visor.map; const t = setTimeout(() => r('timeout'), ms);
  const chk = () => { if (m.loaded() && m.areTilesLoaded() && !m.isMoving()) { clearTimeout(t); r('idle'); } else m.once('idle', () => { clearTimeout(t); r('idle'); }); }; chk(); }), ms);
async function escena(nombre, hash, punto, proyecto) {
  await page.goto(`${BASE}/?sinvuelo#${hash}`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__visor?.ready && window.__visor?.sims?.regs?.some((r) => r.mod.id === 'subsuelo' && r.ok), null, { timeout: 240000 });
  await page.evaluate(() => { const m = window.__visor.map; if (m.getLayoutProperty('ss-zonas', 'visibility') !== 'visible') window.__visor.sims.activar('subsuelo'); });
  console.log(nombre, await idle());
  if (punto) {
    await page.evaluate(([p, pr]) => window.__visor.sims.sondear(pr ? { tipo: 'proyecto', punto: p, proyecto: { pisos: pr, altura: pr * 3, uso: 'residencial', variante: 'A' } } : { tipo: 'punto', punto: p }), [punto, proyecto]);
    await page.waitForTimeout(2500);
  }
  await page.waitForTimeout(1200);
  console.log(await page.evaluate(() => { const m = window.__visor.map; return JSON.stringify(['ss-zonas','ss-edif','ss-edif-res','ss-corte','edificios'].map((id) => [id, m.getLayer(id) ? m.getLayoutProperty(id, 'visibility') : 'NO', m.getLayer(id) ? m.queryRenderedFeatures(undefined, { layers: [id] }).length : 0])); }));
  await page.screenshot({ timeout: 120000, path: `${OUT}/sim-subsuelo-${nombre}.png` });
  const txt = await page.evaluate(() => document.getElementById('sondaje')?.innerText ?? '');
  console.log(txt.slice(0, 1500));
}
if (!process.env.SOLO3D) await escena('01-cuenca', '11.2/-33.45/-70.68/0/0', null);
await escena('02-pudahuel-3d', '16/-33.445/-70.7375/-20/60', [-70.7375, -33.4450]);
await escena('03-proyecto', '14.6/-33.32/-70.745/20/55', [-70.745, -33.32], 12);
console.log('ERRORES', errors.slice(0, 10));
await browser.close();
