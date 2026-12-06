// El sector 2050 · etapa ① (escena base con objetos e ID). Tipos del diseño de Grass
// (investigacion/equipo/13_escena_base_diseno_grass.md §3 y §8). Solo tipos y constantes: sin dependencias.
import type { Polygon, Geometry } from 'geojson';

export type Conf = 'A' | 'B' | 'C' | 'S';
export const CONFS: Conf[] = ['A', 'B', 'C', 'S'];
/** Atributo con valor, fuente (id de snapshot.json → fuentes) y confianza (A oficial probado · B oficial no probado o abierto
 *  incompleto · C inferido · S supuesto editable). */
export interface Attr<T = unknown> { v: T | null; src: string; conf: Conf }

export type TipoObjeto =
  | 'edificio' | 'techo' | 'fachada' | 'tramo' | 'vereda' | 'arbol' | 'estacionamiento' | 'manzana'
  | 'sitio' | 'luminaria' | 'cable';
export const TIPOS: TipoObjeto[] = ['edificio', 'techo', 'fachada', 'tramo', 'vereda', 'arbol', 'estacionamiento', 'manzana', 'sitio', 'luminaria', 'cable'];

export type Dominio = 'bnup' | 'fiscal_municipal' | 'fiscal_otro' | 'privado' | 'copropiedad' | 'desconocido';

export interface Objeto {
  id: string;
  tipo: TipoObjeto;
  ancla: [number, number];             // lon, lat (decide corte, comuna y celda)
  geom: Geometry;                      // huella, línea o punto (lon/lat)
  cut: string | 'compartido';
  comunas?: string[];                  // solo si cut = 'compartido'
  generado: boolean;
  gen?: { regla: string; version: string };
  padre?: string;                      // id del objeto padre (techo, fachada, vereda, sitio, luminaria gen., cable)
  attrs: Record<string, Attr>;
}

export interface Receptor {
  id: string;
  tipo: 'vereda' | 'fachada' | 'manzana' | 'cielo';
  pos?: [number, number];
  cut: string;
  peso: Attr<number>;
  ref?: string;                        // objeto asociado (vereda, fachada, manzana)
}

export interface EntradasComuna {
  cut: string; nombre: string;
  zona_luminica: Attr<string>;
  ruido_mapa_mma: Attr<boolean>;
  aporte_min_espacio_publico_pct: Attr<number>;
  pob_comuna: Attr<number>;
  inversion_anual_ref_mclp: Attr<number>;
  mantencion_anual_ref_mclp: Attr<number>;
  anios_ventana: number;
}

export type Calidad = Partial<Record<TipoObjeto, Record<Conf, number>>>;

export interface Pedazo {
  cut: string;
  nombre: string;
  objetos_ids: string[];
  pob: number; pob_60: number;
  B_ref: number; Mant_ref: number;           // millones de CLP (ventana completa / anual)
  B_ref_attr: Attr<number>; Mant_ref_attr: Attr<number>;
  entradas: EntradasComuna;
  calidad: Calidad;
  area_m2: number;                           // solo para mostrar (grilla de 10 m), no entra al optimizador
  ancla: [number, number];                   // punto para dibujar el pilar DENTRO del pedazo (§7.2)
}

export interface CorteListo {
  snapshot_id: string;
  corte: Polygon;
  objetos: Objeto[];
  contexto: Objeto[];
  receptores: Receptor[];
  pedazos: Pedazo[];
  compartidos: string[];
  avisos: string[];
  ms: number;
  tiempos: Record<string, number>;
  /** Tope de optimización (§7.1): ~2.000 candidatos o 4 km². */
  sobre_tope: boolean;
}

/** Estados de una regla (§6). Faltar un dato nunca produce 'permitida'. */
export type EstadoRegla = 'permitida' | 'condicionada' | 'excluida';
export interface ResultadoRegla { estado: EstadoRegla; llave?: string; autoridad?: string; dato_faltante?: string[]; motivo: string }
