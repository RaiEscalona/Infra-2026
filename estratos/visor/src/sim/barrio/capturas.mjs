// Capturas del módulo barrio. Uso (desde visor/): node src/sim/barrio/capturas.mjs [http://127.0.0.1:5198]
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import path from 'node:path';

const BASE = process.argv[2] ?? 'http://127.0.0.1:5198';
const OUT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../../../capturas');
const exe = ['/usr/bin/chromium', '/usr/bin/google-chrome'].find((p) => fs.existsSync(p));
const browser = await chromium.launch({ executablePath: exe, headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
const errs = [];
page.on('pageerror', (e) => errs.push(String(e)));
page.on('console', (m) => { if (m.type() === 'error' || /barrio/.test(m.text())) errs.push(m.text()); });
// otros agentes editan src/ en paralelo: se filtran los avisos de recarga del HMR para que la página no se recargue a mitad de la prueba
await page.routeWebSocket(/127\.0\.0\.1:\d+/, (ws) => {
  const server = ws.connectToServer();
  server.onMessage((m) => { if (!/full-reload|"update"/.test(String(m))) ws.send(m); });
  ws.onMessage((m) => server.send(m));
});
try {
  // Providencia / Los Leones (L1-L6), vista 3D
  await page.goto(`${BASE}/?sinvuelo#15.3/-33.4235/-70.6085/-25/55`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__visor?.ready, null, { timeout: 120000 });
  await page.waitForTimeout(4000);
  await page.waitForFunction(() => window.__visor?.ready, null, { timeout: 120000 });
  await page.waitForFunction(() => window.__visor?.sims?.regs?.some((r) => r.mod.id === 'barrio' && r.ok), null, { timeout: 60000 });
  const P = [-70.6085, -33.4235];
  await page.evaluate(() => window.__visor.sims.activar('barrio'));
  await page.evaluate(() => document.getElementById('g-hora') && ((e) => { e.value = '8'; e.dispatchEvent(new Event('input')); })(document.getElementById('g-hora')));
  const t0 = Date.now();
  await page.evaluate((p) => {
    const c = [[p[0] - 0.0004, p[1] - 0.0003], [p[0] + 0.0004, p[1] - 0.0003], [p[0] + 0.0004, p[1] + 0.0003], [p[0] - 0.0004, p[1] + 0.0003], [p[0] - 0.0004, p[1] - 0.0003]];
    return window.__visor.sims.sondear({ tipo: 'proyecto', punto: p, cut: '13123',
      proyecto: { poligono: { type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: [c] } }, altura: 60, pisos: 20, uso: 'residencial', variante: 'A' } });
  }, P);
  console.log('sondear ms', Date.now() - t0);
  await page.waitForTimeout(6000);
  const txt = await page.evaluate(() => document.querySelector('.sim-panel[data-id="barrio"]')?.innerText ?? '');
  console.log(txt.slice(0, 3500));
  await page.screenshot({ path: `${OUT}/sim-barrio-01-providencia.png`, timeout: 120000 });
  // vista amplia de venas a las 08:00
  await page.evaluate(() => { const m = window.__visor.map; m.jumpTo({ center: [-70.63, -33.45], zoom: 11.6, pitch: 40, bearing: 0 }); });
  await page.waitForTimeout(5000);
  await page.screenshot({ path: `${OUT}/sim-barrio-02-venas.png`, timeout: 120000 });
  // Santiago centro
  await page.evaluate(() => { const m = window.__visor.map; m.jumpTo({ center: [-70.6506, -33.4378], zoom: 15, pitch: 50, bearing: 20 }); });
  await page.evaluate((p) => window.__visor.sims.sondear({ tipo: 'punto', punto: p, cut: '13101' }), [-70.6506, -33.4378]);
  await page.waitForTimeout(6000);
  await page.screenshot({ path: `${OUT}/sim-barrio-03-centro.png`, timeout: 120000 });
} finally {
  console.log('errores:', errs.slice(0, 15).join('\n'));
  await browser.close();
}
