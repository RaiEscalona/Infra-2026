import { chromium } from 'playwright-core';
const browser = await chromium.launch({ executablePath: '/usr/bin/chromium', headless: true, args: ['--ignore-gpu-blocklist', '--enable-gpu', '--use-angle=vulkan'] });
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
for (const tag of ['fria', 'cache']) {
  const page = await ctx.newPage(); const st = { sw: 0, red: 0 }; const lat = [];
  page.on('requestfinished', async (r) => { if (!/tile\.googleapis/.test(r.url())) return; const res = await r.response(); if (res?.fromServiceWorker()) st.sw++; else st.red++; const t = r.timing(); if (t.responseEnd > 0) lat.push(t.responseEnd); });
  await page.goto(`http://127.0.0.1:5221/?vista=hash&sinvuelo#16.9/-33.4378/-70.6506/20/60`);
  await page.waitForTimeout(25000);
  lat.sort((a, b) => a - b);
  const v = await page.evaluate(() => window.__fotorreal?.calidad());
  console.log(tag, JSON.stringify({ st, lat_p50: Math.round(lat[lat.length >> 1] ?? -1), n: lat.length, vis: v?.visibles, p95: v?.sseP95 }));
  await page.close();
}
await browser.close();
