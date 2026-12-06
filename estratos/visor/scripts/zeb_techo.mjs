import { chromium } from 'playwright-core';
const b = await chromium.launch({ executablePath: '/usr/bin/chromium-browser', headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 1500, height: 900 } }); const err = [];
p.on('pageerror', (e) => err.push(String(e)));
await p.goto('http://127.0.0.1:5219/?explorar=1', { waitUntil: 'domcontentloaded' });
await p.waitForFunction(() => window.__visor?.map && window.__visor?.elegirEdificio, null, { timeout: 120000 });
await p.evaluate(() => window.__visor.map.jumpTo({ center: [-70.6455, -33.4505], zoom: 17, pitch: 0 })); await p.waitForTimeout(15000);
// un edificio alto (≥ 18 m) y grande, distinto del vinculado
const P = await p.evaluate(() => { const m = window.__visor.map, L = m.getLayer('edificios');
  const fs = m.querySourceFeatures(L.source, { sourceLayer: L.sourceLayer }).filter((f) => f.geometry.type === 'Polygon' && Number(f.properties.height) >= 18);
  fs.sort((a, b) => b.geometry.coordinates[0].length - a.geometry.coordinates[0].length);
  const r = fs[0].geometry.coordinates[0]; let x = 0, y = 0; for (const c of r) { x += c[0]; y += c[1]; } return [x / r.length, y / r.length]; });
const ed = await p.evaluate(async (P) => { const e = await window.__visor.elegirEdificio(P, null); return e && { id: e.id, h: e.altura_m, area: Math.round(e.area_m2) }; }, P);
console.log('edificio', JSON.stringify(ed));
for (const med of ['paneles', 'verde', 'trepadoras']) {
  await p.evaluate((med) => window.__visor.abrirBim({ medida: med }), med); await p.waitForSelector('#zeb-visor canvas', { timeout: 60000 }); await p.waitForTimeout(3000);
  await p.evaluate(() => { const d = document.querySelector('#zeb-visor [role=slider], #zeb-visor .divisor, #zeb-div'); });
  const lab = await p.$('#zeb-ficha label[for=op-fr]'); console.log(med, lab ? (await lab.textContent()).replace(/\s+/g, ' ').trim() : '', '|', (await p.textContent('#zeb-ficha .kpis')).replace(/\s+/g, ' ').trim());
  await p.screenshot({ path: `capturas/sim-zeb-mapa-techo-${med}.png` });
  if (!lab) { await p.screenshot({ path: `capturas/sim-zeb-mapa-techo-${med}.png` }); await p.click('#zeb-cerrar'); await p.waitForTimeout(500); continue; }
  await p.locator('#op-fr').fill('30'); await p.locator('#op-fr').dispatchEvent('change'); await p.waitForTimeout(800);
  console.log(med, '30 %:', (await p.textContent('#zeb-ficha label[for=op-fr]')).replace(/\s+/g, ' ').trim());
  await p.screenshot({ path: `capturas/sim-zeb-mapa-techo-${med}-30.png` });
  await p.click('#zeb-cerrar'); await p.waitForTimeout(500);
}
console.log('errores:', err); await b.close();
