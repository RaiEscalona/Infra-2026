// Edificios procedurales "fotorreales" baratos para la primera persona cuando no hay Google 3D Tiles (R2).
// Reemplazo directo de inmersion/entorno.ts `mallaEdificios`: misma firma, una sola malla (más un hijo con las sombras de
// contacto que comparte los mismos uniforms), mismos uniforms (uNoche, uP, uCielo, uNiebla, uNieblaD, uCrece, uProy, uCalle,
// uFrente, uLado, uCentro) expuestos en `material.uniforms`. Todo el detalle vive en el shader (sin texturas):
// ventanas por piso según uso, marco, antepecho, cortinas, reflejo del cielo, zócalo/vitrinas, cornisa geométrica, balcones,
// materiales por uso (estuco, ladrillo, hormigón, muro cortina), techos a dos aguas en casas, AO de base y de esquinas interiores.
// Iluminación: MeshStandardMaterial (responde a las luces de la escena) + término emisivo con uCielo (escenas sin luces, de noche).
// Uniforms nuevos opcionales: uDia (0..1, reflejo de cielo diurno en vidrios; 0 por defecto = mismo aspecto nocturno que hoy),
// uCieloDia (color del cielo reflejado de día).
import type { Edificio } from '../inmersion/entorno';
import { FRENTE_GLSL } from '../inmersion/entorno';
import { proyLocal } from '../inmersion/motor';
import { ESRI } from '../basemap';

type P2 = [number, number];
const limpio = (r: P2[]) => { const q = r.slice(); if (q.length > 1 && q[0][0] === q[q.length - 1][0] && q[0][1] === q[q.length - 1][1]) q.pop(); return q; };
const areaF = (r: P2[]) => { let A = 0; for (let i = 0; i < r.length; i++) { const [x1, y1] = r[i], [x2, y2] = r[(i + 1) % r.length]; A += x1 * y2 - x2 * y1; } return A / 2; };

/** Desplazamiento a la derecha (exterior) de cada vértice con inglete, limitado para no generar púas. */
function inglete(r: P2[], d: number): P2[] {
  const n = r.length, N: P2[] = [];
  for (let i = 0; i < n; i++) { const [x1, y1] = r[i], [x2, y2] = r[(i + 1) % n]; const L = Math.hypot(x2 - x1, y2 - y1) || 1; N.push([(y2 - y1) / L, -(x2 - x1) / L]); }
  return r.map(([x, y], i) => {
    const a = N[(i + n - 1) % n], b = N[i]; let mx = a[0] + b[0], my = a[1] + b[1]; const ml = Math.hypot(mx, my) || 1; mx /= ml; my /= ml;
    const k = d / Math.max(0.5, mx * b[0] + my * b[1]); return [x + mx * k, y + my * k];
  });
}

/** Rectángulo de área mínima (sobre las direcciones de las aristas): eje largo, centro y medias dimensiones. */
function rectMin(r: P2[]) {
  let best: { A: number; ax: P2; c: P2; hl: number; hw: number } | null = null;
  for (let i = 0; i < r.length; i++) {
    const [x1, y1] = r[i], [x2, y2] = r[(i + 1) % r.length]; const L = Math.hypot(x2 - x1, y2 - y1); if (L < 0.5) continue;
    const ux = (x2 - x1) / L, uy = (y2 - y1) / L;
    let a0 = Infinity, a1 = -Infinity, p0 = Infinity, p1 = -Infinity;
    for (const [x, y] of r) { const a = x * ux + y * uy, p = -x * uy + y * ux; a0 = Math.min(a0, a); a1 = Math.max(a1, a); p0 = Math.min(p0, p); p1 = Math.max(p1, p); }
    const A = (a1 - a0) * (p1 - p0);
    if (!best || A < best.A) {
      const ca = (a0 + a1) / 2, cp = (p0 + p1) / 2; const c: P2 = [ca * ux - cp * uy, ca * uy + cp * ux];
      let ax: P2 = [ux, uy], hl = (a1 - a0) / 2, hw = (p1 - p0) / 2;
      if (hw > hl) { ax = [-uy, ux]; [hl, hw] = [hw, hl]; }
      best = { A, ax, c, hl, hw };
    }
  }
  return best;
}

const GLSL_COMUN = /* glsl */ `
  uniform vec3 uNiebla; uniform float uNieblaD;
  float hash13(vec3 p3) { p3 = fract(p3 * .1031); p3 += dot(p3, p3.zyx + 31.32); return fract((p3.x + p3.y) * p3.z); }
  vec3 niebla(vec3 c, float d) { return mix(c, uNiebla, 1.0 - exp(-d * uNieblaD)); }
`;

