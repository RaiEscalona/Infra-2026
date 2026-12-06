// Captura en navegador real de visor/src/sim/sector2050/prueba.html (vite del agente S en 5222).
// Uso: node scripts/sim/sector2050/pruebas/captura.mjs [lon lat lado nombre]
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../..');
const req = createRequire(path.join(raiz, 'visor/package.json'));
const { chromium } = req('playwright-core');
const [lon = '-70.6506', lat = '-33.4378', lado = '500', nombre = 'stgo-centro'] = process.argv.slice(2);
const exe = ['/usr/bin/chromium', '/usr/bin/google-chrome'].find(p => fs.existsSync(p));
const b = await chromium.launch({ executablePath: exe, headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await b.newPage({ viewport: { width: 1400, height: 900 } });
const errs = []; page.on('pageerror', e => errs.push(String(e))); page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
await page.goto(`http://127.0.0.1:5222/src/sim/sector2050/prueba.html?lon=${lon}&lat=${lat}&lado=${lado}`, { timeout: 60000 });
await page.waitForFunction(() => window.__res, null, { timeout: 90000 });
await page.waitForTimeout(2500);
const res = await page.evaluate(() => window.__res);
await page.screenshot({ path: path.join(raiz, `visor/capturas/sim-sector2050-${nombre}.png`) });
// clic en el centro: ficha del objeto
await page.mouse.click(700, 470); await page.waitForTimeout(800);
await page.screenshot({ path: path.join(raiz, `visor/capturas/sim-sector2050-${nombre}-ficha.png`) });
console.log(JSON.stringify(res, null, 1)); if (errs.length) console.log('errores:', errs.slice(0, 5));
await b.close();
