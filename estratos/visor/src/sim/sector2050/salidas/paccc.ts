// Salida · Matriz de medidas y ficha de indicadores del PACCC (doc 14 §13). Para municipio.
// Contenido mínimo del art. 12 de la Ley 21.455 (leído en Ley Chile vía Croma): b) medidas de mitigación y adaptación con
// fuentes de financiamiento, c) plazos y responsables, d) indicadores de monitoreo, reporte y verificación. Formato de la
// Guía PNUD/MMA 2023, Listados 9 y 10 (verificar nombres de columnas). Contraloría D391N26: el PACCC lo aprueba el concejo.
// Las acciones de incentivo SÍ van aquí (son medidas del plan), siempre con su probabilidad de adopción.
import type { Cambio, Indicador } from '../tipos';
import { type EntradaSalida, type Salida, abrirSalida, entradaDesde, adopcion, aniosTramo, csv, documento, esc, esIncentivo, mclp, nombreComuna, nombreIdi, familiaDe, num, rango, tablaHitos } from './comun';

const OBJETIVO: Partial<Record<Indicador, string>> = { sombra: 'Adaptación: sombra peatonal ante calor extremo', ruido_d: 'Salud: ruido de tráfico diurno', ruido_n: 'Salud: ruido de tráfico nocturno',
  energia: 'Mitigación: energía y emisiones', co2_no_elec: 'Mitigación: emisiones no eléctricas', luz_fhs: 'Cielo nocturno y eficiencia (DS 1)', area_verde: 'Adaptación: área verde pública', cable: 'Espacio público: retiro de cables en desuso' };
const INDICADOR: Partial<Record<Indicador, { formula: string; unidad: string; frecuencia: string; medio: string }>> = {
  sombra: { formula: 'Σ horas·m de vereda sombreada ponderada (ventana solar de verano)', unidad: 'horas·m/año', frecuencia: 'anual (verano)', medio: 'BACI: temperatura de superficie Landsat (LST) antes/después con zona de control; línea base sat_lst_landsat_verano2026.tif' },
  ruido_d: { formula: 'residentes en fachadas que pasan a cumplir Ld 65 dB', unidad: 'personas', frecuencia: 'cada 5 años', medio: 'Mapa de Ruido MMA o medición en fachada (BACI)' },
  ruido_n: { formula: 'residentes en fachadas que pasan a cumplir Ln 55 dB', unidad: 'personas', frecuencia: 'cada 5 años', medio: 'Mapa de Ruido MMA o medición en fachada (BACI)' },
  energia: { formula: 'kWh/año generados o ahorrados', unidad: 'kWh/año', frecuencia: 'mensual', medio: 'Boletas de la distribuidora y medidor bidireccional' },
  luz_fhs: { formula: '% de luminarias que cumplen el DS 1 (FHS 0)', unidad: '%', frecuencia: 'anual', medio: 'Catastro de alumbrado y certificados SEC' },
  area_verde: { formula: 'm² de área verde pública por habitante', unidad: 'm²/hab', frecuencia: 'anual', medio: 'Catastro municipal de áreas verdes' },
  cable: { formula: 'metros de cable aéreo en desuso retirados', unidad: 'm', frecuencia: 'semestral', medio: 'Actas de retiro de la concesionaria (Ley 21.172)' },
};

