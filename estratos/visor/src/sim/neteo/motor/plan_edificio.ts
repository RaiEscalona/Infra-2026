// NETEO · MV · plan del edificio en foco (Edificio → Optimizar): perfil con los datos del edificio y su lugar → intervenciones
// aplicables del catálogo (catalogo_edificio.ts) con cantidad, por qué e impacto → 3 estrategias realmente distintas (A, B, C).
// Puro y sin DOM: corre en el Worker y en Node (pruebas_diversidad.ts).
import type { EscenaNeteo, P, Objetivo, IdObjetivo, Ranura } from './tipos';
import { CAT, LUGAR, type DefIntervencion, type GrupoEd, type Tipologia } from './catalogo_edificio';
import { TECHOS, FACHADAS, type Coef as CoefMotor, type EdificioPrep, type Genoma, type Prep } from './motor';

type Orient = 'N' | 'O' | 'E' | 'S';
const ORI: Orient[] = ['N', 'O', 'E', 'S'];
const NOMBRE_ORI: Record<Orient, string> = { N: 'norte', O: 'poniente', E: 'oriente', S: 'sur' };

export interface PerfilEdificio {
  id: string; tipologia: Tipologia; tipologiaTxt: string; uso: 'oficina' | 'vivienda' | 'industrial' | 'equipamiento';
  altura: number; pisos: number; huella: number; m2Construidos: number; viviendas: number;
  techo: number; factorSombra: number; cargaTope: number; aptoPV: boolean; aptoVerde: boolean;
  fachada: Record<Orient, number>;          // m² de fachada expuesta por orientación (sin medianeras, altura completa)
  fachadaGen: Record<Orient, number>;       // la que usa el motor (desde el zócalo o el techo del vecino)
  vidrio: number;                           // fracción de vidrio supuesta por tipología
  visible: Orient | null; frente: number;   // cara más visible desde la calle y su largo
  patrimonio: boolean; alturaMax: number | null; comuna: string; zonaClimatica: string;
  lst: number | null; ndvi: number | null; personas: number; personas60: number; frac60: number | null;
  presupuesto: number;
  datos: string[];                          // de dónde salió cada rasgo (para la ficha)
}
export interface ItemPlan {
  id: string; nombre: string; grupo: GrupoEd; cantidad: number; unidad: string; cara?: Orient; tramo?: [P, P];
  costo_uf: number; kwh_e: number; kwh_t: number; agua_m3: number; co2_inc_t: number; co2_30a_t: number; dT_c: number; m2_afectados: number;
  personas: number; verde_m2: number; por_que: string; impacto: string; fuentes: string[]; supuestos: boolean; plazo_semanas: number; tramite: string; geometria: string;
  techoFrac?: number;                       // fracción del techo que ocupa
  gen?: { techo?: string; fachada?: string; frac: number };
}
export interface PlanEstrategia {
  estrategia: IdEstrategia; nombre: string; lema: string; items: ItemPlan[];
  totales: { costo_uf: number; kwh_e: number; kwh_t: number; agua_m3: number; co2_inc_t: number; co2_30a_t: number; verde_m2: number; personas: number };
}
export type IdEstrategia = 'energia' | 'clima_verde' | 'envolvente' | 'bajo_costo' | 'agua_calle';

// ---------- perfil ----------
const num = (x: any): number | null => { if (x == null) return null; if (typeof x === 'number') return Number.isFinite(x) ? x : null; return num(x.central ?? x.valor ?? x.media ?? x.mediana ?? x.v); };
export function perfilEdificio(escena: EscenaNeteo, prep: Prep, i: number, cargaTope: number, presupuesto: number, clima?: { lst?: number | null; ndvi?: number | null }): PerfilEdificio {
  const e: any = escena.edificios[i]; const ep: EdificioPrep = prep.edificios[i]; const a = e.attrs ?? {};
  const datos: string[] = [];
  const clase = String(e.clase ?? a.clase?.v ?? '').toLowerCase();
  const patrimonio = !!(e.patrimonio || a.zch?.v || a.mh?.v);
  const comuna = String((escena.origen as any)?.comuna ?? '').toUpperCase();
  const usos = String(a.usos_permitidos?.v ?? a.zona_prc?.v ?? '').toLowerCase();
  const pisos = e.pisos ?? Math.max(1, Math.round(e.altura_m / 3));
  let tip: Tipologia = 'otro';
  if (patrimonio) tip = 'patrimonial';
  else if (/industrial|warehouse|factory|manufacture|galp/.test(clase) || (e.area_m2 > 1200 && e.altura_m <= 15 && pisos <= 3)) tip = 'industrial';
  else if (e.altura_m <= 8.5 && e.area_m2 <= 400) tip = 'casa';
  else if (/office|commercial|retail/.test(clase) || (e.altura_m >= 35 && (comuna === 'SANTIAGO' || /equipamiento|oficina|comercio/.test(usos)) && !/apartments|residential/.test(clase))) tip = 'torre_oficinas';
  else if (e.altura_m >= 20) tip = 'residencial_altura';
  else if (e.altura_m > 8.5) tip = 'residencial_bloque';
  datos.push(`tipología: ${clase ? `clase «${clase}» de Overture, ` : ''}${Math.round(e.altura_m)} m, ${pisos} pisos, ${Math.round(e.area_m2)} m² de planta${patrimonio ? ', zona típica o monumento' : ''}${comuna ? `, ${comuna.toLowerCase()}` : ''} (regla, no catastro SII)`);
  const uso = tip === 'torre_oficinas' ? 'oficina' : tip === 'industrial' ? 'industrial' : tip === 'patrimonial' ? (/culto|cultura|equipamiento/.test(usos) ? 'equipamiento' : 'vivienda') : tip === 'otro' ? 'equipamiento' : 'vivienda';
  const vidrio = { torre_oficinas: 0.65, residencial_bloque: 0.2, casa: 0.15, patrimonial: 0.15, industrial: 0.05, residencial_altura: 0.35, otro: 0.3 }[tip];
  const fach = { N: 0, O: 0, E: 0, S: 0 } as Record<Orient, number>; let frente = 0, visible: Orient | null = null, vmax = -1;
  for (const ar of ep.aristas) if (!ar.medianera) fach[ar.orient] += ar.largo * e.altura_m;
  for (const o of ORI) { const v = ep.visib?.[o] ?? fach[o]; if (fach[o] > 0 && v > vmax) { vmax = v; visible = o; } }
  if (visible) frente = ep.aristas.filter(x => x.orient === visible && !x.medianera).reduce((s, x) => s + x.largo, 0);
  const m2 = ep.m2Util / 0.85; const viviendas = uso === 'vivienda' ? Math.max(1, Math.round(tip === 'casa' ? 1 : (ep.m2Util / LUGAR.m2_vivienda.v))) : 0;
  const censo: any = (escena as any).censo ?? {};
  const frac60 = censo.n_per ? (censo.n_edad_60_mas ?? 0) / censo.n_per : null;
  const personas = num(a.pob) ?? (uso === 'vivienda' ? viviendas * LUGAR.personas_vivienda.v : Math.round(m2 / 15));
  const personas60 = num(a.pob_60) ?? (frac60 != null ? personas * frac60 : 0);
  const alturaMax = (escena.parcelas ?? []).map(q => (q as any).normativa?.altura_max_m).find((x: any) => x != null) ?? null;
  if (clima?.lst != null) datos.push(`LST de verano ${clima.lst.toFixed(1)} °C (Landsat, escena en vivo)`);
  if (ep.factorSombra < 0.98) datos.push(`sombra de vecinos: el techo recibe ${Math.round(ep.factorSombra * 100)} % del sol (sombra.ts)`);
  datos.push(`carga admisible del techo ${Math.round(cargaTope)} kg/m² (ZEB-C: losa existente sin refuerzo)`);
  return { id: e.id, tipologia: tip, tipologiaTxt: TIPO_TXT[tip], uso, altura: e.altura_m, pisos, huella: e.area_m2, m2Construidos: m2, viviendas,
    techo: ep.areaTecho, factorSombra: ep.factorSombra, cargaTope, aptoPV: ep.aptoPV, aptoVerde: ep.aptoVerde, fachada: fach, fachadaGen: { ...ep.fachadaUtil }, vidrio, visible, frente,
    patrimonio, alturaMax, comuna, zonaClimatica: 'Central Interior (NCh 1079-2019; zona 3 de la reglamentación térmica, OGUC 4.1.10)',
    lst: clima?.lst ?? null, ndvi: clima?.ndvi ?? null, personas, personas60, frac60, presupuesto, datos };
}
const TIPO_TXT: Record<Tipologia, string> = { torre_oficinas: 'torre de oficinas vidriada', residencial_bloque: 'bloque de vivienda de 3 a 6 pisos', casa: 'casa de 1 o 2 pisos', patrimonial: 'edificio patrimonial', industrial: 'galpón o bodega industrial', residencial_altura: 'vivienda en altura', otro: 'edificio de equipamiento' };

