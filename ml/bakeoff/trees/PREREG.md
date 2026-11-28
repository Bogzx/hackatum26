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

## Filled in at the freeze (2026-11-29 00:07 EET)
| field | value |
|---|---|
| freeze commit | 5fd5a8476e76f70a8775f3eb2869878ca70e232f |
| run id | trees-s100pc-freeze (gpu2:/root/tpl-comms/run-freeze, seed 0, 402 trees, 99,806 bytes, dev AUC 0.99868, devpairs node 97.7%) |
| model sha256 | 513f97e553101de0ea22a2d4ef55a150b5c1674fe90d3bd14ab55ab1f425aff8 |
| threshold at floor (51/571 harmless hidden), repr | 0.8829465312219478 |
| threshold at floor+17 (68/571), repr | 0.04800339247267528 |
| realdev leaks at floor (floor alone 3/63) | floor + trees 2/63 excl. clock times, 20/76 all types, 1/7 word-names |
| realdev leaks at floor+17 | 0/63 excl. clock times, 18/76 all types, 0/7 word-names |
| realdev.jsonl sha256 | 792c25556fe8bede3213c407aff06f2d299b8fae69b077f0d1c57a66c15a3361 |
| realdev.meta.json sha256 | fca4a5f90a7bbc154a6e595c3d16848271ede4f775987fcefb76f4a0a1753418 |
| CORE_COMMIT file sha256 | fcaa78c2cff0e970e38356e0cfc2fa2dd2711af2d12635e02f9b4392863a2b32 |

The primary threshold is the floor's own budget (D7, confirmed by orch2 2026-11-29); floor+17 is secondary. At the floor
budget the trees reduce the leaks from 3/63 to 2/63, so the margin is thin; at floor+17 it is 0/63.

The model matches the dry run at origin/main (21:36): same dev AUC to every printed digit, same thresholds. The files
differ by 2 bytes in size and in sha256 (dry run 99,808 bytes), so the dry model is not byte-identical; the cause was not
checked. Training screens are fixed, so the freeze changes only the features' encoding, which did not change between
the two commits for realdev.

Not run by tpl-comms: gate.sh on testset and pairs. Masker runs, from a detached worktree at F with this branch's
files:

    ml/bakeoff/trees/gate.sh <repo with F> 5fd5a8476e76f70a8775f3eb2869878ca70e232f <model.bfgb> <out dir> testset pairs

The model file is committed-free (99,806 bytes, sha256 above); it sits on dev1 at
`private/models/trees-s100pc-freeze/model.bfgb` and on gpu2 in the run dir.
