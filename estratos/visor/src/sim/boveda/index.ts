// Bóveda + Luz que delata: la luz nocturna de Chile (2014→2040) como relieve ámbar, su brillo de cielo sobre los observatorios
// (Walker 1977) contra el umbral IAU del 10 %, recambio DS 1 priorizado y la luz por habitante frente a indicadores sociales.
import maplibregl, { type GeoJSONSource, type Map as MLMap } from 'maplibre-gl';
import type { ModuloSim, Contexto, Seleccion, Lectura } from '../contrato';
import * as turf from '../../geo';
import { esc } from '../../datalayers';
import { ponerCartel, quitarCartel, marcarSeleccion, quitarMarca, modoAnalisis, nombreSel, centrarEn } from '../_f5a/vista';
import { Modelo, IAU, ANIO_MEDIDO, emision, avanceRecambio, type Celda, type Sitio, type Comuna, type Recambio } from './modelo';

const AMBAR = '#fbbf24', LILA = '#a78bfa';
const EMPTY: GeoJSON.FeatureCollection = { type: 'FeatureCollection', features: [] };
const CAPAS = ['bov-glow', 'bov-luz', 'bov-hex', 'bov-hex-l', 'bov-sel-l', 'bov-domos', 'bov-domos-l', 'bov-obs-haz', 'bov-obs-iau', 'bov-obs-lbl'];
const NUCLEO_OBS = ['obs-beam', 'obs-dot', 'obs-lbl'];
const nf = (n: number, d = 1) => (Number.isFinite(n) ? n.toLocaleString('es-CL', { maximumFractionDigits: d, minimumFractionDigits: d }) : '–');

interface Meta {
  crec_nacional_pct_2014_2024: number; tend_nacional_pct_anio: number; hab_eq_por_dn: number; pix_saturados_2024: number;
  calibracion_gan: { n_mediciones_sqm: number; spearman_modelo_vs_sqm: number; p_valor: number; C_mediana_obs_sobre_modelo: number; C_iqr: [number, number];
    n_cielo_oscuro_Imod_lt_1: number; spearman_cielo_oscuro: number | null; p_cielo_oscuro: number | null; anios: [number, number] };
  luz_vs_poblacion: { pendiente_log_log: number; r2: number; n: number; spearman_residuo_vs_pobreza: number; p_residuo_pobreza: number;
    spearman_luzhab_pobreza_urbanas: number; p_urbanas: number; n_urbanas: number };
  correlaciones: { var: string; nombre: string; fuente: string; n: number; transformacion_y: string; pearson_r_log_luz: number; p_pearson: number; r2: number; spearman_rho: number; p_spearman: number }[];
}

const S: {
  m?: Modelo; celdasFC?: GeoJSON.FeatureCollection; comunas: Comuna[]; meta?: Meta; anio: number; activo: boolean;
  rec: Recambio; sitioSel: string; varSel: string; el?: HTMLElement; ctx?: Contexto; nucleoObs: Record<string, string>;
  sel?: Seleccion; region: boolean; vistaPrevia?: { center: [number, number]; zoom: number; pitch: number; bearing: number };
} = { region: false, comunas: [], anio: 2024, activo: false, rec: { on: false, fraccion: 0.2, reduccion: 0.5, prioridad: 'aporte' }, sitioSel: 'pachon',
  varSel: 'ingresos_propios_permanentes_per_capita_2024_mclp', nucleoObs: {} };

// ---------------------------------------------------------------- expresiones de estilo
// rampa de luz por celda (Σ DN de la celda; 1 DN = 12,2 hab-eq): mismos cortes en el mapa, el cartel y el tooltip
const RAMPA_DN: [number, string][] = [[0, '#2a1404'], [600, '#78350f'], [3000, '#b45309'], [9000, '#f59e0b'], [17000, AMBAR], [30000, '#fef3c7']];
const kHab = () => S.meta?.hab_eq_por_dn ?? 12.2;
const milesHab = (dn: number) => nf((dn * kHab()) / 1000, 0);
const rampaExpr = (E: any) => ['interpolate', ['linear'], E, ...RAMPA_DN.flat()];
function eCelda(p: any, anio: number): number {
  if (anio <= ANIO_MEDIDO) return p[`e${String(Math.max(2014, anio)).slice(2)}`] ?? 0;
  return (p.e24 ?? 0) * Math.max(0, 1 + (p.g ?? 0) * (anio - ANIO_MEDIDO));
}
/** Celda hexagonal (~3 km) que contiene el punto: en una grilla hexagonal es la de centro más cercano (los hexágonos se dibujan
 *  al 93 % y dejan una franja entre ellos; por eso no se usa punto-en-polígono). Radio real ≈ 3300 m Mercator · cos(lat). */
function celdaEn(pt: [number, number]): any | null {
  if (!S.celdasFC) return null;
  const rMax = 3.3 * Math.cos((pt[1] * Math.PI) / 180) * 1.02;
  let best: any = null, bd = Infinity;
  for (const f of S.celdasFC.features) {
    const q = f.properties as any; if (Math.abs(q.x - pt[0]) > 0.06 || Math.abs(q.y - pt[1]) > 0.06) continue;
    const d = turf.distance(pt, [q.x, q.y]); if (d < bd) { bd = d; best = f; }
  }
  return bd <= rMax ? best : null;
}
/** Lectura de la celda para el cartel, el pin, el tooltip y el panel. */
function infoCelda(p: any, anio: number) {
  const e = eCelda(p, anio);
  const crec = p.e14 > 0 ? (p.e24 / p.e14 - 1) * 100 : NaN;
  const saturada = p.e24 >= 15000 && Math.abs(crec) < 1;
  const crecTxt = saturada ? 'saturado: el satélite ya marca el máximo (DN 63) desde 2014' : Number.isFinite(crec) ? `${crec >= 0 ? '+' : ''}${nf(crec, 0)} % desde 2014` : 'sin luz en 2014';
  return { e, hab: milesHab(e), crec, saturada, crecTxt, crecCorto: saturada ? 'saturado (DN 63)' : Number.isFinite(crec) ? `${crec >= 0 ? '+' : ''}${nf(crec, 0)} % vs 2014` : 'nueva' };
}
function exprE(anio: number): any {
  const base = anio <= ANIO_MEDIDO ? ['get', `e${String(Math.max(2014, anio)).slice(2)}`]
    : ['*', ['get', 'e24'], ['max', 0, ['+', 1, ['*', ['get', 'g'], anio - ANIO_MEDIDO]]]];
  const f = S.rec.on ? S.rec.reduccion * avanceRecambio(anio) : 0;
  return f ? ['*', base, ['case', ['==', ['get', 'r'], 1], 1 - f, 1]] : base;
}

