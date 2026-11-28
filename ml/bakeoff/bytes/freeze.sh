#!/usr/bin/env bash
# freeze.sh <commit> <stage> [train args...]: BX at a scoring commit (run on dev1; pods `gpu` for encoding, `gpu2`
# for training, since the 4090 is ml-model's 00:10-00:40). Stages, in order:
#   encode  repo copy at <commit> on gpu (core, eval, ml/model; node_modules from the f1b50e2 copy if the lock is
#           unchanged, else npm ci), encode.sh, bx.py prep; then copy prep + the labels/meta it needs to gpu2
#   train   <name> <bx.py train args>: one run on gpu2 from that prep (via run.sh, so it holds a GPU slot)
#   ship    <name>: export (packed weights), ship the model dir, fetch it to out/ship/<name>, copy it to
#           gpu:/workspace/shared/bakeoff-bytes/<name>
#   thresh  <name>: realdev predictions with predict.sh from a detached worktree at <commit>; eval's realdev scorer
#           there at the floor's budget + 17, threshold printed at full precision
set -euo pipefail
C=${1:?commit}; STAGE=${2:?stage}; shift 2
HERE=$(cd "$(dirname "$0")" && pwd)
MAIN=$(dirname "$(git -C "$HERE" rev-parse --path-format=absolute --git-common-dir)")
SHORT=$(git -C "$MAIN" rev-parse --short=7 "$C")
W=/workspace/bakeoff-bytes
FZ=/root/bx-freeze-$SHORT  # container disks: /workspace is near its quota on both pods (22:07)
SCR=${SCR:-$HERE/out/freeze-$SHORT}
mkdir -p "$SCR"
case "$STAGE" in
encode)
  git -C "$MAIN" archive --format=tar "$C" core eval ml/model | ssh gpu "mkdir -p $FZ/repo && tar -x -C $FZ/repo"
  cat > "$SCR/encode-remote.sh" <<REMOTE
set -e
cd $FZ/repo/ml/model/js
export PATH=/workspace/node/bin:\$PATH
if cmp -s package-lock.json $W/repo/ml/model/js/package-lock.json; then cp -r $W/repo/ml/model/js/node_modules .;
else nice -n 10 npm ci --silent --no-audit --no-fund; fi
echo '$C' > $FZ/repo/ORIGIN
$W/repo/ml/bakeoff/bytes/encode.sh $FZ/repo $FZ
cd $W
nice -n 10 /root/ml-model/venv/bin/python repo/ml/bakeoff/bytes/bx.py prep --keys $FZ/keys --v13 $FZ/data --out $FZ/prep
REMOTE
  rsync -q "$SCR/encode-remote.sh" "gpu:$FZ/encode-remote.sh"
  ssh gpu "rm -f $FZ/encode.out; setsid nohup sh -c 'bash $FZ/encode-remote.sh > $FZ/encode.out 2>&1; echo EXIT \$? >> $FZ/encode.out' > /dev/null 2>&1 < /dev/null &"
  until ssh gpu "grep -q '^EXIT' $FZ/encode.out" 2>/dev/null; do sleep 15; done
  ssh gpu "tail -14 $FZ/encode.out; grep -q '^EXIT 0' $FZ/encode.out"
  ssh gpu "cd $FZ && tar c prep data/train.labels.bin data/dev.labels.bin data/dev.meta.jsonl data/devpairs.meta.jsonl \
    data/realdev.meta.jsonl data/split.json data/families.json" | ssh gpu2 "mkdir -p $FZ && cd $FZ && tar x && \
    echo '{\"v13\": \"$FZ/data\", \"keys\": \"gpu:$FZ/keys\"}' > prep/source.json && ls prep data"
  ;;
train)
  N=${1:?run name}; shift
  timeout 20 ssh gpu2 "cd $W && PREP=$FZ/prep setsid nohup ./run.sh $N $* > /dev/null 2>&1 < /dev/null & echo queued $N" || true
  ;;
ship)
  N=${1:?run name}
  ssh gpu2 "set -e; cd $W && export CUDA_VISIBLE_DEVICES= && P=/root/d2/venv/bin/python && \
    nice -n 10 \$P repo/ml/bakeoff/bytes/bx.py export --prep $FZ/prep --run runs/$N --pairs shared/devpairs-v2/pairs.jsonl \
      --realdev-nodes shared/realdev/nodes.jsonl 2>&1 | grep -v -i warn | tail -1 && \
    nice -n 10 \$P repo/ml/bakeoff/bytes/bx.py ship --run runs/$N --out ship/$N 2>&1 | grep -v -i warn"
  mkdir -p "$HERE/out/ship"
  rsync -rq "gpu2:$W/ship/$N/" "$HERE/out/ship/$N/"
  (cd "$HERE/out/ship/$N" && sha256sum -c SHA256SUMS)
  ssh gpu "mkdir -p /workspace/shared/bakeoff-bytes/$N" && rsync -rq "$HERE/out/ship/$N/" "gpu:/workspace/shared/bakeoff-bytes/$N/"
  ;;
thresh)
  N=${1:?run name}
  WT=$SCR/wt
  [ -d "$WT" ] || { git -C "$MAIN" worktree add -q --detach "$WT" "$C"; (cd "$WT/ml/model/js" && nice -n 15 npm ci --silent --no-audit --no-fund); (cd "$WT/eval" && nice -n 15 npm ci --silent --no-audit --no-fund); }
  BX_PY=${BX_PY:-$MAIN-mlmodel/ml/model/py/.venv/bin/python} "$HERE/predict.sh" "$WT" "$WT/eval/realdev/screens.jsonl" \
    "$WT/eval/realdev/nodes.jsonl" "$HERE/out/ship/$N" "$SCR/$N.realdev.jsonl" | tail -3
  FLOOR=$(cd "$WT/eval" && npm run -s realdev:score -- --pred x=/dev/null 2>/dev/null | awk '/^floor \(today\)/ {split($(NF-1), a, "/"); print a[1]}')
  echo "floor hides $FLOOR harmless words at $SHORT; budget $((FLOOR + 17))"
  (cd "$WT/eval" && npm run -s realdev:score -- --pred "$N=$SCR/$N.realdev.jsonl" --budget $((FLOOR + 17)) | tail -6)
  ;;
*) echo "unknown stage $STAGE"; exit 2 ;;
esac