const DECL_FRAG = /* glsl */ `
  ${GLSL_COMUN}
  uniform float uNoche, uProy, uDia; uniform vec3 uP, uCielo, uCalle, uCieloDia;
  varying vec3 vF; varying vec4 vE; varying vec4 vQ; varying vec3 vW; varying float vD; varying vec3 vNw;
  ${FRENTE_GLSL}
  vec3 lin(vec3 c) { return pow(c, vec3(2.2)); }
  float caja(vec2 f, vec2 a, vec2 b, vec2 aa) { // 1 dentro del rectángulo [a,b] con borde suave
    return smoothstep(a.x - aa.x, a.x + aa.x, f.x) * smoothstep(b.x + aa.x, b.x - aa.x, f.x) * smoothstep(a.y - aa.y, a.y + aa.y, f.y) * smoothstep(b.y + aa.y, b.y - aa.y, f.y);
  }
  vec3 paleta(float uso, float s, float H) {
    float r = fract(s * 7.13);
    if (uso > 0.5 && uso < 1.5) { // oficinas/comercio: hormigón claro, piedra, gris cálido
      return r < 0.4 ? vec3(0.70, 0.69, 0.66) : (r < 0.7 ? vec3(0.78, 0.74, 0.66) : vec3(0.56, 0.57, 0.58));
    }
    if (uso > 1.5 && uso < 2.5) return r < 0.5 ? vec3(0.62, 0.61, 0.58) : vec3(0.72, 0.70, 0.64); // otros: hormigón
    // residencial / desconocido: estucos claros de Santiago, ladrillo, algún color
    if (r < 0.22) return vec3(0.56, 0.30, 0.22);           // ladrillo
    if (r < 0.40) return vec3(0.88, 0.85, 0.78);           // estuco blanco hueso
    if (r < 0.55) return vec3(0.86, 0.78, 0.62);           // crema
    if (r < 0.66) return vec3(0.80, 0.66, 0.56);           // salmón
    if (r < 0.76) return vec3(0.70, 0.74, 0.72);           // gris verdoso
    if (r < 0.86) return vec3(0.92, 0.88, 0.80);           // blanco
    if (r < 0.93) return vec3(0.84, 0.74, 0.50);           // ocre
    return vec3(0.66, 0.68, 0.74);                          // gris azulado
  }
  // sale: albedo (lineal), rugosidad, metalicidad, emisión
  float pRough, pMetal; vec3 pEmis;
`;

