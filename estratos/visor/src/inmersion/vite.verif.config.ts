// Vite propio de la verificación de la inmersión (puerto 5199): mismo config del visor, sin HMR ni recargas
// (otros agentes escriben en src/ mientras se capturan imágenes). Uso, desde visor/:
//   timeout 1500 npx vite --config src/inmersion/vite.verif.config.ts --host 127.0.0.1 --port 5199 --strictPort
import { mergeConfig } from 'vite';
import base from '../../vite.config';
export default mergeConfig(base, { root: new URL('../..', import.meta.url).pathname, server: { hmr: false, watch: { ignored: ['**/*'] } } });
