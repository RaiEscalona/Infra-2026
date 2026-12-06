// R2 · prueba del modo Fotorrealista en el mapa: carga, recorte, divisor, raycast y fps con GPU real.
// Uso: node scripts/r2/fotorreal_prueba.mjs [base] [fuente=muestra] [lugar=cn|centro]
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import path from 'node:path';
const BASE = process.argv[2] ?? 'http://127.0.0.1:5221';
const FUENTE = process.argv[3] ?? 'muestra';
const LUGAR = process.argv[4] ?? 'cn';
const L = { cn: { ll: [-70.7456, -33.4225], nom: 'cerro-navia' }, centro: { ll: [-70.6506, -33.4378], nom: 'stgo-centro' } }[LUGAR];
const OUT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../../capturas/render');
fs.mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.CHROME ?? '/usr/bin/chromium', headless: true,
  args: ['--ignore-gpu-blocklist', '--enable-gpu', `--use-angle=${process.env.GL ?? 'vulkan'}`, '--disable-gpu-vsync', '--disable-frame-rate-limit'] });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const errores = [];
page.on('pageerror', (e) => errores.push(String(e).slice(0, 300)));
page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errores.push(m.type() + ': ' + m.text().slice(0, 300)); });
const shot = (n) => page.screenshot({ path: `${OUT}/fr-${FUENTE}-${L.nom}-${n}.png` });
const res = { fuente: FUENTE, lugar: L.nom };
await page.goto(`${BASE}/?sinvuelo&vista=hash&fotorreal=${FUENTE}&t=${Date.now()}#17.2/${L.ll[1]}/${L.ll[0]}/30/62`, { waitUntil: 'domcontentloaded' });
await page.waitForFunction(() => window.__visor?.map?.loaded?.(), null, { timeout: 120000 }).catch(() => {});
await page.waitForTimeout(2500);
res.gpu = await page.evaluate(() => { const c = document.createElement('canvas').getContext('webgl2'); const d = c.getExtension('WEBGL_debug_renderer_info'); return c.getParameter(d.UNMASKED_RENDERER_WEBGL); });
await shot('0-normal');
const t0 = Date.now();
await page.evaluate(async () => {
  const b = document.getElementById('btn-foto');
  if (b && !b.disabled && b.offsetParent) b.click();
  else { const m = await import('/src/photoreal.ts'); await m.enablePhotoreal(window.__visor.map); }
});
await page.waitForFunction(() => window.__fotorreal && window.__fotorreal.tiles.root && !window.__fotorreal.cargando(), null, { timeout: 90000, polling: 500 }).catch(() => errores.push('timeout cargando'));
await page.waitForTimeout(1500);
await page.waitForFunction(() => !window.__fotorreal.cargando(), null, { timeout: 30000, polling: 500 }).catch(() => {});
res.ms_carga = Date.now() - t0;
res.stats = await page.evaluate(() => window.__fotorrealCapa?.stats());
await shot('1-antes');
// raycast: techo y suelo en el ancla
res.raycast = await page.evaluate(() => { const f = window.__fotorreal; return { techo: f.alturaEn(0, 0, 'techo'), suelo: f.alturaEn(0, 0, 'suelo') }; });
// recorte de una huella de 60×40 m en el ancla (como un edificio intervenido), toda la pantalla
await page.evaluate(() => {
  const f = window.__fotorreal; const [lon, lat] = f.ancla; const kx = 111320 * Math.cos(lat * Math.PI / 180), ky = 110540;
  const r = (x, y) => [lon + x / kx, lat + y / ky];
  f.recortar([{ anillo: [r(-30, -20), r(30, -20), r(30, 20), r(-30, 20)] }]);
});
await page.waitForTimeout(800); await shot('2-recorte');
await page.evaluate(() => window.__fotorreal.ponerDivisor(0.5)); await page.waitForTimeout(600); await shot('3-divisor');
await page.evaluate(() => { window.__fotorreal.ponerDivisor(null); window.__fotorreal.recortar([]); });
// fps: reposo y paneo
const medir = (ms, mover) => page.evaluate(async ({ ms, mover }) => {
  const m = window.__visor.map; let renders = 0, raf = 0, t0 = performance.now(), ultimo = t0; const dts = [];
  const onR = () => renders++; m.on('render', onR);
  const c = m.getCenter(); let ang = 0;
  await new Promise((res) => { const loop = (t) => { raf++; dts.push(t - ultimo); ultimo = t;
    if (mover) { ang += 0.02; m.jumpTo({ center: [c.lng + Math.cos(ang) * 0.002, c.lat + Math.sin(ang) * 0.0012], bearing: 30 + ang * 15 }); }
    if (t - t0 < ms) requestAnimationFrame(loop); else res(); }; requestAnimationFrame(loop); });
  m.off('render', onR); const s = (performance.now() - t0) / 1000; dts.sort((a, b) => a - b);
  return { fps_raf: +(raf / s).toFixed(1), renders_s: +(renders / s).toFixed(1), p95_ms: +dts[Math.floor(dts.length * 0.95)].toFixed(1), max_ms: +dts[dts.length - 1].toFixed(1) };
}, { ms, mover });
await page.waitForTimeout(1500);
res.reposo = await medir(4000, false);
res.paneo = await medir(6000, true);
await page.waitForFunction(() => !window.__fotorreal.cargando(), null, { timeout: 30000, polling: 500 }).catch(() => {});
res.reposo2 = await medir(3000, false);
res.stats2 = await page.evaluate(() => window.__fotorrealCapa?.stats());
await shot('4-tras-paneo');
res.errores = errores.slice(0, 15);
console.log(JSON.stringify(res, null, 1));
fs.writeFileSync(`${OUT}/fr-${FUENTE}-${L.nom}.json`, JSON.stringify(res, null, 1));
await browser.close();
