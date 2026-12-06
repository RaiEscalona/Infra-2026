// Geometría de Santiago 3D (R3): decodifica las celdas de sector2050 y arma las mallas por nivel de detalle.
//   alto  (celda de 500 m): muros con ventanas por piso en atributos (u = recorrido de fachada, v = altura), cornisa en
//          edificios de 3+ pisos, techos a dos aguas (casas rectangulares) o de cuatro aguas (casas convexas), calzadas con
//          su ancho por clase, veredas con solera, senderos y árboles instanciados.
//   medio (2 km): edificios simples (huella simplificada, techo plano), sin calles.
//   bajo  (8 km): manzanas fusionadas (prisma a la altura media de sus edificios bajos) + torres ≥ 15 m como cajas orientadas.
// Marco: E, N en metros (equirectangular en el origen ORIGEN), y = cota absoluta (m s. n. m.) + altura. En el glTF: x = E,
// y = arriba, z = −N.
import earcut from 'earcut';

export const ORIGEN = { lon: -70.65, lat: -33.45 };
export const KX = 111320 * Math.cos((ORIGEN.lat * Math.PI) / 180), KY = 110540;
const Q = 1e6;

// ------------------------------------------------------------------ UTM 19S (misma fórmula que sector2050/utm.ts)
const A = 6378137, F = 1 / 298.257223563, K0 = 0.9996, E0 = 500000, N0 = 10000000, LON0 = -69;
const n_ = F / (2 - F), A_ = (A / (1 + n_)) * (1 + n_ ** 2 / 4 + n_ ** 4 / 64);
const al = [n_ / 2 - (2 * n_ ** 2) / 3 + (5 * n_ ** 3) / 16, (13 * n_ ** 2) / 48 - (3 * n_ ** 3) / 5, (61 * n_ ** 3) / 240];
const RAD = Math.PI / 180;
export function utm(lon, lat) {
  const phi = lat * RAD, lam = (lon - LON0) * RAD, e = Math.sqrt(F * (2 - F));
  const t = Math.sinh(Math.atanh(Math.sin(phi)) - e * Math.atanh(e * Math.sin(phi)));
  const xi = Math.atan2(t, Math.cos(lam)), eta = Math.atanh(Math.sin(lam) / Math.sqrt(1 + t * t));
  let x = eta, y = xi;
  for (let j = 1; j <= 3; j++) { x += al[j - 1] * Math.cos(2 * j * xi) * Math.sinh(2 * j * eta); y += al[j - 1] * Math.sin(2 * j * xi) * Math.cosh(2 * j * eta); }
  return [E0 + K0 * A_ * x, N0 + K0 * A_ * y];
}

// ------------------------------------------------------------------ decodificación
const USO = [[/resid|apart|house|detached|terrace|dormitory|bungalow|semi/, 0], [/commerc|retail|office|supermarket|hotel|kiosk|civic|government|public|bank/, 1],
  [/industr|warehouse|manufact|factory|educat|school|univers|college|kindergarten|hospital|medical|religio|church|cathedral|chapel|transport|train|station|sports|stadium/, 2],
  [/garage|shed|roof|carport|parking|hut|container|greenhouse|construction|ruins|outbuild|service/, 4]];
function usoDe(clase) { const c = String(clase ?? '').toLowerCase(); for (const [re, u] of USO) if (re.test(c)) return u; return 3; }

function anillo(ax, ay, a) {
  const pts = []; let x = 0, y = 0;
  for (let k = 0; k < a.length; k += 2) { x += a[k] + (k === 0 ? ax : 0); y += a[k + 1] + (k === 0 ? ay : 0); pts.push([x / Q, y / Q]); }
  return pts;
}
const aLocal = ([lon, lat]) => [(lon - ORIGEN.lon) * KX, (lat - ORIGEN.lat) * KY];

