// Zero Extra Budget · del 3D de hoy al 3D del plan (pasos ① a ⑧ del flujo del equipo):
//   ① modelo (elementos con GUID, fuente y confianza) → ② candidatos (partida × medida) → ③ filtro (permitida, condicionada, excluida con
//   su motivo) → ④ optimizador (mínimo carbono con presupuesto y plazo) → ⑤ plan (cambios por GUID) → ⑤b segunda revisión de TODOS los
//   guardrails sobre el plan completo, recalculado de forma independiente; si algo falla se excluye al responsable y se vuelve a ④ →
//   ⑥ 3D del plan → ⑦ estimado ≠ verificado → ⑧ trazabilidad (ID reproducible del plan).
import { NIVELES, cantidades, derivada, cuentaElemento, type Catalogo, type Dato, type Elemento, type Escenario, type Nivel, type Opcion, type Resultado } from './calculo';

export type Etapa = 'diseno' | 'permiso' | 'obra';
export const ETAPA_TXT: Record<Etapa, string> = { diseno: 'Diseño (anteproyecto)', permiso: 'Permiso aprobado, obra sin iniciar', obra: 'Obra gruesa en ejecución' };

export interface ContextoObra { pv_local?: import('./pv').PvLocal; viviendas?: number | null; plazo_base_dias: number; gg_pct: number; etapa: Etapa; zona_termica?: string | null; fuente: string; rendimiento_pv?: number | null; fuente_pv?: string; superficie_util_m2?: number | null;
  candados?: { nombre: string; regla: string; motivo: string }[] }
export const CONTEXTO_DEFECTO: ContextoObra = { plazo_base_dias: 150, gg_pct: 0.15, etapa: 'permiso', zona_termica: null,
  fuente: 'Supuesto: obra de 150 días y gastos generales de 15 % del costo directo (Z02 midió 7,3-22,8 % en itemizados chilenos)' };

export interface Restricciones { nivelMax: Nivel; etapa: Etapa; diasMax: number; costoPlazo: boolean; robusto: boolean; excluidas: string[] /* 'partida|medida' */; forzadas: string[]; cubierta: 'nada' | 'paneles' | 'verde'; pendienteTecho?: number; pvKwp?: number | null }

export type EstadoCand = 'permitida' | 'condicionada' | 'excluida';
export interface Candidato { kwh: number; op30: number; de30: number; opTexto: string; clave: string; partida: string; op: Opcion; cantidad: number; dc: number; de: number; dias: number; diasDetalle: string; elementos: string[];
  estado: EstadoCand; motivos: string[]; condiciones: string[]; verificado: boolean }
export type EstadoG = 'ok' | 'condicion' | 'aviso' | 'falla';
export interface Chequeo { id: string; nombre: string; estado: EstadoG; detalle: string }
export interface Descarte { partida: string; op: Opcion | null; nombre: string; motivo: string; regla: string; paso: '③ filtro' | '⑤b revisión' | 'usuario' }
export interface Plan {
  id: string; esc: Escenario; cambios: Candidato[]; candidatos: Candidato[]; porQueNo: Descarte[];
  revision: Chequeo[]; iteraciones: number; dias: number; op30: number; kwh: number; candados: { nombre: string; regla: string; motivo: string }[]; costoPlazo: number; costoDia: number; restr: Restricciones; ctx: ContextoObra; pv: PV | null; verde: Verde | null;
}
export interface Verde { area: number; areaTecho: number; costo: number; co2: number; riego_m3: number; carga: number; limite: 'presupuesto' | 'techo' | 'pendiente' | 'sin ahorro'; pendiente: number }
export interface PV { kwp: number; kwpTecho: number; area: number; techo: number; costo: number; co2: number; kwh1: number; limite: 'presupuesto' | 'techo' | 'sin ahorro' | 'usuario';
  serie: number[] /* balance acumulado kgCO2e por año (0..30): + es deuda de carbono incorporado */; anioNeteo: number | null; neto30: number; rendimiento: number; fuenteRend: string }

const VERIF = new Set(['medido', 'oficial', 'cotizacion']);
const verificado = (d: Dato) => VERIF.has(d.tipo);
/** Nivel efectivo: en anteproyecto no hay permiso que modificar, así que lo que exigiría modificación de proyecto pasa a validación profesional. */
let etapaActual: Etapa = 'permiso';
const nivelDe = (o: Opcion): Nivel => (etapaActual === 'diseno' && o.viabilidad.nivel === 'tramite' ? 'revision' : o.viabilidad.nivel);

