// Pruebas de fidelidad y diversidad de la escena 3D de una selección (doc 19). Mismo estilo que visor/scripts/recorrido_neteo.mjs.
// Uso (desde estratos/visor, con `npm run dev` corriendo):
//   node <ruta>/pruebas_escena_3d.mjs [base_url] [lugares]      p. ej. node pruebas_escena_3d.mjs http://127.0.0.1:5180 stgo,provi,cnavia
//   SIN=buildings  → simula el 404 de data/base/web/buildings.pmtiles (prueba de fuente ausente, T8). Otros: roads, sector2050, sat.
// Salida: una línea OK/FALLA por prueba y lugar, capturas y resumen JSON en ./capturas_fidelidad/.
// Commit de main contra el que se escribió: fd0c64c (ganchos: __visor.map, __visor.shell, __neteo.S.{base,escenaRes,fins}, __neteo3d.stats()).
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import path from 'node:path';

const BASE = process.argv[2] ?? 'http://127.0.0.1:5180';
const LUGARES = {
  stgo: { c: [-70.6460, -33.4422], r: 230, nota: 'Santiago centro: patrimonio, torres y casas' },
  provi: { c: [-70.6105, -33.4255], r: 230, nota: 'Providencia: torres, copa densa' },
  cnavia: { c: [-70.7445, -33.4230], r: 230, nota: 'Cerro Navia: casas bajas, techos livianos' },
  pintana: { c: [-70.6345, -33.5845], r: 230, nota: 'La Pintana: datos faltantes' },
  barnechea: { c: [-70.5180, -33.3560], r: 230, nota: 'Lo Barnechea: ladera' },
};
const SOLO = (process.argv[3] ?? 'stgo,provi,cnavia').split(',');
const SIN = (process.env.SIN ?? '').split(',').filter(Boolean);
const RUTAS_SIN = { buildings: '**/data/base/web/buildings.pmtiles*', roads: '**/data/base/web/roads.pmtiles*', sector2050: '**/data/sim/sector2050/web/celdas/**', sat: '**/World_Imagery/**' };
const OUT = path.resolve(process.cwd(), 'capturas_fidelidad'); fs.mkdirSync(OUT, { recursive: true });

// Umbrales (doc 19 §4). Ajustables; están escritos para fallar con la escena vacía de la prueba del 6-dic.
const U = { cobertura_min: 0.6, atipicos_max: 0.05, arboles_en_edificio_max: 0, duplicados_max: 0, bordes_min: 0.035, diversidad_min: 0.3, shannon_min: 1.0 };

const browser = await chromium.launch({ executablePath: process.env.CHROME ?? '/usr/bin/chromium', headless: process.env.VER !== '1',
  args: ['--ignore-gpu-blocklist', '--enable-gpu', `--use-angle=${process.env.GL ?? 'vulkan'}`] });
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
for (const s of SIN) await ctx.route(RUTAS_SIN[s], (r) => r.fulfill({ status: 404, body: '' }));
const page = await ctx.newPage();
const resumen = { base: BASE, sin: SIN, lugares: {} };
let fallos = 0;
const check = (lugar, nombre, ok, detalle) => {
  console.log(ok ? 'OK   ' : 'FALLA', `[${lugar}]`, nombre, detalle ?? '');
  if (!ok) fallos++; (resumen.lugares[lugar].pruebas ??= []).push({ nombre, ok, detalle });
};
const idle = (ms = 20000) => page.evaluate((ms) => new Promise((r) => { const m = window.__visor.map; const t = setTimeout(r, ms); m.once('idle', () => { clearTimeout(t); r(); }); }), ms);
const paso = (p) => page.click(`.nl-steps button[data-p="${p}"]`);

