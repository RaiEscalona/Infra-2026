// NETEO · eje "Acceso" con paquetes de ruta (M4, PLAN §4; método de AccessChile 11 dentro del motor).
// Insumos de H: data/neteo/accesibilidad/paquetes_<escena>.json (`neteo-paquetes-acceso/0.1`).
// - Bitset: un bit por obra BASE que alguna ruta necesita; un paquete (origen → CESFAM/paradero/plaza) solo suma si TODAS
//   sus obras están compradas (AND). Media ruta no conecta a nadie.
// - Demanda de un paquete = n_dificultad_mover + β · n_edad_60_mas (β = 0,5, decisión nuestra y visible), solo si la ruta queda
//   dentro del umbral (CESFAM 800 m, paradero y plaza 400 m); fuera del umbral no cuenta como acceso cercano (se dice tal cual).
// - Reparación "completar o soltar": si se compró ≥ 70 % de las obras de un paquete, se completa; las obras que no terminan
//   ningún paquete se devuelven. Nunca queda un paquete a medias.
// - Semilla greedy por paquetes (demanda / costo marginal) y descriptor "fracción del presupuesto en calle".
// - Regla simple de comparación: "lo más barato primero" (obra por obra, sin mirar rutas) con el mismo presupuesto.
// Costos en CLP de H (SERVIU Valparaíso 2025, DS 27 2026) → UF a 41.474,35.
import type { EscenaNeteo, P } from './tipos';

export const BETA_60 = 0.5;
export const UMBRAL_COMPLETAR = 0.7;
const UF_CLP = 41474.35;

export interface Paquete { id: string; origen: string; destino: string; obras: number[]; demanda: number; personas: Record<string, number>; largo: number; dentro: boolean; geometria?: [number, number][]; costoUF: number }
export interface Acceso {
  escena: string; modo_evidencia: string; nota: string;
  obras: { id: string; tipologia: string; costoUF: number; evidencia: string; lonlat: [number, number] }[];   // solo las obras base usadas por algún paquete
  paquetes: Paquete[];          // paquetes con ≥ 1 obra
  yaAccesibles: Paquete[];      // paquetes sin obras pendientes (ya tienen ruta)
  porObra: number[][];          // obra → paquetes que la usan
  permiteCruceElevado: boolean;
}

const MAPA_ESCENAS: Record<string, string> = { 'm1-cerro-navia': 'cerro-navia', 'stgo-centro': 'santiago-centro' };
export const archivoPaquetes = (escenaId: string) => (MAPA_ESCENAS[escenaId] ? `neteo/accesibilidad/paquetes_${MAPA_ESCENAS[escenaId]}.json` : null);

/** Convierte el JSON de H a la estructura del motor. */
export function indexarPaquetes(j: any, escenaId = ''): Acceso {
  const usadas = new Map<string, number>(); const obrasJ = new Map<string, any>((j.obras ?? []).map((o: any) => [o.id, o]));
  const obras: Acceso['obras'] = [];
  const idx = (id: string) => { if (!usadas.has(id)) { const o = obrasJ.get(id); usadas.set(id, obras.length); obras.push({ id, tipologia: o?.tipologia ?? '?', costoUF: (o?.costo_clp ?? 0) / UF_CLP, evidencia: o?.evidencia ?? '?', lonlat: o?.lonlat ?? [0, 0] }); } return usadas.get(id)!; };
  const todos: Paquete[] = (j.paquetes ?? []).map((k: any) => {
    const ob = (k.obras ?? []).map(idx);
    const per = k.personas ?? {};
    return { id: k.id, origen: k.origen, destino: k.destino_tipo, obras: ob, personas: per, largo: k.largo_m ?? 0, dentro: !!k.dentro_de_umbral,
      demanda: k.dentro_de_umbral ? (per.n_dificultad_mover ?? 0) + BETA_60 * (per.n_edad_60_mas ?? 0) : 0, geometria: k.geometria?.coordinates, costoUF: (k.costo_clp ?? 0) / UF_CLP };
  });
  const paquetes = todos.filter(k => k.obras.length > 0); const yaAccesibles = todos.filter(k => k.obras.length === 0);
  const porObra = obras.map(() => [] as number[]); paquetes.forEach((k, i) => k.obras.forEach(o => porObra[o].push(i)));
  return { escena: escenaId || j.escena_neteo?.id || j.escena, modo_evidencia: j.modo_evidencia ?? '', nota: j.nota_evidencia ?? '', obras, paquetes, yaAccesibles, porObra, permiteCruceElevado: true };
}

