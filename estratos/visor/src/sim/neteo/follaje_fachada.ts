// V3D · Follaje de fachada con la técnica de los árboles de la inmersión (render/fotorreal_arboles.ts): tarjetas de racimo de hojas
// pintadas en el atlas de canvas (una vez por sesión), instanciadas en UNA llamada de dibujo para todas las jardineras y trepadoras.
//  - Jardineras: mata sobre el borde (racimos anchos) y cascadas que cuelgan 0,5–2,2 m (racimos finos apuntando hacia abajo).
//  - Trepadoras y muro vivo: malla irregular de racimos contra el muro, más densa abajo, con bordes y claros de ruido.
// Las tarjetas miran a la cámara (como las del árbol) y se sombrean con una normal «de mata» (normal del muro + dispersión), AO por
// profundidad y translucidez a contraluz. LOD: más allá de `uLod` (≈ 160 m) colapsan en el vertex shader y queda la superficie de
// follaje de fachadas.ts (materialMuro), que hace de lejos lo mismo con una sola malla.
// Animación: cada tarjeta guarda su nacimiento (aNac = t0, dur) y crece con el mismo reloj `uT` / `uMostrar` que el resto de NETEO.
import { atlasArboles } from '../../render/fotorreal_arboles';
import { GLSL_CRECER, GLSL_DIV, LILA, SOL, type UniformesAnim } from './shaders';

/** Celdas del atlas de árboles (CELDAS en fotorreal_arboles): 8 racimo ancho, 9 racimo fino, 11 racimo con flor. */
export const CELDA = { ancho: 8, fino: 9, flor: 11 } as const;

export interface Tarjeta {
  x: number; y: number; z: number;      // centro en el mundo
  nx: number; nz: number;               // normal del muro (afuera)
  tam: number;                          // lado de la tarjeta en m
  rot: number;                          // giro en pantalla (rad)
  ao: number;                           // 0 = dentro de la mata (oscuro) .. 1 = afuera
  t0: number; dur: number;
  celda: number;
  esp: number;                          // índice de especie (para el tinte por mes)
  cuelga?: number;                      // 1 = parte de una cascada: crece de arriba hacia abajo
}

export interface FollajeFachada { objetos: any[]; tris: number; tintar(colores: { r: number; g: number; b: number }[], flores: { r: number; g: number; b: number; a: number }[]): void; liberar(): void }

