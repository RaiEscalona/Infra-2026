// NETEO · MV · del plan del edificio (plan_edificio.ts) a finalistas del Worker: genes para lo que ya dibuja el motor, escena
// materializada con cada intervención (tipo, cara, tramo, por qué e impacto) y métricas del evaluador completo + lo del catálogo.
import type { EscenaNeteo, Finalista, RestriccionesNeteo, Metrica } from './tipos';
import { genomaVacio, evaluar, plano, materializar, type Coef, type Prep, type Elite, crearCorrida } from './motor';
import { evaluarCompleto, frenteAReferencia, type CoefCompletos } from './evaluador';
import { viabilidadYNormas } from './viabilidad';
import { cargaTechoMax, cota, violaciones } from './restricciones';
import { perfilEdificio, planesEdificio, genomaDePlan, type PlanEstrategia, type ItemPlan } from './plan_edificio';

export interface ClimaLocal { lst?: number | null; ndvi?: number | null }
type Res = ReturnType<ReturnType<typeof crearCorrida>['resultado']>;
const ELEMENTO: Record<string, string> = { envolvente: 'fachada', energia: 'techo', agua: 'techo', techo: 'techo', verde: 'fachada', primer_piso: 'entorno', volumen: 'volumen', materiales: 'materiales' };

/** Suma lo que el catálogo agrega (fuera de los genes del motor) a una métrica del evaluador completo (desplaza central y banda). */
function sumar(ms: Record<string, Metrica>, id: string, d: number, nombre?: string, unidad?: string, mejorEs: 'mayor' | 'menor' = 'mayor') {
  if (!d) return; let m = ms[id];
  if (!m) { m = ms[id] = { id, nombre: nombre ?? id, unidad: unidad ?? '', base: { central: 0, p10: 0, p90: 0 }, propuesta: { central: 0, p10: 0, p90: 0 }, delta: { central: 0, p10: 0, p90: 0 }, mejorEs, confianza: 'estimado', fuentes: ['catalogo_edificio'], estrato: 'ciudad' }; }
  for (const k of ['central', 'p10', 'p90'] as const) { m.propuesta[k] += d; m.delta[k] += d; }
  if (!m.fuentes.includes('catalogo_edificio')) m.fuentes = [...m.fuentes, 'catalogo_edificio'];
}

export function finalistasDePlan(escena: EscenaNeteo, prep: Prep, R: RestriccionesNeteo, C: Coef, K: CoefCompletos | null, res: Res, clima: ClimaLocal, semilla: number) {
  const i = prep.foco[0]; const avisos: string[] = [];
  const capHi = Math.min(...R.restricciones.map(c => ('metrica' in c && c.metrica === 'costo.capex_uf' ? cota(c, res.refs)?.hi ?? Infinity : Infinity)));
  const presupuesto = Number.isFinite(capHi) ? capHi : 1500;
  const carga = cargaTechoMax(R, escena, escena.edificios[i]?.cubierta);
  const pf = perfilEdificio(escena, prep, i, carga, presupuesto, clima);
  const { planes, descartadas, pesos } = planesEdificio(pf, prep.edificios[i], C, { objetivos: R.objetivos, mutable: R.mutable });
  if (pesos) {
    const NOM: Record<string, string> = { calor: 'calor en la vereda', carbono_neto_30a: 'carbono neto', captura_co2: 'captura de CO₂', aire: 'aire', acceso: 'acceso a pie', agua: 'agua de lluvia', evitar_cemento: 'evitar cemento', produccion_o2: 'producción de O₂', biodiversidad: 'biodiversidad', belleza: 'belleza', costo: 'costo', superficie: 'superficie útil', agua_riego: 'riego de verano', transformacion: 'transformación' };
    avisos.push(`Plan armado con los objetivos del encargo (${R.objetivos.map(o => `${NOM[o.id] ?? o.id} ${o.dir === 'min' ? '↓' : '↑'} peso ${o.peso}`).join(', ')}); A es la estrategia que mejor los cumple.`);
    if (R.objetivos.some(o => o.id === 'calor')) avisos.push('En un edificio, «calor en la vereda» se mide como superficie más fresca (techo y fachada, °C) y verde o sombra en su vereda: el efecto sobre el UTCI de la calle es pequeño.');
    if (pesos.poco.length) avisos.push(`Poco efecto en un edificio: ${pesos.poco.map(x => NOM[x] ?? x).join(', ')}.`);
    if (pesos.contrarios.length) avisos.push(`Objetivos con dirección contraria a la que mejora la ciudad: no se empujan (${pesos.contrarios.map(x => NOM[x] ?? x).join(', ')}).`);
  }
  avisos.push(`Edificio leído como ${pf.tipologiaTxt}: ${pf.datos.join('; ')}.`);
  if (descartadas.length) avisos.push(`Descartadas por los datos del edificio: ${descartadas.slice(0, 4).map(d => `${d.id.replace(/_/g, ' ')} (${d.motivo})`).join('; ')}.`);
  const celdasUsadas = new Set<string>(); const lista: Finalista[] = []; const escenas: { celda: [number, number]; escena: EscenaNeteo }[] = [];
  planes.forEach((pl, k) => {
    if (!pl.items.length) return;
    const g = genomaDePlan(genomaVacio(prep), pl, i, 0); const m = evaluar(g, prep, C); const mp = plano(m);
    let celda = (res.elites.find(e => !celdasUsadas.has(e.celda.join(',')))?.celda ?? [k, 0]) as [number, number];
    for (let t = 0; celdasUsadas.has(celda.join(',')) && t < 64; t++) celda = [t % 8, Math.floor(t / 8)];
    celdasUsadas.add(celda.join(','));
    const el: Elite = { g, m, mp, fit: 0, celda };
    const esc = materializar(escena, prep, g, m, C, semilla); anotar(esc, i, pl, pf.tipologia, pf.tipologiaTxt, pf.datos);
    const extras = pl.items.filter(x => !x.gen);
    const ex = { costo: extras.reduce((s, x) => s + x.costo_uf, 0), co2: extras.reduce((s, x) => s + x.co2_30a_t, 0), inc: extras.reduce((s, x) => s + x.co2_inc_t, 0), agua: extras.reduce((s, x) => s + x.agua_m3, 0),
      bipv: extras.filter(x => x.id === 'en_bipv_fachada').reduce((s, x) => s + x.kwh_e, 0), ahorro: pl.items.reduce((s, x) => s + (x.id === 'en_bipv_fachada' || x.gen?.techo === 'solar_pv' || x.gen?.techo === 'biosolar' ? 0 : x.kwh_e + x.kwh_t), 0) };
    const metricas = evaluarCompleto(esc, escena, prep, el, K, C, { muestras: 200, semilla });
    sumar(metricas.metricas, 'costo.capex_uf', ex.costo); sumar(metricas.metricas, 'carbono.neto_30a_t', ex.co2); sumar(metricas.metricas, 'carbono.incorporado_t', ex.inc);
    sumar(metricas.metricas, 'agua.neta_m3', ex.agua); sumar(metricas.metricas, 'energia.pv_kwh_anio', ex.bipv);
    sumar(metricas.metricas, 'energia.ahorro_kwh_anio', ex.ahorro, 'Energía ahorrada (electricidad y calor)', 'kWh/año', 'mayor');
    const sus = { ...mp, 'costo.capex_uf': mp['costo.capex_uf'] + ex.costo, 'carbono.neto_30a_t': mp['carbono.neto_30a_t'] + ex.co2, 'agua.neta_m3': mp['agua.neta_m3'] + ex.agua, 'energia.ahorro_kwh_anio': ex.ahorro };
    metricas.frente_a_referencia = frenteAReferencia(sus['costo.capex_uf'], res.refs);
    const vn = viabilidadYNormas(esc, R, C.techos as any);
    const viol = violaciones(sus, R, res.refs, 1e-3).filter(v => (v.restriccion as any).metrica === 'costo.capex_uf');
    const f: Finalista & { plan?: unknown } = { nombre: `plan-${pl.estrategia.replace(/_/g, '-')}`, etiqueta: pl.nombre, celda, aptitud: 0, sustituto: sus, metricas, cumple: viol.length === 0 && vn.cumpleNormas,
      avisos: [`${pl.nombre}: ${pl.lema}.`, ...metricas.avisos, ...vn.avisos], viabilidad: vn.viabilidad, normas: vn.normas, plan: (esc as any).plan_edificio };
    (f as any).escena = undefined;
    lista.push(f); escenas.push({ celda, escena: esc });
  });
  return { lista, escenas, avisos, perfil: pf, planes, pesos };
}

