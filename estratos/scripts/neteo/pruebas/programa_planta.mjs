// Planta (SVG → PNG) del programa del modo 3 para revisar a ojo: Colina (20 casas + parque, una por tipología), Pudahuel (rechazo
// de la norma y programa permitido) y X2. Uso (desde la raíz): node scripts/neteo/pruebas/programa_planta.mjs
// Escribe visor/capturas/sim-neteo-programa-*.png con playwright-core (ya instalado en visor/).
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { createRequire } from 'node:module';
import { armarPrograma, sitioDesdeEscena } from '../../../visor/src/sim/neteo/motor/programa.ts';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '../../..');
const leer = (p) => JSON.parse(readFileSync(join(RAIZ, p), 'utf8'));
const require = createRequire(join(RAIZ, 'visor/package.json'));
const { chromium } = require('playwright-core');
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');

function svg(titulo, sitio, r, nota, extra = {}) {
  const W = 1100, H = 900, pad = 30, top = 120;
  const pts = sitio.poligono;
  const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  const k = Math.min((W - 2 * pad) / (x1 - x0), (H - top - pad) / (y1 - y0));
  const T = ([x, y]) => `${(pad + (x - x0) * k).toFixed(1)},${(top + (y1 - y) * k).toFixed(1)}`;
  const poly = (r, f, s = 'none', sw = 0.6, op = 1) => `<polygon points="${r.map(T).join(' ')}" fill="${f}" stroke="${s}" stroke-width="${sw}" fill-opacity="${op}"/>`;
  const line = (e, s, sw) => `<polyline points="${e.map(T).join(' ')}" fill="none" stroke="${s}" stroke-width="${sw}" stroke-linecap="round"/>`;
  const col = { hilera: '#d9822b', pareada: '#c2410c', aislada: '#b45309' };
  const out = [];
  out.push(`<rect width="${W}" height="${H}" fill="#f5f1e8"/>`);
  out.push(poly(pts, '#e7dcc3', '#8a7a5a', 1.2));
  for (const z of sitio.zonas ?? []) out.push(poly(z.poligono, z.normativa.zona === 'AVUP' ? '#86efac' : z.normativa.zona === 'L' ? '#fca5a5' : '#fdba74', '#b91c1c', 0.8, 0.35));
  for (const o of sitio.obstaculos ?? []) out.push(poly(o, '#9ca3af', '#4b5563', 0.6));
  for (const c of sitio.calles ?? []) out.push(line(c.eje, '#6b7280', Math.max(1.5, 6 * k)));
  for (const c of r.calles_nuevas ?? []) out.push(c.poligono ? poly(c.poligono, '#4b5563', 'none', 0, 0.85) : line(c.eje, '#4b5563', Math.max(2, 8 * k)));
  for (const p of r.piezas) {
    if (p.pieza === 'parque') { out.push(poly(p.huella, '#4d7c0f', '#365314', 1, 0.85)); continue; }
    if (p.patio) out.push(poly(p.patio, p.pieza === 'casa' ? '#bef264' : '#a7f3d0', '#65a30d', 0.4, 0.9));
    if (p.pieza === 'casa') out.push(poly(p.huella, col[p.tipologia] ?? '#d97706', '#7c2d12', 0.6));
    else if (p.pieza === 'bloque') out.push(poly(p.huella, '#7c3aed', '#4c1d95', 0.8, 0.85), poly(p.patio, '#a7f3d0', '#4c1d95', 0.6));
    else if (p.pieza === 'torre') { out.push(poly(p.huella, '#1d4ed8', '#1e3a8a', 0.8, 0.5)); for (const n of p.niveles ?? []) out.push(poly(n.huella, '#2563eb', '#1e3a8a', 0.5, 0.35)); }
    else out.push(poly(p.huella, '#9333ea', '#581c87', 0.8));
  }
  // escala 50 m
  const sx = pad, sy = H - 12;
  out.push(`<line x1="${sx}" y1="${sy}" x2="${sx + 50 * k}" y2="${sy}" stroke="#111" stroke-width="2"/><text x="${sx + 50 * k + 6}" y="${sy + 4}" font-size="12" font-family="sans-serif">50 m</text>`);
  out.push(`<text x="${W - 40}" y="${top + 10}" font-size="14" font-family="sans-serif">N ↑</text>`);
  out.push(`<text x="${pad}" y="28" font-size="${titulo.length > 95 ? 15 : 20}" font-weight="700" font-family="sans-serif">${esc(titulo)}</text>`);
  const lineas = nota.match(/.{1,150}(\s|$)/g) ?? [nota];
  lineas.slice(0, 5).forEach((l, i) => out.push(`<text x="${pad}" y="${52 + i * 17}" font-size="13" font-family="sans-serif" fill="${extra.rojo ? '#b91c1c' : '#222'}">${esc(l.trim())}</text>`));
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">${out.join('')}</svg>`;
}

