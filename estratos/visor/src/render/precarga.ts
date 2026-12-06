// R1 · precarga de la malla fotorrealista (R2) para «Mirar desde aquí» y «Mirar el cielo desde aquí»: apenas hay selección y al
// pasar el puntero sobre los botones de entrada se llama precargarZona (cámaras virtuales a la altura de los ojos y en el cenit).
// Usa la misma instancia y caché que el mapa (obtenerFotorreal es único): al entrar, la malla ya está o casi.
let ultima = '';
let parar: (() => void) | null = null;
export async function precargarEn(ll: [number, number]) {
  // Jean: con el mapa a la vista la precarga hacía parpadear la ciudad y re-anclaba la malla (piezas que se movían): ya no corre al
  // seleccionar ni al pasar el puntero; la inmersión la lanza sola al entrar (fotorrealEnInmersion / motor).
  if (!(window as any).__inmersion?.activa && !document.body.classList.contains('inmersion')) return;
  const k = `${ll[0].toFixed(4)},${ll[1].toFixed(4)}`; if (k === ultima) return; ultima = k;
  try {
    const F = await import('./fotorreal'); if (!F.fuenteFotorreal()) return;
    parar?.(); parar = await F.precargarZona(ll, { ms: 30000 });
  } catch (e) { console.warn('[precarga] fotorreal', e); }
}
const puntoSel = (): [number, number] | null => {
  const V = (window as any).__visor; const s = V?.shell?.estado?.()?.sel; if (s?.punto) return s.punto;
  const c = V?.map?.getCenter?.(); return c ? [c.lng, c.lat] : null;
};
export function instalarPrecarga() {
  if ((window as any).__r1Precarga) return; (window as any).__r1Precarga = true;
  document.addEventListener('pointerover', (ev) => {
    const t = (ev.target as HTMLElement | null)?.closest?.('#nc-mirar, #btn-entrar, [data-a="mirar"]'); if (!t) return;
    const p = puntoSel(); if (p) precargarEn(p);
  }, { passive: true });
  // selección: el shell expone el estado; se consulta barato cada 1,5 s y se precarga al cambiar
  setInterval(() => { const s = (window as any).__visor?.shell?.estado?.()?.sel; if (s?.punto) precargarEn(s.punto); }, 1500);
}
