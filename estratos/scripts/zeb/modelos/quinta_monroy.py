#!/usr/bin/env python3
"""Reconstrucción IFC4 (LOD 200) de un bloque de Quinta Monroy (ELEMENTAL, Iquique, 2003-2004) desde sus planos donados.

Uso: uv run --with ifcopenshell scripts/zeb/modelos/quinta_monroy.py /tmp/quinta_monroy.ifc

Fuente: set de planos donados por ELEMENTAL (ELEMENTAL-QUINTA-MONROY-ARQ.pdf y -DETALLES.pdf, impresos 18-03-2024), "Diseñado en
base a dibujos planimétricos donados por Elemental". No es un modelo BIM del arquitecto: es una reconstrucción para el prototipo.

Tomado de los planos (verificado en el texto o el dibujo):
  - Grilla: ejes 1 a 7 cada 3,00 m (18,0 m), ejes A-C con 6,05 m de fondo; casa de primer piso 6,00 × 6,05 m; dúplex 3,00 × 6,05 m.
  - Niveles: NPT ±0,00, +2,34, +4,68, +7,32 (coronación +7,48).
  - Materialidad: "BLOQUETA HORMIGÓN 39X19X14 CM", "LOZA H.A. 10 CM", "VIGA H.A. 35X14 CM", "PLANCHA ZINC", "PERFIL VOLCOMETAL" (tabiques),
    "PINO 1,5"x 3" TIPO FINGER-JOINT" (marcos de puertas y ventanas).
Supuestos (no leídos en los planos con certeza; se dicen en el visor):
  - Tamaño y posición de vanos, tabiques interiores, entrepiso de madera del dúplex (+4,68), estructura de techumbre de pino,
    cimiento corrido 0,40 × 0,60 m y radier de 10 cm. Cubierta modelada plana (en los planos tiene leve pendiente). Sin escaleras ni barandas.
  - Plancha zinc-alum de 0,40 mm (el plano dice "plancha zinc" sin espesor).
  - Ubicación: centro de Iquique, aproximada a nivel de ciudad (no la dirección exacta del conjunto).
"""
import sys
import numpy as np
import ifcopenshell
import ifcopenshell.api as A

D, W = 6.05, 0.14          # fondo del bloque y espesor de bloqueta
f = A.run("project.create_file", version="IFC4")
proj = A.run("root.create_entity", f, ifc_class="IfcProject", name="Quinta Monroy · bloque tipo (reconstrucción LOD 200)")
A.run("unit.assign_unit", f, length={"is_metric": True, "raw": "METERS"})
ctx = A.run("context.add_context", f, context_type="Model")
body = A.run("context.add_context", f, context_type="Model", context_identifier="Body", target_view="MODEL_VIEW", parent=ctx)
site = A.run("root.create_entity", f, ifc_class="IfcSite", name="Quinta Monroy, Iquique (ubicación aproximada)")
site.RefLatitude, site.RefLongitude = [-20, -13, -15, 0], [-70, -8, -35, 0]
edif = A.run("root.create_entity", f, ifc_class="IfcBuilding", name="Quinta Monroy · bloque de 2 casas y 3 dúplex")
A.run("aggregate.assign_object", f, products=[site], relating_object=proj)
A.run("aggregate.assign_object", f, products=[edif], relating_object=site)
pisos = {}
for n, z in [("Nivel 1", 0.0), ("Nivel 2", 2.34), ("Nivel 3", 4.68), ("Cubierta", 7.32)]:
    s = A.run("root.create_entity", f, ifc_class="IfcBuildingStorey", name=n); s.Elevation = z
    A.run("aggregate.assign_object", f, products=[s], relating_object=edif); pisos[n] = s

_mat = {}
def material(nombre, cat):
    if nombre not in _mat:
        _mat[nombre] = A.run("material.add_material", f, name=nombre, category=cat)
    return _mat[nombre]

_sets = {}
def capas(nombre, lista):
    if nombre not in _sets:
        ls = A.run("material.add_material_set", f, name=nombre, set_type="IfcMaterialLayerSet")
        for m, e, cat in lista:
            l = A.run("material.add_layer", f, layer_set=ls, material=material(m, cat))
            A.run("material.edit_layer", f, layer=l, attributes={"LayerThickness": e})
        _sets[nombre] = ls
    return _sets[nombre]

BLOQUE = [("Bloqueta hormigón 39x19x14 cm", 0.14, "concrete")]
TABIQUE = [("Plancha yeso-cartón 10 mm", 0.01, "gypsum"), ("Perfil Volcometal 60 mm", 0.06, "steel"), ("Plancha yeso-cartón 10 mm", 0.01, "gypsum")]
ENTREPISO = [("Entramado de piso pino 2x6 con OSB", 0.17, "wood")]
CUBIERTA = [("Plancha zinc-alum 0,40 mm", 0.0004, "steel"), ("Entramado de techumbre pino 2x6", 0.15, "wood")]

def mat_unico(nombre, cat="concrete"):
    return material(nombre, cat)

