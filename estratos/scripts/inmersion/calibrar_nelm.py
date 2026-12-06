"""Calibra NELM = f(SQM) con observaciones Globe at Night (Chile) que traen ambas medidas.
Uso: uv run --with numpy --with scipy python calibrar_nelm.py <globeatnight_chile.geojson> <salida.json>"""
import json, sys
import numpy as np
from scipy import stats, optimize

gj, out = sys.argv[1], sys.argv[2]
P = [f["properties"] for f in json.load(open(gj))["features"]]

def nelm_schaefer(sqm, c=7.93, k=4.316):
    # Fórmula usada por Unihedron (derivada de Schaefer 1990): NELM = 7.93 - 5 log10(10^(4.316 - SQM/5) + 1)
    return c - 5 * np.log10(10 ** (k - sqm / 5) + 1)

rows = [(p["sqm_mag_arcsec2"], p["mag_limite"], p["fecha"][:4]) for p in P
        if p.get("sqm_mag_arcsec2") is not None and p.get("mag_limite") is not None]
n_crudo = len(rows)
# filtros: GaN usa -9999/-999 para "sin dato / nublado"; 0 = no se vio la constelación (nubes/luna) -> fuera.
# SQM físicamente plausible 15..22.5 (cielo natural ~21.6-22.0; <15 = error de entrada).
rows = [(s, m, y) for s, m, y in rows if 1 <= m <= 7 and 15 <= s <= 22.5]
sqm = np.array([r[0] for r in rows], float); mag = np.array([r[1] for r in rows], float)
n = len(sqm)

pred = nelm_schaefer(sqm)
res = mag - pred
rho, p_rho = stats.spearmanr(sqm, mag)
q1, q3 = np.percentile(res, [25, 75])

# Ajuste robusto (pérdida L1 suave) de c (desplazamiento) con k fijo, y de (c,k) libres.
def fit(free_k):
    def r(th):
        c = th[0]; k = th[1] if free_k else 4.316
        return mag - nelm_schaefer(sqm, c, k)
    th0 = [7.93, 4.316] if free_k else [7.93]
    sol = optimize.least_squares(r, th0, loss="soft_l1", f_scale=0.5)
    rr = r(sol.x); a, b = np.percentile(rr, [25, 75])
    return sol.x.tolist(), float(np.median(rr)), [float(a), float(b)]
c_only, med_c, iqr_c = fit(False)
ck, med_ck, iqr_ck = fit(True)

# medianas por bin de SQM (para ver la forma)
bins = [15, 17, 18, 19, 20, 20.5, 21, 21.5, 22.5]
tabla = []
for lo, hi in zip(bins[:-1], bins[1:]):
    msk = (sqm >= lo) & (sqm < hi)
    if msk.sum():
        tabla.append({"sqm": [lo, hi], "n": int(msk.sum()), "nelm_obs_mediana": float(np.median(mag[msk])),
                      "nelm_obs_iqr": np.percentile(mag[msk], [25, 75]).tolist(),
                      "nelm_formula_en_mediana_sqm": round(float(nelm_schaefer(np.median(sqm[msk]))), 2)})

r = {
    "formula": "NELM = 7.93 - 5*log10(10^(4.316 - SQM/5) + 1)",
    "params": {"c": 7.93, "k": 4.316,
               "ajuste_offset_c_k_fijo": {"c": round(c_only[0], 3), "mediana_residuo": med_c, "iqr_residuo": iqr_c},
               "ajuste_c_k_libres": {"c": round(ck[0], 3), "k": round(ck[1], 3), "mediana_residuo": med_ck, "iqr_residuo": iqr_ck}},
    "n": n, "n_con_ambos_crudo": n_crudo,
    "mediana_residuo": float(np.median(res)), "iqr_residuo": [float(q1), float(q3)],
    "mae": float(np.mean(np.abs(res))),
    "spearman": float(rho), "spearman_p": float(p_rho),
    "por_bin_sqm": tabla,
    "anios": sorted(set(r[2] for r in rows))[:1] + sorted(set(r[2] for r in rows))[-1:],
    "metodo": "Observaciones Globe at Night Chile con mag_limite (carta de estrellas, entero 1-7) y SQM informado en el mismo reporte; residuo = mag_limite - formula(SQM); ajuste robusto soft_l1 de la forma de Schaefer/Unihedron.",
}
print(json.dumps(r, indent=1, ensure_ascii=False))
json.dump(r, open(out, "w"), indent=1, ensure_ascii=False)

