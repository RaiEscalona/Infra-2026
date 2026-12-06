// R2 · Árboles "fotográficos" (look realista) para reemplazar las copas facetadas de NETEO a nivel calle.
// Sin assets externos: un atlas pintado en canvas una vez por sesión (miles de pinceladas de hoja por silueta, luz desde arriba-izquierda,
// sombra interna, huecos de cielo, flores codificadas) + impostores instanciados:
//  - cerca: copa con una nube de 250–800 tarjetas de racimo de hojas por árbol (normales esféricas, AO por profundidad, viento) y el
//    tronco y ramas del atlas en un billboard cilíndrico;
//  - lejos: el billboard cilíndrico con la imagen completa del árbol.
// Tres llamadas de dibujo en total (tarjetas, billboards, sombras de contacto), sin importar cuántos árboles.
// Codificación del atlas (texturas de datos, no sRGB): hoja = gris (r = g = b, luminancia), tronco = r > b, flor = b > r. El shader tiñe la
// hoja con el color de follaje de la especie y la flor con su color de floración del mes (o la vuelve hoja fuera de temporada).
// Coordenadas: x este, y arriba, z −norte.
import { especie, silueta, rng, type Especie, type Silueta } from '../sim/neteo/vegetacion';
import { SOL, GLSL_DIV } from '../sim/neteo/shaders';

export interface ArbolEntrada { x: number; y: number; z: number; especie: string; altura: number; copa: number; semilla?: number }
export interface ArbolesRealistas {
  objetos: any[];
  ponerMostrar(f: number): void;
  ponerMes(m: number): void;
  /** 0 = tarjetas de hoja hasta 110 m (cerca) · 0..1 acorta esa distancia · 1 = solo billboards (lejos, el más barato). */
  ponerDetalle(n: number): void;
  /** segundos, para el viento (si no se llama, el viento usa performance.now()). */
  ponerTiempo(t: number): void;
  uniformes: Record<string, { value: any }>;
  liberar(): void;
  stats: { arboles: number; tarjetas: number; llamadas: number; msAtlas: number };
}

// ============================== atlas ==============================
type Celda = 'globosa_densa' | 'globosa_abierta' | 'pendula' | 'parasol' | 'columnar' | 'palma' | 'arbusto' | 'flores'
  | 'racimo_ancho' | 'racimo_fino' | 'fronda' | 'racimo_flor';
const CELDAS: Celda[] = ['globosa_densa', 'globosa_abierta', 'pendula', 'parasol', 'columnar', 'palma', 'arbusto', 'flores',
  'racimo_ancho', 'racimo_fino', 'fronda', 'racimo_flor'];
const COLS = 4, FILAS = 3, LADO = 512;
const celdaDe = (s: Silueta): Celda => s === 'globosa_densa' || s === 'globosa_abierta' || s === 'pendula' || s === 'parasol' || s === 'columnar' || s === 'palma' ? s
  : s === 'arbusto' || s === 'arbusto_col' || s === 'colgante' ? 'arbusto' : 'flores';
const racimoDe = (s: Silueta): Celda => s === 'pendula' || s === 'columnar' || s === 'arbusto_col' ? 'racimo_fino' : s === 'palma' ? 'fronda'
  : s === 'tapiz' || s === 'mata' || s === 'roseta' || s === 'junco' ? 'racimo_flor' : 'racimo_ancho';

const hoja = (L: number) => { const v = Math.round(Math.min(1, Math.max(0, L)) * 255); return `rgb(${v},${v},${v})`; };
const tronco = (L: number) => `rgb(${Math.round(L * 255)},${Math.round(L * 0.78 * 255)},${Math.round(L * 0.5 * 255)})`;
const flor = (L: number) => { const v = Math.min(1, L) * 0.62; return `rgb(${Math.round(v * 255)},${Math.round(v * 255)},${Math.round(Math.min(1, v + 0.32) * 255)})`; };

interface Bolsa { x: number; y: number; r: number }
/** Pinta hojas en bandejas de luminancia (un fill por bandeja: miles de elipses en ~16 llamadas de canvas). */
function pintarHojas(g: CanvasRenderingContext2D, pts: { x: number; y: number; rx: number; ry: number; a: number; L: number; f: boolean }[]) {
  const B = 18; const bandejas: typeof pts[] = Array.from({ length: B }, () => []); const fl: typeof pts[] = Array.from({ length: 6 }, () => []);
  for (const p of pts) { if (p.f) fl[Math.min(5, Math.floor(p.L * 6))].push(p); else bandejas[Math.min(B - 1, Math.floor(p.L * B))].push(p); }
  const trazar = (lista: typeof pts, estilo: string) => {
    if (!lista.length) return; g.beginPath();
    for (const p of lista) { g.moveTo(p.x + p.rx * Math.cos(p.a), p.y + p.rx * Math.sin(p.a)); g.ellipse(p.x, p.y, p.rx, p.ry, p.a, 0, Math.PI * 2); }
    g.fillStyle = estilo; g.fill();
  };
  bandejas.forEach((l, i) => trazar(l, hoja((i + 0.5) / B)));
  fl.forEach((l, i) => trazar(l, flor(0.55 + (i + 0.5) / 6 * 0.5)));
}

