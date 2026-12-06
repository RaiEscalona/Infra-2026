// Textos de las propuestas NETEO para la asamblea (W1), armados SOLO con métricas de un resultado del motor (finalista recomendada).
// Los usan grabar_w1_vivible.mjs, grabar_w1_v2.mjs y grabar_w1_final.mjs.
const nf = (v, d = 0) => v.toLocaleString('es-CL', { maximumFractionDigits: d, minimumFractionDigits: 0 });
const red = (v, paso) => Math.round(v / paso) * paso;

/** Calle vivible (mismo presupuesto que repavimentar). */
export function textoCalleVivible(res) {
  const fin = res.finalistas.find((f) => f.nombre === 'recomendada') ?? res.finalistas[0];
  const M = fin.metricas.metricas, X = res.referencias.X, esc = fin.escena;
  const P = (id) => M[id].propuesta.central, B = (id) => M[id].base.central;
  const obras = esc.obras_acceso.reduce((o, x) => ((o[x.tipologia] = (o[x.tipologia] ?? 0) + 1), o), {});
  const enOreja = esc.vegetacion.filter((v) => v.tipo === 'arbol_calle' && v.ubicacion === 'oreja').length;
  const arboles = esc.metricas.n_arboles;
  const ufAcceso = esc.metricas.acceso_uf;

  const textoC = `La municipalidad propone, con el mismo presupuesto que repavimentar igual las veredas de 6 manzanas de Cerro Navia ` +
    `(a menos de 1,5 km de tu casa), hacer una "calle vivible" sin tocar los edificios. Primero, unas ${nf(red(ufAcceso, 100))} UF van a completar ` +
    `las rutas accesibles desde estas manzanas al CESFAM Dr. Adalberto Steeger, al paradero y a la plaza: ${obras.calle_rebaje_accesible ?? 0} rebajes de solera, ` +
    `${obras.calle_cruce_elevado ?? 0} cruces elevados y ${obras.calle_ensanche_vereda ?? 0} tramos de vereda ensanchados y reparados. ` +
    `Según el modelo, la ruta accesible continua pasa de ${nf(B('acceso.ruta_continua_m'))} m a unos ${nf(red(P('acceso.ruta_continua_m'), 100))} m y unas ` +
    `${nf(P('acceso.personas'))} personas con dificultad para caminar ganan una ruta completa; de los ${nf(B('acceso.vereda_mal_estado_2011'))} tramos de estas rutas que ` +
    `estaban en mal estado en 2011 (último dato), se arreglan ${nf(B('acceso.vereda_mal_estado_2011') - P('acceso.vereda_mal_estado_2011'))}, y quedan resueltos ` +
    `${nf(P('acceso.cruces_accesibles_frac') * 100)} % de los cruces. El resto va a sombra: ${nf(arboles)} árboles nativos en la calle ` +
    `(${nf(enOreja)} en orejas de la calzada, porque las veredas son angostas y deben quedar 1,20 m libres), y techo frío, techo verde${P('energia.pv_kwh_anio') > 0 ? ', paneles solares' : ''} ` +
    `y jardineras en techos y fachadas, con ${nf(esc.metricas.n_especies)} especies nativas. La vereda en sombra a las 15:00 de un día de enero pasa de ` +
    `${nf(B('calor.sombra_vereda_frac') * 100, 1)} % a ${nf(P('calor.sombra_vereda_frac') * 100)} %, y la sensación térmica media en la vereda baja ` +
    `${nf(-P('calor.utci_vereda_c'), 2)} °C (bajo los árboles, varios grados). En 30 años se retiran unas ${nf(-P('carbono.neto_30a_t'))} toneladas netas de CO₂ ` +
    `y hay que regar unos ${nf(red(P('agua.riego_verano_m3'), 10))} m³ en verano. La inversión es de unas ${nf(red(P('costo.capex_uf'), 10))} UF, ` +
    `el mismo presupuesto que repavimentar (${nf(red(X['costo.capex_uf'], 10))} UF); las veredas fuera de esas rutas no se repavimentan.`;
  return { texto: textoC, finalista: fin.nombre, generado: res.generado };
}

/** Calle vivible v2 (cuesta más; el costo frente a repavimentar va explícito). */
export function textoCalleVivibleV2(res) {
  const fin = res.finalistas.find((f) => f.nombre === 'recomendada') ?? res.finalistas[0];
  const M = fin.metricas.metricas, X = res.referencias.X, esc = fin.escena;
  const P = (id) => M[id].propuesta.central, B = (id) => M[id].base.central;
  const obras = esc.obras_acceso.reduce((o, x) => ((o[x.tipologia] = (o[x.tipologia] ?? 0) + 1), o), {});
  const nuevos = esc.vegetacion.filter((v) => v.tipo === 'arbol_calle');
  const enOreja = nuevos.filter((v) => v.ubicacion === 'oreja').length;
  const capex = esc.metricas.costo_uf, ref = X['costo.capex_uf'], veces = capex / ref;

  const textoV2 = `La municipalidad propone, en vez de repavimentar igual las veredas de 6 manzanas de Cerro Navia (a menos de 1,5 km de tu casa), ` +
    `una "calle vivible" que cuesta más: unas ${nf(red(capex, 100))} UF, ${nf(veces, 1)} veces lo que cuesta repavimentar igual (${nf(red(ref, 10))} UF), ` +
    `es decir, unas ${nf(red(capex - ref, 100))} UF más de plata pública. Con eso arregla los ${nf(B('acceso.vereda_mal_estado_2011'))} tramos de vereda de estas manzanas ` +
    `que estaban en mal estado en 2011 (último dato): ${obras.calle_ensanche_vereda ?? 0} tramos de vereda ensanchados y reparados, ` +
    `${obras.calle_rebaje_accesible ?? 0} rebajes de solera y ${obras.calle_cruce_elevado ?? 0} cruces elevados, y completa las rutas accesibles al ` +
    `CESFAM Dr. Adalberto Steeger, al paradero y a la plaza. Según el modelo, la ruta accesible continua pasa de ${nf(B('acceso.ruta_continua_m'))} m a unos ` +
    `${nf(red(P('acceso.ruta_continua_m'), 100))} m, unas ${nf(P('acceso.personas'))} personas con dificultad para caminar ganan una ruta completa y quedan resueltos ` +
    `${nf(P('acceso.cruces_accesibles_frac') * 100)} % de los cruces. Además da sombra y verde: ${nf(nuevos.length)} árboles nativos nuevos en la calle ` +
    `(${enOreja === nuevos.length ? 'todos' : nf(enOreja)} en orejas de la calzada, para dejar 1,20 m libres en la vereda), con ${nf(esc.metricas.n_especies)} especies nativas. ` +
    `La vereda en sombra a las 15:00 de un día de enero pasa de ${nf(B('calor.sombra_vereda_frac') * 100, 1)} % a ${nf(P('calor.sombra_vereda_frac') * 100)} %, ` +
    `y la sensación térmica media en la vereda baja ${nf(-P('calor.utci_vereda_c'), 2)} °C (bajo los árboles, varios grados). ` +
    `En 30 años se retiran unas ${nf(-P('carbono.neto_30a_t'))} toneladas netas de CO₂ y hay que regar unos ${nf(red(P('agua.riego_verano_m3'), 10))} m³ en verano.`;
  return { texto: textoV2, finalista: fin.nombre, generado: res.generado };
}
