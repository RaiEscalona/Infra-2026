import { chromium } from 'playwright-core';
const b = await chromium.launch({ executablePath: '/usr/bin/chromium-browser', headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const err = [];
for (const comuna of ['', 'Ñuñoa']) {
  const p = await b.newPage({ viewport: { width: 1500, height: 900 } }); p.on('pageerror', (e) => err.push(String(e)));
  await p.goto('http://127.0.0.1:5219/src/sim/zeb/demo.html'); await p.waitForSelector('.zeb-archivo');
  if (comuna) await p.fill('.zeb-comuna', comuna);
  await p.setInputFiles('.zeb-archivo', '/home/rai_escalona/proyectos/hackathon/Infra-2026/estratos/data/zeb/pruebas/lo_barnechea_chimenea.ifc'); await p.waitForSelector('#zeb-visor canvas', { timeout: 120000 }); await p.waitForTimeout(3500);
  const txt = (await p.textContent('#zeb-ficha')).replace(/\s+/g, ' ');
  console.log(`== comuna «${comuna || '(del IFC)'}»:`, txt.match(/Normativa según la ubicación.{0,520}/)?.[0]);
  console.log('   otras opciones:', txt.match(/Otras opciones evaluadas.{0,60}/)?.[0] ?? 'no');
  await p.screenshot({ path: `capturas/sim-zeb-normativa${comuna ? '-nunoa' : ''}.png` }); await p.close();
}
console.log('errores:', err); await b.close();
