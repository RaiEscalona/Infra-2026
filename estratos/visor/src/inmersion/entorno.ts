// Entorno real alrededor del observador: edificios (huellas y alturas de las teselas que el mapa ya cargó) fusionados en una
// malla con ventanas procedurales, relieve real (AWS Terrain Tiles, terrarium) hasta ~30 km y calles con luminarias (OSM).
import type { Map as MLMap } from 'maplibre-gl';
import { proyLocal, DEG } from './motor';

export interface Edificio { ring: [number, number][]; holes?: [number, number][][]; borde?: [number, number, number, number]; h: number; base: number; uso: number /* 0 resid. 1 ofic/comercio 2 otros 3 desconocido */ }

const FUENTES_EDIF = [
  { src: 'bld-overture', layer: 'buildings', h: (p: any) => Number(p?.height ?? (p?.num_floors ? p.num_floors * 3.2 : 6.4)), b: (p: any) => Number(p?.min_height ?? 0), nombre: 'Overture Maps (data/base)' },
  { src: 'omt', layer: 'building', h: (p: any) => Number(p?.render_height ?? 6), b: (p: any) => Number(p?.render_min_height ?? 0), nombre: 'OSM · OpenFreeMap' },
];
const USO: [RegExp, number][] = [
  [/resid|apart|house|detached|terrace|dormitory/, 0],
  [/commerc|retail|office|supermarket|hotel|kiosk|civic|government|public/, 1],
  [/industr|warehouse|manufact|factory|educat|school|univers|hospital|medical|religio|church|transport|outbuild|garage|shed|roof|parking/, 2],
];

/** Recorta un anillo lon/lat al rectángulo de su tesela (Sutherland–Hodgman): las teselas traen un búfer que solapa piezas vecinas. */
function recortar(r: number[][], x0: number, y0: number, x1: number, y1: number): number[][] {
  let out = r.slice(0, -1);
  const planos: [(p: number[]) => boolean, (a: number[], b: number[]) => number[]][] = [
    [(p) => p[0] >= x0, (a, b) => [x0, a[1] + ((b[1] - a[1]) * (x0 - a[0])) / (b[0] - a[0])]],
    [(p) => p[0] <= x1, (a, b) => [x1, a[1] + ((b[1] - a[1]) * (x1 - a[0])) / (b[0] - a[0])]],
    [(p) => p[1] >= y0, (a, b) => [a[0] + ((b[0] - a[0]) * (y0 - a[1])) / (b[1] - a[1]), y0]],
    [(p) => p[1] <= y1, (a, b) => [a[0] + ((b[0] - a[0]) * (y1 - a[1])) / (b[1] - a[1]), y1]],
  ];
  for (const [den, cruce] of planos) {
    const inp = out; out = [];
    for (let i = 0; i < inp.length; i++) {
      const a = inp[(i + inp.length - 1) % inp.length], b = inp[i];
      if (den(b)) { if (!den(a)) out.push(cruce(a, b)); out.push(b); } else if (den(a)) out.push(cruce(a, b));
    }
    if (out.length < 3) return [];
  }
  return out;
}
const tileLon = (x: number, z: number) => (x / 2 ** z) * 360 - 180;
const tileLat = (y: number, z: number) => { const n = Math.PI - (2 * Math.PI * y) / 2 ** z; return (180 / Math.PI) * Math.atan(Math.sinh(n)); };

/**
 * Huellas a menos de `radio` m del punto, desde las teselas cargadas. querySourceFeatures devuelve el mismo edificio desde
 * teselas de varios zoom (las de zoom bajo vienen simplificadas: dan cuñas falsas) y partido en el borde de cada tesela con
 * búfer. Por eso: por id se conserva solo el zoom más alto disponible, cada pieza se recorta a su tesela y se descartan
 * repetidas (misma tesela, mismo id).
 */
