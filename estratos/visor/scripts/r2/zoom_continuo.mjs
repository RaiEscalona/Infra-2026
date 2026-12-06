// R2 · regresión "polígonos grises sobre la malla": zoom continuo 15 → 18,5 y 3 paneos en Santiago centro y Providencia.
// Muestra cada 300 ms opacidad de la malla, visibilidad y maxzoom de 'edificios'. Criterio: 0 muestras con ambos visibles y
// 0 muestras con extruidos visibles mientras la malla está nítida. Uso: node scripts/r2/zoom_continuo.mjs [base=5171]
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import path from 'node:path';
const BASE = process.argv[2] ?? 'http://127.0.0.1:5171';
const OUT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../../capturas/render');
const LUG = [['centro', [-70.6561, -33.4363]], ['providencia', [-70.6110, -33.4263]]];
const browser = await chromium.launch({ executablePath: '/usr/bin/chromium', headless: true, args: ['--ignore-gpu-blocklist', '--enable-gpu', '--use-angle=vulkan'] });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
await page.goto(`${BASE}/?vista=hash&sinvuelo#15/-33.4363/-70.6561/0/55`, { waitUntil: 'domcontentloaded' });
await page.waitForFunction(() => window.__r2Inicio, null, { timeout: 60000 }).catch(() => {});
const res = {};
for (const [n, ll] of LUG) {
  await page.evaluate((ll) => window.__visor.map.jumpTo({ center: ll, zoom: 15, pitch: 55 }), ll);
  await page.evaluate(() => window.__fotorreal.esperarDetalle(25000));
  // muestreo en la página cada 300 ms mientras dura el recorrido
  await page.evaluate(() => { window.__muestras = []; window.__tm = setInterval(() => { const m = window.__visor.map, f = window.__fotorreal, L = m.getLayer('edificios'), z = m.getZoom();
    const op = f._U.uR2Opac.value, c = f.calidad();
    const edif = !!L && m.getLayoutProperty('edificios', 'visibility') !== 'none' && z < (L.maxzoom ?? 24) && z >= (L.minzoom ?? 0);
    const malla = op > 0.001 && z >= 13.6;
    window.__muestras.push({ z: +z.toFixed(2), op: +op.toFixed(2), edif, max: L?.maxzoom, nit: c.visibles > 0 && c.sseP95 <= 1.6 * c.errorTarget, ambos: edif && malla }); }, 300); });
  let k = 0;
  for (let z = 15; z <= 18.5; z += 0.5) {   // zoom continuo
    await page.evaluate((z) => window.__visor.map.easeTo({ zoom: z, duration: 900 }), z); await page.waitForTimeout(1100);
    if (z === 16 || z === 17.5 || z === 18.5) await page.screenshot({ path: `${OUT}/r2-zoom-${n}-${String(z).replace('.', '_')}.png` });
  }
  for (const [dx, dy] of [[300, 0], [0, 250], [-300, -150]]) { await page.evaluate(([dx, dy]) => window.__visor.map.panBy([dx, dy], { duration: 1200 }), [dx, dy]); await page.waitForTimeout(1600); await page.screenshot({ path: `${OUT}/r2-zoom-${n}-paneo${++k}.png` }); }
  await page.waitForTimeout(2500);
  await page.screenshot({ path: `${OUT}/r2-zoom-${n}-final.png` });
  const ms = await page.evaluate(() => { clearInterval(window.__tm); return window.__muestras; });
  res[n] = { muestras: ms.length, ambos: ms.filter((x) => x.ambos).length, edif_con_malla_nitida: ms.filter((x) => x.edif && x.nit && x.op > 0.98).length,
    edif_visibles: ms.filter((x) => x.edif).length, malla_visible: ms.filter((x) => x.op > 0.001).length, max_vistos: [...new Set(ms.map((x) => x.max))] };
  console.log(n, JSON.stringify(res[n]));
}
fs.writeFileSync(`${OUT}/r2-zoom-continuo.json`, JSON.stringify(res, null, 1));
await browser.close();
