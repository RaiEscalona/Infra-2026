// Cielo Común · cálculo puro (sin DOM): horizonte urbano por trazado de rayos, SVF, horas de sol y posiciones estelares.
// Lo usa el Web Worker (horizonte.worker.ts) y el hilo principal (estrellas). Coordenadas locales en metros (x este, y norte).
import { sunPosition } from '../../geo';

export interface Obstaculo { xy: number[]; h: number; id: number } // anillo exterior plano [x0,y0,x1,y1,...], altura techo (m)
export const DEG = Math.PI / 180;

/** Proyección local equirectangular alrededor de (lon0, lat0): error < 0,1 % en 1 km. */
export function proyector(lon0: number, lat0: number) {
  const kx = 111320 * Math.cos(lat0 * DEG), ky = 110540;
  return {
    xy: (lon: number, lat: number): [number, number] => [(lon - lon0) * kx, (lat - lat0) * ky],
    ll: (x: number, y: number): [number, number] => [lon0 + x / kx, lat0 + y / ky],
  };
}

export interface Indice { obs: Obstaculo[]; cx: Float64Array; cy: Float64Array; rad: Float64Array }
export function indexar(obs: Obstaculo[]): Indice {
  const n = obs.length, cx = new Float64Array(n), cy = new Float64Array(n), rad = new Float64Array(n);
  obs.forEach((o, i) => {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (let k = 0; k < o.xy.length; k += 2) { const x = o.xy[k], y = o.xy[k + 1]; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    cx[i] = (x0 + x1) / 2; cy[i] = (y0 + y1) / 2; rad[i] = Math.hypot(x1 - x0, y1 - y0) / 2;
  });
  return { obs, cx, cy, rad };
}

/** Punto dentro de algún obstáculo (para no calcular cielo "dentro" de un edificio). */
export function dentro(ix: Indice, px: number, py: number): number {
  for (let i = 0; i < ix.obs.length; i++) {
    if (Math.abs(ix.cx[i] - px) > ix.rad[i] || Math.abs(ix.cy[i] - py) > ix.rad[i]) continue;
    const r = ix.obs[i].xy; let ins = false;
    for (let a = 0, b = r.length - 2; a < r.length; b = a, a += 2) {
      const xi = r[a], yi = r[a + 1], xj = r[b], yj = r[b + 1];
      if (yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi) ins = !ins;
    }
    if (ins) return i;
  }
  return -1;
}

/**
 * Horizonte urbano γ(φ): para nAz azimuts (φ_k = k·360/nAz, desde el norte, horario) el ángulo de elevación (rad) del obstáculo
 * más alto visto desde (px, py) a altura de ojo `ojo`. Trazado de rayos 2D contra cada arista de cada huella extruida
 * (la arista más cercana que corta el rayo con altura h da elevación atan((h − ojo)/d); se toma el máximo).
 */
export function horizonte(ix: Indice, px: number, py: number, nAz: number, maxD: number, ojo = 1.6, excluir = -1): Float32Array {
  const g = new Float32Array(nAz);
  const paso = (2 * Math.PI) / nAz;
  for (let i = 0; i < ix.obs.length; i++) {
    if (i === excluir) continue;
    const o = ix.obs[i]; if (o.h <= ojo) continue;
    const dc = Math.hypot(ix.cx[i] - px, ix.cy[i] - py) - ix.rad[i];
    if (dc > maxD) continue;
    const dh = o.h - ojo, r = o.xy;
    for (let a = 0, b = r.length - 2; a < r.length; b = a, a += 2) {
      const ax = r[b] - px, ay = r[b + 1] - py, bx = r[a] - px, by = r[a + 1] - py;
      // azimut desde el norte (horario): atan2(x, y)
      let fa = Math.atan2(ax, ay), fb = Math.atan2(bx, by);
      let d = fb - fa; if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI;
      const f0 = d >= 0 ? fa : fb, span = Math.abs(d);
      const k0 = Math.ceil(f0 / paso - 1e-9), k1 = Math.floor((f0 + span) / paso + 1e-9);
      const ex = bx - ax, ey = by - ay;
      for (let k = k0; k <= k1; k++) {
        const phi = k * paso, ux = Math.sin(phi), uy = Math.cos(phi);
        // rayo t·u corta el segmento A + s·E:  t·u = A + s·E
        const den = ux * ey - uy * ex; if (Math.abs(den) < 1e-12) continue;
        const t = (ax * ey - ay * ex) / den;
        if (t <= 0.3 || t > maxD) continue;
        const el = Math.atan2(dh, t);
        const kk = ((k % nAz) + nAz) % nAz;
        if (el > g[kk]) g[kk] = el;
      }
    }
  }
  return g;
}

/** Sky View Factor para un observador en plano horizontal (radiación difusa isótropa): SVF = 1 − (1/n)·Σ sin²γ_i. */
export const svf = (g: Float32Array) => { let s = 0; for (let i = 0; i < g.length; i++) s += Math.sin(g[i]) ** 2; return 1 - s / g.length; };

/** Elevación del horizonte en un azimut (grados), interpolada linealmente entre bins. */
export function gammaEn(g: Float32Array, azDeg: number): number {
  const n = g.length, f = ((((azDeg % 360) + 360) % 360) / 360) * n, i = Math.floor(f) % n, j = (i + 1) % n, u = f - Math.floor(f);
  return g[i] * (1 - u) + g[j] * u;
}

/** Hora local de Chile continental (aprox.: UTC−3 oct–mar, UTC−4 abr–sep; mismo criterio que el núcleo). */
export function fechaLocal(fecha: string, hora: number): Date {
  const [y, m, d] = fecha.split('-').map(Number); const off = m >= 4 && m <= 8 ? 4 : 3;
  return new Date(Date.UTC(y, m - 1, d, Math.floor(hora) + off, Math.round((hora % 1) * 60)));
}

/** Trayectoria solar de un día cada `min` minutos: [az°, alt°] con alt > 0. */
export function arcoSolar(lon: number, lat: number, fecha: string, min = 10): { h: number; az: number; alt: number }[] {
  const out: { h: number; az: number; alt: number }[] = [];
  for (let t = 4; t <= 22; t += min / 60) {
    const s = sunPosition(fechaLocal(fecha, t), lat, lon);
    if (s.alt > 0) out.push({ h: t, az: s.az, alt: s.alt });
  }
  return out;
}

/** Horas de sol directo: Σ Δt · [h_sol > γ(az_sol)]. */
export function horasSol(g: Float32Array, arco: { az: number; alt: number }[], min = 10): number {
  let n = 0; for (const s of arco) if (s.alt * DEG > gammaEn(g, s.az)) n++;
  return (n * min) / 60;
}

/** Tiempo sidéreo local (grados), misma aproximación GMST que geo.sunPosition (Meeus simplificado). */
export function tsl(date: Date, lon: number): number {
  const n = date.getTime() / 86400000 + 2440587.5 - 2451545.0;
  return ((((18.697374558 + 24.06570982441908 * n) % 24) * 15 + lon) % 360 + 360) % 360;
}

/** Ecuatoriales J2000 → horizontales (grados). Sin precesión (≈0,36° en 2026), refracción ni aberración: suficiente a ojo. */
export function altAz(raDeg: number, decDeg: number, latDeg: number, lstDeg: number) {
  const H = (lstDeg - raDeg) * DEG, d = decDeg * DEG, la = latDeg * DEG;
  const alt = Math.asin(Math.sin(la) * Math.sin(d) + Math.cos(la) * Math.cos(d) * Math.cos(H));
  const az = Math.atan2(-Math.sin(H), Math.tan(d) * Math.cos(la) - Math.sin(la) * Math.cos(H));
  return { alt: alt / DEG, az: ((az / DEG) + 360) % 360 };
}