function pintarAnio(map: MLMap) {
  const E = exprE(S.anio);
  if (map.getLayer('bov-luz')) {
    map.setPaintProperty('bov-luz', 'fill-extrusion-height', ['interpolate', ['linear'], ['zoom'], 3, ['*', E, 7], 5, ['*', E, 3], 7, ['*', E, 1.2], 10, ['*', E, 0.35]]);
    map.setPaintProperty('bov-luz', 'fill-extrusion-color', rampaExpr(E));
    if (map.getLayer('bov-hex')) map.setPaintProperty('bov-hex', 'fill-color', rampaExpr(E));
    map.setPaintProperty('bov-glow', 'heatmap-weight', ['interpolate', ['linear'], E, 0, 0, 30000, 1]);
  }
  domos(map); observatorios(map); mapaSel();
}

// ---------------------------------------------------------------- selección: celda resaltada, pin y cartel en el mapa
function mapaSel() {
  const map = S.ctx?.map; if (!map || !S.activo) return;
  const cel = S.sel ? celdaEn(S.sel.punto) : null;
  (map.getSource('bov-sel') as GeoJSONSource | undefined)?.setData(cel ? turf.featureCollection([cel]) as any : EMPTY);
  let selHtml = '';
  if (S.sel) {
    const nom = nombreSel(S.sel);
    if (cel) {
      const i = infoCelda(cel.properties, S.anio);
      marcarSeleccion('boveda', map, S.sel.punto, `<b>${esc(nom)}</b> · ${i.hab} mil hab-eq · ${esc(i.crecCorto)}`);
      selHtml = `<b>${esc(nom)}</b>: su celda emite la luz de <b>${i.hab} mil</b> habitantes-equivalentes (${S.anio}) · ${esc(i.crecTxt)}.`;
    } else {
      marcarSeleccion('boveda', map, S.sel.punto, `<b>${esc(nom)}</b> · sin luz medida`);
      selHtml = `<b>${esc(nom)}</b>: el satélite no ve luz artificial aquí (menos de DN 10).`;
    }
  } else { quitarMarca('boveda'); selHtml = 'Haz clic en el mapa para ver la luz de un punto.'; }
  selHtml += S.region ? '' : '<br><button type="button" data-region>Ver la región: luz hacia los observatorios ↗</button>';
  const a = S.anio;
  ponerCartel('boveda', {
    titulo: 'Bóveda · luz que delata',
    linea: S.region ? 'Vista regional: el halo de cada ciudad (círculo punteado) y el brillo que llega a cada observatorio.'
      : 'Cada hexágono (~3 km) es la luz que esa parte de la ciudad emite de noche, medida por satélite. Más cerca que z13,5 toda la pantalla cabría en una sola celda: la vista se queda a esta distancia para comparar tu celda con sus vecinas.',
    rampa: { titulo: `Luz emitida por celda, ${a} (miles de habitantes-equivalentes)`, colores: RAMPA_DN.map((x) => x[1]), marcas: ['0', milesHab(3000), milesHab(9000), milesHab(17000), `≥ ${milesHab(30000)}`] },
    leyenda: S.sel ? [{ color: '#c4b5fd', texto: 'celda de tu selección', forma: 'linea' }] : undefined,
  }, selHtml, S.region ? volverASel : undefined);
  const b = document.querySelector<HTMLButtonElement>('#leyenda-sim [data-region]'); if (b) b.onclick = verRegion;
}
// F9: a z16 toda la pantalla cae en una sola celda de 3 km y no se ve el gradiente. Mientras Bóveda está activa el zoom
// máximo queda en z13,5 (se ven varias celdas); al salir vuelve el límite que tenía el mapa.
const Z_MAX = 13.5; let maxAntes: number | null = null;
function limitarZoom(map: MLMap, on: boolean) {
  if (on) {
    if (maxAntes === null) maxAntes = map.getMaxZoom();
    const fijar = () => { if (S.activo && maxAntes !== null) map.setMaxZoom(Z_MAX); };
    if (map.getZoom() > Z_MAX + 0.05) { map.easeTo({ zoom: Z_MAX, center: S.sel?.punto ?? map.getCenter(), duration: 900 }); setTimeout(fijar, 950); } else fijar();
  } else if (maxAntes !== null) { map.setMaxZoom(maxAntes); maxAntes = null; }
}
const vistaDe = (map: MLMap) => { const c = map.getCenter(); return { center: [c.lng, c.lat] as [number, number], zoom: map.getZoom(), pitch: map.getPitch(), bearing: map.getBearing() }; };
function irRegional(destino: { center: [number, number]; zoom: number; pitch: number; bearing: number }) {
  const map = S.ctx?.map; if (!map) return;
  if (!S.region) S.vistaPrevia = vistaDe(map);
  S.region = true; mapaSel();
  map.flyTo({ ...destino, duration: 2000 });
}
/** Dato regional explícito: de Santiago a los observatorios de Coquimbo, con la selección marcada por el pin. */
function verRegion() { irRegional({ center: [-70.75, -32.0], zoom: 6.2, pitch: 40, bearing: 0 }); }
function volverASel() {
  const map = S.ctx?.map; if (!map) return;
  S.region = false;
  // siempre de vuelta SOBRE la selección (con el zoom y el ángulo que el usuario tenía, acotados a la escala de barrio)
  const pv = S.vistaPrevia;
  const v = S.sel ? { center: S.sel.punto, zoom: Math.min(Z_MAX, Math.max(11, pv?.zoom ?? Z_MAX)), pitch: pv?.pitch ?? 45, bearing: pv?.bearing ?? 0 } : pv;
  if (v) map.flyTo({ ...v, duration: 1600 });
  mapaSel();
}

/** Domos: radio a partir del cual la ciudad sola deja de subir el cielo más de 10 % (Walker calibrado: C·0,01·P·R^-2,5 = 0,1 → R = (0,1·C·P)^0,4 km). */
function domos(map: MLMap) {
  const feats: any[] = []; const lines: any[] = [];
  for (const c of S.comunas) {
    const P = habEqComuna(c, S.anio); if (P < 25000) continue;
    const R = (0.1 * (S.m?.C ?? 1) * P) ** 0.4; const H = R * 1000 * 0.55; const N = 7;
    for (let k = 0; k < N; k++) {
      const r = R * (1 - k / N); const h = H * Math.sqrt(1 - (r / R) ** 2) + H * 0.04;
      feats.push(turf.circle([c.lon, c.lat], r, { steps: 56, properties: { h, nombre: c.comuna } }));
    }
    lines.push({ ...turf.circle([c.lon, c.lat], R, { steps: 72 }), properties: { nombre: c.comuna, R } });
  }
  (map.getSource('bov-domos') as GeoJSONSource)?.setData(turf.featureCollection([...feats, ...lines.map((l) => ({ ...l, properties: { ...l.properties, linea: 1 } }))]) as any);
}

function habEqComuna(c: Comuna, anio: number) {
  const k = S.meta?.hab_eq_por_dn ?? 5;
  if (anio <= ANIO_MEDIDO) return (c.sol[String(Math.max(2014, anio))] ?? 0) * k;
  return c.hab_eq_2024 * Math.max(0, 1 + (c.tend_pct_anio / 100) * (anio - ANIO_MEDIDO));
}

