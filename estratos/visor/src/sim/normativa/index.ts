// Normativa: qué se puede construir aquí, quién decide cada paso del permiso y qué se ha judicializado en la comuna.
// Datos precomputados con Croma (Ley Chile, Contraloría, Poder Judicial) en data/sim/normativa/web/; el visor nunca habla con Croma.
import type { GeoJSONSource, Map as MLMap } from 'maplibre-gl';
import type { ModuloSim, Contexto, Seleccion, Lectura } from '../contrato';
import * as turf from '../../geo';
import { esc } from '../../datalayers';

const ROJO = '#ef4444';
const EMPTY: GeoJSON.FeatureCollection = { type: 'FeatureCollection', features: [] };
const CAPAS = ['norma-halo', 'norma-halo-l', 'norma-env', 'norma-env-cap', 'norma-exceso'];

interface Art { norma: string; norma_nombre: string; articulo: string; porque: string; extracto: string; url: string }
interface Corpus { temas: { id: string; titulo: string; articulos: Art[] }[]; normas: Record<string, { nombre: string; url: string }> }
interface Prec { fuente: string; id: string; fecha: string; titulo: string; tribunal?: string; origen?: string; resultado?: string; temas: string[]; cut?: string; comuna?: string; url?: string | null; ref?: string }
interface ConfC { comuna: string; n_dictamenes: number; n_fallos: number; temas: Record<string, number>; top: string[] }

const S: {
  corpus?: Corpus; lum: Record<string, { comuna: string; zona_norma: string; subzona: string; area_astronomica: boolean; fuente: string }>;
  altura?: GeoJSON.FeatureCollection; prc: Map<string, GeoJSON.FeatureCollection | null>; zch?: GeoJSON.FeatureCollection; cmn?: GeoJSON.FeatureCollection;
  prec: Prec[]; conf: Record<string, ConfC>; activo: boolean;
} = { lum: {}, prc: new Map(), prec: [], conf: {}, activo: false };

const getJ = async (url: string) => { try { const r = await fetch(url); return r.ok ? await r.json() : undefined; } catch { return undefined; } };
const art = (n: string, a: string) => S.corpus?.temas.flatMap((t) => t.articulos).find((x) => x.norma === n && x.articulo === a);
const cita = (n: string, a: string, txt?: string) => { const x = art(n, a); const t = txt ?? `${n} art. ${a}`;
  return x ? `<a href="${esc(x.url)}" target="_blank" rel="noopener" title="${esc(x.extracto.slice(0, 280))}">${esc(t)}</a>` : esc(t); };

function enPoligono(fc: GeoJSON.FeatureCollection | undefined | null, p: [number, number]) {
  if (!fc) return undefined; const pt = turf.point(p);
  return fc.features.find((f) => { try { return turf.booleanPointInPolygon(pt, f); } catch { return false; } });
}
function intersecta(fc: GeoJSON.FeatureCollection | undefined, g: any) {
  if (!fc) return undefined; return fc.features.find((f) => { try { return turf.booleanIntersects(f, g); } catch { return false; } });
}
async function prcDe(ctx: Contexto, cut?: string) {
  if (!cut) return null; if (S.prc.has(cut)) return S.prc.get(cut)!;
  const fc = (await getJ(ctx.data(`sim/normativa/web/prc/${cut}.geojson`))) ?? null; S.prc.set(cut, fc); return fc;
}
async function cargarPatrimonio(ctx: Contexto) {
  if (!S.zch) S.zch = (await getJ(ctx.data('urbano/web/ipt_patrimonio_zch.geojson'))) ?? EMPTY;
  if (!S.cmn) S.cmn = (await getJ(ctx.data('urbano/web/cmn_monumentos_poligonos.geojson'))) ?? EMPTY;
}
async function cargarConflicto(ctx: Contexto) {
  if (!S.prec.length) S.prec = (await getJ(ctx.data('sim/normativa/web/precedentes.json'))) ?? [];
  if (!Object.keys(S.conf).length) S.conf = (await getJ(ctx.data('sim/normativa/web/conflicto_comunas.json'))) ?? {};
}