export function follajeFachada(THREE: any, u: UniformesAnim, ts: Tarjeta[]): FollajeFachada | null {
  if (!ts.length) return null;
  // DEMO (Jean): el follaje de fachada se despega 0,8 m de la malla real (z-fighting con sus texturas)
  if ((window as any).__demoActiva) ts = ts.map((t) => ({ ...t, x: t.x + t.nx * 0.8, z: t.z + t.nz * 0.8, y: t.y + 0.3 }));
  const atlas = atlasArboles(THREE);
  const n = ts.length;
  const quad = new THREE.PlaneGeometry(1, 1);
  const g = new THREE.InstancedBufferGeometry(); g.index = quad.index; g.setAttribute('position', quad.attributes.position); g.setAttribute('uv', quad.attributes.uv);
  const aP = new Float32Array(n * 4), aN = new Float32Array(n * 4), aNac = new Float32Array(n * 2), aCel = new Float32Array(n * 2);
  const aTinte = new Float32Array(n * 3), aFlor = new Float32Array(n * 4);
  ts.forEach((t, i) => {
    aP.set([t.x, t.y, t.z, t.tam], i * 4); aN.set([t.nx, t.nz, t.ao, t.rot], i * 4); aNac.set([t.t0, t.dur], i * 2); aCel.set([t.celda, t.cuelga ?? 0], i * 2);
  });
  g.setAttribute('aP', new THREE.InstancedBufferAttribute(aP, 4)); g.setAttribute('aN', new THREE.InstancedBufferAttribute(aN, 4));
  g.setAttribute('aNac', new THREE.InstancedBufferAttribute(aNac, 2)); g.setAttribute('aCel', new THREE.InstancedBufferAttribute(aCel, 2));
  g.setAttribute('aTinte', new THREE.InstancedBufferAttribute(aTinte, 3)); g.setAttribute('aFlor', new THREE.InstancedBufferAttribute(aFlor, 4));
  g.instanceCount = n;
  const mat = new THREE.ShaderMaterial({
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {
      uAtlas: { value: atlas.tex }, uLod: { value: 170 },
      uSol: { value: new THREE.Vector3(SOL[0], SOL[1], SOL[2]) }, uLuzSol: { value: new THREE.Color(1.0, 0.93, 0.8).multiplyScalar(1.2) },
      uLuzCielo: { value: new THREE.Color(0.55, 0.65, 0.8) }, uLuzSuelo: { value: new THREE.Color(0.28, 0.27, 0.2) },
    }]),
    fog: true, alphaToCoverage: true, side: THREE.DoubleSide,
    vertexShader: /* glsl */ `
      uniform float uT; uniform float uMostrar; uniform float uLod;
      attribute vec4 aP; attribute vec4 aN; attribute vec2 aNac; attribute vec2 aCel; attribute vec3 aTinte; attribute vec4 aFlor;
      varying vec2 vUv; varying vec3 vTinte; varying vec4 vFlor; varying vec3 vNm; varying float vAO; varying float vCelda; varying float vNuevo;
      ${GLSL_CRECER}
      #include <fog_pars_vertex>
      void main() {
        float d = distance(cameraPosition, aP.xyz);
        float lod = 1.0 - smoothstep(uLod * 0.75, uLod, d);
        // crecimiento: las cascadas se alargan desde el borde de la jardinera; el resto brota con rebote suave
        float k = (aCel.y > 0.5 ? smoothstep(0.0, 1.0, progreso(uT, aNac.x, aNac.y)) : crecerRebote(uT, aNac.x, aNac.y)) * uMostrar * lod;
        vec3 nm = vec3(aN.x, 0.0, aN.y);
        vec3 p = aP.xyz - nm * 0.08 * (1.0 - k);
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        float cr = cos(aN.w), sr = sin(aN.w);
        vec2 q = (uv - 0.5) * aP.w * k; q = vec2(cr * q.x - sr * q.y, sr * q.x + cr * q.y);
        mv.xy += q;
        // normal de mata: la del muro, abierta hacia la esquina de la tarjeta y algo hacia arriba
        vec3 lado = normalize(cross(vec3(0.0, 1.0, 0.0), nm) + 1e-4);
        vNm = normalize(nm * 0.9 + lado * (uv.x - 0.5) * 1.1 + vec3(0.0, (uv.y - 0.5) * 1.1 + 0.25, 0.0));
        vAO = aN.z; vUv = uv; vTinte = aTinte; vFlor = aFlor; vCelda = aCel.x; vNuevo = 1.0;
        gl_Position = projectionMatrix * mv;
        if (k <= 0.002) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
        vec4 mvPosition = mv;
        #include <fog_vertex>
      }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D uAtlas; uniform vec3 uSol; uniform vec3 uLuzSol; uniform vec3 uLuzCielo; uniform vec3 uLuzSuelo; uniform float uRealce;
      varying vec2 vUv; varying vec3 vTinte; varying vec4 vFlor; varying vec3 vNm; varying float vAO; varying float vCelda; varying float vNuevo;
      ${GLSL_DIV}
      #include <fog_pars_fragment>
      vec2 celdaUV(float celda, vec2 uv) { float cx = mod(celda, 4.0), cy = floor(celda / 4.0); return vec2((cx + uv.x) / 4.0, 1.0 - (cy + 1.0 - uv.y) / 3.0); }
      void main() {
        if (ladoAntes()) discard;
        vec4 t = texture2D(uAtlas, celdaUV(vCelda, vUv));
        float a = clamp((t.a - 0.4) / max(fwidth(t.a), 1e-4) + 0.5, 0.0, 1.0);
        if (a < 0.02) discard;
        float dd = t.r - t.b; float tr = smoothstep(0.025, 0.07, dd), fl = smoothstep(0.03, 0.09, -dd);
        float lum = t.g / max(t.a, 0.001);
        vec3 cHoja = vTinte * (lum * 1.45 + 0.05);
        vec3 cTallo = pow(t.r / max(t.a, 0.001), 2.2) * vec3(0.5, 0.42, 0.3);
        vec3 c = mix(mix(cHoja, mix(cHoja, vFlor.rgb * (0.55 + 0.75 * lum), vFlor.a), fl), cTallo, tr);
        vec3 nn = normalize(vNm); float nl = dot(nn, uSol);
        float ao = mix(0.35, 1.0, vAO);
        vec3 luz = mix(uLuzSuelo, uLuzCielo, nn.y * 0.5 + 0.5) * ao + uLuzSol * max(0.0, nl * 0.7 + 0.3) * ao;
        luz += uLuzSol * 0.22 * pow(max(0.0, -nl), 2.0) * (1.0 - tr);
        c *= luz;
        c += vec3(${LILA.join(', ')}) * uRealce * 0.08;
        gl_FragColor = vec4(c, a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
  });
  // uniformes compartidos de la animación (por referencia: ponerT / ponerMostrar / divisor los mueven sin tocar este material)
  Object.assign(mat.uniforms, { uT: u.uT, uMostrar: u.uMostrar, uRealce: u.uRealce, uDiv: u.uDiv, uAncho: u.uAncho });
  const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.name = 'neteo-follaje-fachada';
  return {
    objetos: [m], tris: n * 2,
    tintar(colores, flores) {
      ts.forEach((t, i) => {
        const c = colores[t.esp], f = flores[t.esp]; if (!c) return;
        const v = 0.84 + (((i * 2654435761) >>> 0) / 4294967296) * 0.32;   // racimo a racimo: ±16 % de valor
        aTinte[i * 3] = c.r * v; aTinte[i * 3 + 1] = c.g * v; aTinte[i * 3 + 2] = c.b * v * 0.95;
        aFlor[i * 4] = f.r; aFlor[i * 4 + 1] = f.g; aFlor[i * 4 + 2] = f.b; aFlor[i * 4 + 3] = f.a * (t.celda === CELDA.flor ? 1 : 0.5);
      });
      g.attributes.aTinte.needsUpdate = true; g.attributes.aFlor.needsUpdate = true;
    },
    liberar() { g.dispose(); quad.dispose(); mat.dispose(); },
  };
}

/** Ruido de valor 2D determinista (para la cobertura irregular de trepadoras y el largo de las cascadas). */
export function ruido2(x: number, y: number, s = 0) {
  const h = (i: number, j: number) => { const v = Math.sin(i * 127.1 + j * 311.7 + s * 74.7) * 43758.5453; return v - Math.floor(v); };
  const i = Math.floor(x), j = Math.floor(y), fx = x - i, fy = y - j; const ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
  return (h(i, j) * (1 - ux) + h(i + 1, j) * ux) * (1 - uy) + (h(i, j + 1) * (1 - ux) + h(i + 1, j + 1) * ux) * uy;
}
export const fbm2 = (x: number, y: number, s = 0) => 0.55 * ruido2(x, y, s) + 0.3 * ruido2(x * 2.03 + 7.1, y * 2.03, s) + 0.15 * ruido2(x * 4.1, y * 4.1 + 3.7, s);
