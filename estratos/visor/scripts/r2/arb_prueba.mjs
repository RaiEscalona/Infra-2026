// Capturas y fps de las copas de vegetacion.ts (antes) vs arbolesRealistas (después). Uso: node scripts/r2/arb_prueba.mjs [base_url] [vistas...]
import { chromium } from 'playwright-core';
import fs from 'node:fs';
const BASE = process.argv[2] ?? 'http://127.0.0.1:5325';
const OUT = new URL('../../capturas/render/', import.meta.url).pathname; fs.mkdirSync(OUT, { recursive: true });
const b = await chromium.launch({ executablePath: '/usr/bin/chromium', headless: true, args: ['--use-angle=vulkan', '--enable-gpu', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
const errores = []; p.on('pageerror', (e) => errores.push(String(e))); p.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errores.push(m.text().slice(0, 300)); });
const res = {}; const vistas = process.argv.slice(3).length ? process.argv.slice(3) : ['calle', 'cerca', 'aerea'];
for (const vista of vistas) for (const ver of (process.env.SOLO ? [process.env.SOLO] : ['antes', 'despues'])) {
  await p.goto(`${BASE}/scripts/r2/arb_prueba.html?ver=${ver}&vista=${vista}`, { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__listo, null, { timeout: 60000 });
  await p.waitForTimeout(1200);
  const nombre = `arb-${ver}-${vista}`;
  await p.screenshot({ path: `${OUT}${nombre}.png` });
  const fps = await p.evaluate(() => window.__medir(3500));
  res[nombre] = { ...fps, ...(await p.evaluate(() => window.__info)) };
  console.log(nombre, JSON.stringify(res[nombre]));
}
fs.writeFileSync(`${OUT}arb-fps.json`, JSON.stringify({ fecha: new Date().toISOString(), viewport: '1440x900', res, errores: errores.slice(0, 20) }, null, 1));
console.log('errores', errores.slice(0, 8));
await b.close();