export function matrizPaccc(e: EntradaSalida): Salida {
  const avisos: string[] = [];
  if (e.plan.actor.tipo !== 'municipio') avisos.push('El PACCC es un instrumento municipal; se genera igual como referencia.');
  const porCut = new Map<string, Cambio[]>();
  for (const a of e.plan.acciones) for (const c of a.costo.paga.map((p) => p.cut)) porCut.set(c, [...(porCut.get(c) ?? []), a]);
  const filas: Record<string, unknown>[] = [];
  const bloques: string[] = [];
  for (const [cut, acc] of [...porCut].sort()) {
    const pd = e.corte?.pedazos.find((p) => p.cut === cut);
    const tr = acc.map((a) => {
      const inds = Object.keys(a.efectos_estimados) as Indicador[];
      const ind = inds[0]; const I = ind ? INDICADOR[ind] : undefined;
      const inc = esIncentivo(a, e); const ad = inc ? adopcion(a, e) : null;
      const frac = a.costo.paga.find((p) => p.cut === cut)?.frac ?? 1;
      const fila = {
        comuna_cut: cut, comuna: nombreComuna(cut, e), accion_id: a.accion_id, nombre_medida: nombreIdi(familiaDe(a, e), a.medida, e),
        objetivo: inds.map((i) => OBJETIVO[i] ?? i).join(' · '), alcance_territorial: `${a.target_id} (${nombreComuna(cut, e)})`,
        beneficiarios: pd ? `${Math.round(pd.pob)} habitantes del pedazo` : '', plazo: aniosTramo(a.tramo, e),
        costo_fijo_clp: Math.round(frac * a.costo.capex.c), costo_operacional_anual_clp: Math.round(frac * a.costo.opex_anual.c),
        fuente_financiamiento: inc ? `programa municipal de incentivo (efecto esperado; ${ad!.texto})` : 'presupuesto municipal propio (fondos externos: ver fondos.json)',
        instrumento: inc ? 'incentivo' : 'inversión directa', p_adopcion: inc ? ad!.v : '',
        llaves: a.llaves.join(' '), indicador_formula: I?.formula ?? '', indicador_meta: inds.map((i) => `${i}: ${rango(a.efectos_estimados[i])}`).join(' · '),
        unidad: I?.unidad ?? '', frecuencia: I?.frecuencia ?? '', medio_verificacion: I?.medio ?? '', responsable: inc ? 'municipio (programa) y propietario' : 'municipio', plan_id: e.plan.plan_id,
      };
      filas.push(fila);
      return `<tr class="${inc ? 'inc' : ''}"><td>${esc(fila.nombre_medida)}<br><small class="sub">${esc(a.accion_id)}</small></td><td>${esc(fila.objetivo)}</td><td>${esc(fila.plazo)}</td>
<td class="n">${mclp(fila.costo_fijo_clp)}</td><td class="n">${mclp(fila.costo_operacional_anual_clp)}/año</td><td>${esc(fila.fuente_financiamiento)}</td>
<td>${esc(fila.indicador_formula)}<br><small>${esc(fila.indicador_meta)}</small></td><td>${esc(fila.frecuencia)}</td><td><small>${esc(fila.medio_verificacion)}</small></td></tr>`;
    });
    bloques.push(`<h2>${esc(nombreComuna(cut, e))} (${esc(cut)})${pd ? ` · ${num(pd.pob, 0)} habitantes del pedazo` : ''}</h2>
<table><tr><th>Medida</th><th>Objetivo</th><th>Plazo</th><th>Costo fijo</th><th>Costo operacional</th><th>Financiamiento</th><th>Indicador y meta</th><th>Frecuencia</th><th>Medio de verificación</th></tr>${tr.join('')}</table>`);
  }
  const prec = e.normativa?.reglas.precedentes?.paccc ?? [];
  const cuerpo = `<p class="sub">Matriz de medidas y ficha de indicadores · Ley 21.455 art. 12 letras b), c) y d) · Guía PNUD/MMA 2023, Listados 9 y 10 (verificar columnas oficiales).
${prec.length ? `Contraloría: ${prec.map((p) => `<a href="${esc(p.url ?? '')}">${esc(p.id)}</a> ${esc(p.materia)}`).join(' · ')}` : ''}</p>
${avisos.map((a) => `<p class="aviso">${esc(a)}</p>`).join('')}
<p class="sub">Las filas con trama son incentivos a privados: su efecto es esperado (probabilidad de adopción), no una obra segura.</p>
${bloques.join('') || '<p>El plan no tiene acciones.</p>'}
<h2>Avance hacia los hitos</h2>${tablaHitos(e)}`;
  const cols = ['comuna_cut', 'comuna', 'accion_id', 'nombre_medida', 'objetivo', 'alcance_territorial', 'beneficiarios', 'plazo', 'costo_fijo_clp', 'costo_operacional_anual_clp', 'fuente_financiamiento', 'instrumento', 'p_adopcion', 'llaves', 'indicador_formula', 'indicador_meta', 'unidad', 'frecuencia', 'medio_verificacion', 'responsable', 'plan_id'];
  return { id: 'paccc', titulo: 'Matriz de medidas y ficha de indicadores PACCC', nombre: `paccc_${e.plan.plan_id}`, html: documento('Matriz de medidas y ficha de indicadores PACCC', cuerpo, e), csv: csv(cols, filas), avisos };
}

/** Botón del panel de P1: arma la entrada desde el panel y abre la salida. */
export default async function abrir(x: unknown): Promise<Salida> { const s = matrizPaccc(await entradaDesde(x)); abrirSalida(s); return s; }
