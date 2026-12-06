// Capturas y fps de mallaEdificios (antes) vs mallaEdificiosPro (después). Uso: node scripts/r2/proc_prueba.mjs [base_url]
import { chromium } from 'playwright-core';
import fs from 'node:fs';
const BASE = process.argv[2] ?? 'http://127.0.0.1:5324';
const OUT = new URL('../../capturas/render/', import.meta.url).pathname; fs.mkdirSync(OUT, { recursive: true });
const b = await chromium.launch({ executablePath: '/usr/bin/chromium', headless: true, args: ['--use-angle=vulkan', '--enable-gpu', '--ignore-gpu-blocklist', ...(process.env.SINVSYNC ? ['--disable-gpu-vsync', '--disable-frame-rate-limit'] : [])] });
const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
const errores = []; p.on('pageerror', (e) => errores.push(String(e))); p.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errores.push(m.text().slice(0, 300)); });
const res = {};
const solo = process.argv.slice(3);
for (const lugar of ['centro', 'navia']) for (const hora of ['dia', 'noche']) for (const ver of ['antes', 'despues']) {
  const k = `${lugar}-${hora}`; if (solo.length && !solo.includes(k)) continue;
  await p.goto(`${BASE}/scripts/r2/proc_prueba.html?lugar=${lugar}&ver=${ver}&hora=${hora}`, { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__listo, null, { timeout: 60000 });
  await p.waitForTimeout(800);
  const nombre = `proc-${ver === 'antes' ? 'antes' : 'despues'}-${k}`;
  await p.screenshot({ path: `${OUT}${nombre}.png` });
  const fps = await p.evaluate(() => window.__medir(3500));
  res[nombre] = { ...fps, ...(await p.evaluate(() => window.__info)) };
  console.log(nombre, JSON.stringify(res[nombre]));
}
fs.writeFileSync(`${OUT}proc-fps.json`, JSON.stringify({ fecha: new Date().toISOString(), viewport: '1440x900', res, errores: errores.slice(0, 20) }, null, 1));
console.log('errores', errores.slice(0, 8));
await b.close();
