#!/usr/bin/env python3
"""Rendimiento fotovoltaico por ciudad de Chile y orientación (PVGIS v5.3, JRC, base ERA5), mensual y anual, para 1 kWp con 14 % de pérdidas.
Uso: python3 scripts/zeb/pvgis_chile.py  → data/zeb/pv_rendimiento.json
Orientaciones: azotea con módulos a 10° mirando al norte; techo inclinado a 30° mirando a N, E, O o S. PVGIS: aspect 180 = norte, -90 = este, 90 = oeste, 0 = sur."""
import json, time, urllib.request
CIUDADES = [("Arica", -18.48, -70.31), ("Iquique", -20.21, -70.15), ("Antofagasta", -23.65, -70.40), ("Copiapó", -27.37, -70.33), ("La Serena", -29.91, -71.25),
            ("Valparaíso", -33.05, -71.62), ("Santiago", -33.45, -70.66), ("Rancagua", -34.17, -70.74), ("Talca", -35.43, -71.66), ("Chillán", -36.61, -72.10),
            ("Concepción", -36.83, -73.05), ("Temuco", -38.74, -72.60), ("Valdivia", -39.81, -73.25), ("Osorno", -40.57, -73.13), ("Puerto Montt", -41.47, -72.94),
            ("Coyhaique", -45.57, -72.07), ("Punta Arenas", -53.16, -70.91)]
CONF = {"plano10_N": (10, 180), "30_N": (30, 180), "30_E": (30, -90), "30_O": (30, 90), "30_S": (30, 0)}
out = []
for nom, lat, lon in CIUDADES:
    r = {"ciudad": nom, "lat": lat, "lon": lon}
    for k, (ang, asp) in CONF.items():
        url = f"https://re.jrc.ec.europa.eu/api/v5_3/PVcalc?lat={lat}&lon={lon}&peakpower=1&loss=14&angle={ang}&aspect={asp}&outputformat=json&raddatabase=PVGIS-ERA5"
        for intento in range(3):
            try:
                d = json.load(urllib.request.urlopen(url, timeout=60)); break
            except Exception as e:
                time.sleep(2); d = None
        if d: r[k] = {"anual": round(d["outputs"]["totals"]["fixed"]["E_y"]), "mensual": [round(m["E_m"]) for m in d["outputs"]["monthly"]["fixed"]]}
        time.sleep(0.4)
    out.append(r); print(nom, {k: r.get(k, {}).get("anual") for k in CONF})
json.dump({"version": "zeb-pv-rendimiento/0.1", "fuente": "PVGIS v5.3 (JRC), PVGIS-ERA5, 1 kWp, pérdidas 14 %", "url": "https://re.jrc.ec.europa.eu/pvg_tools/",
           "calibracion_chile": {"factor": 0.866, "fuente": "Explorador Solar (Min. Energía / U. de Chile) da 1.482-1.514 kWh/kWp·año en la RM frente a 1.730 de PVGIS: se escala PVGIS por 1.498/1.730 (supuesto: misma razón en todo Chile)", "url": "https://solar.minenergia.cl/"},
           "configuraciones": {k: {"inclinacion": a, "azimut_pvgis": s} for k, (a, s) in CONF.items()}, "ciudades": out}, open("data/zeb/pv_rendimiento.json", "w"), ensure_ascii=False, indent=0)
