// R2 · primera persona sobre la malla fotorrealista (misma caché que el mapa). Uso: node scripts/r2/fotorreal_inmersion.mjs [base] [fuente]
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import path from 'node:path';
const BASE = process.argv[2] ?? 'http://127.0.0.1:5221';
const FUENTE = process.argv[3] ?? 'muestra';
const OUT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../../capturas/render');
const browser = await chromium.launch({ executablePath: process.env.CHROME ?? '/usr/bin/chromium', headless: true,
  args: ['--ignore-gpu-blocklist', '--enable-gpu', `--use-angle=${process.env.GL ?? 'vulkan'}`, '--disable-gpu-vsync', '--disable-frame-rate-limit'] });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const errores = []; page.on('pageerror', (e) => errores.push(String(e).slice(0, 300)));
const LL = [-70.7456, -33.4225];
await page.goto(`${BASE}/?sinvuelo&vista=hash&fotorreal=${FUENTE}#17.2/${LL[1]}/${LL[0]}/30/62`, { waitUntil: 'domcontentloaded' });
await page.waitForFunction(() => window.__visor?.map?.loaded?.(), null, { timeout: 120000 });
const res = {};
const t0 = Date.now();
// entrar: la malla se pide durante el vuelo; el observador se para a 70 m del centro mirando hacia él
await page.evaluate(async ({ LL }) => {
  const M = await import('/src/inmersion/motor.ts'); const F = await import('/src/render/fotorreal.ts');
  window.__salirInm = await M.entrarInmersion({ map: window.__visor.map, lon: LL[0], lat: LL[1], rapido: true, miradaFinal: { alt: 4 },
    construir: async (e) => {
      const r = await F.fotorrealEnInmersion(e);
      window.__frInm = r;
      // ojos sobre el suelo real: raycast a 70 m al sur del ancla, mirando al norte
      e.ojoEn(0, 70, 0);
    } });
}, { LL });
await page.waitForFunction(() => window.__inmersion?.fase === 'libre' || window.__frInm, null, { timeout: 60000 }).catch(() => {});
await page.waitForFunction(() => window.__fotorreal && !window.__fotorreal.cargando(), null, { timeout: 90000, polling: 500 }).catch(() => errores.push('timeout carga inm'));
await page.waitForTimeout(4000);
await page.waitForFunction(() => !window.__fotorreal.cargando(), null, { timeout: 30000, polling: 500 }).catch(() => {});
res.ms_entrar = Date.now() - t0;
res.fase = await page.evaluate(() => window.__inmersion?.fase);
res.stats = await page.evaluate(() => window.__fotorreal.stats());
await page.screenshot({ path: `${OUT}/fr-${FUENTE}-inm-1-antes.png` });
await page.evaluate(() => { const f = window.__fotorreal; const [lon, lat] = f.ancla; const kx = 111320 * Math.cos(lat * Math.PI / 180), ky = 110540;
  const r = (x, y) => [lon + x / kx, lat + y / ky]; f.recortar([{ anillo: [r(-45, -25), r(45, -25), r(45, 25), r(-45, 25)] }]); window.__inmersion?.sucio?.(); });
await page.waitForTimeout(800); await page.screenshot({ path: `${OUT}/fr-${FUENTE}-inm-2-recorte.png` });
await page.evaluate(() => { window.__fotorreal.ponerDivisor(0.5); }); await page.waitForTimeout(800);
await page.screenshot({ path: `${OUT}/fr-${FUENTE}-inm-3-divisor.png` });
// fps en primera persona: girar la mirada con el mouse arrastrando
res.fps = await page.evaluate(async () => { let n = 0; const dts = []; let u = performance.now(); const t0 = u;
  await new Promise((r) => { const f = (t) => { n++; dts.push(t - u); u = t; if (t - t0 < 5000) requestAnimationFrame(f); else r(); }; requestAnimationFrame(f); });
  dts.sort((a, b) => a - b); return { fps: +(n / 5).toFixed(1), p95: +dts[Math.floor(dts.length * 0.95)].toFixed(1) }; });
const box = { x: 720, y: 450 };
const r0 = await page.evaluate(() => window.__inmersion?.renders?.total ?? 0);
await page.mouse.move(box.x, box.y); await page.mouse.down();
const tm = Date.now(); let pasos = 0;
while (Date.now() - tm < 4000) { await page.mouse.move(box.x + Math.sin(pasos / 10) * 300, box.y, { steps: 1 }); pasos++; }
await page.mouse.up();
res.giro_pasos = pasos;
res.giro_renders_s = +(((await page.evaluate(() => window.__inmersion?.renders?.total ?? 0)) - r0) / ((Date.now() - tm) / 1000)).toFixed(1);
await page.screenshot({ path: `${OUT}/fr-${FUENTE}-inm-4-giro.png` });
res.inm_render = await page.evaluate(() => window.__inmersion?.stats?.() ?? null);
res.errores = errores;
console.log(JSON.stringify(res, null, 1));
fs.writeFileSync(`${OUT}/fr-${FUENTE}-inm.json`, JSON.stringify(res, null, 1));
await browser.close();
