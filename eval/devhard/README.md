# devhard: ordinary-word identities on real Oniro layouts

Development set for model and threshold selection, built on 2026-11-28. **Not a test set.** All private values are synthetic. The default build uses seed `20261128` and **20 variants of each of realdev's 33 source screens**.

The floor at repository commit `c127dd4724e1fe585c049f2439ae7ee6a6a9232c` leaks **348/1,520 private-value occurrences**, including **320/540 ordinary-word name occurrences** (320 distinct leaked name strings). It hides **1,260/11,420 harmless words (11.03%)**. This replaces realdev's four residual leaks with hundreds of cases for selection. These exact scores are a measurement at that commit, not CI expectations for future maskers.

## Files and counts

| File | Contents |
|---|---|
| `screens.jsonl` | 660 whole screens, in realdev's `TestScreen` format, plus `sourceScreen` and integer `variant` (1–20). |
| `nodes.jsonl` | One metadata record, then 4,680 scored text nodes, in realdev's format, with the same provenance fields. |
| `values.txt` | Unique `TYPE<TAB>value` pairs appearing in scored gold spans. |
| `../src/devhard/build.ts` | Pure deterministic builder plus a reader restricted by its caller to realdev. |
| `../src/devhard/values.ts` | Authored word pools and seeded synthetic-value generator. |
| `../src/devhard/main.ts` | CLI that writes these three data files. |

The 660 screens cover **13 apps and 24 underlying dump filenames**. They contain **1,120 private-bearing scored nodes**, 540 NAME spans, 60 ORG spans, and 920 spans of other kinds. There are **480 distinct generated names and 60 distinct firms**. Names repeat consistently within a screen; therefore occurrences are not unique identities. Every generated NAME/ORG token was on the core common-word list at build time. `wordName` is true for every NAME span and false for other kinds, including ORG; `onWordList` records the build-time word-list result separately.

Metadata includes `seed`, `variants`, `source`, and `sourceScreens`. Screen IDs look like `chat-thread-1~v01`; node IDs append the original integer node ID. `sourceScreen` is the original realdev screen ID, and `from` remains the source dump filename in **realdev/dumps**, not a new devhard dump. There is no copied dump directory: the whole edited raw screen is already in each screen record. `raw.app` and each scored node's `app` remain unchanged.

## How it is built

1. Read only the committed `realdev/screens.jsonl` and `realdev/nodes.jsonl` as source data. The original labels were hand-written; their node selection, span types and surrounding harmless text are retained. No raw screenshots, frozen examples, or `.agents/reports/dumps/` are inputs.
2. Recover each screen's known private values using realdev's labels keyed by app and node text. Realdev deduplicates scored nodes by app/role/text, so a later screen may still show a private value whose label appears on an earlier screen. Such raw copies are replaced too; they do not become extra scored examples. Repeated container text and matching hints are rewritten consistently.
3. For each source screen and variant, derive a deterministic PRNG stream from the seed, source ID and variant number. Replace all NAME spans with two ordinary-word name components and all ORG spans with two ordinary-word firm components from `values.ts`. These lists were authored for this task, not extracted from either frozen set. Reuse one replacement for every occurrence of the same original private value on a screen. Do not reuse generated name/firm identities across independent screen variants, and reject original realdev values.
4. Replace the other private kinds as well: fresh phone numbers, addresses, amounts, dates/times, checksummed German IBANs, IDs, secrets and sensitive phrases. Date/time display shapes are retained, including the Chinese date format. Numbers and address strings are synthetic fixture data, not real contacts/accounts.
5. Apply replacements simultaneously against original text, longest matches first; recompute all scored spans in UTF-16 offsets, then recompute neighbouring text and field-label context from the new raw screen. Refuse invalid source spans, conflicting labels, non-common generated identity tokens, or a replacement that changes a scored node's unlabelled text. Preserve roles, IDs, parents, flags, bounds, apps and node ordering.
6. Serialize deterministically. The original 234 scored nodes and 76 private spans each contribute exactly 20 variants. Chrome-only source screens also get 20 variants, intentionally preserving the source weighting; their text is identical across variants.

