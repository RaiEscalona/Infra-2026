"""Genera data/neteo/coeficientes.json (fuente única de números del evaluador NETEO).

Cada coeficiente: id, valor, unidad, rango [min,max], indicador, fuente, doi_url, verificado (bool: DOI/URL abierto
por un agente), confianza (alta|media|baja), validez, nota. Edita la lista y corre: python3 scripts/neteo/generar_coeficientes.py
"""
import json
from pathlib import Path

RAIZ = Path(__file__).resolve().parents[2]
C = []


def c(id, valor, unidad, rango, indicador, fuente, doi_url, verificado, confianza, validez="", nota=""):
    C.append(dict(id=id, valor=valor, unidad=unidad, rango=rango, indicador=indicador, fuente=fuente, doi_url=doi_url,
                  verificado=verificado, confianza=confianza, validez=validez, nota=nota))


# Se llena desde el bloque DATOS (abajo), escrito a partir de metricas.md
exec((Path(__file__).parent / "coeficientes_datos.py").read_text())

ids = [x["id"] for x in C]
dup = {i for i in ids if ids.count(i) > 1}
assert not dup, f"ids duplicados: {dup}"
icu = RAIZ / "data/neteo/icu_calibracion.json"
salida = {
    "version": "neteo-coeficientes/0.1",
    "generado_por": "scripts/neteo/generar_coeficientes.py",
    "doc": "investigacion/neteo/metricas.md",
    "convenciones": "rango = [min, max] plausible (no IC formal salvo que la nota lo diga). verificado=true: DOI/URL abierto y la "
                    "cifra encontrada en la fuente o su resumen. confianza: alta (medido/meta-análisis), media (un estudio o "
                    "guía técnica), baja (supuesto o extrapolación).",
    "modelo_icu": "data/neteo/icu_calibracion.json" if icu.exists() else None,
    "coeficientes": C,
}
(RAIZ / "data/neteo/coeficientes.json").write_text(json.dumps(salida, indent=1, ensure_ascii=False))
print(len(C), "coeficientes")