const CUERPO_FRAG = /* glsl */ `
  float bordeFrente = frente(vW);
  float uso = floor(vE.z + 0.5), kind = floor(vE.w + 0.5), s = floor(vF.z * 251.0 + 0.5) / 251.0; // redondeo: sin moteado por interpolación
  float y = vF.y - vE.x, H = vE.y - vE.x;
  vec3 V = normalize(cameraPosition - vW); vec3 Nw = normalize(vNw);
  float ct = abs(dot(Nw, V));
  bool ofi = uso > 0.5 && uso < 1.5;
  // reflejo de cielo (día: degradé cenit-horizonte-suelo; noche: uCielo)
  vec3 R = reflect(-V, Nw);
  vec3 cieloD = mix(uCieloDia * vec3(1.05, 1.0, 0.95), uCieloDia * vec3(0.55, 0.68, 1.0), smoothstep(0.0, 0.6, R.y));
  cieloD = mix(vec3(0.10, 0.09, 0.08), cieloD, smoothstep(-0.15, 0.05, R.y));
  vec3 refl = mix(uCielo * 0.6, cieloD, uDia);
  float fres = 0.06 + 0.9 * pow(1.0 - ct, 4.0);
  vec3 alb; pRough = 0.85; pMetal = 0.0; pEmis = vec3(0.0);
  float vid = 0.0;       // cuánto es vidrio (para el reflejo y la luz nocturna)
  vec3 luzV = vec3(0.0); // luz interior de noche
  float p = uso < 0.5 ? uP.x : (ofi ? uP.y : (uso < 2.5 ? uP.z : mix(uP.x, uP.z, 0.35)));
  if (uProy > 0.5) p = 0.55;
  if (kind > 0.5 && kind < 1.5) {
    // techo plano: membrana / gravilla con manchas
    float r = hash13(vec3(floor(vW.xz * 1.5), s * 11.0));
    alb = lin(fract(s * 3.7) < 0.5 ? vec3(0.50, 0.50, 0.48) : vec3(0.36, 0.36, 0.35)) * (0.9 + 0.12 * r);
    pRough = 0.95;
  } else if (kind > 1.5 && kind < 2.5) {
    // techo a dos aguas: teja (hileras) o zinc (nervios) según el edificio
    vec2 aaR = fwidth(vF.xy);
    if (fract(s * 5.31) < 0.6) {
      float fil = fract(vF.y / 0.11); float tej = fract(vF.x / 0.24 + floor(vF.y / 0.11) * 0.5);
      float lej = smoothstep(0.3, 0.8, aaR.y / 0.11);
      float sh = mix(0.72 + 0.28 * smoothstep(0.0, 0.5, fil) * (0.85 + 0.15 * smoothstep(0.0, 0.15, tej)), 0.88, lej);
      alb = lin(mix(vec3(0.58, 0.27, 0.17), vec3(0.50, 0.32, 0.24), fract(s * 9.1))) * sh;
      pRough = 0.8;
    } else {
      float rib = abs(fract(vF.x / 0.2) - 0.5) * 2.0; float lej = smoothstep(0.3, 0.8, aaR.x / 0.2);
      alb = lin(mix(vec3(0.62, 0.63, 0.64), vec3(0.42, 0.45, 0.48), fract(s * 13.7))) * mix(0.8 + 0.2 * rib, 0.9, lej);
      pRough = 0.45; pMetal = 0.6;
    }
  } else {
    // muros (kind 0) y cornisa (kind 3)
    vec3 base = lin(paleta(uso, s, H));
    float hs = fract(s * 17.31), hs2 = fract(s * 29.7), hs3 = fract(s * 41.9);
    bool ladr = !ofi && uso < 2.5 && fract(s * 7.13) < 0.22 && uso < 0.5;
    alb = base;
    if (ladr) { // hiladas de ladrillo
      vec2 q = vec2(vF.x / 0.29 + floor(vF.y / 0.075) * 0.5, vF.y / 0.075); vec2 aq = fwidth(q);
      float j = (1.0 - smoothstep(0.0, 0.12 + aq.y, fract(q.y))) + (1.0 - smoothstep(0.0, 0.06 + aq.x, fract(q.x)));
      float lej = smoothstep(0.12, 0.4, aq.y);
      alb *= mix(1.0 - 0.35 * clamp(j, 0.0, 1.0) + 0.08 * (hash13(vec3(floor(q), s)) - 0.5), 0.9, lej);
    } else {
      alb *= 0.94 + 0.06 * hash13(vec3(floor(vF.xy * 0.7), s * 5.0)); // manchas suaves de estuco
    }
    if (kind > 2.5) { alb = mix(alb, lin(vec3(0.85, 0.84, 0.80)), 0.45); }
    else if (vF.x >= 0.0) {
      float casa = step(H, 7.5);
      float gf = casa > 0.5 ? 0.0 : (ofi ? 4.2 : 3.0);          // planta baja
      bool cortina = ofi && H > 18.0 && hs < 0.65;
      float fh = ofi ? 3.5 : 2.7;
      float top = H - (casa > 0.5 ? 0.3 : 0.9);
      if (y < gf) {
        // zócalo: piedra oscura; con comercio, vitrinas con letrero
        alb = lin(mix(vec3(0.33, 0.32, 0.31), vec3(0.45, 0.42, 0.38), hs2));
        if (uso > 0.5 && uso < 1.5 || (uso > 2.5 && hs3 < 0.4)) {
          float cw = mix(3.0, 5.5, hs3); vec2 q = vec2(vF.x / cw, y); vec2 aq = vec2(fwidth(q.x), fwidth(y));
          float vit = caja(vec2(fract(q.x), y), vec2(0.04, 0.35), vec2(0.96, gf - 0.85), aq);
          float letrero = caja(vec2(fract(q.x), y), vec2(0.0, gf - 0.75), vec2(1.0, gf - 0.25), aq);
          float rr = hash13(vec3(floor(q.x), 3.0, s * 7.0));
          vec3 colL = rr < 0.33 ? vec3(0.75, 0.15, 0.12) : (rr < 0.6 ? vec3(0.12, 0.25, 0.55) : (rr < 0.8 ? vec3(0.9, 0.75, 0.2) : vec3(0.15, 0.15, 0.16)));
          alb = mix(alb, lin(colL), letrero * 0.85);
          vec3 interior = lin(vec3(0.10, 0.09, 0.08)) * (0.6 + 0.8 * hash13(vec3(floor(q.x), 1.0, s)));
          alb = mix(alb, interior, vit); vid = max(vid, vit);
          luzV += vit * vec3(1.0, 0.80, 0.58) * (0.10 + 0.18 * rr) * (0.75 + 0.25 * smoothstep(0.3, gf - 0.85, y)) * step(rr, 0.85) * uNoche;
          luzV += letrero * lin(colL) * 0.25 * uNoche * step(0.5, rr);
        } else {
          // acceso y rejas: banda de puertas oscuras cada tanto
          float cw = mix(5.0, 9.0, hs3); vec2 q = vec2(vF.x / cw, y); vec2 aq = vec2(fwidth(q.x), fwidth(y));
          float pu = caja(vec2(fract(q.x), y), vec2(0.42, 0.0), vec2(0.58, 2.3), aq);
          float ven = caja(vec2(fract(q.x), y), vec2(0.1, 1.0), vec2(0.3, 2.2), aq) + caja(vec2(fract(q.x), y), vec2(0.7, 1.0), vec2(0.9, 2.2), aq);
          alb = mix(alb, lin(vec3(0.16, 0.13, 0.11)), pu);
          alb = mix(alb, lin(vec3(0.06, 0.07, 0.08)), ven * 0.9); vid = max(vid, ven * 0.6);
          luzV += ven * vec3(1.0, 0.7, 0.4) * 0.4 * step(hash13(vec3(floor(q.x), 2.0, s)), p) * uNoche;
        }
        alb *= 0.92 + 0.08 * smoothstep(gf - 0.3, gf, y);
        // línea de losa sobre el zócalo
        alb = mix(alb, lin(vec3(0.80, 0.79, 0.76)), (1.0 - smoothstep(0.0, 0.18, abs(y - gf + 0.1))) * step(1.0, gf));
      } else if (y < top) {
        float yy = y - gf; float fl = floor(yy / fh); float fy = fract(yy / fh);
        float cw = cortina ? 1.5 : (ofi ? mix(1.6, 2.2, hs2) : mix(2.6, 3.6, hs2));
        float qx = vF.x / cw; float cx = floor(qx), fx = fract(qx);
        vec2 aa = vec2(fwidth(qx), fwidth(yy / fh)) * 1.2;
        float lejos = smoothstep(0.30, 0.8, max(aa.x, aa.y));
        float r = hash13(vec3(cx, fl, s * 97.0)), r2 = hash13(vec3(fl + 7.3, cx, s * 53.0));
        vec3 tono = r2 < 0.55 ? vec3(1.0, 0.70, 0.38) : (r2 < 0.85 ? vec3(1.0, 0.84, 0.62) : vec3(0.80, 0.88, 1.0));
        if (ofi) tono = mix(tono, vec3(0.86, 0.92, 1.0), 0.6);
        float lit = step(r, p);
        float inten = (0.30 + 0.55 * hash13(vec3(cx * 1.3, fl, s * 31.0 + 3.1))) * uNoche * lit;
        vec3 interiorV = lin(vec3(0.05, 0.055, 0.06)) * (0.6 + 0.8 * hash13(vec3(cx, fl, s * 3.0)));
        vec3 marcoC = lin(fract(s * 61.0) < 0.6 ? vec3(0.86, 0.86, 0.84) : vec3(0.22, 0.22, 0.23));
        float ven = 0.0, marco = 0.0;
        if (cortina) {
          // muro cortina: vidrio de visión + antepecho opaco (spandrel) + montantes
          float sp = 1.0 - smoothstep(0.24 - aa.y, 0.24 + aa.y, fy);
          float mx = 1.0 - smoothstep(0.03, 0.03 + aa.x * 2.0, min(fx, 1.0 - fx));
          float my = 1.0 - smoothstep(0.015, 0.015 + aa.y * 2.0, min(fy, 1.0 - fy));
          vec3 vidC = lin(mix(vec3(0.20, 0.28, 0.32), vec3(0.24, 0.26, 0.30), hs3));
          alb = mix(vidC * 0.6, lin(vec3(0.16, 0.18, 0.20)), sp);
          alb = mix(alb, lin(vec3(0.55, 0.57, 0.6)), max(mx, my));
          ven = (1.0 - sp) * (1.0 - max(mx, my)); vid = max(sp * 0.7, ven); pMetal = 0.2 * (1.0 - max(mx, my));
          alb = mix(alb, interiorV * 0.7 + vidC * 0.25, ven * 0.5);
          luzV += ven * tono * inten * 0.6;
          pRough = 0.15 + 0.5 * max(mx, my);
          alb = mix(alb, vidC * 0.55 + lin(vec3(0.05)) , lejos * 0.7);
        } else {
          float wfr = ofi ? mix(0.6, 0.78, hs3) : mix(0.42, 0.62, hs3);
          float x0 = 0.5 - wfr / 2.0, x1 = 0.5 + wfr / 2.0;
          float y0 = ofi ? 0.28 : 0.33, y1 = ofi ? 0.88 : 0.86;
          vec2 f = vec2(fx, fy);
          float caj = caja(f, vec2(x0, y0), vec2(x1, y1), aa);
          float mw = 0.07 / cw, mh = 0.07 / fh;
          float dentro = caja(f, vec2(x0 + mw, y0 + mh), vec2(x1 - mw, y1 - mh), aa);
          marco = caj - dentro;
          // montante central y travesaño (ventana de dos hojas)
          float mont = (1.0 - smoothstep(0.0, mw * 0.6 + aa.x, abs(fx - 0.5))) * dentro;
          float trav = (1.0 - smoothstep(0.0, mh * 0.6 + aa.y, abs(fy - mix(y0, y1, 0.72)))) * dentro * step(0.5, fract(s * 23.0));
          ven = dentro * (1.0 - max(mont, trav)); marco = max(marco, max(mont, trav));
          // cortina interior: tela clara arriba en algunas ventanas
          float cort = step(0.55, hash13(vec3(cx, fl, s * 7.7))) * smoothstep(y1 - (y1 - y0) * mix(0.2, 0.6, r2) - aa.y, y1 - (y1 - y0) * mix(0.2, 0.6, r2) + aa.y, fy);
          vec3 vidrio = mix(interiorV, lin(vec3(0.62, 0.58, 0.50)) * 0.5, cort);
          // jamba: sombra del vano en el borde superior y lateral (profundidad)
          float jam = smoothstep(y1 - mh - 0.08, y1 - mh, fy) * dentro;
          alb = mix(alb, vidrio * (1.0 - 0.35 * jam), ven);
          alb = mix(alb, marcoC, marco);
          // antepecho/alféizar bajo la ventana
          float alf = caja(f, vec2(x0 - 0.04, y0 - 0.05), vec2(x1 + 0.04, y0 - 0.005), aa);
          alb = mix(alb, lin(vec3(0.82, 0.81, 0.78)), alf);
          alb *= 1.0 - 0.25 * caja(f, vec2(x0 - 0.03, y0 - 0.12), vec2(x1 + 0.03, y0 - 0.05), aa); // sombra del alféizar
          vid = max(vid, ven);
          luzV += ven * tono * inten * mix(1.0, 0.55, cort) * (0.75 + 0.25 * smoothstep(y0, y1, fy));
          pRough = mix(pRough, 0.08, ven);
          // balcones en residencial de >= 4 pisos: losa clara, sombra bajo la losa y baranda
          if (!ofi && H >= 11.0 && hs < 0.6 && fl >= 0.0) {
            float bcol = step(0.35, hash13(vec3(cx, 0.0, s * 5.0)));
            float ancho = caja(vec2(fx, 0.5), vec2(x0 - 0.12, 0.0), vec2(x1 + 0.12, 1.0), aa);
            float losa = (1.0 - smoothstep(0.0, 0.065 + aa.y, abs(fy - 0.03))) ;
            float bar = smoothstep(0.03 - aa.y, 0.03 + aa.y, fy) * (1.0 - smoothstep(0.38 - aa.y, 0.38 + aa.y, fy));
            float barrotes = 1.0 - smoothstep(0.0, 0.15 + aa.x * 8.0, abs(fract(fx * cw / 0.12) - 0.5) * 2.0 - 0.6);
            float b1 = bcol * ancho;
            alb *= 1.0 - 0.45 * b1 * (1.0 - smoothstep(0.0, 0.16, 1.0 - fy)) ;          // sombra de la losa del piso de arriba
            alb = mix(alb, lin(vec3(0.20, 0.21, 0.22)), b1 * bar * mix(0.35, 0.8, barrotes) * (1.0 - lejos));
            alb = mix(alb, lin(vec3(0.86, 0.85, 0.82)), b1 * losa);
          } else if (!ofi && H >= 8.0) {
            // línea de losa entre pisos
            alb *= 1.0 - 0.10 * (1.0 - smoothstep(0.0, 0.03 + aa.y, fy));
          } else if (ofi) {
            alb = mix(alb, lin(vec3(0.62, 0.62, 0.60)), (1.0 - smoothstep(0.0, 0.05 + aa.y, fy)) * 0.5);
          }
          // promedio lejano (sin muaré)
          float pv = wfr * (y1 - y0);
          vec3 prom = mix(base, mix(interiorV, lin(vec3(0.5)) * 0.5, 0.3), pv);
          alb = mix(alb, prom, lejos); vid = mix(vid, pv, lejos);
          luzV = mix(luzV, tono * 0.6 * uNoche * p * pv, lejos);
        }
      } else if (y < H) {
        // banda de remate / cornisa pintada y sombra bajo ella
        alb = mix(alb, lin(vec3(0.84, 0.83, 0.79)), 0.35);
        alb *= 1.0 - 0.3 * (1.0 - smoothstep(0.0, 0.25, y - top));
      }
      // AO: base del muro (1,5 m) y esquinas interiores
      float ao = mix(0.55, 1.0, smoothstep(0.0, 1.5, vF.y));
      float dE = 1e3; if (vQ.z > 0.5) dE = min(dE, vQ.x); if (vQ.w > 0.5) dE = min(dE, vQ.y - vQ.x);
      ao *= mix(0.55, 1.0, smoothstep(0.0, 1.4, dE));
      alb *= ao;
    }
  }
  if (uProy > 0.5) alb = mix(alb, lin(vec3(0.78, 0.74, 0.92)), 0.35);
  diffuseColor.rgb = alb;
  // emisión: ambiente del cielo (escenas sin luces), reflejo del cielo en vidrios, luz interior, ámbar de calle
  pEmis = alb * uCielo * (0.25 + 0.6 * max(Nw.y, 0.0));
  pEmis += refl * fres * vid * (kind < 0.5 ? 1.0 : 0.0);
  pEmis += refl * 0.25 * (kind > 1.5 && kind < 2.5 ? pMetal : 0.0) * pow(1.0 - ct, 3.0);
  pEmis += luzV * smoothstep(0.04, 0.45, ct);
  pEmis += uCalle * exp(-vF.y / 9.0) * (0.6 + 0.4 * (1.0 - abs(Nw.y))) * 2.0 * alb;
  if (uProy > 0.5) pEmis += vec3(0.05, 0.04, 0.09);
  pEmis += vec3(0.65, 0.55, 1.0) * bordeFrente;
`;

