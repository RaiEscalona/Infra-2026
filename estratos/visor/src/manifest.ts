// Lectura tolerante de data/<cat>/manifest.json (los escriben otros agentes; el esquema puede variar).
export const CATS = ['base', 'urbano', 'movilidad', 'ambiente', 'social', 'cielo', 'territorio', 'accesschile', 'neteo'] as const;
export type Cat = (typeof CATS)[number];

export const DISCIPLINAS = [
  { id: 'normativa', nombre: 'Normativa', icon: '▦' },
  { id: 'movilidad', nombre: 'Movilidad', icon: '⇢' },
  { id: 'ambiente', nombre: 'Ambiente y satélite', icon: '◐' },
  { id: 'social', nombre: 'Social y servicios', icon: '◉' },
  { id: 'riesgos', nombre: 'Riesgos', icon: '△' },
  { id: 'participacion', nombre: 'Participación', icon: '❝' },
  { id: 'cielo', nombre: 'Cielo', icon: '✦' },
  { id: 'tierra', nombre: 'Tierra', icon: '▲' },
  { id: 'base', nombre: 'Base territorial', icon: '□' },
] as const;
export type Disciplina = (typeof DISCIPLINAS)[number]['id'];

export type Geom = 'point' | 'line' | 'polygon' | 'raster' | 'unknown';
export interface LayerDef {
  key: string; // único: cat/id
  id: string;
  cat: Cat;
  nombre: string;
  url: string; // URL servible (/data/...)
  formato: 'pmtiles' | 'geojson' | 'xyz';
  geom: Geom;
  campo?: string;
  unidades?: string;
  sourceLayer?: string;
  disciplina: Disciplina;
  dominio?: [number, number];
  categorias?: Record<string, string> | string[];
  descripcion?: string;
  fuente?: string;
  agregacion?: 'suma' | 'promedio' | 'conteo';
  raw: any;
}

const pick = (o: any, ...keys: string[]) => { for (const k of keys) if (o?.[k] != null && o[k] !== '') return o[k]; return undefined; };

