"""Evaluación reproducible de incentivos y caja incremental de ZeroDelta."""
import argparse
import csv
from datetime import date
from decimal import Decimal, InvalidOperation
import json
from pathlib import Path
import re

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "datos"
CLASES_CAJA = {
    "ahorro_obra", "subsidio", "credito_tributario", "desembolso_financiero",
    "servicio_deuda", "rebaja_servicio_deuda", "ingreso_adicional", "ahorro_operacional",
}
ESTADOS_ACTIVOS = {"vigente", "transitorio", "comercial", "contractual"}
ESTADOS_INACTIVOS = {"cerrado", "vencido", "anteproyecto", "futuro", "historico"}


def leer_json(path):
    return json.loads(Path(path).read_text(encoding="utf-8"))


def fecha(value):
    if not isinstance(value, str) or not re.fullmatch(r"\d{4}-\d{2}-\d{2}", value):
        raise ValueError("Fecha inválida. Use AAAA-MM-DD.")
    return date.fromisoformat(value)


def numero(value):
    if isinstance(value, bool) or not isinstance(value, (int, float, Decimal)):
        raise ValueError("Se requiere un número.")
    try:
        result = Decimal(str(value))
    except InvalidOperation as error:
        raise ValueError("Número inválido.") from error
    if not result.is_finite() or result < 0:
        raise ValueError("Se requiere un número finito y no negativo.")
    return result


def leer_campo(project, name):
    value = project
    for key in name.split("."):
        if not isinstance(value, dict):
            return None
        value = value.get(key)
    return value


def evaluar_regla(rule, project):
    """Devuelve el valor trivalente y los campos pendientes o incumplidos."""
    for operator in ("todos", "alguno"):
        if operator not in rule:
            continue
        terms = [evaluar_regla(child, project) for child in rule[operator]]
        decisive = operator == "alguno"
        if any(value is decisive for value, _ in terms):
            return decisive, {
                field: reason
                for value, issues in terms if value is decisive
                for field, reason in issues.items()
            }
        issues = {field: reason for _, term in terms for field, reason in term.items()}
        return (None if any(value is None for value, _ in terms) else not decisive), issues

    field, op, expected = rule["campo"], rule["op"], rule["valor"]
    actual = leer_campo(project, field)
    if actual is None:
        return None, {field: "falta_evidencia"}
    try:
        if op in {"min", "max", "mayor"}:
            value = numero(actual)
            bound = numero(expected)
            ok = {"min": value >= bound, "max": value <= bound, "mayor": value > bound}[op]
        elif op == "desde":
            ok = fecha(actual) >= fecha(expected)
        elif op == "hasta":
            ok = fecha(actual) <= fecha(expected)
        elif op == "eq":
            if type(actual) is not type(expected):
                raise ValueError("Tipos incompatibles.")
            ok = actual == expected
        elif op == "en":
            if type(actual) not in {type(item) for item in expected}:
                raise ValueError("Tipos incompatibles.")
            ok = actual in expected
        else:
            raise KeyError(f"Operador desconocido {op}")
    except ValueError:
        return None, {field: "dato_invalido"}
    return ok, {} if ok else {field: "incumple"}


def estado_a_fecha(record, corte):
    periods = record.get("periodos", [])
    if not periods:
        return record["estado"]
    current = next(
        (p for p in periods
         if (not p.get("desde") or fecha(p["desde"]) <= corte)
         and (not p.get("hasta") or corte <= fecha(p["hasta"]))),
        None,
    )
    if current:
        return current["estado"]
    if periods[0].get("desde") and corte < fecha(periods[0]["desde"]):
        return "futuro"
    return "por_verificar"


