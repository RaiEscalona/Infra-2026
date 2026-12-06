// NETEO · calibración de lo intervenido contra lo que se VE (F3, pedido de Jean "techos volando").
// Las losas, la FV y las fachadas se dibujaban con la altura y la huella del dato (sector 2050 / Overture), no con las del
// edificio que se ve: con el Fotorrealista encendido quedaban flotando sobre las torres reales o salían como aleros gigantes.
//
// Para cada edificio intervenido se mide la altura real en varios puntos de su huella:
//  - Fotorrealista encendido: raycast vertical sobre la malla (techo) menos el suelo real alrededor (percentil bajo a 5 m afuera).
//  - Fotorrealista apagado: la altura del extruido del mapa (misma fuente y expresión que la capa `edificios`).
// Con la mediana se dibuja la losa. Si la medición no es confiable (malla gruesa o cargando, pocos impactos, techo disperso,
// diferencia con el dato > 30 % o > 8 m con la malla, o el borde de la losa cae fuera del techo real incluso retranqueado 2,5 m),
// el edificio pasa a modo "estimado" (doc 18 §4.5 de Grass: el plan nunca pierde un objeto en silencio): la losa y las fachadas se
// dibujan a la altura del dato, recortada a la medida si el techo dibujado quedaría por sobre lo que se ve, con el contorno lila en
// el suelo y una etiqueta «altura no verificada contra la malla» con lo que se hizo y el motivo.
import type { Map as MLMap } from 'maplibre-gl';
import type { EscenaNeteo, EdificioNeteo, P } from './motor/tipos';
import { limpiarAnillo, desplazar, centroide, dentro, areaFirmada } from './vegetacion';

export type ModoCalib = 'malla' | 'mapa';
export interface InformeEdificio {
  id: string; modo: ModoCalib; hDato: number; hRef: number | null; hDibujada: number | null; inset: number | null;
  contorno: boolean; estimado: boolean; motivo: string; /** ENC: cota (y) del suelo real alrededor en el marco local de la malla al medir */ sueloY?: number; queSeHizo: string; muestras: number; validas: number; aleroMax_m: number | null; centro: [number, number];
}
export interface Calibracion { escena: EscenaNeteo; informe: InformeEdificio[]; modo: ModoCalib; lista: boolean; clave: string; /** FIN: hay edificios dibujados al dato sin medir (malla pendiente): reintentar */ remedir?: boolean }

const INSETS = [0.3, 0.8, 1.5, 2.5];
const TOL = 2.0;   // m: un punto del techo "es el mismo techo" si está a ±2 m de la mediana

export const intervenido = (e: EdificioNeteo) => (e.techo?.tipo && e.techo.tipo !== 'plano') || (e.fachadas?.length ?? 0) > 0 || !!e.foco;

/** Puntos interiores (grilla dentro de la huella retranqueada 1 m) + el centroide; como máximo ~24. */
function interiores(a: P[]): P[] {
  const r = desplazar(a, -1.0); const base = r.length >= 3 && Math.abs(areaFirmada(r)) > 4 ? r : a;
  let minx = Infinity, maxx = -Infinity, miny = Infinity, maxy = -Infinity;
  for (const q of base) { minx = Math.min(minx, q[0]); maxx = Math.max(maxx, q[0]); miny = Math.min(miny, q[1]); maxy = Math.max(maxy, q[1]); }
  const paso = Math.max(1.5, Math.sqrt(((maxx - minx) * (maxy - miny)) / 30));
  const out: P[] = [];
  for (let y = miny + paso / 2; y < maxy; y += paso) for (let x = minx + paso / 2; x < maxx; x += paso) if (dentro([x, y], base)) out.push([x, y]);
  const c = centroide(base); if (dentro(c, base)) out.push(c);
  if (out.length > 24) { const k = out.length / 24; return Array.from({ length: 24 }, (_, i) => out[Math.floor(i * k)]); }
  return out;
}
/** Puntos sobre un anillo, cada ~2 m (máx. 40). */
function borde(a: P[]): P[] {
  const out: P[] = []; let per = 0;
  for (let i = 0; i < a.length; i++) { const A = a[i], B = a[(i + 1) % a.length]; per += Math.hypot(B[0] - A[0], B[1] - A[1]); }
  const paso = Math.max(2, per / 40);
  for (let i = 0; i < a.length; i++) {
    const A = a[i], B = a[(i + 1) % a.length]; const L = Math.hypot(B[0] - A[0], B[1] - A[1]);
    for (let s = 0; s < L; s += paso) out.push([A[0] + ((B[0] - A[0]) * s) / L, A[1] + ((B[1] - A[1]) * s) / L]);
  }
  return out;
}
/** Qué se intervino en el edificio, en palabras (para la etiqueta del modo estimado). */
function queSeHizo(b: EdificioNeteo): string {
  const t: Record<string, string> = { verde: 'techo verde', biosolar: 'techo biosolar', fv: 'paneles solares', frio: 'techo frío', pv: 'paneles solares',
    techo_verde_nativo: 'techo verde', techo_parque: 'techo parque', techo_frio: 'techo frío', solar_pv: 'techo solar' };
  const partes: string[] = [];
  if (b.techo?.tipo && b.techo.tipo !== 'plano') partes.push(t[b.techo.tipo] ?? `techo ${String(b.techo.tipo).replace(/_/g, ' ')}`);
  const nf = b.fachadas?.length ?? 0; if (nf) partes.push(nf === 1 ? '1 fachada' : `${nf} fachadas`);
  return partes.join(' y ') || 'edificio en foco';
}
const mediana = (v: number[]) => { const s = [...v].sort((a, b) => a - b); return s.length ? s[Math.floor(s.length / 2)] : NaN; };
const pct = (v: number[], p: number) => { const s = [...v].sort((a, b) => a - b); return s.length ? s[Math.min(s.length - 1, Math.floor(s.length * p))] : NaN; };