function observatorios(map: MLMap) {
  if (!S.m) return;
  const haz: any[] = []; const iau: any[] = []; const pts: any[] = [];
  for (const s of S.m.sitios.filter((x) => x.profesional)) {
    const pct = S.m.brilloSitio(s.id, S.anio, S.rec);
    const h = Math.max(25000, pct * 9000);
    haz.push(turf.circle([s.lon, s.lat], 5, { steps: 32, properties: { pct, h } }));
    iau.push(turf.circle([s.lon, s.lat], 8.5, { steps: 40, properties: { b: IAU * 9000, h: IAU * 9000 + 2500 } }));
    pts.push(turf.point([s.lon, s.lat], { t: `${s.nombre}\n${nf(pct)} % del natural · IAU ${IAU} %`, pct }));
  }
  (map.getSource('bov-obs') as GeoJSONSource)?.setData(turf.featureCollection([...haz, ...iau.map((f) => ({ ...f, properties: { ...f.properties, iau: 1 } }))]) as any);
  (map.getSource('bov-obs-pt') as GeoJSONSource)?.setData(turf.featureCollection(pts) as any);
}

function marcarRecambio(map: MLMap) {
  if (!S.m || !S.celdasFC) return;
  S.m.priorizar(S.rec);
  S.celdasFC.features.forEach((f, i) => { (f.properties as any).r = S.m!.prioridad[i]; });
  (map.getSource('bov-celdas') as GeoJSONSource)?.setData(S.celdasFC as any);
}

// ---------------------------------------------------------------- panel
function svgSerie(s: Sitio): string {
  const m = S.m!; const W = 320, H = 130, L = 30, B = 18, T = 8;
  const anios = Array.from({ length: 27 }, (_, i) => 2014 + i);
  const base = anios.map((a) => m.brilloSitio(s.id, a));
  const rec = S.rec.on ? anios.map((a) => m.brilloSitio(s.id, a, S.rec)) : null;
  const ymax = Math.max(IAU * 1.4, ...base) * 1.08;
  const X = (a: number) => L + ((a - 2014) / 26) * (W - L - 6); const Y = (v: number) => T + (1 - v / ymax) * (H - T - B);
  const path = (vs: number[]) => vs.map((v, i) => `${i ? 'L' : 'M'}${X(anios[i]).toFixed(1)},${Y(v).toFixed(1)}`).join('');
  const med = path(base.slice(0, 11));
  let g = `<svg class="chart" viewBox="0 0 ${W} ${H}">`;
  for (const v of [0, ymax / 2, ymax]) g += `<text x="${L - 4}" y="${Y(v) + 3}" fill="#6b6878" font-size="8.5" text-anchor="end" font-family="IBM Plex Mono">${nf(v, 0)}</text>`;
  g += `<line x1="${L}" x2="${W - 6}" y1="${Y(IAU)}" y2="${Y(IAU)}" stroke="#fff" stroke-dasharray="4 3" stroke-opacity=".7"/>
    <text x="${W - 8}" y="${Y(IAU) - 3}" fill="#fff" font-size="8.5" text-anchor="end">IAU 10 %</text>
    <rect x="${X(2024)}" y="${T}" width="${X(2040) - X(2024)}" height="${H - T - B}" fill="${LILA}" opacity=".05"/>
    <text x="${X(2032)}" y="${T + 9}" fill="#6b6878" font-size="8" text-anchor="middle">proyección (tendencia)</text>
    <path d="${med}" fill="none" stroke="${AMBAR}" stroke-width="2"/>
    <path d="${path(base).replace(/^(M[^L]*)(L[^L]*){10}/, (_m, _a) => `M${X(2024).toFixed(1)},${Y(base[10]).toFixed(1)}`)}" fill="none" stroke="${AMBAR}" stroke-width="1.6" stroke-dasharray="4 3"/>`;
  if (rec) g += `<path d="${path(rec)}" fill="none" stroke="${LILA}" stroke-width="2"/>`;
  g += `<line x1="${X(S.anio)}" x2="${X(S.anio)}" y1="${T}" y2="${H - B}" stroke="${LILA}" stroke-opacity=".8"/>
    <circle cx="${X(S.anio)}" cy="${Y(m.brilloSitio(s.id, S.anio, S.rec))}" r="3.5" fill="#fff"/>`;
  for (const a of [2014, 2024, 2030, 2040]) g += `<text x="${X(a)}" y="${H - 5}" fill="#6b6878" font-size="8.5" text-anchor="middle" font-family="IBM Plex Mono">${a}</text>`;
  return g + '</svg>';
}

function svgScatter(): string {
  const meta = S.meta!; const v = S.varSel; const log = /ingresos_propios|densidad/.test(v);
  const pts = S.comunas.filter((c) => c.luz_hab && c.luz_hab > 0 && c[v] != null && (!log || c[v] > 0));
  if (!pts.length) return '';
  const xs = pts.map((c) => Math.log10(c.luz_hab!)); const ys = pts.map((c) => (log ? Math.log10(c[v]) : c[v]));
  const W = 320, H = 170, L = 34, B = 26, T = 6;
  const [x0, x1] = [Math.min(...xs), Math.max(...xs)], [y0, y1] = [Math.min(...ys), Math.max(...ys)];
  const X = (x: number) => L + ((x - x0) / (x1 - x0 || 1)) * (W - L - 6); const Y = (y: number) => T + (1 - (y - y0) / (y1 - y0 || 1)) * (H - T - B);
  // recta MCO (solo para dibujar la tendencia de los puntos mostrados)
  const n = xs.length, mx = xs.reduce((a, b) => a + b) / n, my = ys.reduce((a, b) => a + b) / n;
  const b = xs.reduce((a, x, i) => a + (x - mx) * (ys[i] - my), 0) / xs.reduce((a, x) => a + (x - mx) ** 2, 0); const a0 = my - b * mx;
  let g = `<svg class="chart" viewBox="0 0 ${W} ${H}">`;
  pts.forEach((c, i) => { g += `<circle cx="${X(xs[i]).toFixed(1)}" cy="${Y(ys[i]).toFixed(1)}" r="2.3" fill="${AMBAR}" opacity=".55"><title>${esc(c.comuna)}: ${nf(c.luz_hab!, 1)} DN/1000 hab · ${nf(c[v], 1)}</title></circle>`; });
  g += `<line x1="${X(x0)}" y1="${Y(a0 + b * x0)}" x2="${X(x1)}" y2="${Y(a0 + b * x1)}" stroke="${LILA}" stroke-width="1.5"/>`;
  g += `<text x="${(L + W) / 2}" y="${H - 4}" fill="#6b6878" font-size="8.5" text-anchor="middle">luz por habitante (log₁₀ DN·1000/hab, 2024)</text>`;
  g += `<text x="10" y="${(T + H - B) / 2}" fill="#6b6878" font-size="8.5" text-anchor="middle" transform="rotate(-90 10 ${(T + H - B) / 2})">${log ? 'log₁₀ ' : ''}indicador</text>`;
  const c = meta.correlaciones.find((x) => x.var === v);
  return g + '</svg>' + (c ? `<div class="note">${esc(c.nombre)} · n = ${c.n} · Pearson r = ${nf(c.pearson_r_log_luz, 2)} (R² ${nf(c.r2, 2)}) · Spearman ρ = ${nf(c.spearman_rho, 2)} · p = ${c.p_spearman.toExponential(1)}${c.p_spearman > 0.05 ? ' → <b>no significativo</b>' : ''} · ${esc(c.fuente)}</div>` : '');
}

