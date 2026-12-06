#!/bin/bash
# (Re)inicia el vite de verificación de la inmersión en el puerto 5199 (solo el proceso que este script lanzó).
PIDF=/home/jeanfb/proyectos/Infra-2026/estratos/scripts/inmersion/vite5199.pid
[ -f "$PIDF" ] && kill "$(cat $PIDF)" 2>/dev/null && sleep 1
[ "$1" = "stop" ] && { rm -f "$PIDF"; exit 0; }
cd /home/jeanfb/proyectos/Infra-2026/estratos/visor
setsid timeout 3000 node node_modules/vite/bin/vite.js --config src/inmersion/vite.verif.config.ts --host 127.0.0.1 --port 5199 --strictPort > /home/jeanfb/proyectos/Infra-2026/estratos/scripts/inmersion/vite5199.log 2>&1 &
echo $! > "$PIDF"
sleep 3; tail -3 /home/jeanfb/proyectos/Infra-2026/estratos/scripts/inmersion/vite5199.log
