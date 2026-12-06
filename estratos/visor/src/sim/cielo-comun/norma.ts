// Ficha verificable de la Norma Lumínica (DS 1/2022 MMA, D.O. 18-10-2023, vigente desde el 18-10-2024 según su art. 20).
// Cada requisito cita su artículo; el texto fuente está en data/cielo/raw/norma/ds1_2022_mma.txt. Los valores de las Tablas 1–4
// (luminancias por clase, radiancia espectral, TCC deportiva) vienen como imagen en el Diario Oficial: se citan, no se transcriben.

export interface ZonaNorma { cut: string; comuna: string; region: string; zona_norma: string; subzona: string; area_astronomica: boolean; zona_ds43_2012?: string; fuente?: string }

const ape = (z?: ZonaNorma) => !!z && (z.area_astronomica || z.zona_norma !== 'resto_pais');

interface Req { art: string; tipo: string; texto: (z?: ZonaNorma) => string; input?: { id: string; unidad: string; max: (z?: ZonaNorma) => number; ph: string } }

const REQS: Req[] = [
  { art: 'Art. 5 n.º 1', tipo: 'Peatonal, vehicular, industrial', texto: () => 'Intensidad a γ = 90° entre 0,00 y 0,49 cd por cada 1.000 lm, y 0 cd sobre 90° (sin luz al hemisferio superior). Instalada con el ángulo del certificado.',
    input: { id: 'i90', unidad: 'cd/klm a 90°', max: () => 0.49, ph: '0,3' } },
  { art: 'Art. 5 n.º 2', tipo: 'Peatonal y vehicular', texto: () => 'Luminancia/iluminancia promedio mantenida ≤ Tabla 1 según su clase (DS 2/2014 y DS 51/2015 de Energía). Industrial: ≤ 20 % sobre NCh3833/2:2023; sin faena, apagado o −50 % de flujo.' },
  { art: 'Art. 5 n.º 3', tipo: 'Todas las luminarias', texto: (z) => `Radiancia espectral ≤ ${ape(z) ? 'Tabla 2 (Áreas de Protección Especial)' : 'Tabla 3 (resto del país)'}; se acredita con el certificado del art. 12.` },
  { art: 'Art. 6 n.º 1.2', tipo: 'Ornamental y decorativo', texto: () => 'Flujo directo al hemisferio superior de 0 lúmenes (diseño o instalación).',
    input: { id: 'fhs', unidad: 'lm hacia arriba', max: () => 0, ph: '0' } },
  { art: 'Art. 6 n.º 2', tipo: 'Fachadas iluminadas', texto: (z) => `Luminancia de la superficie iluminada ≤ ${ape(z) ? '5' : '10'} cd/m², medida desde el edificio más cercano.`,
    input: { id: 'fach', unidad: 'cd/m²', max: (z) => (ape(z) ? 5 : 10), ph: '8' } },
  { art: 'Art. 6 n.º 3', tipo: 'Ornamental, luz blanca', texto: (z) => `Temperatura de color ≤ ${ape(z) ? '2.200 K, y si es multicolor evitar el azul' : '2.700 K'}.`,
    input: { id: 'tcc', unidad: 'K', max: (z) => (ape(z) ? 2200 : 2700), ph: '3000' } },
  { art: 'Art. 6 n.º 4 · 7 · 8', tipo: 'Ornamental, deportivo, publicitario', texto: () => 'Apagado entre las 00:00 y las 07:00 (salvo eventos autorizados; letreros de precios de estaciones de servicio exentos).',
    input: { id: 'apag', unidad: 'horas encendido entre 00:00 y 07:00', max: () => 0, ph: '0' } },
  { art: 'Art. 7', tipo: 'Deportivo y recreacional', texto: () => '≤ 10 cd por 1.000 lm a γ = 90° y 0 cd sobre 90°; TCC según Tabla 4 (clase NCh3834:2023).' },
  { art: 'Art. 8 n.º 1', tipo: 'Letreros luminosos', texto: () => 'Luminancia ≤ 50 cd/m²; no inclinados sobre 0° respecto a la horizontal ni orientados hacia viviendas.',
    input: { id: 'letr', unidad: 'cd/m²', max: () => 50, ph: '120' } },
  { art: 'Art. 8 n.º 2', tipo: 'Letreros iluminados', texto: () => 'Iluminados de arriba hacia abajo, con el haz concentrado en la superficie; luminarias según art. 5 n.º 1 y 3.' },
  { art: 'Art. 9', tipo: 'Cañones de luz y láser', texto: () => 'No apuntar sobre γ = 70°.' },
  { art: 'Art. 11 n.º 2', tipo: 'Plazo, fuentes nuevas', texto: (z) => ape(z) ? 'En Área de Protección Especial: cumplir desde la entrada en vigencia (18-10-2024).' : 'Resto del país: dos años desde la vigencia, es decir desde octubre de 2026 (ya exigible).' },
  { art: 'Art. 11 n.º 1', tipo: 'Plazo, fuentes existentes', texto: (z) => z && !z.area_astronomica && z.zona_norma !== 'resto_pais' ? 'Área de Protección para la Biodiversidad: plazo máximo de 2 años desde la vigencia (18-10-2026), salvo sodio, LED que cumpla la Tabla 3 o comuna a ≥ 100 km (exenciones a–c).' : z?.area_astronomica ? `Al recambio y como máximo 5 años en Áreas Astronómicas${z.subzona.includes('>=100') ? '; esta comuna está a ≥ 100 km de los sitios, por lo que puede cumplir al recambio (letra c)' : ''}.` : 'Al momento del recambio de la fuente.' },
  { art: 'Art. 20', tipo: 'Proyectos en el SEIA', texto: () => 'Los proyectos que ingresaron al Sistema de Evaluación de Impacto Ambiental después del 18-10-2023 quedan sujetos a esta norma desde su ingreso.' },
  { art: 'Art. 12 · 15 · 17', tipo: 'Trámite', texto: () => 'Luminarias con certificado de un organismo autorizado por la SEC; alumbrado público declarado en el Trámite Eléctrico 2; el resto se declara una vez ante la SMA.' },
];

