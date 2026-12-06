// NETEO · V3 (agente E · inmersión NETEO). «Mirar desde aquí»: el antes y el después a 1,7 m, de día, en la vereda.
// Usa el motor de src/inmersion (entrarInmersion + su frente antes/después) y las instancias compartidas de D
// (vegetacion.ts y fachadas.ts). Las cifras de abajo salen del resultado del motor NETEO (Metrica con p10–p90 y confianza),
// del paquete de accesibilidad de H y, el GVI, de esta misma vista (método de Li et al. 2015 sobre el render).
import type { Contexto, Seleccion } from '../contrato';
import type { EscenaNeteo, Metrica, P } from './motor/tipos';
import { entrarInmersion, dirAltAz, easeInOut, cargarThree, type EscenaInmersion } from '../../inmersion/motor';
import { edificiosDelMapa, calles as callesMapa, FRENTE_GLSL } from '../../inmersion/entorno';
import { sunPosition } from '../../geo';
import { utmALonLat } from './capa3d';
import { instancias as instVeg, especie, type AMundo } from './vegetacion';
import { instancias as instFach } from './fachadas';
import { resumenPaquetes } from './motor/accesibilidad';
import { cifrasPlanDatos } from './panel';
import { leerPixelesAsync } from '../../render/lectura_async';
import { barraProgreso } from '../../render/barra';
import { edificiosCeldas } from '../../render/entorno_celdas';
import { sueloSatelital, mallaEdificiosPro } from '../../render/fotorreal_procedural';

// ---------------------------------------------------------------- parámetros
const FECHA_SOL = new Date('2027-01-21T18:00:00Z');   // 21 de enero, 15:00 hora de verano de Chile (UTC−3): la hora de la sombra de H
const ETIQ_FECHA = '21 ene · 15:00';
const OJO = 1.7;
const DUR_ONDA = 4, DUR_RECOGER = 1.5, DUR_RIEL = 20;
const CONF: Record<string, string> = { medido: '●', modelado: '◐', estimado: '○' };
const LILA = '#a78bfa';

type Estado = 'antes' | 'despues';
/** Escenas precalculadas con carpeta en data/neteo/escenas (las en vivo no la tienen). */
const ESCENAS_DATA = new Set(['m1-cerro-navia', 'm2-ifc', 'm3-eriazo', 'm3-eriazo-pudahuel', 'stgo-centro']);
interface ArgsC { escena?: EscenaNeteo | null; base?: EscenaNeteo | null; variante?: 'A' | 'B'; alternativa?: string; metricas?: Record<string, Metrica>; rapido?: boolean }

// ---------------------------------------------------------------- utilidades geométricas (metros locales de la escena)
const centroide = (a: P[]): P => { let x = 0, y = 0; for (const p of a) { x += p[0]; y += p[1]; } return [x / a.length, y / a.length]; };
function dentro(p: P, a: P[]) { let c = false; for (let i = 0, j = a.length - 1; i < a.length; j = i++) { const [xi, yi] = a[i], [xj, yj] = a[j]; if ((yi > p[1]) !== (yj > p[1]) && p[0] < ((xj - xi) * (p[1] - yi)) / (yj - yi) + xi) c = !c; } return c; }
const limpio = (r: P[]) => { const q = r.slice(); if (q.length > 1 && q[0][0] === q[q.length - 1][0] && q[0][1] === q[q.length - 1][1]) q.pop(); return q; };
const areaF = (r: P[]) => { let A = 0; for (let i = 0; i < r.length; i++) { const [x1, y1] = r[i], [x2, y2] = r[(i + 1) % r.length]; A += x1 * y2 - x2 * y1; } return A / 2; };
const azDe = (dx: number, dy: number) => ((Math.atan2(dx, dy) * 180) / Math.PI + 360) % 360;
const angDif = (a: number, b: number) => ((b - a + 540) % 360) - 180;
const hash = (n: number) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
const fmt = (v: number, d = 1) => v.toLocaleString('es-CL', { minimumFractionDigits: d, maximumFractionDigits: d });
const signo = (v: number, d = 2) => `${v > 0 ? '+' : v < 0 ? '−' : '±'}${fmt(Math.abs(v), d)}`;

/** Dónde se para la persona: en una vereda de la escena, mirando a lo largo de ella hacia el mayor volumen intervenido. */
function elegirObservador(esc: EscenaNeteo) {
  const pesos: { c: P; w: number }[] = [];
  for (const b of esc.edificios) {
    const n = b.intervenciones?.length ?? 0; if (!n) continue;
    // lo estructural pesa más que los árboles: fachadas verdes y brise-soleil, luego techos verdes, al final FV y techo frío
    const w = b.intervenciones!.reduce((a, i) => a + (i.elemento === 'fachada' ? 3 : /verde|biosolar|parque|sedum|pradera|habitat/.test(i.tipo) ? 2.5 : 1), 0);
    pesos.push({ c: centroide(limpio(b.huella[0])), w });
  }
  for (const v of esc.vegetacion ?? []) if (!v.existente && v.tipo !== 'arbol_existente') pesos.push({ c: v.pos, w: 0.15 });
  const veredas: any[] = (esc as any).veredas ?? [];
  let mejor: { p: P; dir: P; n: P; score: number; largo: number; calle: string } | null = null;
  // R1: copas altas en una grilla de 8 m (antes se filtraba toda la vegetación por cada vereda y se recorría por cada paso:
  // en m1 eran ~700 ms de hilo bloqueado justo después del clic)
  const altasG = new Map<string, { pos: P; r: number }[]>();
  for (const q of esc.vegetacion ?? []) if ((q.altura_m ?? 0) > 0.6) {
    const r = Math.max(2.2, (q.radio_copa_m ?? 1.5) + 0.6); const k = `${Math.floor(q.pos[0] / 8)},${Math.floor(q.pos[1] / 8)}`;
    (altasG.get(k) ?? altasG.set(k, []).get(k)!).push({ pos: q.pos, r });
  }
  const bajoCopa = (p: P) => {
    const gx = Math.floor(p[0] / 8), gy = Math.floor(p[1] / 8);
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const q of altasG.get(`${gx + i},${gy + j}`) ?? []) if (Math.hypot(q.pos[0] - p[0], q.pos[1] - p[1]) < q.r) return true;
    return false;
  };
  for (const v of veredas) {
    const e: P[] = v.eje; if (!e || e.length < 2) continue;
    const a = e[0], b = e[e.length - 1]; const L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 18) continue;
    const t: P = [(b[0] - a[0]) / L, (b[1] - a[1]) / L];
    const pc = centroide(limpio(v.poligono?.[0] ?? [a, b])); const mid: P = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    let n: P = [-t[1], t[0]]; if ((pc[0] - mid[0]) * n[0] + (pc[1] - mid[1]) * n[1] < 0) n = [-n[0], -n[1]];
    const w = (v.ancho_m ?? 1.8) / 2;
    for (const sgn of [1, -1]) {
      const dir: P = [t[0] * sgn, t[1] * sgn];
      const ini = sgn > 0 ? a : b;
      // primer punto sin copa encima (que la persona no quede dentro de un árbol)
      let s0 = Math.min(6, L * 0.15), p: P = [0, 0];
      for (; s0 < L * 0.5; s0 += 1.5) {
        p = [ini[0] + dir[0] * s0 + n[0] * w, ini[1] + dir[1] * s0 + n[1] * w];
        if (!bajoCopa(p)) break;
      }
      const ade: P = [p[0] + dir[0] * 16, p[1] + dir[1] * 16];
      let sc = 0;
      for (const q of pesos) { const d = Math.hypot(q.c[0] - ade[0], q.c[1] - ade[1]); sc += q.w * Math.exp(-d / 16); }
      sc *= Math.min(1, (L - s0) / 30);
      if (!mejor || sc > mejor.score) mejor = { p, dir, n, score: sc, largo: L - s0, calle: v.calle ?? '' };
    }
  }
  if (!mejor) { // sin veredas: el borde de calle más cercano al centro
    const c = esc.calles[0]?.eje ?? [[0, 0], [1, 0]];
    const d: P = [c[1][0] - c[0][0], c[1][1] - c[0][1]]; const L = Math.hypot(d[0], d[1]) || 1;
    mejor = { p: c[0], dir: [d[0] / L, d[1] / L], n: [-d[1] / L, d[0] / L], score: 0, largo: L, calle: esc.calles[0]?.nombre ?? '' };
  }
  return mejor;
}

// ---------------------------------------------------------------- frente antes/después sobre los materiales de D
const DECL_V = /* glsl */ `uniform float uFrente, uLado; uniform vec2 uCentro; varying vec3 vWFr; varying float vExFr;`;
const ESCALA_FRENTE = /* glsl */ `
  { float ddF = distance(vWFr.xz, uCentro) + 4.0; float kF = 1.0;
    if (vExFr < 0.5) { if (uLado > 0.5) kF = smoothstep(0.0, 7.0, uFrente - ddF); else if (uLado < -0.5) kF = smoothstep(0.0, 4.0, ddF - uFrente); }
    kF = kF * (1.0 + 0.22 * sin(kF * 3.14159));   // brote con un leve sobrepaso
    transformed *= kF; }`;
const GLSL_Q = /* glsl */ `
  // retardo por altura: las fachadas se visten piso por piso y los techos llegan al final
  vec3 neteoQ(vec3 w) { vec2 d = w.xz - uCentro; float L = length(d); vec2 q = uCentro + (L > 1e-3 ? d / L : vec2(0.0)) * (L + 0.9 * max(w.y, 0.0)); return vec3(q.x, w.y, q.y); }`;

function parcharFrente(THREE: any, mesh: any, U: any, hechos: WeakSet<any>) {
  const mat = mesh.material; if (!mat || Array.isArray(mat)) return;
  const inst = !!mesh.isInstancedMesh;
  if (!hechos.has(mat)) {
    hechos.add(mat);
    if (mat.isShaderMaterial) Object.assign(mat.uniforms, U); else mat.uniforms = U;   // el motor lee material.uniforms
    const prev = mat.onBeforeCompile;
    mat.onBeforeCompile = (sh: any, r: any) => {
      prev?.call(mat, sh, r);
      sh.uniforms.uFrente = U.uFrente; sh.uniforms.uLado = U.uLado; sh.uniforms.uCentro = U.uCentro;
      let vs: string = sh.vertexShader, fs: string = sh.fragmentShader;
      const nac = /attribute\s+vec2\s+aNac/.test(vs);
      vs = vs.replace(/void\s+main\s*\(\s*\)\s*\{/, (m) => `${DECL_V}\n${m}
        vWFr = (modelMatrix * vec4(position, 1.0)).xyz; vExFr = 0.0;
        #ifdef USE_INSTANCING
          vWFr = (modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
        #endif
        ${nac ? 'vExFr = aNac.y < 0.0 ? 1.0 : 0.0;' : ''}`);
      if (inst && vs.includes('#include <project_vertex>')) vs = vs.replace('#include <project_vertex>', `${ESCALA_FRENTE}\n#include <project_vertex>`);
      fs = fs.replace(/void\s+main\s*\(\s*\)\s*\{/, (m) => `${FRENTE_GLSL}\nvarying vec3 vWFr; varying float vExFr;\n${GLSL_Q}\n${m}
        float bordeFr = 0.0; ${inst ? '' : 'if (vExFr < 0.5) bordeFr = frente(neteoQ(vWFr));'}`);
      const k = fs.lastIndexOf('}');
      fs = fs.slice(0, k) + '  gl_FragColor.rgb += vec3(0.65, 0.55, 1.0) * bordeFr;\n}' + fs.slice(k + 1);
      sh.vertexShader = vs; sh.fragmentShader = fs;
    };
    const k0 = mat.customProgramCacheKey?.bind(mat);
    mat.customProgramCacheKey = () => `${k0 ? k0() : ''}|frente${inst ? 'i' : ''}`;
    mat.needsUpdate = true;
  }
  // sombra: la profundidad también brota (si no, los árboles nuevos darían sombra en el ANTES)
  if (inst && mesh.geometry?.attributes?.aNac && !mat.transparent) {
    const dm = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
    dm.onBeforeCompile = (sh: any) => {
      sh.uniforms.uFrente = U.uFrente; sh.uniforms.uLado = U.uLado; sh.uniforms.uCentro = U.uCentro;
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', `#include <common>\nattribute vec2 aNac; uniform float uFrente, uLado; uniform vec2 uCentro;`)
        .replace('#include <project_vertex>', `vec3 vWFr = (modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz; float vExFr = aNac.y < 0.0 ? 1.0 : 0.0;\n${ESCALA_FRENTE}\n#include <project_vertex>`);
    };
    dm.customProgramCacheKey = () => 'neteo-depth-frente';
    mesh.customDepthMaterial = dm; mesh.castShadow = true;
  }
  mesh.receiveShadow = true;
}

// ---------------------------------------------------------------- materiales y mallas de día
const GLSL_RUIDO = /* glsl */ `
  float hEd(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float vrn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hEd(i), hEd(i + vec2(1, 0)), f.x), mix(hEd(i + vec2(0, 1)), hEd(i + vec2(1, 1)), f.x), f.y); }
  float fbm2(vec2 p){ return 0.5 * vrn(p) + 0.3 * vrn(p * 2.1 + 3.7) + 0.2 * vrn(p * 4.3 + 9.1); }`;

/**
 * Maqueta arquitectónica: muros de arcilla mate y ventanas como recortes oscuros limpios. El dibujo de las ventanas usa la
 * coordenada del MUNDO a lo largo del muro (aF.x, con tangente canónica) y la altura absoluta, así que dos muros coincidentes
 * de edificios vecinos dibujan exactamente lo mismo y no parpadean. Sin ruido ni azar por píxel; se funde al muro a distancia.
 * aF = (u mundo, v altura absoluta, alto del edificio); techos: aF.x = −1.
 */
function materialEdificio(THREE: any) {
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0 });
  mat.onBeforeCompile = (sh: any) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aF; varying vec3 vF;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvF = aF;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vF;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        if (vF.x > -0.5) {
          vec2 q = vec2(vF.x / 3.4, vF.y / 2.6); vec2 f = fract(q); vec2 aa = fwidth(q);
          float lej = smoothstep(0.08, 0.22, max(aa.x, aa.y));
          float wx = smoothstep(0.27 - aa.x, 0.27 + aa.x, f.x) * smoothstep(0.73 + aa.x, 0.73 - aa.x, f.x);
          float wy = smoothstep(0.34 - aa.y, 0.34 + aa.y, f.y) * smoothstep(0.80 + aa.y, 0.80 - aa.y, f.y);
          float alto = step(vF.y + 0.7, vF.z) * step(0.9, vF.y);
          float ven = wx * wy * alto * (1.0 - lej);
          diffuseColor.rgb *= 0.86 + 0.14 * smoothstep(0.0, 1.2, vF.y);            // oclusión suave al pie del muro
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.16, 0.17, 0.19), ven);   // vano oscuro, limpio
        }`);
  };
  mat.customProgramCacheKey = () => 'neteo-inm-maqueta';
  mat.extensions = { derivatives: true };
  return mat;
}

/** Suelos con dibujo en el shader según la posición en el mundo: asfalto, baldosa de vereda, tierra de platabanda. */
function materialSuelo(THREE: any, tipo: 'asfalto' | 'baldosa' | 'tierra' | 'campo', color: string) {
  if ((window as any).__neteoInmSin?.suelo) return new THREE.MeshStandardMaterial({ color });
  const mat = new THREE.MeshStandardMaterial({ color, roughness: tipo === 'asfalto' ? 0.93 : 0.97, metalness: 0, side: THREE.DoubleSide, polygonOffset: tipo !== 'campo', polygonOffsetFactor: tipo === 'asfalto' ? -0.5 : -1, polygonOffsetUnits: tipo === 'asfalto' ? -0.5 : -1 });
  const T = { asfalto: 0, baldosa: 1, tierra: 2, campo: 3 }[tipo];
  mat.onBeforeCompile = (sh: any) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWs;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvWs = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vWs;\n${GLSL_RUIDO}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec2 P = vWs.xz; float lej = clamp(length(fwidth(P)) * 2.5, 0.0, 1.0);
        #if ${T} == 1
          vec2 t = P / 0.6; vec2 tf = fract(t); vec2 aa = fwidth(t) * 1.5;
          float j = max(1.0 - smoothstep(0.0, 0.03 + aa.x, min(tf.x, 1.0 - tf.x)), 1.0 - smoothstep(0.0, 0.03 + aa.y, min(tf.y, 1.0 - tf.y)));
          diffuseColor.rgb *= 1.0 - 0.10 * j * (1.0 - lej);
        #elif ${T} == 2
          diffuseColor.rgb *= 0.95 + 0.08 * fbm2(P * 0.15);
        #endif`);
  };
  mat.customProgramCacheKey = () => `neteo-inm-suelo-${T}`;
  mat.extensions = { derivatives: true };
  return mat;
}

