// BIM 06-12 · presentación realista del visor BIM 3D (zeb/visor3d.ts): cielo físico simple con sol real de Santiago según la hora,
// luz ambiental por imagen (PMREM del mismo cielo: reflejos en vidrio y metal), sombras suaves, suelo con contexto (vereda, calzada,
// pasto), oclusión de contacto bajo el edificio, árboles de calle y materiales PBR con texturas procedurales (hormigón, revoque,
// vidrio, madera, metal, cubierta). Todo en three 0.160 core: sin addons ni archivos extra, así carga rápido y sin 404.
// Rendimiento: render bajo demanda; una sola luz con sombra (mapa 2048), ~6 llamadas de dibujo por escena más los árboles instanciados.

/** Diagnóstico: ?bimsin=sombra,env,fisico,arboles,suelo apaga partes del realismo (para aislar problemas de GPU). */
const SIN = new Set((typeof location !== 'undefined' ? new URLSearchParams(location.search).get('bimsin') ?? '' : '').split(','));
export type ClaseMat = 'hormigon' | 'revoque' | 'vidrio' | 'madera' | 'metal' | 'cubierta';
export const CLASES: ClaseMat[] = ['hormigon', 'revoque', 'vidrio', 'madera', 'metal', 'cubierta'];

const DEG = Math.PI / 180;
/** Posición del sol (altura, azimut desde el norte, en grados) para una fecha y un lugar (NOAA simplificado, error < 1°). */
export function sol(fecha: Date, lat = -33.44, lon = -70.65): { alt: number; az: number } {
  const d = (fecha.getTime() / 86400000) - 10957.5;                    // días desde J2000
  const g = (357.529 + 0.98560028 * d) * DEG, q = 280.459 + 0.98564736 * d;
  const L = (q + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * DEG, e = (23.439 - 0.00000036 * d) * DEG;
  const ra = Math.atan2(Math.cos(e) * Math.sin(L), Math.cos(L)), dec = Math.asin(Math.sin(e) * Math.sin(L));
  const gmst = (18.697374558 + 24.06570982441908 * d) % 24, lst = (gmst * 15 + lon) * DEG, H = lst - ra;
  const la = lat * DEG, alt = Math.asin(Math.sin(la) * Math.sin(dec) + Math.cos(la) * Math.cos(dec) * Math.cos(H));
  const az = Math.atan2(-Math.sin(H), Math.tan(dec) * Math.cos(la) - Math.sin(la) * Math.cos(H));
  return { alt: alt / DEG, az: ((az / DEG) + 360) % 360 };
}
/** Orientación del proyecto ubicado en el mapa (giro en grados desde el norte, sentido horario) y fecha del sol (null = hoy). */
const ORIENT = { rot: 0, fecha: null as Date | null };
export function orientarSol(rot: number, fecha: Date | null = ORIENT.fecha) { ORIENT.rot = rot; ORIENT.fecha = fecha; }
/** Hora de Santiago (UTC−3 en verano, −4 en invierno; aproximado por mes) → Date UTC del mismo día. */
export function fechaSantiago(hora: number, base = new Date()): Date {
  const m = base.getUTCMonth(), off = m >= 3 && m <= 8 ? 4 : 3;
  return new Date(Date.UTC(base.getUTCFullYear(), base.getUTCMonth(), base.getUTCDate(), 0, 0) + (hora + off) * 3600000);
}

// ---------------- texturas procedurales (canvas, 256-512 px, una vez por sesión) ----------------
const cache: Record<string, any> = {};
function lienzo(n: number, f: (c: CanvasRenderingContext2D, n: number) => void) { const c = document.createElement('canvas'); c.width = c.height = n; f(c.getContext('2d')!, n); return c; }
function ruido(c: CanvasRenderingContext2D, n: number, base: [number, number, number], amp: number, puntos = 9000, semilla = 1) {
  c.fillStyle = `rgb(${base.join(',')})`; c.fillRect(0, 0, n, n); let s = semilla;
  const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < puntos; i++) { const v = (r() - 0.5) * amp; c.fillStyle = `rgba(${v > 0 ? '255,255,255' : '0,0,0'},${Math.abs(v) / 255})`; const w = 1 + r() * 3; c.fillRect(r() * n, r() * n, w, w); }
}
function tex(THREE: any, clave: string, n: number, f: (c: CanvasRenderingContext2D, n: number) => void, rep = 1) {
  if (cache[clave]) return cache[clave];
  const t = new THREE.CanvasTexture(lienzo(n, f)); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep, rep); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return (cache[clave] = t);
}
export function materiales(THREE: any, env: any): Record<ClaseMat, any> {
  const hormigon = tex(THREE, 'hormigon', 512, (c, n) => { ruido(c, n, [196, 192, 184], 38, 26000, 3);
    c.strokeStyle = 'rgba(0,0,0,.10)'; c.lineWidth = 2; for (let y = 0; y <= n; y += n / 4) { c.beginPath(); c.moveTo(0, y); c.lineTo(n, y); c.stroke(); }   // juntas de moldaje
    c.fillStyle = 'rgba(0,0,0,.10)'; for (let x = n / 8; x < n; x += n / 4) for (let y = n / 8; y < n; y += n / 4) { c.beginPath(); c.arc(x, y, 2.2, 0, 7); c.fill(); } });
  const revoque = tex(THREE, 'revoque', 256, (c, n) => ruido(c, n, [206, 198, 184], 26, 9000, 7));
  const madera = tex(THREE, 'madera', 512, (c, n) => { c.fillStyle = '#9c7350'; c.fillRect(0, 0, n, n);
    for (let x = 0; x < n; x += 2) { const v = Math.sin(x * 0.11) * 18 + Math.sin(x * 0.53) * 8; c.fillStyle = `rgba(${v > 0 ? '255,230,200' : '40,20,5'},${Math.abs(v) / 120})`; c.fillRect(x, 0, 2, n); }
    c.fillStyle = 'rgba(30,15,5,.35)'; for (let x = 0; x < n; x += n / 6) c.fillRect(x, 0, 2, n); });
  const cubierta = tex(THREE, 'cubierta', 256, (c, n) => ruido(c, n, [150, 146, 140], 60, 14000, 11));
  const rough = tex(THREE, 'rough', 256, (c, n) => ruido(c, n, [200, 200, 200], 70, 12000, 5));
  const std = (o: any) => new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, envMap: env, envMapIntensity: 0.9, vertexColors: true, ...o });
  return {
    hormigon: std({ map: hormigon, roughness: 0.88, roughnessMap: rough, metalness: 0 }),
    revoque: std({ map: revoque, roughness: 0.92, metalness: 0 }),
    madera: std({ map: madera, roughness: 0.7, metalness: 0 }),
    metal: std({ color: 0xc9ccd1, roughness: 0.32, metalness: 0.85, envMapIntensity: 1.2 }),
    cubierta: std({ map: cubierta, roughness: 0.95, metalness: 0 }),
    vidrio: SIN.has('fisico') ? std({ color: 0x2b3d4c, roughness: 0.05, metalness: 0.3, transparent: true, opacity: 0.62, depthWrite: false }) : new THREE.MeshPhysicalMaterial({ color: 0x26384a, roughness: 0.03, metalness: 0.2, envMap: env, envMapIntensity: 2.4, clearcoat: 1, clearcoatRoughness: 0.03,
      transparent: true, opacity: 0.9, depthWrite: false, side: THREE.DoubleSide, vertexColors: true }),
  };
}