// ---------- candidatos ----------
const f0 = (x: number) => Math.round(x).toLocaleString('es-CL');
const f1 = (x: number) => x.toLocaleString('es-CL', { maximumFractionDigits: 1 });
function item(def: DefIntervencion, q: number, extra: Partial<ItemPlan>, porque: string, C: CoefMotor, pf: PerfilEdificio): ItemPlan {
  let costoU = def.costo_uf.v; let kwhE = def.kwh_e?.v ?? 0; let agua = def.agua_m3?.v ?? 0; let inc = def.co2_inc_kg?.v ?? 0; let kwhT = def.kwh_t?.v ?? 0;
  // los que se dibujan con un gen del motor usan sus mismos coeficientes (el costo cuadra con evaluar())
  if (def.gen?.techo) { const t = C.techos[def.gen.techo]; costoU = t.uf_m2; inc = t.co2_incorp_kg_m2; agua = LUGAR.precip_m.v * t.retencion - t.riego_m3_m2_anio; kwhE = t.kwh_ahorro_m2_anio + (t.pv ? (LUGAR.pv_kwh_kwp.v / LUGAR.m2_kwp.v) * (t.pv_factor ?? 1) * pf.factorSombra : 0); }
  if (def.gen?.fachada) { const fa = C.fachadas[def.gen.fachada]; costoU = fa.uf_m2; inc = fa.co2_incorp_kg_m2; agua = -fa.riego_m3_m2_anio; kwhE = fa.kwh_ahorro_m2_anio[extra.cara ?? 'N'] ?? 0; }
  const kwh_e = kwhE * q, kwh_t = kwhT * q, co2_inc_t = (inc * q) / 1000;
  const co2_30a_t = co2_inc_t - ((kwh_e * LUGAR.fe_e_30a.v + kwh_t * LUGAR.fe_t.v) * 30) / 1000;
  const it: ItemPlan = { id: def.id, nombre: def.nombre, grupo: def.grupo, cantidad: q, unidad: def.unidad, costo_uf: costoU * q, kwh_e, kwh_t, agua_m3: agua * q, co2_inc_t, co2_30a_t,
    dT_c: def.dT_sup_c?.v ?? 0, m2_afectados: 0, personas: 0, verde_m2: 0, por_que: porque, impacto: '', fuentes: [def.costo_uf.fuente, def.kwh_e?.fuente, def.kwh_t?.fuente, def.agua_m3?.fuente, def.co2_inc_kg?.fuente].filter((x): x is string => !!x),
    supuestos: [def.costo_uf, def.kwh_e, def.kwh_t, def.agua_m3, def.co2_inc_kg].some(c => c?.supuesto), plazo_semanas: def.plazo_semanas, tramite: def.tramite, geometria: def.geometria, ...extra };
  if (def.gen) it.gen = { ...def.gen, frac: extra.gen?.frac ?? 1 };
  it.impacto = impactoTxt(it); return it;
}
function impactoTxt(it: ItemPlan) {
  const p: string[] = [];
  if (Math.abs(it.kwh_e) >= 50) p.push(`${it.kwh_e > 0 ? '' : '+'}${f0(Math.abs(it.kwh_e))} kWh eléctricos/año${it.kwh_e > 0 ? '' : ' de consumo'}`);
  if (it.kwh_t >= 50) p.push(`${f0(it.kwh_t)} kWh de calefacción o agua caliente/año`);
  if (Math.abs(it.agua_m3) >= 1) p.push(`${it.agua_m3 > 0 ? '' : '+'}${f0(Math.abs(it.agua_m3))} m³ de agua/año${it.agua_m3 > 0 ? '' : ' de riego'}`);
  p.push(`${it.co2_30a_t <= 0 ? '−' : '+'}${f1(Math.abs(it.co2_30a_t))} tCO₂e en 30 años (incl. ${f1(it.co2_inc_t)} t incorporadas)`);
  if (it.dT_c && it.m2_afectados) p.push(`−${f0(it.dT_c)} °C en ${f0(it.m2_afectados)} m² de superficie`);
  if (it.personas >= 1) p.push(`${f0(it.personas)} personas`);
  p.push(`${f0(it.costo_uf)} UF`);
  return p.join(' · ');
}
function tramoDe(pr: EdificioPrep, o: Orient): [P, P] | undefined {
  const ar = pr.aristas.filter(x => x.orient === o && !x.medianera).sort((a, b) => b.largo - a.largo)[0]; return ar ? [ar.a, ar.b] : undefined;
}

