// Modo demo: recorrido automático (≤ 120 s) para el pitch de NETEO (Hack Infra Futuro, CChC).
// Se activa con la tecla D, el botón «▶ Demo» de la barra de estado o ?demo=1. Espacio pausa, → salta al tramo siguiente, Esc sale.
// Todo lo propio va precalculado: el resultado del motor para el edificio está en data/neteo/escenas/demo-edificio/
// (scripts/demo/precalcular.mjs) y la demo lo carga sin correr el motor. Los datos de los estudios se piden en paralelo al
// partir. La malla de Google NO se precarga por script (términos de Google): la demo recorre las vistas normalmente; el
// «ensayo» es correr la demo una vez antes del pitch, y el navegador guarda esas teselas en caché.
import './demo.css';

const V = () => (window as any).__visor;
const N = () => (window as any).__neteo;
const DIR = '/data/neteo/escenas/demo-edificio';
const ELEGIDA = 1;                         // «Clima y verde»: 16 balcones, techo verde, jardineras con brise-soleil y enredaderas
const CUT = '13123';                       // Providencia
const GRABACION_VECINOS = '/data/sim/asamblea/web/grabaciones/nunoa_202612052306.json';

class Saltar extends Error {}
let activa = false, pausa = false, saltar = false, salir = false;
let iTramo = 0; let tTramo = 0; let tTotal = 0;
const marcas: { id: string; ms: number }[] = [];
let datos: any = null; let vecinos: any = null;
let limpiezas: (() => void)[] = [];

// ---------------------------------------------------------------- tiempo (pausable y saltable)
let ultimo = 0;
function reloj(now: number) {
  if (!activa) return;
  const dt = Math.min(1000, now - ultimo); ultimo = now;   // con cuadros lentos el reloj no se estira
  if (!pausa) { tTramo += dt; tTotal += dt; }
  pintarBarra();
  requestAnimationFrame(reloj);
}
function esperar(ms: number): Promise<void> {
  const fin = tTramo + ms;
  return new Promise((res, rej) => {
    const mirar = () => {
      if (salir || saltar) return rej(new Saltar());
      if (tTramo >= fin) return res();
      requestAnimationFrame(mirar);
    };
    mirar();
  });
}
/** Espera una condición con tope (nunca cuelga la demo). */
async function hasta(cond: () => boolean, tope: number) {
  const t0 = tTramo;
  while (!cond() && tTramo - t0 < tope) await esperar(80);
}
/** Anima un valor 0→1 durante ms (pausable). */
async function animar(ms: number, f: (u: number) => void) {
  const t0 = tTramo;
  while (true) { const u = Math.min(1, (tTramo - t0) / ms); f(u); if (u >= 1) break; await esperar(16); }
}
const suave = (u: number) => u * u * (3 - 2 * u);

// ---------------------------------------------------------------- interfaz
let ui: HTMLElement;
const $ = (id: string) => document.getElementById(id)!;
function montarUI() {
  ui = document.createElement('div'); ui.id = 'demo-ui';
  ui.innerHTML = `<div id="demo-barra-t"></div><div id="demo-barra"></div>
    <div id="demo-titulo" role="status" aria-live="polite"><p class="k" id="demo-k"></p><h1 id="demo-h"></h1><p id="demo-p"></p></div>
    <div id="demo-tarjeta"></div><div id="demo-estrellas"><b id="demo-n">0</b><span id="demo-ns">estrellas a la vista</span></div>
    <div id="demo-cierre"></div><div id="demo-ctl">Espacio pausa · → siguiente · Esc salir</div>`;
  document.body.appendChild(ui);
}
function titulo(k: string, h: string, p = '') {
  const el = $('demo-titulo'); el.classList.remove('on');
  setTimeout(() => { $('demo-k').textContent = k; $('demo-h').textContent = h; $('demo-p').textContent = p; $('demo-p').hidden = !p; el.classList.add('on'); }, 180);
}
const tarjeta = (html: string | null) => { const t = $('demo-tarjeta'); if (html == null) { t.classList.remove('on'); return; } t.innerHTML = html; t.classList.add('on'); };
const DUR_PLAN = () => TRAMOS.reduce((a, t) => a + t.dur, 0);
function pintarBarra() {
  const antes = TRAMOS.slice(0, iTramo).reduce((a, t) => a + t.dur, 0);
  const f = Math.min(1, (antes + Math.min(tTramo, TRAMOS[iTramo]?.dur ?? 0)) / DUR_PLAN());
  const b = document.getElementById('demo-barra'); if (b) b.style.width = `${(f * 100).toFixed(2)}%`;
}
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));
const fmt = (x: number, d = 0) => x.toLocaleString('es-CL', { maximumFractionDigits: d, minimumFractionDigits: d });

