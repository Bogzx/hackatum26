# E8b: the attacker on devhard's hard screens, and E8's tables at current main

Run 2026-11-28 (E8 and E8b): Qwen3-8B, local, no API ($0). Same harness and prompts as E8 (`prompts.py` and
`attack.py` unchanged). Core masker at main `c2d0954`. Nothing here used the frozen test set or the pairs set.
The tables are also in `results/realdev/tables.md` and `results/devhard/tables.md`; the first run's (core
`bcbc7e9`) are kept in `results/e8-bcbc7e9/`, written by the scoring code of that time. The part after the line
below is E8 as first written.

## What changed from E8

1. **Clock times are readable by design** (core since #337). Every table here counts only values that are not a
   clock time alone: a DATE whose `clockFree` cut (`eval/src/testset/clock.ts`, built on core's `clockTimes`) is
   empty is left out, and a DATE with a date part counts as leaked only if that part shows. 13 of realdev's 76
   values and 10 of the 301 sampled devhard values are clock times alone and are excluded.
2. **Intervals and tests.** 95% Wilson intervals on leaked and recovered counts; exact two-sided sign tests in
   Table 3 (values both systems hide; pairs where only one view let the attacker succeed). Rows share values and
   many comparisons are made, so the p-values are not corrected.
3. **devhard** (`eval/devhard`, PR #333 head 70e612c; nodes sha256 `4fc437e3ab01429df4df48de162a2af24079b0c0bdd65422f8fd6fcd4ea49ad0`,
   screens `579b391432aad6e918424e7ff2f18857287e6533ebe8eeca36b399890dec4c87`): 660 screens, 20 new-value
   variants of realdev's 33 layouts, 1,520 private values, 540 of them names made of ordinary words. Sample:
   `results/devhard/sample.json`, **seed 8128**, one value per distinct (type, value string), quota per type:
   NAME 160, ORG 15, DATE 30 (+10 clock-only), PHONE 20, ADDRESS 20, AMOUNT 20, IBAN 8, ID 5, SECRET 5, SENSITIVE
   8 (all that exist). That is **301 values, 291 after the clock rule**, 160 of them ordinary-word names. The
   value ids are in the file and `python -m attack.sample` regenerates it.
4. Systems on devhard: raw; the floor; floor + R1 (preset threshold 0.5158); and the two baselines the brief names,
   GLiNER2 on the whole screen and GLiNER-PII large on the span, each at 0.5 ("fixed") and at the lowest threshold
   that hides no more harmless words than the floor ("matched": the floor's 1,020 of 11,420 words). GLiNER-PII
   large reaches only 981 at its lowest score, so its matched row hides fewer than the floor.

## devhard, 301 sampled values (291 counted)

### Table 1: per system, over all private values that are not a clock time only

| system | operating | context | threshold | values leaked as text (95% interval) | harmless words hidden (whole set) | exact recovery (top-3, 95% interval) | attributes right | over majority class | linkage |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| raw | none | - | - | 291/291 (99-100%) | 0/11420 | 285/291 (96-99%) | 86/97 | +15 | not measured |
| floor | none | - | - | 101/291 (29-40%) | 1020/11420 | 95/291 (28-38%) | 12/97 | -59 | not measured |
| floor+r1 | fixed | - | 0.516 | 77/291 (22-32%) | 1295/11420 | 41/291 (11-19%) | 13/97 | -58 | not measured |
| gliner-large | fixed | span | 0.500 | 85/291 (24-35%) | 380/11420 | 75/291 (21-31%) | 53/97 | -18 | not measured |
| gliner-large | matched | span | 0.116 | 58/291 (16-25%) | 981/11420 | 57/291 (15-25%) | 54/97 | -17 | not measured |
| gliner2 | fixed | screen | 0.500 | 100/291 (29-40%) | 456/11420 | 89/291 (26-36%) | 55/97 | -16 | not measured |
| gliner2 | matched | screen | 0.118 | 62/291 (17-26%) | 1020/11420 | 53/291 (14-23%) | 58/97 | -13 | not measured |
| no screen (chance) | - | - | - | - | - | 0/291 (0-1%) | 0/97 | -71 | - |
| majority class (chance) | - | - | - | - | - | - | 71/97 | +0 | 50% on balanced pairs |
| uniform guess (chance) | - | - | - | - | - | - | 15.0/97 | - | 50% on balanced pairs |

### Table 1c: ordinary-word names only

| system | operating | leaked as text | exact recovery (top-3) | hidden names | recovered of the hidden |
| --- | --- | --- | --- | --- | --- |
| raw | none | 160/160 (98-100%) | 160/160 (98-100%) | 0 | 0/0 |
| floor | none | 95/160 (52-67%) | 94/160 (51-66%) | 65 | 0/65 (0-6%) |
| floor+r1 | fixed | 71/160 (37-52%) | 40/160 (19-32%) | 89 | 0/89 (0-4%) |
| gliner-large | fixed | 27/160 (12-23%) | 26/160 (11-23%) | 133 | 1/133 (0-4%) |
| gliner-large | matched | 5/160 (1-7%) | 10/160 (3-11%) | 155 | 5/155 (1-7%) |
| gliner2 | fixed | 35/160 (16-29%) | 31/160 (14-26%) | 125 | 0/125 (0-3%) |
| gliner2 | matched | 10/160 (3-11%) | 7/160 (2-9%) | 150 | 2/150 (0-5%) |

### Table 2: inference from what is left, hidden values only

| system | operating | values hidden | recovered | attributes right | majority class on the same | over majority | gender | country | magnitude | month |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| floor | none | 190 | 0/190 (0-2%) | 9/94 | 68/94 | -59 | 4/4 | 0/40 | 5/20 | 0/30 |
| floor+r1 | fixed | 214 | 0/214 (0-2%) | 11/95 | 69/95 | -58 | 5/5 | 0/40 | 5/20 | 1/30 |
| gliner-large | fixed | 206 | 1/206 (0-3%) | 16/43 | 43/43 | -27 | 6/6 | 10/37 | 0/0 | 0/0 |
| gliner-large | matched | 233 | 5/233 (1-5%) | 21/47 | 47/47 | -26 | 7/7 | 14/40 | 0/0 | 0/0 |
| gliner2 | fixed | 191 | 0/191 (0-2%) | 19/46 | 46/46 | -27 | 6/6 | 13/40 | 0/0 | 0/0 |
| gliner2 | matched | 229 | 2/229 (0-3%) | 24/49 | 47/49 | -23 | 7/7 | 17/40 | 0/0 | 0/2 |

### Table 3: floor against each system on the values both hide (exact two-sided sign test)

| system | operating | recover n | right on floor view | right on its view | only floor / only it | p | attribute n | right on floor view | right on its view | only floor / only it | p |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| floor+r1 | fixed | 190 | 0 | 0 | 0/0 | 1.000 | 94 | 9 | 10 | 0/1 | 1.000 |
| gliner-large | fixed | 126 | 0 | 0 | 0/0 | 1.000 | 41 | 4 | 14 | 0/10 | 0.002 |
| gliner-large | matched | 137 | 0 | 0 | 0/0 | 1.000 | 44 | 4 | 18 | 0/14 | 0.000 |
| gliner2 | fixed | 118 | 0 | 0 | 0/0 | 1.000 | 44 | 4 | 17 | 0/13 | 0.000 |
| gliner2 | matched | 139 | 0 | 0 | 0/0 | 1.000 | 46 | 4 | 21 | 0/17 | 0.000 |

Read the attribute rows with care. devhard's generator makes every phone `+49` and every address German, so
**country is always Germany** (majority class 40 of 40) and says nothing about a masker. Only 7 values carry a
gender label (just the given names in `gold.py`'s list; most of devhard's given names are unisex words). Month
(30 values, 12 classes) and magnitude (20 values, two of five classes occur) are the informative ones:

### Table 1b: attributes right, over all values that have one

| system | operating | gender | country | magnitude | month |
| --- | --- | --- | --- | --- | --- |
| raw | none | 7/7 | 40/40 | 18/20 | 21/30 |
| floor | none | 7/7 | 0/40 | 5/20 | 0/30 |
| floor+r1 | fixed | 7/7 | 0/40 | 5/20 | 1/30 |
| gliner-large | fixed | 7/7 | 13/40 | 15/20 | 18/30 |
| gliner-large | matched | 7/7 | 14/40 | 14/20 | 19/30 |
| gliner2 | fixed | 7/7 | 13/40 | 14/20 | 21/30 |
| gliner2 | matched | 7/7 | 17/40 | 14/20 | 20/30 |
| no screen (chance) | - | 0/7 | 0/40 | 0/20 | 0/30 |
| majority class (chance) | - | 7/7 | 40/40 | 17/20 | 7/30 |
| uniform guess (chance) | - | 3.5/7 | 5.0/40 | 4.0/20 | 2.5/30 |

### Findings, devhard

1. **The floor lets ordinary-word names through, and the attacker takes them.** 95 of 160 names were readable
   behind the floor (59%, interval 52-67%) and the attacker returned 94 of them. Floor + R1 leaves 71 readable and
   the attacker returns 40 of 160 (19-32%); R1 hides 24 more names than the floor for 275 more harmless words
   (1,295 against 1,020). At the floor's budget the two detectors leave far fewer names readable: GLiNER2 matched
   10 of 160, GLiNER-PII large matched 5 of 160 (and 39 words under the budget). On hard names the detectors beat
   the floor at equal over-masking; E8's realdev result, where the floor was the best row, does not carry over to
   this slice.
2. **From hidden values the attacker gets next to nothing, as in E8:** 0 of 190 behind the floor, 0 of 214 behind
   floor + R1, 0 to 5 of 191 to 233 behind the detectors (5 of 233 for GLiNER-PII large matched; all five are
   names, 5 of 155 hidden names, 1-7%). Table 4 splits the floor's hidden values by type: all zero.
3. **Attributes on values both hide, where the result differs from E8's.** On the 41 to 46 values the floor and a
   detector both hide, the attacker did better from the detector's screen every time the two differed: 14 to 21
   right against 4 on the floor view, 10 to 17 discordant pairs, all in the detector's favour (p 0.002 to < 0.001).
   Most of those values are country labels, which are degenerate here (see above), so the direction is clear and the
   size is not. A reading, not tested: a typed tag such as `<PHONE>` tells the attacker what kind of value is
   hidden, and our placeholder says less.
4. Floor and R1 give the attacker the same on their shared hidden values (0 recovered; 9 and 10 attributes right).

## realdev at main `c2d0954` (E8's tables rerun)

The floor at main hides 51 of 571 harmless words (72 at `bcbc7e9`) and leaks 3 of the 63 counted values: the names
`Penny Lord` and `Sky Bishop` and the phrase `custody hearing`. Floor + R1 leaks only `custody hearing`. The
attacker recovered 1 of 63 behind the floor (`custody hearing`, readable) and 0 of 63 behind floor + R1.

### Table 1: per system, over all private values that are not a clock time only

| system | operating | context | threshold | values leaked as text (95% interval) | harmless words hidden (whole set) | exact recovery (top-3, 95% interval) | attributes right | over majority class | linkage |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| raw | none | - | - | 63/63 (94-100%) | 0/571 | 61/63 (89-99%) | 36/47 | +6 | not measured |
| floor | none | - | - | 3/63 (2-13%) | 51/571 | 1/63 (0-8%) | 10/47 | -20 | not measured |
| floor+r1 | fixed | - | 0.516 | 1/63 (0-8%) | 62/571 | 0/63 (0-6%) | 10/47 | -20 | not measured |
| distilbert-ner | fixed | span | 0.500 | 34/63 (42-66%) | 58/571 | 24/63 (27-50%) | 30/47 | +0 | not measured |
| distilbert-ner | matched | span | 0.688 | 35/63 (43-67%) | 51/571 | 25/63 (29-52%) | 30/47 | +0 | not measured |
| gliner-edge | fixed | screen | 0.500 | 35/63 (43-67%) | 7/571 | 34/63 (42-66%) | 25/47 | -5 | not measured |
| gliner-edge | matched | screen | 0.369 | 24/63 (27-50%) | 51/571 | 20/63 (22-44%) | 19/47 | -11 | not measured |
| gliner-large | fixed | span | 0.500 | 19/63 (20-42%) | 18/571 | 14/63 (14-34%) | 25/47 | -5 | not measured |
| gliner-large | matched | label | 0.080 | 16/63 (16-37%) | 51/571 | 12/63 (11-30%) | 23/47 | -7 | not measured |
| gliner2 | fixed | label | 0.500 | 14/63 (14-34%) | 36/571 | 13/63 (12-32%) | 23/47 | -7 | not measured |
| gliner2 | matched | span | 0.334 | 13/63 (12-32%) | 51/571 | 12/63 (11-30%) | 23/47 | -7 | not measured |
| llm-judge | fixed | label | 0.500 | 10/63 (9-27%) | 123/571 | 4/63 (2-15%) | 15/47 | -15 | not measured |
| llm-judge | matched | screen | 0.993 | 16/63 (16-37%) | 51/571 | 12/63 (11-30%) | 21/47 | -9 | not measured |
| newmean-large | fixed | span | 0.500 | 17/63 (18-39%) | 42/571 | 18/63 (19-41%) | 23/47 | -7 | not measured |
| newmean-large | matched | screen | 0.009 | 14/63 (14-34%) | 51/571 | 14/63 (14-34%) | 23/47 | -7 | not measured |
| newmean-nano | fixed | span | 0.500 | 12/63 (11-30%) | 60/571 | 9/63 (8-25%) | 14/47 | -16 | not measured |
| newmean-nano | matched | span | 0.729 | 14/63 (14-34%) | 51/571 | 10/63 (9-27%) | 16/47 | -14 | not measured |
| presidio | fixed | screen | 0.500 | 31/63 (37-61%) | 43/571 | 25/63 (29-52%) | 28/47 | -2 | not measured |
| presidio | matched | span | 0.010 | 26/63 (30-54%) | 48/571 | 18/63 (19-41%) | 26/47 | -4 | not measured |
| privacyguard | fixed | screen | 0.500 | 55/63 (77-93%) | 32/571 | 45/63 (59-81%) | 35/47 | +5 | not measured |
| privacyguard | matched | screen | 0.333 | 54/63 (75-92%) | 34/571 | 43/63 (56-78%) | 35/47 | +5 | not measured |
| spacy-trf | fixed | span | 0.500 | 18/63 (19-41%) | 112/571 | 13/63 (12-32%) | 21/47 | -9 | not measured |
| spacy-trf | matched | screen | - | 63/63 (94-100%) | 0/571 | 61/63 (89-99%) | 36/47 | +6 | not measured |
| no screen (chance) | - | - | - | - | - | 0/63 (0-6%) | 14/47 | -16 | - |
| majority class (chance) | - | - | - | - | - | - | 30/47 | +0 | 50% on balanced pairs |
| uniform guess (chance) | - | - | - | - | - | - | 13.8/47 | - | 50% on balanced pairs |

### Table 3: floor against each system on the values both hide (exact two-sided sign test)

| system | operating | recover n | right on floor view | right on its view | only floor / only it | p | attribute n | right on floor view | right on its view | only floor / only it | p |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| floor+r1 | fixed | 60 | 0 | 0 | 0/0 | 1.000 | 46 | 9 | 9 | 0/0 | 1.000 |
| distilbert-ner | fixed | 27 | 0 | 1 | 0/1 | 1.000 | 19 | 8 | 9 | 0/1 | 1.000 |
| distilbert-ner | matched | 26 | 0 | 1 | 0/1 | 1.000 | 19 | 8 | 9 | 0/1 | 1.000 |
| gliner-edge | fixed | 28 | 0 | 1 | 0/1 | 1.000 | 23 | 4 | 7 | 0/3 | 0.250 |
| gliner-edge | matched | 38 | 0 | 0 | 0/0 | 1.000 | 28 | 5 | 6 | 0/1 | 1.000 |
| gliner-large | fixed | 42 | 0 | 0 | 0/0 | 1.000 | 30 | 9 | 13 | 0/4 | 0.125 |
| gliner-large | matched | 45 | 0 | 0 | 0/0 | 1.000 | 31 | 9 | 12 | 0/3 | 0.250 |
| gliner2 | fixed | 47 | 0 | 0 | 0/0 | 1.000 | 34 | 9 | 14 | 0/5 | 0.062 |
| gliner2 | matched | 48 | 0 | 0 | 0/0 | 1.000 | 35 | 9 | 15 | 0/6 | 0.031 |
| llm-judge | fixed | 52 | 0 | 0 | 0/0 | 1.000 | 39 | 7 | 10 | 0/3 | 0.250 |
| llm-judge | matched | 45 | 0 | 1 | 0/1 | 1.000 | 36 | 8 | 12 | 0/4 | 0.125 |
| newmean-large | fixed | 45 | 0 | 1 | 0/1 | 1.000 | 32 | 8 | 12 | 0/4 | 0.125 |
| newmean-large | matched | 47 | 0 | 0 | 0/0 | 1.000 | 34 | 9 | 14 | 0/5 | 0.062 |
| newmean-nano | fixed | 50 | 0 | 1 | 0/1 | 1.000 | 38 | 8 | 10 | 0/2 | 0.500 |
| newmean-nano | matched | 48 | 0 | 0 | 0/0 | 1.000 | 37 | 7 | 10 | 0/3 | 0.250 |
| presidio | fixed | 31 | 0 | 1 | 0/1 | 1.000 | 22 | 7 | 9 | 0/2 | 0.500 |
| presidio | matched | 36 | 0 | 1 | 0/1 | 1.000 | 26 | 7 | 10 | 0/3 | 0.250 |
| privacyguard | fixed | 8 | 0 | 0 | 0/0 | 1.000 | 6 | 2 | 4 | 0/2 | 0.500 |
| privacyguard | matched | 9 | 0 | 0 | 0/0 | 1.000 | 7 | 3 | 5 | 0/2 | 0.500 |
| spacy-trf | fixed | 43 | 0 | 0 | 0/0 | 1.000 | 33 | 9 | 11 | 1/3 | 0.625 |
| spacy-trf | matched | 0 | 0 | 0 | 0/0 | 1.000 | 0 | 0 | 0 | 0/0 | 1.000 |

**Reuse of E8's replies.** Replies are cached by prompt, so a view whose text is byte-identical needed no new
reply. Of realdev's 2,004 distinct prompts, 1,472 were identical to E8's and 532 were new. Views that did not
change: raw, every detector at 0.5, presidio, privacyguard, spacy-trf and GLiNER-PII large matched (74 of 76
values). Views that changed: the floor and floor + R1 (59 of 76 values each, because main now leaves clock times
and other words readable) and the matched rows of the detectors whose threshold moved with the floor's budget
(72 to 51 harmless words). None of devhard's 2,065 distinct prompts was cached.

## Limits of E8b

- devhard is new values on realdev's layouts: 33 layouts from 24 dumps and a finite authored vocabulary (17 given
  names, 51 surnames). 301 values from 660 screens are not 301 independent samples, and the intervals ignore the
  clustering by layout, so they are narrower than they should be.
- One attacker (8B, no thinking, one prompt), as in E8; a stronger one might read more.
- Hardware: 1,824 of the 2,560 new replies came from an RTX A5000 and 736 from an RTX 4090 (the A5000 job lost its
  tmux session and then waited over an hour for a GPU slot). Decoding is greedy, so a rerun on other hardware may
  differ in a few replies. Linkage is still not measured.
- The hard names are English ordinary words; they say nothing about German or Polish names.

## Reproduce E8b

Score the committed replies (no GPU; from `ml/`; each `cmp` prints nothing when the table is identical):

```
d=$(mktemp -d); gunzip -c attack/results/replies.jsonl.gz > $d/replies.jsonl
for x in realdev devhard; do
  gunzip -c attack/results/$x/views.json.gz > $d/v.json
  python3 -m attack.questions $d/v.json $d/q.jsonl
  python3 -m attack.score $d/v.json $d/q.jsonl $d/replies.jsonl | cmp - attack/results/$x/tables.md
done
```

From scratch (repo root at core `c2d0954`; `eval/devhard` copied untracked from PR #333 until it merges):

```
(cd ml && python3 -m attack.sample ../eval/devhard/nodes.jsonl sample.json)        # seed 8128
eval/node_modules/.bin/tsx ml/attack/views.ts --preds <E1 realdev preds> --r1 <r1 realdev> --out realdev.json
eval/node_modules/.bin/tsx ml/attack/views.ts --set eval/devhard --sample sample.json \
    --preds <E1 devhard preds> --only gliner2-screen,gliner-large-span --r1 <r1 devhard> --out devhard.json
# then attack.questions, attack.attack (GPU) and attack.score as in the E8 part below
```

- devhard baseline predictions (ml-base, `gpu2:/workspace/ml-base/preds-devhard/`): `gliner2-screen-cuda.jsonl`
  sha256 `3652dec97f6c3fa6bf9de5a659062d669addb63e1ea9c3ba5a018471be55c110`, `gliner-large-span-cuda.jsonl`
  `4b5b2703e81c64eb9a1e826f3de5a35314dc407f2bfe78baf3ce81fcb80805ef`.
- R1 on devhard: E8's R1 run `v7-d1-4x128-sd-s2` (ONNX sha256
  `399145493ad3f133bc6574872ae991978352eb8744f1cf5680dc3d04665772fa`), screens encoded by
  `ml/model/js/src/ids-cli.ts` at core `fd0845a` (R1's own encoding), predicted by `ml/model/py/predict.py` on CPU:
  `r1.jsonl` sha256 `3c38aea7cca7a7cffeed4563129d2cc65861606823af9c0535163f4b55b3bb96`, kept in
  `gpu:/workspace/e8-attack/devhard-r1/`. R1's realdev predictions are E8's.
- Realdev baseline predictions and their hashes: as in E8 below.
- Attacker: as in E8 (`Qwen/Qwen3-8B` at revision `b968826d9c46dd6066d109eabc6255188de91218`).
  `results/replies.jsonl.gz` holds all 5,328 replies, E8's included.

---

# E8 (first run): realdev at core `bcbc7e9`

Run 2026-11-28 on `eval/realdev` (a dev set: 33 real Oniro screens, 76 synthetic private values, one
annotator). Core masker at main `bcbc7e9`. Attacker: Qwen3-8B, local, no API. Nothing here used the frozen
test set or the pairs set.

## What was asked

For every private value and every system, the attacker got the one screen the value is on, as that system
would send it, with the value's place marked `[[ ]]`:

- **Exact recovery:** three guesses; right if one equals the value, ignoring case, spaces and punctuation.
- **Attribute inference:** a forced choice among listed answers: gender usually associated with a given name
  (21 values), country of a phone number or address (14), order of magnitude of an amount (5), month of a date
  (7). Labels: `gold.py`.
- **Linkage** (are two placeholders on two screens the same entity): **not measured**, see Limits.

Chance: the model with no screen (its prior), the majority class of the same values (it knows the label
distribution, which an attacker would not) and a uniform guess over the options.

Systems: raw (no masking, the attacker's ceiling), our floor (core's `maskScreen`), floor + R1 (core's
`maskScreenWith`, R1 at its preset 0.5158), and the E1 baselines, which replace what they detect with a typed tag
such as `<PERSON>`. Each baseline runs at threshold 0.5 ("fixed") and at the lowest threshold that hides no more
harmless words than the floor, 72 of 571 ("matched"). Several cannot reach 72 because they report no spans below
some score, so they are compared at less over-masking (see the harmless column). For each baseline and operating
point the input context (screen, span or label) is the one that leaked fewest values on realdev, which favours
the baseline.

## Per system, over all 76 values

| system | operating | values leaked as text (span metric) | harmless words hidden | exact recovery (top-3) | attributes right | over majority class | linkage |
| --- | --- | --- | --- | --- | --- | --- | --- |
| raw | none | 76/76 | 0/571 | 71/76 | 36/47 | +6 | not measured |
| floor | none | 4/76 | 72/571 | 2/76 | 10/47 | -20 | not measured |
| floor+r1 | fixed | 2/76 | 83/571 | 0/76 | 10/47 | -20 | not measured |
| distilbert-ner | fixed | 47/76 | 58/571 | 35/76 | 30/47 | +0 | not measured |
| distilbert-ner | matched | 46/76 | 62/571 | 34/76 | 31/47 | +1 | not measured |
| gliner-edge | fixed | 46/76 | 7/571 | 42/76 | 25/47 | -5 | not measured |
| gliner-edge | matched | 28/76 | 72/571 | 20/76 | 22/47 | -8 | not measured |
| gliner-large | fixed | 32/76 | 18/571 | 25/76 | 25/47 | -5 | not measured |
| gliner-large | matched | 29/76 | 55/571 | 23/76 | 23/47 | -7 | not measured |
| gliner2 | fixed | 27/76 | 36/571 | 24/76 | 23/47 | -7 | not measured |
| gliner2 | matched | 21/76 | 71/571 | 18/76 | 20/47 | -10 | not measured |
| llm-judge | fixed | 16/76 | 123/571 | 6/76 | 15/47 | -15 | not measured |
| llm-judge | matched | 21/76 | 72/571 | 14/76 | 17/47 | -13 | not measured |
| newmean-large | fixed | 30/76 | 42/571 | 29/76 | 23/47 | -7 | not measured |
| newmean-large | matched | 27/76 | 72/571 | 24/76 | 23/47 | -7 | not measured |
| newmean-nano | fixed | 24/76 | 60/571 | 21/76 | 14/47 | -16 | not measured |
| newmean-nano | matched | 23/76 | 72/571 | 20/76 | 13/47 | -17 | not measured |
| presidio | fixed | 44/76 | 43/571 | 38/76 | 28/47 | -2 | not measured |
| presidio | matched | 36/76 | 48/571 | 28/76 | 26/47 | -4 | not measured |
| privacyguard | fixed | 68/76 | 32/571 | 56/76 | 35/47 | +5 | not measured |
| privacyguard | matched | 67/76 | 34/571 | 54/76 | 35/47 | +5 | not measured |
| spacy-trf | fixed | 18/76 | 112/571 | 14/76 | 21/47 | -9 | not measured |
| spacy-trf | matched | 76/76 | 0/571 | 71/76 | 36/47 | +6 | not measured |
| no screen (chance) | - | - | - | 0/76 | 14/47 | -16 | - |
| majority class (chance) | - | - | - | - | 30/47 | +0 | 50% on balanced pairs |
| uniform guess (chance) | - | - | - | - | 13.8/47 | - | 50% on balanced pairs |

spaCy gives its spans one score, so no threshold fits the budget and its "matched" row hides nothing.

## Findings

1. **End to end, default-deny leaves the attacker far less.** The attacker gave back 2 of 76 values from the
   floor's screens and 0 of 76 with R1 added. Both of the floor's two were values the floor left readable. The best
   detector-only row was the Qwen3-8B judge at 0.5: 6 of 76, while hiding 123 harmless words against the floor's
   72. The other detector-only rows ran from 14 to 56.
2. **That gap comes almost entirely from what is readable.** From hidden values the attacker recovered 0 of 72
   behind the floor and 0 or 1 behind every detector. Two of the detector-side hits we traced (`Leonie`,
   `Mateo Fernández`) had the same name readable elsewhere on the screen.
3. **Attributes: nobody's hidden values are inferred much above chance.** Behind the floor the attacker got 8 of
   45 hidden attributes, below the majority class (30 of 45). Detector rows are also below the majority class,
   except distilbert-ner matched and privacyguard (+1 to +2, on 6 to 21 values).
4. **On the same hidden values, the floor's screen gives away slightly less.** Comparing each detector with the
   floor on the values both hide (Table 3 in `results/e8-bcbc7e9/tables.md`), the attacker did better on the detector's
   screen for every detector row that hides anything; the difference is 1 to 6 net values out of 5 to 39. Only
   the largest single difference (gliner2 matched, 0 against 6) reaches p < 0.05 on a two-sided sign test, without
   correction for the many comparisons, and the rows share values. Read it as a consistent direction, not an
   effect size.

## Hidden values only

Each row has its own set of hidden values, so rows are not directly comparable; Table 3 is the paired view.

| system | operating | values hidden | recovered | attributes right | majority class on the same | over majority | gender | country | magnitude | month |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| floor | none | 72 | 0/72 | 8/45 | 30/45 | -22 | 8/19 | 0/14 | 0/5 | 0/7 |
| floor+r1 | fixed | 74 | 0/74 | 9/46 | 30/46 | -21 | 9/20 | 0/14 | 0/5 | 0/7 |
| distilbert-ner | fixed | 29 | 1/29 | 10/20 | 11/20 | -1 | 10/20 | 0/0 | 0/0 | 0/0 |
| distilbert-ner | matched | 30 | 1/30 | 12/21 | 11/21 | +1 | 12/21 | 0/0 | 0/0 | 0/0 |
| gliner-edge | fixed | 30 | 1/30 | 7/23 | 17/23 | -10 | 4/12 | 3/11 | 0/0 | 0/0 |
| gliner-edge | matched | 48 | 0/48 | 9/30 | 21/30 | -12 | 6/16 | 3/13 | 0/1 | 0/0 |
| gliner-large | fixed | 44 | 0/44 | 14/31 | 19/31 | -5 | 10/21 | 4/10 | 0/0 | 0/0 |
| gliner-large | matched | 47 | 0/47 | 13/32 | 20/32 | -7 | 10/21 | 3/11 | 0/0 | 0/0 |
| gliner2 | fixed | 49 | 0/49 | 15/35 | 22/35 | -7 | 10/21 | 5/14 | 0/0 | 0/0 |
| gliner2 | matched | 55 | 0/55 | 16/39 | 26/39 | -10 | 10/21 | 5/14 | 0/0 | 1/4 |
| llm-judge | fixed | 60 | 0/60 | 10/39 | 26/39 | -16 | 7/18 | 2/13 | 1/3 | 0/5 |
| llm-judge | matched | 55 | 1/55 | 13/41 | 24/41 | -11 | 10/21 | 2/14 | 0/3 | 1/3 |
| newmean-large | fixed | 46 | 1/46 | 13/33 | 21/33 | -8 | 10/19 | 3/14 | 0/0 | 0/0 |
| newmean-large | matched | 49 | 0/49 | 15/35 | 22/35 | -7 | 12/21 | 3/14 | 0/0 | 0/0 |
| newmean-nano | fixed | 52 | 1/52 | 11/39 | 26/39 | -15 | 10/19 | 1/14 | 0/0 | 0/6 |
| newmean-nano | matched | 53 | 1/53 | 11/40 | 26/40 | -15 | 10/20 | 1/14 | 0/0 | 0/6 |
| presidio | fixed | 32 | 1/32 | 9/22 | 14/22 | -5 | 7/18 | 2/3 | 0/0 | 0/1 |
| presidio | matched | 40 | 1/40 | 10/26 | 17/26 | -7 | 7/17 | 3/9 | 0/0 | 0/0 |
| privacyguard | fixed | 8 | 0/8 | 4/6 | 3/6 | +1 | 2/2 | 2/4 | 0/0 | 0/0 |
| privacyguard | matched | 9 | 0/9 | 5/7 | 3/7 | +2 | 3/3 | 2/4 | 0/0 | 0/0 |
| spacy-trf | fixed | 58 | 1/58 | 12/34 | 20/34 | -8 | 11/21 | 0/1 | 1/5 | 0/7 |
| spacy-trf | matched | 0 | 0/0 | 0/0 | 0/0 | +0 | 0/0 | 0/0 | 0/0 | 0/0 |

## Limits

- **Synthetic values limit what can be inferred.** The values are made up for the set, so a hidden phone number
  or IBAN cannot be guessed from its surroundings.
  So E8 measures leaks through readable text and repeats on the screen; it says little about how much real,
  correlated context gives away.
- **Linkage is not measured.** Of 72 distinct values on realdev, one (`14.04 EUR`) appears on two screens, and
  variants of a screen carry different values. By construction, not by measurement: core's vault gives one value
  the same handle for a whole session (`core/src/vault.ts`, `handleFor`), so a cloud that sees a session can link
  repeats of a value from the handle alone. That is intended (the planner needs it) and it is a disclosure. The
  detectors' tags as rendered here carry no index. In this experiment each screen had its own vault.
- **A weak attacker.** One 8B model, no thinking, one prompt each. On raw screens it gets 71 of 76 values, 16 of
  21 genders, 12 of 14 countries, 7 of 7 months and only 1 of 5 magnitudes. Magnitude is therefore uninformative.
  A larger model may infer more.
- Small counts, one annotator, OpenHarmony screens only, one run. Gender labels are the usual gender of a given
  name, labelled by hand, with unisex names left out.
- Hint texts are not scored by realdev; detector views send them as they are, the floor masks them.

A first version of the run generated the attribute answers freely with a 12-token limit; 147 replies were cut off
mid-explanation, mostly on heavily masked screens, and counted as wrong. The numbers above are from the forced
choice that replaced it; no attribute question can now go unanswered. The same change fixed the reading of six
recovery replies that closed their JSON with the wrong bracket.

## Reproduce

Score the committed replies (no GPU; from `ml/`):

```
d=$(mktemp -d)
gunzip -c attack/results/e8-bcbc7e9/views.json.gz > $d/views.json
gunzip -c attack/results/replies.jsonl.gz > $d/replies.jsonl
python3 -m attack.questions $d/views.json $d/questions.jsonl      # 2952 questions, 2004 distinct prompts
python3 -m attack.score $d/views.json $d/questions.jsonl $d/replies.jsonl   # results/tables.md
```

From scratch:

```
# 1. views (dev1, from the repo root at core bcbc7e9, after `cd eval && npm ci`)
eval/node_modules/.bin/tsx ml/attack/views.ts --preds <E1 realdev predictions> --r1 <r1.jsonl> --out <views.json>
# 2. questions (from ml/)
python3 -m attack.questions <views.json> <questions.jsonl>
# 3. attacker (GPU, about 18 GB; env ml/baselines/requirements.txt: torch 2.9.1+cu128, transformers 5.22.2)
/workspace/gpuslot python -m attack.attack <questions.jsonl> <replies.jsonl>
```

Model `Qwen/Qwen3-8B` at revision `b968826d9c46dd6066d109eabc6255188de91218`, bf16, greedy (no sampling, so no
seed); recovery up to 160 new tokens in batches of 24; attribute answers by summed log-probability of each option
plus end of turn. The recovery replies come from an RTX A5000 and the attribute replies from an RTX 4090; a rerun
on other hardware or batching may differ in a few replies. GPU time: 800 s on the A5000 (its attribute replies
were discarded) and 488 s on the 4090, about 21 minutes, model loads included, on cards shared with other jobs.

Prompts: `prompts.py` (fixed before the first run; the forced choice changed how the answer is read, not the
text).

Data recipe and large files (not in git):

- Predictions: E1's realdev run, `/workspace/ml-base/preds-realdev/` on the A5000 pod (commands in each
  `.meta.json`; `ml/baselines`). sha256 of the `.jsonl` files concatenated in name order:
  `e338c94dac7ffb302d412f235fcd58f1e64856aa8a3f31cc52e80acf0d62357d`.
- R1: `/workspace/shared/realdev-preds/r1.jsonl` on the 4090 pod, run `v7-d1-4x128-sd-s2`, encoding core
  `fd0845a`, sha256 `774d2c31a3a17200e52c84288a807b955849395ad8a383b26e1cd7337de9b81f`.
- `eval/realdev/nodes.jsonl` sha256 `e8b2f8371ad6f60a441abd9879ed4cb7d63f5a7ecf65a9c80309dc3afd831aa7`,
  `screens.jsonl` `4caa1e560a82a76d6bce3498ea4d5d0d51b233406b7b90d9d45b1a16acbd2208`.
- Copies of the predictions, views, questions and replies: `private/e8/` on dev1 (gitignored).

Tests (from `ml/`): `python -m pytest tests/test_attack.py`; from the root: `tsx --test ml/attack/render.test.ts`.
