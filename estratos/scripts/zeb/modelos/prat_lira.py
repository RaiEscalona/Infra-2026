#!/usr/bin/env python3
"""Reconstrucción IFC4 (LOD 200) del Edificio Prat-Lira (Inmobiliaria Paz, Santiago, DIA 2018) desde su expediente del SEIA.

Uso: uv run --with ifcopenshell scripts/zeb/modelos/prat_lira.py /tmp/prat_lira.ifc

Fuente: DIA "Edificio Prat - Lira", expediente SEIA 2141091964: Anexo 3 Planos de Arquitectura (láminas A-01 a A-12, 11-06-2018) y
Descripción del Proyecto (http://seia.sea.gob.cl/expediente/ficha/fichaPrincipal.php?id_expediente=2141091964). Leído por el agente Z13.
Es el proyecto ingresado a la DOM, no necesariamente el aprobado. No es el BIM del arquitecto: es una reconstrucción para el prototipo.

Tomado del expediente: volumen en "L" de 9 pisos y 2 subterráneos; piso a piso 2,50 m (niveles +0,00 a +22,50); losa de 15 cm (corte
"235 / 15"); ventanas de PVC con termopanel y aislación exterior EIFS en toda la envolvente (DIA); 409 departamentos de 24-50 m²;
superficie útil 16.304,50 m² (A-10); 204 estacionamientos; muros con rótulos F-30 y F-60; dos núcleos.
Supuestos (se dicen en el visor): largos de las alas (76,7 m y 62,5 m, de las cotas mayores de las láminas) y su fondo (16 m), muros
exteriores de H.A. 20 cm + EIFS 50 mm, muros divisorios y de pasillo de H.A. 15 cm cada 5,8 m, ventanas de 1,8 × 1,4 m cada 3,6 m,
tabiques Metalcon, subterráneo de 62,5 × 54,7 m con pilares cada 8 m, losa de fundación, azotea con EPS 100 mm. Las fachadas se
nombran por su orientación aproximada (el eje de la lámina A-04 apunta casi al norte).
"""
import sys
from _base import Modelo

PISOS = [(f"Piso {i + 1}", round(2.5 * i, 2)) for i in range(9)]
m = Modelo("Edificio Prat-Lira (reconstrucción LOD 200)", "Prat-Lira, Santiago (ubicación aproximada)", "Edificio Prat-Lira · 409 departamentos",
           ([-33, -27, -36, 0], [-70, -39, -18, 0]), [("Subterráneo 2", -5.4), ("Subterráneo 1", -2.7)] + PISOS + [("Azotea", 22.5)])
W = 0.25                          # muro exterior: H.A. 20 cm + EIFS 50 mm
EXT = [("EIFS poliestireno expandido 50 mm con estuco", 0.05, "insulation"), ("Hormigón armado H30 muro", 0.20, "concrete")]
HA15 = m.material("Hormigón armado H30 muro 15 cm")
LOSA = m.material("Hormigón armado H30 losa 15 cm")
TAB = [("Volcanita 15 mm", 0.015, "gypsum"), ("Tabique perfil metalcon 60 mm", 0.06, "steel"), ("Volcanita 15 mm", 0.015, "gypsum")]
AZOTEA = [("Membrana asfáltica", 0.004, "bitumen"), ("Poliestireno expandido azotea 100 mm", 0.10, "insulation")]
VENT = m.material("Ventana PVC con termopanel", "pvc")
PEXT = ("Pset_WallCommon", {"LoadBearing": True, "IsExternal": True})
PDIV = ("Pset_WallCommon", {"LoadBearing": True, "IsExternal": False, "FireRating": "F-60"})
PNO = ("Pset_WallCommon", {"LoadBearing": False, "IsExternal": False})

def muro_x(nombre, x0, y0, largo, z, h, piso, mat, ps, esp=W):
    return m.caja("IfcWall", nombre, x0, y0, z, largo, esp, h, piso=piso, mat=mat, pset=ps)

def muro_y(nombre, x0, y0, largo, z, h, piso, mat, ps, esp=W):
    return m.caja("IfcWall", nombre, x0 + esp, y0, z, largo, esp, h, rot=90, piso=piso, mat=mat, pset=ps)

