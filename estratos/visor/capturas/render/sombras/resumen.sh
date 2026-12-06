#!/bin/bash
# uso: ./resumen.sh etiqueta 'json'
cd /home/jeanfb/proyectos/infra-futuro/visor/capturas/render/sombras
timeout 300 node prueba.mjs "$1" "$2" > "$1.json" 2>&1
python3 -c "
import json,sys;d=json.load(open('$1.json'));c=d.pop('consola');print('$1',{k:d.get(k) for k in ['fase','ctxPerdido','sombras','tipo','fps','p95ms','cpuRenderMedMs','gpuSyncMedMs','progs','calls','error','err']},'perdidos',[(round(p['t']),p['cls'][:9]) for p in d.get('perdidos') or []],'progErr',len(d.get('progErr') or []));[print('  ',x[:220].replace(chr(10),' | ')) for x in c[:4]]"
