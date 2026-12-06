// NETEO · viabilidad y tramitación por intervención (ZEB-C, agente M6).
// Lee data/neteo/zeb/restricciones_viabilidad.json (nivel por intervención y etapa, Z13/Z14/Z16) y
// data/neteo/zeb/tramitacion_por_intervencion.json (trámite, quién aprueba y plazo, Z15). Los tipos del motor (techo_verde_nativo,
// brise_jardinera…) se traducen a las 49 intervenciones del catálogo con MOTOR_A_CATALOGO. Sin datos cargados no anota nada.
// Regla de combinación (Z16): gana el nivel más restrictivo; el semáforo de la finalista es el peor de sus intervenciones.
import type { EscenaNeteo, NivelViabilidad, Obra, RestriccionesNeteo, SemaforoViabilidad, TramitacionIntervencion, ViabilidadIntervencion } from './tipos';
import { cargaAdmisible, chequearNormas, obraDe } from './restricciones';

/** Tipo del motor → id de data/neteo/intervenciones.json. null = sin equivalente (se trata como obra en bien nacional de uso público). */
export const MOTOR_A_CATALOGO: Record<string, string | null> = {
  techo_frio: 'techo_frio_alto_albedo', techo_verde_nativo: 'techo_extensivo_sedum_nativas', techo_parque: 'techo_intensivo_huerto',
  solar_pv: 'techo_solar_fv', biosolar: 'techo_biosolar',
  brise_jardinera: 'fachada_jardineras_balcon', fachada_verde: 'fachada_muro_vivo_modular', enredadera_cables: 'fachada_trepadora_cables',
  miyawaki: 'parque_bosque_esclerofilo', jardin_lluvia: 'agua_jardin_lluvia', pavimento_permeable: 'suelo_despavimentacion', pradera_nativa: 'suelo_pradera_nativa',
  pavimento_permeable_calle: 'calle_pavimento_permeable', arbol_calle: 'calle_arbol_copa_grande', parque: 'parque_plaza_bolsillo',
};
const ORDEN: NivelViabilidad[] = ['automatico', 'revision', 'tramite', 'no_viable'];
const DE_ZEB: Record<string, NivelViabilidad> = { automatico: 'automatico', condicionado_revision: 'revision', requiere_tramite: 'tramite', no_viable: 'no_viable' };
const ETIQ: Record<NivelViabilidad, string> = { automatico: 'Automático', revision: 'Revisión', tramite: 'Trámite', no_viable: 'No viable' };
const AUT: Record<string, string> = { DOM: 'DOM', DISTRIBUIDORA: 'distribuidora', SEC: 'SEC', MUNI: 'Municipio', SERVIU: 'SERVIU', ASAMBLEA: 'Copropietarios', CMN: 'CMN', SEREMI: 'SEREMI MINVU', DGA: 'DGA', SEREMI_SALUD: 'SEREMI de Salud' };
const PV = new Set(['solar_pv', 'biosolar']);

let V: any = null, T: any = null;
const nivelPor = new Map<string, any>(); const tramPor = new Map<string, any>();
/** Registra los dos JSON de ZEB-C (Worker: al cargar; Node: desde el script). */
export function registrarViabilidad(viab: any, tram: any) {
  V = viab; T = tram; nivelPor.clear(); tramPor.clear();
  for (const x of viab?.nivel_por_intervencion ?? []) nivelPor.set(x.intervencion, x);
  for (const x of tram?.registros ?? []) tramPor.set(x.intervencion, x);
}
export const viabilidadRegistrada = () => V != null && T != null;
export async function cargarViabilidad(base = '/data/neteo/zeb') {
  const [a, b] = await Promise.all([fetch(`${base}/restricciones_viabilidad.json`).then(r => r.json()), fetch(`${base}/tramitacion_por_intervencion.json`).then(r => r.json())]);
  registrarViabilidad(a, b);
}

const peor = (a: NivelViabilidad, b: NivelViabilidad) => (ORDEN.indexOf(b) > ORDEN.indexOf(a) ? b : a);

