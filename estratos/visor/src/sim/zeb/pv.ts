// Rendimiento fotovoltaico según el lugar de Chile y la orientación de cada agua del techo (PVGIS por ciudad, calibrado con el
// Explorador Solar), y ahorro en la cuenta de luz mes a mes. Fuente de la tabla: scripts/zeb/pvgis_chile.py → data/zeb/pv_rendimiento.json.
import { azimut, orientDe } from './volumetria';

export interface PvLocal { anual: number; mensual: number[]; ciudad: string; detalle: string; tarifa: number; valorKwh: number; autoconsumo: number; fuenteTarifa: string }
let tablaP: Promise<any> | null = null;
const tabla = () => (tablaP ??= fetch('/data/zeb/pv_rendimiento.json').then((r) => r.json()).catch(() => null));
// Tarifa residencial BT1 2026: 190-235 CLP/kWh según distribuidora (precios.json de Sector 2050, doc 17); se usa el centro.
export const TARIFA = { valor: 212, rango: [190, 235], fuente: 'Tarifa residencial BT1 2026, 190-235 CLP/kWh según distribuidora (data/sim/sector2050/web/precios.json); verifica con tu boleta' };
// Autoconsumo sin batería. Casa: 35 % (HTW Berlín ~30 % con 1 kWp/MWh; Fundación Renovables 36-38 % en viviendas españolas; mediana 31 % en
// viviendas medidas del Reino Unido, IET 2016). Edificio de 4 pisos o más: 100 % (servicios comunes o autoconsumo colectivo superan de día lo
// que produce la azotea; baja si la potencia supera el consumo diurno). Excedente con netbilling (Ley 21.118): solo el componente de energía,
// 38-50 % de la tarifa BT1 (verde-solar.cl, Acesol): se usa 45 %.
export const AUTOCONSUMO_CASA = 0.35, AUTOCONSUMO_EDIFICIO = 1, VALOR_INYECCION = 0.45;
const MEZCLA: Record<string, string[]> = { N: ['30_N'], NE: ['30_N', '30_E'], E: ['30_E'], SE: ['30_E', '30_S'], S: ['30_S'], SO: ['30_O', '30_S'], O: ['30_O'], NO: ['30_N', '30_O'] };

/** Rendimiento de 1 kWp en el lugar, promediado por área sobre las aguas del techo (planas: módulos a 10° al norte). rot: giro del proyecto ubicado. */
export async function rendimientoLocal(lat: number | undefined, lon: number | undefined, techos: { area_m2: number; pendiente_grados: number; superficie?: ArrayLike<number> }[], rot = 0, edificio = false): Promise<PvLocal | undefined> {
  const T = await tabla(); if (!T || lat == null || lon == null) return undefined;
  const c = T.ciudades.reduce((m: any, x: any) => (Math.hypot(x.lat - lat, (x.lon - lon) * 0.8) < Math.hypot(m.lat - lat, (m.lon - lon) * 0.8) ? x : m));
  const k = T.calibracion_chile.factor, mens = Array(12).fill(0); let A = 0; const usos: Record<string, number> = {};
  for (const t of techos.length ? techos : [{ area_m2: 1, pendiente_grados: 0 }]) {
    let conf = ['plano10_N'];
    if (t.pendiente_grados > 5 && t.superficie && t.superficie.length >= 9) {
      const S = t.superficie, ux = S[3] - S[0], uz = S[5] - S[2], vx = S[6] - S[0], vz = S[8] - S[2], uy = S[4] - S[1], vy = S[7] - S[1];
      let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; if (ny < 0) { nx = -nx; nz = -nz; }
      const o = orientDe((azimut(nx, nz) + rot + 360) % 360); conf = MEZCLA[o]; usos[o] = (usos[o] ?? 0) + t.area_m2;
    } else usos['plano'] = (usos['plano'] ?? 0) + t.area_m2;
    for (let m = 0; m < 12; m++) mens[m] += (t.area_m2 * conf.reduce((s, q) => s + (c[q]?.mensual[m] ?? 0), 0)) / conf.length;
    A += t.area_m2;
  }
  const mensual = mens.map((x) => (x / A) * k), anual = mensual.reduce((s, x) => s + x, 0);
  const det = Object.entries(usos).map(([o, a]) => `${o === 'plano' ? 'azotea (10° al norte)' : `agua al ${o}`} ${Math.round((100 * a) / A)} %`).join(', ');
  return { anual, mensual, ciudad: c.ciudad, detalle: `PVGIS en ${c.ciudad} × ${k} (Explorador Solar); ${det}`, tarifa: TARIFA.valor, autoconsumo: edificio ? AUTOCONSUMO_EDIFICIO : AUTOCONSUMO_CASA,
    valorKwh: TARIFA.valor * ((edificio ? AUTOCONSUMO_EDIFICIO : AUTOCONSUMO_CASA) + (1 - (edificio ? AUTOCONSUMO_EDIFICIO : AUTOCONSUMO_CASA)) * VALOR_INYECCION), fuenteTarifa: TARIFA.fuente };
}

