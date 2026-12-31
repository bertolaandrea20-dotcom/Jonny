#!/bin/bash
# usage: COMP=MyShort part.sh FROM TO OUTDIR SCALE — renders a JPEG frame range in its own browser (one CPU each).
# Needs a pre-built bundle: npx remotion bundle src/index.ts --out-dir=out/bundle
# Optional PROPS='{"post":{...}}' passes inputProps.
cd "$(dirname "$0")/.."
export TMPDIR=${REMOTION_TMP:-/tmp/remotion-tmp}; mkdir -p "$TMPDIR"
BROWSER=${BROWSER_EXE:-/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell}
npx remotion render ${BUNDLE:-out/bundle} "$COMP" "$3" --sequence --image-format=jpeg --jpeg-quality=94 \
  --frames=$1-$2 --concurrency=1 --scale=$4 --timeout=900000 \
  ${BROWSER:+--browser-executable=$BROWSER} --gl=${GL:-swangle} ${PROPS:+--props=$PROPS}