/** Primer bloque del panel: el valor de lo seleccionado (celda, brillo del cielo aquí, observatorio más cercano). */
function selPanel(): string {
  if (!S.sel || !S.m) return '<div class="note">Haz clic en un punto, una zona o un edificio para ver cuánta luz emite y cuánto cielo se pierde ahí.</div>';
  const sel = S.sel, a = S.anio, cel = celdaEn(sel.punto);
  const nom = nombreSel(sel);
  const I = S.m.brilloPunto(sel.punto[0], sel.punto[1], a);
  let near: Sitio | undefined, dn = Infinity;
  for (const s of S.m.sitios.filter((x) => x.profesional)) { const d = turf.distance(sel.punto, [s.lon, s.lat]); if (d < dn) { dn = d; near = s; } }
  const i = cel ? infoCelda(cel.properties, a) : null;
  const com = S.comunas.find((c) => c.cut === (sel.cut ?? (cel?.properties as any)?.cut));
  const ap = near && com ? near.aporte_comunas_2024.find((x) => x.cut === com.cut) : undefined;
  return `<div class="sec">${esc(nom)} · luz aquí</div>
    <div class="kpis">
      <div class="kpi"><div class="v">${i ? i.hab : '0'}<small> mil hab-eq</small></div><div class="l">luz que emite su celda de ~3 km (${a}) · ${a <= ANIO_MEDIDO ? 'medido' : 'proyección'}</div></div>
      <div class="kpi ${i?.saturada ? '' : i && i.crec > 0 ? 'warn' : ''}"><div class="v" style="font-size:${i?.saturada ? '15px' : ''}">${i ? (i.saturada ? 'saturado' : esc(i.crecCorto.replace(' vs 2014', ''))) : '–'}</div><div class="l">${i?.saturada ? 'el satélite topa en DN 63 desde 2014: no puede ver si creció' : 'cambio de la luz de la celda 2014→2024 · medido'}</div></div>
      <div class="kpi ${I > IAU ? 'bad' : 'ok'}"><div class="v">${I > 100 ? '> 100' : nf(I, I < 10 ? 1 : 0)}<small> %</small></div><div class="l">brillo artificial del cielo aquí, sobre el natural · modelado</div></div>
      ${near ? `<div class="kpi"><div class="v">${nf(dn, 0)}<small> km</small></div><div class="l">a ${esc(near.nombre)}${ap ? `; ${esc(com!.comuna)} le aporta ${nf(ap.pct_del_total, 0)} % de su brillo` : ''}</div></div>` : ''}
    </div>
    <div class="note">${I > 100 ? 'Dentro de la ciudad no se ven las estrellas débiles: la luz propia supera varias veces el cielo natural.' : I > IAU ? 'Sobre el 10 % que la IAU fija como límite para un cielo de observatorio.' : 'Bajo el 10 % IAU: cielo aún oscuro.'}</div>`;
}

