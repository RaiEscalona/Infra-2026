// Vite de verificación de materia: misma config del visor, sin HMR (otros agentes editan en paralelo y recargaban la página).
import base from '../../../visor/vite.config';
import path from 'node:path';
const cfg: any = base;
export default { ...cfg, root: path.resolve(__dirname, '../../../visor'), server: { ...cfg.server, hmr: false, watch: null } };
