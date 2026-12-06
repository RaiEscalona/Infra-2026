// Zero Extra Budget · «Probar oportunidades» de un edificio existente del mapa: evaluación preliminar desde la geometría y los datos
// públicos (sombra exterior, fachada vegetada, aislación de cubierta, paneles), con su estado (Estimado / Requiere datos), qué dato la
// respalda, qué falta y qué se puede calcular. La misma evaluación alimenta la ficha del visor BIM («Ver en BIM 3D»).
// Base de comparación para un edificio existente: seguir usándolo y manteniéndolo desde hoy.
import type { Catalogo } from './calculo';
import { fmtCLP, fmtKg } from './calculo';
import type { EdificioSel } from '../../edificio_sel';
import { ORIENT_TXT, azimut, orientDe, ejePrincipal, grillaAlineada } from './volumetria';

export type Medida = 'trepadoras' | 'paneles' | 'verde';
export const MEDIDA_CORTO: Record<Medida, string> = { paneles: 'Paneles solares', verde: 'Plantas', trepadoras: 'Enredaderas' };
export const MEDIDA_TXT: Record<Medida, string> = { trepadoras: 'Fachada con trepadoras', paneles: 'Paneles solares', verde: 'Plantas en la cubierta' };
export interface Variante { medida: Medida; orient?: string; fraccion?: number; techo?: 'paneles' | 'verde' | null; fachada?: boolean }
/** Medidas activas: una para el techo (paneles o plantas, o ninguna) y enredaderas como agregado. Sin techo/fachada se deduce de «medida». */
export function activas(v: Variante): Medida[] {
  if (v.techo === undefined) v.techo = v.medida === 'paneles' || v.medida === 'verde' ? v.medida : null;
  if (v.fachada === undefined) v.fachada = v.medida === 'trepadoras';
  return [...(v.techo ? [v.techo] : []), ...(v.fachada ? ['trepadoras' as Medida] : [])];
}   // fraccion: parte del espacio útil libre de la cubierta (por defecto 0,6)
export const FRACCION_DEFECTO = 0.6;
export const JARDINERA_M2 = 1.2;   // jardinera de 0,6 × 2,0 m
export interface Cara { guid: string; orient: string; azimut: number; ancho: number; alto: number }
export interface DatosEdificio {
  ed: EdificioSel | null; caras: Cara[]; areaTecho: number; areaTechoFuente: string; pendienteTecho: number;
  vecinosConAltura: number | null; pvLocal?: import('./pv').PvLocal; geo?: { medida: Medida; n: number; total: number }; entorno?: { dato: string; estado: string; detalle: string }[];
  insumos: { uActual?: number; uPropuesta?: number; sistema?: 'electrico' | 'gas' | '' };
}
export interface Evaluacion { id: string; titulo: string; estado: 'Estimado' | 'Requiere datos'; porQue: string; dato: string; falta: string[]; resultados: [string, string][]; medidas: Medida[] }

// Exposición solar en Santiago (hemisferio sur): el norte recibe sol todo el año, el poniente la tarde de verano. Orden cualitativo, no horas de sol.
const EXPO: Record<string, [number, string]> = { N: [3, 'sol todo el año'], NO: [3, 'sol de mediodía y tarde'], O: [3, 'sol de tarde en verano'], NE: [2, 'sol de mañana y mediodía'],
  E: [2, 'sol de mañana'], SO: [1, 'sol bajo de tarde en verano'], SE: [1, 'sol bajo de mañana en verano'], S: [0, 'casi sin sol directo'] };

/** Caras de fachada agrupadas por orientación (de la volumetría o de las caras exteriores de un IFC). */
export function carasDe(fachadas: { guid: string; normal: number[]; ancho: number; alto: number }[]): Cara[] {
  return fachadas.map((f) => { const az = azimut(f.normal[0], f.normal[2]); return { guid: f.guid, orient: orientDe(az), azimut: Math.round(az), ancho: f.ancho, alto: f.alto }; });
}
export const orientaciones = (caras: Cara[]) => [...new Set(caras.map((c) => c.orient))].sort((a, b) => (EXPO[b]?.[0] ?? 0) - (EXPO[a]?.[0] ?? 0));
const areaOrient = (caras: Cara[], o?: string) => caras.filter((c) => !o || c.orient === o).reduce((s, c) => s + c.ancho * c.alto, 0);
const m2 = (v: number) => `${Math.round(v).toLocaleString('es-CL')} m²`;