// ---------------------------------------------------------------- visual
function halos(map: MLMap) {
  const cuts = Object.entries(S.conf).filter(([, c]) => c.n_dictamenes + c.n_fallos > 0);
  const max = Math.max(1, ...cuts.map(([, c]) => c.n_dictamenes + c.n_fallos));
  const n: any = ['match', ['get', 'cut']]; for (const [cut, c] of cuts) n.push(cut, (c.n_dictamenes + c.n_fallos) / max); n.push(0);
  if (!cuts.length) return;
  map.setPaintProperty('norma-halo', 'fill-opacity', ['*', 0.22, ['sqrt', n]]);
  map.setPaintProperty('norma-halo-l', 'line-opacity', ['*', 0.9, ['sqrt', n]]);
}

/** Envolvente: planos verticales rojos translúcidos en el borde del predio hasta la altura máxima; el exceso del volumen propuesto se marca. */
function envolvente(map: MLMap, poly: GeoJSON.Feature<GeoJSON.Polygon> | undefined, hMax: number | undefined, hProy: number | undefined) {
  const src = map.getSource('norma-env') as GeoJSONSource | undefined; if (!src) return;
  if (!poly || !hMax) { src.setData(EMPTY); (map.getSource('norma-exc') as GeoJSONSource)?.setData(EMPTY); return; }
  const ring = poly.geometry.coordinates[0]; const walls: any[] = [];
  const c = turf.centroid(poly).geometry.coordinates as [number, number];
  const k = Math.cos((c[1] * Math.PI) / 180); const grosor = 0.6; // m
  for (let i = 0; i < ring.length - 1; i++) {
    const [a, b] = [ring[i], ring[i + 1]];
    const dx = (b[0] - a[0]) * k, dy = b[1] - a[1]; const L = Math.hypot(dx, dy) || 1;
    // normal hacia afuera (aprox.), en grados
    const nx = ((-dy / L) * grosor) / 111320 / k, ny = ((dx / L) * grosor) / 111320;
    walls.push(turf.polygon([[a, b, [b[0] + nx, b[1] + ny], [a[0] + nx, a[1] + ny], a]], { h: hMax, t: 'muro' }));
  }
  const t0 = performance.now(); const D = 650;
  const step = () => {
    const u = Math.min(1, (performance.now() - t0) / D); const e = 1 - (1 - u) ** 3;
    src.setData(turf.featureCollection([...walls.map((w) => ({ ...w, properties: { ...w.properties, h: hMax * e } })),
      { ...poly, properties: { h: hMax * e, b: Math.max(0, hMax * e - 0.4), t: 'tapa' } }]));
    if (u < 1) requestAnimationFrame(step);
  };
  step();
  const exc = hProy && hProy > hMax ? turf.featureCollection([{ ...poly, properties: { b: hMax, h: hProy } }]) : EMPTY;
  (map.getSource('norma-exc') as GeoJSONSource)?.setData(exc);
}

// ---------------------------------------------------------------- panel
const AUT: Record<string, string> = { DOM: 'Dirección de Obras Municipales', SEREMI: 'SEREMI MINVU', SEA: 'Servicio de Evaluación Ambiental', CMN: 'Consejo de Monumentos Nacionales',
  SEREMITT: 'SEREMI de Transportes', MUNI: 'Municipio y concejo', CGR: 'Contraloría', CORTES: 'Cortes (recurso de protección)', SMA: 'Superintendencia del Medio Ambiente' };