The common-word pools were checked against core's word list, then disjointness was checked with the permitted overlap gates. Drafts had three accidental identifying-name collisions in total; the colliding given-name words were removed from the authored pool and the corpus rebuilt. No frozen files were inspected, and no floor/model performance was used to choose among vocabularies or seeds. The final three gates report zero hits. This is decontamination for development data, not a held-out performance evaluation.

Source file SHA-256 at build time:

```text
realdev/screens.jsonl  4caa1e560a82a76d6bce3498ea4d5d0d51b233406b7b90d9d45b1a16acbd2208
realdev/nodes.jsonl    e8b2f8371ad6f60a441abd9879ed4cb7d63f5a7ecf65a9c80309dc3afd831aa7
```

## Rebuild, validate and score

From `eval/`, with Node 24 and `npm ci` completed:

```sh
npx tsx src/devhard/main.ts --variants 20 --seed 20261128
npm run ci -- -- devhard
npm run realdev:score -- --dir devhard --types NAME,ORG
```

The score CLI accepts repeated `--dir` options and uses the last one, so the explicit devhard directory overrides the realdev script's default. Equivalently, run `npm run testset:score -- --dir devhard --types NAME,ORG`. No model or paid API is called. The same CLI can score external prediction JSONL with `--pred name=path`, using the usual node IDs and code-point prediction offsets.

Ran the build with `nice -n 15 npx tsx src/devhard/main.ts`: exit 0, **660 screens / 4,680 nodes / 1,520 private values**. Ran `nice -n 15 npm run ci -- -- devhard`: typecheck passed and **7 tests passed**. Tests cover source coverage and unchanged layouts, span placement and harmless text, consistent repeated names and refreshed context, raw copies omitted by deduplication, determinism and source immutability, byte-identical published output using its recorded word-list flags, unique parsed variant IDs, and rejection of invalid source offsets. The initial run failed because the new builder did not yet exist; the first implementation also exposed a missing recorded flag for an unscored raw copy, fixed by recording flags only for scored spans.

The unfiltered eval suite was **not run**: it reads frozen datasets that this worker was forbidden to inspect. The scoped command runs the package CI script and typecheck, with only `test/devhard.test.ts` selected. There are no exact masker-score assertions.

### Three overlap gates

These are identifying-value checks, not performance scoring on the frozen sets. They were explicitly authorized by the task. From `eval/`:

```sh
npm run testset:overlap -- devhard/nodes.jsonl devhard/screens.jsonl devhard/values.txt
npm run pairs:overlap -- devhard/nodes.jsonl devhard/screens.jsonl devhard/values.txt
npm run testset:overlap -- --dir realdev devhard/nodes.jsonl devhard/screens.jsonl devhard/values.txt
```

Every final command exited 0. For **each** of the three output files: **0/95** frozen identifying values, **0/75** pairs identifying values, **0/40** realdev identifying values. The last gate points at realdev so it compares devhard *against* realdev; comparing devhard to itself would necessarily find its own values.

The reverse gate also passed:

```sh
npm run testset:overlap -- --dir devhard train-real/screens.jsonl
```

Result: **0/920** devhard identifying values in the available train-real screens. This does not certify arbitrary generated training corpora; check them separately against devhard with the same command. The overlap gates deliberately ignore non-identifying single names, dates, amounts and short codes, as their shared implementation specifies.

## Floor results at c127dd4

```text
test set: 4680 nodes on 660 screens, 1520 private values
matched over-masking budget: 1260 harmless words hidden (the floor's)
system         values leaked  NAME,ORG leaked  nodes leaked  word-names leaked  harmless hidden
floor (today)  348/1520       320/600          348/1120      320/540            1260/11420 (11.03%)
```

| Gold type | Private-value occurrences | Floor leaked |
|---|---:|---:|
| ADDRESS | 120 | 0 |
| AMOUNT | 100 | 0 |
| DATE | 400 | 0 |
| IBAN | 40 | 0 |
| ID | 20 | 0 |
| NAME | 540 | 320 |
| ORG | 60 | 0 |
| PHONE | 180 | 0 |
| SECRET | 20 | 0 |
| SENSITIVE | 40 | 28 |

