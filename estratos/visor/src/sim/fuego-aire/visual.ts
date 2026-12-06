// Capa de animación en canvas 2D sobre el mapa: brasas en el borde ciudad-bosque, focos FIRMS que laten y partículas de viento.
// Las partículas son ilustrativas: su rapidez relativa sigue el perfil logarítmico u ∝ ln(z/z0) a z = 30 m con el z0 de cada celda;
// no es una simulación de flujo (CFD).
import type maplibregl from 'maplibre-gl';
import type { Map as MLMap } from 'maplibre-gl';
import { celda, type Grid } from './calc';

export interface Foco { lon: number; lat: number; tipo: 0 | 1 | 2; frp: number; ph: number } // 0 reciente 7 d, 1 Viña 2024, 2 histórico 2023-25
export interface Brasa { lon: number; lat: number; ph: number }
interface Part { lon: number; lat: number; age: number; life: number; tr: number[] }

export class Animacion {
  private cv: HTMLCanvasElement; private cx: CanvasRenderingContext2D; private raf = 0; private parts: Part[] = [];
  fuego = false; aire = false;
  focos: Foco[] = []; brasas: Brasa[] = [];
  grid: Grid | null = null; thetaFuera = 210; // dirección (desde) fuera de la grilla
  private moving = false; private last = 0; private lastDraw = 0;
  // posiciones proyectadas de brasas y focos: solo cambian cuando la cámara se mueve (se recalculan al terminar)
  private vista = 0; private cacheV = -1; private cacheB: Brasa[] | null = null; private cacheF: Foco[] | null = null;
  private pB = new Float32Array(0); private pF = new Float32Array(0); private bnd: maplibregl.LngLatBounds | null = null;
  private spB = sprite([[0, 'rgba(255,214,120,1)'], [0.4, 'rgba(249,115,22,.55)'], [1, 'rgba(220,38,38,0)']]);
  private spF = sprite([[0, 'rgba(255,236,180,1)'], [0.3, 'rgba(251,113,33,.7)'], [1, 'rgba(185,28,28,0)']]);

  constructor(private map: MLMap) {
    this.cv = document.createElement('canvas');
    Object.assign(this.cv.style, { position: 'absolute', inset: '0', pointerEvents: 'none', opacity: '0', transition: 'opacity .6s ease-out' });
    map.getCanvasContainer().appendChild(this.cv);
    this.cx = this.cv.getContext('2d')!;
    const rs = () => { const c = map.getCanvas(); this.cv.width = c.width; this.cv.height = c.height; this.cv.style.width = c.style.width; this.cv.style.height = c.style.height; };
    rs(); map.on('resize', () => { rs(); this.vista++; });
    map.on('movestart', () => (this.moving = true));
    map.on('moveend', () => { this.moving = false; this.parts = []; this.vista++; });
  }

  set(fuego: boolean, aire: boolean) {
    this.fuego = fuego; this.aire = aire;
    const on = fuego || aire;
    this.cv.style.opacity = on ? '1' : '0';
    if (on && !this.raf) { this.last = performance.now(); this.raf = requestAnimationFrame(this.tick); }
    if (!on) { cancelAnimationFrame(this.raf); this.raf = 0; setTimeout(() => { if (!this.fuego && !this.aire) this.cx.clearRect(0, 0, this.cv.width, this.cv.height); }, 650); }
    if (!aire) this.parts = [];
  }

  private z0At(lon: number, lat: number) {
    const g = this.grid; if (!g) return { z0: 0.1, th: this.thetaFuera };
    const k = celda(g, lon, lat); if (k < 0) return { z0: 0.1, th: this.thetaFuera };
    return { z0: Math.max(0.02, g.z0[k]), th: g.theta };
  }

  private spawn(): Part {
    const b = this.bnd ?? this.map.getBounds();
    return { lon: b.getWest() + Math.random() * (b.getEast() - b.getWest()), lat: b.getSouth() + Math.random() * (b.getNorth() - b.getSouth()), age: 0, life: 90 + Math.random() * 140, tr: [] };
  }

  // Proyección plana por homografía (4 map.project por cuadro en vez de miles): map.project con terreno
  // consulta la elevación de cada punto y bloqueaba el hilo principal (~5 fps). Error < 1 px en una vista urbana.
  private H: number[] | null = null;
  private prepararProyeccion() {
    const W = this.map.getCanvas().clientWidth, Hh = this.map.getCanvas().clientHeight;
    const pts: [number, number][] = [[W * 0.1, Hh * 0.35], [W * 0.9, Hh * 0.35], [W * 0.9, Hh * 0.95], [W * 0.1, Hh * 0.95]];
    const src: number[][] = [], dst: number[][] = [];
    for (const [x, y] of pts) { const ll = this.map.unproject([x, y]); src.push(merc(ll.lng, ll.lat)); dst.push([x, y]); }
    this.H = homografia(src, dst);
  }
  private proj(lon: number, lat: number): { x: number; y: number } {
    const H = this.H; if (!H) { const p = this.map.project([lon, lat]); return { x: p.x, y: p.y }; }
    const [u, v] = merc(lon, lat); const w = H[6] * u + H[7] * v + 1;
    return { x: (H[0] * u + H[1] * v + H[2]) / w, y: (H[3] * u + H[4] * v + H[5]) / w };
  }