function render() {
  const el = S.el; if (!el || !S.m || !S.meta) return;
  const m = S.m, meta = S.meta, a = S.anio;
  const prof = m.sitios.filter((s) => s.profesional);
  const vals = prof.map((s) => ({ s, v: m.brilloSitio(s.id, a, S.rec) }));
  const sobre = vals.filter((x) => x.v > IAU).length;
  const luzA = S.comunas.reduce((acc, c) => acc + habEqComuna(c, a), 0), luz14 = S.comunas.reduce((acc, c) => acc + habEqComuna(c, 2014), 0);
  const [cl0, ch0] = meta.calibracion_gan.C_iqr; const cm = meta.calibracion_gan.C_mediana_obs_sobre_modelo;
  const cl = +(cl0 / cm).toFixed(2), ch = +(ch0 / cm).toFixed(2);
  const vmax = Math.max(IAU * 2, ...vals.map((x) => x.v));
  const filas = vals.map(({ s, v }) => {
    const w = (x: number) => Math.min(100, (x / vmax) * 100);
    const col = v > IAU ? '#f97316' : v > IAU / 2 ? AMBAR : LILA;
    return `<div class="bov-fila ${s.id === S.sitioSel ? 'on' : ''}" data-id="${s.id}" title="Banda: rango intercuartil de la calibración con Globe at Night (×${cl}–×${ch})">
      <div class="bov-n"><span>${esc(s.nombre)}</span><b style="color:${col}">${nf(v)} %</b></div>
      <div class="bov-b"><i class="band" style="left:${w(v * cl)}%;width:${Math.max(0.5, w(v * ch) - w(v * cl))}%"></i><i style="width:${w(v)}%;background:${col}"></i><u style="left:${w(IAU)}%"></u></div></div>`;
  }).join('');
  const sel = m.sitios.find((s) => s.id === S.sitioSel) ?? prof[0];
  const top = sel.aporte_comunas_2024.slice(0, 4).map((c) => `${esc(c.comuna)} ${nf(c.pct_del_total, 0)} %`).join(' · ');
  // efecto del recambio en 2040 (priorizado vs. la misma cantidad sin priorizar)
  let recTxt = '';
  if (S.rec.on) {
    const b40 = m.brilloSitio(sel.id, 2040);
    const p40 = m.brilloSitio(sel.id, 2040, S.rec);
    const prev = S.rec.prioridad; S.rec.prioridad = 'uniforme'; m.priorizar(S.rec); const u40 = m.brilloSitio(sel.id, 2040, S.rec);
    const totP = prof.reduce((acc, s) => acc + m.brilloSitio(s.id, 2040), 0), totU = prof.reduce((acc, s) => acc + m.brilloSitio(s.id, 2040, S.rec), 0);
    S.rec.prioridad = prev; const info = m.priorizar(S.rec); const totR = prof.reduce((acc, s) => acc + m.brilloSitio(s.id, 2040, S.rec), 0);
    const gan = (totP - totU) > 0 ? (totP - totR) / (totP - totU) : NaN;
    recTxt = `<div class="note">${info.celdas} celdas (${nf((info.habEq / (info.total || 1)) * 100, 0)} % de la luz a menos de 200 km de un observatorio profesional) recambiadas entre 2026 y 2029.
      En 2040, ${esc(sel.nombre)}: <b>${nf(b40)} %</b> sin recambio → <b style="color:${LILA}">${nf(p40)} %</b> priorizando por aporte; con la misma luz recambiada al azar: ${nf(u40)} %.
      Sumando los 7 sitios, priorizar rinde <b>×${nf(gan, 1)}</b> más cielo que recambiar sin priorizar. La reducción por luminaria (${nf(S.rec.reduccion * 100, 0)} %) es un <b>supuesto</b>, no un dato medido.</div>`;
  }
  const corr = meta.correlaciones;
  const lp = meta.luz_vs_poblacion;
  const scr = el.closest('.panel') as HTMLElement | null; const scrTop = scr?.scrollTop ?? 0;
  const abiertos = [...el.querySelectorAll('details')].map((d) => d.open);
  el.innerHTML = `
    ${selPanel()}
    <div class="sec">Contexto · Chile y sus observatorios</div>
    <div class="ctlrow"><button type="button" id="bov-ir" class="bov-btn">Ir a los observatorios ↗</button></div>
    <div class="kpis">
      <div class="kpi"><div class="v">${a}<small> ${a <= ANIO_MEDIDO ? 'medido' : 'proyección'}</small></div><div class="l">año del escenario (${a <= ANIO_MEDIDO ? 'satélite' : 'tendencia 2014–2024 por comuna'})</div></div>
      <div class="kpi ${a > 2014 ? 'warn' : ''}"><div class="v">${luzA >= luz14 ? '+' : ''}${nf((luzA / luz14 - 1) * 100, 0)} %</div><div class="l">luz nocturna de Chile vs. 2014 ${a <= ANIO_MEDIDO ? '● medido' : '◐ modelado'}</div></div>
      <div class="kpi ${sobre ? 'bad' : 'ok'}"><div class="v">${sobre}<small> de ${prof.length}</small></div><div class="l">observatorios sobre el 10 % IAU ◐ modelado</div></div>
      <div class="kpi"><div class="v">${nf(vals.find((x) => x.s.id === 'pachon')?.v ?? NaN)}<small> %</small></div><div class="l">brillo artificial sobre Rubin (Pachón)</div></div>
    </div>
    <div class="sec">Brillo artificial sobre los observatorios · % del cielo natural</div>
    <div class="bov-filas">${filas}</div>
    <div class="note">Línea blanca: umbral IAU 10 %.</div>
    <details class="metodo"><summary>ⓘ Método y fuentes</summary><div class="note">◐ modelado: ley de Walker (1977) sumada sobre la luz satelital de cada km², calibrada con Globe at Night (×${nf(cm, 2)}); la franja tenue es el rango intercuartil de esa calibración. Sin calibrar (45° hacia la ciudad) las cifras serían ×${nf(1 / cm, 1)}. Línea blanca: umbral IAU 10 % (Smith 1979). La IAU dijo en 2025 que el 10 % ya no basta para sitios profesionales: hay que mantenerse muy por debajo.</div></details>
    <div class="sec">${esc(sel.nombre)} · 2014 → 2040</div>
    ${svgSerie(sel)}
    <div class="note">Quién le aporta (2024): ${top}.</div>
    <div class="sec">Escenario recambio DS 1</div>
    <div class="ctlrow"><label><input type="checkbox" id="bov-rec" ${S.rec.on ? 'checked' : ''}> recambiar</label></div>
    <div class="ctlrow"><label>luz recambiada</label><input type="range" id="bov-frac" min="0.05" max="0.6" step="0.05" value="${S.rec.fraccion}"><output>${nf(S.rec.fraccion * 100, 0)} %</output></div>
    <div class="ctlrow"><label>reducción (supuesto)</label><input type="range" id="bov-red" min="0.1" max="0.9" step="0.05" value="${S.rec.reduccion}"><output>${nf(S.rec.reduccion * 100, 0)} %</output></div>
    ${recTxt}
    <div class="sec">Luz que delata · luz por habitante vs. indicadores</div>
    <div class="seg bov-vars">${corr.map((c) => `<button data-v="${c.var}" class="${c.var === S.varSel ? 'on' : ''}" title="${esc(c.nombre)}">${esc(c.nombre.split(' (')[0].replace('Ingresos municipales propios por hab.', 'Ingresos propios').replace('Pobreza multidimensional', 'Pobreza multi.').replace('Hogares con internet', 'Internet').replace('Escolaridad promedio 18+', 'Escolaridad'))}</button>`).join('')}</div>
    ${svgScatter()}
    <div class="note">La luz por habitante no delata pobreza; sí acompaña a los ingresos municipales.</div>
    <details class="metodo"><summary>ⓘ Método y fuentes</summary><div class="note">Ámbar: medido 2014–2024 y tendencia; lila: con recambio. Luz ∝ población<sup>${nf(lp.pendiente_log_log, 2)}</sup> (R² ${nf(lp.r2, 2)}, n ${lp.n}): las comunas chicas y rurales tienen más luz por habitante (rutas, faenas, puertos). La luz por habitante <b>no</b> delata pobreza por ingresos (ρ ${nf(corr[0].spearman_rho, 2)}, p ${nf(corr[0].p_spearman, 2)}; en las ${lp.n_urbanas} comunas urbanas ρ ${nf(lp.spearman_luzhab_pobreza_urbanas, 2)}, p ${nf(lp.p_urbanas, 2)}); sí acompaña a los ingresos propios municipales (patentes, contribuciones: actividad que no vive ahí). El exceso de luz para su población se asocia débilmente a menos pobreza (ρ ${nf(lp.spearman_residuo_vs_pobreza, 2)}, p ${nf(lp.p_residuo_pobreza, 3)}).</div>
    <div class="note">Contraste con mediciones. Globe at Night (${meta.calibracion_gan.n_mediciones_sqm} mediciones SQM con cielo despejado, ${meta.calibracion_gan.anios.join('–')}): el modelo ordena bien el brillo medido (Spearman ρ = ${nf(meta.calibracion_gan.spearman_modelo_vs_sqm, 2)}); medido/modelado = ${nf(cm, 2)} en la mediana (rango intercuartil ${cl0}–${ch0}); ese factor se aplica a todas las cifras (el SQM mide el cenit, Walker 45° hacia la ciudad).
      En sitios oscuros (n ${meta.calibracion_gan.n_cielo_oscuro_Imod_lt_1}) no distingue (ρ ${nf(meta.calibracion_gan.spearman_cielo_oscuro ?? NaN, 2)}). Falchi et al. (2023, MNRAS) con Garstang–Cinzano: Paranal es el gran observatorio más oscuro del mundo (&lt; 1 % en el cenit); a más de ~50 km Walker tiende a sobrestimar (Garstang 1986) y no considera la altura del sitio sobre la inversión: léase como cota alta. La serie satelital tiene saltos de calibración país en 2017 y 2022–2024 y casi no ve el azul de los LED: la tendencia 2025–2040 es una extrapolación, no un pronóstico.</div></details>`;
  el.querySelectorAll('details').forEach((d, i) => { if (abiertos[i]) d.open = true; });
  if (scr) scr.scrollTop = scrTop;
  const ir = el.querySelector<HTMLButtonElement>('#bov-ir');
  if (ir) ir.onclick = () => irRegional({ center: [-70.1, -29.6], zoom: 5.6, pitch: 58, bearing: 18 });
  el.querySelectorAll<HTMLElement>('.bov-fila').forEach((f) => (f.onclick = () => {
    S.sitioSel = f.dataset.id!; render();
    const s = m.sitios.find((x) => x.id === S.sitioSel); if (s && S.ctx) irRegional({ center: [s.lon, s.lat - 0.35], zoom: 8.2, pitch: 62, bearing: 10 });
  }));
  el.querySelectorAll<HTMLElement>('.bov-vars button').forEach((b) => (b.onclick = () => { S.varSel = b.dataset.v!; render(); }));
  const $ = (id: string) => el.querySelector('#' + id) as HTMLInputElement;
  const upd = () => { if (S.ctx) { marcarRecambio(S.ctx.map); pintarAnio(S.ctx.map); } render(); };
  $('bov-rec').onchange = () => { S.rec.on = $('bov-rec').checked; upd(); };
  $('bov-frac').onchange = () => { S.rec.fraccion = Number($('bov-frac').value); upd(); };
  $('bov-red').onchange = () => { S.rec.reduccion = Number($('bov-red').value); upd(); };
  $('bov-frac').oninput = () => { ($('bov-frac').nextElementSibling as HTMLElement).textContent = `${nf(Number($('bov-frac').value) * 100, 0)} %`; };
  $('bov-red').oninput = () => { ($('bov-red').nextElementSibling as HTMLElement).textContent = `${nf(Number($('bov-red').value) * 100, 0)} %`; };
}