for (const lugar of SOLO) {
  const L = LUGARES[lugar]; resumen.lugares[lugar] = { nota: L.nota };
  await page.goto(`${BASE}/?t=${Date.now()}`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__visor?.ready && window.__visor?.shell, null, { timeout: 120000 });
  await page.evaluate((c) => window.__visor.map.jumpTo({ center: c, zoom: 15.6, pitch: 50, bearing: -20 }), L.c); await idle();
  // selección: radio de L.r m (igual que el recorrido de Jean)
  const [p0, p1] = await page.evaluate(([c, r]) => { const m = window.__visor.map; const a = m.project(c), b = m.project([c[0] + r / 93300, c[1]]); return [[a.x, a.y], [b.x, b.y]]; }, [L.c, L.r]);
  await page.click('#nt-herr [data-tool="radio"]'); await page.mouse.click(p0[0], p0[1]); await page.waitForTimeout(300);
  await page.mouse.move(p1[0], p1[1], { steps: 4 }); await page.mouse.click(p1[0], p1[1]); await page.waitForTimeout(1500);
  await idle(); await page.waitForTimeout(2000);
  // denominador de T1, medido ANTES de construir la escena (después el shell oculta la capa base y sus teselas dejan de consultarse)
  const mapaN = await page.evaluate(() => {
    const m = window.__visor.map; const zona = window.__visor.shell.estado().sel?.zona?.geometry;
    const anillo = zona?.type === 'Polygon' ? zona.coordinates[0] : zona?.coordinates?.[0]?.[0]; if (!anillo) return 0;
    const dentro = (p, a) => { let d = false; for (let i = 0, j = a.length - 1; i < a.length; j = i++) { const [xi, yi] = a[i], [xj, yj] = a[j]; if ((yi > p[1]) !== (yj > p[1]) && p[0] < ((xj - xi) * (p[1] - yi)) / (yj - yi) + xi) d = !d; } return d; };
    // la fuente con más edificios en la selección: Overture si está; si no, OSM (OpenFreeMap) o los prismas de Santiago del visor
    let mejor = 0;
    for (const [src, capa] of [['bld-overture', 'buildings'], ['omt', 'building'], ['santiago-prismas', undefined]]) {
      const vistos = new Set();
      let fs = []; try { fs = m.querySourceFeatures(src, capa ? { sourceLayer: capa } : undefined); } catch { continue; }
      // OpenMapTiles agrupa varios edificios en un MultiPolygon: se cuenta cada polígono
      for (const f of fs) { const g = f.geometry; const rs = g.type === 'Polygon' ? [g.coordinates[0]] : g.type === 'MultiPolygon' ? g.coordinates.map((q) => q[0]) : [];
        for (const r of rs) { let x = 0, y = 0; for (const q of r) { x += q[0]; y += q[1]; } const c = [x / r.length, y / r.length];
          if (dentro(c, anillo)) vistos.add(`${c[0].toFixed(5)},${c[1].toFixed(5)}`); } }
      mejor = Math.max(mejor, vistos.size);
    }
    return mejor;
  });
  await page.click('#nt-menu [data-m="reestructurar"]');
  await page.waitForFunction(() => window.__neteo?.S?.vista === 'encargo' && window.__neteo?.S?.base, null, { timeout: 60000 }).catch(() => {});
  await idle();

  // ---------- T1 prueba del hueco: edificios de la escena vs edificios que el mapa ya ve dentro de la selección ----------
  const t1 = await page.evaluate(() => ({ escena: (window.__neteo.S.base?.edificios ?? []).filter((e) => e.en_parcela !== false).length }));
  t1.mapa = mapaN;
  const cob = t1.mapa ? t1.escena / t1.mapa : (t1.escena ? 1 : 0);
  check(lugar, 'T1 sin huecos: edificios de la escena / edificios visibles en el mapa', cob >= U.cobertura_min, `${t1.escena}/${t1.mapa} = ${cob.toFixed(2)}`);

  // ---------- T2-T4 sobre los datos de la escena base ----------
  const t24 = await page.evaluate(() => {
    const esc = window.__neteo.S.base ?? {}; const eds = (esc.edificios ?? []).filter((e) => e.en_parcela !== false);
    const cen = (e) => { const r = e.huella?.[0] ?? []; let x = 0, y = 0; for (const q of r) { x += q[0]; y += q[1]; } return [x / (r.length || 1), y / (r.length || 1)]; };
    const C = eds.map(cen);
    let atip = 0, estim = 0;
    eds.forEach((e, i) => {
      if (e.altura_estimada || /supuesto|ghsl|estim/i.test(e.altura_fuente ?? '')) estim++;
      const vec = eds.map((o, j) => (j !== i && Math.hypot(C[j][0] - C[i][0], C[j][1] - C[i][1]) < 50 ? o.altura_m : null)).filter((h) => h != null).sort((a, b) => a - b);
      if (vec.length >= 4) { const med = vec[vec.length >> 1]; if (Math.abs(e.altura_m - med) > Math.max(6, 0.3 * med) && e.altura_m > 2 * med) atip++; }
    });
    const dentro = (p, a) => { let d = false; for (let i = 0, j = a.length - 1; i < a.length; j = i++) { const [xi, yi] = a[i], [xj, yj] = a[j]; if ((yi > p[1]) !== (yj > p[1]) && p[0] < ((xj - xi) * (p[1] - yi)) / (yj - yi) + xi) d = !d; } return d; };
    const veg = esc.vegetacion ?? [];
    const arbEnEd = veg.filter((v) => eds.some((e) => e.huella?.[0] && dentro(v.pos, e.huella[0]))).length;
    let dup = 0; for (let i = 0; i < eds.length; i++) for (let j = i + 1; j < eds.length; j++)
      if (Math.hypot(C[i][0] - C[j][0], C[i][1] - C[j][1]) < 1 && Math.min(eds[i].area_m2, eds[j].area_m2) / Math.max(eds[i].area_m2, eds[j].area_m2) > 0.8) dup++;
    return { n: eds.length, atip, estim, arbEnEd, nveg: veg.length, dup };
  });
  check(lugar, 'T2 alturas plausibles (atípicos frente a vecinos a 50 m)', t24.n === 0 ? false : t24.atip / t24.n <= U.atipicos_max, `${t24.atip}/${t24.n} atípicos · ${t24.estim} con altura estimada`);
  check(lugar, 'T3 ningún árbol dentro de un edificio', t24.arbEnEd <= U.arboles_en_edificio_max, `${t24.arbEnEd}/${t24.nveg}`);
  check(lugar, 'T4 sin edificios duplicados', t24.dup <= U.duplicados_max, `${t24.dup} pares`);

  // ---------- T5 el plan se ve: si la propuesta trae intervenciones, la capa 3D tiene instancias ----------
  await paso('netear').catch(() => {}); await page.waitForTimeout(12000); await idle();
  const t5 = await page.evaluate(() => {
    const r = window.__neteo.S.escenaRes; const nInt = (r?.edificios ?? []).reduce((s, e) => s + (e.intervenciones?.length ?? 0), 0) + (r?.vegetacion ?? []).filter((v) => !v.existente).length;
    const st = window.__neteo3d?.stats?.(); return { nInt, instancias: st?.instancias ?? 0, fins: window.__neteo.S.fins?.length ?? 0 };
  });
  check(lugar, 'T5 hay propuesta y se dibuja (intervenciones → instancias 3D)', t5.nInt > 0 && t5.instancias > 0, `finalistas ${t5.fins} · intervenciones ${t5.nInt} · instancias ${t5.instancias}`);

  // ---------- T6 firma de la propuesta (para la prueba de diversidad entre lugares) ----------
  resumen.lugares[lugar].firma = await page.evaluate(() => {
    const r = window.__neteo.S.escenaRes ?? {}; const f = {};
    const suma = (k) => (f[k] = (f[k] ?? 0) + 1);
    for (const v of r.vegetacion ?? []) if (!v.existente) suma(`esp:${v.especie ?? v.tipo}`);
    for (const e of r.edificios ?? []) { for (const i of e.intervenciones ?? []) suma(`int:${i.tipo}`); if (e.techo?.tipo && e.techo.tipo !== 'plano') suma(`techo:${e.techo.tipo}`); for (const fa of e.fachadas ?? []) if (fa.tipo) suma(`fach:${fa.tipo}`); }
    for (const s of r.superficies ?? []) if (!s.existente) suma(`suelo:${s.tipo}`);
    return f;
  });
  const esp = Object.entries(resumen.lugares[lugar].firma).filter(([k]) => k.startsWith('esp:')).map(([, v]) => v);
  const tot = esp.reduce((a, b) => a + b, 0); const H = tot ? -esp.reduce((s, v) => s + (v / tot) * Math.log(v / tot), 0) : 0;
  check(lugar, 'T6a variedad de especies dentro de la propuesta (Shannon, si hay ≥ 20 plantas)', tot < 20 || H >= U.shannon_min, `${esp.length} especies, ${tot} plantas, H = ${H.toFixed(2)}`);

  // ---------- T7 la vista de calle no es una llanura: densidad de bordes (calibrada: vacías 0,8-2,4 %, ejemplo de Cerro Navia con 100 edificios 4,5 %) ----------
  await page.evaluate(() => window.__neteo3d?.saltar?.()); await page.waitForTimeout(1000);
  await page.screenshot({ path: `${OUT}/${lugar}-mapa${SIN.length ? '-sin-' + SIN.join('+') : ''}.png` });
  await page.getByText('Mirar desde aquí', { exact: false }).first().click().catch(() => {});
  await page.waitForFunction(() => document.body.classList.contains('inmersion'), null, { timeout: 40000 }).catch(() => {});
  await page.waitForTimeout(9000);
  // se oculta toda la interfaz (tarjetas, botones, textos) y quedan solo los canvas: se mide la escena, no el panel
  await page.addStyleTag({ content: 'body.medir-escena * { visibility: hidden !important } body.medir-escena canvas { visibility: visible !important }' });
  await page.evaluate(() => document.body.classList.add('medir-escena')); await page.waitForTimeout(300);
  const png = await page.screenshot({ path: `${OUT}/${lugar}-calle${SIN.length ? '-sin-' + SIN.join('+') : ''}.png` });
  await page.evaluate(() => document.body.classList.remove('medir-escena'));
  const plano = await page.evaluate(async (b64) => {
    const img = new Image(); img.src = 'data:image/png;base64,' + b64; await img.decode();
    const cv = document.createElement('canvas'); cv.width = img.width; cv.height = img.height; const g = cv.getContext('2d'); g.drawImage(img, 0, 0);
    // franja entre el horizonte y el borde inferior: fracción de píxeles con borde (cambio de luminancia > 12 con el vecino a 2 px).
    // Una llanura, aunque la cruce una calzada, tiene casi solo las 2-3 líneas de borde; una calle con edificios, árboles y mobiliario tiene muchas.
    const x0 = Math.round(img.width * 0.1), y0 = Math.round(img.height * 0.6), w = Math.round(img.width * 0.8), h = Math.round(img.height * 0.35);
    const d = g.getImageData(x0, y0, w, h).data; const L = (i) => 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
    let bordes = 0, n = 0;
    for (let y = 0; y < h - 2; y += 2) for (let x = 0; x < w - 2; x += 2) { const i = (y * w + x) * 4; const l = L(i);
      if (Math.abs(l - L(i + 8)) > 12 || Math.abs(l - L(i + 8 * w)) > 12) bordes++; n++; }
    return bordes / n;
  }, png.toString('base64'));
  check(lugar, 'T7 la vista de calle no es una llanura (densidad de bordes del primer plano ≥ 3,5 %)', plano >= U.bordes_min, `bordes ${(plano * 100).toFixed(1)} %`);
  await page.keyboard.press('Escape').catch(() => {});
}