export function evaluar(d: DatosEdificio, cat: Catalogo, v: Variante): Evaluacion[] {
  const os = orientaciones(d.caras), o = v.orient ?? os[0], expuestas = os.filter((x) => (EXPO[x]?.[0] ?? 0) >= 3);
  const alt = d.ed ? `${d.ed.altura_m != null ? `${Math.round(d.ed.altura_m)} m` : 'sin altura'} (${d.ed.alturaFuente}, confianza ${d.ed.confianza})` : 'del modelo IFC';
  const fv = cat.fotovoltaica, out: Evaluacion[] = [];
  out.push({ id: 'sombra', titulo: 'Sombra exterior', estado: 'Estimado', medidas: [],
    porQue: expuestas.length ? `Lados expuestos: ${expuestas.map((x) => `${ORIENT_TXT[x]} (${EXPO[x][1]})`).join(', ')}.` : 'Ningún lado mira al norte o al poniente: poca ganancia solar que controlar.',
    dato: `Orientación de cada lado desde la huella; altura ${alt}.`,
    falta: ['Ubicación y tamaño de las ventanas', d.vecinosConAltura != null && d.vecinosConAltura > 0 ? `Cálculo de sombra de vecinos (hay ${d.vecinosConAltura} edificios con altura a menos de 60 m: datos suficientes, cálculo pendiente)` : 'Altura de los edificios vecinos para calcular sus sombras'],
    resultados: [['Lado seleccionado', `${ORIENT_TXT[o] ?? o} · ${m2(areaOrient(d.caras, o))} de fachada`], ['Horas de sol / superficie sombreada', 'Requiere datos (no hay un cálculo de sombras que lo respalde)'],
      ['kWh, CO₂e y costo instalado', 'Requiere datos: ventanas, sistema de clima y precio cotizado de la celosía']] });
  {
    const f = cat.fachada_verde, cs = d.caras.filter((c) => c.orient === o), area = cs.reduce((s, c) => s + c.ancho * c.alto, 0) * 0.75, largo = cs.reduce((s, c) => s + c.ancho, 0);
    const sol = ['N', 'NO', 'O', 'NE'].includes(o ?? ''), e = f ? enredaderas(cat, area, largo, Array(30).fill(0.2468)) : null;
    out.push({ id: 'trepadoras', titulo: 'Fachada vegetada con trepadoras', estado: f ? 'Estimado' : 'Requiere datos', medidas: ['trepadoras'],
      porQue: `Sombrean el muro y enfrían por evapotranspiración: el muro baja ${f ? f.baja_temp_superficie.valor : 'varios grados'} (Pérez et al., clima mediterráneo); suman hábitat. Lado ${ORIENT_TXT[o] ?? o}${sol ? ', con sol fuerte' : ''}.`,
      dato: f ? `Cables de acero inoxidable cada 0,5 m (precios muroverde.cl 2026), enredaderas al pie en jardinera (Sodimac 2026); ahorro de enfriamiento de Coma et al. 2017; captura de Pfoser et al. 2013 (hiedra).` : 'Superficie del paño desde la huella × altura.',
      falta: ['Espacio para plantar al pie o lugar para la jardinera', 'Punto de agua y riego por goteo', 'Anclajes al muro (el calculista revisa el tipo de muro)', 'Ventanas reales (sin IFC se suponen: 25 % de vidrio)', 'Instalación en altura (andamio o grúa): por cotizar'],
      resultados: f && e ? [['Superficie cubierta', `${m2(area)} (sin ventanas)`], ['Especies sugeridas', sol ? f.especies_sol : f.especies_sombra],
        ['Costo de materiales', fmtCLP(e.costo)], ['Agua', `${Math.round(e.riego).toLocaleString('es-CL')} m³/año (${f.riego_l_m2_dia.valor} L/m²·día, ${f.dias_riego.valor} días)`],
        ['Carbono', `instalar ${fmtKg(e.inst)}; captura bruta ${fmtKg(e.cap30)} en 30 años (medida en hiedra; la poda devuelve parte; nativas sin medición)`]] : [['Superficie', m2(area)]] });
  }
  if (fv) {
    const fr = v.fraccion ?? FRACCION_DEFECTO, geo = d.geo?.medida === 'paneles' ? d.geo : null;
    const kwp = geo ? Math.round(geo.n * 0.4 * 10) / 10 : Math.floor((2 * fr * d.areaTecho * fv.fraccion_techo_util.valor) / fv.m2_por_kwp.valor) / 2;
    const kwhPv = kwp * fv.rendimiento.valor * fv.factor_orientacion.valor;
    out.push({ id: 'paneles', titulo: 'Paneles solares', estado: kwp > 0 ? 'Estimado' : 'Requiere datos', medidas: ['paneles'],
      porQue: 'Cubierta disponible en una ciudad con alta radiación (PVGIS Santiago 1.733 kWh/kWp al año).',
      dato: `Área de techo ${m2(d.areaTecho)} (${d.areaTechoFuente}); supuestos visibles: ${Math.round(fv.fraccion_techo_util.valor * 100)} % de techo útil, ${fv.m2_por_kwp.valor} m²/kWp, −15 % por orientación.`,
      falta: ['Sombras de vecinos y elementos en la azotea', d.pendienteTecho ? `Pendiente real (el modelo da ${Math.round(d.pendienteTecho)}°)` : 'Pendiente y forma real de la cubierta (se supone plana)', 'Obstáculos reales (sin IFC se suponen equipos en ~20 % de la cubierta, que los paneles evitan)', 'Consumo del edificio (dimensionar para autoconsumo)', 'Capacidad estructural de la cubierta (12-15 kg/m² con fijación)'],
      resultados: [['Potencia', geo ? `${(Math.round(kwp * 100) / 100).toLocaleString('es-CL')} kWp: ${geo.n} módulos de 400 Wp, el ${Math.round(fr * 100)} % de ${geo.total} posiciones libres` : `${(Math.round(kwp * 100) / 100).toLocaleString('es-CL')} kWp (${Math.round(fr * 100)} % del espacio útil estimado)`], ['Energía', `${Math.round(kwhPv).toLocaleString('es-CL')} kWh el primer año`],
        ['CO₂e de instalar', `+${fmtKg(kwp * fv.co2_kwp.valor)} (IEA PVPS, incluye inversor)`], ['Emisiones futuras', `${fmtKg(-kwhPv * fv.red.fe0.valor)} el primer año; la red baja hacia 2050`],
        ['Costo instalado', `${fmtCLP(kwp * fv.costo_kwp.valor)} (programa Casa Solar; mercado 1,0-4,0 M CLP/kWp)`]] });
  }
  const tv = cat.techo_verde;
  if (tv && (d.ed?.altura_m ?? 99) / 2.6 >= 3.5) {   // plantas en la cubierta: solo edificios de 4 pisos o más
    const fr = v.fraccion ?? FRACCION_DEFECTO, geo = d.geo?.medida === 'verde' ? d.geo : null, plano = d.pendienteTecho <= tv.pendiente_max_grados;
    const area = geo ? Math.round(geo.n * JARDINERA_M2) : Math.floor(fr * d.areaTecho * 0.8 * (JARDINERA_M2 / (2.1 * 1.8))), m = verdeM2(cat);
    out.push({ id: 'verde', titulo: 'Plantas en la cubierta', estado: plano && area > 0 ? 'Estimado' : 'Requiere datos', medidas: ['verde'],
      porQue: 'Retienen agua lluvia, bajan la temperatura de la cubierta, capturan carbono y suman hábitat para polinizadores con especies nativas de secano (Z04).',
      dato: `Jardineras de polipropileno (Sodimac 2026) con plantas a $3.000 (Z04); carbono de fabricar de Kuronuma et al. 2018; captura medida por Getter et al. 2009 y Kuronuma et al. 2018.`,
      falta: ['Capacidad estructural donde se apoyan las jardineras', 'Estado de la impermeabilización', 'Zonas ocupadas reales (equipos, estanques, salas de máquinas)', 'Punto de agua y riego por goteo', 'Precio de sustrato e instalación'],
      resultados: plano ? [['Jardineras', geo ? `${geo.n} (el ${Math.round(fr * 100)} % de ${geo.total} posiciones libres), ${m2(area)} plantados` : `${m2(area)} plantados (${Math.round(fr * 100)} % del espacio útil estimado)`],
        ['Costo', `${fmtCLP(area * m.costo)} en jardineras y plantas`], ['Agua', `retiene ~${Math.round(tv.retencion.valor * 100)} % de la lluvia; riego ${Math.round((area * tv.riego_mm.valor) / 1000).toLocaleString('es-CL')} m³/año`],
        ['Carbono a 30 años', `${fmtKg(area * m.neto)}: fabricar y mantener ${fmtKg(area * (m.inst + m.mant30))}, captura ${fmtKg(area * m.cap30)} (punto medio entre sedum sin riego y gramíneas regadas)`]]
        : [['Pendiente', `${Math.round(d.pendienteTecho)}°: sobre ${tv.pendiente_max_grados}° no se apoyan jardineras sin estructura`]] });
  }
  return out;
}