export function edificiosDelMapa(map: MLMap, lon: number, lat: number, radio: number): { edificios: Edificio[]; fuente: string; zooms: Record<number, number> } {
  const pj = proyLocal(lon, lat);
  let mejor: { edificios: Edificio[]; fuente: string; zooms: Record<number, number> } = { edificios: [], fuente: 'sin edificios cargados', zooms: {} };
  for (const F of FUENTES_EDIF) {
    if (!map.getSource(F.src)) continue;
    let feats: any[] = [];
    try { feats = map.querySourceFeatures(F.src, { sourceLayer: F.layer }); } catch { continue; }
    // descarte barato por tesela antes de decodificar geometrías (la fuente puede traer >100 mil huellas cargadas)
    const dLon = (radio + 150) / (111320 * Math.cos(lat * DEG)), dLat = (radio + 150) / 110540;
    const cerca = new Map<string, boolean>();
    feats = feats.filter((f) => {
      if (f._x == null) return true;
      const k = `${f._z}/${f._x}/${f._y}`; let v = cerca.get(k);
      if (v === undefined) { v = tileLon(f._x, f._z) <= lon + dLon && tileLon(f._x + 1, f._z) >= lon - dLon && tileLat(f._y + 1, f._z) <= lat + dLat && tileLat(f._y, f._z) >= lat - dLat; cerca.set(k, v); }
      return v;
    });
    const grupos = new Map<string, { z: number; fs: any[] }>();
    let zMax = 0; for (const f of feats) if ((f._z ?? 0) > zMax) zMax = f._z ?? 0;
    for (const f of feats) {
      const g = f.geometry as any; if (!g) continue;
      const r0 = g.type === 'Polygon' ? g.coordinates[0] : g.type === 'MultiPolygon' ? g.coordinates[0]?.[0] : null;
      if (!r0) continue;
      const [x0, y0] = pj.xy(r0[0][0], r0[0][1]);
      if (x0 * x0 + y0 * y0 > (radio + 150) ** 2) continue;
      const z = f._z ?? 0;
      const id = F.src === 'bld-overture' ? (f.id ?? f.properties?.id) : undefined; // OSM/OpenMapTiles: ids no únicos por edificio
      if (id == null && z < zMax) continue; // sin id: solo las teselas del zoom más alto cargado
      const key = id != null ? String(id) : `${r0[0][0].toFixed(6)},${r0[0][1].toFixed(6)}`;
      const gr = grupos.get(key);
      if (!gr || z > gr.z) grupos.set(key, { z, fs: [f] }); else if (z === gr.z) gr.fs.push(f);
    }
    const out: Edificio[] = []; const zooms: Record<number, number> = {};
    for (const { z, fs } of grupos.values()) {
      const vistas = new Set<string>();
      for (const f of fs) {
        const kt = `${f._x},${f._y}`; if (vistas.has(kt)) continue; vistas.add(kt);
        const h = F.h(f.properties); if (!(h > 0.5)) continue;
        const cls = String(f.properties?.class ?? f.properties?.subtype ?? '').toLowerCase();
        const uso = cls ? (USO.find(([re]) => re.test(cls))?.[1] ?? 3) : 3;
        const g = f.geometry as any;
        const polys: number[][][][] = g.type === 'Polygon' ? [g.coordinates] : g.coordinates;
        const tx0 = tileLon(f._x, z), tx1 = tileLon(f._x + 1, z), ty1 = tileLat(f._y, z), ty0 = tileLat(f._y + 1, z);
        for (const poly of polys) {
          const rings = poly.map((r) => (f._x != null ? recortar(r, tx0, ty0, tx1, ty1) : r.slice(0, -1))).filter((r) => r.length >= 3);
          if (!rings.length || poly[0].length < 4) continue;
          const [ext, ...holes] = rings.map((r) => r.map((q) => pj.xy(q[0], q[1])));
          const [cx, cy] = ext[0]; if (cx * cx + cy * cy > (radio + 60) ** 2) continue;
          const [bx0, by0] = pj.xy(tx0, ty0), [bx1, by1] = pj.xy(tx1, ty1);
          out.push({ ring: ext, holes, borde: f._x != null ? [bx0, by0, bx1, by1] : undefined, h, base: Math.max(0, F.b(f.properties) || 0), uso });
          zooms[z] = (zooms[z] ?? 0) + 1;
        }
      }
    }
    if (out.length > mejor.edificios.length) mejor = { edificios: out, fuente: F.nombre, zooms };
  }
  return mejor; // la fuente con más edificios en el radio (Overture solo cubre el Gran Santiago)
}