// ---------------------------------------------------------------- precarga (en paralelo al primer tramo)
async function precargar() {
  const j = (u: string) => fetch(u).then((r) => (r.ok ? r.json() : null)).catch(() => null);
  const pDatos = Promise.all([j(`${DIR}/base.json`), j(`${DIR}/resultado.json`), j(`${DIR}/linea_base.json`)])
    .then(([base, r, lb]) => (r && base ? { ...r, base, lineaBase: lb } : null));
  const pVec = j(GRABACION_VECINOS);
  // datos propios de los estudios (mismo listado que el Service Worker de datos): se piden ya, quedan en la caché HTTP
  fetch('/precarga-datos.txt').then((r) => (r.ok ? r.text() : '')).then((t) => t.split('\n').map((x) => x.trim()).filter((x) => x.startsWith('/data/'))
    .forEach((u) => fetch(u, { priority: 'low' } as RequestInit).catch(() => {}))).catch(() => {});
  [datos, vecinos] = await Promise.all([pDatos, pVec]);
}

// ---------------------------------------------------------------- cielo: Orión a las 23:00 del 15 de diciembre
function altAz(raH: number, decG: number, fecha: Date, lat: number, lon: number) {
  const jd = fecha.getTime() / 86400000 + 2440587.5; const d = jd - 2451545;
  const gmst = (280.46061837 + 360.98564736629 * d) % 360; const lst = (gmst + lon + 360) % 360;
  const H = ((lst - raH * 15 + 540) % 360 - 180) * Math.PI / 180, dec = decG * Math.PI / 180, la = lat * Math.PI / 180;
  const alt = Math.asin(Math.sin(dec) * Math.sin(la) + Math.cos(dec) * Math.cos(la) * Math.cos(H));
  const az = Math.atan2(-Math.sin(H) * Math.cos(dec), Math.sin(dec) * Math.cos(la) - Math.cos(dec) * Math.sin(la) * Math.cos(H));
  return { alt: alt * 180 / Math.PI, az: ((az * 180 / Math.PI) + 360) % 360 };
}

// ---------------------------------------------------------------- tramos
interface Tramo { id: string; dur: number; run: () => Promise<void>; fin?: () => void }
const punto = (): [number, number] => datos?.sel?.punto ?? [-70.60553, -33.42677];
const fin = () => datos?.fins?.[ELEGIDA];
const escena = () => datos?.escenas?.[ELEGIDA];
const map = () => V().map;
const salirInm = () => { try { V().sims?.salirInmersion?.(); } catch { /* nada */ } };
async function esperarMapa(tope = 1500) {   // la cámara espera como máximo 1,5 s a que el mapa termine de cargar
  const m = map(); await hasta(() => !m.isMoving() && m.areTilesLoaded(), tope);
}
function activarEstudio(id: string) {
  const s = V().sims; if (s?.protagonista?.() !== id) s?.activar?.(id);
  // Jean: en la demo la malla no queda tramada por el modo análisis (se ve sucia): satélite limpio, opacidad sólida
  const fr = (window as any).__frModoAnalisis; if (fr) for (const ms of [0, 250, 900]) setTimeout(() => { try { if (activa) fr(null); } catch { /* nada */ } }, ms);
}

const ESTUDIOS: { id: string; k: string; h: string; p: string; cam: { center?: [number, number]; zoom: number; pitch: number; bearing: number }; sondear?: boolean }[] = [
  { id: 'subsuelo', k: 'Subsuelo', h: 'Cómo vibra el suelo', p: 'Suelos, napas y riesgo sísmico bajo cada manzana.', cam: { zoom: 13.4, pitch: 45, bearing: -15 }, sondear: true },
  { id: 'boveda', k: 'Bóveda · Luz', h: 'La luz que se escapa al cielo', p: 'Satélite nocturno: dónde la ciudad apaga las estrellas.', cam: { center: [-70.66, -33.47], zoom: 9.4, pitch: 30, bearing: 0 } },
  { id: 'fuego-aire', k: 'Fuego y aire', h: 'Lo que respira la ciudad', p: 'Material particulado, estaciones SINCA e interfaz con incendios.', cam: { center: [-70.62, -33.43], zoom: 11.6, pitch: 40, bearing: 10 } },
  { id: 'sector2050', k: 'Sector 2050', h: 'Qué obras conviene hacer primero', p: 'Inversión municipal optimizada hasta 2050.', cam: { zoom: 14.6, pitch: 45, bearing: -10 }, sondear: true },
  { id: 'normativa', k: 'Norma', h: 'Qué se puede construir aquí', p: 'Plan regulador: altura, densidad y quién decide.', cam: { zoom: 15.2, pitch: 40, bearing: 0 }, sondear: true },
];
const DUR_ESTUDIO = 3500;
/** Cámara del edificio: cerca (z18,3, pitch 58°) y desde el noroeste mirando al sureste, para ver la cara norte (balcones,
 *  jardineras con brise-soleil) y la poniente (muro verde); el edificio queda a la derecha de la tarjeta de título. */
