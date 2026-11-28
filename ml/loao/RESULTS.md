# Layout variety (E2) and leave-one-app-out (LOAO): results

Status 2026-11-29 00:45 EET, final. E2: all 36 runs. LOAO: all 3 seeds for the seen model and for each of the 4
unseen-app models. Second fold set (permission dialogs + Notes, Messaging): all 3 seeds. Every number here is
MEASURED by the commands below. Dev sets only (generated dev rows and `eval/realdev`); no script here reads a test set.

Scoring view: realdev columns are the PRIMARY view (clock-time-only DATE spans left out, orch1's rule after #337) and
are identical to the all-types view, because none of the realdev candidates (415 in LOAO, 416 in E2) has a clock
time as its only gold span.

## E2: does layout variety transfer?

Design (fixed by d2 before any run, `.agents/reports/d2-paper.md`): pool = ml-model's v10r (17 template families +
grammar, ids at core b80e4dc). Five evaluation families drawn once with `random.Random(2026).sample(families, 5)`:
comms, media, orders, travel, wallet; never trained on. Per seed s, the other 12 families are shuffled with
`random.Random(s)` and a run trains on the first k (nested). Every run trains on exactly 300,000 rows, so the curve
is variety at equal data. D1 = transformer 4x128 with structure dropout 0.5 and segment dropout 0.3; A1 = the same
with structure off (node text, word shape and position only). 6 epochs, seed = s.

Columns: AUC on the held-out families' dev rows; recall and FPR on them at the threshold that gives FPR 1% on the
trained families' dev rows; share of realdev's 407 harmless candidates hidden at that same threshold;
realdev AUC (9 personal candidates, so noisy). Mean [min, max] over seeds.

| model | k | seeds | held-out AUC | held-out recall @1% | held-out FPR @1% | realdev harmless hidden | realdev AUC |
|---|---|---|---|---|---|---|---|
| D1 | 1 | 3 | 0.746 [0.537, 0.856] | 0.570 [0.043, 0.954] | 0.233 [0.032, 0.468] | 0.233 [0.165, 0.300] | 0.666 [0.484, 0.838] |
| D1 | 2 | 3 | 0.836 [0.751, 0.891] | 0.591 [0.412, 0.729] | 0.149 [0.106, 0.179] | 0.121 [0.057, 0.219] | 0.772 [0.739, 0.808] |
| D1 | 4 | 3 | 0.910 [0.893, 0.933] | 0.742 [0.635, 0.876] | 0.107 [0.087, 0.120] | 0.047 [0.010, 0.074] | 0.855 [0.805, 0.885] |
| D1 | 8 | 3 | 0.947 [0.940, 0.951] | 0.818 [0.780, 0.877] | 0.088 [0.073, 0.103] | 0.029 [0.015, 0.039] | 0.901 [0.854, 0.924] |
| D1 | 12 | 3 | 0.953 [0.951, 0.956] | 0.771 [0.761, 0.782] | 0.059 [0.059, 0.060] | 0.018 [0.012, 0.029] | 0.902 [0.844, 0.953] |
| D1 | 12 + grammar | 3 | 0.958 [0.957, 0.958] | 0.740 [0.723, 0.770] | 0.051 [0.049, 0.055] | 0.014 [0.005, 0.022] | 0.926 [0.904, 0.938] |
| A1 | 1 | 3 | 0.743 [0.529, 0.854] | 0.537 [0.023, 0.966] | 0.231 [0.012, 0.558] | 0.192 [0.125, 0.297] | 0.649 [0.414, 0.798] |
| A1 | 2 | 3 | 0.878 [0.837, 0.925] | 0.465 [0.191, 0.623] | 0.077 [0.050, 0.116] | 0.078 [0.034, 0.103] | 0.770 [0.735, 0.829] |
| A1 | 4 | 3 | 0.932 [0.923, 0.944] | 0.581 [0.525, 0.657] | 0.060 [0.042, 0.082] | 0.053 [0.044, 0.059] | 0.885 [0.829, 0.938] |
| A1 | 8 | 3 | 0.952 [0.947, 0.955] | 0.678 [0.646, 0.730] | 0.053 [0.044, 0.066] | 0.030 [0.017, 0.044] | 0.915 [0.890, 0.948] |
| A1 | 12 | 3 | 0.956 [0.955, 0.957] | 0.636 [0.618, 0.658] | 0.041 [0.038, 0.043] | 0.022 [0.012, 0.037] | 0.936 [0.909, 0.974] |
| A1 | 12 + grammar | 3 | 0.960 [0.958, 0.961] | 0.635 [0.625, 0.646] | 0.036 [0.033, 0.038] | 0.016 [0.010, 0.020] | 0.932 [0.863, 0.977] |

