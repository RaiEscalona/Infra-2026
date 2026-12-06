// F13 · Prioridad de red. Los datos (/data/…, /fallback/…) que piden los módulos y el diagnóstico de una selección van con
// prioridad alta; las teselas de la ciudad R3 (/data/render/tiles3d/…), con prioridad baja. Comparten la conexión h3 con
// CloudFront: sin esto, los GLB de R3 dejaban en cola las lecturas de una selección hasta cortarlas por timeout.
// Solo se toca la prioridad cuando quien llama no la fijó.
const orig = window.fetch.bind(window);
function prioridad(url: string): RequestPriority | null {
  let u: URL; try { u = new URL(url, location.href); } catch { return null; }
  if (u.origin !== location.origin) return null;
  if (u.pathname.startsWith('/data/render/tiles3d/')) return 'low';
  if (u.pathname.startsWith('/data/') || u.pathname.startsWith('/fallback/')) return 'high';
  return null;
}
window.fetch = ((input: RequestInfo | URL, init?: RequestInit) => {
  if (init?.priority) return orig(input, init);
  const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
  const p = prioridad(url);
  return p ? orig(input, { ...init, priority: p }) : orig(input, init);
}) as typeof fetch;
export {};
