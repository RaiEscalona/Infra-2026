"""CEAD (Subsecretaría de Prevención del Delito / MSP): casos policiales por comuna y familia de delito.

Usa el endpoint AJAX público del portal (pocas solicitudes, 1 req/s). Taxonomía vigente del CEAD
(familias de delitos, reemplaza a la antigua "DMCS"). Casos policiales = denuncias + detenciones (tipoVal=1,2).
uv run --with duckdb,pandas,pyarrow,openpyxl,xlrd scripts/social/indicadores_cead.py
"""
import sys, pathlib, time, re, html, urllib.request, urllib.parse
sys.path.insert(0, str(pathlib.Path(__file__).parent))
import pandas as pd
from indicadores_comun import RAW, UA, attach_cut, save, ref

E = "https://cead.minsegpublica.gob.cl/wp-content/themes/gobcl-wp-master/data/get_estadisticas_delictuales.php"
ANIOS = [2024, 2025]
FAM = {"1": "vida_integridad", "2": "robos_violentos", "3": "vif", "4": "drogas", "5": "armas",
       "6": "propiedad_no_violentos", "7": "incivilidades", "99": "otros"}
MEDIDA = {"1": "casos", "2": "tasa100k"}
COMUNAS = [str(int(c)) for c in ref()["cut"]]  # ids CEAD = CUT sin cero inicial
RD = RAW / "cead"; RD.mkdir(exist_ok=True)


def fetch(medida, fams, anio):
    p = RD / f"cead_{MEDIDA[medida]}_{'-'.join(fams)}_{anio}.html"
    if not p.exists():
        data = [("seleccion", "1"), ("medida", medida), ("tipoVal", "1,2"), ("anio[]", str(anio)), ("descarga", "false")]
        data += [("comuna[]", c) for c in COMUNAS] + [("familia[]", f) for f in fams]
        req = urllib.request.Request(E, data=urllib.parse.urlencode(data).encode(), headers={
            **UA, "X-Requested-With": "XMLHttpRequest", "Referer": "https://cead.minsegpublica.gob.cl/estadisticas-delictuales/"})
        p.write_bytes(urllib.request.urlopen(req, timeout=120).read()); time.sleep(1.2)
    h = p.read_text(encoding="utf-8", errors="ignore")
    rows = re.findall(r'<td class="text-left"[^>]*>((?:&emsp;){3})([^<]+)</td>(?:<!--.*?-->)?\s*<td[^>]*>([^<]*)</td>', h)
    out = {}
    for _, name, val in rows:
        v = val.strip().replace(".", "").replace(",", ".")
        out[html.unescape(name).strip()] = float(v) if v not in ("", "-") else None
    return out


cols = {}
for anio in ANIOS:
    for med in MEDIDA:
        cols[f"delitos_total_{MEDIDA[med]}_{anio}"] = fetch(med, list(FAM), anio)
        for f, nom in FAM.items():
            cols[f"delitos_{nom}_{MEDIDA[med]}_{anio}"] = fetch(med, [f], anio)
names = sorted(set().union(*[set(v) for v in cols.values()]))
d = pd.DataFrame({"comuna": names})
for c, m in cols.items():
    d[c] = d["comuna"].map(m)
d = attach_cut(d, None, "comuna", "cead")
save(d.drop(columns=["comuna"]), "cead_delitos")
