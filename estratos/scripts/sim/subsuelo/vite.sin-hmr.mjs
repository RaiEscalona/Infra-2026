// Config de prueba: la del visor sin HMR ni watch (otros agentes editan el núcleo en paralelo y recargaban la página a mitad de captura).
import base from '/home/jeanfb/proyectos/infra-futuro/visor/vite.config.ts';
export default { ...base, root: '/home/jeanfb/proyectos/infra-futuro/visor', server: { ...base.server, hmr: false, watch: null } };
