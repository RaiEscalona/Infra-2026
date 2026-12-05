/**
 * Interfaz con What If Chile (~1,5M agentes sintéticos del Censo 2024 que responden propuestas).
 * El visor solo depende de `WhatIfClient`. Para conectarlo de verdad:
 *   - levanta el backend (ver data/social/WHATIF_INTEGRACION.md) y corre el visor con VITE_WHATIF=1 (proxy /api → :8787).
 *   - o reemplaza `whatIf` por otra implementación de WhatIfClient.
 * Sin configuración se usa MockWhatIfClient, que devuelve un resultado marcado como "simulado".
 */
export interface PropuestaProyecto {
  id: string;
  tipo: 'edificio';
  descripcion: string;
  centro: [number, number]; // lon, lat
  geometria: GeoJSON.Polygon;
  altura_m: number;
  pisos: number;
  uso: 'residencial' | 'oficinas' | 'mixto' | 'equipamiento';
  radio_m: number; // radio de vecinos consultados
  cut?: string; // comuna (CUT 5 dígitos)
  contexto?: Record<string, number | string>; // indicadores del barrio calculados por el visor
}

export interface SegmentoOpinion { nombre: string; n: number; apoyo: number; rechazo: number }
export interface ResultadoOpinion {
  fuente: 'what-if-chile' | 'simulado';
  n_agentes: number;
  apoyo: number; // 0..1
  rechazo: number;
  indiferente: number;
  segmentos: SegmentoOpinion[];
  argumentos: { a_favor: string[]; en_contra: string[] };
}

export interface WhatIfClient { disponible: boolean; nombre: string; simular(p: PropuestaProyecto): Promise<ResultadoOpinion> }

// Región (código CUT // 1000) → índice de región de What If (norte a sur), según data/social/WHATIF_INTEGRACION.md.
const REGION_IDX: Record<number, number> = { 15: 0, 1: 1, 2: 2, 3: 3, 4: 4, 5: 5, 13: 6, 6: 7, 7: 8, 16: 9, 8: 10, 9: 11, 14: 12, 10: 13, 11: 14, 12: 15 };
const USO_TXT: Record<string, string> = { residencial: 'de departamentos', oficinas: 'de oficinas', mixto: 'de uso mixto (vivienda con comercio en primer piso)', equipamiento: 'de equipamiento (salud, educación o servicios)' };

