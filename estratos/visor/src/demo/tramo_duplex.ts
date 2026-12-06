// Tramo «dúplex» de la demo: el flujo de Rai (src/sim/zeb/) hecho con la misma interfaz que se usa a mano.
// Terreno de prueba que Rai documentó (data/zeb/terrenos_prueba.md, commit 2f09c75): calle Ossa junto a Av. Echeñique, La Reina,
// límite con Ñuñoa (−33,44495, −70,57160), Dúplex de buildingSMART girado 80° desde el norte.
// Pasos: volar al terreno → clic derecho «Ubicar proyecto nuevo aquí» → Dúplex → girar a 80° → «Ver en 3D con su entorno» →
// en el visor: cubierta Nada / Paneles y paneles al 100 % → se muestra «Descargar proyecto» (sin descargar) → cerrar y volver al mapa.

export interface HelpersDuplex {
  titulo: (k: string, h: string, p?: string) => void;
  esperar: (ms: number) => Promise<void>;
  animar: (ms: number, f: (u: number) => void) => Promise<void>;
  hasta: (cond: () => boolean, tope: number) => Promise<void>;
  map: () => any;
  limpiezas: (() => void)[];
  /** true oculta los extruidos grises (con la malla fotorrealista); false los devuelve. */
  ocultarExtruidos: (on: boolean) => void;
  suave: (u: number) => number;
}

export const TERRENO_DUPLEX: [number, number] = [-70.5716, -33.44495];
/** Giro con que Rai probó el Dúplex en este terreno (terrenos_prueba.md): la cumbrera queda de modo que las aguas miran al norte. */
export const GIRO_DUPLEX = 80;

const q = <T extends HTMLElement>(s: string) => document.querySelector<T>(s);
const visorListo = () => q('#zeb-visor')?.dataset.listo === '1';

/** Anillo que marca dónde «hace clic» la demo. */
function marcaClic(x: number, y: number, cont: HTMLElement) {
  const r = cont.getBoundingClientRect(), d = document.createElement('div');
  d.style.cssText = `position:fixed;left:${r.left + x - 18}px;top:${r.top + y - 18}px;width:36px;height:36px;border-radius:50%;border:3px solid #fff;box-shadow:0 0 0 3px #1f6feb,0 0 18px #1f6febaa;z-index:1950;pointer-events:none;transition:transform .5s,opacity .5s;transform:scale(.4);opacity:0`;
  document.body.appendChild(d);
  requestAnimationFrame(() => { d.style.transform = 'scale(1)'; d.style.opacity = '1'; });
  return () => d.remove();
}
/** Realce del botón «Descargar proyecto» (solo se muestra; no se descarga). */
function realzar(el: HTMLElement) {
  const prev = el.style.cssText;
  el.style.outline = '3px solid #f0b429'; el.style.outlineOffset = '3px'; el.style.boxShadow = '0 0 22px #f0b42999';
  return () => { el.style.cssText = prev; };
}

