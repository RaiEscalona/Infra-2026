// NETEO · F11 (V5 #6): el «Después» tiene que leerse de lejos. En la vista aérea las cajas grises del mapa tapaban techos y
// fachadas intervenidos (Antes y Después se veían iguales) y las casas de Armar quedaban perdidas en el eriazo.
//  - pintarIntervenidos: los edificios intervenidos (y los nuevos) se dibujan como volúmenes de color pleno: verde si la
//    intervención es vegetal (techo verde, fachada verde, jardineras, trepadoras), lila si no (solar, techo frío, volumen,
//    obra nueva). Sus cajas grises del mapa se ocultan mientras dura. En «Antes» los volúmenes vuelven al gris del mapa y
//    lo nuevo desaparece. El parque nuevo (superficies con polígono) va como mancha verde en el suelo.
//  - encuadrarPropuesta: tras Netear, la cámara va a lo intervenido (no a la zona entera) con pitch 60 (55 en Armar).
// Las losas, paneles y plantas de capa3d se siguen dibujando encima: este realce solo les da un fondo legible.
import type { Map as MLMap } from 'maplibre-gl';
import type { EscenaNeteo, ModoNeteo } from './motor/tipos';
import { utmALonLat } from './capa3d';

type P = [number, number];
const SRC = 'neteo-realce', CAPA = 'neteo-realce-ext', CAPA_SUELO = 'neteo-realce-suelo';
const VERDE = '#2fbf5a', LILA = '#9a6bff', GRIS = '#b9b3a8';
const VEGETAL = /verde|jardin|enredadera|trepador|sedum|biosolar|parque|muro_vivo/;
let ocultos: { capa: string; previo: any }[] = [];
let variante: 'A' | 'B' = 'B';

function aLonLat(escena: EscenaNeteo): (q: P) => P {
  const o: any = escena.origen ?? {};
  if (Array.isArray(o.origen_utm)) { const [ex, ey] = o.origen_utm; return (q) => utmALonLat(ex + q[0], ey + q[1]); }
  const ll = (o.lonlat ?? [0, 0]) as P; const kx = 111320 * Math.cos((ll[1] * Math.PI) / 180);
  return (q) => [ll[0] + q[0] / kx, ll[1] + q[1] / 110540];
}
/** Edificio con cambio visible desde el aire: obra nueva, techo distinto de plano, fachadas o intervenciones. */
function intervenido(e: any) { return !!(e.nuevo || (e.techo?.tipo && e.techo.tipo !== 'plano') || e.fachadas?.length || e.intervenciones?.length); }
function colorDe(e: any) {
  if (e.nuevo) return LILA;
  const tipos = [e.techo?.tipo, ...(e.fachadas ?? []).map((f: any) => f.tipo), ...(e.intervenciones ?? []).map((i: any) => i.tipo)].filter(Boolean).join(' ');
  return VEGETAL.test(tipos) ? VERDE : LILA;
}

function restaurar(map: MLMap) {
  for (const o of ocultos) try { if (map.getLayer(o.capa)) map.setFilter(o.capa, o.previo); } catch { /* */ }
  ocultos = [];
}
export function quitarRealce(map: MLMap | undefined | null) {
  if (!map) return; restaurar(map);
  for (const id of [CAPA, CAPA_SUELO]) try { if (map.getLayer(id)) map.removeLayer(id); } catch { /* */ }
  try { if (map.getSource(SRC)) map.removeSource(SRC); } catch { /* */ }
}

