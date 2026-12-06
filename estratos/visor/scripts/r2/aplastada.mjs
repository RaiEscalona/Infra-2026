// R2 · "aplastada a 2D": al cargar y al navegar por zonas, la malla gruesa nunca debe quedar como vista final (fundido a
// satélite + edificios extruidos hasta que esté nítida). Mide memoria (performance.memory, cacheMB) en 5 zonas.
// Uso: node scripts/r2/aplastada.mjs [base=http://127.0.0.1:5171]
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import path from 'node:path';
const BASE = process.argv[2] ?? 'http://127.0.0.1:5171';
const OUT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../../capturas/render');
const Z = [['marin', [-70.6417, -33.4489]], ['plaza-armas', [-70.6505, -33.4378]], ['providencia', [-70.6110, -33.4263]], ['sanhattan', [-70.6060, -33.4155]], ['cerro-navia', [-70.7456, -33.4225]]];
const browser = await chromium.launch({ executablePath: '/usr/bin/chromium', headless: true, args: ['--ignore-gpu-blocklist', '--enable-gpu', '--use-angle=vulkan', '--enable-precise-memory-info'] });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const errores = []; page.on('pageerror', (e) => errores.push(String(e).replace(/(key|session|access_token)=[^&\s]+/g, '$1=***').slice(0, 160)));
const estado = () => page.evaluate(() => { const f = window.__fotorreal; const s = f?.stats() ?? {}; const c = f?.calidad() ?? {};
  return { opac: +(f?._U.uR2Opac.value ?? -1).toFixed(2), sseP95: c.sseP95, gruesas: c.gruesas, vis: c.visibles, cacheMB: s.cacheMB, items: s.cacheItems, heapMB: Math.round(performance.memory.usedJSHeapSize / 2 ** 20),
    edifMax: window.__visor.map.getLayer('edificios')?.maxzoom }; });
const filas = [];
const t0 = Date.now();
await page.goto(`${BASE}/?vista=hash&sinvuelo#16/-33.4489/-70.6417/0/45`, { waitUntil: 'domcontentloaded' });
await page.waitForFunction(() => window.__r2Inicio, null, { timeout: 60000 }).catch(() => errores.push('sin __r2Inicio'));
const ini = await page.evaluate(() => window.__r2Inicio);
await page.waitForTimeout(1200);
filas.push({ zona: 'marin-inicio', ms_velo: ini?.ms, ...(await estado()) });
await page.screenshot({ path: `${OUT}/r2-aplastada-0-inicio.png` });
for (const [n, ll] of Z) {
  await page.evaluate((ll) => window.__visor.map.flyTo({ center: ll, zoom: 16, pitch: 45, duration: 2500 }), ll);
  await page.waitForTimeout(3500);
  const durante = await estado();
  await page.screenshot({ path: `${OUT}/r2-aplastada-${n}-1-llegando.png` });
  const tz = Date.now(); const ok = await page.evaluate(() => window.__fotorreal.esperarDetalle(30000));
  await page.waitForTimeout(1200);
  const fin = await estado();
  await page.screenshot({ path: `${OUT}/r2-aplastada-${n}-2-final.png` });
  filas.push({ zona: n, llegando: durante, nitido: ok, ms_nitido: Date.now() - tz - 1000, final: fin });
  console.log(n, JSON.stringify({ llegando: durante, nitido: ok, ms: Date.now() - tz - 1000, final: fin }));
}
console.log('ms_total', Date.now() - t0, 'errores', JSON.stringify(errores.slice(0, 5)));
fs.writeFileSync(`${OUT}/r2-aplastada.json`, JSON.stringify({ filas, errores }, null, 1));
await browser.close();