// ---------- registro (el Worker lo carga por fetch; en Node se lee del disco de forma síncrona) ----------
const registro = new Map<string, Acceso | null>();
export function registrarAcceso(escenaId: string, a: Acceso | null) { registro.set(escenaId, a); }
export async function cargarAcceso(escenaId: string, base = '/data/'): Promise<Acceso | null> {
  const f = archivoPaquetes(escenaId); if (!f) { registro.set(escenaId, null); return null; }
  const r = await fetch(base + f); if (!r.ok) { registro.set(escenaId, null); return null; }
  const a = indexarPaquetes(await r.json(), escenaId); registro.set(escenaId, a); return a;
}
/** Acceso de una escena: lo registrado, o (en Node) leído de data/ bajo el directorio actual o `NETEO_RAIZ`. */
export function accesoDe(esc: EscenaNeteo): Acceso | null {
  const id = esc.id ?? ''; if (registro.has(id)) return registro.get(id)!;
  const f = archivoPaquetes(id); let a: Acceso | null = null;
  const proc = (globalThis as any).process;
  if (f && proc?.getBuiltinModule) {
    try { const fs = proc.getBuiltinModule('fs'); const raiz = proc.env?.NETEO_RAIZ ?? proc.cwd(); a = indexarPaquetes(JSON.parse(fs.readFileSync(`${raiz}/data/${f}`, 'utf8')), id); } catch { a = null; }
  }
  registro.set(id, a); return a;
}

/** Restringe los paquetes a lo que el encargo permite: sin calles mutables no hay cruce elevado (toca la calzada), así que esas
 *  rutas no se pueden completar y salen (también de la regla simple, para comparar con las mismas obras). */
export function accesoPara(A: Acceso | null, callesMutables: boolean): Acceso | null {
  if (!A || callesMutables) return A;
  const prohib = new Set(A.obras.map((o, i) => (o.tipologia === 'calle_cruce_elevado' ? i : -1)).filter(i => i >= 0));
  if (!prohib.size) return A;
  const paquetes = A.paquetes.filter(k => !k.obras.some(o => prohib.has(o)));
  const usadas = new Set(paquetes.flatMap(k => k.obras));
  const viejoANuevo = new Map<number, number>(); const obras: Acceso['obras'] = [];
  A.obras.forEach((o, i) => { if (usadas.has(i)) { viejoANuevo.set(i, obras.length); obras.push(o); } });
  const pk = paquetes.map(k => ({ ...k, obras: k.obras.map(o => viejoANuevo.get(o)!) }));
  const porObra = obras.map(() => [] as number[]); pk.forEach((k, i) => k.obras.forEach(o => porObra[o].push(i)));
  return { ...A, obras, paquetes: pk, porObra, permiteCruceElevado: false, nota: `${A.nota} Sin tocar calles: ${A.paquetes.length - pk.length} rutas que necesitan cruce elevado quedan fuera.`.trim() };
}

