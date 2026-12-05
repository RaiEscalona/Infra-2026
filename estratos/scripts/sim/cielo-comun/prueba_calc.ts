// Prueba de cordura del cálculo: cañón infinito (Johnson & Watson 1984: SVF = cos(atan(2H/W)) en el eje) y Sol al mediodía del 21-jun.
import { indexar, horizonte, svf, horasSol, arcoSolar, altAz, tsl, fechaLocal } from '../../../visor/src/sim/cielo-comun/calc';
import { sunPosition } from '../../../visor/src/geo';
const muro = (x0: number, x1: number, h: number) => ({ xy: [x0, -5000, x1, -5000, x1, 5000, x0, 5000, x0, -5000], h, id: 0 });
for (const HW of [0.5, 1, 2]) {
  const W = 20, H = HW * W + 1.6; // ojo a 1,6 m: altura efectiva H−1,6
  const ix = indexar([muro(-W / 2 - 30, -W / 2, H), muro(W / 2, W / 2 + 30, H)]);
  const g = horizonte(ix, 0, 0, 360, 5000);
  console.log(`H/W=${HW}: SVF=${svf(g).toFixed(3)} teórico=${Math.cos(Math.atan(2 * HW)).toFixed(3)}`);
}
const s = sunPosition(fechaLocal('2026-06-21', 12.75), -33.45, -70.66);
console.log('sol 21-jun 12:45 Santiago', s, 'esperado alt≈33,1 az≈0');
const arco = arcoSolar(-70.66, -33.45, '2026-06-21');
console.log('duración del día 21-jun (h):', (arco.length * 10 / 60).toFixed(2), 'esperado ≈ 9,9');
console.log('horas sol cielo abierto:', horasSol(new Float32Array(36), arco));
const d = fechaLocal('2026-12-05', 23);
console.log('Acrux (RA 186.65, Dec −63.10) 05-12 23:00:', altAz(186.6496, -63.0992, -33.45, tsl(d, -70.66)));
console.log('Sirius (RA 101.29, Dec −16.72) 05-12 23:00:', altAz(101.2875, -16.7161, -33.45, tsl(d, -70.66)));