/** Intervenciones aplicables al edificio con su cantidad, el por qué (dato del edificio o del lugar) y su impacto. */
export function candidatos(pf: PerfilEdificio, pr: EdificioPrep, C: CoefMotor): { items: ItemPlan[]; descartadas: { id: string; motivo: string }[] } {
  const out: ItemPlan[] = []; const desc: { id: string; motivo: string }[] = []; const D = (id: string) => CAT.get(id)!;
  const T = pf.techo; const viv = pf.viviendas; const res = pf.uso === 'vivienda'; const lstTxt = pf.lst != null ? `${f1(pf.lst)} °C de superficie en verano` : null;
  const solTxt = pf.factorSombra < 0.98 ? `con ${Math.round(pf.factorSombra * 100)} % del sol tras la sombra de los vecinos` : 'sin sombra de vecinos';
  const add = (id: string, q: number, porque: string, extra: Partial<ItemPlan> = {}) => {
    if (!(q > 0)) return; const it = item(D(id), q, extra, porque, C, pf);
    if (extra.m2_afectados == null && /m²/.test(D(id).unidad)) it.m2_afectados = q;
    if (D(id).grupo === 'verde' || /verde|biosolar|huerto|jardin/.test(id)) it.verde_m2 = it.verde_m2 || (/m²/.test(D(id).unidad) ? q : 0);
    it.impacto = impactoTxt(it); out.push(it);
  };
  const no = (id: string, motivo: string) => desc.push({ id, motivo });
  // ----- techo (genes exclusivos: FV, biosolar, verde, frío; extras que comparten el techo) -----
  if (T >= 12) {
    if (!pf.aptoPV) no('en_fv_techo', 'techo marcado no apto para FV en la escena');
    else if (pf.factorSombra < 0.45) no('en_fv_techo', `los vecinos dejan solo ${Math.round(pf.factorSombra * 100)} % del sol en el techo`);
    else { const fr = pf.patrimonio ? 0.4 : 0.6; const kwp = (T * fr) / LUGAR.m2_kwp.v;
      add('en_fv_techo', T * fr, `Techo de ${f0(T)} m² ${solTxt}: ${f1(kwp)} kWp en el ${Math.round(fr * 100)} %${pf.patrimonio ? ' que no se ve desde la calle (zona típica)' : ''} producen ${f0(kwp * LUGAR.pv_kwh_kwp.v * pf.factorSombra)} kWh/año${res ? ` para ${viv} vivienda${viv === 1 ? '' : 's'}` : ''}.`, { techoFrac: fr, gen: { frac: fr }, unidad: 'm² de techo' }); }
    if (pf.aptoPV && pf.aptoVerde && pf.cargaTope >= C.techos.biosolar.carga_kg_m2 && pf.factorSombra >= 0.45)
      add('techo_biosolar', T * 0.8, `Techo de ${f0(T)} m² que aguanta ${Math.round(pf.cargaTope)} kg/m²: paneles sobre nativas producen y enfrían el módulo${lstTxt ? ` en un lugar con ${lstTxt}` : ''}.`, { techoFrac: 0.8, gen: { frac: 0.8 } });
    else no('techo_biosolar', `carga admisible ${Math.round(pf.cargaTope)} kg/m² < ${C.techos.biosolar.carga_kg_m2} kg/m²`);
    if (pf.aptoVerde && pf.cargaTope >= C.techos.techo_verde_nativo.carga_kg_m2)
      add('techo_verde_extensivo', T * 0.8, `${lstTxt ? `Con ${lstTxt}` : 'En el verano seco de Santiago'}${pf.ndvi != null ? ` y NDVI ${pf.ndvi.toFixed(2)} alrededor` : ''}, ${f0(T * 0.8)} m² de nativas bajan 15 °C el techo y retienen la mitad de la lluvia.`, { techoFrac: 0.8, gen: { frac: 0.8 } });
    else no('techo_verde_extensivo', `carga admisible ${Math.round(pf.cargaTope)} kg/m² < 120 kg/m²`);
    add('env_cubierta_fria', T, `${pf.tipologia === 'industrial' ? `Cubierta de ${f0(T)} m² (probable zinc o fibrocemento)` : `Techo de ${f0(T)} m²`}${lstTxt ? ` con ${lstTxt}` : ''}: pintura reflectante la deja ≈ 20 °C más fresca por 0,35 UF/m².`, { techoFrac: 1, gen: { frac: 1 } });
    if (pf.tipologia !== 'casa' && pf.cargaTope >= 100) add('techo_azul', T * 0.5, `Techo plano de ${f0(T)} m²: retener 5-10 cm de agua en las tormentas baja el caudal pico al colector${pf.tipologia === 'industrial' ? ', clave en una cubierta tan grande' : ''}.`, { techoFrac: 0.5 });
    if (res && pf.tipologia !== 'casa' && T >= 60) add('techo_huerto', T * 0.3, `${viv} viviendas y ${f0(T)} m² de azotea sin uso: ${f0(T * 0.3)} m² de huerto en contenedores (≈ 120 kg/m², bajo los ${Math.round(pf.cargaTope)} admisibles).`, { techoFrac: 0.3 });
    if ((pf.tipologia === 'residencial_altura' || pf.tipologia === 'torre_oficinas') && T >= 80) add('techo_terraza', T * 0.25, `Azotea de ${f0(T)} m² a ${Math.round(pf.altura)} m: terraza común con pérgola, sombra y vista${pf.personas60 > 1 ? ` para ${f0(pf.personas60)} personas de 60+` : ''}.`, { techoFrac: 0.25, personas: pf.personas });
  }
  // ----- envolvente -----
  const opaco = ORI.reduce((s, o) => s + pf.fachada[o], 0) * (1 - pf.vidrio); const vent = (o: Orient) => pf.fachada[o] * pf.vidrio;
  if (res && !pf.patrimonio && pf.tipologia !== 'torre_oficinas') add('env_sate_eifs', opaco, `${f0(opaco)} m² de muro ${pf.tipologia === 'casa' ? 'de albañilería' : 'de hormigón'} probablemente sin aislar (supuesto por tipología): en la zona Central Interior el muro debe bajar a U ≤ 0,8 W/m²K.`, { m2_afectados: opaco, personas: pf.personas });
  else if (res && !pf.patrimonio) no('env_sate_eifs', 'muro cortina de vidrio');
  if (pf.patrimonio) { add('env_aislacion_interior', opaco, `Zona típica: la fachada no se puede tocar, así que ${f0(opaco)} m² se aíslan por dentro con un sistema reversible.`, { m2_afectados: opaco }); no('env_sate_eifs', 'zona típica o monumento: no se altera la fachada (Ley 17.288)'); }
  const ventTot = ORI.reduce((s, o) => s + vent(o), 0);
  if (pf.tipologia === 'torre_oficinas') { const vNO = vent('N') + vent('O');
    add('env_dvh_control_solar', vNO, `Muro cortina con ${Math.round(pf.vidrio * 100)} % de vidrio: ${f0(vNO)} m² al norte y poniente reciben el sol del verano; el control solar corta a la mitad la ganancia que hoy enfría el clima.`, { cara: 'O', tramo: tramoDe(pr, 'O'), m2_afectados: vNO }); }
  else if (pf.tipologia !== 'industrial') add('env_termopanel', ventTot, `${f0(ventTot)} m² de ventanas (≈ ${Math.round(pf.vidrio * 100)} % de la fachada, supuesto por tipología) de vidrio simple: el termopanel corta la pérdida de calor a la mitad y la condensación.`, { m2_afectados: ventTot, personas: pf.personas });
  if (res && vent('N') >= 4 && !pf.patrimonio) add('env_alero_norte', vent('N'), `Fachada norte con ${f0(vent('N'))} m² de ventanas: un alero de 0,6 m da sombra con el sol alto de enero y deja entrar el de julio.`, { cara: 'N', tramo: tramoDe(pr, 'N'), m2_afectados: vent('N') });
  if (pf.fachada.O >= 40 && pf.altura >= 9 && !pf.patrimonio) { const m = pf.fachada.O * 0.6;
    add('env_lamas_poniente', m, `Fachada poniente de ${f0(pf.fachada.O)} m² recibe el sol bajo de 16 a 20 h en verano${lstTxt ? ` (${lstTxt})` : ''}: lamas verticales en el ${60} % bajan 12 °C su superficie.`, { cara: 'O', tramo: tramoDe(pr, 'O'), m2_afectados: m }); }
  if ((pf.tipologia === 'casa' || pf.tipologia === 'residencial_bloque') && vent('O') + vent('E') >= 2) add('env_persianas_exteriores', vent('O') + vent('E'), `${f0(vent('O') + vent('E'))} m² de ventanas al oriente y poniente: la persiana exterior detiene el sol antes del vidrio (la cortina interior no).`, { cara: vent('O') >= vent('E') ? 'O' : 'E', tramo: tramoDe(pr, vent('O') >= vent('E') ? 'O' : 'E'), m2_afectados: vent('O') + vent('E') });
  if (pf.tipologia === 'casa' || pf.tipologia === 'residencial_bloque' || pf.tipologia === 'patrimonial') add('env_aislacion_techo', pf.huella, `Último piso bajo un techo de ${f0(pf.huella)} m² sin aislación suficiente (supuesto por edad): 160 mm de lana de vidrio cumplen la zona 3.`, { m2_afectados: pf.huella });
  // ----- energía -----
  if (pf.pisos >= 8 && pf.fachada.N >= 150 && !pf.patrimonio) { const kwp = (pf.fachada.N * 0.3) / 8;
    add('en_bipv_fachada', kwp, `Torre de ${Math.round(pf.altura)} m con ${f0(pf.fachada.N)} m² de fachada norte sobre los vecinos: ${f1(kwp)} kWp en antepechos rinden ${f0(kwp * LUGAR.pv_kwh_kwp.v * LUGAR.pv_vertical_norte.v)} kWh/año sin quitar techo.`, { cara: 'N', tramo: tramoDe(pr, 'N') }); }
  if (res && T >= 6) { const n = Math.min(viv, Math.floor((T * 0.5) / 2.5)); if (n >= 1) add('en_solar_termico', n, `${n} de ${viv} vivienda${viv === 1 ? '' : 's'} con colector en ${f0(n * 2.5)} m² del techo: el sol de Santiago cubre ≈ 60 % del agua caliente que hoy sale del gas.`, { techoFrac: (n * 2.5) / T }); }
  if (res) add('en_bomba_calor', viv, `${viv} vivienda${viv === 1 ? '' : 's'} que calefaccionan con gas, parafina o leña${pf.comuna && /CERRO NAVIA|PUDAHUEL|LO PRADO|RENCA|LA PINTANA|PUENTE ALTO/.test(pf.comuna) ? ` (${pf.comuna.toLowerCase()} está en la zona saturada por MP2,5 de la RM, PPDA DS 31/2016)` : ''}: la bomba de calor saca la combustión de la casa${pf.personas60 >= 1 ? `; ${f0(pf.personas60)} personas de 60+` : ''}.`, { personas: pf.personas });
  if (pf.uso === 'oficina' || pf.uso === 'equipamiento' || pf.tipologia === 'industrial') add('en_led_oficinas', pf.m2Construidos * 0.85, `${f0(pf.m2Construidos * 0.85)} m² útiles de ${pf.uso === 'industrial' ? 'nave' : 'oficina o equipamiento'} con iluminación fluorescente (supuesto por edad): LED con sensores baja de 12 a 5 W/m².`, { m2_afectados: 0 });
  if (pf.tipologia === 'torre_oficinas') add('en_clima_vrf', pf.m2Construidos * 0.85, `Torre de ${pf.pisos} pisos con clima de ≈ 20 años (supuesto): VRF de alta eficiencia baja ≈ 16 kWh/m² al año.`);
  // ----- agua -----
  if (T >= 40) { const m3 = Math.max(1, Math.min(30, (T * LUGAR.precip_m.v * 0.8) / 4));
    add('agua_cosecha_lluvia', Math.round(m3), `${f0(T)} m² de techo × ${Math.round(LUGAR.precip_m.v * 1000)} mm de lluvia = ${f0(T * LUGAR.precip_m.v * 0.8)} m³/año captables: un estanque de ${Math.round(m3)} m³ se llena ≈ 4 veces en invierno para riego y aseo.`, { cara: pf.visible ?? 'N', tramo: tramoDe(pr, pf.visible ?? 'N') }); }
  if ((pf.tipologia === 'residencial_altura' || pf.tipologia === 'residencial_bloque') && viv >= 8) add('agua_grises', viv, `${viv} viviendas (≈ ${f0(viv * LUGAR.personas_vivienda.v)} personas): las duchas y lavamanos alimentan los WC y ahorran ≈ 25 m³ por vivienda al año (Ley 21.075).`, { personas: pf.personas });
  // ----- fachadas verdes (genes del motor; una por cara, en las caras con más sol o más vistas) -----
  for (const o of ORI) {
    const fg = pf.fachadaGen[o]; if (fg < 20) continue; const vis = pf.visible === o;
    const sol = o === 'N' || o === 'O';
    if (pf.patrimonio && vis) { no('verde_fachada_' + o, 'zona típica: no se cubre la fachada principal'); continue; }
    const fr = Math.min(1, Math.max(pf.altura / 3, 9) / Math.max(1, fg / Math.max(1, pr.aristas.filter(x => x.orient === o && !x.medianera).reduce((s, x) => s + x.largo, 0))));
    const m2 = fg * fr; const porque = `Cara ${NOMBRE_ORI[o]} de ${f0(pf.fachada[o])} m²${sol ? ', la que más sol recibe en verano' : ''}${vis ? ', la más vista desde la calle' : ''}`;
    if (sol) add('verde_brise_jardinera', m2, `${porque}: brise-soleil con jardineras en ${Math.round(fr * 100)} % de la altura da sombra y verde.`, { cara: o, tramo: tramoDe(pr, o), m2_afectados: m2, gen: { frac: fr } });
    if (vis || pf.altura <= 15) add('verde_muro_goteo', m2, `${porque}: muro verde con goteo${pf.lst != null ? ` frente a ${f1(pf.lst)} °C de superficie` : ''}.`, { cara: o, tramo: tramoDe(pr, o), m2_afectados: m2, gen: { frac: fr } });
    if (pf.altura <= 15 || o === 'O' || o === 'E') add('verde_trepadoras', m2, `${porque}: trepadoras nativas sobre cables, lo más barato por m² y con poca agua.`, { cara: o, tramo: tramoDe(pr, o), m2_afectados: m2, gen: { frac: fr } });
  }
  // ----- primer piso y entorno inmediato -----
  if ((pf.tipologia === 'torre_oficinas' || pf.tipologia === 'residencial_altura') && pf.frente >= 8) add('pp_activacion', Math.min(40, pf.frente), `Frente de ${f0(pf.frente)} m a la calle ${pf.visible ? `(cara ${NOMBRE_ORI[pf.visible]})` : ''}: un zócalo abierto con comercio o sede vecinal da vida a la vereda.`, { cara: pf.visible ?? undefined, tramo: pf.visible ? tramoDe(pr, pf.visible) : undefined, personas: Math.min(40, pf.frente) * 10 });
  const cupos = Math.max(2, Math.min(60, Math.round(pf.uso === 'vivienda' ? viv * 0.5 : pf.m2Construidos / 150)));
  if (pf.tipologia !== 'casa') add('pp_bicicletero', cupos, `${pf.uso === 'vivienda' ? `${viv} viviendas` : `${f0(pf.m2Construidos)} m² de ${pf.uso}`}: ${cupos} cupos de bicicleta (OGUC 2.4.3 los exige en obra nueva; aquí se ponen en el antejardín).`, { cara: pf.visible ?? undefined, tramo: pf.visible ? tramoDe(pr, pf.visible) : undefined, personas: cupos });
  if (pf.tipologia !== 'industrial' && pf.tipologia !== 'casa') add('pp_rampa', 1, `${pf.personas60 >= 1 ? `≈ ${f0(pf.personas60)} personas de 60+ en el edificio` : pf.frac60 != null ? `${Math.round(pf.frac60 * 100)} % de 60+ en la manzana (Censo 2024)` : 'Acceso con escalones'}: rampa ≤ 8 % con pasamanos (OGUC 4.1.7).`, { cara: pf.visible ?? undefined, tramo: pf.visible ? tramoDe(pr, pf.visible) : undefined, personas: Math.max(1, pf.personas60) });
  if ((pf.tipologia === 'casa' || pf.tipologia === 'residencial_bloque') && pf.frente >= 5) add('pp_retiro_cierros', Math.min(40, pf.frente), `${f0(pf.frente)} m de cierro al frente: reja transparente con jardín da ojos a la calle (CPTED) y deja pasar el aire.`, { cara: pf.visible ?? undefined, tramo: pf.visible ? tramoDe(pr, pf.visible) : undefined, m2_afectados: Math.min(40, pf.frente) });
  if (pf.frente >= 5) { const m2 = Math.min(60, pf.frente * 1.2); add('pp_jardin_lluvia', m2, `Vereda de ${f0(pf.frente)} m frente al edificio${lstTxt ? ` con ${lstTxt}` : ''}: ${f0(m2)} m² de alcorques y jardín de lluvia reciben la bajada del techo.`, { cara: pf.visible ?? undefined, tramo: pf.visible ? tramoDe(pr, pf.visible) : undefined, m2_afectados: m2, verde_m2: m2 }); }
  // ----- volumen -----
  if (pf.tipologia === 'residencial_bloque') { const n = Math.min(24, Math.max(2, (pf.pisos - 1) * Math.max(1, Math.round(((pf.fachada.N + pf.fachada.E) / Math.max(1, pf.altura)) / 8)))); add('vol_balcones', n, `Bloque de ${pf.pisos} pisos sin espacio exterior: ${n} balcones de 5 m² al norte u oriente suman ${f0(n * 5)} m² y dan sombra a la ventana de abajo.`, { cara: pf.fachada.N >= pf.fachada.E ? 'N' : 'E', tramo: tramoDe(pr, pf.fachada.N >= pf.fachada.E ? 'N' : 'E'), personas: n * LUGAR.personas_vivienda.v }); }
  if ((pf.tipologia === 'casa' || (pf.tipologia === 'residencial_bloque' && pf.pisos <= 4)) && !pf.patrimonio) {
    if (pf.alturaMax != null && pf.altura + 3 > pf.alturaMax) no('vol_ampliacion_madera', `la altura máxima del PRC (${pf.alturaMax} m) no permite un piso más`);
    else { const m2 = Math.round(pf.huella * 0.85); add('vol_ampliacion_madera', m2, `${pf.tipologia === 'casa' ? `Casa de ${pf.pisos} piso${pf.pisos === 1 ? '' : 's'}` : `Bloque de ${pf.pisos} pisos`}${pf.alturaMax == null ? ' (sin altura máxima abierta en el PRC: condicionada a la DOM)' : ` bajo la altura máxima de ${pf.alturaMax} m`}: un piso en madera suma ${f0(m2)} m² con un cuarto del carbono del hormigón.`, { personas: pf.tipologia === 'casa' ? 2 : 0 }); }
  }
  return { items: out, descartadas: desc };
}