/** Altura del extruido del mapa en un lon/lat (null = no hay edificio del mapa ahí). */
function muestreadorMapa(map: MLMap, bbox: [number, number, number, number]): ((ll: [number, number]) => number | null) | null {
  let capa: any; try { capa = map.getLayer('edificios'); } catch { return null; }
  if (!capa) return null;
  let feats: any[] = [];
  try { feats = map.querySourceFeatures(capa.source, { sourceLayer: capa.sourceLayer }); } catch { return null; }
  const polis: { r: [number, number][]; h: number; b: number[] }[] = [];
  const hDe = (p: any) => Number(p?.render_height ?? p?.height ?? (p?.num_floors ? p.num_floors * 3.2 : 6.4)) || 6.4;
  for (const f of feats) {
    const g = f.geometry; if (!g) continue;
    const anillos: [number, number][][] = g.type === 'Polygon' ? [g.coordinates[0]] : g.type === 'MultiPolygon' ? g.coordinates.map((p: any) => p[0]) : [];
    for (const r of anillos) {
      let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity;
      for (const [x, y] of r) { a = Math.min(a, x); b = Math.min(b, y); c = Math.max(c, x); d = Math.max(d, y); }
      if (c < bbox[0] || a > bbox[2] || d < bbox[1] || b > bbox[3]) continue;
      polis.push({ r, h: hDe(f.properties), b: [a, b, c, d] });
    }
  }
  return (ll) => {
    let h: number | null = null;
    for (const p of polis) if (ll[0] >= p.b[0] && ll[0] <= p.b[2] && ll[1] >= p.b[1] && ll[1] <= p.b[3] && dentro(ll as P, p.r as P[])) h = Math.max(h ?? 0, p.h);
    return h;
  };
}

/** Mediana de la altura del techo medida sobre la malla (m sobre el suelo real), o null si hay pocos impactos o el techo es disperso. */
/** Lleva fachadas e intervenciones del plan de la altura del dato (h0) a la medida (h): lo que llegaba al techo sigue llegando al
 *  techo (sube o baja con él) y nada queda por encima. */
