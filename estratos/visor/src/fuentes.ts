// Fuentes y supuestos en palabras: lo que se muestra en pantalla nunca lleva rutas de archivos, extensiones ni constantes
// internas del motor (V2 1c/4a). El dato técnico completo sigue en el JSON y en los title de cada fila.

/** Nombres humanos de las fuentes que se citan por archivo o capa. El primero que calce gana. */
const NOMBRES: [RegExp, string][] = [
  [/copa_ndvi|arbolado/i, 'copa de árboles por manzana (Sentinel-2)'],
  [/viirs|black ?marble|luz_nocturna/i, 'VIIRS (luz nocturna satelital)'],
  [/landsat|lst/i, 'Landsat 8/9'],
  [/sentinel|ndvi/i, 'Sentinel-2'],
  [/buildings\.pmtiles|overture.*(edif|build)/i, 'Overture Maps (edificios)'],
  [/roads\.pmtiles/i, 'Overture Maps (calles)'],
  [/zonificacion_rm|normativa_rm|prc_rm/i, 'plan regulador (MINVU)'],
  [/areas_verdes/i, 'áreas verdes de OpenStreetMap'],
  [/censo|manzanas_censo/i, 'INE Censo 2024'],
  [/ghsl/i, 'GHSL (altura satelital)'],
  [/sector2050/i, 'escena base del visor'],
  [/coeficientes/i, 'coeficientes del modelo'],
];
const pareceRuta = (s: string) => /(?:^|[\s(])(?:[a-z_][\w-]*\/)+[\w.-]+|\.(parquet|json|geojson|pmtiles|csv|tif|gpkg)\b/i.test(s);

/** "data/neteo/arbolado/copa_ndvi_por_manzana.parquet" → "copa de árboles por manzana (Sentinel-2)". Un texto sin rutas queda igual. */
export function fuenteHumana(fuente: unknown): string {
  const f = String(fuente ?? '').trim();
  if (!f) return '';
  if (!pareceRuta(f) && !/[A-Z]{3,}_[A-Z_]+/.test(f)) return f;
  for (const [re, n] of NOMBRES) if (re.test(f)) return n;
  // último recurso: el nombre del archivo, sin carpeta, extensión ni guiones bajos
  const base = f.split(/[\s,;]/).find(pareceRuta) ?? f;
  const nombre = base.split('/').pop()!.replace(/\.[a-z0-9]+$/i, '').replace(/[_-]+/g, ' ').trim();
  return nombre || 'datos del visor';
}

/** Quita jerga de un texto libre: paréntesis con rutas o constantes, rutas sueltas y nombres de teselas. */
export function sinJerga(t: string): string {
  return t
    .replace(/\s*\([^()]*(?:[\w-]+\/[\w./-]+|\.(?:parquet|json|geojson|pmtiles)|[A-Z]{3,}_[A-Z_]+|teselas? z\d+|z1\d\b)[^()]*\)/g, '')
    .replace(/\b(?:data|public)\/[\w./-]+/g, (m) => fuenteHumana(m))
    .replace(/\b[A-Z]{3,}_[A-Z_]{3,}\b/g, 'tabla del modelo')
    .replace(/\s{2,}/g, ' ').replace(/\s+([,;.])/g, '$1').trim();
}
