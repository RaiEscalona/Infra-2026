#!/usr/bin/env python3
"""Reconstrucción IFC4 (LOD 200) de un par de casas pareadas de Lo Barnechea (ELEMENTAL, Santiago, 2007-2010) desde sus planos donados.

Uso: uv run --with ifcopenshell scripts/zeb/modelos/lo_barnechea.py /tmp/lo_barnechea.ifc

Fuente: ELEMENTAL-BARNECHEA-ARQ.pdf y -DET.pdf (set donado por ELEMENTAL, 2024). "Diseñado en base a dibujos planimétricos donados por Elemental".
No es el BIM del arquitecto: es una reconstrucción para el prototipo.

Tomado de los planos: casa de 4,50 × 6,00 m (ejes 1-2 y A-C) en tres niveles (1.er piso, 2.º piso y mansarda), niveles +2,60, +5,20 y
cumbrera +8,20; techo a dos aguas con cumbrera paralela a la fachada; materialidad: "Albañilería SantiagoTe" (ladrillo), "pilar h.a.",
"cadena h.a.", "viga h.a.", "RADIER", "viga techo metalcon" y "metalcon 150", "aislación 80mm", "OSB 9,5mm", "zincalum 0,4mm",
"rev. cielo volcanita 10mm", tabiques "PII DIM 2x2\" @40cm" con volcanita 8 mm (RH en baño), "ventana aluminio, línea económica", "Viga 2x6\"".
Supuestos (se dicen en el visor): vanos y su tamaño, ubicación de tabiques, losa H.A. de 12 cm en el primer entrepiso, envigado de pino 2x6
con OSB en el entrepiso de la mansarda, cimiento corrido 0,40 × 0,60 m, pilares 15 × 15 en las esquinas de fachada, aleros de 0,30 m, sin escalera.
Ubicación: Lo Barnechea, aproximada a nivel de comuna.
"""
import sys, math
from _base import Modelo

m = Modelo("Lo Barnechea · casas pareadas (reconstrucción LOD 200)", "Lo Barnechea, Santiago (ubicación aproximada)",
           "Lo Barnechea · par de casas pareadas", ([-33, -21, -0, 0], [-70, -31, -0, 0]),
           [("Nivel 1", 0.0), ("Nivel 2", 2.60), ("Mansarda", 5.20)])
W, X, D = 0.14, 4.50, 6.00
LAD = [("Albañilería ladrillo Santiago Te 29x14x7,1", 0.14, "brick")]
TAB = [("Volcanita 8 mm", 0.008, "gypsum"), ("Tabique pino 2x2 entramado @40", 0.05, "wood"), ("Volcanita 8 mm", 0.008, "gypsum")]
TAB_RH = [("Volcanita RH 8 mm", 0.008, "gypsum"), ("Tabique pino 2x2 entramado @40", 0.05, "wood"), ("Volcanita RH 8 mm", 0.008, "gypsum")]
ENT = [("Placa OSB 9,5 mm", 0.0095, "wood"), ("Envigado de piso pino 2x6 entramado", 0.15, "wood")]
TECHO = [("Plancha zincalum 0,4 mm", 0.0004, "steel"), ("Placa OSB 9,5 mm", 0.0095, "wood"), ("Aislación lana mineral 80 mm", 0.08, "insulation"),
         ("Estructura techumbre metalcon 150", 0.15, "steel"), ("Volcanita cielo 10 mm", 0.010, "gypsum")]
VENT = m.material("Ventana aluminio línea económica, vidrio simple", "aluminium")
PUERTA = m.material("Puerta de madera (hoja y marco)", "wood")
HA = lambda n: m.material(f"Hormigón armado H25 {n}")
EXT = ("Pset_WallCommon", {"LoadBearing": True, "IsExternal": True})
MED = ("Pset_WallCommon", {"LoadBearing": True, "IsExternal": False, "FireRating": "F-60 (muro divisorio entre unidades)"})
NOP = ("Pset_WallCommon", {"LoadBearing": False, "IsExternal": False})

