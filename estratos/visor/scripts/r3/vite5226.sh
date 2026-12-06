#!/bin/bash
# Reinicia el vite de R3 (puerto 5226, sin HMR: recargar = ver los cambios).
pkill -f "port 5226 --strictPort" 2>/dev/null; sleep 0.5
cd /home/jeanfb/proyectos/infra-futuro/visor
(timeout 3000 npx vite --config src/inmersion/vite.verif.config.ts --host 127.0.0.1 --port 5226 --strictPort > /home/jeanfb/.cache/claude-tmp/r3-vite.log 2>&1 &)
for i in $(seq 1 30); do curl -s -o /dev/null http://127.0.0.1:5226/ && break; sleep 0.3; done
