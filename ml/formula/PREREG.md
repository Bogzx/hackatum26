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
  Nothing in this rule was changed after that, and the code and constants masker runs are those of f7f3553.
- The selection protocol and its grid were written down at 20:40 EET (`.agents/reports/paper-formula.md`), before
  E6's development scores existed. The grid finished at 22:24 EET, and the selection rule, applied to it, chose the
  constants.

## The rule

    s*(w, c) = beta_kappa(c) * (logit - g) + alpha * g + b - ln(1 + eta * r_kappa(c));   hide <=> s* > tau

- `logit`, `g`: E6's pre-registered per-candidate outputs (run F-e6-full-v1-s0: logit = beta * pi(w) + g(c), g = the
  context net alone). `logit - g` is E6's prior term.
- `kappa(c)`: the slot kind of the candidate's node (`input`, `prose`, `row`, `static`), read by
  `extract.ts --nodes` from the set's screens (role, flags, word count; never the word, never a label).
- `beta_kappa`, `alpha`, `b`, `eta`, `r_kappa`: `constants.json`. tau: the scorer's matched threshold.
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

From the repo root of a checkout at the PREREG commit, with `cd eval && npm ci` done (python3 standard library only;
no network, no model, no GPU; under a minute):

```
ml/formula/prereg.sh eval/testset <E6 frozen per-candidate scores.jsonl> <out>/testset
(cd eval && npm run testset:board -- <out>/testset --types free-text)
ml/formula/prereg.sh eval/pairs <E6 pairs per-candidate scores.jsonl> <out>/pairs
(cd eval && npm run pairs:score -- --pred formula=<out>/pairs/formula.jsonl)
```

The scores files are one JSON line per candidate, `{"id", "start", "end", "logit", "g"}`, as d2 wrote them for the
development sets. `prereg.sh` stops if `constants.json` does not match the sha256 above. Candidates in nodes the set
does not score are skipped and counted (the scorers ignore those nodes too).

## Expected output and the test

Report the `floor + formula` rows (threshold 0.5 and matched) of the board next to `floor + e6`, and the pairs
accuracy next to E6's. **The test:** fewer values leaked than floor + E6 at matched over-masking (the floor's own
budget), free-text rows. Both rows use the same E6 scores, so the comparison isolates the formula.

Pairs: within a pair the word and E6's prior term are the same, so the formula changes a pair's order only when the
two screens put the word in slots of different kinds (Delta = (beta_kappa(c+) - beta_kappa(c-)) (logit - g) +
alpha (g(c+) - g(c-))). A detector that reads only the string still scores exactly 50%. Report as measured; no
prediction.

## Development numbers (not predictions for the frozen sets)

devhard, leave-one-app-out, values leaked excl. clock times of 1,260 at budgets 1020 (the floor's) / 1070 / 1120 /
1220 / 1420: floor 308 at each; floor + E6 306 / 291 / 265 / 203 / 176; floor + rule 295 / 245 / 244 / 210 / 154.
At the floor's own budget the gain over E6 (306 -> 295) comes from reweighting E6's two terms (one beta gives 295
too); term 1 adds its gain at the larger budgets (230 -> 210 at 1220, 169 -> 154 at 1420). So at the matched budget
the frozen row mostly tests the reweighting; on dev, term 1's own gain showed only at larger budgets.

realdev (9 personal candidates): at the floor's budget 51, floor 3/63, floor + E6 2/63, floor + rule 1/63; at 68,
E6 and the rule both 1/63.

Weak points stated in advance: beta_row and beta_input are set by kinds that are all-harmless and all-personal on
devhard; omega = 2 is the edge of the pre-declared grid; devhard is 33 layouts, so its intervals are wide.
