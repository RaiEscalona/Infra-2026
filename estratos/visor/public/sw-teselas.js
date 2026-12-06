// R2 · Service Worker de caché de teselas fotorrealistas (Google 3D Tiles directo o vía Cesium ion).
// Respeta los encabezados reales:
// - Las respuestas .glb de tile.googleapis.com traen "Cache-Control: private, max-age=14400, must-revalidate": se guardan
//   como máximo 4 h, el tiempo que el propio encabezado permite. "private" admite cachés del navegador; Cache Storage lo es.
// - root.json trae max-age=0 y entrega el token de sesión: NUNCA se guarda.
// - Lo que venga con no-store, no-cache o max-age=0 no se guarda.
// Clave de caché: la URL sin `key` ni `session`. La sesión cambia en cada visita y, sin esto, la segunda visita no reusaría
// nada aunque el encabezado lo permita. No hay descarga masiva: solo se guarda lo que la sesión ya pidió para mostrar.
const CACHE = 'r2-teselas-v1';
const MAX_ENTRADAS = 6000;

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));

const esTesela = (u) => u.hostname === 'tile.googleapis.com' && u.pathname.startsWith('/v1/3dtiles/') && !u.pathname.endsWith('/root.json');
function clave(u) {
  const c = new URL(u.href); c.searchParams.delete('key'); c.searchParams.delete('session'); c.searchParams.delete('access_token');
  return c.href;
}
function maxAge(res) {
  const cc = (res.headers.get('cache-control') || '').toLowerCase();
  if (/no-store|no-cache/.test(cc)) return 0;
  const m = /max-age=(\d+)/.exec(cc);
  return m ? +m[1] : 0;
}

self.addEventListener('fetch', (ev) => {
  if (ev.request.method !== 'GET') return;
  let u; try { u = new URL(ev.request.url); } catch { return; }
  if (!esTesela(u)) return;
  ev.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const k = clave(u);
    const hit = await cache.match(k);
    if (hit) {
      const guardada = +(hit.headers.get('x-r2-guardada') || 0), vida = +(hit.headers.get('x-r2-max-age') || 0);
      if (Date.now() - guardada < vida * 1000) return hit;
      cache.delete(k);   // must-revalidate: vencida, se pide de nuevo
    }
    const res = await fetch(ev.request);
    const vida = maxAge(res);
    if (res.ok && vida > 0) {
      const cuerpo = await res.clone().arrayBuffer();
      const h = new Headers(res.headers); h.set('x-r2-guardada', String(Date.now())); h.set('x-r2-max-age', String(vida));
      cache.put(k, new Response(cuerpo, { status: 200, headers: h })).then(() => podar(cache)).catch(() => {});
    }
    return res;
  })());
});

let podando = false;
async function podar(cache) {
  if (podando || Math.random() > 0.02) return;
  podando = true;
  try { const ks = await cache.keys(); for (let i = 0; i < ks.length - MAX_ENTRADAS; i++) await cache.delete(ks[i]); } finally { podando = false; }
}
