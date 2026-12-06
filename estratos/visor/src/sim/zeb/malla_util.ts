// Zero Extra Budget · utilidades sobre la malla IFC de NETEO (sim/neteo/ifc/malla.ts, del agente G; solo se importa, no se edita).
import type { MallaIfc, ElementoMalla } from '../neteo/ifc/malla';

/** Triángulos de un elemento como posiciones planas (x,y,z × 3 por triángulo), con las instancias ya transformadas, y su color IFC. */
export function triangulosElemento(malla: MallaIfc, el: ElementoMalla): { pos: Float32Array; color: [number, number, number, number] } {
  const out: number[] = []; let color: [number, number, number, number] = [0.8, 0.8, 0.8, 1];
  for (const p of el.partes) {
    if ('lote' in p) {
      const l = malla.lotes[p.lote]; color = l.color;
      for (let k = p.inicio; k < p.inicio + p.cuenta; k++) { const j = l.idx[k] * 3; out.push(l.pos[j], l.pos[j + 1], l.pos[j + 2]); }
    } else {
      const l = malla.instancias[p.inst]; color = l.color; const M = l.matrices.subarray(p.indice * 16, p.indice * 16 + 16);
      for (let k = 0; k < l.idx.length; k++) {
        const j = l.idx[k] * 3, x = l.pos[j], y = l.pos[j + 1], z = l.pos[j + 2];
        out.push(M[0] * x + M[4] * y + M[8] * z + M[12], M[1] * x + M[5] * y + M[9] * z + M[13], M[2] * x + M[6] * y + M[10] * z + M[14]);
      }
    }
  }
  return { pos: new Float32Array(out), color };
}

/** Volumen (|volumen con signo|, acotado por la caja) y dimensiones de la caja ordenadas de menor a mayor, en m. */
export function medidas(pos: Float32Array): { volumen: number; dims: [number, number, number] } {
  if (pos.length < 9) return { volumen: 0, dims: [0, 0, 0] };
  const mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity]; let v = 0;
  for (let i = 0; i < pos.length; i += 9) {
    const ax = pos[i], ay = pos[i + 1], az = pos[i + 2], bx = pos[i + 3], by = pos[i + 4], bz = pos[i + 5], cx = pos[i + 6], cy = pos[i + 7], cz = pos[i + 8];
    v += (ax * (by * cz - bz * cy) - ay * (bx * cz - bz * cx) + az * (bx * cy - by * cx)) / 6;
  }
  for (let i = 0; i < pos.length; i += 3) for (let a = 0; a < 3; a++) { mn[a] = Math.min(mn[a], pos[i + a]); mx[a] = Math.max(mx[a], pos[i + a]); }
  const d = [mx[0] - mn[0], mx[1] - mn[1], mx[2] - mn[2]].sort((a, b) => a - b) as [number, number, number];
  return { volumen: Math.min(Math.abs(v), d[0] * d[1] * d[2]), dims: d };
}
