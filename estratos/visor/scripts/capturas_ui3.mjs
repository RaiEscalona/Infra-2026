// Auditoría visual UI3: recorre las pantallas del visor y captura a varios anchos, con un detector de defectos en la página
// (textos truncados, zonas fijas encimadas, valores crudos snake_case/ids, scroll interno innecesario).
// Uso: node scripts/capturas_ui3.mjs [base_url] [etiqueta] [anchos] [fases]
//   fases: inicio,punto,explorar,estudios,capas,zona,edificio,plan   → capturas/ui3/<etiqueta>-<ancho>-<n>.png + <etiqueta>-defectos.json
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import path from 'node:path';
const BASE = process.argv[2] ?? 'http://127.0.0.1:5380';
const TAG = process.argv[3] ?? 'antes';
const TAM = (process.argv[4] ?? '1440x900,1280x720').split(',').map((t) => t.split('x').map(Number));
const FASES = (process.argv[5] ?? 'inicio,punto,explorar,estudios,capas,zona,edificio,plan').split(',');
const FOTO = process.env.FOTO ?? '';   // '' = como producción (fotorrealista); 'off' para ir rápido
const OUT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../capturas/ui3'); fs.mkdirSync(OUT, { recursive: true });
const STGO = [-70.6548, -33.4377], TORRE = [-70.6450, -33.4386], TORRE_ANCLA = [-70.64479, -33.43866];
const browser = await chromium.launch({ executablePath: process.env.CHROME ?? '/usr/bin/chromium', headless: true,
  args: ['--ignore-gpu-blocklist', '--enable-gpu', `--use-angle=${process.env.GL ?? 'vulkan'}`] });
const defectos = {};