/** Limpia un anillo en metros: sin cierre repetido ni vértices a < d m, antihorario (E, N). */
function limpiar(r, d = 0.25) {
  const o = [];
  for (const p of r) { const q = o[o.length - 1]; if (!q || Math.hypot(p[0] - q[0], p[1] - q[1]) > d) o.push(p); }
  while (o.length > 1 && Math.hypot(o[0][0] - o[o.length - 1][0], o[0][1] - o[o.length - 1][1]) <= d) o.pop();
  if (o.length < 3) return null;
  if (area(o) < 0) o.reverse();
  return o;
}
export function area(r) { let s = 0; for (let i = 0; i < r.length; i++) { const p = r[i], q = r[(i + 1) % r.length]; s += p[0] * q[1] - q[0] * p[1]; } return s / 2; }
function dp(r, eps) { // Douglas-Peucker sobre anillo cerrado (conserva el primer vértice)
  if (r.length <= 4) return r;
  const abierto = [...r, r[0]];
  const keep = new Uint8Array(abierto.length); keep[0] = keep[abierto.length - 1] = 1;
  const pila = [[0, abierto.length - 1]];
  while (pila.length) {
    const [i, j] = pila.pop(); let dm = 0, im = -1;
    const [x1, y1] = abierto[i], [x2, y2] = abierto[j]; const L = Math.hypot(x2 - x1, y2 - y1) || 1e-9;
    for (let k = i + 1; k < j; k++) { const [x, y] = abierto[k]; const d = L < 1e-6 ? Math.hypot(x - x1, y - y1) : Math.abs((x2 - x1) * (y1 - y) - (x1 - x) * (y2 - y1)) / L; if (d > dm) { dm = d; im = k; } }
    if (dm > eps && im > 0) { keep[im] = 1; pila.push([i, im], [im, j]); }
  }
  const o = abierto.filter((_, k) => keep[k]); o.pop();
  return o.length >= 3 ? o : r;
}
function casco(pts) { // Monotone chain
  const p = pts.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]); if (p.length < 3) return p;
  const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lo = [], up = [];
  for (const q of p) { while (lo.length >= 2 && cr(lo[lo.length - 2], lo[lo.length - 1], q) <= 0) lo.pop(); lo.push(q); }
  for (let i = p.length - 1; i >= 0; i--) { const q = p[i]; while (up.length >= 2 && cr(up[up.length - 2], up[up.length - 1], q) <= 0) up.pop(); up.push(q); }
  up.pop(); lo.pop(); return lo.concat(up);
}
/** Caja orientada mínima (calibre rotatorio sobre el casco): [4 esquinas antihorarias], ancho, largo, eje largo. */
function obb(r) {
  const h = casco(r); let mejor = null;
  for (let i = 0; i < h.length; i++) {
    const p = h[i], q = h[(i + 1) % h.length]; const L = Math.hypot(q[0] - p[0], q[1] - p[1]); if (L < 1e-6) continue;
    const ux = (q[0] - p[0]) / L, uy = (q[1] - p[1]) / L;
    let a0 = Infinity, a1 = -Infinity, b0 = Infinity, b1 = -Infinity;
    for (const [x, y] of h) { const a = x * ux + y * uy, b = -x * uy + y * ux; a0 = Math.min(a0, a); a1 = Math.max(a1, a); b0 = Math.min(b0, b); b1 = Math.max(b1, b); }
    const ar = (a1 - a0) * (b1 - b0);
    if (!mejor || ar < mejor.ar) mejor = { ar, ux, uy, a0, a1, b0, b1 };
  }
  if (!mejor) return null;
  const { ux, uy, a0, a1, b0, b1 } = mejor;
  const P = (a, b) => [a * ux - b * uy, a * uy + b * ux];
  const esq = [P(a0, b0), P(a1, b0), P(a1, b1), P(a0, b1)];
  return { esq, area: mejor.ar, la: a1 - a0, lb: b1 - b0 };
}
function dentro(p, r) { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const [xi, yi] = r[i], [xj, yj] = r[j]; if ((yi > p[1]) !== (yj > p[1]) && p[0] < ((xj - xi) * (p[1] - yi)) / (yj - yi) + xi) c = !c; } return c; }
function centroide(r) { let x = 0, y = 0; for (const p of r) { x += p[0]; y += p[1]; } return [x / r.length, y / r.length]; }
function hash(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }

