// El sector 2050 · instancia sintética con la forma del §8 para la medición del §15.1 (dueño: P1).
// 2 comunas; sitios (árbol, árbol porte bajo, toldo), techos (fv, techo frío, fv+techo frío), tramos (zona30, zona30+asfalto);
// grupos de cobertura de sombra y fachadas con ruido sobre la meta. Determinista (semilla).
import type { Candidato, MatrizImpacto, Pedazo, Receptor, Veredicto } from './tipos';
import type { EntradaMilp } from './milp';
import { MONEDA_PUBLICA } from './tipos';

function rng(seed: number) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
const R = (c: number, f = 0.2) => ({ lo: c * (1 - f), c, hi: c * (1 + f) });

export interface TamSintetico { sitios: number; techos: number; tramos: number; grupos: number; fachadas: number; H_ejec?: number; semilla?: number }
export const TAM_15_1: TamSintetico = { sitios: 500, techos: 100, tramos: 100, grupos: 5000, fachadas: 300 };

export function sintetico(t: TamSintetico = TAM_15_1): EntradaMilp {
  const rnd = rng(t.semilla ?? 42);
  const cuts = ['13101', '13123'];
  const cutDe = (i: number, n: number) => cuts[i < n / 2 ? 0 : 1];
  const cands: Candidato[] = [], vers: Veredicto[] = [];
  const mk = (obj: string, op: string, cut: string, capex: number, opex: number, params: Record<string, number | string> = {}) => {
    const id = `cand:${obj}:${op}`;
    cands.push({ id, objeto_id: obj, opcion_id: op, relacion: 'directo', paga: [{ cut, frac: 1 }], cantidad: 1, capex: R(capex), opex_anual: R(opex), cae: R(capex / 10), params });
    const cond = rnd() < 0.2;
    vers.push({
      candidato_id: id, estado: cond ? 'condicionada' : 'permitida', reglas: [], datos_faltantes: [], motivo: cond ? 'llave sintética' : 'permitida',
      inicio_min: cond ? Math.floor(rnd() * 8) : 0,
      llaves: cond ? [{ id: 'K_SINT', autoridad: 'sintética', mecanismo: { norma: '-', articulo: '-', url: '', version_consultada: '' }, plazo_meses: R(3), costo: R(0), prob: { v: 0.8, fuente: 'S', conf: 'S' }, municipio_puede_solo: false }] : [],
    });
    return id;
  };
  const sitioCands: string[][] = [];
  for (let i = 0; i < t.sitios; i++) {
    const c = cutDe(i, t.sitios), o = `site:${i}`;
    sitioCands.push([
      mk(o, 'arbol_vereda', c, 165000, 50564, { vida_util: 40 }),
      mk(o, 'arbol_porte_bajo', c, 150000, 45000, { vida_util: 40 }),
      mk(o, 'toldo', c, 6.7e6, 134000, { vida_util: 10 }),
    ]);
  }
  const efecto: MatrizImpacto['efecto'] = [];
  for (let i = 0; i < t.techos; i++) {
    const c = cutDe(i, t.techos), o = `roof:${i}:r1`, kwp = 5 + rnd() * 60;
    const a = mk(o, 'fv', c, 567000 * kwp, 5670 * kwp, { kWp: kwp });
    const b = mk(o, 'techo_frio', c, 8000 * kwp * 5.5, 0, { m2_frio_vulnerable: rnd() < 0.3 ? kwp * 5.5 : 0 });
    const d = mk(o, 'fv+techo_frio', c, 567000 * kwp * 0.8 + 8000 * kwp, 4500 * kwp, { kWp: kwp * 0.8 });
    efecto.push({ indicador: 'energia', receptor_id: `sky:${c}`, candidato_id: a, valor: R(1400 * kwp) });
    efecto.push({ indicador: 'energia', receptor_id: `sky:${c}`, candidato_id: d, valor: R(1400 * kwp * 0.8) });
    void b;
  }
  const tramoCands: string[][] = [];
  for (let i = 0; i < t.tramos; i++) {
    const c = cutDe(i, t.tramos), o = `seg:${i}`, ml = 80 + rnd() * 120;
    tramoCands.push([mk(o, 'zona30', c, 25000 * ml, 500 * ml), mk(o, 'zona30+asfalto_silencioso', c, 25000 * ml + 52515 * 1.3 * ml * 8, 800 * ml)]);
  }
  const receptores: Receptor[] = [];
  const cobertura: MatrizImpacto['cobertura'] = [];
  for (let g = 0; g < t.grupos; g++) {
    const s0 = Math.floor(rnd() * t.sitios), n = 1 + Math.floor(rnd() * 3), cs: string[] = [];
    for (let j = 0; j < n; j++) { const s = Math.min(t.sitios - 1, s0 + j); const op = Math.floor(rnd() * 3); cs.push(sitioCands[s][op]); if (rnd() < 0.5) cs.push(sitioCands[s][(op + 1) % 3]); }
    const id = `rec:sint:${g}`, c = cutDe(s0, t.sitios);
    receptores.push({ id, tipo: 'vereda', cut: c, peso: { v: 0.5 + rnd(), src: 'sint', conf: 'S' }, pos: [-70.65 + (s0 / t.sitios) * 0.01, -33.44 + rnd() * 0.005] });
    cobertura.push({ receptor_id: id, paso: g % 48, cands: cs, base_cubierto: false });
  }
  const base: MatrizImpacto['base'] = [];
  for (let f = 0; f < t.fachadas; f++) {
    const id = `fac:sint:${f}`, s = Math.floor(rnd() * t.tramos), c = cutDe(s, t.tramos), L = 64 + rnd() * 8;
    receptores.push({ id, tipo: 'fachada', cut: c, peso: { v: Math.round(5 + rnd() * 40), src: 'sint', conf: 'C' } });
    base.push({ indicador: 'ruido_d', receptor_id: id, valor: 10 ** (L / 10) });
    const E0 = 10 ** (L / 10), share = 0.5 + rnd() * 0.5;
    efecto.push({ indicador: 'ruido_d', receptor_id: id, candidato_id: tramoCands[s][0], valor: R(E0 * share * (1 - 10 ** (-0.2))) });
    efecto.push({ indicador: 'ruido_d', receptor_id: id, candidato_id: tramoCands[s][1], valor: R(E0 * share * (1 - 10 ** (-0.3))) });
  }
  const capexTot = cands.reduce((a, c) => a + c.capex.c, 0) / 1e6;
  const pedazos: Pedazo[] = cuts.map(cut => ({
    cut, nombre: cut === '13101' ? 'Santiago' : 'Providencia', objetos_ids: [], pob: 10000, pob_60: 2000,
    B_ref: capexTot * 0.12, Mant_ref: capexTot * 0.4,
    B_ref_attr: { v: capexTot * 0.12, src: 'sint', conf: 'S' }, Mant_ref_attr: { v: capexTot * 0.4, src: 'sint', conf: 'S' },
    entradas: { cut, nombre: cut, zona_luminica: { v: null, src: '', conf: 'S' }, ruido_mapa_mma: { v: true, src: '', conf: 'B' }, aporte_min_espacio_publico_pct: { v: 5, src: '', conf: 'B' }, pob_comuna: { v: 1e5, src: '', conf: 'A' }, inversion_anual_ref_mclp: { v: 1, src: '', conf: 'S' }, mantencion_anual_ref_mclp: { v: 1, src: '', conf: 'S' }, anios_ventana: 4 },
    calidad: {}, area_m2: 0, ancla: [-70.65, -33.44],
  }));
  return {
    actor: { tipo: 'municipio', cuts }, horizontes: { t0: 2027, H_ejec: t.H_ejec ?? 4, H_eval: 'vida_util' }, moneda: MONEDA_PUBLICA,
    candidatos: cands, veredictos: vers,
    matriz: { metodo_version: 'sintetico-1', base, cobertura, efecto, perfil_anual: {} },
    pedazos, receptores,
    params: { metas: { ruido_residentes: 400, area_verde_m2: null, luz_pct: null, cubierta_fresca_m2: 500 } },
  };
}
