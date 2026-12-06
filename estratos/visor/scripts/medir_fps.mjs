// Mide fps con GPU real (Chromium headless + ANGLE Vulkan). Uso:
//   node scripts/medir_fps.mjs [base_url] [salida.json] [modulo...]
// Escenarios: reposo (5 s) y paneo continuo (5 s) en Santiago a z15.5 con pitch 60, sin módulo y con cada módulo activo.
import { chromium } from 'playwright-core';
import fs from 'node:fs';

const BASE = process.argv[2] ?? 'http://127.0.0.1:5181';
const OUT = process.argv[3];
const soloMods = process.argv.slice(4);
const browser = await chromium.launch({
  executablePath: process.env.CHROME ?? '/usr/bin/chromium', headless: true,
  args: ['--ignore-gpu-blocklist', '--enable-gpu', `--use-angle=${process.env.GL ?? 'vulkan'}`, '--disable-gpu-vsync', '--disable-frame-rate-limit'],
});
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const errores = [];
page.on('pageerror', (e) => errores.push(String(e).slice(0, 200)));

// fps = frames que el mapa alcanza a renderizar (evento 'render') + rAF de la página, en una ventana de ms
const medir = (ms, mover) => page.evaluate(async ({ ms, mover }) => {
  const m = window.__visor.map; let renders = 0, raf = 0, largo = 0, t0 = performance.now(), ultimo = t0;
  const onR = () => renders++; m.on('render', onR);
  const tareas = new PerformanceObserver((l) => { for (const e of l.getEntries()) largo += e.duration; });
  try { tareas.observe({ type: 'longtask', buffered: false }); } catch { /* */ }
  let ang = 0; const dts = [];
  await new Promise((res) => {
    const loop = (t) => {
      raf++; dts.push(t - ultimo); ultimo = t;
      if (mover) { ang += 0.05; m.jumpTo({ center: [-70.6065 + Math.cos(ang) * 0.01, -33.4375 + Math.sin(ang) * 0.006], bearing: (ang * 20) % 360 }); }
      if (t - t0 < ms) requestAnimationFrame(loop); else res();
    };
    requestAnimationFrame(loop);
  });
  m.off('render', onR); tareas.disconnect();
  const s = (performance.now() - t0) / 1000;
  dts.sort((a, b) => a - b);
  return { fps_raf: +(raf / s).toFixed(1), renders_s: +(renders / s).toFixed(1), p95_ms: +dts[Math.floor(dts.length * 0.95)].toFixed(1), longtask_ms: Math.round(largo) };
}, { ms, mover });

const idle = () => page.evaluate(() => new Promise((r) => { const m = window.__visor.map; const t = setTimeout(r, 25000); m.once('idle', () => { clearTimeout(t); r(); }); }));

await page.goto(`${BASE}/?sinvuelo&vista=hash&t=${Date.now()}${process.env.Q ? "&" + process.env.Q : ""}#15.5/-33.4375/-70.6065/-30/60`, { waitUntil: 'domcontentloaded' });
await page.waitForFunction(() => window.__visor?.ready, null, { timeout: 120000 });
await page.waitForFunction(() => window.__visor?.sims?.regs?.length > 0, null, { timeout: 60000 }).catch(() => {});
await idle(); await page.waitForTimeout(3000);
const res = { fecha: new Date().toISOString(), base: BASE, gpu: await page.evaluate(() => { const c = document.createElement('canvas').getContext('webgl2'); const d = c.getExtension('WEBGL_debug_renderer_info'); return c.getParameter(d.UNMASKED_RENDERER_WEBGL); }), casos: {} };
res.casos['sin_modulo'] = { reposo: await medir(5000, false), moviendo: await medir(5000, true) };
console.log('sin_modulo', JSON.stringify(res.casos.sin_modulo));
const mods = await page.evaluate(() => window.__visor.sims.regs.filter((r) => r.ok).map((r) => r.mod.id));
for (const id of mods) {
  if (soloMods.length && !soloMods.includes(id)) continue;
  await page.evaluate((id) => window.__visor.sims.activar(id), id);
  await page.waitForTimeout(2500); await idle(); await page.waitForTimeout(1000);
  res.casos[id] = { reposo: await medir(5000, false), moviendo: await medir(5000, true) };
  console.log(id, JSON.stringify(res.casos[id]));
  await page.evaluate((id) => window.__visor.sims.activar(id), id); // apagar
  await page.waitForTimeout(1500);
  res.casos[id].reposo_tras_apagar = await medir(3000, false);
  console.log(id, 'apagado', JSON.stringify(res.casos[id].reposo_tras_apagar));
}
res.errores = [...new Set(errores)];
if (OUT) fs.writeFileSync(OUT, JSON.stringify(res, null, 2));
await browser.close();
