"""Zonificación normativa RM unificada con altura máxima (para módulos normativa y cielo-comun).

Base: PRC RM (MINVU, 21k zonas, usos) + PRMS uso de suelo donde no hay PRC.
Altura/densidad/constructibilidad: base OCUC/ECO ~2010 (633 zonas, 25 comunas), asignada a cada zona PRC por
máximo traslape de área (EPSG:32719); solo si el traslape cubre >=50% de la zona PRC.
Salida: data/urbano/zonificacion_rm_altura.parquet + web/zonificacion_rm_altura.geojson
Campos: cut, comuna, fuente_zona (PRC|PRMS), zona, nombre_zona, usos_permitidos, usos_prohibidos, uso_simpl,
        altura_max_m, densidad_max_hab_ha, coef_constructibilidad, coef_ocupacion, fuente_altura, cobertura_altura
"""
from pathlib import Path

import geopandas as gpd
import pandas as pd

O = Path(__file__).resolve().parents[2] / "data/urbano"


def poly(geoms):
    """make_valid y deja solo la parte poligonal (MultiPolygon/Polygon) para que overlay funcione."""
    from shapely.geometry import MultiPolygon
    def f(g):
        if g is None or g.is_empty:
            return None
        if g.geom_type in ("Polygon", "MultiPolygon"):
            return g
        parts = [p for p in getattr(g, "geoms", []) if p.geom_type in ("Polygon", "MultiPolygon")]
        flat = [q for p in parts for q in (p.geoms if p.geom_type == "MultiPolygon" else [p])]
        return MultiPolygon(flat) if flat else None
    return geoms.make_valid().apply(f)
prc = gpd.read_parquet(O / "prc_rm_zonificacion.parquet")
prc = prc.assign(fuente_zona="PRC", comuna=prc.comuna_cut)[["cut", "comuna", "fuente_zona", "zona", "nombre_zona", "usos_permitidos",
                                                             "usos_prohibidos", "uso_simpl", "tipo_doc", "num_doc", "fecha_publicacion", "geometry"]]
prc = prc[prc.geometry.notna()]
prc["geometry"] = poly(prc.geometry)
prc = prc[prc.geometry.notna()]

# PRMS solo en comunas sin PRC cargado
prms = gpd.read_parquet(O / "prms_uso_suelo.parquet")
prms = prms[~prms.cut.isin(set(prc.cut))]
prms = gpd.GeoDataFrame({"cut": prms.cut, "comuna": prms.comuna_cut, "fuente_zona": "PRMS", "zona": prms.zona,
                         "nombre_zona": prms.nombre, "usos_permitidos": prms.usos_permitidos, "usos_prohibidos": prms.usos_prohibidos,
                         "uso_simpl": prms.uso_preferente, "tipo_doc": None, "num_doc": None, "fecha_publicacion": None},
                        geometry=poly(prms.geometry), crs=4326)
prms = prms[prms.geometry.notna()]
z = pd.concat([prc, prms], ignore_index=True)
z = gpd.GeoDataFrame(z, geometry="geometry", crs=4326)
z["zid"] = range(len(z))

n = gpd.read_parquet(O / "normativa_ams_densidad_altura.parquet")
n["altura"] = n["altura_max_m"].fillna(n["altura_max_viv_m"])
n = n[["altura", "densidad_max_hab_ha", "coef_constructibilidad_viv", "coef_ocupacion_viv", "cod_prc", "chequeo_vigencia", "geometry"]]
n["geometry"] = poly(n.geometry)
n = n[n.geometry.notna()]
zm, nm = z[["zid", "geometry"]].to_crs(32719), n.to_crs(32719)
zm["a"] = zm.area
ov = gpd.overlay(zm, nm, how="intersection", keep_geom_type=True)
ov["ai"] = ov.area
ov = ov.sort_values("ai", ascending=False).drop_duplicates("zid")
ov["cobertura_altura"] = (ov.ai / ov.a).round(2)
ov = ov[ov.cobertura_altura >= 0.5]
z = z.merge(ov[["zid", "altura", "densidad_max_hab_ha", "coef_constructibilidad_viv", "coef_ocupacion_viv", "cod_prc", "chequeo_vigencia", "cobertura_altura"]],
            on="zid", how="left").rename(columns={"altura": "altura_max_m", "coef_constructibilidad_viv": "coef_constructibilidad",
                                                  "coef_ocupacion_viv": "coef_ocupacion", "cod_prc": "zona_eco_2010"})
z["altura_nota"] = None
z.loc[z.altura_max_m == 0, "altura_nota"] = "0 en fuente: sin altura fija (rasantes/libre)"
z.loc[z.altura_max_m == 0, "altura_max_m"] = float("nan")
z["fuente_altura"] = z.altura_max_m.notna().map({True: "OCUC/ECO ~2010 (traslape >=50%)", False: None})
z = z.drop(columns="zid")
z.to_parquet(O / "zonificacion_rm_altura.parquet", index=False)
w = z.drop(columns=["tipo_doc", "num_doc", "fecha_publicacion", "chequeo_vigencia"]).copy()
w["geometry"] = w.geometry.simplify(0.00004, preserve_topology=True)
w["usos_permitidos"] = w.usos_permitidos.astype(str).str.slice(0, 120)
w["usos_prohibidos"] = w.usos_prohibidos.astype(str).str.slice(0, 120)
(O / "web/zonificacion_rm_altura.geojson").write_text(w.to_json(drop_id=True))
print("zonas:", len(z), "| PRC:", (z.fuente_zona == "PRC").sum(), "PRMS:", (z.fuente_zona == "PRMS").sum(),
      "| con altura:", int(z.altura_max_m.notna().sum()), "| comunas:", z.cut.nunique(),
      "| comunas con altura:", z[z.altura_max_m.notna()].cut.nunique(),
      f"| web {(O / 'web/zonificacion_rm_altura.geojson').stat().st_size / 1e6:.1f} MB")