The 348 remaining values are 320 NAME occurrences and 28 SENSITIVE phrases. All 60 ordinary-word ORG occurrences are already fully hidden by the floor in these contexts; this version adds a hard **name** denominator, not a demonstrated firm-leak denominator. Phone/address/IBAN/etc. cases are retained to check regressions in the easier slices.

| App | Screens | Scored nodes | Values leaked | Word-names leaked | Harmless words hidden |
|---|---:|---:|---:|---:|---:|
| org.blindfold.fixture.chat | 120 | 900 | 168/980 | 140/300 | 80/2760 |
| org.blindfold.fixture.shop | 100 | 840 | 40/200 | 40/80 | 480/1660 |
| com.ohos.contacts | 120 | 420 | 80/160 | 80/100 | 0/420 |
| com.ohos.note | 80 | 300 | 40/160 | 40/40 | 140/540 |
| com.ohos.settings | 60 | 760 | 20/20 | 20/20 | 200/1480 |
| org.oniroproject.oniro_appstore | 40 | 720 | 0/0 | 0/0 | 280/1960 |
| com.ohos.calculator | 20 | 100 | 0/0 | 0/0 | 40/120 |
| com.ohos.camera | 20 | 160 | 0/0 | 0/0 | 0/800 |
| com.ohos.permissionmanager | 20 | 80 | 0/0 | 0/0 | 0/500 |
| com.ohos.filemanager | 20 | 180 | 0/0 | 0/0 | 40/780 |
| com.ohos.photos | 20 | 80 | 0/0 | 0/0 | 0/100 |
| com.ohos.mms | 20 | 40 | 0/0 | 0/0 | 0/60 |
| com.huawei.ohos.superbrightflashlight | 20 | 100 | 0/0 | 0/0 | 0/240 |

At the floor's budget, a candidate may hide at most 1,260 harmless words in this pinned run; recompute the budget when the floor changes. An **absolute 0.1% total FPR** is infeasible for a floor-preserving candidate while the floor itself hides 11.03%. If reporting **0.1 percentage points of additional FPR**, its denominator is 11,420 harmless-word occurrences and the allowance is at most 11 additional hidden words. Label the budget explicitly and do not report these as independent word samples.

## Limits and selection protocol

- These are **new values on the same layouts as realdev**, not 660 independent new layouts or a new held-out test. Bounds are preserved even when replacement text is longer; no physical reflow, rendering, clipping or device read was tested. Chrome and label-selection biases are inherited from realdev.
- There are 33 source screen records from 24 raw dumps. The corpus repeats source layouts, and private identities use a finite authored vocabulary. More examples improve selection granularity but do not create 20 times as much independent evidence. Source variants and repeated chrome are correlated; bootstrap/group comparisons by original dump or app, not by individual nodes or variants.
- For leave-one-app-out, hold out the **entire `app`**, including every variant and every source screen of that app. Fit/calibrate only on other apps. The held-out app is the unseen-layout part of this diagnostic; shared stock components can still resemble other apps. For any screen-level split, group by `from`, not merely `sourceScreen`, since different realdev source IDs can share a dump. Never split variants of one layout across train and selection folds.
- This corpus inherits realdev's languages (English fixture/stock UI and Chinese Notepad text). Its hard names/firms are English ordinary-word strings; it does not add German or Polish UI screens or claim new multilingual coverage. Existing prose, chrome, Chinese date shapes and German-style address slots remain in place. No language is inferred from a person's old name.
- Monetary values, dates and names are synthetic substitutions, not a coherent account history. Totals are not recomputed from unchanged harmless catalog prices. No semantic task-success benchmark is implied.
- Span types and harmless context come from the hand-labelled source. The extra variations were generated, not independently hand-labelled. No labels were inferred for train-real, and no frozen examples or model predictions were used to choose labels.
- Use devhard for selection, record the chosen candidate, then let the authorized evaluation lane run that candidate on the frozen tests. Do not call devhard a final test result. Training on its new values or layouts invalidates the corresponding selection claim; run the devhard overlap gate on proposed training files.