// ---------- T6b diversidad entre lugares: distancia de Jaccard ponderada entre firmas ----------
const ids = Object.keys(resumen.lugares).filter((l) => Object.keys(resumen.lugares[l].firma ?? {}).length);
const jac = (a, b) => { const k = new Set([...Object.keys(a), ...Object.keys(b)]); let mn = 0, mx = 0; for (const x of k) { mn += Math.min(a[x] ?? 0, b[x] ?? 0); mx += Math.max(a[x] ?? 0, b[x] ?? 0); } return mx ? 1 - mn / mx : 0; };
const ds = []; for (let i = 0; i < ids.length; i++) for (let j = i + 1; j < ids.length; j++) ds.push({ par: `${ids[i]}-${ids[j]}`, d: +jac(resumen.lugares[ids[i]].firma, resumen.lugares[ids[j]].firma).toFixed(2) });
resumen.diversidad = ds;
const media = ds.length ? ds.reduce((s, x) => s + x.d, 0) / ds.length : 0;
console.log(ds.length ? (media >= U.diversidad_min ? 'OK   ' : 'FALLA') : 'N/A  ', 'T6b lugares distintos producen propuestas distintas (Jaccard medio)', media.toFixed(2), JSON.stringify(ds));
if (ds.length && media < U.diversidad_min) fallos++;
fs.writeFileSync(`${OUT}/resumen${SIN.length ? '-sin-' + SIN.join('+') : ''}.json`, JSON.stringify(resumen, null, 1));
console.log(`\n${fallos} falla(s). Capturas y resumen en ${OUT}`);
await browser.close();
process.exit(fallos ? 1 : 0);
