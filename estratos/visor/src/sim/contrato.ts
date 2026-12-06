// Contrato común de los módulos de simulación. Lo implementa cada carpeta visor/src/sim/<id>/index.ts
// (export default un ModuloSim). El núcleo del visor los descubre con import.meta.glob('./sim/*/index.ts').
import type { Map as MLMap } from 'maplibre-gl';
import type { Feature, Polygon, MultiPolygon } from 'geojson';

/** Del subsuelo a las estrellas: cada lectura cae en un estrato y la columna visual se arma con ellos. */
export type Estrato = 'roca' | 'agua' | 'suelo' | 'ciudad' | 'aire' | 'luz' | 'cielo' | 'gente' | 'norma';
export const ESTRATOS: { id: Estrato; nombre: string; color: string; bajoTierra: boolean }[] = [
  { id: 'roca', nombre: 'Roca y sismo', color: '#c2410c', bajoTierra: true },
  { id: 'agua', nombre: 'Agua subterránea', color: '#38bdf8', bajoTierra: true },
  { id: 'suelo', nombre: 'Suelo y territorio', color: '#84cc16', bajoTierra: false },
  { id: 'ciudad', nombre: 'Ciudad construida', color: '#e5e7eb', bajoTierra: false },
  { id: 'aire', nombre: 'Aire y viento', color: '#5eead4', bajoTierra: false },
  { id: 'luz', nombre: 'Luz artificial', color: '#fbbf24', bajoTierra: false },
  { id: 'cielo', nombre: 'Cielo y espacio', color: '#a78bfa', bajoTierra: false },
  { id: 'gente', nombre: 'Personas y opinión', color: '#f472b6', bajoTierra: false },
  { id: 'norma', nombre: 'Norma y quién decide', color: '#ef4444', bajoTierra: false },
];

export interface ProyectoSel { poligono: Feature<Polygon>; altura: number; pisos: number; uso: string; variante: 'A' | 'B' }
export type ModoNeteo = 'reestructurar' | 'optimizar' | 'armar';
export interface SeleccionNeteo {
  modo: ModoNeteo;
  escenaUrl?: string;        // data('neteo/escenas/<id>/base.json')
  ifcGuid?: string[];        // elementos IFC seleccionados (modo 'optimizar')
  restricciones?: unknown;   // neteo-restricciones/0.2 (tipo en sim/neteo/motor/tipos.ts)
}

export interface Seleccion {
  tipo: 'punto' | 'zona' | 'proyecto';
  punto: [number, number];              // lon, lat (centroide si es zona)
  zona?: Feature<Polygon | MultiPolygon>;
  cut?: string;                          // comuna (CUT 5 dígitos)
  proyecto?: ProyectoSel;
  neteo?: SeleccionNeteo;
}

/** Controles globales compartidos por todos los módulos (los dibuja el núcleo). */
export interface Escenario { fecha: Date; anio: number /* 2014..2040 */; etiquetasAB?: [string, string]; variante?: 'A' | 'B' /* selector A/B global (extensión compatible del núcleo) */ }

export interface Lectura {
  estrato: Estrato;
  etiqueta: string;                      // "Factor de cielo visible"
  valor: number | string;
  unidad?: string;
  nivel: number;                         // 0..1 intensidad normalizada: alto de la sección en la columna de luz
  confianza: 'medido' | 'modelado' | 'estimado';
  fuente: string;                        // dataset o paper corto
  detalle?: string;                      // una frase legible por un vecino
}

export interface Contexto {
  map: MLMap;
  data: (ruta: string) => string;        // data('cielo/web/observatorios.geojson') -> URL servida
  escenario: () => Escenario;
  alCambiarEscenario: (cb: (e: Escenario) => void) => void;
  panel: (titulo: string) => HTMLElement;  // contenedor propio del módulo en el panel lateral
  whatIf?: unknown;                      // cliente de What If (ver src/whatif.ts)
  /** Extensión del núcleo: lecturas de los DEMÁS módulos para la misma selección (compartidas con el sondaje, sin leer dos veces). */
  lecturas?: (sel: Seleccion) => Promise<Lectura[]>;
}

export interface ModuloSim {
  id: string;
  nombre: string;
  pregunta: string;                      // la pregunta que responde, en lenguaje de vecino/planificador
  estratos: Estrato[];
  ciencia: { metodo: string; refs: string[] };   // método y citas verificadas
  init(ctx: Contexto): void | Promise<void>;     // agrega sources/capas (ocultas) al mapa
  activar(ctx: Contexto, on: boolean): void;     // muestra/oculta su visual
  leer(ctx: Contexto, sel: Seleccion): Promise<Lectura[]>; // aporta a la columna y al panel
  panel?(ctx: Contexto, sel: Seleccion, el: HTMLElement): Promise<void>; // vista detallada opcional
  orden?: number;
  /** Escala natural (zoom) del módulo. Al activarlo, si el zoom actual está fuera, el núcleo ajusta al borde más cercano sobre el ancla. */
  escala?: { zoomMin: number; zoomMax: number };
  /** Modo inmersivo opcional: "entrar" a la selección en primera persona (ver src/inmersion/). Devuelve una función para salir. */
  entrar?(ctx: Contexto, sel: Seleccion): Promise<() => void>;
}
