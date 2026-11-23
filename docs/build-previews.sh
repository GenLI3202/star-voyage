#!/bin/sh
# Rebuild docs/images from docs/render-previews.ts (needs bun, ffmpeg and Google Chrome).
set -e
cd "$(dirname "$0")"
bun render-previews.ts
CHROME="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
mkdir -p images _build/prof
# Chrome's blink setting: 0 is the dark colour scheme, 1 the light one.
shot() { # html png scheme
  scheme=0; [ "$3" = light ] && scheme=1
  "$CHROME" --headless=new --disable-gpu --hide-scrollbars --user-data-dir="$PWD/_build/prof/$$-$(basename "$2" .png)" \
    --blink-settings=preferredColorScheme=$scheme --window-size=1600,900 --screenshot="$2" "file://$PWD/$1" >/dev/null 2>&1
}
export -f shot 2>/dev/null || true
python3 - <<'PY'
import json, subprocess, os, glob
from concurrent.futures import ThreadPoolExecutor
CH = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
m = json.load(open('_build/manifest.json'))
jobs = []
for s in m:
    for i in range(s['frames']):
        h = f"_build/{s['name']}/{i:03d}.html"
        jobs.append((h, h[:-5] + '.png', 0 if s['scheme'] == 'dark' else 1))
def run(j):
    h, png, sc = j
    prof = os.path.abspath(png[:-4] + '.prof')
    subprocess.run([CH, '--headless=new', '--disable-gpu', '--hide-scrollbars', f'--user-data-dir={prof}',
                    f'--blink-settings=preferredColorScheme={sc}', '--window-size=1600,900',
                    f'--screenshot={os.path.abspath(png)}', 'file://' + os.path.abspath(h)],
                   stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, timeout=60)
    subprocess.run(['rm', '-rf', prof])
with ThreadPoolExecutor(6) as ex:
    list(ex.map(run, jobs))
for s in m:
    n = s['name']
    if s['kind'] == 'still':
        subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', f'_build/{n}/000.png', '-q:v', '3', f'images/{n}.jpg'], check=True)
    else:
        subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-framerate', str(s['fps']), '-i', f'_build/{n}/%03d.png',
                        '-vf', 'scale=720:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=80:stats_mode=diff[p];[b][p]paletteuse=dither=bayer:bayer_scale=4:diff_mode=rectangle',
                        '-loop', '0', f'images/{n}.gif'], check=True)
PY
rm -rf _build/prof
ls -la images