function ramas(g: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, w0: number, w1: number, L: number) {
  const dx = x1 - x0, dy = y1 - y0, n = Math.hypot(dx, dy) || 1, px = -dy / n, py = dx / n;
  const gr = g.createLinearGradient(x0 + px * w0, y0 + py * w0, x0 - px * w0, y0 - py * w0);
  gr.addColorStop(0, tronco(L * 1.35)); gr.addColorStop(0.45, tronco(L)); gr.addColorStop(1, tronco(L * 0.55));
  g.fillStyle = gr; g.beginPath();
  g.moveTo(x0 + px * w0, y0 + py * w0); g.quadraticCurveTo((x0 + x1) / 2 + px * w0 * 0.8 + (Math.random() - 0.5) * 0, (y0 + y1) / 2, x1 + px * w1, y1 + py * w1);
  g.lineTo(x1 - px * w1, y1 - py * w1); g.quadraticCurveTo((x0 + x1) / 2 - px * w0 * 0.8, (y0 + y1) / 2, x0 - px * w0, y0 - py * w0); g.closePath(); g.fill();
}

/** Árbol completo en una celda de 512 px (base del tronco abajo al centro; la copa llena el ancho). */
function pintarArbol(g: CanvasRenderingContext2D, c: Celda, R: () => number) {
  const S = LADO, cx = S / 2;
  // forma de la copa (centro y radios en px) y bolsas de follaje
  const F: Record<string, { cy: number; rx: number; ry: number; nb: number; n: number; base: number; hl: number; tw: number }> = {
    globosa_densa: { cy: 0.36, rx: 0.46, ry: 0.32, nb: 26, n: 5200, base: 0.62, hl: 6, tw: 0.035 },
    globosa_abierta: { cy: 0.37, rx: 0.46, ry: 0.31, nb: 20, n: 3400, base: 0.62, hl: 6, tw: 0.03 },
    pendula: { cy: 0.38, rx: 0.47, ry: 0.32, nb: 22, n: 4200, base: 0.62, hl: 5.5, tw: 0.03 },
    parasol: { cy: 0.24, rx: 0.48, ry: 0.17, nb: 22, n: 3600, base: 0.42, hl: 5.5, tw: 0.03 },
    columnar: { cy: 0.4, rx: 0.36, ry: 0.38, nb: 22, n: 4200, base: 0.72, hl: 5, tw: 0.03 },
    arbusto: { cy: 0.6, rx: 0.47, ry: 0.36, nb: 18, n: 3600, base: 0.97, hl: 6.5, tw: 0.02 },
    flores: { cy: 0.72, rx: 0.48, ry: 0.26, nb: 16, n: 3000, base: 0.99, hl: 5, tw: 0 },
  };
  if (c === 'palma') {
    // estípite con anillos + ~16 frondas arqueadas con folíolos
    const top = S * 0.2;
    ramas(g, cx, S, cx, top, S * 0.06, S * 0.045, 0.42);
    g.strokeStyle = tronco(0.25); g.lineWidth = 1.2;
    for (let y = S - 6; y > top; y -= 7) { g.beginPath(); g.moveTo(cx - S * 0.055, y); g.quadraticCurveTo(cx, y + 3, cx + S * 0.055, y); g.stroke(); }
    const pts: Parameters<typeof pintarHojas>[1] = [];
    for (let k = 0; k < 18; k++) {
      const a = -Math.PI / 2 + (k / 17 - 0.5) * Math.PI * 1.55 + (R() - 0.5) * 0.15, len = S * (0.3 + R() * 0.16);
      const caida = 0.55 + R() * 0.4;
      for (let t = 0.08; t < 1; t += 0.018) {
        const x = cx + Math.cos(a) * len * t, y = top + Math.sin(a) * len * t + caida * len * t * t * 0.9;
        const ang = Math.atan2(Math.sin(a) + caida * 1.8 * t, Math.cos(a));
        const L = 0.35 + 0.45 * (1 - t * 0.4) * (Math.cos(a) < 0 ? 1 : 0.8) * (Math.sin(a) < 0 ? 1 : 0.75) + R() * 0.12;
        for (const lado of [-1, 1]) {
          const la = ang + lado * (1.0 + R() * 0.3), ll = S * 0.05 * (1 - t * 0.5);
          pts.push({ x: x + Math.cos(la) * ll * 0.5, y: y + Math.sin(la) * ll * 0.5, rx: ll * 0.55, ry: 1.3, a: la, L: L * (lado > 0 ? 1 : 0.85), f: false });
        }
      }
    }
    pintarHojas(g, pts); return;
  }
  const f = F[c];
  const ccy = S * f.cy, rx = S * f.rx, ry = S * f.ry;
  const dentro = (x: number, y: number) => { const u = (x - cx) / rx, v = (y - ccy) / ry; return u * u + v * v < 1; };
  // bolsas (clumps) de follaje: sesgadas a la superficie de la copa
  const bolsas: Bolsa[] = [];
  for (let i = 0; i < f.nb; i++) {
    const a = R() * Math.PI * 2, r = Math.pow(R(), 0.45) * 0.82;
    bolsas.push({ x: cx + Math.cos(a) * r * rx, y: ccy + Math.sin(a) * r * ry, r: S * (0.07 + R() * 0.06) * (c === 'flores' ? 0.8 : 1) });
  }
  // tronco y ramas hacia las bolsas
  const yTop = S * f.base;
  if (f.tw > 0) {
    ramas(g, cx, S, cx + (R() - 0.5) * S * 0.04, yTop - S * 0.04, S * f.tw * 0.75, S * f.tw * 0.5, 0.4);
    for (const b of bolsas) {
      if (R() < 0.45) continue;
      const mx = cx + (b.x - cx) * 0.45, my = yTop - S * 0.02 + (b.y - yTop) * 0.5;
      ramas(g, cx, yTop, mx, my, S * f.tw * 0.55, S * f.tw * 0.3, 0.36);
      ramas(g, mx, my, b.x, b.y, S * f.tw * 0.3, 1.2, 0.33);
    }
  } else if (c === 'arbusto') {
    for (let i = 0; i < 7; i++) ramas(g, cx + (R() - 0.5) * 20, S, cx + (R() - 0.5) * rx * 1.2, ccy + R() * ry * 0.5, 4, 1, 0.35);
  }
  // hojas
  const pts: Parameters<typeof pintarHojas>[1] = [];
  const lx = -0.62, ly = -0.78; // luz desde arriba-izquierda (canvas: y hacia abajo)
  const cuelga = c === 'pendula';
  for (let i = 0; i < f.n; i++) {
    const b = bolsas[Math.floor(R() * bolsas.length)];
    const gx = (R() + R() + R() - 1.5) * 0.9, gy = (R() + R() + R() - 1.5) * 0.9;
    let x = b.x + gx * b.r * 1.4, y = b.y + gy * b.r;
    if (cuelga && R() < 0.35) { y += R() * S * 0.2 * (0.4 + Math.abs(x - cx) / rx); x += (R() - 0.5) * 6; }
    else if (!dentro(x, y) && R() < 0.85) continue;
    if (y > S - 2 || x < 3 || x > S - 3) continue;
    const nxC = (x - cx) / rx, nyC = (y - ccy) / ry, nxB = gx, nyB = gy;
    const nx = nxC * 0.55 + nxB * 0.45, ny = nyC * 0.55 + nyB * 0.45;
    const luz = Math.max(0, Math.min(1, 0.5 + 0.5 * (nx * lx + ny * ly) * 1.2));
    const prof = Math.min(1, Math.hypot(gx, gy) / 1.2) * 0.5 + Math.min(1, Math.hypot(nxC, nyC)) * 0.5; // dentro de la bolsa/copa = más oscuro
    const abajo = Math.max(0, nyC) * 0.35;
    const L = 0.12 + 0.78 * luz * (0.45 + 0.55 * prof) * (1 - abajo) + (R() - 0.5) * 0.12;
    const tam = f.hl * (0.7 + R() * 0.6);
    const esFlor = (c === 'flores' ? R() < 0.22 : R() < 0.05) && L > 0.35;
    const ang = cuelga ? Math.PI / 2 + (R() - 0.5) * 0.9 : R() * Math.PI;
    pts.push({ x, y, rx: esFlor ? tam * 0.5 : tam, ry: esFlor ? tam * 0.45 : tam * (cuelga || c === 'columnar' ? 0.32 : 0.45), a: ang, L, f: esFlor });
  }
  pts.sort((a, b) => a.L - b.L);
  pintarHojas(g, pts);
}