export function fichaNorma(z?: ZonaNorma): string {
  const cab = z
    ? `<div class="note"><b>${z.comuna}</b> (${z.region}) · ${ape(z) ? `<span style="color:#fbbf24">Área de Protección Especial</span>: ${z.area_astronomica ? `área astronómica ${z.subzona.includes('<100') ? 'a menos de 100 km de un sitio' : 'a 100 km o más'}` : 'protección de biodiversidad'}` : 'Resto del país'}. Fuente: ${z.fuente ?? 'DS 1/2022'}.</div>`
    : '<div class="note">Sondea un punto o dibuja un proyecto para saber qué zona de la norma le toca.</div>';
  // F12 (V5 §7): la ficha legal va plegada; abierta solo si el usuario la pide
  const nDato = REQS.filter((r) => r.input).length;
  return `<details class="cc-norma"><summary class="sec" style="cursor:pointer">Norma lumínica DS 1/2022 · ${REQS.length} requisitos · ${nDato} con dato</summary>${cab}
    <div class="note">Escribe lo que declara el proyecto en los campos y la ficha marca ✓ o ✗; el resto se verifica con el certificado o en terreno.</div>
    <ul class="dsn">${REQS.map((r, i) => `<li data-i="${i}"><span class="ok na">·</span><span><b>${r.tipo}</b> — ${r.texto(z)}<small>${r.art} DS 1/2022 MMA</small>
      ${r.input ? `<label><input data-id="${r.input.id}" type="number" placeholder="${r.input.ph}"> <small style="display:inline">${r.input.unidad}</small></label>` : ''}</span></li>`).join('')}</ul></details>`;
}

export function fichaRefrescar(el: HTMLElement, z?: ZonaNorma) {
  el.querySelectorAll<HTMLElement>('.dsn li').forEach((li) => {
    const r = REQS[Number(li.dataset.i)]; const ok = li.querySelector('.ok')!;
    const inp = li.querySelector<HTMLInputElement>('input');
    if (!r.input || !inp || inp.value === '') { ok.className = 'ok na'; ok.textContent = '·'; return; }
    const v = Number(inp.value);
    const cumple = v <= r.input.max(z);
    ok.className = `ok ${cumple ? 'si' : 'no'}`; ok.textContent = cumple ? '✓' : '✗';
  });
}
