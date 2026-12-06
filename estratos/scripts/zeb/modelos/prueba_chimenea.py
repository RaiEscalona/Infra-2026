# Prueba de alertas normativas: Lo Barnechea con dos chimeneas (una de hogar abierto con material, una «decorativa» sin material).
# Uso (desde estratos/): uv run --with ifcopenshell python scripts/zeb/modelos/prueba_chimenea.py
import ifcopenshell, ifcopenshell.api as A, numpy as np, sys
f=ifcopenshell.open('data/zeb/lo-barnechea/modelo.ifc')
body=[c for c in f.by_type('IfcGeometricRepresentationSubContext') if c.ContextIdentifier=='Body'][0]
piso=f.by_type('IfcBuildingStorey')[0]
mat=A.run('material.add_material',f,name='Albañilería ladrillo chimenea',category='brick')
for nom,clase in [('Chimenea de hogar abierto living casa A','IfcChimney'),('Chimenea decorativa casa B','IfcChimney')]:
    el=A.run('root.create_entity',f,ifc_class=clase,name=nom)
    rep=A.run('geometry.add_wall_representation',f,context=body,length=0.9,height=8.6,thickness=0.6)
    A.run('geometry.assign_representation',f,product=el,representation=rep)
    M=np.eye(4); M[:3,3]=[1.0 if 'A' in nom else 5.5,2.5,0]; A.run('geometry.edit_object_placement',f,product=el,matrix=M,is_si=True)
    A.run('spatial.assign_container',f,products=[el],relating_structure=piso)
    if 'A' in nom: A.run('material.assign_material',f,products=[el],type='IfcMaterial',material=mat)
f.write('data/zeb/pruebas/lo_barnechea_chimenea.ifc'); print('ok')