/** ② Candidatos: cada partida presente en el modelo × cada medida del catálogo, con su efecto en costo, carbono y plazo. */
/** Factores de la red eléctrica año a año (kgCO2e/kWh), de 2026 a 2055, con la trayectoria del catálogo. */
export function redAnual(cat: Catalogo, anios = 30): number[] {
  const r = cat.fotovoltaica?.red; if (!r) return Array(anios).fill(0.2468);
  return Array.from({ length: anios }, (_, i) => { const a = r.anio0 + i + 1; return Math.max(r.fe2050.valor, r.fe0.valor + ((r.fe2050.valor - r.fe0.valor) * (a - r.anio0)) / (2050 - r.anio0)); });
}

export function candidatos(res: Resultado, cat: Catalogo, ctx: ContextoObra = CONTEXTO_DEFECTO): Candidato[] {
  const out: Candidato[] = [], Q = cantidades(res.elementos, cat), red = redAnual(cat), sumRed = red.reduce((s, x) => s + x, 0);
  const totVent = (Q['ventana_pvc'] ?? 0) + (Q['ventana'] ?? 0) + (Q['ventana_madera'] ?? 0);
  for (const [k, cant] of Object.entries(Q)) {
    const p = cat.partidas[k]; if (!p) continue;
    const elems = res.elementos.filter((e) => (p.cantidad_desde ? derivada(p, e) > 0 : e.partidas.some((x) => x.partida === k)));
    for (const op of p.opciones) {
      const pz = op.plazo; let dias = pz?.dias ?? 0, diasDetalle = dias ? `${dias} días` : '';
      if (pz?.por) {
        const els = res.elementos.filter((e) => e.clase === pz.por!.clase && e.partidas.some((x) => x.partida === pz.por!.partida)
          && !(pz.por!.excluir_nombre && new RegExp(pz.por!.excluir_nombre, 'i').test(e.nombre ?? '')));
        diasDetalle = `${els.length} elemento(s) × ${dias} días = ${els.length * dias} días${els.length ? `: ${els.map((e) => e.nombre ?? e.guid).join('; ')}` : ''}`;
        dias *= els.length;
      }
      // energía de operación evitada (kWh/año) y su carbono a 30 años con la red que se descarboniza; no paga nada del presupuesto
      const o = op.operacion; let kwh = 0, opTexto = '';
      if (o && ctx.superficie_util_m2) {
        const esc = o.escala.tipo === 'fraccion' ? Math.min(1, totVent ? cant / totVent / (o.escala.base_fraccion ?? 1) : 0) : o.escala.tipo === 'factor' ? o.escala.valor ?? 1 : 1;
        kwh = o.kwh_m2_anio * ctx.superficie_util_m2 * esc;
        opTexto = `${o.kwh_m2_anio} kWh/m²·año × ${Math.round(ctx.superficie_util_m2).toLocaleString('es-CL')} m² útiles${esc !== 1 ? ` × ${esc.toFixed(2)} (${o.escala.texto ?? ''})` : ''} = ${Math.round(kwh).toLocaleString('es-CL')} kWh/año`;
      }
      const op30 = -kwh * sumRed;
      const de = cant * (op.qty_mult * op.co2.valor - p.co2.valor);
      out.push({ kwh, op30, de30: de + op30, opTexto, clave: `${k}|${op.id}`, partida: k, op, diasDetalle, cantidad: cant, dc: cant * (op.qty_mult * op.costo.valor - p.costo.valor), de,
        dias, elementos: elems.map((e) => e.guid), estado: 'permitida', motivos: [], condiciones: [], verificado: verificado(op.costo) && verificado(op.co2) });
    }
  }
  return out;
}

const RE_DIVISORIO = /divisor|medianer|cortafuego|F-\d+/i;
const RE_HUMEDO = /baño|bano|cocina|lavader/i;

