import { esc, fmt } from './datalayers';

/** Barras horizontales simples en SVG. */
export function hbars(items: { label: string; value: number; color?: string }[], unit = ''): string {
  if (!items.length) return '';
  const max = Math.max(...items.map((i) => i.value), 1e-9);
  const rh = 18, w = 320, lw = 110;
  const rows = items.map((it, i) => {
    const bw = Math.max(1, ((w - lw - 50) * it.value) / max);
    return `<text x="0" y="${i * rh + 12}" fill="#9b98a8" font-size="10.5">${esc(it.label.length > 18 ? it.label.slice(0, 17) + '…' : it.label)}</text>
      <rect x="${lw}" y="${i * rh + 3}" width="${bw}" height="11" rx="2" fill="${it.color ?? '#a78bfa'}"/>
      <text x="${lw + bw + 5}" y="${i * rh + 12}" fill="#e7e5ee" font-size="10.5" font-family="IBM Plex Mono">${fmt(it.value)}${unit}</text>`;
  }).join('');
  return `<svg class="chart" viewBox="0 0 ${w} ${items.length * rh}">${rows}</svg>`;
}

/** Histograma vertical (columnas). */
export function columns(values: number[], labels: string[], colors: string[] | string = '#a78bfa'): string {
  const w = 320, h = 70, n = values.length, max = Math.max(...values, 1);
  const cw = w / n;
  const bars = values.map((v, i) => {
    const bh = (h - 18) * (v / max);
    const c = Array.isArray(colors) ? colors[i % colors.length] : colors;
    return `<rect x="${i * cw + 3}" y="${h - 14 - bh}" width="${cw - 6}" height="${bh}" rx="2" fill="${c}"/>
      <text x="${i * cw + cw / 2}" y="${h - 2}" fill="#6b6878" font-size="9.5" text-anchor="middle" font-family="IBM Plex Mono">${esc(labels[i])}</text>
      ${v ? `<text x="${i * cw + cw / 2}" y="${h - 17 - bh}" fill="#9b98a8" font-size="9" text-anchor="middle" font-family="IBM Plex Mono">${fmt(v, 0)}</text>` : ''}`;
  }).join('');
  return `<svg class="chart" viewBox="0 0 ${w} ${h}">${bars}</svg>`;
}

/** Barra apilada 100% (apoyo/indiferente/rechazo). */
export function stack(parts: { v: number; c: string }[]): string {
  return `<div class="bar">${parts.map((p) => `<i style="width:${(p.v * 100).toFixed(1)}%;background:${p.c}"></i>`).join('')}</div>`;
}