// ---------- evaluación del bitset ----------
export interface EvalAcceso { costoUF: number; demanda: number; completos: number[]; aMedias: number; personasOrigen: number; largoRuta: number; cruces: { resueltos: number; total: number }; veredaMala: { antes: number; despues: number } }
export function evaluarBits(A: Acceso, bits: Uint8Array): EvalAcceso {
  let costo = 0; for (let i = 0; i < bits.length; i++) if (bits[i]) costo += A.obras[i].costoUF;
  const completos: number[] = []; let demanda = 0, aMedias = 0, largo = 0;
  const origenes = new Map<string, number>();
  A.paquetes.forEach((k, i) => {
    let n = 0; for (const o of k.obras) if (bits[o]) n++;
    if (n === k.obras.length) { completos.push(i); demanda += k.demanda; largo += k.largo; if (k.demanda > 0) origenes.set(k.origen, Math.max(origenes.get(k.origen) ?? 0, (k.personas.n_dificultad_mover ?? 0))); }
    else if (n > 0 && !k.obras.every(o => !bits[o] || A.porObra[o].some(j => j !== i && A.paquetes[j].obras.every(x => bits[x])))) aMedias++;
  });
  let crT = 0, crR = 0, vmA = 0, vmD = 0;
  A.obras.forEach((o, i) => {
    if (o.tipologia === 'calle_rebaje_accesible' || o.tipologia === 'calle_cruce_elevado') { crT++; if (bits[i]) crR++; }
    if (o.tipologia === 'calle_ensanche_vereda' && o.evidencia === 'precenso_2011') { vmA++; if (!bits[i]) vmD++; }
  });
  return { costoUF: costo, demanda, completos, aMedias, personasOrigen: [...origenes.values()].reduce((a, b) => a + b, 0), largoRuta: largo, cruces: { resueltos: crR, total: crT }, veredaMala: { antes: vmA, despues: vmD } };
}

/** Completar o soltar (PLAN §4): ≥ 70 % comprado → completa; lo que no termina ningún paquete se devuelve. Devuelve bits nuevos. */
/** Paquetes obligatorios de una regla `ruta_accesible` ({ paquetes: [ids] } o { origen: 'escena', destinos?: [...] }). */
export function paquetesObligatorios(A: Acceso, params: any): Set<number> {
  const ids = new Set<string>(params?.paquetes ?? []); const org = params?.origen; const dest = params?.destinos ? new Set<string>(params.destinos) : null;
  return new Set(A.paquetes.map((k, i) => (ids.has(k.id) || (org && k.origen === org && k.dentro && (!dest || dest.has(k.destino))) ? i : -1)).filter(i => i >= 0));
}
export function completarOSoltar(A: Acceso, bits: Uint8Array): Uint8Array {  // eslint-disable-line
  const b = bits.slice();
  A.paquetes.forEach(k => { let n = 0; for (const o of k.obras) if (b[o]) n++; if (n > 0 && n < k.obras.length && n / k.obras.length >= UMBRAL_COMPLETAR) for (const o of k.obras) b[o] = 1; });
  const sirve = new Uint8Array(b.length);
  A.paquetes.forEach(k => { if (k.demanda > 0 && k.obras.every(o => b[o])) for (const o of k.obras) sirve[o] = 1; });
  for (let i = 0; i < b.length; i++) if (b[i] && !sirve[i]) b[i] = 0;
  return b;
}

/** Suelta paquetes completos (el de menor demanda por UF primero) hasta que el costo quepa en `tope` UF. */
export function ajustarAPresupuesto(A: Acceso, bits: Uint8Array, tope: number, obligatorios: Set<number> = new Set()): Uint8Array {
  let b: Uint8Array = bits.slice(); let e = evaluarBits(A, b);
  while (e.costoUF > tope + 1e-9 && e.completos.some(i => !obligatorios.has(i))) {
    const peor = [...e.completos].filter(i => !obligatorios.has(i)).sort((x, y) => A.paquetes[x].demanda / Math.max(1e-6, A.paquetes[x].costoUF) - A.paquetes[y].demanda / Math.max(1e-6, A.paquetes[y].costoUF))[0];
    for (const o of A.paquetes[peor].obras) b[o] = 0;
    b = completarOSoltar(A, b); e = evaluarBits(A, b);
  }
  return b;
}

/** Semilla greedy por paquetes: el de mayor demanda por UF marginal (las obras compartidas ya compradas no cuestan) hasta `tope`. */
export function greedyPaquetes(A: Acceso, tope: number): Uint8Array {
  const b = new Uint8Array(A.obras.length); let gasto = 0; const hecho = new Set<number>();
  for (;;) {
    let mejor = -1, ratio = 0, costoM = 0;
    A.paquetes.forEach((k, i) => {
      if (hecho.has(i) || k.demanda <= 0) return;
      const c = k.obras.reduce((s, o) => s + (b[o] ? 0 : A.obras[o].costoUF), 0);
      if (gasto + c > tope + 1e-9) return;
      const r = k.demanda / Math.max(1e-6, c); if (r > ratio) { ratio = r; mejor = i; costoM = c; }
    });
    if (mejor < 0) break;
    for (const o of A.paquetes[mejor].obras) b[o] = 1; gasto += costoM; hecho.add(mejor);
  }
  return b;
}