const CAM_EDIFICIO = { zoom: 18.3, pitch: 58, bearing: 150, offset: [140, -30] as [number, number] };

const TRAMOS: Tramo[] = [
  { id: 'edificio', dur: 17000, run: async () => {
    titulo('NETEO', 'Un edificio de Providencia', 'Mismos m², menos calor y menos carbono, con la misma plata.');
    const m = map(); const p = punto();
    m.jumpTo({ center: [-70.625, -33.435], zoom: 12.6, pitch: 30, bearing: -30 });
    m.flyTo({ ...CAM_EDIFICIO, center: p, duration: 6000, essential: true, curve: 1.3 });
    await esperar(6000); await esperarMapa(1500);
    if (!datos) await hasta(() => !!datos, 1500);
    if (!datos) return;
    const ests = (datos.fins as any[]).map((f, i) => `<div class="dm-est" data-i="${i}"><i>${'ABC'[i]}</i><div><b>${esc(f.plan?.nombre ?? f.etiqueta ?? f.nombre)}</b><small>${esc(f.plan?.lema ?? '')}</small></div></div>`).join('');
    tarjeta(`<h2>Encargo</h2><p class="dm-voz" style="margin:0 0 14px">«${esc(datos.texto ?? '')}»</p><h2>Optimizar · 3 estrategias</h2>${ests}`);
    titulo('Optimizar este edificio', 'El motor arma 3 estrategias', `${datos.sel?.sub ?? ''} · bajo el presupuesto y la norma.`);
    await esperar(2600);
    document.querySelectorAll('.dm-est').forEach((el) => { const i = Number((el as HTMLElement).dataset.i); el.classList.toggle('sel', i === ELEGIDA); el.classList.toggle('off', i !== ELEGIDA); });
    await esperar(900);
    await V().shell.cargarDemo(datos, ELEGIDA);
    titulo('Clima y verde', 'Balcones, techo verde, jardineras y enredaderas', 'La propuesta se construye de abajo hacia arriba.');
    await esperar(1200); tarjeta(null);
    m.easeTo({ center: p, bearing: CAM_EDIFICIO.bearing + 28, zoom: 18.5, offset: CAM_EDIFICIO.offset, duration: 6500, easing: (u: number) => u, essential: true });
    await esperar(5500);
  } },
  { id: 'bim', dur: 7000, run: async () => {
    titulo('Ver en BIM 3D', 'Antes y después, pieza por pieza', 'El mismo edificio en el visor BIM, con materiales y carbono.');
    const z = await import('../sim/zeb/neteo_bim');
    const v = await z.abrirResultadoNeteo((r: string) => '/data/' + r.replace(/^\/+/, ''), { escena: escena(), fin: fin(), alternativa: fin()?.etiqueta, map: map() });
    limpiezas.push(() => v.cerrar());
    await esperar(1500);
    await animar(5200, (u) => (window as any).__zebSplit?.(0.5 + 0.4 * Math.sin(u * Math.PI * 2.5)));
  }, fin: () => { try { document.getElementById('zeb-cerrar')?.click(); } catch { /* nada */ } } },
  { id: 'comparar', dur: 7500, run: async () => {
    document.body.classList.add('demo-panel');
    V().shell.irPaso('comparar');
    titulo('Comparar', 'Qué cambia, en números', 'La tabla compara hoy con la propuesta; el divisor muestra el antes y el después.');
    const m = map(); m.easeTo({ ...CAM_EDIFICIO, center: punto(), offset: [-180, -20], duration: 1400, essential: true });
    await esperar(800);
    await animar(6300, (u) => (window as any).__ntSplit?.(0.4 + 0.25 * Math.sin(u * Math.PI * 2)));
  }, fin: () => { document.body.classList.remove('demo-panel'); try { V().shell.irPaso('netear', false); } catch { /* nada */ } } },
  { id: 'mirar', dur: 7000, run: async () => {
    // Jean: corto (≈ 5–6 s): 2 s en la calle con el después y una subida rápida a la vista dron
    document.body.classList.add('demo-arriba');
    titulo('Mirar desde aquí', 'A la altura de la vereda', 'Y en un clic, vista dron.');
    void N().acciones.mirar();
    // Jean: el cronómetro del tramo parte cuando la calle está lista (entorno listo, máx. 4 s); antes se saltaba la calle
    const tR = performance.now();
    while (!((window as any).__neteoInm && (window as any).__neteoInmDronApi) && performance.now() - tR < 4000) { if (salir || saltar) throw new Saltar(); await new Promise((r) => setTimeout(r, 80)); }
    tTramo = 0;
    const dron = (window as any).__neteoInmDronApi;
    if (dron?.enDron?.()) await Promise.race([dron.bajar(), esperar(1900)]);
    const despues = () => [...document.querySelectorAll('button')].find((x) => /^despu[eé]s$/i.test(x.textContent?.trim() ?? '') && (x as HTMLElement).offsetParent) as HTMLButtonElement | undefined;
    despues()?.click();
    await esperar(1800);
    titulo('Vista dron', 'El edificio desde el aire', '');
    if (dron) { await Promise.race([dron.subir(), esperar(2000)]); void dron.orbitar?.(4000, 30); }
    await esperar(1200);
  }, fin: () => { document.body.classList.remove('demo-arriba'); salirInm(); } },
  { id: 'vecinos', dur: 8000, run: async () => {
    const m = map(); m.easeTo({ center: punto(), zoom: 16.4, pitch: 55, bearing: m.getBearing() - 20, duration: 2500, essential: true });
    const fins = (vecinos?.negociacion?.eventos ?? []).filter((e: any) => e.tipo === 'fin');
    const ap: number[] = fins.at(-1)?.data?.apoyos ?? [0.38, 0.47];
    const voces = (vecinos?.negociacion?.eventos ?? []).filter((e: any) => e.tipo === 'voces' && e.data.caso === 1).flatMap((e: any) => e.data.r.map((x: any) => x[1] as string));
    const aFavor = voces.find((t: string) => /escalona hacia las casas/i.test(t)) ?? voces[0] ?? '';
    const contra = voces.find((t: string) => /sombra y la altura/i.test(t)) ?? voces[1] ?? '';
    titulo('Inspiración en los vecinos', '200 vecinos simulados opinan', 'Lo que piden —sol, sombra, escala— entra al encargo.');
    tarjeta(`<h2>Vecinos de Ñuñoa y Providencia</h2>
      <div class="dm-voto" id="dm-voto">${Math.round(ap[0] * 100)}<span> %</span></div>
      <small id="dm-voto-s">de apoyo a una torre de 22 pisos</small>
      <p class="dm-voz">«${esc(aFavor)}»</p><p class="dm-voz contra">«${esc(contra)}»</p>
      <p class="dm-nota">What If Chile · asamblea grabada de 200 agentes con datos del Censo.</p>`);
    await esperar(2600);
    await animar(1400, (u) => { const el = document.getElementById('dm-voto'); if (el) el.innerHTML = `${Math.round((ap[0] + (ap[1] - ap[0]) * suave(u)) * 100)}<span> %</span>`; });
    const s = document.getElementById('dm-voto-s'); if (s) s.textContent = 'cuando el edificio se escalona y da menos sombra';
    await esperar(3800); tarjeta(null);
  } },
  { id: 'cielo', dur: 14000, run: async () => {
    // Jean: ≈ 13 s. La hora corre de la tarde a la 01:00, «Hoy» un instante, «Sin luz artificial» y la constelación con su nombre
    document.body.classList.add('demo-sinleyenda', 'demo-arriba');
    titulo('Cielo Común', 'Mirar el cielo desde aquí', '15 de diciembre.');
    activarEstudio('cielo-comun');
    const [lon, lat] = punto();
    const inm = (window as any).__inmersion;
    const pSalir = inm?.entrar?.(lon, lat, { hora: 20, fecha: '2026-12-15', modo: 'hoy', constelaciones: false, sinTransicion: true });
    Promise.resolve(pSalir).then((f: any) => { limpiezas.push(() => { try { f?.(); } catch { /* nada */ } }); }).catch(() => {});
    await hasta(() => !!inm?.estado, 4000);
    const o = altAz(5.6, -1.2, new Date('2026-12-16T04:00:00Z'), lat, lon);   // Orión (cinturón) a la 01:00 de Santiago
    const altO = Math.max(25, Math.min(62, o.alt));
    const st = () => inm?.estado;
    const hh = (h: number) => `${String(Math.floor(h) % 24).padStart(2, '0')}:${String(Math.round((h % 1) * 60) % 60).padStart(2, '0')}`;
    await animar(2600, (u) => { const h = 20 + 5 * suave(u); st()?.ponerHora?.(h >= 24 ? h - 24 : h); st()?.mirar?.(15 + (altO - 15) * suave(u), o.az); $('demo-p').textContent = `15 de diciembre · ${hh(h)}`; });
    const n0 = st()?.n?.hoy ?? 0;
    $('demo-n').textContent = fmt(n0); $('demo-ns').textContent = 'estrellas a la vista hoy'; $('demo-estrellas').classList.add('on');
    titulo('Hoy · 01:00', 'Casi sin estrellas', 'La luz artificial de Santiago tapa el cielo.');
    await esperar(2000);
    st()?.ponerModo?.('natural');
    titulo('Sin luz artificial', 'Lo que nos estamos perdiendo', 'El mismo cielo, sin contaminación lumínica.');
    const n1 = st()?.n?.natural ?? n0;
    $('demo-ns').textContent = 'estrellas a la vista sin luz artificial';
    await animar(2000, (u) => { $('demo-n').textContent = fmt(Math.round(n0 + (n1 - n0) * suave(u))); });
    st()?.constelaciones?.(true);
    titulo('Orión', 'Orión, sobre Providencia', 'Lo que nos estamos perdiendo.');
    await animar(4600, (u) => st()?.mirar?.(altO, o.az - 4 + 8 * u));
  }, fin: () => { $('demo-estrellas').classList.remove('on'); document.body.classList.remove('demo-sinleyenda', 'demo-arriba'); salirInm(); } },
  { id: 'estudios', dur: ESTUDIOS.length * DUR_ESTUDIO + 600, run: async () => {
    const p = punto();
    for (const e of ESTUDIOS) {
      titulo(e.k, e.h, e.p);
      activarEstudio(e.id);
      map().flyTo({ center: e.cam.center ?? p, zoom: e.cam.zoom, pitch: e.cam.pitch, bearing: e.cam.bearing, duration: 1500, essential: true });
      if (e.sondear) setTimeout(() => { try { void V().sims?.sondear?.({ tipo: 'punto', punto: p, cut: CUT }); } catch { /* nada */ } }, 300);
      await esperar(DUR_ESTUDIO);
    }
  } },
  { id: 'cierre', dur: 9000, run: async () => {
    activarEstudio('neteo');
    const m = map(); m.flyTo({ ...CAM_EDIFICIO, center: punto(), offset: [0, -190], zoom: 18.1, duration: 2400, essential: true });
    titulo('NETEO', 'Del dato a la obra, en minutos', 'Un edificio, el barrio y su cielo, con la misma plata.');
    const f = fin(); const pl = escena()?.plan_edificio?.totales ?? {};
    const co2 = Math.abs(f?.sus?.['carbono.neto_30a_t'] ?? pl.co2_30a_t ?? 0), kwh = f?.sus?.['energia.ahorro_kwh_anio'] ?? ((pl.kwh_e ?? 0) + (pl.kwh_t ?? 0)), verde = pl.verde_m2 ?? 0;
    await esperar(1600);
    $('demo-cierre').innerHTML = `<h2>Clima y verde · ${esc(datos?.sel?.sub ?? 'edificio de Providencia')}</h2><div class="dm-cifras">
      <div class="c1"><b>−${fmt(co2)} t</b><span>CO₂ en 30 años</span></div>
      <div class="c2"><b>${fmt(kwh)} kWh</b><span>de energía ahorrada al año</span></div>
      <div class="c3"><b>${fmt(verde)} m²</b><span>de verde nuevo en techo y fachadas</span></div></div>`;
    $('demo-cierre').classList.add('on');
    await esperar(7000);
  } },
];

