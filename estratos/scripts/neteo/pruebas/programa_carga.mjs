// Carga tipo MAP-Elites sobre disponerPrograma (lo que hace el motor en reparar()): 20.000 llamadas donde cada hijo muta un gen del
// programa con probabilidad p (el resto de las mutaciones tocan techos, fachadas o suelo). Uso: node scripts/neteo/pruebas/programa_carga.mjs
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { disponerPrograma, disponer, sitioDesdeEscena, genomaAleatorio } from '../../../visor/src/sim/neteo/motor/programa.ts';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '../../..');
const escena = JSON.parse(readFileSync(join(RAIZ, 'data/neteo/escenas/m3-eriazo/base.json'), 'utf8'));
const R = JSON.parse(readFileSync(join(RAIZ, 'data/neteo/escenas/m3-eriazo/restricciones.json'), 'utf8'));
const sitio = sitioDesdeEscena(escena);
let s = 12345; const r = () => ((s = (s * 1103515245 + 12345) % 2147483648) / 2147483648);
const campos = ['disposicion', 'orientacion', 'tipologia', 'reparto'];
let fallas = 0;
for (const p of [1.0, 0.3, 0.1]) {
  const pool = Array.from({ length: 64 }, () => genomaAleatorio(r));
  const t0 = performance.now(); let ok = 0;
  for (let i = 0; i < 20000; i++) {
    const padre = pool[Math.floor(r() * pool.length)];
    const g = { ...padre, genes: padre.genes.slice() };
    if (r() < p) { const k = Math.floor(r() * 6); if (k < 4) g[campos[k]] = Math.min(0.999, Math.max(0, g[campos[k]] + (r() - 0.5) * 0.1)); else g.genes[Math.floor(r() * g.genes.length)] = r(); }
    const x = disponerPrograma(sitio, R.programa, g);
    if (x.ok) { ok++; if (r() < 0.2) pool[Math.floor(r() * pool.length)] = g; }
  }
  const ms = performance.now() - t0;
  console.log(`p(mutar programa) = ${p}: 20.000 llamadas en ${ms.toFixed(0)} ms (${(ms / 20000 * 1000).toFixed(1)} µs c/u), ${ok} válidas`);
  if (p <= 0.3 && ms > 4000) fallas++;
}
// sin caché, genomas siempre nuevos (peor caso)
const t1 = performance.now();
for (let i = 0; i < 2000; i++) disponer(sitio, R.programa, genomaAleatorio(r));
console.log(`peor caso sin caché: ${((performance.now() - t1) / 2000).toFixed(3)} ms por disposición`);
process.exit(fallas ? 1 : 0);