function estilos() {
  if (document.getElementById('bov-css')) return;
  const st = document.createElement('style'); st.id = 'bov-css';
  st.textContent = `.bov-fila{padding:4px 6px;border-radius:6px;cursor:pointer;margin:1px 0}.bov-fila:hover,.bov-fila.on{background:rgba(167,139,250,.1)}
  .bov-n{display:flex;justify-content:space-between;font-size:12px}.bov-n b{font:600 12px var(--mono)}
  .bov-b{position:relative;height:7px;background:#16151c;border-radius:4px;margin-top:3px}
  .bov-b i{position:absolute;left:0;top:0;height:100%;border-radius:4px;transition:width .5s ease-out}
  .bov-b i.band{background:rgba(251,191,36,.18);border-radius:2px}
  .bov-b u{position:absolute;top:-3px;width:2px;height:13px;background:#fff;opacity:.85}
  .bov-vars{flex-wrap:wrap;margin:6px 0}.bov-vars button{padding:4px 7px;font-size:11px}
  .bov-btn{background:rgba(167,139,250,.12);color:var(--tx);border:1px solid rgba(167,139,250,.55);border-radius:99px;padding:4px 12px;font:11px var(--mono);cursor:pointer}
  .bov-btn:hover{background:rgba(167,139,250,.26)}
  .bov-pop .maplibregl-popup-content{background:rgba(9,9,13,.94);color:var(--tx);border:1px solid rgba(251,191,36,.45);border-radius:8px;padding:7px 10px}
  .bov-pop .maplibregl-popup-tip{display:none}`;
  document.head.appendChild(st);
}

