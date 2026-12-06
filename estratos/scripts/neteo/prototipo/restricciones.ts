// Restricciones NETEO: esquema, parser de reglas en español (sin LLM, siempre disponible) y prompt para Claude.
// El LLM solo traduce texto -> este JSON; el optimizador NUNCA confía en el LLM para cumplirlas: las duras se
// imponen por reparación del genoma y las blandas por penalización, ambas verificadas por el evaluador.

export type Elemento = 'calles' | 'techos' | 'fachadas' | 'suelo' | 'edificios_volumen';
export interface Restricciones {
  version: 'neteo-restricciones/0.1';
  duras: {
    bloquear: Elemento[];                 // elementos que no se pueden modificar
    presupuesto_uf?: number;              // tope de inversión
    agua_riego_max_m3_anio?: number;      // tope de riego (agua potable)
    carga_techo_max_kg_m2?: number;       // sin cálculo estructural: tope de sobrecarga en techos existentes
    solo_nativas: boolean;
    edificios_excluidos?: string[];       // ids protegidos (patrimonio)
  };
  blandas: { metrica: 'carbono' | 'enfriamiento' | 'agua' | 'biodiversidad' | 'costo'; peso: number }[];
  texto_original?: string;
  notas?: string[];                       // lo que el parser no entendió o supuso
}

export const RESTRICCIONES_POR_DEFECTO: Restricciones = {
  version: 'neteo-restricciones/0.1',
  duras: { bloquear: ['edificios_volumen'], solo_nativas: true, carga_techo_max_kg_m2: 150 },
  blandas: [
    { metrica: 'carbono', peso: 1 }, { metrica: 'enfriamiento', peso: 1 },
    { metrica: 'agua', peso: 1 }, { metrica: 'biodiversidad', peso: 1 },
  ],
};

const num = (s: string) => Number(s.replace(/\./g, '').replace(',', '.'));

/** Parser determinista de frases frecuentes. Respaldo del LLM y verificación cruzada de su salida. */
export function parsearRestricciones(texto: string): Restricciones {
  const t = texto.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  const r: Restricciones = structuredClone(RESTRICCIONES_POR_DEFECTO);
  r.texto_original = texto; r.notas = [];
  const bloquear = new Set<Elemento>(r.duras.bloquear);
  if (/no (cambiar|tocar|modificar) (las )?calles/.test(t)) bloquear.add('calles');
  if (/no (cambiar|tocar|modificar) (los )?techos/.test(t)) bloquear.add('techos');
  if (/no (cambiar|tocar|modificar) (el )?suelo|no tocar (los )?patios/.test(t)) bloquear.add('suelo');
  const solo = t.match(/solo (las |los )?(fachadas|techos|suelo|calles)/);
  if (solo) {
    const keep = solo[2] as Elemento;
    for (const e of ['calles', 'techos', 'fachadas', 'suelo'] as Elemento[]) if (e !== keep) bloquear.add(e);
  }
  if (/no tocar (los )?edificios/.test(t) && !solo) { bloquear.add('techos'); r.notas.push('"no tocar edificios" se interpretó como: sin techos ni volumen; fachadas permitidas solo si se dice "solo fachadas"'); bloquear.add('fachadas'); }
  r.duras.bloquear = [...bloquear];
  const p = t.match(/presupuesto[^0-9]{0,15}([\d.,]+)\s*(mil\s*)?(uf|millones|mm\$|clp)?/);
  if (p) {
    let v = num(p[1]); if (p[2]) v *= 1000;
    if (p[3] === 'millones' || p[3] === 'mm$') { v = (v * 1e6) / 41474.35; r.notas.push('presupuesto en pesos convertido a UF (41.474,35)'); }
    r.duras.presupuesto_uf = Math.round(v);
  }
  const a = t.match(/agua[^0-9<]{0,25}(<|menos de|max(imo)?|hasta)\s*([\d.,]+)\s*(m3|litros|l)?/);
  if (a) { let v = num(a[3]); if (a[4] === 'litros' || a[4] === 'l') v /= 1000; r.duras.agua_riego_max_m3_anio = v; }
  if (/sin (techos? )?(parque|intensivo)/.test(t)) r.duras.carga_techo_max_kg_m2 = 150;
  if (/refuerzo estructural|con calculo estructural/.test(t)) r.duras.carga_techo_max_kg_m2 = 600;
  if (/(exoticas permitidas|cualquier especie)/.test(t)) r.duras.solo_nativas = false;
  const prioriza = (m: Restricciones['blandas'][number]['metrica'], re: RegExp) => { if (re.test(t)) r.blandas.find(b => b.metrica === m)!.peso = 3; };
  prioriza('carbono', /prioriza(r)? (el )?(carbono|co2|emisiones)/);
  prioriza('enfriamiento', /prioriza(r)? (el )?(calor|sombra|enfriamiento|isla de calor)/);
  prioriza('agua', /prioriza(r)? (el )?agua/);
  prioriza('biodiversidad', /prioriza(r)? (la )?(biodiversidad|naturaleza|especies)/);
  return r;
}

/** Prompt de sistema para que Claude traduzca lenguaje natural -> JSON (tool use con este esquema). */
export const PROMPT_RESTRICCIONES = `Eres el traductor de restricciones de NETEO. Recibes una frase de un planificador o vecino
sobre cómo rediseñar una zona de Santiago y devuelves SOLO el JSON del esquema neteo-restricciones/0.1.
Reglas: (1) "duras" son límites que no se pueden violar (bloquear elementos, presupuesto en UF, agua de riego en m3/año,
carga de techo). (2) "blandas" son prioridades con peso 0-3. (3) Si algo es ambiguo, elige la interpretación más
conservadora (bloquear más) y explícalo en "notas". (4) No inventes cifras: si no hay presupuesto, omite el campo.
(5) Convierte pesos chilenos a UF con 1 UF = 41.474,35 CLP y litros a m3.`;
