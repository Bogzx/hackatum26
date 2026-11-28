#!/usr/bin/env bash
# Probe: the E6 pipeline stops when a gate fails or a run fails. Runs gates.sh, sweep.sh and run.sh against fake
# npm / nvidia-smi / gpuslot / python in a scratch dir; no pod, no GPU. Usage: bash ml/model/e6/test_failclosed.sh
set -uo pipefail
HERE=$(cd "$(dirname "$0")" && pwd)
T=$(mktemp -d)
mkdir -p "$T/bin" "$T/data" "$T/eval" "$T/runs" "$T/code"
fail=0
ok() { echo "ok   $1"; }
bad() { echo "FAIL $1"; fail=1; }
# fake npm: FAKE_NPM=exit7 -> exit 7; =hit -> one file with a hit, exit 0 (a gate that lies); else clean lines
cat > "$T/bin/npm" <<'EOF'
#!/usr/bin/env bash
shift 2  # run -s
shift    # script
[ "$1" = "--" ] && shift
[ "${1:-}" = "--dir" ] && shift 2
case ${FAKE_NPM:-clean} in
  exit7) exit 7;;
  hit) echo "$1: 1 of 95 identifying test-set values (x)"; shift; for f in "$@"; do echo "$f: 0 of 95 identifying test-set values"; done;;
  short) echo "$1: 0 of 95 identifying test-set values";;
  *) for f in "$@"; do echo "$f: 0 of 95 identifying test-set values"; done;;
esac
EOF
printf '#!/usr/bin/env bash\necho 20000\n' > "$T/bin/nvidia-smi"
printf '#!/usr/bin/env bash\nexec "$@"\n' > "$T/bin/gpuslot"
printf '#!/usr/bin/env bash\necho trained >> %s/trained.txt\nexit ${FAKE_PY:-0}\n' "$T" > "$T/bin/python"
chmod +x "$T/bin/"*
export PATH="$T/bin:$PATH"
touch "$T/a.jsonl" "$T/b.jsonl"
G="env D=$T/data EVAL=$T/eval bash $HERE/gates.sh $T/a.jsonl $T/b.jsonl"

FAKE_NPM=exit7 $G > /dev/null 2>&1 && bad "gates exit 0 when npm exits 7" || ok "gates fail when a gate command fails"
[ -f "$T/data/GATES_OK" ] && bad "GATES_OK written after a failed gate" || ok "no GATES_OK after a failed gate"
FAKE_NPM=hit $G > /dev/null 2>&1 && bad "gates exit 0 on a reported hit" || ok "gates fail on a reported hit even with exit 0"
FAKE_NPM=short $G > /dev/null 2>&1 && bad "gates exit 0 when a file is missing from the output" || ok "gates fail on missing lines"

R="env D=$T/data RUNS=$T/runs CODE=$T/code PY=$T/bin/python GPUSLOT=$T/bin/gpuslot LOCK=$T/lock START_HOLD=0"
printf 'r1 --seed 0\nr2 --seed 1\n' > "$T/queue.txt"
$R QUEUE="$T/queue.txt" bash "$HERE/sweep.sh" > /dev/null 2>&1 && bad "sweep starts without GATES_OK" || ok "sweep refuses to start without GATES_OK"
[ -f "$T/trained.txt" ] && bad "a run trained without GATES_OK" || ok "nothing trained without GATES_OK"

FAKE_NPM=clean $G > /dev/null 2>&1 && ok "gates pass on clean output" || bad "gates fail on clean output"
[ -f "$T/data/GATES_OK" ] && ok "GATES_OK written after clean gates" || bad "no GATES_OK after clean gates"
FAKE_PY=3 $R bash "$HERE/run.sh" r0 --seed 0 > /dev/null 2>&1 && bad "run.sh exit 0 when the trainer exits 3" || ok "run.sh fails when the trainer fails"
FAKE_PY=3 $R QUEUE="$T/queue.txt" bash "$HERE/sweep.sh" > /dev/null 2>&1 && bad "sweep exit 0 with failed runs" || ok "sweep fails when a run fails"
FAKE_PY=0 $R QUEUE="$T/queue.txt" bash "$HERE/sweep.sh" > /dev/null 2>&1 && ok "sweep passes when runs pass" || bad "sweep fails on passing runs"

rm -f "$T/bin/"* "$T/a.jsonl" "$T/b.jsonl" "$T/queue.txt" "$T/trained.txt" "$T/lock" "$T/data/"gate-*.txt "$T/data/GATES_OK"
rm -rf -- "${T:?}/runs" && rmdir "$T/bin" "$T/data" "$T/eval" "$T/code" "$T"
[ $fail -eq 0 ] && echo "ALL OK" || { echo "SOME FAILED"; exit 1; }
