// Datos sin LLM del módulo asamblea: perfil de agentes por comuna, puntos de hogares (RM) y selección → comunas.
import * as turf from '../../geo';
import type { Seleccion } from '../contrato';

export interface Perfil {
  comuna: string; region: string; n_agentes: number; personas_14mas: number; edad_media: number; pct_mujeres: number;
  pct_extranjeros: number; pct_educ_superior: number; nse_quintil_medio: number; pct_quintil_1: number; pct_quintil_5: number;
  pct_pobreza_ingresos: number; pct_vivienda_propia: number; pct_hogar_con_vehiculo: number; pct_izquierda: number; pct_centro: number;
  pct_derecha: number; pct_no_se_ubica: number; pct_aprueba_gobierno: number; pct_confia_municipalidad: number; pct_confia_gobierno: number;
  pct_participa_organizacion: number; traslado_trabajo_min_medio: number;
  kast_real?: number; jara_real?: number; // % sobre válidos, 2ª vuelta presidencial 2025 (SERVEL)
}

let perfiles: Record<string, Perfil> | null = null;
let hogares: Record<string, number[]> | null = null;
let comunasFc: GeoJSON.FeatureCollection | null = null;

export async function cargarBase(url: (r: string) => string) {
  if (!perfiles) perfiles = await (await fetch(url('sim/asamblea/web/perfil_comunas.json'))).json();
  if (!hogares) hogares = await (await fetch(url('sim/asamblea/web/hogares_rm.json'))).json();
}
export const perfil = (cut: string) => perfiles?.[cut];
export const nombreComuna = (cut: string) => perfiles?.[cut]?.comuna ?? cut;

async function comunas(url: (r: string) => string) {
  if (!comunasFc) comunasFc = await (await fetch(url('social/web/comunas.geojson'))).json();
  return comunasFc!;
}

/** ¿La zona es más grande que el círculo de vecinos? Solo entonces se usa su polígono como área (F9). */
export function usaPoligono(sel: Seleccion, radioKm: number): boolean {
  return sel.tipo === 'zona' && !!sel.zona && turf.area(sel.zona) > Math.PI * (radioKm * 1000) ** 2;
}

/** Área consultada: círculo de `radioKm` alrededor de la selección (punto, proyecto o centro de la zona), como con un punto.
 *  F9: una zona chica (0,4 km² en Providencia) dejaba a los 200 vecinos apilados dentro de ella; ahora solo una zona más
 *  grande que el círculo se usa tal cual. */
export function areaDe(sel: Seleccion, radioKm: number): any {
  if (usaPoligono(sel, radioKm)) return sel.zona;
  if (sel.tipo === 'zona' && sel.zona) return turf.circle(turf.centroid(sel.zona).geometry.coordinates as [number, number], radioKm, { steps: 72 });
  const c = sel.proyecto ? (turf.centroid(sel.proyecto.poligono).geometry.coordinates as [number, number]) : sel.punto;
  return turf.circle(c, radioKm, { steps: 72 });
}

/** Desplazamiento determinista dentro de la manzana (±`m` metros), para que dos vecinos de la misma manzana no se apilen. */
export function jitter(p: [number, number], semilla: number, m = 28): [number, number] {
  let s = (Math.abs(Math.floor(semilla)) * 2654435761) % 2147483647 || 1;
  const r = () => { s = (s * 16807) % 2147483647; return s / 2147483647 - 0.5; };
  const kx = 1 / (111320 * Math.cos((p[1] * Math.PI) / 180)), ky = 1 / 110540;
  return [p[0] + r() * 2 * m * kx, p[1] + r() * 2 * m * ky];
}

export interface Comunas { pesos: Map<string, number>; puntos: Map<string, [number, number][]>; fuente: string }

/**
 * Selección → comunas con su peso (personas de 14+ que viven dentro del área).
 * RM: fracción de los puntos de hogares (sorteados por población de manzana, Censo 2024) que caen dentro del área × personas 14+.
 * Fuera de la RM: comunas cuyo polígono toca el área, ponderadas por su población 14+ (no hay manzanas cargadas).
 */
export async function comunasDe(sel: Seleccion, area: any, url: (r: string) => string): Promise<Comunas> {
  const pesos = new Map<string, number>(); const puntos = new Map<string, [number, number][]>();
  const bb = turf.bbox(area);
  for (const [cut, arr] of Object.entries(hogares ?? {})) {
    const dentro: [number, number][] = [];
    for (let k = 0; k < arr.length; k += 2) {
      const x = arr[k], y = arr[k + 1];
      if (x < bb[0] || x > bb[2] || y < bb[1] || y > bb[3]) continue;
      if (turf.booleanPointInPolygon([x, y], area)) dentro.push([x, y]);
    }
    if (dentro.length) {
      const p = perfiles?.[cut];
      pesos.set(cut, (dentro.length / (arr.length / 2)) * (p?.personas_14mas ?? 0));
      puntos.set(cut, dentro);
    }
  }
  if (pesos.size) return { pesos, puntos, fuente: 'manzanas del Censo 2024 dentro del área' };
  const fc = await comunas(url);
  for (const f of fc.features) {
    const cut = String((f.properties as any).cut);
    const fb = turf.bbox(f); if (fb[2] < bb[0] || fb[0] > bb[2] || fb[3] < bb[1] || fb[1] > bb[3]) continue;
    if (turf.booleanIntersects(f, area)) pesos.set(cut, perfiles?.[cut]?.personas_14mas ?? 1);
  }
  if (!pesos.size && sel.cut) pesos.set(sel.cut, perfiles?.[sel.cut]?.personas_14mas ?? 1);
  // sin manzanas: puntos al azar (deterministas) dentro del área ∩ comuna
  for (const cut of pesos.keys()) {
    const f = fc.features.find((x) => String((x.properties as any).cut) === cut);
    const out: [number, number][] = []; let s = 1;
    const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
    for (let k = 0; k < 4000 && out.length < 300; k++) {
      const p: [number, number] = [bb[0] + rnd() * (bb[2] - bb[0]), bb[1] + rnd() * (bb[3] - bb[1])];
      if (turf.booleanPointInPolygon(p, area) && (!f || turf.booleanPointInPolygon(p, f))) out.push(p);
    }
    puntos.set(cut, out.length ? out : [sel.punto]);
  }
  return { pesos, puntos, fuente: 'comunas que tocan el área (sin manzanas fuera de la RM)' };
}

/** Perfil combinado de las comunas, ponderado por su peso en el área. */
export function perfilPonderado(pesos: Map<string, number>) {
  const tot = [...pesos.values()].reduce((a, b) => a + b, 0) || 1;
  const keys: (keyof Perfil)[] = ['edad_media', 'pct_mujeres', 'pct_extranjeros', 'pct_educ_superior', 'nse_quintil_medio', 'pct_quintil_1', 'pct_quintil_5',
    'pct_pobreza_ingresos', 'pct_vivienda_propia', 'pct_hogar_con_vehiculo', 'pct_izquierda', 'pct_centro', 'pct_derecha', 'pct_no_se_ubica',
    'pct_aprueba_gobierno', 'pct_confia_municipalidad', 'pct_participa_organizacion'];
  const out: Record<string, number> = {};
  for (const k of keys) {
    let s = 0, w = 0;
    pesos.forEach((p, cut) => { const v = perfiles?.[cut]?.[k]; if (typeof v === 'number') { s += v * p; w += p; } });
    out[k] = w ? s / w : NaN;
  }
  return { personas: tot, ...out } as { personas: number } & Record<string, number>;
}