function ajustarAlturas(b: EdificioNeteo, h0: number, h: number) {
  const tope = (z: number) => (z >= h0 - 0.5 ? h + (z - h0) : Math.min(z, h));
  for (const f of b.fachadas ?? []) { if (typeof f.z_hasta === 'number') f.z_hasta = h > h0 ? tope(f.z_hasta) : Math.min(f.z_hasta, h); if (typeof f.z_desde === 'number') f.z_desde = Math.min(f.z_desde, Math.max(0, h - 1)); }
  for (const it of ((b as any).intervenciones ?? []) as any[]) if (Array.isArray(it?.z) && it.z.length === 2) it.z = [Math.min(tope(it.z[0]), h), tope(it.z[1])];
}
let sueloMedido: number | null = null;
function medirMalla(fr: any, a: P[], aLonLat: (x: number, y: number) => [number, number]): number | null {
  try {
    const loc = (q: P) => fr.local(aLonLat(q[0], q[1])) as [number, number];
    const suelos: number[] = [];
    for (const d of [5, 10, 18]) for (const q of borde(desplazar(a, d))) { const [x, z] = loc(q); const y = fr.alturaEn(x, z, 'techo'); if (y != null) suelos.push(y); }
    if (suelos.length < 4) return null;
    const g = pct(suelos, 0.15); sueloMedido = g;   // mismo criterio que la calibración completa (anillos 5/10/18 m, p15)
    const pts = interiores(a); const hs: number[] = [];
    for (const q of pts) { const [x, z] = loc(q); const y = fr.alturaEn(x, z, 'techo'); if (y != null) hs.push(y - g); }
    const altos = hs.filter((h) => h > 2.5);
    if (altos.length < Math.max(3, pts.length * 0.3)) return null;
    // p70 de los impactos altos (mismo criterio que la selección 3D): con un techo con niveles queda sobre casi todo
    return pct(altos, 0.7);
  } catch { return null; }
}

/**
 * Devuelve una copia de la escena con las alturas y huellas de lo intervenido ajustadas a lo que se ve, y un informe por edificio.
 * `fr`: el Fotorreal ya creado (o null). `malla`: true si el modo Fotorrealista está encendido.
 */
