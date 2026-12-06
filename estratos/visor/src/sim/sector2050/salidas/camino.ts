// Salida · Camino del permiso por acción (doc 14 §13). Para privados y para las llaves de un actor público.
// Reutiliza lo que ya existe sin editarlo: los pasos y artículos del camino() del módulo normativa (mismos códigos de paso que
// data/neteo/zeb/tramitacion_por_intervencion.json → pasos_camino), el corpus de Ley Chile (data/sim/normativa/web/corpus.json,
// opcional para enlazar cada artículo) y el trámite por medida de NETEO (Z15), compilado en reglas.json → tramites_por_medida.
import type { Cambio } from '../tipos';
import { type EntradaSalida, type Salida, abrirSalida, entradaDesde, csv, documento, esc } from './comun';

/** Pasos de camino() de visor/src/sim/normativa/index.ts (no exportado: pedido en PEDIDOS.md). Mismo orden y citas. */
export const PASOS_NORMATIVA: Record<string, { autoridad: string; que: string; norma: string; articulo: string }> = {
  MUNI: { autoridad: 'Municipio y concejo', que: 'Plan regulador vigente fija usos, alturas y densidades', norma: 'LGUC', articulo: '43' },
  DOM_CIP: { autoridad: 'Dirección de Obras Municipales', que: 'Certificado de Informaciones Previas', norma: 'OGUC', articulo: '1.4.4' },
  SEA: { autoridad: 'Servicio de Evaluación Ambiental', que: 'Evaluación ambiental si el proyecto entra en el art. 10', norma: 'SEIA', articulo: '10' },
  CMN: { autoridad: 'Consejo de Monumentos Nacionales', que: 'Autorización previa del CMN', norma: 'MONUMENTOS', articulo: '30' },
  SEREMITT: { autoridad: 'SEREMI de Transportes', que: 'Informe o coordinación de tránsito', norma: 'LGUC', articulo: '170' },
  DOM_PERMISO: { autoridad: 'Dirección de Obras Municipales', que: 'Permiso de edificación', norma: 'LGUC', articulo: '116' },
  SEREMI: { autoridad: 'SEREMI MINVU', que: 'Reclamo contra la DOM e interpretación (DDU)', norma: 'LGUC', articulo: '12' },
  DOM_RECEPCION: { autoridad: 'Dirección de Obras Municipales', que: 'Recepción definitiva', norma: 'LGUC', articulo: '144' },
  SMA: { autoridad: 'Superintendencia del Medio Ambiente', que: 'Alumbrado conforme a la norma lumínica', norma: 'LUMINICA', articulo: '1' },
};
export interface CorpusMin { normas: Record<string, { nombre: string; url: string }>; temas: { articulos: { norma: string; articulo: string; url: string }[] }[] }

export interface Paso { accion_id: string; orden: number; tramite: string; autoridad: string; articulo: string; url: string; plazo: string; fuente: string; verificar: boolean }

