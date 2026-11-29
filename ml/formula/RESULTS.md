# The House Rules rule: fits and ablation on development data (r3-prior, 2026-11-28)

Development data only: devhard (eval/devhard at 70e612c, 33 realdev layouts x 20 variants), realdev, and the
recorded agent sessions. eval/testset and eval/pairs were never read, and neither was any score of E6 on them.
Cost: $0. The pre-registered rule is in `PREREG.md`.

## Inputs

| input | what | sha256 / commit |
|---|---|---|
| E6 per-candidate scores | run F-e6-full-v1-s0 (d2, core d13af77): `{id, start, end, logit, g, label}`; devhard 9,685 candidates (1,125 personal), realdev 444 (9) | devhard.jsonl `7de070ab...cd848`, realdev.jsonl `5d4163df...91795` (team machine, `private/models/e6/F-e6-full-v1-s0/dev/`, not committed) |
| candidates, kappa, k+ / k- | `extract.ts --labels --history eval/train-real/screens.jsonl` at core 15d1b0c | the same 9,685 / 444 candidates as E6's, labels identical |
| r_kappa | `costs.py` over 376 recorded sessions, 2,035 steps (eval/runs of the gateway, core, e4 and b7 worktrees; not committed) | `costs.csv` (committed) |

Slot kinds on devhard: input 80 candidates (all personal), prose 6,105 (565), row 120 (none), static 3,380 (480).

r_kappa, the fraction of text-node exposures of that kind that lie in the acted-on subtree (one exposure per text
node per step, so a node shown in several steps counts in each): row 359/3,045 = 0.118, static 836/13,237 =
0.063, prose 168/3,441 = 0.049, input 0/1,107 (text-bearing inputs; typing goes into empty fields). A tap on a node
without text credits the text nodes under it.

## Selection protocol (first in git with the constants, f7f3553; `PREREG.md` "Timing and exposure")

