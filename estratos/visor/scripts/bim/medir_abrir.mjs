// BIM · mide «Abrir en BIM 3D» desde el clic derecho: red (estado, bytes, tiempo) y CPU (tareas largas). Headless.
// Uso: node scripts/bim/medir_abrir.mjs [base] [lugar=huerfanos|providencia] [veces=2]
import { chromium } from 'playwright-core';
const BASE = process.argv[2] ?? 'http://127.0.0.1:5366';
const LUG = { huerfanos: [-70.64479, -33.43866], providencia: [-70.6106, -33.4256], centro2: [-70.6505, -33.4372] };
const P = LUG[process.argv[3] ?? 'huerfanos'] ?? LUG.huerfanos; const VECES = +(process.argv[4] ?? 2);
const b = await chromium.launch({ executablePath: process.env.CHROME ?? '/usr/bin/chromium', headless: true, args: ['--ignore-gpu-blocklist', '--enable-gpu', `--use-angle=${process.env.GL ?? 'vulkan'}`] });
const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } }); const p = await ctx.newPage();
const red = []; let t0 = 0;
p.on('response', async (r) => { if (!t0) return; const u = r.url(); if (/tiles|pmtiles|\.pbf|fonts|glyph|sprite/.test(u) && r.status() < 400) return;
  const t = r.request().timing(); let n = 0; try { n = (await r.body()).length; } catch {} red.push({ s: r.status(), kb: Math.round(n / 1024), ms: Math.round(performance.now() - t0), u: u.replace(BASE, '').slice(0, 110) }); });
p.on('pageerror', (e) => console.log('pageerror', String(e).slice(0, 200)));
await p.goto(`${BASE}/?fotorreal=off&t=${Date.now()}`, { waitUntil: 'domcontentloaded' });
await p.waitForFunction(() => window.__visor?.ready && window.__visor?.map && window.__visor?.elegirEdificio, null, { timeout: 120000 });
await p.evaluate(() => { window.__lt = []; new PerformanceObserver((l) => l.getEntries().forEach((e) => window.__lt.push(Math.round(e.duration)))).observe({ type: 'longtask', buffered: false }); });
await p.evaluate((c) => window.__visor.map.jumpTo({ center: c, zoom: 17.3, pitch: 45, bearing: -20 }), P); await p.waitForTimeout(7000);
for (let i = 0; i < VECES; i++) {
  const pt = await p.evaluate((c) => { const q = window.__visor.map.project(c); return [q.x, q.y]; }, P);
  await p.mouse.click(pt[0], pt[1], { button: 'right' }); await p.waitForTimeout(2500);
  const menus = await p.evaluate(() => ({ ctx: document.querySelectorAll('[role=menu]').length, nt: document.getElementById('nt-menu')?.classList.contains('on') ?? false, bim: [...document.querySelectorAll('button')].filter((x) => /BIM 3D/.test(x.textContent) && x.offsetParent).map((x) => x.closest('[id]')?.id) }));
  console.log(`#${i + 1} menús:`, JSON.stringify(menus));
  await p.screenshot({ path: `capturas/bim/medir-menu-${process.argv[3] ?? 'huerfanos'}-${i + 1}.png` });
  const boton = p.locator('button:visible', { hasText: 'BIM 3D' }).first();
  await p.evaluate(() => (window.__lt = [])); red.length = 0; t0 = performance.now();
  await boton.click();
  await p.waitForSelector('#zeb-visor canvas', { timeout: 300000 });
  await p.waitForFunction(() => window.__zebListo === true || !!document.querySelector('#zeb-visor[data-listo]'), null, { timeout: 300000 }).catch(() => {});
  const ms = Math.round(performance.now() - t0);
  const lt = await p.evaluate(() => window.__lt); console.log("   pasos", JSON.stringify(await p.evaluate(() => window.__zebCarga)));
  console.log(`#${i + 1} abrir: ${ms} ms · tareas largas ${lt.length} (máx ${Math.max(0, ...lt)} ms, suma ${lt.reduce((s, x) => s + x, 0)} ms)`);
  for (const r of red) console.log('   ', r.s, `${r.kb} KB`, `@${r.ms}ms`, r.u);
  await p.waitForTimeout(1500); await p.screenshot({ path: `capturas/bim/medir-visor-${process.argv[3] ?? 'huerfanos'}-${i + 1}.png` });
  await p.click('#zeb-cerrar').catch(() => {}); await p.waitForTimeout(800); t0 = 0;
}
await b.close();