/** UV de caja por triángulo (escala 1 unidad = `m` metros): proyecta en el plano del eje dominante de la normal. */
export function uvCaja(pos: ArrayLike<number>, m = 3): Float32Array {
  const uv = new Float32Array((pos.length / 3) * 2);
  for (let i = 0; i < pos.length; i += 9) {
    const ux = pos[i + 3] - pos[i], uy = pos[i + 4] - pos[i + 1], uz = pos[i + 5] - pos[i + 2], vx = pos[i + 6] - pos[i], vy = pos[i + 7] - pos[i + 1], vz = pos[i + 8] - pos[i + 2];
    const nx = Math.abs(uy * vz - uz * vy), ny = Math.abs(uz * vx - ux * vz), nz = Math.abs(ux * vy - uy * vx);
    for (let k = 0; k < 3; k++) { const x = pos[i + k * 3], y = pos[i + k * 3 + 1], z = pos[i + k * 3 + 2], j = (i / 3 + k) * 2;
      if (ny >= nx && ny >= nz) { uv[j] = x / m; uv[j + 1] = z / m; } else if (nx >= nz) { uv[j] = z / m; uv[j + 1] = y / m; } else { uv[j] = x / m; uv[j + 1] = y / m; } }
  }
  return uv;
}

// ---------------- cielo ----------------
function cielo(THREE: any, radio: number) {
  const u = { uSol: { value: new THREE.Vector3(0, 1, 0) }, uAlt: { value: 0.5 } };
  const m = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: u,
    vertexShader: 'varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: `varying vec3 vD; uniform vec3 uSol; uniform float uAlt;
      void main(){ float h = clamp(vD.y, -0.2, 1.0);
        vec3 zen = mix(vec3(0.10,0.16,0.32), vec3(0.20,0.42,0.78), uAlt), hor = mix(vec3(0.92,0.62,0.42), vec3(0.78,0.86,0.94), uAlt);
        vec3 c = mix(hor, zen, pow(max(h,0.0), 0.55));
        c = mix(c, vec3(0.32,0.31,0.30), smoothstep(0.0,-0.12,vD.y));
        float s = max(dot(normalize(vD), normalize(uSol)), 0.0);
        c += vec3(1.0,0.86,0.62) * (pow(s, 600.0) * 6.0 + pow(s, 12.0) * 0.35 * (1.2 - uAlt));
        gl_FragColor = vec4(c, 1.0); }` });
  const me = new THREE.Mesh(new THREE.SphereGeometry(radio, 32, 16), m); me.frustumCulled = false; me.renderOrder = -10; me.userData.sombra = 1;
  return { me, u };
}

// ---------------- suelo y contexto ----------------
function suelo(THREE: any, R: number, huella: [number, number][] | null, y0: number) {
  const g = new THREE.Group();
  const pav = tex(THREE, 'pav', 512, (c, n) => { ruido(c, n, [70, 70, 72], 34, 30000, 13); }, Math.round(R / 8));
  const base = new THREE.Mesh(new THREE.CircleGeometry(R, 64), new THREE.MeshStandardMaterial({ map: pav, roughness: 0.95, metalness: 0 }));
  base.rotation.x = -Math.PI / 2; base.position.y = y0 - 0.03; base.receiveShadow = true; g.add(base);
  // vereda de baldosa alrededor del edificio (4 m) y franja de pasto (2 m) con alcorques
  const bald = tex(THREE, 'baldosa', 256, (c, n) => { ruido(c, n, [178, 172, 162], 26, 6000, 17); c.strokeStyle = 'rgba(60,55,50,.35)'; c.lineWidth = 2;
    for (let i = 0; i <= n; i += n / 4) { c.beginPath(); c.moveTo(i, 0); c.lineTo(i, n); c.moveTo(0, i); c.lineTo(n, i); c.stroke(); } });
  const pasto = tex(THREE, 'pasto', 256, (c, n) => ruido(c, n, [86, 112, 58], 50, 20000, 19));
  const anillo = (P: [number, number][], d: number) => P.map((p, i) => {      // desplazamiento simple por bisectriz (huellas convexas o casi)
    const a = P[(i - 1 + P.length) % P.length], b = P[(i + 1) % P.length];
    const n1 = norm([-(p[1] - a[1]), p[0] - a[0]]), n2 = norm([-(b[1] - p[1]), b[0] - p[0]]), m = norm([n1[0] + n2[0], n1[1] + n2[1]]);
    const k = Math.max(0.5, m[0] * n1[0] + m[1] * n1[1]); return [p[0] - (m[0] * d) / k, p[1] - (m[1] * d) / k] as [number, number];
  });
  const norm = (v: number[]) => { const l = Math.hypot(v[0], v[1]) || 1; return [v[0] / l, v[1] / l]; };
  const losa = (P: [number, number][], hueco: [number, number][] | null, mat: any, y: number) => {
    const s = new THREE.Shape(P.map(([x, z]) => new THREE.Vector2(x, -z))); if (hueco) s.holes.push(new THREE.Path(hueco.map(([x, z]) => new THREE.Vector2(x, -z))));
    const me = new THREE.Mesh(new THREE.ShapeGeometry(s), mat); me.rotation.x = -Math.PI / 2; me.position.y = y; me.receiveShadow = true; g.add(me); return me;
  };
  let arboles: [number, number][] = [];
  if (huella && huella.length >= 3) {
    // el anillo del visor va con z hacia el sur; se asegura orientación para que «afuera» sea positivo
    let s = 0; for (let i = 0; i < huella.length; i++) { const a = huella[i], b = huella[(i + 1) % huella.length]; s += a[0] * b[1] - b[0] * a[1]; }
    const H = s > 0 ? huella : [...huella].reverse();
    const area = (A: [number, number][]) => Math.abs(A.reduce((s, p, i) => { const q = A[(i + 1) % A.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0) / 2);
    const sgn = area(anillo(H, 4)) > area(anillo(H, -4)) ? -1 : 1;     // el signo que agranda el anillo es «afuera»
    const v1 = anillo(H, -4 * sgn), v2 = anillo(H, -7 * sgn);
    const ok = (A: [number, number][]) => A.every((p) => Number.isFinite(p[0]) && Number.isFinite(p[1]));
    if (ok(v1) && ok(v2)) {
      const mb = new THREE.MeshStandardMaterial({ map: bald, roughness: 0.9 }); mb.map.repeat.set(0.4, 0.4);
      losa(v2, v1, new THREE.MeshStandardMaterial({ map: pasto, roughness: 1 }), y0 + 0.02);
      losa(v1, H, mb, y0 + 0.04);
      // árboles en la franja de pasto, cada ~9 m
      for (let i = 0; i < v2.length; i++) { const a = v2[i], b = v2[(i + 1) % v2.length], c = v1[i], d = v1[(i + 1) % v1.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
        for (let t = 4; t < L - 3; t += 9) { const f = t / L; arboles.push([(a[0] + (b[0] - a[0]) * f + c[0] + (d[0] - c[0]) * f) / 2, (a[1] + (b[1] - a[1]) * f + c[1] + (d[1] - c[1]) * f) / 2]); } }
    }
  }
  // oclusión de contacto: mancha suave bajo el edificio (multiplica el suelo)
  const ao = tex(THREE, 'ao', 256, (c, n) => { const gr = c.createRadialGradient(n / 2, n / 2, n * 0.18, n / 2, n / 2, n / 2); gr.addColorStop(0, 'rgba(0,0,0,.55)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = gr; c.fillRect(0, 0, n, n); });
  const xs = (huella ?? [[-10, -10], [10, 10]]).map((p) => p[0]), zs = (huella ?? [[-10, -10], [10, 10]]).map((p) => p[1]);
  const w = Math.max(...xs) - Math.min(...xs) + 10, d = Math.max(...zs) - Math.min(...zs) + 10;
  const sm = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshBasicMaterial({ map: ao, transparent: true, depthWrite: false }));
  sm.rotation.x = -Math.PI / 2; sm.position.set((Math.max(...xs) + Math.min(...xs)) / 2, y0 + 0.06, (Math.max(...zs) + Math.min(...zs)) / 2); g.add(sm);
  return { g, arboles: arboles.slice(0, 80) };
}

function arbolesCalle(THREE: any, pts: [number, number][], y0: number) {
  const g = new THREE.Group(); if (!pts.length) return g;
  const tronco = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.12, 0.2, 3, 7), new THREE.MeshStandardMaterial({ color: 0x5b4636, roughness: 0.95 }), pts.length);
  const geoC = new THREE.IcosahedronGeometry(1, 2); const p = geoC.getAttribute('position');
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), r = 1 + 0.16 * Math.sin(x * 7.1 + y * 3.3) * Math.cos(z * 5.7 - y * 2.1); p.setXYZ(i, x * r, y * r * 0.82, z * r); }
  geoC.computeVertexNormals();
  const copa = new THREE.InstancedMesh(geoC, new THREE.MeshStandardMaterial({ roughness: 0.85, metalness: 0 }), pts.length * 3);
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = new THREE.Vector3(), P = new THREE.Vector3(), col = new THREE.Color();
  const tonos = [0x4f7a3a, 0x5e8a40, 0x3f6b3a, 0x6c8f4d];
  pts.forEach(([x, z], i) => { const r = Math.abs(Math.sin(i * 12.9898) * 43758.5453) % 1, h = 6 + r * 4;
    const ht = h - 1.2;   // el tronco llega hasta dentro de la copa (antes medía 3 m fijos y quedaba flotando bajo ella)
    M.compose(P.set(x, y0 + ht / 2, z), Q.identity(), S.set(1, ht / 3, 1)); tronco.setMatrixAt(i, M);
    for (let k = 0; k < 3; k++) { const a = (k / 3) * 6.28 + r * 3, rr = 1.2 + r;
      M.compose(P.set(x + Math.cos(a) * 0.9, y0 + h - 1.6 + k * 0.7, z + Math.sin(a) * 0.9), Q.identity(), S.set(rr * 1.3, rr, rr * 1.3)); copa.setMatrixAt(i * 3 + k, M);
      copa.setColorAt(i * 3 + k, col.setHex(tonos[(i + k) % tonos.length]).multiplyScalar(0.85 + r * 0.3)); } });
  for (const im of [tronco, copa]) { im.castShadow = true; im.receiveShadow = true; im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true; im.computeBoundingSphere(); g.add(im); }
  return g;
}

/** Prueba de sombras en una escena mínima fuera de pantalla: algunos GPU/controladores (medido: Chromium headless con ANGLE-Vulkan)
 *  no enlazan NINGÚN shader con sombras y dejan el lienzo negro. Si falla, el visor sigue realista (cielo, IBL, PBR) sin sombra arrojada.
 *  FIN 06-12: en ANGLE-Vulkan basta con correr un programa con sombras (aunque sea en otro contexto, aunque la prueba «pase») para que
 *  todos los programas que se enlazan después fallen con VALIDATE_STATUS false y log vacío (PMREM, cielo, materiales de «Antes»):
 *  la mitad «Antes» y el cielo salían negros. Es la misma causa que midió la inmersión (neteo/inmersion.ts: el pase de sombras tumba
 *  el proceso GPU en ANGLE-Vulkan). Por eso en Vulkan no se prueba ni se activa la sombra; en otros backends la prueba corre en un
 *  contexto propio y desechable, para que un enlace fallido nunca toque el contexto del visor. `__zebSombras = true/false` fuerza. */
let sombrasOk: boolean | null = null;
function sombrasFuncionan(THREE: any, renderer: any): boolean {
  if (sombrasOk != null) return sombrasOk;
  const forzar = (window as any).__zebSombras; if (typeof forzar === 'boolean') return forzar;
  try { const gl = renderer.getContext(), ext = gl.getExtension('WEBGL_debug_renderer_info');
    if (/vulkan/i.test(String(gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER)))) { (window as any).__zebSinSombra = true; return (sombrasOk = false); }
  } catch { /* sin información del backend: se prueba */ }
  let fallo = false, r: any = null;
  const s = new THREE.Scene(), l = new THREE.DirectionalLight(0xffffff, 1), cam = new THREE.PerspectiveCamera(50, 1, 0.1, 50);
  l.castShadow = true; l.shadow.mapSize.set(16, 16); l.position.set(2, 5, 1); s.add(l);
  // con textura: el fallo medido es la mezcla de sampler2D (map) y sampler2DShadow en el mismo programa
  const tx = new THREE.DataTexture(new Uint8Array([200, 200, 200, 255]), 1, 1); tx.needsUpdate = true;
  const caja = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial({ map: tx })); caja.castShadow = caja.receiveShadow = true; s.add(caja);
  cam.position.set(2, 2, 2); cam.lookAt(0, 0, 0);
  try {
    const cv = document.createElement('canvas'); cv.width = cv.height = 4;
    r = new THREE.WebGLRenderer({ canvas: cv, antialias: true, powerPreference: 'high-performance' }); r.debug.onShaderError = () => { fallo = true; };   // mismos atributos que el visor
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
    r.render(s, cam);
  } catch { fallo = true; }
  tx.dispose(); caja.geometry.dispose(); caja.material.dispose(); l.shadow.map?.dispose(); l.dispose?.();
  if (r) r.dispose();
  if (fallo) (window as any).__zebSinSombra = true;
  return (sombrasOk = !fallo);
}
export interface Ambiente { ponerHora(h: number): void; env: any; sombra: any[]; liberar(): void; hora: number; info(): string }
/** Arma cielo, sol, luz ambiental, suelo y árboles en cada escena (las dos del antes/después) y devuelve el control de la hora. */
export function ambiente(THREE: any, renderer: any, escenas: any[], caja: any, huella: [number, number][] | null): Ambiente {
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.shadowMap.enabled = !SIN.has('sombra') && sombrasFuncionan(THREE, renderer);
  const centro = caja.getCenter(new THREE.Vector3()), tam = caja.getSize(new THREE.Vector3()), R = Math.max(30, tam.length());
  const y0 = caja.min.y;
  const { me: cieloMe, u } = cielo(THREE, R * 9);
  const pmrem = new THREE.PMREMGenerator(renderer); const escCielo = new THREE.Scene(); const cieloEnv = cielo(THREE, 100); escCielo.add(cieloEnv.me);
  let envRT: any = null; const env = { tex: null as any };
  const luces = escenas.map((s, lado: number) => {
    const sl = new THREE.DirectionalLight(0xfff1dc, 2.6); sl.castShadow = !(SIN.has('sombra0') && lado === 0); sl.shadow.mapSize.set(2048, 2048);
    const sc = sl.shadow.camera; sc.left = sc.bottom = -R * 0.9; sc.right = sc.top = R * 0.9; sc.near = 1; sc.far = R * 6; sl.shadow.bias = -0.0004; sl.shadow.normalBias = 0.04; sl.shadow.radius = 3;
    sl.target.position.copy(centro); s.add(sl, sl.target);
    const hemi = new THREE.HemisphereLight(0xcfe0ff, 0x5a5048, 0.55); s.add(hemi);
    s.add(cieloMe.clone());
    s.fog = new THREE.Fog(0xc9d6e2, R * 3, R * 14);
    const sg = suelo(THREE, R * 30, SIN.has('suelo') ? null : huella, y0); s.add(sg.g); if (!SIN.has('arboles')) s.add(arbolesCalle(THREE, sg.arboles, y0));
    return { sl, hemi, s };
  });
  let hora = 16;
  const a: Ambiente = {
    env: null, sombra: luces.map((l) => l.sl), hora,
    ponerHora(h: number) {
      hora = a.hora = h; const p0 = sol(fechaSantiago(h, ORIENT.fecha ?? new Date())), p = { alt: p0.alt, az: p0.az - ORIENT.rot }; const alt = Math.max(4, p.alt);
      const dir = new THREE.Vector3(Math.cos(alt * DEG) * Math.sin(p.az * DEG), Math.sin(alt * DEG), -Math.cos(alt * DEG) * Math.cos(p.az * DEG));
      const t = Math.min(1, alt / 50), calido = new THREE.Color().setRGB(1, 0.72 + 0.26 * t, 0.5 + 0.42 * t);
      for (const l of luces) { l.sl.position.copy(centro).addScaledVector(dir, R * 2.5); l.sl.color.copy(calido); l.sl.intensity = p.alt < 0 ? 0.4 : 1.1 + 1.5 * t; l.hemi.intensity = 0.18 + 0.2 * t;
        l.s.traverse((o: any) => { if (o.material?.uniforms?.uSol) { o.material.uniforms.uSol.value.copy(dir); o.material.uniforms.uAlt.value = t; } }); }
      cieloEnv.u.uSol.value.copy(dir); cieloEnv.u.uAlt.value = t;
      envRT?.dispose(); envRT = pmrem.fromScene(escCielo, 0.02); env.tex = envRT.texture; a.env = env.tex;
      for (const l of luces) { l.s.environment = SIN.has('env') ? null : env.tex; l.s.fog.color.setRGB(0.55 + 0.2 * t, 0.6 + 0.18 * t, 0.68 + 0.16 * t); }
    },
    info() { const p = sol(fechaSantiago(hora, ORIENT.fecha ?? new Date())); return `Sol ${Math.round(p.alt)}° de altura, azimut ${Math.round(p.az)}° · ${String(Math.floor(hora)).padStart(2, '0')}:${String(Math.round((hora % 1) * 60)).padStart(2, '0')} en Santiago`; },
    liberar() { envRT?.dispose(); pmrem.dispose(); },
  };
  void u;
  const ahora = new Date(), hs = (ahora.getUTCHours() - (ahora.getUTCMonth() >= 3 && ahora.getUTCMonth() <= 8 ? 4 : 3) + 24) % 24 + ahora.getUTCMinutes() / 60;
  a.ponerHora(hs >= 8 && hs <= 19 ? hs : 16);
  return a;
}
