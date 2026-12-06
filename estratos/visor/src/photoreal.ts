import type { Map as MLMap } from 'maplibre-gl';
import { fuenteFotorreal, permitirFotorreal, COMO_ACTIVAR, type CapaFotorreal } from './render/fotorreal';
import { barraProgreso } from './render/barra';

/**
 * Modo "Fotorrealista" del mapa (R2). Antes era deck.gl + Google 3D Tiles; ahora es 3DTilesRendererJS sobre el mismo Three.js
 * del visor (render/fotorreal.ts), para compartir la malla con la primera persona, hacer raycast y recortar edificios.
 * Fuentes, en orden: VITE_GOOGLE_MAPS_KEY (Map Tiles API) → VITE_CESIUM_ION_TOKEN (asset 2275207) → `?fotorreal=muestra`
 * (tileset público de fotogrametría reubicado, solo para probar). Sin ninguna, el botón queda deshabilitado y explica cómo activarlo.
 */
const FUENTE = fuenteFotorreal();
/** Se mantiene el nombre por compatibilidad con main.ts: es truthy si hay alguna fuente fotorrealista disponible. */
export const GOOGLE_KEY: string | undefined = FUENTE ?? undefined;
export { COMO_ACTIVAR };

// La capa se crea una sola vez y al apagar solo se OCULTA: conserva las zonas ya nítidas y la caché, así al reencender lo que
// ya estaba nítido reaparece de inmediato (antes se destruía y se veían cajas grises > 20 s mientras se volvía a pedir todo).
let capa: CapaFotorreal | null = null;
let pidiendo: Promise<CapaFotorreal> | null = null;
let quiereVisible = false;
let ultimoError = '';
let alCreditosActual: ((s: string) => void) | undefined;

export async function enablePhotoreal(map: MLMap, onCredits?: (s: string) => void) {
  if (!FUENTE) throw new Error(COMO_ACTIVAR);
  quiereVisible = true;
  permitirFotorreal(true);
  if (onCredits) alCreditosActual = onCredits;
  if (capa) { capa.mostrar(); return; }
  if (pidiendo) { await pidiendo.catch(() => {}); return; }
  ultimoError = '';
  try {
    const { crearCapaFotorreal } = await import('./render/fotorreal');
    let ultimo: string | null = null;
    // la capa avisa los créditos de lo que REALMENTE dibuja ('' cuando la malla está oculta o con opacidad 0)
    pidiendo = crearCapaFotorreal(map, {
      alCreditos: (s) => { if (s !== ultimo) { ultimo = s; alCreditosActual?.(s); } },
      // la sesión de Google/ion falló y los reintentos automáticos se agotaron: aviso con "Reintentar"
      alFallo: (m) => { ultimoError = m; if (quiereVisible) avisoFallo(m); },
    });
    capa = await pidiendo;
  } catch (e) {
    ultimoError = String((e as any)?.message ?? e);
    throw e;
  } finally { pidiendo = null; }
  (window as any).__fotorrealCapa = capa;
  // se apagó mientras se creaba: queda oculta (sin perder lo creado)
  if (!quiereVisible) capa.ocultar();
}

export function disablePhotoreal(_map: MLMap) {
  quiereVisible = false;
  capa?.ocultar();
  // con el modo apagado no sale ninguna petición a tile.googleapis ni a ion (precarga, inmersión)
  permitirFotorreal(false);
}

// El botón (index.html, #btn-foto) explica cómo activarlo cuando no hay fuente; main.ts lo deshabilita con !GOOGLE_KEY.
queueMicrotask(() => {
  const b = document.getElementById('btn-foto');
  if (!b) return;
  b.title = FUENTE ? `Fotorrealista (${FUENTE === 'google' ? 'Google 3D Tiles' : FUENTE === 'ion' ? 'Google 3D Tiles vía Cesium ion' : 'tileset de muestra'})` : COMO_ACTIVAR;
});