What it shows: with the amount of data fixed, transfer to unseen layout families rises with every doubling of the
number of families (D1 held-out AUC 0.746 -> 0.836 -> 0.910 -> 0.947 -> 0.953, plus 0.005 from the grammar family),
and the harmless words hidden on real screens fall from 23% to about 1-2%. At k = 1 the result depends on which
single family was drawn (AUC 0.54-0.86). The structure-off A1 transfers at least as well as D1 at every k and has the
lower false-positive rate on held-out families; D1 keeps the higher recall. Realdev AUC rests on 9 positives.

Per-run rows: `results/e2.csv` (one row per run, every column above plus in-family AUC, per-family held-out AUC
mean, recall at FPR 0.1%); full table with all columns: `results/e2-table.md`; raw per-run evaluations:
`results/e2-eval/*.json`.

## LOAO: same app vs unseen app

The `oh_*` families copy the stock Oniro apps (App Store, Settings, Files, Contacts) that `eval/realdev` and the
frozen test set were dumped from, and `eval/train-real` holds real screens of the same apps. So a model trained on
them is scored on the same apps' other screens. For each app, the "unseen" model is trained without that app's
`oh_*` family and without that app's train-real screens; the "seen" model is trained with everything. Generic
families that are not copies of a stock app (`contacts`, `settings`, `apps`, ...) stay in every model.

Two dev measurements per app:
- synthetic: the family's own generated dev rows; AUC, and recall and FPR at the threshold that gives FPR 0.1% on
  the other families' dev rows (the threshold is fixed before the model meets the new app);
- realdev: the app's real screens, harmless words hidden and personal words caught at a threshold set on the other
  apps' realdev harmless words (FPR 2%). Realdev per app (harmless / personal candidates): App Store 60 / 0,
  Settings 41 / 0, Files 34 / 0, Contacts 16 / 3.

Mean [min, max] over seeds.

| held-out app | model | seeds | synth AUC | synth recall @0.1% | synth FPR @0.1% | realdev harmless hidden | realdev personal caught |
|---|---|---|---|---|---|---|---|
| App Store | seen | 3 | 0.999 [0.999, 0.999] | 0.924 [0.916, 0.932] | 0.000 [0.000, 0.000] | 0.0 [0, 0] / 60 | - |
| App Store | unseen | 3 | 0.986 [0.984, 0.987] | 0.749 [0.701, 0.790] | 0.012 [0.011, 0.014] | 2.3 [2, 3] / 60 | - |
| Settings | seen | 3 | 0.999 [0.999, 0.999] | 0.825 [0.808, 0.844] | 0.000 [0.000, 0.000] | 2.3 [2, 3] / 41 | - |
| Settings | unseen | 3 | 0.975 [0.973, 0.977] | 0.452 [0.419, 0.474] | 0.008 [0.007, 0.008] | 1.7 [1, 2] / 41 | - |
| Files | seen | 3 | 0.999 [0.999, 0.999] | 0.756 [0.739, 0.779] | 0.000 [0.000, 0.000] | 0.3 [0, 1] / 34 | - |
| Files | unseen | 3 | 0.977 [0.976, 0.980] | 0.495 [0.466, 0.518] | 0.017 [0.015, 0.019] | 0.7 [0, 2] / 34 | - |
| Contacts | seen | 3 | 0.994 [0.994, 0.994] | 0.753 [0.722, 0.790] | 0.004 [0.003, 0.005] | 0.0 [0, 0] / 16 | 1.7 [1, 2] / 3 |
| Contacts | unseen | 3 | 0.977 [0.976, 0.977] | 0.640 [0.598, 0.677] | 0.019 [0.017, 0.022] | 0.0 [0, 0] / 16 | 1.7 [1, 2] / 3 |

