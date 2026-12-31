#!/bin/bash
# usage: render_all.sh WORKER NWORKERS — renders every missing 30-frame batch b with b % NWORKERS == WORKER
# into out/frames/bNNN/ (resumable: complete batches are skipped). Final 2K: scale 1.3333.
cd "$(dirname "$0")/.."
TOTAL=2048; B=30; n=$(( (TOTAL + B - 1) / B ))
for ((b = $1; b < n; b += $2)); do
  a=$((b * B)); e=$((a + B - 1)); ((e >= TOTAL)) && e=$((TOTAL - 1))
  d=$(printf "out/frames/b%03d" $b)
  [ "$(ls $d 2>/dev/null | wc -l)" -eq $((e - a + 1)) ] && continue
  rm -rf $d; scripts/part.sh $a $e ${d}_tmp 1.3333 > out/frames/log_$b.txt 2>&1 && mv ${d}_tmp $d
  [ -d $d ] && echo "batch $b done $(date +%T)"
done