// ------------------------------------------------------------------ fotorrealista por defecto (criterio de Jean)
// Con token/key, el modo Fotorrealista se activa al cargar la página. Una pantalla de carga con progreso REAL (estilo, fuentes,
// teselas del mapa y, si la vista inicial está cerca, la malla) tapa el mapa hasta que la vista inicial está lista: nunca se ve la
// malla borrosa ni las cajas. Si la activación falla se reintenta; si igual falla, el velo se va con un aviso y "Reintentar".
// `?fotorreal=off` lo desactiva.
const PARAM = (() => { try { return new URLSearchParams(location.search).get('fotorreal'); } catch { return null; } })();
export const FOTORREAL_POR_DEFECTO = !!FUENTE && FUENTE !== 'muestra' && PARAM !== 'off';
let alIniciar: () => void = () => {};
/** F13: se resuelve cuando el velo de inicio se fue (o de inmediato si no hay velo). La base R3 espera esto para no competir por la
 *  red con la malla de Google mientras el velo espera la vista inicial nítida. */
export const inicioFotorreal: Promise<void> = FOTORREAL_POR_DEFECTO ? new Promise<void>((r) => { alIniciar = r; }) : Promise.resolve();

function velo() {
  const d = document.createElement('div');
  d.id = 'r2-velo';
  d.setAttribute('role', 'status'); d.setAttribute('aria-live', 'polite');
  d.style.cssText = 'position:fixed;inset:0;z-index:9000;display:flex;align-items:center;justify-content:center;flex-direction:column;gap:18px;' +
    'background:radial-gradient(120% 90% at 50% 40%,#1b2230 0%,#0c0f15 70%);color:#e8ecf3;font:500 15px/1.4 Inter,system-ui,sans-serif;' +
    'letter-spacing:.02em;transition:opacity .9s ease;';
  d.innerHTML = '<div style="font-size:13px;letter-spacing:.32em;opacity:.55">NETEO</div>' +
    '<div id="r2-velo-t">Cargando Santiago 3D… 0 %</div>' +
    '<div style="width:min(320px,70vw);height:2px;background:#ffffff1f;border-radius:2px;overflow:hidden">' +
    '<div id="r2-velo-b" style="height:100%;width:0;background:linear-gradient(90deg,#9b8cff,#c9b8ff);transition:width .4s ease"></div></div>' +
    '<div id="r2-velo-e" style="font-size:12px;opacity:.45">Preparando el visor</div>';
  document.body.appendChild(d);
  let mostrado = 0;
  return {
    /** Monótono: nunca baja. */
    poner(p: number, etapa?: string) {
      mostrado = Math.max(mostrado, Math.max(0, Math.min(100, Math.floor(p))));
      const t = document.getElementById('r2-velo-t'), b = document.getElementById('r2-velo-b'), e = document.getElementById('r2-velo-e');
      if (t) t.textContent = `Cargando Santiago 3D… ${mostrado} %`; if (b) b.style.width = mostrado + '%'; if (e && etapa) e.textContent = etapa;
    },
    quitar() { d.style.opacity = '0'; d.style.pointerEvents = 'none'; setTimeout(() => d.remove(), 1000); },
  };
}

/** Aviso discreto (abajo al centro) cuando el fotorrealista no pudo activarse: dice por qué y ofrece "Reintentar". */
function avisoFallo(motivo: string) {
  document.getElementById('r2-aviso')?.remove();
  const d = document.createElement('div');
  d.id = 'r2-aviso'; d.setAttribute('role', 'alert');
  d.style.cssText = 'position:fixed;left:50%;bottom:44px;transform:translateX(-50%);z-index:8000;display:flex;gap:10px;align-items:center;' +
    'max-width:calc(100vw - 32px);padding:8px 10px 8px 14px;border-radius:10px;background:rgba(15,18,26,.92);border:1px solid rgba(167,139,250,.45);' +
    'color:#e8ecf3;font:500 12.5px/1.35 Inter,system-ui,sans-serif;box-shadow:0 6px 24px #0008';
  const t = document.createElement('span'); t.textContent = 'No se pudo activar Fotorrealista.'; t.title = motivo;
  const r = document.createElement('button'); r.textContent = 'Reintentar';
  r.style.cssText = 'font:inherit;color:#0c0f15;background:#c9b8ff;border:0;border-radius:7px;padding:5px 10px;cursor:pointer';
  const x = document.createElement('button'); x.textContent = '×'; x.setAttribute('aria-label', 'Cerrar aviso');
  x.style.cssText = 'font:inherit;font-size:16px;color:#e8ecf3;background:none;border:0;cursor:pointer;padding:0 4px';
  r.onclick = async () => {
    r.disabled = true; t.textContent = 'Activando Fotorrealista…';
    let ok: boolean;
    if (capa && quiereVisible && capa.fr.falloSesion()) {
      capa.reintentar();
      const t0 = performance.now();
      while (performance.now() - t0 < 20000 && !capa.fr.tiles.root) await pausa(200);
      ok = !!capa.fr.tiles.root;
    } else ok = await activarConReintentos((window as any).__visor?.map, 2);
    if (ok) d.remove(); else { r.disabled = false; t.textContent = 'No se pudo activar Fotorrealista.'; t.title = ultimoError || motivo; }
  };
  x.onclick = () => d.remove();
  d.append(t, r, x);
  document.body.appendChild(d);
}