  private tick = (t: number) => {
    this.raf = requestAnimationFrame(this.tick);
    if (t - this.lastDraw < 40) return; // dibuja a ≤25 Hz
    this.lastDraw = t;
    const dt = Math.min(80, t - this.last); this.last = t;
    this.bnd = this.map.getBounds();
    this.prepararProyeccion();
    const cx = this.cx, dpr = window.devicePixelRatio || 1, W = this.cv.width, H = this.cv.height;
    cx.clearRect(0, 0, W, H); // cada partícula lleva su propia estela: nada se acumula
    cx.globalCompositeOperation = 'lighter';
    const z = this.map.getZoom();
    const s = t / 1000;
    const vis = (p: { x: number; y: number }) => p.x > -20 && p.y > -20 && p.x < W / dpr + 20 && p.y < H / dpr + 20;

    if (this.fuego && !this.moving) {
      const b = this.bnd!; const pad = 0.02;
      const inb = (lon: number, lat: number) => lon > b.getWest() - pad && lon < b.getEast() + pad && lat > b.getSouth() - pad && lat < b.getNorth() + pad;
      if (this.cacheV !== this.vista || this.cacheB !== this.brasas || this.cacheF !== this.focos) {
        const proy = (arr: { lon: number; lat: number }[]) => { const o = new Float32Array(arr.length * 2).fill(NaN);
          arr.forEach((e, i) => { if (!inb(e.lon, e.lat)) return; const p = this.proj(e.lon, e.lat); if (vis(p)) { o[2 * i] = p.x; o[2 * i + 1] = p.y; } }); return o; };
        this.pB = proy(this.brasas); this.pF = proy(this.focos);
        this.cacheV = this.vista; this.cacheB = this.brasas; this.cacheF = this.focos;
      }
      // brasas del borde: chispas que respiran (sin parpadeo: seno lento)
      const rb = Math.max(0.8, Math.min(2, (z - 10) * 0.4));
      for (let i = 0; i < this.brasas.length; i++) {
        const e = this.brasas[i]; const p = { x: this.pB[2 * i], y: this.pB[2 * i + 1] }; if (Number.isNaN(p.x)) continue;
        cx.globalAlpha = 0.22 + 0.18 * Math.sin(s * 1.3 + e.ph);
        const R = rb * 2.6 * dpr; cx.drawImage(this.spB, p.x * dpr - R, p.y * dpr - R, 2 * R, 2 * R);
      }
      // focos FIRMS: latido suave, más grande y cálido el reciente
      cx.globalAlpha = 1;
      for (let i = 0; i < this.focos.length; i++) {
        const f = this.focos[i]; const p = { x: this.pF[2 * i], y: this.pF[2 * i + 1] }; if (Number.isNaN(p.x)) continue;
        const base = (f.tipo === 0 ? 4 : f.tipo === 1 ? 2 : 1.3) * Math.max(0.7, Math.min(1.6, (z - 8) / 4)) * (1 + Math.min(1, Math.log10(1 + f.frp) / 2));
        const k = 0.5 + 0.5 * Math.sin(s * (f.tipo === 0 ? 2.2 : 1.1) + f.ph);
        const r = base * (1 + 0.45 * k) * dpr;
        const alpha = f.tipo === 0 ? 0.9 : f.tipo === 1 ? 0.6 : 0.25;
        cx.globalAlpha = alpha; const R = r * 2;
        cx.drawImage(this.spF, p.x * dpr - R, p.y * dpr - R, 2 * R, 2 * R); cx.globalAlpha = 1;
        if (f.tipo === 0) { // anillo expansivo solo en los recientes
          const ring = (s * 0.5 + f.ph / 6.28) % 1;
          cx.strokeStyle = `rgba(253,186,116,${0.5 * (1 - ring)})`; cx.lineWidth = 1.2 * dpr;
          cx.beginPath(); cx.arc(p.x * dpr, p.y * dpr, r * (1 + ring * 3), 0, Math.PI * 2); cx.stroke();
        }
      }
    }

    if (this.aire && !this.moving) {
      const N = Math.round(Math.min(1500, (W * H) / (dpr * dpr) / 700));
      while (this.parts.length < N) { const p = this.spawn(); p.age = Math.random() * p.life; this.parts.push(p); }
      if (this.parts.length > N) this.parts.length = N;
      const c = this.map.getCenter();
      const mpp = (156543.03 * Math.cos((c.lat * Math.PI) / 180)) / 2 ** z; // m por píxel CSS
      cx.lineCap = 'round';
      for (let i = 0; i < this.parts.length; i++) {
        const q = this.parts[i];
        const { z0, th } = this.z0At(q.lon, q.lat);
        const f = Math.max(0.12, Math.min(1, Math.log(30 / z0) / Math.log(30 / 0.1))) ** 1.6;
        const dir = ((th + 180) * Math.PI) / 180; // hacia donde va
        const px = 1.6 * f * (dt / 16.7); // píxeles por cuadro (escala con el tiempo real entre dibujos)
        const dm = px * mpp;
        // leve desvío hacia el lado menos rugoso (la corriente busca el canal)
        let lat2 = q.lat + (Math.cos(dir) * dm) / 111320;
        let lon2 = q.lon + (Math.sin(dir) * dm) / (111320 * Math.cos((q.lat * Math.PI) / 180));
        if (this.grid) {
          const off = 150; const pr = dir + Math.PI / 2;
          const oL = this.z0At(lon2 + (Math.sin(pr) * off) / (111320 * Math.cos((q.lat * Math.PI) / 180)), lat2 + (Math.cos(pr) * off) / 111320).z0;
          const oR = this.z0At(lon2 - (Math.sin(pr) * off) / (111320 * Math.cos((q.lat * Math.PI) / 180)), lat2 - (Math.cos(pr) * off) / 111320).z0;
          const nud = Math.max(-1, Math.min(1, (oR - oL) * 0.6)) * dm * 0.5;
          lat2 += (Math.cos(pr) * nud) / 111320; lon2 += (Math.sin(pr) * nud) / (111320 * Math.cos((q.lat * Math.PI) / 180));
        }
        const b2 = this.proj(lon2, lat2);
        q.lon = lon2; q.lat = lat2; q.age++;
        if (q.age > q.life || !vis(b2)) { this.parts[i] = this.spawn(); continue; }
        q.tr.push(b2.x * dpr, b2.y * dpr); if (q.tr.length > 24) q.tr.splice(0, 2);
        if (q.tr.length < 4) continue;
        const life = q.age / q.life; const fade = Math.min(1, life * 6) * Math.min(1, (1 - life) * 4);
        cx.strokeStyle = `rgba(94,234,212,${(0.3 + 0.6 * f) * fade})`;
        cx.lineWidth = (0.7 + 1.0 * f) * dpr;
        cx.beginPath(); cx.moveTo(q.tr[0], q.tr[1]); for (let m = 2; m < q.tr.length; m += 2) cx.lineTo(q.tr[m], q.tr[m + 1]); cx.stroke();
      }
    }
    cx.globalCompositeOperation = 'source-over'; cx.globalAlpha = 1;
  };
}