// ---------- estrategias ----------
type Dim = 'kwh' | 'co2' | 'agua' | 'calor' | 'verde' | 'confort' | 'gente';
interface DefEstrategia { n: string; lema: string; w: Partial<Record<Dim, number>>; g: Partial<Record<GrupoEd, number>>; fracPres?: number; maxPlazo?: number; alfa: number }
export const ESTRATEGIAS: Record<IdEstrategia, DefEstrategia> = {
  energia: { n: 'Energía primero', lema: 'producir y dejar de gastar energía: FV, agua caliente solar y equipos eficientes', w: { kwh: 1, co2: 1, confort: 0.2 }, g: { energia: 1.8, envolvente: 0.6, materiales: 1, techo: 0.4 }, alfa: 0.5 },
  clima_verde: { n: 'Clima y verde', lema: 'enfriar el edificio y su vereda con vegetación, sombra y agua', w: { calor: 1, verde: 1, agua: 0.4, co2: 0.1 }, g: { verde: 1.8, techo: 1.2, primer_piso: 1, agua: 0.8, envolvente: 0.5 }, alfa: 0.5 },
  envolvente: { n: 'Envolvente profunda', lema: 'aislar, sellar y proteger del sol: menos frío en invierno y menos calor en verano', w: { confort: 1, co2: 0.6, calor: 0.3 }, g: { envolvente: 2, materiales: 1.5, volumen: 0.8 }, alfa: 0.5 },
  bajo_costo: { n: 'Bajo costo rápido', lema: 'lo que se hace en semanas con poca plata: sin permisos largos', w: { co2: 0.5, calor: 0.6, agua: 0.3, confort: 0.6, kwh: 0.3, gente: 0.3 }, g: {}, fracPres: 0.35, maxPlazo: 3, alfa: 1 },
  agua_calle: { n: 'Agua y calle', lema: 'retener la lluvia, reusar el agua y abrir el edificio a la vereda', w: { agua: 1, gente: 1, calor: 0.3, verde: 0.3 }, g: { agua: 1.8, primer_piso: 1.8, techo: 0.8 }, alfa: 0.5 },
};
export const ESTRATEGIAS_POR_TIPO: Record<Tipologia, IdEstrategia[]> = {
  torre_oficinas: ['energia', 'envolvente', 'clima_verde'],
  residencial_bloque: ['envolvente', 'clima_verde', 'energia'],
  casa: ['bajo_costo', 'envolvente', 'energia'],
  patrimonial: ['envolvente', 'agua_calle', 'energia'],
  industrial: ['energia', 'agua_calle', 'clima_verde'],
  residencial_altura: ['energia', 'agua_calle', 'clima_verde'],
  otro: ['energia', 'clima_verde', 'bajo_costo'],
};
const dims = (it: ItemPlan): Record<Dim, number> => ({
  kwh: Math.max(0, it.kwh_e + it.kwh_t), co2: Math.max(0, -it.co2_30a_t), agua: Math.max(0, it.agua_m3), calor: it.dT_c * it.m2_afectados, verde: it.verde_m2,
  confort: it.grupo === 'envolvente' ? it.kwh_t + 0.5 * Math.max(0, it.kwh_e) + it.dT_c * it.m2_afectados * 0.5 : 0, gente: it.personas,
});
const GEN_TECHO = new Set(['en_fv_techo', 'techo_biosolar', 'techo_verde_extensivo', 'env_cubierta_fria']);
const clave = (it: ItemPlan) => (it.gen?.fachada ? `fachada:${it.cara}` : GEN_TECHO.has(it.id) ? 'gen_techo' : it.id);