# ---------------------------------------------------------------------------
# 2) Chequeo de circularidad: ¿mag_limite en reportes con SQM es una tabla de SQM?
umbrales = {}
for m in range(1, 8):
    s = sqm[mag == m]
    if len(s): umbrales[m] = [float(s.min()), float(s.max())]
solapes = sum(1 for m in range(1, 7) if m in umbrales and m + 1 in umbrales and umbrales[m][1] >= umbrales[m + 1][0])
circular = solapes == 0

# 3) Validación independiente: observaciones solo a ojo (sin SQM) vs SQM medidos a <= 2 km (cualquier año).
ojo = [(f["geometry"]["coordinates"], f["properties"]) for f in json.load(open(gj))["features"]
       if f["properties"].get("sqm_mag_arcsec2") is None and 1 <= (f["properties"].get("mag_limite") or -1) <= 7]
sq = [(f["geometry"]["coordinates"], f["properties"]) for f in json.load(open(gj))["features"]
      if f["properties"].get("sqm_mag_arcsec2") is not None and 15 <= f["properties"]["sqm_mag_arcsec2"] <= 22.5]
lo_s = np.radians([c[0] for c, _ in sq]); la_s = np.radians([c[1] for c, _ in sq])
v_s = np.array([p["sqm_mag_arcsec2"] for _, p in sq])
pares = []
for (lon, lat), p in ojo:
    lo, la = np.radians(lon), np.radians(lat)
    d = 6371 * 2 * np.arcsin(np.sqrt(np.sin((la_s - la) / 2) ** 2 + np.cos(la) * np.cos(la_s) * np.sin((lo_s - lo) / 2) ** 2))
    m = d <= 2.0
    if m.sum() >= 1:
        pares.append((float(np.median(v_s[m])), p["mag_limite"]))
pares = np.array(pares) if pares else np.zeros((0, 2))
val = {"n_pares": int(len(pares))}
if len(pares) >= 20:
    rr = pares[:, 1] - nelm_schaefer(pares[:, 0])
    rho2, p2 = stats.spearmanr(pares[:, 0], pares[:, 1])
    val.update({"mediana_residuo": float(np.median(rr)), "iqr_residuo": np.percentile(rr, [25, 75]).tolist(),
                "spearman": float(rho2), "spearman_p": float(p2),
                "por_bin_sqm": [{"sqm": [a, b], "n": int(((pares[:, 0] >= a) & (pares[:, 0] < b)).sum()),
                                 "nelm_ojo_mediana": float(np.median(pares[(pares[:, 0] >= a) & (pares[:, 0] < b), 1])),
                                 "nelm_formula": round(float(nelm_schaefer((a + b) / 2)), 2)}
                                for a, b in zip(bins[:-1], bins[1:]) if ((pares[:, 0] >= a) & (pares[:, 0] < b)).sum() >= 5]})
r["chequeo_circularidad"] = {"rangos_sqm_por_mag_limite": umbrales, "solapes_entre_clases": solapes, "circular": circular}
r["validacion_espacial_2km"] = val
r["confianza"] = "estimado"
r["nota"] = ("En los reportes GaN que traen SQM, mag_limite es una función escalonada exacta del SQM (clases sin solape: "
             + ", ".join(f"{m}:{v[0]:.2f}-{v[1]:.2f}" for m, v in umbrales.items())
             + "), o sea la propia tabla de conversión de Globe at Night, no una observación independiente. "
             "Por eso el residuo y el spearman de esa muestra NO validan la fórmula; solo dicen que la fórmula (1) queda ~0.3 mag "
             "por encima de la tabla GaN (que trunca a entero). La validación independiente es el cruce espacial a 2 km "
             "(observaciones a ojo sin SQM vs mediana de SQM cercanos, años mezclados), con mucho ruido. Se mantiene la fórmula (1) "
             "como estimación; si se quiere coincidir con lo que GaN reporta, usar c=7.65.")
print(json.dumps({k: r[k] for k in ("chequeo_circularidad", "validacion_espacial_2km")}, indent=1))
json.dump(r, open(out, "w"), indent=1, ensure_ascii=False)