// ---------------------------------------------------------------- control
function tecla(e: KeyboardEvent) {
  if (!activa) return;
  if (e.key === ' ' || e.key === 'Spacebar') { pausa = !pausa; $('demo-ctl').textContent = pausa ? '❚❚ En pausa · Espacio sigue' : 'Espacio pausa · → siguiente · Esc salir'; $('demo-ctl').classList.toggle('pausa', pausa); }
  else if (e.key === 'ArrowRight') saltar = true;
  else if (e.key === 'Escape') salir = true;
  else return;
  e.preventDefault(); e.stopImmediatePropagation();
}

export async function iniciarDemo() {
  if (activa) return;
  if (!(V()?.ready && V()?.shell && V()?.sims)) { setTimeout(iniciarDemo, 400); return; }
  activa = true; pausa = false; saltar = false; salir = false; iTramo = 0; tTotal = 0; marcas.length = 0;
  (window as any).__demoActiva = true;
  document.body.classList.add('demo');
  montarUI();
  window.addEventListener('keydown', tecla, true);
  ultimo = performance.now(); requestAnimationFrame(reloj);
  const pre = precargar();
  const t0 = performance.now();
  for (iTramo = 0; iTramo < TRAMOS.length && !salir; iTramo++) {
    const T = TRAMOS[iTramo]; tTramo = 0; saltar = false;
    if (iTramo === 1) await pre;
    const tr0 = performance.now();
    try { await T.run(); } catch (e) { if (!(e instanceof Saltar)) console.error('[demo]', T.id, e); }
    try { T.fin?.(); } catch (e) { console.warn('[demo] fin', T.id, e); }
    for (const l of limpiezas.splice(0)) { try { l(); } catch { /* nada */ } }
    marcas.push({ id: T.id, ms: Math.round(performance.now() - tr0) });
    tarjeta(null);
    if (!salir) await new Promise((r) => setTimeout(r, 120));
  }
  (window as any).__demoTiempos = { total: Math.round(performance.now() - t0), tramos: [...marcas], salio: salir };
  terminar();
}
function terminar() {
  activa = false; (window as any).__demoActiva = false;
  window.removeEventListener('keydown', tecla, true);
  salirInm();
  // Jean: la segunda corrida sin recargar se colgaba. Se deja todo como al partir: sin inmersión, sin estudio activo,
  // NETEO limpio, malla sin modo análisis, sin visor BIM ni divisor
  for (const l of limpiezas.splice(0)) { try { l(); } catch { /* nada */ } }
  try { document.getElementById('zeb-cerrar')?.click(); } catch { /* nada */ }
  try { const s = V().sims; const pr = s?.protagonista?.(); if (pr) s.activar(pr); } catch (e) { console.warn('[demo] estudio', e); }
  try { (window as any).__frModoAnalisis?.(null); } catch { /* nada */ }
  try { V().shell?.limpiar?.(); } catch (e) { console.warn('[demo] limpiar', e); }
  try { (window as any).__ntSplit?.(0.4); } catch { /* nada */ }
  document.body.classList.remove('demo', 'demo-panel', 'demo-sinleyenda', 'demo-arriba');
  ui?.remove();
}

