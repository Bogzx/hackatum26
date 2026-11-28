#!/usr/bin/env bash
# A config's leaderboard rows on dev1: the shared scorer (ml/bakeoff/score.sh) on preds.sh's files, and one more row
# for the model leave-one-app-out file (each stock app scored by the model that never saw it).
#   row.sh <preds dir> <name> <budget> <file the phone ships>...
# SCORE: the shared score.sh (default ml/bakeoff/score.sh of this tree).
set -euo pipefail
P=${1:?preds dir}
N=${2:?name}
B=${3:?budget: the floor\'s harmless words at the scoring commit + 17}
shift 3
SCORE=${SCORE:-$(cd "$(dirname "$0")/.." && pwd)/score.sh}
"$SCORE" --name "$N" --budget "$B" --devpairs "$P/devpairs.jsonl" --realdev "$P/realdev.jsonl" \
  --devhard "$P/devhard.jsonl" --heldout "$P/heldout.jsonl" --bytes "$@" --json "$P/row.json"
if [ -f "$P/realdev-loao.jsonl" ]; then
  "$SCORE" --name "$N, model leave-one-app-out" --budget "$B" --realdev "$P/realdev-loao.jsonl" --bytes "$@" \
    --json "$P/row-loao.json"
fi