const MES = ['E', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D'];
/** Barras mensuales de ahorro (CLP) para una potencia dada. */
export function barrasAhorro(p: PvLocal, kwp: number, fmt: (x: number) => string): string {
  const v = p.mensual.map((x) => x * kwp * p.valorKwh), mx = Math.max(...v, 1);
  return `<div style="display:flex;gap:3px;align-items:flex-end;height:46px;margin:4px 0" role="img" aria-label="Ahorro por mes">${v.map((x, i) =>
    `<div title="${MES[i]}: ${fmt(x)}" style="flex:1;display:flex;flex-direction:column;align-items:center;gap:2px"><div style="width:100%;height:${Math.max(2, (x / mx) * 34)}px;background:#3fb950;border-radius:2px"></div><small style="font-size:9px">${MES[i]}</small></div>`).join('')}</div>`;
}

import { sol } from './realismo';
/** Fracción de sol que llega a la cubierta cada mes, descontando la sombra de los edificios vecinos (prismas huella × altura).
 *  Puntos de muestra cada ~3 m sobre cada cubierta; sol a cada hora del día 21 de cada mes; peso por la altura del sol (≈ irradiancia directa).
 *  Marco: x este, z sur, en metros; rot = giro del proyecto (el azimut del sol se gira igual). Alturas medidas desde el suelo. */
export function factoresSombra(techos: { poligono: [number, number][]; cota: number }[], suelo: number, vecinos: { anillo: [number, number][]; h: number }[], lat: number, lon: number, rot = 0): number[] | null {
  if (!vecinos.length || !techos.length) return null;
  const dentro = (P: [number, number][], x: number, z: number) => { let r = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) if ((P[i][1] > z) !== (P[j][1] > z) && x < ((P[j][0] - P[i][0]) * (z - P[i][1])) / (P[j][1] - P[i][1]) + P[i][0]) r = !r; return r; };
  const caja = vecinos.map((v) => { const xs = v.anillo.map((q) => q[0]), zs = v.anillo.map((q) => q[1]); return [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)]; });
  const pts: [number, number, number][] = [];
  for (const t of techos) { const xs = t.poligono.map((q) => q[0]), zs = t.poligono.map((q) => q[1]);
    for (let x = Math.min(...xs) + 1; x < Math.max(...xs); x += 3) for (let z = Math.min(...zs) + 1; z < Math.max(...zs); z += 3) if (dentro(t.poligono, x, z)) pts.push([x, z, t.cota - suelo + 0.4]); }
  const muestra = pts.length > 80 ? pts.filter((_, i) => i % Math.ceil(pts.length / 80) === 0) : pts; if (!muestra.length) return null;
  const y = new Date().getUTCFullYear(), f: number[] = [];
  for (let m = 0; m < 12; m++) {
    let tot = 0, som = 0;
    for (let h = 6; h <= 20; h += 1) {
      const s = sol(new Date(Date.UTC(y, m, 21, h + (m >= 3 && m <= 8 ? 4 : 3))), lat, lon); if (s.alt < 3) continue;
      const az = ((s.az - rot) * Math.PI) / 180, dx = Math.sin(az), dz = -Math.cos(az), tg = Math.tan((s.alt * Math.PI) / 180), w = Math.sin((s.alt * Math.PI) / 180);
      for (const [px, pz, py] of muestra) {
        tot += w; let tapado = false;
        for (let d = 2; d <= 160 && !tapado; d += 2) { const x = px + dx * d, z = pz + dz * d, hr = py + tg * d;
          for (let k = 0; k < vecinos.length; k++) { const c = caja[k]; if (vecinos[k].h > hr && x >= c[0] && x <= c[1] && z >= c[2] && z <= c[3] && dentro(vecinos[k].anillo, x, z)) { tapado = true; break; } } }
        if (tapado) som += w;
      }
    }
    f.push(tot ? 1 - som / tot : 1);
  }
  return f;
}
export function aplicarSombra(p: PvLocal, f: number[]): PvLocal {
  const mensual = p.mensual.map((x, i) => x * f[i]), anual = mensual.reduce((s, x) => s + x, 0), perd = 1 - anual / p.anual;
  return { ...p, mensual, anual, detalle: `${p.detalle}; sombra de edificios vecinos −${Math.round(perd * 100)} % al año (invierno −${Math.round((1 - Math.min(f[5], f[6])) * 100)} %)` };
}
