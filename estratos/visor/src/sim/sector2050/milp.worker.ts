// El sector 2050 · Worker del solver (doc 14 §8.7). highs-js por CDN con import() dinámico y versión fija.
// Mensajes: { id, lp, opts } → { id, ok, Status, ObjectiveValue, valores, ms } | { id, ok:false, error }
//           { id, iis: lp }  → { id, ok, filas: string[] } (IIS de HiGHS sobre las restricciones duras)
export const HIGHS_VERSION = '1.15.4';
const BASE = `https://cdn.jsdelivr.net/npm/highs@${HIGHS_VERSION}/build/`;

type Highs = {
  solve(lp: string, o?: Record<string, unknown>): { Status: string; ObjectiveValue: number; Columns: Record<string, { Primal: number }> };
  createModel(src: { format: 'lp'; data: string }): any;
};
let hp: Promise<Highs> | null = null;
const cargar = () => (hp ??= import(/* @vite-ignore */ BASE + 'highs.mjs').then((m: any) => m.default({ locateFile: (f: string) => BASE + f })));

self.onmessage = async (ev: MessageEvent) => {
  const { id, lp, opts, iis } = ev.data as { id: number; lp?: string; opts?: Record<string, unknown>; iis?: string };
  try {
    const h = await cargar();
    if (iis) {
      const m = h.createModel({ format: 'lp', data: iis });
      try {
        m.options.set({ output_flag: false });
        m.run();
        const r = m.getIis();
        const names: string[] = [];
        for (const i of r.rowIndex ?? r.rows ?? []) { try { names.push(m.getRowName(i)); } catch { names.push(`fila ${i}`); } }
        (self as any).postMessage({ id, ok: true, filas: names });
      } finally { m.dispose(); }
      return;
    }
    const t = performance.now();
    const r = h.solve(lp!, opts);
    const ms = performance.now() - t;
    const valores: Record<string, number> = {};
    for (const [n, c] of Object.entries(r.Columns ?? {}) as [string, { Primal: number }][]) if (c.Primal) valores[n] = c.Primal;
    (self as any).postMessage({ id, ok: true, Status: r.Status, ObjectiveValue: r.ObjectiveValue, valores, ms });
  } catch (e) {
    hp = null;   // highs-js puede quedar inutilizable tras un error: se recarga
    (self as any).postMessage({ id, ok: false, error: String((e as Error)?.message ?? e) });
  }
};