/** Ordena un triángulo para que su cara frontal (antihoraria) mire hacia la normal n. */
function orient(t: number[][], n: number[]) {
  const [a, b, c] = t; const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
  const cr = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
  return cr[0] * n[0] + cr[1] * n[1] + cr[2] * n[2] >= 0 ? [a, b, c] : [a, c, b];
}

/** Malla fusionada de muros y techos con fachadas procedurales detalladas (reemplazo directo de `mallaEdificios`). */
export function mallaEdificiosPro(THREE: any, eds: Edificio[], opc: { proyecto?: boolean } = {}) {
  const pos: number[] = [], nor: number[] = [], fa: number[] = [], ae: number[] = [], aq: number[] = [];
  const sPos: number[] = [], sA: number[] = [];
  const push = (p: number[], n: number[], f: number[], e: number[], q: number[]) => { pos.push(p[0], p[1], p[2]); nor.push(n[0], n[1], n[2]); fa.push(f[0], f[1], f[2]); ae.push(e[0], e[1], e[2], e[3]); aq.push(q[0], q[1], q[2], q[3]); };
  let seed = 0;
  for (const e of eds) {
    seed = (seed + 0.618034) % 1;
    let ring = limpio(e.ring as P2[]);
    if (ring.length < 3 || Math.abs(areaF(ring)) < 1) continue;
    if (areaF(ring) < 0) ring = ring.reverse();
    const holes = (e.holes ?? []).map((r) => limpio(r as P2[])).filter((r) => r.length >= 3 && Math.abs(areaF(r)) > 1).map((r) => (areaF(r) > 0 ? r.reverse() : r));
    const b = e.base, h = e.h, s = Math.round(seed * 251) / 251, H = h - b;
    const usoM = opc.proyecto ? 1 : e.uso;
    const B = e.borde;
    const enBorde = (x1: number, y1: number, x2: number, y2: number) => !!B && (
      (Math.abs(x1 - B[0]) < 0.15 && Math.abs(x2 - B[0]) < 0.15) || (Math.abs(x1 - B[2]) < 0.15 && Math.abs(x2 - B[2]) < 0.15) ||
      (Math.abs(y1 - B[1]) < 0.15 && Math.abs(y2 - B[1]) < 0.15) || (Math.abs(y1 - B[3]) < 0.15 && Math.abs(y2 - B[3]) < 0.15));
    const area = Math.abs(areaF(ring));
    const rm = !holes.length && H <= 7 && area < 250 && b < 0.5 ? rectMin(ring) : null;
    const dosAguas = !!rm && area / rm.A > 0.82 && rm.hw > 1.5;
    const conCornisa = !dosAguas && H >= 8;
    const corn = 0.28, cH = 0.45;
    for (const r of [ring, ...holes]) {
      const n = r.length; let u = 0;
      const giro = (i: number) => { const a = r[(i + n - 1) % n], c = r[i], d = r[(i + 1) % n]; return (c[0] - a[0]) * (d[1] - c[1]) - (c[1] - a[1]) * (d[0] - c[0]); };
      const off = conCornisa ? inglete(r, corn) : null;
      const offS = b < 0.5 ? inglete(r, 2.2) : null;
      for (let i = 0; i < n; i++) {
        const [x1, y1] = r[i], [x2, y2] = r[(i + 1) % n];
        const L = Math.hypot(x2 - x1, y2 - y1); if (L < 0.05) continue;
        if (enBorde(x1, y1, x2, y2)) { u += L; continue; }
        const nx = (y2 - y1) / L, ny = -(x2 - x1) / L, N = [nx, 0, -ny];
        const c0 = giro(i) < -1e-6 ? 1 : 0, c1 = giro((i + 1) % n) < -1e-6 ? 1 : 0;
        const P = [[x1, b, -y1], [x2, b, -y2], [x2, h, -y2], [x1, b, -y1], [x2, h, -y2], [x1, h, -y1]];
        const U = [[u, b, 0], [u + L, b, L], [u + L, h, L], [u, b, 0], [u + L, h, L], [u, h, 0]];
        for (let k = 0; k < 6; k++) push(P[k], N, [U[k][0], U[k][1], s], [b, h, usoM, 0], [U[k][2], L, c0, c1]);
        if (off) { // cornisa: frente, cara inferior y cara superior
          const [ox1, oy1] = off[i], [ox2, oy2] = off[(i + 1) % n];
          const ya = h - cH, yb = h + 0.06;
          const F = [[ox1, ya, -oy1], [ox2, ya, -oy2], [ox2, yb, -oy2], [ox1, ya, -oy1], [ox2, yb, -oy2], [ox1, yb, -oy1]];
          for (const p of F) push(p, N, [-1, p[1], s], [b, h, usoM, 3], [0, L, 0, 0]);
          const D = [[x1, ya, -y1], [ox2, ya, -oy2], [ox1, ya, -oy1], [x1, ya, -y1], [x2, ya, -y2], [ox2, ya, -oy2]];
          for (const p of [...orient(D.slice(0, 3), [0, -1, 0]), ...orient(D.slice(3), [0, -1, 0])]) push(p, [0, -1, 0], [-1, p[1], s], [b, h, usoM, 3], [0, L, 0, 0]);
          const T = [[x1, yb, -y1], [ox1, yb, -oy1], [ox2, yb, -oy2], [x1, yb, -y1], [ox2, yb, -oy2], [x2, yb, -y2]];
          for (const p of [...orient(T.slice(0, 3), [0, 1, 0]), ...orient(T.slice(3), [0, 1, 0])]) push(p, [0, 1, 0], [-1, p[1], s], [b, h, usoM, 3], [0, L, 0, 0]);
        }
        if (offS && r === ring) { // sombra de contacto: franja con alfa que se desvanece hacia afuera
          const [sx1, sy1] = offS[i], [sx2, sy2] = offS[(i + 1) % n];
          const Q = [[x1, -y1, 1], [sx1, -sy1, 0], [sx2, -sy2, 0], [x1, -y1, 1], [sx2, -sy2, 0], [x2, -y2, 1]];
          for (const q of [...orient(Q.slice(0, 3).map((v) => [v[0], 0, v[1], v[2]]), [0, 1, 0]), ...orient(Q.slice(3).map((v) => [v[0], 0, v[1], v[2]]), [0, 1, 0])]) { sPos.push(q[0], 0.035, q[2]); sA.push(q[3]); }
        }
        u += L;
      }
    }
    if (dosAguas && rm) {
      const [ax, ay] = rm.ax, px = -ay, py = ax, [cx, cy] = rm.c, ov = 0.35;
      const hr = h + Math.min(2.4, 0.36 * rm.hw);
      const pt = (a: number, p: number, yy: number) => [cx + ax * a + px * p, yy, -(cy + ay * a + py * p)];
      const hl = rm.hl, hw = rm.hw;
      for (const sg of [1, -1]) {
        // normal del faldón: hacia afuera (±p) y arriba
        const dp = hw + ov, dh = hr - h + ov * (hr - h) / hw, ln = Math.hypot(dp, dh);
        const Nn = [sg * px * dh / ln, dp / ln, -(sg * py * dh / ln)];
        const yE = h - ov * (hr - h) / hw;
        const A = pt(-hl - ov, sg * dp, yE), Bq = pt(hl + ov, sg * dp, yE), C = pt(hl + ov, 0, hr), D = pt(-hl - ov, 0, hr);
        const quad = [...orient([A, Bq, C], Nn), ...orient([A, C, D], Nn)];
        // vF.x = coordenada a lo largo de la cumbrera, vF.y = altura (hileras de teja)
        for (const p of quad) { const aC = (p[0] - cx) * ax + (-p[2] - cy) * ay; push(p, Nn, [aC, p[1], s], [b, h, e.uso, 2], [0, 1, 0, 0]); }
      }
      for (const sg of [1, -1]) { // frontones (mismo material del muro, sin ventanas sobre h)
        const T = [pt(sg * hl, -hw, h), pt(sg * hl, hw, h), pt(sg * hl, 0, hr)];
        const Nn = [sg * ax, 0, -sg * ay];
        const tri = orient(T, Nn);
        for (const p of tri) push(p, Nn, [0, p[1], s], [b, h, usoM, 0], [5, 10, 0, 0]);
      }
    } else {
      try {
        const V = (r: P2[]) => r.map(([x, y]) => new THREE.Vector2(x, y));
        const tri = THREE.ShapeUtils.triangulateShape(V(ring), holes.map(V));
        const todos = [...ring, ...holes.flat()];
        for (const t of tri) {
          const [p0, p1, p2] = t.map((k: number) => todos[k]);
          const cw = (p1[0] - p0[0]) * (p2[1] - p0[1]) - (p1[1] - p0[1]) * (p2[0] - p0[0]) < 0;
          for (const q of cw ? [p0, p2, p1] : [p0, p1, p2]) push([q[0], h, -q[1]], [0, 1, 0], [-1, h, s], [b, h, e.uso, 1], [0, 1, 0, 0]);
        }
      } catch { /* techo degenerado */ }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('aF', new THREE.Float32BufferAttribute(fa, 3));
  g.setAttribute('aE', new THREE.Float32BufferAttribute(ae, 4));
  g.setAttribute('aQ', new THREE.Float32BufferAttribute(aq, 4));
  const uniforms: Record<string, { value: any }> = {
    uNoche: { value: 0 }, uP: { value: new THREE.Vector3(0.3, 0.1, 0.05) }, uCielo: { value: new THREE.Color(0x1a1410) },
    uNiebla: { value: new THREE.Color(0x0b0a0c) }, uNieblaD: { value: 0.0012 }, uCrece: { value: 1 }, uProy: { value: opc.proyecto ? 1 : 0 }, uCalle: { value: new THREE.Color(0, 0, 0) },
    uFrente: { value: 0 }, uLado: { value: 0 }, uCentro: { value: new THREE.Vector2(0, 0) },
    uDia: { value: 0 }, uCieloDia: { value: new THREE.Color(0.55, 0.68, 0.85) },
  };
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85, metalness: 0 });
  mat.fog = false;
  mat.onBeforeCompile = (sh: any) => {
    Object.assign(sh.uniforms, uniforms);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>
        attribute vec3 aF; attribute vec4 aE; attribute vec4 aQ; uniform float uCrece;
        varying vec3 vF; varying vec4 vE; varying vec4 vQ; varying vec3 vW; varying float vD; varying vec3 vNw;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        transformed.y *= uCrece;
        vF = vec3(aF.x, aF.y * uCrece, aF.z); vE = vec4(aE.x * uCrece, aE.y * uCrece, aE.z, aE.w); vQ = aQ;
        vW = (modelMatrix * vec4(transformed, 1.0)).xyz; vNw = normalize(mat3(modelMatrix) * normal);`)
      .replace('#include <project_vertex>', `#include <project_vertex>
        vD = length(mvPosition.xyz);`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>\n${DECL_FRAG}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n${CUERPO_FRAG}`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = pRough;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = pMetal;')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance = pEmis;')
      .replace('#include <tonemapping_fragment>', 'gl_FragColor.rgb = niebla(gl_FragColor.rgb, vD);\n#include <tonemapping_fragment>');
  };
  mat.customProgramCacheKey = () => 'fotorreal-procedural-v1';
  (mat as any).uniforms = uniforms; // los consumidores leen material.uniforms (uP, uNoche, uFrente...)
  const m = new THREE.Mesh(g, mat);
  m.frustumCulled = false;
  // sombras de contacto: hijo transparente que comparte uFrente/uLado/uCentro/uCrece
  if (sPos.length) {
    const gs = new THREE.BufferGeometry();
    gs.setAttribute('position', new THREE.Float32BufferAttribute(sPos, 3));
    gs.setAttribute('aA', new THREE.Float32BufferAttribute(sA, 1));
    const ms = new THREE.ShaderMaterial({
      uniforms,
      vertexShader: /* glsl */ `attribute float aA; varying float vA; varying vec3 vW; varying float vD;
        void main(){ vA = aA; vW = (modelMatrix * vec4(position, 1.0)).xyz; vec4 mv = modelViewMatrix * vec4(position, 1.0); vD = length(mv.xyz); gl_Position = projectionMatrix * mv; }`,
      fragmentShader: /* glsl */ `uniform float uCrece; varying float vA; varying vec3 vW; varying float vD;
        ${FRENTE_GLSL}
        void main(){ frente(vW); float a = vA * vA * 0.5 * clamp(uCrece, 0.0, 1.0) * (1.0 - smoothstep(250.0, 600.0, vD)); if (a < 0.004) discard; gl_FragColor = vec4(0.0, 0.0, 0.0, a); }`,
      transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    });
    const sm = new THREE.Mesh(gs, ms); sm.frustumCulled = false; sm.renderOrder = 1;
    m.add(sm);
  }
  return m;
}

