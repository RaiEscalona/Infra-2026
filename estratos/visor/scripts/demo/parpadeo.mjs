// Mide el parpadeo al salir de la inmersión (calle/dron → mapa): estado del fotorreal por cuadro y capturas seguidas.
import { chromium } from 'playwright-core';
const BASE = process.argv[2] ?? 'http://127.0.0.1:5171', OUT = process.argv[3] ?? '/tmp';
const b = await chromium.launch({ executablePath: '/usr/bin/chromium', headless: false, args: ['--window-position=-3000,0', '--window-size=1440,990', '--ignore-gpu-blocklist'] });
const p = await (await b.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
await p.goto(`${BASE}/?sinbienvenida`); await p.waitForFunction(() => window.__visor?.ready && window.__demo, null, { timeout: 120000 }); await p.waitForTimeout(2500);
await p.evaluate(() => {
  window.__log = []; const t0 = performance.now();
  const loop = () => { const fr = window.__fotorreal; let q = null; try { q = fr?.calidad?.(); } catch {}
    const m = window.__visor?.map; const U = fr?._U;
    window.__log.push({ t: Math.round(performance.now() - t0), tr: window.__demo?.estado?.().tramo, vis: q?.visibles, gr: q?.gruesas, err: fr?.tiles?.errorTarget, raiz: fr?.raiz?.visible, par: fr?.raiz?.parent?.type, op: U?.uR2Opac?.value, cams: fr?.tiles?.cameras?.length, ed: m?.getLayer?.('edificios') ? m.getLayoutProperty('edificios', 'visibility') : '-', inm: document.body.classList.contains('inmersion'), pau: !!window.__visor?.mapaPausado });
    requestAnimationFrame(loop); }; requestAnimationFrame(loop);
  void window.__demo.iniciar(); });
for (let i = 0; i < 1200; i++) { const tr = await p.evaluate(() => window.__demo.estado().tramo); if (tr === 'mirar') break; await p.waitForTimeout(250); }
let k = 0;
for (let i = 0; i < 600; i++) { const tr = await p.evaluate(() => window.__demo.estado().tramo); if (tr === "vecinos" || tr === "cielo") { if (k < 14) { await p.screenshot({ path: `${OUT}/f${String(k).padStart(2, '0')}.png` }); k++; } else break; } await p.waitForTimeout(60); }
const log = await p.evaluate(() => window.__log.filter((x) => x.tr === 'mirar' || x.tr === 'vecinos'));
const keys = ['tr', 'raiz', 'par', 'op', 'cams', 'ed', 'inm', 'pau', 'err'];
let prev = ''; const ch = []; for (const x of log) { const s = keys.map((k) => x[k]).join('|'); if (s !== prev) { ch.push(x); prev = s; } }
console.log('cambios', ch.length); for (const x of ch.slice(0, 120)) console.log(JSON.stringify(x));
await b.close();
