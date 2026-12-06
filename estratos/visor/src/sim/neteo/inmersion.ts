// NETEO · V3 (agente E · inmersión NETEO). «Mirar desde aquí»: el antes y el después a 1,7 m, de día, en la vereda.
// Usa el motor de src/inmersion (entrarInmersion + su frente antes/después) y las instancias compartidas de D
// (vegetacion.ts y fachadas.ts). Las cifras de abajo salen del resultado del motor NETEO (Metrica con p10–p90 y confianza),
// del paquete de accesibilidad de H y, el GVI, de esta misma vista (método de Li et al. 2015 sobre el render).
import type { Contexto, Seleccion } from '../contrato';
import type { EscenaNeteo, Metrica, P } from './motor/tipos';
import { entrarInmersion, dirAltAz, easeInOut, type EscenaInmersion } from '../../inmersion/motor';
import { edificiosDelMapa, calles as callesMapa, FRENTE_GLSL } from '../../inmersion/entorno';
import { sunPosition } from '../../geo';
import { utmALonLat } from './capa3d';
import { instancias as instVeg, especie, type AMundo } from './vegetacion';
import { instancias as instFach } from './fachadas';
import { resumenPaquetes } from './motor/accesibilidad';

// ---------------------------------------------------------------- parámetros
const FECHA_SOL = new Date('2027-01-21T18:00:00Z');   // 21 de enero, 15:00 hora de verano de Chile (UTC−3): la hora de la sombra de H
const ETIQ_FECHA = '21 ene · 15:00';
const OJO = 1.7;
const DUR_ONDA = 4, DUR_RECOGER = 1.5, DUR_RIEL = 20;
const CONF: Record<string, string> = { medido: '●', modelado: '◐', estimado: '○' };
const LILA = '#a78bfa';

