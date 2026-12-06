# Textura Vía Láctea (via_lactea_4k.jpg, via_lactea_2k.jpg)

- Fuente: NASA SVS 4851 "Deep Star Maps 2020", archivo `milkyway_2020_4k.exr` (coordenadas celestes, no `_gal`)
  https://svs.gsfc.nasa.gov/4851 — https://svs.gsfc.nasa.gov/vis/a000000/a004800/a004851/milkyway_2020_4k.exr
- Crédito: NASA/Goddard Space Flight Center Scientific Visualization Studio. Datos Gaia DR2: ESA/Gaia/DPAC.
  Además Hipparcos-2 y Tycho-2.
- Licencia: dominio público (material NASA SVS); se pide mantener el crédito.

## Conversión (scripts/inmersion/via_lactea.py)
1. EXR half-float lineal RGB 4096x2048 (máx 1.0, mediana 0.0136).
2. Punto negro b = percentil 20 de la luminancia (0.0048); blanco w = percentil 99.95 (0.487).
3. Estiramiento asinh por canal: y = asinh(max(x−b,0)/0.03) / asinh((w−b)/0.03), recorte [0,1], 8 bit
   (la curva asinh hace de transferencia perceptual; no se aplica gamma sRGB adicional).
4. JPEG calidad 88 progresivo: 4k (2.8 MB) y 2k (Lanczos, 0.5 MB). Mediana del fondo 21/255.

## Orientación (verificada)
- Plate carrée (equirectangular), ICRF/J2000 RA/Dec. Arriba = Dec +90, abajo = Dec −90.
- Centro de la imagen = RA 0h; RA CRECE HACIA LA IZQUIERDA (vista desde dentro de la esfera).
- Coordenada de pixel (borde, 0..W): x = ((0.5 − RA/360) mod 1)·W ; y = (90 − Dec)/180·H.
  4k: RA 0 en x=2048, RA 90° en x=1024, RA 180° en los bordes x=0/4096, RA 270° en x=3072.
  En UV: u = 0.5 − RA/360 (mod 1), v = (90 − Dec)/180 desde arriba.
- Comprobación en 4k: LMC esperada (1128, 1818) → pico medido (1139, 1815); SMC esperada (1898, 1853) → (1900, 1854);
  Sgr A* esperado (3113, 1354) → máximo del bulbo suavizado (3060, 1351) ≈ RA 271°, Dec −28.8°
  (el núcleo exacto está tapado por polvo; el brillo máximo es la nube estelar de Sagitario, a ~5°).