function resolveUrl(p: string, cat: Cat): string {
  if (/^https?:\/\//.test(p)) return p;
  p = p.replace(/^\.\//, '');
  const i = p.indexOf(`data/${cat}/`);
  if (i >= 0) return '/' + p.slice(i);
  if (p.startsWith('data/')) return '/' + p;
  if (p.startsWith('/data/')) return p;
  if (p.includes('/')) return `/data/${cat}/${p}`;
  return `/data/${cat}/web/${p}`;
}

function normGeom(g: any): Geom {
  const s = String(g ?? '').toLowerCase();
  if (/raster|imagen|png|jpg|webp|tif/.test(s)) return 'raster';
  if (/point|punto/.test(s)) return 'point';
  if (/line|l[ií]nea|via|ruta/.test(s)) return 'line';
  if (/poly|pol[ií]gono|area|área/.test(s)) return 'polygon';
  return 'unknown';
}

function guessDisciplina(cat: Cat, e: any, txt: string): Disciplina {
  const d = String(pick(e, 'disciplina', 'grupo', 'group', 'categoria_visor') ?? '').toLowerCase();
  const t = (d + ' ' + txt).toLowerCase();
  if (cat === 'cielo' || /^cielo|astron|observator|lum[ií]nic|viirs/.test(d)) return 'cielo';
  if (cat === 'territorio' || /^tierra|^territorio|suelo|geolog|miner/.test(d)) return 'tierra';
  if (/riesgo|inunda|tsunami|incendio|remoci|falla|sism|amenaza|aluvi|volc/.test(t)) return 'riesgos';
  if (/particip|opini|what ?if|consulta|encuesta|vecinal/.test(t)) return 'participacion';
  if (/normativ|prc|plan regulador|zonific|uso de suelo|altura m[aá]x|constructib/.test(d || t)) return 'normativa';
  if (d) {
    if (/movil/.test(d)) return 'movilidad';
    if (/ambient|sat[eé]l/.test(d)) return 'ambiente';
    if (/social|servic/.test(d)) return 'social';
    if (/base/.test(d)) return 'base';
  }
  return ({ base: 'base', urbano: 'normativa', movilidad: 'movilidad', ambiente: 'ambiente', social: 'social', cielo: 'cielo', territorio: 'tierra', accesschile: 'movilidad', neteo: 'ambiente' } as const)[cat];
}

export function normalizeManifest(raw: any, cat: Cat): LayerDef[] {
  const arr: any[] = Array.isArray(raw) ? raw : (pick(raw, 'capas', 'layers', 'datasets') ?? []);
  const out: LayerDef[] = [];
  for (const e of arr) {
    const file = pick(e, 'archivo_web', 'archivo', 'web', 'file', 'url', 'path', 'pmtiles', 'geojson');
    if (!file || typeof file !== 'string') continue;
    if (/(^|\/)buildings\.pmtiles$/.test(file)) continue; // lo dibuja el núcleo como edificios 3D
    // PMTiles con varias source-layers → una capa por source-layer
    const slv = pick(e, 'source_layer', 'sourceLayer', 'capa', 'layer');
    if (Array.isArray(slv) && slv.length > 1) {
      out.push(...normalizeManifest([...slv.map((sl: string) => ({ ...e, id: `${pick(e, 'id', 'slug') ?? 'capa'}_${sl}`, nombre: `${pick(e, 'nombre', 'name') ?? e.id} · ${sl}`, source_layer: sl }))], cat));
      continue;
    }
    if (Array.isArray(slv)) e.source_layer = slv[0];
    const id = String(pick(e, 'id', 'slug') ?? file.split('/').pop()!.replace(/\.\w+$/, ''));
    const nombre = String(pick(e, 'nombre', 'name', 'titulo', 'title') ?? id);
    const formato = /\{z\}/.test(file) ? 'xyz' : /\.pmtiles$/i.test(file) ? 'pmtiles' : 'geojson';
    let dominio = pick(e, 'dominio', 'rango', 'domain', 'range');
    if (!dominio && e.min != null && e.max != null) dominio = [e.min, e.max];
    const desc = pick(e, 'descripcion', 'description', 'para_que', 'uso');
    const fuente = pick(e, 'fuente', 'source', 'origen');
    out.push({
      key: `${cat}/${id}`, id, cat, nombre, url: resolveUrl(file, cat), formato,
      geom: /\{z\}/.test(file) ? 'raster' : normGeom(pick(e, 'tipo_geom', 'geom', 'geometria', 'geometry_type', 'tipo', 'type')),
      campo: pick(e, 'campo_color', 'campo', 'color_field', 'field', 'colorear', 'campo_colorear'),
      unidades: pick(e, 'unidades', 'units', 'unidad'),
      sourceLayer: pick(e, 'source_layer', 'sourceLayer', 'capa', 'layer'),
      disciplina: guessDisciplina(cat, e, `${id} ${nombre} ${desc ?? ''}`),
      dominio: Array.isArray(dominio) && dominio.length === 2 ? [Number(dominio[0]), Number(dominio[1])] : undefined,
      categorias: pick(e, 'categorias', 'categories', 'clases'),
      descripcion: desc ? String(desc) : undefined,
      fuente: typeof fuente === 'string' ? fuente : fuente ? JSON.stringify(fuente) : undefined,
      agregacion: pick(e, 'agregacion', 'aggregation'),
      raw: e,
    });
  }
  return out;
}

export async function loadAllManifests(): Promise<{ layers: LayerDef[]; status: Record<Cat, string> }> {
  const status = {} as Record<Cat, string>;
  const all: LayerDef[] = [];
  await Promise.all(CATS.map(async (cat) => {
    try {
      const r = await fetch(`/data/${cat}/manifest.json`, { cache: 'no-cache' });
      if (!r.ok) { status[cat] = 'sin manifest'; return; }
      const layers = normalizeManifest(await r.json(), cat);
      status[cat] = `${layers.length} capas`;
      all.push(...layers);
    } catch (e) { status[cat] = 'manifest inválido'; }
  }));
  return { layers: all, status };
}