def ubicar(el, x, y, z, rot=0):
    M = np.eye(4); c, s = np.cos(np.radians(rot)), np.sin(np.radians(rot))
    M[:3, :3] = [[c, -s, 0], [s, c, 0], [0, 0, 1]]; M[:3, 3] = [x, y, z]
    A.run("geometry.edit_object_placement", f, product=el, matrix=M, is_si=True)

def caja(clase, nombre, x, y, z, largo, espesor, alto, rot=0, piso="Nivel 1", mat=None, pset=None, predef=None):
    """Prisma: largo en X local, espesor en Y local (desde y hacia +Y), alto en Z. rot=90 lo gira hacia +Y global."""
    el = A.run("root.create_entity", f, ifc_class=clase, name=nombre, predefined_type=predef)
    rep = A.run("geometry.add_wall_representation", f, context=body, length=largo, height=alto, thickness=espesor)
    A.run("geometry.assign_representation", f, product=el, representation=rep)
    ubicar(el, x, y, z, rot)
    if clase != "IfcOpeningElement":
        A.run("spatial.assign_container", f, products=[el], relating_structure=pisos[piso])
    if mat is not None:
        if isinstance(mat, list):
            A.run("material.assign_material", f, products=[el], type="IfcMaterialLayerSet", material=capas("|".join(m[0] for m in mat), mat))
        else:
            A.run("material.assign_material", f, products=[el], type="IfcMaterial", material=mat)
    if pset:
        ps = A.run("pset.add_pset", f, product=el, name=pset[0]); A.run("pset.edit_pset", f, pset=ps, properties=pset[1])
    return el

def vano(muro, clase, nombre, x, y, z, ancho, alto, espesor, piso, mat):
    """Abre un muro paralelo a X (IfcOpeningElement + IfcRelVoidsElement) y pone la ventana o puerta en el vano."""
    op = caja("IfcOpeningElement", "vano " + nombre, x, y - 0.02, z, ancho, espesor + 0.04, alto, piso=piso)
    A.run("feature.add_feature", f, feature=op, element=muro)
    el = caja(clase, nombre, x, y + espesor / 2 - 0.025, z, ancho, 0.05, alto, piso=piso, mat=mat)
    A.run("feature.add_filling", f, opening=op, element=el)
    return el


MARCO = mat_unico("Marco pino 1,5x3 finger-joint con vidrio simple", "wood")
PUERTA = mat_unico("Puerta de madera (hoja y marco de pino)", "wood")
PORT = ("Pset_WallCommon", {"LoadBearing": True, "IsExternal": True})
PORT_INT = ("Pset_WallCommon", {"LoadBearing": True, "IsExternal": False})
NOPORT = ("Pset_WallCommon", {"LoadBearing": False, "IsExternal": False})

# ---------------- Nivel 1: dos casas de 6,00 × 6,05 (ejes 1-3 y 5-7) y ampliaciones bajo la losa (ejes 3-5) ----------------
H1 = 2.34 - 0.10 - 0.25            # muro hasta la viga (viga 35 cm = 25 bajo losa + 10 de losa)
for i, x in enumerate([0.0, 6.0, 12.0, 18.0]):
    caja("IfcWall", f"Muro lateral eje {1 + 2 * i} · N1", x - W / 2, 0, 0, D, W, H1, rot=90, mat=BLOQUE, pset=PORT if i in (0, 3) else PORT_INT)
for k, x0 in enumerate([0.0, 12.0]):
    casa = f"casa {k + 1}"
    fr = caja("IfcWall", f"Fachada frontal {casa} · N1", x0 + W / 2, 0, 0, 6.0 - W, W, H1, mat=BLOQUE, pset=PORT)
    tr = caja("IfcWall", f"Fachada posterior {casa} · N1", x0 + W / 2, D - W, 0, 6.0 - W, W, H1, mat=BLOQUE, pset=PORT)
    vano(fr, "IfcDoor", f"Puerta acceso {casa}", x0 + 1.2, 0, 0, 0.9, 2.0, W, "Nivel 1", PUERTA)
    vano(fr, "IfcWindow", f"Ventana estar {casa}", x0 + 3.4, 0, 0.9, 1.4, 1.1, W, "Nivel 1", MARCO)
    vano(tr, "IfcWindow", f"Ventana cocina {casa}", x0 + 3.0, D - W, 1.1, 1.0, 0.9, W, "Nivel 1", MARCO)
    vano(tr, "IfcDoor", f"Puerta patio {casa}", x0 + 0.8, D - W, 0, 0.8, 2.0, W, "Nivel 1", PUERTA)
    caja("IfcWall", f"Tabique baño {casa}", x0 + 3.9, 3.0, 0, D - W - 3.0, 0.08, H1, rot=90, mat=TABIQUE, pset=NOPORT)
    caja("IfcWall", f"Tabique removible {casa}", x0 + 3.9, 3.0, 0, 2.1 - W / 2, 0.08, H1, mat=TABIQUE, pset=NOPORT)
    caja("IfcSlab", f"Radier {casa}", x0, 0, -0.10, 6.0, D, 0.10, mat=mat_unico("Hormigón H20 radier"), predef="FLOOR")
