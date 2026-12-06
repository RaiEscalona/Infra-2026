// Netea la torre de Huérfanos (Edificio → Optimizar) y captura sus caras N y E. Uso: node scripts/neteo/pruebas/captura_torre_ne.mjs [base]
// Edificio → Optimizar en la torre de Huérfanos (Santiago centro), con foco en el edificio (GPU real).
// Uso: node scripts/recorrido_edificio.mjs [base_url]   → capturas en capturas/ux-neteo/e*.png
const { chromium } = await import('/home/jeanfb/proyectos/infra-futuro/visor/node_modules/playwright-core/index.mjs');
import fs from 'node:fs';
import path from 'node:path';
const BASE = process.argv[2] ?? 'http://127.0.0.1:5211';
const OUT = '/home/jeanfb/proyectos/infra-futuro/visor/capturas'; fs.mkdirSync(OUT, { recursive: true });
const TORRE = [-70.6450, -33.4386];          // punto de referencia (Huérfanos)
const TORRE_ANCLA = [-70.64479, -33.43866];   // torre de 78,5 m más cercana en la escena base (bld:8162eaa7…)
const browser = await chromium.launch({ executablePath: process.env.CHROME ?? '/usr/bin/chromium', headless: true,
  args: ['--ignore-gpu-blocklist', '--enable-gpu', `--use-angle=${process.env.GL ?? 'vulkan'}`] });
const W = 1440, H = 900; let fallos = 0;
const page = await (await browser.newContext({ viewport: { width: W, height: H } })).newPage();
const errores = []; page.on('pageerror', (e) => errores.push(String(e.message).slice(0, 160)));
const idle = (ms = 20000) => page.evaluate((ms) => new Promise((r) => { const m = window.__visor.map; const t = setTimeout(r, ms); m.once('idle', () => { clearTimeout(t); r(); }); }), ms);
const shot = async (n) => { await page.waitForTimeout(800); await page.screenshot({ path: `${OUT}/${n}.png` }); console.log('captura', n); };
const check = async (nombre, fn) => { const ok = await page.evaluate(fn).catch((e) => String(e)); console.log(ok === true ? 'OK  ' : 'FALLA', nombre, ok === true ? '' : ok); if (ok !== true) fallos++; };
const paso = async (p) => { await page.evaluate(() => document.querySelector('vite-error-overlay')?.remove()); await page.click(`.nl-steps button[data-p="${p}"]`); };
try {
  await page.goto(`${BASE}/?fotorreal=off&t=${Date.now()}`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__visor?.ready && window.__visor?.sims?.regs?.length > 0 && window.__visor?.shell, null, { timeout: 120000 }); await idle();
  await page.evaluate((c) => window.__visor.map.jumpTo({ center: c, zoom: 17, pitch: 50, bearing: -20 }), TORRE); await idle(); await page.waitForTimeout(1000);
  await page.click('#nt-herr [data-tool="edificio"]');
  const pt = await page.evaluate((c) => { const p = window.__visor.map.project(c); return [Math.round(p.x), Math.round(p.y)]; }, TORRE_ANCLA);
  await page.mouse.click(pt[0], pt[1]); await page.waitForTimeout(5000);
  await check('torre seleccionada en Huérfanos (> 40 m de alto)', () => { const s = window.__visor.shell.estado().sel; const h = Number(/([\d.]+) m de alto/.exec(s?.sub ?? '')?.[1]); return !!s?.edificio && h > 40 && Math.abs(s.punto[0] + 70.645) < 0.0015 && Math.abs(s.punto[1] + 33.4386) < 0.0015 || JSON.stringify([s?.punto, s?.sub]); });
  
  await page.click('#nt-menu [data-m="optimizar"]'); await page.waitForTimeout(4000);
  await check('restricciones con foco, mutable fachadas+techos y carga 133', () => { const R = window.__neteo.S.R; return !!R.foco?.lonlat && R.mutable.join() === 'fachadas,techos' && R.carga_techo_max_kg_m2 === 133 || JSON.stringify({ foco: R.foco, mut: R.mutable, c: R.carga_techo_max_kg_m2 }); });
  await paso('netear'); await page.waitForFunction(() => window.__neteo.S.fins.length > 0 || window.__neteo.S.corrida?.fin, null, { timeout: 60000 }).catch(() => {});
  await page.waitForFunction(() => !!window.__neteo.S.escenaRes, null, { timeout: 30000 }).catch(() => {}); await page.waitForTimeout(5000); await idle();
  await check('la recomendada cambia fachadas y techo del edificio foco', () => {
    const S = window.__neteo.S; const f = S.fins[S.elegida]; const e = (S.escenaRes?.edificios ?? []).find((x) => x.foco);
    const el = new Set((e?.intervenciones ?? []).map((i) => i.elemento));
    return (!!f && f.nombre !== 'sin_recomendada' && el.has('fachada') && el.has('techo')) || JSON.stringify({ fin: f?.nombre, foco: !!e, el: [...el], avisos: S.avisos?.slice(0, 3) });
  });
  const info = await page.evaluate(() => { const S = window.__neteo.S; const e = (S.escenaRes?.edificios ?? []).find((x) => x.foco); return { texto: S.texto, fin: S.fins[S.elegida]?.nombre, fach: [...new Set((e?.fachadas ?? []).map((f) => `${f.tipo} ${f.orientacion} ${f.z_desde}-${f.z_hasta}`))], techo: e?.techo?.tipo, avisos: (S.avisos ?? []).slice(0, 3) }; });
  console.log(JSON.stringify(info));
  // caras N y E de la torre: cámara al noreste mirando al suroeste
  for (const [nombre, brg, z] of [['sim-neteo-torre-NE', 215, 17.6], ['sim-neteo-torre-NE-cerca', 225, 18.3]]) {
    await page.evaluate(([c, b, zz]) => window.__visor.map.jumpTo({ center: c, zoom: zz, pitch: 62, bearing: b }), [TORRE_ANCLA, brg, z]); await idle(); await page.waitForTimeout(2500);
    await page.screenshot({ path: `${OUT}/${nombre}.png` }); console.log('captura', nombre);
  }
} catch (e) { fallos++; console.log('fallo', e.message.slice(0, 300)); }
await browser.close(); process.exit(fallos ? 1 : 0);