Words hidden (seed 0): App Store unseen "Built", "CI"; Settings seen "Camera", "Contacts", unseen "Contacts".

What it shows: on the app's own synthetic screens, a model that has never seen the app loses 0.013-0.024 AUC and a
seventh to a half of its recall at a fixed threshold (App Store 0.92 -> 0.75, Settings 0.83 -> 0.45, Files 0.76 ->
0.50, Contacts 0.75 -> 0.64), and its false-positive rate goes from at most 0.5% to 0.8-1.9%.
On realdev's real screens of the app the two models are at most three words apart (App Store: 0 hidden by the seen
model, 2-3 of 60 by the unseen one; the other apps within two words either way): the stock apps' harmless words
score near 0 for both models. So the same-app advantage that the `oh_*` families give on realdev and the frozen set is
small at these set sizes, and realdev cannot resolve it (16-60 harmless words per app, 3 personal words in Contacts).
Per-run numbers: `results/loao.json` (synthetic and realdev per run, both scoring views); table: `results/loao.md`.

### Second fold set: permission dialogs + Notes (`oh_system`) and Messaging (`oh_messages`)
These families merged later, so they are a separate fold set (`data2`: v11 + all 8 `oh_*` families); its "seen"
model is trained with all 8. Seeds 0, 1, 2, mean [min, max]. Realdev: permission dialogs and Notes
33 harmless / 0 personal candidates, Messaging 3 / 0.

| held-out app | model | seeds | synth AUC | synth recall @0.1% | synth FPR @0.1% | realdev harmless hidden | realdev personal caught |
|---|---|---|---|---|---|---|---|
| Permission dialogs + Notes | seen | 3 | 0.996 [0.995, 0.996] | 0.738 [0.717, 0.759] | 0.006 [0.006, 0.006] | 5.3 [3, 9] / 33 | - |
| Permission dialogs + Notes | unseen | 3 | 0.990 [0.989, 0.990] | 0.765 [0.734, 0.800] | 0.017 [0.016, 0.019] | 4.0 [0, 8] / 33 | - |
| Messaging | seen | 3 | 0.998 [0.998, 0.998] | 0.832 [0.813, 0.849] | 0.001 [0.001, 0.001] | 0.0 [0, 0] / 3 | - |
| Messaging | unseen | 3 | 0.970 [0.968, 0.972] | 0.536 [0.505, 0.576] | 0.015 [0.011, 0.020] | 0.7 [0, 2] / 3 | - |

Words hidden on realdev (seed 0), both models: "Allows", "Ask", "key", "spare". On the synthetic screens the unseen
model's FPR at the fixed threshold is 3x (permission dialogs + Notes) and 20x (Messaging) the seen model's; Messaging
also loses 0.03 AUC and 0.30 recall, while permission dialogs + Notes loses 0.006 AUC and keeps its recall (the higher
FPR moves its operating point). On realdev's few real screens there is no consistent gap: permission dialogs + Notes
hide 0-9 of 33 harmless words with either model, varying more across seeds than between models, and Messaging 0-2 of
3. Calendar and browser have no realdev screens and are not folds. Per-run numbers: `results/loao2.json`, table
`results/loao2.md`.

## Data recipe (LOAO; pods, core pin f1b50e2ced3249232741e80fe80f33bc76fe027c)
1. Base: ml-model's v11 (`make11.sh` at f1b50e2: 18 families + grammar + same-string pairs, 374,958 train and
   37,569 dev screens, split seed 1234, control labels left out, realdev-value filter, three gates 0 hits) and v11's
   `realneg` (26 value-free train-real stock screens, 419 candidates).