for x in [0.0, 6.0, 12.0, 18.0]:
    caja("IfcFooting", f"Cimiento corrido eje x={x:.0f}", x - 0.20, -0.13, -0.70, 0.40, D + 0.26, 0.60, mat=mat_unico("Hormigón armado H25 cimiento"), predef="STRIP_FOOTING")
for k, x0 in enumerate([0.0, 12.0]):
    for y in (0.0, D):
        caja("IfcFooting", f"Cimiento corrido fachada casa {k + 1} y={y:.2f}", x0, y - 0.20, -0.70, 6.0, 0.40, 0.60, mat=mat_unico("Hormigón armado H25 cimiento"), predef="STRIP_FOOTING")
VIGA = mat_unico("Hormigón armado H25 viga 35x14")
for y in (0.0, D - W):
    caja("IfcBeam", f"Viga H.A. 35x14 fachada y={y:.2f}", 0, y, H1, 18.0, W, 0.25, mat=VIGA)
for x in [0.0, 6.0, 12.0, 18.0]:
    caja("IfcBeam", f"Viga H.A. 35x14 eje x={x:.0f}", x - W / 2, W, H1, D - 2 * W, W, 0.25, rot=90, mat=VIGA)
caja("IfcSlab", "Losa H.A. 10 cm nivel +2,34", 0, 0, 2.24, 18.0, D, 0.10, mat=mat_unico("Hormigón armado H25 losa 10 cm"), predef="FLOOR")

# ---------------- Niveles 2-3: tres dúplex de 3,00 × 6,05 (ejes 1-2, 3-4, 5-6), +2,34 a +7,32 ----------------
H2 = 7.32 - 2.34 - 0.20
for d, x0 in enumerate([0.0, 6.0, 12.0]):
    dup = f"dúplex {d + 1}"
    for x in (x0, x0 + 3.0):
        caja("IfcWall", f"Muro lateral {dup} x={x:.0f}", x - W / 2 + (W / 2 if x == x0 else -W / 2), 0, 2.34, D, W, H2, rot=90, piso="Nivel 2", mat=BLOQUE, pset=PORT)
    fr = caja("IfcWall", f"Fachada frontal {dup}", x0 + W, 0, 2.34, 3.0 - 2 * W, W, H2, piso="Nivel 2", mat=BLOQUE, pset=PORT)
    tr = caja("IfcWall", f"Fachada posterior {dup}", x0 + W, D - W, 2.34, 3.0 - 2 * W, W, H2, piso="Nivel 2", mat=BLOQUE, pset=PORT)
    vano(fr, "IfcDoor", f"Puerta acceso {dup}", x0 + 0.35, 0, 2.34, 0.8, 2.0, W, "Nivel 2", PUERTA)
    for z, n in [(2.84, "nivel 2"), (5.18, "nivel 3")]:
        vano(fr, "IfcWindow", f"Ventana frontal {dup} {n}", x0 + 1.5, 0, z, 0.9, 1.7, W, "Nivel 2" if z < 4 else "Nivel 3", MARCO)
        vano(tr, "IfcWindow", f"Ventana posterior {dup} {n}", x0 + 1.0, D - W, z + 0.4, 0.9, 1.2, W, "Nivel 2" if z < 4 else "Nivel 3", MARCO)
    CAD = mat_unico("Hormigón armado H25 cadena")
    for y in (0.0, D - W):
        caja("IfcBeam", f"Cadena H.A. coronación {dup} y={y:.2f}", x0, y, 7.12, 3.0, W, 0.20, mat=CAD, piso="Cubierta")
    for x in (x0, x0 + 3.0 - W):
        caja("IfcBeam", f"Cadena H.A. coronación {dup} x={x:.0f}", x + W, W, 7.12, D - 2 * W, W, 0.20, rot=90, mat=CAD, piso="Cubierta")
    caja("IfcSlab", f"Entrepiso de madera +4,68 {dup}", x0 + W, W, 4.51, 3.0 - 2 * W, D - 2 * W, 0.17, piso="Nivel 3", mat=ENTREPISO, predef="FLOOR")
    caja("IfcWall", f"Tabique baño {dup}", x0 + W, 2.2, 4.68, 3.0 - 2 * W, 0.08, 2.44, piso="Nivel 3", mat=TABIQUE, pset=NOPORT)
    caja("IfcSlab", f"Cubierta zinc {dup}", x0, 0, 7.32, 3.0, D, 0.1504, piso="Cubierta", mat=CUBIERTA, predef="ROOF")

salida = sys.argv[1] if len(sys.argv) > 1 else "/tmp/quinta_monroy.ifc"
f.write(salida)
print("escrito", salida, {c: len(f.by_type(c)) for c in ["IfcWall", "IfcSlab", "IfcBeam", "IfcFooting", "IfcWindow", "IfcDoor", "IfcOpeningElement", "IfcMaterial"]})
