// Capturas de verificación del módulo fuego-aire. Uso: node scripts/sim/fuego-aire/capturas.mjs [base] [escena...]
import path from 'node:path';
import fs from 'node:fs';
const VISOR = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../../../visor');
const { chromium } = await import(path.join(VISOR, 'node_modules/playwright-core/index.mjs'));
const BASE = process.argv[2] ?? 'http://127.0.0.1:5194';
const only = process.argv.slice(3);
const OUT = path.join(VISOR, 'capturas');
const exe = ['/usr/bin/chromium', '/usr/bin/google-chrome'].find((p) => fs.existsSync(p));
const browser = await chromium.launch({ executablePath: exe, headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
const errors = [];
// sin HMR: otros agentes editan archivos y vite recargaría la página a mitad de la prueba
await page.routeWebSocket(/.*/, () => {});
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => { if (m.type() === 'error' || m.text().includes('fuego-aire')) errors.push(m.text()); });
const idle = (ms = 40000) => page.evaluate((ms) => new Promise((r) => {
  const m = window.__visor?.map; const t = setTimeout(() => r('timeout'), ms);
  const chk = () => { if (m.loaded() && m.areTilesLoaded() && !m.isMoving()) { clearTimeout(t); r('idle'); } else m.once('idle', () => { clearTimeout(t); r('idle'); }); };
  chk();
}), ms);
const shot = async (n) => { await page.waitForTimeout(1500); await page.screenshot({ path: `${OUT}/sim-fuego-aire-${n}.png`, timeout: 120000 }); console.log('captura', n); };
async function abrir(hash, n = 3) {
  try { await abrir0(hash); } catch (e) { if (n > 1) { console.log('reintento', e.message.slice(0, 80)); return abrir(hash, n - 1); } throw e; }
}
async function abrir0(hash) {
  await page.goto('about:blank'); // cambiar solo el hash no recarga y el módulo quedaría alternado
  await page.goto(`${BASE}/?sinvuelo#${hash}`, { waitUntil: 'domcontentloaded', timeout: 90000 });
  await page.waitForFunction(() => window.__visor?.sims?.regs?.some((r) => r.mod.id === 'fuego-aire' && r.ok), null, { timeout: 120000 });
  await page.evaluate(() => window.__visor.sims.activar('fuego-aire'));
  await page.waitForTimeout(2500);
  await idle();
}
async function sondear(pt, extra = {}) {
  const ls = await page.evaluate(async ([pt, extra]) => {
    const r = window.__visor.sims.regs.find((x) => x.mod.id === 'fuego-aire');
    const sel = { tipo: extra.proyecto ? 'proyecto' : 'punto', punto: pt, ...extra };
    await window.__visor.sims.sondear(sel);
    return await r.mod.leer(r.ctx, sel);
  }, [pt, extra]);
  console.log(JSON.stringify(ls.map((l) => [l.estrato, l.etiqueta, l.valor, l.unidad ?? '', l.confianza]), null, 0));
}
const escenas = {
  async vina() { await abrir('12.8/-33.045/-71.515/35/60'); await page.evaluate(() => document.querySelector('#fa-modo [data-m=fuego]')?.click()); await sondear([-71.5151, -33.03875]); await idle(); await shot('vina'); },
  async pre() { await abrir('12.6/-33.49/-70.54/70/62'); await page.evaluate(() => document.querySelector('#fa-modo [data-m=fuego]')?.click()); await sondear([-70.53849, -33.49665]); await idle(); await shot('precordillera'); },
  async aire() {
    await abrir('13.8/-33.418/-70.613/60/58');
    await page.evaluate(() => document.querySelector('#fa-modo [data-m=aire]')?.click());
    const c = [-70.61711, -33.41532], dx = 0.0002, dy = 0.00011; // torre de ~37 x 24 m en una celda canal
    const poly = { type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: [[[c[0] - dx, c[1] - dy], [c[0] + dx, c[1] - dy], [c[0] + dx, c[1] + dy], [c[0] - dx, c[1] + dy], [c[0] - dx, c[1] - dy]]] } };
    await sondear(c, { proyecto: { poligono: poly, altura: 80, pisos: 26, uso: 'residencial', variante: 'A' } });
    await idle(); await shot('aire');
  },
};
for (const [k, f] of Object.entries(escenas)) if (!only.length || only.includes(k)) { try { await f(); } catch (e) { console.log('ERROR', k, e.message); } }
console.log('errores:', errors.slice(0, 12));
await browser.close();
