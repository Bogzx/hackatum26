# Pre-registration: trees-s100pc at the floor freeze commit

One model, one seed, fixed before anything is scored on the frozen set or on eval/pairs. Selection used dev only.

## What is registered
- Candidate: `s100pc`, seed 0, gradient-boosted trees, 15 leaves, 900 rounds, lr 0.2, max-cat 4, max 100 KB.
- Inputs: only fields core's `PiiCandidate` carries; no name prior; the DROP list in `freeze.sh` removes the rest.
- Training screens: fixed (generated at 65e6dcb). Features and model are rebuilt with the freeze commit's `core/` and
  `ml/model/js`.
- Candidate set: `askedCandidates` (core candidateSet minus controlLabels), the same one eval's guard checks.
- Threshold: set on realdev at the budget "floor" (the floor's own harmless count, no extra), by
  `ml/model/js/src/rd-threshold-cli.ts`, written at full precision. `floor+17` is recorded as a secondary row.
- Rows report "excluding clock times" as primary, and all types.

## Steps and who runs them
1. tpl-comms: `freeze.sh` on gpu2 at the freeze commit (builds features, trains, writes `model.bfgb`).
2. tpl-comms: `gate.sh <repo> <commit> <model> <out> realdev` (realdev only): prediction file, `.meta.json`,
   thresholds, sha256.
3. masker: `gate.sh <repo> <commit> <model> <out> testset pairs` from a detached worktree at the commit, then scores
   once. tpl-comms never reads the frozen set or eval/pairs. gate.sh prints node counts and hashes only.
   (Until orch2 says otherwise, tpl-comms does not run step 3.)

## Commands
    git archive <commit> core eval ml/model scripts/ml | ssh gpu2 'rm -rf -- /root/tpl-comms/repo; mkdir -p /root/tpl-comms/repo && tar -x -C /root/tpl-comms/repo'
    rsync -a ml/bakeoff/ gpu2:/root/tpl-comms/repo/ml/bakeoff/
    ssh gpu2 '. /root/tpl-comms/freeze-env.sh; export THREADS=8 JOBS=8; cd /root/tpl-comms/repo && ml/bakeoff/trees/freeze.sh /root/tpl-comms/screens /root/tpl-comms/data-freeze /root/tpl-comms/run-freeze'
    ml/bakeoff/trees/gate.sh <repo> <commit> <model.bfgb> <out> realdev

## Filled in at the freeze
| field | value |
|---|---|
| freeze commit | (pending) |
| run id | trees-s100pc-freeze |
| model sha256 | (pending) |
| threshold at floor (repr) | (pending) |
| threshold at floor+17 (repr) | (pending) |
| realdev leaks at each | (pending) |
| pred file sha256 | (pending) |

Dry run at origin/main (not the frozen candidate): floor leaks 3/63 at t=0.8829465312219478, floor+17 0/63 at
t=0.04800339247267528.