export function calibrarEscena(map: MLMap, escena: EscenaNeteo, aLonLat: (x: number, y: number) => [number, number], fr: any | null, malla: boolean): Calibracion {
  const e: EscenaNeteo = JSON.parse(JSON.stringify(escena));
  const modo: ModoCalib = malla ? 'malla' : 'mapa';
  const informe: InformeEdificio[] = [];
  // ¿la malla está lista y nítida? si no, todo lo intervenido queda en contorno y se recalibra después
  let lista = true, motivoGlobal = '';
  if (malla) {
    if (!fr) { lista = false; motivoGlobal = 'malla aún no creada'; }
    else {
      const c = fr.calidad?.();
      // DEMO (06-12): con la malla nítida a la vista se mide aunque siga bajando teselas lejanas (el streaming de Google no
      // termina nunca con la cámara quieta: el edificio quedaba para siempre en «estimado» con el contorno lila)
      const nitida = !!c && c.visibles > 0 && c.sseP95 <= 2 * c.errorTarget;
      if (fr.cargando?.() && !nitida) { lista = false; motivoGlobal = 'malla cargando'; }
      else if (c && !(c.visibles > 0 && c.sseP95 <= 2 * c.errorTarget)) { lista = false; motivoGlobal = 'malla no nítida'; }
    }
  }
  let mapaEn: ((ll: [number, number]) => number | null) | null = null;
  if (!malla) {
    let w = Infinity, s = Infinity, E = -Infinity, n = -Infinity;
    for (const b of e.edificios) if (intervenido(b)) for (const q of b.huella?.[0] ?? []) { const [lo, la] = aLonLat(q[0], q[1]); w = Math.min(w, lo); s = Math.min(s, la); E = Math.max(E, lo); n = Math.max(n, la); }
    if (Number.isFinite(w)) mapaEn = muestreadorMapa(map, [w - 0.001, s - 0.001, E + 0.001, n + 0.001]);
    if (!mapaEn) { lista = false; motivoGlobal = 'capa de edificios del mapa no disponible'; }
  }
  /** Modo estimado (antes "contorno"): no se borra nada. Altura = la del dato, recortada a la medida (hMed) si el dato queda por
   *  sobre ella; fachadas recortadas a esa altura; contorno lila y etiqueta visibles. */
  const aContorno = (b: EdificioNeteo, inf: InformeEdificio, motivo: string, hMed?: number | null) => {
    // INM (Jean, 06-12): si la medición sobre la malla (la misma de la selección 3D) difiere del dato, GANA LA MEDICIÓN, también
    // hacia arriba: con el dato (25 m) en una torre de 45 m la piel y el techo FV quedaban a media altura, dentro de la torre.
    const h = hMed != null && Number.isFinite(hMed) && hMed >= 2.5 && Math.abs(hMed - b.altura_m) > 0.5 ? +hMed.toFixed(2) : b.altura_m;
    const h0 = b.altura_m; (b as any)._contorno = true; (b as any)._estimado = true; b.altura_m = h;
    ajustarAlturas(b, h0, h);
    inf.contorno = true; inf.estimado = true; inf.hDibujada = h;
    inf.motivo = motivo + (h < inf.hDato ? ` · recortado a ${h.toFixed(1)} m (medido)` : ` · dibujado a ${h.toFixed(1)} m (dato)`);
  };
  for (const b of e.edificios) {
    if (!intervenido(b) || !b.huella?.[0] || b.huella[0].length < 3 || b.volumen || b.nuevo) continue;
    const a = limpiarAnillo(b.huella[0]); if (a.length < 3) continue;
    const inf: InformeEdificio = { id: b.id, modo, hDato: b.altura_m, hRef: null, hDibujada: null, inset: null, contorno: false, estimado: false, motivo: '', queSeHizo: queSeHizo(b), muestras: 0, validas: 0, aleroMax_m: null, centro: (() => { const c = centroide(a); return aLonLat(c[0], c[1]); })() };
    informe.push(inf);
    if (!lista) {
      // FIN: con la malla aún "cargando" o sin nitidez igual se intenta medir (el mismo raycast que usa la selección 3D). Si la
      // medida es confiable el edificio sigue en modo estimado, pero recortado a lo que se ve: sin techos ni bloques por encima.
      sueloMedido = null;
      const hM = malla && fr ? medirMalla(fr, a, aLonLat) : null;
      if (hM != null) { inf.hRef = +hM.toFixed(2); }
      // también en modo estimado la escena se apoya en el suelo medido (sin él, el marco de la malla quedaba a la cota 0)
      const sm = sueloMedido as number | null; if (sm != null) inf.sueloY = +sm.toFixed(2);
      aContorno(b, inf, motivoGlobal, hM);
      continue;
    }
    // muestreador de altura (m sobre el suelo) en coordenadas locales de la escena
    let hEn: (q: P) => number | null;
    if (malla) {
      const loc = (q: P) => fr.local(aLonLat(q[0], q[1])) as [number, number];
      const suelos: number[] = [];
      // Jean (06-12, «la intervención quedó encima del edificio»): en manzanas densas el anillo a 5 m cae casi entero sobre los
      // techos vecinos y el p15 daba la cota de un techo como suelo. Se mide en anillos a 5, 10 y 18 m y se toma el p15 del conjunto: basta
      // que unos pocos rayos lleguen a la calle o al patio para tener el suelo real.
      for (const d of [5, 10, 18]) for (const q of borde(desplazar(a, d))) { const [x, z] = loc(q); const y = fr.alturaEn(x, z, 'techo'); if (y != null) suelos.push(y); }
      if (suelos.length < 4) { aContorno(b, inf, 'sin suelo real alrededor'); continue; }
      const g = pct(suelos, 0.15); inf.sueloY = +g.toFixed(2);
      hEn = (q) => { const [x, z] = loc(q); const y = fr.alturaEn(x, z, 'techo'); return y == null ? null : y - g; };
    } else hEn = (q) => mapaEn!(aLonLat(q[0], q[1]));
    const pts = interiores(a); const hs = pts.map(hEn).filter((h): h is number => h != null);
    inf.muestras = pts.length; inf.validas = hs.length;
    if (hs.length < Math.max(3, pts.length * 0.6)) { aContorno(b, inf, `pocos impactos (${hs.length}/${pts.length})`, hs.length >= 3 ? mediana(hs) : null); continue; }
    const m = mediana(hs); inf.hRef = +m.toFixed(2);
    const dentroTol = hs.filter((h) => Math.abs(h - m) <= TOL).length / hs.length;
    if (m < 2.5) { aContorno(b, inf, `sin edificio medible (${m.toFixed(1)} m)`); continue; }
    if (dentroTol < 0.7) { aContorno(b, inf, `techo disperso (${Math.round(dentroTol * 100)} % a ±${TOL} m): la huella del dato no calza con un solo edificio`, m); continue; }
    if (malla) { const d = Math.abs(m - b.altura_m); if (d > 8 || d > 0.3 * b.altura_m) { const hS = medirMalla(fr, a, aLonLat) ?? m; aContorno(b, inf, `la malla mide ${hS.toFixed(1)} m y el dato ${b.altura_m.toFixed(1)} m`, hS); continue; } }
    // retranqueo mínimo para que el borde de la losa quede sobre el techo real (sin aleros)
    let inset: number | null = null; let alero = 0;
    for (const d of INSETS) {
      const r = desplazar(a, -d); if (r.length < 3 || Math.abs(areaFirmada(r)) < 6) break;
      const bs = borde(r); const fuera = bs.filter((q) => { const h = hEn(q); return h == null || Math.abs(h - m) > TOL; });
      if (fuera.length <= Math.floor(bs.length * 0.03)) { inset = d; break; }
      alero = d;
    }
    if (inset == null) { aContorno(b, inf, 'el borde del techo real no calza con la huella (alero > 2,5 m)', m); inf.aleroMax_m = alero; continue; }
    inf.inset = inset; inf.aleroMax_m = 0;
    const h = +m.toFixed(2); const h0 = b.altura_m; b.altura_m = h; inf.hDibujada = h;
    ajustarAlturas(b, h0, h);
    if (inset > 0.3) {
      b.huella = [desplazar(b.huella[0], -(inset - 0.3))];
      if (inset > 0.8) { b.fachadas = []; (b as any)._sinPiel = true; inf.motivo = `retranqueo ${inset} m: sin fachadas (la huella del dato no calza con la fachada real)`; }
      else inf.motivo = `retranqueo ${inset} m`;
    } else inf.motivo = 'calza';
  }
  const clave = `${modo}:${lista ? 'ok' : 'pend'}`;
  const remedir = malla && !lista && informe.some((i) => i.estimado && i.hRef == null);
  return { escena: e, informe, modo, lista, clave, remedir };
}