/** ③ Filtro legal y técnico: permitida, condicionada (con su condición) o excluida (con su regla), sin optimizar todavía. */
export function filtrar(cs: Candidato[], res: Resultado, cat: Catalogo, r: Restricciones): Descarte[] {
  etapaActual = r.etapa;
  const des: Descarte[] = [];
  const porGuid = new Map(res.elementos.map((e) => [e.guid, e]));
  for (const c of cs) {
    const p = cat.partidas[c.partida]; const est = c.op.estructura?.tipo ?? 'ninguno';
    const excluir = (motivo: string, regla: string, paso: Descarte['paso'] = '③ filtro') => { c.estado = 'excluida'; c.motivos.push(motivo); des.push({ partida: c.partida, op: c.op, nombre: c.op.nombre, motivo, regla, paso }); };
    if (r.excluidas.includes(c.clave)) { excluir('Lo descartaste para ver el efecto de los demás cambios.', 'Decisión del usuario', 'usuario'); continue; }
    if (NIVELES.indexOf(nivelDe(c.op)) > NIVELES.indexOf(r.nivelMax)) { excluir(`Requiere «${c.op.viabilidad.aprueba}» (${nivelDe(c.op)}); el nivel elegido llega hasta ${r.nivelMax}.`, 'Nivel de viabilidad (Z13-Z15)'); continue; }
    if (r.etapa === 'obra' && p.estructural) { excluir('La obra gruesa ya está contratada o en ejecución: no se cambian partidas estructurales.', 'G4 · Etapa de la obra'); continue; }
    if (r.etapa === 'obra' && c.op.diseno) { excluir('Con la obra en ejecución no se cambia la forma ni las fachadas.', 'G10 · Cambios de diseño según la etapa'); continue; }
    if (r.etapa !== 'diseno' && est === 'resistencia' && nivelDe(c.op) !== 'tramite') { excluir('Con permiso aprobado, un cambio de resistencia exige modificación de proyecto (OGUC 5.1.17).', 'G5 · Estructura'); continue; }
    if (c.op.fuego) {
      const div = c.elementos.map((g) => porGuid.get(g)).filter((e): e is Elemento => !!e && RE_DIVISORIO.test(e.nombre ?? ''));
      if (div.length) { excluir(`Material combustible en ${div.length} elemento(s) divisorio(s) entre viviendas (p. ej. «${div[0].nombre}»).`, 'G6 · Fuego, OGUC título 4 capítulo 3'); continue; }
    }
    if (est !== 'ninguno') c.condiciones.push(`Estructura: ${c.op.estructura!.texto}`);
    if (c.op.humedad) {
      const hum = c.elementos.map((g) => porGuid.get(g)).filter((e) => e && RE_HUMEDO.test(e.nombre ?? ''));
      if (hum.length) c.condiciones.push(`Humedad: ${hum.length} elemento(s) en recinto húmedo; usar placa RH y ventilar (G7).`);
    }
    if (c.op.luz) c.condiciones.push('Luz natural: verificar la iluminación mínima de cada recinto (OGUC 4.1.2) y la intención del arquitecto (G9).');
    if (c.op.diseno && r.etapa !== 'diseno') c.condiciones.push('Con permiso aprobado, cambiar fachadas exige modificación de proyecto (G10).');
    if (c.op.fuego) c.condiciones.push('Fuego: verificar la resistencia al fuego exigida al elemento (OGUC 4.3).');
    c.estado = c.condiciones.length ? 'condicionada' : 'permitida';
  }
  return des;
}