/** Tecla D, botón «▶ Demo» en la barra de estado y ?demo=1. */
export function initDemo() {
  window.addEventListener('keydown', (e) => {
    if (activa || e.ctrlKey || e.metaKey || e.altKey) return;
    if ((e.key === 'd' || e.key === 'D') && !/^(INPUT|TEXTAREA|SELECT)$/.test((e.target as HTMLElement)?.tagName ?? '') && !(e.target as HTMLElement)?.isContentEditable
      && !document.body.classList.contains('inmersion')) { e.preventDefault(); void iniciarDemo(); }
  });
  const pon = () => {
    const st = document.getElementById('status'); if (!st) return void setTimeout(pon, 500);
    if (document.getElementById('demo-btn')) return;
    const b = document.createElement('button'); b.id = 'demo-btn'; b.type = 'button'; b.textContent = '▶ Demo'; b.title = 'Recorrido automático de 2 minutos (tecla D)';
    b.onclick = () => void iniciarDemo(); st.appendChild(b);
  };
  pon();
  (window as any).__demo = { iniciar: iniciarDemo, tiempos: () => (window as any).__demoTiempos, estado: () => ({ activa, pausa, tramo: TRAMOS[iTramo]?.id, t: Math.round(tTotal) }) };
  if (new URLSearchParams(location.search).get('demo') === '1') void iniciarDemo();
}
