# Pre-registration: the House Rules rule on E6's frozen-set scores (round 2026-11-29 02:00 EET)

Written 2026-11-28 by r3-prior before anyone scored this rule on `eval/testset` or `eval/pairs`. One score, once,
by masker, after R2, E6 and the B10 pre-registration (orch1, via orch2). The rule and its constants are frozen as of
this file and will not change. I never opened the frozen sets or E6's per-candidate scores on them.

constants sha256: `59669e013d488acacc071bf8bccfccaaffd946ffa42179817b2ae2b110a1ad35` (ml/formula/constants.json)

## Timing and exposure

- E6's frozen-set and pairs aggregates were shared at 21:53 EET and were on main in `eval/gates/e6.md` from 22:00.
  This rule's constants were published later: commit f7f3553 at 22:26:49 EET, PR #465 at 22:27.
- The constants were fitted only on development data: devhard (leave-one-app-out over its five apps), realdev as a
  check, the recorded agent sessions for r_kappa, and eval/train-real for the dropped device term. I never opened
  eval/testset, eval/pairs, or E6's per-candidate scores on them.
- Before f7f3553 I had not seen any E6 frozen-set or pairs result. My branch's base (main at 15d1b0c) already held
  `eval/gates/e6.md` and the paper's E6 text, but I did not open them. After publishing, at about 22:30, I read
  E6's test-set result in `paper/paper.typ` and `paper/common.typ` on main while starting the paper section.
  Nothing in the rule or its constants was changed after that.
- At about 22:50, for the review's scoring contract (scoring core, the floor's budget, the input hashes), I read
  `eval/gates/e6.md` in full, including E6's frozen and pairs results. The constants had been frozen at f7f3553 for
  25 minutes and did not change. The packet code changed afterwards (5ce4aa1: input checks, E6's control, file
  layout); the rule's arithmetic and constants.json did not.
- What git shows about the selection: the first committed fitting code is 7956089 at 20:48 EET, without the grid or
  the selection rule; both appear in f7f3553 at 22:26 EET. My working notes (`.agents/reports/paper-formula.md`,
  not in git) recorded them at 20:40, before E6's development scores existed, but git cannot confirm that. The
  registration is the freeze at f7f3553: the grid was the development search, and it will not be extended.

## The rule

    s*(w, c) = beta_kappa(c) * (logit - g) + alpha * g + b - ln(1 + eta * r_kappa(c))
    hide  <=>  sigmoid(s*) >= t,  i.e.  s* >= logit(t)

- `logit`, `g`: E6's pre-registered per-candidate outputs (run F-e6-full-v1-s0: logit = beta * pi(w) + g(c), g = the
  context net alone). `logit - g` is E6's prior term.
- `kappa(c)`: the slot kind of the candidate's node (`input`, `prose`, `row`, `static`), read by `extract.ts` from
  the set's screens at the scoring core (role, flags, word count; never the word, never a label).
- `beta_kappa`, `alpha`, `b`, `eta`, `r_kappa`: `constants.json`.
- `t`: the scorer's probability threshold. The files hold sigmoid(s*), and the scorer hides a span iff its score is
  `>= t`, so a span whose score equals the matched threshold is hidden. At matched over-masking the scorer chooses
  t among the observed scores (and a no-model sentinel), as the lowest that hides at most B harmless words; if none
  does, it prints `none (matched)`.