/** Plantas en jardineras: costo y carbono a 30 años por m² plantado (captura = punto medio entre Getter 2009 y Kuronuma 2018). */
export function verdeM2(cat: Catalogo) {
  const tv = cat.techo_verde!, cb = tv.captura_baja?.valor ?? 0.69, ca = tv.captura_alta?.valor ?? 2.5, cap = (cb + ca) / 2, mant = tv.mantencion_co2?.valor ?? 0.33;
  const neto = (c: number) => tv.co2_m2.valor + 30 * (mant - c);
  return { costo: tv.costo_m2.valor, inst: tv.co2_m2.valor, mant30: 30 * mant, cap30: 30 * cap, neto: neto(cap), rango: [neto(ca), neto(cb)] as [number, number] };
}
/** Enredaderas sobre cables: m² de muro cubierto (sin ventanas) y largo del lado → costo, carbono y agua. */
export function enredaderas(cat: Catalogo, area: number, largo: number, red: number[]) {
  const f = cat.fachada_verde!, V = (k: string) => f[k].valor as number;
  const costo = area * (V('cable_ml_m2') * V('precio_cable_ml') + V('soportes_m2') * V('precio_soporte')) + largo * (V('plantas_ml') * (cat.techo_verde?.precio_planta?.valor ?? 3000) + V('jardinera_ml'));
  const inst = area * V('cable_ml_m2') * V('masa_cable_kg_ml') * V('co2_inox') + largo * 0.4 * V('co2_jardinera_m2');
  const kwh = V('ahorro_enfriamiento') * (V('enfriamiento_base') / V('cop')) * area * (V('fondo_recinto') / 2.6);
  const evit = red.reduce((s, x) => s + kwh * x, 0), cap30 = area * V('captura') * 30;
  return { costo, inst, kwh, evit, cap30, neto: inst - cap30 - evit, riego: (area * V('riego_l_m2_dia') * V('dias_riego')) / 1000 };
}