/** Decodifica una celda: edificios, tramos, manzanas y árboles que le PERTENECEN (ancla dentro de la celda). */
export function decodificarCelda(doc, fila, col, grilla, cota) {
  const propia = (ax, ay) => {
    const [e, n] = utm(ax / Q, ay / Q);
    return Math.floor(n / grilla.paso_m) - grilla.gy0 === fila && Math.floor(e / grilla.paso_m) - grilla.gx0 === col;
  };
  const eds = [], tramos = [], manzanas = [], arboles = [];
  const E = doc.edificio;
  if (E) for (let i = 0; i < E[0].length; i++) {
    const ax = E[1][i], ay = E[2][i]; if (!propia(ax, ay)) continue;
    const ll = anillo(ax, ay, E[3][i] || []); if (ll.length < 4) continue;
    const r = limpiar(ll.map(aLocal)); if (!r) continue;
    const c = centroide(r);
    const h = Math.max(2.5, Math.min(320, Number(E[4][i]) || 6));
    eds.push({ id: E[0][i], r, h, clase: E[6][i], uso: usoDe(E[6][i]), pisos: Number(E[7][i]) || 0, cota: cota((ax / Q), (ay / Q)), c, semilla: hash(E[0][i]) & 255 });
  }
  const T = doc.tramo;
  if (T) for (let i = 0; i < T[0].length; i++) {
    const ax = T[1][i], ay = T[2][i]; if (!propia(ax, ay)) continue;
    const ll = anillo(ax, ay, T[3][i] || []); if (ll.length < 2) continue;
    tramos.push({ id: T[0][i], ll, l: ll.map(aLocal), clase: String(T[4][i] ?? ''), vereda: T[10][i] });
  }
  const M = doc.manzana;
  if (M) for (let i = 0; i < M[0].length; i++) {
    const ax = M[1][i], ay = M[2][i]; if (!propia(ax, ay)) continue;
    const ll = anillo(ax, ay, M[3][i] || []); if (ll.length < 4) continue;
    const r = limpiar(ll.map(aLocal), 1); if (!r) continue;
    manzanas.push({ id: M[0][i], r, cota: cota(ax / Q, ay / Q) });
  }
  const Ar = doc.arbol;
  if (Ar) for (let i = 0; i < Ar[0].length; i++) {
    const ax = Ar[1][i], ay = Ar[2][i]; if (!propia(ax, ay)) continue;
    arboles.push({ id: Ar[0][i], p: aLocal([ax / Q, ay / Q]), cota: cota(ax / Q, ay / Q), s: hash(Ar[0][i]) });
  }
  return { eds, tramos, manzanas, arboles };
}

// ------------------------------------------------------------------ acumulador de malla
export class Malla {
  constructor() { this.P = []; this.F = []; this.D = []; this.C = []; this.I = []; this.ids = []; this.idx = new Map(); }
  fid(id) { let f = this.idx.get(id); if (f === undefined) { f = this.ids.length; this.ids.push(id); this.idx.set(id, f); } return f; }
  /** (E, y, N) metros; f = fid; u, v en m; datos 4 bytes; cota m; altura m */
  v(E, y, N, f, u, v, d0, d1, d2, d3, cota, alt) {
    this.P.push(E, y, N); this.F.push(f); this.D.push(u, v, d0, d1, d2, d3, cota, alt);
    return this.P.length / 3 - 1;
  }
  /** Triángulo orientado: si la normal no apunta hacia (dx, dy, dz) en (E, y, N), se invierte. */
  t(a, b, c, dx, dy, dz) {
    const P = this.P;
    const ax = P[a * 3], ay = P[a * 3 + 1], az = P[a * 3 + 2];
    const ux = P[b * 3] - ax, uy = P[b * 3 + 1] - ay, uz = P[b * 3 + 2] - az, wx = P[c * 3] - ax, wy = P[c * 3 + 1] - ay, wz = P[c * 3 + 2] - az;
    // normal en coordenadas glTF (x = E, y, z = −N): (u × w) con z negado → en (E, y, N) es −(u × w) para la componente de mano
    const nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx;
    // En (E, y, N) el sistema es levógiro respecto del glTF (z = −N): el frente glTF corresponde a −n aquí.
    const s = -(nx * dx + ny * dy + nz * dz);
    if (s >= 0) this.I.push(a, b, c); else this.I.push(a, c, b);
  }
  get nv() { return this.P.length / 3; }
}

// ------------------------------------------------------------------ edificios
const CLAMP = (x, a, b) => Math.max(a, Math.min(b, x));
function alturaPiso(e) {
  if (e.pisos > 0) return CLAMP(e.h / e.pisos, 2.4, 6);
  if (e.uso === 1) return e.h <= 8 ? 3.6 : 3.2;
  if (e.uso === 2) return 4.2;
  return e.h <= 8 ? 2.6 : 2.75;
}
/** Desplaza un anillo antihorario hacia afuera d m (inglete limitado). */
function offsetAnillo(r, d) {
  const n = r.length, o = [];
  for (let i = 0; i < n; i++) {
    const p = r[(i - 1 + n) % n], c = r[i], q = r[(i + 1) % n];
    let e1x = c[0] - p[0], e1y = c[1] - p[1], e2x = q[0] - c[0], e2y = q[1] - c[1];
    const l1 = Math.hypot(e1x, e1y) || 1, l2 = Math.hypot(e2x, e2y) || 1; e1x /= l1; e1y /= l1; e2x /= l2; e2y /= l2;
    let nx = e1y + e2y, ny = -e1x - e2x; const ln = Math.hypot(nx, ny);
    if (ln < 1e-6) { nx = e1y; ny = -e1x; } else { nx /= ln; ny /= ln; }
    const cos = nx * e1y + ny * -e1x; const m = d / Math.max(0.4, cos);
    o.push([c[0] + nx * m, c[1] + ny * m]);
  }
  return o;
}

