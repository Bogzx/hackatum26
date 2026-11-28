#!/usr/bin/env bash
# The E6 queue: every line of queue.txt through run.sh, 3 at a time. Refuses to start without $D/GATES_OK; exits 1
# when any run failed (xargs returns 123).
set -euo pipefail
D=${D:-/workspace/d2-e6/data2}
HERE=$(cd "$(dirname "$0")" && pwd)
QUEUE=${QUEUE:-$HERE/queue.txt}
[ -f "$D/GATES_OK" ] || { echo "no $D/GATES_OK: gates have not passed, not starting" >&2; exit 1; }
grep -v '^#' "$QUEUE" | xargs -P "${JOBS:-3}" -L 1 bash "$HERE/run.sh"
echo SWEEP DONE