export interface Kpi { k: string; v: string; nota?: string; clase?: 'neg' | 'pos' | ''; n?: number }
/** Impacto de la medida elegida: inversión, carbono neto a 30 años y el indicador propio de cada medida. Usa el conteo real del visor si existe. */
export function kpis(d: DatosEdificio, cat: Catalogo, v: Variante, red: number[]): Kpi[] {
  const fr = v.fraccion ?? FRACCION_DEFECTO, geo = d.geo?.medida === v.medida ? d.geo : null, sg = (x: number) => `${x > 0 ? '+' : x < 0 ? '−' : ''}${fmtKg(Math.abs(x))}`;
  if (v.medida === 'paneles' && cat.fotovoltaica) {
    const fv = cat.fotovoltaica, kwp = geo ? geo.n * 0.4 : (fr * d.areaTecho * fv.fraccion_techo_util.valor) / fv.m2_por_kwp.valor;
    const kwh1 = kwp * (d.pvLocal ? d.pvLocal.anual : fv.rendimiento.valor * fv.factor_orientacion.valor), inst = kwp * fv.co2_kwp.valor;
    const evit = red.reduce((s, f, a) => s + kwh1 * Math.pow(1 - fv.degradacion_anual.valor, a) * f, 0), neto = inst - evit;
    let acc = inst, anio = 0; for (let a = 0; a < red.length && !anio; a++) { acc -= kwh1 * Math.pow(1 - fv.degradacion_anual.valor, a) * red[a]; if (acc <= 0) anio = a + 1; }
    return [{ k: 'Inversión', v: fmtCLP(kwp * fv.costo_kwp.valor), nota: 'instalado, programa Casa Solar', n: kwp * fv.costo_kwp.valor },
      { k: 'Carbono a 30 años', v: sg(neto), n: neto, nota: `instalar ${sg(inst)} · evita ${sg(-evit)}`, clase: neto < 0 ? 'neg' : 'pos' },
      { k: 'Energía', v: `${Math.round(kwh1).toLocaleString('es-CL')} kWh/año`, nota: `${(Math.round(kwp * 10) / 10).toLocaleString('es-CL')} kWp` },
      d.pvLocal ? { k: 'Ahorro anual aprox.', v: fmtCLP(kwh1 * d.pvLocal.valorKwh), nota: `en la cuenta de luz · ${d.pvLocal.ciudad} · se netea ${anio ? `en el año ${anio}` : 'después de 30 años'}`, clase: 'neg' }
        : { k: 'Se netea', v: anio ? `año ${anio}` : 'después de 30 años', nota: 'el carbono de fabricarlos' }];
  }
  if (v.medida === 'verde' && cat.techo_verde) {
    const tv = cat.techo_verde, area = geo ? geo.n * JARDINERA_M2 : fr * d.areaTecho * 0.8 * (JARDINERA_M2 / (2.1 * 1.8)), m = verdeM2(cat);
    return [{ k: 'Inversión', v: fmtCLP(area * m.costo), nota: 'jardineras y plantas; sustrato, riego e instalación por cotizar', n: area * m.costo },
      { k: 'Carbono a 30 años', v: sg(area * m.neto), n: area * m.neto, nota: `instalar ${sg(area * (m.inst + m.mant30))} · captura ${sg(-area * m.cap30)} (rango ${sg(area * m.rango[0])} a ${sg(area * m.rango[1])})`, clase: m.neto < 0 ? 'neg' : 'pos' },
      { k: 'Superficie plantada', v: `${Math.round(area).toLocaleString('es-CL')} m²`, nota: geo ? `${geo.n} jardineras` : '' },
      { k: 'Agua', v: `${Math.round((area * tv.riego_mm.valor) / 1000).toLocaleString('es-CL')} m³/año de riego`, nota: `retiene ~${Math.round(tv.retencion.valor * 100)} % de la lluvia que cae en ellas` }];
  }
  const cs = d.caras.filter((c) => c.orient === v.orient), largo = cs.reduce((s, c) => s + c.ancho, 0), a = cs.reduce((s, c) => s + c.ancho * c.alto, 0) * 0.75;
  if (!cat.fachada_verde) return [{ k: 'Fachada cubierta', v: `${Math.round(a)} m²` }];
  const e = enredaderas(cat, a, largo, red);
  return [{ k: 'Inversión', v: fmtCLP(e.costo), nota: 'cables, soportes, plantas y jardinera al pie; instalación en altura por cotizar', n: e.costo },
    { k: 'Carbono a 30 años', v: sg(e.neto), n: e.neto, nota: `instalar ${sg(e.inst)} · captura bruta ${sg(-e.cap30)} · menos aire acondicionado ${sg(-e.evit)}`, clase: e.neto < 0 ? 'neg' : 'pos' },
    { k: 'Fachada cubierta', v: `${Math.round(a).toLocaleString('es-CL')} m²`, nota: `lado ${ORIENT_TXT[v.orient ?? ''] ?? v.orient ?? ''}, sin las ventanas (~25 %)` },
    { k: 'Energía y agua', v: `−${Math.round(e.kwh).toLocaleString('es-CL')} kWh/año`, nota: `si hay aire acondicionado; riego ${Math.round(e.riego).toLocaleString('es-CL')} m³/año` }];
}