function camino(z: { patrimonio?: string; zonaPrc?: string; proyecto?: boolean; lum?: string }) {
  const pasos: { aut: string; que: string; ref: string; cond?: string; on: boolean }[] = [
    { aut: 'MUNI', que: 'Plan regulador vigente fija usos, alturas y densidades', ref: cita('LGUC', '43', 'LGUC 43') + ' · ' + cita('LGUC', '41', '41'), on: true, cond: z.zonaPrc },
    { aut: 'DOM', que: 'Certificado de Informaciones Previas: la norma que rige el predio', ref: cita('OGUC', '1.4.4', 'OGUC 1.4.4'), on: true },
    { aut: 'SEA', que: 'Evaluación ambiental si el proyecto entra en la lista del art. 10', ref: cita('SEIA', '10', 'Ley 19.300 art. 10') + ' · ' + cita('SEIA', '11', '11'), on: !!z.proyecto, cond: 'según tamaño y zona (letra h)' },
    { aut: 'CMN', que: 'Autorización previa del Consejo de Monumentos', ref: cita('MONUMENTOS', '30', 'Ley 17.288 art. 30') + ' · ' + cita('MONUMENTOS', '11', '11'), on: !!z.patrimonio, cond: z.patrimonio ?? 'no aplica aquí' },
    { aut: 'SEREMITT', que: 'Informe de Mitigación de Impacto Vial y aportes al espacio público', ref: cita('LGUC', '170', 'LGUC 170') + ' · ' + cita('LGUC', '175', '175'), on: !!z.proyecto, cond: 'si densifica o extiende la ciudad' },
    { aut: 'DOM', que: 'Permiso de edificación', ref: cita('LGUC', '116', 'LGUC 116') + ' · ' + cita('LGUC', '118', '118'), on: true },
    { aut: 'SEREMI', que: 'Reclamo contra la DOM e interpretación de la norma (DDU)', ref: cita('LGUC', '12', 'LGUC 12') + ' · ' + cita('LGUC', '4', '4'), on: true, cond: 'si alguien reclama' },
    { aut: 'CGR', que: 'Dictámenes sobre legalidad del permiso o del plan', ref: 'Contraloría · ver precedentes', on: true, cond: 'control de legalidad' },
    { aut: 'CORTES', que: 'Recurso de protección de vecinos o del titular', ref: 'Poder Judicial · ver precedentes', on: true, cond: 'judicialización' },
    { aut: 'DOM', que: 'Recepción definitiva de las obras', ref: cita('LGUC', '144', 'LGUC 144'), on: true },
    { aut: 'SMA', que: `Alumbrado exterior conforme a la norma lumínica${z.lum ? ` (${z.lum})` : ''}`, ref: cita('LUMINICA', '1', 'DS 1/2022 MMA') + ' · ' + cita('LUMINICA', '2', 'art. 2'), on: true },
  ];
  return `<div class="norma-tl">${pasos.map((p, i) => `<div class="nt ${p.on ? '' : 'off'}"><i>${i + 1}</i><div><b>${esc(AUT[p.aut])}</b>
    <span>${esc(p.que)}</span><small>${p.ref}${p.cond ? ' · ' + esc(p.cond) : ''}</small></div></div>`).join('')}</div>`;
}

function precedentesHtml(cut?: string) {
  const ps = S.prec.filter((p) => p.cut && p.cut === cut).sort((a, b) => (b.fecha ?? '').localeCompare(a.fecha ?? '')).slice(0, 8);
  if (!ps.length) return `<div class="note">Sin dictámenes ni fallos urbanos geolocalizados en esta comuna${S.prec.length ? '' : ' (capa aún no generada)'}.</div>`;
  const tag = (f: string) => (f === 'contraloria' ? 'CGR' : f === 'pjud_cs' ? 'C. Suprema' : 'C. Apelaciones');
  return `<ul class="lst norma-prec">${ps.map((p) => `<li><span><i class="sw" style="background:${ROJO}"></i>${p.url ? `<a href="${esc(p.url)}" target="_blank" rel="noopener">${esc(p.titulo.slice(0, 120))}</a>` : esc(p.titulo.slice(0, 120))}
    <small>${esc(tag(p.fuente))} · ${esc(p.fecha ?? '')}${p.resultado ? ' · ' + esc(p.resultado) : ''}${p.ref ? ' · ' + esc(p.ref) : ''}${p.temas?.length ? ' · ' + esc(p.temas.join(', ')) : ''}</small></span></li>`).join('')}</ul>`;
}

function corpusHtml() {
  if (!S.corpus) return '';
  return `<details class="norma-corpus"><summary class="mono">Corpus normativo urbano (${S.corpus.temas.reduce((s, t) => s + t.articulos.length, 0)} artículos, Ley Chile)</summary>
    ${S.corpus.temas.map((t) => `<div class="sec">${esc(t.titulo)}</div><ul class="lst">${t.articulos.map((a) => `<li><span><a href="${esc(a.url)}" target="_blank" rel="noopener">${esc(a.norma)} art. ${esc(a.articulo)}</a>
      <small>${esc(a.porque)}</small></span></li>`).join('')}</ul>`).join('')}</details>`;
}