/** ④ Optimizador exacto: por partida, base o una medida no excluida; mínimo carbono con costo + costo del plazo ≤ base y días ≤ máximo. */
function optimizar(res: Resultado, cat: Catalogo, cs: Candidato[], r: Restricciones, costoDia: number, prohibidas: Set<Candidato>): { eleccion: Map<string, Candidato | null>; dc: number; de: number; dias: number } {
  const partidas = [...new Set(cs.map((c) => c.partida))];
  const slots = partidas.map((k) => { const f = cs.find((c) => c.partida === k && r.forzadas.includes(c.clave));
    return (f ? [f] : [null, ...cs.filter((c) => c.partida === k && c.estado !== 'excluida' && !prohibidas.has(c))]) as (Candidato | null)[]; });
  const diasF = cs.filter((c) => r.forzadas.includes(c.clave)).reduce((s, c) => s + c.dias, 0);
  const comb = slots.reduce((n, s) => n * s.length, 1);
  let mejor: { e: number; c: number; d: number; idx: number[] } | null = null;
  const evalua = (idx: number[]) => {
    let dc = 0, de = 0, d = 0;
    idx.forEach((j, i) => { const c = slots[i][j]; if (c) { dc += c.dc; de += c.de30; d += c.dias; } });
    const costo = dc + (r.costoPlazo ? Math.max(0, d) * costoDia : 0);
    if (costo > 1e-6 || d - diasF > r.diasMax) return;
    if (!mejor || de < mejor.e - 1e-9 || (Math.abs(de - mejor.e) <= 1e-9 && costo < mejor.c)) mejor = { e: de, c: costo, d, idx: idx.slice() };
  };
  if (comb <= 2e6) {
    const idx = slots.map(() => 0);
    for (let n = 0; n < comb; n++) { evalua(idx); for (let i = 0; i < slots.length; i++) { if (++idx[i] < slots[i].length) break; idx[i] = 0; } }
  } else {
    // Greedy de respaldo (catálogos grandes): primero lo que ahorra en todo; después, kg evitados por peso mientras quepa.
    const idx = slots.map(() => 0); let dc = 0, d = 0;
    const lista = slots.flatMap((s, i) => s.map((c, j) => ({ i, j, c }))).filter((x) => x.c && x.c.de30 < 0);
    lista.sort((a, b) => (a.c!.dc <= 0 ? -1e12 : 0) + a.c!.de30 / Math.max(1, a.c!.dc) - ((b.c!.dc <= 0 ? -1e12 : 0) + b.c!.de30 / Math.max(1, b.c!.dc)));
    for (const x of lista) if (!idx[x.i] && dc + x.c!.dc + (r.costoPlazo ? Math.max(0, d + x.c!.dias) * costoDia : 0) <= 0 && d + x.c!.dias - diasF <= r.diasMax) { idx[x.i] = x.j; dc += x.c!.dc; d += x.c!.dias; }
    evalua(idx);
  }
  const m: { e: number; c: number; d: number; idx: number[] } = mejor ?? { e: 0, c: 0, d: 0, idx: slots.map(() => 0) };
  const eleccion = new Map(partidas.map((k, i) => [k, slots[i][m.idx[i]]]));
  return { eleccion, dc: [...eleccion.values()].reduce((s, c) => s + (c?.dc ?? 0), 0), de: m.e, dias: m.d };
}

