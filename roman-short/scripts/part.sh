#!/bin/bash
# usage: part.sh FROM TO OUTDIR SCALE  — renders a JPEG frame range in its own browser
cd "$(dirname "$0")/.."
export TMPDIR=/tmp/claude-0/s/113797547302/scratchpad/rtmp
npx remotion render out/bundle2 RomanShort "$3" --sequence --image-format=jpeg --jpeg-quality=94 \
  --frames=$1-$2 --concurrency=1 --scale=$4 --timeout=900000 \
  --browser-executable=/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell --gl=swangle ${PROPS:+--props=$PROPS}
