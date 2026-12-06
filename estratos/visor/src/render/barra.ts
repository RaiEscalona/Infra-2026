// R1 · barra de progreso honesta para los velos de espera de la malla real (vista dron, cielo, entrada).
// - Monótona: nunca baja (se guarda el máximo mostrado).
// - Tope 95 % mientras no se cumpla la condición de salida; el 100 % solo se muestra al entrar (`fin()`).
// - Mezcla ponderada de lo que de verdad falta: 50 % cobertura de lo visible con teselas no gruesas (lo que decide la salida),
//   30 % teselas listas sobre las pedidas con el denominador congelado al máximo visto (la cola crece al pedir hijas),
//   20 % tiempo transcurrido sobre el tope. Desde 95 % el texto dice «afinando detalle…» en vez de un número fijo.
export interface FuenteProgreso { progreso(): { listas: number; necesarias: number; fraccion: number }; calidad?(): { visibles: number; gruesas: number } }
export function barraProgreso(fr: FuenteProgreso, topeMs: number, t0 = performance.now()) {
  let maxNec = 1, mostrado = 0;
  const valor = () => {
    const pr = fr.progreso(); const q = fr.calidad?.();
    maxNec = Math.max(maxNec, pr.necesarias);
    const cob = q && q.visibles > 0 ? Math.max(0, q.visibles - q.gruesas) / q.visibles : 0;
    const desc = Math.min(1, pr.listas / maxNec);
    const t = Math.min(1, (performance.now() - t0) / topeMs);
    mostrado = Math.max(mostrado, Math.min(0.95, 0.5 * cob + 0.3 * desc + 0.2 * t));
    return mostrado;
  };
  return {
    valor,
    texto: (prefijo: string) => { const v = valor(); return v >= 0.95 ? `${prefijo} · afinando detalle…` : `${prefijo} · ${Math.floor(v * 100)} %`; },
    fin: (prefijo: string) => `${prefijo} · 100 %`,
  };
}