// ---------------------------------------------------------------- suelo con imagen satelital (misma fuente que el mapa: Esri World Imagery)
const lon2x = (lon: number, z: number) => ((lon + 180) / 360) * 2 ** z;
const lat2y = (lat: number, z: number) => ((1 - Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360)) / Math.PI) / 2) * 2 ** z;
const x2lon = (x: number, z: number) => (x / 2 ** z) * 360 - 180;
const y2lat = (y: number, z: number) => { const n = Math.PI - (2 * Math.PI * y) / 2 ** z; return (180 / Math.PI) * Math.atan(Math.sinh(n)); };

function imgTesela(url: string, ms = 10000): Promise<HTMLImageElement | null> {
  return new Promise((res) => {
    const img = new Image(); img.crossOrigin = 'anonymous';
    const t = setTimeout(() => { img.src = ''; res(null); }, ms);
    img.onload = () => { clearTimeout(t); res(img); }; img.onerror = () => { clearTimeout(t); res(null); };
    img.src = url;
  });
}

/**
 * Plano del suelo (x este, y arriba, z −norte; origen en lon/lat) con las teselas satelitales z18 (o z17 si no caben en 16)
 * que cubren `radio_m`. Si fallan las teselas (red/CORS) queda de color tierra. userData.ok indica si cargó la imagen.
 */
