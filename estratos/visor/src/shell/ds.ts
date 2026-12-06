// DS (06-12-2026): piezas del tema claro de Grass (investigacion/equipo/estilo_grass/09_estilo_visual.md) sobre el shell NETEO.
// Pestañas de espacios (Explorar · Proponer · Comparar · Validar), tarjeta de acciones (lugar · comandos · ayuda), botón «Capas»
// (fondo + capas de datos en un solo control), «¿Qué estoy viendo?» en la barra de estado, lengüeta del panel con el área visible
// (--vis-l / --vis-r, también padding de la cámara) y la paleta de comandos Ctrl+K: el segundo camino a TODAS las funciones.
// No cambia la lógica de NETEO ni de los estudios: llama a window.__visor.shell, a window.__visor.sims o hace clic en el control real.

const V = () => (window as any).__visor;
const SH = () => V()?.shell;
const $ = (id: string) => document.getElementById(id);
const norm = (t: string) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const escH = (t: string) => t.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));

type Esp = 'explorar' | 'proponer' | 'comparar' | 'validar';
const ESPACIOS: [Esp, string, string][] = [
  ['explorar', 'Explorar', 'Cómo está el lugar y los estudios de datos'],
  ['proponer', 'Proponer', 'Reestructurar, optimizar, armar o plan municipal'],
  ['comparar', 'Comparar', 'Antes y después de la propuesta'],
  ['validar', 'Validar', 'Norma, vecinos y descarga'],
];
const ICO_X = '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></svg>';

export function dsAyuda(t: string) { const a = $('nt-ayuda'); if (a) a.textContent = t; }

function espacioActual(): Esp {
  if (document.body.classList.contains('modo-explorar')) return 'explorar';
  const e = SH()?.estado?.(); const p = e?.paso ?? '';
  if (p === 'comparar') return 'comparar';
  if (p === 'validar') return 'validar';
  if (e?.eligiendo || p === 'encargo' || p === 'netear' || p === 'plan') return 'proponer';
  return 'explorar';
}
function motivo(t: Esp): string {
  const sh = SH(); if (!sh) return '';
  if (t === 'comparar' || t === 'validar') return sh.habilitado(t) ? '' : !sh.estado().sel ? 'Primero marca un lugar en el mapa' : sh.porQue(t);
  return '';
}
function irEspacio(t: Esp) {
  const sh = SH(); if (!sh) return;
  if (t === 'explorar') { sh.explorarLugar(); return dsRender(); }
  if (document.body.classList.contains('modo-explorar')) sh.modoExplorar(false);
  if (t === 'proponer') { sh.proponer(); return dsRender(); }
  const m = motivo(t);
  if (m) { dsAyuda(m); if (!sh.estado().sel) sh.reabrir(); return; }
  sh.irPaso(t);
}

// ---------------------------------------------------------------- render (lo llama el shell en cada cambio de estado)
let firmaTabs = '';
export function dsRender() {
  const tabs = $('ds-espacios'); if (!tabs || !SH()) return;
  const act = espacioActual();
  const f = ESPACIOS.map(([t]) => `${t}:${t === act}:${motivo(t)}`).join('|');
  if (f !== firmaTabs) {
    firmaTabs = f;
    tabs.innerHTML = ESPACIOS.map(([t, n, d]) => { const m = motivo(t);
      return `<button type="button" data-espacio="${t}" title="${escH(m || d)}" ${t === act ? 'aria-current="page"' : ''} ${m ? 'aria-disabled="true"' : ''}>${n}</button>`; }).join('');
    tabs.querySelectorAll<HTMLButtonElement>('[data-espacio]').forEach((b) => (b.onclick = () => irEspacio(b.dataset.espacio as Esp)));
  }
  const e = SH().estado();
  const lugar = $('ds-lugar'); const t = e.sel?.titulo ?? 'Santiago';
  if (lugar && lugar.textContent !== t) { lugar.textContent = t; lugar.title = t; }
}