def magnitud(record, project):
    amount = record.get("monto", {}).copy()
    if amount.get("tipo") == "puntajes_prc":
        points, missing = {}, []
        for name, criterion in amount["partidas"].items():
            field = criterion["campo"]
            try:
                value = numero(leer_campo(project, field))
                points[name] = 4 if value >= numero(criterion["min_4"]) else (
                    2 if value >= numero(criterion["min_2"]) else 0
                )
            except ValueError:
                missing.append(field)
        total = sum(points.values())
        floors = amount["pisos_por_puntaje_expreso"].get(str(total))
        public_components = ("espacio_publico", "libre_transito", "areas_verdes")
        combined_public = sum(points.get(name, 0) > 0 for name in public_components) > 1
        if combined_public and leer_campo(project, "documentos.dom_maipu_confirma_suma_subletras_c") is not True:
            missing.append("documentos.dom_maipu_confirma_suma_subletras_c")
        return {"tipo": amount["tipo"], "puntos_por_partida": points,
                "puntos_verificados_en_entrada": total,
                "pisos_adicionales": floors if not missing else None,
                "calculo_pendiente": bool(missing) or floors is None, "faltantes_calculo": missing}
    if amount.get("tipo") == "tabla_uf":
        group = leer_campo(project, amount["columna"])
        if isinstance(group, str) and group in amount["por_grupo"]:
            return {"tipo": "tabla_uf", "grupo": group, **amount["por_grupo"][group],
                    "nota": amount["nota"]}
    if amount.get("tipo") != "parametros_prc":
        return amount
    zone = leer_campo(project, "predio.zona")
    changes = amount.get("por_zona", {}).get(zone, amount.get("variaciones", {}))
    result = {}
    for name, variation in changes.items():
        entry = variation.copy()
        base = leer_campo(project, f"predio.{name}_base")
        if base is not None and "incremento_relativo" in variation:
            try:
                baseline = numero(base)
                new = baseline * (1 + numero(variation["incremento_relativo"]))
                entry.update(base=float(baseline), final=float(new))
                if name == "constructibilidad":
                    area = leer_campo(project, "predio.superficie_computable_m2")
                    if area is not None:
                        entry["incremento_teorico_m2"] = float((new - baseline) * numero(area))
            except ValueError:
                pass
        if name == "constructibilidad" and "incremento_teorico_m2" not in entry:
            area = leer_campo(project, "predio.superficie_computable_m2")
            if area is not None and "base" in entry and "final" in entry:
                try:
                    entry["incremento_teorico_m2"] = float(
                        (numero(entry["final"]) - numero(entry["base"])) * numero(area)
                    )
                except ValueError:
                    pass
        result[name] = entry
    return {"tipo": amount["tipo"], "parametros": result}


def evaluar_beneficio(record, project, corte):
    result = {key: record[key] for key in ("id", "nombre", "categoria", "fuentes", "normativa",
                                            "modificaciones_arquitectonicas", "compatibilidad", "nota",
                                            "flujos_permitidos")}
    status = estado_a_fecha(record, corte)
    result.update(estado_instrumento=status, monto=record["monto"], faltantes={}, incumplimientos={})
    if status in ESTADOS_INACTIVOS:
        result["resultado"] = "no_disponible"
        return result
    if record.get("regla_permiso") is not None:
        permit, evidence = evaluar_regla(record["regla_permiso"], project)
        result["acceso_permiso"] = {"cumple": permit, "evidencia": evidence,
                                    "monto_teorico": magnitud(record, project) if permit is True else None}
    qualified, issues = evaluar_regla(record["regla"], project)
    result["faltantes"] = {k: v for k, v in issues.items() if v != "incumple"}
    result["incumplimientos"] = {k: v for k, v in issues.items() if v == "incumple"}
    if qualified is False:
        result["resultado"] = "no_elegible"
    elif status not in ESTADOS_ACTIVOS or qualified is None:
        result["resultado"] = "requiere_verificacion"
    else:
        result["resultado"] = "elegible_preliminar"
        result["monto"] = magnitud(record, project)
        if result["monto"].get("calculo_pendiente"):
            result["resultado"] = "requiere_verificacion"
            result["faltantes"].update({key: "falta_evidencia"
                                          for key in result["monto"]["faltantes_calculo"]})
            if not result["monto"]["faltantes_calculo"]:
                result["faltantes"]["monto.puntaje"] = "puntaje_no_tabulado"
    return result


