"""Utilidades para reconstruir modelos IFC4 simples (LOD 200) desde planos: prismas, vanos, techos inclinados y frontones."""
import numpy as np
import ifcopenshell.api as A


class Modelo:
    def __init__(self, proyecto, sitio, edificio, latlon, pisos):
        self.f = f = A.run("project.create_file", version="IFC4")
        p = A.run("root.create_entity", f, ifc_class="IfcProject", name=proyecto)
        A.run("unit.assign_unit", f, length={"is_metric": True, "raw": "METERS"})
        ctx = A.run("context.add_context", f, context_type="Model")
        self.body = A.run("context.add_context", f, context_type="Model", context_identifier="Body", target_view="MODEL_VIEW", parent=ctx)
        s = A.run("root.create_entity", f, ifc_class="IfcSite", name=sitio)
        s.RefLatitude, s.RefLongitude = latlon
        e = A.run("root.create_entity", f, ifc_class="IfcBuilding", name=edificio)
        A.run("aggregate.assign_object", f, products=[s], relating_object=p)
        A.run("aggregate.assign_object", f, products=[e], relating_object=s)
        self.pisos = {}
        for n, z in pisos:
            st = A.run("root.create_entity", f, ifc_class="IfcBuildingStorey", name=n); st.Elevation = z
            A.run("aggregate.assign_object", f, products=[st], relating_object=e); self.pisos[n] = st
        self._mat, self._sets = {}, {}

    def material(self, nombre, cat="concrete"):
        if nombre not in self._mat:
            self._mat[nombre] = A.run("material.add_material", self.f, name=nombre, category=cat)
        return self._mat[nombre]

    def capas(self, lista):
        k = "|".join(m[0] for m in lista)
        if k not in self._sets:
            ls = A.run("material.add_material_set", self.f, name=k, set_type="IfcMaterialLayerSet")
            for m, e, cat in lista:
                l = A.run("material.add_layer", self.f, layer_set=ls, material=self.material(m, cat))
                A.run("material.edit_layer", self.f, layer=l, attributes={"LayerThickness": e})
            self._sets[k] = ls
        return self._sets[k]

    @staticmethod
    def matriz(x, y, z, rot=0, incl=0, ejes=None):
        """rot: giro en planta (grados, eje Z); incl: inclinación alrededor del eje X local (grados); ejes: matriz 3×3 explícita."""
        M = np.eye(4)
        if ejes is not None:
            M[:3, :3] = np.array(ejes, dtype=float)
        else:
            c, s = np.cos(np.radians(rot)), np.sin(np.radians(rot)); ci, si = np.cos(np.radians(incl)), np.sin(np.radians(incl))
            M[:3, :3] = np.array([[c, -s, 0], [s, c, 0], [0, 0, 1]]) @ np.array([[1, 0, 0], [0, ci, -si], [0, si, ci]])
        M[:3, 3] = [x, y, z]
        return M

    def _terminar(self, el, rep, M, piso, mat, pset):
        f = self.f
        A.run("geometry.assign_representation", f, product=el, representation=rep)
        A.run("geometry.edit_object_placement", f, product=el, matrix=M, is_si=True)
        if el.is_a() != "IfcOpeningElement":
            A.run("spatial.assign_container", f, products=[el], relating_structure=self.pisos[piso])
        if mat is not None:
            if isinstance(mat, list):
                A.run("material.assign_material", f, products=[el], type="IfcMaterialLayerSet", material=self.capas(mat))
            else:
                A.run("material.assign_material", f, products=[el], type="IfcMaterial", material=mat)
        if pset:
            ps = A.run("pset.add_pset", f, product=el, name=pset[0]); A.run("pset.edit_pset", f, pset=ps, properties=pset[1])
        return el

    def caja(self, clase, nombre, x, y, z, largo, espesor, alto, rot=0, incl=0, piso=None, mat=None, pset=None, predef=None):
        """Prisma: largo en X local, espesor en Y local, alto en Z local."""
        el = A.run("root.create_entity", self.f, ifc_class=clase, name=nombre, predefined_type=predef)
        rep = A.run("geometry.add_wall_representation", self.f, context=self.body, length=largo, height=alto, thickness=espesor)
        return self._terminar(el, rep, self.matriz(x, y, z, rot, incl), piso or next(iter(self.pisos)), mat, pset)

    def poligono(self, clase, nombre, puntos, espesor, M, piso, mat=None, pset=None, predef=None):
        """Polígono en el plano XY local extruido 'espesor' en Z local (sirve para frontones con M que lo pone vertical)."""
        el = A.run("root.create_entity", self.f, ifc_class=clase, name=nombre, predefined_type=predef)
        rep = A.run("geometry.add_slab_representation", self.f, context=self.body, depth=espesor, polyline=[tuple(p) for p in puntos])
        return self._terminar(el, rep, M, piso, mat, pset)

    def vano(self, muro, clase, nombre, x, y, z, ancho, alto, espesor, piso, mat, eje="x"):
        """Abre un muro paralelo a X (eje='x') o a Y (eje='y', con x = cara del muro) y pone la ventana o puerta en el vano."""
        if eje == "x":
            op = self.caja("IfcOpeningElement", "vano " + nombre, x, y - 0.02, z, ancho, espesor + 0.04, alto, piso=piso)
            el = self.caja(clase, nombre, x, y + espesor / 2 - 0.025, z, ancho, 0.05, alto, piso=piso, mat=mat)
        else:
            op = self.caja("IfcOpeningElement", "vano " + nombre, x + espesor + 0.02, y, z, ancho, espesor + 0.04, alto, rot=90, piso=piso)
            el = self.caja(clase, nombre, x + espesor / 2 + 0.025, y, z, ancho, 0.05, alto, rot=90, piso=piso, mat=mat)
        A.run("feature.add_feature", self.f, feature=op, element=muro)
        A.run("feature.add_filling", self.f, opening=op, element=el)
        return el

    def escribir(self, salida):
        self.f.write(salida)
        return {c: len(self.f.by_type(c)) for c in ["IfcWall", "IfcSlab", "IfcBeam", "IfcColumn", "IfcFooting", "IfcWindow", "IfcDoor", "IfcOpeningElement"]}