/** ⑤b Segunda revisión: TODOS los guardrails sobre el plan completo, con costos y carbono recalculados elemento por elemento. */
export function revisar(res: Resultado, cat: Catalogo, esc: Escenario, cambios: Candidato[], r: Restricciones, costoDia: number): { chequeos: Chequeo[]; culpable: Candidato | null; regla: string } {
  const sum = (s: Escenario | null) => res.elementos.reduce((a, e) => { const k = cuentaElemento(e, cat, s); a.c += k.costo; a.e += k.co2; return a; }, { c: 0, e: 0 });
  const antes = sum(null), desp = sum(esc);
  const dias = cambios.reduce((s, c) => s + c.dias, 0), cPlazo = r.costoPlazo ? Math.max(0, dias) * costoDia : 0;
  const diasLibres = dias - cambios.filter((c) => r.forzadas.includes(c.clave)).reduce((s, c) => s + c.dias, 0);
  const dc = desp.c - antes.c + cPlazo;
  const ch: Chequeo[] = []; let culpable: Candidato | null = null, regla = '';
  const peor = (f: (c: Candidato) => number) => cambios.reduce<Candidato | null>((m, c) => (!m || f(c) > f(m) ? c : m), null);
  const fmt = (v: number) => `$${Math.round(v).toLocaleString('es-CL')}`;
  ch.push({ id: 'G1', nombre: 'Presupuesto', estado: dc <= 1 ? 'ok' : 'falla',
    detalle: `Materiales ${dc - cPlazo <= 0 ? '−' : '+'}${fmt(Math.abs(dc - cPlazo))}${cPlazo ? ` + plazo ${fmt(cPlazo)}` : ''} = ${dc <= 0 ? '−' : '+'}${fmt(Math.abs(dc))} frente al costo base (recalculado por elemento).` });
  if (dc > 1 && !culpable) { culpable = peor((c) => c.dc + c.dias * costoDia); regla = 'G1 · Presupuesto'; }
  // Pesimista: +15 % al precio supuesto de la alternativa; +5 % si la base comparte el mismo supuesto (solo la diferencia es incierta).
  const SUP = ['supuesto', 'ilustrativo'];
  const extra = (c: Candidato) => (SUP.includes(c.op.costo.tipo) ? (SUP.includes(cat.partidas[c.partida].costo.tipo) ? 0.05 : 0.15) * c.cantidad * c.op.qty_mult * c.op.costo.valor : 0);
  const sube = cambios.reduce((s, c) => s + extra(c), 0);
  ch.push({ id: 'G2', nombre: 'Presupuesto con precios pesimistas', estado: dc + sube <= 1 ? 'ok' : r.robusto ? 'falla' : 'aviso',
    detalle: sube ? `Con precios supuestos pesimistas (+15 %, o +5 % si la base usa el mismo supuesto) (${fmt(sube)}) el plan queda en ${dc + sube <= 0 ? '−' : '+'}${fmt(Math.abs(dc + sube))}.` : 'Ningún cambio depende de un precio supuesto.' });
  if (r.robusto && dc + sube > 1 && !culpable) { culpable = peor((c) => (extra(c) ? extra(c) + c.dc : -1e12)); regla = 'G2 · Presupuesto con precios pesimistas'; }
  ch.push({ id: 'G3', nombre: 'Plazo', estado: diasLibres <= r.diasMax ? (dias > 0 ? 'condicion' : 'ok') : 'falla',
    detalle: dias > 0 ? `+${dias} días en la ruta crítica (máximo aceptado ${r.diasMax}).${r.costoPlazo ? ` Gastos generales: ${fmt(costoDia)} por día.` : ''}` : 'Sin días extra en la ruta crítica.' });
  if (diasLibres > r.diasMax && !culpable) { culpable = peor((c) => (r.forzadas.includes(c.clave) ? -1 : c.dias)); regla = 'G3 · Plazo'; }
  const estr = cambios.filter((c) => cat.partidas[c.partida].estructural || (c.op.estructura?.tipo ?? 'ninguno') !== 'ninguno');
  const enObra = r.etapa === 'obra' ? estr.filter((c) => cat.partidas[c.partida].estructural) : [];
  ch.push({ id: 'G4', nombre: 'Etapa de la obra', estado: enObra.length ? 'falla' : 'ok', detalle: enObra.length ? `En obra no se cambia «${enObra[0].op.nombre}».` : ETAPA_TXT[r.etapa] + ': sin conflicto.' });
  if (enObra.length && !culpable) { culpable = enObra[0]; regla = 'G4 · Etapa de la obra'; }
  const resist = cambios.filter((c) => c.op.estructura?.tipo === 'resistencia');
  const malRes = r.etapa !== 'diseno' ? resist.filter((c) => nivelDe(c.op) !== 'tramite') : [];
  ch.push({ id: 'G5', nombre: 'Estructura', estado: malRes.length ? 'falla' : estr.length ? 'condicion' : 'ok',
    detalle: estr.length ? `${estr.length} cambio(s) con efecto estructural: firma del calculista${resist.length ? `; ${resist.length} cambia(n) la resistencia y exige(n) recálculo` : ''}. Combinados no suman carga (ninguno agrega peso).` : 'Ningún cambio toca la estructura.' });
  if (malRes.length && !culpable) { culpable = malRes[0]; regla = 'G5 · Estructura'; }
  const porGuid = new Map(res.elementos.map((e) => [e.guid, e]));
  const fuego = cambios.filter((c) => c.op.fuego && c.elementos.some((g) => RE_DIVISORIO.test(porGuid.get(g)?.nombre ?? '')));
  ch.push({ id: 'G6', nombre: 'Fuego', estado: fuego.length ? 'falla' : cambios.some((c) => c.op.fuego) ? 'condicion' : 'ok',
    detalle: fuego.length ? `«${fuego[0].op.nombre}» queda en un muro divisorio.` : cambios.some((c) => c.op.fuego) ? 'Materiales combustibles solo en elementos no divisorios: verificar resistencia al fuego exigida.' : 'Sin materiales combustibles nuevos.' });
  if (fuego.length && !culpable) { culpable = fuego[0]; regla = 'G6 · Fuego'; }
  const hum = cambios.filter((c) => c.op.humedad && c.elementos.some((g) => RE_HUMEDO.test(porGuid.get(g)?.nombre ?? '')));
  ch.push({ id: 'G7', nombre: 'Humedad', estado: hum.length ? 'condicion' : 'ok', detalle: hum.length ? 'Madera en recintos húmedos: placa RH y ventilación.' : 'Sin madera nueva en recintos húmedos.' });
  const luz = cambios.filter((c) => c.op.luz);
  ch.push({ id: 'G9', nombre: 'Luz natural e intención de diseño', estado: luz.length ? 'condicion' : 'ok',
    detalle: luz.length ? `«${luz[0].op.nombre}»: verificar iluminación mínima de recintos (OGUC 4.1.2) con el arquitecto.` : 'Ningún cambio reduce la luz natural.' });
  const dis = cambios.filter((c) => c.op.diseno), disObra = r.etapa === 'obra' ? dis : [];
  ch.push({ id: 'G10', nombre: 'Cambios de diseño según la etapa', estado: disObra.length ? 'falla' : dis.length ? (r.etapa === 'diseno' ? 'ok' : 'condicion') : 'ok',
    detalle: dis.length ? `${dis.length} cambio(s) de diseño; ${r.etapa === 'diseno' ? 'en anteproyecto no exigen trámite' : r.etapa === 'permiso' ? 'con permiso exigen modificación de proyecto' : 'en obra no caben'}.` : 'Sin cambios de diseño.' });
  if (disObra.length && !culpable) { culpable = disObra[0]; regla = 'G10 · Cambios de diseño según la etapa'; }
  const sup = cambios.filter((c) => !c.verificado);
  ch.push({ id: 'G8', nombre: 'Confianza de los datos', estado: sup.length ? 'aviso' : 'ok',
    detalle: sup.length ? `${sup.length} de ${cambios.length} cambio(s) usan un precio o factor estimado: ${sup.map((c) => c.op.nombre.split(' (')[0]).join('; ')}.` : 'Todos los cambios usan datos verificados (EPD, tabla oficial o cotización).' });
  return { chequeos: ch, culpable, regla };
}

