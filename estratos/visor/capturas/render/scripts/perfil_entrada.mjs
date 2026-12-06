// R1: perfil de CPU (CDP Profiler) de la entrada a «Mirar desde aquí» de NETEO; resume tiempo propio por función y cuadros largos.
import { chromium } from '/home/jeanfb/proyectos/infra-futuro/visor/node_modules/playwright-core/index.mjs';
import fs from 'node:fs';
const BASE = process.argv[2] ?? 'http://127.0.0.1:5220';
const b = await chromium.launch({ executablePath: '/usr/bin/chromium', headless: true, args: ['--ignore-gpu-blocklist', '--enable-gpu', '--use-angle=vulkan'] });
const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
await p.goto(`${BASE}/?sinvuelo`, { waitUntil: 'domcontentloaded' });
await p.waitForFunction(() => window.__visor?.ready && window.__visor?.sims?.regs?.length > 0, null, { timeout: 120000 });
await p.evaluate(async () => {
  const s = window.__visor.sims; if (s.protagonista?.() !== 'neteo') s.activar('neteo');
  await new Promise((r) => setTimeout(r, 800)); await window.__neteo.aplicarModo('reestructurar');
  const t0 = performance.now(); while (!window.__neteo.S.base && performance.now() - t0 < 20000) await new Promise((r) => setTimeout(r, 200));
  window.__visor.map.jumpTo({ center: [-70.738, -33.4204], zoom: 16.6, pitch: 58, bearing: -25 });
  window.__neteo.netear();
  const t1 = performance.now(); while (!window.__neteo.capa?.estado?.().enMapa && performance.now() - t1 < 30000) await new Promise((r) => setTimeout(r, 200));
  window.__neteo.capa?.saltar?.();
});
await p.waitForTimeout(4000);
const cdp = await p.context().newCDPSession(p);
await cdp.send('Profiler.enable'); await cdp.send('Profiler.setSamplingInterval', { interval: 200 }); await cdp.send('Profiler.start');
await p.evaluate(() => { window.__lf = []; let prev = performance.now(); const f = (now) => { if (now - prev > 34) window.__lf.push([Math.round(prev), Math.round(now - prev), window.__inmersion?.fase]); prev = now; requestAnimationFrame(f); }; requestAnimationFrame(f);
  const r = window.__visor.sims.regs.find((x) => x.mod.id === 'neteo'); window.__t0 = performance.now(); r.mod.entrar(r.ctx, null); });
await p.waitForFunction(() => window.__inmersion?.fase === 'libre', null, { timeout: 60000 }).catch(() => {});
await p.waitForTimeout(1000);
const { profile } = await cdp.send('Profiler.stop');
const lf = await p.evaluate(() => window.__lf.map(([t, d, f]) => [t - window.__t0, d, f]));
// tiempo propio por función
const dt = profile.timeDeltas; const byId = new Map(profile.nodes.map((n) => [n.id, n])); const self = new Map();
for (let i = 0; i < profile.samples.length; i++) { const n = byId.get(profile.samples[i]); const k = `${n.callFrame.functionName || '(anon)'} ${n.callFrame.url.split('/').slice(-1)[0]}:${n.callFrame.lineNumber}`; self.set(k, (self.get(k) ?? 0) + (dt[i] ?? 0) / 1000); }
const top = [...self.entries()].filter(([k]) => !/^\(idle\)|^\(program\)|^\(garbage/.test(k)).sort((a, b) => b[1] - a[1]).slice(0, 30);
console.log('cuadros largos [ms desde clic, dur, fase]:', JSON.stringify(lf));
for (const [k, v] of top) console.log(v.toFixed(1).padStart(8), k);
fs.writeFileSync(process.argv[3] ?? '/home/jeanfb/proyectos/infra-futuro/visor/capturas/render/perfil_entrada.cpuprofile', JSON.stringify(profile));
await b.close();
