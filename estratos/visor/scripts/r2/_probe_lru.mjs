import { chromium } from 'playwright-core';
const q = process.argv[2] ?? '';
const browser = await chromium.launch({ executablePath: '/usr/bin/chromium', headless: true, args: ['--ignore-gpu-blocklist', '--enable-gpu', '--use-angle=vulkan'] });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
await page.goto(`http://127.0.0.1:5221/?vista=hash&sinvuelo${q}#16.9/-33.4378/-70.6506/20/60`);
await page.waitForFunction(() => window.__fotorreal?.tiles?.root, null, { timeout: 60000 });
for (let i = 0; i < 6; i++) { await page.waitForTimeout(5000);
console.log(JSON.stringify(await page.evaluate(() => { const f = window.__fotorreal, t = f.tiles; let ld = 0, pa = 0; t.traverse?.((x) => { if (x.__loadingState === 1) ld++; if (x.__loadingState === 2) pa++; });
  return { sw: !!navigator.serviceWorker?.controller, st: { d: t.stats.downloading, p: t.stats.parsing }, q: [t.downloadQueue.items.length, t.downloadQueue.currJobs, t.parseQueue.items.length, t.parseQueue.currJobs], estLoading: ld, estParsing: pa, cal: f.calidad(), ini: window.__r2Inicio?.ms }; }))); }
await browser.close();
