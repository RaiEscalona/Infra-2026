// Modelo de Bóveda en el navegador: emisión por celda y año (medida 2014-2024, tendencia 2025-2040),
// brillo artificial de Walker (1977) sobre cualquier punto y escenario de recambio priorizado.

export const ANIO_MEDIDO = 2024;
export const ANIO0 = 2014;
export const DMIN_KM = 1;
export const DMAX_KM = 400;
export const IAU = 10; // % del natural (Smith 1979, Comisión 50 de la IAU)

export interface Celda { x: number; y: number; e: number[]; g: number; cut: string }
export interface Sitio {
  id: string; nombre: string; lon: number; lat: number; alt_m: number; profesional: boolean;
  pct_natural_walker: Record<string, number>; aporte_comunas_2024: { cut: string; comuna: string; pct_del_total: number }[];
}
export interface Comuna {
  cut: string; comuna: string; region: string; pob: number; lon: number; lat: number; sol: Record<string, number>;
  hab_eq_2024: number; crec_pct: number | null; tend_pct_anio: number; r_tend: number; luz_hab: number | null; resid: number | null;
  [k: string]: any;
}
export interface Recambio { on: boolean; fraccion: number /* 0..1 de la luz cercana */; reduccion: number /* 0..1 */; prioridad: 'aporte' | 'uniforme' }

export function hav(lo1: number, la1: number, lo2: number, la2: number) {
  const r = Math.PI / 180, p1 = la1 * r, p2 = la2 * r, dp = p2 - p1, dl = (lo2 - lo1) * r;
  const a = Math.sin(dp / 2) ** 2 + Math.cos(p1) * Math.cos(p2) * Math.sin(dl / 2) ** 2;
  return 2 * 6371.0088 * Math.asin(Math.sqrt(a));
}

/** Habitantes equivalentes de luz de una celda en un año: medido hasta 2024; después, tendencia lineal de su comuna. */
export function emision(c: Celda, anio: number) {
  if (anio <= ANIO_MEDIDO) return c.e[Math.max(0, anio - ANIO0)];
  return c.e[10] * Math.max(0, 1 + c.g * (anio - ANIO_MEDIDO));
}

/** Avance del recambio: parte en 2026 (plena vigencia del DS 1, 19-10-2026) y termina en 2029. */
export function avanceRecambio(anio: number) { return Math.max(0, Math.min(1, (anio - 2025) / (2029 - 2025))); }

export class Modelo {
  cells: Celda[] = [];
  sitios: Sitio[] = [];
  private cerca = new Map<string, { i: number; k: number }[]>(); // por sitio: celdas a < DMAX con coeficiente 0.01·d^-2.5
  prioridad = new Uint8Array(0); // 1 si la celda entra al recambio
  C = 1;                          // calibración Globe at Night (medido/modelado, mediana)
  score = new Float64Array(0);    // aporte al brillo de los observatorios profesionales por hab-eq

  constructor(cells: Celda[], sitios: Sitio[]) {
    this.cells = cells; this.sitios = sitios;
    this.prioridad = new Uint8Array(cells.length); this.score = new Float64Array(cells.length);
    for (const s of sitios) {
      const arr: { i: number; k: number }[] = [];
      cells.forEach((c, i) => {
        const d = hav(s.lon, s.lat, c.x, c.y); if (d >= DMAX_KM) return;
        const k = 0.01 * Math.max(d, DMIN_KM) ** -2.5; arr.push({ i, k });
        if (s.profesional) this.score[i] += k;
      });
      this.cerca.set(s.id, arr);
    }
  }

  /** Marca celdas para el recambio: las de mayor aporte por unidad de luz hasta cubrir `fraccion` de la luz 2024 que ve algún observatorio profesional (< 200 km). */
  priorizar(r: Recambio) {
    this.prioridad.fill(0);
    if (!r.on || r.fraccion <= 0) return { celdas: 0, habEq: 0 };
    const elegibles: number[] = [];
    const prof = this.sitios.filter((s) => s.profesional);
    this.cells.forEach((c, i) => { if (prof.some((s) => hav(s.lon, s.lat, c.x, c.y) < 200)) elegibles.push(i); });
    const total = elegibles.reduce((a, i) => a + this.cells[i].e[10], 0);
    let orden = elegibles;
    if (r.prioridad === 'aporte') orden = [...elegibles].sort((a, b) => this.score[b] - this.score[a]);
    else orden = [...elegibles].sort((a, b) => ((a * 2654435761) % 997) - ((b * 2654435761) % 997)); // muestra pseudoaleatoria fija
    let acc = 0, n = 0;
    for (const i of orden) { if (acc >= r.fraccion * total) break; this.prioridad[i] = 1; acc += this.cells[i].e[10]; n++; }
    return { celdas: n, habEq: acc, total };
  }

  /** % del brillo natural a 45° (Walker) sobre un sitio en un año, con o sin recambio. */
  brilloSitio(id: string, anio: number, r?: Recambio) {
    const arr = this.cerca.get(id); if (!arr) return NaN;
    const f = r?.on ? r.reduccion * avanceRecambio(anio) : 0;
    let I = 0;
    for (const { i, k } of arr) { const e = emision(this.cells[i], anio); I += k * e * (f && this.prioridad[i] ? 1 - f : 1); }
    return I * 100 * this.C;
  }

  /** % del natural en un punto cualquiera (para el sondaje). */
  brilloPunto(lon: number, lat: number, anio: number) {
    let I = 0;
    for (const c of this.cells) {
      const d = hav(lon, lat, c.x, c.y); if (d >= DMAX_KM) continue;
      I += 0.01 * emision(c, anio) * Math.max(d, DMIN_KM) ** -2.5;
    }
    return I * 100 * this.C;
  }
}