/** Tarjeta de racimo: 20–60 hojas alrededor de una ramita (se instancia cientos de veces por árbol). */
function pintarRacimo(g: CanvasRenderingContext2D, c: Celda, R: () => number) {
  const S = LADO, cx = S / 2, cy = S / 2; const pts: Parameters<typeof pintarHojas>[1] = [];
  if (c === 'fronda') {
    ramas(g, S * 0.05, S * 0.5, S * 0.95, S * 0.55, 5, 1.5, 0.45);
    for (let t = 0.05; t < 0.97; t += 0.022) for (const l of [-1, 1]) {
      const x = S * (0.05 + 0.9 * t), y = S * (0.5 + 0.05 * t), la = l * (1.1 + R() * 0.2) + 0.25, ll = S * 0.2 * (1 - t * 0.55);
      pts.push({ x: x + Math.cos(la) * ll * 0.5, y: y + Math.sin(la) * ll * 0.5, rx: ll * 0.5, ry: 3.2, a: la, L: 0.5 + R() * 0.35 - (l > 0 ? 0.15 : 0), f: false });
    }
  } else {
    const fino = c === 'racimo_fino', flores = c === 'racimo_flor';
    // ramita
    const brazos = 7 + Math.floor(R() * 3);
    for (let k = 0; k < brazos; k++) {
      const a = (k / brazos) * Math.PI * 2 + R() * 0.5, len = S * (0.25 + R() * 0.17);
      if (!flores) ramas(g, cx, cy + S * 0.15, cx + Math.cos(a) * len * 0.8, cy + Math.sin(a) * len * 0.8, 3, 1, 0.32);
      const n = fino ? 30 : 24;
      for (let i = 0; i < n; i++) {
        const t = 0.25 + (i / n) * 0.8, x = cx + Math.cos(a) * len * t + (R() - 0.5) * 30, y = cy + Math.sin(a) * len * t + (R() - 0.5) * 30;
        const r = Math.hypot(x - cx, y - cy) / (S * 0.42); if (r > 1) continue;
        const L = 0.3 + 0.55 * (1 - r * 0.5) * (0.6 + 0.4 * (-(x - cx) * 0.6 - (y - cy) * 0.8) / (S * 0.4) + 0.4) + (R() - 0.5) * 0.18;
        const tam = (fino ? 34 : 40) * (0.7 + R() * 0.5);
        const esFlor = flores ? R() < 0.45 : R() < 0.06;
        pts.push({ x, y, rx: esFlor ? 8 : tam, ry: esFlor ? 7 : tam * (fino ? 0.28 : 0.48), a: fino ? a + (R() - 0.5) * 0.5 : R() * Math.PI, L: Math.max(0.15, L), f: esFlor });
      }
    }
  }
  pts.sort((a, b) => a.L - b.L);
  pintarHojas(g, pts);
}

