// Modo demo: recorrido automático (≤ 120 s) para el pitch de NETEO (Hack Infra Futuro, CChC).
// Se activa con la tecla D, el botón «▶ Demo» de la barra de estado o ?demo=1. Espacio pausa, → salta al tramo siguiente, Esc sale.
// Todo lo propio va precalculado: el resultado del motor para el edificio está en data/neteo/escenas/demo-edificio/
// (scripts/demo/precalcular.mjs) y la demo lo carga sin correr el motor. Los datos de los estudios se piden en paralelo al
// partir. La malla de Google NO se precarga por script (términos de Google): la demo recorre las vistas normalmente; el
// «ensayo» es correr la demo una vez antes del pitch, y el navegador guarda esas teselas en caché.
import './demo.css';
import { tramoDuplex } from './tramo_duplex';

const V = () => (window as any).__visor;
const N = () => (window as any).__neteo;
const DIR = '/data/neteo/escenas/demo-edificio';
/** Alternativa que muestra la demo: la que trae el precálculo (resultado.json → elegida), por defecto la B. */
const ELEGIDA_POR_DEFECTO = 1;
let ELEGIDA = ELEGIDA_POR_DEFECTO;
/** Qué se ve de la alternativa, en palabras (para el título del tramo). */
function queSeVe(): string {
  const its: string[] = (escena()?.edificios ?? []).find((e: any) => e.foco)?.intervenciones?.map((i: any) => String(i.plan_id)) ?? [];
  const P: [RegExp, string][] = [[/^vol_balcones/, 'balcones'], [/^techo_verde|^techo_huerto/, 'techo verde'], [/brise_jardinera/, 'jardineras'], [/trepadoras/, 'enredaderas'], [/muro_goteo/, 'muro verde'], [/^en_fv/, 'paneles solares'], [/alero/, 'aleros'], [/lamas/, 'lamas']];
  const w = P.filter(([re]) => its.some((i) => re.test(i))).map(([, t]) => t).slice(0, 4);
  if (!w.length) return 'La propuesta del motor';
  const t = w.length > 1 ? `${w.slice(0, -1).join(', ')} y ${w.at(-1)}` : w[0];
  return t[0].toUpperCase() + t.slice(1);
}
const CUT = '13123';                       // Providencia
const GRABACION_VECINOS = '/data/sim/asamblea/web/grabaciones/nunoa_202612052306.json';

class Saltar extends Error {}
let activa = false, pausa = false, saltar = false, salir = false;
let iTramo = 0; let tTramo = 0; let tTotal = 0;
const marcas: { id: string; ms: number }[] = [];
let datos: any = null; let vecinos: any = null; const ocultasNeteo: string[] = [];
/** Jean: al volver del dron la escena del edificio se re-ancla a la malla y se veía volando; desde la salida del dron la vista es de barrio. */
function ocultarEscenaNeteo() { try { const m0 = map(); for (const l of m0.getStyle().layers ?? []) if (l.id.startsWith('neteo-3d') && !ocultasNeteo.includes(l.id)) { m0.setLayoutProperty(l.id, 'visibility', 'none'); ocultasNeteo.push(l.id); } } catch { /* nada */ } }
let limpiezas: (() => void)[] = [];