export function tramoDuplex(h: HelpersDuplex) {
  const cerrarTodo = () => {
    try { q<HTMLButtonElement>('#zeb-cerrar')?.click(); } catch { /* nada */ }
    try { q<HTMLButtonElement>('#ub-x')?.click(); } catch { /* nada */ }
    try { q('[role=menu]')?.remove(); } catch { /* nada */ }
  };
  return {
    id: 'duplex',
    dur: 28000,
    run: async () => {
      const m = h.map(), p = TERRENO_DUPLEX;
      // los extruidos del mapa vuelven: el panel de Rai lee los edificios vecinos de esa capa (sombras en el visor)
      h.ocultarExtruidos(false);
      h.titulo('Proyecto nuevo', 'Un terreno libre en La Reina', 'Calle Ossa con Echeñique, en el límite con Ñuñoa.');
      m.flyTo({ center: p, zoom: 17.6, pitch: 45, bearing: -20, duration: 3000 / 1.15, essential: true });
      await h.esperar(3000);
      await h.hasta(() => !m.isMoving() && m.areTilesLoaded(), 1500);

      // 1) clic derecho en el terreno → «Ubicar proyecto nuevo aquí»
      h.titulo('Proyecto nuevo', 'Clic derecho: ubicar un proyecto aquí', '');
      const pt = m.project(p), cv = m.getCanvas() as HTMLCanvasElement, rc = cv.getBoundingClientRect();
      const quitar = marcaClic(pt.x, pt.y, cv); h.limpiezas.push(quitar);
      cv.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, button: 2, buttons: 2, clientX: rc.left + pt.x, clientY: rc.top + pt.y }));
      const itemMenu = () => [...document.querySelectorAll<HTMLButtonElement>('[role=menu] button')].find((b) => /Ubicar proyecto nuevo/i.test(b.textContent ?? ''));
      await h.hasta(() => !!itemMenu(), 2500);
      await h.esperar(900);
      const it = itemMenu();
      if (it) { it.style.outline = '2px solid #2f81f7'; await h.esperar(500); it.click(); }
      else {   // respaldo: si el clic cayera junto a un edificio, se abre el mismo panel por su función
        q('[role=menu]')?.remove();
        const u = await import('../sim/zeb/ubicar');
        await u.abrirUbicar(m, (r: string) => '/data/' + r.replace(/^\/+/, ''), p);
      }
      quitar();
      await h.hasta(() => !!q('#ub-p') && (q<HTMLSelectElement>('#ub-p')!.options.length > 1), 4000);

      // 2) tipo: Dúplex
      h.titulo('Elegir el proyecto', 'Un dúplex de dos pisos', 'Modelo BIM abierto, con todos sus elementos.');
      await h.esperar(800);
      const sel = q<HTMLSelectElement>('#ub-p');
      if (sel) { sel.value = 'duplex'; sel.dispatchEvent(new Event('change', { bubbles: true })); }
      await h.hasta(() => q<HTMLButtonElement>('#ub-ver')?.disabled === false, 9000);
      await h.esperar(600);

      // 3) girar hasta la orientación que Rai probó (aguas del techo al sol del norte)
      h.titulo('Orientar', `Girarlo ${GIRO_DUPLEX}° para el mejor sol`, 'Así el techo recibe más sol del norte para los paneles.');
      const rg = q<HTMLInputElement>('#ub-r');
      if (rg) await h.animar(2600, (u) => { const v = Math.round((GIRO_DUPLEX * h.suave(u)) / 5) * 5; if (+rg.value !== v) { rg.value = String(v); rg.dispatchEvent(new Event('input', { bubbles: true })); } });
      m.easeTo({ bearing: 10, pitch: 55, zoom: 18.2, center: p, duration: 1600 / 1.15, essential: true });
      await h.esperar(1600);

      // 4) abrir el visor 3D con su entorno
      h.titulo('Ver en 3D', 'El dúplex con sus vecinos y su sol', 'Antes y después, con lo que conviene agregar.');
      q<HTMLButtonElement>('#ub-ver')?.click();
      await h.hasta(visorListo, 12000);
      await h.esperar(1500);
      const ficha = q('#zeb-ficha');
      const cub = () => [...(ficha?.querySelectorAll('h3') ?? [])].find((x) => /Cubierta/i.test(x.textContent ?? ''));
      cub()?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      await h.esperar(900);

      // 5) ajustar qué colocar: sin nada en el techo → paneles → paneles en todo el techo
      h.titulo('Qué colocar en el techo', 'Sin paneles…', 'Se ajusta con un clic y el 3D cambia al tiro.');
      q<HTMLButtonElement>('#zeb-ficha [data-cub="nada"]')?.click();
      await h.esperar(1800);
      h.titulo('Qué colocar en el techo', '…con paneles solares', 'El ahorro en la cuenta de luz aparece mes a mes.');
      q<HTMLButtonElement>('#zeb-ficha [data-cub="paneles"]')?.click();
      await h.esperar(1500);
      const pv = q<HTMLInputElement>('#zeb-pvfr');
      if (pv) {
        const v0 = +pv.value;
        h.titulo('Qué colocar en el techo', 'Paneles en el techo', 'Más paneles, más ahorro: el número se recalcula.');
        await h.animar(1600, (u) => { pv.value = String(Math.round((v0 + (60 - v0) * h.suave(u)) / 5) * 5); pv.dispatchEvent(new Event('input', { bubbles: true })); });
        pv.dispatchEvent(new Event('change', { bubbles: true }));
      }
      await h.esperar(1800);

      // 6) «Descargar proyecto»: se muestra, no se descarga
      const zipB = q<HTMLButtonElement>('#zeb-ficha #zeb-zip');
      if (zipB) {
        zipB.scrollIntoView({ behavior: 'smooth', block: 'center' });
        h.limpiezas.push(realzar(zipB));
        h.titulo('Llevárselo', 'Descargar el proyecto', 'El BIM original, el modelo propuesto y el plan, en un .zip.');
      }
      await h.esperar(2800);

      // 7) cerrar y volver al mapa
      h.titulo('Proyecto nuevo', 'De vuelta al mapa', '');
      cerrarTodo();
      m.easeTo({ center: p, zoom: 16.8, pitch: 45, bearing: -20, duration: 1800 / 1.15, essential: true });
      await h.esperar(1800);
    },
    fin: () => { cerrarTodo(); h.ocultarExtruidos(true); },
  };
}
