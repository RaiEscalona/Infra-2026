// NETEO · V2 (agente D · 3D). Shaders compartidos de la capa 3D y de la inmersión.
// Todo lo animado depende de UN uniforme `uT` (segundos de la animación de reconstrucción) y de `uMostrar` (0 = antes, 1 = después):
// las instancias guardan su nacimiento (`aNac` = [t0, duración]) y el vertex shader calcula la escala con rebote suave.
// Así una animación de 16 s no toca buffers por cuadro: solo cambia un float.

/** Uniformes compartidos por todos los materiales de un mismo constructor (se pasan por referencia). */
/** uDiv: divisor antes|después en espacio de pantalla (0..1 desde la izquierda; < 0 = apagado); uAncho: ancho del búfer en px. */
export interface UniformesAnim { uT: { value: number }; uMostrar: { value: number }; uRealce: { value: number }; uDiv: { value: number }; uAncho: { value: number } }
export const uniformesAnim = (): UniformesAnim => ({ uT: { value: 1e4 }, uMostrar: { value: 1 }, uRealce: { value: 0 }, uDiv: { value: -1 }, uAncho: { value: 1 } });
/** GLSL: ¿este fragmento cae en el lado "antes" del divisor? */
export const GLSL_DIV = 'uniform float uDiv; uniform float uAncho;\nbool ladoAntes() { return uDiv >= 0.0 && gl_FragCoord.x < uDiv * uAncho; }';
/** Color del realce de lo nuevo (lila NETEO). */
export const LILA = [0.62, 0.52, 1.0];

/** Segundos que dura el escaneo antes de que empiece la escena (`animacion.fases` arranca después). */
export const DESFASE_ESCANEO = 1.2;

/** Sol de tarde de verano en Santiago (21-ene ~16 h, desde el NO): dirección hacia el sol en el mundo de Three (Y arriba, Z sur). */
export const SOL: [number, number, number] = (() => { const v = [-0.45, 0.78, -0.43]; const n = Math.hypot(v[0], v[1], v[2]); return [v[0] / n, v[1] / n, v[2] / n] as [number, number, number]; })();

export const GLSL_CRECER = /* glsl */ `
float crecerRebote(float t, float t0, float d) {
  float x = clamp((t - t0) / max(d, 1e-3), 0.0, 1.0);
  float c1 = 1.3; float c3 = c1 + 1.0; float xm = x - 1.0;   // easeOutBack suave (~7 % de sobrepaso)
  return 1.0 + c3 * xm * xm * xm + c1 * xm * xm;
}
float progreso(float t, float t0, float d) { return clamp((t - t0) / max(d, 1e-3), 0.0, 1.0); }
float hash13(vec3 p) { p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float ruido3(vec3 p) {
  vec3 i = floor(p); vec3 f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(hash13(i), hash13(i + vec3(1, 0, 0)), f.x), mix(hash13(i + vec3(0, 1, 0)), hash13(i + vec3(1, 1, 0)), f.x), f.y),
             mix(mix(hash13(i + vec3(0, 0, 1)), hash13(i + vec3(1, 0, 1)), f.x), mix(hash13(i + vec3(0, 1, 1)), hash13(i + vec3(1, 1, 1)), f.x), f.y), f.z);
}
float fbm3(vec3 p) { return 0.55 * ruido3(p) + 0.3 * ruido3(p * 2.03 + 7.1) + 0.15 * ruido3(p * 4.1 + 3.7); }
`;

export interface OpcionesParche {
  modo: 'escala' | 'ejeY' | 'barrido';   // escala: crece desde el pie con rebote; ejeY: solo sube; barrido: aparece por un frente (aBarr 0..1)
  arbol?: boolean;                         // color por parte (tronco / follaje = instanceColor / flor = aFlor)
  tronco?: [number, number, number];       // color lineal del tronco
  realce?: number;                         // V3D: intensidad del halo lila (por defecto 0,22; madera y vidrio usan menos)
}

/**
 * Parchea un MeshLambertMaterial (o Basic) para que crezca con `uT`. Atributos que espera la geometría:
 * `aNac` (vec2 t0, dur) por instancia o por vértice; con `arbol`: `aParte` por vértice y `aFlor` (vec4) por instancia;
 * con `barrido`: `aBarr` por vértice.
 */
