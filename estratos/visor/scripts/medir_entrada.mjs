// R1 · entrada a «Mirar desde aquí» (pedido de Jean): desde el clic, frametimes de todos los cuadros hasta primera persona
// libre, tiempo total y si la cámara se alejó de la selección. Casos: m1 (Cerro Navia, escena precalculada) y una selección
// EN VIVO en Ñuñoa (escena_viva + motor). GPU real, 1440×900, con vsync.
// Uso: node scripts/medir_entrada.mjs [base_url] [salida.json]
import { chromium } from 'playwright-core';
import fs from 'node:fs';

const BASE = process.argv[2] ?? 'http://127.0.0.1:5220';
const OUT = process.argv[3];
const CASOS = (process.env.CASOS ?? 'm1,nunoa,providencia,huerfanos').split(',');
// selecciones en vivo: [centro, zoom inicial] (providencia = caso de Jean: Seminario, #15.97/-33.438255/-70.633154)
// huerfanos = caso de Jean (optimizar-edificio-12..14): un edificio seleccionado en Huérfanos, torres alrededor (selección chica)
const VIVOS = { nunoa: [[-70.6008, -33.4553], 16.6], providencia: [[-70.633154, -33.438255], 15.97], huerfanos: [[-70.6450, -33.4386], 17.53, 0.00022], centro: [[-70.6506, -33.4378], 16.6], marin: [[-70.6408, -33.4489], 16.8], teatinos: [[-70.6555, -33.4379], 18] };
const browser = await chromium.launch({ executablePath: '/usr/bin/chromium', headless: true, args: ['--ignore-gpu-blocklist', '--enable-gpu', `--use-angle=${process.env.GL ?? 'vulkan'}`, '--enable-precise-memory-info'] });
const res = { fecha: new Date().toISOString(), casos: {} };
for (const caso of CASOS) {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const errores = []; page.on('pageerror', (e) => errores.push(String(e).slice(0, 200)));
  const idle = () => page.evaluate(() => new Promise((r) => { const m = window.__visor.map; const t = setTimeout(r, 20000); m.once('idle', () => { clearTimeout(t); r(); }); }));
  await page.goto(`${BASE}/?sinvuelo&t=${Date.now()}`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__visor?.ready && window.__visor?.sims?.regs?.length > 0, null, { timeout: 120000 });
  await page.evaluate(async ([caso, vivos]) => {
    const s = window.__visor.sims; if (s.protagonista?.() !== 'neteo') s.activar('neteo');
    await new Promise((r) => setTimeout(r, 800));
    const espera = async (f, ms) => { const t0 = performance.now(); while (!f() && performance.now() - t0 < ms) await new Promise((r) => setTimeout(r, 150)); };
    if (caso === 'm1') {
      await window.__neteo.aplicarModo('reestructurar'); await espera(() => window.__neteo.S.base, 20000);
      window.__visor.map.jumpTo({ center: [-70.738, -33.4204], zoom: 16.6, pitch: 58, bearing: -25 });
    } else {
      const [c, z0, dSel] = vivos[caso]; const d = dSel ?? 0.0009;   // una manzana (o un edificio) alrededor del centro
      const anillo = [[c[0] - d, c[1] - d * 0.8], [c[0] + d, c[1] - d * 0.8], [c[0] + d, c[1] + d * 0.8], [c[0] - d, c[1] + d * 0.8], [c[0] - d, c[1] - d * 0.8]];
      window.__visor.map.jumpTo({ center: c, zoom: z0, pitch: 55, bearing: -20 });
      await new Promise((r) => setTimeout(r, 3000));
      const m = await import('/src/sim/neteo/escena_viva.ts');
      const r = await m.escenaDesdeSeleccion(window.__visor.map, { tipo: 'poligono', anillo }, 'reestructurar');
      await window.__neteo.usarEscena('reestructurar', r);
    }
    // como en la app: la precarga de la malla real empieza apenas hay selección (render/precarga.ts)
    { const ll = caso === 'm1' ? [-70.738, -33.4204] : vivos[caso][0]; import('/src/render/precarga.ts').then((m) => m.precargarEn(ll)).catch(() => {}); }
    window.__neteo.netear();
    await espera(() => window.__neteo.capa?.estado?.().enMapa, 30000);
    window.__neteo.capa?.saltar?.();
  }, [caso, VIVOS]);
  await page.waitForTimeout(3500); await idle(); await page.waitForTimeout(1000);
  let cdp = null;
  if (process.env.PERFIL) { cdp = await page.context().newCDPSession(page); await cdp.send('Profiler.enable'); await cdp.send('Profiler.setSamplingInterval', { interval: 250 }); await cdp.send('Profiler.start'); }
  const r = await page.evaluate(async () => {
    const map = window.__visor.map; const c0 = map.getCenter(); const z0 = map.getZoom();
    const ft = []; let prev = performance.now(); let maxDist = 0, minZoom = z0; let vivo = true;
    const f = (now) => { ft.push([+(now - prev).toFixed(1), window.__inmersion?.fase ?? '-']); prev = now;
      const c = map.getCenter(); maxDist = Math.max(maxDist, Math.hypot((c.lng - c0.lng) * 93300, (c.lat - c0.lat) * 111100)); minZoom = Math.min(minZoom, map.getZoom());
      if (vivo) requestAnimationFrame(f); };
    requestAnimationFrame(f);
    const loaf = []; try { new PerformanceObserver((l) => { for (const e of l.getEntries()) if (e.duration > 50) loaf.push({ dur: Math.round(e.duration), bloqueo: Math.round(e.blockingDuration), render: Math.round((e.renderStart ? e.startTime + e.duration - e.renderStart : 0)), scripts: (e.scripts ?? []).map((x) => `${Math.round(x.duration)}ms ${x.invoker} ${x.sourceFunctionName}@${(x.sourceURL ?? '').split('/').pop()}:${x.sourceCharPosition}`).slice(0, 4) }); }).observe({ type: 'long-animation-frame', buffered: false }); } catch { /* */ }
    window.__loaf = loaf;
    const t0 = performance.now();
    const reg = window.__visor.sims.regs.find((x) => x.mod.id === 'neteo'); reg.mod.entrar(reg.ctx, null);
    while (window.__inmersion?.fase !== 'libre' && performance.now() - t0 < 60000) await new Promise((r) => setTimeout(r, 30));
    const tLibre = performance.now() - t0;
    await new Promise((r) => setTimeout(r, 1500)); vivo = false;
    const inm = window.__neteoInm; let sat = null; window.__inmersion?.escena?.scene?.traverse((o) => { if (o.userData?.fuente === 'Esri World Imagery') sat = o.userData; });
    const dts = ft.map((x) => x[0]).sort((a, b) => a - b);
    const por = {}; for (const [dt, fa] of ft) { const p = (por[fa] ??= { n: 0, max: 0, sobre33: 0 }); p.n++; p.max = Math.max(p.max, dt); if (dt > 33.4) p.sobre33++; }
    return { ms_hasta_libre: Math.round(tLibre), cuadros: ft.length, p50: dts[Math.floor(dts.length / 2)], p95: dts[Math.floor(dts.length * 0.95)], max: dts[dts.length - 1],
      sobre33: dts.filter((x) => x > 33.4).length, por_fase: por, mapa_se_movio_m: Math.round(maxDist), zoom_min: +minZoom.toFixed(2), calce: window.__inmersion?.calce, frDetalle: window.__inmersion?.fotorreal, entorno: window.__neteoInmEntorno, visible: window.__neteoInmVisible, vista: window.__neteoInmVista, gvi: inm?.estado?.gvi, gviDbg: inm?.estado?.gviDbg, sat, loaf: window.__loaf, curva: window.__inmersion?.curva,
      largos: ft.map((x, i) => [i, ...x]).filter((x) => x[1] > 33.4), ft };
  });
  if (cdp) {
    const { profile } = await cdp.send('Profiler.stop');
    const by = new Map(profile.nodes.map((n) => [n.id, n])); const par = new Map(); for (const n of profile.nodes) for (const c of n.children ?? []) par.set(c, n.id);
    const tot = new Map(); profile.samples.forEach((id, i) => tot.set(id, (tot.get(id) ?? 0) + (profile.timeDeltas[i] ?? 0) / 1000));
    const filas = profile.nodes.map((n) => [tot.get(n.id) ?? 0, n]).filter(([t, n]) => t > 12 && !/^\((idle|program|garbage)/.test(n.callFrame.functionName)).sort((a, b) => b[0] - a[0]).slice(0, 14);
    for (const [t, n] of filas) { const st = []; let c = n.id; for (let k = 0; k < 6 && c; k++) { const x = by.get(c); st.push(`${x.callFrame.functionName || '(anon)'}:${x.callFrame.url.split('/').pop().split('?')[0]}:${x.callFrame.lineNumber}`); c = par.get(c); } console.log(t.toFixed(0).padStart(5), st.join(' < ')); }
  }
  await page.screenshot({ path: `${process.env.CAPS ?? 'capturas/render'}/entrada-${caso}-libre.png` });
  const acept = await page.evaluate(() => {
    const i = window.__neteoInm; const cerca8 = i?.cercania?.(8) ?? null; const control30 = i?.cercania?.(30) ?? null; const cambio = i?.cambio?.() ?? null; const aviso = window.__neteoInmVisible?.aviso ?? '';
    let facetadas = 0; window.__inmersion?.escena?.scene?.traverse((o) => { if (o.visible && /neteo-veg-(globosa|pendula|parasol|columnar|palma|arbusto)/.test(o.name ?? '') && o.count > 0) facetadas += o.count; });
    return { control_muros_30m: control30 == null ? null : +control30.toFixed(3), cerca8: cerca8 == null ? null : +cerca8.toFixed(3), cambio: cambio == null ? null : +cambio.toFixed(3), aviso: !!aviso, facetadas, google: window.__neteoInmEntorno?.google ?? false,
      pasa_cercania: cerca8 != null && cerca8 <= 0.25, pasa_cambio: (cambio != null && cambio > 0.05) || !!aviso };
  });
  acept.pasa = acept.pasa_cercania && acept.pasa_cambio && acept.facetadas === 0;
  console.log(caso, 'ACEPTACIÓN', JSON.stringify(acept));
  await page.evaluate(() => window.__neteoInm?.ir?.('despues')); await page.waitForTimeout(5500);
  await page.screenshot({ path: `${process.env.CAPS ?? 'capturas/render'}/entrada-${caso}-despues.png` });
  res.casos[caso + '_despues_fps'] = await page.evaluate(() => new Promise((r) => { let n = 0, mx = 0, p = performance.now(); const t0 = p; const f = (t) => { n++; mx = Math.max(mx, t - p); p = t; if (t - t0 < 3000) requestAnimationFrame(f); else r({ fps: +(n / 3).toFixed(1), max: +mx.toFixed(1) }); }; requestAnimationFrame(f); }));
  // vista dron (DRON=1): subir (primera vez: velo + espera de malla nítida), captura, bajar y volver a subir midiendo la curva
  let dron = null;
  if (process.env.BARRA) {
    // 3 entradas al dron muestreando el texto del velo cada 200 ms: 0 retrocesos y el 100 % solo en la última muestra
    const entradas = [];
    for (let i = 0; i < 3; i++) {
      const r = await page.evaluate(async () => {
        const muestras = []; const leer = () => { for (const d of document.querySelectorAll('.inm-ui-capa div')) { const t = d.textContent ?? ''; if (/^preparando la vista dron/.test(t) && getComputedStyle(d).opacity !== '0') return t; } return null; };
        const iv = setInterval(() => { const t = leer(); if (t) muestras.push(t); }, 200);
        await window.__neteoInmDronApi.subir(); clearInterval(iv); const t = leer(); if (t && t !== muestras[muestras.length - 1]) muestras.push(t);
        await window.__neteoInmDronApi.bajar();
        return muestras;
      });
      const nums = r.map((t) => (/afinando/.test(t) ? 95.5 : Number((t.match(/(\d+) %/) ?? [])[1])));
      let retro = 0; for (let k = 1; k < nums.length; k++) if (nums[k] < nums[k - 1]) retro++;
      const cien = nums.map((n, k) => (n === 100 ? k : -1)).filter((k) => k >= 0);
      entradas.push({ muestras: r.length, retrocesos: retro, cien_en: cien, ultima: r[r.length - 1] ?? null, pasa: retro === 0 && cien.every((k) => k === nums.length - 1), primeras: r.slice(0, 4), ultimas: r.slice(-3) });
    }
    console.log(caso, 'BARRA', JSON.stringify(entradas));
    // salir de la inmersión y comprobar que la malla vuelve al mapa (padre = escena del mapa, visible, sin extruidos encima)
    const conMalla = await page.evaluate(() => window.__neteoInmDronApi?.conMalla?.());
    await page.keyboard.press('Escape'); await page.waitForTimeout(4000);
    const salida = await page.evaluate(() => {
      const fr = window.__fotorreal; const raiz = fr?.raiz; let enInm = false, p = raiz?.parent; while (p) { if (p === window.__inmersion?.escena?.scene) enInm = true; p = p.parent; }
      let raizVis = !!raiz?.visible; p = raiz?.parent; while (p && raizVis) { if (p.visible === false) raizVis = false; p = p.parent; }
      const m = window.__visor.map; let ext = null; try { ext = m.getLayoutProperty('edificios', 'visibility') ?? 'visible'; } catch { /* */ }
      return { hayMalla: !!raiz, padre: raiz?.parent ? (raiz.parent.type ?? 'Object3D') : null, enEscenaInmersion: enInm, visible: raizVis, extruidos: ext, fase: window.__inmersion?.fase };
    });
    salida.pasa = !salida.hayMalla || (!!salida.padre && !salida.enEscenaInmersion && salida.visible);
    console.log(caso, 'SALIDA', JSON.stringify({ conMallaEnDron: conMalla, ...salida }));
    res.salida ??= {}; res.salida[caso] = { conMallaEnDron: conMalla, ...salida };
    res.barra ??= {}; res.barra[caso] = entradas;
  }
  if (process.env.DRON) {
    const t0 = Date.now();
    await page.evaluate(() => window.__neteoInmDronApi?.subir());
    const ms_subir = Date.now() - t0;
    await page.waitForTimeout(1500);
    await page.screenshot({ path: `${process.env.CAPS ?? 'capturas/render'}/dron-${caso}.png` });
    const curva = await page.evaluate(async () => {
      const ft = []; let prev = performance.now(), vivo = true; const f = (t) => { ft.push(t - prev); prev = t; if (vivo) requestAnimationFrame(f); }; requestAnimationFrame(f);
      await window.__neteoInmDronApi.bajar(); const nb = ft.length; await window.__neteoInmDronApi.subir(); vivo = false;
      const s = [...ft].sort((a, b) => a - b); return { cuadros: ft.length, p95: +s[Math.floor(s.length * 0.95)].toFixed(1), max: +s[s.length - 1].toFixed(1), sobre33: ft.filter((x) => x > 33.4).length, nb };
    });
    await page.evaluate(() => window.__neteoInmDronApi.bajar()); await page.waitForTimeout(800);
    await page.screenshot({ path: `${process.env.CAPS ?? 'capturas/render'}/calle-${caso}.png` });
    dron = { ms_subir, curva_bajar_subir: curva, malla: await page.evaluate(() => window.__neteoInmDronApi.conMalla()), detalle: await page.evaluate(() => window.__neteoInmDron ?? null) };
    if (process.env.MEM) {
      const mem = () => page.evaluate(() => ({ heapMB: Math.round((performance.memory?.usedJSHeapSize ?? 0) / 2 ** 20), cacheMB: window.__fotorreal?.stats?.().cacheMB ?? null }));
      dron.memoria = [{ fase: 'tras-primera-subida', ...(await mem()) }];
      for (let i = 0; i < 3; i++) {
        await page.evaluate(() => window.__neteoInmDronApi.subir()); dron.memoria.push({ fase: `subir-${i + 1}`, ...(await mem()) });
        await page.evaluate(() => window.__neteoInmDronApi.bajar()); dron.memoria.push({ fase: `bajar-${i + 1}`, ...(await mem()) });
      }
    }
    console.log(caso, 'DRON', JSON.stringify(dron).slice(0, 900));
  }
  res.casos[caso] = { ...r, aceptacion: acept, dron, errores: [...new Set(errores)] };
  const { ft, ...corto } = r; console.log(caso, JSON.stringify(corto));
  await page.close();
}
if (OUT) fs.writeFileSync(OUT, JSON.stringify(res, null, 1));
await browser.close();
