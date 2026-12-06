// R2 · capturas por escala (z10, z12, z13, z14, z15, z17) sobre Santiago centro con Fotorrealista activo, y fps en cada una.
import { chromium } from 'playwright-core';
import path from 'node:path';
const BASE = process.argv[2] ?? 'http://127.0.0.1:5221';
const OUT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../../capturas/render');
const browser = await chromium.launch({ executablePath: '/usr/bin/chromium', headless: true, args: ['--ignore-gpu-blocklist', '--enable-gpu', '--use-angle=vulkan', '--disable-gpu-vsync', '--disable-frame-rate-limit'] });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
await page.goto(`${BASE}/?vista=hash&sinvuelo#16.9/-33.4378/-70.6506/20/60`);
await page.waitForFunction(() => window.__r2Inicio, null, { timeout: 60000 });
for (const z of [17, 15, 14, 13, 12, 10]) {
  await page.evaluate((z) => window.__visor.map.jumpTo({ zoom: z, pitch: z < 12 ? 40 : 60 }), z);
  await page.waitForTimeout(800);
  await page.evaluate(() => window.__fotorreal.esperarDetalle(15000));
  await page.waitForTimeout(1200);
  const r = await page.evaluate(async () => { const m = window.__visor.map; const c = m.getCenter(); let n = 0, a = 0; const t0 = performance.now();
    await new Promise((ok) => { const f = (t) => { n++; a += 0.01; m.jumpTo({ center: [c.lng + Math.cos(a) * 0.0008, c.lat + Math.sin(a) * 0.0005] }); if (t - t0 < 3000) requestAnimationFrame(f); else ok(); }; requestAnimationFrame(f); });
    m.jumpTo({ center: c }); return { fps_paneo: +(n / 3).toFixed(0), opac: +window.__fotorreal._U.uR2Opac.value.toFixed(2), sat: m.getLayoutProperty('sat', 'visibility') }; });
  await page.waitForTimeout(1500);
  await page.screenshot({ path: `${OUT}/r2-zoom-z${z}.png` });
  console.log(`z${z}`, JSON.stringify(r));
}
await browser.close();