/** Arma una estrategia con mochila voraz: valor ponderado por la estrategia / costo^α, bajo el presupuesto, con exclusiones
 *  (un solo techo del motor, una fachada verde por cara, el techo no se ocupa más del 100 %) y castigo a lo que ya usó otra alternativa. */
export function armarEstrategia(id: IdEstrategia, cands: ItemPlan[], presupuesto: number, usados: Map<string, number> = new Map(), pe: PesosEncargo | null = null): PlanEstrategia {
  const E0 = ESTRATEGIAS[id]; const tope = presupuesto * (E0.fracPres ?? 1);
  const E = pe ? mezclar(E0, pe) : E0;
  const esc: Record<Dim, number> = { kwh: 1, co2: 1, agua: 1, calor: 1, verde: 1, confort: 1, gente: 1 };
  for (const it of cands) { const d = dims(it); for (const k of Object.keys(esc) as Dim[]) esc[k] = Math.max(esc[k], d[k]); }
  const valor = (it: ItemPlan) => { const d = dims(it); let v = 0; for (const [k, w] of Object.entries(E.w) as [Dim, number][]) v += w * d[k] / esc[k]; return v * (E.g[it.grupo] ?? (Object.keys(E.g).length ? 0.35 : 1)) * Math.pow(0.3, usados.get(it.id) ?? 0); };
  const elegidos: ItemPlan[] = []; const ocupado = new Set<string>(); let techo = 0; let gasto = 0;
  const pool = cands.filter(it => it.id !== 'mat_bajo_carbono' && (!E.maxPlazo || it.plazo_semanas <= E.maxPlazo));
  for (let paso = 0; paso < 14; paso++) {
    let mejor: ItemPlan | null = null, mv = 0;
    for (const it of pool) {
      if (ocupado.has(clave(it)) || elegidos.includes(it)) continue;
      const resto = tope - gasto; let k = 1;
      if (it.costo_uf > resto) { k = resto / it.costo_uf; if (k < 0.3 || /acceso|vivienda|balcón|cupo/.test(it.unidad) && k < 1 && it.cantidad * k < 1) continue; }
      if ((it.techoFrac ?? 0) * k + techo > 1.001) continue;
      const v = (valor(it) * k) / Math.pow(Math.max(0.01, (it.costo_uf * k) / Math.max(1, presupuesto)), E.alfa);
      if (v > mv) { mv = v; mejor = k < 1 ? escalarItem(it, k) : it; }
    }
    if (!mejor || mv <= 1e-6) break;
    elegidos.push(mejor); ocupado.add(clave(mejor)); techo += mejor.techoFrac ?? 0; gasto += mejor.costo_uf;
  }
  // materiales de bajo carbono (data/zeb): si la obra elegida incorpora > 2 t de CO₂e, la sustitución baja 42 % por +3 % de costo
  const inc = elegidos.reduce((s, x) => s + Math.max(0, x.co2_inc_t), 0); const cMat = elegidos.filter(x => x.co2_inc_t > 0).reduce((s, x) => s + x.costo_uf, 0) * 0.03;
  if (inc > 2 && gasto + cMat <= tope && (E.g.materiales ?? 0.35) >= 1) {
    const d = CAT.get('mat_bajo_carbono')!; const baja = inc * -d.co2_inc_kg!.v;
    const it: ItemPlan = { id: d.id, nombre: d.nombre, grupo: d.grupo, cantidad: +(inc * 1000).toFixed(0), unidad: d.unidad, costo_uf: cMat, kwh_e: 0, kwh_t: 0, agua_m3: 0, co2_inc_t: -baja, co2_30a_t: -baja,
      dT_c: 0, m2_afectados: 0, personas: 0, verde_m2: 0, por_que: `La obra de esta alternativa incorpora ${f1(inc)} tCO₂e: con hormigón HormiEco (179 en vez de 320 kgCO₂e/m³), acero de horno eléctrico y lana de vidrio o celulosa (catálogo ZEB de Rai) baja ≈ 42 %.`,
      impacto: '', fuentes: [d.co2_inc_kg!.fuente, d.costo_uf.fuente], supuestos: true, plazo_semanas: 0, tramite: d.tramite, geometria: d.geometria };
    it.impacto = impactoTxt(it); elegidos.push(it); gasto += cMat;
  }
  const tot = { costo_uf: 0, kwh_e: 0, kwh_t: 0, agua_m3: 0, co2_inc_t: 0, co2_30a_t: 0, verde_m2: 0, personas: 0 };
  for (const x of elegidos) { tot.costo_uf += x.costo_uf; tot.kwh_e += x.kwh_e; tot.kwh_t += x.kwh_t; tot.agua_m3 += x.agua_m3; tot.co2_inc_t += x.co2_inc_t; tot.co2_30a_t += x.co2_30a_t; tot.verde_m2 += x.verde_m2; tot.personas = Math.max(tot.personas, x.personas); }
  return { estrategia: id, nombre: E.n, lema: E.lema, items: elegidos, totales: tot };
}
function escalarItem(it: ItemPlan, k: number): ItemPlan {
  const r: ItemPlan = { ...it, cantidad: it.cantidad * k, costo_uf: it.costo_uf * k, kwh_e: it.kwh_e * k, kwh_t: it.kwh_t * k, agua_m3: it.agua_m3 * k, co2_inc_t: it.co2_inc_t * k, co2_30a_t: it.co2_30a_t * k,
    m2_afectados: it.m2_afectados * k, verde_m2: it.verde_m2 * k, techoFrac: it.techoFrac != null ? it.techoFrac * k : undefined, gen: it.gen ? { ...it.gen, frac: it.gen.frac * k } : undefined };
  r.por_que = `${it.por_que} (con el presupuesto alcanza para el ${Math.round(k * 100)} %)`; r.impacto = impactoTxt(r); return r;
}