let ATLAS: { tex: any; ms: number } | null = null;
/** Atlas 2048×1536 de 12 celdas, pintado una vez por sesión (se reusa entre llamadas). */
export function atlasArboles(THREE: any) {
  if (ATLAS) return ATLAS;
  const t0 = performance.now();
  const cv = document.createElement('canvas'); cv.width = COLS * LADO; cv.height = FILAS * LADO;
  const g = cv.getContext('2d')!; g.lineCap = 'round';
  CELDAS.forEach((c, i) => {
    g.save(); g.translate((i % COLS) * LADO, Math.floor(i / COLS) * LADO);
    g.beginPath(); g.rect(1, 1, LADO - 2, LADO - 2); g.clip();
    const R = rng(1013 + i * 77);
    if (i < 8) pintarArbol(g, c, R); else pintarRacimo(g, c, R);
    g.restore();
  });
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.NoColorSpace; tex.generateMipmaps = true; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = 4; tex.premultiplyAlpha = false; tex.needsUpdate = true;
  ATLAS = { tex, ms: performance.now() - t0 };
  return ATLAS;
}

// ============================== shaders ==============================
const GLSL_COMUN = /* glsl */ `
uniform sampler2D uAtlas; uniform float uTiempo; uniform float uLod; uniform float uMostrar; uniform vec3 uSol; uniform vec3 uLuzSol;
uniform vec3 uLuzCielo; uniform vec3 uLuzSuelo;
vec2 celdaUV(float celda, vec2 uv) { float cx = mod(celda, ${COLS}.0), cy = floor(celda / ${COLS}.0);
  return vec2((cx + uv.x) / ${COLS}.0, 1.0 - (cy + 1.0 - uv.y) / ${FILAS}.0); }
// hoja gris → follaje; tronco (r>b) → corteza; flor (b>r) → flor del mes o follaje
vec4 decodificar(vec4 t, vec3 tinte, vec4 flor, out float esHoja) {
  float d = t.r - t.b; float tr = smoothstep(0.025, 0.07, d), fl = smoothstep(0.03, 0.09, -d);
  float lum = t.g / max(t.a, 0.001);
  vec3 cHoja = tinte * (lum * 1.75 + 0.06);
  vec3 cTronco = pow(t.r / max(t.a, 0.001), 2.2) * vec3(0.62, 0.52, 0.42);
  vec3 cFlor = mix(cHoja, flor.rgb * (0.55 + 0.75 * lum), flor.a);
  esHoja = 1.0 - tr;
  return vec4(mix(mix(cHoja, cFlor, fl), cTronco, tr), t.a);
}
`;
const FRAG_FIN = /* glsl */ `
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
`;