2. Stock-app families from main 1c60e03 (oh_store #271, oh_settings #273, oh_files #275, oh_contacts #276): 15,000
   train and 1,500 dev screens per family, no extra same-string pairs, seeds 41-56 (train shards) and 61-64 (dev
   shards), split seed 1234 (split file identical to v11's), overlap filter and ids at the pin, gates (testset,
   pairs, realdev overlap) on 33 chunk files: 0 failing.
   `REF_SPLIT=<v11>/split.json ml/loao/make_oh.sh <code checkout with the pin's core/> <pin checkout> <out> oh_store,oh_settings,oh_files,oh_contacts`
   The code checkout must carry the pin's `core/`: the unseen-word split comes from core's word lists, and main's
   lists after the pin give a different split (make_oh.sh stops on it).
3. Folds: `python ml/loao/build.py --v11 <v11> --oh <oh out> --out <data> --fold oh_store=org.oniroproject.oniro_appstore
   --fold oh_settings=com.ohos.settings --fold oh_files=com.ohos.filemanager --fold oh_contacts=com.ohos.contacts`
   - `all/`: base train (3,701,211 candidates) + every realneg row x30 (ml-model's v11r recipe): 3,713,781 rows.
   - `no-<family>/`: base train + the realneg rows not of that app x30; `train.py --holdout-family <family>` drops
     the family's rows. Realneg rows dropped: App Store 216, Settings 101, Files 20, Contacts 22 (of 419).
4. Realdev candidates at the pin: main's `scripts/ml/frozen_candidates.ts` run against the pin's core, control labels
   left out (#260): 415 candidates, 9 personal; make_oh.sh checks every id is a realdev node.
5. Second fold set `data2`: the same plus oh_system, oh_messages, oh_calendar, oh_browser from main
   1801245 with the pin's core (gates 0 failing on 33 files), folds `oh_system=com.ohos.permissionmanager+com.ohos.note`
   and `oh_messages=com.ohos.mms`.

## Commands
```
# LOAO (pod): train every fold under /workspace/gpuslot, score each run on realdev, summarise
LANES=2 PY=<venv python> ml/loao/run_loao.sh <data> <runs> <devpairs-v2/pairs.jsonl> "0 1 2"
python ml/loao/summ_loao.py --data <data> --runs <runs> --out results/loao --rd-fpr 0.02
# E2 (pod): subsets, D1 + A1 per subset under /workspace/gpuslot, evaluation; JOBS="<seed> <k>,..." splits the grid
LANES=2 bash ml/model/py/e2_run.sh /workspace/ml-model/data-v10r <work dir>
python ml/model/py/e2_summ.py <work dir>/eval results/e2.csv > results/e2-table.md
python ml/model/py/e2_plot.py results/e2.csv e2.svg      # plain-SVG figure; open it in a browser
# tests
pytest -q ml/loao/test_build.py ml/model/py/test_e2_data.py
```
Training recipe: LOAO D1 4x128, structure dropout 0.5, segment dropout 0.3, 3 epochs (ml-model's R2 recipe), seeds
0, 1, 2; E2 as in its design above. `ml/model/py/train.py` from main, unchanged.

## Large outputs (not in git)
- LOAO runs: `gpu:/workspace/e4-exfil/runs/loao/<fold>-s<seed>/` (model.pt, metrics.json, dev-scores.npy,
  realdev-pred.jsonl in masker's scorer format, realdev-cands.json); seed 2 on `gpu2:/workspace/e4-exfil/runs/loao/`.
  Second fold set: `gpu:/workspace/e4-exfil/runs/loao2/`. Data: `gpu:/workspace/e4-exfil/data/`, `.../data2/`.
- E2 runs: `gpu:/workspace/ml-d2/e2/runs/` and `gpu2:/workspace/e4-exfil/e2/runs/`; realdev predictions next to
  the evaluations (`<eval dir>/<run>.realdev-pred.jsonl`).

## Limits
- One generator: the `oh_*` families and the held-out families are written by the same team from the same stock
  apps' dumps, so "unseen app" means unseen layout family, not an unseen design language.
- Realdev is small: 415 candidates, 9 personal, 16-60 harmless words per stock app. It resolves the E2 curve but not
  the per-app LOAO gap on real screens.
- E2 uses v10r (core b80e4dc) and realdev candidates made at a checkout 5 UI words newer (d2's choice, kept so
  the grid stays one design); LOAO uses the pin f1b50e2.