export function tarjetaHTML(e: Evaluacion, esc: (s: unknown) => string, opc: { boton?: boolean; abierta?: boolean } = {}) {
  return `<details class="op" ${opc.abierta ? 'open' : ''} data-op="${e.id}"><summary><b>${esc(e.titulo)}</b> <span class="est ${e.estado === 'Estimado' ? 'e' : 'r'}">${e.estado}</span></summary>
    <p><b>Por qué aparece.</b> ${esc(e.porQue)}</p><p><b>Dato que la respalda.</b> ${esc(e.dato)}</p>
    <ul class="res">${e.resultados.map(([k, v]) => `<li><b>${esc(k)}</b> ${esc(v)}</li>`).join('')}</ul>
    ${e.falta.length ? `<p><b>Falta verificar.</b></p><ul class="falta">${e.falta.map((f) => `<li>${esc(f)}</li>`).join('')}</ul>` : ''}
    ${opc.boton ? `<p>${e.medidas.map((m) => `<button class="zb" data-ver="${m}">Ver «${esc(MEDIDA_TXT[m])}» en BIM 3D</button>`).join(' ')}</p>` : ''}</details>`;
}

export const CSS_OP = `.op{border:1px solid #30363d;border-radius:8px;padding:8px 10px;margin:8px 0;background:#161b22}.op summary{cursor:pointer}.op p{margin:6px 0}
.op .est{font-size:11px;padding:1px 7px;border-radius:9px;margin-left:6px}.op .est.e{background:#1f6f43}.op .est.r{background:#7a4b00}
.op ul{margin:4px 0 4px 18px;padding:0}.op li{margin:2px 0}.zb{background:#21262d;color:#e6edf3;border:1px solid #30363d;border-radius:7px;padding:5px 9px;cursor:pointer;font:inherit;margin:2px 4px 2px 0}
.zb:hover{border-color:#2f81f7}.zb:focus-visible,.op summary:focus-visible{outline:3px solid #f0b429;outline-offset:1px}`;