// ---------------------------------------------------------------- módulo
const boveda: ModuloSim = {
  id: 'boveda', nombre: 'Bóveda · Luz que delata', orden: 20,
  pregunta: '¿Cuánto cielo les quita la luz de las ciudades a los observatorios, cómo crece hasta 2040 y qué recambio rinde más? ¿Qué dice esa luz de cómo vivimos?',
  estratos: ['luz', 'cielo'],
  // escala de barrio: desde un edificio no se aleja a la región; lo regional va detrás de un botón explícito en el cartel
  escala: { zoomMin: 11, zoomMax: Z_MAX },
  ciencia: {
    metodo: 'Luz nocturna: serie armonizada DMSP–VIIRS (simVIIRS, DN 10–63, 1 km) 2014–2024, convertida a habitantes equivalentes (población Censo 2024 / Σ DN 2024). '
      + 'Brillo artificial sobre un punto: ley de Walker I = 0,01·P·d^-2,5 (fracción sobre el natural a 45° de altura, d en km) sumada sobre cada km² iluminado a menos de 400 km; '
      + 'calibrada con 286 mediciones SQM de Globe at Night 2014–2025 (ρ = −0,76; factor medido/modelado = mediana, ver meta.json). Umbral: 10 % IAU (Smith 1979), insuficiente según IAU 2025. '
      + 'Proyección 2025–2040: tendencia lineal de la luz de cada comuna 2014–2024. Recambio: celdas ordenadas por aporte al brillo de los 7 observatorios profesionales por unidad de luz; la reducción por luminaria es un supuesto ajustable. '
      + 'Luz que delata: luz por habitante por comuna vs. indicadores (Pearson sobre log y Spearman, con n y p).',
    refs: [
      'Walker MF (1977) The effects of urban lighting on the brightness of the night sky. PASP 89:405–409. doi:10.1086/130142',
      'Garstang RH (1986) Model for artificial night-sky illumination. PASP 98:364–375. doi:10.1086/131768',
      'Falchi F et al. (2016) The new world atlas of artificial night sky brightness. Sci. Adv. 2:e1600377. doi:10.1126/sciadv.1600377',
      'Falchi F et al. (2023) Light pollution indicators for all the major astronomical observatories. MNRAS 519:26–33. doi:10.1093/mnras/stac2929',
      'Smith FG (1979) Report on site protection, IAU Commission 50. Trans. IAU XVIIA; IAU ann25010 (2025) https://www.iau.org/Iau/News/Ann2025/ann25010.aspx',
      'Li X, Zhou Y, Zhao M, Zhao X (2020) A harmonized global nighttime light dataset 1992–2018. Sci. Data 7:168. doi:10.1038/s41597-020-0510-y (figshare 9828827, extendido a 2024)',
      'Globe at Night (NOIRLab) https://globeatnight.org/maps-data/',
      'Henderson JV, Storeygard A, Weil DN (2012) Measuring economic growth from outer space. AER 102(2):994–1028. doi:10.1257/aer.102.2.994',
      'MMA (2022) DS 1 Norma de emisión para la regulación de la contaminación lumínica. Diario Oficial 18-10-2023',
    ],
  },

  async init(ctx) {
    // Lo pesado (celdas, sitios y capas) se carga en el primer activar(true) o leer(): ver cargar().
    S.ctx = ctx; estilos();
    S.el = ctx.panel('Bóveda · cielo de los observatorios y luz que delata');
    ctx.alCambiarEscenario((e) => {
      const a = Math.max(2014, Math.min(2040, e.anio)); if (a === S.anio) return;
      S.anio = a; if (!S.m) return; pintarAnio(ctx.map); if (S.activo) { render(); mapaSel(); }
    });
  },

  activar(ctx, on) {
    const map = ctx.map; S.activo = on;
    if (on && !S.m) { cargar(ctx).then(() => { if (S.activo) boveda.activar(ctx, true); }).catch(console.error); return; }
    for (const id of CAPAS) if (map.getLayer(id)) map.setLayoutProperty(id, 'visibility', on ? 'visible' : 'none');
    for (const id of NUCLEO_OBS) if (map.getLayer(id)) {
      if (on) { S.nucleoObs[id] = String(map.getLayoutProperty(id, 'visibility') ?? 'visible'); map.setLayoutProperty(id, 'visibility', 'none'); }
      else if (S.nucleoObs[id]) map.setLayoutProperty(id, 'visibility', S.nucleoObs[id] as any);
    }
    modoAnalisis('boveda', on);
    if (on) {
      // ya no enciende el modo Noche: a escala de barrio se lee sobre el satélite o la malla (modo análisis)
      for (const id of NUCLEO_OBS) if (map.getLayer(id)) map.setLayoutProperty(id, 'visibility', 'none');
      S.el = ctx.panel('Bóveda · luz aquí, cielo de los observatorios'); render(); mapaSel(); limitarZoom(map, true);
    } else {
      S.region = false; S.vistaPrevia = undefined; pop.remove(); limitarZoom(map, false);
      quitarCartel('boveda'); quitarMarca('boveda');
      (map.getSource('bov-sel') as GeoJSONSource | undefined)?.setData(EMPTY);
    }
  },

  async panel(ctx, sel) {
    await cargar(ctx);
    S.sel = sel;
    if (!S.activo) return;
    if (!S.region) centrarEn(ctx.map, sel, 11, Z_MAX);
    render(); mapaSel();
  },

  async leer(ctx, sel: Seleccion): Promise<Lectura[]> {
    await cargar(ctx);
    if (!S.m) return [];
    const a = Math.max(2014, Math.min(2040, ctx.escenario().anio));
    const [lon, lat] = sel.punto;
    let c = sel.cut ? S.comunas.find((x) => x.cut === sel.cut) : undefined;
    if (!c) { let best = Infinity; for (const x of S.comunas) { const d = (x.lon - lon) ** 2 + (x.lat - lat) ** 2; if (d < best) { best = d; c = x; } } }
    const out: Lectura[] = [];
    const cel = celdaEn(sel.punto);
    if (cel) { const i = infoCelda(cel.properties, a);
      out.push({ estrato: 'luz', etiqueta: 'Luz nocturna del entorno (~3 km)', valor: i.hab, unidad: 'mil hab-eq', nivel: Math.min(1, i.e / 30000), confianza: a <= ANIO_MEDIDO ? 'medido' : 'modelado',
        fuente: 'DMSP–VIIRS armonizada (Li et al. 2020)', detalle: `Luz emitida por el hexágono que contiene este punto, ${a}; ${i.crecTxt}.` }); }
    const conf = a <= ANIO_MEDIDO ? 'medido' : 'modelado';
    if (c) {
      const he = habEqComuna(c, a);
      out.push({ estrato: 'luz', etiqueta: `Luz nocturna de ${c.comuna}`, valor: Math.round(he).toLocaleString('es-CL'), unidad: 'hab-eq', nivel: Math.min(1, Math.log10(1 + he) / 6),
        confianza: conf, fuente: 'DMSP–VIIRS armonizada (Li et al. 2020)', detalle: `${a <= ANIO_MEDIDO ? 'Medido' : 'Proyección por tendencia'} ${a}; 1 hab-eq = la luz media de un habitante de Chile en 2024.` });
      const sat = c.crec_pct != null && Math.abs(c.crec_pct) < 0.5;
      if (c.crec_pct != null) out.push({ estrato: 'luz', etiqueta: 'Crecimiento de la luz 2014→2024', valor: sat ? 'saturado (DN 63)' : `${c.crec_pct > 0 ? '+' : ''}${nf(c.crec_pct, 0)}`, unidad: sat ? '' : '%',
        nivel: Math.min(1, Math.max(0.05, c.crec_pct / 300)), confianza: 'medido', fuente: 'DMSP–VIIRS armonizada', detalle: `Cuota en la luz del país ${c.crec_rel_pct != null ? (c.crec_rel_pct > 0 ? '+' : '') + nf(c.crec_rel_pct, 0) + ' %' : '–'} (robusto a los saltos del sensor en 2017 y 2022–24). Chile: +${nf(S.meta!.crec_nacional_pct_2014_2024, 0)} %; los centros saturados (DN 63) no muestran crecimiento.` });
      if (c.luz_hab) out.push({ estrato: 'luz', etiqueta: 'Luz por habitante', valor: nf(c.luz_hab, 0), unidad: 'DN/1000 hab', nivel: Math.min(1, Math.log10(c.luz_hab) / 4),
        confianza: 'medido', fuente: 'VIIRS + Censo 2024', detalle: c.resid != null ? `${c.resid > 0 ? 'Más' : 'Menos'} luz de la esperada para su población (×${nf(10 ** c.resid, 1)}).` : undefined });
    }
    const I = S.m.brilloPunto(lon, lat, a);
    out.push({ estrato: 'cielo', etiqueta: 'Brillo artificial del cielo aquí', valor: I > 100 ? '> 100' : nf(I, I < 10 ? 1 : 0), unidad: '% del natural', nivel: Math.min(1, Math.log10(1 + I) / 3),
      confianza: 'modelado', fuente: 'Walker 1977 sobre VIIRS', detalle: I > 100 ? 'Dentro o junto a la ciudad: Walker (ciudades vistas a distancia) no da una cifra confiable aquí.' : I > IAU ? 'Sobre el 10 % IAU.' : 'Bajo el 10 % IAU.' });
    let near: Sitio | undefined, dn = Infinity;
    for (const s of S.m.sitios.filter((x) => x.profesional)) { const d = (s.lon - lon) ** 2 + (s.lat - lat) ** 2; if (d < dn) { dn = d; near = s; } }
    if (near) {
      const v = S.m.brilloSitio(near.id, a, S.rec);
      const ap = c ? near.aporte_comunas_2024.find((x) => x.cut === c!.cut) : undefined;
      out.push({ estrato: 'cielo', etiqueta: `Cielo de ${near.nombre}`, valor: nf(v), unidad: '% (IAU 10 %)', nivel: Math.min(1, v / (2 * IAU)), confianza: 'modelado',
        fuente: 'Walker 1977; contraste Globe at Night', detalle: ap ? `${c!.comuna} aporta ${nf(ap.pct_del_total, 0)} % de ese brillo (2024).` : 'Observatorio profesional más cercano.' });
    }
    return out;
  },
};
let carga: Promise<void> | null = null;
/** Carga datos y capas una sola vez (promesa cacheada); se reintenta si falló. */
function cargar(ctx: Contexto): Promise<void> {
  carga ??= cargarDatos(ctx).catch((e) => { carga = null; throw e; });
  return carga;
}

