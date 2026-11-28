#!/usr/bin/env bash
# The three overlap gates over E6 screen files; fails closed. Writes $D/gate-{testset,pairs,realdev}.txt and, only
# when every gate exits 0 AND prints exactly one "<file>: 0 of N ..." line per file, $D/GATES_OK (the files' list
# and the gate outputs' sha256). Anything else removes GATES_OK and exits 1.
# Usage: D=<data dir> EVAL=<repo eval dir> bash gates.sh <screens.jsonl>...
set -euo pipefail
D=${D:?data dir}
EVAL=${EVAL:?eval dir}
export PATH=/workspace/node/bin:$PATH
[ $# -gt 0 ] || { echo "no screen files" >&2; exit 1; }
rm -f "$D/GATES_OK"
cd "$EVAL"
check() {  # <gate name> <npm script> [extra overlap-cli args...]; files come from FILES
  local g=$1 script=$2; shift 2
  if ! npm run -s "$script" -- "$@" "${FILES[@]}" > "$D/gate-$g.txt" 2>&1; then
    echo "gate $g FAILED (exit != 0)" >&2; return 1
  fi
  local lines zero
  lines=$(wc -l < "$D/gate-$g.txt")
  zero=$(grep -c ': 0 of [0-9]* identifying' "$D/gate-$g.txt" || true)
  if [ "$lines" -ne "${#FILES[@]}" ] || [ "$zero" -ne "${#FILES[@]}" ]; then
    echo "gate $g FAILED: $zero of ${#FILES[@]} files clean, $lines lines" >&2; return 1
  fi
  echo "gate $g: ${#FILES[@]} files, 0 hits"
}
FILES=("$@")
check testset testset:overlap &
p1=$!
check pairs pairs:overlap &
p2=$!
check realdev testset:overlap --dir realdev &
p3=$!
rc=0
wait $p1 || rc=1
wait $p2 || rc=1
wait $p3 || rc=1
[ $rc -eq 0 ] || { echo "GATES FAILED" >&2; exit 1; }
{ printf '%s\n' "$@"; sha256sum "$D"/gate-testset.txt "$D"/gate-pairs.txt "$D"/gate-realdev.txt; } > "$D/GATES_OK"
echo "GATES OK"
