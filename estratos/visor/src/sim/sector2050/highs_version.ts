// Versión fija de highs-js. Módulo SIN efectos: lo importan el Worker (milp.worker.ts) y el hilo principal (index.ts).
// No importar milp.worker.ts desde la página: su código registraría self.onmessage en window (issue #1).
export const HIGHS_VERSION = '1.15.4';