/** Las 3 alternativas A, B y C del edificio: estrategias distintas según la tipología, cada una castigando lo que ya usaron las anteriores. */
export function planesEdificio(pf: PerfilEdificio, pr: EdificioPrep, C: CoefMotor, enc: Encargo = {}): { perfil: PerfilEdificio; planes: PlanEstrategia[]; descartadas: { id: string; motivo: string }[]; pesos: PesosEncargo | null } {
  const c0 = candidatos(pf, pr, C); const descartadas = [...c0.descartadas];
  // ENC: lo que el encargo no deja cambiar (Restricciones → Qué se puede cambiar) no se toca
  const items = c0.items.filter(it => { const r = ranuraDe(it); if (!r || !enc.mutable || enc.mutable.includes(r)) return true; descartadas.push({ id: it.id, motivo: `el encargo no deja cambiar ${r}` }); return false; });
  const pe = pesosEncargo(enc.objetivos);
  const usados = new Map<string, number>(); const planes: PlanEstrategia[] = [];
  for (const id of ordenEstrategias(pf.tipologia, pe)) {
    const pl = armarEstrategia(id, items, pf.presupuesto, usados, pe); planes.push(pl);
    for (const x of pl.items) usados.set(x.id, (usados.get(x.id) ?? 0) + 1);
  }
  return { perfil: pf, planes, descartadas, pesos: pe };
}