type Estado = 'antes' | 'despues';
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
      const altas = (esc.vegetacion ?? []).filter((q) => (q.altura_m ?? 0) > 0.6);
      let s0 = Math.min(6, L * 0.15), p: P = [0, 0];
      for (; s0 < L * 0.5; s0 += 1.5) {
        p = [ini[0] + dir[0] * s0 + n[0] * w, ini[1] + dir[1] * s0 + n[1] * w];
        if (!altas.some((q) => Math.hypot(q.pos[0] - p[0], q.pos[1] - p[1]) < Math.max(2.2, (q.radio_copa_m ?? 1.5) + 0.6))) break;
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
 * Fachadas de Cerro Navia en el shader (sin texturas externas): estuco con manchas o ladrillo a la vista, zócalo de cemento,
 * ventanas con marco, vidrio que refleja el cielo y rejas en el primer piso, puertas, y techos de fibrocemento o zinc ondulado.
 * aF = (u a lo largo del muro en m, v altura en m, alto del edificio); en techos aF = (−1, x, z). aM = 0 estuco, 1 ladrillo.
 */
function materialEdificio(THREE: any) {
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, metalness: 0 });
  mat.onBeforeCompile = (sh: any) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aF; attribute float aM; varying vec3 vF; varying float vM;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvF = aF; vM = aM;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vF; varying float vM;\n${GLSL_RUIDO}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float vid = 0.0, metal = 0.0;
        if (vF.x >= 0.0) {
          vec2 P = vF.xy; float lej = clamp(length(fwidth(P)) * 6.0, 0.0, 1.0);
          vec3 base = diffuseColor.rgb;
          if (vM > 0.5) {   // ladrillo fiscal con junta de mortero
            vec2 bq = vec2(P.x / 0.29, P.y / 0.075); bq.x += 0.5 * mod(floor(bq.y), 2.0);
            vec2 bf = fract(bq); vec2 aa = fwidth(bq) * 1.5;
            float junta = max(1.0 - smoothstep(0.0, 0.07 + aa.x, bf.x), 1.0 - smoothstep(0.0, 0.16 + aa.y, bf.y));
            vec3 lad = base * (0.82 + 0.3 * hEd(floor(bq)));
            base = mix(mix(lad, vec3(0.70, 0.66, 0.60), junta * 0.8), base * 0.97, lej);
          } else {          // estuco pintado: manchas de humedad y grano
            base *= 0.9 + 0.12 * fbm2(P * vec2(0.7, 0.5) + vF.z) + 0.05 * (vrn(P * 23.0) - 0.5) * (1.0 - lej);
            base *= 1.0 - 0.12 * smoothstep(1.2, 0.0, P.y) * fbm2(P * 2.0);   // salpicado de tierra abajo
          }
          // zócalo de cemento
          float zoc = 1.0 - smoothstep(0.42, 0.46, P.y);
          base = mix(base, vec3(0.50, 0.49, 0.47) * (0.9 + 0.15 * vrn(P * 9.0)), zoc);
          // vanos: ventanas por piso (2,6 m) cada 3,4 m, puerta en algunos módulos del primer piso
          vec2 q = vec2(P.x / 3.4, P.y / 2.6); vec2 c = floor(q), f = fract(q); vec2 aq = fwidth(q);
          float r = hEd(c + vec2(vF.z * 13.1, vF.z));
          bool puerta = c.y < 0.5 && r < 0.22;
          vec4 v = puerta ? vec4(0.36, 0.64, 0.0, 0.82) : vec4(0.24, 0.76, 0.34, 0.82);
          float dentro = step(v.x, f.x) * step(f.x, v.y) * step(v.z, f.y) * step(f.y, v.w);
          float m = 0.035;   // marco
          float vano = step(v.x + m, f.x) * step(f.x, v.y - m) * step(v.z + m * 1.3, f.y) * step(f.y, v.w - m * 1.3);
          float ok = step(0.18, fract(r * 7.7)) * step(P.y + 0.6, vF.z);
          dentro *= ok; vano *= ok;
          vec3 marco = puerta ? vec3(0.30, 0.22, 0.16) : vec3(0.86, 0.85, 0.82);
          vec3 col = mix(base, marco, dentro);
          if (vano > 0.5) {
            if (puerta) { col = vec3(0.34, 0.20, 0.12) * (0.85 + 0.25 * vrn(vec2(P.x * 40.0, P.y * 2.0))); }
            else {
              float fy = (f.y - v.z) / (v.w - v.z);
              col = mix(vec3(0.05, 0.06, 0.07), vec3(0.42, 0.50, 0.58), 0.25 + 0.55 * fy);   // cielo reflejado
              col = mix(col, vec3(0.12, 0.10, 0.09), step(0.48, abs(fract((f.x - v.x) / (v.y - v.x) * 2.0) - 0.5)) * 0.0);
              float trav = 1.0 - step(0.012, abs(fy - 0.66));
              col = mix(col, marco, trav);
              vid = 1.0;
            }
            // rejas de fierro en el primer piso (típicas del barrio)
            if (c.y < 0.5) {
              float barra = 1.0 - smoothstep(0.0, 0.09 + fwidth(P.x / 0.13) * 1.5, abs(fract(P.x / 0.13) - 0.5) * 2.0 - 0.8);
              float trav2 = 1.0 - step(0.03, min(abs(f.y - v.z - 0.06), abs(f.y - v.w + 0.06)));
              float rej = clamp(barra + trav2, 0.0, 1.0) * (1.0 - lej);
              col = mix(col, vec3(0.07, 0.07, 0.075), rej); metal = max(metal, rej); vid *= 1.0 - rej;
            }
          }
          diffuseColor.rgb = mix(col, base * 0.9, smoothstep(0.5, 1.0, lej) * 0.6);
        } else {
          // techo ondulado (fibrocemento o zinc) con suciedad
          float ond = 0.5 + 0.5 * sin(vF.y * 34.0);
          float lej = clamp(fwidth(vF.y * 34.0) * 0.5, 0.0, 1.0);
          diffuseColor.rgb *= mix(0.86 + 0.18 * ond, 0.95, lej) * (0.85 + 0.25 * fbm2(vF.yz * 0.4));
        }`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.08, vid); roughnessFactor = mix(roughnessFactor, 0.5, metal);');
  };
  mat.customProgramCacheKey = () => 'neteo-inm-edificio-2';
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
        vec2 P = vWs.xz; float lej = clamp(length(fwidth(P)) * 3.0, 0.0, 1.0);
        #if ${T} == 0
          diffuseColor.rgb *= 0.86 + 0.2 * fbm2(P * 0.25) + 0.12 * (vrn(P * 31.0) - 0.5) * (1.0 - lej);
          float grieta = smoothstep(0.03, 0.0, abs(vrn(P * 0.7) - 0.5)) * (1.0 - lej) * 0.25;
          float parche = step(0.72, fbm2(P * 0.09 + 4.0));
          diffuseColor.rgb *= (1.0 - grieta) * (1.0 - 0.1 * parche);
        #elif ${T} == 1
          vec2 t = P / 0.5; vec2 tf = fract(t); vec2 aa = fwidth(t) * 1.5;
          float j = max(1.0 - smoothstep(0.0, 0.04 + aa.x, min(tf.x, 1.0 - tf.x)), 1.0 - smoothstep(0.0, 0.04 + aa.y, min(tf.y, 1.0 - tf.y)));
          diffuseColor.rgb *= (0.9 + 0.12 * hEd(floor(t))) * (0.92 + 0.12 * fbm2(P * 0.6));
          diffuseColor.rgb *= 1.0 - 0.28 * j * (1.0 - lej);
          // botones podotáctiles no: solo baldosa microvibrada gastada
          diffuseColor.rgb *= 1.0 + 0.06 * (vrn(P * 40.0) - 0.5) * (1.0 - lej);
        #elif ${T} == 2
          diffuseColor.rgb *= 0.78 + 0.3 * fbm2(P * 0.5) + 0.15 * (vrn(P * 14.0) - 0.5);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.42, 0.44, 0.30), smoothstep(0.62, 0.8, fbm2(P * 0.35 + 7.0)) * 0.35);  // pasto seco
        #else
          diffuseColor.rgb *= 0.85 + 0.2 * fbm2(P * 0.05) + 0.1 * fbm2(P * 0.6);
        #endif`);
  };
  mat.customProgramCacheKey = () => `neteo-inm-suelo-${T}`;
  mat.extensions = { derivatives: true };
  return mat;
}