/** Contorno resaltado en el suelo (cinta de 0,8 m hacia adentro) para los edificios que no se pudieron calibrar. */
export function contornos(THREE: any, escena: EscenaNeteo, aMundo: (x: number, y: number) => number[]): any {
  const p: number[] = [];
  for (const b of escena.edificios) {
    if (!(b as any)._contorno) continue;
    const a = limpiarAnillo(b.huella[0]); if (a.length < 3) continue;
    const ad = desplazar(a, -0.8);
    for (let i = 0; i < a.length; i++) {
      const j = (i + 1) % a.length;
      const A = aMundo(a[i][0], a[i][1]), B = aMundo(a[j][0], a[j][1]), C = aMundo(ad[j][0], ad[j][1]), D = aMundo(ad[i][0], ad[i][1]);
      for (const Q of [A, B, C, A, C, D]) p.push(Q[0], Q[1] + 0.25, Q[2]);
    }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  const mat = new THREE.MeshBasicMaterial({ color: '#b48cff', transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false });
  mat.polygonOffset = true; mat.polygonOffsetFactor = -4; mat.polygonOffsetUnits = -4;
  const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.name = 'neteo-contornos'; m.visible = p.length > 0;
  const hay = p.length > 0;
  return {
    objetos: [m], duracion: 0,
    ponerT() { /* sin animación */ },
    ponerVariante(v: 'A' | 'B') { m.visible = hay && v === 'B'; },
    ponerMostrar(f: number) { mat.opacity = 0.9 * f; m.visible = hay && f > 0.02; },
    liberar() { g.dispose(); mat.dispose(); },
  };
}


/** Etiquetas «altura no verificada» sobre los edificios en modo estimado (marcadores HTML de MapLibre). Devuelve quitar(). */
export function etiquetasEstimado(map: MLMap, informe: InformeEdificio[], Marker: any): () => void {
  const ms: any[] = [];
  for (const inf of informe) {
    if (!inf.estimado) continue;
    const el = document.createElement('div');
    el.className = 'neteo-estimado';
    // V5 #2: marca discreta (un «≈» de 16 px) con el detalle en el tooltip; antes eran hasta 6 rótulos de texto amontonados
    el.style.cssText = 'font:600 11px/16px system-ui,sans-serif;color:#4b3a99;background:rgba(237,231,255,.85);border:1px solid rgba(139,108,255,.7);border-radius:50%;width:16px;height:16px;text-align:center;pointer-events:auto;cursor:help;box-shadow:0 1px 2px rgba(0,0,0,.2)';
    el.textContent = '≈';
    el.setAttribute('role', 'img');
    el.setAttribute('aria-label', 'Dibujo aproximado');
    el.title = `Dibujo aproximado (${inf.queSeHizo}): ${inf.motivo}. El costo y el efecto ya están contados en el plan.`;
    try { ms.push(new Marker({ element: el, anchor: 'bottom' }).setLngLat(inf.centro).addTo(map)); } catch { /* mapa sin DOM */ }
  }
  return () => { for (const m of ms) try { m.remove(); } catch { /* */ } };
}
