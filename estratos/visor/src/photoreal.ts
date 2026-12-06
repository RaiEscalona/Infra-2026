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