/**
 * Frente antes/después (motor.antesDespues): uniforms uFrente (radio en m), uLado (+1: visible dentro del radio,
 * −1: visible fuera, 0: siempre) y uCentro (x, z del observador). frente(posMundo) descarta y devuelve el brillo del borde.
 */
export const FRENTE_GLSL = /* glsl */ `
  uniform float uFrente, uLado; uniform vec2 uCentro;
  float frente(vec3 w) {
    if (abs(uLado) < 0.5) return 0.0;
    float d = distance(w.xz, uCentro);
    if (uLado > 0.5 && d > uFrente) discard;
    if (uLado < -0.5 && d < uFrente) discard;
    return 0.35 * exp(-abs(d - uFrente) / 1.5);
  }
`;

const GLSL_COMUN = /* glsl */ `
  uniform vec3 uNiebla; uniform float uNieblaD;
  float hash13(vec3 p3) { p3 = fract(p3 * .1031); p3 += dot(p3, p3.zyx + 31.32); return fract((p3.x + p3.y) * p3.z); }
  vec3 niebla(vec3 c, float d) { return mix(c, uNiebla, 1.0 - exp(-d * uNieblaD)); }
`;

/** Probabilidad de ventana encendida por uso y hora local (estimado: perfil típico de uso residencial y de oficinas; no medido). */
export function pEncendidas(hora: number) {
  const h = ((hora % 24) + 24) % 24;
  const tabla = (pts: [number, number][]) => { for (let i = 1; i < pts.length; i++) if (h <= pts[i][0]) { const [a, pa] = pts[i - 1], [b, pb] = pts[i]; return pa + ((pb - pa) * (h - a)) / (b - a); } return pts[pts.length - 1][1]; };
  const res = tabla([[0, 0.2], [2, 0.08], [5, 0.06], [7, 0.3], [9, 0.12], [17, 0.15], [20, 0.5], [22, 0.45], [24, 0.2]]);
  const ofi = tabla([[0, 0.06], [6, 0.05], [8, 0.4], [18, 0.6], [20, 0.25], [22, 0.1], [24, 0.06]]);
  const otr = tabla([[0, 0.04], [7, 0.08], [9, 0.3], [18, 0.3], [21, 0.08], [24, 0.04]]);
  return { res, ofi, otr };
}