/** Geometría simple de la propuesta para la escena «después» (marco del visor). Devuelve el grupo y los GUID resaltados. */
export function propuesta(THREE: any, v: Variante, anclajes: { fachadas: any[]; techos: any[] }, ventanas: any[] = [], obstaculos: any[] = []): { grupo: any; resaltar: string[]; n: number; total: number } {
  const g = new THREE.Group(), res: string[] = []; let n = 0, total = 0;
  for (const m of activas(v)) {
    const r = propuestaUna(THREE, { ...v, medida: m }, anclajes, ventanas, obstaculos); g.add(r.grupo); res.push(...r.resaltar);
    if (m !== 'trepadoras') { n = r.n; total = r.total; }
  }
  return { grupo: g, resaltar: res, n, total };
}

function propuestaUna(THREE: any, v: Variante, anclajes: { fachadas: any[]; techos: any[] }, ventanas: any[] = [], obstaculos: any[] = []): { grupo: any; resaltar: string[]; n: number; total: number } {
  let nUsadas = 0, nTotal = 0;
  // toma la fracción pedida llenando hileras completas en orden (no salteado), para que se lea como «cuánto del techo»
  const tomar = (pos: [number, number][], ang: number) => { const c = Math.cos(ang), s = Math.sin(ang); pos.sort((a, b) => (-a[0] * s + a[1] * c) - (-b[0] * s + b[1] * c) || (a[0] * c + a[1] * s) - (b[0] * c + b[1] * s));
    const k = Math.round(pos.length * (v.fraccion ?? FRACCION_DEFECTO)); nTotal += pos.length; nUsadas += k; return pos.slice(0, k); };
  const ocupado = (x: number, y: number, z: number) => obstaculos.some((b) => b.containsPoint(new THREE.Vector3(x, y, z)));
  const hueco = (p: any) => ventanas.some((b) => b.containsPoint(p));   // cajas de ventanas ya agrandadas por el visor
  const g = new THREE.Group(), res: string[] = [];
  const caras = anclajes.fachadas.filter((f) => orientDe(azimut(f.normal[0], f.normal[2])) === v.orient);
  const mat = (c: number, o: any = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.8, ...o });
  for (const f of v.medida === 'paneles' || v.medida === 'verde' ? [] : caras) {
    res.push(f.guid);
    const n = new THREE.Vector3(f.normal[0], 0, f.normal[2]).normalize(), t = new THREE.Vector3(-n.z, 0, n.x), c = new THREE.Vector3(...f.punto);
    const base = c.clone().addScaledVector(new THREE.Vector3(0, 1, 0), -f.alto / 2), rotY = Math.atan2(t.x, t.z);
    const caja = (w: number, h: number, d: number, m: any, p: any) => { const me = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); me.position.copy(p); me.rotation.y = rotY - Math.PI / 2; g.add(me); };
    if ((v.medida as string) === 'celosia') {
      const m = mat(0xc9a36b); for (let s = -f.ancho / 2 + 0.2; s < f.ancho / 2; s += 0.35) caja(0.06, f.alto * 0.92, 0.18, m, base.clone().addScaledVector(t, s).addScaledVector(n, 0.45).setY(base.y + f.alto * 0.5));
    } else if (v.medida === 'trepadoras') {
      const cab = mat(0x6e7681, { metalness: 0.6 }); for (let s = -f.ancho / 2 + 0.3; s < f.ancho / 2; s += 0.6) caja(0.02, f.alto * 0.95, 0.02, cab, base.clone().addScaledVector(t, s).addScaledVector(n, 0.15).setY(base.y + f.alto * 0.48));
      const n2 = Math.max(1, Math.floor(f.ancho / 0.6) * Math.floor((f.alto * 0.9) / 0.6)), im = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.33, 0), mat(0xffffff, { flatShading: true }), n2);
      const tonos = [0x4f7f36, 0x6b9b42, 0x3a6a33, 0x86a84c].map((x) => new THREE.Color(x)), M = new THREE.Matrix4(); let k = 0;
      for (let s = -f.ancho / 2 + 0.3; s < f.ancho / 2 && k < n2; s += 0.6) for (let y = 0.3; y < f.alto * 0.9 && k < n2; y += 0.6) {
        if (hueco(base.clone().addScaledVector(t, s).setY(base.y + y))) continue;   // no se cubren las ventanas
        const r = Math.abs(Math.sin(k * 12.9898) * 43758.5) % 1; const p = base.clone().addScaledVector(t, s + (r - 0.5) * 0.2).addScaledVector(n, 0.2).setY(base.y + y);
        M.makeScale(1 + r * 0.4, 1 + r * 0.4, 0.6).setPosition(p); im.setMatrixAt(k, M); im.setColorAt(k, tonos[Math.floor(r * 4)]); k++; }
      im.count = k; im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true; im.computeBoundingSphere(); im.frustumCulled = false; g.add(im);
      caja(f.ancho, 0.5, 0.6, mat(0x6b4f35), base.clone().addScaledVector(n, 0.4).setY(base.y + 0.25));
    }
  }
  if (v.medida === 'paneles' || v.medida === 'verde') for (const tc of anclajes.techos) {
    res.push(tc.guid);
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(tc.superficie, 3)); geo.computeVertexNormals();
    if ((v.medida as string) === 'aislacion') { const me = new THREE.Mesh(geo, mat(0xe8d27a, { side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 })); me.position.y += 0.12; g.add(me); }
    else {
      // paneles y plantas alineados al eje del edificio, a ≥ 0,5 m de cada borde y fuera de equipos, núcleos y parapetos
      const b = new THREE.Box3().setFromBufferAttribute(geo.getAttribute('position')), P = tc.poligono as [number, number][], ang = ejePrincipal(P), M = new THREE.Matrix4(), Q = new THREE.Quaternion();
      // plano de la cubierta (inclinada o plana) desde su primer triángulo: altura y(x, z) e inclinación de los paneles
      const S = tc.superficie as number[], A = new THREE.Vector3(S[0], S[1], S[2]), Bv = new THREE.Vector3(S[3], S[4], S[5]), C = new THREE.Vector3(S[6], S[7], S[8]);
      const nrm = new THREE.Vector3().subVectors(Bv, A).cross(new THREE.Vector3().subVectors(C, A)).normalize(); if (nrm.y < 0) nrm.negate();
      const inclinado = tc.pendiente_grados > 5 && nrm.y > 0.2, yEn = (x: number, z: number) => (inclinado ? A.y - (nrm.x * (x - A.x) + nrm.z * (z - A.z)) / nrm.y - 0.05 : tc.cota);
      const y = tc.cota, libre = (x: number, z: number) => !ocupado(x, yEn(x, z) + 0.3, z);
      const Qplano = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), nrm);
      if (v.medida === 'verde') {
        // jardineras de 0,6 × 2,0 m a lo largo del eje, en hileras cada 1,8 m (pasillo de 1,2 m), con 3 plantas cada una
        const jar = tomar(grillaAlineada(P, ang, 2.1, 1.8, 2.0, 0.6, 0.5, libre), ang);
        const caja = new THREE.InstancedMesh(new THREE.BoxGeometry(2.0, 0.45, 0.6), mat(0x8a6a4a), Math.max(1, jar.length));
        const pl = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.3, 0), mat(0xffffff, { flatShading: true }), Math.max(1, jar.length * 3));
        const tonos = [0x5f8f3e, 0x7ba34a, 0x3f6e3a, 0x9bb55a, 0xb9a24a].map((x) => new THREE.Color(x)); Q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), -ang);
        const c = Math.cos(ang), s = Math.sin(ang);
        jar.forEach(([x, z], i) => { M.compose(new THREE.Vector3(x, y + 0.23, z), Q, new THREE.Vector3(1, 1, 1)); caja.setMatrixAt(i, M);
          for (let k = 0; k < 3; k++) { const r = Math.abs(Math.sin((i * 3 + k) * 12.9898) * 43758.5) % 1, u = (k - 1) * 0.65;
            M.compose(new THREE.Vector3(x + u * c, y + 0.6 + r * 0.1, z + u * s), Q, new THREE.Vector3(1.1, 0.8 + r * 0.8, 1.1)); pl.setMatrixAt(i * 3 + k, M); pl.setColorAt(i * 3 + k, tonos[Math.floor(r * 5)]); } });
        caja.count = jar.length; pl.count = jar.length * 3;
        for (const im of [caja, pl]) { im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true; im.computeBoundingSphere(); im.frustumCulled = false; if (jar.length) g.add(im); }
        continue;
      }
      // módulos de 1,0 × 1,7 m en hileras a lo largo del eje (1,05 m entre módulos, 2,2 m entre hileras para que no se sombreen), inclinados 10°
      const pos = tomar(grillaAlineada(P, ang, 1.05, inclinado ? 1.75 : 2.2, 1.0, 1.7, 0.5, libre), ang);
      const im = new THREE.InstancedMesh(new THREE.BoxGeometry(1.0, 0.04, 1.7), mat(0x1b3a7a, { roughness: 0.2, metalness: 0.7 }), Math.max(1, pos.length));
      // plana: inclinados 10° al norte en hileras; inclinada: apoyados sobre el agua del techo (siguen su pendiente)
      if (inclinado) Q.copy(Qplano).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), -ang)); else Q.setFromEuler(new THREE.Euler(-0.17, -ang, 0, 'YXZ'));
      pos.forEach(([x, z], i) => { M.compose(new THREE.Vector3(x, yEn(x, z) + (inclinado ? 0.12 : 0.35), z), Q, new THREE.Vector3(1, 1, 1)); im.setMatrixAt(i, M); });
      im.count = pos.length; im.instanceMatrix.needsUpdate = true; im.computeBoundingSphere(); im.frustumCulled = false; if (pos.length) g.add(im);
    }
  }
  return { grupo: g, resaltar: res, n: nUsadas, total: nTotal };
}
