import { chromium } from 'playwright-core';
const casos = [['vinculado', [-70.64866, -33.45284]], ['aproximado', [-70.6455, -33.4505]]];
const b = await chromium.launch({ executablePath: '/usr/bin/chromium-browser', headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 1500, height: 900 } }); const err = [];
p.on('pageerror', (e) => err.push(String(e))); p.on('console', (m) => { if (m.type() === 'error' && !/tile|pmtiles|404|Failed to load/i.test(m.text())) err.push(m.text().slice(0, 200)); });
await p.goto('http://127.0.0.1:5219/?explorar=1&sinvuelo', { waitUntil: 'domcontentloaded' });
await p.waitForFunction(() => window.__visor?.map && window.__visor?.elegirEdificio, null, { timeout: 120000 });
for (const [nom, P] of casos) {
  await p.evaluate((P) => window.__visor.map.jumpTo({ center: P, zoom: 17.2, pitch: 0 }), P); await p.waitForTimeout(8000);
  const box = await p.locator('#map, .maplibregl-canvas').first().boundingBox();
  const pt = await p.evaluate((P) => window.__visor.map.project(P), P);
  await p.mouse.click(box.x + pt.x, box.y + pt.y, { button: 'right' }); await p.waitForTimeout(2500);
  const id = await p.evaluate(() => window.__visor.edificioSel()?.id);
  console.log(`== ${nom}: id ${id}; menú ${await p.locator('[role=menu] [data-acc=op]').count()}`);
  const cam0 = await p.evaluate(() => window.__visor.map.getCenter().toArray().map((x) => x.toFixed(5)).join(','));
  await p.locator('[role=menu] [data-acc=op]').click(); await p.waitForSelector('#zeb-op', { timeout: 30000 }); await p.waitForTimeout(1500);
  console.log('estados:', (await p.$$eval('#zeb-op .op summary', (n) => n.map((x) => x.textContent.replace(/\s+/g, ' ').trim()))).join(' | '));
  await p.screenshot({ path: `capturas/sim-zeb-mapa-${nom}-oportunidades.png` });
  await p.locator('#zeb-op details[data-op=trepadoras] summary').click(); await p.waitForTimeout(300); await p.locator('#zeb-op [data-ver=trepadoras]').click(); await p.waitForSelector('#zeb-visor canvas', { timeout: 120000 }); await p.waitForTimeout(3500);
  console.log('visor:', (await p.textContent('#zeb-visor header')).replace(/\s+/g, ' ').trim().slice(0, 160));
  console.log('ficha:', (await p.textContent('#zeb-ficha')).replace(/\s+/g, ' ').trim().slice(0, 180));
  await p.screenshot({ path: `capturas/sim-zeb-mapa-${nom}-bim.png` });
  await p.selectOption('#op-med', 'paneles'); await p.waitForTimeout(800); await p.screenshot({ path: `capturas/sim-zeb-mapa-${nom}-paneles.png` });
  await p.click('#zeb-cerrar'); await p.waitForTimeout(500);
  console.log('al cerrar: mismo edificio', (await p.evaluate(() => window.__visor.edificioSel()?.id)) === id, '· mapa quieto', cam0 === (await p.evaluate(() => window.__visor.map.getCenter().toArray().map((x) => x.toFixed(5)).join(','))));
  await p.click('#op-cerrar'); await p.waitForTimeout(300);
}
// ficha con teclado: botón de la barra
await p.focus('#edif-acciones [data-acc=bim]'); await p.keyboard.press('Enter'); await p.waitForSelector('#zeb-visor canvas', { timeout: 120000 }); console.log('teclado: visor abierto desde la ficha');
console.log('errores:', err.slice(0, 6)); await b.close();