function materialTarjetas(THREE: any, U: any) {
  return new THREE.ShaderMaterial({
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {}]), fog: true, alphaToCoverage: true, side: THREE.DoubleSide,
    vertexShader: /* glsl */ `
      ${GLSL_COMUN}
      attribute vec4 aP; attribute vec4 aC; attribute vec4 aR; attribute vec3 aTinte; attribute vec4 aFlor; attribute float aCelda;
      varying vec2 vUv; varying vec3 vTinte; varying vec4 vFlor; varying vec3 vN; varying float vAO; varying float vCelda; varying vec3 vVista;
      #include <fog_pars_vertex>
      void main() {
        vec3 centro = aC.xyz; float d = distance(cameraPosition, centro);
        float k = (1.0 - smoothstep(uLod * 0.8, uLod, d)) * uMostrar;
        // viento: balanceo de la copa + aleteo por tarjeta
        float alto = max(0.0, aP.y - (centro.y - aR.y));
        vec3 p = aP.xyz; float fase = aC.w;
        p.x += (sin(uTiempo * 1.3 + fase) * 0.06 + sin(uTiempo * 3.7 + fase * 7.0 + aP.x) * 0.025) * alto;
        p.z += cos(uTiempo * 1.1 + fase * 1.7) * 0.04 * alto;
        vec3 rel = (aP.xyz - centro) / aR.xyz; float r = length(rel);
        vN = normalize(rel + vec3(0.0, 0.25, 0.0));
        vAO = mix(0.35, 1.0, smoothstep(0.15, 1.0, r)) * mix(0.72, 1.0, clamp(rel.y * 0.5 + 0.5, 0.0, 1.0));
        vec4 mvPosition = modelViewMatrix * vec4(p, 1.0);
        float cr = cos(aR.w), sr = sin(aR.w);
        vec2 q = (uv - 0.5) * aP.w * k; q = vec2(cr * q.x - sr * q.y, sr * q.x + cr * q.y);
        mvPosition.xy += q;
        vVista = normalize(-mvPosition.xyz);
        vUv = uv; vTinte = aTinte; vFlor = aFlor; vCelda = aCelda;
        gl_Position = projectionMatrix * mvPosition;
        if (k <= 0.001) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
        #include <fog_vertex>
      }`,
    fragmentShader: /* glsl */ `
      ${GLSL_COMUN}
      varying vec2 vUv; varying vec3 vTinte; varying vec4 vFlor; varying vec3 vN; varying float vAO; varying float vCelda; varying vec3 vVista;
      #include <fog_pars_fragment>
      ${GLSL_DIV}
      void main() {
        if (ladoAntes()) discard;   // ISS2 (#5): en Comparar los árboles nuevos no se ven del lado «Antes»
        vec4 t = texture2D(uAtlas, celdaUV(vCelda, vUv));
        float a = clamp((t.a - 0.4) / max(fwidth(t.a), 1e-4) + 0.5, 0.0, 1.0);
        if (a < 0.02) discard;
        float h; vec4 c = decodificar(t, vTinte, vFlor, h);
        vec3 n = normalize(vN); float nl = dot(n, uSol);
        vec3 luz = mix(uLuzSuelo, uLuzCielo, n.y * 0.5 + 0.5) * vAO + uLuzSol * max(0.0, nl * 0.75 + 0.25) * vAO;
        luz += uLuzSol * 0.25 * pow(max(0.0, -nl), 2.0) * h; // translucidez de las hojas a contraluz
        gl_FragColor = vec4(c.rgb * luz, a);
        ${FRAG_FIN}
      }`,
  });
}

