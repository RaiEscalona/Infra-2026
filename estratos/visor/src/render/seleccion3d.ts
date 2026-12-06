// SEL · selección anclada a la malla fotorrealista (pedido de Jean 06-12, captura «seleccion-flotando»).
//
// Problema: la selección (fuente `zone`, ancla `anchor-seleccion`) y el halo de la columna de estratos son capas 2D de MapLibre:
// se dibujan sobre todo, sin prueba de profundidad y a cota 0. Con la malla de Google (que tiene volumen) la huella de un
// edificio se proyecta sobre la fachada y parece flotar a media altura; el halo y los anillos quedan pintados encima de los
// edificios y la torre de estratos nace a cota 0, dentro del edificio.
//
// Solución: con Fotorrealista y la malla entera a la vista, la selección se dibuja en esta capa custom de Three.js, que comparte
// el contexto WebGL y el buffer de profundidad del mapa (como capa3d.ts y fotorreal.ts):
//  - Edificio: contorno de la base a la cota real del suelo, aristas verticales y contorno del techo a la altura medida con
//    raycast sobre la malla (mismo criterio que calibrar.ts: suelo = percentil bajo de un anillo 4 m afuera, techo = percentil 70
//    de impactos dentro de la huella), y un relleno translúcido tenue en tinta. Estilo Grass: tinta #202124 con halo blanco.
//  - Zona o radio: el contorno muestreado cada pocos metros y apoyado en el suelo de la malla.
//  - Ambos: lo visible con prueba de profundidad y lo tapado por edificios en una segunda pasada tenue (se lee como línea
//    oculta, nunca encima de la fachada a plena opacidad).
//  - Columna de estratos: con un edificio, la torre nace del techo medido; el halo y los anillos 2D se ocultan (el panel ya
//    muestra los datos). Con una zona, se ocultan el halo y los anillos (también flotaban sobre los edificios).
// Las capas 2D (`zone-*`, `col-halo-glow`, `col-sub*`) no se quitan: solo se les baja la opacidad a 0 mientras esta capa dibuja
// y se restauran al apagar Fotorrealista o limpiar la selección. Sin Fotorrealista nada cambia.
import type { Map as MLMap } from 'maplibre-gl';
import { fotorrealActivo, fotorrealPermitido, type Fotorreal } from './fotorreal';

type XZ = [number, number];
type Seg = [number[], number[]];
const ID = 'seleccion-3d';
const TINTA = '#202124', HALO = '#ffffff';

/** Capas 2D que se apagan (opacidad 0) mientras la selección se dibuja en 3D. [capa, propiedad]. */
const CAPAS_ZONA: [string, string][] = [['zone-fill', 'fill-opacity'], ['zone-halo', 'line-opacity'], ['zone-line', 'line-opacity']];
const CAPAS_HALO_COL: [string, string][] = [['col-halo-glow', 'circle-opacity'], ['col-sub', 'fill-opacity'], ['col-sub-l', 'line-opacity']];
const CAPAS_TORRE = ['col', 'col-hl'];

