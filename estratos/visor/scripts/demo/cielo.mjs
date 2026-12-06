import { chromium } from 'playwright-core';
const BASE = process.argv[2] ?? 'http://127.0.0.1:5171';
const b = await chromium.launch({ executablePath: '/usr/bin/chromium', headless: false, args: ['--window-position=-3000,0', '--window-size=1440,990', '--ignore-gpu-blocklist'] });
const p = await (await b.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
p.on('console', (m) => { const t = m.text(); if (/inmers|cielo|error|WebGL|GL_/i.test(t)) console.log('console:', t.slice(0, 200)); });
await p.goto(`${BASE}/?sinbienvenida`); await p.waitForFunction(() => window.__visor?.ready && window.__demo, null, { timeout: 120000 }); await p.waitForTimeout(2500);
await p.evaluate(() => { void window.__demo.iniciar(); });
for (let i = 0; i < 1200; i++) { const tr = await p.evaluate(() => window.__demo.estado().tramo); if (tr === 'cielo') break; await p.waitForTimeout(250); }
for (let k = 0; k < 16; k++) {
  console.log(JSON.stringify(await p.evaluate(() => { const g = window.__inmersion ?? {}; const raices = [...document.querySelectorAll('body > div')].filter((d) => d.querySelector('canvas') && d !== document.getElementById('map')).map((d) => ({ id: d.id || d.className?.slice?.(0, 30), op: getComputedStyle(d).opacity, vis: getComputedStyle(d).visibility, z: getComputedStyle(d).zIndex }));
    return { t: Math.round(window.__demo.estado().t), fase: g.fase, activa: g.activa, salir: !!g.salir, escena: !!g.escena, cerrar: g.cerrarAlEntrar, estado: !!g.estado, neteoInm: !!window.__neteoInm, raices }; })));
  if (k >= 4 && k <= 9) await p.screenshot({ path: (process.argv[3] ?? '/tmp/c') + k + '.png' });
  await p.waitForTimeout(k < 10 ? 450 : 1000);
}
await b.close();
