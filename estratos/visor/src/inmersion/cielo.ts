// Cielo nocturno físico para la inmersión: bóveda con brillo natural + artificial + Luna (Krisciunas y Schaefer 1991),
// Vía Láctea real (NASA SVS Deep Star Maps 2020) en coordenadas ecuatoriales, estrellas del catálogo Yale con su magnitud
// límite local, extinción y centelleo, líneas de constelaciones, Luna con fase y planetas (astronomy-engine).
// Todo gira con una sola matriz ecuatorial→mundo (tiempo sidéreo local + latitud), así que mover la hora no reconstruye nada.
import { DEG, dirAltAz } from './motor';

export const ASTRO_URL = 'https://cdn.jsdelivr.net/npm/astronomy-engine@2.1.19/esm/astronomy.js';
let astroP: Promise<any> | null = null;
// producción: copia local en /vendor (sin jsDelivr); el CDN queda de respaldo. Ruta armada en ejecución (ver motor.ts).
const astroLocal = () => new URL(['', 'vendor', 'astronomy-engine@2.1.19', 'esm', 'astronomy.js'].join('/'), location.href).href;
export const cargarAstro = () => (astroP ??= import(/* @vite-ignore */ astroLocal()).catch(() => import(/* @vite-ignore */ ASTRO_URL)));

// ---------------------------------------------------------------- fotometría (misma fórmula en JS y GLSL)
/** mag/arcsec² (V) → nanoLambert (Garstang 1986; usado por Krisciunas y Schaefer 1991). */
export const magANl = (V: number) => 34.08 * Math.exp(20.7233 - 0.92104 * V);
export const nlAMag = (B: number) => (20.7233 - Math.log(B / 34.08)) / 0.92104;
/** Magnitud límite a simple vista desde el brillo del cielo (Unihedron, derivada de Schaefer 1990); ver data/inmersion/calibracion_nelm.json. */
export const nelm = (sqm: number) => 7.93 - 5 * Math.log10(10 ** (4.316 - sqm / 5) + 1);
/** Masa de aire (Kasten y Young 1989). */
export const masaAire = (altDeg: number) => 1 / (Math.sin(Math.max(altDeg, 0) * DEG) + 0.50572 * Math.pow(Math.max(altDeg, 0) + 6.07995, -1.6364));

export interface ParamCielo {
  natZ: number;            // nL del cielo natural en el cenit (22,0 mag/arcsec² → 54 nL)
  artZ: number;            // nL artificiales en el cenit
  cerca: number;           // fracción del brillo artificial que viene de < 8 km (casi isótropo)
  dir: Float32Array;       // 36 bins de azimut (media 1): de dónde viene la luz lejana
  k: number;               // extinción V (mag/masa de aire)
  luna: { dir: [number, number, number]; alt: number; fase: number /* ángulo de fase, grados */; on: boolean };
}

