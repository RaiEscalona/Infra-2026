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
export interface Variante { medida: Medida; orient?: string; fraccion?: number }   // fraccion: parte del espacio útil libre de la cubierta (por defecto 0,6)
export const FRACCION_DEFECTO = 0.6;
export const JARDINERA_M2 = 1.2;   // jardinera de 0,6 × 2,0 m
export interface Cara { guid: string; orient: string; azimut: number; ancho: number; alto: number }
export interface DatosEdificio {
  ed: EdificioSel | null; caras: Cara[]; areaTecho: number; areaTechoFuente: string; pendienteTecho: number;
  vecinosConAltura: number | null; geo?: { medida: Medida; n: number; total: number }; entorno?: { dato: string; estado: string; detalle: string }[];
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
  out.push({ id: 'trepadoras', titulo: 'Fachada vegetada con trepadoras', estado: 'Requiere datos', medidas: ['trepadoras'],
    porQue: `Bajan la temperatura superficial del paño y suman hábitat; se compara con una celosía sobre el mismo lado (${ORIENT_TXT[o] ?? o}).`,
    dato: `Superficie del paño desde la huella × altura; contexto de calor y verde del entorno (Landsat LST, Sentinel NDVI).`,
    falta: ['Ventanas reales (sin IFC se suponen: 25 % de vidrio, un piso cada 2,6 m en vivienda o 3,5 m en oficinas)', 'Espacio para plantar al pie (jardinera o suelo)', 'Riego disponible (en fachada no hay dato de consumo por especie)', 'Anclajes y soporte (cables o malla) en el muro', 'Especie: ver el catálogo de nativas de Z04'],
    resultados: [['Superficie intervenida', m2(areaOrient(d.caras, o))], ['Celosía en el mismo paño', m2(areaOrient(d.caras, o))], ['Costo, riego y CO₂e', 'Requiere datos (sin precio chileno verificado de fachada vegetada)']] });
  if (fv) {
    const fr = v.fraccion ?? FRACCION_DEFECTO, geo = d.geo?.medida === 'paneles' ? d.geo : null;
    const kwp = geo ? Math.round(geo.n * 0.4 * 10) / 10 : Math.floor((2 * fr * d.areaTecho * fv.fraccion_techo_util.valor) / fv.m2_por_kwp.valor) / 2;
    const kwhPv = kwp * fv.rendimiento.valor * fv.factor_orientacion.valor;
    out.push({ id: 'paneles', titulo: 'Paneles solares', estado: kwp > 0 ? 'Estimado' : 'Requiere datos', medidas: ['paneles'],
      porQue: 'Cubierta disponible en una ciudad con alta radiación (PVGIS Santiago 1.733 kWh/kWp al año).',
      dato: `Área de techo ${m2(d.areaTecho)} (${d.areaTechoFuente}); supuestos visibles: ${Math.round(fv.fraccion_techo_util.valor * 100)} % de techo útil, ${fv.m2_por_kwp.valor} m²/kWp, −15 % por orientación.`,
      falta: ['Sombras de vecinos y elementos en la azotea', d.pendienteTecho ? `Pendiente real (el modelo da ${Math.round(d.pendienteTecho)}°)` : 'Pendiente y forma real de la cubierta (se supone plana)', 'Obstáculos reales (sin IFC se suponen equipos en ~20 % de la cubierta, que los paneles evitan)', 'Consumo del edificio (dimensionar para autoconsumo)', 'Capacidad estructural de la cubierta (12-15 kg/m² con fijación)'],
      resultados: [['Potencia', geo ? `${kwp} kWp: ${geo.n} módulos de 400 Wp, el ${Math.round(fr * 100)} % de ${geo.total} posiciones libres` : `${kwp} kWp (${Math.round(fr * 100)} % del espacio útil estimado)`], ['Energía', `${Math.round(kwhPv).toLocaleString('es-CL')} kWh el primer año`],
        ['CO₂e de instalar', `+${fmtKg(kwp * fv.co2_kwp.valor)} (IEA PVPS, incluye inversor)`], ['Emisiones futuras', `${fmtKg(-kwhPv * fv.red.fe0.valor)} el primer año; la red baja hacia 2050`],
        ['Costo instalado', `${fmtCLP(kwp * fv.costo_kwp.valor)} (programa Casa Solar; mercado 1,0-4,0 M CLP/kWp)`]] });
  }
  const tv = cat.techo_verde;
  if (tv) {
    const fr = v.fraccion ?? FRACCION_DEFECTO, geo = d.geo?.medida === 'verde' ? d.geo : null, plano = d.pendienteTecho <= tv.pendiente_max_grados;
    // jardineras de 0,6 × 2,0 m en hileras con pasillo de 1,2 m (ocupan ~32 % de la cubierta libre)
    const area = geo ? Math.round(geo.n * JARDINERA_M2) : Math.floor(fr * d.areaTecho * 0.8 * (JARDINERA_M2 / (2.1 * 1.8)));
    out.push({ id: 'verde', titulo: 'Plantas en la cubierta', estado: plano && area > 0 ? 'Estimado' : 'Requiere datos', medidas: ['verde'],
      porQue: 'Retiene agua lluvia, baja la temperatura de la cubierta y suma hábitat para polinizadores con especies nativas de secano (Z04).',
      dato: `Área de techo ${m2(d.areaTecho)} (${d.areaTechoFuente}); plantas en jardineras de 0,6 × 2,0 m en hileras con pasillo de mantención.`,
      falta: ['Capacidad estructural de la cubierta (~120 kg/m² saturado)', 'Estado de la impermeabilización y barrera antirraíz', 'Zonas ocupadas (equipos de clima, estanques, salas de máquinas)', 'Acceso para mantención y punto de agua para riego'],
      resultados: plano ? [['Jardineras', geo ? `${geo.n} (el ${Math.round(fr * 100)} % de ${geo.total} posiciones libres), ${m2(area)} plantados` : `${m2(area)} plantados (${Math.round(fr * 100)} % del espacio útil estimado)`], ['Costo', `${fmtCLP(area * tv.costo_m2.valor)} (precio estimado, sin cotización chilena)`],
        ['Agua', `retiene ~${Math.round(tv.retencion.valor * 100)} % de la lluvia; riego ${Math.round((area * tv.riego_mm.valor) / 1000).toLocaleString('es-CL')} m³/año`],
        ['CO₂e de instalar', `+${fmtKg(area * tv.co2_m2.valor)} (supuesto); no se compensa con captura`]] : [['Pendiente', `${Math.round(d.pendienteTecho)}°: sobre ${tv.pendiente_max_grados}° un techo verde extensivo no se sostiene`]] });
  }
  return out;
}

