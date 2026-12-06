import { chromium } from 'playwright-core';
const P = [-70.64866, -33.45284];
const b = await chromium.launch({ executablePath: '/usr/bin/chromium-browser', headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
for (const q of ['', '?explorar=1']) {
  const p = await b.newPage({ viewport: { width: 1500, height: 900 } });
  await p.goto(`http://127.0.0.1:5219/${q}`, { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__visor?.map, null, { timeout: 120000 });
  await p.evaluate((P) => window.__visor.map.jumpTo({ center: P, zoom: 17.2, pitch: 0 }), P); await p.waitForTimeout(8000);
  const pt = await p.evaluate((P) => window.__visor.map.project(P), P), box = await p.locator('.maplibregl-canvas').first().boundingBox();
  await p.screenshot({ path: '/tmp/rc_' + (q ? 'exp' : 'neteo') + '.png' });
  const top = await p.evaluate(([x, y]) => { const e = document.elementFromPoint(x, y); return e ? e.tagName + '.' + e.className : null; }, [box.x + pt.x, box.y + pt.y]);
  await p.mouse.click(box.x + pt.x, box.y + pt.y, { button: 'right' }); await p.waitForTimeout(2500);
  console.log('sel:', await p.evaluate(() => window.__visor.edificioSel?.()?.id ?? null), 'hint:', await p.evaluate(() => document.querySelector('#hint')?.textContent ?? ''));
  console.log(q || '(modo NETEO)', '| elemento bajo el cursor:', top, '| menú:', await p.locator('[role=menu] [data-acc=op]').count(), '| clase body:', await p.evaluate(() => document.body.className));
  await p.close();
}
await b.close();
