// Geometría mínima (subconjunto de la API de Turf usado por el visor) + posición solar.
// Propia para no depender de ~100 paquetes de @turf en una red lenta; mismas firmas que Turf.
type Pos = number[];
const R = 6371008.8; // m
const rad = (d: number) => (d * Math.PI) / 180, deg = (r: number) => (r * 180) / Math.PI;

export const point = (c: Pos, properties: any = {}): any => ({ type: 'Feature', properties, geometry: { type: 'Point', coordinates: c } });
export const polygon = (rings: Pos[][], properties: any = {}): any => ({ type: 'Feature', properties, geometry: { type: 'Polygon', coordinates: rings } });
export const lineString = (c: Pos[], properties: any = {}): any => ({ type: 'Feature', properties, geometry: { type: 'LineString', coordinates: c } });
export const featureCollection = (features: any[]): any => ({ type: 'FeatureCollection', features });

const geomOf = (g: any): any => (g?.type === 'Feature' ? g.geometry : g);

export function coordEach(g: any, cb: (c: Pos) => void) {
  if (g?.type === 'FeatureCollection') return g.features.forEach((f: any) => coordEach(f, cb));
  const geo = geomOf(g); if (!geo) return;
  if (geo.type === 'GeometryCollection') return geo.geometries.forEach((x: any) => coordEach(x, cb));
  const walk = (c: any) => { if (typeof c[0] === 'number') cb(c); else c.forEach(walk); };
  walk(geo.coordinates);
}

export function bbox(g: any): [number, number, number, number] {
  const b: [number, number, number, number] = [Infinity, Infinity, -Infinity, -Infinity];
  coordEach(g, (c) => { if (c[0] < b[0]) b[0] = c[0]; if (c[1] < b[1]) b[1] = c[1]; if (c[0] > b[2]) b[2] = c[0]; if (c[1] > b[3]) b[3] = c[1]; });
  return b;
}

function ringArea(r: Pos[]) {
  let a = 0; const n = r.length; if (n < 3) return 0;
  for (let i = 0; i < n; i++) {
    const p1 = r[i], p2 = r[(i + 1) % n], p3 = r[(i + 2) % n];
    a += (rad(p3[0]) - rad(p1[0])) * Math.sin(rad(p2[1]));
  }
  return Math.abs((a * R * R) / 2);
}
export function area(g: any): number {
  const geo = geomOf(g); if (!geo) return 0;
  const poly = (rings: Pos[][]) => rings.reduce((s, r, i) => s + (i === 0 ? ringArea(r) : -ringArea(r)), 0);
  if (geo.type === 'Polygon') return poly(geo.coordinates);
  if (geo.type === 'MultiPolygon') return geo.coordinates.reduce((s: number, p: Pos[][]) => s + poly(p), 0);
  if (g?.type === 'FeatureCollection') return g.features.reduce((s: number, f: any) => s + area(f), 0);
  return 0;
}

export function centroid(g: any): any {
  let x = 0, y = 0, n = 0;
  const geo = geomOf(g);
  // para polígonos se usa solo el anillo exterior (sin repetir el vértice de cierre)
  const rings = geo?.type === 'Polygon' ? [geo.coordinates[0]] : geo?.type === 'MultiPolygon' ? geo.coordinates.map((p: any) => p[0]) : null;
  if (rings) rings.forEach((r: Pos[]) => r.slice(0, r.length > 1 ? -1 : undefined).forEach((c) => { x += c[0]; y += c[1]; n++; }));
  else coordEach(g, (c) => { x += c[0]; y += c[1]; n++; });
  return point(n ? [x / n, y / n] : [0, 0]);
}

