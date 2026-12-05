"""ALeRCE (broker chileno, api.alerce.online): transientes recientes clasificados (ZTF) -> JSON web + parquet.
Sin dependencias externas para la descarga. Uso: python3 03_alerce.py
Las coordenadas son celestes (RA/Dec J2000), no geográficas: se agrega altitud máxima vista desde Cerro Pachón
(lat -30.24) = 90 - |dec - lat|, para saber qué se ve desde Chile."""
import json, time, urllib.request, urllib.parse, datetime as dt
from pathlib import Path
ROOT = Path.home() / "proyectos/infra-futuro/data/cielo"
RAW = ROOT / "raw/alerce"; RAW.mkdir(parents=True, exist_ok=True)
API = "https://api.alerce.online/ztf/v1"
def get(path, **q):
    url = f"{API}/{path}?" + urllib.parse.urlencode(q, doseq=True)
    for i in range(3):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "infra-futuro-hackathon"}), timeout=60) as r:
                return json.load(r)
        except Exception as e:
            print("retry", url, e); time.sleep(3)
    return None
now = dt.datetime.now(dt.timezone.utc)
mjd_now = (now - dt.datetime(1858, 11, 17, tzinfo=dt.timezone.utc)).total_seconds() / 86400
CLF = "lc_classifier_BHRF_forced_phot"  # clasificador vigente (v2.1.0, fotometría forzada)
rows = []
for cls in ["SNIa", "SESN", "SNII", "SNIIn", "SLSN", "TDE"]:
    for page in (1, 2):
        d = get("objects/", classifier=CLF, **{"class": cls}, probability=0.5, firstmjd=[mjd_now - 180, mjd_now],
                page_size=200, page=page, order_by="probability", order_mode="DESC", count="false")
        time.sleep(0.7)
        if not d or not d.get("items"): break
        rows += d["items"]
        if len(d["items"]) < 200: break
# Detecciones recientes por stamp_classifier (primeras horas de vida de un transiente)
for cls in ["SN"]:
    d = get("objects/", classifier="stamp_classifier", **{"class": cls}, probability=0.5,
            firstmjd=[mjd_now - 7, mjd_now], page_size=300, order_by="firstmjd", order_mode="DESC", count="false")
    time.sleep(0.7)
    if d: rows += d.get("items", [])
(RAW / f"objects_{now:%Y%m%d}.json").write_text(json.dumps(rows))
seen = {}
for r in rows:
    k = r["oid"]
    if k not in seen or (r.get("probability") or 0) > (seen[k].get("probability") or 0):
        seen[k] = r
PACHON_LAT = -30.2407
out = []
for r in seen.values():
    dec = r["meandec"]
    out.append({
        "oid": r["oid"], "ra": round(r["meanra"], 5), "dec": round(dec, 5), "clase": r["class"], "clasificador": r["classifier"],
        "probabilidad": r["probability"], "ndet": r["ndet"],
        "primera_deteccion_utc": (dt.datetime(1858, 11, 17) + dt.timedelta(days=r["firstmjd"])).isoformat(timespec="minutes"),
        "ultima_deteccion_utc": (dt.datetime(1858, 11, 17) + dt.timedelta(days=r["lastmjd"])).isoformat(timespec="minutes"),
        "alt_max_pachon_deg": round(90 - abs(dec - PACHON_LAT), 1),
        "url": f"https://alerce.online/object/{r['oid']}",
    })
out.sort(key=lambda x: x["primera_deteccion_utc"], reverse=True)
(ROOT / "web").mkdir(exist_ok=True)
meta = {"fuente": "ALeRCE ZTF API https://api.alerce.online/ztf/v1", "generado_utc": now.isoformat(timespec="seconds"),
        "nota": "RA/Dec en grados J2000 (coordenadas celestes). alt_max_pachon_deg: altura máxima sobre el horizonte vista desde Cerro Pachón (Rubin).",
        "n": len(out)}
(ROOT / "web/alerce_transientes_recientes.json").write_text(json.dumps({"meta": meta, "objetos": out}, ensure_ascii=False))
try:
    import pandas as pd
    pd.DataFrame(out).to_parquet(ROOT / "alerce_transientes_recientes.parquet", index=False)
except ImportError:
    pass
from collections import Counter
print(len(out), Counter(o["clase"] for o in out), "visibles desde Pachón (alt>30):", sum(o["alt_max_pachon_deg"] > 30 for o in out))
