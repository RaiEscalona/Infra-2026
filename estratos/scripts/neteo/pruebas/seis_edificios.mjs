// MV · Edificio → Optimizar en 6 edificios de tipologías distintas; vuelca escena, restricciones y lo que propone cada alternativa.
// Uso: node scripts/neteo/pruebas/seis_edificios.mjs <base_url> <etiqueta> [solo=torre,casa…]
//   → ~/.cache/claude-tmp/mv/<etiqueta>/<id>.json (escena viva + R + alternativas) y visor/capturas/mv/<etiqueta>-<id>.png (ficha)
const { chromium } = await import('/home/jeanfb/proyectos/infra-futuro/visor/node_modules/playwright-core/index.mjs');
import fs from 'node:fs';
const BASE = process.argv[2] ?? 'http://127.0.0.1:5386';
const TAG = process.argv[3] ?? 'local';
const SOLO = (process.argv[4] ?? '').split(',').filter(Boolean);
const OUT = `${process.env.HOME}/.cache/claude-tmp/mv/${TAG}`; fs.mkdirSync(OUT, { recursive: true });
const CAP = '/home/jeanfb/proyectos/infra-futuro/visor/capturas/mv'; fs.mkdirSync(CAP, { recursive: true });
// centro de búsqueda y criterio de altura (m) y huella (m²); se elige el edificio que cumple y está más cerca del centro
const EDIFICIOS = [
  { id: 'torre', n: 'Torre de oficinas de vidrio (Santiago centro, Huérfanos)', c: [-70.64479, -33.43866], h: [45, 200], a: [100, 8000] },
  { id: 'bloque', n: 'Bloque residencial 4–5 pisos (Pudahuel / Cerro Navia)', c: [-70.7505, -33.4330], h: [8.5, 17], a: [100, 2000] },
  { id: 'casa', n: 'Casa de 1–2 pisos (Cerro Navia)', c: [-70.737996, -33.420449], h: [2.5, 7.5], a: [50, 200] },
  { id: 'patrimonial', n: 'Edificio patrimonial (Santiago centro, zona típica)', c: [-70.64460, -33.43842], h: [10, 30], a: [120, 1500] },
  { id: 'galpon', n: 'Galpón industrial (Quilicura)', c: [-70.7330, -33.3600], h: [5, 14], a: [1500, 40000] },
  { id: 'altura', n: 'Vivienda en altura (Providencia / Ñuñoa)', c: [-70.6060, -33.4330], h: [28, 70], a: [250, 3000] },
].filter((e) => !SOLO.length || SOLO.includes(e.id));

const browser = await chromium.launch({ executablePath: process.env.CHROME ?? '/usr/bin/chromium', headless: true,
  args: ['--ignore-gpu-blocklist', '--enable-gpu', `--use-angle=${process.env.GL ?? 'vulkan'}`] });
