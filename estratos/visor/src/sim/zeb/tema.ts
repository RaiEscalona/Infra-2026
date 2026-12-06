// UI3 (06-12) · tema del visor BIM 3D y del panel de oportunidades alineado con el tema claro de Grass (09_estilo_visual.md):
// cabecera y ficha blancas, tinta para lo elegido, violeta solo en el botón primario y el toast como único bloque oscuro.
// Se inyecta DESPUÉS del CSS original de zeb (visor3d.ts y oportunidades.ts) y solo sobrescribe colores, jerarquía y espaciado.
export const TEMA = `
#zeb-visor,#zeb-op{--bg:#f3f2ee;--p1:#ffffff;--p2:#f1f3f4;--p3:#e8eaed;--ln:#e8eaed;--ln2:#dadce0;--ctl:#80868b;--tx:#202124;--tx2:#5f6368;--tx3:#6b6f75;--acc:#6b21a8;--ink:#202124;--ok:#137333;--mal:#b3261e;
  background:var(--bg);color:var(--tx);font:14px/1.45 Inter,system-ui,sans-serif}
#zeb-visor header{background:var(--p1);border-bottom:1px solid var(--ln);padding:8px 12px 8px 16px;min-height:56px;box-shadow:0 1px 2px rgba(60,64,67,.12)}
#zeb-visor header h2{font:600 16px/22px Inter,system-ui,sans-serif;letter-spacing:0;text-transform:none;color:var(--tx);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#zeb-visor header small{color:var(--tx2)!important}
#zeb-visor .seg{border:0;border-radius:10px;background:var(--p2);padding:3px;gap:2px}
#zeb-visor .seg button{background:transparent;color:var(--tx2);border:0!important;border-radius:7px;font:500 13px Inter,system-ui,sans-serif;min-height:32px;padding:0 12px}
#zeb-visor .seg button:hover{color:var(--tx)}
#zeb-visor .seg button[aria-pressed=true]{background:var(--p1);color:var(--tx);font-weight:600;box-shadow:0 1px 2px rgba(60,64,67,.3)}
#zeb-visor .btn,#zeb-op .zb{background:var(--p1);color:var(--tx);border:1px solid var(--ctl);border-radius:8px;font:500 13px Inter,system-ui,sans-serif;min-height:36px}
#zeb-visor .btn:hover,#zeb-op .zb:hover{background:var(--p2);border-color:var(--ctl)}
#zeb-visor #zeb-cerrar{border:0;background:transparent;color:var(--tx2);white-space:nowrap;flex:none}#zeb-visor #zeb-cerrar:hover{background:var(--p2);color:var(--tx)}
#zeb-visor button:focus-visible,#zeb-op button:focus-visible{outline:2px solid var(--ink);outline-offset:2px}
#zeb-visor .hora{display:inline-flex;align-items:center;gap:6px;color:var(--tx2);font:12px Inter,system-ui,sans-serif}#zeb-visor .hora input{accent-color:var(--ink);width:110px}
#zeb-div{background:#fff;width:2px;margin-left:-1px;box-shadow:0 0 0 1px rgba(32,33,36,.35)}
#zeb-div span{background:#fff;color:var(--tx);width:36px;height:36px;box-shadow:0 2px 8px rgba(60,64,67,.35)}
#zeb-lienzo .et{background:var(--p1);color:var(--tx);border:0;box-shadow:0 1px 3px rgba(60,64,67,.3);border-radius:8px;font:600 13px Inter,system-ui,sans-serif;letter-spacing:0;text-transform:none;top:12px;padding:6px 10px}
#zeb-leyenda{background:var(--p1);color:var(--tx2);border:0;box-shadow:0 1px 3px rgba(60,64,67,.3);border-radius:10px;font:12px/1.4 Inter,system-ui,sans-serif}
#zeb-info{background:var(--p1);color:var(--tx);border:0;box-shadow:0 2px 8px rgba(60,64,67,.3);border-radius:12px}
#zeb-ficha{background:var(--p1);border-left:1px solid var(--ln);padding:16px;color:var(--tx)}
#zeb-ficha h3{color:var(--tx);font:600 13px/18px Inter,system-ui,sans-serif;letter-spacing:0;text-transform:none}
#zeb-ficha small,#zeb-info small,#zeb-op small{color:var(--tx2)}#zeb-ficha .cambio p{color:var(--tx2)}
#zeb-ficha .pos{color:var(--mal)}#zeb-ficha .neg{color:var(--ok)}
#zeb-ficha .kpis{gap:8px}#zeb-ficha .kpi{background:var(--p2);border:0;border-radius:10px;padding:10px 12px}
#zeb-ficha .kpi b{font:600 20px Inter,system-ui,sans-serif;letter-spacing:0;color:var(--tx);font-variant-numeric:tabular-nums}#zeb-ficha .kpi b.neg{color:var(--ok)}#zeb-ficha .kpi b.pos{color:var(--mal)}
#zeb-ficha .kpi.hero{grid-column:1/-1;background:var(--p1);border:1px solid var(--ink)}
#zeb-ficha .kpi.hero b{font-size:26px}
#zeb-ficha .cambio{background:var(--p1);border-color:var(--ln2);border-radius:10px}
#zeb-ficha .cambio input[type=checkbox]{accent-color:var(--ink)}
#zeb-ficha .nv{color:#fff}
#zeb-ficha .tag{border-color:var(--ln2);color:var(--tx2)}
#zeb-ficha .pasos span{background:var(--p2);border-color:var(--ln2);color:var(--tx)}
#zeb-ficha details.grupo{border-top:1px solid var(--ln);padding:6px 0}#zeb-ficha details.grupo>summary{cursor:pointer;list-style:none;display:flex;justify-content:space-between;align-items:baseline;padding:6px 0}
#zeb-ficha details.grupo>summary::after{content:'▾';color:var(--tx2)}#zeb-ficha details.grupo[open]>summary::after{content:'▴'}
#zeb-ficha details.grupo>summary h3{margin:0}
#zeb-ficha select,#zeb-ficha input[type=number],#zeb-op select{background:var(--p1);color:var(--tx);border:1px solid var(--ctl);border-radius:8px}
#zeb-ficha .restr{background:var(--p2);border:0}
#zeb-visor .op,#zeb-op .op{background:var(--p1);border:1px solid var(--ln2);border-radius:10px;color:var(--tx)}
#zeb-op{background:var(--p1);border-left:1px solid var(--ln);box-shadow:0 2px 8px rgba(60,64,67,.3)}#zeb-op h2{font:600 16px/22px Inter,system-ui,sans-serif;letter-spacing:0;text-transform:none;color:var(--tx)}
#zeb-ficha .neteo{border:1px solid var(--ln2);border-radius:12px;padding:10px 12px;background:var(--p2);margin:0 0 12px}
#zeb-ficha .neteo ul{margin:6px 0 0 16px;padding:0}#zeb-ficha .neteo li{margin:2px 0;color:var(--tx2)}
#zeb-visor .zb-pri,#zeb-op .zb-pri,#zeb-visor .btn.pri{background:var(--acc);border-color:var(--acc);color:#fff}
`;
