// Módulo «zeb» (Zero Extra Budget): un edificio en BIM 3D antes y después, con sustituciones que bajan el carbono incorporado sin subir
// el costo de las partidas. Datos en data/zeb/ (scripts/zeb/catalogo.py y procesar.py). Reutiliza la malla IFC de NETEO sin editarla.
import type { Contexto, Lectura, ModuloSim, Seleccion } from '../contrato';
import { abrirArchivo, abrirEdificio, edificios, montarSelector } from './flujo';

const mod: ModuloSim = {
  id: 'zeb',
  nombre: 'Zero Extra Budget (BIM)',
  pregunta: '¿Cómo bajo la huella de carbono de este edificio con el mismo presupuesto?',
  estratos: ['ciudad', 'norma'],
  ciencia: {
    metodo: 'Cubicación por elemento desde el IFC (IfcElementQuantity, Pset de Revit o geometría), partidas con factor A1-A3 y precio chileno, y elección exacta por enumeración de una opción por partida que minimiza kgCO2e con costo ≤ costo base, por nivel de viabilidad (especificación, validación profesional, modificación de proyecto).',
    refs: ['EPD AZA S-P-06700 y CAP S-P-02002 (EPD International)', 'DAP Polpaico HormiEco (EN 15804+A2, 2026)', 'EPD Volcán S-P-05623 y S-P-05626',
      'MINVU, tabla de precios referenciales DS 27 (2026)', 'zero-extra-budget/reportes Z01, Z03, Z10, Z13, Z14 y Z15'],
  },
  orden: 60,
  async init(ctx: Contexto) {
    (window as any).__zeb = {
      edificios: () => edificios(ctx.data),
      abrir: async (id: string) => { const e = (await edificios(ctx.data)).find((x) => x.id === id); if (!e) throw new Error(`no existe el edificio ${id}`); return abrirEdificio(ctx.data, e); },
      abrirArchivo: (f: File) => abrirArchivo(ctx.data, f),
    };
  },
  activar(ctx: Contexto, on: boolean) {
    if (on) montarSelector(ctx.panel('Zero Extra Budget · edificio en BIM'), ctx.data).catch((e) => console.error('[zeb]', e));
  },
  async leer(_ctx: Contexto, _sel: Seleccion): Promise<Lectura[]> { return []; },
};
export default mod;