/** Muros (anillos compartidos) + techo. niveles: lista de { r, y, tipo } de abajo hacia arriba; el techo cierra el último. */
function prisma(M, f, e, niveles, datosBase, techo) {
  const n = niveles[0].r.length;
  const per = [0]; const r0 = niveles[0].r;
  for (let i = 0; i < n; i++) per.push(per[i] + Math.hypot(r0[(i + 1) % n][0] - r0[i][0], r0[(i + 1) % n][1] - r0[i][1]));
  const anillos = niveles.map((L) => {
    const ids = [];
    for (let i = 0; i <= n; i++) { const p = L.r[i % n]; ids.push(M.v(p[0], e.cota + L.y, p[1], f, per[i] % 3000, L.y, L.tipo | (e.uso << 4), datosBase[1], datosBase[2], datosBase[3], e.cota, e.h)); }
    return ids;
  });
  for (let k = 0; k + 1 < anillos.length; k++) {
    const A = anillos[k], B = anillos[k + 1];
    for (let i = 0; i < n; i++) {
      // dirección deseada: normal hacia afuera del lado i (antihorario en E, N → (dN, −dE)) con la componente vertical del paso
      const p = r0[i], q = r0[(i + 1) % n]; const dx = q[1] - p[1], dz = -(q[0] - p[0]);
      const dy = (niveles[k + 1].y - niveles[k].y) === 0 ? 1 : 0; // franja horizontal (techo de cornisa): hacia arriba
      const da = niveles[k].r === niveles[k + 1].r ? 0 : 1;
      M.t(A[i], A[i + 1], B[i + 1], dy ? 0 : dx, dy, dy ? 0 : dz * 1);
      M.t(A[i], B[i + 1], B[i], dy ? 0 : dx, dy, dy ? 0 : dz * 1);
      void da;
    }
  }
  const top = anillos[anillos.length - 1];
  if (techo === 'plano') {
    const L = niveles[niveles.length - 1].r; const flat = []; for (const p of L) flat.push(p[0], p[1]);
    const tri = earcut(flat);
    for (let k = 0; k < tri.length; k += 3) M.t(top[tri[k]], top[tri[k + 1]], top[tri[k + 2]], 0, 1, 0);
  } else if (techo === 'pirámide') {
    const L = niveles[niveles.length - 1].r; const c = centroide(L);
    const ext = Math.sqrt(Math.abs(area(L)));
    const sube = CLAMP(ext * 0.22, 0.8, 2.6);
    const yT = niveles[niveles.length - 1].y;
    // alero: anillo desplazado 0,45 m afuera y 0,25 m abajo, con su propia teja
    const alero = offsetAnillo(L, 0.45);
    const ia = [], ib = [];
    for (let i = 0; i <= n; i++) { const p = alero[i % n]; ia.push(M.v(p[0], e.cota + yT - 0.25, p[1], f, per[i] % 3000, yT, 2 | (e.uso << 4), datosBase[1], datosBase[2], datosBase[3], e.cota, e.h)); }
    const ap = M.v(c[0], e.cota + yT + sube, c[1], f, 0, yT + sube, 2 | (e.uso << 4), datosBase[1], datosBase[2], datosBase[3], e.cota, e.h);
    for (let i = 0; i < n; i++) { M.t(ia[i], ia[i + 1], ap, 0, 1, 0); }
    // bajo del alero (cierra hacia el muro)
    for (let i = 0; i < n; i++) { ib.push(0); M.t(top[i], top[i + 1], ia[i + 1], 0, -1, 0); M.t(top[i], ia[i + 1], ia[i], 0, -1, 0); }
  }
}

