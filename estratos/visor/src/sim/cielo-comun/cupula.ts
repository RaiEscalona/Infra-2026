// Cúpula de cielo en ojo de pez (proyección azimutal equidistante: r ∝ 90° − altura). Norte arriba, este a la izquierda (mirando hacia arriba).
import { gammaEn, DEG } from './calc';

export interface EstrellaVista { i: number; alt: number; az: number; v: number; k: number; nombre: string; con: string; tapada: boolean }

const S = 340, C = S / 2, R = 150;
const xy = (alt: number, az: number): [number, number] => { const r = (R * (90 - alt)) / 90; return [C - r * Math.sin(az * DEG), C - r * Math.cos(az * DEG)]; };
const ESP: Record<string, string> = { Cru: 'Cruz del Sur', Ori: 'Orión', Sco: 'Escorpión', Cen: 'Centauro', CMa: 'Can Mayor', Car: 'Quilla', Tau: 'Tauro', Gem: 'Géminis',
  Leo: 'Leo', Sgr: 'Sagitario', UMa: 'Osa Mayor', Peg: 'Pegaso', Gru: 'Grulla', Pav: 'Pavo', Cyg: 'Cisne', Lyr: 'Lira', Aql: 'Águila', Vir: 'Virgo', Eri: 'Erídano', Vel: 'Vela', Pup: 'Popa' };

function colorTemp(k: number) {
  if (!k) return '#fff'; if (k < 3700) return '#ffb46b'; if (k < 5000) return '#ffd9a8'; if (k < 6000) return '#fff4e0'; if (k < 7500) return '#f8f7ff'; if (k < 10000) return '#dfe7ff'; return '#b9ccff';
}