/** Genes del motor que dibujan las partes del plan que ya tienen 3D (techo del motor y fachadas verdes por cara). */
export function genomaDePlan(g: Genoma, pl: PlanEstrategia, i: number, j: number): Genoma {
  for (const it of pl.items) {
    if (it.gen?.techo) g.techo[i] = { t: TECHOS.indexOf(it.gen.techo), f: Math.min(1, it.gen.frac) };
    if (it.gen?.fachada && it.cara && g.fo?.[j]) g.fo[j].fach[ORI.indexOf(it.cara)] = { t: FACHADAS.indexOf(it.gen.fachada), f: Math.min(1, it.gen.frac) };
  }
  return g;
}
export const jaccard = (a: Set<string>, b: Set<string>) => { const u = new Set([...a, ...b]); let n = 0; for (const x of a) if (b.has(x)) n++; return u.size ? n / u.size : 0; };

// ---------- ENC: el encargo (objetivos con dirección y peso, qué se puede cambiar) manda sobre el plan del edificio ----------
export interface Encargo { objetivos?: Objetivo[]; mutable?: Ranura[] }
/** Pesos del usuario llevados a las dimensiones que un edificio sí cambia, más el énfasis por grupo y la sensibilidad al costo. */
export interface PesosEncargo { w: Partial<Record<Dim, number>>; g: Partial<Record<GrupoEd, number>>; costo: number; poco: IdObjetivo[]; contrarios: IdObjetivo[] }
/** Objetivo → dimensiones del catálogo de edificio. «Calor en la vereda» se lee en un edificio como superficie más fresca (techo y
 *  fachada) y sombra/verde en su vereda; aire casi no depende de un edificio (se marca «poco efecto»). */