function materialSiluetas(THREE: any) {
  return new THREE.ShaderMaterial({
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {}]), fog: true, alphaToCoverage: true, side: THREE.DoubleSide,
    vertexShader: /* glsl */ `
      ${GLSL_COMUN}
      attribute vec4 aC; attribute vec4 aDim; attribute vec3 aTinte; attribute vec4 aFlor;
      varying vec2 vUv; varying vec3 vTinte; varying vec4 vFlor; varying float vCerca; varying float vCelda; varying float vY;
      #include <fog_pars_vertex>
      void main() {
        vec3 base = aC.xyz; vec3 aCam = cameraPosition - base; float d = length(aCam);
        vCerca = 1.0 - smoothstep(uLod * 0.8, uLod, d + aDim.y * 0.6);
        vec3 h = normalize(vec3(aCam.x, 0.0, aCam.z) + 1e-4); vec3 der = normalize(cross(vec3(0.0, 1.0, 0.0), h));
        // cilíndrico; desde arriba se inclina hacia la cámara para no verse de canto
        vec3 dir = normalize(aCam); vec3 arriba = normalize(mix(vec3(0.0, 1.0, 0.0), cross(dir, der), clamp(dir.y - 0.35, 0.0, 0.6)));
        float W = aDim.x * uMostrar, H = aDim.y * uMostrar;
        vec3 p = base + der * (uv.x - 0.5) * W + arriba * uv.y * H;
        p.x += sin(uTiempo * 1.3 + aDim.z) * 0.012 * H * uv.y * uv.y;
        vUv = uv; vTinte = aTinte; vFlor = aFlor; vCelda = aC.w; vY = uv.y;
        vec4 mvPosition = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: /* glsl */ `
      ${GLSL_COMUN}
      varying vec2 vUv; varying vec3 vTinte; varying vec4 vFlor; varying float vCerca; varying float vCelda; varying float vY;
      #include <fog_pars_fragment>
      ${GLSL_DIV}
      void main() {
        if (ladoAntes()) discard;   // ISS2 (#5): en Comparar los árboles nuevos no se ven del lado «Antes»
        vec4 t = texture2D(uAtlas, celdaUV(vCelda, vUv));
        float a = clamp((t.a - 0.45) / max(fwidth(t.a), 1e-4) + 0.5, 0.0, 1.0);
        if (a < 0.02) discard;
        float h; vec4 c = decodificar(t, vTinte, vFlor, h);
        // cerca: la copa la hacen las tarjetas 3D; el billboard deja solo tronco y ramas
        if (vCerca > 0.5 && h > 0.5) discard;
        vec3 luz = mix(uLuzSuelo, uLuzCielo, 0.6 + 0.4 * vY) * 0.95 + uLuzSol * (0.55 + 0.15 * vY);
        gl_FragColor = vec4(c.rgb * luz, a);
        ${FRAG_FIN}
      }`,
  });
}

function materialSombra(THREE: any) {
  return new THREE.ShaderMaterial({
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {}]), fog: true, transparent: true, depthWrite: false,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    vertexShader: /* glsl */ `
      uniform float uMostrar; attribute vec4 aS; varying vec2 vUv;
      #include <fog_pars_vertex>
      void main() { vUv = uv; vec3 p = aS.xyz + vec3((uv.x - 0.5) * aS.w * 1.25, 0.03, (uv.y - 0.5) * aS.w) * uMostrar;
        vec4 mvPosition = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: /* glsl */ `
      varying vec2 vUv;
      #include <fog_pars_fragment>
      ${GLSL_DIV}
      void main() { if (ladoAntes()) discard; float r = length(vUv - 0.5) * 2.0; float a = (1.0 - smoothstep(0.15, 1.0, r)) * 0.5;
        gl_FragColor = vec4(0.02, 0.03, 0.015, a);
        #include <fog_fragment>
      }`,
  });
}

// ============================== impostores ==============================
interface Forma { cy: number; rx: number; ry: number; n: number; tam: number; pend: boolean; palma: boolean }
function forma(s: Silueta, h: number, c: number): Forma {
  const R = c / 2;
  const n = (k: number, lo: number, hi: number) => Math.round(Math.min(hi, Math.max(lo, k)));
  switch (s) {
    case 'parasol': return { cy: h * 0.8, rx: R, ry: Math.max(0.8, h * 0.17), n: n(R * R * 11, 260, 800), tam: 0.42 * R + 0.6, pend: false, palma: false };
    case 'pendula': return { cy: h * 0.64, rx: R, ry: h * 0.32, n: n(R * R * 16, 300, 800), tam: 0.4 * R + 0.6, pend: true, palma: false };
    case 'columnar': return { cy: h * 0.6, rx: R * 0.8, ry: h * 0.38, n: n(R * h * 9, 280, 800), tam: 0.38 * R + 0.6, pend: false, palma: false };
    case 'palma': return { cy: h * 0.84, rx: R, ry: h * 0.12, n: n(R * 26, 120, 260), tam: R * 0.75, pend: false, palma: true };
    case 'globosa_densa': case 'globosa_abierta': return { cy: h * 0.64, rx: R, ry: Math.min(h * 0.34, R * 0.95), n: n(R * R * (s === 'globosa_densa' ? 20 : 15), 300, 800), tam: 0.4 * R + 0.6, pend: false, palma: false };
    case 'arbusto': case 'arbusto_col': case 'colgante': return { cy: h * 0.55, rx: R, ry: h * 0.42, n: n(R * R * 40, 40, 220), tam: Math.max(0.3, 0.45 * R), pend: false, palma: false };
    default: return { cy: h * 0.5, rx: R, ry: Math.max(0.12, h * 0.5), n: n(R * R * 50, 12, 120), tam: Math.max(0.2, 0.5 * R), pend: false, palma: false };
  }
}

function colorMes(THREE: any, e: Especie, mes: number) {
  const c = new THREE.Color(e.follaje);
  if (e.caduca.includes(mes)) c.lerp(new THREE.Color(e.otono ?? '#9a8a5a'), 0.75);
  return c;
}