/** Regla simple de comparación: compra obra por obra, la más barata primero, hasta agotar `tope` UF (sin mirar rutas). */
export function reglaSimple(A: Acceso, tope: number): EvalAcceso {
  const b = new Uint8Array(A.obras.length); let gasto = 0;
  const orden = A.obras.map((o, i) => i).sort((x, y) => A.obras[x].costoUF - A.obras[y].costoUF);
  for (const i of orden) { if (gasto + A.obras[i].costoUF > tope + 1e-9) break; b[i] = 1; gasto += A.obras[i].costoUF; }
  return evaluarBits(A, b);
}

/** "NETEO ×N frente a la regla simple" con el mismo presupuesto en calle (V6). N = null si la regla simple no conecta a nadie. */
export function comparacionReglaSimple(A: Acceso, bits: Uint8Array) {
  const e = evaluarBits(A, bits); const s = reglaSimple(A, e.costoUF);
  // curva: la ventaja depende del presupuesto (con mucha plata la regla simple alcanza); se muestra entera, no solo el mejor punto
  const curva = [0.25, 0.5, 1, 2].map(f => { const B = e.costoUF * f; const n = evaluarBits(A, greedyPaquetes(A, B)), r = reglaSimple(A, B); return { presupuesto_uf: Math.round(B), neteo: n.demanda, regla_simple: r.demanda }; });
  return { curva, presupuesto_uf: e.costoUF, demanda_neteo: e.demanda, demanda_regla_simple: s.demanda, paquetes_neteo: e.completos.length, paquetes_regla_simple: s.completos.length,
    veces: s.demanda > 0 ? e.demanda / s.demanda : null,
    texto: s.demanda > 0 ? `NETEO ×${(e.demanda / s.demanda).toFixed(1)} frente a la regla simple (lo más barato primero) con el mismo presupuesto en calle` : (e.demanda > 0 ? 'con el mismo presupuesto, la regla simple (lo más barato primero) no completa ninguna ruta; NETEO sí' : 'ninguna de las dos completa una ruta con este presupuesto') };
}

/** Puntos (metros locales) de las rutas completas, para medir su fracción a la sombra. */
export function puntosRutas(A: Acceso, completos: number[], aLocal: (lon: number, lat: number) => P, paso = 5, incluirYaAccesibles = true): P[] {
  const out: P[] = [];
  const ks = [...completos.map(i => A.paquetes[i]), ...(incluirYaAccesibles ? A.yaAccesibles : [])].filter(k => k.dentro && k.geometria);
  for (const k of ks) {
    const loc = k.geometria!.map(c => aLocal(c[0], c[1]));
    for (let i = 0; i < loc.length - 1; i++) { const a = loc[i], b = loc[i + 1]; const L = Math.hypot(b[0] - a[0], b[1] - a[1]); for (let s = 0; s < L; s += paso) out.push([a[0] + ((b[0] - a[0]) * s) / L, a[1] + ((b[1] - a[1]) * s) / L]); }
  }
  return out;
}

// ---------- paquetes estimados para escenas en vivo (escena_viva.ts): sin grafo peatonal ----------
export interface DestinoEstimado { tipo: 'cesfam' | 'paradero' | 'plaza'; lonlat: [number, number]; nombre?: string; id?: string }
const UMBRAL_M: Record<string, number> = { cesfam: 800, paradero: 400, plaza: 400 };
export const FACTOR_DESVIO = 1.3;       // largo de ruta ≈ línea recta × 1,3 (supuesto de desvío urbano; sin grafo)
export const CRUCE_CADA_M = 100;        // supuesto: un cruce (2 rebajes) cada 100 m de ruta
export const FRAC_VEREDA_A_REHACER = 0.3; // supuesto: 30 % de la ruta con vereda a rehacer (1,5 m de ancho)
const distM = (a: [number, number], b: [number, number]) => { const kx = 111320 * Math.cos((((a[1] + b[1]) / 2) * Math.PI) / 180); return Math.hypot((a[0] - b[0]) * kx, (a[1] - b[1]) * 110540); };

