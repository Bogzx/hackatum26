# Pre-registration: the small reviewer's one scored round

Round: masker, 2026-11-29 02:00 EET, frozen test set and `eval/pairs`, once (orchestrator, D553).

## Selection rule
Written 2026-11-28 21:46 EET, before any run of seed 1 or 2 had finished.

1. Shape and file: `s32` (vocabulary 4096, embedding 32, width 32, 2 layers) stored int4 (`q4`), 92,632 bytes, run by
   `ml/model/js/src/runner.ts`.
2. Recipe: with the teacher (`s32`) or without (`s32-nokd`), whichever has the higher mean held-out-family AUC over
   seeds 0, 1 and 2. If a seed is missing at 00:00, the mean is over the seeds both recipes have.
3. Seed: the one with the median held-out-family AUC within that recipe (with two seeds, the lower).
4. realdev does not choose: it has too few values to separate seeds.
5. Thresholds: on realdev at the freeze commit, full precision, by `ml/model/js/src/rd-threshold-cli.ts`. The first
   is at the floor's own harmless budget (floor + 0 words). A second, at floor + 17 (the budget of the paper's dev
   tables), is recorded beside it. If no finite threshold exists at floor + 0, that is reported as such and no number
   is put in its place. (Added 21:47, after a trial on realdev at main `c8c1eba` with the seed-0 file showed that this
   can happen; still before any seed 1 or 2 run had finished.)
6. The model is not retrained after the choice. Its weights come from training data encoded at core `f1b50e2`; the
   candidates it is scored on are made by the freeze commit.

Selection used the generated dev split, devpairs-v2 and realdev only. I have not read the frozen set or `eval/pairs`.

## Candidate
<!-- candidate:begin -->
Chosen 2026-11-28 22:47 EET by the rule above. Mean held-out AUC over seeds 0, 1, 2 at int4: `s32` 0.9445,
`s32-nokd` 0.9415, so the recipe with the teacher. Its seeds: 0.9471, 0.9410, 0.9455; the median is seed 2.

run id: `s32-s2.q4`
model file: `ml/model/py/size/prereg/model.bfw` (92,632 bytes)
model sha256: `b1c17fcdcb8f8294e196975c6a8101cfa464e508c23d8b854bb876701242c6e2`

Dev rows of this file at core `f1b50e2`: `results/seeds.csv`, point `s32.q4`, seed 2.

freeze commit: `5fd5a8476e76f70a8775f3eb2869878ca70e232f` (origin/main 2026-11-28 23:59, sent by orch2 at 00:00)

Thresholds on realdev at the freeze commit (444 candidates, pred file sha256
`9642c2135af76ee2527a5874aee6eaa9df1c4351c66e2d8325079db539cd3b94`), full precision, from `rd-threshold-cli.ts`:
- floor + 0 (budget 51 harmless hidden): `0.9951185266429342`. Leaks 21/76 all types, 3/63 without clock-time-only
  spans. The floor alone leaks the same 21/76, so at this budget the model adds nothing on realdev.
- floor + 17 (budget 68): `0.020867286172992622`. Leaks 20/76 all types, 2/63 without clock-time-only spans.
<!-- candidate:end -->

## Recipe (masker)
From a detached worktree of the commit named under Candidate (its `core/`, `eval/` and `scripts/` equal the freeze
commit's), with `cd eval && npm ci` done:

```
ml/model/py/size/prereg.sh eval/testset <out dir>     # <out dir>/e9.jsonl and e9.meta.json
ml/model/py/size/prereg.sh eval/pairs <out dir2>
cd eval && npm run testset:score -- --pred e9=<out dir>/e9.jsonl --threshold <threshold below>
cd eval && npm run pairs:score -- --pred e9=<out dir2>/e9.jsonl
```
`prereg.sh` refuses a model file whose sha256 differs from the one below. It reads no label. The prediction files are
made by this step, so their sha256 are printed by it; running it twice gives the same bytes.