async function cargarDatos(ctx: Contexto) {
    const map = ctx.map;
    const [fc, sitios, comunas, meta] = await Promise.all([
      fetch(ctx.data('sim/boveda/web/celdas_luz.geojson')).then((r) => r.json()),
      fetch(ctx.data('sim/boveda/web/sitios.json')).then((r) => r.json()),
      fetch(ctx.data('sim/boveda/web/comunas_luz.json')).then((r) => r.json()),
      fetch(ctx.data('sim/boveda/web/meta.json')).then((r) => r.json()),
    ]);
    S.celdasFC = fc; S.comunas = comunas; S.meta = meta;
    const cells: Celda[] = fc.features.map((f: any) => {
      const p = f.properties; p.r = 0;
      return { x: p.x, y: p.y, g: p.g, cut: p.cut, e: [14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24].map((k) => p[`e${k}`]) };
    });
    S.m = new Modelo(cells, sitios as Sitio[]);
    S.m.C = meta.calibracion_gan.C_mediana_obs_sobre_modelo;
    S.anio = Math.max(2014, Math.min(2040, ctx.escenario().anio));

    map.addSource('bov-celdas', { type: 'geojson', data: fc });
    map.addSource('bov-pts', { type: 'geojson', data: turf.featureCollection(cells.map((c, i) => turf.point([c.x, c.y], fc.features[i].properties))) as any });
    map.addSource('bov-domos', { type: 'geojson', data: EMPTY });
    map.addSource('bov-obs', { type: 'geojson', data: EMPTY });
    map.addSource('bov-obs-pt', { type: 'geojson', data: EMPTY });
    const vis = { visibility: 'none' as const };
    map.addLayer({ id: 'bov-glow', type: 'heatmap', source: 'bov-pts', maxzoom: 11, layout: vis, paint: {
      'heatmap-radius': ['interpolate', ['exponential', 2], ['zoom'], 3, 6, 6, 18, 9, 60], 'heatmap-intensity': ['interpolate', ['linear'], ['zoom'], 3, 0.8, 9, 1.6],
      'heatmap-color': ['interpolate', ['linear'], ['heatmap-density'], 0, 'rgba(0,0,0,0)', 0.15, 'rgba(120,53,15,0.35)', 0.4, 'rgba(217,119,6,0.55)', 0.7, 'rgba(251,191,36,0.75)', 1, 'rgba(254,243,199,0.9)'],
      'heatmap-opacity': 0.85 } } as any, 'anchor-overlay');
    // relieve de luz solo a escala regional (≤ z11); a escala de barrio, hexágonos planos tenues con contorno
    map.addSource('bov-sel', { type: 'geojson', data: EMPTY });
    map.addLayer({ id: 'bov-hex', type: 'fill', source: 'bov-celdas', minzoom: 10, layout: vis, paint: {
      'fill-opacity': ['interpolate', ['linear'], ['zoom'], 10, 0, 11, 0.55, 13.5, 0.45, 15, 0.2] } } as any, 'anchor-data');
    map.addLayer({ id: 'bov-hex-l', type: 'line', source: 'bov-celdas', minzoom: 10, layout: vis, paint: {
      'line-color': AMBAR, 'line-width': ['interpolate', ['linear'], ['zoom'], 11, 0.6, 15, 1.4], 'line-opacity': ['interpolate', ['linear'], ['zoom'], 10, 0, 11, 0.35, 14, 0.55] } }, 'anchor-overlay');
    map.addLayer({ id: 'bov-sel-l', type: 'line', source: 'bov-sel', layout: vis, paint: {
      'line-color': '#c4b5fd', 'line-width': ['interpolate', ['linear'], ['zoom'], 6, 1.5, 12, 3, 16, 5], 'line-opacity': 0.95 } }, 'anchor-overlay');
    map.addLayer({ id: 'bov-luz', type: 'fill-extrusion', source: 'bov-celdas', maxzoom: 11, layout: vis, paint: {
      'fill-extrusion-opacity': 0.92, 'fill-extrusion-base': 0, 'fill-extrusion-vertical-gradient': true,
      'fill-extrusion-height-transition': { duration: 600, delay: 0 }, 'fill-extrusion-color-transition': { duration: 600, delay: 0 } } } as any, 'anchor-overlay');
    map.addLayer({ id: 'bov-domos', type: 'fill-extrusion', source: 'bov-domos', filter: ['!', ['has', 'linea']], maxzoom: 11, layout: vis, paint: {
      'fill-extrusion-color': LILA, 'fill-extrusion-height': ['get', 'h'], 'fill-extrusion-base': 0, 'fill-extrusion-opacity': 0.2, 'fill-extrusion-vertical-gradient': true } }, 'anchor-overlay');
    map.addLayer({ id: 'bov-domos-l', type: 'line', source: 'bov-domos', filter: ['has', 'linea'], layout: vis, paint: {
      'line-color': '#c4b5fd', 'line-width': 1.4, 'line-blur': 1.5, 'line-opacity': 0.7, 'line-dasharray': [3, 2] } }, 'anchor-overlay');
    map.addLayer({ id: 'bov-obs-haz', type: 'fill-extrusion', source: 'bov-obs', filter: ['!', ['has', 'iau']], layout: vis, paint: {
      'fill-extrusion-color': ['interpolate', ['linear'], ['get', 'pct'], 0, LILA, 5, '#c4b5fd', IAU, AMBAR, 25, '#f97316'],
      'fill-extrusion-height': ['get', 'h'], 'fill-extrusion-base': 0, 'fill-extrusion-opacity': 0.85,
      'fill-extrusion-height-transition': { duration: 600, delay: 0 } } } as any, 'anchor-overlay');
    map.addLayer({ id: 'bov-obs-iau', type: 'fill-extrusion', source: 'bov-obs', filter: ['has', 'iau'], layout: vis, paint: {
      'fill-extrusion-color': '#ffffff', 'fill-extrusion-base': ['get', 'b'], 'fill-extrusion-height': ['get', 'h'], 'fill-extrusion-opacity': 0.55 } }, 'anchor-overlay');
    map.addLayer({ id: 'bov-obs-lbl', type: 'symbol', source: 'bov-obs-pt', layout: { ...vis, 'text-field': ['get', 't'], 'text-font': ['Noto Sans Regular'],
      'text-size': ['interpolate', ['linear'], ['zoom'], 4, 10, 9, 13], 'text-radial-offset': 1.1, 'text-variable-anchor': ['top', 'bottom', 'left', 'right'], 'text-allow-overlap': false },
      paint: { 'text-color': ['case', ['>', ['get', 'pct'], IAU], '#fdba74', '#ddd6fe'], 'text-halo-color': '#000', 'text-halo-width': 1.6 } }, 'anchor-overlay');
    // tooltip: cada hexágono dice su luz, su año y su cambio
    const tip = (e: any) => {
      const p = e.features?.[0]?.properties; if (!p || !S.activo) return;
      map.getCanvas().style.cursor = 'pointer';
      const i = infoCelda(p, S.anio); const com = S.comunas.find((c) => c.cut === p.cut);
      pop.setLngLat(e.lngLat).setHTML(`<div class="mono" style="font-size:11px;line-height:1.45"><b style="color:${AMBAR}">${i.hab} mil hab-eq</b> · luz ${S.anio}<br>
        ${esc(i.crecTxt)}<br>${com ? esc(com.comuna) + ' · ' : ''}celda ~3 km · VIIRS (Li 2020)</div>`).addTo(map);
    };
    for (const id of ['bov-hex', 'bov-luz']) {
      map.on('mousemove', id, tip);
      map.on('mouseleave', id, () => { map.getCanvas().style.cursor = ''; pop.remove(); });
    }
    pintarAnio(map);
}
const pop = new maplibregl.Popup({ closeButton: false, closeOnClick: false, offset: 10, className: 'bov-pop' });

export default boveda;
