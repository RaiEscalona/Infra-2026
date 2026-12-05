// Vite del visor sin HMR ni watcher: otros agentes editan archivos todo el rato y cada recarga cortaba la prueba/corrida.
import base from '../../../visor/vite.config.ts';
import path from 'node:path';
const visor = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../../../visor');
export default { ...base, root: visor, server: { ...base.server, hmr: false, watch: null } };