/** Deja en la escena cada intervención del plan (tipo, cara, tramo, por qué, impacto) para la ficha, el 3D y el "por qué está aquí". */
export function anotar(esc: EscenaNeteo, i: number, pl: PlanEstrategia, tipologia: string, tipologiaTxt: string, datos: string[]) {
  const e: any = esc.edificios[i]; e.intervenciones = e.intervenciones ?? [];
  for (const it of pl.items) {
    const ref = it.gen ? e.intervenciones.find((x: any) => x.tipo === (it.gen!.techo ?? it.gen!.fachada) && !x.plan_id && (!it.cara || !x.regla || x.regla === `fachada ${it.cara}`)) : null;
    const dato = { plan_id: it.id, nombre: it.nombre, grupo: it.grupo, por_que: it.por_que, impacto: it.impacto, cantidad: +it.cantidad.toFixed(1), unidad: it.unidad, costo_uf: +it.costo_uf.toFixed(1), cara: it.cara, tramo: it.tramo, geometria: it.geometria, plazo_semanas: it.plazo_semanas, tramite: it.tramite };
    if (ref) Object.assign(ref, dato);
    else e.intervenciones.push({ elemento: ELEMENTO[it.grupo] ?? 'edificio', tipo: it.id, regla: it.nombre, ...dato, z: zDe(it, e.altura_m) });
  }
  (esc as any).plan_edificio = { estrategia: pl.estrategia, nombre: pl.nombre, lema: pl.lema, tipologia, tipologia_txt: tipologiaTxt, datos, edificio: e.id,
    items: pl.items.map(x => ({ id: x.id, nombre: x.nombre, grupo: x.grupo, cara: x.cara, por_que: x.por_que, impacto: x.impacto, costo_uf: +x.costo_uf.toFixed(1), supuestos: x.supuestos, fuentes: x.fuentes })),
    totales: Object.fromEntries(Object.entries(pl.totales).map(([k, v]) => [k, +v.toFixed(2)])) };
}
const zDe = (it: ItemPlan, h: number): [number, number] => (it.grupo === 'primer_piso' || it.id === 'agua_cosecha_lluvia' ? [0, Math.min(4, h)] : it.techoFrac != null || it.grupo === 'techo' || /solar_termico|bomba|vrf|ampliacion/.test(it.id) ? [h, h + 3] : [Math.min(4, h), h]);