/** Malla fusionada de muros y techos con ventanas procedurales en el shader. */
export function mallaEdificios(THREE: any, eds: Edificio[], opc: { proyecto?: boolean } = {}) {
  const pos: number[] = [], nor: number[] = [], fa: number[] = [], uso: number[] = [];
  let seed = 0;
  for (const e of eds) {
    seed = (seed + 0.618034) % 1;
    const limpio = (r: [number, number][]) => { const q = r.slice(); if (q.length > 1 && q[0][0] === q[q.length - 1][0] && q[0][1] === q[q.length - 1][1]) q.pop(); return q; };
    const area = (r: [number, number][]) => { let A = 0; for (let i = 0; i < r.length; i++) { const [x1, y1] = r[i], [x2, y2] = r[(i + 1) % r.length]; A += x1 * y2 - x2 * y1; } return A / 2; };
    let ring = limpio(e.ring);
    if (ring.length < 3 || Math.abs(area(ring)) < 1) continue;
    if (area(ring) < 0) ring = ring.reverse();
    const holes = (e.holes ?? []).map(limpio).filter((r) => r.length >= 3 && Math.abs(area(r)) > 1).map((r) => (area(r) > 0 ? r.reverse() : r));
    const b = e.base, h = e.h, s = Math.round(seed * 251) / 251;
    const B = e.borde;
    const enBorde = (x1: number, y1: number, x2: number, y2: number) => !!B && (
      (Math.abs(x1 - B[0]) < 0.15 && Math.abs(x2 - B[0]) < 0.15) || (Math.abs(x1 - B[2]) < 0.15 && Math.abs(x2 - B[2]) < 0.15) ||
      (Math.abs(y1 - B[1]) < 0.15 && Math.abs(y2 - B[1]) < 0.15) || (Math.abs(y1 - B[3]) < 0.15 && Math.abs(y2 - B[3]) < 0.15));
    // muros: el lado derecho de cada arista es el exterior (anillo exterior antihorario, patios horarios)
    for (const r of [ring, ...holes]) {
      let u = 0;
      for (let i = 0; i < r.length; i++) {
        const [x1, y1] = r[i], [x2, y2] = r[(i + 1) % r.length];
        const L = Math.hypot(x2 - x1, y2 - y1); if (L < 0.05) continue;
        if (enBorde(x1, y1, x2, y2)) { u += L; continue; } // corte de tesela: muro interior falso
        const nx = (y2 - y1) / L, ny = -(x2 - x1) / L;
        const P = [[x1, b, -y1], [x2, b, -y2], [x2, h, -y2], [x1, b, -y1], [x2, h, -y2], [x1, h, -y1]];
        const U = [[u, b], [u + L, b], [u + L, h], [u, b], [u + L, h], [u, h]];
        for (let k = 0; k < 6; k++) { pos.push(...P[k]); nor.push(nx, 0, -ny); fa.push(U[k][0], U[k][1], s); uso.push(opc.proyecto ? 1 : e.uso); }
        u += L;
      }
    }
    try {
      const V = (r: [number, number][]) => r.map(([x, y]) => new THREE.Vector2(x, y));
      const tri = THREE.ShapeUtils.triangulateShape(V(ring), holes.map(V));
      const todos = [...ring, ...holes.flat()];
      for (const t of tri) {
        const [p0, p1, p2] = t.map((k: number) => todos[k]);
        const cw = (p1[0] - p0[0]) * (p2[1] - p0[1]) - (p1[1] - p0[1]) * (p2[0] - p0[0]) < 0;
        for (const q of cw ? [p0, p2, p1] : [p0, p1, p2]) { pos.push(q[0], h, -q[1]); nor.push(0, 1, 0); fa.push(-1, h, s); uso.push(e.uso); }
      }
    } catch { /* techo degenerado */ }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('aF', new THREE.Float32BufferAttribute(fa, 3));
  g.setAttribute('aUso', new THREE.Float32BufferAttribute(uso, 1));
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uNoche: { value: 0 }, uP: { value: new THREE.Vector3(0.3, 0.1, 0.05) }, uCielo: { value: new THREE.Color(0x1a1410) },
      uNiebla: { value: new THREE.Color(0x0b0a0c) }, uNieblaD: { value: 0.0012 }, uCrece: { value: 1 }, uProy: { value: opc.proyecto ? 1 : 0 }, uCalle: { value: new THREE.Color(0, 0, 0) },
      uFrente: { value: 0 }, uLado: { value: 0 }, uCentro: { value: new THREE.Vector2(0, 0) },
    },
    vertexShader: /* glsl */ `
      attribute vec3 aF; attribute float aUso; uniform float uCrece;
      varying vec3 vF; flat varying float vUso; flat varying float vS; varying vec3 vN; varying float vD; varying vec3 vW;
      void main() {
        vF = aF; vS = aF.z; vW = (modelMatrix * vec4(position, 1.0)).xyz; vUso = aUso; vN = normal;
        vec3 p = position; p.y *= uCrece; vF.y *= uCrece;
        vec4 mv = modelViewMatrix * vec4(p, 1.0); vD = length(mv.xyz);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      ${GLSL_COMUN}
      uniform float uNoche, uProy; uniform vec3 uP, uCielo, uCalle;
      varying vec3 vF; flat varying float vUso; flat varying float vS; varying vec3 vN; varying float vD; varying vec3 vW;
      ${FRENTE_GLSL}
      void main() {
        float bordeFrente = frente(vW);
        float ct = abs(dot(normalize(vN), normalize(cameraPosition - vW)));
        vec3 muro = vec3(0.006, 0.0065, 0.008) + uCielo * (0.08 + 0.3 * max(vN.y, 0.0));
        muro += uCalle * exp(-vF.y / 9.0) * (0.6 + 0.4 * (1.0 - abs(vN.y)));   // ámbar de las luminarias sobre la base de las fachadas
        if (uProy > 0.5) muro += vec3(0.05, 0.04, 0.09);
        vec3 c = muro;
        if (vF.x >= 0.0 && vF.y > 2.6) {
          bool ofi = vUso > 0.5 && vUso < 1.5;
          float fh = ofi ? 3.4 : 3.0, fw = ofi ? 1.8 : 3.0;
          vec2 q = vec2(vF.x / fw, vF.y / fh);
          vec2 cel = floor(q), f = fract(q);
          float wx = ofi ? 0.08 : 0.24, wy0 = ofi ? 0.12 : 0.32, wy1 = ofi ? 0.9 : 0.84;
          vec2 aa = fwidth(q) * 1.2;
          float ven = smoothstep(wx - aa.x, wx + aa.x, f.x) * smoothstep(1.0 - wx + aa.x, 1.0 - wx - aa.x, f.x)
                    * smoothstep(wy0 - aa.y, wy0 + aa.y, f.y) * smoothstep(wy1 + aa.y, wy1 - aa.y, f.y);
          float r = hash13(vec3(cel, vS * 97.0)), r2 = hash13(vec3(cel.yx + 7.3, vS * 53.0));
          float p = vUso < 0.5 ? uP.x : (ofi ? uP.y : (vUso < 2.5 ? uP.z : mix(uP.x, uP.z, 0.35)));
          if (uProy > 0.5) p = 0.55;
          float lit = step(r, p);
          vec3 tono = r2 < 0.55 ? vec3(1.0, 0.70, 0.38) : (r2 < 0.85 ? vec3(1.0, 0.84, 0.62) : (r2 < 0.95 ? vec3(0.80, 0.88, 1.0) : vec3(0.45, 0.60, 1.0)));
          if (ofi) tono = mix(tono, vec3(0.86, 0.92, 1.0), 0.6);
          float inten = (0.30 + 0.55 * hash13(vec3(cel * 1.3, vS * 31.0 + 3.1))) * uNoche;
          inten *= 0.75 + 0.25 * smoothstep(wy0, wy1, f.y);   // cortina: algo más de luz arriba
          vec3 vidrio = uCielo * mix(0.5, 0.25, ct) + vec3(0.004, 0.006, 0.010);   // Fresnel: rasante refleja el cielo
          inten *= smoothstep(0.04, 0.45, ct);
          // marco y montante central: que una ventana encendida se lea como ventana y no como un panel
          float wf = (f.x - wx) / (1.0 - 2.0 * wx);
          float mont = 1.0 - 0.75 * (1.0 - smoothstep(0.0, 0.02 + aa.x * 2.0, abs(wf - 0.5))) * (1.0 - step(1.0, fw / 2.0 * 0.0));
          float travesano = 1.0 - 0.6 * (1.0 - smoothstep(0.0, 0.02 + aa.y * 2.0, abs((f.y - wy0) / (wy1 - wy0) - 0.72)));
          inten *= mont * travesano * (0.8 + 0.2 * smoothstep(0.0, 0.5, abs(wf - 0.5) * 2.0));
          vec3 cv = mix(vidrio, tono * inten, lit);
          // a lo lejos la grilla es sub-píxel: se reemplaza por su promedio para evitar muaré
          float lejos = smoothstep(0.35, 0.9, max(aa.x, aa.y));
          vec3 prom = mix(muro, tono * 0.8 * uNoche * p + vidrio * (1.0 - p), 0.30);
          c = mix(mix(muro, cv, ven), prom, lejos);
        }
        c += vec3(0.65, 0.55, 1.0) * bordeFrente;   // frente antes/después: borde lila
        gl_FragColor = vec4(niebla(c, vD), 1.0);
        #include <colorspace_fragment>
      }`,
  });
  mat.extensions = { derivatives: true };
  const m = new THREE.Mesh(g, mat);
  m.frustumCulled = false;
  return m;
}