const pausa = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Un intento: por el botón del shell (mismo camino que el usuario) o, si no está, por el selector de fondo o directo. */
async function activar(map: MLMap, intento: number): Promise<boolean> {
  if (capa && quiereVisible) return true;
  const nt = document.querySelector('#nt-foto') as HTMLButtonElement | null;
  const seg = document.querySelector('#basemap-seg button[data-base="foto"]') as HTMLButtonElement | null;
  if (intento === 0 && nt && !nt.disabled && !nt.classList.contains('on')) nt.click();
  else if (seg && !seg.disabled) { seg.click(); nt?.classList.add('on'); }
  else {
    for (const id of ['edificios', 'sat']) if (map.getLayer(id)) map.setLayoutProperty(id, 'visibility', 'none');
    try { map.setTerrain(null); } catch { /* */ }
    try { await enablePhotoreal(map); } catch { /* queda en ultimoError */ }
  }
  // espera a que la capa exista (la creación carga la librería y el tileset raíz)
  const t0 = performance.now();
  await pausa(50);
  while (performance.now() - t0 < 25000) {
    if (capa && quiereVisible) return true;
    if (!pidiendo && ultimoError) return false;
    await pausa(150);
  }
  if (!ultimoError) ultimoError = 'la capa no respondió en 25 s';
  return !!capa && quiereVisible;
}

async function activarConReintentos(map: MLMap | undefined, n = 3): Promise<boolean> {
  if (!map) { ultimoError = 'el mapa no está listo'; return false; }
  for (let i = 0; i < n; i++) {
    ultimoError = '';
    if (await activar(map, i)) return true;
    await pausa(1200 * (i + 1));
  }
  return false;
}

/** Fracción de teselas del mapa (satélite, vector, DEM) listas en la vista, con el denominador congelado al máximo visto. */
function medidorTeselas() {
  let maxTot = 0, mostrado = 0;
  return (map: MLMap) => {
    let f = 0;
    try {
      let l = 0, t = 0;
      for (const tm of Object.values((map as any).style?.tileManagers ?? {}) as any[]) {
        for (const tile of tm?._inViewTiles?.getAllTiles?.() ?? []) { t++; if (tile.state === 'loaded' || tile.state === 'errored') l++; }
      }
      maxTot = Math.max(maxTot, t);
      f = t > 0 && map.areTilesLoaded() ? 1 : maxTot ? l / maxTot : 0;
    } catch { try { f = map.areTilesLoaded() ? 1 : 0; } catch { f = 0; } }
    mostrado = Math.max(mostrado, f);
    return mostrado;
  };
}

