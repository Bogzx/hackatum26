# E6 data v2: generator/lookup/relabel at repo2 (5de6c83 = main d13af77 + E6), core f1b50e2 (repo) for drop + encode: one shard = e6_gen -> lookup variants (rate 0.3, sheet 0.5)
# -> clock-time relabel -> drop overlaps -> word-blind encode.  Args: <split> <index> <steps> <seed> <gen args...>
set -euo pipefail
export PATH=/workspace/node/bin:$PATH
PY=/root/d2/venv/bin/python
S=$1; I=$2; N=$3; SEED=$4; shift 4
R=/workspace/d2-e6/repo2/ml/model; O=/workspace/d2-e6/data2/$S; mkdir -p $O
cd $R/py
$PY e6_gen.py --out $O/s$I.raw.jsonl --n $N --start $((I * N)) --seed $SEED "$@"
$PY lookup.py --in $O/s$I.raw.jsonl --out $O/s$I.lk.jsonl --rate 0.3 --sheet-rate 0.5 --seed $((SEED + 50000)) > $O/s$I.lk.log
$PY relabel.py --in $O/s$I.lk.jsonl --out $O/s$I.rl.jsonl > $O/s$I.rl.log
cd /workspace/d2-e6/repo/ml/model/js && npx tsx src/drop-overlap-cli.ts $O/s$I.rl.jsonl $O/s$I.jsonl > $O/s$I.drop.log
npx tsx src/e6-ids-cli.ts $O/s$I.jsonl $O/s$I > $O/s$I.ids.log
rm $O/s$I.raw.jsonl $O/s$I.lk.jsonl $O/s$I.rl.jsonl
