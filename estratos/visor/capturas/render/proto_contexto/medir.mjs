// Arnés del prototipo de contexto compartido. Uso: node medir.mjs <vsync|libre> <variante...>
import { chromium } from '/home/jeanfb/proyectos/infra-futuro/visor/node_modules/playwright-core/index.mjs';
import fs from 'node:fs';
const DIR = '/home/jeanfb/proyectos/infra-futuro/visor/capturas/render/proto_contexto';
const modo = process.argv[2] ?? 'libre'; const variantes = process.argv.slice(3);
const args = ['--ignore-gpu-blocklist', '--enable-gpu', '--use-angle=vulkan', ...(modo === 'libre' ? ['--disable-gpu-vsync', '--disable-frame-rate-limit'] : [])];
const URL = 'http://127.0.0.1:5321/?sinvuelo#17.2/-33.4188/-70.6042/-20/62';
const out = {};
for (const v of variantes) {
  const browser = await chromium.launch({ executablePath: '/usr/bin/chromium', headless: true, args });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  page.on('pageerror', (e) => console.log('pageerror', String(e).slice(0, 200)));
  try {
    await page.goto(URL, { timeout: 60000 });
    await page.waitForFunction(() => window.__visor?.ready, null, { timeout: 120000 });
    await page.evaluate(() => new Promise((r) => { const m = window.__visor.map; if (m.loaded() && m.areTilesLoaded()) r(); else m.once('idle', r); setTimeout(r, 20000); }));
    await page.evaluate(() => new Promise((r) => { const m = window.__visor.map; m.jumpTo({ center: [-70.6042, -33.4188], zoom: 17.2, bearing: -20, pitch: 62 }); m.once('idle', r); setTimeout(r, 25000); }));
    await page.waitForTimeout(1500);
    const gpu = await page.evaluate(() => { const gl = window.__visor.map.painter?.context?.gl ?? window.__visor.map.getCanvas().getContext('webgl2'); const d = gl.getExtension('WEBGL_debug_renderer_info'); return d ? gl.getParameter(d.UNMASKED_RENDERER_WEBGL) : '?'; });
    // referencia: rAF en reposo del mapa forzando repintado continuo
    const reposo = await page.evaluate(() => new Promise((r) => { const m = window.__visor.map; const dts = []; let p = 0; const t0 = performance.now();
      const f = (t) => { if (p) dts.push(t - p); p = t; m.triggerRepaint(); if (t - t0 < 3000) requestAnimationFrame(f); else { dts.sort((a, b) => a - b); r({ n: dts.length, p50: dts[dts.length >> 1], p95: dts[Math.floor(dts.length * 0.95)], max: dts[dts.length - 1], fps: 1000 / (dts.reduce((a, b) => a + b, 0) / dts.length) }); } }; requestAnimationFrame(f); }));
    let res;
    if (v === 'segundo-canvas') {
      res = await page.evaluate(() => new Promise(async (r) => {
        const g = window.__inmersion; const dts = {}; let p = 0; let vivo = true; let tPP = 0;
        const f = (t) => { if (!vivo) return; const fa = g.fase ?? 'pre'; if (p) (dts[fa] ??= []).push(t - p); p = t;
          if (fa === 'primera-persona') { tPP ||= t; g.estado?.mirar?.(20, 40 * Math.sin((t - tPP) / 1500), 60); }
          requestAnimationFrame(f); };
        requestAnimationFrame(f);
        g.entrar(-70.6042, -33.4188, { fecha: '2026-12-05', hora: 23 });
        const t0 = performance.now();
        while (performance.now() - t0 < 90000) { await new Promise((q) => setTimeout(q, 100)); if (tPP && performance.now() - tPP > 6000) break; }
        vivo = false;
        const st = (xs) => { const s = [...xs].sort((a, b) => a - b); const q = (k) => s[Math.min(s.length - 1, Math.floor(k * s.length))]; return { n: s.length, p50: +q(0.5).toFixed(2), p95: +q(0.95).toFixed(2), max: +s[s.length - 1].toFixed(2), sobre33: s.filter((x) => x > 33.4).length, fps: +(1000 / (s.reduce((a, b) => a + b, 0) / s.length)).toFixed(1) }; };
        r({ fases: Object.fromEntries(Object.entries(dts).map(([k, x]) => [k, st(x)])), renders: g.renders });
      }));
      await page.screenshot({ path: `${DIR}/${modo}_${v}_primera.png` });
    } else {
      const op = { capturar: modo === 'libre', ocultarCapas: v !== 'a-mapa-debajo', sinTerreno: v === 'c-ocultar-sin-terreno' };
      res = await page.evaluate(async (op) => { const m = await import('/src/render/proto_contexto_compartido.ts'); return m.probar(window.__visor.map, op); }, op);
      const caps = await page.evaluate(() => window.__protoCapturas ?? {});
      for (const [k, d] of Object.entries(caps)) fs.writeFileSync(`${DIR}/${modo}_${v}_${k}.png`, Buffer.from(d.split(',')[1], 'base64'));
    }
    out[v] = { gpu, reposoMapa: reposo, ...res };
    console.log(v, JSON.stringify(out[v]));
  } catch (e) { console.log(v, 'ERROR', String(e).slice(0, 300)); out[v] = { error: String(e) }; }
  await browser.close();
}
fs.writeFileSync(`${DIR}/resultado_${modo}.json`, JSON.stringify(out, null, 2));