export interface Kpi { k: string; v: string; nota?: string; clase?: 'neg' | 'pos' | '' }
/** Impacto de la medida elegida: inversión, carbono neto a 30 años y el indicador propio de cada medida. Usa el conteo real del visor si existe. */
export function kpis(d: DatosEdificio, cat: Catalogo, v: Variante, red: number[]): Kpi[] {
  const fr = v.fraccion ?? FRACCION_DEFECTO, geo = d.geo?.medida === v.medida ? d.geo : null, sg = (x: number) => `${x > 0 ? '+' : x < 0 ? '−' : ''}${fmtKg(Math.abs(x))}`;
  if (v.medida === 'paneles' && cat.fotovoltaica) {
    const fv = cat.fotovoltaica, kwp = geo ? geo.n * 0.4 : (fr * d.areaTecho * fv.fraccion_techo_util.valor) / fv.m2_por_kwp.valor;
    const kwh1 = kwp * fv.rendimiento.valor * fv.factor_orientacion.valor, inst = kwp * fv.co2_kwp.valor;
    const evit = red.reduce((s, f, a) => s + kwh1 * Math.pow(1 - fv.degradacion_anual.valor, a) * f, 0), neto = inst - evit;
    let acc = inst, anio = 0; for (let a = 0; a < red.length && !anio; a++) { acc -= kwh1 * Math.pow(1 - fv.degradacion_anual.valor, a) * red[a]; if (acc <= 0) anio = a + 1; }
    return [{ k: 'Inversión', v: fmtCLP(kwp * fv.costo_kwp.valor), nota: 'instalado, programa Casa Solar' },
      { k: 'Carbono a 30 años', v: sg(neto), nota: `instalar ${sg(inst)} · evita ${sg(-evit)}`, clase: neto < 0 ? 'neg' : 'pos' },
      { k: 'Energía', v: `${Math.round(kwh1).toLocaleString('es-CL')} kWh/año`, nota: `${(Math.round(kwp * 10) / 10).toLocaleString('es-CL')} kWp` },
      { k: 'Se netea', v: anio ? `año ${anio}` : 'después de 30 años', nota: 'el carbono de fabricarlos' }];
  }
  if (v.medida === 'verde' && cat.techo_verde) {
    const tv = cat.techo_verde, area = geo ? geo.n * JARDINERA_M2 : fr * d.areaTecho * 0.8 * (JARDINERA_M2 / (2.1 * 1.8));
    return [{ k: 'Inversión', v: fmtCLP(area * tv.costo_m2.valor), nota: 'precio estimado, sin cotización' },
      { k: 'Carbono a 30 años', v: sg(area * tv.co2_m2.valor), nota: 'instalar; la captura de las plantas no lo compensa', clase: 'pos' },
      { k: 'Superficie plantada', v: `${Math.round(area).toLocaleString('es-CL')} m²`, nota: geo ? `${geo.n} jardineras` : '' },
      { k: 'Agua', v: `${Math.round((area * tv.riego_mm.valor) / 1000).toLocaleString('es-CL')} m³/año de riego`, nota: `retiene ~${Math.round(tv.retencion.valor * 100)} % de la lluvia que cae en ellas` }];
  }
  const a = d.caras.filter((c) => c.orient === v.orient).reduce((s, c) => s + c.ancho * c.alto, 0);
  return [{ k: 'Inversión', v: 'Requiere datos', nota: 'sin precio chileno verificado de fachada vegetada' }, { k: 'Carbono a 30 años', v: 'Requiere datos', nota: 'falta especie, riego y soporte' },
    { k: 'Fachada cubierta', v: `${Math.round(a).toLocaleString('es-CL')} m²`, nota: `lado ${ORIENT_TXT[v.orient ?? ''] ?? v.orient ?? ''}, sin las ventanas` }, { k: 'Efecto', v: 'menos calor en el muro', nota: 'mayor en lados al norte y poniente' }];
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
      const y = tc.pendiente_grados > 5 ? b.max.y : tc.cota, libre = (x: number, z: number) => !ocupado(x, y + 0.3, z);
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
      const pos = tomar(grillaAlineada(P, ang, 1.05, 2.2, 1.0, 1.7, 0.5, libre), ang);
      const im = new THREE.InstancedMesh(new THREE.BoxGeometry(1.0, 0.04, 1.7), mat(0x1b3a7a, { roughness: 0.2, metalness: 0.7 }), Math.max(1, pos.length));
      Q.setFromEuler(new THREE.Euler(-0.17, -ang, 0, 'YXZ'));
      pos.forEach(([x, z], i) => { M.compose(new THREE.Vector3(x, y + 0.35, z), Q, new THREE.Vector3(1, 1, 1)); im.setMatrixAt(i, M); });
      im.count = pos.length; im.instanceMatrix.needsUpdate = true; im.computeBoundingSphere(); im.frustumCulled = false; if (pos.length) g.add(im);
    }
  }
  return { grupo: g, resaltar: res, n: nUsadas, total: nTotal };
}
