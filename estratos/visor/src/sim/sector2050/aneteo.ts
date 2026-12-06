// El sector 2050 → neteo-escena/0.1. Convierte los objetos del CorteListo en EdificioNeteo para el motor sin cambiar su firma:
// los campos nuevos son opcionales (s2050_id, attrs, fachadas_s2050, datos_faltantes, regla_dato). Coordenadas en metros
// locales EPSG:32719 relativos al origen que pasa escena_viva.ts (como el resto de NETEO).
import type { EdificioNeteo, P } from '../neteo/motor/tipos';
import type { CorteListo, Objeto } from './tipos';
import { reglaAlturaMaxima, reglaIntervencion } from './politica';

const r2 = (v: number) => Math.round(v * 100) / 100;
const areaLoc = (r: P[]) => { let s = 0; for (let i = 0; i < r.length - 1; i++) s += r[i][0] * r[i + 1][1] - r[i + 1][0] * r[i][1]; return Math.abs(s) / 2; };
const orient = (az: number): 'N' | 'O' | 'E' | 'S' => {
  // rumbo de la arista (desde el este, antihorario) → normal exterior a la derecha (az − 90°), en rumbo geográfico
  const n = ((az - 90) % 360 + 360) % 360;   // ángulo matemático de la normal
  const geo = ((90 - n) % 360 + 360) % 360;   // rumbo desde el norte, horario
  return geo < 45 || geo >= 315 ? 'N' : geo < 135 ? 'E' : geo < 225 ? 'S' : 'O';
};

/** Edificios del corte (decidibles) y del anillo (vecinos fijos, en_parcela=false) en formato del motor. */
export function edificiosNeteo(cl: CorteListo, loc: (ll: [number, number]) => P, filtro?: (o: Objeto) => boolean): (EdificioNeteo & Record<string, unknown>)[] {
  const out: (EdificioNeteo & Record<string, unknown>)[] = [];
  const porPadre = new Map<string, Objeto[]>();
  for (const o of [...cl.objetos, ...cl.contexto]) if (o.padre && (o.tipo === 'fachada' || o.tipo === 'techo')) { if (!porPadre.has(o.padre)) porPadre.set(o.padre, []); porPadre.get(o.padre)!.push(o); }
  const meter = (o: Objeto, enParcela: boolean) => {
    if (o.tipo !== 'edificio' || (filtro && !filtro(o))) return;
    const ring = ((o.geom as any).coordinates[0] as [number, number][]).map(q => { const p = loc(q); return [r2(p[0]), r2(p[1])] as P; });
    const h = Number(o.attrs.altura.v ?? 6); const a = areaLoc(ring);
    const hijos = porPadre.get(o.id) ?? [];
    const techo = hijos.find(x => x.tipo === 'techo');
    const rAlt = reglaAlturaMaxima(o); const rTecho = techo ? reglaIntervencion(techo) : null;
    out.push({
      id: o.id, clase: (o.attrs.clase.v as string) ?? undefined, huella: [ring], area_m2: r2(a), altura_m: r2(h),
      pisos: Number(o.attrs.pisos.v ?? Math.max(1, Math.round(h / 2.6))), altura_fuente: o.attrs.altura.src, altura_estimada: o.attrs.altura.conf !== 'A' && o.attrs.altura.conf !== 'B',
      patrimonio: o.attrs.zch.v === true || o.attrs.mh.v === true, en_parcela: enParcela,
      manzent: o.attrs.manzent.v ?? undefined,
      techo: { tipo: 'plano', area_m2: r2(a), apto_pv: a >= 22, apto_techo_verde: a >= 22, kwp_max: r2(a >= 22 ? a * Number(techo?.attrs.libre_frac.v ?? 0.6) * 0.18 : 0) } as any,
      fachadas: [], intervenciones: [],
      // ---- opcionales del sector 2050 ----
      s2050_id: o.id, cut: o.cut, dominio: o.attrs.dominio.v, pob: o.attrs.pob.v, attrs: o.attrs,
      fachadas_s2050: hijos.filter(x => x.tipo === 'fachada').map(f => {
        const [p0, p1] = ((f.geom as any).coordinates as [number, number][]).map(loc);
        return { id: f.id, arista: [[r2(p0[0]), r2(p0[1])], [r2(p1[0]), r2(p1[1])]] as [P, P], orientacion: orient(Number(f.attrs.rumbo_deg.v ?? 0)), tramo: f.attrs.tramo.v, residentes: f.attrs.residentes.v, largo_m: f.attrs.largo_m.v };
      }),
      regla_dato: { altura: rAlt, techo: rTecho },
      datos_faltantes: [...new Set([...(rAlt.dato_faltante ?? []), ...(rTecho?.dato_faltante ?? [])])],
    });
  };
  for (const o of cl.objetos) meter(o, true);
  for (const o of cl.contexto) meter(o, false);
  return out;
}

/** Resumen ligero del corte para guardar dentro de la escena (escena.sector2050), sin geometrías. */
export function resumenCorte(cl: CorteListo) {
  const porTipo: Record<string, number> = {}; const gen: Record<string, number> = {};
  for (const o of cl.objetos) { porTipo[o.tipo] = (porTipo[o.tipo] ?? 0) + 1; if (o.generado) gen[o.tipo] = (gen[o.tipo] ?? 0) + 1; }
  return {
    snapshot_id: cl.snapshot_id, objetos: porTipo, generados: gen, contexto: cl.contexto.length, receptores: cl.receptores.length, compartidos: cl.compartidos,
    pedazos: cl.pedazos.map(p => ({ cut: p.cut, nombre: p.nombre, n_objetos: p.objetos_ids.length, pob: p.pob, pob_60: p.pob_60, B_ref_mclp: p.B_ref, Mant_ref_mclp: p.Mant_ref, area_m2: p.area_m2, ancla: p.ancla, calidad: p.calidad, entradas: p.entradas })),
    avisos: cl.avisos, sobre_tope: cl.sobre_tope, ms: cl.ms,
  };
}
