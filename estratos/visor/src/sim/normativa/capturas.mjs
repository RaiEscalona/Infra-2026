// Capturas del módulo normativa. Uso (desde visor/): node src/sim/normativa/capturas.mjs [http://127.0.0.1:5197]
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import path from 'node:path';

const BASE = process.argv[2] ?? 'http://127.0.0.1:5197';
const OUT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../../../capturas');
const exe = ['/usr/bin/chromium', '/usr/bin/google-chrome'].find((p) => fs.existsSync(p));
const browser = await chromium.launch({ executablePath: exe, headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 760 } });
const errs = [];
page.on('pageerror', (e) => errs.push(String(e)));
page.on('console', (m) => { if (m.type() === 'error' && /normativa|norma-/.test(m.text())) errs.push(m.text()); });
const idle = (ms = 40000) => page.evaluate((ms) => new Promise((r) => { const m = window.__visor?.map; const t = setTimeout(() => r('timeout'), ms);
  if (m.loaded() && m.areTilesLoaded() && !m.isMoving()) { clearTimeout(t); r('idle'); } else m.once('idle', () => { clearTimeout(t); r('idle'); }); }), ms);
const go = async (hash) => { await page.goto(`${BASE}/?sinvuelo#${hash}`, { waitUntil: 'domcontentloaded' }); await page.waitForFunction(() => window.__visor?.ready && window.__visor?.sims, null, { timeout: 120000 }); };
const shot = async (n) => { await page.waitForTimeout(1200); await page.screenshot({ path: `${OUT}/sim-normativa-${n}.png`, timeout: 120000 }); console.log('captura', n); };
try {
  if (!process.env.SOLO3) {
  // 1) comunas con halo de conflicto (Gran Santiago)
  await go('10.6/-33.46/-70.65/0/35'); await idle(20000);
  await page.evaluate(() => window.__visor.sims.activar('normativa')); await page.waitForTimeout(2500); await idle(20000);
  await shot('01-halos');
  // 2) sondeo de un punto en Estación Central
  await page.evaluate(() => window.__visor.sims.sondear({ tipo: 'punto', punto: [-70.6905, -33.4565], cut: '13106' }));
  await page.waitForTimeout(4000); await shot('02-estacion-central');
  }
  // 3) proyecto: envolvente roja vs volumen propuesto (reintenta si vite recarga la página por cambios de otros agentes)
  for (let intento = 0; intento < 3; intento++) {
    try {
      await go('16.6/-33.4565/-70.6905/-30/62'); await page.waitForTimeout(6000);
      await page.evaluate(() => window.__visor.sims.activar('normativa'));
  // proyecto sintético de 30 m × 25 m y 22 pisos (≈ 66 m) en el punto: el núcleo dibuja su propio proyecto; aquí basta la selección
  await page.evaluate(() => {
    const [x, y] = [-70.6905, -33.4565]; const dx = 15 / (111320 * Math.cos(y * Math.PI / 180)), dy = 12.5 / 111320;
    const poligono = { type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: [[[x - dx, y - dy], [x + dx, y - dy], [x + dx, y + dy], [x - dx, y + dy], [x - dx, y - dy]]] } };
    const m = window.__visor.map;
    if (!m.getSource('nprueba')) { m.addSource('nprueba', { type: 'geojson', data: poligono });
      m.addLayer({ id: 'nprueba', type: 'fill-extrusion', source: 'nprueba', paint: { 'fill-extrusion-color': '#e5e7eb', 'fill-extrusion-height': 66, 'fill-extrusion-opacity': 0.55 } }); }
    window.__visor.sims.sondear({ tipo: 'proyecto', punto: [x, y], cut: '13106', proyecto: { poligono, altura: 66, pisos: 22, uso: 'residencial', variante: 'A' } });
  });
      await page.waitForTimeout(8000); await shot('03-envolvente'); break;
    } catch (e) { console.log('reintento', intento, String(e).slice(0, 120)); }
  }

} finally { console.log('errores:', errs.slice(0, 10)); await browser.close(); }
