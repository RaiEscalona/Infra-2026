// Estándares (SIEDU/CNDU) y tasas de generación de viajes con su referencia verificada (data/sim/barrio/refs_verificadas.json).
// Regla: sin estándar verificado no se dice "cumple/no cumple" (distancia nula = solo se informa la distancia).

export interface Std { distancia: number | null; texto: string; fuente: string }
export const ESTANDARES = {
  plaza: { distancia: 400, texto: 'plaza pública (SIEDU)', fuente: 'INE 16-10-2019; MINVU 17-10-2019' } as Std,
  parque: { distancia: 3000, texto: 'parque público (SIEDU)', fuente: 'MINVU 17-10-2019' } as Std,
  inicial: { distancia: 400, texto: 'educación inicial (SIEDU, según La Tercera 2018)', fuente: 'Moraga, La Tercera 13-04-2018' } as Std,
  basica: { distancia: 1000, texto: 'educación básica (propuesta CNDU feb-2018)', fuente: 'Infraestructura Pública 05-02-2018' } as Std,
  aps: { distancia: null, texto: 'salud primaria: estándar final no verificado', fuente: '—' } as Std,
  paradero: { distancia: null, texto: 'paradero: estándar final no verificado', fuente: '—' } as Std,
  verdeHab: { valor: 10, texto: 'áreas verdes por habitante (SIEDU)', fuente: 'INE 16-10-2019' },
  /** criterio del módulo (no SIEDU): qué área verde OSM cuenta como "parque" */
  parqueAreaMin: 20000,
  nota: 'Estándares SIEDU de plaza (400 m), parque (3 km) y 10 m²/hab verificados en notas oficiales INE/MINVU 2019; básica 1 km es la propuesta CNDU 2018. "Parque" = área verde pública ≥ 2 ha (criterio del módulo). Salud primaria y paradero: sin estándar final verificado, solo se informa la distancia.',
};

export interface Tasa { codigo: string; por: 'vivienda' | 'm2'; valor: number; m2PorVivienda?: number; fuente: string }
// ITE Trip Generation Manual, 11.ª ed. (2021), viajes VEHICULARES en hora punta AM de la calle adyacente (tasas promedio, contexto general urbano/suburbano EE.UU.).
const ITE = 'ITE Trip Generation Manual 11.ª ed. (2021), vía Palm Beach County (2022)';
export const TASAS: Record<string, Tasa | null> = {
  residencial: { codigo: 'LUC 221 Multifamily Mid-Rise', por: 'vivienda', valor: 0.37, m2PorVivienda: 70, fuente: ITE },
  oficinas: { codigo: 'LUC 710 General Office', por: 'm2', valor: 1.52 / 92.903, fuente: ITE }, // 1,52 por 1000 sf = por 92,9 m²
  mixto: null, // se arma como 50 % residencial + 50 % oficinas (supuesto explícito)
  equipamiento: null, // sin tasa verificada para equipamiento genérico
};

export const REFS: string[] = [
  'DTPM (2026). Subidas por paradero y estación, abril 2026 (Matrices de viaje). https://www.dtpm.cl/index.php/documentos/matrices-de-viaje',
  'DTPM (2026). GTFS Red Metropolitana de Movilidad, versión 14-11-2026. https://www.dtpm.cl/descargas/gtfs/GTFS_20261114_v2.zip',
  'SECTRA (2014). Encuesta Origen-Destino de Santiago 2012. https://www.sectra.gob.cl/info-territorial/region-metropolitana-de-santiago/',
  'CONASET (2026). Siniestros de tránsito georreferenciados 2020–2025 (base Carabineros). https://mapas-conaset.opendata.arcgis.com',
  'MINEDUC. Directorio oficial de establecimientos y matrícula. https://datosabiertos.mineduc.cl',
  'MINSAL-DEIS. Establecimientos de salud vigentes. https://deis.minsal.cl',
  'INE (2025). Censo de Población y Vivienda 2024, personas por manzana.',
  'OpenStreetMap contributors / Overture Maps Foundation (2026). Áreas verdes, comercio (places) y red vial (transportation). ODbL / CDLA.',
  'INE (16-10-2019). INE presenta mapas que muestran comunas con mejor y peor acceso a áreas verdes (SIEDU: plaza ≤ 400 m, 10 m²/hab). https://www.ine.gob.cl/sala-de-prensa/prensa/general/noticia/2019/10/16/ine-presenta-mapas-que-muestran-comunas-con-mejor-y-peor-acceso-a-%C3%A1reas-verdes-en-el-pa%C3%ADs',
  'MINVU (17-10-2019). Mapa de barrios con peor acceso a áreas verdes en el Gran Santiago (parque ≤ 3.000 m). https://www.minvu.gob.cl/noticia/minvu-revela-mapa-que-muestra-barrios-con-peor-acceso-a-areas-verdes-en-el-gran-santiago/',
  'Infraestructura Pública (05-02-2018). Propuesta CNDU de 50 indicadores (educación básica ≤ 1.000 m). https://www.infraestructurapublica.cl/en-un-simil-de-plan-auge-definen-50-indicadores-para-hacer-mejores-ciudades/',
  'Institute of Transportation Engineers (2021). Trip Generation Manual, 11th ed. Tasas LUC 221 (0,37 viajes veh./vivienda punta AM) y 710 (1,52/1000 sf), reproducidas en Palm Beach County Engineering (2022). https://discover.pbc.gov/engineering/traffic/PDF/Traffic%20Documents/Trip_Generation_Rates.pdf',
];

export interface Viajes { viajes: number | null; unidad: string; fuente: string; detalle: string }
export function viajesProyecto(uso: string, superficieM2: number): Viajes {
  const sup = Math.round(superficieM2).toLocaleString('es-CL');
  const R = TASAS.residencial!, O = TASAS.oficinas!;
  const res = (m2: number) => (m2 / R.m2PorVivienda!) * R.valor, ofi = (m2: number) => m2 * O.valor;
  let v: number | null = null, det = '';
  if (uso === 'residencial') { v = res(superficieM2); det = `${sup} m² ≈ ${Math.round(superficieM2 / R.m2PorVivienda!)} viviendas de ${R.m2PorVivienda} m² (supuesto) × 0,37 (${R.codigo}).`; }
  else if (uso === 'oficinas') { v = ofi(superficieM2); det = `${sup} m² × 1,52 por 1.000 pies² (${O.codigo}).`; }
  else if (uso === 'mixto') { v = res(superficieM2 / 2) + ofi(superficieM2 / 2); det = `${sup} m², supuesto 50 % vivienda (LUC 221) + 50 % oficinas (LUC 710).`; }
  if (v == null) return { viajes: null, unidad: '', fuente: 'sin tasa verificada', detalle: `Sin tasa publicada verificada para "${uso}": no se muestra cifra.` };
  return { viajes: Math.round(v), unidad: 'viajes en auto', fuente: 'ITE TGM 11.ª ed.', detalle: `${det} Tasas de EE.UU.: en Santiago, con menos auto, probablemente sobreestiman los viajes en auto; las tasas IMIV chilenas (DS 30/2017) no se pudieron verificar.` };
}
