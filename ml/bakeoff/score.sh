#!/usr/bin/env bash
# One command: prediction files in, the leaderboard row out. Run on dev1 (needs git and node).
#   ml/bakeoff/score.sh --name <system> [--devpairs f] [--realdev f] [--devhard f] [--heldout f] [--budget n]
#                       [--threshold t] --bytes <model files...> [--onnx <model to time>]
# BAKEOFF_BUNDLE: the shared inputs (default <main clone>/private/bakeoff, a copy of gpu:/workspace/shared/bakeoff).
# BAKEOFF_EVAL: an eval/ directory to score with (default: core and eval at BAKEOFF_PIN, plus eval/devhard, under out/).
# BAKEOFF_PIN: the scoring commit (default f1b50e2; at the floor freeze, the freeze commit and a bundle made at it).
# BAKEOFF_PY: python with numpy and onnxruntime for --onnx timing.
set -euo pipefail
HERE=$(cd "$(dirname "$0")" && pwd)
PIN=${BAKEOFF_PIN:-f1b50e2}
DEVHARD=70e612c # eval/devhard (PR #333)
RELABEL=9c821a1 # ml/model/py/relabel.py: how clock times are read (core #337)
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
  if [ ! -e "$EVAL/devhard/nodes.jsonl" ]; then
    git -C "$HERE/../.." archive --format=tar "$DEVHARD" eval/devhard | tar -x -C "$HERE/out/pin-$PIN"
  fi
fi
RULE=$HERE/out/relabel-$RELABEL
if [ ! -e "$RULE/relabel.py" ]; then
  mkdir -p "$RULE"
  git -C "$HERE/../.." show "$RELABEL:ml/model/py/relabel.py" > "$RULE/relabel.py.tmp"
  mv "$RULE/relabel.py.tmp" "$RULE/relabel.py"
fi
export PYTHONPATH=$RULE
PY=${BAKEOFF_PY:-$(main_clone)-mlmodel/ml/model/py/.venv/bin/python}
[ -x "$PY" ] || PY=python3
exec python3 "$HERE/score.py" --bundle "$BUNDLE" --eval-dir "$EVAL" --time-python "$PY" "$@"