// ---------------------------------------------------------------- relieve (AWS Terrain Tiles, terrarium)
const TERRARIUM = 'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png';
const R_EF = 6371000 / (1 - 0.13); // radio efectivo con refracción terrestre típica (k = 0,13)

async function tileImg(z: number, x: number, y: number): Promise<ImageData | null> {
  try {
    const img = new Image(); img.crossOrigin = 'anonymous';
    img.src = TERRARIUM.replace('{z}', String(z)).replace('{x}', String(x)).replace('{y}', String(y));
    await Promise.race([img.decode(), new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), 8000))]);
    const c = document.createElement('canvas'); c.width = c.height = 256;
    const g = c.getContext('2d', { willReadFrequently: true })!; g.drawImage(img, 0, 0);
    return g.getImageData(0, 0, 256, 256);
  } catch { return null; }
}

/** Muestreador de elevación (m) por lon/lat con teselas z en una ventana n×n alrededor del punto. */
export async function elevaciones(lon: number, lat: number, z = 10, n = 3) {
  const N = 2 ** z;
  const fx = ((lon + 180) / 360) * N, fy = ((1 - Math.log(Math.tan(Math.PI / 4 + (lat * DEG) / 2)) / Math.PI) / 2) * N;
  const tx = Math.floor(fx), ty = Math.floor(fy), h = Math.floor(n / 2);
  const tiles = new Map<string, ImageData | null>();
  await Promise.all(Array.from({ length: n * n }, (_, i) => { const x = tx - h + (i % n), y = ty - h + Math.floor(i / n); return tileImg(z, x, y).then((d) => tiles.set(`${x}/${y}`, d)); }));
  const px = (X: number, Y: number) => {
    const x = Math.floor(X / 256), y = Math.floor(Y / 256), d = tiles.get(`${x}/${y}`); if (!d) return NaN;
    const i = ((Y - y * 256) * 256 + (X - x * 256)) * 4; return d.data[i] * 256 + d.data[i + 1] + d.data[i + 2] / 256 - 32768;
  };
  const ok = [...tiles.values()].some(Boolean);
  const elev = (lo: number, la: number) => {
    const X = (((lo + 180) / 360) * N) * 256 - 0.5, Y = (((1 - Math.log(Math.tan(Math.PI / 4 + (la * DEG) / 2)) / Math.PI) / 2) * N) * 256 - 0.5;
    const x0 = Math.floor(X), y0 = Math.floor(Y), u = X - x0, v = Y - y0;
    const a = px(x0, y0), b = px(x0 + 1, y0), c = px(x0, y0 + 1), d = px(x0 + 1, y0 + 1);
    return (a * (1 - u) + b * u) * (1 - v) + (c * (1 - u) + d * u) * v;
  };
  return ok ? elev : null;
}