// ---------------------------------------------------------------- popovers (Capas, ¿Qué estoy viendo?)
function popover(boton: HTMLElement, panel: HTMLElement, alAbrir?: () => void) {
  const abrir = (on: boolean) => { panel.hidden = !on; boton.setAttribute('aria-expanded', String(on)); if (on) alAbrir?.(); };
  boton.addEventListener('click', (ev) => { ev.stopPropagation(); abrir(panel.hidden); });
  document.addEventListener('pointerdown', (ev) => { if (!panel.hidden && !panel.contains(ev.target as Node) && !boton.contains(ev.target as Node)) abrir(false); });
  document.addEventListener('keydown', (ev) => { if (ev.key === 'Escape' && !panel.hidden) { abrir(false); boton.focus(); } });
  return abrir;
}
const NOMBRE_FONDO: Record<string, string> = { satelite: 'Satélite', claro: 'Vector (mapa claro)', fotorrealista: 'Fotorrealista 3D', noche: 'Noche' };
function fondoActual(): string {
  if (document.querySelector('#basemap-seg button[data-base=noche].on')) return 'noche';
  const b = document.querySelector<HTMLElement>('#basemap-seg button.on:not([data-base=noche])')?.dataset.base ?? 'satelite';
  return b === 'foto' ? 'fotorrealista' : b === 'vector' ? 'claro' : 'satelite';
}
function capasEncendidas(): string[] {
  return [...document.querySelectorAll<HTMLInputElement>('#groups input[type=checkbox]:checked')].map((c) => c.closest('label')?.textContent?.trim() ?? '').filter(Boolean);
}
function contarCapas() {
  const n = capasEncendidas().length; const total = document.querySelectorAll('#groups input[type=checkbox]').length;
  const b = $('ds-capas-n'); if (b) { b.textContent = String(n); b.hidden = !n; }
  const c = $('ds-capas-cont'); if (c) c.textContent = total ? `${n} de ${total} encendidas` : '';
}
function queEstoyViendo() {
  const m = $('ds-que-m')!; const e = SH()?.estado?.(); const sims = V()?.sims;
  const prot = sims?.protagonista?.(); const mod = prot ? sims.regs?.find((r: any) => r.mod.id === prot)?.mod : null;
  const capas = capasEncendidas();
  const esp = ESPACIOS.find(([t]) => t === espacioActual())!;
  m.innerHTML = `<div data-ui="seccion"><h3>¿Qué estoy viendo?</h3>
    <dl class="ds-dl">
      <dt>Fondo</dt><dd>${NOMBRE_FONDO[fondoActual()]}</dd>
      <dt>Espacio</dt><dd>${esp[1]} · ${escH(esp[2])}</dd>
      <dt>Lugar</dt><dd>${e?.sel ? escH(e.sel.titulo ?? 'Tu selección') : 'Ninguno: marca un punto o dibuja una zona'}</dd>
      <dt>Estudio</dt><dd>${mod ? escH(mod.nombre) : 'Ninguno'}</dd>
      <dt>Capas de datos</dt><dd>${capas.length ? capas.map(escH).join(' · ') : 'Ninguna encendida (botón «Capas», abajo a la izquierda)'}</dd>
    </dl></div>
    <div data-ui="seccion"><h3>Torre de estratos</h3><p>La columna sobre tu selección apila lo que pasa ahí, de la roca al cielo: roca, agua, suelo, ciudad, aire, luz, cielo, gente y norma. Cada cifra dice qué tan segura es:</p>
    <p class="ds-conf"><span data-ui="confianza">● medido</span><span data-ui="confianza">◐ modelado</span><span data-ui="confianza">○ estimado</span></p></div>`;
}

// ---------------------------------------------------------------- lengüeta y área visible (reglas 2, 3 y 7 de Grass)
let visR = -1, visL = -1;
function visible(el: HTMLElement | null) { return !!el && !el.classList.contains('hidden') && getComputedStyle(el).display !== 'none'; }
function areaVisible() {
  const ip = $('info-panel'); const lp = $('layers-panel');
  const r = visible(ip) ? Math.round(ip!.getBoundingClientRect().width) + 24 : 0;
  const l = visible(lp) ? Math.round(lp!.getBoundingClientRect().width) + 24 : 0;
  const asa = $('ds-asa');
  if (asa) { asa.setAttribute('aria-expanded', String(!!r)); asa.setAttribute('aria-label', r ? 'Cerrar el panel' : 'Abrir el panel'); asa.title = r ? 'Cerrar el panel (Esc)' : 'Abrir el panel'; }
  if (r === visR && l === visL) return;
  visR = r; visL = l;
  document.documentElement.style.setProperty('--vis-r', `${r}px`);
  document.documentElement.style.setProperty('--vis-l', `${l}px`);
  const map = V()?.map;
  if (map && !document.body.classList.contains('inmersion')) { try { map.easeTo({ padding: { right: r, left: l, top: 0, bottom: 0 }, duration: 250 }); } catch { /* sin mapa listo */ } }
}
function asa() {
  const ip = $('info-panel'); const sh = SH(); if (!sh) return;
  if (visible(ip)) {
    if (document.body.classList.contains('ds-bienv')) ($('nt-bienv-x') as HTMLButtonElement | null)?.click();
    else if (document.body.classList.contains('modo-neteo')) sh.cerrarPanel();
    else ip!.classList.add('hidden');
  } else if (document.body.classList.contains('modo-neteo')) sh.reabrir();
  else ip!.classList.remove('hidden');
  setTimeout(areaVisible, 0);
}

