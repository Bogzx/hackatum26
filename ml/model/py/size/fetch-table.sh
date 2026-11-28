#!/usr/bin/env bash
# On dev1: copy the scored points from the pod and build the table.
# Usage: PY=<python> fetch-table.sh <pod work dir, e.g. gpu2:/workspace/e9> <eval dir at f1b50e2> <local points dir>
set -euo pipefail
SRC=${1:?pod work dir}
EVAL=${2:?eval dir at the core pin}
PTS=${3:?local points dir}
HERE=$(cd "$(dirname "$0")" && pwd)
mkdir -p "$PTS"
rsync -rt --include='*.json' --include='*.realdev.jsonl' --exclude='*' "$SRC/points/" "$PTS/"
"${PY:-python3}" "$HERE/table.py" "$PTS" "$EVAL" "$HERE/../../size-results"
