// R1 · barra de progreso honesta para los velos de espera de la malla real (vista dron, cielo, entrada).
// F4 (QA4 G2): antes partía en 63–68 % (cobertura y teselas ya en caché contaban desde el primer cuadro), quedaba plana
// hasta 16 s y marcaba 100 % unos 2 s antes de entrar. Ahora:
// - Parte cerca de 0: la cobertura y las teselas listas cuentan RELATIVAS a lo que había al empezar.
// - Avanza de forma continua: una curva de tiempo (1 − e^(−3t/tope)) acota por abajo, así nunca queda quieta.
// - Monótona y con tope 97 % mientras no se cumpla la condición de salida; el 100 % lo pone quien entra, en el cuadro de
//   entrada (`fin()`), nunca antes.
export interface FuenteProgreso { progreso(): { listas: number; necesarias: number; fraccion: number }; calidad?(): { visibles: number; gruesas: number } }
export function barraProgreso(fr: FuenteProgreso, topeMs: number, t0 = performance.now()) {
  let maxNec = 1, mostrado = 0, base: { cob: number; desc: number } | null = null;
  const rel = (x: number, x0: number) => (x0 >= 0.999 ? 1 : Math.max(0, (x - x0) / (1 - x0)));
  const valor = () => {
    const pr = fr.progreso(); const q = fr.calidad?.();
    maxNec = Math.max(maxNec, pr.necesarias);
    const cob = q && q.visibles > 0 ? Math.max(0, q.visibles - q.gruesas) / q.visibles : 0;
    const desc = Math.min(1, pr.listas / maxNec);
    base ??= { cob, desc };
    const t = Math.max(0, performance.now() - t0) / Math.max(1, topeMs);
    const curva = 0.9 * (1 - Math.exp(-3 * t));                       // 0 → 86 % al tope, siempre subiendo
    const datos = 0.6 * rel(cob, base.cob) + 0.4 * rel(desc, base.desc);
    mostrado = Math.max(mostrado, Math.min(0.97, Math.max(curva, 0.5 * curva + 0.5 * datos)));
    return mostrado;
  };
  return {
    valor,
    texto: (prefijo: string) => `${prefijo} · ${Math.floor(valor() * 100)} %`,
    fin: (prefijo: string) => `${prefijo} · 100 %`,
  };
}
