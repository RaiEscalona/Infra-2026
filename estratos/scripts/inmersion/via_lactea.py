"""Convierte milkyway_2020_4k.exr (NASA SVS 4851, lineal half-float) a JPEG sRGB 8-bit.
Estiramiento asinh con punto negro, y verifica orientación (centro galáctico y LMC)."""
import OpenEXR, numpy as np, json, sys
from PIL import Image
from scipy.ndimage import gaussian_filter

src, outdir = sys.argv[1], sys.argv[2]
a = OpenEXR.File(src).channels()['RGB'].pixels.astype(np.float32)  # (2048,4096,3)
H, W = a.shape[:2]
lum = a @ np.array([0.2126, 0.7152, 0.0722], np.float32)

# --- tone map ---
b = float(np.percentile(lum, 20))      # punto negro: fondo del cielo -> negro
w = float(np.percentile(lum, 99.95))   # blanco
s = 0.03                               # suavidad asinh (escala de la rodilla)
x = np.clip(a - b, 0, None)
y = np.arcsinh(x / s) / np.arcsinh((w - b) / s)
y = np.clip(y, 0, 1)
img = (y * 255 + 0.5).astype(np.uint8)
Image.fromarray(img).save(f"{outdir}/via_lactea_4k.jpg", quality=88, optimize=True, progressive=True)
Image.fromarray(img).resize((2048, 1024), Image.LANCZOS).save(f"{outdir}/via_lactea_2k.jpg", quality=88, optimize=True, progressive=True)

# --- orientación ---
def radec_to_px(ra, dec):  # hipótesis SVS: centro = RA 0h, RA crece a la izquierda, arriba = +90
    col = ((0.5 - ra / 360.0) % 1.0) * W
    row = (90.0 - dec) / 180.0 * H
    return col, row

sm = gaussian_filter(lum, 12, mode=('nearest', 'wrap'))
r, c = np.unravel_index(np.argmax(sm), sm.shape)
res = {"tone_map": {"punto_negro_p20": b, "blanco_p99_95": w, "asinh_s": s,
        "formula": "y = asinh(max(x-b,0)/s)/asinh((w-b)/s), por canal RGB lineal, recorte [0,1], 8 bit"},
       "max_global_suavizado_px": [int(c), int(r)],
       "max_global_radec_inferido": [float((0.5 - (c + 0.5) / W) % 1 * 360), float(90 - (r + 0.5) / H * 180)],
       "sgrA_esperado_px": radec_to_px(266.4168, -29.0078)}
# LMC: buscar máximo local en banda dec -60..-80 lejos del plano galáctico
sm2 = gaussian_filter(lum, 6, mode=('nearest', 'wrap'))
r0, r1 = int((90 + 60) / 180 * H), int((90 + 80) / 180 * H)
band = sm2[r0:r1].copy()
ce, re = radec_to_px(80.894, -69.756)
# máximo en ventana amplia ±25° RA alrededor de hipótesis y su espejo (RA creciendo a la derecha)
def peak(col_center):
    half = int(25 / 360 * W)
    cols = np.arange(int(col_center) - half, int(col_center) + half) % W
    sub = band[:, cols]
    rr, cc = np.unravel_index(np.argmax(sub), sub.shape)
    return int(cols[cc]), int(rr + r0), float(sub[rr, cc])
res["lmc_esperado_px"] = [ce, re]
res["lmc_pico_cerca_hipotesis"] = peak(ce)
res["lmc_pico_en_espejo_(RA_a_la_derecha)"] = peak(W - ce)
res["smc_esperado_px"] = radec_to_px(13.187, -72.829)
res["smc_pico"] = peak(radec_to_px(13.187, -72.829)[0])
res["fondo_mediana_8bit"] = float(np.median(img)); res["p99_8bit"] = float(np.percentile(img, 99))
print(json.dumps(res, indent=1))
json.dump(res, open(f"{outdir}/via_lactea_orientacion.json", "w"), indent=1)
