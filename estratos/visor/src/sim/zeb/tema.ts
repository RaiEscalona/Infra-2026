// BIM 06-12 · tema NETEO para el visor BIM 3D y el panel de oportunidades: fondo oscuro, acento violeta, tipografía del shell.
// Se inyecta DESPUÉS del CSS original de zeb (visor3d.ts y oportunidades.ts) y solo sobrescribe colores, jerarquía y espaciado.
export const TEMA = `
#zeb-visor,#zeb-op{--bg:#0c0a14;--p1:#15121f;--p2:#1c1829;--ln:rgba(167,139,250,.18);--ln2:#2a2540;--tx:#ece9f5;--tx2:#b9b3cc;--tx3:#8a83a3;--acc:#a78bfa;--ok:#4ade80;--mal:#fb7185;
  background:var(--bg);color:var(--tx);font:13px/1.5 Inter,system-ui,sans-serif}
#zeb-visor header{background:rgba(14,12,22,.92);border-bottom:1px solid var(--ln);backdrop-filter:blur(8px);padding:10px 14px}
#zeb-visor header h2{font:600 13px ui-monospace,SFMono-Regular,monospace;letter-spacing:.08em;text-transform:uppercase;color:#fff}
#zeb-visor .seg{border-color:var(--ln2);border-radius:10px}#zeb-visor .seg button,#zeb-visor .btn,#zeb-op .zb{background:var(--p2);color:var(--tx);border-color:var(--ln2)}
#zeb-visor .seg button+button{border-left-color:var(--ln2)}
#zeb-visor .seg button[aria-pressed=true]{background:var(--acc);color:#120b24;font-weight:600}
#zeb-visor .btn{border-radius:10px}#zeb-visor .btn:hover,#zeb-op .zb:hover{border-color:var(--acc)}
#zeb-visor button:focus-visible{outline:2px solid var(--acc)}
#zeb-visor .hora{display:inline-flex;align-items:center;gap:6px;color:var(--tx2);font:12px ui-monospace,monospace}#zeb-visor .hora input{accent-color:var(--acc);width:110px}
#zeb-div{background:rgba(255,255,255,.92);width:2px;margin-left:-1px;box-shadow:0 0 0 1px rgba(12,10,20,.4),0 0 18px rgba(167,139,250,.5)}
#zeb-div span{background:var(--acc);color:#120b24;width:34px;height:34px;box-shadow:0 4px 14px #0008}
#zeb-lienzo .et{background:rgba(12,10,20,.72);backdrop-filter:blur(6px);border:1px solid var(--ln);font:600 11px ui-monospace,monospace;letter-spacing:.12em;text-transform:uppercase;top:14px}
#zeb-leyenda{background:rgba(12,10,20,.78);backdrop-filter:blur(6px);border:1px solid var(--ln);border-radius:10px;color:var(--tx2)}
#zeb-info{background:rgba(21,18,31,.96);border-color:var(--ln);border-radius:12px}
#zeb-ficha{background:var(--bg);border-left:1px solid var(--ln);padding:16px 18px}
#zeb-ficha h3{color:var(--acc);font:600 11px ui-monospace,monospace;letter-spacing:.16em}
#zeb-ficha small,#zeb-info small,#zeb-op small{color:var(--tx3)}#zeb-ficha .cambio p{color:var(--tx2)}
#zeb-ficha .pos{color:var(--mal)}#zeb-ficha .neg{color:var(--ok)}
#zeb-ficha .kpis{gap:8px}#zeb-ficha .kpi{background:var(--p1);border:1px solid var(--ln);border-radius:12px;padding:10px 12px}
#zeb-ficha .kpi b{font:600 20px Inter,system-ui,sans-serif;letter-spacing:-.01em;color:#fff}#zeb-ficha .kpi b.neg{color:var(--ok)}#zeb-ficha .kpi b.pos{color:var(--mal)}
#zeb-ficha .kpi.hero{grid-column:1/-1;background:linear-gradient(135deg,rgba(124,92,255,.22),rgba(21,18,31,.9));border-color:rgba(167,139,250,.45)}
#zeb-ficha .kpi.hero b{font-size:28px}
#zeb-ficha .cambio{background:var(--p1);border-color:var(--ln2);border-radius:10px}
#zeb-ficha .tag{border-color:var(--ln2);color:var(--tx2)}
#zeb-ficha details.grupo{border-top:1px solid var(--ln2);padding:6px 0}#zeb-ficha details.grupo>summary{cursor:pointer;list-style:none;display:flex;justify-content:space-between;align-items:baseline;padding:6px 0}
#zeb-ficha details.grupo>summary::after{content:'▸';color:var(--tx3)}#zeb-ficha details.grupo[open]>summary::after{content:'▾'}
#zeb-ficha details.grupo>summary h3{margin:0}
#zeb-ficha select,#zeb-ficha input[type=number]{background:var(--p2);color:var(--tx);border-color:var(--ln2)}
#zeb-ficha .restr{background:var(--p1);border-color:var(--ln2)}
#zeb-visor .op,#zeb-op .op{background:var(--p1);border-color:var(--ln2);border-radius:10px}
#zeb-op{background:rgba(12,10,20,.97);border-left:1px solid var(--ln)}#zeb-op h2{font:600 12px ui-monospace,monospace;letter-spacing:.14em;text-transform:uppercase;color:var(--acc)}
#zeb-op select{background:var(--p2);border-color:var(--ln2)}
#zeb-ficha .neteo{border:1px solid rgba(167,139,250,.35);border-radius:12px;padding:10px 12px;background:rgba(124,92,255,.08);margin:0 0 12px}
#zeb-ficha .neteo ul{margin:6px 0 0 16px;padding:0}#zeb-ficha .neteo li{margin:2px 0;color:var(--tx2)}
`;
