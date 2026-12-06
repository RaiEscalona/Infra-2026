// E2E del panel montable con capturas de las salidas. node scripts/sector2050/e2e_panel.mjs [url] [carpeta_capturas]
import { chromium } from 'playwright-core';
import fs from 'node:fs';
const url = process.argv[2] ?? 'http://127.0.0.1:5223/src/sim/sector2050/prueba_panel.html';
const out = process.argv[3] ?? 'capturas/sector2050'; fs.mkdirSync(out, { recursive: true });
const b = await chromium.launch({ executablePath: '/usr/bin/chromium', headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const ctx = await b.newContext({ viewport: { width: 1500, height: 950 } });
const p = await ctx.newPage();
const errs = []; p.on('pageerror', e => errs.push(String(e))); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
await p.goto(url); await p.waitForFunction(() => window.__listo, null, { timeout: 60000 });
const t0 = Date.now();
await p.click('#s50-run');
await p.waitForSelector('#s50-plan table', { timeout: 600000 });
console.log('tubería + frente en', ((Date.now() - t0) / 1000).toFixed(1), 's');
console.log((await p.$eval('#s50-estado', e => e.innerText)).slice(0, 1500));
await p.screenshot({ path: `${out}/01_panel_plan.png` });
// observación vecinal → respuesta fundada (usa el contrafactual)
await p.fill('#s50-obs', 'queremos más árboles en esta cuadra, hace mucho calor');
await p.click('#s50-obs-b'); await p.waitForFunction(() => !/respondiendo/.test(document.querySelector('#s50-obs-o').textContent), null, { timeout: 300000 });
console.log('respuesta:', (await p.$eval('#s50-obs-o', e => e.innerText)).slice(0, 500));
await p.fill('#s50-obs', 'no quiten los estacionamientos de esta calle');
await p.click('#s50-obs-b'); await p.waitForFunction(() => !/respondiendo/.test(document.querySelector('#s50-obs-o').textContent), null, { timeout: 300000 });
console.log('respuesta 2:', (await p.$eval('#s50-obs-o', e => e.innerText)).slice(0, 500));
// fondos
await p.click('#s50-fondos'); await p.waitForFunction(() => !/resolviendo/.test(document.querySelector('#s50-fondos-o').textContent), null, { timeout: 600000 });
console.log('fondos:', (await p.$eval('#s50-fondos-o', e => e.innerText)).slice(0, 800));
await p.screenshot({ path: `${out}/02_panel_fondos_obs.png` });
// salidas: cada botón abre una pestaña
const botones = await p.$$eval('#s50-salidas button', bs => bs.map(b => b.dataset.s));
for (const s of botones) {
  const [pop] = await Promise.all([ctx.waitForEvent('page', { timeout: 60000 }), p.click(`#s50-salidas button[data-s="${s}"]`)]);
  await pop.waitForLoadState(); await pop.setViewportSize({ width: 1100, height: 1400 });
  const n = s.replace('./salidas/', '').replace('.ts', '');
  await pop.screenshot({ path: `${out}/salida_${n}.png`, fullPage: false });
  console.log('salida', n, (await pop.title()), (await pop.evaluate(() => document.body.innerText.length)), 'caracteres');
  await pop.close();
}
// slider de punto de referencia
await p.$eval('#s50-ref-a', e => { e.value = String((+e.min + +e.max) / 2); e.dispatchEvent(new Event('change')); });
await p.waitForFunction(() => /en .* s/.test(document.querySelector('#s50-ref-o')?.textContent ?? ''), null, { timeout: 120000 }).catch(() => {});
await p.screenshot({ path: `${out}/03_panel_referencia.png` });
console.log('ERRORES', errs.slice(0, 8).join('\n') || 'ninguno');
await b.close();