# fachadas: (orientación, eje, x0, y0, largo)
FACHADAS = [("poniente", "y", 0.0, 0.0, 76.7), ("norte", "x", 0.0, 76.7 - W, 62.5), ("oriente", "y", 62.5 - W, 60.7, 16.0),
            ("sur", "x", 16.0, 60.7, 46.5), ("oriente patio", "y", 16.0 - W, 0.0, 60.7), ("sur", "x", 0.0, 0.0, 16.0)]
for n, (piso, z) in enumerate(PISOS):
    h = 2.35
    for k, (ori, eje, x0, y0, L) in enumerate(FACHADAS):
        nom = f"Fachada {ori} {piso} tramo {k + 1}"
        mu = (muro_x if eje == "x" else muro_y)(nom, x0, y0, L, z, h, piso, EXT, PEXT)
        nv = int((L - 1.0) // 3.6)
        for i in range(nv):
            s = 0.9 + i * 3.6 + (L - 1.0 - nv * 3.6) / 2
            if eje == "x":
                m.vano(mu, "IfcWindow", f"Ventana {ori} {piso} #{i + 1}", x0 + s, y0, z + 0.85, 1.8, 1.4, W, piso, VENT)
            else:
                m.vano(mu, "IfcWindow", f"Ventana {ori} {piso} #{i + 1}", x0, y0 + s, z + 0.85, 1.8, 1.4, W, piso, VENT, eje="y")
    # pasillos (H.A. 15 cm) y muros divisorios entre departamentos (H.A. 15 cm, F-60)
    muro_y(f"Muro pasillo poniente ala oeste {piso}", 7.1, 0.25, 60.4, z, h, piso, HA15, PDIV, esp=0.15)
    muro_y(f"Muro pasillo oriente ala oeste {piso}", 8.9, 0.25, 60.4, z, h, piso, HA15, PDIV, esp=0.15)
    muro_x(f"Muro pasillo sur ala norte {piso}", 8.9, 67.8, 53.35, z, h, piso, HA15, PDIV, esp=0.15)
    muro_x(f"Muro pasillo norte ala norte {piso}", 7.1, 69.6, 55.15, z, h, piso, HA15, PDIV, esp=0.15)
    for j, y in enumerate([5.8 * i for i in range(1, 11)]):
        muro_x(f"Muro divisorio entre departamentos ala oeste {piso} {j + 1}a", W, y, 7.1 - W, z, h, piso, HA15, PDIV, esp=0.15)
        muro_x(f"Muro divisorio entre departamentos ala oeste {piso} {j + 1}b", 9.05, y, 16.0 - W - 9.05, z, h, piso, HA15, PDIV, esp=0.15)
    for j, x in enumerate([16.0 + 5.8 * i for i in range(1, 8)]):
        muro_y(f"Muro divisorio entre departamentos ala norte {piso} {j + 1}a", x, 60.7 + W, 67.8 - 60.7 - W, z, h, piso, HA15, PDIV, esp=0.15)
        muro_y(f"Muro divisorio entre departamentos ala norte {piso} {j + 1}b", x, 69.75, 76.7 - W - 69.75, z, h, piso, HA15, PDIV, esp=0.15)
    for nom, x0, y0, L, eje in [("ala oeste poniente", 3.6, 0.3, 60.0, "y"), ("ala oeste oriente", 12.2, 0.3, 60.0, "y"),
                                ("ala norte sur", 16.3, 64.2, 46.0, "x"), ("ala norte norte", 9.2, 73.0, 53.0, "x")]:
        (muro_x if eje == "x" else muro_y)(f"Tabiques interiores {nom} {piso}", x0, y0, L, z, h, piso, TAB, PNO, esp=0.09)
    # losa superior del piso
    zl = z + 2.35
    sup = PISOS[n + 1][0] if n + 1 < len(PISOS) else "Azotea"
    m.caja("IfcSlab", f"Losa H.A. 15 cm ala oeste nivel {zl + 0.15:.2f}", 0, 0, zl, 16.0, 60.7, 0.15, piso=sup, mat=LOSA, predef="FLOOR")
    m.caja("IfcSlab", f"Losa H.A. 15 cm ala norte nivel {zl + 0.15:.2f}", 0, 60.7, zl, 62.5, 16.0, 0.15, piso=sup, mat=LOSA, predef="FLOOR")
# núcleos (escaleras y ascensores), muros H.A. 20 cm de alto completo
for c, (x0, y0) in enumerate([(9.2, 61.0), (54.0, 61.0)]):
    for lado, (xx, yy, L, eje) in enumerate([(x0, y0, 6.0, "x"), (x0, y0 + 5.8, 6.0, "x"), (x0, y0, 6.0, "y"), (x0 + 5.8, y0, 6.0, "y")]):
        (muro_x if eje == "x" else muro_y)(f"Muro núcleo {c + 1} lado {lado + 1}", xx, yy, L, 0.0, 22.5, "Piso 1", HA15, PEXT, esp=0.20)
# azotea: aislación + membrana, y parapetos
for nom, x0, y0, a, b in [("ala oeste", 0, 0, 16.0, 60.7), ("ala norte", 0, 60.7, 62.5, 16.0)]:
    m.caja("IfcSlab", f"Cubierta azotea {nom}", x0, y0, 22.65, a, b, 0.104, piso="Azotea", mat=AZOTEA, predef="ROOF")
for k, (ori, eje, x0, y0, L) in enumerate(FACHADAS):
    (muro_x if eje == "x" else muro_y)(f"Parapeto azotea {ori} {k + 1}", x0, y0, L, 22.65, 1.0, "Azotea", HA15, PEXT, esp=0.15)
# subterráneos: 62,5 × 54,7 m, dos niveles, pilares cada 8 m, losa de fundación; fundación corrida bajo el ala oeste al sur
SX, SY0, SY1 = 62.5, 22.0, 76.7
for z, piso in [(-5.4, "Subterráneo 2"), (-2.7, "Subterráneo 1")]:
    for nom, (x0, y0, L, eje) in {"sur": (0, SY0, SX, "x"), "norte": (0, SY1 - 0.3, SX, "x"), "poniente": (0, SY0, SY1 - SY0, "y"), "oriente": (SX - 0.3, SY0, SY1 - SY0, "y")}.items():
        (muro_x if eje == "x" else muro_y)(f"Muro de contención {nom} {piso}", x0, y0, L, z, 2.5, piso, m.material("Hormigón armado H30 muro de contención 30 cm"), PEXT, esp=0.30)
    for i in range(8):
        for j in range(7):
            m.caja("IfcColumn", f"Pilar H.A. 50x50 {piso} {i + 1}-{j + 1}", 3.75 + i * 8, SY0 + 3.6 + j * 8, z, 0.5, 0.5, 2.5, piso=piso, mat=m.material("Hormigón armado H30 pilar"))
    m.caja("IfcSlab", f"Losa H.A. 20 cm sobre {piso}", 0, SY0, z + 2.5, SX, SY1 - SY0, 0.20, piso=piso, mat=m.material("Hormigón armado H30 losa 20 cm"), predef="FLOOR")
m.caja("IfcFooting", "Losa de fundación subterráneo", 0, SY0, -5.8, SX, SY1 - SY0, 0.40, piso="Subterráneo 2", mat=m.material("Hormigón armado H30 fundación"), predef="PAD_FOOTING")
m.caja("IfcFooting", "Fundación ala oeste sur", 0, 0, -1.2, 16.0, SY0, 0.60, piso="Piso 1", mat=m.material("Hormigón armado H30 fundación"), predef="PAD_FOOTING")
m.caja("IfcSlab", "Radier ala oeste sur", 0, 0, -0.15, 16.0, SY0, 0.15, piso="Piso 1", mat=m.material("Hormigón H20 radier"), predef="FLOOR")

salida = sys.argv[1] if len(sys.argv) > 1 else "/tmp/prat_lira.ifc"
print("escrito", salida, m.escribir(salida))
