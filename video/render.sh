#!/usr/bin/env bash
# Builds the video and renders it to out/demo.mp4, capped and at low priority.
#   ./render.sh [--final] [--silent] [--emulator] [--invoice] [--no-shade] [--ask-first-app]
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")"
export HYPERFRAMES_NO_TELEMETRY=1 DO_NOT_TRACK=1
# HyperFrames refuses a cache under a group-writable directory, which ~/.cache often is.
export HYPERFRAMES_CACHE_DIR=${HYPERFRAMES_CACHE_DIR:-$HOME/.local/share/hackatum26-video/hf}
mkdir -p -m 700 "$HYPERFRAMES_CACHE_DIR" out
hf="$PWD/node_modules/.bin/hyperframes"
node build.mjs "$@"
"$hf" browser ensure >/dev/null
capped=(nice -n 15)
command -v systemd-run >/dev/null && capped=(systemd-run --user --scope -q -p MemoryMax=6G nice -n 15)
"$hf" lint .build
"${capped[@]}" "$hf" render .build -o "$PWD/out/demo.mp4" -w 2 -q delivery
ffprobe -v error -show_entries stream=codec_name,width,height:format=duration,size -of compact out/demo.mp4