function casaDosAguas(M, f, e, o, datos) {
  // o: obb con esquinas antihorarias; el caballete va sobre el eje largo
  let [a, b, c, d] = o.esq; // a→b largo la (eje u), b→c ancho lb
  if (o.lb > o.la) { [a, b, c, d] = [b, c, d, a]; }
  const ancho = Math.min(o.la, o.lb);
  const sube = CLAMP(ancho * 0.5 * Math.tan((24 * Math.PI) / 180), 0.9, 3.0);
  const alero = e.h <= 4.2 ? e.h : Math.max(2.5, e.h - sube);
  const ridge = alero + sube;
  // muros a la altura del alero
  prisma(M, f, e, [{ r: [a, b, c, d], y: 0, tipo: 0 }, { r: [a, b, c, d], y: alero, tipo: 0 }], datos, null);
  const mid = (p, q) => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
  const m1 = mid(d, a), m2 = mid(b, c); // extremos del caballete (sobre los lados cortos)
  // hastiales (triángulos de muro)
  const yA = e.cota + alero, yR = e.cota + ridge;
  const D = (t) => [t | (e.uso << 4), datos[1], datos[2], datos[3], e.cota, e.h];
  for (const [p, q, m] of [[d, a, m1], [b, c, m2]]) {
    const i0 = M.v(p[0], yA, p[1], f, 0, alero, ...D(0)), i1 = M.v(q[0], yA, q[1], f, Math.hypot(q[0] - p[0], q[1] - p[1]), alero, ...D(0));
    const i2 = M.v(m[0], yR, m[1], f, Math.hypot(q[0] - p[0], q[1] - p[1]) / 2, ridge, ...D(0));
    const dx = q[1] - p[1], dz = -(q[0] - p[0]);
    M.t(i0, i1, i2, dx, 0, dz);
  }
  // faldones con alero de 0,45 m
  const ov = 0.45;
  const ext = (p, q, s) => { const dx = q[0] - p[0], dy = q[1] - p[1], l = Math.hypot(dx, dy) || 1; return [p[0] - (dx / l) * s, p[1] - (dy / l) * s]; };
  const fuera = (p, m, s) => { const dx = p[0] - m[0], dy = p[1] - m[1], l = Math.hypot(dx, dy) || 1; return [p[0] + (dx / l) * s, p[1] + (dy / l) * s]; };
  const caidaAlero = (ov / (ancho / 2)) * sube;
  const r1 = ext(m1, m2, ov), r2 = ext(m2, m1, ov);
  for (const [p, q] of [[a, b], [c, d]]) {
    // lado largo p→q (p cerca de m1 o m2 según el lado)
    const mp = Math.hypot(p[0] - m1[0], p[1] - m1[1]) < Math.hypot(p[0] - m2[0], p[1] - m2[1]) ? r1 : r2;
    const mq = mp === r1 ? r2 : r1;
    const pp = fuera(ext(p, q, ov), mp === r1 ? m1 : m2, ov), qq = fuera(ext(q, p, ov), mq === r1 ? m1 : m2, ov);
    const L = Math.hypot(q[0] - p[0], q[1] - p[1]);
    const i0 = M.v(pp[0], yA - caidaAlero, pp[1], f, 0, 0, ...D(2)), i1 = M.v(qq[0], yA - caidaAlero, qq[1], f, L, 0, ...D(2));
    const i2 = M.v(mq[0], yR, mq[1], f, L, 1, ...D(2)), i3 = M.v(mp[0], yR, mp[1], f, 0, 1, ...D(2));
    M.t(i0, i1, i2, 0, 1, 0); M.t(i0, i2, i3, 0, 1, 0);
  }
}

/** Edificio de detalle alto. */
export function edificioAlto(M, e) {
  const f = M.fid(e.id);
  const fh = alturaPiso(e);
  const sinVentanas = e.uso === 4 || e.h < 2.6;
  const casa = (e.uso === 0 || e.uso === 3) && e.h <= 8.5;
  const datos = [0, e.semilla, Math.round(CLAMP(fh, 2, 25) * 10), (sinVentanas ? 1 : 0) | (casa ? 2 : 0)];
  const ar = area(e.r);
  if (casa && ar < 600 && ar > 12) {
    const o = obb(e.r);
    if (o && ar / o.area > 0.82 && Math.min(o.la, o.lb) > 3) { casaDosAguas(M, f, e, o, datos); return; }
    const hull = casco(e.r);
    if (Math.abs(area(hull)) > 0 && ar / Math.abs(area(hull)) > 0.9 && e.r.length <= 12) {
      prisma(M, f, e, [{ r: e.r, y: 0, tipo: 0 }, { r: e.r, y: e.h - 0.0, tipo: 0 }], datos, 'pirámide'); return;
    }
  }
  const pisos = e.h / fh;
  if (pisos >= 2.6 && e.h >= 7.5 && ar > 30 && e.uso !== 4) {
    const fuera = offsetAnillo(e.r, 0.32);
    const yA = e.h - 0.75;
    prisma(M, f, e, [
      { r: e.r, y: 0, tipo: 0 }, { r: e.r, y: yA, tipo: 0 },
      { r: fuera, y: yA + 0.18, tipo: 3 }, { r: fuera, y: e.h, tipo: 3 }, { r: offsetAnillo(e.r, -0.15), y: e.h, tipo: 3 },
    ], datos, 'plano');
    return;
  }
  prisma(M, f, e, [{ r: e.r, y: 0, tipo: 0 }, { r: e.r, y: e.h, tipo: 0 }], datos, 'plano');
}