export function pintarIntervenidos(map: MLMap, escena: EscenaNeteo, op: { ocultarMapa?: boolean } = {}) {
  const f = aLonLat(escena); const feats: any[] = []; const centros: P[] = [];
  for (const e of escena.edificios ?? []) {
    if (!intervenido(e)) continue; const an = e.huella?.[0]; if (!an || an.length < 3) continue;
    const ring = an.map((q) => f(q as P)); if (ring[0][0] !== ring[ring.length - 1][0] || ring[0][1] !== ring[ring.length - 1][1]) ring.push(ring[0]);
    // FIN: el edificio en foco (Optimizar) no lleva volumen de color: lo dibuja capa3d (piel del foco y techo al ras del techo
    // calibrado). El volumen plano a la altura del dato tapaba el techo y, con la malla, salía como un bloque verde gigante encima.
    if (!e.foco) feats.push({ type: 'Feature', properties: { k: 'ed', color: colorDe(e), nuevo: e.nuevo ? 1 : 0, alto: Math.max(2.5, e.altura_m ?? 6) }, geometry: { type: 'Polygon', coordinates: [ring] } });
    if (!e.nuevo) { let sx = 0, sy = 0; for (const q of an) { sx += q[0]; sy += q[1]; } centros.push(f([sx / an.length, sy / an.length])); }
  }
  for (const s of (escena.superficies ?? []) as any[]) {
    if (s.existente || !s.poligono?.[0]?.length || !/parque|miyawaki|pradera|jardin/.test(String(s.tipo))) continue;
    feats.push({ type: 'Feature', properties: { k: 'suelo' }, geometry: { type: 'Polygon', coordinates: [s.poligono[0].map((q: P) => f(q))] } });
  }
  const data = { type: 'FeatureCollection', features: feats } as any;
  const src = map.getSource(SRC) as any;
  if (src) src.setData(data); else map.addSource(SRC, { type: 'geojson', data });
  if (!map.getLayer(CAPA_SUELO)) map.addLayer({ id: CAPA_SUELO, type: 'fill', source: SRC, filter: ['==', ['get', 'k'], 'suelo'], paint: { 'fill-color': VERDE, 'fill-opacity': 0.55 } } as any);
  if (!map.getLayer(CAPA)) map.addLayer({ id: CAPA, type: 'fill-extrusion', source: SRC, filter: ['==', ['get', 'k'], 'ed'],
    paint: { 'fill-extrusion-color': ['get', 'color'], 'fill-extrusion-height': ['get', 'alto'], 'fill-extrusion-base': 0, 'fill-extrusion-opacity': 0.96, 'fill-extrusion-vertical-gradient': true } } as any);
  // las cajas grises del mapa de esos mismos edificios tapaban el cambio: se ocultan (no en IFC, que tiene su propio reemplazo)
  restaurar(map);
  if (op.ocultarMapa !== false && centros.length) {
    const geo = { type: 'MultiPoint', coordinates: centros };
    for (const capaId of ['edificios', 'santiago-prismas']) {
      if (!map.getLayer(capaId)) continue; const previo = map.getFilter(capaId) ?? null;
      try { map.setFilter(capaId, ['all', ['>', ['distance', geo], 0], ...(previo ? [previo] : [])] as any); ocultos.push({ capa: capaId, previo }); } catch { /* MapLibre sin `distance` */ }
    }
  }
  ponerVarianteRealce(map, variante);
}

export function ponerVarianteRealce(map: MLMap | undefined | null, v: 'A' | 'B') {
  variante = v; if (!map?.getLayer(CAPA)) return;
  try {
    map.setPaintProperty(CAPA, 'fill-extrusion-color', v === 'B' ? ['get', 'color'] : GRIS);
    // en «Antes» la obra nueva no existe; lo existente vuelve al gris del mapa
    map.setFilter(CAPA, v === 'B' ? ['==', ['get', 'k'], 'ed'] : ['all', ['==', ['get', 'k'], 'ed'], ['==', ['get', 'nuevo'], 0]]);
    map.setLayoutProperty(CAPA_SUELO, 'visibility', v === 'B' ? 'visible' : 'none');
  } catch { /* */ }
}

/** Cámara sobre lo intervenido (V5 #6): ≈250 m en Reestructurar, ≈300 m en Armar, el edificio en Optimizar. */
export function encuadrarPropuesta(map: MLMap, escena: EscenaNeteo, modo: ModoNeteo, animar = true): boolean {
  const f = aLonLat(escena); const pts: P[] = [];
  for (const e of escena.edificios ?? []) if (intervenido(e)) for (const q of e.huella?.[0] ?? []) pts.push(f(q as P));
  for (const v of (escena.vegetacion ?? []) as any[]) if (!v.existente && v.pos) pts.push(f(v.pos));
  if (!pts.length) return false;
  // centro = media de lo intervenido (donde se concentra), extensión = percentiles 10-90 para que un árbol suelto no aleje la cámara
  const xs = pts.map((p) => p[0]).sort((a, b) => a - b), ys = pts.map((p) => p[1]).sort((a, b) => a - b);
  const q = (a: number[], t: number) => a[Math.min(a.length - 1, Math.floor(a.length * t))];
  const bb: [P, P] = [[q(xs, 0.1), q(ys, 0.1)], [q(xs, 0.9), q(ys, 0.9)]];
  const panel = document.getElementById('info-panel')?.getBoundingClientRect();
  const der = panel && panel.left > innerWidth / 2 ? innerWidth - panel.left + 40 : 60, izq = panel && panel.left <= innerWidth / 2 ? panel.right + 40 : 60;
  const bearing = map.getBearing();
  const cam = map.cameraForBounds(bb, { padding: { top: 110, bottom: 150, left: izq, right: der }, bearing });
  const [zMin, zMax, pitch] = modo === 'armar' ? [16.6, 17.4, 55] : modo === 'optimizar' ? [17.6, 18.4, 60] : [17.0, 17.8, 60];
  const zoom = Math.min(zMax, Math.max(zMin, (cam?.zoom ?? zMin) - 0.2));
  // con el panel a un lado, el centro visual se corre: se usa el centro de la cámara ajustada a los bordes
  const center = cam?.center ?? [(bb[0][0] + bb[1][0]) / 2, (bb[0][1] + bb[1][1]) / 2];
  const dest = { center, zoom, pitch, bearing } as any;
  if (animar) map.easeTo({ ...dest, duration: 1600, essential: true }); else map.jumpTo(dest);
  return true;
}