Leave-one-app-out on devhard: each app's candidates are scored by the fit on the other four apps. Each prediction
file is scored with eval's own scorer (`curve.py` -> `eval/src/testset/cli.ts --dir devhard --budget B`), column
"values leaked excl. clock times" (of 1,260), at B = 1020 (the floor's own budget), 1070, 1120, 1220, 1420 harmless
words hidden. Criterion: the mean of the five. A term stays only if it lowers the mean against the rule without it;
ties go to the simpler rule. Grid: omega in {0, 0.25, 0.5, 1, 2}, eta in {0, 10, 100, 1000}, nu in {off, 0.1, 1, 10}
(80 rules). realdev is a check, not used to select.

## Results (devhard, leave-one-app-out)

| rule | 1020 | 1070 | 1120 | 1220 | 1420 | mean |
|---|---|---|---|---|---|---|
| floor alone | 308 | 308 | 308 | 308 | 308 | 308.0 |
| floor + E6 as trained (beta_kappa = 1, alpha = 1) | 306 | 291 | 265 | 203 | 176 | 248.2 |
| E6 refitted, one beta (omega = 0, eta = 0, term 2 off) | 295 | 244 | 244 | 230 | 169 | 236.4 |
| **the rule: term 1 (omega = 2), eta = 0, term 2 off** | **295** | **245** | **244** | **210** | **154** | **229.6** |
| all three terms (omega = 2, eta = 10, nu = 1) | 296 | 247 | 246 | 214 | 153 | 231.2 |

Ablation from the full rule, each term dropped in turn:

| dropped | rule | mean | verdict |
|---|---|---|---|
| none | omega 2, eta 10, nu 1 | 231.2 | |
| term 1 (context-gated prior) | omega 0, eta 10, nu 1 | 236.0 | +4.8 leaks: **kept** |
| term 2 (device evidence) | omega 2, eta 10, nu off | 231.2 | no change: **dropped** |
| term 3 (cost-sensitive threshold) | omega 2, eta 0, nu 1 | 229.6 | -1.6 leaks: **dropped** |

- Term 2 never moves a candidate across a threshold at omega = 2 (at omega = 0.25 to 1, nu <= 1 gains 0.4 to 0.8
  on the mean). Its chrome evidence (k- > 0) lands on 320 devhard
  candidates, all of them harmless, which the rule already scores low. Its name arm (k+) never fires on natural
  history; its nu -> 0 limit is the name memory core already ships, measured in `eval/src/replay/RESULTS.md`.
- Term 3 gets worse as eta grows at omega = 2 (229.6, 231.2, 235.8, 237.6 for eta = 0, 10, 100, 1000) and at
  omega = 1. At omega <= 0.5, eta = 10 gains 0.4 to 0.8 on the mean; eta >= 100 loses everywhere. On this data, shifting thresholds towards the planner's needs costs leaks; a gain would have to show up
  in task success, which nothing offline measures.
- omega = 2 is the edge of the grid. The grid was fixed in advance, so the edge stays.
- At the floor's own budget (1020) the whole gain over E6 (306 -> 295) comes from refitting the weights of E6's two
  terms. Term 1 adds nothing there; it adds 15 to 20 fewer leaks at budgets 1220 and 1420.

## Constants (fit on all of devhard, `constants.json`)

Relative to E6's own prior term (logit - g = 0.393 * pi(w)):

| constant | value | 95% interval (bootstrap over the 33 layouts, 1,000 resamples) |
|---|---|---|
| beta_input | 0.77 | [-0.48, 3.82] |
| beta_prose | 2.01 | [1.51, 2.89] |
| beta_row | 5.89 | [2.57, 8.17] |
| beta_static | 2.10 | [1.72, 2.64] |
| alpha | 0.90 | |
| b | 2.76 | (absorbed by the matched threshold) |
| eta | 0 | term 3 dropped |

With one beta (omega = 0) the fit is beta = 2.05, alpha = 0.92: the prior term should count about twice what E6
gave it, relative to the context net. Prose and static agree within their intervals. Row and input are weakly
determined: every row candidate on devhard is harmless and every input candidate is personal, so their betas are set
mostly by the prior on delta and by which side of the threshold they fall. A frozen-set gain of term 1 that comes from
rows or inputs is therefore a weak result.

## Check on realdev (the packet path: `apply.py` with constants.json on E6's realdev scores)

realdev has 9 personal candidates; one value is 1.6 points.

| budget | floor | floor + E6 | floor + rule |
|---|---|---|---|
| 51 (the floor's, main 15d1b0c) | 3/63, 2/7 word-names | 2/63, 1/7 | **1/63, 0/7** |
| 68 (d2's: floor + 17) | 3/63, 2/7 | 1/63, 0/7 | 1/63, 0/7 |

## Frozen sets (scored once by masker, 2026-11-29 02:06 EET, `eval/gates/formula.md`)

At core a8fa3d9 with code and constants 5ce4aa1, from E6's hash-verified per-candidate files, each system matched
to the floor's 57 of 584 harmless words. Primary endpoint (values leaked excl. clock times, of 160): **floor + the
rule 8, floor + E6 9: success by one value** (PREREG: strictly fewer). One value on one scoring; `docs/EVAL.md`
counts one or two values on this set as within noise.

| system | threshold | excl. clock (160) | all (179) | free text (79) | names (26) | harmless hidden (584) |
|---|---|---|---|---|---|---|
| floor | - | 11 | 30 | 11 | 6 | 57 |
| floor + E6 | matched, t = 0.9083531145135755 | 9 | 28 | 9 | 4 | 57 |
| floor + the rule | matched, t = 0.9788579504119117 | 8 | 27 | 8 | 3 | 57 |
| floor + E6 | 0.5 | 8 | 27 | 8 | 3 | 59 |
| floor + the rule | 0.5 | 7 | 26 | 7 | 2 | 74 |

Pairs (descriptive): identical for both systems in every column; node pairs, model alone, 56.6 [55.1, 58.1];
with the floor 64.1 [62.1, 66.1].

## Commands

```
cd eval && npx tsx ../ml/formula/extract.ts --dir <devhard dir> --labels --history train-real/screens.jsonl > devhard.jsonl
python ml/formula/costs.py --runs <worktree>/eval/runs ... --out ml/formula/costs.csv
python ml/formula/fit.py --train devhard.jsonl --scores <e6 devhard.jsonl> --omega <w> --costs ml/formula/costs.csv \
    --eta <e> [--nu <n>] --loao --out <dir>                   # one grid point; <dir>/loao-pred.jsonl
python ml/formula/curve.py --dir <devhard dir> --budgets 1020,1070,1120,1220,1420 --pred <name>=<file> ...
python ml/formula/fit.py --train devhard.jsonl --scores <e6 devhard.jsonl> --omega 2 --costs ml/formula/costs.csv \
    --eta 0 --boot --out <dir> --constants-out ml/formula/constants.json
```

numpy 2.3.5, scipy 1.16.3; the 80-point grid fits in 30 s on dev1, and scoring it takes about 25 min (82 files x 5
budgets).

## Files in `results/`

The paper's figure reads these files through `paper/data/make_formula.py`. `<devhard>` is
`eval/devhard` at 70e612c, `<e6 devhard.jsonl>` is E6's devhard scores (sha256 `7de070ab...cd848`, not committed),
`devhard.jsonl` is the `extract.ts` output above, and `<costs>` is `costs.csv`.

| file | what | made by |
|---|---|---|
| `fit-devhard.json` | the pre-registered fit (omega 2, eta 0, term 2 off) on all of devhard: beta per kind, alpha, b, 95% bootstrap intervals (33 layouts, 1,000 resamples); the same numbers as `constants.json` | `python ml/formula/fit.py --train devhard.jsonl --scores <e6 devhard.jsonl> --omega 2 --costs <costs> --eta 0 --boot --out <dir> --constants-out <dir>/constants.json`, then `<dir>/fit.json` |
| `fit-devhard-onebeta.json` | the same fit with one beta for every kind (omega 0), no intervals | `python ml/formula/fit.py --train devhard.jsonl --scores <e6 devhard.jsonl> --omega 0 --costs <costs> --eta 0 --out <dir>`, then `<dir>/fit.json` |
| `devhard-loao-curve.csv` | values leaked excl. clock times (of 1,260) at budgets 1020/1070/1120/1220/1420 for the floor, E6 as trained (`e6`) and all 80 grid rules (`w<omega>-e<eta>-n<nu>`), leave-one-app-out; 82 systems x 5 budgets | one `fit.py ... --loao --out <dir>/<name>` per grid point and E6's `sigmoid(logit)` as `e6`, scored together by `python ml/formula/curve.py --dir <devhard> --budgets 1020,1070,1120,1220,1420 --pred <name>=<dir>/<name>/loao-pred.jsonl ... --out curve.csv`; rows then sorted (`head -1 curve.csv; tail -n +2 curve.csv \| LC_ALL=C sort`) |

The rows `floor`, `e6`, `w0-e0-noff` and `w2-e0-noff` are the four lines of the paper's figure and the table above;
every grid row is there so the selection can be checked against the protocol.