const MUROS = ['#e8e2d8', '#e4ded3', '#ebe6dd'];
const TECHOS = ['#d9d3c8'];

interface Huella { ring: P[]; holes: P[][]; h: number; base: number }
/** Extruye huellas (en x este / y norte del mundo) a una sola malla con color por edificio y coordenadas de fachada (aF). */
/** R1 + R2: edificios con fachadas procedurales (ventanas por piso, zócalo, cornisa, techos a dos aguas) en vez de cajas lisas.
 *  `window.__neteoEdifCajas = true` vuelve a las cajas de antes (mallaDia). */
function edificiosDia(THREE: any, eds: Huella[], semilla: number) {
  if ((window as any).__neteoEdifCajas) return mallaDia(THREE, eds, semilla);
  const m = mallaEdificiosPro(THREE, eds.map((e) => ({ ring: e.ring as [number, number][], holes: e.holes as [number, number][][], h: Math.max(e.h, e.base + 2.4), base: e.base, uso: (e as any).uso ?? 3 })));
  const u = m.material.uniforms;
  u.uDia.value = 1; u.uNiebla.value.set(0xcdd3d6); u.uNieblaD.value = 0.0011; u.uCielo.value.set(0x9fb3c8); u.uCieloDia.value.set(0xb9c9dc);
  m.frustumCulled = false; m.name = 'neteo-inm-edificios';
  return m;
}
function mallaDia(THREE: any, eds: Huella[], semilla: number) {
  const pos: number[] = [], nor: number[] = [], col: number[] = [], fa: number[] = [], am: number[] = [];
  const C = new THREE.Color(), CT = new THREE.Color();
  eds.forEach((e, idx) => {
    let ring = limpio(e.ring); if (ring.length < 3 || Math.abs(areaF(ring)) < 1) return;
    if (areaF(ring) < 0) ring = ring.reverse();
    const holes = e.holes.map(limpio).filter((r) => r.length >= 3 && Math.abs(areaF(r)) > 1).map((r) => (areaF(r) > 0 ? r.reverse() : r));
    const r1 = hash(idx * 7.3 + semilla), r2 = hash(idx * 3.1 + semilla + 9);
    const ladrillo = 0;
    C.set(MUROS[Math.floor(r1 * MUROS.length)]);
    CT.set(TECHOS[Math.floor(r2 * TECHOS.length)]);
    const b = e.base, h = Math.max(e.h, b + 2.4) + (idx % 5) * 0.03;
    // muros medianeros coincidentes: cada edificio se encoge unos cm distintos para que no parpadeen (z-fighting)
    const c0 = centroide(ring), enc = 1 - 0.0015 * (1 + (idx % 7));
    const achicar = (r: P[]) => r.map(([x, y]) => [c0[0] + (x - c0[0]) * enc, c0[1] + (y - c0[1]) * enc] as P);
    ring = achicar(ring); holes.splice(0, holes.length, ...holes.map(achicar));
    for (const r of [ring, ...holes]) {
      let u = 0;
      for (let i = 0; i < r.length; i++) {
        const [x1, y1] = r[i], [x2, y2] = r[(i + 1) % r.length]; const L = Math.hypot(x2 - x1, y2 - y1); if (L < 0.05) continue;
        const nx = (y2 - y1) / L, ny = -(x2 - x1) / L;
        const Pp = [[x1, b, -y1], [x2, b, -y2], [x2, h, -y2], [x1, b, -y1], [x2, h, -y2], [x1, h, -y1]];
        // u en coordenadas del mundo con tangente canónica: muros coincidentes dibujan las mismas ventanas
        let tx = (x2 - x1) / L, ty = (y2 - y1) / L; if (tx < -1e-6 || (Math.abs(tx) <= 1e-6 && ty < 0)) { tx = -tx; ty = -ty; }
        const u1 = x1 * tx + y1 * ty, u2 = x2 * tx + y2 * ty;
        const Uu = [[u1, b], [u2, b], [u2, h], [u1, b], [u2, h], [u1, h]];
        for (let k = 0; k < 6; k++) { pos.push(...Pp[k]); nor.push(nx, 0, -ny); col.push(C.r, C.g, C.b); fa.push(Uu[k][0], Uu[k][1], h); am.push(ladrillo); }
        u += L;
      }
    }
    try {
      const V = (r: P[]) => r.map(([x, y]) => new THREE.Vector2(x, y));
      const tri = THREE.ShapeUtils.triangulateShape(V(ring), holes.map(V)); const todos = [...ring, ...holes.flat()];
      for (const t of tri) {
        const [p0, p1, p2] = t.map((k: number) => todos[k]);
        const cw = (p1[0] - p0[0]) * (p2[1] - p0[1]) - (p1[1] - p0[1]) * (p2[0] - p0[0]) < 0;
        for (const q of cw ? [p0, p2, p1] : [p0, p1, p2]) { pos.push(q[0], h, -q[1]); nor.push(0, 1, 0); col.push(CT.r, CT.g, CT.b); fa.push(-1, 0, 0); am.push(0); }
      }
    } catch { /* techo degenerado */ }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('aF', new THREE.Float32BufferAttribute(fa, 3)); g.setAttribute('aM', new THREE.Float32BufferAttribute(am, 1));
  const m = new THREE.Mesh(g, (window as any).__neteoInmSin?.edif ? new THREE.MeshStandardMaterial({ vertexColors: true }) : materialEdificio(THREE)); m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false;
  return m;
}

/** Polígonos planos (x este / y norte) a una malla horizontal a la cota y. */
function losas(THREE: any, polis: P[][][], y: number, color: string, opc: { borde?: number; rough?: number; tipo?: 'baldosa' | 'tierra' } = {}) {
  const pos: number[] = [], nor: number[] = [];
  for (const pol of polis) {
    let ring = limpio(pol[0] ?? []); if (ring.length < 3) continue; if (areaF(ring) < 0) ring = ring.reverse();
    const holes = pol.slice(1).map(limpio).filter((r) => r.length >= 3);
    try {
      const V = (r: P[]) => r.map(([x, z]) => new THREE.Vector2(x, z));
      const tri = THREE.ShapeUtils.triangulateShape(V(ring), holes.map(V)); const todos = [...ring, ...holes.flat()];
      for (const t of tri) {
        const [p0, p1, p2] = t.map((k: number) => todos[k]);
        const cw = (p1[0] - p0[0]) * (p2[1] - p0[1]) - (p1[1] - p0[1]) * (p2[0] - p0[0]) < 0;
        for (const q of cw ? [p0, p2, p1] : [p0, p1, p2]) { pos.push(q[0], y, -q[1]); nor.push(0, 1, 0); }
      }
    } catch { /* degenerado */ }
    if (opc.borde) {   // solera: el canto del polígono baja hasta el suelo
      for (let i = 0; i < ring.length; i++) {
        const [x1, y1] = ring[i], [x2, y2] = ring[(i + 1) % ring.length]; const L = Math.hypot(x2 - x1, y2 - y1); if (L < 0.05) continue;
        const nx = (y2 - y1) / L, ny = -(x2 - x1) / L;
        for (const q of [[x1, y - opc.borde, y1], [x2, y - opc.borde, y2], [x2, y, y2], [x1, y - opc.borde, y1], [x2, y, y2], [x1, y, y1]]) { pos.push(q[0], q[1], -q[2]); nor.push(nx, 0, -ny); }
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  const m = new THREE.Mesh(g, materialSuelo(THREE, opc.tipo ?? 'tierra', color));
  m.receiveShadow = true; m.frustumCulled = false; return m;
}

/** Ejes de calle (x este / y norte) a franjas de asfalto. */
function asfalto(THREE: any, ejes: { a: P; b: P; w: number }[]) {
  const pos: number[] = [];
  for (const { a, b, w } of ejes) {
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 0.1) continue;
    const nx = (-(b[1] - a[1]) / L) * w / 2, ny = ((b[0] - a[0]) / L) * w / 2, y = 0.02;
    // tramos con media anchura de traslape en los extremos para cerrar las esquinas
    const ex = ((b[0] - a[0]) / L) * w * 0.25, ey = ((b[1] - a[1]) / L) * w * 0.25;
    const A: P = [a[0] - ex, a[1] - ey], B: P = [b[0] + ex, b[1] + ey];
    for (const q of [[A[0] + nx, A[1] + ny], [A[0] - nx, A[1] - ny], [B[0] + nx, B[1] + ny], [B[0] + nx, B[1] + ny], [A[0] - nx, A[1] - ny], [B[0] - nx, B[1] - ny]]) pos.push(q[0], y, -q[1]);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals();
  const n = g.attributes.normal.array as Float32Array; for (let i = 0; i < n.length; i += 3) { n[i] = 0; n[i + 1] = 1; n[i + 2] = 0; }
  const m = new THREE.Mesh(g, materialSuelo(THREE, 'asfalto', '#8d8c89'));
  m.receiveShadow = true; m.frustumCulled = false; return m;
}

/** Cielo de día: gradiente con bruma de valle (Santiago en verano), halo y disco del sol. */
function cieloDia(THREE: any, sol: [number, number, number]) {
  const g = new THREE.SphereGeometry(20000, 48, 24);
  const mat = new THREE.ShaderMaterial({
    uniforms: { uSol: { value: new THREE.Vector3(...sol) } },
    vertexShader: /* glsl */ `varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position = p.xyww; }`,
    fragmentShader: /* glsl */ `uniform vec3 uSol; varying vec3 vD;
      void main(){
        vec3 d = normalize(vD); float h = max(d.y, 0.0);
        vec3 zen = vec3(0.13, 0.30, 0.66), hor = vec3(0.70, 0.76, 0.80);
        vec3 c = mix(hor, zen, pow(h, 0.5));
        c = mix(c, vec3(0.74, 0.70, 0.64), exp(-h * 16.0) * 0.25);          // bruma cálida de valle junto al horizonte
        float mu = max(dot(d, normalize(uSol)), 0.0);
        c += vec3(1.0, 0.86, 0.66) * (0.18 * pow(mu, 5.0) + 0.5 * pow(mu, 90.0));
        c += vec3(1.0, 0.98, 0.92) * smoothstep(0.99955, 0.99985, mu) * 6.0;
        if (d.y < 0.0) c = mix(vec3(0.66, 0.64, 0.6), vec3(0.5, 0.48, 0.45), min(-d.y * 5.0, 1.0));
        gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
      }`,
    side: THREE.BackSide, depthWrite: false, fog: false,
  });
  const m = new THREE.Mesh(g, mat); m.renderOrder = -10; m.frustumCulled = false; return m;
}


// ---------------------------------------------------------------- follaje: tarjetas de hojas sobre las copas de D
/** Atlas de hojas dibujado en canvas (gris claro con variación; el color lo da cada instancia). */
function atlasHojas(THREE: any) {
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d')!;
  g.clearRect(0, 0, 256, 256);
  let sem = 7; const R = () => ((sem = (sem * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 150; i++) {
    const x = 128 + (R() - 0.5) * 210 * Math.sqrt(R()), y = 128 + (R() - 0.5) * 210 * Math.sqrt(R());
    if (Math.hypot(x - 128, y - 128) > 118) continue;
    const l = 150 + Math.floor(R() * 105);
    g.fillStyle = `rgb(${l * 0.92 | 0},${l},${l * 0.85 | 0})`;
    g.save(); g.translate(x, y); g.rotate(R() * Math.PI * 2);
    g.beginPath(); g.ellipse(0, 0, 9 + R() * 7, 3.5 + R() * 2.5, 0, 0, Math.PI * 2); g.fill(); g.restore();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = true; t.anisotropy = 4;
  return t;
}

/** Tarjetas de hojas (billboards con alfa) en una cáscara alrededor de cada copa: rompe la silueta poliédrica. */
function follaje(THREE: any, esc: EscenaNeteo, aMundo: AMundo, solVista: any) {
  const arboles = (esc.vegetacion ?? []).filter((v) => (v.altura_m ?? 0) >= 2.2 && !/palma/.test(String(v.especie ?? '')));
  const tarj: { x: number; y: number; z: number; s: number; q: any; c: any; ex: boolean }[] = [];
  const Q = new THREE.Quaternion(), Eu = new THREE.Euler(), C = new THREE.Color();
  let sem = 11; const R = () => ((sem = (sem * 16807) % 2147483647) / 2147483647);
  for (const v of arboles) {
    const e = especie(v.especie, v.tipo); const ex = !!v.existente || v.tipo === 'arbol_existente';
    const h = v.altura_m; const rc = v.radio_copa_m ?? Math.max(1.2, (e.copa / 2) * Math.min(1.3, h / Math.max(1, e.altura)));
    const yc = h * (e.silueta === 'columnar' ? 0.55 : 0.64), ry = Math.max(rc * 0.75, h * 0.3);
    const [X, , Z] = aMundo(v.pos[0], v.pos[1]);
    const n = Math.round(Math.min(90, Math.max(18, rc * rc * 5.5)));
    for (let i = 0; i < n; i++) {
      const u = R() * 2 - 1, th = R() * Math.PI * 2, rr = 0.78 + 0.32 * Math.sqrt(R()), sq = Math.sqrt(1 - u * u);
      Eu.set(R() * 6.28, R() * 6.28, R() * 6.28); Q.setFromEuler(Eu);
      C.set(ex ? '#59673f' : e.follaje); const hsl = { h: 0, s: 0, l: 0 }; C.getHSL(hsl);
      C.setHSL(hsl.h + (R() - 0.5) * 0.05, Math.min(1, hsl.s * (0.8 + R() * 0.4)), Math.min(1, hsl.l * (0.8 + R() * 0.45) * (u > 0 ? 1.12 : 0.85)));
      tarj.push({ x: X + Math.cos(th) * sq * rc * rr, y: yc + u * ry * rr, z: Z + Math.sin(th) * sq * rc * rr, s: (0.9 + R() * 0.8) * Math.min(1.4, 0.55 + rc * 0.22), q: Q.clone(), c: C.clone(), ex });
    }
  }
  if (!tarj.length) return null;
  const geo = new THREE.PlaneGeometry(1, 1);
  const mat = new THREE.MeshLambertMaterial({ map: atlasHojas(THREE), alphaTest: 0.45, side: THREE.DoubleSide });
  const uSol = { value: solVista };
  mat.onBeforeCompile = (sh: any) => {
    sh.uniforms.uSolV = uSol;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTV; varying float vAlto;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n#ifdef USE_INSTANCING\n vAlto = instanceMatrix[3].y;\n#endif');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uSolV; varying float vAlto;')
      .replace('#include <opaque_fragment>', `
        // translucidez a contraluz: el sol atraviesa las hojas
        float back = pow(max(dot(-normalize(vViewPosition), normalize(uSolV)), 0.0), 3.0);
        outgoingLight += diffuseColor.rgb * vec3(1.0, 0.95, 0.55) * (0.15 + 0.85 * back) * 0.55;
        #include <opaque_fragment>`);
  };
  mat.customProgramCacheKey = () => 'neteo-inm-hojas';
  const m = new THREE.InstancedMesh(geo, mat, tarj.length);
  const nac = new Float32Array(tarj.length * 2); const M = new THREE.Matrix4(), S = new THREE.Vector3(), Pv = new THREE.Vector3();
  tarj.forEach((t, i) => { M.compose(Pv.set(t.x, t.y, t.z), t.q, S.set(t.s, t.s, t.s)); m.setMatrixAt(i, M); m.setColorAt(i, t.c); nac[i * 2] = 0; nac[i * 2 + 1] = t.ex ? -1 : 1; });
  geo.setAttribute('aNac', new THREE.InstancedBufferAttribute(nac, 2));
  m.frustumCulled = false; m.name = 'neteo-inm-hojas';
  return m;
}

// ---------------------------------------------------------------- datos
async function cargarJSON(url: string) { try { const r = await fetch(url); return r.ok ? await r.json() : null; } catch { return null; } }
const PAQUETES: Record<string, string> = { 'm1-cerro-navia': 'cerro-navia', 'stgo-centro': 'santiago-centro' };

/**
 * Entra a «Mirar desde aquí» con la alternativa elegida. Firma tolerante: el tercer argumento puede ser la escena
 * materializada o el objeto que pasa index.ts ({ escena, base, variante, alternativa }); el cuarto, el resultado
 * (ResultadoEvaluacion o { metricas }). Si falta, toma lo que tiene el panel (`__neteo.S`) o el precalculado del modo 1.
 */
export async function entrarNeteo(ctx: Contexto, _sel?: Seleccion | null, arg?: any, resultado?: any): Promise<() => void> {
  const dataUrl = (p: string) => (ctx?.data ? ctx.data(p) : `/data/${p}`);
  const args: ArgsC = arg && arg.version === 'neteo-escena/0.1' ? { escena: arg } : (arg ?? {});
  const S = (window as any).__neteo?.S;
  let escena: EscenaNeteo | null = args.escena ?? S?.escenaRes ?? null;
  let metricas: Record<string, Metrica> | null = resultado?.metricas?.metricas ?? resultado?.metricas ?? args.metricas ?? S?.fins?.[S?.elegida]?.ev?.metricas ?? null;
  let alternativa = args.alternativa ?? S?.fins?.[S?.elegida]?.etiqueta ?? '';
  if (!escena || !metricas) {
    const id = escena?.id ?? 'm1-cerro-navia';
    const r = await cargarJSON(dataUrl(`neteo/escenas/${id}/resultado.json`));
    const f = r?.finalistas?.[0];
    escena ??= f?.escena ?? null; metricas ??= f?.metricas?.metricas ?? null; alternativa ||= f?.etiqueta ?? '';
  }
  if (!escena) throw new Error('NETEO: no hay escena para mirar desde aquí (corre NETEAR primero)');
  // INM (Jean, 06-12): las alturas de los edificios intervenidos salen de la calibración del mapa (raycast sobre la malla, el mismo
  // de la selección 3D); si difiere del dato, gana la medición. Se copia la escena para no tocar la del estado.
  const E: EscenaNeteo = (() => {
    try {
      const ec: EscenaNeteo | null = (window as any).__neteo3d?.escenaCalibrada?.() ?? null;
      if (!ec?.edificios?.length) return escena;
      const porId = new Map(ec.edificios.map((b) => [b.id, b]));
      if (!escena.edificios.some((b) => { const c = porId.get(b.id); return c && Math.abs(c.altura_m - b.altura_m) > 0.5; })) return escena;
      const e2: EscenaNeteo = { ...escena, edificios: escena.edificios.map((b) => { const c: any = porId.get(b.id); return c && Math.abs(c.altura_m - b.altura_m) > 0.5 ? { ...b, altura_m: c.altura_m, fachadas: c.fachadas ?? b.fachadas, intervenciones: c.intervenciones ?? b.intervenciones } : b; }) };
      (window as any).__neteoInmAlturas = e2.edificios.filter((b, i) => b !== escena!.edificios[i]).map((b) => ({ id: b.id, dato: escena!.edificios.find((x) => x.id === b.id)?.altura_m, medida: b.altura_m }));
      return e2;
    } catch { return escena; }
  })();
  const idEsc = E.id ?? 'm1-cerro-navia';
  const [lineaBase, paq] = await Promise.all([
    // F3b: una escena en vivo no tiene carpeta en data/ (404): se usa la línea base que ya armó escena_viva (S.lineaBase)
    ESCENAS_DATA.has(idEsc) ? cargarJSON(dataUrl(`neteo/escenas/${idEsc}/linea_base.json`)) : Promise.resolve(S?.lineaBase ?? null),
    PAQUETES[idEsc] ? cargarJSON(dataUrl(`neteo/accesibilidad/paquetes_${PAQUETES[idEsc]}.json`)) : Promise.resolve(null),
  ]);

  // proyección: escena (UTM local) → lon/lat → mundo del motor (x este, y arriba, z −norte) con origen en el observador
  const [ox, oy] = E.origen.origen_utm ?? [0, 0];
  const obs = elegirObservador(E);
  const [lon, lat] = utmALonLat(ox + obs.p[0], oy + obs.p[1]);
  const rumbo = azDe(obs.dir[0], obs.dir[1]);
  const lado = angDif(rumbo, azDe(-obs.n[0], -obs.n[1]));            // hacia las fachadas de la manzana
  const azMirada = (rumbo + Math.sign(lado) * 32 + 360) % 360;
  // F4 (QA4 M4): fecha y hora de la barra del mapa (ctx.escenario().fecha). Esta vista es de día: si en el mapa es de noche
  // (sol < 8°), se usa el mismo día a las 15:00 y el encabezado lo dice.
  const fechaMapa: Date | null = (() => { try { const f = (ctx as any)?.escenario?.()?.fecha; return f instanceof Date && !isNaN(+f) ? f : null; } catch { return null; } })();
  let fechaSol = fechaMapa ?? FECHA_SOL, notaHora = fechaMapa ? '' : ' (fecha de referencia)';
  if (fechaMapa && sunPosition(fechaMapa, lat, lon).alt < 8) {
    const ymd = fechaMapa.toLocaleDateString('en-CA', { timeZone: 'America/Santiago' });
    const mes = +ymd.slice(5, 7); fechaSol = new Date(`${ymd}T15:00:00${mes >= 4 && mes <= 8 ? '-04:00' : '-03:00'}`);
    notaHora = ' · en el mapa es de noche: vista a las 15:00';
  }
  const etiqFecha = fechaSol.toLocaleString('es-CL', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'America/Santiago' }).replace(',', ' ·');
  void ETIQ_FECHA;
  const sol = sunPosition(fechaSol, lat, lon);
  const solDir = dirAltAz(sol.alt, sol.az);

  // R1: el suelo satelital se pide apenas se conoce el lugar (antes de crear la escena), así llega durante la preparación
  const celdasP = edificiosCeldas(lon, lat, 700, dataUrl('')).catch(() => []);
  const satPre: Promise<any> = (window as any).__neteoInmSin?.sat ? Promise.resolve(null)
    : cargarThree().then((T) => sueloSatelital(T, lon, lat, 900)).catch(() => null);
  const estado = { v: 'despues' as Estado, animando: false, gvi: { antes: NaN, despues: NaN }, riel: null as null | { t0: number }, teclas: new Set<string>() };
  let limpiar: () => void = () => {};
  let limpiarDron: () => void = () => {};

  const construir = async (e: EscenaInmersion) => {
    const { THREE, scene, renderer, camera } = e;
    e.ojoEn(0, 0, rumbo);
    const aMundo: AMundo = (x, y) => { const ll = utmALonLat(ox + x, oy + y); const [X, Y] = e.pj.xy(ll[0], ll[1]); return [X, 0, -Y]; };
    const aXY = (p: P): P => { const w = aMundo(p[0], p[1]); return [w[0], -w[2]]; };

    const sinS = (window as any).__neteoInmSin ?? {};
    // shadow map: en Chromium/ANGLE-Vulkan headless con este motor la compilación con sombras pierde el contexto WebGL (medido 23:20);
    // queda opcional (__neteoInmSombras = true) y la sombra de los árboles la dan los discos de contacto de D.
    renderer.shadowMap.enabled = false; renderer.shadowMap.type = THREE.PCFShadowMap;
    // causa (medido 06-12, capturas/render/sombras): en ANGLE-Vulkan + NVIDIA 615 el pase de sombras de Three (cualquier tipo y
    // tamaño, aun sin receptores ni emisores) tumba el proceso GPU y se pierden los dos contextos; en ANGLE-GL funciona (+0,3 ms).
    // Por defecto: sombras reales salvo en ANGLE-Vulkan; __neteoInmSombras = true/false fuerza.
    const sombrasReales: boolean = (window as any).__neteoInmSombras ?? (() => {
      try { const gl = renderer.getContext(); const ext = gl.getExtension('WEBGL_debug_renderer_info');
        return !/vulkan/i.test(String(gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER))); } catch { return false; }
    })();
    renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.2;
    renderer.setClearColor(0xb9c3c9, 1);
    camera.near = 0.1; camera.far = 30000; camera.updateProjectionMatrix();

    // luz: sol real del 21 de enero a las 15:00 y cielo
    if (!sinS.cielo) scene.add(cieloDia(THREE, solDir));
    scene.fog = new THREE.Fog(0xcdd3d6, 160, 1900);
    const hemi = new THREE.HemisphereLight(0xdfe8f2, 0xb8ae9e, 2.3); scene.add(hemi);
    const luz = new THREE.DirectionalLight(0xfff0d8, 3.1);
    const cRiel = new THREE.Vector3(obs.dir[0] * 14, 0, -obs.dir[1] * 14);
    luz.position.set(cRiel.x + solDir[0] * 200, solDir[1] * 200, cRiel.z + solDir[2] * 200); luz.target.position.copy(cRiel);
    luz.castShadow = true; luz.shadow.mapSize.set(2048, 2048); void sinS;
    Object.assign(luz.shadow.camera, { left: -75, right: 75, top: 75, bottom: -75, near: 10, far: 450 });
    luz.shadow.bias = -0.0004; luz.shadow.normalBias = 0.35;
    scene.add(luz, luz.target);

    let sombraSucia = true; let cancelarDron = () => {}; let calleSinMalla = () => {}; let dronApi: null | { enDron: () => boolean; bajar: () => Promise<void> } = null; const seleccionMapa: any[] = [];   // F4 (QA4 M6): el mapa de sombras se recalcula solo cuando cambia algo (el sol está quieto)
    const entornoProc: any[] = []; let anillosEntorno: P[][] = []; let frInm: any = null; let c3Inm: any = null; const sueloEscena: any[] = []; let edifEntorno: { ring: P[]; h: number }[] = [];
    // R1: puente a la malla de Google (R2): con fuente activa se pide en paralelo y, si llega lista, reemplaza el entorno procedural
    // Se activa cuando R2 la declare lista (globalThis.__fotorrealInmersion = true, o ?inmgoogle en la URL): con la malla a medio
    // cargar el entorno queda peor que el procedural (medido 03:10: manchas borrosas y calle vacía en headless).
    // (decisión de Jean 04:00: por defecto con token; espera el detalle hasta 15 s mostrando el progreso real)
    // decisión de diseño (Jean, 05:10): a 1,7 m NUNCA la malla de Google (se ve derretida a nivel peatonal); va en la «vista dron»
    const frP: Promise<any> = Promise.resolve(null);
    // suelo, manzanas, veredas y calles de la escena
    const suelo = new THREE.Mesh(new THREE.CircleGeometry(1500, 64).rotateX(-Math.PI / 2), materialSuelo(THREE, 'campo', '#cfc9be'));
    suelo.receiveShadow = true; suelo.position.y = -0.01; scene.add(suelo); entornoProc.push(suelo);
    // R1 + R2: suelo satelital (ESRI z17–18, ≤ 16 teselas) bajo la escena; se pide ya y se espera antes del fundido (precarga)
    const satP: Promise<any> = Promise.race([satPre, new Promise((r) => setTimeout(() => r(null), 1500))]);
    const parcelas = E.parcelas.map((p) => p.poligono.map((r) => r.map(aXY)));
    { const l = losas(THREE, parcelas, 0.05, '#d2bf9c', { tipo: 'tierra' }); scene.add(l); sueloEscena.push(l); }
    const veredas: any[] = (E as any).veredas ?? [];
    { const l = losas(THREE, veredas.map((v) => (v.poligono ?? []).map((r: P[]) => r.map(aXY))), 0.15, '#dedcd6', { borde: 0.15, rough: 0.9, tipo: 'baldosa' }); scene.add(l); sueloEscena.push(l); }
    const ANCHO: Record<string, number> = { primary: 12, secondary: 10, tertiary: 9, residential: 7, living_street: 6, service: 4.5, unclassified: 7, minor: 7 };
    const ejes: { a: P; b: P; w: number }[] = [];
    for (const c of E.calles) { const w = ANCHO[c.clase] ?? (/foot|path|ped|cycle|steps/.test(c.clase) ? 0 : 6); if (!w) continue; for (let i = 0; i < c.eje.length - 1; i++) ejes.push({ a: aXY(c.eje[i]), b: aXY(c.eje[i + 1]), w }); }

    await e.ceder();
    // edificios: los de la escena (exactos, son los que D viste) y, alrededor, los del mapa fuera de las manzanas
    const hEsc: Huella[] = E.edificios.map((b) => ({ ring: b.huella[0].map(aXY), holes: b.huella.slice(1).map((r) => r.map(aXY)), h: b.altura_m, base: 0 }));
    { const mE = edificiosDia(THREE, hEsc, 1); scene.add(mE); entornoProc.push(mE); }
    await e.teselas();
    let nMapa = 0, sinCeldas = false;
    try {
      // R1: entorno COMPLETO hasta 700 m desde las celdas de sector2050 (Worker), no desde lo que el mapa tenga en pantalla.
      // Con la cámara lejos, las teselas del mapa traían 3 o 4 edificios alrededor del observador (queja de Jean).
      const anillos = parcelas.map((p) => p[0]);
      // F4 (QA4 B1): solo se sacan del entorno los edificios que la escena reemplaza (dentro de un edificio de la escena, o de
      // una parcela que SÍ trae edificios). Antes se sacaba todo lo de las parcelas: si escena_viva no traía edificios
      // (Providencia, 2 torres), la selección quedaba como explanada.
      const anillosConEd = anillos.filter((a) => hEsc.some((h) => dentro(centroide(h.ring), a)));
      const libre = (b: { ring: any }) => { const c = centroide(b.ring as P[]); return !anillosConEd.some((a) => dentro(c, a)) && !hEsc.some((h) => dentro(c, h.ring)); };
      let cerca = (await celdasP).filter(libre);
      anillosEntorno = cerca.filter((b) => Math.hypot(...(centroide(b.ring as P[]) as [number, number])) < 260).map((b) => b.ring as P[]);
      edifEntorno = cerca.filter((b) => Math.hypot(...(centroide(b.ring as P[]) as [number, number])) < 400).map((b) => ({ ring: b.ring as P[], h: b.h }));
      const delMapa = edificiosDelMapa(ctx.map, lon, lat, 1800).edificios;
      // F4 (QA4 B1): edificios de la SELECCIÓN que no trae la escena ni las celdas (ni, por lo tanto, la ciudad R3, que sale de
      // las mismas celdas): se toman de las teselas del mapa (las mismas que se ven al netear) y van siempre visibles.
      {
        const todasCeldas = await celdasP; const sinEd = anillos.filter((a) => !anillosConEd.includes(a));
        const enCeldas = (c: P) => todasCeldas.some((b) => dentro(c, b.ring as P[]));
        const faltan = sinEd.length ? delMapa.filter((b) => { const c = centroide(b.ring as P[]); return sinEd.some((a) => dentro(c, a)) && !enCeldas(c); }) : [];
        if (faltan.length) {
          const mS = edificiosDia(THREE, faltan.map((b) => ({ ring: b.ring as P[], holes: (b.holes ?? []) as P[][], h: b.h, base: b.base, uso: (b as any).uso })), 77);
          mS.name = 'neteo-inm-seleccion'; scene.add(mS); seleccionMapa.push(mS);
          for (const b of faltan) hEsc.push({ ring: b.ring as P[], holes: [], h: b.h, base: 0 });
        }
        sinCeldas = !todasCeldas.length;
        (window as any).__neteoInmSeleccion = { parcelasSinEdificios: sinEd.length, desdeMapa: faltan.length, sinCeldas };
      }
      // F8 (V1 F-2): sin celdas de sector2050 en la zona (Providencia), los edificios de la selección y de su alrededor salen de la
      // FUENTE del mapa (querySourceFeatures: funciona con la capa oculta o fuera de su rango de zoom)
      if (!cerca.length) cerca = delMapa.filter((b) => libre(b) && Math.hypot(...(centroide(b.ring as P[]) as [number, number])) < 700);
      nMapa = cerca.length;
      // relleno hasta el horizonte (700–1800 m): cajas simples desde las teselas que haya; la niebla hace el resto
      const lejos = delMapa.filter((b) => Math.hypot(...(centroide(b.ring as P[]) as [number, number])) >= 700);
      (window as any).__neteoInmEntorno = { cerca: cerca.length, lejos: lejos.length, fuente: cerca.length && cerca !== delMapa ? 'celdas sector2050' : 'teselas del mapa' };
      // por trozos de 120 edificios cediendo entre ellos (≤ ~16 ms cada uno)
      for (let i0 = 0; i0 < cerca.length; i0 += 120) {
        const mC = edificiosDia(THREE, cerca.slice(i0, i0 + 120).map((b) => ({ ring: b.ring as P[], holes: (b.holes ?? []) as P[][], h: b.h, base: b.base, uso: (b as any).uso })), 5 + i0); scene.add(mC); entornoProc.push(mC);
        await e.ceder();
      }
      for (let i0 = 0; i0 < lejos.length; i0 += 400) {
        const mL = mallaDia(THREE, lejos.slice(i0, i0 + 400).map((b) => ({ ring: b.ring as P[], holes: (b.holes ?? []) as P[][], h: b.h, base: b.base })), 900 + i0); scene.add(mL); entornoProc.push(mL);
        await e.ceder();
      }
      const cm = callesMapa(THREE, ctx.map, lon, lat, 420);
      for (const [x1, y1, x2, y2] of cm.ejes) { const m: P = [(x1 + x2) / 2, (y1 + y2) / 2]; if (!anillos.some((a) => dentro(m, a))) ejes.push({ a: [x1, y1], b: [x2, y2], w: 7 }); }
      cm.grupo.traverse((o: any) => { o.geometry?.dispose?.(); o.material?.dispose?.(); });
    } catch (err) { console.warn('[neteo-inm] entorno del mapa', err); }
    { const a = asfalto(THREE, ejes); scene.add(a); sueloEscena.push(a); }
    {
      // R1: satélite solo de lejos (> 220 m, con transición): a la altura de los ojos se veía estirado y borroso; cerca mandan
      // calzada, vereda y solera con material limpio
      const sat = await satP;
      if (sat?.userData?.ok) {
        sat.position.y = -0.005; const mt = sat.material;
        mt.onBeforeCompile = (sh: any) => {
          sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vWxz;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvWxz = (modelMatrix * vec4(transformed, 1.0)).xz;');
          sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vWxz;').replace('void main() {', 'void main() {\n  if (length(vWxz) < 220.0) discard;');
        };
        mt.customProgramCacheKey = () => 'neteo-sat-lejos'; scene.add(sat); entornoProc.push(sat);
      }
    }
    await e.ceder();

    // R1: malla de Google (R2) como entorno si hay fuente: se espera a que cargue (máx. 2 s, en la preparación, nunca durante la
    // curva); si llega, el entorno procedural (edificios, suelo, satélite) queda oculto como respaldo
    {
      const fr = await frP;
      if (fr) { for (const m of entornoProc) m.visible = false; frInm = fr; }   // el motor ya esperó el detalle; si no llegó, fr = null
      // respaldo: la ciudad precalculada de R3 (local, ~0,3 s) antes que las cajas procedurales
      let c3: any = null;
      // F8 (V1 F-2): la ciudad R3 sale de las mismas celdas; si la zona no tiene celdas, R3 no trae sus edificios y ocultar el
      // entorno del mapa dejaba la selección como explanada (Providencia: edificiosEscena 0, torres del mapa ocultas)
      if (!fr && !sinCeldas && !location.search.includes('sinciudad3d')) {
        try {
          const C = await import('../../render/ciudad3d');
          if (await C.hayCiudad3D()) { c3 = await Promise.race([C.ciudad3dEnInmersion(e, { plazoMs: 2500 }), new Promise((r) => setTimeout(() => r(null), 4000))]); }
        } catch (err) { console.warn('[neteo-inm] ciudad3d', err); c3 = null; }
        if (c3) { for (const m of entornoProc) if (m !== suelo) m.visible = false; c3Inm = c3; }
      }
      (window as any).__neteoInmEntorno = { ...((window as any).__neteoInmEntorno ?? {}), google: !!fr, ciudad3d: !!c3 };
    }
    // la propuesta: instancias compartidas de D (vegetación, suelos, techos, FV, jardineras, muros vivos)
    const sinD = (window as any).__neteoInmSin ?? {};
    const vacio = { objetos: [] as any[], ponerT() {}, ponerVariante() {}, stats: undefined } as any;
    let veg = sinD.veg ? vacio : instVeg(THREE, E, aMundo, { mes: 1, sombras: !sombrasReales });
    let fach = sinD.fach ? vacio : instFach(THREE, E, aMundo, { mes: 1, fantasmas: false });
    for (const p of [veg, fach]) { p.ponerT(1e4); p.ponerVariante('B'); p.ponerMostrar?.(1); }
    const U = { uFrente: { value: 1e5 }, uLado: { value: -1 }, uCentro: { value: new THREE.Vector2(0, 0) } };
    const hechos = new WeakSet<any>(); const propuesta: any[] = [];
    const solVista = new THREE.Vector3();
    const sin = (window as any).__neteoInmSin ?? {};
    const hojas = (window as any).__neteoInmHojas ? follaje(THREE, E, aMundo, solVista) : null;
    for (const o of [...veg.objetos, ...fach.objetos, ...(hojas ? [hojas] : [])]) { scene.add(o); o.traverse((m: any) => { if (m.userData?.realista) return; if (m.isMesh || m.isPoints) { parcharFrente(THREE, m, U, hechos); propuesta.push(m); } }); }
    if (hojas) hojas.castShadow = false;
    // estilo maqueta: copas suaves (normales promediadas por posición, sin flatShading) y lo nuevo leído por color y material
    const suavizar = (g: any) => {
      const P = g.attributes.position, N = g.attributes.normal; if (!P || !N || g.userData.suave) return; g.userData.suave = true;
      const acc = new Map<string, number[]>(); const key = (i: number) => `${P.getX(i).toFixed(3)},${P.getY(i).toFixed(3)},${P.getZ(i).toFixed(3)}`;
      for (let i = 0; i < P.count; i++) { const k = key(i); const a = acc.get(k) ?? [0, 0, 0]; a[0] += N.getX(i); a[1] += N.getY(i); a[2] += N.getZ(i); acc.set(k, a); }
      for (let i = 0; i < P.count; i++) { const a = acc.get(key(i))!; const l = Math.hypot(a[0], a[1], a[2]) || 1; N.setXYZ(i, a[0] / l, a[1] / l, a[2] / l); }
      N.needsUpdate = true;
    };
    const arboles: any[] = [];
    for (const m of propuesta) {
      const mat = m.material, nom = String(m.name ?? '');
      if (m.isInstancedMesh && m.geometry?.attributes?.aParte) { suavizar(m.geometry); if (mat) { mat.flatShading = false; mat.needsUpdate = true; } arboles.push(m); }
      if (/neteo-fv/.test(nom) && mat?.color) { mat.color.set('#1c2c48'); mat.emissive?.set('#060b16'); }
      if (/suelo-agua/.test(nom) && mat?.emissive) mat.emissive.set('#2b6f93');
      if (/suelo-pav/.test(nom) && mat?.color) mat.color.set('#b9c7a4');   // pavimento permeable: verde grisáceo, distinto de la baldosa
      if (m.castShadow !== undefined && !arboles.includes(m)) m.castShadow = false;
    }
    const solMundo = new THREE.Vector3(...solDir);
    const radio = Math.max(80, ...E.edificios.map((b) => { const c = aXY(centroide(limpio(b.huella[0]))); return Math.hypot(c[0], c[1]) + 30; }));

    // R1: reemplaza la propuesta (vegetación, fachadas, suelos) por la de otra finalista sin salir de la inmersión
    const cambiarPropuesta = async (E2: EscenaNeteo, f: any) => {
      for (const o of [...veg.objetos, ...fach.objetos]) scene.remove(o);
      veg.liberar?.(); fach.liberar?.(); propuesta.length = 0;
      await e.ceder();
      veg = instVeg(THREE, E2, aMundo, { mes: 1, sombras: !sombrasReales }); await e.ceder();
      fach = instFach(THREE, E2, aMundo, { mes: 1, fantasmas: false });
      for (const p of [veg, fach]) { p.ponerT(1e4); p.ponerVariante('B'); p.ponerMostrar?.(1); }
      for (const o of [...veg.objetos, ...fach.objetos]) { scene.add(o); o.traverse((m: any) => { if (m.userData?.realista) return; if (m.isMesh || m.isPoints) { parcharFrente(THREE, m, U, hechos); propuesta.push(m); } }); }
      metricas = f?.ev?.metricas ?? metricas; alternativa = f?.etiqueta ?? alternativa;
      estado.v = 'antes'; fijarAntes(); e.sucio(); pintar();
      await new Promise((r) => setTimeout(r, 300)); ir('despues');
    };
    // ---------------- antes / después
    const ponerCentro = () => U.uCentro.value.set(camera.position.x, camera.position.z);
    const fijarAntes = () => { for (const m of propuesta) m.visible = true; U.uLado.value = -1; U.uFrente.value = 1e5; };
    const fijarDespues = () => { for (const m of propuesta) m.visible = true; U.uLado.value = 0; };
    fijarDespues();   // F4 (QA4 M3): se entra en «Después», que es lo que hay que mostrar
    const ir = async (v: Estado) => {
      if (estado.animando || v === estado.v) return;
      estado.animando = true; estado.v = v; pintar();
      const p = v === 'despues' ? e.antesDespues([], propuesta, { duracion: DUR_ONDA, radio }) : e.antesDespues(propuesta, [], { duracion: DUR_RECOGER, radio });
      ponerCentro();
      await p;
      if (v === 'antes') fijarAntes(); else fijarDespues();
      estado.animando = false; e.sucio(); pintar();
    };

    // ---------------- GVI: verde visible desde los ojos (Li et al. 2015: 6 rumbos × 3 inclinaciones, fracción de píxeles verdes)
    // R1: las 18 vistas de cada estado se dibujan en un atlas (6×3) y se leen sin bloquear (leerPixelesAsync); antes eran
    // 36 readPixels síncronos (~200 ms de hilo bloqueado justo al llegar a primera persona).
    const medirGVI = async () => {
      const W = 160, H = 120;
      const cam = new THREE.PerspectiveCamera(60, W / H, 0.1, 30000); cam.rotation.order = 'YXZ'; cam.position.copy(camera.position);
      const prevRT = renderer.getRenderTarget();
      const dibujar = () => {
        const rt = new THREE.WebGLRenderTarget(W * 6, H * 3); rt.texture.colorSpace = THREE.SRGBColorSpace; rt.scissorTest = true;
        [-45, 0, 45].forEach((alt, fila) => { for (let k = 0; k < 6; k++) {
          cam.rotation.y = -(k * 60) * Math.PI / 180; cam.rotation.x = alt * Math.PI / 180; cam.updateMatrixWorld();
          rt.viewport.set(k * W, fila * H, W, H); rt.scissor.set(k * W, fila * H, W, H); renderer.setRenderTarget(rt); renderer.render(scene, cam);
        } });
        return rt;
      };
      // V5 #8: antes se contaban píxeles «más verdes que rojos y azules», y el follaje oliva de las nativas, las jardineras y los
      // muros vivos casi no pasaba el umbral (Cerro Navia «Después» 0,1 %). Ahora la vegetación se identifica por OBJETO:
      // cada estado se dibuja dos veces, con y sin las mallas de plantas, y es verde visible todo píxel que cambia al quitarlas
      // (lo tapado por un edificio no cambia, así que la oclusión se respeta). Plantas = árboles y matas (nuevos y existentes),
      // árboles realistas, muros vivos y jardineras; no cuentan sombras, alcorques ni el mulch del suelo.
      const esPlanta = (o: any) => { const n = String(o.name ?? ''); return /^neteo-veg-(?!sombras)|^neteo-muros-vivos|^neteo-fachadas-cajas|^r2-arboles-(siluetas|tarjetas)/.test(n); };
      const plantasM: any[] = []; scene.traverse((o: any) => { if ((o.isMesh || o.isPoints) && esPlanta(o)) plantasM.push(o); });
      const vis0 = plantasM.map((o) => o.visible);
      const sinPlantas = (f: () => any) => { plantasM.forEach((o) => (o.visible = false)); try { return f(); } finally { plantasM.forEach((o, i) => (o.visible = vis0[i])); } };
      const contar = (con: Uint8Array, sin: Uint8Array) => {
        let v = 0; const n = con.length / 4;
        for (let i = 0; i < con.length; i += 4) if (Math.abs(con[i] - sin[i]) + Math.abs(con[i + 1] - sin[i + 1]) + Math.abs(con[i + 2] - sin[i + 2]) > 18) v++;
        return (100 * v) / n;
      };
      // un estado por cuadro (18 vistas cada uno, con y sin plantas), restaurando los uniforms antes de ceder
      const lado0 = U.uLado.value, fr0 = U.uFrente.value; const cuadro = () => new Promise((r) => requestAnimationFrame(r));
      const rN = (veg as any).realistas?.nuevos; U.uLado.value = -1; U.uFrente.value = 1e5; rN?.ponerMostrar(0); const rtA = dibujar(); const rtA0 = sinPlantas(dibujar); rN?.ponerMostrar(1); U.uLado.value = lado0; U.uFrente.value = fr0; renderer.setRenderTarget(prevRT);
      await cuadro();
      U.uLado.value = 0; rN?.ponerMostrar(1); const rtD = dibujar(); const rtD0 = sinPlantas(dibujar); e.sucio(); U.uLado.value = lado0; U.uFrente.value = fr0; renderer.setRenderTarget(prevRT);
      const L = W * 6 * H * 3 * 4; const bA = new Uint8Array(L), bA0 = new Uint8Array(L), bD = new Uint8Array(L), bD0 = new Uint8Array(L);
      await Promise.all([leerPixelesAsync(renderer, rtA, 0, 0, W * 6, H * 3, bA), leerPixelesAsync(renderer, rtA0, 0, 0, W * 6, H * 3, bA0), leerPixelesAsync(renderer, rtD, 0, 0, W * 6, H * 3, bD), leerPixelesAsync(renderer, rtD0, 0, 0, W * 6, H * 3, bD0)]);
      estado.gvi.antes = contar(bA, bA0); estado.gvi.despues = contar(bD, bD0);
      (estado as any).gviDbg = { mallas: plantasM.length, nombres: [...new Set(plantasM.map((o) => o.name))] };
      rtA0.dispose(); rtD0.dispose();
      rtA.dispose(); rtD.dispose(); e.sucio(); pintar();
    };

    // ---------------- recorrido guionado por un riel (Catmull-Rom) a lo largo de la vereda
    // ---------------- punto de vista por VISIBILIDAD REAL (render de ids a baja resolución)
    // Candidatos en el eje de las calzadas (cada 6 m) y en el punto de la vereda; 8 rumbos a 8° de altura. Rojo = fachadas,
    // FV y suelos intervenidos; azul = techos intervenidos; verde = árboles (ocluyen y restan si dominan el cuadro); negro = resto.
    const elegirVista = async () => {
      const W = 80, H = 50; const rt = new THREE.WebGLRenderTarget(W, H); const buf = new Uint8Array(W * H * 4);
      const cam = new THREE.PerspectiveCamera(70, W / H, 0.3, 2000); cam.rotation.order = 'YXZ';
      const mR = new THREE.MeshBasicMaterial({ color: 0xff0000, fog: false, side: THREE.DoubleSide }), mB = new THREE.MeshBasicMaterial({ color: 0x0000ff, fog: false, side: THREE.DoubleSide });
      const mG = new THREE.MeshBasicMaterial({ color: 0x00ff00, fog: false }), mK = new THREE.MeshBasicMaterial({ color: 0x000000, fog: false, side: THREE.DoubleSide });
      const guardado: [any, any][] = [];
      scene.traverse((o: any) => {
        if (!o.material || !(o.isMesh) || o.userData?.realista) return; guardado.push([o, o.material]); const nom = String(o.name ?? '');
        o.material = /neteo-techos|neteo-fv/.test(nom) ? mB : (o.isInstancedMesh && o.geometry?.attributes?.aParte) ? mG : propuesta.includes(o) && /fachada|muro|cajas|lama|jardinera|suelo/.test(nom) ? mR : mK;
      });
      const fog0 = scene.fog; scene.fog = null; const rt0 = renderer.getRenderTarget(); const tm0 = renderer.toneMapping; renderer.toneMapping = THREE.NoToneMapping;
      const cc0 = new THREE.Color(); renderer.getClearColor(cc0); const ca0 = renderer.getClearAlpha(); renderer.setClearColor(0x000000, 1);
      // candidatos
      const anillos = [...hEsc.map((h) => h.ring), ...anillosEntorno];
      const distMuro = (x: number, y: number) => { let d = 1e9; for (const r of anillos) for (let i = 0; i < r.length; i++) { const [x1, y1] = r[i], [x2, y2] = r[(i + 1) % r.length]; const dx = x2 - x1, dy = y2 - y1; const L2 = dx * dx + dy * dy || 1; const t = Math.max(0, Math.min(1, ((x - x1) * dx + (y - y1) * dy) / L2)); d = Math.min(d, Math.hypot(x - x1 - t * dx, y - y1 - t * dy)); } return d; };
      const plantas = (E.vegetacion ?? []).filter((q) => (q.altura_m ?? 0) > 0.6).map((q) => { const w = aXY(q.pos); return [w[0], w[1], 6 + (q.radio_copa_m ?? 1.5)]; });   // R1: nunca a menos de 6 m de una copa
      const cand: { x: number; y: number; dir: P }[] = [{ x: 0, y: 0, dir: obs.dir }];
      // R1: también calles frente a los edificios intervenidos (si la propuesta está lejos del observador inicial)
      const focos = E.edificios.filter((b) => (b.intervenciones?.length ?? 0) + (b.fachadas?.length ?? 0) > 0).map((b) => aXY(centroide(limpio(b.huella[0]))));
      for (const c of E.calles) for (let i = 0; i < c.eje.length - 1; i++) {
        if (/foot|path|ped|cycle|steps|service/.test(c.clase)) continue;
        const A = aXY(c.eje[i]), B = aXY(c.eje[i + 1]); const L = Math.hypot(B[0] - A[0], B[1] - A[1]); if (L < 1) continue;
        const dir: P = [(B[0] - A[0]) / L, (B[1] - A[1]) / L];
        for (let t = 3; t < L - 2; t += 8) { const x = A[0] + dir[0] * t, y = A[1] + dir[1] * t; if (Math.hypot(x, y) < 110 || focos.some((f) => Math.hypot(f[0] - x, f[1] - y) < 55)) cand.push({ x, y, dir }); }
      }
      { const paso = Math.max(1, Math.ceil(cand.length / 56)); const sel = cand.filter((_, i) => i % paso === 0); cand.splice(0, cand.length, ...sel); }   // presupuesto: ≤ 56 × 8 renders repartidos (criterio de 4 s)
      let mejor = { sc: -1e9, x: 0, y: 0, az: azMirada, dir: obs.dir as P }, mejorT = { sc: 0, x: 0, y: 0, az: 0 };
      // R1: las 8 vistas de K candidatos se dibujan en un atlas (viewport por baldosa) y se leen con UN readPixels por lote,
      // cediendo un cuadro entre lotes. Antes eran hasta 448 readPixels síncronos (~320 ms de bloqueo durante el vuelo).
      // R1 (pedido de Jean): entre vistas parecidas gana la más cercana a donde mira el usuario ahora (centro del mapa):
      // la entrada recorre el camino más corto y nunca cruza la zona.
      const cm = ctx.map.getCenter(); const [cmx, cmy] = e.pj.xy(cm.lng, cm.lat);
      const cerca = (x: number, y: number) => 0.12 * Math.min(1, Math.hypot(x - cmx, y - cmy) / 300);
      const evals: { sc: number; est: number; x: number; y: number; az: number; dir: P; dc: number }[] = [];
      // R1: los 8 rumbos van a lo largo de la calle (eje de la calzada), hacia adelante y hacia atrás: profundidad y cielo en el cuadro
      const azDeK = (c: { dir: P }, k: number) => (azDe(c.dir[0], c.dir[1]) + (k >= 4 ? 180 : 0) + [-20, -8, 8, 20][k % 4] + 360) % 360;
      const K = 4; const atlas = new THREE.WebGLRenderTarget(W * 8, H * K); atlas.scissorTest = true; const abuf = new Uint8Array(W * 8 * H * K * 4);
      // ≥ 13 m de la fachada más cercana; en pasajes angostos donde ningún punto llega, el umbral baja al mejor disponible
      const conDm = cand.map((c) => ({ c, dm: distMuro(c.x, c.y) }));
      const dmMax = Math.max(0, ...conDm.map((v) => v.dm)); const umbral = Math.min(13, Math.max(4, dmMax * 0.85));
      let validos = conDm.filter(({ c, dm }) => dm >= umbral && !plantas.some((q) => Math.hypot(q[0] - c.x, q[1] - c.y) < q[2]));
      // con mucho arbolado no queda ningún punto a 6 m de toda copa: se relaja a 2,5 m y luego a la fachada mínima
      if (validos.length < 3) validos = conDm.filter(({ c, dm }) => dm >= umbral && !plantas.some((q) => Math.hypot(q[0] - c.x, q[1] - c.y) < q[2] - 3.5));
      if (validos.length < 3) validos = conDm.filter(({ dm }) => dm >= Math.min(umbral, 6));
      // sin calles útiles (p. ej. un edificio seleccionado en el centro, con torres alrededor): grilla de 6 m hasta 90 m del
      // observador, fuera de edificios; gana lo más lejos de toda fachada (≥ 13 m si existe), mirando hacia la selección
      if (validos.length < 3) {
        const grilla: { c: { x: number; y: number; dir: P }; dm: number }[] = [];
        for (let gx = -90; gx <= 90; gx += 6) for (let gy = -90; gy <= 90; gy += 6) {
          if (Math.hypot(gx, gy) > 90 || anillos.some((r) => dentro([gx, gy], r))) continue;
          const L = Math.hypot(gx, gy) || 1; grilla.push({ c: { x: gx, y: gy, dir: [-gx / L, -gy / L] as P }, dm: distMuro(gx, gy) });
        }
        const gmax = Math.max(0, ...grilla.map((v) => v.dm)); const u2 = Math.min(13, gmax * 0.85);
        validos = grilla.filter((v) => v.dm >= u2).sort((a, b) => b.dm - a.dm).slice(0, 24);
      }
      (window as any).__neteoInmVista = { candidatos: cand.length, validos: validos.length, umbral: +umbral.toFixed(1), dmMax: +dmMax.toFixed(1) };
      for (let l = 0; l < validos.length; l += K) {
        const lote = validos.slice(l, l + K);
        renderer.setRenderTarget(atlas);
        lote.forEach(({ c }, jc) => {
          cam.position.set(c.x, OJO, -c.y);
          for (let k = 0; k < 8; k++) {
            cam.rotation.y = -azDeK(c, k) * Math.PI / 180; cam.rotation.x = 6 * Math.PI / 180; cam.updateMatrixWorld();
            atlas.viewport.set(k * W, jc * H, W, H); atlas.scissor.set(k * W, jc * H, W, H); renderer.setRenderTarget(atlas);
            renderer.render(scene, cam);
          }
        });
        renderer.setRenderTarget(null);
        await leerPixelesAsync(renderer, atlas, 0, 0, W * 8, H * K, abuf);   // sin bloquear: resuelve 1–2 cuadros después
        lote.forEach(({ c, dm }, jc) => {
          for (let k = 0; k < 8; k++) {
            const az = azDeK(c, k); let r = 0, g = 0, bl = 0;
            for (let y = 0; y < H; y++) { const fila = ((jc * H + y) * W * 8 + k * W) * 4; for (let x = 0; x < W; x++) { const i = fila + x * 4; if (abuf[i] > 127) r++; else if (abuf[i + 2] > 127) bl++; else if (abuf[i + 1] > 127) g++; } }
            const n = W * H; const fg = g / n;
            // más cambio estructural visible, pocos árboles tapando (si dominan, penaliza) y lejos del muro (hasta 12 m)
            const sc = (r + 1.5 * bl) / n - 0.8 * Math.max(0, fg - 0.12) + 0.06 * Math.min(12, dm) / 12;
            evals.push({ sc, est: (r + 1.5 * bl) / n, x: c.x, y: c.y, az, dir: c.dir, dc: cerca(c.x, c.y) });
            if (bl / n > mejorT.sc) mejorT = { sc: bl / n, x: c.x, y: c.y, az };
          }
        });
      }
      atlas.dispose(); void buf; void rt;
      // R1: primero que se VEA el cambio (puntaje de visibilidad); entre las vistas casi tan buenas (≥ 85 % de la mejor),
      // la más cercana a donde mira el usuario. Antes la cercanía restaba al puntaje y podía ganar una vista sin cambios.
      if (evals.length) {
        const max = Math.max(...evals.map((v) => v.sc));
        const buenas = evals.filter((v) => v.sc >= (max > 0 ? max * 0.85 : max - 0.01)).sort((a, b) => a.dc - b.dc);
        const b0 = buenas[0]; mejor = { sc: b0.sc, x: b0.x, y: b0.y, az: b0.az, dir: b0.dir };
        (mejor as any).est = b0.est;   // la visibilidad del cambio desde la vista ELEGIDA
      }
      for (const [o, m] of guardado) o.material = m;
      scene.fog = fog0; renderer.toneMapping = tm0; renderer.setClearColor(cc0, ca0); renderer.setRenderTarget(rt0); rt.dispose(); [mR, mB, mG, mK].forEach((m) => m.dispose());
      return { mejor, mejorT, n: cand.length };
    };
    let avisoEl: HTMLElement | null = null, avisoSoloCalle = false;
    const vista = await elegirVista();
    // INM (Jean, 06-12): con un EDIFICIO seleccionado (Optimizar) se entra directo en vista dron encuadrando las caras y el techo
    // intervenidos, con las cifras del plan (no las de la vereda). Un plan de energía (FV, bomba de calor) actúa en el techo:
    // entrar a la vereda mirando un muro mostraba un antes y un después iguales.
    const planEd: any = (E as any).plan_edificio ?? S?.fins?.[S?.elegida]?.plan ?? null;
    const focoEd = E.edificios.find((b) => b.foco) ?? null;
    const esEdificio = !!focoEd || !!planEd?.items?.length;
    const ivFoco = ((focoEd?.intervenciones ?? []) as any[]).map((x) => String(x.plan_id ?? x.tipo ?? ''));
    const RE_TECHO = /^(en_fv_techo|techo_|env_cubierta_fria|en_solar_termico|en_bomba_calor|en_clima_vrf|vol_ampliacion_madera|agua_cosecha_lluvia|solar_pv|biosolar)/;
    const RE_FACHADA = /^(env_sate_eifs|env_termopanel|env_dvh_control_solar|env_alero_norte|env_lamas_poniente|env_persianas_exteriores|en_bipv_fachada|verde_|vol_balcones|pp_|brise_jardinera|fachada_verde|enredadera_cables)/;
    const enTecho = ivFoco.some((id) => RE_TECHO.test(id)) || (!!focoEd?.techo?.tipo && focoEd.techo.tipo !== 'plano');
    const enFachada = ivFoco.some((id) => RE_FACHADA.test(id)) || (focoEd?.fachadas?.length ?? 0) > 0;
    /** Pose dron que encuadra el edificio en foco: desde la cara intervenida (o desde la calle elegida), más empinada si lo
     *  intervenido está en el techo, a ≥ 32 m y sobre los vecinos cercanos. Mundo: x este, y arriba, z −norte. */
    const poseEdificio = (): { x: number; y: number; z: number; az: number; alt: number } | null => {
      if (!focoEd?.huella?.[0]) return null;
      const ring = limpio(focoEd.huella[0]).map(aXY); if (ring.length < 3) return null;
      const c = centroide(ring); const hF = Math.max(3, focoEd.altura_m ?? 10);
      const R = Math.max(8, ...ring.map((q) => Math.hypot(q[0] - c[0], q[1] - c[1])));
      const V: Record<string, P> = { N: [0, 1], S: [0, -1], E: [1, 0], O: [-1, 0] };
      let dx = 0, dy = 0; for (const x of (focoEd.intervenciones ?? []) as any[]) { const v = V[x.cara]; if (v && RE_FACHADA.test(String(x.plan_id ?? x.tipo ?? ''))) { dx += v[0]; dy += v[1]; } }
      if (Math.hypot(dx, dy) < 0.1) { dx = vista.mejor.x - c[0]; dy = vista.mejor.y - c[1]; }
      if (Math.hypot(dx, dy) < 0.1) { dx = 0.6; dy = -0.8; }
      const L = Math.hypot(dx, dy); dx /= L; dy /= L;
      const alt = enTecho && !enFachada ? -48 : enTecho ? -38 : -24;
      const a = (-alt * Math.PI) / 180; const hT = enTecho ? hF : hF * 0.5;
      // distancia oblicua para que el edificio (radio R, alto hF) quepa en el cuadro (fov vertical ≈ 70°)
      let dist = Math.max(35, (R * 1.1 + hF * 0.4) / Math.tan((30 * Math.PI) / 180));
      if (hT + dist * Math.sin(a) < 32) dist = (32 - hT) / Math.sin(a);
      // sobre los vecinos que quedan entre la cámara y el edificio
      const todos = [...hEsc.map((h) => ({ ring: h.ring, h: h.h })), ...edifEntorno];
      for (let k = 0; k < 6; k++) {
        const D = dist * Math.cos(a), H = hT + dist * Math.sin(a);
        const tapa = todos.some((b) => { const q = centroide(b.ring); const t = (q[0] - c[0]) * dx + (q[1] - c[1]) * dy; if (t < R || t > D) return false; const lat = Math.abs((q[0] - c[0]) * dy - (q[1] - c[1]) * dx); return lat < R && b.h > hT + (H - hT) * (t / D) - 3; });
        if (!tapa) break; dist *= 1.25;
      }
      const D = dist * Math.cos(a), H = hT + dist * Math.sin(a);
      const x = c[0] + dx * D, y = c[1] + dy * D;
      (window as any).__neteoInmPoseEdificio = { H: Math.round(H), D: Math.round(D), alt, enTecho, enFachada, ivFoco };
      return { x, y: H, z: -y, az: azDe(c[0] - x, c[1] - y), alt };
    };
    const pdEd = esEdificio ? poseEdificio() : null;
    // R1: si la alternativa no cambia nada a la vista, decirlo en pantalla en vez de mostrar un antes y un después idénticos
    {
      const nInterv = E.edificios.reduce((k, b) => k + (b.intervenciones?.length ?? 0) + (b.fachadas?.length ?? 0), 0)
        + (E.vegetacion ?? []).filter((v) => !v.existente && v.tipo !== 'arbol_existente' && v.tipo !== 'existente').length + (((E as any).suelos ?? []).length);
      // F4 (QA4 M3): la vegetación nueva también es intervención visible (antes solo fachadas, FV y suelos): con árboles
      // nuevos frente a la cámara el aviso «casi no se ven» era falso
      const nVegNueva = (E.vegetacion ?? []).filter((v) => !v.existente && v.tipo !== 'arbol_existente' && v.tipo !== 'existente' && Math.hypot(...aXY(v.pos).map((c, i) => c - (i ? vista.mejor.y : vista.mejor.x)) as [number, number]) < 60).length;
      const est = ((vista.mejor as any).est ?? 1) + Math.min(0.05, nVegNueva * 0.01);
      // INM: con un edificio la cámara ya encuadra lo intervenido (vista dron): sin el aviso de las veredas. Si el plan solo actúa
      // en el techo y en equipos, desde la calle no se ve: se avisa solo cuando se baja a la calle.
      const DIBUJADOS = /^(en_fv_techo|techo_|env_cubierta_fria|en_solar_termico|en_bomba_calor|en_clima_vrf|vol_|agua_cosecha_lluvia|env_sate_eifs|env_termopanel|env_dvh_control_solar|env_alero_norte|env_lamas_poniente|env_persianas_exteriores|en_bipv_fachada|verde_|pp_|solar_pv|biosolar|brise_jardinera|fachada_verde|enredadera_cables)/;
      const txtEd = !esEdificio ? null : !ivFoco.some((id) => DIBUJADOS.test(id)) && !enTecho && !enFachada
        ? 'Esta alternativa no cambia el exterior del edificio (equipos interiores, aislación interior o materiales): el antes y el después se ven iguales.'
        : enTecho && !enFachada ? 'Esta alternativa actúa en el techo y en equipos: mira desde arriba («Subir a vista dron»).' : '';
      avisoSoloCalle = esEdificio && enTecho && !enFachada;
      const txt = txtEd != null ? txtEd : !nInterv ? 'Esta alternativa no tiene intervenciones visibles en la calle: el antes y el después se ven iguales. Elige otra alternativa o revisa el encargo.'
        : est < 0.03 ? 'Desde las veredas de la selección casi no se ven las intervenciones de esta alternativa (están en techos o lejos). Usa «Recorrido» o mira hacia arriba.' : '';
      if (txt) {
        const av = document.createElement('div');
        av.style.cssText = 'position:absolute;left:50%;top:84px;transform:translateX(-50%);max-width:min(620px,80vw);padding:10px 16px;border-radius:10px;background:rgba(20,18,30,.72);color:#f1eefb;font:12px/1.5 ui-monospace,monospace;letter-spacing:.04em;text-align:center;pointer-events:none';
        av.className = 'nti-aviso'; av.textContent = txt; e.ui.appendChild(av); avisoEl = av; if (avisoSoloCalle && pdEd) av.style.display = 'none';
      }
      (window as any).__neteoInmVisible = { intervenciones: nInterv, visibilidad: +est.toFixed(4), aviso: txt };
      // R1 (Jean): si casi no cambia nada desde la calle, ofrecer la finalista que más transforma, sin salir de la inmersión
      const fins: any[] = S?.fins ?? []; const actual = S?.elegida ?? 0;
      const puntaje = (f: any) => { const es = f?.escena; if (es) return es.edificios.reduce((k: number, b: any) => k + (b.intervenciones?.length ?? 0) + (b.fachadas?.length ?? 0), 0) + (es.vegetacion ?? []).filter((v: any) => !v.existente && v.tipo !== 'arbol_existente').length + ((es.suelos ?? []).length) * 5; return (f?.sus?.['costo.capex_uf'] ?? 0) / 1000; };
      const otra = fins.map((f, i) => ({ i, p: puntaje(f) })).filter((x) => x.i !== actual).sort((a, b) => b.p - a.p)[0];
      if (txt && !esEdificio && otra && otra.p > puntaje(fins[actual])) {
        const b = document.createElement('button'); b.className = 'inm-ui nti-alt';
        b.style.cssText = 'position:absolute;left:50%;top:150px;transform:translateX(-50%);padding:8px 16px;border-radius:999px;border:1px solid rgba(167,139,250,.8);background:rgba(76,29,149,.55);color:#fff;font:11px ui-monospace,monospace;letter-spacing:.14em;text-transform:uppercase;cursor:pointer;pointer-events:auto';
        b.textContent = 'Ver la alternativa que más transforma'; e.ui.appendChild(b);
        b.onclick = async () => {
          b.disabled = true; b.textContent = 'armando la alternativa…';
          (window as any).__neteo?.acciones?.elegir?.(otra.i);
          const t0 = performance.now(); while (!(S.fins[otra.i]?.escena ?? (S.elegida === otra.i ? S.escenaRes : null)) && performance.now() - t0 < 8000) await new Promise((r) => setTimeout(r, 150));
          const E2 = S.fins[otra.i]?.escena ?? S.escenaRes; if (!E2) { b.textContent = 'no se pudo armar'; return; }
          await cambiarPropuesta(E2, S.fins[otra.i]);
          b.remove(); e.ui.querySelectorAll('div').forEach((d: any) => { if (d.textContent === txt) d.remove(); });
        };
      }
    }
    const P0 = { x: vista.mejor.x, y: vista.mejor.y };
    // el riel sigue la calle en el sentido más parecido a la mirada elegida
    let D0: P = vista.mejor.dir; { const dz = dirAltAz(0, vista.mejor.az); if (D0[0] * dz[0] + D0[1] * -dz[2] < 0) D0 = [-D0[0], -D0[1]]; }
    const azVista = vista.mejor.az;
    // con la malla real: el punto libre de calle más cercano (sin árbol ni fachada encima) según la malla misma (R2)
    if (frInm?.fr?.buscarCalle) { const c = frInm.fr.buscarCalle(P0.x, -P0.y, 25); if (c) { P0.x = c.x; P0.y = -c.z; } }
    if (pdEd) e.ojoEn(pdEd.x, pdEd.z, pdEd.az, pdEd.y, pdEd.alt); else e.ojoEn(P0.x, -P0.y, azVista);
    e.avance(0.55, 'preparando la calle');
    // F4 (QA4 B1): entorno listo para la pose de los OJOS antes del fundido. La ciudad R3 se había pedido con la cámara en el
    // origen y en la curva de entrada no se actualiza: al llegar a 'libre' recién cargaba la calle (pop-in de edificios).
    if (c3Inm?.c3) {
      const c3 = c3Inm.c3;
      e.entorno((async () => {
        camera.position.set(P0.x, OJO, -P0.y); camera.rotation.order = 'YXZ'; camera.rotation.set(7 * Math.PI / 180, -azVista * Math.PI / 180, 0); camera.updateMatrixWorld();
        const v = new THREE.Vector2(); renderer.getDrawingBufferSize(v); c3.tiles.setResolution(camera, Math.max(1, v.x), Math.max(1, v.y));
        const t0 = performance.now();
        while (performance.now() - t0 < 7000) {
          c3.tiles.update(); e.avance(0.55 + 0.35 * Math.min(1, (performance.now() - t0) / 7000));
          if (performance.now() - t0 > 400 && !c3.cargando()) break;
          await new Promise((r) => setTimeout(r, 100));
        }
        await Promise.race([c3.precalentar(renderer, camera), new Promise((r) => setTimeout(r, 2500))]);
        (window as any).__neteoInmEntorno = { ...((window as any).__neteoInmEntorno ?? {}), c3Ojos: { ms: Math.round(performance.now() - t0), cargando: c3.cargando(), stats: c3.stats?.() } };
      })());
    }

    // ---------------- R1 · vista dron (25–40 m) con la malla real de Google; a nivel de calle, R3 o procedural
    {
      const focos2 = E.edificios.filter((b) => (b.intervenciones?.length ?? 0) + (b.fachadas?.length ?? 0) > 0).map((b) => aXY(centroide(limpio(b.huella[0]))));
      const C: P = focos2.length ? [focos2.reduce((a, f) => a + f[0], 0) / focos2.length, focos2.reduce((a, f) => a + f[1], 0) / focos2.length] : [P0.x, P0.y];
      const poseDron = () => {
        if (pdEd) { const p = poseEdificio(); if (p) return p; }
        let dx = P0.x - C[0], dy = P0.y - C[1]; const L = Math.hypot(dx, dy); if (L < 5) { const a = (azVista + 180) * Math.PI / 180; dx = Math.sin(a); dy = Math.cos(a); } else { dx /= L; dy /= L; }
        // regla (coordinador, 05:40): sobre la altura de los vecinos (h_max a 150 m de la intervención + 15 m, mín. 32 m) y
        // retrocediendo hasta quedar a ≥ 60 m de toda fachada, con pitch entre −35° y −25° (−30° de partida)
        const todos = [...hEsc.map((h) => ({ ring: h.ring, h: h.h })), ...edifEntorno];
        const hmax = Math.max(0, ...todos.filter((b) => { const c = centroide(b.ring); return Math.hypot(c[0] - C[0], c[1] - C[1]) < 150; }).map((b) => b.h));
        const H = Math.max(32, hmax + 15);
        const dMuro = (x: number, y: number) => { let d = 1e9; for (const b of todos) { const c = centroide(b.ring); if (Math.hypot(c[0] - x, c[1] - y) > 200) continue; const r = b.ring; for (let i = 0; i < r.length; i++) { const [x1, y1] = r[i], [x2, y2] = r[(i + 1) % r.length]; const ex = x2 - x1, ey = y2 - y1; const L2 = ex * ex + ey * ey || 1; const t = Math.max(0, Math.min(1, ((x - x1) * ex + (y - y1) * ey) / L2)); d = Math.min(d, Math.hypot(x - x1 - t * ex, y - y1 - t * ey)); } } return d; };
        const D0 = Math.max(60, (H - 4) / Math.tan(30 * Math.PI / 180)), D1 = (H - 4) / Math.tan(25 * Math.PI / 180);
        let D = D0; while (D < D1 && dMuro(C[0] + dx * D, C[1] + dy * D) < 60) D += 5;
        const x = C[0] + dx * D, y = C[1] + dy * D;
        const alt = Math.max(-35, Math.min(-25, -Math.atan2(H - 4, D) * 180 / Math.PI));
        (window as any).__neteoInmPoseDron = { H: Math.round(H), hmax: Math.round(hmax), D: Math.round(D), alt: Math.round(alt), dMuro: Math.round(dMuro(x, y)) };
        return { x, y: H, z: -y, az: azDe(C[0] - x, C[1] - y), alt };
      };
      let enDron = false, fr: any = null, ocupado = false;
      const velo = document.createElement('div');
      velo.style.cssText = 'position:absolute;inset:0;opacity:0;pointer-events:none;transition:opacity .35s ease;display:flex;align-items:center;justify-content:center;background:radial-gradient(ellipse at 50% 42%, rgba(196,204,212,.97) 0%, rgba(150,160,172,.99) 70%, rgba(118,126,138,1) 100%);color:#2a2d36;font:11px ui-monospace,monospace;letter-spacing:.22em;text-transform:uppercase';
      e.ui.appendChild(velo);
      const tween = (a: any, b: any, ms: number, enMedio?: () => void) => new Promise<void>((res) => {
        const t0 = performance.now(); let medio = false;
        const f = (t: number) => {
          const u = Math.min(1, (t - t0) / ms), k = easeInOut(u);
          camera.position.set(a.x + (b.x - a.x) * k, a.y + (b.y - a.y) * k, a.z + (b.z - a.z) * k);
          e.mirada.az = (a.az + angDif(a.az, b.az) * k + 360) % 360; e.mirada.alt = a.alt + (b.alt - a.alt) * k; e.sucio();
          if (!medio && u >= 0.5) { medio = true; enMedio?.(); }
          if (u < 1) requestAnimationFrame(f); else res();
        };
        requestAnimationFrame(f);
      });
      const poseAct = () => ({ x: camera.position.x, y: camera.position.y, z: camera.position.z, az: e.mirada.az, alt: e.mirada.alt });
      const poseCalle = () => ({ x: P0.x, y: OJO, z: -P0.y, az: azVista, alt: 7 });
      const entornoCalle = (on: boolean) => { sombraSucia = true; for (const m of seleccionMapa) m.visible = on; for (const m of entornoProc) if (m.userData?.r1Oculto !== true) m.visible = on && !c3Inm; if (c3Inm?.c3?.raiz) c3Inm.c3.raiz.visible = on; for (const m of sueloEscena) m.visible = on; if (fr) fr.fr.raiz.visible = !on; e.sucio(); };
      const btn = document.createElement('button'); btn.className = 'inm-ui nti-dron';
      btn.style.cssText = 'position:absolute;right:16px;top:64px;padding:8px 14px;border-radius:999px;border:1px solid rgba(255,255,255,.55);background:rgba(20,22,30,.55);color:#fff;font:11px ui-monospace,monospace;letter-spacing:.14em;text-transform:uppercase;cursor:pointer;pointer-events:auto';
      const pintarBtn = () => { btn.textContent = enDron ? 'Bajar a la calle' : 'Subir a vista dron'; if (avisoEl && avisoSoloCalle) avisoEl.style.display = enDron ? 'none' : ''; };
      pintarBtn(); e.ui.appendChild(btn);
      // F4 (QA4 G1): la vista dron entra AL TIRO con el respaldo (R3/procedural, que se ve bien desde arriba) y la malla real se
      // espera en segundo plano con un aviso discreto. Regla: la malla solo se muestra si queda NÍTIDA (≥ 20 teselas visibles,
      // 0 gruesas, ≥ 95 % listas); a los 12 s sin nitidez se declara el respaldo; si llega a nítida después (hasta 45 s), se
      // cambia con un fundido suave. Antes: 25–28 s de velo y, al cumplirse el tope, malla gruesa con triángulos estirados.
      const TOPE_DRON = 12000, TOPE_TARDE = 45000;
      const avisoDron = document.createElement('div');
      // V5 #8: sin texto técnico visible («vista de respaldo · malla real · 47 %»): un punto gris de 7 px con el estado en el title
      avisoDron.style.cssText = 'position:absolute;left:16px;bottom:16px;width:7px;height:7px;border-radius:50%;background:rgba(200,200,205,.75);box-shadow:0 0 0 1px rgba(0,0,0,.25);pointer-events:auto;cursor:help;transition:opacity .6s';
      avisoDron.setAttribute('role', 'img'); avisoDron.setAttribute('aria-label', 'Estado de la malla real');
      let esperaMalla: Promise<void> | null = null, cancelarMalla = false;
      const fundirAMalla = async (r: any) => {
        velo.style.transition = 'opacity .3s ease'; velo.textContent = ''; velo.style.opacity = '0.55';
        await new Promise((res) => setTimeout(res, 320));
        if (cancelarMalla) { r.fr.raiz.visible = true; r.quitar(); return; }   // salió durante la pausa: soltar la malla (si no, queda colgada y el mapa parpadea)
        fr = r; limpiarDron = () => { r.fr.raiz.visible = true; r.quitar(); };
        if (enDron) entornoCalle(false);
        velo.style.opacity = '0'; setTimeout(() => { velo.style.transition = 'opacity .35s ease'; }, 400);
      };
      const cargarMallaDron = (F: any) => (esperaMalla ??= (async () => {
        const r = await F.fotorrealEnInmersion(e).catch(() => null);
        if (!r) { avisoDron.title = 'vista simplificada'; return; }
        // oculta mientras carga (la cola de teselas no depende de la visibilidad): nunca se ve la malla gruesa
        r.fr.raiz.visible = false;
        (r.fr.tiles as any).__errorDeseado = 12;   // a 30–60 m basta un error de pantalla de 12 px
        const t0 = performance.now(); const barra = barraProgreso(r.fr, TOPE_DRON, t0); let ok = false, motivo = '';
        e.ui.appendChild(avisoDron); avisoDron.style.opacity = '1';
        while (!cancelarMalla) {
          const pr = r.fr.progreso(), q = r.fr.calidad?.(), dt = performance.now() - t0;
          if (q && q.visibles >= 20 && q.gruesas === 0 && pr.fraccion >= 0.95 && !r.fr.cargando()) { ok = true; motivo = 'nítido'; break; }
          if (dt > TOPE_TARDE) { motivo = 'tope 45 s'; break; }
          avisoDron.title = dt < TOPE_DRON ? barra.texto('cargando ciudad') : 'vista simplificada';
          await new Promise((res) => setTimeout(res, 250));
        }
        if (cancelarMalla && !ok) motivo = 'cancelada';
        (window as any).__neteoInmDron = { ok, motivo, ms: Math.round(performance.now() - t0), calidad: r.fr.calidad?.(), progreso: r.fr.progreso?.() };
        if (ok && cancelarMalla) { r.fr.raiz.visible = true; r.quitar(); return; }
        if (ok) { avisoDron.title = 'ciudad lista'; await fundirAMalla(r); setTimeout(() => { avisoDron.style.opacity = '0'; }, 1200); }
        else { r.fr.raiz.visible = true; r.quitar(); avisoDron.title = 'vista simplificada'; esperaMalla = null; }
      })());
      // sin malla: respaldo PROCEDURAL completo (celdas hasta 700 m); la ciudad R3 solo trae el detalle cargado para los ojos
      // y desde 30–60 m se veía una llanura (medido F4, Providencia)
      const respaldoDron = () => { sombraSucia = true; for (const m of entornoProc) m.visible = true; if (c3Inm?.c3?.raiz) c3Inm.c3.raiz.visible = false; for (const m of sueloEscena) m.visible = true; e.sucio(); };
      const pedirMalla = async () => {
        if (fr) return;
        const F = await import('../../render/fotorreal').catch(() => null);
        if (F?.fuenteFotorreal?.()) { cancelarMalla = false; void cargarMallaDron(F); }
        else { avisoDron.title = 'vista simplificada'; e.ui.appendChild(avisoDron); }
      };
      const subir = async () => {
        const pd = poseDron();
        const t0 = performance.now();
        await tween(poseAct(), pd, 1800, () => { if (fr) entornoCalle(false); else respaldoDron(); });
        enDron = true; pintarBtn();
        (window as any).__neteoInmDronEntrada = { ms: Math.round(performance.now() - t0), conMalla: !!fr };
        await pedirMalla();
      };
      // INM: con un edificio la entrada ya llega a la pose dron (ojoEn con alto y mirada); aquí solo se deja el estado en dron
      if (pdEd) { enDron = true; respaldoDron(); pintarBtn(); (window as any).__neteoInmDronEntrada = { ms: 0, conMalla: false, edificio: true }; void pedirMalla(); }
      const bajar = async () => { if (!fr) cancelarMalla = true; avisoDron.style.opacity = '0'; await tween(poseAct(), poseCalle(), 1800, () => entornoCalle(true)); enDron = false; pintarBtn(); };
      btn.onclick = async () => { if (ocupado) return; ocupado = true; btn.disabled = true; try { if (enDron) await bajar(); else await subir(); } finally { ocupado = false; btn.disabled = false; } };
      cancelarDron = () => { cancelarMalla = true; };
      // V5 #8 (decisión ya tomada): bajo 30 m NUNCA la malla de Google, sea cual sea el camino (recorrido, WASD, malla que llega
      // tarde): si la cámara baja de 30 m con la malla a la vista, vuelve la escena modelada y el botón queda en «Subir a vista dron»
      calleSinMalla = () => { if (fr && fr.fr?.raiz?.visible && camera.position.y < 30) { entornoCalle(true); if (enDron) { enDron = false; pintarBtn(); } } };
      dronApi = { enDron: () => enDron, bajar: async () => { if (ocupado) return; ocupado = true; btn.disabled = true; try { await bajar(); } finally { ocupado = false; btn.disabled = false; } } };
      // DEMO: órbita suave alrededor del edificio (misma altura y mirada), para el recorrido automático
      const orbitar = (ms = 6000, grados = 70) => new Promise<void>((res) => {
        const x0 = camera.position.x - C[0], y0 = -camera.position.z - C[1]; const R = Math.max(40, Math.hypot(x0, y0)); const a0 = Math.atan2(y0, x0);
        const H = camera.position.y; const alt = e.mirada.alt; const t0 = performance.now();
        const paso = () => {
          const u = Math.min(1, (performance.now() - t0) / ms); const k = u * u * (3 - 2 * u);
          const a = a0 + k * grados * Math.PI / 180; const x = C[0] + R * Math.cos(a), y = C[1] + R * Math.sin(a);
          camera.position.set(x, H, -y); e.mirada.az = azDe(C[0] - x, C[1] - y); e.mirada.alt = alt; e.sucio();
          if (u < 1 && (window as any).__neteoInmDronApi) requestAnimationFrame(paso); else res();
        };
        requestAnimationFrame(paso);
      });
      (window as any).__neteoInmDronApi = { subir, bajar, orbitar, enDron: () => enDron, conMalla: () => !!fr };
    }
    const largo = 24;
    const pts = [0, 0.25, 0.5, 0.75, 1].map((f, i) => {
      const s2 = f * largo, lat0 = [0, 0.25, -0.15, 0.2, 0][i];
      return new THREE.Vector3(P0.x + D0[0] * s2 - D0[1] * lat0, OJO, -(P0.y + D0[1] * s2 + D0[0] * lat0));
    });
    const riel = new THREE.CatmullRomCurve3(pts, false, 'centripetal');
    // techo verde con línea de vista libre: el (punto, rumbo) donde más techo intervenido se ve, mirando 14° hacia arriba
    const techo = vista.mejorT.sc > 0.0002 ? { desde: [vista.mejorT.x, -vista.mejorT.y], az: vista.mejorT.az, alt: 11, x: 0, z: 0, frac: vista.mejorT.sc } : null;
    // V5 #8: el recorrido es a nivel de calle: si se pide desde la vista dron, primero baja (y deja la escena modelada)
    const recorrido = async () => { if (!estado.riel && dronApi?.enDron()) await dronApi.bajar(); estado.riel = estado.riel ? null : { t0: performance.now() }; pintar(); };

    // ---------------- interfaz
    const ui = document.createElement('div');
    ui.innerHTML = `
      <style>
        .nti{position:absolute;inset:0;pointer-events:none;font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;color:#f4f2ec;opacity:0;transition:opacity 1s ease .2s}
        .inm-ui-capa.inm-listo .nti{opacity:1}
        .nti-top{position:absolute;top:20px;left:0;right:0;text-align:center;font-size:12px;letter-spacing:.24em;text-transform:uppercase;color:rgba(255,255,255,.9);text-shadow:0 1px 3px rgba(0,0,0,.55),0 0 18px rgba(0,0,0,.35)}
        .nti-top small{display:block;margin-top:6px;font-size:10px;letter-spacing:.18em;opacity:.75}
        .nti-salir{position:absolute;top:14px;right:18px;pointer-events:auto;background:rgba(18,16,24,.42);color:#ece9f8;border:1px solid rgba(167,139,250,.45);border-radius:999px;padding:7px 14px;font:11px ui-monospace,monospace;letter-spacing:.14em;cursor:pointer;backdrop-filter:blur(8px)}
        .nti-abajo{position:absolute;left:0;right:0;bottom:18px;display:flex;flex-direction:column;align-items:center;gap:12px}
        .nti-cifras{display:flex;gap:10px;flex-wrap:wrap;justify-content:center;max-width:min(980px,94vw)}
        .nti-c{min-width:200px;max-width:300px;padding:10px 14px 9px;border-radius:12px;background:rgba(16,15,22,.5);border:1px solid rgba(255,255,255,.1);backdrop-filter:blur(10px)}
        .nti-c .k{font-size:9.5px;letter-spacing:.2em;text-transform:uppercase;color:rgba(230,226,245,.7)}
        .nti-c .v{font:300 30px/1.1 ui-sans-serif,system-ui,sans-serif;letter-spacing:-.01em;margin-top:4px;font-variant-numeric:tabular-nums;color:#fff}
        .nti-c .v em{font-style:normal;font-size:14px;color:rgba(240,238,250,.75);margin-left:6px;letter-spacing:0}
        .nti-c .s{font-size:10px;line-height:1.45;color:rgba(225,222,240,.72);margin-top:4px}
        .nti-fila{display:flex;gap:10px;align-items:center;pointer-events:auto}
        .nti-seg{display:flex;gap:2px;padding:3px;border-radius:999px;background:rgba(16,15,22,.5);border:1px solid rgba(255,255,255,.1);backdrop-filter:blur(10px)}
        .nti-seg button,.nti-chip{background:none;border:0;color:#d9d5ec;font:11px ui-monospace,monospace;letter-spacing:.14em;text-transform:uppercase;padding:8px 16px;border-radius:999px;cursor:pointer;transition:all .35s ease}
        .nti-seg button.on{background:rgba(167,139,250,.32);color:#fff;box-shadow:inset 0 0 0 1px rgba(167,139,250,.7)}
        .nti-chip{background:rgba(16,15,22,.5);border:1px solid rgba(255,255,255,.14);backdrop-filter:blur(10px)}
        .nti-chip.on{border-color:${LILA};color:#fff}
        .nti-ayuda{font-size:10px;letter-spacing:.16em;color:rgba(255,255,255,.78);text-shadow:0 1px 3px rgba(0,0,0,.6)}
        /* F4 (QA4 M2): las fuentes van plegadas tras un ícono ⓘ (antes tapaban la tarjeta «Ruta accesible») */
        .nti-info{position:absolute;right:16px;bottom:16px;pointer-events:auto;background:rgba(16,15,22,.5);color:#e9e6f6;border:1px solid rgba(255,255,255,.18);border-radius:999px;padding:6px 11px;font:11px ui-monospace,monospace;letter-spacing:.12em;cursor:pointer;backdrop-filter:blur(10px)}
        .nti-info[aria-expanded="true"]{border-color:${LILA};color:#fff}
        .nti-fuente{position:absolute;right:16px;bottom:54px;width:min(340px,calc(100vw - 32px));max-height:50vh;overflow:auto;pointer-events:auto;padding:12px 14px;border-radius:12px;background:rgba(16,15,22,.82);border:1px solid rgba(255,255,255,.12);backdrop-filter:blur(10px);font-size:10px;line-height:1.55;color:rgba(240,238,250,.85);display:none}
        .nti-fuente.on{display:block}
        @media (max-width:900px){.nti-c{min-width:150px}}
        /* F4 (QA4 G4): móvil. Fila de botones arriba, encabezado debajo, tarjetas en carrusel horizontal abajo */
        @media (max-width:640px){
          .nti-salir{top:10px;right:12px;padding:7px 11px;font-size:10px}
          .nti-dron{top:10px !important;right:auto !important;left:12px;padding:7px 11px !important;font-size:10px !important;letter-spacing:.1em !important}
          .nti-top{top:52px;left:12px;right:96px;text-align:left;font-size:10px;letter-spacing:.14em;line-height:1.45}
          .nti-top small{font-size:9px;letter-spacing:.1em;margin-top:3px}
          .nti-aviso{top:104px !important;left:12px !important;right:12px;transform:none !important;max-width:none !important;padding:7px 10px !important;font-size:10px !important;line-height:1.4 !important;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}
          .nti-alt{top:170px !important;font-size:10px !important;padding:6px 12px !important;max-width:calc(100vw - 24px);white-space:nowrap}
          .nti-abajo{bottom:10px;gap:8px}
          .nti-cifras{flex-wrap:nowrap;justify-content:flex-start;overflow-x:auto;scroll-snap-type:x mandatory;max-width:100vw;width:100%;padding:0 12px;box-sizing:border-box;gap:8px;pointer-events:auto;scrollbar-width:none;-webkit-overflow-scrolling:touch}
          .nti-cifras::-webkit-scrollbar{display:none}
          .nti-c{flex:0 0 78%;min-width:0;max-width:none;scroll-snap-align:center;padding:8px 12px 7px}
          .nti-c .v{font-size:22px}
          .nti-c .s{font-size:9.5px;max-height:3.2em;overflow:hidden}
          .nti-fila{gap:6px}
          .nti-seg button,.nti-chip{padding:7px 11px;font-size:10px;letter-spacing:.1em}
          .nti-ayuda{display:none}
          .nti-info{top:50px;bottom:auto;right:12px;padding:5px 8px;font-size:10px}
          .nti-fuente{top:84px;bottom:auto;right:12px;left:12px;width:auto}
        }
      </style>
      <div class="nti">
        <div class="nti-top"></div>
        <button class="nti-salir inm-ui" data-a="salir">SALIR · ESC</button>
        <div class="nti-abajo">
          <div class="nti-cifras inm-ui"></div>
          <div class="nti-fila inm-ui">
            <div class="nti-seg"><button data-a="antes">Antes</button><button data-a="despues">Después</button></div>
            <button class="nti-chip" data-a="riel">▶ recorrido 20 s</button>
          </div>
          <div class="nti-ayuda">mantén B para ver el antes · arrastra para mirar · WASD para caminar</div>
        </div>
        <button class="nti-info inm-ui" data-a="info" aria-expanded="false" title="Fuentes y método">ⓘ fuentes</button>
        <div class="nti-fuente inm-ui"></div>
      </div>`;
    e.ui.append(ui);
    const $ = (s: string) => ui.querySelector(s) as HTMLElement;
    ui.addEventListener('click', (ev) => {
      const a = (ev.target as HTMLElement).closest('[data-a]')?.getAttribute('data-a');
      if (a === 'info') { const f = $('.nti-fuente'); const on = !f.classList.contains('on'); f.classList.toggle('on', on); $('.nti-info').setAttribute('aria-expanded', String(on)); return; }
      if (a === 'salir') e.salir(); else if (a === 'antes' || a === 'despues') ir(a); else if (a === 'riel') recorrido();
    });
    const calle = obs.calle ? ` · ${obs.calle}` : '';
    // F4 (QA4 M5): el encabezado se repinta en pintar() (antes una sola vez: cambiar de alternativa no cambiaba el rótulo)
    const pintarTop = () => { $('.nti-top').innerHTML = `<span class="lugar">${E.origen.comuna ?? 'NETEO'}${calle}</span> · ${etiqFecha} · sol a ${Math.round(sol.alt)}°<small>${alternativa ? `${alternativa} · ` : ''}mirar desde aquí${notaHora}</small>`; };

    const utci = metricas?.['calor.utci_vereda_c'], sombra = metricas?.['calor.sombra_vereda_frac'], emp = metricas?.['acceso.tramos_empeorados'];
    const lst = lineaBase?.calor?.lst_verano_c;
    const ruta = paq ? resumenPaquetes(paq).destinos.find((d) => /cesfam/i.test(d.id)) : undefined;
    const rutaEnPropuesta = /calle_rebaje|calle_ensanche|calle_cruce_elevado/.test(JSON.stringify(E.edificios.map((b) => b.intervenciones)) + JSON.stringify(E.superficies ?? []));
    function pintar() {
      pintarTop();
      const d = estado.v === 'despues';
      const segB = ui.querySelectorAll('.nti-seg button');
      segB[0].classList.toggle('on', !d); segB[1].classList.toggle('on', d);
      $('[data-a="riel"]').classList.toggle('on', !!estado.riel);
      const tarjetas: string[] = [];
      // INM: edificio (Optimizar) → las cifras del plan de la alternativa, las mismas de las tarjetas A/B/C del panel (FIN,
      // cifrasPlanDatos): energía o agua según la estrategia, carbono a 30 años y costo. Nada de UTCI, GVI ni ruta.
      if (esEdificio && planEd) {
        const pl = S?.fins?.[S?.elegida]?.plan ?? planEd;
        const cif = cifrasPlanDatos(pl, 2);
        const capex = metricas?.['costo.capex_uf']?.propuesta?.central ?? S?.fins?.[S?.elegida]?.sus?.['costo.capex_uf'] ?? pl?.totales?.costo_uf;
        if (Number.isFinite(capex)) cif.push([fmt(capex, 0), 'Costo · UF', 'Inversión de la alternativa (obra, equipos y trámites)']);
        for (const [v, l, tt] of cif) tarjetas.push(`<div class="nti-c" title="${tt}"><div class="k">${l}</div><div class="v">${d ? v : 'hoy'}<em>${d ? 'con esta alternativa' : `con la alternativa: ${v}`}</em></div><div class="s">${tt}</div></div>`);
        if (!tarjetas.length) tarjetas.push(`<div class="nti-c"><div class="k">Plan del edificio</div><div class="v">sin cifras</div><div class="s">el plan no entregó totales</div></div>`);
        $('.nti-cifras').innerHTML = tarjetas.join('');
        $('.nti-fuente').innerHTML = `Cifras del plan del edificio (${pl?.nombre ?? 'estrategia'}): motor NETEO, plan_edificio y catálogo de intervenciones, con sus fuentes en la ficha. Sol: posición calculada para el ${etiqFecha}${notaHora}.`;
        return;
      }
      // UTCI
      if (utci) {
        const c = utci.delta.central;
        tarjetas.push(`<div class="nti-c"><div class="k">UTCI en esta vereda ${CONF[utci.confianza] ?? ''}</div>
          <div class="v">${d ? `${signo(c)} °C<em>vs. hoy</em>` : `hoy<em>línea base</em>`}</div>
          <div class="s">${d ? `p10–p90: ${signo(utci.delta.p10)} a ${signo(utci.delta.p90)} °C · ${utci.confianza}` : `con la propuesta: ${signo(c)} °C · ${utci.confianza}`}${lst ? `<br>superficie hoy ${fmt(lst.valor?.media ?? lst.valor, 1)} °C (Landsat, ${lst.confianza} ${CONF[lst.confianza] ?? ''})` : ''}${sombra ? `<br>sombra en veredas ${fmt(100 * (d ? sombra.propuesta.central : sombra.base.central), 1)} % ${CONF[sombra.confianza] ?? ''}` : ''}</div></div>`);
      } else tarjetas.push(`<div class="nti-c"><div class="k">UTCI en esta vereda</div><div class="v">sin dato</div><div class="s">el motor no entregó calor.utci_vereda_c</div></div>`);
      // GVI
      const g = d ? estado.gvi.despues : estado.gvi.antes;
      tarjetas.push(`<div class="nti-c"><div class="k">Verde visible (GVI) ${CONF.modelado}</div>
        <div class="v">${Number.isFinite(g) ? `${fmt(g, 1)} %` : '…'}${Number.isFinite(g) && d ? `<em>hoy ${fmt(estado.gvi.antes, 1)} %</em>` : ''}</div>
        <div class="s">desde este punto, 18 vistas · modelado sobre el render</div></div>`);
      // ruta accesible
      if (ruta) {
        const si = d && rutaEnPropuesta;
        tarjetas.push(`<div class="nti-c"><div class="k">Ruta accesible al CESFAM ${CONF.estimado}</div>
          <div class="v">${si ? 'sí' : 'no'}<em>${fmt(ruta.largo_m, 0)} m${ruta.dentro_de_umbral ? '' : ' · fuera de 800 m'}</em></div>
          <div class="s">${si ? 'por diseño (OGUC 2.2.8)' : `faltan ${ruta.obras} obras de rebaje y vereda`}${d && emp ? ` · ${emp.propuesta.central === 0 ? 'esta alternativa no empeora ningún tramo' : `${fmt(emp.propuesta.central, 0)} tramos empeorados`} ${CONF[emp.confianza] ?? ''}` : ''}<br>escenario: en Cerro Navia no hay auditoría de veredas</div></div>`);
      } else if (emp) {
        tarjetas.push(`<div class="nti-c"><div class="k">Ruta accesible ${CONF[emp.confianza] ?? ''}</div><div class="v">${emp.propuesta.central === 0 ? 'no empeora' : 'empeora'}</div><div class="s">${fmt(emp.propuesta.central, 0)} tramos empeorados · estado actual desconocido</div></div>`);
      }
      $('.nti-cifras').innerHTML = tarjetas.join('');
      $('.nti-fuente').innerHTML = `UTCI y sombra: motor NETEO (calor.utci_vereda_c, promedio de las veredas de la zona; ${(utci?.fuentes ?? []).slice(0, 3).join(', ')}).
        GVI: Li et al. 2015, Urban For. Urban Green. 14:675, doi:10.1016/j.ufug.2015.06.006, sobre esta vista.
        Ruta: paquetes de accesibilidad (OGUC 2.2.8, DS 30/2023), modo escenario.
        ● medido ◐ modelado ○ estimado. Sol: posición calculada para el ${etiqFecha}${notaHora}.`;
    }
    pintar();

    // teclado: B (mantener) = mirar el antes; WASD/flechas = caminar a 1,4 m/s
    let bApretada = false;
    const onDown = (ev: KeyboardEvent) => {
      const k = ev.key.toLowerCase();
      if (k === 'b' && !ev.repeat && !estado.animando && estado.v === 'despues') { bApretada = true; sombraSucia = true; U.uLado.value = -1; U.uFrente.value = 1e5; e.sucio(); ui.classList.add('nti-b'); }
      if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) { estado.teclas.add(k); estado.riel = null; }
    };
    const onUp = (ev: KeyboardEvent) => {
      const k = ev.key.toLowerCase();
      if (k === 'b' && bApretada) { bApretada = false; sombraSucia = true; if (estado.v === 'despues' && !estado.animando) fijarDespues(); e.sucio(); }
      estado.teclas.delete(k);
    };
    window.addEventListener('keydown', onDown); window.addEventListener('keyup', onUp);
    limpiar = () => { cancelarDron(); try { c3Inm?.quitar?.(); } catch { /* */ } try { limpiarDron(); } catch { /* */ } window.removeEventListener('keydown', onDown); window.removeEventListener('keyup', onUp); veg.liberar?.(); fach.liberar?.(); cancelarDron();
      // F4 (QA4 G5): soltar referencias globales a la escena (el motor libera geometrías y texturas de todo lo que quede en ella)
      for (const k of ['__neteoInm', '__neteoInmDronApi', '__neteoInmVista', '__neteoInmPoseDron']) delete (window as any)[k];
      for (const m of [...entornoProc, ...sueloEscena]) { m.geometry?.dispose?.(); }
      entornoProc.length = 0; sueloEscena.length = 0; propuesta.length = 0; };

    let gviHecho = false;
    // R1: los árboles realistas nuevos (R2) no llevan el parche del frente: crecen con la onda del antes/después
    const realNde = () => (veg as any).realistas?.nuevos ?? null; let mostrarRealPrev = -1;
    const mostrarReal = () => { const l = U.uLado.value, fr = Math.min(1, Math.max(0, U.uFrente.value / Math.max(1, radio)));
      return l === 0 ? 1 : l === 1 ? fr : (U.uFrente.value >= 1e4 ? 0 : 1 - fr); };
    e.alCuadro((_t, dt) => {
      let cambio = false;
      const realN = realNde(); if (realN) { const m = mostrarReal(); if (Math.abs(m - realN.uniformes.uMostrar.value) > 1e-3) { realN.ponerMostrar(m); cambio = true; sombraSucia = true; } } void mostrarRealPrev;
      if (estado.animando) sombraSucia = true;
      if (sombraSucia && renderer.shadowMap.enabled) { renderer.shadowMap.needsUpdate = true; sombraSucia = false; }
      solVista.copy(solMundo).transformDirection(camera.matrixWorldInverse);
      const g = (window as any).__inmersion;
      if (!gviHecho && g?.fase === 'libre') {
        gviHecho = true;
        // sombras reales solo después de compilar (con el mapa de sombras activo durante compileAsync el contexto se perdía)
        if (sombrasReales) {   // no en ANGLE-Vulkan: ahí el pase de sombras pierde el contexto (medido)
          renderer.shadowMap.enabled = true; renderer.shadowMap.autoUpdate = false; renderer.shadowMap.needsUpdate = true;
          scene.traverse((o: any) => { const m = o.material; if (m && !Array.isArray(m)) m.needsUpdate = true; });
        }
        setTimeout(medirGVI, 400);
      }
      calleSinMalla();
      if (estado.riel && g?.fase === 'libre') {
        const u = Math.min(1, (performance.now() - estado.riel.t0) / (DUR_RIEL * 1000)); const s = easeInOut(u);
        const p = riel.getPointAt(s), tg = riel.getTangentAt(Math.min(0.999, s + 0.001));
        camera.position.set(p.x, OJO + 0.025 * Math.sin(u * DUR_RIEL * 2 * Math.PI * 0.9), p.z);
        const azT = azDe(tg.x, -tg.z);
        let az = azT + angDif(azT, azVista) * 0.6 + 10 * Math.sin(Math.PI * u * 2), alt = 5 + 3 * Math.sin(Math.PI * u); void lado;
        if (techo) { const k = easeInOut(Math.max(0, (u - 0.7) / 0.3)); az += angDif(az, techo.az) * k; alt += (techo.alt - alt) * k; }
        e.mirada.az = (az + 360) % 360; e.mirada.alt = alt;
        if (u >= 1) { estado.riel = null; pintar(); }
        cambio = true;
      }
      if (estado.teclas.size && g?.fase === 'libre') {
        const az = e.mirada.az * Math.PI / 180; const fx = Math.sin(az), fz = -Math.cos(az);
        let a = 0, b = 0; const T = estado.teclas;
        if (T.has('w') || T.has('arrowup')) a += 1; if (T.has('s') || T.has('arrowdown')) a -= 1;
        if (T.has('d') || T.has('arrowright')) b += 1; if (T.has('a') || T.has('arrowleft')) b -= 1;
        const v = 1.4 * dt; camera.position.x += (fx * a - fz * b) * v; camera.position.z += (fz * a + fx * b) * v; cambio = true;
      }
      return cambio;
    });

    (window as any).__neteoInm = {
      estado, ir, recorrido, medirGVI, riel, techo, vista,
      mirarTecho: () => { if (!techo) return false; estado.riel = null; camera.position.set(techo.desde[0], OJO, techo.desde[1]); Object.assign(e.mirada, { alt: techo.alt, az: techo.az }); e.sucio(); return true; }, obs: { ...obs, lon, lat, rumbo, azMirada, sol }, radio,
      stats: { edificiosEscena: hEsc.length, edificiosMapa: nMapa, propuesta: propuesta.length, veg: veg.stats, fach: fach.stats },
      // R1 · pruebas de aceptación: fracción del cuadro actual ocupada por superficies verticales (muros, troncos, copas) a menos de `d` m de la cámara (el suelo bajo los pies no cuenta), y fracción
      // de píxeles que cambian entre el antes y el después desde esta misma cámara (umbral de 24/255 en algún canal)
      cercania: (d = 8) => {
        const W = 160, H = 90; const rt = new THREE.WebGLRenderTarget(W, H); const buf = new Uint8Array(W * H * 4);
        const mat = new THREE.ShaderMaterial({ uniforms: { uCam: { value: camera.position.clone() }, uD: { value: d } },
          vertexShader: '#include <common>\nvarying vec3 vW; varying vec3 vNw;\nvoid main() {\n#include <begin_vertex>\n#include <project_vertex>\nvNw = normalize(mat3(modelMatrix) * normal);\nvW = (modelMatrix * vec4(transformed, 1.0)).xyz;\n#ifdef USE_INSTANCING\nvW = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;\n#endif\n}',
          fragmentShader: 'uniform vec3 uCam; uniform float uD; varying vec3 vW; varying vec3 vNw; void main() { float muro = abs(normalize(vNw).y) < 0.7 ? 1.0 : 0.0; gl_FragColor = vec4(distance(vW, uCam) < uD ? muro : 0.0, 0.0, 0.0, 1.0); }', side: THREE.DoubleSide });
        const cam = camera.clone(); cam.aspect = W / H; cam.updateProjectionMatrix();
        const fog0 = scene.fog; scene.fog = null; scene.overrideMaterial = mat; const rt0 = renderer.getRenderTarget(); const tm = renderer.toneMapping; renderer.toneMapping = THREE.NoToneMapping;
        renderer.setRenderTarget(rt); renderer.clear(); renderer.render(scene, cam); renderer.readRenderTargetPixels(rt, 0, 0, W, H, buf);
        scene.overrideMaterial = null; scene.fog = fog0; renderer.setRenderTarget(rt0); renderer.toneMapping = tm; rt.dispose(); mat.dispose(); e.sucio();
        let n = 0; for (let i = 0; i < buf.length; i += 4) if (buf[i] > 127) n++; return n / (W * H);
      },
      cambio: () => {
        const W = 240, H = 135; const cam = camera.clone(); cam.aspect = W / H; cam.updateProjectionMatrix();
        const leer = () => { const rt = new THREE.WebGLRenderTarget(W, H); rt.texture.colorSpace = THREE.SRGBColorSpace; const b = new Uint8Array(W * H * 4); renderer.setRenderTarget(rt); renderer.render(scene, cam); renderer.readRenderTargetPixels(rt, 0, 0, W, H, b); rt.dispose(); return b; };
        const rN = (veg as any).realistas?.nuevos; const l0 = U.uLado.value, f0 = U.uFrente.value, rt0 = renderer.getRenderTarget();
        U.uLado.value = -1; U.uFrente.value = 1e5; rN?.ponerMostrar(0); const a = leer();
        U.uLado.value = 0; rN?.ponerMostrar(1); const b = leer();
        U.uLado.value = l0; U.uFrente.value = f0; renderer.setRenderTarget(rt0); e.sucio();
        let n = 0; for (let i = 0; i < a.length; i += 4) if (Math.abs(a[i] - b[i]) > 24 || Math.abs(a[i + 1] - b[i + 1]) > 24 || Math.abs(a[i + 2] - b[i + 2]) > 24) n++;
        return n / (W * H);
      },
      pose: (x: number, z: number, alt: number, az: number) => { camera.position.set(x, OJO, z); Object.assign(e.mirada, { alt, az }); e.sucio(); },
    };
  };

  return entrarInmersion({
    map: ctx.map, lon, lat, ojo: OJO, rumbo,
    miradaFinal: { alt: 7 }, duracionMirada: 1.6,
    rapido: args.rapido ?? true,   // criterio V3: del clic a la primera persona en ≤ 4 s
    fondo: 0xb9c3c9,
    construir,
    alSalir: () => limpiar(),
  });
}

export default entrarNeteo;