export function domoSvg(g: Float32Array, arco21: { h: number; az: number; alt: number }[], arcoF: { h: number; az: number; alt: number }[],
  estrellas: EstrellaVista[], lineas: Record<string, [number, number][]>, _nombres: Record<string, string>, fechaTxt: string): string {
  // silueta de edificios: anillo entre el horizonte (alt 0) y γ(φ)
  const n = 180; let sil = '';
  const pts: string[] = [];
  for (let k = 0; k <= n; k++) { const az = (k * 360) / n; const [x, y] = xy(gammaEn(g, az) / DEG, az); pts.push(`${x.toFixed(1)},${y.toFixed(1)}`); }
  sil = `M${C - R},${C} a${R},${R} 0 1,0 ${2 * R},0 a${R},${R} 0 1,0 ${-2 * R},0 Z M${pts.join(' L')} Z`;

  const arco = (a: { h: number; az: number; alt: number }[], dash: boolean) => {
    if (a.length < 2) return '';
    const d = a.map((s, i) => { const [x, y] = xy(s.alt, s.az); return `${i ? 'L' : 'M'}${x.toFixed(1)},${y.toFixed(1)}`; }).join(' ');
    const dots = a.filter((s) => Math.abs(s.h - Math.round(s.h)) < 0.01).map((s) => {
      const [x, y] = xy(s.alt, s.az); const luz = s.alt * DEG > gammaEn(g, s.az);
      return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${luz ? 3.4 : 2.2}" fill="${luz ? '#fbbf24' : '#5b4a1f'}" ${luz ? 'filter="url(#ccglow)"' : ''}/>` +
        (Math.round(s.h) % 3 === 0 ? `<text x="${x.toFixed(1)}" y="${(y - 6).toFixed(1)}" fill="#fcd34d" font-size="8" text-anchor="middle" font-family="IBM Plex Mono">${Math.round(s.h)}h</text>` : '');
    }).join('');
    return `<path d="${d}" fill="none" stroke="#fbbf24" stroke-width="${dash ? 1.2 : 1.8}" ${dash ? 'stroke-dasharray="4 3"' : ''} opacity="${dash ? 0.75 : 0.95}"/>${dots}`;
  };

  const byI = new Map(estrellas.map((s) => [s.i, s]));
  let lin = '';
  for (const [con, segs] of Object.entries(lineas)) {
    for (const [a, b] of segs) {
      const A = byI.get(a), B = byI.get(b); if (!A || !B) continue;
      const [x1, y1] = xy(A.alt, A.az), [x2, y2] = xy(B.alt, B.az);
      const tap = A.tapada || B.tapada; const cru = con === 'Cru';
      lin += `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="${cru ? '#c4b5fd' : '#a78bfa'}" stroke-width="${cru ? 1.3 : 0.6}" opacity="${tap ? 0.12 : cru ? 0.9 : 0.32}"/>`;
    }
  }
  let st = '';
  for (const s of [...estrellas].sort((a, b) => b.v - a.v)) {
    if (s.v > 6) continue;
    const [x, y] = xy(s.alt, s.az); const r = Math.max(0.45, 3.1 - s.v * 0.48);
    if (s.tapada) { if (s.v < 3) st += `<path d="M${x - 2},${y - 2}l4,4m0,-4l-4,4" stroke="#6b6878" stroke-width=".7" opacity=".55"/>`; continue; }
    st += `<circle class="st" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r.toFixed(2)}" fill="${colorTemp(s.k)}" ${s.v < 1.6 ? 'filter="url(#ccglow)"' : ''} opacity="${s.v < 4 ? 1 : 0.7}"/>`;
  }
  // etiquetas: estrellas más brillantes y constelaciones conocidas visibles
  let lab = '';
  for (const s of estrellas.filter((s) => s.v <= 1.3 && s.nombre && !s.tapada).slice(0, 12)) {
    const [x, y] = xy(s.alt, s.az); lab += `<text x="${(x + 5).toFixed(1)}" y="${(y - 4).toFixed(1)}" fill="#e9e5f5" font-size="8.5">${s.nombre}</text>`;
  }
  const porCon = new Map<string, EstrellaVista[]>(); estrellas.forEach((s) => { if (ESP[s.con] && s.v < 3.5) porCon.set(s.con, [...(porCon.get(s.con) ?? []), s]); });
  for (const [con, ss] of porCon) {
    if (ss.length < 2) continue;
    const vis = ss.filter((s) => !s.tapada); const ref = (vis.length ? vis : ss);
    const ax = ref.reduce((a, s) => a + xy(s.alt, s.az)[0], 0) / ref.length, ay = ref.reduce((a, s) => a + xy(s.alt, s.az)[1], 0) / ref.length;
    const cru = con === 'Cru';
    lab += `<text x="${ax.toFixed(1)}" y="${(ay + 14).toFixed(1)}" fill="${cru ? '#ddd6fe' : '#a78bfa'}" font-size="${cru ? 10 : 8}" font-family="IBM Plex Mono" text-anchor="middle" opacity="${vis.length ? 0.95 : 0.4}">${ESP[con].toUpperCase()}${vis.length ? '' : ' (tapada)'}</text>`;
  }
  const card = ['N', 'E', 'S', 'O'].map((t, i) => { const [x, y] = xy(-6, i * 90); return `<text x="${x}" y="${y + 3}" fill="#c4b5fd" font-size="10" text-anchor="middle" font-family="IBM Plex Mono">${t}</text>`; }).join('');
  const anillos = [30, 60].map((a) => `<circle cx="${C}" cy="${C}" r="${(R * (90 - a)) / 90}" fill="none" stroke="#a78bfa" stroke-opacity=".12"/>`).join('');
  return `<svg class="cc-domo" viewBox="0 0 ${S} ${S}" role="img" aria-label="Cúpula de cielo vista desde la calle">
    <defs><radialGradient id="ccsky"><stop offset="0" stop-color="#1e1b4b"/><stop offset=".8" stop-color="#14112b"/><stop offset="1" stop-color="#2e1065"/></radialGradient>
    <filter id="ccglow" x="-2" y="-2" width="5" height="5"><feGaussianBlur stdDeviation="1.6" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>
    <circle cx="${C}" cy="${C}" r="${R}" fill="url(#ccsky)"/>${anillos}${lin}${st}
    <path d="${sil}" fill="#0c0b11" fill-rule="evenodd" opacity=".92"/><path d="M${pts.join(' L')} Z" fill="none" stroke="#a78bfa" stroke-opacity=".55" stroke-width="1"/>
    ${arco(arco21, false)}${arco(arcoF, true)}${lab}
    <circle cx="${C}" cy="${C}" r="${R}" fill="none" stroke="#a78bfa" stroke-opacity=".5"/>${card}
    <text x="6" y="${S - 6}" fill="#8f8a9e" font-size="8.5" font-family="IBM Plex Mono">— sol 21-jun · - - sol ${fechaTxt.slice(8, 10)}-${fechaTxt.slice(5, 7)}</text>
  </svg>`;
}