function sprite(stops: [number, string][]) {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const x = c.getContext('2d')!; const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  for (const [o, col] of stops) g.addColorStop(o, col);
  x.fillStyle = g; x.fillRect(0, 0, 64, 64); return c;
}

function merc(lon: number, lat: number): number[] {
  return [(lon + 180) / 360, (1 - Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360)) / Math.PI) / 2];
}
/** Homografía 3×3 (h33 = 1) que lleva 4 puntos src a 4 puntos dst (eliminación gaussiana 8×8). */
function homografia(src: number[][], dst: number[][]): number[] | null {
  // trabaja en coordenadas centradas/escaladas para estabilidad numérica
  const cx = src.reduce((a, p) => a + p[0], 0) / 4, cy = src.reduce((a, p) => a + p[1], 0) / 4;
  const sc = Math.max(...src.map((p) => Math.max(Math.abs(p[0] - cx), Math.abs(p[1] - cy)))) || 1;
  const A: number[][] = [];
  for (let i = 0; i < 4; i++) {
    const x = (src[i][0] - cx) / sc, y = (src[i][1] - cy) / sc, X = dst[i][0], Y = dst[i][1];
    A.push([x, y, 1, 0, 0, 0, -X * x, -X * y, X]); A.push([0, 0, 0, x, y, 1, -Y * x, -Y * y, Y]);
  }
  for (let c = 0; c < 8; c++) {
    let piv = c; for (let r = c + 1; r < 8; r++) if (Math.abs(A[r][c]) > Math.abs(A[piv][c])) piv = r;
    if (Math.abs(A[piv][c]) < 1e-12) return null;
    [A[c], A[piv]] = [A[piv], A[c]];
    for (let r = 0; r < 8; r++) { if (r === c) continue; const f = A[r][c] / A[c][c]; for (let k = c; k < 9; k++) A[r][k] -= f * A[c][k]; }
  }
  const h = A.map((row, i) => row[8] / row[i]);
  // componer con la normalización: u' = (u - cx)/sc
  const [a, b, c0, d, e, f0, g, hh] = h; const k = 1 / sc;
  return [a * k, b * k, c0 - (a * cx + b * cy) * k, d * k, e * k, f0 - (d * cx + e * cy) * k, g * k, hh * k].map((v, i) => (i < 6 ? v : v)).concat([]).map((v) => v / (1 - (g * cx + hh * cy) * k)) as number[];
}