async function arrancarPorDefecto() {
  if (!FOTORREAL_POR_DEFECTO) return;
  const v = velo();
  const t0 = performance.now(), MAX_MAPA = 90000, MAX_DETALLE = 60000;
  const teselas = medidorTeselas();
  let barraMalla: ReturnType<typeof barraProgreso> | null = null;
  let cerca: boolean | null = null, activo = false;
  // progreso real y ponderado: mapa creado 5 · estilo 10 · fuentes 5 · núcleo listo 10 · teselas del mapa 70 (o 35 + malla 35)
  const medir = () => {
    const V = (window as any).__visor, map = V?.map as MLMap | undefined;
    if (!map) return { p: 1, etapa: 'Preparando el visor' };
    let p = 5, etapa = 'Cargando el estilo del mapa';
    let estilo = false; try { estilo = !!map.isStyleLoaded(); } catch { /* */ }
    if (estilo) { p += 10; etapa = 'Cargando fuentes'; }
    const fuentes = (document as any).fonts?.status !== 'loading';
    if (fuentes) p += 5;
    if (V.ready) { p += 10; etapa = 'Cargando teselas del satélite'; }
    if (cerca == null && V.ready) cerca = map.getZoom() >= 15;
    const wT = cerca ? 35 : 70;
    p += wT * teselas(map);
    if (cerca && barraMalla) { p += 35 * barraMalla.valor(); if (activo) etapa = 'Cargando la malla 3D de Google'; }
    else if (activo && !cerca) etapa = 'Terminando teselas del satélite';
    return { p: Math.min(99, p), etapa };
  };
  const tm = setInterval(() => { const m = medir(); v.poner(m.p, m.etapa); }, 200);
  try {
    // 1. el núcleo del mapa: load disparado y estilo cargado (con el PC cargado puede tardar; el velo sigue mostrando avance real)
    while (!((window as any).__visor?.ready && (window as any).__visor?.map?.isStyleLoaded?.())) {
      if (performance.now() - t0 > MAX_MAPA) throw new Error('el mapa no terminó de cargar en 90 s');
      await pausa(100);
    }
    const map = (window as any).__visor.map as MLMap;
    // 2. activar, con reintentos
    if (!(await activarConReintentos(map, 3))) throw new Error(ultimoError || 'no se pudo crear la capa');
    activo = true;
    // 3. esperar a que la vista inicial quede lista
    if (map.getZoom() < 15) {
      // lejos (z < 15) la malla no se dibuja: basta con que las teselas del mapa estén cargadas
      const t1 = performance.now();
      while (performance.now() - t1 < 20000 && !(map.areTilesLoaded() && !map.isMoving())) await pausa(150);
      (window as any).__r2Inicio = { ms: Math.round(performance.now() - t0), lejos: true };
    } else {
      // F13: la vista de inicio (z ≥ 15) se muestra con la malla nítida y ENTERA (opacidad 1, sin tramado), con tope de 25 s:
      // vencido el tope, el velo se va igual con lo que haya
      const fin = Math.max(t0 + MAX_DETALLE, performance.now() + 10000);   // tope ~25 s desde que se abrió la página
      while (!(window as any).__fotorreal?.tiles?.root && performance.now() < fin) await pausa(100);
      const fr = (window as any).__fotorreal;
      let nitida = false;
      if (fr?.tiles?.root) {
        barraMalla = barraProgreso(fr, MAX_DETALLE);
        // nítida con el mismo criterio que la máquina de estados de la malla (fotorreal.ts, V5 #7): p95 ≤ 1,5·objetivo, o la carga
        // terminada y p95 ≤ 3·objetivo (Santiago centro queda en p95 ≈ 35 con objetivo 20 y nunca pasaba el corte estricto);
        // además la malla ENTERA (opacidad 1, sin tramado) y estable 600 ms
        let quieto = 0;
        while (performance.now() < fin) {
          const q = fr.calidad(), pr = fr.progreso(), et = q.errorTarget;
          const finas = q.visibles > 0 && q.gruesas <= Math.max(3, 0.03 * q.visibles) && pr.fraccion >= 0.97
            && (q.sseP95 <= 1.5 * et || (!fr.cargando() && q.sseP95 <= 3 * et));
          quieto = finas && (window as any).__visor?.map?.__mallaEntera ? quieto + 150 : 0;
          if (quieto >= 600) { nitida = true; break; }
          await pausa(150);
        }
      }
      (window as any).__r2Inicio = { ms: Math.round(performance.now() - t0), nitida, entera: !!(window as any).__tMallaEntera, calidad: fr?.calidad?.() ?? null };
    }
    clearInterval(tm); v.poner(100, 'Listo');
  } catch (e) {
    clearInterval(tm);
    (window as any).__r2Inicio = { error: String((e as any)?.message ?? e), ms: Math.round(performance.now() - t0) };
    avisoFallo(String((e as any)?.message ?? e));
  }
  v.quitar();
  alIniciar();
}
if (FOTORREAL_POR_DEFECTO) setTimeout(arrancarPorDefecto, 0);
