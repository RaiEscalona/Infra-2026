import { chromium } from 'playwright-core';
const b = await chromium.launch({ executablePath: '/usr/bin/chromium-browser', headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
for (const q of ['', '?explorar=1']) {
  const p = await b.newPage({ viewport: { width: 1500, height: 900 } });
  await p.goto(`http://127.0.0.1:5219/${q}`, { waitUntil: 'domcontentloaded' }); await p.waitForFunction(() => window.__visor?.map, null, { timeout: 120000 });
  await p.evaluate(() => window.__visor.map.jumpTo({ center: [-70.6050, -33.4400], zoom: 17.5, pitch: 0 })); await p.waitForTimeout(10000);
  // centro de la pantalla en un punto sin edificios cercanos (Parque Bustamante / avenida)
  const pt = await p.evaluate(() => { const m = window.__visor.map, L = m.getLayer('edificios'), fs = L ? m.querySourceFeatures(L.source, { sourceLayer: L.sourceLayer }) : [];
    for (let i = 0; i < 600; i++) { const x = 500 + (i % 30) * 25, y = 150 + Math.floor(i / 30) * 30, ll = m.unproject([x, y]);
      const lejos = !fs.some((f) => f.geometry.type === 'Polygon' && f.geometry.coordinates[0].some(([a, c]) => Math.hypot((a - ll.lng) * 93000, (c - ll.lat) * 111000) < 12));
      const el = document.elementFromPoint(x, y); if (lejos && el?.tagName === 'CANVAS') return { x, y }; } return null; });
  if (!pt) { console.log(q || '(NETEO)', 'sin punto libre'); continue; }
  await p.mouse.click(pt.x, pt.y, { button: 'right' }); await p.waitForTimeout(4000);
  console.log(q || '(modo NETEO)', '| menú:', JSON.stringify(await p.$$eval('[role=menu]', (n) => n.filter((x) => x.getBoundingClientRect().width > 0).map((x) => x.textContent))));
  await p.close();
}
await b.close();
