// BIM · Optimizar (NETEO) → Comparar → «Ver en BIM 3D», en la torre de Huérfanos y en un edificio de Providencia. Capturas en capturas/bim/.
// Uso: node scripts/bim/optimizar_bim.mjs [base] [gpu=1]  (gpu=1 abre UNA ventana fuera de pantalla con la GPU real; si no, headless)
import { chromium } from 'playwright-core';
const BASE = process.argv[2] ?? 'http://127.0.0.1:5376'; const GPU = (process.argv[3] ?? '1') === '1';
const W = +(process.env.W ?? 1440), H = +(process.env.H ?? 900);
const LUG = { huerfanos: [-70.64479, -33.43866], providencia: [-70.61063, -33.42571] };
const b = await chromium.launch({ executablePath: '/usr/bin/chromium', headless: !GPU, args: GPU ? ['--window-position=-3000,0', '--ignore-gpu-blocklist', '--enable-gpu', '--ozone-platform=wayland'] : ['--ignore-gpu-blocklist', '--enable-gpu', '--use-angle=vulkan'] });
const p = await (await b.newContext({ viewport: { width: W, height: H } })).newPage(); const err = [];
p.on('pageerror', (e) => err.push(String(e).slice(0, 160)));
const idle = () => p.evaluate(() => new Promise((r) => { const m = window.__visor.map; const t = setTimeout(r, 15000); m.once('idle', () => { clearTimeout(t); r(); }); }));
let fallos = 0; const ok = (c, n) => { console.log(c ? 'OK   ' : 'FALLA', n); if (!c) fallos++; };
for (const [nom, P] of Object.entries(LUG)) {
  await p.goto(`${BASE}/?fotorreal=off&t=${Date.now()}`, { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__visor?.ready && window.__visor?.shell && window.__visor?.sims?.regs?.length, null, { timeout: 120000 }); await idle();
  await p.evaluate((c) => window.__visor.map.jumpTo({ center: c, zoom: 17.2, pitch: 45, bearing: -20 }), P); await idle();
  const pt = await p.evaluate((c) => { const q = window.__visor.map.project(c); return [q.x, q.y]; }, P);
  // clic derecho: un solo menú, con «Abrir en BIM 3D» adentro y sin el menú suelto
  await p.mouse.click(pt[0], pt[1], { button: 'right' }); await p.waitForTimeout(3000);
  const m = await p.evaluate(() => ({ nt: document.getElementById('nt-menu')?.classList.contains('on'), suelto: !!document.querySelector('.maplibregl-map > [role=menu]'), bim: !!document.querySelector('#nt-menu [data-bim=ver]'), barra: getComputedStyle(document.getElementById('edif-acciones') ?? document.body).display }));
  ok(m.nt && !m.suelto && m.bim && m.barra === 'none', `${nom}: clic derecho abre un solo menú con BIM 3D ${JSON.stringify(m)}`);
  await p.screenshot({ path: `capturas/bim/${W}-${nom}-1-menu.png` });
  await p.click('#nt-menu [data-m="optimizar"]');
  await p.waitForFunction(() => window.__neteo?.S?.modo === 'optimizar', null, { timeout: 60000 }).catch(() => {}); await p.waitForTimeout(2500);
  await p.evaluate(() => document.querySelector('.nl-steps button[data-p="netear"]')?.click());
  await p.waitForFunction(() => window.__neteo.S.fins.length > 0 && !!window.__neteo.S.escenaRes, null, { timeout: 120000 }).catch(() => {}); await p.waitForTimeout(3000);
  ok(await p.evaluate(() => window.__neteo.S.fins.length > 0), `${nom}: Optimizar entrega alternativas`);
  await p.evaluate(() => document.querySelector('.nl-steps button[data-p="comparar"]')?.click()); await p.waitForTimeout(2000);
  ok(await p.locator('#nc-bim').count() === 1, `${nom}: Comparar tiene «Ver en BIM 3D»`);
  await p.screenshot({ path: `capturas/bim/${W}-${nom}-2-comparar.png` });
  const t0 = Date.now(); await p.click('#nc-bim');
  await p.waitForSelector('#zeb-visor[data-listo]', { timeout: 30000 }).catch(() => {});
  const ms = Date.now() - t0; ok(ms < 6000, `${nom}: BIM 3D del resultado abre en ${ms} ms`);
  await p.waitForTimeout(2500);
  const f = await p.evaluate(() => ({ neteo: !!document.querySelector('#zeb-ficha .neteo'), zeb: document.querySelectorAll('#zeb-ficha .kpi').length, objs: window.__zebDbg?.escenas?.[1]?.children?.length }));
  ok(f.neteo && f.zeb >= 3, `${nom}: ficha con resultado NETEO y cálculo zeb ${JSON.stringify(f)}`);
  await p.screenshot({ path: `capturas/bim/${W}-${nom}-3-bim.png` });
  // fps: 120 cuadros girando
  const fps = await p.evaluate(() => new Promise((r) => { const l = document.getElementById('zeb-lienzo'); let n = 0; const t = performance.now();
    const paso = () => { l.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft' })); if (++n < 120) requestAnimationFrame(paso); else r(Math.round(120000 / (performance.now() - t))); }; requestAnimationFrame(paso); }));
  console.log(`      ${nom}: ${fps} fps girando`);
  await p.click('#zeb-cerrar'); await p.waitForTimeout(800);
  ok(await p.evaluate(() => !document.getElementById('zeb-visor') && !!window.__visor.map.getStyle()), `${nom}: al cerrar vuelve al mapa`);
}
console.log('errores:', err.slice(0, 5)); console.log(fallos ? `${fallos} FALLAS` : 'TODO OK'); await b.close(); process.exit(fallos ? 1 : 0);