export function parchear(mat: any, u: UniformesAnim, op: OpcionesParche): any {
  const extra = { uTronco: { value: op.tronco ?? [0.16, 0.11, 0.07] } };
  mat.onBeforeCompile = (sh: any) => {
    sh.uniforms.uT = u.uT; sh.uniforms.uMostrar = u.uMostrar; sh.uniforms.uTronco = extra.uTronco; sh.uniforms.uRealce = u.uRealce; sh.uniforms.uDiv = u.uDiv; sh.uniforms.uAncho = u.uAncho;
    let vs: string = sh.vertexShader;
    vs = vs.replace('#include <common>', `#include <common>
uniform float uT; uniform float uMostrar; uniform vec3 uTronco; attribute vec2 aNac; varying float vNuevo;
${op.arbol ? 'attribute float aParte; attribute vec4 aFlor;' : ''}
${op.modo === 'barrido' ? 'attribute float aBarr; attribute float aTipo; varying float vBarr; varying float vProg; varying vec3 vPosB; varying float vTipo;' : ''}
${GLSL_CRECER}`);
    const crec = op.modo === 'escala' ? 'transformed *= aNac.y < 0.0 ? 1.0 : crecerRebote(uT, aNac.x, aNac.y) * uMostrar;   // aNac.y < 0: existente (antes y después)'
      : op.modo === 'ejeY' ? 'transformed.y *= progreso(uT, aNac.x, aNac.y) * uMostrar;'
      : 'vBarr = aBarr; vTipo = aTipo; vPosB = position; vProg = progreso(uT, aNac.x, aNac.y) * uMostrar; transformed.y += (1.0 - smoothstep(0.0, 0.25, vProg - aBarr)) * (1.0 - smoothstep(0.85, 1.0, vProg)) * 0.6;';
    // F11: el frente (0,6 m) se asienta al terminar; antes el borde (aBarr = 1) quedaba alzado 0,6 m para siempre y el mulch del
    // miyawaki se veía como piezas cafés enormes a la altura de los ojos (inmersión de Cerro Navia)
    vs = vs.replace('#include <begin_vertex>', `#include <begin_vertex>\nvNuevo = aNac.y < 0.0 ? 0.0 : 1.0;\n${crec}`);
    if (op.arbol) {
      vs = vs.replace('#include <color_vertex>', `
vColor = vec3(1.0);
#ifdef USE_COLOR
  vColor *= color;
#endif
vec3 fol = vec3(1.0);
#ifdef USE_INSTANCING_COLOR
  fol = instanceColor;
#endif
vColor *= aParte < 0.5 ? uTronco : (aParte < 1.5 ? fol : mix(fol, aFlor.rgb, aFlor.a));`);
    }
    sh.vertexShader = vs;
    // realce de lo nuevo al terminar la animación (lila tenue, desactivable con uRealce = 0)
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>\nuniform float uRealce; varying float vNuevo;\n${GLSL_DIV}`)
      .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nif (vNuevo > 0.5 && ladoAntes()) discard;')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\ntotalEmissiveRadiance += vec3(${LILA.join(', ')}) * uRealce * vNuevo * ${(op.realce ?? 0.22).toFixed(3)};`);
    if (op.modo === 'barrido') {
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', `#include <common>\nvarying float vBarr; varying float vProg; varying vec3 vPosB; varying float vTipo;\n${GLSL_CRECER}`)
        .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nif (vBarr > vProg || vProg <= 0.0) discard;')
        // textura procedural (manchas de 1–3 m y grano fino): techos y suelos no quedan planos
        .replace('#include <color_fragment>', `#include <color_fragment>
float nB = fbm3(vPosB * 0.45); float gB = ruido3(vPosB * 3.1);
diffuseColor.rgb *= (0.78 + 0.34 * nB) * (0.9 + 0.2 * gB);
diffuseColor.rgb *= 0.85 + 0.15 * smoothstep(0.0, 0.12, vProg - vBarr);
if (vTipo > 0.5) {   // membrana de techo frío: paños de 1 m con traslapo y suciedad suave
  float tr = smoothstep(0.0, 0.05, abs(fract(vPosB.x * 1.0 + vPosB.z * 0.02) - 0.5) * 2.0 - 0.9);
  diffuseColor.rgb *= 1.0 - 0.07 * tr;
}`);
    }
  };
  mat.customProgramCacheKey = () => `neteo-${op.modo}-${op.arbol ? 1 : 0}`;
  return mat;
}

