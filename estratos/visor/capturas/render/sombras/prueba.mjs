// Reproduce la inmersión NETEO con/sin shadow map y mide. Uso:
//   node prueba.mjs <etiqueta> '<json opciones>'
// opciones: { sombras: bool, tipo: 'basic'|'pcf'|'soft'|'vsm', mapa: 2048, sin: {...__neteoInmSin}, sinDepth: bool, suelo: bool }
import { chromium } from '/home/jeanfb/proyectos/infra-futuro/visor/node_modules/playwright-core/index.mjs';
const DIR = '/home/jeanfb/proyectos/infra-futuro/visor/capturas/render/sombras';
const et = process.argv[2] ?? 'x';
const op = JSON.parse(process.argv[3] ?? '{}');
const browser = await chromium.launch({ executablePath: '/usr/bin/chromium', headless: true, args: ['--ignore-gpu-blocklist', '--enable-gpu', '--use-angle=' + (process.env.ANGLE ?? 'vulkan')] });
const res = { et, op, consola: [], perdido: [], fase: null };
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  page.on('console', (m) => { const t = m.text(); if (/error|THREE|perd|lost|WebGL|neteo|inmersion/i.test(t) && !/useProgram: program not valid/.test(t)) res.consola.push(`[${m.type()}] ${t.slice(0, 1500)}`); });
  page.on('pageerror', (e) => res.consola.push('[pageerror] ' + String(e).slice(0, 800)));
  page.on('crash', () => res.consola.push('[CRASH página]'));
  await page.goto('http://127.0.0.1:5320/?sinvuelo', { timeout: 60000 });
  await page.waitForFunction(() => window.__visor?.ready && window.__visor?.sims?.regs?.length > 0, null, { timeout: 120000 });
  await page.evaluate(async (op) => {
    window.__perdidos = [];
    const vig = () => document.querySelectorAll('canvas').forEach((c) => { if (c.__vig) return; c.__vig = 1;
      c.addEventListener('webglcontextlost', () => window.__perdidos.push({ t: performance.now(), w: c.width, h: c.height, cls: c.className }));
    });
    vig(); new MutationObserver(vig).observe(document.body, { childList: true, subtree: true });
    if (op.sombras !== undefined) window.__neteoInmSombras = !!op.sombras;
    if (op.sin) window.__neteoInmSin = op.sin;
    const { cargarThree } = await import('/src/inmersion/motor.ts');
    const T = await cargarThree();
    const tipos = { basic: T.BasicShadowMap, pcf: T.PCFShadowMap, soft: T.PCFSoftShadowMap, vsm: T.VSMShadowMap };
    let ajustado = false;
    // r160 define render() en el constructor (no en el prototipo): se captura vía Scene.onBeforeRender y se envuelve la instancia
    T.Scene.prototype.onBeforeRender = function (rr, scene, cam) {
      if (window.__r !== rr) { window.__r = rr; const r0 = rr.render; rr.render = function (s, c) { const t0 = performance.now(); const x = r0.call(this, s, c); (window.__tRender ??= []).push(performance.now() - t0); return x; }; }
      window.__s = scene; window.__cam = cam;
      if (rr.shadowMap.enabled && !ajustado) {
        ajustado = true;
        if (op.tipo) rr.shadowMap.type = tipos[op.tipo];
        scene.traverse((o) => {
          if (o.isDirectionalLight && op.mapa) { o.shadow.mapSize.set(op.mapa, op.mapa); o.shadow.map?.dispose(); o.shadow.map = null; }
          if (op.sinDepth && o.customDepthMaterial) o.customDepthMaterial = undefined;
          if (op.soloCast === 'ninguno' && o.isMesh) o.castShadow = false;
          if (o.material && !Array.isArray(o.material)) o.material.needsUpdate = true;
        });
        window.__ajuste = { tipo: rr.shadowMap.type, t: performance.now() };
      }
    };
    const mod = window.__visor.sims.regs.find((r) => r.mod?.id === 'neteo') ?? window.__visor.sims.regs.find((r) => /neteo/i.test(r.mod?.id ?? ''));
    window.__entrada = import('/src/sim/neteo/inmersion.ts').then((m) => m.entrarNeteo(mod.ctx, null, null, null)).catch((e) => { window.__errEntrada = String(e); });
  }, op);
  const t0 = Date.now();
  await page.waitForFunction(() => window.__inmersion?.fase === 'libre' || window.__errEntrada || window.__perdidos?.length, null, { timeout: 150000 }).catch(() => {});
  res.tLibre = (Date.now() - t0) / 1000;
  await page.waitForTimeout(2500);
  // fps: forzar render continuo moviendo la mirada
  const m = await page.evaluate(async () => {
    const gl = window.__r?.getContext();
    const ts = []; const tr0 = (window.__tRender ?? []).length;
    const inm = window.__neteoInm;
    const t0 = performance.now();
    await new Promise((ok) => { const f = (t) => { ts.push(t); if (inm?.pose) { const a = (t - t0) / 40; inm.pose(0, 0, 3, a % 360); } if (t - t0 < 5000) requestAnimationFrame(f); else ok(); }; requestAnimationFrame(f); });
    const dts = ts.slice(1).map((t, i) => t - ts[i]).sort((a, b) => a - b);
    const tr = (window.__tRender ?? []).slice(tr0).sort((a, b) => a - b);
    // ms GPU reales: render + readPixels sincroniza
    let gpu = null;
    if (window.__r && window.__s) {
      const cam = window.__inmersion?.camera ?? null;
      const xs = []; const px = new Uint8Array(4);
      for (let i = 0; i < 20; i++) { const a = performance.now(); window.__r.shadowMap.needsUpdate = true; window.__r.render(window.__s, window.__cam); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); xs.push(performance.now() - a); }
      xs.sort((a, b) => a - b); gpu = xs[10];
    }
    return {
      fase: window.__inmersion?.fase, err: window.__errEntrada ?? null, perdidos: window.__perdidos,
      ctxPerdido: gl?.isContextLost?.() ?? null,
      sombras: window.__r?.shadowMap?.enabled, tipo: window.__r?.shadowMap?.type, ajuste: window.__ajuste ?? null,
      fps: dts.length ? +(1000 / dts[Math.floor(dts.length / 2)]).toFixed(1) : null, cuadros: ts.length,
      p95ms: dts.length ? +dts[Math.floor(dts.length * 0.95)].toFixed(1) : null,
      cpuRenderMedMs: tr.length ? +tr[Math.floor(tr.length / 2)].toFixed(2) : null,
      gpuSyncMedMs: gpu != null ? +gpu.toFixed(2) : null,
      progs: window.__r?.info?.programs?.length, calls: window.__r?.info?.render?.calls,
      vram: window.__r ? { tex: window.__r.info.memory.textures, geo: window.__r.info.memory.geometries } : null,
      nCanvas: document.querySelectorAll('canvas').length,
    };
  });
  Object.assign(res, m);
  // errores de programa con diagnóstico
  res.progErr = await page.evaluate(() => (window.__r?.info?.programs ?? []).filter((p) => p.diagnostics && !p.diagnostics.runnable).map((p) => ({ name: p.name, key: p.cacheKey?.slice(0, 80), fs: p.diagnostics.fragmentShader?.log?.slice(0, 400), vs: p.diagnostics.vertexShader?.log?.slice(0, 400), pl: p.diagnostics.programLog?.slice(0, 300) })));
  await page.screenshot({ path: `${DIR}/${et}.png` }).catch((e) => res.consola.push('captura: ' + e));
} catch (e) { res.error = String(e).slice(0, 800); }
await browser.close();
console.log(JSON.stringify(res, null, 1));