// ---------------------------------------------------------------- paleta de comandos (Ctrl+K)
interface Cmd { g: string; n: string; d?: string; k?: string; ok?: () => boolean; run: () => void }
const clic = (sel: string) => () => document.querySelector<HTMLElement>(sel)?.click();
const hay = (sel: string) => () => !!document.querySelector(sel);
function comandos(): Cmd[] {
  const sh = SH(); const e = sh?.estado?.() ?? {}; const conSel = () => !!SH()?.estado?.().sel;
  const neteo = () => document.body.classList.contains('modo-neteo');
  const L: Cmd[] = [
    ...ESPACIOS.map(([t, n, d]) => ({ g: 'Espacios', n, d, run: () => irEspacio(t) })),
    { g: 'Elegir un lugar', n: 'Marcar un punto', run: () => sh.herramienta('sondear', true) },
    { g: 'Elegir un lugar', n: 'Dibujar una zona', d: 'polígono', run: () => sh.herramienta('poligono', true) },
    { g: 'Elegir un lugar', n: 'Zona por radio', run: () => sh.herramienta('radio', true) },
    { g: 'Elegir un lugar', n: 'Elegir un edificio', run: () => sh.herramienta('edificio', true) },
    { g: 'Elegir un lugar', n: 'Subir un IFC', d: 'para optimizarlo', run: () => sh.subirIfc() },
    { g: 'Elegir un lugar', n: 'Buscar comuna o dirección', k: '/', run: () => ($('search') as HTMLInputElement)?.focus() },
    { g: 'Elegir un lugar', n: 'Limpiar la selección', ok: conSel, run: () => sh.limpiar() },
    { g: 'Proponer', n: 'Reestructurar esta zona', d: 'fachadas, techos y veredas con la misma plata', ok: conSel, run: () => sh.accion('reestructurar') },
    { g: 'Proponer', n: 'Optimizar este edificio', d: 'mismos m², menos carbono y calor', ok: () => !!SH()?.estado?.().sel?.edificio, run: () => sh.accion('optimizar') },
    { g: 'Proponer', n: 'Armar aquí', d: 'un programa nuevo', ok: conSel, run: () => sh.accion('armar') },
    { g: 'Proponer', n: 'Plan municipal · 4 años', d: 'qué cambiar primero', ok: conSel, run: () => sh.planMunicipal() },
    { g: 'Proponer', n: 'Netear', d: 'calcular alternativas', ok: () => !!SH()?.estado?.().modo && SH().habilitado('netear'), run: () => sh.irPaso('netear') },
    { g: 'Comparar', n: 'Mirar desde aquí', d: 'entrar a la calle y ver la propuesta en 3D', ok: () => (SH()?.estado?.().fins ?? 0) > 0, run: () => (window as any).__neteo?.acciones?.mirar?.() },
    { g: 'Comparar', n: 'Ver en BIM 3D', d: 'la propuesta del edificio con materiales y carbono', ok: () => (SH()?.estado?.().fins ?? 0) > 0, run: () => { sh.irPaso('comparar'); setTimeout(clic('#nc-bim'), 300); } },
    { g: 'Comparar', n: 'Abrir el edificio en BIM 3D', ok: () => !!V()?.edificioSel?.() || !!SH()?.estado?.().sel?.edificio, run: () => V()?.abrirBim?.(null) },
    { g: 'Comparar', n: 'Oportunidades del edificio', d: 'sombra y techo', ok: () => !!V()?.edificioSel?.() || !!SH()?.estado?.().sel?.edificio, run: () => V()?.probarOportunidades?.() },
    { g: 'Validar', n: 'Descargar la propuesta (JSON)', ok: () => SH()?.habilitado?.('validar'), run: () => { sh.irPaso('validar'); setTimeout(clic('#nv-json'), 200); } },
    { g: 'Validar', n: 'Descargar la tabla (CSV)', ok: () => SH()?.habilitado?.('validar'), run: () => { sh.irPaso('validar'); setTimeout(clic('#nv-csv'), 200); } },
    { g: 'Vista', n: 'Centrar la cámara en la selección', ok: () => !!SH()?.estado?.().modo, run: () => sh.centrar() },
    { g: 'Vista', n: 'Abrir o cerrar el panel', run: asa },
    { g: 'Vista', n: 'Ver Chile desde el espacio', run: clic('#btn-intro') },
    { g: 'Vista', n: '¿Qué estoy viendo?', run: clic('#ds-que') },
    ...[...document.querySelectorAll<HTMLButtonElement>('#basemap-seg button')].map((b) => ({ g: 'Fondo', n: `Fondo: ${b.textContent!.replace('✦', '').trim()}`, ok: () => !b.disabled, run: () => b.click() })),
    { g: 'Capas', n: 'Abrir las capas de datos', run: clic('#ds-capas-b') },
    { g: 'Capas', n: 'Edificios 3D', d: 'encender o apagar', run: clic('#chk-buildings') },
    { g: 'Capas', n: 'Terreno 3D', d: 'encender o apagar', run: clic('#chk-terrain') },
    { g: 'Capas', n: 'Límites comunales', d: 'encender o apagar', run: clic('#chk-comunas') },
    { g: 'Estudios', n: 'Abrir los estudios', d: 'la lista con los 11', run: () => sh.modoExplorar(true) },
  ];
  const regs: any[] = V()?.sims?.regs ?? [];
  for (const r of [...regs].sort((a, b) => String(a.mod.nombre).localeCompare(String(b.mod.nombre)))) {
    L.push({ g: 'Estudios', n: String(r.mod.nombre), d: r.ok ? (r.mod.pregunta ?? '') : 'no cargó', ok: () => r.ok, run: () => {
      if (!document.body.classList.contains('modo-explorar')) sh.modoExplorar(true);
      if (V().sims.protagonista?.() !== r.mod.id) V().sims.activar(r.mod.id);
    } });
  }
  void e; void neteo; void hay;
  return L;
}
let paleta: HTMLDialogElement | null = null;
function abrirPaleta() {
  if (!paleta) {
    document.body.insertAdjacentHTML('beforeend', `<dialog id="ds-paleta" data-ui="dialogo" aria-label="Comandos">
      <div data-ui="busqueda" class="ds-pal-b"><svg aria-hidden="true" viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>
        <input id="ds-pal-q" type="text" placeholder="¿Qué quieres hacer? Escribe para filtrar" autocomplete="off" aria-controls="ds-pal-l" aria-label="Filtrar comandos"><kbd>Esc</kbd></div>
      <ul id="ds-pal-l" role="listbox" aria-label="Comandos"></ul></dialog>`);
    paleta = $('ds-paleta') as HTMLDialogElement;
    const q = $('ds-pal-q') as HTMLInputElement;
    q.addEventListener('input', () => pintarPaleta(q.value));
    q.addEventListener('keydown', (ev) => {
      const its = [...paleta!.querySelectorAll<HTMLElement>('[role=option]:not([aria-disabled=true])')]; const i = its.findIndex((x) => x.getAttribute('aria-selected') === 'true');
      if (ev.key === 'ArrowDown' || ev.key === 'ArrowUp') { ev.preventDefault(); const j = (i + (ev.key === 'ArrowDown' ? 1 : its.length - 1)) % its.length; its.forEach((x, k) => x.setAttribute('aria-selected', String(k === j))); its[j]?.scrollIntoView({ block: 'nearest' }); }
      if (ev.key === 'Enter') { ev.preventDefault(); (its[i] ?? its[0])?.click(); }
    });
    paleta.addEventListener('click', (ev) => { if (ev.target === paleta) paleta!.close(); });
  }
  (($('ds-pal-q') as HTMLInputElement).value = ''); pintarPaleta('');
  paleta.showModal(); ($('ds-pal-q') as HTMLInputElement).focus();
}
function pintarPaleta(q: string) {
  const L = comandos(); const nq = norm(q.trim());
  const f = L.filter((c) => !nq || norm(`${c.g} ${c.n} ${c.d ?? ''}`).includes(nq));
  let g = ''; let html = ''; let primero = true;
  f.forEach((c, i) => {
    if (c.g !== g) { g = c.g; html += `<li class="ds-pal-g" role="presentation">${escH(g)}</li>`; }
    const dis = c.ok && !c.ok();
    html += `<li role="option" data-i="${L.indexOf(c)}" ${dis ? 'aria-disabled="true"' : ''} aria-selected="${!dis && primero}"><b>${escH(c.n)}</b>${c.d ? `<small>${escH(c.d)}</small>` : ''}${dis ? '<span data-ui="motivo">primero elige un lugar o una propuesta</span>' : ''}</li>`;
    if (!dis) primero = false; void i;
  });
  const ul = $('ds-pal-l')!; ul.innerHTML = html || '<li class="ds-pal-g">Nada coincide</li>';
  ul.querySelectorAll<HTMLElement>('[role=option]').forEach((li) => (li.onclick = () => { if (li.getAttribute('aria-disabled') === 'true') return; paleta!.close(); L[Number(li.dataset.i)].run(); }));
}

