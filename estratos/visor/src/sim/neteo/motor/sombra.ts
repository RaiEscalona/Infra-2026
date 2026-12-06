// NETEO · sombra (M2): factor de sombra del PV por techo y fracción de vereda en sombra a las 15:00 del 21-ene.
// Reutiliza el horizonte urbano de Cielo Común (importado, no copiado): visor/src/sim/cielo-comun/calc.ts.
// Método del factor por techo: horizonte γ(φ) en el centroide del techo (72 azimuts, 300 m), trayectoria solar del día 21 de
// cada mes cada 30 min; fracción directa = Σ w·[h > γ(az)] / Σ w, con w = coseno de incidencia sobre el módulo a 20° al norte;
// factor = (1 − f_dif)·fracción directa + f_dif·SVF, con f_dif = 0,30 (fracción difusa anual típica de Santiago, supuesto
// informado: PVGIS/ERA5 da 25–35 %). Confianza: modelado (alturas en su mayoría estimadas).
import { indexar, horizonte, gammaEn, svf, arcoSolar, DEG, type Obstaculo, type Indice } from '../../cielo-comun/calc';
import type { EscenaNeteo, P } from './tipos';
import type { Prep } from './motor';

export const F_DIFUSA = 0.3;
export const BETA = 20;   // inclinación del módulo (°), la misma de PVGIS en coeficientes_prototipo (20° al norte)
const LONLAT_SANTIAGO: P = [-70.65, -33.45];

/** Lon/lat aproximado del origen (UTM 19S → geográficas, fórmula inversa simplificada; error < 50 m, sobra para el sol). */
export function lonlatDe(esc: EscenaNeteo): P {
  if (esc.origen?.lonlat) return esc.origen.lonlat;
  const u = esc.origen?.origen_utm; if (!u) return LONLAT_SANTIAGO;
  const k0 = 0.9996, a = 6378137, e2 = 0.00669438, x = u[0] - 500000, y = u[1] - 10000000;
  const m = y / k0, mu = m / (a * (1 - e2 / 4 - (3 * e2 * e2) / 64));
  const e1 = (1 - Math.sqrt(1 - e2)) / (1 + Math.sqrt(1 - e2));
  const phi1 = mu + ((3 * e1) / 2 - (27 * e1 ** 3) / 32) * Math.sin(2 * mu) + ((21 * e1 * e1) / 16) * Math.sin(4 * mu);
  const n1 = a / Math.sqrt(1 - e2 * Math.sin(phi1) ** 2), t1 = Math.tan(phi1) ** 2, c1 = (e2 / (1 - e2)) * Math.cos(phi1) ** 2;
  const r1 = (a * (1 - e2)) / (1 - e2 * Math.sin(phi1) ** 2) ** 1.5, d = x / (n1 * k0);
  const lat = phi1 - ((n1 * Math.tan(phi1)) / r1) * (d * d / 2 - ((5 + 3 * t1 + 10 * c1) * d ** 4) / 24);
  const lon = (d - ((1 + 2 * t1 + c1) * d ** 3) / 6) / Math.cos(phi1);
  return [-69 + lon / DEG, lat / DEG];   // meridiano central de la zona 19: −69°
}

export function obstaculosDe(esc: EscenaNeteo): Obstaculo[] {
  return esc.edificios.map((e, i) => ({ xy: e.huella[0].flat(), h: e.altura_m, id: i }));
}

let cacheArco: { clave: string; muestras: { az: number; alt: number; w: number }[] } | null = null;
function arcoAnual(lon: number, lat: number) {
  const clave = `${lon.toFixed(2)},${lat.toFixed(2)}`;
  if (cacheArco?.clave === clave) return cacheArco.muestras;
  const muestras: { az: number; alt: number; w: number }[] = [];
  // peso = coseno de incidencia sobre el módulo inclinado BETA al norte (hemisferio sur), recortado en 0
  const cb = Math.cos(BETA * DEG), sb = Math.sin(BETA * DEG);
  for (let mes = 1; mes <= 12; mes++) for (const s of arcoSolar(lon, lat, `2026-${String(mes).padStart(2, '0')}-21`, 30)) {
    const w = Math.sin(s.alt * DEG) * cb + Math.cos(s.alt * DEG) * sb * Math.cos(s.az * DEG);
    if (w > 0) muestras.push({ az: s.az, alt: s.alt, w });
  }
  cacheArco = { clave, muestras }; return muestras;
}

const centroide = (r: P[]): P => { let x = 0, y = 0; const n = Math.max(1, r.length - 1); for (let i = 0; i < n; i++) { x += r[i][0]; y += r[i][1]; } return [x / n, y / n]; };