const capturas = [];
// Colina
const escena = leer('data/neteo/escenas/m3-eriazo/base.json');
const R = leer('data/neteo/escenas/m3-eriazo/restricciones.json');
const sitio = sitioDesdeEscena(escena);
for (const tip of ['hilera', 'pareada', 'aislada']) {
  const prog = R.programa.map(p => (p.pieza === 'casa' ? { ...p, caracteristicas: { ...p.caracteristicas, tipologia: tip } } : p));
  const a = armarPrograma(sitio, prog, { iter: 300, semilla: 7 });
  const r = a.mejor.r;
  const n = r.piezas.filter(p => p.pieza === 'casa').length;
  capturas.push([`colina-${tip}`, svg(`Modo 3 · Colina (zona AC) · «${R.texto_original}» · casas ${tip}`, sitio, r,
    `${n} casas de ${r.piezas[0].m2_util} m² en ${r.piezas[0].pisos} pisos, patio ≥ 20 m² · parque ${Math.round(r.area_parque_m2)} m² · ${r.calles_nuevas.length} calles nuevas (acceso ${Math.round(r.acceso_m)} m) · ` +
    `${a.evals} disposiciones en ${a.ms.toFixed(0)} ms, ${a.validas} válidas · ángulo ${r.angulo_grados.toFixed(0)}° · ${r.avisos.join(' ')}`)]);
}
// Pudahuel con zonas del PRC
const gj = leer('data/neteo/pilotos/eriazo-pudahuel.geojson');
const [lon0, lat0] = [(gj.neteo.bbox_4326[0] + gj.neteo.bbox_4326[2]) / 2, (gj.neteo.bbox_4326[1] + gj.neteo.bbox_4326[3]) / 2];
const kx = 111320 * Math.cos(lat0 * Math.PI / 180), ky = 110574;
const loc = (c) => c.map(([lo, la]) => [(lo - lon0) * kx, (la - lat0) * ky]);
const F = (capa) => gj.features.filter(f => f.properties.capa === capa);
const sitioP = {
  poligono: loc(F('sitio_eriazo')[0].geometry.coordinates[0]),
  zonas: F('normativa').map(f => ({ poligono: loc(f.geometry.coordinates[0]), normativa: f.properties })),
  calles: F('calle').map(f => ({ id: f.properties.id, clase: f.properties.class ?? 'unknown', eje: loc(f.geometry.coordinates) })),
  obstaculos: F('edificio').map(f => loc(f.geometry.coordinates[0])),
};
const encargo = R.programa;
const p1 = armarPrograma(sitioP, encargo, { iter: 50, semilla: 1 });
const r1 = p1.mejor?.r ?? p1.primero;
capturas.push(['pudahuel-rechazo', svg(`Modo 3 · Pudahuel (zonas AVUP, L, M del PRC) · «${R.texto_original}»`, sitioP, r1,
  `RECHAZADO: ${(r1.rechazadas ?? []).map(x => x.motivo).join(' ')} · El parque sí se arma (${Math.round(r1.area_parque_m2)} m²).`, { rojo: true })]);
const RP = leer('data/neteo/escenas/m3-eriazo-pudahuel/restricciones.json');
const pP = armarPrograma(sitioP, RP.programa, { iter: 200, semilla: 5 });
const rP = pP.mejor?.r ?? pP.primero;
capturas.push(['pudahuel-permitido', svg(`Modo 3 · Pudahuel · programa permitido: «${RP.texto_original}»`, sitioP, rP,
  `ok=${rP.ok} · parque ${Math.round(rP.area_parque_m2)} m² · ${rP.piezas.filter(p => p.pieza === 'edificio').map(p => `${p.uso} ${p.m2_util} m² en ${p.pisos} pisos (zona ${p.norma?.zona})`).join(', ')} · ${(rP.rechazadas ?? []).map(x => x.motivo).join(' ')} ${rP.avisos.join(' ')}`)]);
// X2
const sitioX = { ...sitio, normativa: { ...sitio.normativa, altura_max_m: 30, constructibilidad: 2.5, ocupacion: 0.6 } };
const progX = [{ pieza: 'bloque', cantidad: 2, caracteristicas: { m2: 4000, pisos: 5 } }, { pieza: 'torre', cantidad: 1, caracteristicas: { m2: 6000, pisos: 14 } }];
const xX = armarPrograma(sitioX, progX, { iter: 200, semilla: 11 });
capturas.push(['x2', svg('X2 · Colina · 2 bloques con patio ventilado y 1 torre con terrazas en cascada (supuesto: altura máx. 30 m, constructibilidad 2,5)', sitioX, xX.mejor.r,
  xX.mejor.r.piezas.map(p => `${p.tipologia}: ${p.pisos} pisos, ${p.altura_m} m, ${Math.round(p.m2_util)} m²`).join(' · ') + ' · ' + xX.mejor.r.avisos.join(' '))]);

mkdirSync(join(RAIZ, 'visor/capturas'), { recursive: true });
const { existsSync } = await import('node:fs');
const exe = process.env.CHROME ?? ['/usr/bin/chromium', '/usr/bin/google-chrome', '/opt/microsoft/msedge/msedge'].find((p) => existsSync(p));
const nav = await chromium.launch({ executablePath: exe, headless: true });
const pag = await nav.newPage({ viewport: { width: 1100, height: 900 } });
for (const [nombre, s] of capturas) {
  await pag.setContent(`<html><body style="margin:0">${s}</body></html>`);
  const ruta = join(RAIZ, `visor/capturas/sim-neteo-programa-${nombre}.png`);
  await pag.screenshot({ path: ruta });
  console.log(ruta);
}
await nav.close();
