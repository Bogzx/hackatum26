#!/usr/bin/env bash
# E6.md rows for finished ho-train runs: held-out-family AUC (prior + g, and g alone), devpairs-v2 pairwise accuracy
# with 95% CI (prior + g, and g alone), and realdev at the matched budget with main's scorer (candidate check on,
# full-precision threshold), and devhard (floor + model at the floor's own budget; EVAL needs a devhard/ dir).
# One markdown row per run with a metrics.json; fails closed on a scorer error.
# Usage: D=<data dir> EVAL=<eval dir with --candidates> CODE_ROOT=<repo copy> bash rows.sh <runs dir>
#        [budget=68]
set -euo pipefail
RUNS=$(realpath "${1:?runs dir}")
BUDGET=${2:-68}
D=${D:?data dir}
EVAL=${EVAL:?eval dir}
ROOT=${CODE_ROOT:?repo copy}
PY=${PY:-python3}
export PATH=/workspace/node/bin:$PATH
echo "| run | data | seed | g params | held-out AUC (prior+g / g) | devpairs all | devpairs node (prior+g / g) | realdev excl. clock (budget $BUDGET) | all | word-names | harmless | devhard budget (floor's) | devhard excl. clock | devhard word-names |"
echo "|---|---|---|---|---|---|---|---|---|---|---|---|---|---|"
for R in "$RUNS"/*/; do
  R=${R%/}
  [ -f "$R/metrics.json" ] || continue
  [ -f "$R/realdev-pred.jsonl" ] || { echo "$R: no realdev-pred.jsonl" >&2; exit 1; }
  printf '{"encoding_core": "%s", "encoder": "e6 word-blind", "run": "%s"}\n' "$(cat "$D/ENCODED_AT")" \
    "$(basename "$R")" > "$R/realdev-pred.meta.json"
  (cd "$EVAL" && npm run -s realdev:score -- --pred "e6=$R/realdev-pred.jsonl" --budget "$BUDGET" --candidates \
    > "$R/realdev-score.txt")
  (cd "$ROOT/eval" && npx tsx ../ml/model/js/src/e6-matched.ts realdev "$R/realdev-pred.jsonl" "$BUDGET" \
    > "$R/realdev-matched.json")
  prior=$("$PY" -c "import json,sys; print(json.load(open(sys.argv[1])).get('prior') or '')" "$R/config.json")
  (cd "$ROOT/ml/model/py" && "$PY" e6_dump.py --run "$R" --prior "$prior" --set "devhard=$D/devhard" --out "$R/dump" \
    > /dev/null)
  cp "$R/realdev-pred.meta.json" "$R/dump/devhard-pred.meta.json"
  (cd "$EVAL" && npx tsx src/testset/cli.ts --dir devhard --pred "e6=$R/dump/devhard-pred.jsonl" --candidates \
    > "$R/devhard-score.txt")
  "$PY" - "$R" "$D" <<'PY'
import json, re, sys
from pathlib import Path
r = Path(sys.argv[1])
m = json.load(open(r / "metrics.json"))
op = json.load(open(r / "realdev-matched.json"))
cfg = json.load(open(r / "config.json"))
row = [ln for ln in open(r / "devhard-score.txt") if ln.startswith("floor + e6") and "(matched)" in ln]
cols = row[0].split() if row else []
dh = (cols[-5], cols[-3]) if row else ("-", "-")  # excl. clock times, word-names
bud = re.search(r"matched over-masking budget: (\d+) harmless", open(r / "devhard-score.txt").read())
data = Path(cfg["data"]).name
h = m["heldout"]
p, g = m["devpairs"], m.get("devpairs_g_only") or {}
def acc(x):
    return f'{100 * x["acc"]:.1f} [{100 * x["ci"][0]:.1f}, {100 * x["ci"][1]:.1f}]'
go = f'{h["g_only_auc"]:.3f}' if h.get("g_only_auc") is not None else "-"
gn = f'{100 * g["node"]["acc"]:.1f}' if g else "-"
params = "0 (prior only)" if cfg.get("prior_only") else f'{m["params"]:,}'
print(f'| {r.name} | {data} | {cfg["seed"]} | {params} | {h["auc"]:.3f} / {go} | {acc(p["all"])} | {acc(p["node"])} / {gn} | '
      f'{op["values_leaked_excl_clock_times"]} | {op["values_leaked"]} | {op["word_names_leaked"]} | '
      f'{op["harmless_hidden"]} | {bud.group(1) if bud else "-"} | {dh[0]} | {dh[1]} |')
PY
done