def presupuesto(project, results, uncertain):
    data = project.get("presupuesto")
    if data is None:
        return None
    term = fecha(data["fin_obra"])
    baseline = numero(data["obra_base_clp"])
    proposed = numero(data["obra_propuesta_bruta_clp"])
    owner = data["titular"]
    totals = {key: Decimal(0) for key in sorted(CLASES_CAJA)}
    pending, seen, schedule = [], set(), {}
    for flow in data.get("flujos", []):
        key = flow["id"]
        if key in seen:
            raise ValueError(f"Flujo duplicado {key}")
        seen.add(key)
        category = flow["tipo"]
        if category not in totals:
            raise ValueError(f"Tipo de flujo inválido {category}")
        amount = numero(flow["monto_clp"])
        if flow["titular"] != owner:
            pending.append({"id": key, "motivo": "otro_titular"})
            continue
        if flow.get("estado") != "confirmado" or not isinstance(flow.get("evidencia"), str) or not flow["evidencia"].strip():
            pending.append({"id": key, "motivo": "sin_respaldo_confirmado"})
            continue
        cf_date = fecha(flow["fecha"])
        incentive = flow.get("incentivo_id")
        matching = results.get(incentive)
        if incentive and matching is None:
            raise ValueError(f"Incentivo desconocido {incentive}")
        if matching and category not in matching["flujos_permitidos"]:
            raise ValueError(f"El flujo {key} no corresponde a la categoría de {incentive}.")
        if incentive in uncertain:
            pending.append({"id": key, "motivo": "compatibilidad_no_acreditada"})
            continue
        if matching and matching["resultado"] != "elegible_preliminar":
            pending.append({"id": key, "motivo": "elegibilidad_pendiente"})
            continue
        if not incentive and category in {"subsidio", "credito_tributario", "desembolso_financiero", "rebaja_servicio_deuda"}:
            pending.append({"id": key, "motivo": "falta_incentivo_asociado"})
            continue
        if category == "ahorro_obra" and cf_date > term:
            raise ValueError("El ahorro de obra debe materializarse durante la obra.")
        totals[category] += amount
        if cf_date <= term:
            day = schedule.setdefault(cf_date, dict.fromkeys(CLASES_CAJA, Decimal(0)))
            day[category] += amount

    net_cost = proposed - totals["ahorro_obra"]
    if net_cost < 0:
        raise ValueError("El ahorro de obra supera el presupuesto propuesto bruto.")
    up_front = {key: sum((day[key] for day in schedule.values()), Decimal(0)) for key in totals}
    net_before_finance = net_cost - up_front["subsidio"] - up_front["credito_tributario"]
    if totals["rebaja_servicio_deuda"] > totals["servicio_deuda"] or up_front["rebaja_servicio_deuda"] > up_front["servicio_deuda"]:
        raise ValueError("La rebaja de deuda supera el servicio de deuda ingresado en el mismo horizonte.")
    net_own = (net_before_finance - up_front["desembolso_financiero"]
               + up_front["servicio_deuda"] - up_front["rebaja_servicio_deuda"])
    performance = [
        leer_campo(project, f"guardas.{name}")
        for name in ("intencion", "prestaciones", "normativa", "estructura", "impacto_menor")
    ]
    return {
        "titular": owner,
        "obra_bruta_clp": float(proposed),
        "obra_neta_clp": float(net_cost),
        "delta_capex_obra_clp": float(net_cost - baseline),
        "delta_inversion_tras_aportes_no_reembolsables_clp": float(net_before_finance - baseline),
        "delta_recursos_propios_al_cierre_clp": float(net_own - baseline),
        "flujos_confirmados_clp": {key: float(value) for key, value in totals.items()},
        "flujos_confirmados_hasta_fin_obra_clp": {key: float(value) for key, value in up_front.items()},
        "cumple_guardas": all(value is True for value in performance),
        "capex_neutro_y_viable": net_cost <= baseline and all(value is True for value in performance),
        "aporte_neto_neutro_y_viable": net_before_finance <= baseline and all(value is True for value in performance),
        "flujos_excluidos": pending,
        "alcance_caja": "Comparación acumulada al cierre. No estima déficit máximo intraperiodo.",
    }


def proyectar_operacion(project):
    """Cuantifica operación anual para escenarios con insumos de ingeniería."""
    inputs = project.get("proyeccion_operacional")
    if inputs is None:
        return None
    report = {}
    if "net_billing" in inputs:
        item = inputs["net_billing"]
        generation = numero(item["generacion_kwh"])
        use = numero(item["autoconsumo_kwh"])
        export = numero(item["inyeccion_kwh"])
        if use + export > generation:
            raise ValueError("El autoconsumo y la inyección superan la generación anual.")
        use_value = use * numero(item["tarifa_evitable_clp_kwh"])
        export_value = export * numero(item["tarifa_inyeccion_clp_kwh"])
        maintenance = numero(item["operacion_mantencion_incremental_clp"])
        report["net_billing"] = {
            "ahorro_autoconsumo_clp_anio": float(use_value),
            "ingreso_inyeccion_clp_anio": float(export_value),
            "operacion_mantencion_clp_anio": float(maintenance),
            "saldo_clp_anio": float(use_value + export_value - maintenance),
        }
    if "aguas_grises" in inputs:
        item = inputs["aguas_grises"]
        volume = numero(item["volumen_sustituido_m3"])
        if volume > min(numero(item["agua_tratada_disponible_m3"]), numero(item["demanda_uso_compatible_m3"])):
            raise ValueError("La sustitución de agua supera la disponibilidad o demanda compatible.")
        gross = volume * numero(item["tarifa_variable_evitable_clp_m3"])
        maintenance = numero(item["operacion_mantencion_monitoreo_incremental_clp"])
        report["aguas_grises"] = {"ahorro_bruto_clp_anio": float(gross),
                                 "saldo_clp_anio": float(gross - maintenance)}
    if "esco" in inputs:
        item = inputs["esco"]
        gross = numero(item["ahorro_bruto_normalizado_clp"])
        charges = numero(item["pago_esco_clp"]) + numero(item["operacion_mantencion_incremental_clp"])
        report["esco"] = {"ahorro_bruto_clp_anio": float(gross), "pago_y_operacion_clp_anio": float(charges),
                          "saldo_mandante_clp_anio": float(gross - charges)}
    return {"escenarios": report, "tipo": "proyeccion_anual_sin_efecto_en_capex"}