// ---------------------------------------------------------------- tiempo (pausable y saltable)
let ultimo = 0;
/** Velocidad de la demo: 1 = guion original. */
const VEL = 1.15;
function reloj(now: number) {
  if (!activa) return;
  const dt = Math.min(1000, now - ultimo); ultimo = now;   // con cuadros lentos el reloj no se estira
  if (!pausa) { tTramo += dt * VEL; tTotal += dt; }   // Jean: animaciones y esperas 1,15× más rápidas (las cargas reales no)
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
  ELEGIDA = typeof datos?.elegida === 'number' ? datos.elegida : ELEGIDA_POR_DEFECTO;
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
const punto = (): [number, number] => datos?.sel?.punto ?? [-70.60658, -33.42679];
const fin = () => datos?.fins?.[ELEGIDA];
const escena = () => datos?.escenas?.[ELEGIDA];
const map = () => V().map;
/** Jean: al salir del dron se veían ~1 s los extruidos grises del mapa antes de que volviera la malla. Con el Fotorrealista
 *  encendido, durante la demo la capa «edificios» queda oculta (la malla ya los muestra); al terminar vuelve como estaba. */
let visEdificios: string | null = null;
function ocultarExtruidos(on: boolean) {
  try {
    const m = map(); if (!m?.getLayer?.('edificios')) return;
    if (on) { if (!(window as any).__fotorreal) return; if (visEdificios == null) visEdificios = m.getLayoutProperty('edificios', 'visibility') ?? 'visible'; m.setLayoutProperty('edificios', 'visibility', 'none'); }
    else if (visEdificios != null) { m.setLayoutProperty('edificios', 'visibility', visEdificios); visEdificios = null; }
  } catch { /* estilo cargando */ }
}
/** Sale de la inmersión aunque su entrada aún no haya terminado (si no, quedaba abierta encima del tramo siguiente). */
const salirInm = () => {
  // Cierra SOLO la inmersión abierta ahora (antes reintentaba 8 s y alcanzaba a cerrar la del cielo del tramo siguiente).
  try { V().sims?.salirInmersion?.(); } catch { /* nada */ }
  const g = ((window as any).__inmersion ??= {});
  if (g.salir) { try { g.salir(); } catch { /* nada */ } return; }
  // aún entrando (red lenta): el motor la cierra apenas termine de entrar; la próxima entrada borra este aviso
  if (document.body.classList.contains('inmersion') || (window as any).__neteoInm) g.cerrarAlEntrar = true;
};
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
  { id: 'boveda', k: 'Bóveda · Luz', h: 'La luz que se escapa al cielo', p: 'Satélite nocturno: dónde la ciudad apaga las estrellas.', cam: { center: [-70.66, -33.47], zoom: 9.4, pitch: 30, bearing: 0 }, sondear: true },
  { id: 'fuego-aire', k: 'Fuego y aire', h: 'Lo que respira la ciudad', p: 'Material particulado, estaciones SINCA e interfaz con incendios.', cam: { center: [-70.62, -33.43], zoom: 11.6, pitch: 40, bearing: 10 }, sondear: true },
  { id: 'sector2050', k: 'Sector 2050', h: 'Qué obras conviene hacer primero', p: 'Inversión municipal optimizada hasta 2050.', cam: { zoom: 17.2, pitch: 50, bearing: -10 }, sondear: true },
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
    // Jean: la demo parte de inmediato. Solo si la malla del edificio no está en caché se espera un máximo de 3 s (el vuelo de
    // 6 s sigue cargándola); con el ensayo previo ya está y no se espera nada.
    const fr = (window as any).__fotorreal;
    if (fr?.calidad) {
      m.jumpTo({ ...CAM_EDIFICIO, center: p });
      await hasta(() => { const q = fr.calidad(); return q.visibles >= 8 && q.gruesas / q.visibles < 0.4; }, 3000);
      tTramo = 0; ocultarExtruidos(true);
    }
    m.jumpTo({ center: [-70.625, -33.435], zoom: 12.6, pitch: 30, bearing: -30 });
    m.flyTo({ ...CAM_EDIFICIO, center: p, duration: 6000 / VEL, essential: true, curve: 1.3 });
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
    titulo(fin()?.plan?.nombre ?? 'Propuesta', queSeVe(), 'La propuesta se construye de abajo hacia arriba.');
    await esperar(1200); tarjeta(null);
    m.easeTo({ center: p, bearing: CAM_EDIFICIO.bearing + 34, zoom: 18.5, offset: CAM_EDIFICIO.offset, duration: 10500 / VEL, easing: (u: number) => u, essential: true });
    await esperar(9500);   // Jean: que la construcción alcance a armarse completa antes de pasar al BIM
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
    const m = map(); m.easeTo({ ...CAM_EDIFICIO, zoom: 18.9, pitch: 55, center: punto(), offset: [-200, 40], duration: 1400 / VEL, essential: true });
    await esperar(800);
    await animar(6300, (u) => (window as any).__ntSplit?.(0.36 + 0.12 * Math.sin(u * Math.PI * 2)));   // el divisor barre el edificio (≈ 36 % del ancho)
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
  }, fin: () => { document.body.classList.remove('demo-arriba'); ocultarExtruidos(true); ocultarEscenaNeteo(); salirInm(); } },
  { id: 'vecinos', dur: 8500, run: async () => {
    await hasta(() => !document.body.classList.contains('inmersion') && !(window as any).__neteoInm, 5000);   // Jean: la vista dron no puede quedar abierta encima
    // Jean: los vecinos simulados en el mapa, coloreados por postura (grabación real de What If Chile, 200 agentes de Ñuñoa y
    // Providencia, caso «edificio escalonado»), con leyenda; la tarjeta con el % y dos frases a un lado
    const ag: any[] = vecinos?.agentes ?? [];
    const resp = (vecinos?.negociacion?.eventos ?? []).filter((e: any) => e.tipo === 'respuestas' && e.data.caso === 1).flatMap((e: any) => e.data.r);
    const nota = new Map<number, number>(resp.map((r: any) => [r[0], r[1]]));
    const postura = (n?: number) => (n == null ? null : n >= 4 ? 'favor' : n === 3 ? 'neutral' : 'contra');
    // F5b/F9: los vecinos se reparten en los hogares de las manzanas (Censo 2024) a menos de 1,5 km de ESTE edificio, por
    // comuna según su peso; cada punto lleva la postura de un agente de la asamblea grabada (orden determinista)
    let pts: [number, number][] = [];
    try {
      const D = await import('../sim/asamblea/datos');
      const url = (r: string) => '/data/' + r.replace(/^\/+/, '');
      await D.cargarBase(url);
      const sel: any = { tipo: 'punto', punto: punto(), cut: CUT };
      const com = await D.comunasDe(sel, D.areaDe(sel, 1.5), url);
      const tot = [...com.pesos.values()].reduce((a, b) => a + b, 0) || 1;
      for (const [cut, w] of com.pesos) {
        const arr = com.puntos.get(cut) ?? []; const n = Math.round((w / tot) * ag.length);
        for (let k = 0; k < n && arr.length; k++) pts.push(D.jitter(arr[Math.floor(((k * 7919) % 1000) / 1000 * arr.length)], k * 31 + cut.length));
      }
    } catch (e) { console.warn('[demo] vecinos en manzanas', e); }
    if (!pts.length) pts = ag.map((x) => [x.lon, x.lat] as [number, number]);
    const feats = ag.map((x, k) => ({ type: 'Feature', properties: { p: postura(nota.get(x.i)) }, geometry: { type: 'Point', coordinates: pts[k % pts.length] } })).filter((f) => f.properties.p);
    const cuenta = { favor: 0, neutral: 0, contra: 0 } as Record<string, number>; for (const f of feats) cuenta[f.properties.p!]++;
    const m = map(); const src = 'demo-vecinos';
    try {
      if (m.getLayer(src)) m.removeLayer(src); if (m.getSource(src)) m.removeSource(src);
      m.addSource(src, { type: 'geojson', data: { type: 'FeatureCollection', features: feats } });
      m.addLayer({ id: src, type: 'circle', source: src, paint: { 'circle-radius': ['interpolate', ['linear'], ['zoom'], 12, 3.5, 16, 8], 'circle-stroke-width': 1.5, 'circle-stroke-color': '#ffffff',
        'circle-color': ['match', ['get', 'p'], 'favor', '#15803d', 'neutral', '#9aa0a6', '#c2410c'], 'circle-opacity': 0 } });
      limpiezas.push(() => { try { if (m.getLayer(src)) m.removeLayer(src); if (m.getSource(src)) m.removeSource(src); } catch { /* nada */ } });
    } catch (e) { console.warn('[demo] vecinos', e); }
    m.flyTo({ center: punto(), zoom: 16.5, pitch: 50, bearing: 150, offset: [-200, 0], duration: 2200 / VEL, essential: true });
    const fins = (vecinos?.negociacion?.eventos ?? []).filter((e: any) => e.tipo === 'fin');
    const ap: number[] = fins.at(-1)?.data?.apoyos ?? [0.38, 0.47];
    const voces = (vecinos?.negociacion?.eventos ?? []).filter((e: any) => e.tipo === 'voces' && e.data.caso === 1).flatMap((e: any) => e.data.r.map((x: any) => x[1] as string));
    const aFavor = voces.find((t: string) => /escalona hacia las casas/i.test(t)) ?? voces[0] ?? '';
    const contra = voces.find((t: string) => /sombra y la altura/i.test(t)) ?? voces[1] ?? '';
    titulo('Inspiración en los vecinos', '200 vecinos simulados opinan', 'Lo que piden —sol, sombra, escala— entra al encargo.');
    const dot = (col: string) => `<i style="display:inline-block;width:11px;height:11px;border-radius:50%;background:${col};border:1.5px solid #fff;box-shadow:0 0 0 1px rgba(0,0,0,.15);margin-right:6px"></i>`;
    tarjeta(`<h2>Los vecinos de este edificio</h2>
      <div class="dm-voto" id="dm-voto">${Math.round(ap[0] * 100)}<span> %</span></div>
      <small id="dm-voto-s">de apoyo a una torre de 22 pisos</small>
      <div style="display:flex;gap:14px;margin:10px 0 0;font-size:14px">${dot('#15803d')}a favor ${cuenta.favor} ${dot('#9aa0a6')}neutral ${cuenta.neutral} ${dot('#c2410c')}en contra ${cuenta.contra}</div>
      <p class="dm-voz">«${esc(aFavor)}»</p><p class="dm-voz contra">«${esc(contra)}»</p>
      <p class="dm-nota">Posturas y proporción de la asamblea grabada de What If Chile (200 agentes, Ñuñoa–Providencia, caso escalonado), repartidas en las manzanas a 1,5 km de este edificio según el Censo 2024.</p>`);
    await animar(1200, (u) => { try { m.setPaintProperty(src, 'circle-opacity', u * 0.95); } catch { /* nada */ } });
    await esperar(1400);
    await animar(1400, (u) => { const el = document.getElementById('dm-voto'); if (el) el.innerHTML = `${Math.round((ap[0] + (ap[1] - ap[0]) * suave(u)) * 100)}<span> %</span>`; });
    const s2 = document.getElementById('dm-voto-s'); if (s2) s2.textContent = 'cuando el edificio se escalona y da menos sombra';
    await esperar(4200); tarjeta(null);
  } },
  { id: 'cielo', dur: 16300, run: async () => {
    // Jean: ≈ 13 s. La hora corre de la tarde a la 01:00, «Hoy» un instante, «Sin luz artificial» y la constelación con su nombre
    document.body.classList.add('demo-sinleyenda', 'demo-arriba');
    titulo('Cielo Común', 'Mirar el cielo desde aquí', '15 de diciembre.');
    activarEstudio('cielo-comun');
    const [lon, lat] = punto();
    // Jean: primero ~2 s la vista del estudio en el mapa, con su domo, y después la primera persona
    map().flyTo({ center: [lon, lat], zoom: 16.6, pitch: 55, bearing: 20, duration: 1400 / VEL, essential: true });
    try { void V().sims?.sondear?.({ tipo: 'punto', punto: [lon, lat], cut: CUT }); } catch { /* nada */ }
    await esperar(2300);
    const inm = (window as any).__inmersion;
    const o = altAz(5.6, -1.2, new Date('2026-12-16T04:00:00Z'), lat, lon);   // Orión (cinturón) a la 01:00 de Santiago
    const azO = o.az - 60;   // Jean: girado hacia el lado sin el edificio vecino (tapaba la mitad del cuadro); Orión queda a la derecha
    const pSalir = inm?.entrar?.(lon, lat, { hora: 20, fecha: '2026-12-15', modo: 'hoy', constelaciones: false, sinTransicion: true, rumbo: azO, alt: 15 } as any);   // Jean: abre ya mirando hacia allá (sin salto)
    // la salida se registra YA (aunque la entrada no haya terminado): si se salta el tramo, el cielo se cierra igual al resolver
    const pr = Promise.resolve(pSalir).catch(() => null); limpiezas.push(() => { void pr.then((f: any) => { try { f?.(); } catch { /* nada */ } }); });
    await hasta(() => !!inm?.estado, 4000);
    // Jean (producción): con red lenta la primera persona tardaba > 6 s en abrirse y el tramo corría mostrando el mapa. El reloj
    // del tramo parte recién cuando el cielo está a la vista (tope 12 s).
    // Jean: sin salto: la cámara de la inmersión mira desde el primer cuadro hacia donde termina
    { const tc = performance.now(); while (!['primera-persona', 'libre'].includes((window as any).__inmersion?.fase) && performance.now() - tc < 12000) { try { inm?.estado?.mirar?.(15, azO); } catch { /* nada */ } if (salir || saltar) throw new Saltar(); await new Promise((r) => setTimeout(r, 80)); } tTramo = 2300; }
    const altO = Math.max(62, Math.min(80, o.alt + 25));   // Jean: mirar más arriba, con más cielo y menos muros (Orión sigue en cuadro)
    const st = () => inm?.estado;
    const hh = (h: number) => `${String(Math.floor(h) % 24).padStart(2, '0')}:${String(Math.round((h % 1) * 60) % 60).padStart(2, '0')}`;
    await animar(2600, (u) => { const h = 20 + 5 * suave(u); st()?.ponerHora?.(h >= 24 ? h - 24 : h); st()?.mirar?.(15 + (altO - 15) * suave(u), azO); $('demo-p').textContent = `15 de diciembre · ${hh(h)}`; });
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
    await animar(4600, (u) => st()?.mirar?.(altO, azO - 4 + 8 * u));
  }, fin: () => { $('demo-estrellas').classList.remove('on'); document.body.classList.remove('demo-arriba'); salirInm(); try { V().toggleNight?.(false); } catch { /* nada */ } } },
  { id: 'estudios', dur: ESTUDIOS.length * DUR_ESTUDIO + 600, run: async () => {
    document.body.classList.remove('demo-sinleyenda');
    const p = punto();
    for (const e of ESTUDIOS) {
      titulo(e.k, e.h, e.p);
      activarEstudio(e.id);
      map().flyTo({ center: e.cam.center ?? p, zoom: e.cam.zoom, pitch: e.cam.pitch, bearing: e.cam.bearing, duration: 1500 / VEL, essential: true });
      if (e.sondear) setTimeout(() => { try { void V().sims?.sondear?.({ tipo: 'punto', punto: p, cut: CUT }); } catch { /* nada */ } }, 300);
      for (const ms of [200, 700, 1500]) setTimeout(() => document.getElementById('leyenda-sim')?.classList.remove('plegada'), ms);   // leyenda siempre desplegada
      await esperar(DUR_ESTUDIO);
    }
  }, fin: () => document.body.classList.add('demo-sinleyenda') },
  tramoDuplex({ titulo, esperar, animar, hasta, map, limpiezas, ocultarExtruidos, suave }),   // flujo de Rai (zeb): dúplex nuevo en La Reina
  { id: 'cierre', dur: 9000, run: async () => {
    activarEstudio('neteo');
    const m = map(); m.flyTo({ ...CAM_EDIFICIO, center: punto(), offset: [0, -190], zoom: 18.1, duration: 2400 / VEL, essential: true });
    titulo('NETEO', 'Del dato a la obra, en minutos', 'Un edificio, el barrio y su cielo, con la misma plata.');
    const f = fin(); const pl = escena()?.plan_edificio?.totales ?? {};
    const co2 = Math.abs(f?.sus?.['carbono.neto_30a_t'] ?? pl.co2_30a_t ?? 0), kwh = f?.sus?.['energia.ahorro_kwh_anio'] ?? ((pl.kwh_e ?? 0) + (pl.kwh_t ?? 0)), verde = pl.verde_m2 ?? 0;
    await esperar(1600);
    $('demo-cierre').innerHTML = `<h2>${esc(fin()?.plan?.nombre ?? 'Propuesta')} · ${esc(datos?.sel?.sub ?? 'edificio de Providencia')}</h2><div class="dm-cifras">
      <div class="c1"><b>−${fmt(co2)} t</b><span>CO₂ en 30 años</span></div>
      <div class="c2"><b>${fmt(kwh)} kWh</b><span>de energía ahorrada al año</span></div>
      <div class="c3"><b>${fmt(verde)} m²</b><span>de verde nuevo en techo y fachadas</span></div></div>`;
    $('demo-cierre').classList.add('on'); $('demo-titulo').classList.remove('on');   // la tarjeta final no se monta sobre el título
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
  document.body.classList.add('demo', 'demo-sinleyenda');   // la leyenda solo se ve en la pasada por los estudios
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
  try { const m0 = map(); for (const id of ocultasNeteo.splice(0)) if (m0.getLayer(id)) m0.setLayoutProperty(id, 'visibility', 'visible'); } catch { /* nada */ }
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
  ocultarExtruidos(false);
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