const GLSL_BRILLO = /* glsl */ `
  uniform float uNatZ, uArtZ, uCerca, uK, uLunaOn, uLunaFase;
  uniform vec3 uLunaDir; uniform float uDir[36];
  float masaAire(float altDeg) { float a = max(altDeg, 0.0); return 1.0 / (sin(radians(a)) + 0.50572 * pow(a + 6.07995, -1.6364)); }
  float dirLuz(float azDeg) { float f = mod(azDeg, 360.0) / 10.0; int i = int(floor(f)); float u = fract(f);
    float a = 0.0, b = 0.0; for (int k = 0; k < 36; k++) { if (k == i) a = uDir[k]; if (k == int(mod(float(i + 1), 36.0))) b = uDir[k]; } return mix(a, b, u); }
  float artForma(float altDeg, float azDeg) {
    float s = sin(radians(max(altDeg, 0.5)));
    float cerca = 1.0 + 2.0 * pow(max(1.0 - s, 1e-4), 3.0);
    float lejos = 0.35 + dirLuz(azDeg) * 1.6 * exp(-max(altDeg, 0.0) / 14.0);
    float z = uCerca + (1.0 - uCerca) * 0.3527;
    return (uCerca * cerca + (1.0 - uCerca) * lejos) / z;
  }
  // Krisciunas y Schaefer (1991): brillo del cielo por la Luna en la dirección d (nL)
  float lunaNl(vec3 d, float altDeg) {
    if (uLunaOn < 0.5) return 0.0;
    float rho = degrees(acos(clamp(dot(d, uLunaDir), -1.0, 1.0)));
    float a = uLunaFase;
    float I = pow(10.0, -0.4 * (3.84 + 0.026 * a + 4e-9 * pow(a, 4.0)));
    float c = cos(radians(rho));
    float f = pow(10.0, 5.36) * (1.06 + c * c) + pow(10.0, 6.15 - max(rho, 1.0) / 40.0);
    float Z = radians(90.0 - max(altDeg, 0.0)), Zm = radians(90.0 - degrees(asin(clamp(uLunaDir.y, -1.0, 1.0))));
    float X = pow(1.0 - 0.96 * pow(sin(Z), 2.0), -0.5), Xm = pow(1.0 - 0.96 * pow(sin(Zm), 2.0), -0.5);
    return f * I * pow(10.0, -0.4 * uK * Xm) * (1.0 - pow(10.0, -0.4 * uK * X));
  }
  float natNl(float altDeg) { float Z = radians(90.0 - max(altDeg, 0.0)); float X = pow(1.0 - 0.96 * pow(sin(Z), 2.0), -0.5);
    return uNatZ * X * pow(10.0, -0.4 * uK * (X - 1.0)); }
  float nelm(float B) { float sqm = (20.7233 - log(B / 34.08)) / 0.92104; return 7.93 - 5.0 * log(pow(10.0, 4.316 - sqm / 5.0) + 1.0) / log(10.0); }
`;

/** Mismo modelo de brillo en JS (para contar estrellas). */
export function brilloNl(p: ParamCielo, alt: number, az: number, d: [number, number, number]) {
  const altC = Math.max(alt, 0);
  const Z = (90 - altC) * DEG, X = Math.pow(1 - 0.96 * Math.sin(Z) ** 2, -0.5);
  const nat = p.natZ * X * 10 ** (-0.4 * p.k * (X - 1));
  const s = Math.sin(Math.max(alt, 0.5) * DEG);
  const f = ((az % 360) + 360) % 360 / 10, i = Math.floor(f) % 36, u = f - Math.floor(f);
  const D = p.dir[i] * (1 - u) + p.dir[(i + 1) % 36] * u;
  const forma = (p.cerca * (1 + 2 * (1 - s) ** 3) + (1 - p.cerca) * (0.35 + D * 1.6 * Math.exp(-altC / 14))) / (p.cerca + (1 - p.cerca) * 0.3527);
  let luna = 0;
  if (p.luna.on) {
    const L = p.luna.dir, rho = Math.acos(Math.max(-1, Math.min(1, d[0] * L[0] + d[1] * L[1] + d[2] * L[2]))) / DEG, a = p.luna.fase;
    const I = 10 ** (-0.4 * (3.84 + 0.026 * a + 4e-9 * a ** 4)), c = Math.cos(rho * DEG);
    const fr = 10 ** 5.36 * (1.06 + c * c) + 10 ** (6.15 - Math.max(rho, 1) / 40);
    const Zm = (90 - p.luna.alt) * DEG, Xm = Math.pow(1 - 0.96 * Math.sin(Zm) ** 2, -0.5);
    luna = fr * I * 10 ** (-0.4 * p.k * Xm) * (1 - 10 ** (-0.4 * p.k * X));
  }
  return { nat, art: p.artZ * forma, luna };
}