/**
 * Muro vivo y trepadoras (fachada_verde, enredadera_cables): un plano por fachada con follaje procedural (manchas de 3 verdes,
 * bordes irregulares, flores según el mes) que sube desde abajo. Atributos: aUV (u a lo largo de la arista en m, v altura en m
 * relativa al pie), aNac (t0, dur), aMuro (vec4: v0, v1 de la banda, modo 0 = muro / 1 = bandas de trepadora, semilla).
 */
export function materialMuro(THREE: any, u: UniformesAnim) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uT: u.uT, uMostrar: u.uMostrar, uRealce: u.uRealce, uDiv: u.uDiv, uAncho: u.uAncho,
      uSol: { value: new THREE.Vector3(...SOL) },
      uV1: { value: new THREE.Color('#2e5a28') }, uV2: { value: new THREE.Color('#4f8c38') }, uV3: { value: new THREE.Color('#9cc659') },
      uFlor: { value: new THREE.Color('#e0662a') }, uFlorA: { value: 0.0 },
      uAtlas: { value: null }, uLod: { value: 170 },   // V3D: atlas de hojas (lo pone fachadas.ts) y distancia de relevo con las tarjetas
    },
    vertexShader: /* glsl */ `
uniform float uT; uniform float uMostrar;
attribute vec2 aUV; attribute vec2 aNac; attribute vec4 aMuro;
varying vec2 vUV; varying vec4 vMuro; varying float vProg; varying vec3 vN; varying vec3 vP;
${GLSL_CRECER}
void main() {
  vUV = aUV; vMuro = aMuro; vN = normal; vP = position;
  vProg = progreso(uT, aNac.x, aNac.y) * uMostrar;
  vec3 p = position + normal * (0.25 * (1.0 - smoothstep(0.0, 0.3, vProg)));
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
}`,
    fragmentShader: /* glsl */ `
${GLSL_DIV}
uniform float uRealce; uniform vec3 uSol; uniform vec3 uV1; uniform vec3 uV2; uniform vec3 uV3; uniform vec3 uFlor; uniform float uFlorA;
uniform sampler2D uAtlas; uniform float uLod;
varying vec2 vUV; varying vec4 vMuro; varying float vProg; varying vec3 vN; varying vec3 vP;
${GLSL_CRECER}
vec2 celdaHoja(vec2 uv) { return vec2((0.0 + uv.x) / 4.0, 1.0 - (2.0 + 1.0 - uv.y) / 3.0); }   // celda 8 del atlas: racimo ancho
void main() {
  if (ladoAntes()) discard;
  // V3D · LOD: de cerca las tarjetas de follaje (follaje_fachada.ts) reemplazan la cortina y las trepadoras; el muro vivo queda
  // como fondo en sombra. Relevo con tramado (sin costura) entre 0,55 y 0,8 · uLod.
  float dCam = distance(cameraPosition, vP);
  float cerca = 1.0 - smoothstep(uLod * 0.5, uLod * 0.78, dCam);
  if (vMuro.z > 0.5 && hash13(vec3(floor(gl_FragCoord.xy), 3.0)) < cerca) discard;
  float semilla = vMuro.w;
  vec3 q = vec3(vUV * 1.6, semilla);
  float n = fbm3(q);
  float alto = vMuro.y - vMuro.x;
  float h = (vUV.y - vMuro.x) / max(alto, 0.1);
  // cobertura: muro vivo con bordes irregulares (sin rectángulo perfecto); trepadora en bandas verticales que suben desde el pie
  float cob;
  float hf = h;   // fracción para el frente de crecimiento (sube; en las cortinas de jardinera baja)
  if (vMuro.z < 0.5) {
    cob = 0.62 + 0.38 * n;
  } else if (vMuro.z < 1.5) {
    // trepadora sobre cables: bandas anchas que casi se tocan (≈ 75 % de cobertura), más ralas en el último tercio
    float banda = abs(fract(vUV.x / 1.1 + 0.18 * fbm3(vec3(vUV.y * 0.4, semilla, 1.0))) - 0.5) * 2.0;
    cob = (1.0 - smoothstep(0.62, 0.95, banda)) * (0.78 + 0.22 * n) * (1.0 - 0.3 * smoothstep(0.7, 1.0, h));
  } else {
    // D2 · cortina de la jardinera: mata sobre el borde y follaje que cae 0,5–2 m con largo variable (borde inferior irregular)
    float top = vMuro.y - vUV.y;
    float caida = 0.9 + 1.5 * pow(fbm3(vec3(vUV.x * 0.75, semilla, 3.0)), 1.2) + 0.45 * ruido3(vec3(vUV.x * 3.1, semilla, 5.0));
    float copete = 0.22 * fbm3(vec3(vUV.x * 2.2, semilla, 7.0));
    cob = (top > copete && top < caida) ? 0.72 + 0.28 * n : 0.0;
    hf = top / max(alto, 0.1);
  }
  float frente = vProg * 1.15 - hf - 0.12 * fbm3(q * 2.0);
  if (cob < 0.42 || frente < 0.0) discard;
  float hoja = fbm3(q * 3.1 + 11.0);
  vec3 c = mix(uV1, uV2, smoothstep(0.35, 0.65, n));
  c = mix(c, uV3, smoothstep(0.62, 0.85, hoja) * 0.7);
  // textura de hojas (dos capas del racimo del atlas a escalas distintas): de lejos se lee follaje, no manchas de ruido
  vec4 h1 = texture2D(uAtlas, celdaHoja(fract(vUV / 0.9 + vec2(semilla * 0.13, 0.0))));
  vec4 h2 = texture2D(uAtlas, celdaHoja(fract(vUV.yx / 0.65 + vec2(0.37, semilla * 0.07))));
  float lh = max(h1.g * step(0.35, h1.a), h2.g * step(0.35, h2.a)); float ah = max(step(0.35, h1.a), step(0.35, h2.a));
  c *= mix(0.45, 0.7 + 0.6 * lh, ah);
  // de lejos: matas de 2–5 m más claras y más oscuras, y la sombra de cada losa (cada 3 m): volumen, no un plano pintado
  float big = fbm3(vec3(vUV * 0.3, semilla + 5.0));
  c *= 0.62 + 0.62 * big;
  c *= 0.8 + 0.2 * smoothstep(0.0, 0.7, mod(vUV.y, 3.0));
  c *= 0.72 + 0.28 * smoothstep(0.42, 0.8, cob);         // sombra interna de las matas
  float flor = step(0.86, fbm3(q * 5.3 + 2.0)) * uFlorA;
  c = mix(c, uFlor, flor);
  float dif = max(dot(normalize(vN), uSol), 0.0);
  c *= 0.72 + 0.5 * dif;
  c *= 0.85 + 0.15 * smoothstep(0.0, 0.08, frente);        // borde de crecimiento más oscuro
  if (vMuro.z < 0.5) c *= mix(1.0, 0.5, cerca);             // fondo en sombra detrás de las tarjetas
  c += vec3(0.62, 0.52, 1.0) * uRealce * 0.12;
  gl_FragColor = vec4(c, 1.0);
  #include <colorspace_fragment>
}`,
    side: THREE.DoubleSide,
  });
}