export async function sueloSatelital(THREE: any, lon: number, lat: number, radio_m: number) {
  const pj = proyLocal(lon, lat);
  const [lo0, la0] = pj.ll(-radio_m, -radio_m), [lo1, la1] = pj.ll(radio_m, radio_m);
  let z = 18, X0 = 0, X1 = 0, Y0 = 0, Y1 = 0;
  for (; z >= 15; z--) {
    X0 = Math.floor(lon2x(lo0, z)); X1 = Math.floor(lon2x(lo1, z)); Y0 = Math.floor(lat2y(la1, z)); Y1 = Math.floor(lat2y(la0, z));
    if ((X1 - X0 + 1) * (Y1 - Y0 + 1) <= 16) break;
  }
  const nx = X1 - X0 + 1, ny = Y1 - Y0 + 1;
  const cv = document.createElement('canvas'); cv.width = nx * 256; cv.height = ny * 256;
  const cx = cv.getContext('2d')!; cx.fillStyle = '#7a7466'; cx.fillRect(0, 0, cv.width, cv.height);
  const imgs = await Promise.all(Array.from({ length: nx * ny }, (_, i) => {
    const x = X0 + (i % nx), y = Y0 + Math.floor(i / nx);
    const url = ESRI.replace('{z}', String(z)).replace('{x}', String(x)).replace('{y}', String(y));
    return imgTesela(url).then((im) => im ?? imgTesela(url + '?r=1')).then((im) => ({ im, i: i % nx, j: Math.floor(i / nx) }));
  }));
  let ok = 0;
  for (const { im, i, j } of imgs) if (im) { cx.drawImage(im, i * 256, j * 256); ok++; }
  // esquinas del mosaico en metros locales
  const [xa, ya] = pj.xy(x2lon(X0, z), y2lat(Y1 + 1, z)), [xb, yb] = pj.xy(x2lon(X1 + 1, z), y2lat(Y0, z));
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([xa, 0, -ya, xb, 0, -ya, xb, 0, -yb, xa, 0, -yb], 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  let mat: any;
  try {
    if (!ok) throw new Error('sin teselas');
    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace; tex.generateMipmaps = true; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.anisotropy = 16;
    mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.95, metalness: 0 });
    cx.getImageData(0, 0, 1, 1); // lanza si el canvas quedó contaminado (CORS)
  } catch {
    mat = new THREE.MeshStandardMaterial({ color: 0x7a7466, roughness: 1, metalness: 0 }); ok = 0;
  }
  const m = new THREE.Mesh(g, mat); m.position.y = -0.01; m.receiveShadow = true;
  m.userData = { ok: ok > 0, teselas: ok, z, fuente: 'Esri World Imagery' };
  return m;
}