// ---------------------------------------------------------------- geometría plana (metros locales x, z)
function areaF(a: XZ[]) { let s = 0; for (let i = 0; i < a.length; i++) { const p = a[i], q = a[(i + 1) % a.length]; s += p[0] * q[1] - q[0] * p[1]; } return s / 2; }
function dentro(p: XZ, a: XZ[]) {
  let c = false;
  for (let i = 0, j = a.length - 1; i < a.length; j = i++) {
    const [xi, yi] = a[i], [xj, yj] = a[j];
    if ((yi > p[1]) !== (yj > p[1]) && p[0] < ((xj - xi) * (p[1] - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
}
/** Desplaza un anillo d m hacia afuera (d > 0) o adentro (d < 0), con inglete acotado. Independiente de la orientación. */
function desplazar(a: XZ[], d: number): XZ[] {
  const s = areaF(a) > 0 ? 1 : -1, n = a.length, r: XZ[] = [];
  const nrm = (v: XZ): XZ => { const l = Math.hypot(v[0], v[1]) || 1; return [v[0] / l, v[1] / l]; };
  for (let i = 0; i < n; i++) {
    const p0 = a[(i - 1 + n) % n], p1 = a[i], p2 = a[(i + 1) % n];
    const e1 = nrm([p1[0] - p0[0], p1[1] - p0[1]]), e2 = nrm([p2[0] - p1[0], p2[1] - p1[1]]);
    const n1: XZ = [e1[1] * s, -e1[0] * s], n2: XZ = [e2[1] * s, -e2[0] * s];
    let m: XZ = [n1[0] + n2[0], n1[1] + n2[1]]; const ml = Math.hypot(m[0], m[1]) || 1; m = [m[0] / ml, m[1] / ml];
    const k = Math.min(2.5, 1 / Math.max(0.3, m[0] * n1[0] + m[1] * n1[1]));
    r.push([p1[0] + m[0] * d * k, p1[1] + m[1] * d * k]);
  }
  return r;
}
/** Quita el cierre repetido, vértices duplicados (< 0,2 m) y colineales. */
function limpiar(a: XZ[]): XZ[] {
  let r = a.slice(); if (r.length > 1 && Math.hypot(r[0][0] - r[r.length - 1][0], r[0][1] - r[r.length - 1][1]) < 0.2) r.pop();
  r = r.filter((p, i) => { const q = r[(i - 1 + r.length) % r.length]; return i === 0 || Math.hypot(p[0] - q[0], p[1] - q[1]) >= 0.2; });
  return r.filter((p, i) => {
    const a0 = r[(i - 1 + r.length) % r.length], a1 = r[(i + 1) % r.length];
    const cr = (p[0] - a0[0]) * (a1[1] - p[1]) - (p[1] - a0[1]) * (a1[0] - p[0]);
    return Math.abs(cr) > 0.05 * Math.hypot(p[0] - a0[0], p[1] - a0[1]) * Math.hypot(a1[0] - p[0], a1[1] - p[1]) || r.length <= 3;
  });
}
/** Puntos sobre el anillo cada `paso` m (incluye los vértices). */
function densificar(a: XZ[], paso: number): XZ[] {
  const out: XZ[] = [];
  for (let i = 0; i < a.length; i++) {
    const A = a[i], B = a[(i + 1) % a.length]; const L = Math.hypot(B[0] - A[0], B[1] - A[1]); const n = Math.max(1, Math.ceil(L / paso));
    for (let k = 0; k < n; k++) out.push([A[0] + ((B[0] - A[0]) * k) / n, A[1] + ((B[1] - A[1]) * k) / n]);
  }
  return out;
}
const perimetro = (a: XZ[]) => a.reduce((s, p, i) => { const q = a[(i + 1) % a.length]; return s + Math.hypot(q[0] - p[0], q[1] - p[1]); }, 0);
const pct = (v: number[], p: number) => { const s = [...v].sort((x, y) => x - y); return s.length ? s[Math.min(s.length - 1, Math.floor(s.length * p))] : NaN; };

/** Anillos exteriores (lon/lat) de un Feature/FeatureCollection con Polygon o MultiPolygon. */
function anillosDe(d: any): { anillos: [number, number][][]; props: any } | null {
  const f = d?.type === 'FeatureCollection' ? d.features?.find((x: any) => /Polygon/.test(x?.geometry?.type ?? '')) : d?.type === 'Feature' ? d : null;
  const g = f?.geometry; if (!g) return null;
  const anillos = g.type === 'Polygon' ? [g.coordinates[0]] : g.type === 'MultiPolygon' ? g.coordinates.map((p: any) => p[0]) : [];
  return anillos.length ? { anillos, props: f.properties ?? {} } : null;
}

// ---------------------------------------------------------------- material de línea gruesa en pantalla con profundidad
const VERT = `
attribute vec3 aB; attribute vec2 aK;
uniform vec2 uRes; uniform float uW; uniform float uSesgo;
void main() {
  vec4 cA = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  vec4 cB = projectionMatrix * modelViewMatrix * vec4(aB, 1.0);
  if (cA.w <= 0.0 || cB.w <= 0.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  vec2 sA = cA.xy / cA.w * uRes * 0.5, sB = cB.xy / cB.w * uRes * 0.5;
  vec2 d = sB - sA; float L = length(d); d = L > 1e-4 ? d / L : vec2(1.0, 0.0);
  vec2 n = vec2(-d.y, d.x);
  vec4 c = aK.x < 0.5 ? cA : cB;
  vec2 off = (n * aK.y + d * (aK.x * 2.0 - 1.0)) * uW * 0.5;
  c.xy += off / (uRes * 0.5) * c.w;
  c.z -= uSesgo * c.w;
  gl_Position = c;
}`;
const FRAG = `uniform vec3 uColor; uniform float uOpac; void main() { gl_FragColor = vec4(uColor, uOpac); }`;

interface Partes { lineas: { geo: any; mats: any[] }[]; relleno: any[]; medida: Medida }
interface Medida { suelo: number; techo: number | null; ok: boolean; impactos: number }

export interface Seleccion3d { estado(): Record<string, unknown>; }

export function instalarSeleccion3d(map: MLMap): Seleccion3d {
  let fr: Fotorreal | null = null, pidiendo = false;
  let datos: { anillos: [number, number][][]; props: any } | null = null;
  let edificio = false;
  let THREE: any = null, renderer: any = null, glActual: any = null;
  let escena: any = null, camara: any = null, grupo: any = null, partes: Partes | null = null;
  let anclaGeo: string = '', version = 0, versionGeo = -1;
  // Marco de la malla al medir (local ← ECEF de las teselas). La malla se re-ancla (fr.anclar al alejarse > 1,5 km) y se
  // recalibra (_calibrar mueve el suelo hasta ±15 m) DESPUÉS de medir: si la caja quedara en coordenadas fijas, quedaría a
  // otra cota que la malla y se correría con el ángulo de la cámara (paralaje, capturas jean/contorno-desplazado-*).
  // Por eso en cada cuadro la caja se lleva al marco ACTUAL de la malla: grupo.matrix = marcoAhora · marcoAlMedir⁻¹.
  let marcoInv: any = null;
  let activo = false;   // esta capa está dibujando (y las 2D están apagadas)
  const originales = new Map<string, any>();
  let offsetTorre: number | null = null;
  let medirPend = 0, ultMedida = 0;
  const stats = { ms: 0, rayos: 0, mediciones: 0 };

  const pedirFr = () => {
    if (fr || pidiendo) return; const p = fotorrealActivo(); if (!p) return;
    pidiendo = true;
    p.then((f) => { fr = f; THREE = f.THREE; f.alCambiar(() => { programarMedida(300); map.triggerRepaint(); }); map.triggerRepaint(); }).catch(() => { /* sin malla */ }).finally(() => { pidiendo = false; });
  };
  const mallaEntera = () => fotorrealPermitido() && !!(map as any).__mallaEntera && !(window as any).__visor?.mapaPausado;

  // ---- 2D: apagar / restaurar con la opacidad (la visibilidad la manejan el shell y sector2050; no se pisa)
  const guardar = (id: string, prop: string) => { const k = `${id}|${prop}`; if (!originales.has(k) && map.getLayer(id)) originales.set(k, map.getPaintProperty(id, prop)); };
  const poner = (id: string, prop: string, v: any) => { try { if (map.getLayer(id)) map.setPaintProperty(id, prop, v); } catch { /* estilo cargando */ } };
  const restaurar = (id: string, prop: string) => { const k = `${id}|${prop}`; if (originales.has(k)) poner(id, prop, originales.get(k)); };
  function aplicar2D() {
    const on = activo && !!datos;
    for (const [id, p] of [...CAPAS_ZONA, ...CAPAS_HALO_COL]) { if (on) { guardar(id, p); poner(id, p, 0); } else restaurar(id, p); }
    const off = on && edificio && partes?.medida.techo != null ? Math.max(0, partes.medida.techo) : on && partes ? Math.max(0, partes.medida.suelo) : null;
    if (off !== offsetTorre) {
      offsetTorre = off;
      for (const id of CAPAS_TORRE) {
        guardar(id, 'fill-extrusion-base'); guardar(id, 'fill-extrusion-height');
        if (off == null || off < 0.2) { restaurar(id, 'fill-extrusion-base'); restaurar(id, 'fill-extrusion-height'); }
        else { poner(id, 'fill-extrusion-base', ['+', ['get', 'b'], off]); poner(id, 'fill-extrusion-height', ['+', ['get', 'h'], off]); }
      }
    }
  }
  let aplicarPend = false;
  const programarAplicar = () => { if (aplicarPend) return; aplicarPend = true; setTimeout(() => { aplicarPend = false; aplicar2D(); }, 0); };

  // ---- medición sobre la malla (raycast vertical: el primer impacto es el techo o el suelo descubierto)
  function techoEn(x: number, z: number): number | null { stats.rayos++; return fr!.alturaEn(x, z, 'techo'); }
  function medirEdificio(rs: XZ[][]): Medida {
    const fuera: number[] = [], dentroH: number[] = [];
    for (const r of rs) {
      const per = perimetro(r);
      for (const q of densificar(desplazar(r, 4), Math.max(2.5, perimetro(desplazar(r, 4)) / 40))) { const y = techoEn(q[0], q[1]); if (y != null) fuera.push(y); }
      // interiores: grilla dentro de la huella retranqueada 1,5 m (o la huella si es muy chica), máximo ~30 puntos
      const ad = desplazar(r, -1.5); const base = Math.abs(areaF(ad)) > 4 && Math.sign(areaF(ad)) === Math.sign(areaF(r)) ? ad : r;
      let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity; for (const [x, z] of base) { a = Math.min(a, x); b = Math.min(b, z); c = Math.max(c, x); d = Math.max(d, z); }
      const paso = Math.max(1.5, Math.sqrt(((c - a) * (d - b)) / 30)); void per;
      for (let z = b + paso / 2; z < d; z += paso) for (let x = a + paso / 2; x < c; x += paso) if (dentro([x, z], base)) { const y = techoEn(x, z); if (y != null) dentroH.push(y); }
    }
    let suelo = fuera.length >= 4 ? pct(fuera, 0.15) : NaN;
    if (!Number.isFinite(suelo)) { const cx = rs[0].reduce((s, p) => s + p[0], 0) / rs[0].length, cz = rs[0].reduce((s, p) => s + p[1], 0) / rs[0].length; suelo = fr!.alturaEn(cx, cz, 'suelo') ?? 0; }
    // techo: el percentil 70 de lo que está claramente sobre el suelo (si la huella del dato cae en parte sobre la calle, esos puntos no cuentan)
    const altos = dentroH.filter((y) => y - suelo > 2.5);
    const techo = altos.length >= Math.max(2, dentroH.length * 0.3) ? pct(altos, 0.7) : null;   // p70: en un techo con niveles la línea queda sobre casi todo
    return { suelo, techo, ok: fuera.length >= 4 && techo != null, impactos: fuera.length + dentroH.length };
  }
  /** Cota del suelo a lo largo de un anillo de zona: mínimo de 3 rayos por muestra y percentil bajo móvil (los techos que
   *  cruza el contorno no lo levantan). Sin impactos: la cota vecina o la mediana. */
  function sueloAnillo(pts: XZ[]): number[] {
    const crudo = pts.map(([x, z], i) => {
      const A = pts[(i - 1 + pts.length) % pts.length], B = pts[(i + 1) % pts.length];
      let nx = -(B[1] - A[1]), nz = B[0] - A[0]; const l = Math.hypot(nx, nz) || 1; nx /= l; nz /= l;
      const ys = [techoEn(x, z), techoEn(x + nx * 4, z + nz * 4), techoEn(x - nx * 4, z - nz * 4), techoEn(x + nx * 9, z + nz * 9), techoEn(x - nx * 9, z - nz * 9)].filter((y): y is number => y != null);
      return ys.length ? Math.min(...ys) : null;
    });
    const validos = crudo.filter((y): y is number => y != null); const med = validos.length ? pct(validos, 0.3) : 0;
    // ventana corta (±5 muestras, p25) acotada por una larga (±25, p10 + 3 m): un tramo que corre sobre una fila de techos no sube
    const ven = (i: number, W: number, p: number) => { const v: number[] = []; for (let k = -W; k <= W; k++) { const y = crudo[(i + k + crudo.length * 60) % crudo.length]; if (y != null) v.push(y); } return v.length ? pct(v, p) : med; };
    return crudo.map((_, i) => Math.min(ven(i, 5, 0.25), ven(i, 25, 0.1) + 3));
  }

  // ---- construcción de la geometría
  function cinta(segs: Seg[]) {
    const pos: number[] = [], otro: number[] = [], k: number[] = [], idx: number[] = [];
    let n = 0;
    for (const [A, B] of segs) {
      for (const [e, s] of [[0, -1], [0, 1], [1, 1], [1, -1]] as const) { pos.push(...A); otro.push(...B); k.push(e, s); }
      idx.push(n, n + 1, n + 2, n, n + 2, n + 3); n += 4;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aB', new THREE.Float32BufferAttribute(otro, 3));
    g.setAttribute('aK', new THREE.Float32BufferAttribute(k, 2)); g.setIndex(idx);
    return g;
  }
  function matLinea(color: string, w: number, opac: number, oculto: boolean, orden: number) {
    const m = new THREE.ShaderMaterial({
      vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, depthTest: true, side: THREE.DoubleSide,
      depthFunc: oculto ? THREE.GreaterDepth : THREE.LessEqualDepth,
      uniforms: { uRes: { value: new THREE.Vector2(1, 1) }, uW: { value: w }, uSesgo: { value: oculto ? 0 : 0.00002 }, uColor: { value: new THREE.Color(color) }, uOpac: { value: opac } },
    });
    (m as any).userData = { w, orden }; return m;
  }
  function liberar() {
    if (!partes) return;
    for (const l of partes.lineas) { l.geo.dispose(); for (const m of l.mats) m.dispose(); }
    for (const o of partes.relleno) { o.geometry.dispose(); o.material.dispose(); }
    if (grupo) { escena.remove(grupo); grupo = null; }
    partes = null;
  }
  function construir() {
    liberar(); if (!datos || !fr || !THREE) return;
    const t0 = performance.now();
    const rs = datos.anillos.map((r) => limpiar(r.map((ll) => fr!.local(ll as [number, number])))).filter((r) => r.length >= 3);
    if (!rs.length) return;
    fr.tiles.group.updateMatrixWorld(true);
    marcoInv = fr.tiles.group.matrixWorld.clone().invert();
    grupo = new THREE.Group(); grupo.matrixAutoUpdate = false; escena.add(grupo);
    const lineas: Partes['lineas'] = [], relleno: any[] = [];
    const agregarLineas = (segs: Seg[], opOculto: number) => {
      if (!segs.length) return;
      const geo = cinta(segs);
      // orden: lo oculto primero (tenue), después lo visible; halo debajo de la tinta
      const mats = [matLinea(HALO, 5.5, opOculto * 0.7, true, 1), matLinea(TINTA, 2.5, opOculto, true, 2), matLinea(HALO, 5.5, 0.95, false, 5), matLinea(TINTA, 2.5, 1, false, 6)];
      for (const m of mats) { const me = new THREE.Mesh(geo, m); me.frustumCulled = false; me.renderOrder = m.userData.orden; grupo.add(me); }
      lineas.push({ geo, mats });
    };
    let medida: Medida;
    if (edificio) {
      medida = medirEdificio(rs);
      const hDato = Number(datos.props?.altura_m ?? datos.props?.render_height ?? datos.props?.height ?? NaN);
      const g = medida.suelo, techo = medida.techo ?? (Number.isFinite(hDato) && hDato > 0 ? g + hDato : g + 9);
      const yB = g + 0.35, yT = techo + 0.3;
      const segs: Seg[] = [];
      for (const r of rs) {
        const ro = desplazar(r, 0.35);   // un poco afuera de la huella: la línea no se hunde en la fachada
        for (let i = 0; i < ro.length; i++) {
          const A = ro[i], B = ro[(i + 1) % ro.length];
          segs.push([[A[0], yB, A[1]], [B[0], yB, B[1]]], [[A[0], yT, A[1]], [B[0], yT, B[1]]]);
          // arista vertical solo en las esquinas reales (giro > 25°)
          const P = ro[(i - 1 + ro.length) % ro.length];
          const a1 = Math.atan2(A[1] - P[1], A[0] - P[0]), a2 = Math.atan2(B[1] - A[1], B[0] - A[0]);
          let dg = Math.abs(a2 - a1); if (dg > Math.PI) dg = 2 * Math.PI - dg;
          if (dg > (25 * Math.PI) / 180) segs.push([[A[0], yB, A[1]], [A[0], yT, A[1]]]);
        }
        // relleno tenue en tinta: muros (0,5 m afuera) y tapa
        const rw = desplazar(r, 0.5); const p: number[] = [];
        for (let i = 0; i < rw.length; i++) { const A = rw[i], B = rw[(i + 1) % rw.length];
          p.push(A[0], g, A[1], B[0], g, B[1], B[0], techo + 0.15, B[1], A[0], g, A[1], B[0], techo + 0.15, B[1], A[0], techo + 0.15, A[1]); }
        const tri = THREE.ShapeUtils.triangulateShape(rw.map(([x, z]) => new THREE.Vector2(x, z)), []);
        for (const [a, b, c] of tri) for (const v of [a, b, c]) p.push(rw[v][0], techo + 0.15, rw[v][1]);
        const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
        const mat = new THREE.MeshBasicMaterial({ color: TINTA, transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false });
        mat.polygonOffset = true; mat.polygonOffsetFactor = -2; mat.polygonOffsetUnits = -4;
        const me = new THREE.Mesh(geo, mat); me.frustumCulled = false; me.renderOrder = 3; grupo.add(me); relleno.push(me);
      }
      agregarLineas(segs, 0.38);
    } else {
      // zona o radio: contorno muestreado (≤ 300 muestras en total) apoyado en el suelo de la malla
      const perTot = rs.reduce((s, r) => s + perimetro(r), 0); const paso = Math.max(5, perTot / 300);
      const segs: Seg[] = []; const suelos: number[] = [];
      for (const r of rs) {
        const pts = densificar(r, paso); const ys = sueloAnillo(pts); suelos.push(...ys);
        for (let i = 0; i < pts.length; i++) { const j = (i + 1) % pts.length; segs.push([[pts[i][0], ys[i] + 0.5, pts[i][1]], [pts[j][0], ys[j] + 0.5, pts[j][1]]]); }
      }
      medida = { suelo: suelos.length ? pct(suelos, 0.5) : 0, techo: null, ok: suelos.length > 0, impactos: suelos.length };
      agregarLineas(segs, 0.5);
    }
    partes = { lineas, relleno, medida };
    anclaGeo = fr.ancla.join(); versionGeo = version; ultMedida = performance.now();
    stats.ms = Math.round(performance.now() - t0); stats.mediciones++;
    programarAplicar(); map.triggerRepaint();
  }
  function programarMedida(ms: number) {
    if (!datos) return; clearTimeout(medirPend);
    medirPend = setTimeout(() => { if (datos && activo) { version++; map.triggerRepaint(); } }, ms) as any;
  }

  // ---- capa custom
  const M = () => new THREE.Matrix4();
  let MVP: any = null, MM: any = null;
  const capa: any = {
    id: ID, type: 'custom', renderingMode: '3d',
    onAdd(_m: MLMap, gl: WebGL2RenderingContext) { if (THREE) crear(gl); },
    render(gl: WebGL2RenderingContext, args: any) {
      if (!fr) pedirFr();
      // zona o radio en vista cenital (< 25°): queda el contorno 2D (sin inclinación el desfase vertical no se nota) y esta capa
      // no dibuja; pendiente: en cenital la cinta 3D de zona no aparecía en las capturas de SEL (06-12)
      const quiere = !!datos && !!fr && mallaEntera() && (edificio || map.getPitch() >= 25);
      if (quiere !== activo) { activo = quiere; programarAplicar(); if (!quiere) liberar(); }
      if (!activo || !THREE) return;
      if (!renderer || glActual !== gl) crear(gl);
      if (!partes || versionGeo !== version || anclaGeo !== fr!.ancla.join()) construir();
      if (!partes) return;
      MVP ??= M(); MM ??= M();
      const tr = (map as any).transform;
      const principal = args?.defaultProjectionData?.mainMatrix ?? args?.modelViewProjectionMatrix ?? args;
      MVP.fromArray(principal).multiply(MM.fromArray(tr.getMatrixForModel(fr!.ancla, 0)));
      camara.projectionMatrix.copy(MVP); camara.projectionMatrixInverse.copy(MVP).invert();
      // misma transformación que la malla en este cuadro (fr.ancla + getMatrixForModel arriba, y su marco vigente aquí)
      if (grupo && marcoInv) { grupo.matrix.multiplyMatrices(fr!.tiles.group.matrixWorld, marcoInv); grupo.matrixWorldNeedsUpdate = true; }
      const dpr = (map as any).getPixelRatio?.() ?? devicePixelRatio;
      for (const l of partes.lineas) for (const m of l.mats) { m.uniforms.uRes.value.set(gl.drawingBufferWidth, gl.drawingBufferHeight); m.uniforms.uW.value = m.userData.w * dpr; }
      renderer.resetState();
      renderer.render(escena, camara);
    },
    onRemove() { try { renderer?.dispose(); } catch { /* */ } renderer = null; glActual = null; },
  };
  function crear(gl: any) {
    try { renderer?.dispose(); } catch { /* */ }
    renderer = new THREE.WebGLRenderer({ canvas: map.getCanvas(), context: gl, antialias: true });
    renderer.autoClear = false; glActual = gl;
    escena ??= new THREE.Scene();
    if (!camara) { camara = new THREE.Camera(); camara.matrixAutoUpdate = false; camara.matrixWorldAutoUpdate = false; }
  }
  /** Siempre encima de la malla (y de la capa NETEO): si quedara debajo, la malla taparía también la pasada de lo oculto. */
  function agregar() {
    try {
      if (!map.style) return;
      if (!map.getLayer(ID)) { map.addLayer(capa); return; }
      const orden: string[] = (map as any).getLayersOrder?.() ?? [];
      const i = orden.indexOf(ID), j = orden.indexOf('fotorreal-3d');
      if (j > i || orden.slice(i + 1).some((x) => x.startsWith('neteo-3d'))) map.moveLayer(ID);
    } catch { /* estilo cargando */ }
  }

  // ---- escuchar la fuente `zone` (la escriben main.ts y el shell): se envuelve su setData
  function envolver() {
    const s: any = map.getSource('zone'); if (!s || s.__sel3d) return;
    const orig = s.setData.bind(s);
    s.setData = (d: any, ...r: any[]) => { const out = orig(d, ...r); alZona(d); return out; };
    s.__sel3d = true;
  }
  function alZona(d: any) {
    const nd = anillosDe(d);
    datos = nd; edificio = !!nd?.props?._edificio; version++;
    if (!datos) liberar(); else pedirFr();
    programarAplicar(); agregar(); map.triggerRepaint();
  }
  envolver(); agregar();
  map.on('styledata', () => { envolver(); });
  const alRestaurar = () => { renderer = null; glActual = null; setTimeout(agregar, 0); };
  map.on('webglcontextrestored', alRestaurar); map.on('style.load', alRestaurar);
  // al quedar quieto el mapa (llegaron teselas más finas) se vuelve a medir, como mucho cada 1,5 s y solo con selección
  map.on('idle', () => { if (datos && activo && performance.now() - ultMedida > 1500) programarMedida(50); });
  setInterval(() => { if (datos) agregar(); }, 1500);

  const api: Seleccion3d = {
    estado: () => ({ activo, edificio, hayDatos: !!datos, medida: partes?.medida ?? null, offsetTorre, llamadas: renderer?.info?.render?.calls ?? null, triangulos: renderer?.info?.render?.triangles ?? null, ...stats }),
  };
  (window as any).__sel3d = api;
  return api;
}
