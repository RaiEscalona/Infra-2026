import { chromium } from 'playwright-core';
const b = await chromium.launch({ executablePath: '/usr/bin/chromium-browser', headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const err = [];
for (const id of ['lo-barnechea', 'quinta-monroy']) { const p = await b.newPage({ viewport: { width: 1500, height: 900 } }); p.on('pageerror', (e) => err.push(String(e)));
  await p.goto(`http://127.0.0.1:5219/src/sim/zeb/demo.html?id=${id}`); await p.waitForSelector('#zeb-visor canvas', { timeout: 120000 }); await p.waitForTimeout(3500);
  await p.click('[data-cub=paneles]').catch(() => {}); await p.waitForTimeout(1200);
  const x = (await p.textContent('#zeb-ficha')).replace(/\s+/g, ' '); console.log(id, '|', x.match(/Ahorro anual aprox\.:[^)]*\)/)?.[0], '|', x.match(/PVGIS en [^.]*\.[^.]*/)?.[0]);
  await p.screenshot({ path: `capturas/sim-zeb-${id}-ahorro.png` }); await p.close(); }
console.log('errores:', err); await b.close();
