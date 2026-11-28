#!/usr/bin/env bash
# One command: prediction files in, the leaderboard row out. Run on dev1 (needs git and node).
#   ml/bakeoff/score.sh --name <system> [--devpairs f] [--realdev f] [--heldout f] [--threshold t]
#                       --bytes <model files...> --ms '<ms per screen, 1 CPU thread (machine)>'
# BAKEOFF_BUNDLE: the shared inputs (default <main clone>/private/bakeoff, a copy of gpu:/workspace/shared/bakeoff).
# BAKEOFF_EVAL: an eval/ directory to score realdev with (default: core and eval at the pinned commit, under out/).
set -euo pipefail
HERE=$(cd "$(dirname "$0")" && pwd)
PIN=f1b50e2
main_clone() { dirname "$(git -C "$HERE" rev-parse --path-format=absolute --git-common-dir)"; }
BUNDLE=${BAKEOFF_BUNDLE:-$(main_clone)/private/bakeoff}
EVAL=${BAKEOFF_EVAL:-}
if [ -z "$EVAL" ]; then
  EVAL=$HERE/out/pin-$PIN/eval
  if [ ! -e "$EVAL/node_modules" ]; then
    mkdir -p "$HERE/out/pin-$PIN"
    git -C "$HERE/../.." archive --format=tar "$PIN" core eval | tar -x -C "$HERE/out/pin-$PIN"
    (cd "$EVAL" && npm ci --silent --no-audit --no-fund)
  fi
fi
exec python3 "$HERE/score.py" --bundle "$BUNDLE" --eval-dir "$EVAL" "$@"
