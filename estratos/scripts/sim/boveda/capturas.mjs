// Capturas del módulo boveda. Uso: node scripts/sim/boveda/capturas.mjs [base_url] [escena...]
import { createRequire } from 'node:module';
import fs from 'node:fs';
const require = createRequire(new URL('../../../visor/package.json', import.meta.url));
const { chromium } = require('playwright-core');

const BASE = process.argv[2] ?? 'http://127.0.0.1:5192';
const only = process.argv.slice(3);
const OUT = new URL('../../../visor/capturas/', import.meta.url).pathname;
const exe = ['/usr/bin/chromium', '/usr/bin/google-chrome'].find((p) => fs.existsSync(p));
const browser = await chromium.launch({ executablePath: exe, headless: true, args: process.env.GL ? ['--ignore-gpu-blocklist', '--enable-gpu', `--use-angle=${process.env.GL}`] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
// Otros agentes editan visor/src: se corta el websocket de HMR para que vite no recargue la página a mitad de la prueba.
await page.routeWebSocket(/.*/, () => {});
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => { if (m.type() === 'error' || /boveda/.test(m.text())) errors.push(m.text()); });
const idle = (ms = 25000) => page.evaluate((ms) => new Promise((r) => {
  const m = window.__visor?.map; const t = setTimeout(() => r('timeout'), ms);
  const chk = () => { if (m.loaded() && m.areTilesLoaded() && !m.isMoving()) { clearTimeout(t); r('idle'); } else m.once('idle', () => { clearTimeout(t); r('idle'); }); };
  chk();
}), ms);
const shot = async (n) => { await page.waitForTimeout(1200); await page.screenshot({ path: `${OUT}sim-boveda-${n}.png`, timeout: 120000 }); console.log('captura', n); };
const anio = (a) => page.evaluate((a) => { const i = document.getElementById('g-anio'); i.value = String(a); i.dispatchEvent(new Event('input')); }, a);

await page.goto(`${BASE}/?sinvuelo&noche=1#5.6/-29.6/-70.1/18/58`, { waitUntil: 'domcontentloaded' });
await page.waitForFunction(() => window.__visor?.ready && window.__visor?.sims?.regs?.some((r) => r.mod.id === 'boveda' && r.ok), null, { timeout: 90000 });
await page.evaluate(() => window.__visor.sims.activar('boveda'));
await page.waitForTimeout(3000); console.log(await idle());

const scenes = {
  async 'a-2024'() { await anio(2024); await page.waitForTimeout(1500); await idle(); await shot('a-2024'); },
  async 'b-2014'() { await anio(2014); await page.waitForTimeout(1500); await idle(); await shot('b-2014'); },
  async 'c-2040'() { await anio(2040); await page.waitForTimeout(1500); await idle(); await shot('c-2040'); },
  async 'd-recambio'() {
    await page.evaluate(() => { const c = document.getElementById('bov-rec'); c.checked = true; c.dispatchEvent(new Event('change')); });
    await page.waitForTimeout(1500); await idle(); await shot('d-recambio');
  },
  async 'e-pachon'() {
    await page.evaluate(() => window.__visor.map.jumpTo({ center: [-70.95, -30.05], zoom: 8.3, pitch: 64, bearing: 40 }));
    await page.waitForTimeout(1500); await idle(); await shot('e-pachon');
  },
  async 'f-sondeo'() {
    await page.evaluate(() => window.__visor.sims.sondear({ tipo: 'punto', punto: [-71.25, -29.91], cut: '04101' }));
    await page.waitForTimeout(3000); await shot('f-sondeo');
    const t = await page.evaluate(() => document.getElementById('sondaje')?.innerText.slice(0, 900)); console.log(t);
  },
  async 'g-panel'() {
    await page.evaluate(() => { const p = document.querySelector('.sim-panel[data-id=boveda]'); p?.scrollIntoView(); const ip = document.getElementById('info-panel'); if (ip) ip.scrollTop = 99999; });
    await shot('g-panel');
  },
};
for (const [n, f] of Object.entries(scenes)) if (!only.length || only.includes(n)) { try { await f(); } catch (e) { console.log('fallo', n, e.message); } }
const chk = await page.evaluate(() => {
  const r = window.__visor.sims.regs.find((x) => x.mod.id === 'boveda');
  return { ok: r.ok, err: r.error };
});
console.log(JSON.stringify(chk));
console.log('errores:', errors.slice(0, 12).join('\n'));
await browser.close();
