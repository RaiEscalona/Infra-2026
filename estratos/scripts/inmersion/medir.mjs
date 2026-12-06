// Frametimes de la inmersión con GPU real: transición de entrada, reposo, arrastre y salida.
// Uso: GL=vulkan node scripts/inmersion/medir.mjs <etiqueta> [base_url] [--frames]  → visor/capturas/inmersion/frametimes/<etiqueta>.json
// Con --frames guarda además ≥ 12 cuadros de la transición (visor/capturas/inmersion/transicion-NN.png) y de la salida.
import { chromium } from '/home/jeanfb/proyectos/Infra-2026/estratos/visor/node_modules/playwright-core/index.mjs';
import fs from 'node:fs';
const [etq = 'medicion', BASE = 'http://127.0.0.1:5199'] = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const FRAMES = process.argv.includes('--frames');
const OUT = '/home/jeanfb/proyectos/Infra-2026/estratos/visor/capturas/inmersion';
const b = await chromium.launch({ executablePath: '/usr/bin/chromium', headless: true, args: ['--ignore-gpu-blocklist', '--enable-gpu', `--use-angle=${process.env.GL ?? 'vulkan'}`] });
const p = await b.newPage({ viewport: { width: 1600, height: 900 } });
const errores = []; p.on('pageerror', (e) => errores.push(String(e)));
await p.goto(`${BASE}/?sinvuelo`, { waitUntil: 'domcontentloaded' });
await p.waitForFunction(() => window.__visor?.ready && window.__inmersion?.entrar, null, { timeout: 120000 });
await p.waitForTimeout(4000);
await p.evaluate(() => { window.__ft = []; let prev = performance.now(); window.__fase = 'antes'; const f = (now) => { window.__ft.push([Math.round(now), +(now - prev).toFixed(2), window.__inmersion?.fase ?? window.__fase]); prev = now; requestAnimationFrame(f); }; requestAnimationFrame(f); });
const t0 = Date.now();
await p.evaluate(() => { window.__fase = 'entrada'; window.__inmersion.entrar(-70.6042, -33.4188, { fecha: '2026-12-05', hora: 23 }); });
if (FRAMES) { for (let i = 0; i < 18; i++) { await p.waitForTimeout(650); await p.screenshot({ path: `${OUT}/transicion-${String(i).padStart(2, '0')}.png` }); } }
await p.waitForFunction(() => window.__inmersion?.fase === 'libre' || window.__inmersion?.estado?.n, null, { timeout: 60000 }).catch(() => {});
await p.waitForTimeout(FRAMES ? 2000 : Math.max(0, 14000 - (Date.now() - t0)));
await p.evaluate(() => { window.__fase = 'reposo'; }); await p.waitForTimeout(3000);
await p.evaluate(() => { window.__fase = 'arrastre'; });
await p.mouse.move(800, 300); await p.mouse.down();
for (let i = 0; i < 60; i++) { await p.mouse.move(800 + i * 6, 300 + Math.sin(i / 6) * 40); await p.waitForTimeout(30); }
await p.mouse.up();
await p.evaluate(() => { window.__fase = 'salida'; }); await p.keyboard.press('Escape');
if (FRAMES) { for (let i = 0; i < 8; i++) { await p.waitForTimeout(500); await p.screenshot({ path: `${OUT}/salida-${String(i).padStart(2, '0')}.png` }); } } else await p.waitForTimeout(4500);
const ft = await p.evaluate(() => ({ ft: window.__ft, renders: window.__inmersion?.renders ?? null }));
const por = {};
for (const [, dt, fase] of ft.ft) { (por[fase] ??= []).push(dt); }
const res = {};
for (const [f, a] of Object.entries(por)) { const s = [...a].sort((x, y) => x - y); const q = (k) => s[Math.min(s.length - 1, Math.floor(k * s.length))]; res[f] = { n: s.length, p50: q(0.5), p95: q(0.95), max: s[s.length - 1], sobre33: s.filter((x) => x > 33.4).length, sobre50: s.filter((x) => x > 50).length }; }
fs.mkdirSync(`${OUT}/frametimes`, { recursive: true });
fs.writeFileSync(`${OUT}/frametimes/${etq}.json`, JSON.stringify({ etiqueta: etq, fecha: new Date().toISOString(), resumen: res, renders: ft.renders, errores, ft: ft.ft }, null, 0));
console.log(JSON.stringify(res, null, 1)); console.log('renders', JSON.stringify(ft.renders), 'errores', errores.slice(0, 5));
await b.close();
