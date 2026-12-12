#!/bin/sh
# From the checkout root. All Blender invocations are sequential.
set -eu
export PYTHONDONTWRITEBYTECODE=1
kit=tools/assets/aaa-art/title-aaa/a2-lunge
out=artifacts/nextgen/aaa-art/title-aaa/a2-lunge
mkdir -p "$out/work" "$out/previz" "$out/plates" "$out/review"
# Export the current marine and the game's pose before staging the cover.
node scripts/nextgen/studio.mjs --only='^portrait-breacher$' --out=artifacts/cast-prep
blender -b -t 4 --python-exit-code 1 -P "$kit/pose.py" > "$out/work/pose.log" 2>&1
sh "$kit/render.sh" finish eye
node "$kit/finish.cjs" study
sh "$kit/render.sh" final eye
node "$kit/finish.cjs"
