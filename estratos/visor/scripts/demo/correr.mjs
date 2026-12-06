// Corre la demo completa y mide: tiempos por tramo, errores de página, fps y capturas de cada tramo.
// Uso: node scripts/demo/correr.mjs [base_url] [--ventana] [--video] [--ancho=1920]
//   headless (por defecto): tiempos y errores · --ventana: UNA ventana fuera de pantalla con GPU real (capturas y video)
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import path from 'node:path';
const BASE = process.argv[2]?.startsWith('http') ? process.argv[2] : 'http://127.0.0.1:5400';
const VENTANA = process.argv.includes('--ventana'), VIDEO = process.argv.includes('--video');
const W = Number(process.argv.find((a) => a.startsWith('--ancho='))?.split('=')[1] ?? 1440), H = W === 1920 ? 1080 : 900;
const OUT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../../capturas/demo'); fs.mkdirSync(OUT, { recursive: true });
const pre = VENTANA ? `v${W}` : `h${W}`;
const browser = await chromium.launch({ executablePath: '/usr/bin/chromium', headless: !VENTANA,
  args: VENTANA ? ['--window-position=-3000,0', `--window-size=${W},${H + 90}`, '--ignore-gpu-blocklist', '--enable-gpu-rasterization']
    : ['--ignore-gpu-blocklist', '--use-angle=swiftshader'] });
const ctx = await browser.newContext({ viewport: { width: W, height: H }, ...(VIDEO ? { recordVideo: { dir: OUT, size: { width: 1280, height: Math.round(1280 * H / W) } } } : {}) });
const page = await ctx.newPage();
const errores = []; page.on('pageerror', (e) => errores.push(String(e.message).slice(0, 200)));
await page.goto(`${BASE}/?sinbienvenida`, { waitUntil: 'domcontentloaded' });
await page.waitForFunction(() => window.__visor?.ready && window.__visor?.shell && window.__visor?.sims && window.__demo, null, { timeout: 120000 });
await page.waitForTimeout(3000);
// fps: cuadros de rAF por tramo
await page.evaluate(() => { const f = (window.__fps = { por: {} }); let last = performance.now(); const loop = (t) => { const tr = window.__demo?.estado?.().tramo ?? '-'; const o = (f.por[tr] ??= { n: 0, ms: 0, peor: 0 }); const dt = t - last; last = t; o.n++; o.ms += dt; o.peor = Math.max(o.peor, dt); requestAnimationFrame(loop); }; requestAnimationFrame(loop); });
if (process.argv.includes('--ensayo')) {   // como Jean antes del pitch: una corrida completa para llenar la caché, y se mide la segunda
  await page.evaluate(() => { void window.__demo.iniciar(); });
  await page.waitForFunction(() => window.__demo.estado().activa, null, { timeout: 30000 });
  await page.waitForFunction(() => !window.__demo.estado().activa, null, { timeout: 240000 });
  await page.waitForTimeout(2000);
}
const t0 = Date.now();
await page.evaluate(() => { void window.__demo.iniciar(); });
const vistos = new Set(); let ultimo = '';
const momentos = { edificio: [5000, 10500, 15500, 16200], bim: [4500], comparar: [5500], mirar: [2500, 6000], vecinos: [6500], cielo: [1800, 6500, 9800, 14800], estudios: [], duplex: [4200, 9500, 16000, 21000, 24500, 27000], cierre: [6500] };
for (let i = 0; i < 5; i++) momentos.estudios.push(2400 + i * 3500);
const tIni = {};
while (Date.now() - t0 < 220000) {
  const e = await page.evaluate(() => window.__demo.estado()).catch(() => null);
  if (!e || !e.activa) break;
  if (e.tramo !== ultimo) { ultimo = e.tramo; tIni[e.tramo] = Date.now(); }
  const dt = Date.now() - tIni[e.tramo];
  for (const [k, ms] of (momentos[e.tramo] ?? []).entries()) {
    const id = `${e.tramo}-${k}`;
    if (!vistos.has(id) && dt >= ms) { vistos.add(id); await page.screenshot({ path: `${OUT}/${pre}-${id}.png` }).catch(() => {}); }
  }
  await page.waitForTimeout(150);
}
const tiempos = await page.evaluate(() => window.__demoTiempos);
const fps = await page.evaluate(() => Object.fromEntries(Object.entries(window.__fps.por).map(([k, o]) => [k, { fps: +(1000 * o.n / o.ms).toFixed(1), peor_ms: Math.round(o.peor) }])));
console.log(JSON.stringify({ tiempos, fps, errores }, null, 1));
await ctx.close();
if (VIDEO) { const v = fs.readdirSync(OUT).filter((f) => f.endsWith('.webm') && f !== 'demo.webm').map((f) => path.join(OUT, f)).sort((a, b) => fs.statSync(b).mtimeMs - fs.statSync(a).mtimeMs)[0]; if (v) fs.renameSync(v, `${OUT}/demo.webm`); }
await browser.close();