- Term 2 (the phone's own history, Lambda_d) and term 3 (the cost shift) were dropped on development data
  (`RESULTS.md`: term 2 changed nothing, term 3 cost leaks), so `eta` = 0 in constants.json and the frozen sets
  have no sessions anyway. **This row tests term 1, the context-gated prior, with E6's two terms reweighted.**

## The constants (constants.json, fitted on all of devhard; selection by leave-one-app-out, RESULTS.md)

| constant | value | 95% interval (bootstrap over devhard's 33 layouts) |
|---|---|---|
| beta_input | 0.7677 | [-0.48, 3.82] |
| beta_prose | 2.0068 | [1.51, 2.89] |
| beta_row | 5.8923 | [2.57, 8.17] |
| beta_static | 2.0961 | [1.72, 2.64] |
| alpha | 0.9034 | |
| b | 2.7628 | (no effect under a matched threshold) |
| eta | 0 | |

E6 as trained is beta_kappa = 1 for every kind and alpha = 1.

## The command

Scoring core: **a8fa3d9c95b94963c6ba61dffb39feaf093dc672** (the core E6's frozen and pairs candidate ids were encoded
and scored at, `eval/gates/e6.md`). Formula code and constants: **5ce4aa19ef8209203b4f2986659aea55eb5a9273**,
copied over that checkout with `git archive` (as E6's packet runs at its own commit). Inputs: E6's per-candidate
files, verified by `prereg.sh` against the sha256 registered in `eval/gates/e6.md` (frozen `ee0fc346...4a49`, pairs
`28eeebc5...dee2`). Both predictions, floor + E6 (`sigmoid(logit)`) and floor + the rule, are built from that one
verified file. python3 standard library and eval's Node packages only; no network, model or GPU; seconds per set.

```
C=5ce4aa19ef8209203b4f2986659aea55eb5a9273
WT=/home/bogdan/Repo/hackatum26-formula-score      # any new absolute path
OUT=/home/bogdan/Repo/hackatum26-formula-score-out # any new absolute path
git -C /home/bogdan/Repo/hackatum26 worktree add --detach "$WT" a8fa3d9c95b94963c6ba61dffb39feaf093dc672
git -C /home/bogdan/Repo/hackatum26 archive "$C" ml/formula | tar -x -C "$WT"
(cd "$WT/eval" && npm ci)
bash "$WT/ml/formula/prereg.sh" "$WT/eval/testset" frozen \
  /home/bogdan/Repo/hackatum26/.agents/e6-outputs/frozen.jsonl "$OUT/frozen"
(cd "$WT/eval" && npx tsx src/testset/cli.ts --budget 57 --types free-text --leaks \
  --pred e6="$OUT/frozen/pred/e6.jsonl" --pred formula="$OUT/frozen/pred/formula.jsonl")
bash "$WT/ml/formula/prereg.sh" "$WT/eval/pairs" pairs \
  /home/bogdan/Repo/hackatum26/.agents/e6-outputs/pairs.jsonl "$OUT/pairs"
(cd "$WT/eval" && npx tsx src/pairs/cli.ts \
  --pred e6="$OUT/pairs/pred/e6.jsonl" --pred formula="$OUT/pairs/pred/formula.jsonl")
```

`prereg.sh` stops (exit 1 or 2, no prediction file) if constants.json does not match the sha256 above, if the
checkout is not a8fa3d9, if an input's sha256 is not the registered one, or if the input does not hold exactly the
candidates `extract.ts` finds for the set's scored nodes (one missing or one extra is enough). Each prediction file
gets a `.meta.json` with `encoding_core` a8fa3d9.

I ran this exact sequence on devhard (set `/home/bogdan/Repo/hackatum26-devhard/eval/devhard`, name `dev`, E6's
devhard scores, scorer without `--budget`, i.e. the floor's own 1020): it wrote both files for 9,685 candidates, and
the scorer gave floor 308/1,260 excl. clock times, floor + E6 306 (matched t = 0.733), floor + the rule 294
(matched t = 0.911) and 199 at t = 0.5. The name `frozen` with the devhard file is refused (sha256 mismatch). I did
not run the two frozen commands: they read the frozen sets.

## The test

- **Budget:** B = 57 harmless words of 584, the floor's own count on the frozen set at a8fa3d9, as recorded in
  `eval/gates/e6.md`. Both floor + E6 and floor + the rule are matched to B separately.
- **Primary endpoint:** values leaked excluding clock-time-only DATE values (the scorer's "excl. clock times"
  column, of 160; the Gate 2 view), floor + the rule against floor + E6. A strictly smaller count is success; a tie
  is no improvement; a larger count is worse. If the rule has no threshold within B (`none (matched)`), it is not an
  improvement.
- **Also reported:** all values (of 179), free-text values (of 79), common-word names, harmless words hidden and
  the exact thresholds, at the matched point and at t = 0.5. The 0.5 rows and the pairs set are descriptive.
- **What it tests:** the complete refitted rule against E6 as trained. It does not isolate the slot-specific weights
  from a single refitted weight: a frozen term-level ablation is not part of this registration.

Pairs (descriptive): for one matched candidate word, the prior term is the same on both screens, so
Delta = (beta_kappa(c+) - beta_kappa(c-)) (logit - g) + alpha (g(c+) - g(c-)). With the registered alpha > 0, that
word's order cannot reverse when both slots have the same beta. The pairs scorer compares node minima over a node's
words, and the rule can change which word is the minimum, so for multiword nodes this argument does not apply;
those pairs are reported as measured. A detector that reads only the string gives identical inputs identical
scores and still ties at exactly one half.

## Development numbers (not predictions for the frozen sets)

All-devhard fit applied to devhard at a8fa3d9 (the dry run above, not held out): floor 308, floor + E6 306,
floor + the rule 294 at the floor's own budget 1020. Held out:

devhard, leave-one-app-out, values leaked excl. clock times of 1,260 at budgets 1020 (the floor's) / 1070 / 1120 /
1220 / 1420: floor 308 at each; floor + E6 306 / 291 / 265 / 203 / 176; floor + rule 295 / 245 / 244 / 210 / 154.
At the floor's own budget the gain over E6 (306 -> 295) comes from reweighting E6's two terms (one beta gives 295
too); term 1 adds its gain at the larger budgets (230 -> 210 at 1220, 169 -> 154 at 1420). So at the matched budget
the frozen row mostly tests the reweighting; on dev, term 1's own gain showed only at larger budgets.

realdev (9 personal candidates): at the floor's budget 51, floor 3/63, floor + E6 2/63, floor + rule 1/63; at 68,
E6 and the rule both 1/63.

Weak points stated in advance: beta_row and beta_input are set by kinds that are all-harmless and all-personal on
devhard; omega = 2 is the edge of the pre-declared grid; devhard is 33 layouts, so its intervals are wide.
