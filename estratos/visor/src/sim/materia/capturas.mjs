// Capturas del banco de pruebas de materia. Uso: node src/sim/materia/capturas.mjs [base] [accion...]
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import path from 'node:path';
const BASE = process.argv[2] ?? 'http://127.0.0.1:5195';
const acciones = process.argv.slice(3).length ? process.argv.slice(3) : ['comuna', 'zona', 'A', 'B'];
const OUT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../../../capturas');
const exe = ['/usr/bin/chromium', '/usr/bin/google-chrome'].find((p) => fs.existsSync(p));
const browser = await chromium.launch({ executablePath: exe, headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
const errors = [];
// Otros agentes editan el núcleo y vite recarga la página: en las capturas se apaga el socket de HMR.
await page.addInitScript(() => { window.WebSocket = class { constructor() { this.readyState = 0; } addEventListener() {} removeEventListener() {} send() {} close() {} }; });
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errors.push(m.text()); });
for (const a of acciones) {
  await page.goto(`${BASE}/src/sim/materia/demo.html?a=${a}`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__visor?.ready, null, { timeout: 280000 });
  await page.waitForTimeout(1500);
  await page.evaluate(() => new Promise((r) => { const m = window.__visor.map; const t = setTimeout(r, 40000); const c = () => (m.loaded() && m.areTilesLoaded() && !m.isMoving() ? (clearTimeout(t), r()) : setTimeout(c, 300)); c(); }));
  await page.waitForTimeout(1500);
  await page.screenshot({ path: `${OUT}/sim-materia-${a}.png` });
  console.log('captura', a);
}
console.log(errors.slice(0, 15).join('\n'));
await browser.close();