const ESTILO = `
.norma-tl{position:relative;margin:6px 0 10px 4px;border-left:2px solid ${ROJO}55;padding-left:12px}
.norma-tl .nt{display:flex;gap:8px;margin:0 0 7px;transition:opacity .4s ease-out}
.norma-tl .nt.off{opacity:.38}
.norma-tl .nt i{flex:none;width:18px;height:18px;margin-left:-22px;border-radius:50%;background:#160a0a;border:1.5px solid ${ROJO};color:#fca5a5;font:600 9.5px/15px 'IBM Plex Mono',monospace;text-align:center;font-style:normal;box-shadow:0 0 8px ${ROJO}66}
.norma-tl b{display:block;color:#fecaca;font-size:11.5px}.norma-tl span{display:block;font-size:11.5px;color:#e7e5ee}
.norma-tl small{display:block;color:#8b8798;font-size:10px}.norma-tl a,.norma-prec a,.norma-corpus a{color:#fca5a5;text-decoration:none;border-bottom:1px dotted #fca5a588}
.norma-kpi{display:flex;gap:6px;flex-wrap:wrap;margin:6px 0}.norma-kpi div{flex:1 1 30%;background:#1a0c0e;border:1px solid ${ROJO}33;border-radius:6px;padding:5px 7px}
.norma-kpi b{display:block;color:#fff;font:600 14px 'IBM Plex Mono',monospace}.norma-kpi small{color:#a8a3b5;font-size:9.5px}
.norma-corpus summary{cursor:pointer;color:#fca5a5;font-size:11px;margin:8px 0}`;