function hash(s: string) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36).toUpperCase(); }

/** Adición fotovoltaica pagada con la holgura del plan: kWp que caben en la plata y en el techo, y balance de carbono año a año. */
export function fotovoltaica(res: Resultado, cat: Catalogo, ctx: ContextoObra, holgura: number, kwpFijo: number | null = null): PV | null {
  const fv = cat.fotovoltaica; if (!fv) return null;
  const techo = areaTecho(res); if (!techo) return null;
  const area = techo * fv.fraccion_techo_util.valor, kwpTecho = Math.floor((2 * area) / fv.m2_por_kwp.valor) / 2;
  const kwpPlata = Math.max(0, Math.floor((2 * holgura) / fv.costo_kwp.valor) / 2);
  const kwp = Math.round((kwpFijo != null ? kwpFijo : Math.min(kwpTecho, kwpPlata)) * 100) / 100;   // sin restos de coma flotante (28 × 0,4 = 11.200000000000001)   // kwpFijo: el usuario eligió cuánta cubierta cubrir
  // con lugar conocido: PVGIS de la ciudad más cercana según la orientación de cada agua; si no, el valor general con −15 % por orientación
  const rendimiento = ctx.pv_local ? ctx.pv_local.anual : (ctx.rendimiento_pv ?? fv.rendimiento.valor) * fv.factor_orientacion.valor;
  const co2 = kwp * fv.co2_kwp.valor, serie = [co2]; let acc = co2, anioNeteo: number | null = null;
  for (let a = 1; a <= fv.vida_anios; a++) {
    const anio = fv.red.anio0 + a, f = Math.max(fv.red.fe2050.valor, fv.red.fe0.valor + ((fv.red.fe2050.valor - fv.red.fe0.valor) * (anio - fv.red.anio0)) / (2050 - fv.red.anio0));
    acc -= kwp * rendimiento * Math.pow(1 - fv.degradacion_anual.valor, a - 1) * f; serie.push(acc);
    if (anioNeteo === null && acc <= 0) anioNeteo = a;
  }
  return { kwp, kwpTecho, area, techo, costo: kwp * fv.costo_kwp.valor, co2, kwh1: kwp * rendimiento, serie, anioNeteo, neto30: acc, rendimiento,
    fuenteRend: ctx.pv_local?.detalle ?? ctx.fuente_pv ?? fv.rendimiento.fuente, limite: kwpFijo != null ? 'usuario' : kwp <= 0 ? 'sin ahorro' : kwpPlata <= kwpTecho ? 'presupuesto' : 'techo' };
}

function areaTecho(res: Resultado) {
  return res.elementos.filter((e) => /azotea|cubierta|techo|roof/i.test(e.nombre ?? '')).reduce((s, e) =>
    s + Math.max(0, ...e.partidas.filter((p) => /cubierta|aislacion/.test(p.partida)).map((p) => p.cantidad)), 0);
}