/** Viabilidad y tramitación de un tipo del motor en una etapa. `carga` = kg/m² del techo (para el tope por cubierta). */
export function viabilidadDe(tipo: string, obra: Obra, extra: { conCalculo?: boolean; carga?: number; tope?: number } = {}): { catalogo: string | null; viabilidad: ViabilidadIntervencion; tramitacion: TramitacionIntervencion | null } {
  const cat = tipo in MOTOR_A_CATALOGO ? MOTOR_A_CATALOGO[tipo] : (/^calle_|rebaje|cruce|vereda|banca/.test(tipo) ? 'calle_pavimento_permeable' : null);
  const n = cat ? nivelPor.get(cat) : null; const r = cat ? tramPor.get(cat) : null;
  let nivel: NivelViabilidad = n ? DE_ZEB[obra === 'nueva' ? n.nivel_obra_nueva : n.nivel_existente] ?? 'revision' : 'revision';
  const conds: string[] = [];
  if (n?.condicion_estructural && obra === 'existente') conds.push(n.condicion_estructural);
  if (n?.condicion_arquitectonica) conds.push(n.condicion_arquitectonica);
  // tope de carga por cubierta (Z14 REGLA-02): sobre el tope solo con cálculo estructural, y entonces es trámite (calculista)
  if (extra.carga != null && extra.tope != null && extra.carga > extra.tope) {
    if (extra.conCalculo) { nivel = peor(nivel, 'tramite'); conds.unshift(`carga ${extra.carga} kg/m² > ${extra.tope} kg/m² admisibles sin refuerzo: va con cálculo estructural (calculista y declaración jurada, EE-09 u OC-01)`); }
    else { nivel = 'no_viable'; conds.unshift(`carga ${extra.carga} kg/m² > ${extra.tope} kg/m² admisibles sin refuerzo (NCh3171 + NCh1537, Z14 REGLA-02)`); }
  }
  const viabilidad: ViabilidadIntervencion = { nivel, etiqueta: ETIQ[nivel], condicion: conds.join(' ') || undefined,
    fuente: n ? `data/neteo/zeb/restricciones_viabilidad.json · ${cat} (Z13/Z14/Z16)` : 'sin registro en ZEB-C: se supone revisión' };
  let tramitacion: TramitacionIntervencion | null = null;
  const e = r ? (obra === 'nueva' ? r.obra_nueva_sin_permiso : r.existente_con_recepcion) : null;
  if (e) {
    let aprueba: string[] = (e.aprueba ?? []).map((a: string) => AUT[a] ?? a);
    let ficha: string = e.aprueba_ficha ?? (aprueba.length ? `${aprueba.join(' · ')} (${e.etiqueta})` : e.etiqueta);
    if (PV.has(tipo)) {
      // ZEB-C §2: la FV no la aprueba la DOM (solo archiva el expediente); la aprueban la distribuidora (conexión) y la SEC (energización)
      aprueba = [...aprueba.filter(a => a !== 'DOM' || tipo === 'biosolar'), 'distribuidora', 'SEC'].filter((a, i, s) => s.indexOf(a) === i);
      ficha = tipo === 'solar_pv'
        ? 'Copropietarios (Ley 21.442) · distribuidora (solicitud de conexión) · SEC (energización); la DOM solo archiva el expediente · CMN o SEREMI si es patrimonio'
        : `${ficha.replace(/ · CMN o SEREMI si es patrimonio$/, '')} · distribuidora (conexión) · SEC (energización) · CMN o SEREMI si es patrimonio`;
    }
    const coprop = (r.condiciones_adicionales ?? []).some((c: any) => c.id === 'COPROP');
    if (obra === 'existente' && coprop && !/Copropietarios/.test(ficha)) ficha = `Copropietarios (Ley 21.442) · ${ficha}`;
    tramitacion = { tramite: e.tramite, etiqueta: e.etiqueta, aprueba, aprueba_ficha: ficha, plazo: e.plazo ?? (e.tramite === 'incluido_en_permiso' ? '25 días hábiles legales (15 con revisor); 147 reales en promedio' : 'no verificado'),
      costo: e.costo, confianza: e.conf ?? 'baja', fuente: `data/neteo/zeb/tramitacion_por_intervencion.json · ${cat} (${e.z15 ?? 'Z15'})` };
  }
  return { catalogo: cat, viabilidad, tramitacion };
}

