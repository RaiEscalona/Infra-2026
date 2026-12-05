// Cálculos del módulo fuego-aire (sin dependencias del mapa). Ver README.md para método y referencias.

/** Rugosidad morfométrica de Macdonald, Griffiths & Hall (1998), arreglo escalonado: A = 4,43, β = 1, Cd = 1,2, κ = 0,4. */
export function macdonald(zH: number, lp: number, lf: number) {
  if (zH <= 0 || lp <= 0) return { zd: 0, z0: 0 };
  const A = 4.43, beta = 1.0, Cd = 1.2, k = 0.4;
  const zd = zH * (1 + A ** -lp * (lp - 1));
  const r = 1 - zd / zH;
  const z0 = lf > 0 && r > 0 ? zH * r * Math.exp(-1 / Math.sqrt(0.5 * beta * (Cd / (k * k)) * r * lf)) : 0;
  return { zd, z0 };
}

export interface Grid {
  bbox: [number, number, number, number]; nx: number; ny: number; dlon: number; dlat: number; celda_m: number; theta: number;
  z0_abierto: number; ap: number[]; af: number[]; ah: number[]; nb: number[]; z0: number[]; zd: number[]; clase: number[];
  viento: Record<string, Viento>;
}
export interface Viento {
  frecuencia: number[]; vel_media_kmh: number[]; dir_predominante: number; dir_tarde: number; dir_vector_medio: number; n_horas: number;
  blh_invierno_noche_m: number | null; blh_invierno_tarde_m: number | null; blh_verano_tarde_m: number | null; lat: number; lon: number;
}

export const CLASES_AIRE = ['sin edificios', 'canal de ventilación', 'abierto (tramo corto)', 'transición', 'bloqueo'];
export const Z0_CANAL = 0.5;  // Gál & Unger 2009
export const Z0_BLOQUEO = 1.0;

export function celda(g: Grid, lon: number, lat: number): number {
  const i = Math.floor((lon - g.bbox[0]) / g.dlon), j = Math.floor((lat - g.bbox[1]) / g.dlat);
  if (i < 0 || j < 0 || i >= g.nx || j >= g.ny) return -1;
  return j * g.nx + i;
}

/** Coordenadas locales en metros (equirrectangular alrededor de lat0): suficiente para un edificio. */
function local(c: number[], lat0: number) {
  return [c[0] * 111320 * Math.cos((lat0 * Math.PI) / 180), c[1] * 111320];
}

/** Área (m²) y ancho proyectado perpendicular al viento (m) de un polígono; θ = dirección desde donde sopla (grados desde el norte). */
export function huella(ring: number[][], theta: number) {
  const lat0 = ring[0][1];
  const p = ring.map((c) => local(c, lat0));
  let a = 0;
  for (let i = 0; i < p.length - 1; i++) a += p[i][0] * p[i + 1][1] - p[i + 1][0] * p[i][1];
  const th = (theta * Math.PI) / 180;
  const proj = p.map(([x, y]) => x * Math.cos(th) - y * Math.sin(th));
  return { area: Math.abs(a) / 2, ancho: Math.max(...proj) - Math.min(...proj) };
}

/** Rugosidad de la celda antes y después de agregar un edificio de planta `ring` y altura `h`. */
export function conProyecto(g: Grid, k: number, ring: number[][], h: number) {
  const A = g.celda_m * g.celda_m;
  const { area, ancho } = huella(ring, g.theta);
  const ap = g.ap[k], af = g.af[k], ah = g.ah[k];
  const antes = g.nb[k] > 0 ? macdonald(ah / Math.max(ap, 1e-9), ap / A, af / A) : { zd: 0, z0: g.z0_abierto };
  const ap2 = ap + area, af2 = af + ancho * h, ah2 = ah + area * h;
  const despues = macdonald(ah2 / ap2, ap2 / A, af2 / A);
  return {
    antes: { ...antes, lp: ap / A, lf: af / A }, despues: { ...despues, lp: ap2 / A, lf: af2 / A },
    frontal: ancho * h, area, ancho,
    bloquea: g.clase[k] === 1 && despues.z0 > Z0_CANAL,
  };
}

export function rumbo(deg: number) {
  const n = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSO', 'SO', 'OSO', 'O', 'ONO', 'NO', 'NNO'];
  return n[Math.round((((deg % 360) + 360) % 360) / 22.5) % 16];
}

/** Punto en polígono (anillos GeoJSON). */
export function dentro(p: [number, number], geom: any): boolean {
  const polys: number[][][][] = geom.type === 'Polygon' ? [geom.coordinates] : geom.type === 'MultiPolygon' ? geom.coordinates : [];
  const inRing = (r: number[][]) => {
    let ins = false;
    for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
      const [xi, yi] = r[i], [xj, yj] = r[j];
      if (yi > p[1] !== yj > p[1] && p[0] < ((xj - xi) * (p[1] - yi)) / (yj - yi) + xi) ins = !ins;
    }
    return ins;
  };
  return polys.some((rings) => inRing(rings[0]) && !rings.slice(1).some(inRing));
}
