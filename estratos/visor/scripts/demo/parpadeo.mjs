// Mide el parpadeo en el tramo vecinos: estado del fotorreal y de la capa de edificios por cuadro, y 6 capturas seguidas.
import { chromium } from 'playwright-core';
const BASE = process.argv[2] ?? 'http://localhost:5400', OUT = process.argv[3] ?? '/tmp';
const b = await chromium.launch({ executablePath: '/usr/bin/chromium', headless: false, args: ['--window-position=-3000,0', '--window-size=1440,990', '--ignore-gpu-blocklist'] });
const p = await (await b.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
await p.goto(`${BASE}/?sinbienvenida`); await p.waitForFunction(() => window.__visor?.ready && window.__demo, null, { timeout: 120000 }); await p.waitForTimeout(3000);
await p.evaluate(() => { window.__log = []; const loop = () => { const fr = window.__fotorreal; const m = window.__visor?.map; window.__log.push({ t: Math.round(performance.now()), tr: window.__demo?.estado?.().tramo, vis: fr?.estado?.()?.mostrando ?? fr?.mostrando ?? null, raiz: fr?.tiles?.group?.visible ?? null, ed: m?.getLayer?.('edificios') ? m.getLayoutProperty('edificios', 'visibility') : '-', inm: document.body.classList.contains('inmersion'), r3: (() => { try { return m?.getLayer?.('ciudad3d') ? m.getLayoutProperty('ciudad3d','visibility') : '-'; } catch { return '?'; } })() }); requestAnimationFrame(loop); }; requestAnimationFrame(loop); void window.__demo.iniciar(); });
let n = 0;
for (let i = 0; i < 1200; i++) { const tr = await p.evaluate(() => window.__demo.estado().tramo); if (tr === 'vecinos') { await p.waitForTimeout(2500); for (; n < 8; n++) { await p.screenshot({ path: `${OUT}/v${n}.png` }); await p.waitForTimeout(120); } break; } await p.waitForTimeout(150); }
const log = await p.evaluate(() => window.__log.filter((x) => x.tr === 'vecinos' || x.tr === 'mirar'));
const ch = []; let prev = ''; for (const x of log) { const k = JSON.stringify({ tr: x.tr, vis: x.vis, raiz: x.raiz, ed: x.ed, inm: x.inm, r3: x.r3 }); if (k !== prev) { ch.push(x); prev = k; } }
console.log(JSON.stringify(ch.slice(0, 80)));
console.log('fr keys', await p.evaluate(() => Object.keys(window.__fotorreal ?? {}).join(',')));
await b.close();