/** Factor de sombra del PV en un techo (0..1). `excluir` = índice del propio edificio en el índice. */
export function factorSombraTecho(ix: Indice, c: P, alturaTecho: number, excluir: number, lon: number, lat: number): { factor: number; directa: number; svf: number } {
  const g = horizonte(ix, c[0], c[1], 72, 300, alturaTecho + 0.5, excluir);
  const arco = arcoAnual(lon, lat); let num = 0, den = 0;
  for (const s of arco) { den += s.w; if (s.alt * DEG > gammaEn(g, s.az)) num += s.w; }
  const directa = den > 0 ? num / den : 1; const v = svf(g);
  return { factor: (1 - F_DIFUSA) * directa + F_DIFUSA * v, directa, svf: v };
}

/** Pone `factorSombra` en cada edificio del prep (lo usa el sustituto para el PV). Devuelve avisos. */
export function aplicarSombra(p: Prep, esc: EscenaNeteo): string[] {
  try {
    const [lon, lat] = lonlatDe(esc); const ix = indexar(obstaculosDe(esc));
    let n = 0, s = 0;
    p.edificios.forEach((e, i) => {
      if (e.slot || i >= esc.edificios.length || e.anillo.length < 3) return;
      e.factorSombra = factorSombraTecho(ix, centroide(e.anillo), e.altura, i, lon, lat).factor; n++; s += e.factorSombra;
    });
    return n ? [`PV descontado por sombra de vecinos (horizonte de Cielo Común): factor medio ${(s / n).toFixed(2)} en ${n} techos`] : [];
  } catch (err) { return [`sin factor de sombra: ${(err as Error).message}`]; }
}

/** Puntos de vereda: a lo largo de cada calle, a ±(media calzada + media vereda) del eje, cada `paso` metros. */
export function puntosVereda(esc: EscenaNeteo, paso = 4): P[] {
  const out: P[] = [];
  const CALZADA: Record<string, number> = { primary: 12, secondary: 10, tertiary: 8, residential: 7, living_street: 5, unclassified: 7, service: 5 };
  for (const c of esc.calles) {
    const peatonal = c.clase === 'pedestrian' || c.clase === 'footway';
    if (!peatonal && CALZADA[c.clase] == null) continue;
    const off = peatonal ? [0] : [-1, 1].map(s => s * (CALZADA[c.clase] / 2 + (c.ancho_vereda_m ?? 1.8) / 2));
    for (let i = 0; i < c.eje.length - 1; i++) {
      const a = c.eje[i], b = c.eje[i + 1]; const L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 0.5) continue;
      const ux = (b[0] - a[0]) / L, uy = (b[1] - a[1]) / L;
      for (let s = paso / 2; s < L; s += paso) for (const o of off) out.push([a[0] + ux * s - uy * o, a[1] + uy * s + ux * o]);
    }
  }
  return out;
}

export interface SolHora { az: number; alt: number }
/** Sol a las 15:00 del 21 de enero (hora local de verano) en la escena. */
export function sol15Enero(esc: EscenaNeteo): SolHora {
  const [lon, lat] = lonlatDe(esc);
  const arco = arcoSolar(lon, lat, '2026-01-21', 10);
  return arco.reduce((b, s) => (Math.abs(s.h - 15) < Math.abs(b.h - 15) ? s : b), arco[0]);
}

/**
 * Fracción de puntos de vereda en sombra a las 15:00 del 21-ene: sombra de edificios (horizonte) o de copas de árboles
 * (disco de radio √(copa/π) desplazado desde el árbol en sentido opuesto al sol, a la altura media de copa).
 */
export function fraccionSombraVereda(esc: EscenaNeteo, pts: P[], sol: SolHora, ix?: Indice, copaM2 = 30): { frac: number; fracEdif: number; n: number } {
  if (!pts.length) return { frac: 0, fracEdif: 0, n: 0 };
  const I = ix ?? indexar(obstaculosDe(esc));
  const arboles = (esc.vegetacion ?? []).filter(v => v.tipo === 'arbol_calle' || v.existente || v.altura_m >= 4);
  const rDef = Math.sqrt(copaM2 / Math.PI); const tanH = Math.tan(sol.alt * DEG);
  const sx = Math.sin(sol.az * DEG), sy = Math.cos(sol.az * DEG);
  const sombras = arboles.map(v => { const hc = v.altura_m * 0.65; const d = hc / Math.max(0.05, tanH); return { c: [v.pos[0] - sx * d, v.pos[1] - sy * d] as P, r: v.radio_copa_m ?? (v.tipo === 'miyawaki' ? 1.2 : rDef) }; });
  let nE = 0, nT = 0;
  for (const p of pts) {
    // sombra de edificios: un solo azimut basta (rayo hacia el sol)
    const g = horizonte(I, p[0], p[1], 360, 200, 1.6);
    const enSombraEdif = sol.alt * DEG <= gammaEn(g, sol.az);
    const enSombraArbol = !enSombraEdif && sombras.some(o => (o.c[0] - p[0]) ** 2 + (o.c[1] - p[1]) ** 2 <= o.r * o.r);
    if (enSombraEdif) nE++; if (enSombraEdif || enSombraArbol) nT++;
  }
  return { frac: nT / pts.length, fracEdif: nE / pts.length, n: pts.length };
}