/**
 * Paquetes de acceso ESTIMADOS (formato neteo-paquetes-acceso/0.1 de H) para una escena sin precálculo: desde el origen `escena`
 * (sus manzanas, con el Censo agregado) hasta el destino más cercano de cada tipo, en línea recta × 1,3. Obras supuestas: un cruce
 * con rebaje en ambos extremos cada 100 m y el 30 % de la ruta con vereda a rehacer, a costos SERVIU (rebaje 9,0355 UF; acera 1,0089 UF/m²).
 * Todo rotulado `estimado` (modo_evidencia 'estimado_linea_recta'): sirve para ordenar, no para presupuestar.
 */
export function paquetesEstimados(origen: [number, number], personas: Record<string, number>, destinos: DestinoEstimado[], escenaId = 'viva'): any {
  const obras: any[] = []; const paquetes: any[] = [];
  for (const tipo of ['cesfam', 'paradero', 'plaza'] as const) {
    const ds = destinos.filter(d => d.tipo === tipo); if (!ds.length) continue;
    const d = ds.reduce((b, x) => (distM(origen, x.lonlat) < distM(origen, b.lonlat) ? x : b));
    const largo = distM(origen, d.lonlat) * FACTOR_DESVIO;
    const ids: string[] = [];
    const nCruces = Math.max(1, Math.round(largo / CRUCE_CADA_M));
    for (let k = 0; k < nCruces; k++) {
      const u = (k + 0.5) / nCruces; const ll: [number, number] = [origen[0] + (d.lonlat[0] - origen[0]) * u, origen[1] + (d.lonlat[1] - origen[1]) * u];
      const id = `e_${tipo}_x${k}`; ids.push(id);
      obras.push({ id, tipologia: 'calle_rebaje_accesible', unidad: 'dispositivo', cantidad: 2, evidencia: 'supuesto_linea_recta', lonlat: ll, escenario: 'base', costo_clp: 2 * 9.0355 * 41474.35 });
    }
    const m2 = largo * FRAC_VEREDA_A_REHACER * 1.5; const idv = `e_${tipo}_v`; ids.push(idv);
    obras.push({ id: idv, tipologia: 'calle_ensanche_vereda', unidad: 'm2', cantidad: +m2.toFixed(1), evidencia: 'supuesto_linea_recta', lonlat: [(origen[0] + d.lonlat[0]) / 2, (origen[1] + d.lonlat[1]) / 2], escenario: 'base', costo_clp: m2 * 1.0089 * 41474.35 });
    const costo = obras.filter(o => ids.includes(o.id)).reduce((s, o) => s + o.costo_clp, 0);
    paquetes.push({ id: `p_escena_${tipo}`, origen: 'escena', destino_tipo: tipo, destino: { id: d.id ?? '', nombre: d.nombre ?? tipo, lonlat: d.lonlat }, largo_m: +largo.toFixed(0), umbral_m: UMBRAL_M[tipo],
      dentro_de_umbral: largo <= UMBRAL_M[tipo], obras: ids, obras_pesimista: [], obras_opcionales: [], personas, costo_clp: costo, geometria: { type: 'LineString', coordinates: [origen, d.lonlat] } });
  }
  return { version: 'neteo-paquetes-acceso/0.1', escena: escenaId, escena_neteo: { id: escenaId }, modo_evidencia: 'estimado_linea_recta',
    nota_evidencia: `Rutas estimadas en línea recta × ${FACTOR_DESVIO} sin grafo peatonal; obras supuestas (un cruce cada ${CRUCE_CADA_M} m, ${FRAC_VEREDA_A_REHACER * 100} % de vereda a rehacer). Estimado: auditar en terreno.`, obras, paquetes };
}

/** Registra (o borra, si vienen vacíos) los paquetes de una escena en vivo. Acepta el JSON de H o la salida de paquetesEstimados. */
export function registrarPaquetesDeEscena(escenaId: string, paq: any) {
  if (!paq || !(paq.paquetes ?? []).length) { registrarAcceso(escenaId, null); return null; }
  const a = indexarPaquetes(paq, escenaId); registrarAcceso(escenaId, a); return a;
}