for c, x0 in enumerate([0.0, X]):
    casa = f"casa {'A' if c == 0 else 'B'}"
    # fundaciones, radier y pilares
    for y in (0.0, D):
        m.caja("IfcFooting", f"Cimiento corrido fachada {casa} y={y:.0f}", x0, y - 0.20, -0.70, X, 0.40, 0.60, mat=HA("cimiento"), predef="STRIP_FOOTING")
    m.caja("IfcSlab", f"Radier {casa}", x0, 0, -0.10, X, D, 0.10, mat=m.material("Hormigón H20 radier"), predef="FLOOR")
    for x in (x0, x0 + X - 0.15):
        m.caja("IfcColumn", f"Pilar H.A. 15x15 {casa} x={x:.2f}", x, 0, 0, 0.15, 0.15, 5.05, mat=HA("pilar"))
    for z0, z1, piso, nivel in [(0.0, 2.48, "Nivel 1", 1), (2.60, 5.05, "Nivel 2", 2)]:
        h = z1 - z0
        fr = m.caja("IfcWall", f"Fachada frontal {casa} N{nivel}", x0 + 0.15, 0, z0, X - 0.30, W, h, piso=piso, mat=LAD, pset=EXT)
        tr = m.caja("IfcWall", f"Fachada posterior {casa} N{nivel}", x0 + W, D - W, z0, X - 2 * W, W, h, piso=piso, mat=LAD, pset=EXT)
        if nivel == 1:
            m.vano(fr, "IfcDoor", f"Puerta acceso {casa}", x0 + 0.5, 0, z0, 0.9, 2.0, W, piso, PUERTA)
            m.vano(fr, "IfcWindow", f"Ventana estar {casa}", x0 + 2.2, 0, z0 + 0.9, 1.4, 1.1, W, piso, VENT)
            m.vano(tr, "IfcWindow", f"Ventana cocina {casa}", x0 + 0.6, D - W, z0 + 1.1, 1.0, 1.0, W, piso, VENT)
            m.vano(tr, "IfcDoor", f"Puerta patio {casa}", x0 + 2.8, D - W, z0, 0.8, 2.0, W, piso, PUERTA)
            m.caja("IfcWall", f"Tabique cocina-estar {casa}", x0 + W, 3.0, z0, 1.6, 0.066, h, piso=piso, mat=TAB, pset=NOP)
        else:
            m.vano(fr, "IfcWindow", f"Ventana dormitorio 2 {casa}", x0 + 1.0, 0, z0 + 0.9, 1.2, 1.2, W, piso, VENT)
            m.vano(tr, "IfcWindow", f"Ventana dormitorio 1 {casa}", x0 + 2.5, D - W, z0 + 0.9, 1.2, 1.2, W, piso, VENT)
            m.vano(tr, "IfcWindow", f"Ventana baño {casa}", x0 + 0.6, D - W, z0 + 1.5, 0.6, 0.6, W, piso, VENT)
            m.caja("IfcWall", f"Tabique dormitorios {casa}", x0 + W, 3.0, z0, X - 2 * W, 0.066, h, piso=piso, mat=TAB, pset=NOP)
            m.caja("IfcWall", f"Tabique baño {casa}", x0 + 1.9, 3.0, z0, D - W - 3.0, 0.066, h, rot=90, piso=piso, mat=TAB_RH, pset=NOP)
        ctop = z1
        for y in (0.0, D - W):
            m.caja("IfcBeam", f"Cadena H.A. {casa} N{nivel} y={y:.2f}", x0, y, ctop, X, W, (2.60 if nivel == 1 else 5.20) - ctop, piso=piso, mat=HA("cadena"))
    m.caja("IfcSlab", f"Losa H.A. 12 cm {casa} +2,60", x0, W, 2.48, X, D - 2 * W, 0.12, piso="Nivel 1", mat=HA("losa 12 cm"), predef="FLOOR")
    m.caja("IfcSlab", f"Entrepiso mansarda {casa} +5,20", x0 + W, W, 5.20, X - 2 * W, D - 2 * W, 0.16, piso="Mansarda", mat=ENT, predef="FLOOR")
    # techo a dos aguas (45°), cumbrera +8,20 sobre y = 3,00, aleros de 0,30 m
    largo = (D / 2 + 0.30) * math.sqrt(2)
    m.caja("IfcSlab", f"Techo frontal {casa}", x0, -0.30, 5.20 - 0.30, X, largo, 0.25, incl=45, piso="Mansarda", mat=TECHO, predef="ROOF")
    m.caja("IfcSlab", f"Techo posterior {casa}", x0 + X, D + 0.30, 5.20 - 0.30, X, largo, 0.25, rot=180, incl=45, piso="Mansarda", mat=TECHO, predef="ROOF")
    m.caja("IfcWall", f"Tabique mansarda {casa}", x0 + 1.9, 1.6, 5.36, D - 3.2, 0.066, 2.0, rot=90, piso="Mansarda", mat=TAB, pset=NOP)

# muros laterales: extremos (exteriores) y medianero entre casas, con frontón triangular de 5,20 a 8,20
LADO = lambda x: [[0, 0, 1], [1, 0, 0], [0, 1, 0]]  # ejes locales: X→Y, Y→Z, Z→X
for x, nombre, ps in [(0.0, "Muro lateral casa A", EXT), (X - W / 2, "Muro medianero (divisorio) A-B", MED), (2 * X - W, "Muro lateral casa B", EXT)]:
    lat = []
    for z0, z1, piso in [(0.0, 2.60, "Nivel 1"), (2.60, 5.20, "Nivel 2")]:
        lat.append(m.caja("IfcWall", f"{nombre} {piso}", x + W, 0, z0, D, W, z1 - z0, rot=90, piso=piso, mat=LAD, pset=ps))
    fr = m.poligono("IfcWall", f"{nombre} frontón", [(0, 0), (D, 0), (D / 2, 3.0)], W, Modelo.matriz(x, 0, 5.20, ejes=LADO(x)), "Mansarda", mat=LAD, pset=ps)
    if ps is EXT:
        m.vano(lat[0], "IfcWindow", f"Ventana lateral {nombre} N1", x, 3.6, 1.0, 0.8, 1.0, W, "Nivel 1", VENT, eje="y")

salida = sys.argv[1] if len(sys.argv) > 1 else "/tmp/lo_barnechea.ifc"
print("escrito", salida, m.escribir(salida))
