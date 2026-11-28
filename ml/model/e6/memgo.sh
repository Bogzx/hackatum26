#!/usr/bin/env bash
# memgo.sh <cmd...>: run inside a gpuslot; start only when the card has > 3.5 GB free, one of my jobs starting at a
# time (120 s start lock while it loads its data). Exits with <cmd>'s status.
set -euo pipefail
LOCK=${LOCK:-/workspace/d2-e6/runs2/.start.lock}
FREE_MB=${FREE_MB:-3500}
exec 8>"$LOCK"
flock 8
until [ "$(nvidia-smi --query-gpu=memory.free --format=csv,noheader,nounits | head -1)" -gt "$FREE_MB" ]; do sleep 20; done
"$@" &
pid=$!
sleep "${START_HOLD:-120}" || true
flock -u 8
wait $pid
