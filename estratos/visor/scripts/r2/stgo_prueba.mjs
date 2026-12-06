// R2 · Santiago fotorrealista (Google 3D Tiles vía Cesium ion o key de Google). NUNCA imprime tokens (se redactan).
// Uso: node scripts/r2/stgo_prueba.mjs [base] [hash]
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import path from 'node:path';
const BASE = process.argv[2] ?? 'http://127.0.0.1:5221';
const HASH = process.argv[3] ?? '16.8/-33.4372/-70.6345/30/62';
const OUT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../../capturas/render');
const red = (s) => String(s).replace(/(access_token|key|session)=[^&\s"']+/gi, '$1=***').replace(/Bearer\s+[\w.-]+/g, 'Bearer ***');
const browser = await chromium.launch({ executablePath: process.env.CHROME ?? '/usr/bin/chromium', headless: true,
  args: ['--ignore-gpu-blocklist', '--enable-gpu', `--use-angle=${process.env.GL ?? 'vulkan'}`, '--disable-gpu-vsync', '--disable-frame-rate-limit'] });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const errores = [];
page.on('pageerror', (e) => errores.push(red(e).slice(0, 300)));
page.on('console', (m) => { if (m.type() === 'error') errores.push(red(m.text()).slice(0, 200)); });
page.on('response', (r) => { if (r.status() >= 400) errores.push(red(`HTTP ${r.status()} ${r.url()}`).slice(0, 200)); });
const TAG = process.argv[4] ?? 'baquedano';
const shot = (n) => page.screenshot({ path: `${OUT}/stgo-${TAG}-${n}.png` });
const res = {};
await page.goto(`${BASE}/?vista=hash&sinvuelo&t=${Date.now()}#${HASH}`, { waitUntil: 'domcontentloaded' });
await page.waitForFunction(() => window.__visor?.map?.loaded?.(), null, { timeout: 120000 });
await page.waitForTimeout(1500);
const t0 = Date.now();
res.via = await page.evaluate(async () => {
  const b = document.querySelector('#nt-foto') || document.querySelector('#btn-foto');
  if (b && !b.disabled && b.offsetParent) { b.click(); return b.id; }
  const m = window.__visor.map; for (const id of ['edificios', 'sat']) if (m.getLayer(id)) m.setLayoutProperty(id, 'visibility', 'none');
  m.setTerrain(null); const P = await import('/src/photoreal.ts'); await P.enablePhotoreal(m); return 'directo';
});
await page.waitForFunction(() => window.__fotorreal?.tiles?.root, null, { timeout: 30000, polling: 200 }).catch(() => errores.push('sin root'));
res.ms_root = Date.now() - t0;
for (const s of [3, 6, 10, 20]) {
  await page.waitForTimeout(s * 1000 - (Date.now() - t0) > 0 ? s * 1000 - (Date.now() - t0) : 0);
  res[`t${s}`] = await page.evaluate(() => { const f = window.__fotorreal; if (!f) return null; const st = f.stats(); return { cargando: f.cargando(), visible: st.visible, activos: st.active, desc: st.downloading, h0: +st.h0.toFixed(1), err: st.errorTarget, fallos: st.failed }; });
  if (s === 10) await shot('1-aerea-10s');
}
res.nitido = await page.evaluate(() => window.__fotorreal.esperarDetalle(60000));
res.ms_nitido = Date.now() - t0 - 1000;
res.prog = await page.evaluate(() => window.__fotorreal.progreso());
await shot('2-aerea');
res.ray = await page.evaluate(() => ({ techo: window.__fotorreal.alturaEn(0, 0, 'techo'), suelo: window.__fotorreal.alturaEn(0, 0, 'suelo') }));
// fps paneo
res.paneo = await page.evaluate(async () => {
  const m = window.__visor.map; let n = 0, r = 0; const dts = []; let u = performance.now(); const t0 = u; const c = m.getCenter(); let a = 0;
  const on = () => r++; m.on('render', on);
  await new Promise((ok) => { const f = (t) => { n++; dts.push(t - u); u = t; a += 0.02; m.jumpTo({ center: [c.lng + Math.cos(a) * 0.002, c.lat + Math.sin(a) * 0.0012] }); if (t - t0 < 5000) requestAnimationFrame(f); else ok(); }; requestAnimationFrame(f); });
  m.off('render', on); dts.sort((x, y) => x - y); return { fps: +(n / 5).toFixed(1), renders_s: +(r / 5).toFixed(1), p95: +dts[Math.floor(dts.length * .95)].toFixed(1), max: +dts[dts.length - 1].toFixed(1) };
});
await page.waitForFunction(() => !window.__fotorreal.cargando(), null, { timeout: 30000, polling: 500 }).catch(() => {});
res.reposo_renders = await page.evaluate(() => new Promise((ok) => { const m = window.__visor.map; let r = 0; const on = () => r++; m.on('render', on); setTimeout(() => { m.off('render', on); ok(r / 2); }, 2000); }));
// nivel calle
await page.evaluate(() => { const m = window.__visor.map; const c = m.getCenter(); m.jumpTo({ center: c, zoom: 19.2, pitch: 78, bearing: 20 }); });
await page.waitForTimeout(1000);
const tc = Date.now(); res.calle_nitido = await page.evaluate(() => window.__fotorreal.esperarDetalle(60000)); res.ms_calle_nitido = Date.now() - tc - 2500;
await shot('3-calle');
res.errores = [...new Set(errores)].slice(0, 12);
console.log(JSON.stringify(res, null, 1));
await browser.close();