/**
 * Fantasma de des-construcción: alambre lila translúcido con líneas de piso cada 3 m y aristas, que sube 0,5 m y se disuelve.
 * Atributos: aUV (u = perímetro acumulado en m, v = altura en m), aNac (t0, dur).
 */
export function materialFantasma(THREE: any, u: UniformesAnim) {
  return new THREE.ShaderMaterial({
    uniforms: { uT: u.uT, uMostrar: u.uMostrar, uDiv: u.uDiv, uAncho: u.uAncho, uCol: { value: new THREE.Color('#c4b5fd') } },
    vertexShader: /* glsl */ `
uniform float uT; attribute vec2 aUV; attribute vec2 aNac; varying vec2 vUV; varying float vProg; varying vec3 vP;
${GLSL_CRECER}
void main() {
  vUV = aUV; vP = position; vProg = (uT - aNac.x) / max(aNac.y, 1e-3);
  vec3 p = position; p.y += 0.5 * smoothstep(0.0, 1.0, clamp(vProg, 0.0, 1.0)) * step(0.0, vProg);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
}`,
    fragmentShader: /* glsl */ `
uniform vec3 uCol; uniform float uMostrar; varying vec2 vUV; varying float vProg; varying vec3 vP;
${GLSL_DIV}
${GLSL_CRECER}
void main() {
  if (ladoAntes() && uMostrar > 0.5) {   // comparador: del lado "antes" se marca en lila lo que va a cambiar
    vec2 f0 = vUV / vec2(4.0, 3.0); vec2 w0 = fwidth(f0) * 1.2; vec2 g0 = abs(fract(f0 - 0.5) - 0.5) / max(w0, 1e-4);
    float l0 = 1.0 - min(min(g0.x, g0.y), 1.0);
    gl_FragColor = vec4(uCol, 0.12 + 0.5 * l0); return;
  }
  if (vProg <= 0.0 || vProg >= 1.0 || uMostrar < 0.5) discard;
  float d = ruido3(vP * 0.45) * 0.7 + ruido3(vP * 1.7) * 0.3;
  float corte = smoothstep(0.35, 1.0, vProg) * 1.1;
  if (d < corte) discard;
  vec2 f = vUV / vec2(4.0, 3.0);
  vec2 w = fwidth(f) * 1.2;
  vec2 g = abs(fract(f - 0.5) - 0.5) / max(w, 1e-4);
  float linea = 1.0 - min(min(g.x, g.y), 1.0);
  float borde = 1.0 - smoothstep(0.0, 0.08, d - corte);
  float a = (0.1 + 0.55 * linea + 0.8 * borde) * smoothstep(0.0, 0.12, vProg);
  gl_FragColor = vec4(uCol + borde * 0.5, a);
}`,
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
  });
}

