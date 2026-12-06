// Salida · Resumen para decidir (doc 14 §13). Para cualquier actor: una página con el efecto del plan, el costo, qué quedó
// fuera y por qué, el avance hacia los hitos y la tabla de llaves. Las acciones de incentivo muestran siempre su p_adopción.
import type { Indicador } from '../tipos';
import { type EntradaSalida, type Salida, abrirSalida, entradaDesde, adopcion, csv, documento, esc, esIncentivo, mclp, num, rango, tablaHitos } from './comun';

const NOMBRE: Record<Indicador, string> = { sombra: 'Sombra peatonal', ruido_d: 'Ruido diurno', ruido_n: 'Ruido nocturno', energia: 'Energía', co2_no_elec: 'CO₂ no eléctrico',
  co2_incorp: 'CO₂ incorporado', luz_fhs: 'Luz al cielo (FHS)', area_verde: 'Área verde', cable: 'Cable retirado' };

export function resumen(e: EntradaSalida): Salida {
  const P = e.plan; const avisos: string[] = [];
  const capex = P.acciones.reduce((s, a) => s + a.costo.capex.c, 0), opex = P.acciones.reduce((s, a) => s + a.costo.opex_anual.c, 0);
  const inc = P.acciones.filter((a) => esIncentivo(a, e));
  const tot = P.indicadores.total ?? {};
  // qué quedó fuera y por qué (veredictos de la etapa ③)
  const vs = e.veredictos ?? [];
  if (!vs.length) avisos.push('Sin veredictos: no se puede decir qué quedó fuera.');
  const enPlan = new Set(P.acciones.map((a) => a.candidato_id));
  const porRegla = new Map<string, number>(); let fueraVentana = 0, condNoElegidas = 0;
  for (const v of vs) {
    if (enPlan.has(v.candidato_id)) continue;
    if (v.estado === 'excluida') { const r = v.reglas.find((x) => x.resultado === 'falla'); const k = r ? `${r.regla_id} · ${r.cita.norma} art. ${r.cita.articulo}` : 'sin regla'; porRegla.set(k, (porRegla.get(k) ?? 0) + 1); }
    else if (v.estado === 'condicionada' && v.inicio_min > P.horizontes.H_ejec * 12) fueraVentana++;
    else condNoElegidas++;
  }
  const nombreRegla = (k: string) => { const id = k.split(' ')[0]; return e.normativa?.reglas.reglas.find((r) => r.id === id)?.nombre ?? ''; };
  // tabla de llaves del plan
  const llaves = new Map<string, number>(); for (const a of P.acciones) for (const l of a.llaves) llaves.set(l, (llaves.get(l) ?? 0) + 1);
  const filaLlave = (id: string, n: number) => { const k = e.normativa?.llaves[id.split(':')[0]];
    return `<tr><td>${esc(id)}</td><td>${esc(k?.autoridad ?? '?')}</td><td class="n">${n}</td><td>${k ? `${k.plazo_meses.c} meses (${k.plazo_meses.lo}–${k.plazo_meses.hi})` : '—'}</td><td>${k?.prob ? `${num(k.prob.v, 2)} (${esc(k.prob.conf)})` : 'p_adopción del candidato'}</td><td>${k?.municipio_puede_solo ? 'sí' : 'no'}</td></tr>`; };
  const cuerpo = `<p class="sub">${esc(P.actor.tipo === 'municipio' ? `Municipio${P.actor.cuts.length > 1 ? 's' : ''} ${P.actor.cuts.join(', ')}` : P.actor.tipo === 'privado' ? `Privado ${P.actor.nombre ?? ''}` : `Organismo ${P.actor.nombre}`)} ·
ventana ${P.horizontes.t0}–${P.horizontes.t0 + P.horizontes.H_ejec - 1} · horizonte de evaluación ${esc(P.horizontes.H_eval)} · ${P.acciones.length} acciones</p>
${avisos.map((a) => `<p class="aviso">${esc(a)}</p>`).join('')}
<h2>Qué cambia</h2><table><tr><th>Indicador</th><th>Efecto del plan (central, rango)</th></tr>
${(Object.keys(tot) as Indicador[]).map((k) => `<tr><td>${esc(NOMBRE[k] ?? k)}</td><td class="n">${rango(tot[k])}</td></tr>`).join('') || '<tr><td colspan="2" class="sub">sin indicadores</td></tr>'}</table>
<h2>Cuánto cuesta</h2><p>Inversión ${mclp(capex)} · mantención nueva ${mclp(opex)}/año${inc.length ? ` · ${inc.length} ${inc.length === 1 ? 'programa' : 'programas'} de incentivo (costo esperado incluido en el presupuesto; el efecto depende de que los dueños adopten)` : ''}.</p>
${inc.length ? `<h2>Incentivos a privados (efecto esperado, no obra segura)</h2><table><tr><th>Acción</th><th>Medida</th><th>Probabilidad de adopción</th></tr>${inc.map((a) => `<tr class="inc"><td>${esc(a.accion_id)}</td><td>${esc(a.medida.join(' + '))}</td><td>${esc(adopcion(a, e).texto)}</td></tr>`).join('')}</table>` : ''}
<h2>Qué quedó fuera y por qué</h2><table><tr><th>Motivo</th><th>Candidatos</th></tr>
${[...porRegla].sort((a, b) => b[1] - a[1]).map(([k, n]) => `<tr><td>Excluida por ${esc(k)} ${esc(nombreRegla(k))}</td><td class="n">${n}</td></tr>`).join('')}
<tr><td>Condicionada, fuera de la ventana (sus llaves tardan más que la ventana)</td><td class="n">${fueraVentana}</td></tr>
<tr><td>Permitida o condicionada, no elegida por presupuesto u objetivo</td><td class="n">${condNoElegidas}</td></tr></table>
<h2>Avance hacia los hitos</h2>${tablaHitos(e)}
<h2>Llaves que hay que girar</h2><table><tr><th>Llave</th><th>Autoridad</th><th>Acciones</th><th>Plazo</th><th>Probabilidad</th><th>¿El municipio solo?</th></tr>${[...llaves].sort().map(([id, n]) => filaLlave(id, n)).join('') || '<tr><td colspan="6" class="sub">ninguna</td></tr>'}</table>`;
  const cols = ['accion_id', 'medida', 'op', 'target_id', 'tramo', 'estado_regla', 'llaves', 'capex_clp', 'opex_anual_clp', 'incentivo', 'p_adopcion', 'plan_id'];
  const filas = P.acciones.map((a) => ({ accion_id: a.accion_id, medida: a.medida.join('+'), op: a.op, target_id: a.target_id, tramo: a.tramo + 1, estado_regla: a.estado_regla, llaves: a.llaves.join(' '),
    capex_clp: Math.round(a.costo.capex.c), opex_anual_clp: Math.round(a.costo.opex_anual.c), incentivo: esIncentivo(a, e) ? 'si' : 'no', p_adopcion: esIncentivo(a, e) ? adopcion(a, e).v : '', plan_id: P.plan_id }));
  return { id: 'resumen', titulo: 'Resumen para decidir', nombre: `resumen_${P.plan_id}`, html: documento('Resumen para decidir', cuerpo, e), csv: csv(cols, filas), avisos };
}


/** Botón del panel de P1: arma la entrada desde el panel y abre la salida. */
export default async function abrir(x: unknown): Promise<Salida> { const s = resumen(await entradaDesde(x)); abrirSalida(s); return s; }
