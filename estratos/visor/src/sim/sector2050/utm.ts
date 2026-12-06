// UTM 19S (WGS84), Krüger de 4.º orden: la misma fórmula que visor/src/sim/neteo/ifc/ubicar.ts y que scripts/sim/sector2050/generar.py.
// Copia mínima para no arrastrar el cargador IFC (ubicar.ts importa ifc/cargar.ts) al módulo y al Worker.
const A = 6378137, F = 1 / 298.257223563, K0 = 0.9996, E0 = 500000, N0 = 10000000, LON0 = -69;
const n_ = F / (2 - F), A_ = (A / (1 + n_)) * (1 + n_ ** 2 / 4 + n_ ** 4 / 64);
const al = [n_ / 2 - (2 * n_ ** 2) / 3 + (5 * n_ ** 3) / 16, (13 * n_ ** 2) / 48 - (3 * n_ ** 3) / 5, (61 * n_ ** 3) / 240];
const RAD = Math.PI / 180;
export function lonlatAUtm([lon, lat]: [number, number]): [number, number] {
  const phi = lat * RAD, lam = (lon - LON0) * RAD, e = Math.sqrt(F * (2 - F));
  const t = Math.sinh(Math.atanh(Math.sin(phi)) - e * Math.atanh(e * Math.sin(phi)));
  const xi = Math.atan2(t, Math.cos(lam)), eta = Math.atanh(Math.sin(lam) / Math.sqrt(1 + t * t));
  let x = eta, y = xi;
  for (let j = 1; j <= 3; j++) { x += al[j - 1] * Math.cos(2 * j * xi) * Math.sinh(2 * j * eta); y += al[j - 1] * Math.sin(2 * j * xi) * Math.cosh(2 * j * eta); }
  return [E0 + K0 * A_ * x, N0 + K0 * A_ * y];
}
