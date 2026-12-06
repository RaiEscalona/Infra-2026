// E2E de P1 en Chromium headless: abre prueba_tuberia.html en el vite del puerto 5223 y espera window.__res.
import { chromium } from 'playwright-core';
const url = process.argv[2] ?? 'http://127.0.0.1:5223/src/sim/sector2050/prueba_tuberia.html';
const b = await chromium.launch({ executablePath: '/usr/bin/chromium', headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 1400, height: 900 } });
const errs = []; p.on('pageerror', e => errs.push(String(e))); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
await p.goto(url);
await p.waitForFunction(() => window.__res, null, { timeout: 600000 });
console.log(await p.$eval('#o', e => e.textContent));
console.log('RES', JSON.stringify(await p.evaluate(() => window.__res)));
if (errs.length) console.log('ERRORES', errs.slice(0, 10).join('\n'));
await p.screenshot({ path: process.env.HOME + '/.cache/claude-tmp/s50p1/e2e.png' });
await b.close();