/** Matriz ecuatorial J2000 → mundo (x este, y arriba, z −norte) para latitud y tiempo sidéreo local (grados). */
export function matEq2W(THREE: any, latDeg: number, lstDeg: number) {
  const L = lstDeg * DEG, f = latDeg * DEG, sL = Math.sin(L), cL = Math.cos(L), sf = Math.sin(f), cf = Math.cos(f);
  return new THREE.Matrix3().set(-sL, cL, 0, cf * cL, cf * sL, sf, sf * cL, sf * sL, -cf);
}
export const eqVec = (raDeg: number, decDeg: number): [number, number, number] => {
  const a = raDeg * DEG, d = decDeg * DEG; return [Math.cos(d) * Math.cos(a), Math.cos(d) * Math.sin(a), Math.sin(d)];
};

/** Color aproximado de un cuerpo negro (Tanner Helland), desaturado como lo ve el ojo de noche. */
export function colorK(k: number): [number, number, number] {
  if (!k) k = 6000;
  const t = k / 100; let r: number, g: number, b: number;
  if (t <= 66) { r = 255; g = 99.47 * Math.log(t) - 161.12; b = t <= 19 ? 0 : 138.52 * Math.log(t - 10) - 305.04; }
  else { r = 329.7 * (t - 60) ** -0.1332; g = 288.12 * (t - 60) ** -0.0755; b = 255; }
  const c = [r, g, b].map((x) => Math.max(0, Math.min(255, x)) / 255);
  const m = (c[0] + c[1] + c[2]) / 3;
  return c.map((x) => m + (x - m) * 0.55) as [number, number, number];
}

export interface CieloOpc {
  estrellas: { ra: number; dec: number; v: number; k: number }[];
  lineas: [number, number][];      // pares de índices de estrellas
  texVL?: any;                     // textura ya cargada (precarga durante el vuelo)
  viaLactea?: string;              // URL de la textura equirectangular RA/Dec (u = 0,5 − RA/360, arriba Dec +90)
  lat: number;
}

