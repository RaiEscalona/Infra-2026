import { chromium } from 'playwright-core';
const id = process.argv[2];
const b = await chromium.launch({ executablePath: '/usr/bin/chromium-browser', headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 1600, height: 900 } }); const err = [];
p.on('pageerror', (e) => err.push(String(e))); p.on('console', (m) => { if (m.type() === 'error') err.push(m.text()); });
await p.goto(`http://127.0.0.1:5219/src/sim/zeb/demo.html?id=${id}`); await p.waitForSelector('#zeb-visor canvas', { timeout: 120000 }); await p.waitForTimeout(3000);
const r = async () => (await p.textContent('#zeb-ficha p.resumen')).replace(/\s+/g, ' ').trim();
console.log('inicio:', await r());
await p.screenshot({ path: `capturas/sim-zeb-${id}-paneles.png` });
const f = p.locator('[data-forzar]').first();
if (await f.count()) { await p.locator('#zeb-ficha details[data-clave] summary').first().click(); console.log('si:', (await p.locator('.si').first().textContent()).replace(/\s+/g, ' ').trim()); }
await p.click('[data-cub=verde]'); await p.waitForTimeout(600); console.log('verde:', await r());
console.log('cub:', (await p.textContent('#zeb-ficha')).match(/Cubierta: qué agregar con el ahorro.{0,200}/)?.[0]);
await p.screenshot({ path: `capturas/sim-zeb-${id}-verde.png` });
const fz = p.locator('[data-forzar]'); if (await fz.count()) { await fz.first().click(); await p.waitForTimeout(600); console.log('forzada:', await r()); }
console.log('errores:', err.length ? err : 'ninguno'); await b.close();
