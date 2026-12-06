// Salida · Ficha IDI + estudio preinversional simplificado (doc 14 §13). Para actor público.
// Un proyecto por (comuna, familia de medida), con nombre "proceso + objeto + localización". Destino: NIP 2026, Anexo N°1, e
// instructivo de exención de 5.000 UTM.
// REGLA DURA (criterio 9): una acción de incentivo a privados NUNCA entra a la ficha IDI: no es inversión pública en
// infraestructura (§4.4). Solo se informa cuántas quedaron fuera y dónde verlas (resumen y PACCC, con su p_adopción).
import type { Cambio, Rango } from '../tipos';
import { type EntradaSalida, type Salida, abrirSalida, entradaDesde, aniosTramo, caeDe, csv, documento, esc, esIncentivo, familiaDe, mclp, nombreComuna, nombreIdi, num, rango, utmDe } from './comun';

interface Proyecto { cut: string; familia: string; nombre: string; acciones: Cambio[]; capex: number; opex: number; cae: number | null; tramos: Set<number>; cmn: boolean; medidas: Set<string> }

export function proyectosIdi(e: EntradaSalida): { proyectos: Proyecto[]; incentivos_fuera: number } {
  const ps = new Map<string, Proyecto>(); let fuera = 0;
  for (const a of e.plan.acciones) {
    if (esIncentivo(a, e)) { fuera++; continue; }
    const fam = familiaDe(a, e); const cae = caeDe(a, e);
    for (const pg of a.costo.paga) {
      const k = `${pg.cut}|${fam}`;
      const p = ps.get(k) ?? { cut: pg.cut, familia: fam, nombre: `${nombreIdi(fam, a.medida, e)}, ${nombreComuna(pg.cut, e)}`, acciones: [], capex: 0, opex: 0, cae: 0, tramos: new Set(), cmn: false, medidas: new Set() };
      p.acciones.push(a); p.capex += pg.frac * a.costo.capex.c; p.opex += pg.frac * a.costo.opex_anual.c;
      p.cae = p.cae == null || cae == null ? null : p.cae + pg.frac * cae.c;
      p.tramos.add(a.tramo); a.medida.forEach((m) => p.medidas.add(m));
      if (a.llaves.some((l) => l.startsWith('K_CMN'))) p.cmn = true;
      ps.set(k, p);
    }
  }
  return { proyectos: [...ps.values()].sort((x, y) => (x.cut + x.familia < y.cut + y.familia ? -1 : 1)), incentivos_fuera: fuera };
}