export function pasosDe(a: Cambio, e: EntradaSalida, corpus?: CorpusMin): Paso[] {
  const N = e.normativa; const out: Paso[] = [];
  const urlArt = (n: string, art: string) => corpus?.temas.flatMap((t) => t.articulos).find((x) => x.norma === n && x.articulo === art)?.url ?? corpus?.normas[n]?.url ?? '';
  // 1. trámite propio de la medida (Z15)
  for (const m of a.medida) {
    const t = N?.reglas.tramites_por_medida[m];
    if (t) out.push({ accion_id: a.accion_id, orden: out.length + 1, tramite: t.etiqueta, autoridad: t.aprueba.join(', ') || 'sin trámite', articulo: t.base, url: '', plazo: t.plazo, fuente: `NETEO Z15 (${t.intervencion_neteo}, confianza ${t.conf})`, verificar: t.conf !== 'alta' });
  }
  // 2. llaves del veredicto: cada una con su autoridad, mecanismo legal y plazo
  for (const id of a.llaves) {
    const base = id.split(':')[0]; const k = N?.llaves[base];
    const dato = id.includes(':') ? id.split(':').slice(1).join(':') : '';
    if (!k) { out.push({ accion_id: a.accion_id, orden: out.length + 1, tramite: id, autoridad: '?', articulo: '', url: '', plazo: '', fuente: 'llave sin definición', verificar: true }); continue; }
    out.push({ accion_id: a.accion_id, orden: out.length + 1, tramite: base === 'K_VERIFICAR' ? `Verificar ${dato}` : k.nota ? `${k.id}: ${k.nota}` : k.id,
      autoridad: k.autoridad, articulo: `${k.mecanismo.norma} ${k.mecanismo.articulo}`, url: k.mecanismo.url, plazo: `${k.plazo_meses.lo}–${k.plazo_meses.hi} meses (central ${k.plazo_meses.c})`,
      fuente: 'llaves.json (doc 14 §6.4; plazos S salvo nota)', verificar: !k.mecanismo.url });
  }
  // 3. pasos del camino de normativa que la medida activa
  const codigos = new Set(a.medida.flatMap((m) => N?.reglas.tramites_por_medida[m]?.pasos_camino ?? []));
  for (const c of codigos) {
    const p = PASOS_NORMATIVA[c]; if (!p) continue;
    if (c === 'CMN' && !a.llaves.includes('K_CMN')) continue;   // solo si el veredicto lo exige
    out.push({ accion_id: a.accion_id, orden: out.length + 1, tramite: p.que, autoridad: p.autoridad, articulo: `${p.norma} art. ${p.articulo}`, url: urlArt(p.norma, p.articulo), plazo: '—', fuente: 'camino() de normativa', verificar: false });
  }
  return out;
}

export function caminoPermiso(e: EntradaSalida, corpus?: CorpusMin): Salida {
  const avisos: string[] = [];
  if (!e.normativa) avisos.push('Sin reglas.json/llaves.json cargados: el camino solo lista los ID de las llaves.');
  const pasos = e.plan.acciones.flatMap((a) => pasosDe(a, e, corpus));
  const porAccion = new Map<string, typeof pasos>(); for (const p of pasos) porAccion.set(p.accion_id, [...(porAccion.get(p.accion_id) ?? []), p]);
  const cuerpo = `<p class="sub">Trámite, autoridad, artículo y plazo por acción. Las llaves de autoridades distintas se tramitan en paralelo (el plazo del plan es el máximo).
Plazos legales frente a reales: la DOM tiene 25 días hábiles, pero el promedio real fue de 147 días (GPS Property, 1.er semestre 2026).</p>
${avisos.map((a) => `<p class="aviso">${esc(a)}</p>`).join('')}
${[...porAccion].map(([id, ps]) => `<h2>${esc(id)} · ${esc(e.plan.acciones.find((a) => a.accion_id === id)?.medida.join(' + ') ?? '')}</h2>
<table><tr><th>#</th><th>Trámite</th><th>Autoridad</th><th>Artículo</th><th>Plazo</th><th>Fuente</th></tr>${ps.map((p) => `<tr><td class="n">${p.orden}</td><td>${esc(p.tramite)}</td><td>${esc(p.autoridad)}</td>
<td>${p.url ? `<a href="${esc(p.url)}">${esc(p.articulo)}</a>` : esc(p.articulo)}${p.verificar ? ' <span class="verif">verificar</span>' : ''}</td><td>${esc(p.plazo)}</td><td><small>${esc(p.fuente)}</small></td></tr>`).join('')}</table>`).join('')}
${e.plan.acciones.length ? '' : '<p>El plan no tiene acciones.</p>'}`;
  const cols = ['accion_id', 'orden', 'tramite', 'autoridad', 'articulo', 'url', 'plazo', 'fuente', 'verificar'];
  return { id: 'camino_permiso', titulo: 'Camino del permiso', nombre: `camino_permiso_${e.plan.plan_id}`, html: documento('Camino del permiso', cuerpo, e), csv: csv(cols, pasos as unknown as Record<string, unknown>[]), avisos };
}

/** Botón del panel de P1: arma la entrada desde el panel y abre la salida. */
export default async function abrir(x: unknown): Promise<Salida> { const s = caminoPermiso(await entradaDesde(x)); abrirSalida(s); return s; }