export function crearCielo(THREE: any, op: CieloOpc) {
  const grupo = new THREE.Group();
  const uDir = { value: new Array(36).fill(1) };
  const comunes = () => ({
    uEq2W: { value: new THREE.Matrix3() }, uNatZ: { value: 54 }, uArtZ: { value: 0 }, uCerca: { value: 0.5 }, uK: { value: 0.2 },
    uLunaOn: { value: 0 }, uLunaFase: { value: 90 }, uLunaDir: { value: new THREE.Vector3(0, -1, 0) }, uDir,
    uNoche: { value: 0 }, uTiempo: { value: 0 },
  });

  // ---- bóveda (fondo + Vía Láctea + resplandor)
  const tex = op.texVL ?? (op.viaLactea ? new THREE.TextureLoader().load(op.viaLactea) : null);
  if (tex) { tex.colorSpace = THREE.SRGBColorSpace; tex.wrapS = THREE.RepeatWrapping; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.anisotropy = 4; }
  const uBov = { ...comunes(), uVL: { value: tex }, uVLOn: { value: tex ? 1 : 0 }, uColArt: { value: new THREE.Color(1.0, 0.62, 0.34) }, uExpo: { value: 1 } };
  const bov = new THREE.Mesh(new THREE.SphereGeometry(20000, 96, 48), new THREE.ShaderMaterial({
    uniforms: uBov, side: THREE.BackSide, depthTest: false, depthWrite: false,
    vertexShader: /* glsl */ `varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position = p.xyww; }`,
    fragmentShader: /* glsl */ `
      ${GLSL_BRILLO}
      uniform mat3 uEq2W; uniform sampler2D uVL; uniform float uVLOn, uNoche, uExpo; uniform vec3 uColArt;
      varying vec3 vD;
      void main() {
        vec3 d = normalize(vD);
        float alt = degrees(asin(clamp(d.y, -1.0, 1.0))), az = mod(degrees(atan(d.x, -d.z)) + 360.0, 360.0);
        float altC = max(alt, 0.0);
        float nat = natNl(altC), art = uArtZ * artForma(altC, az), lun = lunaNl(d, altC);
        float B = nat + art + lun;
        float L = B / 54.0;                                   // relativo al cielo natural
        float v = 0.0016 * pow(L, 0.62);                      // respuesta perceptiva (escotópica→mesópica) a pantalla
        vec3 col = (nat * vec3(0.55, 0.62, 0.85) + art * uColArt + lun * vec3(0.55, 0.70, 1.0)) / B;
        vec3 c = col * v * 1.6;
        // Vía Láctea: su contraste cae con el fondo (desaparece cerca de 15× el natural, ~SQM 19)
        if (uVLOn > 0.5) {
          vec3 e = transpose(uEq2W) * d;
          float ra = degrees(atan(e.y, e.x)), dec = degrees(asin(clamp(e.z, -1.0, 1.0)));
          vec2 uv = vec2(fract(0.5 - ra / 360.0), (dec + 90.0) / 180.0);
          vec3 vl = texture2D(uVL, uv).rgb;
          vl = max(vl - 0.075, 0.0) * 1.08;                    // quita el piso de la textura (fondo de estrellas débiles)
          float vis = pow(clamp(1.0 - log(L) / log(15.0), 0.0, 1.0), 1.5);
          float ext = pow(10.0, -0.4 * uK * (masaAire(altC) - 1.0));
          float gris = dot(vl, vec3(0.3, 0.5, 0.2)); vl = mix(vec3(gris), vl, 0.35);
          c += vl * vl * 0.25 * vis * ext * vec3(0.92, 0.95, 1.0);
        }
        // crepúsculo de la transición (de azul profundo a la noche real)
        vec3 crep = mix(vec3(0.10, 0.16, 0.32), vec3(0.42, 0.30, 0.30), pow(1.0 - altC / 90.0, 4.0)) * 0.5;
        c = mix(crep, c, uNoche) * uExpo;
        if (alt < 0.0) c *= 0.35;
        gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
        gl_FragColor.rgb += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) / 255.0;   // tramado contra bandas
      }`,
  }));
  bov.renderOrder = -10; bov.frustumCulled = false; grupo.add(bov);

  // ---- estrellas (un solo Points con shader)
  const N = op.estrellas.length;
  const aEq = new Float32Array(N * 3), aMag = new Float32Array(N), aCol = new Float32Array(N * 3), aSem = new Float32Array(N);
  op.estrellas.forEach((s, i) => {
    aEq.set(eqVec(s.ra, s.dec), i * 3); aMag[i] = s.v; aCol.set(colorK(s.k), i * 3); aSem[i] = (i * 0.618034) % 1;
  });
  const ge = new THREE.BufferGeometry();
  ge.setAttribute('position', new THREE.BufferAttribute(aEq, 3)); ge.setAttribute('aMag', new THREE.BufferAttribute(aMag, 1));
  ge.setAttribute('aCol', new THREE.BufferAttribute(aCol, 3)); ge.setAttribute('aSem', new THREE.BufferAttribute(aSem, 1));
  const uEst = { ...comunes(), uPx: { value: 1 }, uLimExtra: { value: 0 } };
  const VS_EST = /* glsl */ `
    ${GLSL_BRILLO}
    uniform mat3 uEq2W; uniform float uPx, uNoche, uTiempo, uLimExtra;
    attribute float aMag, aSem; attribute vec3 aCol;
    varying vec3 vCol; varying float vA, vHalo;
    void main() {
      vec3 d = uEq2W * position;
      float alt = degrees(asin(clamp(d.y, -1.0, 1.0)));
      if (alt < -0.2) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); gl_PointSize = 0.0; return; }
      float az = mod(degrees(atan(d.x, -d.z)) + 360.0, 360.0);
      float X = masaAire(alt);
      float mEf = aMag + uK * (X - 1.0);
      float B = natNl(alt) + uArtZ * artForma(alt, az) + lunaNl(d, alt);
      float s = nelm(B) + uLimExtra - mEf;                  // magnitudes por sobre el límite local
      if (s <= 0.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); gl_PointSize = 0.0; return; }
      float tw = 1.0 + 0.22 * clamp((X - 1.0) / 3.0, 0.15, 1.0) * sin(uTiempo * (9.0 + 7.0 * aSem) + aSem * 40.0) * sin(uTiempo * (3.1 + 5.0 * aSem));
      vA = pow(clamp(s / 2.2, 0.0, 1.0), 1.25) * tw * uNoche;
      vHalo = clamp((s - 3.5) / 5.0, 0.0, 1.0);
      vCol = aCol;
      gl_PointSize = (2.1 + 1.15 * pow(max(s - 1.2, 0.0), 1.08)) * uPx;
      vec4 p = projectionMatrix * modelViewMatrix * vec4(d * 19000.0, 1.0);
      gl_Position = p.xyww;
    }`;
  const FS_EST = /* glsl */ `
    varying vec3 vCol; varying float vA, vHalo;
    void main() {
      vec2 p = gl_PointCoord - 0.5; float r2 = dot(p, p) * 4.0;
      float a = exp(-r2 * 7.0) + vHalo * 0.22 * exp(-r2 * 1.6);
      a *= vA; if (a < 0.002) discard;
      gl_FragColor = vec4(mix(vCol, vec3(1.0), exp(-r2 * 22.0) * 0.6) * a, 1.0);
      #include <colorspace_fragment>
    }`;
  const est = new THREE.Points(ge, new THREE.ShaderMaterial({
    uniforms: uEst, vertexShader: VS_EST, fragmentShader: FS_EST, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending,
  }));
  est.renderOrder = -8; est.frustumCulled = false; grupo.add(est);

  // ---- planetas (mismo shader, posiciones actualizadas con la hora)
  const gp = new THREE.BufferGeometry();
  const PL = 5;
  gp.setAttribute('position', new THREE.BufferAttribute(new Float32Array(PL * 3), 3)); gp.setAttribute('aMag', new THREE.BufferAttribute(new Float32Array(PL).fill(30), 1));
  gp.setAttribute('aCol', new THREE.BufferAttribute(new Float32Array([1, 0.97, 0.9, 1, 0.98, 0.92, 1, 0.62, 0.42, 1, 0.93, 0.82, 1, 0.9, 0.7]), 3));
  gp.setAttribute('aSem', new THREE.BufferAttribute(new Float32Array(PL).fill(0.05), 1));
  const pla = new THREE.Points(gp, new THREE.ShaderMaterial({ uniforms: uEst, vertexShader: VS_EST, fragmentShader: FS_EST, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending }));
  pla.renderOrder = -7; pla.frustumCulled = false; grupo.add(pla);

  // ---- líneas de constelaciones
  const lp = new Float32Array(op.lineas.length * 6);
  op.lineas.forEach(([a, b], i) => { lp.set(aEq.subarray(a * 3, a * 3 + 3), i * 6); lp.set(aEq.subarray(b * 3, b * 3 + 3), i * 6 + 3); });
  const gl = new THREE.BufferGeometry(); gl.setAttribute('position', new THREE.BufferAttribute(lp, 3));
  const uLin = { uEq2W: uEst.uEq2W, uOp: { value: 0 } };
  const lin = new THREE.LineSegments(gl, new THREE.ShaderMaterial({
    uniforms: uLin, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `uniform mat3 uEq2W; varying float vAlt; void main(){ vec3 d = uEq2W * position; vAlt = d.y; vec4 p = projectionMatrix * modelViewMatrix * vec4(d * 19000.0, 1.0); gl_Position = p.xyww; }`,
    fragmentShader: /* glsl */ `uniform float uOp; varying float vAlt; void main(){ float a = uOp * smoothstep(0.0, 0.08, vAlt); gl_FragColor = vec4(vec3(0.55, 0.48, 1.0) * 0.13 * a, 1.0);
      #include <colorspace_fragment>
    }`,
  }));
  lin.renderOrder = -9; lin.frustumCulled = false; grupo.add(lin);

  // ---- Luna (disco con fase iluminado desde la dirección real del Sol + halo)
  const uLun = { uDirLuna: { value: new THREE.Vector3(0, -1, 0) }, uSolV: { value: new THREE.Vector3(1, 0, 0) }, uTam: { value: 10 }, uBri: { value: 1 }, uNoche: uEst.uNoche };
  const gm = new THREE.BufferGeometry(); gm.setAttribute('position', new THREE.BufferAttribute(new Float32Array(3), 3));
  const luna = new THREE.Points(gm, new THREE.ShaderMaterial({
    uniforms: uLun, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `uniform vec3 uDirLuna; uniform float uTam; void main(){ gl_PointSize = uTam * 4.5; vec4 p = projectionMatrix * modelViewMatrix * vec4(uDirLuna * 19000.0, 1.0); gl_Position = p.xyww; }`,
    fragmentShader: /* glsl */ `uniform vec3 uSolV; uniform float uBri, uNoche;
      float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float ruido(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + 1.0), f.x), f.y); }
      void main(){
        vec2 q = (gl_PointCoord - 0.5) * 9.0; q.y = -q.y; float r = length(q);
        float halo = (0.10 * uBri * exp(-r * 0.9) + 0.035 * uBri * exp(-r * 0.25)) * smoothstep(4.5, 2.5, r);
        vec3 c = vec3(0.75, 0.82, 1.0) * halo;
        if (r < 1.0) {
          vec3 n = vec3(q, sqrt(1.0 - r * r));
          float lit = smoothstep(-0.04, 0.06, dot(n, normalize(uSolV)));
          float mar = 0.62 + 0.38 * smoothstep(0.35, 0.75, ruido(q * 2.2 + 3.0) * 0.7 + ruido(q * 5.0) * 0.3);
          c = vec3(1.0, 0.97, 0.9) * (lit * mar * 0.82 + 0.018);
        }
        c *= uNoche; if (max(c.r, max(c.g, c.b)) < 0.002) discard;
        gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
      }`,
  }));
  luna.renderOrder = -6; luna.frustumCulled = false; grupo.add(luna);

  const mats = [bov.material, est.material, pla.material];
  return {
    grupo, uBov, uEst, uLin, uLun,
    /** Aplica parámetros de brillo a todos los shaders. */
    fijar(p: ParamCielo) {
      for (const m of mats) {
        const u = m.uniforms; u.uNatZ.value = p.natZ; u.uArtZ.value = p.artZ; u.uCerca.value = p.cerca; u.uK.value = p.k;
        u.uLunaOn.value = p.luna.on ? 1 : 0; u.uLunaFase.value = p.luna.fase; u.uLunaDir.value.set(...p.luna.dir);
      }
      for (let i = 0; i < 36; i++) uDir.value[i] = p.dir[i];
    },
    orientar(lat: number, lst: number) { const M = matEq2W(THREE, lat, lst); uBov.uEq2W.value.copy(M); uEst.uEq2W.value.copy(M); },
    planetas(lista: { ra: number; dec: number; mag: number }[]) {
      const pos = gp.getAttribute('position'), mag = gp.getAttribute('aMag');
      lista.slice(0, PL).forEach((p, i) => { pos.setXYZ(i, ...eqVec(p.ra, p.dec)); mag.setX(i, p.mag); });
      pos.needsUpdate = true; mag.needsUpdate = true;
    },
    lunaEn(alt: number, az: number, solDir: [number, number, number], fraccion: number, camara: any) {
      const d = dirAltAz(alt, az); uLun.uDirLuna.value.set(...d);
      uLun.uBri.value = alt > -1 ? Math.max(0.05, fraccion) : 0;
      const v = new THREE.Vector3(...solDir).transformDirection(camara.matrixWorldInverse); uLun.uSolV.value.copy(v);
    },
    alCuadro(t: number, camara: any, renderer: any) {
      uEst.uTiempo.value = t;
      const H = renderer.domElement.clientHeight || window.innerHeight;
      uEst.uPx.value = renderer.getPixelRatio() * Math.min(1.6, Math.max(0.75, Math.sqrt(60 / camara.fov)));
      uLun.uTam.value = Math.max(3, ((0.52 / camara.fov) * H) * renderer.getPixelRatio());
    },
  };
}