const OBJ_DIM: Partial<Record<IdObjetivo, { w: Partial<Record<Dim, number>>; g?: Partial<Record<GrupoEd, number>>; poco?: boolean }>> = {
  calor: { w: { calor: 1, verde: 0.3 }, g: { verde: 0.6, techo: 0.6, envolvente: 0.3 } },
  carbono_neto_30a: { w: { co2: 1, kwh: 0.4 }, g: { energia: 1, envolvente: 0.6, materiales: 0.6 } },
  evitar_cemento: { w: { co2: 0.6 }, g: { materiales: 1.5 } },
  captura_co2: { w: { verde: 1 }, g: { verde: 1.2, primer_piso: 0.5, techo: 0.3 } },
  produccion_o2: { w: { verde: 1 }, g: { verde: 1.2, primer_piso: 0.5 } },
  biodiversidad: { w: { verde: 1 }, g: { verde: 1, primer_piso: 0.4 } },
  agua: { w: { agua: 1 }, g: { agua: 1.2, techo: 0.3 } },
  agua_riego: { w: { agua: 0.5 }, g: { agua: 0.6 } },
  acceso: { w: { gente: 1 }, g: { primer_piso: 1.2 } },
  belleza: { w: { verde: 0.5, gente: 0.5 }, g: { verde: 0.6, primer_piso: 0.4 } },
  transformacion: { w: { verde: 0.5, confort: 0.5 }, g: { verde: 0.5, envolvente: 0.5 } },
  superficie: { w: { gente: 0.3 }, g: { volumen: 1.5 } },
  aire: { w: { verde: 0.3 }, poco: true },
};
const DIR_POR_DEFECTO: Partial<Record<IdObjetivo, 'min' | 'max'>> = { calor: 'min', carbono_neto_30a: 'min', evitar_cemento: 'max', captura_co2: 'max', produccion_o2: 'max', agua: 'max', agua_riego: 'min',
  biodiversidad: 'max', aire: 'max', acceso: 'max', belleza: 'max', costo: 'min', superficie: 'max', transformacion: 'max' };
export function pesosEncargo(objs?: Objetivo[]): PesosEncargo | null {
  if (!objs?.length) return null;
  const w: Partial<Record<Dim, number>> = {}, g: Partial<Record<GrupoEd, number>> = {}; let costo = 0; const poco: IdObjetivo[] = [], contrarios: IdObjetivo[] = [];
  let tot = 0; for (const o of objs) tot += Math.max(0, o.peso);
  if (tot <= 0) return null;
  for (const o of objs) {
    const p = Math.max(0, o.peso) / tot; if (!p) continue;
    // dirección: la que mejora (calor ↓, captura ↑…); al revés el plan no empuja en contra de la ciudad: se avisa y no suma
    if (DIR_POR_DEFECTO[o.id] && o.dir !== DIR_POR_DEFECTO[o.id]) { contrarios.push(o.id); continue; }
    if (o.id === 'costo') { costo += p; continue; }
    const m = OBJ_DIM[o.id]; if (!m) { poco.push(o.id); continue; }
    if (m.poco) poco.push(o.id);
    for (const [k, v] of Object.entries(m.w) as [Dim, number][]) w[k] = (w[k] ?? 0) + p * v;
    for (const [k, v] of Object.entries(m.g ?? {}) as [GrupoEd, number][]) g[k] = (g[k] ?? 0) + p * v;
  }
  return { w, g, costo, poco, contrarios };
}
/** Mezcla la estrategia con el encargo: el valor de cada intervención suma lo que pide el usuario (con el mismo peso total que
 *  la estrategia) y el énfasis por grupo se multiplica; el objetivo de costo vuelve el armado más sensible al precio. */
function mezclar(E: DefEstrategia, pe: PesosEncargo): DefEstrategia {
  const sumE = Object.values(E.w).reduce((a, b) => a + (b ?? 0), 0) || 1; const sumU = Object.values(pe.w).reduce((a, b) => a + (b ?? 0), 0);
  const w: Partial<Record<Dim, number>> = { ...E.w };
  if (sumU > 0) for (const [k, v] of Object.entries(pe.w) as [Dim, number][]) w[k] = (w[k] ?? 0) + 1.5 * sumE * v / sumU;
  const maxG = Math.max(0, ...Object.values(pe.g).map(v => v ?? 0));
  const grupos: GrupoEd[] = ['envolvente', 'energia', 'agua', 'techo', 'verde', 'primer_piso', 'volumen', 'materiales'];
  const base = Object.keys(E.g).length ? 0.35 : 1;
  const g: Partial<Record<GrupoEd, number>> = {};
  for (const k of grupos) g[k] = (E.g[k] ?? base) * (1 + (maxG > 0 ? 2 * (pe.g[k] ?? 0) / maxG : 0));
  return { ...E, w, g, alfa: E.alfa + pe.costo };
}
/** Orden de las estrategias A, B y C: la que más se parece a lo que pide el encargo primero; la tipología desempata. */
export function ordenEstrategias(tip: Tipologia, pe: PesosEncargo | null): IdEstrategia[] {
  const def = ESTRATEGIAS_POR_TIPO[tip];
  if (!pe) return def;
  const sumU = Object.values(pe.w).reduce((a, b) => a + (b ?? 0), 0); if (sumU <= 0) return def;
  const af = (id: IdEstrategia) => { const E = ESTRATEGIAS[id]; const sE = Object.values(E.w).reduce((a, b) => a + (b ?? 0), 0) || 1; let v = 0;
    for (const [k, u] of Object.entries(pe.w) as [Dim, number][]) v += (u / sumU) * (E.w[k] ?? 0) / sE;
    const i = def.indexOf(id); return v + (i >= 0 ? 0.06 * (3 - i) : 0); };
  return (Object.keys(ESTRATEGIAS) as IdEstrategia[]).sort((a, b) => af(b) - af(a)).slice(0, 3);
}
/** Ranura del encargo que toca cada intervención (techos, fachadas, volumen); el resto (equipos, primer piso, materiales) no se filtra. */
export function ranuraDe(it: ItemPlan): Ranura | null {
  if (it.grupo === 'volumen') return 'volumen';
  if (it.gen?.techo || it.techoFrac != null || it.grupo === 'techo' || /^(en_fv_techo|techo_|env_aislacion_techo|env_cubierta_fria|en_solar_termico|agua_cosecha_lluvia)/.test(it.id)) return it.id === 'agua_cosecha_lluvia' ? null : 'techos';
  if (it.gen?.fachada || it.grupo === 'envolvente' || it.id === 'en_bipv_fachada' || (it.grupo === 'verde' && it.cara)) return 'fachadas';
  if (it.grupo === 'verde') return 'fachadas';
  return null;
}
