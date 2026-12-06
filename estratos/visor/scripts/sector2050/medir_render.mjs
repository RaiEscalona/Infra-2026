// Criterio 3 de doc 15 §B.6 en Chromium con GPU: node scripts/sector2050/medir_render.mjs [antes|despues] [base_url]
import { chromium } from 'playwright-core';
const modo = process.argv[2] ?? 'despues', base = process.argv[3] ?? 'http://127.0.0.1:5223';
const gl = process.env.GL ?? 'vulkan';
const b = await chromium.launch({ executablePath: '/usr/bin/chromium', headless: true, args: ['--ignore-gpu-blocklist', '--enable-gpu', `--use-angle=${gl}`, ...(gl === 'swiftshader' ? ['--enable-unsafe-swiftshader'] : [])] });
const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
const errs = []; p.on('pageerror', e => errs.push(String(e)));
await p.goto(`${base}/src/sim/sector2050/prueba_render.html?modo=${modo}`);
await p.waitForFunction(() => window.__res, null, { timeout: 300000 });
console.log(JSON.stringify(await p.evaluate(() => window.__res)));
if (errs.length) console.log('ERRORES', errs.slice(0, 5));
await b.close();
