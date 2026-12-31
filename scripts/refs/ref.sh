#!/bin/sh
# ref.sh <spec name without .spec.ts>: runs one drawing file on the old build and keeps pictures and measurements
S=$1; cd /home/claude/goserve/app; mkdir -p /home/claude/work/build/ref/raw/$S
for P in 4180 4181; do curl -s -o /dev/null localhost:$P || (nohup npx vite preview --port $P --strictPort > /home/claude/work/build/preview$P.log 2>&1 &); done; sleep 2
KA_LIB=1 RA_LIB=1 AA_LIB=1 RV_SPEC=$S RV_MATCH="/$S\\.spec\\.ts\$" timeout ${T:-570} npx playwright test -c /home/claude/work/build/ref.config.ts ${2:+-g "$2"} 2>&1 | grep -E "passed|failed|Error:|skipped" | cut -c1-200 | tail -${N:-6}
ls /home/claude/work/build/ref/raw/$S | grep -c json