/** Edificio de detalle medio: huella simplificada, techo plano, sin cornisa. */
export function edificioMedio(M, e) {
  const ar = area(e.r); if (ar < 25 && e.h < 6) return;
  const r = dp(e.r, 0.8); const rr = area(r) < 0 ? r.slice().reverse() : r;
  const f = M.fid(e.id);
  const fh = alturaPiso(e);
  const casa = (e.uso === 0 || e.uso === 3) && e.h <= 8.5;
  prisma(M, f, e, [{ r: rr, y: 0, tipo: 0 }, { r: rr, y: e.h, tipo: 0 }], [0, e.semilla, Math.round(CLAMP(fh, 2, 25) * 10), (e.uso === 4 ? 1 : 0) | (casa ? 2 : 0)], 'plano');
}

// ------------------------------------------------------------------ calles
const ANCHO = { motorway: 22, trunk: 18, primary: 14, secondary: 12, tertiary: 10, unclassified: 7.5, residential: 7, living_street: 5, service: 4.5,
  motorway_link: 7, trunk_link: 7, primary_link: 7, secondary_link: 6.5, tertiary_link: 6, track: 3.2, busway: 7 };
const SENDA = { footway: 2.4, pedestrian: 6, path: 1.8, cycleway: 2.2, steps: 2, bridleway: 2, corridor: 2 };
const RANGO = { motorway: 9, trunk: 8, primary: 7, secondary: 6, tertiary: 5, unclassified: 3, residential: 3, living_street: 2, service: 1, track: 1 };

function cinta(M, f, pts, cotas, d0, d1, h0, h1, tipo, b1, b2, dir) {
  // franja entre desplazamientos laterales d0 y d1 (izquierda > 0) a alturas h0 y h1 sobre la cota local
  const n = pts.length; if (n < 2) return;
  const nl = [];
  for (let i = 0; i < n; i++) {
    const p = pts[Math.max(0, i - 1)], c = pts[i], q = pts[Math.min(n - 1, i + 1)];
    let e1x = c[0] - p[0], e1y = c[1] - p[1], e2x = q[0] - c[0], e2y = q[1] - c[1];
    const l1 = Math.hypot(e1x, e1y), l2 = Math.hypot(e2x, e2y);
    if (l1 > 1e-6) { e1x /= l1; e1y /= l1; } else { e1x = e2x / (l2 || 1); e1y = e2y / (l2 || 1); }
    if (l2 > 1e-6) { e2x /= l2; e2y /= l2; } else { e2x = e1x; e2y = e1y; }
    let nx = -(e1y + e2y), ny = e1x + e2x; const ln = Math.hypot(nx, ny) || 1; nx /= ln; ny /= ln;
    const cos = Math.max(0.5, nx * -e1y + ny * e1x);
    nl.push([nx / cos, ny / cos]);
  }
  let u = 0; const A = [], B = [];
  for (let i = 0; i < n; i++) {
    if (i) u += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    const [nx, ny] = nl[i], c = pts[i];
    A.push(M.v(c[0] + nx * d0, cotas[i] + h0, c[1] + ny * d0, f, u % 3000, d0, tipo, b1, b2, 0, cotas[i], 0));
    B.push(M.v(c[0] + nx * d1, cotas[i] + h1, c[1] + ny * d1, f, u % 3000, d1, tipo, b1, b2, 0, cotas[i], 0));
  }
  for (let i = 0; i + 1 < n; i++) {
    let dx = 0, dy = 1, dz = 0;
    if (dir) { const [nx, ny] = nl[i]; dx = nx * dir; dy = 0; dz = ny * dir; }
    M.t(A[i], A[i + 1], B[i + 1], dx, dy, dz); M.t(A[i], B[i + 1], B[i], dx, dy, dz);
  }
}
export function calle(M, t, cota) {
  const cl = t.clase;
  const pts = []; const cotas = [];
  // densifica a 25 m para que la calzada siga el relieve
  for (let i = 0; i < t.l.length; i++) {
    if (i) {
      const [a, b] = [t.l[i - 1], t.l[i]]; const L = Math.hypot(b[0] - a[0], b[1] - a[1]); const k = Math.floor(L / 25);
      for (let j = 1; j <= k; j++) { const s = j / (k + 1); pts.push([a[0] + (b[0] - a[0]) * s, a[1] + (b[1] - a[1]) * s]); const la = t.ll[i - 1], lb = t.ll[i]; cotas.push(cota(la[0] + (lb[0] - la[0]) * s, la[1] + (lb[1] - la[1]) * s)); }
    }
    pts.push(t.l[i]); cotas.push(cota(t.ll[i][0], t.ll[i][1]));
  }
  const f = M.fid(t.id);
  if (SENDA[cl] != null) { const w = SENDA[cl] / 2; cinta(M, f, pts, cotas, w, -w, 0.09, 0.09, 7, 0, Math.round(w * 20), 0); return; }
  const W = ANCHO[cl.replace(/_link$/, '_link')] ?? ANCHO[cl] ?? 6; const w = W / 2;
  const rk = RANGO[cl] ?? 2;
  const hc = 0.03 + rk * 0.004;
  cinta(M, f, pts, cotas, w, -w, hc, hc, 4, rk, Math.round(CLAMP(w, 0, 25) * 10), 0);
  const v = Array.isArray(t.vereda) ? t.vereda : null;
  const vl = v ? Number(v[0]) || 0 : 0, vr = v ? Number(v[2]) || 0 : 0;
  if (vl > 0.3) { cinta(M, f, pts, cotas, w, w + vl, 0.16, 0.16, 5, rk, 0, 0); cinta(M, f, pts, cotas, w, w, hc, 0.16, 6, rk, 0, -1); }
  if (vr > 0.3) { cinta(M, f, pts, cotas, -w - vr, -w, 0.16, 0.16, 5, rk, 0, 0); cinta(M, f, pts, cotas, -w, -w, hc, 0.16, 6, rk, 0, 1); }
}

