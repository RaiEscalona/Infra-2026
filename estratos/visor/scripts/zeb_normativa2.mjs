import { chromium } from 'playwright-core';
const IFC = new URL('../../data/zeb/pruebas/lo_barnechea_chimenea.ifc', import.meta.url).pathname;
const b = await chromium.launch({ executablePath: '/usr/bin/chromium-browser', headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const err = [];
const ver = async (p, t) => { await p.waitForSelector('#zeb-visor canvas', { timeout: 120000 }); await p.waitForTimeout(3500);
  for (const g of ['req', 'fin']) await p.locator(`details[data-grupo=${g}] summary`).click().catch(() => {});
  await p.waitForTimeout(300); const x = (await p.textContent('#zeb-ficha')).replace(/\s+/g, ' ');
  console.log(`== ${t}\n  alerta:`, x.match(/⚠ [^:]+: [^.]{0,110}/)?.[0] ?? 'ninguna');
  console.log('  requisitos:', x.match(/Requisitos para vivienda nueva.{0,260}/)?.[0]);
  console.log('  financiamiento:', x.match(/Financiamiento verde e incentivos.{0,60}/)?.[0], '| locales:', (x.match(/local/g) ?? []).length);
  await p.screenshot({ path: `capturas/sim-zeb-normativa-${t.split(' ')[0]}.png` }); };
let p = await b.newPage({ viewport: { width: 1500, height: 900 } }); p.on('pageerror', (e) => err.push(String(e)));
await p.goto('http://127.0.0.1:5219/src/sim/zeb/demo.html?id=lo-barnechea'); await ver(p, 'lo-barnechea (Lo Barnechea)'); await p.close();
console.log('  incentivos locales:', 'ver captura'); 
for (const c of ['Temuco', 'Ñuñoa']) {
  p = await b.newPage({ viewport: { width: 1500, height: 900 } }); p.on('pageerror', (e) => err.push(String(e)));
  await p.goto('http://127.0.0.1:5219/src/sim/zeb/demo.html'); await p.waitForSelector('.zeb-archivo'); await p.fill('.zeb-comuna', c);
  await p.setInputFiles('.zeb-archivo', IFC); await ver(p, `${c} (IFC con chimeneas)`); await p.close();
}
console.log('errores:', err); await b.close();