const MUROS = ['#d9cfbe', '#cdbfa6', '#e4dac8', '#bcae98', '#c9c4bb', '#d8c4a6', '#b8a89a', '#d0d1c9', '#e6dccb', '#c4b6a2', '#a0603e', '#d6cbb2'];
const TECHOS = ['#8e8a84', '#7b7068', '#9a8f80', '#6f6a66', '#a39484'];

interface Huella { ring: P[]; holes: P[][]; h: number; base: number }
/** Extruye huellas (en x este / y norte del mundo) a una sola malla con color por edificio y coordenadas de fachada (aF). */
function mallaDia(THREE: any, eds: Huella[], semilla: number) {
  const pos: number[] = [], nor: number[] = [], col: number[] = [], fa: number[] = [], am: number[] = [];
  const C = new THREE.Color(), CT = new THREE.Color();
  eds.forEach((e, idx) => {
    let ring = limpio(e.ring); if (ring.length < 3 || Math.abs(areaF(ring)) < 1) return;
    if (areaF(ring) < 0) ring = ring.reverse();
    const holes = e.holes.map(limpio).filter((r) => r.length >= 3 && Math.abs(areaF(r)) > 1).map((r) => (areaF(r) > 0 ? r.reverse() : r));
    const r1 = hash(idx * 7.3 + semilla), r2 = hash(idx * 3.1 + semilla + 9);
    const ladrillo = r1 > 0.82 ? 1 : 0;
    C.set(ladrillo ? '#a5603f' : MUROS[Math.floor(r1 * MUROS.length)]); C.offsetHSL(0, 0, (r2 - 0.5) * 0.05);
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
        const Uu = [[u, 0], [u + L, 0], [u + L, h - b], [u, 0], [u + L, h - b], [u, h - b]];
        for (let k = 0; k < 6; k++) { pos.push(...Pp[k]); nor.push(nx, 0, -ny); col.push(C.r, C.g, C.b); fa.push(Uu[k][0], Uu[k][1], h - b); am.push(ladrillo); }
        u += L;
      }
    }
    try {
      const V = (r: P[]) => r.map(([x, y]) => new THREE.Vector2(x, y));
      const tri = THREE.ShapeUtils.triangulateShape(V(ring), holes.map(V)); const todos = [...ring, ...holes.flat()];
      for (const t of tri) {
        const [p0, p1, p2] = t.map((k: number) => todos[k]);
        const cw = (p1[0] - p0[0]) * (p2[1] - p0[1]) - (p1[1] - p0[1]) * (p2[0] - p0[0]) < 0;
        for (const q of cw ? [p0, p2, p1] : [p0, p1, p2]) { pos.push(q[0], h, -q[1]); nor.push(0, 1, 0); col.push(CT.r, CT.g, CT.b); fa.push(-1, q[0] * 0.8 + q[1] * 0.6, q[1] * 0.8 - q[0] * 0.6); am.push(0); }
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
  const m = new THREE.Mesh(g, materialSuelo(THREE, 'asfalto', '#5a5652'));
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
        c = mix(c, vec3(0.74, 0.70, 0.64), exp(-h * 16.0) * 0.55);          // bruma cálida de valle junto al horizonte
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
  const E = escena;
  const idEsc = E.id ?? 'm1-cerro-navia';
  const [lineaBase, paq] = await Promise.all([
    cargarJSON(dataUrl(`neteo/escenas/${idEsc}/linea_base.json`)),
    PAQUETES[idEsc] ? cargarJSON(dataUrl(`neteo/accesibilidad/paquetes_${PAQUETES[idEsc]}.json`)) : Promise.resolve(null),
  ]);

  // proyección: escena (UTM local) → lon/lat → mundo del motor (x este, y arriba, z −norte) con origen en el observador
  const [ox, oy] = E.origen.origen_utm ?? [0, 0];
  const obs = elegirObservador(E);
  const [lon, lat] = utmALonLat(ox + obs.p[0], oy + obs.p[1]);
  const rumbo = azDe(obs.dir[0], obs.dir[1]);
  const lado = angDif(rumbo, azDe(-obs.n[0], -obs.n[1]));            // hacia las fachadas de la manzana
  const azMirada = (rumbo + Math.sign(lado) * 18 + 360) % 360;
  const sol = sunPosition(FECHA_SOL, lat, lon);
  const solDir = dirAltAz(sol.alt, sol.az);

  const estado = { v: 'antes' as Estado, animando: false, gvi: { antes: NaN, despues: NaN }, riel: null as null | { t0: number }, teclas: new Set<string>() };
  let limpiar: () => void = () => {};

  const construir = async (e: EscenaInmersion) => {
    const { THREE, scene, renderer, camera } = e;
    e.ojoEn(0, 0, rumbo);
    const aMundo: AMundo = (x, y) => { const ll = utmALonLat(ox + x, oy + y); const [X, Y] = e.pj.xy(ll[0], ll[1]); return [X, 0, -Y]; };
    const aXY = (p: P): P => { const w = aMundo(p[0], p[1]); return [w[0], -w[2]]; };

    const sinS = (window as any).__neteoInmSin ?? {};
    // shadow map: en Chromium/ANGLE-Vulkan headless con este motor la compilación con sombras pierde el contexto WebGL (medido 23:20);
    // queda opcional (__neteoInmSombras = true) y la sombra de los árboles la dan los discos de contacto de D.
    renderer.shadowMap.enabled = !sinS.sombra && !!(window as any).__neteoInmSombras; renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
    renderer.setClearColor(0xb9c3c9, 1);
    camera.near = 0.1; camera.far = 30000; camera.updateProjectionMatrix();

    // luz: sol real del 21 de enero a las 15:00 y cielo
    if (!sinS.cielo) scene.add(cieloDia(THREE, solDir));
    scene.fog = new THREE.Fog(0xbfc2bd, 90, 1300);
    const hemi = new THREE.HemisphereLight(0xc6d8ee, 0x8f8270, 1.25); scene.add(hemi);
    const luz = new THREE.DirectionalLight(0xfff0d8, 3.1);
    const cRiel = new THREE.Vector3(obs.dir[0] * 14, 0, -obs.dir[1] * 14);
    luz.position.set(cRiel.x + solDir[0] * 200, solDir[1] * 200, cRiel.z + solDir[2] * 200); luz.target.position.copy(cRiel);
    luz.castShadow = true; luz.shadow.mapSize.set(2048, 2048);
    Object.assign(luz.shadow.camera, { left: -75, right: 75, top: 75, bottom: -75, near: 10, far: 450 });
    luz.shadow.bias = -0.0004; luz.shadow.normalBias = 0.35;
    scene.add(luz, luz.target);

    // suelo, manzanas, veredas y calles de la escena
    const suelo = new THREE.Mesh(new THREE.CircleGeometry(1500, 64).rotateX(-Math.PI / 2), materialSuelo(THREE, 'campo', '#a59d90'));
    suelo.receiveShadow = true; suelo.position.y = -0.01; scene.add(suelo);
    const parcelas = E.parcelas.map((p) => p.poligono.map((r) => r.map(aXY)));
    scene.add(losas(THREE, parcelas, 0.05, '#9b8a72', { tipo: 'tierra' }));
    const veredas: any[] = (E as any).veredas ?? [];
    scene.add(losas(THREE, veredas.map((v) => (v.poligono ?? []).map((r: P[]) => r.map(aXY))), 0.15, '#c3bcb0', { borde: 0.15, rough: 0.9, tipo: 'baldosa' }));
    const ANCHO: Record<string, number> = { primary: 12, secondary: 10, tertiary: 9, residential: 7, living_street: 6, service: 4.5, unclassified: 7, minor: 7 };
    const ejes: { a: P; b: P; w: number }[] = [];
    for (const c of E.calles) { const w = ANCHO[c.clase] ?? (/foot|path|ped|cycle|steps/.test(c.clase) ? 0 : 6); if (!w) continue; for (let i = 0; i < c.eje.length - 1; i++) ejes.push({ a: aXY(c.eje[i]), b: aXY(c.eje[i + 1]), w }); }

    await e.ceder();
    // edificios: los de la escena (exactos, son los que D viste) y, alrededor, los del mapa fuera de las manzanas
    const hEsc: Huella[] = E.edificios.map((b) => ({ ring: b.huella[0].map(aXY), holes: b.huella.slice(1).map((r) => r.map(aXY)), h: b.altura_m, base: 0 }));
    scene.add(mallaDia(THREE, hEsc, 1));
    await e.teselas();
    let nMapa = 0;
    try {
      const { edificios } = edificiosDelMapa(ctx.map, lon, lat, 420);
      const anillos = parcelas.map((p) => p[0]);
      const fuera = edificios.filter((b) => { const c = centroide(b.ring as P[]); return !anillos.some((a) => dentro(c, a)) && !hEsc.some((h) => dentro(c, h.ring)); });
      nMapa = fuera.length;
      if (fuera.length) scene.add(mallaDia(THREE, fuera.map((b) => ({ ring: b.ring as P[], holes: (b.holes ?? []) as P[][], h: b.h, base: b.base })), 5));
      const cm = callesMapa(THREE, ctx.map, lon, lat, 420);
      for (const [x1, y1, x2, y2] of cm.ejes) { const m: P = [(x1 + x2) / 2, (y1 + y2) / 2]; if (!anillos.some((a) => dentro(m, a))) ejes.push({ a: [x1, y1], b: [x2, y2], w: 7 }); }
      cm.grupo.traverse((o: any) => { o.geometry?.dispose?.(); o.material?.dispose?.(); });
    } catch (err) { console.warn('[neteo-inm] entorno del mapa', err); }
    scene.add(asfalto(THREE, ejes));
    await e.ceder();

    // la propuesta: instancias compartidas de D (vegetación, suelos, techos, FV, jardineras, muros vivos)
    const sinD = (window as any).__neteoInmSin ?? {};
    const vacio = { objetos: [] as any[], ponerT() {}, ponerVariante() {}, stats: undefined } as any;
    const veg = sinD.veg ? vacio : instVeg(THREE, E, aMundo, { mes: 1, sombras: !(window as any).__neteoInmSombras });
    const fach = sinD.fach ? vacio : instFach(THREE, E, aMundo, { mes: 1, fantasmas: false });
    for (const p of [veg, fach]) { p.ponerT(1e4); p.ponerVariante('B'); p.ponerMostrar?.(1); }
    const U = { uFrente: { value: 1e5 }, uLado: { value: -1 }, uCentro: { value: new THREE.Vector2(0, 0) } };
    const hechos = new WeakSet<any>(); const propuesta: any[] = [];
    const solVista = new THREE.Vector3();
    const sin = (window as any).__neteoInmSin ?? {};
    const hojas = sin.hojas ? null : follaje(THREE, E, aMundo, solVista);
    for (const o of [...veg.objetos, ...fach.objetos, ...(hojas ? [hojas] : [])]) { scene.add(o); o.traverse((m: any) => { if (m.isMesh || m.isPoints) { parcharFrente(THREE, m, U, hechos); propuesta.push(m); } }); }
    if (hojas) hojas.castShadow = false;
    const solMundo = new THREE.Vector3(...solDir);
    const radio = Math.max(80, ...E.edificios.map((b) => { const c = aXY(centroide(limpio(b.huella[0]))); return Math.hypot(c[0], c[1]) + 30; }));

    // ---------------- antes / después
    const ponerCentro = () => U.uCentro.value.set(camera.position.x, camera.position.z);
    const fijarAntes = () => { for (const m of propuesta) m.visible = true; U.uLado.value = -1; U.uFrente.value = 1e5; };
    const fijarDespues = () => { for (const m of propuesta) m.visible = true; U.uLado.value = 0; };
    fijarAntes();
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
    const medirGVI = () => {
      const W = 160, H = 120;
      const rt = new THREE.WebGLRenderTarget(W, H); rt.texture.colorSpace = THREE.SRGBColorSpace;
      const cam = new THREE.PerspectiveCamera(60, W / H, 0.1, 30000); cam.rotation.order = 'YXZ'; cam.position.copy(camera.position);
      const buf = new Uint8Array(W * H * 4); const prevRT = renderer.getRenderTarget();
      const contar = () => {
        let v = 0, n = 0;
        for (const alt of [-45, 0, 45]) for (let k = 0; k < 6; k++) {
          cam.rotation.y = -(rumbo + k * 60) * Math.PI / 180; cam.rotation.x = alt * Math.PI / 180; cam.updateMatrixWorld();
          renderer.setRenderTarget(rt); renderer.render(scene, cam); renderer.readRenderTargetPixels(rt, 0, 0, W, H, buf);
          let sr = 0, sg = 0, sb = 0;
          for (let i = 0; i < buf.length; i += 4) { const r = buf[i], g = buf[i + 1], b = buf[i + 2]; sr += r; sg += g; sb += b; n++; if (g > r * 1.04 + 2 && g > b * 1.04 + 2) v++; }
          (estado as any).gviDbg = [sr, sg, sb].map((x) => Math.round(x / (W * H)));
        }
        return (100 * v) / n;
      };
      const lado0 = U.uLado.value, fr0 = U.uFrente.value;
      U.uLado.value = -1; U.uFrente.value = 1e5; estado.gvi.antes = contar();
      U.uLado.value = 0; estado.gvi.despues = contar();
      U.uLado.value = lado0; U.uFrente.value = fr0;
      renderer.setRenderTarget(prevRT); rt.dispose(); e.sucio(); pintar();
    };

    // ---------------- recorrido guionado por un riel (Catmull-Rom) a lo largo de la vereda
    const largo = Math.max(14, Math.min(30, obs.largo - 4));
    const pts = [0, 0.25, 0.5, 0.75, 1].map((f, i) => {
      const s = f * largo, lat0 = [0, 0.25, -0.15, 0.2, 0][i];
      const x = obs.dir[0] * s - obs.n[0] * lat0, y = obs.dir[1] * s - obs.n[1] * lat0;
      return new THREE.Vector3(x, OJO, -y);
    });
    const riel = new THREE.CatmullRomCurve3(pts, false, 'centripetal');
    // techo verde para mirar hacia arriba: la casa intervenida más cercana al final del riel
    const fin = pts[pts.length - 1];
    let techo: { az: number; alt: number; x: number; z: number } | null = null; let dMin = 45;
    for (const b of E.edificios) {
      if (!b.intervenciones?.some((i) => /techo_verde|biosolar|techo_parque|sedum|pradera|habitat/.test(i.tipo))) continue;
      const c = aXY(centroide(limpio(b.huella[0]))); const dx = c[0] - fin.x, dy = c[1] + fin.z; const d = Math.hypot(dx, dy);
      if (d < dMin && d > 12) { dMin = d; const dE = Math.max(4, d - 4); techo = { az: azDe(dx, dy), alt: Math.min(35, (Math.atan2(b.altura_m + 0.8 - OJO, dE) * 180) / Math.PI + 4), x: c[0], z: -c[1] }; }
    }
    const recorrido = () => { estado.riel = estado.riel ? null : { t0: performance.now() }; pintar(); };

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
        .nti-fuente{position:absolute;right:16px;bottom:14px;max-width:min(300px,24vw);text-align:right;font-size:9.5px;line-height:1.5;color:rgba(255,255,255,.7);text-shadow:0 1px 3px rgba(0,0,0,.7)}
        @media (max-width:900px){.nti-fuente{display:none}.nti-c{min-width:150px}}
      </style>
      <div class="nti">
        <div class="nti-top"></div>
        <button class="nti-salir inm-ui" data-a="salir">SALIR · ESC</button>
        <div class="nti-abajo">
          <div class="nti-cifras"></div>
          <div class="nti-fila inm-ui">
            <div class="nti-seg"><button data-a="antes">Antes</button><button data-a="despues">Después</button></div>
            <button class="nti-chip" data-a="riel">▶ recorrido 20 s</button>
          </div>
          <div class="nti-ayuda">mantén B para ver el antes · arrastra para mirar · WASD para caminar</div>
        </div>
        <div class="nti-fuente"></div>
      </div>`;
    e.ui.append(ui);
    const $ = (s: string) => ui.querySelector(s) as HTMLElement;
    ui.addEventListener('click', (ev) => {
      const a = (ev.target as HTMLElement).closest('[data-a]')?.getAttribute('data-a');
      if (a === 'salir') e.salir(); else if (a === 'antes' || a === 'despues') ir(a); else if (a === 'riel') recorrido();
    });
    const calle = obs.calle ? ` · ${obs.calle}` : '';
    $('.nti-top').innerHTML = `${E.origen.comuna ?? 'NETEO'}${calle} · ${ETIQ_FECHA} · sol a ${Math.round(sol.alt)}°<small>${alternativa ? `${alternativa} · ` : ''}mirar desde aquí</small>`;

    const utci = metricas?.['calor.utci_vereda_c'], sombra = metricas?.['calor.sombra_vereda_frac'], emp = metricas?.['acceso.tramos_empeorados'];
    const lst = lineaBase?.calor?.lst_verano_c;
    const ruta = paq ? resumenPaquetes(paq).destinos.find((d) => /cesfam/i.test(d.id)) : undefined;
    const rutaEnPropuesta = /calle_rebaje|calle_ensanche|calle_cruce_elevado/.test(JSON.stringify(E.edificios.map((b) => b.intervenciones)) + JSON.stringify(E.superficies ?? []));
    function pintar() {
      const d = estado.v === 'despues';
      const segB = ui.querySelectorAll('.nti-seg button');
      segB[0].classList.toggle('on', !d); segB[1].classList.toggle('on', d);
      $('[data-a="riel"]').classList.toggle('on', !!estado.riel);
      const tarjetas: string[] = [];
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
        ● medido ◐ modelado ○ estimado. Sol: posición calculada para el ${ETIQ_FECHA}.`;
    }
    pintar();

    // teclado: B (mantener) = mirar el antes; WASD/flechas = caminar a 1,4 m/s
    let bApretada = false;
    const onDown = (ev: KeyboardEvent) => {
      const k = ev.key.toLowerCase();
      if (k === 'b' && !ev.repeat && !estado.animando && estado.v === 'despues') { bApretada = true; U.uLado.value = -1; U.uFrente.value = 1e5; e.sucio(); ui.classList.add('nti-b'); }
      if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) { estado.teclas.add(k); estado.riel = null; }
    };
    const onUp = (ev: KeyboardEvent) => {
      const k = ev.key.toLowerCase();
      if (k === 'b' && bApretada) { bApretada = false; if (estado.v === 'despues' && !estado.animando) fijarDespues(); e.sucio(); }
      estado.teclas.delete(k);
    };
    window.addEventListener('keydown', onDown); window.addEventListener('keyup', onUp);
    limpiar = () => { window.removeEventListener('keydown', onDown); window.removeEventListener('keyup', onUp); veg.liberar?.(); fach.liberar?.(); delete (window as any).__neteoInm; };

    let gviHecho = false;
    e.alCuadro((_t, dt) => {
      let cambio = false;
      solVista.copy(solMundo).transformDirection(camera.matrixWorldInverse);
      const g = (window as any).__inmersion;
      if (!gviHecho && g?.fase === 'libre') { gviHecho = true; setTimeout(medirGVI, 300); }
      if (estado.riel && g?.fase === 'libre') {
        const u = Math.min(1, (performance.now() - estado.riel.t0) / (DUR_RIEL * 1000)); const s = easeInOut(u);
        const p = riel.getPointAt(s), tg = riel.getTangentAt(Math.min(0.999, s + 0.001));
        camera.position.set(p.x, OJO + 0.025 * Math.sin(u * DUR_RIEL * 2 * Math.PI * 0.9), p.z);
        const azT = azDe(tg.x, -tg.z);
        let az = azT + Math.sign(lado) * (12 + 22 * Math.sin(Math.PI * u) ** 2), alt = 2 + 4 * Math.sin(Math.PI * u);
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
      estado, ir, recorrido, medirGVI, riel, techo, obs: { ...obs, lon, lat, rumbo, azMirada, sol }, radio,
      stats: { edificiosEscena: hEsc.length, edificiosMapa: nMapa, propuesta: propuesta.length, veg: veg.stats, fach: fach.stats },
      pose: (x: number, z: number, alt: number, az: number) => { camera.position.set(x, OJO, z); Object.assign(e.mirada, { alt, az }); e.sucio(); },
    };
  };

  return entrarInmersion({
    map: ctx.map, lon, lat, ojo: OJO, rumbo,
    miradaFinal: { alt: 4, az: azMirada }, duracionMirada: 1.6,
    rapido: args.rapido ?? true,   // criterio V3: del clic a la primera persona en ≤ 4 s
    fondo: 0xb9c3c9,
    construir,
    alSalir: () => limpiar(),
  });
}

export default entrarNeteo;