def evaluar(project, catalog, coverage, corte):
    if corte > fecha(catalog["generado"]):
        raise ValueError("La fecha de evaluación supera el corte verificado del catálogo.")
    cut = leer_campo(project, "predio.cut")
    if cut is not None and (not isinstance(cut, str) or cut not in coverage):
        raise ValueError("CUT desconocido. Use un código comunal de cinco caracteres.")
    region_code = leer_campo(project, "predio.region_cut")
    if cut is not None and region_code is not None and region_code != cut[:2]:
        raise ValueError("La región indicada no coincide con el CUT comunal.")
    records = [
        record for record in catalog["registros"]
        if not record["ubicacion"].get("cut") or not cut or cut in record["ubicacion"]["cut"]
    ]
    results = {record["id"]: evaluar_beneficio(record, project, corte) for record in records}
    selected = project.get("evaluar_combinacion", [])
    if len(set(selected)) != len(selected) or any(key not in results for key in selected):
        raise ValueError("La combinación contiene incentivos repetidos o fuera de alcance.")
    if selected:
        money = project.get("presupuesto") or {}
        bad = {flow.get("incentivo_id") for flow in money.get("flujos", [])} - set(selected) - {None}
        if bad:
            raise ValueError("Hay flujos asociados a incentivos ajenos a la combinación.")
    raw = {record["id"]: record for record in records}
    combination = []
    for i, first in enumerate(selected):
        for second in selected[i + 1:]:
            entries = [item for a, b in [(first, second), (second, first)]
                       for item in raw[a]["compatibilidad"]["pares"] if item["id"] == b]
            state = "incompatible" if any(p["estado"] == "incompatible" for p in entries) else (
                "compatible" if entries and all(p["estado"] == "compatible" for p in entries)
                else "requiere_verificacion"
            )
            combination.append({"ids": [first, second], "estado": state,
                                "motivos": [p["nota"] for p in entries]})
    cash_records = sorted({flow["incentivo_id"]
                           for flow in (project.get("presupuesto") or {}).get("flujos", [])
                           if flow.get("incentivo_id")})
    if len(cash_records) > 1 and not selected:
        raise ValueError("Declare la combinación cuando mezcle flujos de distintos incentivos.")
    uncertain = {item for pair in combination if pair["estado"] != "compatible" for item in pair["ids"]}
    financial = presupuesto(project, results, uncertain)
    pending_selection = [key for key in selected if results[key]["resultado"] != "elegible_preliminar"]
    if financial and (uncertain or pending_selection):
        financial["comparacion_condicionada"] = True
        financial["incentivos_seleccionados_pendientes"] = pending_selection
        financial["capex_neutro_y_viable"] = False
        financial["aporte_neto_neutro_y_viable"] = False
    return {"corte": corte.isoformat(), "cobertura_prc": coverage.get(cut),
            "resultados": list(results.values()), "combinacion": combination, "presupuesto": financial,
            "fuentes": catalog["fuentes"], "proyeccion_operacional": proyectar_operacion(project)}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("proyecto", type=Path)
    parser.add_argument("--fecha", help="Fecha de evaluación. Por defecto usa el corte del catálogo.")
    args = parser.parse_args()
    catalog = leer_json(DATA / "incentivos_edificios_cl.json")
    with (DATA / "incentivos_cobertura_comunal_cl.csv").open(encoding="utf-8", newline="") as file:
        coverage = {row["cut"]: row for row in csv.DictReader(file)}
    try:
        project = leer_json(args.proyecto)
        result = evaluar(project, catalog, coverage, fecha(args.fecha or catalog["generado"]))
    except (ValueError, TypeError, KeyError) as error:
        parser.error(str(error))
    print(json.dumps(result, ensure_ascii=False, indent=2, allow_nan=False))


if __name__ == "__main__":
    main()