const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
const errores = []; page.on('pageerror', (e) => errores.push(String(e.message).slice(0, 160)));
const idle = (ms = 15000) => page.evaluate((ms) => new Promise((r) => { const m = window.__visor.map; const t = setTimeout(r, ms); m.once('idle', () => { clearTimeout(t); r(); }); }), ms);
await page.goto(`${BASE}/?fotorreal=off&t=${Date.now()}`, { waitUntil: 'domcontentloaded' });
await page.waitForFunction(() => window.__visor?.ready && window.__visor?.sims?.regs?.length > 0 && window.__visor?.shell, null, { timeout: 120000 }); await idle();
const resumen = [];
for (const E of EDIFICIOS) {
  const t0 = Date.now();
  try {
    await page.evaluate(() => { try { window.__visor.shell.irPaso?.('mapa'); } catch { /* */ } document.querySelector('vite-error-overlay')?.remove(); });
    await page.evaluate((c) => window.__visor.map.jumpTo({ center: c, zoom: 17.6, pitch: 0, bearing: 0 }), E.c); await idle(); await page.waitForTimeout(1500);
    // edificio candidato: espiral de clics desde el centro con la herramienta Edificio hasta uno con la altura buscada
    await page.click('#nt-herr [data-tool="edificio"]').catch(() => null); await page.waitForTimeout(400);
    let elegido = null;
    const pasos = [[0, 0]]; for (let r = 1; r <= 7; r++) for (let k = 0; k < 8 * r; k++) { const t = (2 * Math.PI * k) / (8 * r); pasos.push([Math.round(Math.cos(t) * r * 22), Math.round(Math.sin(t) * r * 22)]); }
    for (const [dx, dy] of pasos) {
      await page.mouse.click(720 + dx, 450 + dy); await page.waitForTimeout(700);
      const s = await page.evaluate(() => { const s = window.__visor.shell.estado().sel; return s ? { ed: !!s.edificio, sub: s.sub ?? '', t: s.titulo ?? s.nombre ?? '' } : null; });
      const h = Number(/([\d.,]+) m de alto/.exec(s?.sub ?? '')?.[1]?.replace(',', '.'));
      const a = Number(/([\d.]+) m²/.exec((s?.sub ?? '').replace(/\./g, ''))?.[1]);
      if (s?.ed && h >= E.h[0] && h <= E.h[1] && (!Number.isFinite(a) || (a >= E.a[0] && a <= E.a[1]))) { elegido = { h, a, sub: s.sub }; break; }
    }
    if (!elegido) { console.log('SIN CANDIDATO', E.id); resumen.push({ id: E.id, error: 'sin candidato' }); continue; }
    console.log('elegido', E.id, elegido.sub); await page.waitForTimeout(2500);
    const cand = { mejor: { alt: elegido.h, area: elegido.a || 0 } };
    await page.click('#nt-menu [data-m="optimizar"]'); await page.waitForTimeout(1500);
    await page.waitForFunction(() => window.__neteo?.S?.base && window.__neteo.S.R?.foco && window.__neteo.S.motor === 'listo', null, { timeout: 90000 });
    const dump = JSON.parse(await page.evaluate(() => JSON.stringify({ base: window.__neteo.S.base, R: window.__neteo.S.R })));
    await page.evaluate(() => { window.__neteo.S.fins = []; window.__neteo.netear(); });
    await page.waitForFunction(() => window.__neteo.S.fins.length > 0 && window.__neteo.S.corrida?.fin, null, { timeout: 150000 });
    const alts = [];
    for (let i = 0; i < Math.min(3, await page.evaluate(() => window.__neteo.S.fins.length)); i++) {
      await page.evaluate((i) => { window.__neteo.S.escenaRes = null; window.__neteo.acciones.elegir(i); }, i);
      await page.waitForFunction(() => !!window.__neteo.S.escenaRes, null, { timeout: 30000 }).catch(() => null);
      alts.push(await page.evaluate((i) => {
        const S = window.__neteo.S; const f = S.fins[i]; const e = (S.escenaRes?.edificios ?? []).find((x) => x.foco);
        const ev = f.ev?.metricas ?? {}; const d = (k) => ev[k]?.delta?.central ?? null;
        return { letra: 'ABC'[i], etiqueta: f.etiqueta, capex: ev['costo.capex_uf']?.propuesta?.central ?? f.sus['costo.capex_uf'],
          intervenciones: (e?.intervenciones ?? []).map((x) => ({ elemento: x.elemento, tipo: x.tipo, regla: x.regla, por_que: x.por_que, impacto: x.impacto })),
          techo: e?.techo?.tipo ?? null, fachadas: [...new Set((e?.fachadas ?? []).map((x) => `${x.tipo}:${x.orientacion}`))],
          plan: S.escenaRes?.plan_edificio?.estrategia ?? null,
          delta: { carbono_30a_t: d('carbono.neto_30a_t'), pv_kwh: d('energia.pv_kwh_anio'), agua_m3: d('agua.neta_m3'), utci: d('calor.utci_vereda_c') } };
      }, i));
    }
    const foco = dump.base.edificios.find((x, k) => { const ll = dump.R.foco?.lonlat; return ll && false; });
    await page.evaluate(() => { window.__neteo.acciones.elegir(0); window.__neteo.acciones.vista('detalle'); }); await page.waitForTimeout(2500);
    await page.screenshot({ path: `${CAP}/${TAG}-${E.id}.png` });
    fs.writeFileSync(`${OUT}/${E.id}.json`, JSON.stringify({ ...dump, nombre: E.n, alternativas: alts }));
    resumen.push({ id: E.id, n: E.n, alt: cand.mejor.alt, area: Math.round(cand.mejor.area), alternativas: alts.map((a) => ({ letra: a.letra, etiqueta: a.etiqueta, capex: Math.round(a.capex ?? 0), tipos: [...new Set(a.intervenciones.map((x) => x.tipo))] })), s: Math.round((Date.now() - t0) / 1000) });
    console.log('OK', E.id, JSON.stringify(resumen.at(-1)));
    void foco;
  } catch (err) { console.log('FALLO', E.id, String(err.message).slice(0, 300)); resumen.push({ id: E.id, error: String(err.message).slice(0, 200) }); }
}
fs.writeFileSync(`${OUT}/resumen.json`, JSON.stringify(resumen, null, 1));
console.log('errores de página:', errores.slice(0, 5));
await browser.close();
