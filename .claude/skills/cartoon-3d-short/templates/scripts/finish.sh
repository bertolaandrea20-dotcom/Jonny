#!/bin/bash
# usage: TOTAL=2090 NAME=my_short finish.sh — captions + 2K frames + mix.wav -> out/$NAME_2k.mp4, then frame QA.
# Expects SCRIPT.md, voice/words.json, audio/out/mix.wav, out/shots.json (see short_qa.py).
cd "$(dirname "$0")/.."
python3 tools/captions.py SCRIPT.md voice/words.json out/captions.ass
ls out/frames/b???/*.jpeg | sort -V > out/frames/list.txt
n=$(wc -l < out/frames/list.txt); echo "frames: $n"; [ "$n" -eq "$TOTAL" ] || exit 1
awk '{print "file '"'"'" ENVIRON["PWD"] "/" $0 "'"'"'"; print "duration 0.0333333"}' out/frames/list.txt > out/frames/concat.txt
ffmpeg -y -v error -f concat -safe 0 -i out/frames/concat.txt -i audio/out/mix.wav -map 0:v:0 -map 1:a:0 \
  -vf "scale=1440:2560:flags=lanczos,fps=30,ass=out/captions.ass" -frames:v $TOTAL -c:v libx264 -preset slow -crf 16 -pix_fmt yuv420p -profile:v high \
  -c:a aac -b:a 256k -ar 48000 -movflags +faststart -shortest out/${NAME}_2k.mp4
python3 scripts/short_qa.py out/${NAME}_2k.mp4 out/qa out/shots.json