function inRing(p: Pos, r: Pos[]) {
  let inside = false;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
    const xi = r[i][0], yi = r[i][1], xj = r[j][0], yj = r[j][1];
    if (yi > p[1] !== yj > p[1] && p[0] < ((xj - xi) * (p[1] - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}
export function booleanPointInPolygon(pt: any, poly: any): boolean {
  const p: Pos = Array.isArray(pt) ? pt : geomOf(pt).coordinates;
  const geo = geomOf(poly); if (!geo) return false;
  const polys: Pos[][][] = geo.type === 'Polygon' ? [geo.coordinates] : geo.type === 'MultiPolygon' ? geo.coordinates : [];
  return polys.some((rings) => inRing(p, rings[0]) && !rings.slice(1).some((h) => inRing(p, h)));
}

function segs(g: any): [Pos, Pos][] {
  const out: [Pos, Pos][] = []; const geo = geomOf(g);
  const line = (c: Pos[]) => { for (let i = 0; i < c.length - 1; i++) out.push([c[i], c[i + 1]]); };
  if (geo.type === 'LineString') line(geo.coordinates);
  if (geo.type === 'MultiLineString' || geo.type === 'Polygon') geo.coordinates.forEach(line);
  if (geo.type === 'MultiPolygon') geo.coordinates.forEach((p: Pos[][]) => p.forEach(line));
  return out;
}
const cross = (a: Pos, b: Pos, c: Pos) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
function segX(a: Pos, b: Pos, c: Pos, d: Pos) {
  const d1 = cross(c, d, a), d2 = cross(c, d, b), d3 = cross(a, b, c), d4 = cross(a, b, d);
  return ((d1 > 0 && d2 < 0) || (d1 < 0 && d2 > 0)) && ((d3 > 0 && d4 < 0) || (d3 < 0 && d4 > 0));
}
const isArea = (g: any) => /Polygon/.test(geomOf(g)?.type);
const firstCoord = (g: any) => { let f: Pos | null = null; coordEach(g, (c) => { if (!f) f = c; }); return f as Pos | null; };

/** Intersección (aprox. exacta para polígonos/líneas/puntos sin degenerados). */
export function booleanIntersects(a: any, b: any): boolean {
  const ba = bbox(a), bb = bbox(b);
  if (ba[2] < bb[0] || ba[0] > bb[2] || ba[3] < bb[1] || ba[1] > bb[3]) return false;
  const ga = geomOf(a), gb = geomOf(b);
  if (ga.type === 'Point') return isArea(b) ? booleanPointInPolygon(ga.coordinates, b) : false;
  if (gb.type === 'Point') return isArea(a) ? booleanPointInPolygon(gb.coordinates, a) : false;
  const fa = firstCoord(a), fb = firstCoord(b);
  if (isArea(b) && fa && booleanPointInPolygon(fa, b)) return true;
  if (isArea(a) && fb && booleanPointInPolygon(fb, a)) return true;
  const sa = segs(a), sb = segs(b);
  for (const [p, q] of sa) for (const [r, s] of sb) if (segX(p, q, r, s)) return true;
  return false;
}

export function destination(origin: any, distKm: number, bearingDeg: number, _o?: any): any {
  const o: Pos = Array.isArray(origin) ? origin : geomOf(origin).coordinates;
  const lat1 = rad(o[1]), lon1 = rad(o[0]), br = rad(bearingDeg), d = (distKm * 1000) / R;
  const lat2 = Math.asin(Math.sin(lat1) * Math.cos(d) + Math.cos(lat1) * Math.sin(d) * Math.cos(br));
  const lon2 = lon1 + Math.atan2(Math.sin(br) * Math.sin(d) * Math.cos(lat1), Math.cos(d) - Math.sin(lat1) * Math.sin(lat2));
  return point([deg(lon2), deg(lat2)]);
}

export function distance(a: any, b: any, _o?: any): number {
  const p: Pos = Array.isArray(a) ? a : geomOf(a).coordinates, q: Pos = Array.isArray(b) ? b : geomOf(b).coordinates;
  const dLat = rad(q[1] - p[1]), dLon = rad(q[0] - p[0]);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(p[1])) * Math.cos(rad(q[1])) * Math.sin(dLon / 2) ** 2;
  return (2 * R * Math.asin(Math.sqrt(h))) / 1000; // km
}

export function circle(center: any, radiusKm: number, o: { steps?: number; properties?: any } = {}): any {
  const steps = o.steps ?? 64; const ring: Pos[] = [];
  for (let i = 0; i < steps; i++) ring.push(destination(center, radiusKm, (-360 * i) / steps).geometry.coordinates);
  ring.push(ring[0]);
  return polygon([ring], o.properties ?? {});
}

/** Casco convexo (cadena monótona). */
export function convex(fc: any): any {
  const pts: Pos[] = []; coordEach(fc, (c) => pts.push(c));
  if (pts.length < 3) return null;
  pts.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const lower: Pos[] = [], upper: Pos[] = [];
  for (const p of pts) { while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], p) <= 0) lower.pop(); lower.push(p); }
  for (let i = pts.length - 1; i >= 0; i--) { const p = pts[i]; while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], p) <= 0) upper.pop(); upper.push(p); }
  const hull = lower.slice(0, -1).concat(upper.slice(0, -1));
  if (hull.length < 3) return null;
  return polygon([[...hull, hull[0]]]);
}

/** Posición solar (algoritmo NOAA simplificado). Devuelve altitud y azimut (desde el norte, horario) en grados. */
export function sunPosition(date: Date, lat: number, lon: number) {
  const jd = date.getTime() / 86400000 + 2440587.5, n = jd - 2451545.0;
  const L = (280.46 + 0.9856474 * n) % 360, g = rad((357.528 + 0.9856003 * n) % 360);
  const lambda = rad(L + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g));
  const eps = rad(23.439 - 0.0000004 * n);
  const ra = Math.atan2(Math.cos(eps) * Math.sin(lambda), Math.cos(lambda)), dec = Math.asin(Math.sin(eps) * Math.sin(lambda));
  const gmst = (18.697374558 + 24.06570982441908 * n) % 24;
  const ha = rad(((gmst * 15 + lon) % 360)) - ra;
  const la = rad(lat);
  const alt = Math.asin(Math.sin(la) * Math.sin(dec) + Math.cos(la) * Math.cos(dec) * Math.cos(ha));
  const az = Math.atan2(-Math.sin(ha), Math.tan(dec) * Math.cos(la) - Math.sin(la) * Math.cos(ha));
  return { alt: deg(alt), az: (deg(az) + 360) % 360 };
}