// ------------------------------------------------------------------ manzanas (detalle bajo) y torres
export function manzanaBaja(M, m) {
  const r = dp(m.r, 2.5); const rr = area(r) < 0 ? r.slice().reverse() : r; if (rr.length < 3) return;
  const f = M.fid(m.id);
  const e = { cota: m.cota, h: m.h, uso: 0 };
  prisma(M, f, e, [{ r: rr, y: 0, tipo: 8 }, { r: rr, y: m.h, tipo: 8 }], [0, 0, 28, 1], 'plano');
}
export function torreBaja(M, t) {
  const f = M.fid(t.id);
  const e = { cota: t.cota, h: t.h, uso: t.uso };
  prisma(M, f, e, [{ r: t.r, y: 0, tipo: 0 }, { r: t.r, y: t.h, tipo: 0 }], [0, t.semilla, 30, 0], 'plano');
}
/** Altura media (ponderada por área) de los edificios < 15 m cuyo centroide cae en cada manzana; y torres ≥ 15 m. */
export function resumenBajo(eds, manzanas) {
  const sal = { manzanas: [], torres: [] };
  const acum = manzanas.map(() => ({ a: 0, ah: 0 }));
  const cajas = manzanas.map((m) => { let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity; for (const [x, y] of m.r) { a = Math.min(a, x); b = Math.min(b, y); c = Math.max(c, x); d = Math.max(d, y); } return [a, b, c, d]; });
  for (const e of eds) {
    if (e.h >= 15) { const o = obb(e.r); if (o) sal.torres.push({ id: e.id, r: o.esq, h: e.h, cota: e.cota, uso: e.uso, semilla: e.semilla }); continue; }
    const ar = Math.abs(area(e.r));
    for (let k = 0; k < manzanas.length; k++) {
      const c = cajas[k]; if (e.c[0] < c[0] || e.c[0] > c[2] || e.c[1] < c[1] || e.c[1] > c[3]) continue;
      if (dentro(e.c, manzanas[k].r)) { acum[k].a += ar; acum[k].ah += ar * e.h; break; }
    }
  }
  manzanas.forEach((m, k) => {
    const A = Math.abs(area(m.r)); const ac = acum[k];
    if (ac.a < 0.05 * A || A < 200) return; // manzanas casi vacías (parques) quedan planas: el mapa las muestra
    const h = ac.ah / ac.a * Math.min(1, 0.55 + ac.a / A);
    sal.manzanas.push({ id: m.id, r: m.r, h: Math.max(3, h), cota: m.cota });
  });
  return sal;
}

