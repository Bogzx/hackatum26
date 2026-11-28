# E8: what a cloud-side attacker still learns from masked screens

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
   floor on the values both hide (Table 3 in `results/tables.md`), the attacker did better on the detector's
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
gunzip -c attack/results/views.json.gz > $d/views.json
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