// ---------------------------------------------------------------- arranque
export function initDs() {
  const acc = $('ds-acc');
  if (acc && !acc.firstElementChild) {
    // UI3: sin botón «Comandos» (los botones ya están a la vista); la paleta sigue con Ctrl K y se menciona en la ayuda «?»
    acc.innerHTML = `<div data-ui="barra-app" class="ds-acc-card">
      <span data-ui="marca" title="Lugar que estás mirando"><svg aria-hidden="true" viewBox="0 0 24 24"><path d="M12 21s-6-5.7-6-11a6 6 0 0 1 12 0c0 5.3-6 11-6 11Z"/><circle cx="12" cy="10" r="2"/></svg><span data-parte="lugar" id="ds-lugar">Santiago</span></span>
      <span class="ds-sep" aria-hidden="true"></span>
      <button id="ds-ayuda-b" data-ui="boton" data-variante="icono" type="button" aria-label="Ayuda" title="Ayuda" aria-expanded="false" aria-controls="ds-ayuda-m">?</button></div>
      <section id="ds-ayuda-m" data-ui="menu" aria-label="Ayuda" hidden>
        <h3>Cómo se usa</h3>
        <ol>
          <li><b>Elige un lugar</b> con Punto, Zona, Radio o Edificio, o búscalo arriba a la izquierda.</li>
          <li><b>Mira cómo está</b> en el panel de la derecha.</li>
          <li><b>Propón una mejora</b>: reestructurar, optimizar, armar o plan municipal.</li>
        </ol>
        <p>Los <b>Estudios de datos</b> están arriba a la izquierda y el fondo del mapa en <b>Capas</b>, abajo.</p>
        <button id="ds-cmd" data-ui="boton" data-variante="secundario" type="button">Todas las funciones <kbd>Ctrl K</kbd></button>
      </section>`;
    $('ds-cmd')!.onclick = () => { $('ds-ayuda-m')!.hidden = true; $('ds-ayuda-b')!.setAttribute('aria-expanded', 'false'); abrirPaleta(); };
    popover($('ds-ayuda-b')!, $('ds-ayuda-m')!);
  }
  document.addEventListener('keydown', (ev) => {
    if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === 'k') { ev.preventDefault(); if (paleta?.open) paleta.close(); else abrirPaleta(); }
  });
  const capasB = $('ds-capas-b'), capas = $('ds-capas');
  if (capasB && capas) popover(capasB, capas, contarCapas);
  const queB = $('ds-que'), que = $('ds-que-m');
  if (queB && que) popover(queB, que, queEstoyViendo);
  $('ds-asa')?.addEventListener('click', asa);
  // fondo del mapa → data-fondo del contenedor (paleta de estratos oscura sobre satélite, foto 3D y noche)
  const fondo = () => { const f = fondoActual(); const m = $('map'); if (m && m.dataset.fondo !== f) m.dataset.fondo = f; document.body.dataset.fondo = f;
    const bf = $('btn-foto') as HTMLButtonElement | null; const nota = $('ds-foto-nota');
    if (bf && nota) { nota.hidden = !bf.disabled; if (bf.disabled && !nota.textContent) nota.textContent = document.querySelector('#nt-foto-m p')?.textContent ?? 'Fotorrealista no disponible'; } };
  const seg = $('basemap-seg'); if (seg) new MutationObserver(fondo).observe(seg, { subtree: true, attributes: true, attributeFilter: ['class', 'disabled'], childList: true });
  fondo();
  setInterval(() => { areaVisible(); contarCapas(); }, 300);
  dsRender();
}
