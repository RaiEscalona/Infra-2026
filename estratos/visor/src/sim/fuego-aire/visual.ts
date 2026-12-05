// Capa de animación en canvas 2D sobre el mapa: brasas en el borde ciudad-bosque, focos FIRMS que laten y partículas de viento.
// Las partículas son ilustrativas: su rapidez relativa sigue el perfil logarítmico u ∝ ln(z/z0) a z = 30 m con el z0 de cada celda;
// no es una simulación de flujo (CFD).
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
  private moving = false; private last = 0;
  private spB = sprite([[0, 'rgba(255,214,120,1)'], [0.4, 'rgba(249,115,22,.55)'], [1, 'rgba(220,38,38,0)']]);
  private spF = sprite([[0, 'rgba(255,236,180,1)'], [0.3, 'rgba(251,113,33,.7)'], [1, 'rgba(185,28,28,0)']]);

  constructor(private map: MLMap) {
    this.cv = document.createElement('canvas');
    Object.assign(this.cv.style, { position: 'absolute', inset: '0', pointerEvents: 'none', opacity: '0', transition: 'opacity .6s ease-out' });
    map.getCanvasContainer().appendChild(this.cv);
    this.cx = this.cv.getContext('2d')!;
    const rs = () => { const c = map.getCanvas(); this.cv.width = c.width; this.cv.height = c.height; this.cv.style.width = c.style.width; this.cv.style.height = c.style.height; };
    rs(); map.on('resize', rs);
    map.on('movestart', () => (this.moving = true));
    map.on('moveend', () => { this.moving = false; this.parts = []; });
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
    const b = this.map.getBounds();
    return { lon: b.getWest() + Math.random() * (b.getEast() - b.getWest()), lat: b.getSouth() + Math.random() * (b.getNorth() - b.getSouth()), age: 0, life: 90 + Math.random() * 140, tr: [] };
  }

  private tick = (t: number) => {
    this.raf = requestAnimationFrame(this.tick);
    const dt = Math.min(50, t - this.last); this.last = t;
    const cx = this.cx, dpr = window.devicePixelRatio || 1, W = this.cv.width, H = this.cv.height;
    cx.clearRect(0, 0, W, H); // cada partícula lleva su propia estela: nada se acumula
    cx.globalCompositeOperation = 'lighter';
    const z = this.map.getZoom();
    const s = t / 1000;
    const vis = (p: { x: number; y: number }) => p.x > -20 && p.y > -20 && p.x < W / dpr + 20 && p.y < H / dpr + 20;

    if (this.fuego && !this.moving) {
      const b = this.map.getBounds(); const pad = 0.02;
      const inb = (lon: number, lat: number) => lon > b.getWest() - pad && lon < b.getEast() + pad && lat > b.getSouth() - pad && lat < b.getNorth() + pad;
      // brasas del borde: chispas que respiran (sin parpadeo: seno lento)
      const rb = Math.max(0.8, Math.min(2, (z - 10) * 0.4));
      for (const e of this.brasas) {
        if (!inb(e.lon, e.lat)) continue;
        const p = this.map.project([e.lon, e.lat]); if (!vis(p)) continue;
        cx.globalAlpha = 0.22 + 0.18 * Math.sin(s * 1.3 + e.ph);
        const R = rb * 2.6 * dpr; cx.drawImage(this.spB, p.x * dpr - R, p.y * dpr - R, 2 * R, 2 * R);
      }
      // focos FIRMS: latido suave, más grande y cálido el reciente
      cx.globalAlpha = 1;
      for (const f of this.focos) {
        if (!inb(f.lon, f.lat)) continue;
        const p = this.map.project([f.lon, f.lat]); if (!vis(p)) continue;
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
        const px = 1.6 * f * (dt / 16.7); // píxeles por cuadro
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
        const b2 = this.map.project([lon2, lat2]);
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