/** Adición: techo verde extensivo pagado con la holgura del plan, hasta el techo útil; se descarta en techos de más de 30°. */
export function techoVerde(res: Resultado, cat: Catalogo, holgura: number, pendiente = 0): Verde | null {
  const tv = cat.techo_verde; if (!tv) return null;
  const techo = areaTecho(res); if (!techo) return null;
  const util = techo * (cat.fotovoltaica?.fraccion_techo_util.valor ?? 0.5) * 1.6;      // sin separación de paneles: ~80 % del techo
  const porPlata = Math.max(0, holgura / tv.costo_m2.valor);
  const area = pendiente > tv.pendiente_max_grados ? 0 : Math.floor(Math.min(util, porPlata));
  return { area, areaTecho: techo, costo: area * tv.costo_m2.valor, co2: area * tv.co2_m2.valor, riego_m3: (area * tv.riego_mm.valor) / 1000,
    carga: tv.carga_kg_m2.valor, pendiente, limite: pendiente > tv.pendiente_max_grados ? 'pendiente' : area <= 0 ? 'sin ahorro' : porPlata <= util ? 'presupuesto' : 'techo' };
}

/** Corre ② → ⑤b con re-optimización hasta que la segunda revisión no tenga fallas (máx. 8 vueltas). */
export function planificar(res: Resultado, cat: Catalogo, r: Restricciones, ctx: ContextoObra): Plan {
  const cs = candidatos(res, cat, ctx);
  const porQueNo = filtrar(cs, res, cat, r);
  for (const k of ctx.candados ?? []) porQueNo.push({ partida: '', op: null, nombre: k.nombre, motivo: k.motivo, regla: k.regla, paso: '③ filtro' });
  const base = res.elementos.reduce((s, e) => s + cuentaElemento(e, cat, null).costo, 0);
  const co2b = res.elementos.reduce((s, e) => s + cuentaElemento(e, cat, null).co2, 0);
  const costoDia = (ctx.gg_pct * base) / Math.max(1, ctx.plazo_base_dias);
  const prohibidas = new Set<Candidato>(); let it = 0;
  let out: { esc: Escenario; cambios: Candidato[]; revision: Chequeo[]; dias: number } | null = null;
  while (it < 8) {
    it++;
    const o = optimizar(res, cat, cs, r, costoDia, prohibidas);
    const eleccion = Object.fromEntries([...o.eleccion].map(([k, c]) => [k, c?.op.id ?? 'base']));
    const cambios = [...o.eleccion.values()].filter((c): c is Candidato => !!c);
    const escP: Escenario = { nivel_max: r.nivelMax, eleccion, costo_base: 0, costo: 0, co2_base_kg: 0, co2_kg: 0, delta_costo: 0, delta_co2_kg: 0, delta_co2_pct: 0 };
    const rv = revisar(res, cat, escP, cambios, r, costoDia);
    out = { esc: escP, cambios, revision: rv.chequeos, dias: o.dias };
    if (!rv.culpable || r.forzadas.includes(rv.culpable.clave)) break;
    prohibidas.add(rv.culpable);
    porQueNo.push({ partida: rv.culpable.partida, op: rv.culpable.op, nombre: rv.culpable.op.nombre, motivo: rv.chequeos.find((c) => rv.regla.startsWith(c.id))?.detalle ?? '', regla: rv.regla, paso: '⑤b revisión' });
  }
  const { esc: e, cambios, revision, dias } = out!;
  const desp = res.elementos.reduce((a, el) => { const k = cuentaElemento(el, cat, e); a.c += k.costo; a.e += k.co2; return a; }, { c: 0, e: 0 });
  const cPlazo = r.costoPlazo ? Math.max(0, dias) * costoDia : 0;
  const holg = base - desp.c - cPlazo;
  const pv = r.cubierta === 'paneles' ? fotovoltaica(res, cat, ctx, holg, r.pvKwp ?? null) : null;
  const verde = r.cubierta === 'verde' ? techoVerde(res, cat, holg, r.pendienteTecho ?? 0) : null;
  if (pv && pv.kwp > 0) revision.push({ id: 'G9', nombre: 'Fotovoltaica', estado: 'condicion',
    detalle: `${pv.kwp.toLocaleString('es-CL')} kWp en ${(pv.kwp * cat.fotovoltaica!.m2_por_kwp.valor).toFixed(1)} m² de cubierta, pagados con el ahorro: ${cat.fotovoltaica!.estructura.texto}` });
  const cPv = (pv?.costo ?? 0) + (verde?.costo ?? 0);
  Object.assign(e, { costo_base: Math.round(base), costo: Math.round(desp.c + cPlazo + cPv), co2_base_kg: Math.round(co2b), co2_kg: Math.round(desp.e + (verde?.co2 ?? 0)),
    delta_costo: Math.round(desp.c + cPlazo + cPv - base), delta_co2_kg: Math.round(desp.e + (verde?.co2 ?? 0) - co2b), delta_co2_pct: co2b ? Math.round((10000 * (desp.e + (verde?.co2 ?? 0) - co2b)) / co2b) / 100 : 0 });
  // Medidas que pasaron el filtro pero el optimizador no eligió: se dice por qué (plazo, presupuesto o una mejor en la misma partida).
  const elegidas = new Set(cambios), ya = new Set(porQueNo.map((d) => d.partida + '|' + (d.op?.id ?? '')));
  const holgura = -e.delta_costo;
  for (const c of cs) {
    if (c.estado === 'excluida' || elegidas.has(c) || ya.has(c.partida + '|' + c.op.id)) continue;
    const otra = cambios.find((x) => x.partida === c.partida);
    const motivo = c.dias > r.diasMax - (dias - (otra?.dias ?? 0)) ? `Agrega ${c.dias} días a la ruta crítica y el máximo aceptado es ${r.diasMax}.`
      : c.de30 >= 0 ? 'No baja el carbono (materiales + operación a 30 años).'
      : otra ? `En esta partida conviene más «${otra.op.nombre}».`
      : c.dc + (r.costoPlazo ? c.dias * costoDia : 0) > holgura + cPv ? `Cuesta ${Math.round(c.dc + (r.costoPlazo ? c.dias * costoDia : 0)).toLocaleString('es-CL')} CLP y el ahorro del plan no alcanza para pagarlo.`
      : 'El optimizador encontró una combinación con menos carbono sin ella.';
    porQueNo.push({ partida: c.partida, op: c.op, nombre: c.op.nombre, motivo, regla: c.dias > r.diasMax ? 'G3 · Plazo' : '④ Optimizador', paso: '⑤b revisión' });
  }
  const id = 'ZEB-' + hash(JSON.stringify([res.id, res.catalogo, r, ctx, e.eleccion]));
  const op30 = cambios.reduce((s, c) => s + c.op30, 0), kwh = cambios.reduce((s, c) => s + c.kwh, 0);
  return { id, esc: e, cambios, candidatos: cs, porQueNo, revision, iteraciones: it, dias, costoPlazo: cPlazo, costoDia, restr: r, ctx, pv, verde, op30, kwh, candados: ctx.candados ?? [] };
}