// ------------------------------------------------------------------ árbol prototipo (instanciado)
export function protoArbol() {
  const pos = [], col = [], idx = [];
  const add = (x, y, z, c) => { pos.push(x, y, z); col.push(...c); return pos.length / 3 - 1; };
  // tronco: prisma hexagonal
  const T = [92, 70, 52, 255];
  const base = [], top = [];
  for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; base.push(add(Math.cos(a) * 0.16, 0, Math.sin(a) * 0.16, T)); top.push(add(Math.cos(a) * 0.12, 2.4, Math.sin(a) * 0.12, T)); }
  for (let i = 0; i < 6; i++) { const j = (i + 1) % 6; idx.push(base[i], top[j], base[j], base[i], top[i], top[j]); }
  // copa: icosaedro subdividido una vez, achatado, con verde por vértice
  const t = (1 + Math.sqrt(5)) / 2;
  let V = [[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]].map((v) => { const l = Math.hypot(...v); return v.map((x) => x / l); });
  let Fc = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]];
  const cache = new Map();
  const midp = (a, b) => { const k = a < b ? a + '_' + b : b + '_' + a; if (cache.has(k)) return cache.get(k); const m = V[a].map((x, i) => (x + V[b][i]) / 2); const l = Math.hypot(...m); V.push(m.map((x) => x / l)); cache.set(k, V.length - 1); return V.length - 1; };
  const F2 = []; for (const [a, b, c] of Fc) { const ab = midp(a, b), bc = midp(b, c), ca = midp(c, a); F2.push([a, ab, ca], [b, bc, ab], [c, ca, bc], [ab, bc, ca]); }
  Fc = F2;
  const o = pos.length / 3;
  V.forEach((v, i) => {
    const j = 1 + 0.12 * Math.sin(i * 12.9898) ; const g = 0.75 + 0.25 * (v[1] * 0.5 + 0.5);
    pos.push(v[0] * 2.3 * j, 4.3 + v[1] * 1.9 * j, v[2] * 2.3 * j);
    col.push(Math.round(70 * g), Math.round(108 * g), Math.round(52 * g), 255);
  });
  for (const [a, b, c] of Fc) idx.push(o + a, o + c, o + b);
  return { pos: new Float32Array(pos), col: new Uint8Array(col), idx: new Uint16Array(idx) };
}

// ------------------------------------------------------------------ cuantización a primitiva
/** Convierte la malla a buffers cuantizados relativos a la traslación t = [E, y, N] con escala s. */
export function cuantizar(M, t, s) {
  const n = M.nv; const a = new Uint8Array(n * 8), b = new Uint8Array(n * 8), c = new Uint8Array(n * 4);
  const dvA = new DataView(a.buffer), dvB = new DataView(b.buffer), dvC = new DataView(c.buffer);
  const mn = [32767, 32767, 32767], mx = [-32768, -32768, -32768]; let fuera = 0;
  for (let i = 0; i < n; i++) {
    const E = M.P[i * 3], y = M.P[i * 3 + 1], N = M.P[i * 3 + 2];
    const q = [Math.round((E - t[0]) / s), Math.round((y - t[1]) / s), Math.round((-N + t[2]) / s)];
    for (let k = 0; k < 3; k++) { if (q[k] > 32767 || q[k] < -32768) { fuera++; q[k] = CLAMP(q[k], -32768, 32767); } mn[k] = Math.min(mn[k], q[k]); mx[k] = Math.max(mx[k], q[k]); }
    dvA.setInt16(i * 8, q[0], true); dvA.setInt16(i * 8 + 2, q[1], true); dvA.setInt16(i * 8 + 4, q[2], true); dvA.setUint16(i * 8 + 6, Math.min(65535, M.F[i]), true);
    const D = M.D; const o = i * 8;
    dvB.setInt16(i * 8, CLAMP(Math.round(D[o] * 10), -32768, 32767), true); dvB.setInt16(i * 8 + 2, CLAMP(Math.round(D[o + 1] * 10), -32768, 32767), true);
    b[i * 8 + 4] = D[o + 2] & 255; b[i * 8 + 5] = D[o + 3] & 255; b[i * 8 + 6] = D[o + 4] & 255; b[i * 8 + 7] = D[o + 5] & 255;
    dvC.setUint16(i * 4, CLAMP(Math.round(D[o + 6] * 10), 0, 65535), true); dvC.setUint16(i * 4 + 2, CLAMP(Math.round(D[o + 7] * 10), 0, 65535), true);
  }
  const idx = n <= 65535 ? Uint16Array.from(M.I) : Uint32Array.from(M.I);
  return { count: n, a, b, c, idx, min: mn, max: mx, nFeat: M.ids.length, fuera };
}