/** Malla polar del relieve (sin la vecindad inmediata, que es plana) y horizonte del terreno por azimut (rad, 360 bins). */
export async function relieve(THREE: any, lon: number, lat: number, ojo: number, rMax = 30000, elevP?: ReturnType<typeof elevaciones>) {
  const elev = await (elevP ?? elevaciones(lon, lat, 10, 3));
  const nAz = 240, radios: number[] = [];
  for (let r = 40; r < rMax; r *= 1.075) radios.push(r);
  radios.push(rMax);
  const hor = new Float32Array(360);
  const pj = proyLocal(lon, lat);
  const e0 = elev ? elev(lon, lat) : 0;
  const pos: number[] = [];
  for (let j = 0; j < radios.length; j++) for (let i = 0; i <= nAz; i++) {
    const az = (i / nAz) * 360, r = radios[j];
    const x = r * Math.sin(az * DEG), y = r * Math.cos(az * DEG);
    let hgt = 0;
    if (elev) { const [lo, la] = pj.ll(x, y); const e = elev(lo, la); hgt = Number.isFinite(e) ? e - e0 : 0; }
    hgt = hgt * Math.min(1, Math.max(0, (r - 250) / 900)) - (r * r) / (2 * R_EF);
    pos.push(x, hgt, -y);
    if (r > 300) { const a = Math.atan2(hgt - ojo, r); const k = Math.round(az) % 360; if (a > hor[k]) hor[k] = a; }
  }
  const idx: number[] = [];
  for (let j = 0; j < radios.length - 1; j++) for (let i = 0; i < nAz; i++) {
    const a = j * (nAz + 1) + i, b = a + 1, c = a + nAz + 1, d = c + 1; idx.push(a, b, c, b, d, c);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  const mat = new THREE.ShaderMaterial({
    uniforms: { uNiebla: { value: new THREE.Color(0x0b0a0c) }, uNieblaD: { value: 0.0001 }, uCielo: { value: new THREE.Color(0x1a1410) }, uLuna: { value: new THREE.Vector4(0, 1, 0, 0) } },
    vertexShader: /* glsl */ `varying float vD; varying vec3 vN; void main(){ vN = normal; vec4 mv = modelViewMatrix * vec4(position,1.0); vD = length(mv.xyz); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: /* glsl */ `${GLSL_COMUN} uniform vec3 uCielo; uniform vec4 uLuna; varying float vD; varying vec3 vN;
      void main(){ vec3 n = normalize(vN); float luna = max(dot(n, uLuna.xyz), 0.0) * uLuna.w;
        vec3 c = vec3(0.004, 0.0045, 0.005) + uCielo * (0.05 + 0.12 * n.y) + vec3(0.55, 0.6, 0.7) * 0.03 * luna;
        gl_FragColor = vec4(niebla(c, vD * 0.25), 1.0);
        #include <colorspace_fragment>
      }`,
  });
  const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.renderOrder = -1;
  return { malla: m, horizonte: hor, ok: !!elev };
}

// ---------------------------------------------------------------- calles y luminarias (OSM · OpenFreeMap)
/** Calles cercanas como franjas de asfalto y luminarias cada ~28 m (las luminarias son ilustrativas: OSM casi no las mapea). */
export function calles(THREE: any, map: MLMap, lon: number, lat: number, radio = 380) {
  const pj = proyLocal(lon, lat);
  let feats: any[] = [];
  try { feats = map.querySourceFeatures('omt', { sourceLayer: 'transportation' }); } catch { /* sin fuente */ }
  const ANCHO: Record<string, number> = { motorway: 14, trunk: 12, primary: 11, secondary: 9, tertiary: 8, minor: 6, service: 4 };
  const pos: number[] = [], lamp: number[] = [], ejes: [number, number, number, number][] = [];
  const vistos = new Set<string>();
  for (const f of feats) {
    const cls = f.properties?.class; const w = ANCHO[cls]; if (!w) continue;
    const g = f.geometry as any; const lines: number[][][] = g.type === 'LineString' ? [g.coordinates] : g.type === 'MultiLineString' ? g.coordinates : [];
    for (const ln of lines) {
      const k = `${ln[0][0].toFixed(6)},${ln[0][1].toFixed(6)},${ln.length}`; if (vistos.has(k)) continue; vistos.add(k);
      let acc = 14;
      for (let i = 0; i < ln.length - 1; i++) {
        const [x1, y1] = pj.xy(ln[i][0], ln[i][1]), [x2, y2] = pj.xy(ln[i + 1][0], ln[i + 1][1]);
        if (Math.hypot(x1, y1) > radio && Math.hypot(x2, y2) > radio) continue;
        const L = Math.hypot(x2 - x1, y2 - y1); if (L < 0.1) continue;
        ejes.push([x1, y1, x2, y2]);
        const nx = (-(y2 - y1) / L) * w / 2, ny = ((x2 - x1) / L) * w / 2, yy = 0.03;
        pos.push(x1 + nx, yy, -(y1 + ny), x1 - nx, yy, -(y1 - ny), x2 + nx, yy, -(y2 + ny), x2 + nx, yy, -(y2 + ny), x1 - nx, yy, -(y1 - ny), x2 - nx, yy, -(y2 - ny));
        while (acc < L) { const t = acc / L; const lado = (Math.floor(acc / 28) % 2 ? 1 : -1) * 1.15; lamp.push(x1 + (x2 - x1) * t + nx * lado, 8, -(y1 + (y2 - y1) * t + ny * lado)); acc += 28; }
        acc -= L;
      }
    }
  }
  const grupo = new THREE.Group();
  const gc = new THREE.BufferGeometry(); gc.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  const matC = new THREE.ShaderMaterial({
    uniforms: { uNiebla: { value: new THREE.Color(0x0b0a0c) }, uNieblaD: { value: 0.0012 }, uLum: { value: new THREE.Color(0xffa040) }, uNoche: { value: 0 } },
    vertexShader: /* glsl */ `varying vec3 vW; varying float vD; void main(){ vW = position; vec4 mv = modelViewMatrix * vec4(position,1.0); vD = length(mv.xyz); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: /* glsl */ `${GLSL_COMUN} uniform vec3 uLum; uniform float uNoche; varying vec3 vW; varying float vD;
      void main(){ float pool = 0.5 + 0.5 * cos(6.2831 * vW.x / 28.0) * cos(6.2831 * vW.z / 28.0);
        vec3 c = vec3(0.008, 0.008, 0.009) + uLum * (0.010 + 0.022 * pool) * uNoche; gl_FragColor = vec4(niebla(c, vD), 1.0);
        #include <colorspace_fragment>
      }`,
    polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
  });
  grupo.add(new THREE.Mesh(gc, matC));
  const gl = new THREE.BufferGeometry(); gl.setAttribute('position', new THREE.Float32BufferAttribute(lamp, 3));
  const matL = new THREE.ShaderMaterial({
    uniforms: { uLum: { value: new THREE.Color(0xffa040) }, uNoche: { value: 0 }, uEsc: { value: 900 } },
    vertexShader: /* glsl */ `uniform float uEsc; varying float vD; void main(){ vec4 mv = modelViewMatrix * vec4(position,1.0); vD = length(mv.xyz); gl_PointSize = clamp(uEsc / vD, 1.5, 30.0); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: /* glsl */ `uniform vec3 uLum; uniform float uNoche; varying float vD;
      void main(){ vec2 p = gl_PointCoord - 0.5; float r = length(p) * 2.0; float a = (exp(-r * r * 12.0) + 0.22 * exp(-r * r * 3.0)) * smoothstep(1.0, 0.6, r);
        a *= uNoche * clamp(1.0 - vD / 900.0, 0.15, 1.0); if (a < 0.003) discard; gl_FragColor = vec4(uLum * a, 1.0);
        #include <colorspace_fragment>
      }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  });
  grupo.add(new THREE.Points(gl, matL));
  return { grupo, matC, matL, nLuminarias: lamp.length / 3, ejes };
}

/** Suelo base (oscuro) bajo todo. */
export function suelo(THREE: any) {
  const g = new THREE.CircleGeometry(1400, 64); g.rotateX(-Math.PI / 2);
  const mat = new THREE.ShaderMaterial({
    uniforms: { uNiebla: { value: new THREE.Color(0x0b0a0c) }, uNieblaD: { value: 0.0012 }, uCielo: { value: new THREE.Color(0x1a1410) } },
    vertexShader: /* glsl */ `varying float vD; void main(){ vec4 mv = modelViewMatrix * vec4(position,1.0); vD = length(mv.xyz); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: /* glsl */ `${GLSL_COMUN} uniform vec3 uCielo; varying float vD; void main(){ vec3 c = vec3(0.004, 0.004, 0.005) + uCielo * 0.05; gl_FragColor = vec4(niebla(c, vD), 1.0);
      #include <colorspace_fragment>
    }`,
  });
  const m = new THREE.Mesh(g, mat); m.position.y = -0.02; return m;
}