/** Anota viabilidad y tramitación en cada intervención de los edificios y devuelve el semáforo agregado de la propuesta. */
export function anotarViabilidad(esc: EscenaNeteo, R: RestriccionesNeteo, cargas: Record<string, number> = {}): SemaforoViabilidad | undefined {
  if (!viabilidadRegistrada()) return undefined;
  const obra = obraDe(R, esc);
  const tipos = new Map<string, number>();
  const sumar = (t: string, k = 1) => tipos.set(t, (tipos.get(t) ?? 0) + k);
  for (const e of esc.edificios) for (const i of e.intervenciones ?? []) {
    if (i.elemento === 'programa') { sumar('programa'); continue; }
    const tope = i.elemento === 'techo' ? cargaAdmisible(R, esc, e.cubierta) : undefined;
    const v = viabilidadDe(i.tipo, obra, { conCalculo: R.carga_con_calculo, carga: i.elemento === 'techo' ? cargas[i.tipo] : undefined, tope });
    i.viabilidad = v.viabilidad; i.tramitacion = v.tramitacion; sumar(i.tipo);
  }
  for (const s of esc.superficies ?? []) if (!s.existente) sumar(s.calle || s.tipo === 'pavimento_permeable_calle' ? 'pavimento_permeable_calle' : s.tipo);
  const arb = (esc.vegetacion ?? []).filter(v => !v.existente && v.tipo === 'arbol_calle').length; if (arb) sumar('arbol_calle', arb);
  for (const o of esc.obras_acceso ?? []) sumar(o.tipologia);
  const por_tipo: SemaforoViabilidad['por_tipo'] = [];
  const conteo: Record<NivelViabilidad, number> = { automatico: 0, revision: 0, tramite: 0, no_viable: 0 };
  let nivel: NivelViabilidad = 'automatico';
  for (const [tipo, n] of tipos) {
    let v: ReturnType<typeof viabilidadDe>;
    if (tipo === 'programa') v = { catalogo: null, viabilidad: { nivel: obra === 'nueva' ? 'tramite' : 'no_viable', etiqueta: obra === 'nueva' ? ETIQ.tramite : ETIQ.no_viable, condicion: 'volumen nuevo: permiso de edificación (OGUC 5.1.4, 25 días hábiles)', fuente: 'Z13 N3 / Z15 PT-01' },
      tramitacion: { tramite: 'permiso_edificacion', etiqueta: 'Permiso de edificación', aprueba: ['DOM'], aprueba_ficha: 'DOM (permiso de edificación, PRC) · SEIA si supera los umbrales', plazo: '25 días hábiles legales (15 con revisor); 147 reales en promedio', confianza: 'alta', fuente: 'Z15 PT-01/PT-02' } };
    else v = viabilidadDe(tipo, obra, { conCalculo: R.carga_con_calculo, carga: cargas[tipo], tope: cargaAdmisible(R, esc) });
    por_tipo.push({ tipo, catalogo: v.catalogo, n, viabilidad: v.viabilidad, tramitacion: v.tramitacion });
    conteo[v.viabilidad.nivel] += n; nivel = peor(nivel, v.viabilidad.nivel);
  }
  por_tipo.sort((a, b) => ORDEN.indexOf(b.viabilidad.nivel) - ORDEN.indexOf(a.viabilidad.nivel));
  const color = nivel === 'no_viable' ? 'rojo' : nivel === 'tramite' ? 'ambar' : 'verde';
  const nT = por_tipo.filter(x => x.viabilidad.nivel === 'tramite').length, nN = por_tipo.filter(x => x.viabilidad.nivel === 'no_viable').length;
  const texto = color === 'verde' ? `todo se hace con revisión, sin permiso previo (${obra === 'nueva' ? 'obra nueva' : 'edificio existente'})`
    : color === 'ambar' ? `${nT} tipo${nT === 1 ? '' : 's'} de intervención requiere${nT === 1 ? '' : 'n'} trámite; ninguno es inviable`
    : `${nN} tipo${nN === 1 ? '' : 's'} de intervención no ${nN === 1 ? 'es viable' : 'son viables'} en ${obra === 'nueva' ? 'obra nueva' : 'un edificio existente'}`;
  return { color, nivel, obra, texto, conteo, por_tipo, un_ingreso: T?.agrupar ? `${T.agrupar} ${T.plazos_reales ?? ''}`.trim() : undefined };
}

/** Para una finalista materializada: semáforo de viabilidad, chequeo de normas y si las duras se cumplen (worker y precálculo). */
export function viabilidadYNormas(esc: EscenaNeteo, R: RestriccionesNeteo, techos: Record<string, { carga_kg_m2?: number }>) {
  const cargas: Record<string, number> = {}; for (const [t, x] of Object.entries(techos)) if (x?.carga_kg_m2 != null) cargas[t] = x.carga_kg_m2;
  const viabilidad = anotarViabilidad(esc, R, cargas);
  const normas = chequearNormas(esc, R);
  const fallas = normas.filter(n => n.aplica && n.dura && !n.cumple);
  const avisos = [...fallas.map(n => `no cumple ${n.nombre}: ${n.detalle}`), ...normas.filter(n => n.aplica && !n.dura && !n.cumple).map(n => `${n.nombre}: ${n.detalle}`)];
  if (viabilidad && viabilidad.color === 'rojo') avisos.push(`viabilidad: ${viabilidad.texto}`);
  return { viabilidad, normas, cumpleNormas: fallas.length === 0, avisos };
}