/** ⑧ Plan exportable: cada cambio con sus GUID, su regla, su dato y la corrida que lo reproduce. */
export function exportar(plan: Plan, res: Resultado, cat: Catalogo) {
  return {
    plan_id: plan.id, generado: new Date().toISOString(), edificio: res.id, nombre: res.nombre, catalogo: cat.version, restricciones: plan.restr, contexto: plan.ctx,
    fotovoltaica: plan.pv, resumen: { costo_base: plan.esc.costo_base, costo_plan: plan.esc.costo, co2_base_kg: plan.esc.co2_base_kg, co2_plan_kg: plan.esc.co2_kg, dias_extra: plan.dias, costo_plazo: Math.round(plan.costoPlazo) },
    cambios: plan.cambios.map((c) => ({ partida: c.partida, medida: c.op.id, nombre: c.op.nombre, cantidad: c.cantidad, unidad: cat.partidas[c.partida].unidad,
      delta_costo: Math.round(c.dc), delta_co2_kg: Math.round(c.de), kwh_anio: Math.round(c.kwh), co2_operacion_30a_kg: Math.round(c.op30), dias: c.dias, estado: c.estado, condiciones: c.condiciones,
      aprueba: c.op.viabilidad.aprueba, nivel: c.op.viabilidad.nivel, datos: c.verificado ? 'verificado' : 'estimado',
      fuentes: { co2: c.op.co2.fuente, costo: c.op.costo.fuente }, elementos: c.elementos })),
    por_que_no: plan.porQueNo.map((d) => ({ partida: d.partida, medida: d.op?.id ?? null, nombre: d.nombre, paso: d.paso, regla: d.regla, motivo: d.motivo })),
    revision: plan.revision, iteraciones: plan.iteraciones,
  };
}