/** `div`: uniformes del divisor Antes|Después (uDiv, uAncho) de la capa NETEO; sin ellos el corte queda apagado (uDiv = -1). */
export function arbolesRealistas(THREE: any, arboles: ArbolEntrada[], opc: { mes?: number; div?: { uDiv: { value: number }; uAncho: { value: number } } } = {}): ArbolesRealistas {
  const atlas = atlasArboles(THREE);
  const U: Record<string, { value: any }> = {
    uAtlas: { value: atlas.tex }, uTiempo: { value: 0 }, uLod: { value: 110 }, uMostrar: { value: 1 },
    uSol: { value: new THREE.Vector3(SOL[0], SOL[1], SOL[2]) }, uLuzSol: { value: new THREE.Color(1.0, 0.93, 0.8).multiplyScalar(1.25) },
    uLuzCielo: { value: new THREE.Color(0.55, 0.65, 0.8) }, uLuzSuelo: { value: new THREE.Color(0.28, 0.27, 0.2) },
    uDiv: opc.div?.uDiv ?? { value: -1 }, uAncho: opc.div?.uAncho ?? { value: 1 },
  };
  const info = arboles.map((a, i) => { const e = especie(a.especie, 'arbol'); const s = silueta(e); return { a, e, s, f: forma(s, a.altura, a.copa), R: rng((a.semilla ?? i * 7919 + 13) >>> 0) }; });
  const N = info.length; const nCards = info.reduce((s, x) => s + x.f.n, 0);

  // ---- tarjetas de hoja ----
  const quad = new THREE.PlaneGeometry(1, 1);
  const gT = new THREE.InstancedBufferGeometry(); gT.index = quad.index; gT.setAttribute('position', quad.attributes.position); gT.setAttribute('uv', quad.attributes.uv);
  const aP = new Float32Array(nCards * 4), aC = new Float32Array(nCards * 4), aR = new Float32Array(nCards * 4), aTinteT = new Float32Array(nCards * 3), aFlorT = new Float32Array(nCards * 4), aCel = new Float32Array(nCards);
  const rangoT: [number, number][] = [];
  let k = 0;
  for (const { a, s, f, R } of info) {
    const ini = k; const cel = CELDAS.indexOf(racimoDe(s)); const fase = R() * 6.28; const cy = a.y + f.cy;
    const bolsas = Array.from({ length: Math.max(6, Math.round(f.n / 28)) }, () => {
      const th = R() * 6.28, ph = Math.acos(1 - 2 * Math.pow(R(), f.palma ? 1 : 0.8)), r = Math.pow(R(), 0.3) * 0.8;
      return [Math.sin(ph) * Math.cos(th) * r, Math.cos(ph) * r * (f.palma ? 0.4 : 1), Math.sin(ph) * Math.sin(th) * r];
    });
    for (let j = 0; j < f.n; j++, k++) {
      let x: number, y: number, z: number;
      if (f.palma) { const th = R() * 6.28, t = 0.2 + R() * 0.8; x = Math.cos(th) * t; z = Math.sin(th) * t; y = 0.4 - t * t * 1.3; }
      else {
        const b = bolsas[Math.floor(R() * bolsas.length)]; const sp = 0.28;
        x = b[0] + (R() + R() - 1) * sp; y = b[1] + (R() + R() - 1) * sp; z = b[2] + (R() + R() - 1) * sp;
        const l = Math.hypot(x, y, z); if (l > 1) { x /= l; y /= l; z /= l; }
        if (f.pend && R() < 0.3) { const r = Math.hypot(x, z) || 1; x = x / r * (0.75 + R() * 0.25); z = z / r * (0.75 + R() * 0.25); y = -0.2 - R() * 1.1; }
      }
      aP[k * 4] = a.x + x * f.rx; aP[k * 4 + 1] = cy + y * f.ry; aP[k * 4 + 2] = a.z + z * f.rx; aP[k * 4 + 3] = f.tam * (0.75 + R() * 0.5);
      aC[k * 4] = a.x; aC[k * 4 + 1] = cy; aC[k * 4 + 2] = a.z; aC[k * 4 + 3] = fase;
      aR[k * 4] = f.rx; aR[k * 4 + 1] = f.ry * (f.pend ? 1.6 : 1); aR[k * 4 + 2] = f.rx; aR[k * 4 + 3] = f.palma ? Math.atan2(-y, Math.hypot(x, z)) + (R() - 0.5) : R() * 6.28;
      aCel[k] = cel;
    }
    rangoT.push([ini, k]);
  }
  gT.setAttribute('aP', new THREE.InstancedBufferAttribute(aP, 4)); gT.setAttribute('aC', new THREE.InstancedBufferAttribute(aC, 4));
  gT.setAttribute('aR', new THREE.InstancedBufferAttribute(aR, 4)); gT.setAttribute('aTinte', new THREE.InstancedBufferAttribute(aTinteT, 3));
  gT.setAttribute('aFlor', new THREE.InstancedBufferAttribute(aFlorT, 4)); gT.setAttribute('aCelda', new THREE.InstancedBufferAttribute(aCel, 1));
  gT.instanceCount = nCards;
  const mT = materialTarjetas(THREE, U); Object.assign(mT.uniforms, U);
  const tarjetas = new THREE.Mesh(gT, mT); tarjetas.frustumCulled = false; tarjetas.name = 'r2-arboles-tarjetas';

  // ---- billboards (tronco cerca, árbol completo lejos) ----
  const gB = new THREE.InstancedBufferGeometry(); const q2 = new THREE.PlaneGeometry(1, 1); q2.translate(0.5, 0.5, 0);
  gB.index = q2.index; gB.setAttribute('position', q2.attributes.position); gB.setAttribute('uv', q2.attributes.uv);
  const bC = new Float32Array(N * 4), bD = new Float32Array(N * 4), bT = new Float32Array(N * 3), bF = new Float32Array(N * 4);
  info.forEach(({ a, s, f }, i) => {
    bC[i * 4] = a.x; bC[i * 4 + 1] = a.y - 0.05; bC[i * 4 + 2] = a.z; bC[i * 4 + 3] = CELDAS.indexOf(celdaDe(s));
    const ancho = s === 'columnar' ? f.rx * 2 / 0.72 : s === 'palma' ? f.rx * 2.1 : f.rx * 2 / 0.94;
    bD[i * 4] = ancho; bD[i * 4 + 1] = a.altura * (s === 'arbusto' || s === 'arbusto_col' ? 1.15 : 1.02); bD[i * 4 + 2] = i * 1.7;
  });
  gB.setAttribute('aC', new THREE.InstancedBufferAttribute(bC, 4)); gB.setAttribute('aDim', new THREE.InstancedBufferAttribute(bD, 4));
  gB.setAttribute('aTinte', new THREE.InstancedBufferAttribute(bT, 3)); gB.setAttribute('aFlor', new THREE.InstancedBufferAttribute(bF, 4));
  gB.instanceCount = N;
  const mB = materialSiluetas(THREE); Object.assign(mB.uniforms, U);
  const siluetas = new THREE.Mesh(gB, mB); siluetas.frustumCulled = false; siluetas.name = 'r2-arboles-siluetas';

  // ---- sombras de contacto ----
  const gS = new THREE.InstancedBufferGeometry(); const q3 = new THREE.PlaneGeometry(1, 1); q3.rotateX(-Math.PI / 2);
  gS.index = q3.index; gS.setAttribute('position', q3.attributes.position); gS.setAttribute('uv', q3.attributes.uv);
  const sS = new Float32Array(N * 4);
  info.forEach(({ a, f }, i) => { const d = f.cy * 0.35; sS[i * 4] = a.x - SOL[0] * d; sS[i * 4 + 1] = a.y; sS[i * 4 + 2] = a.z - SOL[2] * d; sS[i * 4 + 3] = f.rx * 2.3; });
  gS.setAttribute('aS', new THREE.InstancedBufferAttribute(sS, 4)); gS.instanceCount = N;
  const mS = materialSombra(THREE); mS.uniforms.uMostrar = U.uMostrar; mS.uniforms.uDiv = U.uDiv; mS.uniforms.uAncho = U.uAncho;
  const sombras = new THREE.Mesh(gS, mS); sombras.frustumCulled = false; sombras.renderOrder = 1; sombras.name = 'r2-arboles-sombras';

  // tiempo para el viento si nadie lo maneja
  let manual = false; tarjetas.onBeforeRender = () => { if (!manual) U.uTiempo.value = performance.now() / 1000; };

  const ponerMes = (mes: number) => {
    const mm = ((Math.round(mes) - 1 + 12) % 12) + 1;
    info.forEach(({ e }, i) => {
      const c = colorMes(THREE, e, mm), fc = new THREE.Color(e.flor ?? e.follaje), en = e.flor && e.floracion.includes(mm) ? 1 : 0;
      bT.set([c.r, c.g, c.b], i * 3); bF.set([fc.r, fc.g, fc.b, en], i * 4);
      const [i0, i1] = rangoT[i];
      for (let j = i0; j < i1; j++) { const v = 0.88 + ((j * 2654435761) >>> 0) / 4294967296 * 0.24; aTinteT[j * 3] = c.r * v; aTinteT[j * 3 + 1] = c.g * v; aTinteT[j * 3 + 2] = c.b * (v * 0.95); aFlorT.set([fc.r, fc.g, fc.b, en], j * 4); }
    });
    gB.attributes.aTinte.needsUpdate = true; gB.attributes.aFlor.needsUpdate = true; gT.attributes.aTinte.needsUpdate = true; gT.attributes.aFlor.needsUpdate = true;
  };
  ponerMes(opc.mes ?? 11);

  return {
    objetos: [sombras, siluetas, tarjetas], uniformes: U,
    ponerMostrar: (f) => { U.uMostrar.value = Math.max(0, Math.min(1, f)); },
    ponerMes,
    ponerDetalle: (n) => { const v = Math.max(0, Math.min(1, n)); U.uLod.value = 110 * (1 - v); tarjetas.visible = v < 1; },
    ponerTiempo: (t) => { manual = true; U.uTiempo.value = t; },
    liberar: () => { for (const m of [tarjetas, siluetas, sombras]) { m.geometry.dispose(); m.material.dispose(); } quad.dispose(); q2.dispose(); q3.dispose(); },
    stats: { arboles: N, tarjetas: nCards, llamadas: 3, msAtlas: +atlas.ms.toFixed(1) },
  };
}
