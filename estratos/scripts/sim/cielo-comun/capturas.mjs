// Capturas de verificación de Cielo Común. Uso: node scripts/sim/cielo-comun/capturas.mjs [base_url]
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
const VISOR = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../../../visor');
const { chromium } = createRequire(VISOR + '/package.json')('playwright-core');
const BASE = process.argv[2] ?? 'http://127.0.0.1:5191';
const OUT = path.join(VISOR, 'capturas');
const exe = ['/usr/bin/chromium', '/usr/bin/google-chrome'].find((p) => fs.existsSync(p));
const gl = process.env.GL ?? 'swiftshader';
const browser = await chromium.launch({ executablePath: exe, headless: true, args: gl === 'swiftshader' ? ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] : ['--ignore-gpu-blocklist', '--enable-gpu', `--use-angle=${gl}`] });
const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
const errores = [];
page.on('pageerror', (e) => errores.push(String(e)));
page.on('console', (m) => { if (m.type() === 'error' || m.text().includes('[sim')) errores.push(m.text()); });
const idle = (ms = 40000) => page.evaluate((ms) => new Promise((r) => {
  const m = window.__visor?.map; const t = setTimeout(() => r('timeout'), ms);
  const chk = () => { if (m.loaded() && m.areTilesLoaded() && !m.isMoving()) { clearTimeout(t); r('idle'); } else m.once('idle', () => { clearTimeout(t); r('idle'); }); };
  chk();
}), ms);
const shot = async (n) => { await page.waitForTimeout(1200); await page.screenshot({ path: `${OUT}/sim-cielo-comun-${n}.png`, timeout: 120000 }); console.log('captura', n); };
const esperarSims = () => page.waitForFunction(() => window.__visor?.sims?.regs?.some((r) => r.mod.id === 'cielo-comun' && r.ok), null, { timeout: 60000 });

try {
  // 1) punto en una calle de Providencia (Av. Providencia / Los Leones), noche del escenario
  const P = [-70.6098, -33.4228];
  await page.goto(`${BASE}/?sinvuelo#16.6/${P[1]}/${P[0]}/-20/60`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__visor?.ready, null, { timeout: 60000 });
  await esperarSims(); console.log(await idle());
  await page.evaluate(() => window.__visor.sims.activar('cielo-comun'));
  await page.waitForTimeout(1500); await idle(20000);
  const t0 = Date.now();
  await page.evaluate((P) => window.__visor.sims.sondear({ tipo: 'punto', punto: P, cut: '13123' }), P);
  await page.waitForFunction(() => document.querySelector('.cc-domo'), null, { timeout: 30000 });
  console.log('punto listo en', Date.now() - t0, 'ms');
  console.log(await page.evaluate(() => [...document.querySelectorAll('.cc-card')].map((c) => c.innerText.replace(/\n/g, ' ')).join(' | ')));
  await idle(15000); await shot('1-punto');
  // panel con scroll hasta la cúpula
  await page.evaluate(() => document.querySelector('.cc-domo')?.scrollIntoView({ block: 'start' }));
  await shot('2-cupula');

  // 2) proyecto A y B en el mismo lote
  const poly = { type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: [[[-70.6106, -33.4235], [-70.6100, -33.4235], [-70.6100, -33.4240], [-70.6106, -33.4240], [-70.6106, -33.4235]]] } };
  for (const v of ['A', 'B']) {
    const t1 = Date.now();
    await page.evaluate(({ poly, v }) => window.__visor.sims.sondear({ tipo: 'proyecto', punto: [-70.6103, -33.42375], cut: '13123',
      proyecto: { poligono: poly, altura: 72, pisos: 24, uso: 'residencial', variante: v } }), { poly, v });
    await page.waitForFunction(() => document.querySelector('.cc-ab'), null, { timeout: 40000 });
    await page.waitForTimeout(500);
    console.log(`proyecto ${v} listo en`, Date.now() - t1, 'ms');
  }
  console.log(await page.evaluate(() => document.querySelector('.cc-ab')?.innerText));
  await page.evaluate(() => window.__visor.map.jumpTo({ center: [-70.6103, -33.4238], zoom: 16.9, pitch: 58, bearing: 20 }));
  await idle(20000);
  await page.evaluate(() => document.querySelector('.cc-hist')?.scrollIntoView({ block: 'start' }));
  await shot('3-proyecto');
  await page.evaluate(() => document.querySelector('.dsn')?.scrollIntoView({ block: 'start' }));
  await page.fill('.dsn input[data-id=tcc]', '3000'); await page.fill('.dsn input[data-id=fach]', '4');
  await page.locator('.dsn input[data-id=fach]').dispatchEvent('input');
  await shot('4-norma');
} catch (e) { console.error('FALLO', e); await page.screenshot({ path: `${OUT}/sim-cielo-comun-error.png` }); }
console.log('errores:', errores.slice(0, 15));
await browser.close();
