#!/bin/bash
# usage: COMP=MyShort TOTAL=2090 render_all.sh WORKER NWORKERS
# Renders every missing 30-frame batch b with b % NWORKERS == WORKER into out/frames/bNNN/ at 2K (scale 1.3333).
# Resumable: complete batches are skipped, so rerun it after a crash, a container restart or a 2 h tool timeout.
# Run one worker per CPU core: for k in 0 1 2 3; do scripts/render_all.sh $k 4 & done; wait
cd "$(dirname "$0")/.."
B=30; n=$(( (TOTAL + B - 1) / B )); mkdir -p out/frames
for ((b = $1; b < n; b += $2)); do
  a=$((b * B)); e=$((a + B - 1)); ((e >= TOTAL)) && e=$((TOTAL - 1))
  d=$(printf "out/frames/b%03d" $b)
  [ "$(ls $d 2>/dev/null | wc -l)" -eq $((e - a + 1)) ] && continue
  rm -rf $d ${d}_tmp; scripts/part.sh $a $e ${d}_tmp 1.3333 > out/frames/log_$b.txt 2>&1 && mv ${d}_tmp $d
  [ -d $d ] && echo "batch $b done $(date +%T)"
done
