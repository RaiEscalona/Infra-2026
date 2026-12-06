import type { Map as MLMap } from 'maplibre-gl';
import { fuenteFotorreal, COMO_ACTIVAR, type CapaFotorreal } from './render/fotorreal';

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

let capa: CapaFotorreal | null = null;
let pidiendo: Promise<CapaFotorreal> | null = null;

export async function enablePhotoreal(map: MLMap, onCredits?: (s: string) => void) {
  if (!FUENTE) throw new Error(COMO_ACTIVAR);
  if (capa || pidiendo) return;
  const { crearCapaFotorreal } = await import('./render/fotorreal');
  let ultimo = '';
  pidiendo = crearCapaFotorreal(map, { alCreditos: (s) => { const t = s || (FUENTE === 'muestra' ? 'muestra: fotogrametría AGI (reubicada)' : ''); if (t !== ultimo) { ultimo = t; onCredits?.(t); } } });
  try { capa = await pidiendo; } finally { pidiendo = null; }
  (window as any).__fotorrealCapa = capa;
}

export function disablePhotoreal(_map: MLMap) {
  capa?.quitar(); capa = null;
}

// El botón (index.html, #btn-foto) explica cómo activarlo cuando no hay fuente; main.ts lo deshabilita con !GOOGLE_KEY.
queueMicrotask(() => {
  const b = document.getElementById('btn-foto');
  if (!b) return;
  b.title = FUENTE ? `Fotorrealista (${FUENTE === 'google' ? 'Google 3D Tiles' : FUENTE === 'ion' ? 'Google 3D Tiles vía Cesium ion' : 'tileset de muestra'})` : COMO_ACTIVAR;
});

// ------------------------------------------------------------------ fotorrealista por defecto (criterio de Jean)
// Con token/key, el modo Fotorrealista se activa al cargar la página. Una pantalla de carga con progreso REAL tapa el mapa
// hasta que la vista inicial está nítida (máx. 30 s): nunca se ve la malla borrosa ni las cajas. `?fotorreal=off` lo desactiva.
const PARAM = (() => { try { return new URLSearchParams(location.search).get('fotorreal'); } catch { return null; } })();
export const FOTORREAL_POR_DEFECTO = !!FUENTE && FUENTE !== 'muestra' && PARAM !== 'off';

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
    '<div style="font-size:12px;opacity:.45">Malla fotorrealista de Google · se guarda en este navegador para la próxima visita</div>';
  document.body.appendChild(d);
  return {
    poner(p: number) { const t = document.getElementById('r2-velo-t'), b = document.getElementById('r2-velo-b'); if (t) t.textContent = `Cargando Santiago 3D… ${p} %`; if (b) b.style.width = p + '%'; },
    quitar() { d.style.opacity = '0'; d.style.pointerEvents = 'none'; setTimeout(() => d.remove(), 1000); },
  };
}

async function arrancarPorDefecto() {
  if (!FOTORREAL_POR_DEFECTO) return;
  const v = velo();
  const t0 = performance.now(), MAX = 30000;
  try {
    // el mapa del núcleo
    while (!(window as any).__visor?.map?.loaded?.()) { if (performance.now() - t0 > MAX) throw new Error('mapa'); await new Promise((r) => setTimeout(r, 100)); }
    const map = (window as any).__visor.map as MLMap;
    // se activa por el mismo botón del shell (oculta edificios extruidos y satélite como lo hace U); si no está, directo
    const b = (document.querySelector('#nt-foto') || document.querySelector('#btn-foto')) as HTMLButtonElement | null;
    if (b && !b.disabled && !b.classList.contains('on') && b.offsetParent) b.click();
    else {
      for (const id of ['edificios', 'sat']) if (map.getLayer(id)) map.setLayoutProperty(id, 'visibility', 'none');
      try { map.setTerrain(null); } catch { /* */ }
      await enablePhotoreal(map);
    }
    // lejos (z < 14) la malla no se dibuja: no hay nada que esperar, basta con que el satélite esté cargado
    if (map.getZoom() < 14) {
      v.poner(60);
      await new Promise<void>((ok) => { const t = setTimeout(ok, 8000); map.once('idle', () => { clearTimeout(t); ok(); }); map.triggerRepaint(); });
      v.poner(100); v.quitar(); (window as any).__r2Inicio = { ms: Math.round(performance.now() - t0), lejos: true }; return;
    }
    while (!(window as any).__fotorreal?.tiles?.root) { if (performance.now() - t0 > MAX) throw new Error('raíz'); await new Promise((r) => setTimeout(r, 100)); }
    const fr = (window as any).__fotorreal;
    let pct = 0;
    const tm = setInterval(() => { const f = fr.progreso().fraccion; const tiempo = Math.min(0.6, (performance.now() - t0) / MAX); pct = Math.max(pct, Math.min(99, Math.round(100 * Math.max(f * 0.95, tiempo)))); v.poner(pct); }, 250);
    await fr.esperarDetalle(Math.max(4000, MAX - (performance.now() - t0)));
    clearInterval(tm); v.poner(100);
    (window as any).__r2Inicio = { ms: Math.round(performance.now() - t0), calidad: fr.calidad() };
  } catch (e) {
    (window as any).__r2Inicio = { error: String(e) };
  }
  v.quitar();
}
if (FOTORREAL_POR_DEFECTO) setTimeout(arrancarPorDefecto, 0);