// ---------------------------------------------------------------- módulo
const mod: ModuloSim = {
  id: 'normativa', nombre: 'Norma y quién decide', orden: 70, estratos: ['norma'],
  pregunta: '¿Qué se puede construir aquí, quién decide cada paso del permiso y qué se ha judicializado en esta comuna?',
  ciencia: {
    metodo: 'Sin modelos: cruce espacial punto-en-polígono con zonas PRC (MINVU IDE) y normas numéricas OCUC/ECO ~2010; camino del permiso según el texto vigente de la LGUC, OGUC, Ley 19.300, Ley 17.288, Ley 20.958 y DS 1/2022 MMA leído con Croma (Ley Chile); precedentes = dictámenes de Contraloría y fallos de Cortes de Apelaciones y Suprema buscados con Croma por palabras clave y geolocalizados por el nombre de la comuna en la materia o carátula.',
    refs: ['Biblioteca del Congreso Nacional, Ley Chile (vía Croma, api.croma.run /cl/leychile)', 'Contraloría General de la República, dictámenes (vía Croma /cl/contraloria-cl)',
      'Poder Judicial de Chile, jurisprudencia (vía Croma /cl/pjud)', 'MINVU IDE, Planes Reguladores Comunales RM (geoide.minvu.cl)', 'Observatorio de Ciudades UC, Normativa vigente PRMS/PRC ~2010'],
  },

  async init(ctx) {
    const map = ctx.map;
    const st = document.createElement('style'); st.textContent = ESTILO; document.head.appendChild(st);
    const [corpus, lum, alt] = await Promise.all([getJ(ctx.data('sim/normativa/web/corpus.json')), getJ(ctx.data('sim/normativa/web/luminica_cut.json')),
      getJ(ctx.data('sim/normativa/web/altura_lite.geojson'))]);
    S.corpus = corpus; S.lum = lum ?? {}; S.altura = alt;
    map.addSource('norma-env', { type: 'geojson', data: EMPTY });
    map.addSource('norma-exc', { type: 'geojson', data: EMPTY });
    const antes = map.getLayer('anchor-overlay') ? 'anchor-overlay' : undefined;
    if (map.getSource('comunas')) {
      map.addLayer({ id: 'norma-halo', type: 'fill', source: 'comunas', layout: { visibility: 'none' }, paint: { 'fill-color': ROJO, 'fill-opacity': 0, 'fill-opacity-transition': { duration: 600 } } }, antes);
      map.addLayer({ id: 'norma-halo-l', type: 'line', source: 'comunas', layout: { visibility: 'none' }, paint: { 'line-color': ROJO, 'line-width': ['interpolate', ['linear'], ['zoom'], 8, 2, 14, 7], 'line-blur': ['interpolate', ['linear'], ['zoom'], 8, 3, 14, 10], 'line-opacity': 0 } }, antes);
    }
    map.addLayer({ id: 'norma-env', type: 'fill-extrusion', source: 'norma-env', filter: ['==', ['get', 't'], 'muro'], layout: { visibility: 'none' },
      paint: { 'fill-extrusion-color': ROJO, 'fill-extrusion-height': ['get', 'h'], 'fill-extrusion-base': 0, 'fill-extrusion-opacity': 0.42 } }, antes);
    map.addLayer({ id: 'norma-env-cap', type: 'fill-extrusion', source: 'norma-env', filter: ['==', ['get', 't'], 'tapa'], layout: { visibility: 'none' },
      paint: { 'fill-extrusion-color': '#fca5a5', 'fill-extrusion-height': ['get', 'h'], 'fill-extrusion-base': ['get', 'b'], 'fill-extrusion-opacity': 0.3 } }, antes);
    map.addLayer({ id: 'norma-exceso', type: 'fill-extrusion', source: 'norma-exc', layout: { visibility: 'none' },
      paint: { 'fill-extrusion-color': '#b91c1c', 'fill-extrusion-height': ['get', 'h'], 'fill-extrusion-base': ['get', 'b'], 'fill-extrusion-opacity': 0.75 } }, antes);
  },

  activar(ctx, on) {
    S.activo = on; const map = ctx.map;
    for (const id of CAPAS) if (map.getLayer(id)) map.setLayoutProperty(id, 'visibility', on ? 'visible' : 'none');
    if (on) {
      const el = ctx.panel('▮ Norma y quién decide');
      el.innerHTML = `<div class="note">Haz clic en un punto (sondear) o ubica un proyecto: verás qué norma rige, el camino del permiso con sus autoridades y los dictámenes y fallos de la comuna. Las comunas con halo rojo tienen historial de conflicto urbano.</div>${corpusHtml()}`;
      cargarConflicto(ctx).then(() => halos(map));
    }
  },

  async leer(ctx, sel: Seleccion): Promise<Lectura[]> {
    const out: Lectura[] = []; const p = sel.punto; const cut = sel.cut;
    const [prc] = await Promise.all([prcDe(ctx, cut), cargarConflicto(ctx), cargarPatrimonio(ctx)]);
    const zona = enPoligono(prc, p)?.properties as any;
    const alt = enPoligono(S.altura, p)?.properties as any;
    const geomSel = sel.proyecto?.poligono ?? turf.point(p);
    const zch = intersecta(S.zch, geomSel)?.properties as any; const mon = intersecta(S.cmn, geomSel)?.properties as any;
    const patrimonio = mon ? `${mon.CATEGORIA ?? 'Monumento'}: ${mon.NOMBRE ?? ''}`.trim() : zch ? `Zona de Conservación Histórica ${zch.NOM ?? zch.ZONA ?? ''}`.trim() : undefined;
    const lum = cut ? S.lum[cut] : undefined;
    const conf = cut ? S.conf[cut] : undefined;
    const lumTxt = lum ? (lum.zona_norma === 'area_astronomica' ? 'área de protección astronómica' : lum.zona_norma === 'resto_pais' ? 'resto del país' : lum.zona_norma.replace(/_/g, ' ')) : undefined;

    if (zona) out.push({ estrato: 'norma', etiqueta: `Zona PRC ${zona.zona}`, valor: zona.uso_simpl ?? zona.zona, nivel: 0.5, confianza: 'medido', fuente: `MINVU IDE, PRC ${zona.tipo_doc ?? ''} ${zona.num_doc ?? ''} (${zona.fecha_publicacion ?? 's/f'})`,
      detalle: `${zona.nombre_zona ?? ''}. Permite: ${(zona.usos_permitidos ?? '').slice(0, 140)}…` });
    else if (cut) out.push({ estrato: 'norma', etiqueta: 'Zona PRC', valor: 'sin capa', nivel: 0.1, confianza: 'medido', fuente: 'MINVU IDE (43 comunas RM)', detalle: 'No hay zonificación PRC abierta para este punto; consulta el Certificado de Informaciones Previas en la DOM.' });
    if (alt?.altura_max_m) out.push({ estrato: 'norma', etiqueta: 'Altura máxima normativa', valor: alt.altura_max_m, unidad: 'm', nivel: Math.min(1, alt.altura_max_m / 120), confianza: 'estimado',
      fuente: `OCUC, ${alt.fuente} ${alt.cod_prc} (base ~${alt.ano})`, detalle: `Base de ~2010, ${String(alt.chequeo_vigencia ?? '').toLowerCase()}: verifica con el PRC vigente. Densidad máx. ${alt.densidad_max_hab_ha ?? '–'} hab/ha.` });
    if (sel.proyecto && alt?.altura_max_m) {
      const d = sel.proyecto.altura - alt.altura_max_m;
      out.push({ estrato: 'norma', etiqueta: d > 0 ? 'Proyecto sobre la altura normativa' : 'Proyecto dentro de la altura', valor: `${d > 0 ? '+' : ''}${Math.round(d)}`, unidad: 'm', nivel: Math.min(1, Math.max(0.05, (sel.proyecto.altura / alt.altura_max_m) / 2)), confianza: 'estimado',
        fuente: 'Volumen propuesto vs. OCUC ~2010', detalle: d > 0 ? 'Requeriría cambio de plan, conjunto armónico u otra excepción (LGUC 107).' : 'No incluye rasantes ni distanciamientos (OGUC 2.6.3).' });
    }
    if (patrimonio) out.push({ estrato: 'norma', etiqueta: 'Protección patrimonial', valor: 'CMN / SEREMI', nivel: 0.8, confianza: 'medido', fuente: mon ? 'CMN, polígonos oficiales' : 'MINVU IDE, ZCH', detalle: `${patrimonio}. Obras requieren autorización ${mon ? 'del CMN (Ley 17.288)' : 'según PRC (LGUC 60)'}.` });
    if (lum) out.push({ estrato: 'norma', etiqueta: 'Norma lumínica DS 1/2022', valor: lumTxt!, nivel: lum.area_astronomica ? 0.9 : 0.3, confianza: 'medido', fuente: 'DS 1/2022 MMA (data/cielo)', detalle: 'Rige para todo alumbrado exterior; fiscaliza la SMA.' });
    if (conf) out.push({ estrato: 'norma', etiqueta: 'Conflicto urbano en la comuna', valor: conf.n_dictamenes + conf.n_fallos, unidad: 'casos', nivel: Math.min(1, Math.log10(1 + conf.n_dictamenes + conf.n_fallos) / 2.3), confianza: 'medido',
      fuente: 'Contraloría + Poder Judicial (Croma)', detalle: `${conf.n_dictamenes} dictámenes y ${conf.n_fallos} fallos urbanos geolocalizados; temas: ${Object.entries(conf.temas).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([t]) => t).join(', ')}.` });

    // panel + visual (el panel es del módulo: se ve cuando el módulo es protagonista)
    const el = ctx.panel('▮ Norma y quién decide');
    el.innerHTML = `<div class="norma-kpi"><div><b>${esc(zona?.zona ?? '–')}</b><small>zona PRC</small></div><div><b>${alt?.altura_max_m ?? '–'}${alt?.altura_max_m ? ' m' : ''}</b><small>altura máx. (≈2010)</small></div>
      <div><b>${conf ? conf.n_dictamenes + conf.n_fallos : 0}</b><small>dictámenes + fallos</small></div></div>
      <div class="sec">Camino del permiso</div>${camino({ patrimonio, zonaPrc: zona ? `zona ${zona.zona}` : undefined, proyecto: !!sel.proyecto, lum: lumTxt })}
      <div class="sec">Precedentes en ${esc(conf?.comuna ?? lum?.comuna ?? 'la comuna')}</div>${precedentesHtml(cut)}${corpusHtml()}`;
    envolvente(ctx.map, sel.proyecto?.poligono as any, alt?.altura_max_m, sel.proyecto?.altura);
    return out;
  },
};
export default mod;