// detector en la página
function detectar() {
  const vis = (e) => { if (!e || !e.isConnected) return false; const s = getComputedStyle(e); if (s.display === 'none' || s.visibility === 'hidden' || +s.opacity === 0) return false;
    const r = e.getBoundingClientRect(); return r.width > 2 && r.height > 2 && r.bottom > 0 && r.right > 0 && r.top < innerHeight && r.left < innerWidth; };
  const nombre = (e) => (e.id ? '#' + e.id : e.tagName.toLowerCase() + (e.className && typeof e.className === 'string' ? '.' + e.className.trim().split(/\s+/).slice(0, 2).join('.') : '')) + ` «${(e.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 40)}»`;
  const out = [];
  // 1. truncados: texto con ellipsis o recortado horizontalmente
  for (const e of document.querySelectorAll('body *')) {
    if (!vis(e) || e.closest('.maplibregl-map canvas') || e.tagName === 'svg' || e.closest('svg')) continue;
    const s = getComputedStyle(e);
    const tieneTexto = [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
    if (tieneTexto && e.scrollWidth > e.clientWidth + 1 && (s.overflowX === 'hidden' || s.textOverflow === 'ellipsis' || s.overflow === 'hidden')) out.push(['truncado', nombre(e)]);
    if (tieneTexto && s.webkitLineClamp && s.webkitLineClamp !== 'none' && e.scrollHeight > e.clientHeight + 2) out.push(['truncado-lineas', nombre(e)]);
    // desborde horizontal fuera del panel
    const p = e.closest('.panel, [data-ui=panel], [data-ui=menu], dialog');
    if (p && tieneTexto) { const r = e.getBoundingClientRect(), rp = p.getBoundingClientRect(); if (r.right > rp.right + 1 || r.left < rp.left - 1) out.push(['fuera-del-panel', nombre(e)]); }
    // valores crudos
    if (tieneTexto) { const t = [...e.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join(' ');
      if (/\b[a-z]+_[a-z0-9_]+\b/.test(t) || /\bbld:[0-9a-f]/.test(t)) out.push(['valor-crudo', nombre(e) + ' → ' + (t.match(/\b[a-z]+_[a-z0-9_]+\b|bld:[0-9a-f]+/) || [''])[0]]); }
  }
  // 2. scroll interno en paneles
  for (const p of document.querySelectorAll('.panel, [data-ui=panel], [data-ui=menu]')) if (vis(p) && p.scrollHeight > p.clientHeight + 4) out.push(['scroll', nombre(p).slice(0, 30) + ` ${p.scrollHeight}/${p.clientHeight}`]);
  // 3. zonas flotantes encimadas (piezas de primer nivel sobre el mapa)
  const flot = [...document.querySelectorAll('#ds-nav, #ds-espacios, #ds-herr, #ds-herr > *, #ds-acc, #ds-fondo > button, #layers-panel, #info-panel, #ds-cat-b, #status, #hint, #globalbar, #nt-reabrir, #leyenda-sim, #ds-asa-z, .maplibregl-ctrl-bottom-right, [data-ui=toast], [data-ui=aviso], body > div[id], body > aside, body > section')]
    .filter(vis).filter((e, i, a) => a.indexOf(e) === i && !['map', 'r2-velo', 'neteo-split', 'ds-fondo'].includes(e.id));
  for (let i = 0; i < flot.length; i++) for (let j = i + 1; j < flot.length; j++) {
    const a = flot[i], b = flot[j]; if (a.contains(b) || b.contains(a)) continue;
    const r = a.getBoundingClientRect(), q = b.getBoundingClientRect();
    const ix = Math.min(r.right, q.right) - Math.max(r.left, q.left), iy = Math.min(r.bottom, q.bottom) - Math.max(r.top, q.top);
    if (ix > 2 && iy > 2) out.push(['solape', `${nombre(a).slice(0, 34)} × ${nombre(b).slice(0, 34)}`]);
  }
  // 4. superficies oscuras dentro de paneles claros
  for (const e of document.querySelectorAll('.panel *, [data-ui=panel] *')) {
    if (!vis(e)) continue; const bg = getComputedStyle(e).backgroundColor; const m = bg.match(/rgba?\((\d+), (\d+), (\d+)(?:, ([\d.]+))?/);
    if (m && (m[4] === undefined || +m[4] > 0.5) && (+m[1] + +m[2] + +m[3]) / 3 < 70) { const r = e.getBoundingClientRect(); if (r.width > 60 && r.height > 30) out.push(['oscuro-en-claro', nombre(e)]); }
  }
  return [...new Map(out.map((x) => [x.join('|'), x])).values()];
}

for (const [W, H] of TAM) {
  const ctx = await browser.newContext({ viewport: { width: W, height: H } });
  const page = await ctx.newPage();
  const errores = []; page.on('pageerror', (e) => errores.push(String(e.message).slice(0, 160)));
  const idle = (ms = 15000) => page.evaluate((ms) => new Promise((r) => { const m = window.__visor.map; const t = setTimeout(r, ms); m.once('idle', () => { clearTimeout(t); r(); }); }), ms).catch(() => {});
  const shot = async (n, panel = false) => {
    await page.waitForTimeout(700);
    const f = `${TAG}-${W}-${n}`;
    await page.screenshot({ path: `${OUT}/${f}.png` });
    defectos[f] = await page.evaluate(detectar).catch((e) => [['error', String(e)]]);
    if (panel) {
      const p = await page.$('#info-panel');
      if (p && await p.evaluate((e) => getComputedStyle(e).display !== 'none' && e.scrollHeight > e.clientHeight + 4)) {
        const alto = await p.evaluate((e) => { const h = e.scrollHeight; e.dataset.hOrig = e.style.cssText; e.style.maxHeight = 'none'; e.style.height = h + 'px'; e.style.bottom = 'auto'; return h; });
        await page.setViewportSize({ width: W, height: Math.max(H, alto + 140) }); await page.waitForTimeout(300);
        await p.screenshot({ path: `${OUT}/${f}-panel.png` });
        await p.evaluate((e) => { e.style.cssText = e.dataset.hOrig ?? ''; });
        await page.setViewportSize({ width: W, height: H }); await page.waitForTimeout(200);
      }
    }
    console.log('captura', f, defectos[f].length, 'defectos');
  };
  const abrir = async () => {
    await page.goto(`${BASE}/?${FOTO ? `fotorreal=${FOTO}&` : ''}t=${Date.now()}`, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => window.__visor?.ready && window.__visor?.sims?.regs?.length > 0 && window.__visor?.shell, null, { timeout: 120000 });
    await page.waitForFunction(() => !document.getElementById('r2-velo'), null, { timeout: 90000 }).catch(() => {}); await idle(); await page.waitForTimeout(1500);
  };
  const clicMapa = async (c) => { const p = await page.evaluate((c) => { const q = window.__visor.map.project(c); return [Math.round(q.x), Math.round(q.y)]; }, c); await page.mouse.click(p[0], p[1]); };
  const pestaña = (p) => page.click(`#ds-espacios [data-espacio="${p}"]`);
  const pasoNl = (p) => page.click(`.nl-steps button[data-p="${p}"]`);
  try {
    await abrir();
    if (FASES.includes('inicio')) await shot('00-inicio');
    if (FASES.includes('punto')) {
      await page.evaluate((c) => window.__visor.map.jumpTo({ center: c, zoom: 16, pitch: 50, bearing: -20 }), STGO); await idle();
      await page.evaluate(() => window.__visor.shell.herramienta('sondear', true)); await page.waitForTimeout(300);
      await clicMapa(STGO); await page.waitForTimeout(6000); await idle();
      await shot('01-punto', true);
      // tooltip del sondaje: pasar el mouse por una fila
      const f = await page.$('#sondaje li, #sondaje .lec');
      if (f) { await f.hover().catch(() => {}); await shot('01b-punto-hover'); }
    }
    if (FASES.includes('explorar')) {
      await page.click('#nt-explorar'); await page.waitForTimeout(1500); await shot('02-explorar');
    }
    if (FASES.includes('estudios')) {
      if (!(await page.evaluate(() => document.body.classList.contains('modo-explorar')))) { await page.click('#nt-explorar'); await page.waitForTimeout(1000); }
      const ids = await page.evaluate(() => window.__visor.sims.regs.map((r) => r.mod.id));
      let k = 0;
      for (const id of ids) {
        k++;
        await page.evaluate((id) => { const s = window.__visor.sims; if (s.protagonista?.() !== id) s.activar(id); }, id);
        await page.waitForTimeout(3500); await idle(8000);
        await shot(`03-estudio-${String(k).padStart(2, '0')}-${id}`, true);
      }
      await page.evaluate(() => { const s = window.__visor.sims; const p = s.protagonista?.(); if (p) s.activar(p); });
      await page.click('#nt-volver-neteo').catch(() => {}); await page.waitForTimeout(800);
    }
    if (FASES.includes('capas')) {
      await page.click('#ds-capas-b'); await page.waitForTimeout(600); await shot('04-capas');
      await page.keyboard.press('Escape'); await page.waitForTimeout(300);
      await page.click('#search'); await page.keyboard.type('Provid', { delay: 60 }); await page.waitForTimeout(2500); await shot('05-busqueda');
      await page.fill('#search', ''); await page.keyboard.press('Escape');
      await page.keyboard.press('Control+k'); await page.waitForTimeout(600); await shot('06-paleta'); await page.keyboard.press('Escape'); await page.waitForTimeout(300);
      const q = await page.$('#ds-que'); if (q) { await q.click(); await page.waitForTimeout(500); await shot('07-que-estoy-viendo'); await page.keyboard.press('Escape'); }
      const ay = await page.$('#ds-ayuda-b'); if (ay) { await ay.click(); await page.waitForTimeout(500); await shot('07b-ayuda'); await page.keyboard.press('Escape'); }
    }
    if (FASES.includes('zona')) {
      await abrir();
      await page.evaluate((c) => window.__visor.map.jumpTo({ center: c, zoom: 15.6, pitch: 45, bearing: -20 }), STGO); await idle();
      const [c0, c1] = await page.evaluate((c) => { const m = window.__visor.map; const a = m.project(c), b = m.project([c[0] + 250 / 93300, c[1]]); return [[a.x, a.y], [b.x, b.y]].map((p) => p.map(Math.round)); }, STGO);
      await page.click('#nt-herr [data-tool="radio"]'); await shot('10-herramienta-radio');
      await page.mouse.click(c0[0], c0[1]); await page.waitForTimeout(300); await page.mouse.move(c1[0], c1[1], { steps: 4 }); await page.mouse.click(c1[0], c1[1]);
      await page.waitForTimeout(8000); await idle();
      await shot('11-zona-seleccion', true);
      await page.click('#nt-menu [data-m="reestructurar"]'); await page.waitForTimeout(1500); await shot('12-encargo-cargando');
      await page.waitForFunction(() => window.__neteo?.S?.vista === 'encargo' && window.__neteo.viva, null, { timeout: 60000 }).catch(() => {}); await page.waitForTimeout(2500);
      await shot('13-encargo', true);
      await pasoNl('netear'); await page.waitForTimeout(2500); await shot('14-netear-corriendo');
      await page.waitForFunction(() => window.__neteo.S.fins.length > 0 || window.__neteo.S.corrida?.fin, null, { timeout: 90000 }).catch(() => {});
      await page.waitForTimeout(4000); await idle();
      await shot('15-netear', true);
      if (await page.evaluate(() => window.__neteo.S.fins.length > 0)) {
        await pestaña('comparar'); await page.waitForTimeout(3000); await idle(); await shot('16-comparar', true);
        await page.click('#nc-mirar').catch(() => {}); await page.waitForTimeout(9000); await shot('17-mirar-desde-aqui');
        await page.keyboard.press('Escape'); await page.waitForTimeout(2000);
        await page.evaluate(() => { if (document.body.classList.contains('inmersion')) window.__visor.sims.salirInmersion?.(); }); await page.waitForTimeout(1500);
        await pestaña('validar'); await page.waitForTimeout(3000); await shot('18-validar', true);
      }
    }
    if (FASES.includes('edificio')) {
      await abrir();
      await page.evaluate((c) => window.__visor.map.jumpTo({ center: c, zoom: 17, pitch: 50, bearing: -20 }), TORRE); await idle(); await page.waitForTimeout(1000);
      await page.click('#nt-herr [data-tool="edificio"]'); await clicMapa(TORRE_ANCLA); await page.waitForTimeout(6000); await idle();
      await shot('20-edificio', true);
      const bim = await page.$('#nt-menu [data-bim="ver"]');
      if (bim) { await bim.click(); await page.waitForTimeout(12000); await shot('21-bim'); await page.keyboard.press('Escape'); await page.waitForTimeout(1500);
        await page.evaluate(() => document.querySelector('#zeb-cerrar, [data-zeb=cerrar], .zeb-x')?.click()); await page.waitForTimeout(800); }
      await page.click('#nt-menu [data-m="optimizar"]').catch(() => {}); await page.waitForTimeout(5000); await shot('22-optimizar-encargo', true);
      await page.waitForFunction(() => window.__neteo?.S?.vista === 'encargo', null, { timeout: 60000 }).catch(() => {});
      await pasoNl('netear').catch(() => {}); await page.waitForFunction(() => window.__neteo.S.fins.length > 0 || window.__neteo.S.corrida?.fin, null, { timeout: 90000 }).catch(() => {});
      await page.waitForTimeout(4000); await shot('23-optimizar-netear', true);
      if (await page.evaluate(() => window.__neteo.S.fins.length > 0)) { await pestaña('comparar'); await page.waitForTimeout(3000); await shot('24-optimizar-comparar', true); }
    }
    if (FASES.includes('plan')) {
      await abrir();
      await page.evaluate((c) => window.__visor.map.jumpTo({ center: c, zoom: 15.6, pitch: 45, bearing: -20 }), STGO); await idle();
      const [c0, c1] = await page.evaluate((c) => { const m = window.__visor.map; const a = m.project(c), b = m.project([c[0] + 300 / 93300, c[1]]); return [[a.x, a.y], [b.x, b.y]].map((p) => p.map(Math.round)); }, STGO);
      await page.click('#nt-herr [data-tool="radio"]'); await page.mouse.click(c0[0], c0[1]); await page.waitForTimeout(300); await page.mouse.click(c1[0], c1[1]);
      await page.waitForTimeout(7000); await idle();
      await page.click('#nt-menu [data-plan]'); await page.waitForTimeout(15000); await idle(); await shot('30-plan', true);
    }
  } catch (e) { console.log('fallo', W, e.message.slice(0, 300)); await shot('99-error').catch(() => {}); }
  if (errores.length) console.log('errores de página', W, errores.slice(0, 5));
  await ctx.close();
}
await browser.close();
fs.writeFileSync(`${OUT}/${TAG}-defectos.json`, JSON.stringify(defectos, null, 1));
console.log('listo');
