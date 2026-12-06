// Vite del agente U (shell NETEO), puerto 5218: sin HMR para que las ediciones de otros agentes no recarguen la página.
// Uso, desde visor/: timeout 5400 npx vite --config src/shell/vite.u.config.ts --host 127.0.0.1 --port 5218 --strictPort
import { mergeConfig } from 'vite';
import base from '../../vite.config';
export default mergeConfig(base, { root: new URL('../..', import.meta.url).pathname, server: { hmr: false } });
