// BIM 06-12 · indicador de carga del visor BIM 3D: pasos reales con barra de progreso, error visible con «Reintentar».
// Va encima del mapa con la paleta de NETEO (oscuro, acento violeta) y se quita al abrir el visor.
export interface Carga { paso(txt: string, frac: number): void; error(msg: string, reintentar?: () => void): void; cerrar(): void }
const CSS = `#zeb-carga{position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);z-index:2100;width:min(380px,calc(100vw - 32px));background:rgba(14,12,22,.96);color:#ece9f5;
  border:1px solid rgba(167,139,250,.35);border-radius:14px;padding:18px 20px;box-shadow:0 24px 60px #000a;font:13px/1.45 Inter,system-ui,sans-serif}
#zeb-carga h4{margin:0 0 4px;font:600 11px ui-monospace,monospace;letter-spacing:.16em;text-transform:uppercase;color:#a78bfa}
#zeb-carga p{margin:6px 0 10px;color:#cfc9e0}#zeb-carga .bar{height:4px;border-radius:2px;background:#ffffff14;overflow:hidden}
#zeb-carga .bar i{display:block;height:100%;width:0;background:linear-gradient(90deg,#7c5cff,#a78bfa);transition:width .25s ease}
#zeb-carga .acc{display:flex;gap:8px;margin-top:12px}#zeb-carga button{background:#a78bfa;color:#120b24;border:0;border-radius:8px;padding:7px 12px;font:600 12.5px inherit;cursor:pointer}
#zeb-carga button.sec{background:transparent;color:#ece9f5;border:1px solid #ffffff2a}`;
export function mostrarCarga(titulo: string): Carga {
  if (!document.getElementById('zeb-carga-css')) { const s = document.createElement('style'); s.id = 'zeb-carga-css'; s.textContent = CSS; document.head.appendChild(s); }
  document.getElementById('zeb-carga')?.remove();
  const el = document.createElement('div'); el.id = 'zeb-carga'; el.setAttribute('role', 'status'); el.setAttribute('aria-live', 'polite');
  el.innerHTML = `<h4>BIM 3D</h4><b></b><p></p><div class="bar"><i></i></div>`; el.querySelector('b')!.textContent = titulo;
  document.body.appendChild(el);
  const t0 = performance.now(); (window as any).__zebCarga = { t0, pasos: [] as [string, number][] };
  return {
    paso(txt, frac) { el.querySelector('p')!.textContent = txt; (el.querySelector('.bar i') as HTMLElement).style.width = `${Math.round(Math.max(0.04, Math.min(1, frac)) * 100)}%`; (window as any).__zebCarga.pasos.push([txt, Math.round(performance.now() - t0)]); },
    error(msg, reintentar) {
      el.setAttribute('role', 'alert'); el.querySelector('p')!.textContent = msg; (el.querySelector('.bar') as HTMLElement).style.display = 'none';
      const acc = document.createElement('div'); acc.className = 'acc';
      acc.innerHTML = `${reintentar ? '<button data-r>Reintentar</button>' : ''}<button class="sec" data-c>Cerrar</button>`; el.appendChild(acc);
      acc.querySelector<HTMLButtonElement>('[data-r]')?.addEventListener('click', () => { el.remove(); reintentar!(); });
      acc.querySelector<HTMLButtonElement>('[data-c]')!.addEventListener('click', () => el.remove());
      acc.querySelector<HTMLButtonElement>('button')!.focus();
    },
    cerrar() { (window as any).__zebCarga.ms = Math.round(performance.now() - t0); el.remove(); },
  };
}