/** Plano de escaneo (fase 1): cortina lila de borde brillante que barre la zona de norte a sur. Atributo aUV (u 0..1 ancho, v 0..1 alto). */
export function materialEscaneo(THREE: any) {
  return new THREE.ShaderMaterial({
    uniforms: { uCol: { value: new THREE.Color('#a78bfa') }, uA: { value: 0 } },
    vertexShader: /* glsl */ `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `
uniform vec3 uCol; uniform float uA; varying vec2 vUv;
void main() {
  float base = pow(1.0 - vUv.y, 2.2);
  float lin = smoothstep(0.985, 1.0, 1.0 - abs(vUv.y - 0.02) * 30.0);
  float bordes = smoothstep(0.0, 0.08, vUv.x) * smoothstep(0.0, 0.08, 1.0 - vUv.x);
  float a = (0.42 * base + 0.6 * lin) * bordes * uA;
  gl_FragColor = vec4(uCol * (1.0 + base), a);
}`,
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
  });
}

/** Textura radial para las sombras de contacto (disco oscuro con caída suave). */
export function texturaSombra(THREE: any) {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d')!; const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgb(230,230,230)'); gr.addColorStop(0.5, 'rgb(150,150,150)'); gr.addColorStop(1, 'rgb(0,0,0)');   // gris = alfa (alphaMap lee G)
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c); return t;
}

/**
 * D2 · piel del edificio en foco: en el «después» la torre cambia de material (tono cálido de arenisca, antepechos de
 * terracota, ventanas con montantes) y en el «antes» (o antes de que llegue la fase) muestra el volumen existente en gris claro (F3b). Sube de abajo hacia arriba con
 * `uT` (fase fachadas) y con `uMostrar` (fundido antes/después). Atributos: aUV (u perímetro en m, v altura en m), aNac (t0, dur),
 * aPiel (alto total del edificio en m, 1 = losa de techo).
 */
export function materialPiel(THREE: any, u: UniformesAnim) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uT: u.uT, uMostrar: u.uMostrar, uRealce: u.uRealce, uDiv: u.uDiv, uAncho: u.uAncho, uSol: { value: new THREE.Vector3(...SOL) },
      uMuro: { value: new THREE.Color('#f3e6d3') }, uAntepecho: { value: new THREE.Color('#e4cdb0') }, uVidrio: { value: new THREE.Color('#566e7e') },
      uMontante: { value: new THREE.Color('#efe6d6') }, uTecho: { value: new THREE.Color('#e9e2d4') },
    },
    vertexShader: /* glsl */ `
uniform float uT; uniform float uMostrar;
attribute vec2 aUV; attribute vec2 aNac; attribute vec2 aPiel;
varying vec2 vUV; varying vec2 vPiel; varying float vProg; varying vec3 vN; varying vec3 vP;
${GLSL_CRECER}
void main() {
  vUV = aUV; vPiel = aPiel; vN = normal; vP = position;
  vProg = progreso(uT, aNac.x, aNac.y) * uMostrar;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`,
    fragmentShader: /* glsl */ `
${GLSL_DIV}
uniform float uRealce; uniform vec3 uSol; uniform vec3 uMuro; uniform vec3 uAntepecho; uniform vec3 uVidrio; uniform vec3 uMontante; uniform vec3 uTecho;
varying vec2 vUV; varying vec2 vPiel; varying float vProg; varying vec3 vN; varying vec3 vP;
${GLSL_CRECER}
void main() {
  if (ladoAntes()) discard;
  float alto = max(vPiel.x, 1.0);
  float hRel = vPiel.y > 0.5 ? 1.0 : vUV.y / alto;
  float frente = vProg * 1.08 - hRel;
  vec3 n = normalize(vN);
  float dif = max(dot(n, uSol), 0.0);
  bool existente = vProg <= 0.0 || frente < 0.0;   // F3b: volumen existente donde la piel aun no llega (QA3 G3)
  vec3 c;
  if (existente) {
    c = vPiel.y > 0.5 ? vec3(0.86, 0.84, 0.80) : vec3(0.80, 0.78, 0.74);
  } else if (vPiel.y > 0.5) {
    c = uTecho * (0.9 + 0.1 * ruido3(vP * 0.6));
  } else {
    float zp = mod(vUV.y, 3.0);                       // piso de 3 m
    float xm = mod(vUV.x, 1.5);                       // módulo de ventana de 1,5 m
    bool piso = vUV.y > 3.0 && vUV.y < alto - 1.2;
    bool vano = zp > 1.0 && zp < 2.6 && xm > 0.3 && xm < 1.35 && piso;
    c = zp < 0.95 ? uAntepecho : uMuro;
    // V3D · relieve pintado (normal procedural): juntas del antepecho prefabricado, losa marcada, alféizar con su sombra
    float aa = max(fwidth(vUV.x), fwidth(vUV.y)) * 1.2;
    if (zp < 0.95) c *= 1.0 - 0.18 * (1.0 - smoothstep(0.0, 0.02 + aa, abs(xm - 0.04)));
    c *= 1.0 - 0.12 * (1.0 - smoothstep(0.0, 0.03 + aa, abs(zp - 0.0)));
    bool alf = piso && xm > 0.24 && xm < 1.41 && zp > 0.92 && zp < 1.0;
    if (alf) c = uMontante * 1.08;
    if (piso && xm > 0.24 && xm < 1.41 && zp > 0.82 && zp <= 0.92) c *= 0.72 + 0.28 * smoothstep(0.82, 0.92, zp);   // sombra bajo el alféizar
    if (vano) {
      float cielo = 0.55 + 0.45 * (zp - 0.95) / 1.8;   // reflejo del cielo más claro arriba
      c = mix(uVidrio, vec3(0.62, 0.72, 0.8), 0.4 * cielo);
      // reflejo de los vecinos: bandas oscuras suaves que cambian por ventana
      c *= 0.86 + 0.18 * ruido3(vec3(floor(vUV.x / 1.5) * 1.7, floor(vUV.y / 3.0), 4.0));
      // marco de aluminio (5 cm), montante central y travesaño de la ventana proyectante
      float mx = min(xm - 0.3, 1.35 - xm), mz = min(zp - 1.0, 2.6 - zp);
      float marco = 1.0 - smoothstep(0.05, 0.05 + aa, min(mx, mz));
      float mont = 1.0 - smoothstep(0.025, 0.025 + aa, abs(xm - 0.825));
      float trav = 1.0 - smoothstep(0.022, 0.022 + aa, abs(zp - 2.1));
      // derrame: el vidrio está 12 cm adentro; el sol de la tarde (NO) deja sombra en el borde superior y en un costado
      float derr = (1.0 - smoothstep(0.0, 0.16, 2.6 - zp)) * 0.45 + (1.0 - smoothstep(0.0, 0.1, xm - 0.3)) * 0.3;
      c *= 1.0 - derr;
      c = mix(c, uMontante * 0.82, max(marco, max(mont, trav)));
    }
    c *= 0.93 + 0.1 * ruido3(vec3(floor(vUV.x / 1.5), floor(vUV.y / 3.0), 1.0));
  }
  // F10 (V3 falla 1): el volumen existente del foco se distingue del mapa base (con la luz del sol de la tarde sus muros se
  // confundían con los techos vecinos): tinte lila suave, sombreado propio por cara y línea de piso cada 3 m
  if (existente) { c = mix(c, vec3(${LILA.join(', ')}), 0.16); if (vPiel.y < 0.5 && mod(vUV.y, 3.0) < 0.12) c *= 0.86; gl_FragColor = vec4(c * (0.62 + 0.46 * dif + 0.08 * abs(n.x)), 1.0); }
  else {
  c *= 0.68 + 0.5 * dif;
  c *= 0.9 + 0.1 * smoothstep(0.0, 0.04, frente);
  c += vec3(${LILA.join(', ')}) * uRealce * 0.06;
  gl_FragColor = vec4(c, 1.0);
  }
}`,
    polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -4,
  });
}

// ============================== V3D · materiales de lamas, paneles y sombras de contacto ==============================
let TEX_MADERA: any = null, TEX_PANEL: any = null;
/** Madera termotratada (pino o eucalipto) con veta a lo largo: canvas 64 × 512 pintado una vez por sesión. */
export function texturaMadera(THREE: any) {
  if (TEX_MADERA) return TEX_MADERA;
  const c = document.createElement('canvas'); c.width = 64; c.height = 512; const g = c.getContext('2d')!;
  g.fillStyle = '#b98a5a'; g.fillRect(0, 0, 64, 512);
  let s = 7; const R = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
  for (let i = 0; i < 46; i++) {      // vetas: líneas casi verticales que ondulan
    const x0 = R() * 64, w = 0.6 + R() * 2.2, osc = R() * 2.5, f = 0.01 + R() * 0.02, L = R();
    g.strokeStyle = L < 0.55 ? `rgba(96,60,32,${0.14 + R() * 0.24})` : `rgba(222,184,140,${0.12 + R() * 0.25})`; g.lineWidth = w;
    g.beginPath(); for (let y = 0; y <= 512; y += 8) { const x = x0 + Math.sin(y * f + i) * osc; if (y === 0) g.moveTo(x, y); else g.lineTo(x, y); } g.stroke();
  }
  for (let i = 0; i < 3; i++) { const y = R() * 512, x = R() * 64; const gr = g.createRadialGradient(x, y, 0, x, y, 5); gr.addColorStop(0, 'rgba(60,34,16,0.6)'); gr.addColorStop(1, 'rgba(60,34,16,0)'); g.fillStyle = gr; g.fillRect(x - 6, y - 10, 12, 20); }   // nudos
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4;
  return (TEX_MADERA = t);
}
/** Módulo FV monocristalino: marco de aluminio, 6 × 10 celdas azul noche con separación plateada y busbars finos. u = largo (1,7 m). */
export function texturaPanel(THREE: any) {
  if (TEX_PANEL) return TEX_PANEL;
  const W = 680, H = 400; const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d')!;
  g.fillStyle = '#c9ced3'; g.fillRect(0, 0, W, H);                         // marco
  const m = 14; g.fillStyle = '#8e99a6'; g.fillRect(m, m, W - 2 * m, H - 2 * m);   // fondo blanco-gris entre celdas
  const nx = 10, ny = 6, gap = 3; const cw = (W - 2 * m - gap * (nx + 1)) / nx, ch = (H - 2 * m - gap * (ny + 1)) / ny;
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const x = m + gap + i * (cw + gap), y = m + gap + j * (ch + gap);
    const gr = g.createLinearGradient(x, y, x + cw, y + ch); gr.addColorStop(0, '#1b2c4e'); gr.addColorStop(1, '#0f1a32');
    g.fillStyle = gr; g.fillRect(x, y, cw, ch);
    g.fillStyle = 'rgba(160,172,188,0.55)'; for (const f of [0.2, 0.4, 0.6, 0.8]) g.fillRect(x + cw * f - 0.5, y, 1, ch);   // busbars
    g.fillStyle = '#8e99a6'; for (const [cx, cy] of [[x, y], [x + cw, y], [x, y + ch], [x + cw, y + ch]]) { g.beginPath(); g.arc(cx, cy, 3.2, 0, 6.29); g.fill(); }   // esquinas recortadas
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return (TEX_PANEL = t);
}
/** Lamas de madera: PBR (roughness 0,6) con veta; crecen a lo largo (ejeY). Color por instancia ±10 %. */
export function materialLama(THREE: any, u: UniformesAnim, aluminio = false) {
  const m = aluminio ? new THREE.MeshStandardMaterial({ color: 0xd9dcdf, roughness: 0.38, metalness: 0.6 })
    : new THREE.MeshStandardMaterial({ map: texturaMadera(THREE), roughness: 0.7, metalness: 0.0, emissive: new THREE.Color('#2a1a0e') });
  parchear(m, u, { modo: 'ejeY', realce: 0.05 }); m.customProgramCacheKey = () => `neteo-lama-${aluminio ? 1 : 0}`;
  return m;
}
/** Paneles FV: vidrio templado (roughness 0,18), reflejo de cielo con Fresnel (sin mapa de entorno en el mapa) y brillo del sol. */
export function materialPanel(THREE: any, u: UniformesAnim) {
  const m = new THREE.MeshStandardMaterial({ map: texturaPanel(THREE), roughness: 0.2, metalness: 0.25 });
  parchear(m, u, { modo: 'escala', realce: 0.04 });
  const prev = m.onBeforeCompile;
  m.onBeforeCompile = (sh: any) => {
    prev(sh);
    sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>', `
      { vec3 Vv = normalize(vViewPosition); float fr = pow(1.0 - max(0.0, dot(normalize(normal), Vv)), 4.0);
        float celda = smoothstep(0.08, 0.16, 0.3 - diffuseColor.r);   // solo el vidrio sobre las celdas (el marco es claro)
        outgoingLight += mix(vec3(0.05, 0.08, 0.13), vec3(0.55, 0.66, 0.82), 0.25 + 0.75 * fr) * (0.35 + 0.65 * fr) * celda; }
      #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'neteo-panel';
  return m;
}
/** Sombra de contacto sobre el muro bajo aleros y jardineras: banda oscura con caída suave. aUV.y = 0 arriba .. 1 abajo. */
export function materialSombraMuro(THREE: any, u: UniformesAnim) {
  return new THREE.ShaderMaterial({
    uniforms: { uT: u.uT, uMostrar: u.uMostrar, uDiv: u.uDiv, uAncho: u.uAncho },
    vertexShader: /* glsl */ `
uniform float uT; uniform float uMostrar; attribute vec2 aUV; attribute vec2 aNac; varying vec2 vUV; varying float vProg;
${GLSL_CRECER}
void main() { vUV = aUV; vProg = progreso(uT, aNac.x, aNac.y) * uMostrar; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `
${GLSL_DIV}
varying vec2 vUV; varying float vProg;
void main() {
  if (ladoAntes() || vProg <= 0.0) discard;
  float a = pow(1.0 - clamp(vUV.y, 0.0, 1.0), 2.2) * 0.42 * vProg;
  gl_FragColor = vec4(0.03, 0.03, 0.04, a);
}`,
    transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -6,
  });
}