/** Cliente de la API real de What If Chile (/api/muestra → /api/corridas → SSE). Ver data/social/WHATIF_INTEGRACION.md. */
class WhatIfChileApiClient implements WhatIfClient {
  disponible = true; nombre = 'What If Chile · agentes del Censo 2024';
  constructor(private base: string, private maxAgentes = 300) {}
  async simular(p: PropuestaProyecto): Promise<ResultadoOpinion> {
    if (!p.cut) throw new Error('No se pudo determinar la comuna del proyecto');
    const reg = REGION_IDX[Math.floor(Number(p.cut) / 1000)];
    const m = await (await fetch(`${this.base}/muestra`, { method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ filtros: { region: [reg], edadMin: 18, edadMax: 85, reduccion: 10 }, tamano: 10000 }) })).json();
    let ag: any[] = m.agentes.filter((a: any) => a.cod_comuna === Number(p.cut));
    if (ag.length > this.maxAgentes) { const step = ag.length / this.maxAgentes; ag = Array.from({ length: this.maxAgentes }, (_, k) => ag[Math.floor(k * step)]); }
    if (!ag.length) throw new Error('Sin agentes para la comuna');
    const texto = `Proyecto inmobiliario en la comuna ${ag[0].comuna}: un edificio ${USO_TXT[p.uso] ?? ''} de ${p.pisos} pisos (${Math.round(p.altura_m)} m de altura), `
      + `a menos de ${p.radio_m} m de su casa. ${p.contexto?.vecinos_sombreados ? `Según el estudio de sombras, deja sin sol al menos 1 hora al día a ${p.contexto.vecinos_sombreados} edificios vecinos (máximo ${p.contexto.max_horas_sombra} h). ` : ''}`
      + `${p.contexto?.altura_media_500m ? `La altura media del barrio es ${p.contexto.altura_media_500m} m. ` : ''}${p.descripcion}`;
    const c = await (await fetch(`${this.base}/corridas`, { method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ casos: [{ id: p.id, texto }], muestra: m.id, agentes: ag.map((a) => a.i), iteraciones: 0 }) })).json();
    const resp = new Map<number, number>(); const voces: [number, string][] = [];
    await new Promise<void>((res, rej) => {
      const es = new EventSource(`${this.base}/corridas/${c.id}/eventos`);
      const t = setTimeout(() => { es.close(); res(); }, 180_000);
      es.addEventListener('respuestas', (e: any) => { for (const r of JSON.parse(e.data).r) resp.set(r[0], r[3]?.[0] ?? r[1]); });
      es.addEventListener('voces', (e: any) => { for (const r of JSON.parse(e.data).r) voces.push([r[0], r[1]]); });
      es.addEventListener('fin', () => { clearTimeout(t); es.close(); res(); });
      es.addEventListener('falla', (e: any) => { clearTimeout(t); es.close(); rej(new Error(JSON.parse(e.data).mensaje)); });
    });
    const byI = new Map(ag.map((a) => [a.i, a]));
    const tally = (filter: (a: any) => boolean) => {
      let n = 0, f = 0, x = 0;
      resp.forEach((p1, i) => { const a = byI.get(i); if (!a || !filter(a)) return; n++; if (p1 >= 5) f++; else if (p1 <= 3) x++; });
      return { n, apoyo: n ? f / n : 0, rechazo: n ? x / n : 0 };
    };
    const tot = tally(() => true);
    const seg = (nombre: string, fn: (a: any) => boolean): SegmentoOpinion => ({ nombre, ...tally(fn) });
    return {
      fuente: 'what-if-chile', n_agentes: tot.n, apoyo: tot.apoyo, rechazo: tot.rechazo, indiferente: Math.max(0, 1 - tot.apoyo - tot.rechazo),
      segmentos: [seg('18–29 años', (a) => a.edad < 30), seg('30–49 años', (a) => a.edad >= 30 && a.edad < 50), seg('50–64 años', (a) => a.edad >= 50 && a.edad < 65),
        seg('65+ años', (a) => a.edad >= 65), seg('Quintiles 1–2', (a) => a.quintil <= 1), seg('Quintiles 4–5', (a) => a.quintil >= 3),
        seg('Propietarios', (a) => /Propia/i.test(a.atributos?.['Tenencia de la vivienda'] ?? '')), seg('Arrendatarios', (a) => /Arrend/i.test(a.atributos?.['Tenencia de la vivienda'] ?? ''))].filter((s) => s.n > 0),
      argumentos: { a_favor: voces.filter(([i]) => (resp.get(i) ?? 4) >= 5).slice(0, 3).map((v) => v[1]), en_contra: voces.filter(([i]) => (resp.get(i) ?? 4) <= 3).slice(0, 3).map((v) => v[1]) },
    };
  }
}

/** Placeholder determinista: NO es una predicción; solo sirve para maquetar el panel. */
class MockWhatIfClient implements WhatIfClient {
  disponible = false; nombre = 'Simulación de ejemplo (sin What If conectado)';
  async simular(p: PropuestaProyecto): Promise<ResultadoOpinion> {
    await new Promise((r) => setTimeout(r, 400));
    const presion = Math.min(1, p.altura_m / 90);
    const apoyo = Math.max(0.12, 0.62 - presion * 0.4), rechazo = Math.min(0.8, 0.2 + presion * 0.45);
    const seg = (nombre: string, n: number, d: number): SegmentoOpinion => ({ nombre, n, apoyo: Math.max(0.05, Math.min(0.95, apoyo + d)), rechazo: Math.max(0.05, Math.min(0.95, rechazo - d)) });
    return {
      fuente: 'simulado', n_agentes: Math.round(800 + p.radio_m * 3.1),
      apoyo, rechazo, indiferente: Math.max(0, 1 - apoyo - rechazo),
      segmentos: [seg('18–29 años', 210, 0.12), seg('30–49 años', 380, 0.02), seg('50–64 años', 260, -0.08), seg('65+ años', 190, -0.15), seg('Propietarios', 520, -0.1), seg('Arrendatarios', 330, 0.14)],
      argumentos: {
        a_favor: ['Más vivienda cerca del transporte', 'Comercio en primer piso activa la calle'],
        en_contra: [`Sombra sobre vecinos (${p.altura_m.toFixed(0)} m)`, 'Más autos y congestión', 'Presión sobre servicios del barrio'],
      },
    };
  }
}

// VITE_WHATIF=1 → usa la API real vía el proxy de Vite (/api → WHATIF_BACKEND, por defecto http://127.0.0.1:8787).
// VITE_WHATIF_URL permite otra base (debe aceptar CORS). Sin nada: placeholder marcado como «simulado».
const env = import.meta.env as any;
export const whatIf: WhatIfClient = env.VITE_WHATIF_URL ? new WhatIfChileApiClient(env.VITE_WHATIF_URL)
  : env.VITE_WHATIF === '1' ? new WhatIfChileApiClient('/api') : new MockWhatIfClient();
