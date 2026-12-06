// R4 · costo de los prismas: paneo a z10,5 pitch 55 alternando la capa visible/oculta (3 rondas de 5 s cada una), GPU real.
import { chromium } from 'playwright-core';
const BASE = process.argv[2] ?? 'http://127.0.0.1:5227';
const b = await chromium.launch({ executablePath: process.env.CHROME ?? '/usr/bin/chromium', headless: true, args: ['--ignore-gpu-blocklist', '--enable-gpu', `--use-angle=${process.env.GL ?? 'vulkan'}`] });
const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
await p.goto(`${BASE}/?sinvuelo&fotorreal=off&vista=hash${process.env.Q ? '&' + process.env.Q : ''}#10.5/-33.47/-70.65/-20/55`);
await p.waitForFunction(() => window.__visor?.ready && window.__visor.map.getLayer('santiago-prismas'), null, { timeout: 120000 });
await p.waitForTimeout(6000);
const r = await p.evaluate(async () => {
  const m = window.__visor.map; const out = { con: [], sin: [] };
  const panear = (ms) => new Promise((res) => { const ft = []; let prev = 0, ang = 0; const t0 = performance.now();
    const loop = (t) => { if (prev) ft.push(t - prev); prev = t; ang += 0.05; m.jumpTo({ center: [-70.65 + Math.cos(ang) * 0.05, -33.47 + Math.sin(ang) * 0.03], bearing: (ang * 20) % 360 }); if (t - t0 < ms) requestAnimationFrame(loop); else res(+(1000 * ft.length / ft.reduce((a, x) => a + x, 0)).toFixed(1)); };
    requestAnimationFrame(loop); });
  for (let i = 0; i < 3; i++) for (const v of ['con', 'sin']) {
    m.setLayoutProperty('santiago-prismas', 'visibility', v === 'con' ? 'visible' : 'none');
    await new Promise((s) => setTimeout(s, 800)); out[v].push(await panear(5000));
  }
  return out;
});
console.log(JSON.stringify(r));
await b.close();
