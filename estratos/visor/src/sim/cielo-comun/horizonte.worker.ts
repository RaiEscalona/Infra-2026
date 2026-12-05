// Web Worker de Cielo Común: horizonte urbano, SVF y horas de sol en una malla gruesa y en las fachadas vecinas de un proyecto.
import { indexar, horizonte, svf, horasSol, arcoSolar, dentro, type Obstaculo } from './calc';

export interface Pedido {
  id: number;
  lon: number; lat: number;                  // origen de la proyección local
  obstaculos: Obstaculo[];                    // edificios del barrio (sin el proyecto)
  proyecto?: Obstaculo[];                     // prismas del proyecto (variante elegida)
  principal: [number, number];               // punto de calle (m, local)
  malla: { paso: number; radio: number };
  vecinos?: { id: number; pts: number[] }[];  // puntos de fachada por edificio vecino (x,y,x,y,...)
  fechas: string[];                           // [0] = 21 de junio, [1] = fecha del escenario
}
export interface Respuesta {
  id: number;
  principal: { g: number[]; gSin?: number[]; svf: number; svfSin?: number; sol: number[]; solSin?: number[] };
  malla: { x: number; y: number; svf: number; sol: number; dsvf?: number; dsol?: number }[];
  vecinos?: { id: number; con: number; sin: number }[];
  ms: number;
}

const MALLA_AZ = 36, MAIN_AZ = 180, MAXD_MALLA = 220, MAXD_MAIN = 450, OJO = 1.6;

self.onmessage = (ev: MessageEvent<Pedido>) => {
  const t0 = performance.now();
  const p = ev.data;
  const arcos = p.fechas.map((f) => arcoSolar(p.lon, p.lat, f));
  const ixSin = indexar(p.obstaculos);
  const ixCon = p.proyecto?.length ? indexar([...p.obstaculos, ...p.proyecto]) : ixSin;
  const conProy = ixCon !== ixSin;

  // punto principal (fino)
  const [mx, my] = p.principal;
  const g = horizonte(ixCon, mx, my, MAIN_AZ, MAXD_MAIN, OJO);
  const principal: Respuesta['principal'] = { g: Array.from(g), svf: svf(g), sol: arcos.map((a) => horasSol(g, a)) };
  if (conProy) {
    const g0 = horizonte(ixSin, mx, my, MAIN_AZ, MAXD_MAIN, OJO);
    Object.assign(principal, { gSin: Array.from(g0), svfSin: svf(g0), solSin: arcos.map((a) => horasSol(g0, a)) });
  }

  // malla gruesa a nivel de calle (se omiten puntos dentro de edificios)
  const malla: Respuesta['malla'] = [];
  const { paso, radio } = p.malla;
  for (let y = -radio; y <= radio; y += paso) for (let x = -radio; x <= radio; x += paso) {
    if (x * x + y * y > radio * radio) continue;
    const px = mx + x, py = my + y;
    if (dentro(ixCon, px, py) >= 0) continue;
    const gg = horizonte(ixCon, px, py, MALLA_AZ, MAXD_MALLA, OJO);
    const c: Respuesta['malla'][number] = { x: px, y: py, svf: svf(gg), sol: horasSol(gg, arcos[0]) };
    if (conProy) { const g0 = horizonte(ixSin, px, py, MALLA_AZ, MAXD_MALLA, OJO); c.dsvf = c.svf - svf(g0); c.dsol = c.sol - horasSol(g0, arcos[0]); }
    malla.push(c);
  }

  // fachadas vecinas: horas de sol del 21-jun con y sin proyecto (promedio de los puntos de cada edificio)
  let vecinos: Respuesta['vecinos'];
  if (conProy && p.vecinos) {
    vecinos = p.vecinos.map((v) => {
      let con = 0, sin = 0, n = 0;
      for (let k = 0; k < v.pts.length; k += 2) {
        const gc = horizonte(ixCon, v.pts[k], v.pts[k + 1], MALLA_AZ, MAXD_MALLA, OJO);
        const gs = horizonte(ixSin, v.pts[k], v.pts[k + 1], MALLA_AZ, MAXD_MALLA, OJO);
        con += horasSol(gc, arcos[0]); sin += horasSol(gs, arcos[0]); n++;
      }
      return { id: v.id, con: n ? con / n : 0, sin: n ? sin / n : 0 };
    });
  }
  const r: Respuesta = { id: p.id, principal, malla, vecinos, ms: Math.round(performance.now() - t0) };
  (self as any).postMessage(r);
};