export function fichaIdi(e: EntradaSalida): Salida {
  const avisos: string[] = [];
  if (e.plan.actor.tipo === 'privado') avisos.push('La ficha IDI es para actores públicos: este plan es de un privado.');
  if (!e.candidatos) avisos.push('Sin candidatos: el CAE no se muestra (no se recalcula sin la vida útil y la tasa del candidato).');
  const { proyectos, incentivos_fuera } = proyectosIdi(e);
  const U = 5000 * utmDe(e);
  // PMU: glosa 05 de la Ley de Presupuestos 2026, exento del informe MDSF bajo 2.500 UTM (doc 17 C §4). El FRIL no está abierto a comunas urbanas.
  const U_PMU = Number(e.normativa?.reglas.parametros.umbral_pmu_utm?.v ?? 2500) * utmDe(e);
  const pob = (cut: string) => e.corte?.pedazos.find((p) => p.cut === cut);
  const alternativas = e.plan.punto_frente
    ? `Punto elegido del frente adaptación–mitigación: adaptación ${num(e.plan.punto_frente.eje_adaptacion)} · mitigación ${num(e.plan.punto_frente.eje_mitigacion)} (las demás alternativas son los otros puntos del frente de la corrida ${esc(e.plan.run_id)}).`
    : 'Sin punto del frente registrado en el plan: las alternativas se listan con el frente de la corrida.';
  const filas = proyectos.map((p) => {
    const pd = pob(p.cut);
    // efecto estimado del PROYECTO (sus acciones, en la fracción que paga la comuna), no el de toda la comuna
    const ind: Partial<Record<string, Rango>> = {};
    for (const a of p.acciones) { const f = a.costo.paga.find((x) => x.cut === p.cut)?.frac ?? 1;
      for (const [k, r] of Object.entries(a.efectos_estimados)) { if (!r) continue; const o = ind[k] ?? { lo: 0, c: 0, hi: 0 }; ind[k] = { lo: o.lo + f * r.lo, c: o.c + f * r.c, hi: o.hi + f * r.hi }; } }
    const sobre = p.capex > U, sobrePmu = p.capex > U_PMU;
    return {
      p, pd, ind, sobre, sobrePmu,
      csv: {
        codigo_proyecto: `${e.plan.plan_id}:${p.cut}:${p.familia}`, nombre: p.nombre, comuna_cut: p.cut, familia: p.familia, n_acciones: p.acciones.length,
        poblacion_objetivo: pd?.pob ?? '', poblacion_60_mas: pd?.pob_60 ?? '', capex_clp: Math.round(p.capex), opex_anual_clp: Math.round(p.opex),
        cae_clp_anio: p.cae == null ? '' : Math.round(p.cae), tasa_descuento: e.plan.actor.tipo === 'privado' ? '' : 0.055,
        anios_ejecucion: [...p.tramos].sort().map((b) => aniosTramo(b, e)).join(' / '), sobre_5000_utm: sobre ? 'si' : 'no', sobre_2500_utm_pmu: sobrePmu ? 'si' : 'no',
        requiere_cmn: p.cmn ? 'si' : 'no', acciones: p.acciones.map((a) => a.accion_id).join(' '), plan_id: e.plan.plan_id,
      },
    };
  });
  const ind = (r: Partial<Record<string, Rango>>) => Object.entries(r).map(([k, v]) => `${esc(k)}: ${rango(v)}`).join(' · ') || '—';
  const cuerpo = `
<p class="sub">Ficha IDI y estudio preinversional simplificado · NIP 2026, Anexo N°1 (verificar los nombres oficiales de los campos) · un proyecto por comuna y familia de medida.</p>
${avisos.map((a) => `<p class="aviso">${esc(a)}</p>`).join('')}
${incentivos_fuera ? `<p class="aviso">${incentivos_fuera} ${incentivos_fuera === 1 ? 'acción' : 'acciones'} de incentivo a privados no entran a esta ficha: no son inversión pública en infraestructura (doc 14 §4.4). Se ven, con su probabilidad de adopción, en el resumen y en la matriz PACCC.</p>` : ''}
<h2>Alternativas</h2><p>${alternativas}</p>
${filas.map(({ p, pd, ind: I, sobre, sobrePmu }) => `
<h2>${esc(p.nombre)}</h2>
<table>
<tr><th>Proceso + objeto + localización</th><td>${esc(p.nombre)} (${p.acciones.length} ${p.acciones.length === 1 ? 'acción' : 'acciones'}; medidas: ${esc([...p.medidas].join(', '))})</td></tr>
<tr><th>Problema y diagnóstico</th><td>Efecto estimado de las acciones del proyecto: ${ind(I)}. Línea base por receptor en la matriz de impacto de la corrida.</td></tr>
<tr><th>Población objetivo</th><td>${pd ? `${num(pd.pob, 0)} habitantes del pedazo (${num(pd.pob_60, 0)} de 60 años o más), Censo 2024 repartido por edificio (confianza C)` : 'sin corte cargado'}</td></tr>
<tr><th>Presupuesto</th><td>CAPEX ${mclp(p.capex)} · OPEX ${mclp(p.opex)}/año · CAE ${p.cae == null ? '— (falta candidato)' : `${mclp(p.cae)}/año`} a la tasa social de 5,5 %</td></tr>
<tr><th>Ejecución</th><td>${[...p.tramos].sort().map((b) => `tramo ${b + 1} (${aniosTramo(b, e)})`).join(', ')}</td></tr>
<tr><th>Umbral 5.000 UTM (NIP)</th><td>${sobre ? `<b>Supera</b> 5.000 UTM (${mclp(U)} a ${num(utmDe(e), 0)} CLP/UTM de dic. del año anterior): requiere evaluación ex ante del SNI (RS).` : `Bajo 5.000 UTM (${mclp(U)}): exento de evaluación ex ante con subtítulo 31, salvo las exclusiones del instructivo.`}
<br>PMU (glosa 05, 2.500 UTM = ${mclp(U_PMU)}): ${sobrePmu ? '<b>supera</b>: por PMU necesita informe del MDSF.' : 'cabe en un PMU sin informe del MDSF.'}
${p.cmn ? ' <span class="verif">Incluye obras con autorización del CMN: revisar si la exención aplica (exclusiones CMN, SEIM, EIA).</span>' : ''}</td></tr>
<tr><th>Acciones</th><td>${p.acciones.map((a) => esc(a.accion_id)).join(', ')}</td></tr>
</table>`).join('')}
${proyectos.length ? '' : '<p>El plan no tiene acciones de inversión pública.</p>'}`;
  const cols = ['codigo_proyecto', 'nombre', 'comuna_cut', 'familia', 'n_acciones', 'poblacion_objetivo', 'poblacion_60_mas', 'capex_clp', 'opex_anual_clp', 'cae_clp_anio', 'tasa_descuento', 'anios_ejecucion', 'sobre_5000_utm', 'sobre_2500_utm_pmu', 'requiere_cmn', 'acciones', 'plan_id'];
  return { id: 'ficha_idi', titulo: 'Ficha IDI y estudio preinversional simplificado', nombre: `ficha_idi_${e.plan.plan_id}`, html: documento('Ficha IDI y estudio preinversional simplificado', cuerpo, e), csv: csv(cols, filas.map((f) => f.csv)), avisos };
}

/** Botón del panel de P1: arma la entrada desde el panel y abre la salida. */
export default async function abrir(x: unknown): Promise<Salida> { const s = fichaIdi(await entradaDesde(x)); abrirSalida(s); return s; }
