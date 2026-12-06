import copy
import csv
from datetime import date
from pathlib import Path
import unittest

from motor import DATA, evaluar, evaluar_regla, leer_json

CUTOFF = date(2026, 12, 6)
HERE = Path(__file__).resolve().parent


class MotorTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.catalog = leer_json(DATA / "incentivos_edificios_cl.json")
        with (DATA / "incentivos_cobertura_comunal_cl.csv").open(encoding="utf-8", newline="") as file:
            cls.coverage = {row["cut"]: row for row in csv.DictReader(file)}

    def evaluate(self, project, as_of=CUTOFF):
        result = evaluar(project, self.catalog, self.coverage, as_of)
        return result, {row["id"]: row for row in result["resultados"]}

    def test_catalog_reference_integrity(self):
        rows = self.catalog["registros"]
        ids = {row["id"] for row in rows}
        self.assertEqual(len(rows), len(ids))
        self.assertEqual(len(self.coverage), 346)
        for row in rows:
            self.assertTrue(set(row["fuentes"]) <= self.catalog["fuentes"].keys())
            self.assertTrue(set(row["ubicacion"]["cut"]) <= self.coverage.keys())
            self.assertTrue({p["id"] for p in row["compatibilidad"]["pares"]} <= ids)
        for row in self.coverage.values():
            local = set(filter(None, row["reglas_vigentes_catalogadas"].split("|")))
            self.assertTrue(local <= ids)

    def test_convocatoria_cerrada_y_pago_adjudicado(self):
        report, values = self.evaluate(leer_json(HERE / "ejemplo_rehabilitacion.json"))
        self.assertEqual(values["ds27_iv_2026_termico"]["resultado"], "no_disponible")
        self.assertEqual(values["ds27_iv_pagos_adjudicados"]["resultado"], "elegible_preliminar")
        self.assertEqual(report["presupuesto"]["delta_capex_obra_clp"], 2500000)
        self.assertEqual(report["presupuesto"]["delta_inversion_tras_aportes_no_reembolsables_clp"], 0)
        self.assertFalse(report["presupuesto"]["capex_neutro_y_viable"])
        self.assertTrue(report["presupuesto"]["aporte_neto_neutro_y_viable"])

    def test_subsidio_despues_de_la_obra(self):
        project = leer_json(HERE / "ejemplo_rehabilitacion.json")
        project["presupuesto"]["flujos"][0]["fecha"] = "2027-06-01"
        report, _ = self.evaluate(project)
        self.assertEqual(report["presupuesto"]["delta_inversion_tras_aportes_no_reembolsables_clp"], 2500000)

    def test_compatibilidad_no_confirmada(self):
        project = leer_json(HERE / "ejemplo_aguilucho.json")
        project["evaluar_combinacion"].append("aguilucho_vegetal")
        report, _ = self.evaluate(project)
        self.assertEqual(report["combinacion"][0]["estado"], "requiere_verificacion")
        self.assertTrue(report["presupuesto"]["comparacion_condicionada"])

    def test_aguilucho_permiso_y_recepcion(self):
        report, values = self.evaluate(leer_json(HERE / "ejemplo_aguilucho.json"))
        cvs = values["aguilucho_cvs"]
        self.assertEqual(cvs["resultado"], "requiere_verificacion")
        bonus = cvs["acceso_permiso"]["monto_teorico"]["parametros"]["constructibilidad"]
        self.assertEqual(bonus["final"], 1.43)
        self.assertEqual(bonus["incremento_teorico_m2"], 264)
        self.assertEqual(values["aguilucho_vegetal"]["resultado"], "no_elegible")
        self.assertEqual(report["presupuesto"]["delta_capex_obra_clp"], -1000000)
        self.assertTrue(report["presupuesto"]["comparacion_condicionada"])
        self.assertFalse(report["presupuesto"]["capex_neutro_y_viable"])

    def test_exclusion_fusion(self):
        project = leer_json(HERE / "ejemplo_aguilucho.json")
        project["predio"]["fusion_inscrita"] = True
        project["evaluar_combinacion"].append("lguc_63_fusion")
        report, values = self.evaluate(project)
        self.assertEqual(report["combinacion"][0]["estado"], "incompatible")
        self.assertEqual(values["lguc_63_fusion"]["resultado"], "no_elegible")

    def test_no_acepta_reclasificar_ingreso_como_subsidio(self):
        project = leer_json(HERE / "ejemplo_aguilucho.json")
        bogus = project["presupuesto"]["flujos"][1]
        bogus.update(tipo="subsidio", estado="confirmado")
        with self.assertRaisesRegex(ValueError, "no corresponde"):
            self.evaluate(project)

    def test_credito_reduce_caja_propia_sin_reducir_capex(self):
        project = leer_json(HERE / "ejemplo_rehabilitacion.json")
        project["finanzas"] = {"esco_contrato_firmado": True, "asignacion_riesgos_y_costos_confirmada": True}
        project["documentos"]["linea_base_y_mv_acordadas"] = True
        project["presupuesto"]["flujos"] = [{
            "id": "anticipo_esco", "tipo": "desembolso_financiero", "incentivo_id": "esco_desempeno",
            "monto_clp": 2500000, "fecha": "2027-05-01", "titular": "propietaria_demo",
            "estado": "confirmado", "evidencia": "Contrato de prueba",
        }]
        report, _ = self.evaluate(project)
        self.assertEqual(report["presupuesto"]["delta_capex_obra_clp"], 2500000)
        self.assertEqual(report["presupuesto"]["delta_inversion_tras_aportes_no_reembolsables_clp"], 2500000)
        self.assertEqual(report["presupuesto"]["delta_recursos_propios_al_cierre_clp"], 0)

    def test_excluye_beneficio_de_otro_titular(self):
        project = leer_json(HERE / "ejemplo_rehabilitacion.json")
        project["presupuesto"]["flujos"][0]["titular"] = "otro"
        report, _ = self.evaluate(project)
        self.assertEqual(report["presupuesto"]["flujos_excluidos"][0]["motivo"], "otro_titular")

    def test_potencia_net_billing_y_evidencia_faltante(self):
        project = {"energia": {"cliente_regulado": True, "fuente": "ernc", "potencia_kw": 300}}
        _, values = self.evaluate(project)
        self.assertEqual(values["net_billing"]["resultado"], "requiere_verificacion")
        self.assertIn("documentos.sec_te4_y_distribuidora_conexion", values["net_billing"]["faltantes"])
        project["energia"]["potencia_kw"] = 300.01
        _, values = self.evaluate(project)
        self.assertEqual(values["net_billing"]["resultado"], "no_elegible")

    def test_logica_alternativa_y_tipos(self):
        spec = {"alguno": [{"campo": "a", "op": "eq", "valor": True}, {"campo": "b", "op": "min", "valor": 2}]}
        self.assertEqual(evaluar_regla(spec, {"a": None, "b": 2}), (True, {}))
        self.assertEqual(evaluar_regla(spec, {"a": False, "b": 1})[0], False)
        self.assertEqual(evaluar_regla(spec, {"a": 1, "b": 1})[1]["a"], "dato_invalido")

    def test_maipu_puntaje_tabulado_y_frontera(self):
        project = {
            "predio": {"cut": "13119", "zona": "ZC3"},
            "edificio": {"tramite_dom": "nuevo_o_modificacion_aplicable"},
            "documentos": {"dom_zona_y_aporte_maipu_confirmados": True},
            "diseno": {"maipu_fraccion_vip": 0, "maipu_clases_equipamiento_primer_piso_aptas": 0,
                       "maipu_espacio_publico_adicional_aprobado_m2": 0,
                       "maipu_fraccion_cesion_libre_transito_aprobada": 0,
                       "maipu_area_verde_adicional_m2_por_habitante": 9},
        }
        _, values = self.evaluate(project)
        self.assertEqual(values["maipu_espacio_publico"]["monto"]["pisos_adicionales"], 1)
        project["diseno"]["maipu_area_verde_adicional_m2_por_habitante"] = 4.5
        _, values = self.evaluate(project)
        self.assertEqual(values["maipu_espacio_publico"]["resultado"], "requiere_verificacion")

    def test_papudo_z2b_constructibilidad_y_cesion(self):
        project = {
            "predio": {"cut": "05403", "zona": "Z2b", "superficie_computable_m2": 2000},
            "edificio": {"tramite_dom": "nuevo_o_modificacion_aplicable"},
            "diseno": {"sistemas_pasivos_energia": True, "fraccion_aguas_grises_tratadas": 1,
                       "riego_tecnificado_aguas_tratadas": True,
                       "cubierta_verde_fraccion_ocupacion_suelo": 0.80,
                       "cesion_evacuacion_fraccion_ocupacion_admitida": 0.50},
            "documentos": {"dom_confirma_condiciones_y_bono_z2b": True},
        }
        _, values = self.evaluate(project)
        self.assertEqual(values["papudo_z2b"]["monto"]["parametros"]["constructibilidad"]["incremento_teorico_m2"], 800)
        project["diseno"]["cesion_evacuacion_fraccion_ocupacion_admitida"] = 0.49
        _, values = self.evaluate(project)
        self.assertEqual(values["papudo_z2b"]["resultado"], "no_elegible")

    def test_proyeccion_operacional_independiente_y_no_doble_conteo(self):
        project = leer_json(HERE / "ejemplo_rehabilitacion.json")
        measures = {"generacion_kwh": 100, "autoconsumo_kwh": 70, "inyeccion_kwh": 30,
                    "tarifa_evitable_clp_kwh": 200, "tarifa_inyeccion_clp_kwh": 100,
                    "operacion_mantencion_incremental_clp": 500}
        project["proyeccion_operacional"] = {"net_billing": measures}
        report, _ = self.evaluate(project)
        self.assertEqual(report["proyeccion_operacional"]["escenarios"]["net_billing"]["saldo_clp_anio"], 16500)
        self.assertEqual(report["presupuesto"]["delta_capex_obra_clp"], 2500000)
        measures["inyeccion_kwh"] = 31
        with self.assertRaisesRegex(ValueError, "superan la generación"):
            self.evaluate(project)

    def test_fecha_fuera_del_corte(self):
        with self.assertRaises(ValueError):
            self.evaluate({}, date(2026, 12, 7))


if __name__ == "__main__":
    unittest.main()
