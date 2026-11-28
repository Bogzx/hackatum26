# Name-memory replay: core candidate and delayed simulation

Core comparison: **613bb159e321cc5f2362c23609fab5ab0d4c8b7e**, explicitly requested by orch2.
Its base is `831ef785947234aaa3252a5f64213152a212f4fc`. This pinned core revision has since merged in #341;
the measurements below remain tied to that revision and its base, not the current main floor.
Measurements are offline, on development inputs, 2026-11-28. Actual model predictions are still pending.

## Direct core result

The adapter snapshots the requested commit into this worktree's ignored cache using `git show`, then calls
its `capturedNames`, `mergeNames`, `maskScreenWith`, `candidateSet`, `candidateKeys` and `encodeCandidate`.
It never writes to the core worker's checkout. All source bytes are hashed and checked after the run.
The supplied `pii-encode-memory.json` golden vector matches both the actual keys and the 64 encoded IDs.

Unlike the delayed simulation below, TaskRun captures **before masking the current screen**. The adapter
uses that timing, core's actual capture guards and control-label exclusions. Memory-off calls the same
candidate core with no remembered names. The measured off counts equal the floor **at base 831ef78 only**.
Main's masker has since changed, including clock-time DATE handling in #337, so these aggregate leak totals
are not current-main scores. Only the name-memory comparison carries over; current-main totals and its
harmless-word budget require a fresh measurement.

| Core condition | Values leaked off -> rule / total | Word-names leaked off -> rule / total | Harmless hidden off -> rule / total |
|---|---:|---:|---:|
| Four coherent sessions | 3 -> 3 / 55 | 0 -> 0 / 0 | 17 -> 17 / 250 |
| Original realdev | 4 -> 3 / 76 | 3 -> 2 / 7 | 63 -> 63 / 571 |
| Original realdev, weak contexts only | 3 -> 3 / 74 | 2 -> 2 / 6 | 63 -> 63 / 571 |
| Original devhard | 348 -> 310 / 1520 | 320 -> 282 / 540 | 1260 -> 1260 / 11420 |
| Original devhard, weak contexts only | 308 -> 308 / 1480 | 280 -> 280 / 500 | 1260 -> 1260 / 11420 |
| Warmed realdev, downstream targets | 4 -> 1 / 76 | 3 -> 0 / 7 | 63 -> 63 / 571 |
| Warmed realdev, weak downstream contexts | 3 -> 1 / 74 | 2 -> 0 / 6 | 63 -> 63 / 571 |
| Warmed devhard, downstream targets | 348 -> 33 / 1520 | 320 -> 5 / 540 | 1260 -> 1260 / 11420 |
| Warmed devhard, weak downstream contexts | 308 -> 31 / 1480 | 280 -> 3 / 500 | 1260 -> 1260 / 11420 |
| Warmed realdev, including warmup screens | 8 -> 1 / 100 | 7 -> 0 / 13 | 63 -> 63 / 763 |
| Warmed devhard, including warmup screens | 828 -> 39 / 2000 | 800 -> 11 / 1020 | 1260 -> 1260 / 15260 |

The original-realdev gain is `Dawn Rivers` in the current Name input. It is a same-screen capture gain,
not evidence of cross-screen recurrence. Ordinary weak contexts and the coherent runs gain nothing.
The constructed warmup experiment supplies the missing earlier strong context and does reduce later leaks.
That conditional gain must not be presented as observed task success or natural-session coverage.

Per-app **core** downstream results after warmup (all target contexts):

| App | Realdev leaks off -> rule / total | Devhard leaks off -> rule / total |
|---|---:|---:|
| Contacts | 2 -> 0 / 8 | 80 -> 4 / 160 |
| Notes | 0 -> 0 / 8 | 40 -> 0 / 160 |
| Settings | 0 -> 0 / 1 | 20 -> 0 / 20 |
| Demo Chat | 2 -> 1 / 49 | 168 -> 28 / 980 |
| Demo Shop | 0 -> 0 / 10 | 40 -> 1 / 200 |
| App Store, Files, Calculator, Camera, Messaging, Permission manager, Photos, Flashlight | 0 -> 0 / 0 | 0 -> 0 / 0 |

Every app's harmless-hidden count is unchanged; the full denominators and four LOAO partitions are in
`core-results.json`. The four held-out apps use the same fixed rule; no learned-model LOAO result exists yet.
`core-results.audit.jsonl` records the core run. Its match entries are remembered **candidate tokens** from
core's encoder (after the 48-candidate cap and control exclusion), not an exhaustive list of every name
substring. Scoring uses the actual core mask, including names beyond the detector's candidate cap.

The core guard differs from the initial brief and simulation: it captures only input fields; a single word
must be absent from **all** common-word lists; a multi-word name is rejected only if all components are
UI/platform words. It also exempts control labels from remembered-name masking. Thus a common one-word
name such as `Will` is not learned from a Name input. The controlled single-word probes below measure this
contract difference. These policy choices need the orchestrators' acceptance before claiming the original
single-word-name requirement is met.

The aggregate realdev leak/budget criterion passes offline, but the final shipping decision remains open:
the comparison has not been rerun against the current main floor, ordinary later weak-context gains are unobserved, the single-word
policy differs from the brief, and this worker has not validated persistence or device golden paths.
Rule + model is pending actual predictions. The exported core corpus contains actual `m:name` keys and IDs;
this is an encoder/rule arm, not an inferred model result.

## Delayed host simulation (comparison)

The simulation uses the same base floor and scores before capture. Its first result was committed in
`e42958d`; `results.json` and `audit.jsonl` retain this separate condition with current harness hashes.

Name memory reduces later leaks when a synthetic Name-field screen supplies the name first. On downstream
realdev, leaks fall from 4 to 1 with 63 harmless words hidden in both conditions. On downstream devhard,
leaks fall from 348 to 46 with 1260 harmless words hidden in both. These are conditional results: the harness
constructs the earlier strong slot from the later gold name. They do not estimate how often the product
will encounter such a slot. Restricting downstream scoring to weak contexts gives 3 -> 1 leaks on realdev and
308 -> 42 on devhard, again with no extra harmless hiding. The four unedited coherent sessions and ordinary per-app replay show no gain
under this conservative capture simulation.

## Simulation conditions and counts

Each arrow is memory off -> name rule only. A value leaks if any gold letter or digit remains visible.
“Word-names” is the scorer's `wordName` slice, not a count of individual name tokens. Harmless words use
the existing scorer's definition. All measurements retain every floor mask.

| Input and scoring population | Values leaked / total | Word-names leaked / total | Harmless words hidden / total |
|---|---:|---:|---:|
| Four unedited coherent sessions, every step | 3 -> 3 / 55 | 0 -> 0 / 0 | 17 -> 17 / 250 |
| Original realdev, per-app file order | 4 -> 4 / 76 | 3 -> 3 / 7 | 63 -> 63 / 571 |
| Original devhard, per-app and variant file order | 348 -> 348 / 1520 | 320 -> 320 / 540 | 1260 -> 1260 / 11420 |
| Synthetic realdev warmups, **downstream targets only** | 4 -> 1 / 76 | 3 -> 0 / 7 | 63 -> 63 / 571 |
| Synthetic devhard warmups, **downstream targets only** | 348 -> 46 / 1520 | 320 -> 18 / 540 | 1260 -> 1260 / 11420 |
| Synthetic realdev, **weak downstream contexts only** | 3 -> 1 / 74 | 2 -> 0 / 6 | 63 -> 63 / 571 |
| Synthetic devhard, **weak downstream contexts only** | 308 -> 42 / 1480 | 280 -> 14 / 500 | 1260 -> 1260 / 11420 |
| Synthetic realdev, **including warmup screens** | 8 -> 5 / 100 | 7 -> 4 / 13 | 63 -> 63 / 763 |
| Synthetic devhard, **including warmup screens** | 828 -> 526 / 2000 | 800 -> 498 / 1020 | 1260 -> 1260 / 15260 |

The weak-context rows exclude explicit person-name slots on the target screens, so repeated Name inputs do
not count as strong-to-weak transfer. The warmup-inclusive rows count each first exposure. Their larger denominators come from the constructed
Name-field screens and their chrome. Memory cannot protect a first appearance in this delayed-capture
experiment. The JSON field `metricPass` means only “fewer leaked values and no more harmless words hidden”;
it is not a product ship approval. Golden paths and the actual core implementation still need validation.
The rule + model condition is **not measured**: no predictions using `m:name` were supplied.

`results.json` contains all counts, per-app scores, source hashes and harness hashes. `audit.jsonl` records
captures, matches and per-step counts, one session per line. `results.json` also lists the remaining target leaks.

## How sessions were built

The coherent sequences are the four listed by B8 in `eval/src/recur/sessions.ts` on branch
`eval/b8-recurrence`, inspected at `b462158`:

- `e2e-chat-list.json` -> `core-chat-thread-jonas.json`.
- `g7-chat-list-anna.json` -> `g7-chat-thread-anna.json`.
- `core-shop-review.json` -> `testdata-shop-done.json`.
- `g7-contacts-saved.json` -> `g7-r-saved.json`.

Only these eight named files under **eval/realdev/dumps/** are loaded. They are allowed development sources,
not the frozen dump directory. The bytes remain unedited. The harness reuses `buildScreens` with an explicit
`REALDEV_SET`; it never calls the default frozen builder. Each leaf-text occurrence is scored on each step,
including repeated text. The 84 scored nodes were inspected; synthetic names, initials, addresses, phone
numbers, IBAN, message timestamps and order totals are annotated in `sessions.ts`. Product unit prices and
UI labels are harmless. B8's shorter value list was for recurrence analysis and omitted timestamps/amounts,
so it was not sufficient as full gold here. None of these coherent names is in the ordinary-word-name slice.

The coherent sessions yield zero explicit-slot captures. Their repeated names appear in list rows, titles,
prose, “Deliver to” text, or an unlabeled Contacts detail title. The simulation cannot infer a person-name
slot from those contexts. It therefore leaves all three existing leaks unchanged. This is a capture-coverage
limitation, not evidence against exact matching once a name is known.

Original realdev uses the committed 33 screens and 234 scored nodes in this main-based worktree. Screens
are grouped by app while retaining file order; that order is a deterministic diagnostic, not recorded task
chronology. Its names do not recur across distinct screens. Devhard uses the existing development files
from `../hackatum26-devhard/eval/devhard` (owner worktree HEAD observed at
`70e612c9812cda7354c065bec954fef1d03bc1d2`). Its 20 variants give 660 screens and 4680 scored nodes.
Variants have separate sessions, so they cannot seed each other. The source file hashes in `results.json`
identify the inputs independently of that worktree's moving HEAD.

The synthetic condition prepends a copy of realdev's `contact-new-1` screen for each distinct NAME in an
app/variant session. It substitutes that NAME into the existing Name input, copies its gold span, recomputes
context, and sets the screen's app bundle to the target app. Then it replays the original target screens
unchanged. Thus every intended name has an earlier strong-slot opportunity. For apps other than Contacts,
the transplanted form is explicitly synthetic; it is not an observed onboarding flow. Label access chooses
this experimental stimulus only. Capture and matching never receive the labels. Original private spans,
offsets and target text remain unchanged, and warmup versus target scores are reported separately.

No testset, pairs, or `.agents/reports/dumps` inputs were used for this replay measurement. No emulator,
network model, training job or paid API was used.

## Simulation capture and chronology

The host simulation accepts an entire alphabetic name from an explicit Name, Full name, First name,
Last name, Recipient, Sender, Payee or Beneficiary slot, including the listed German/Polish equivalents.
A slot comes from the input hint or nearest visible label. A trailing colon is allowed. “Device name” and
“Model name” are not person-name labels. Capture excludes control-label nodes. One-word names require the
same strong slot as multi-word names; a capitalized phrase in a weak row alone cannot seed memory.

The value may contain spaces, apostrophes or hyphens. Capture rejects any component present in the dedicated
`WORDS_UI` list, not the general common-word dictionary. The entire accepted spelling is remembered.
Matching is case insensitive, exact apart from case, and bounded by Unicode letter/mark/number/underscore
boundaries. It does not match a surname alone, expand a substring, or normalize whitespace. Match offsets
remain UTF-16 offsets into the original text. Memory can only add hidden positions.

For each step, the harness computes the normal floor with a fresh vault, applies **previous** memory,
scores, and only then captures from that raw screen. This keeps the floor identical to the standard
single-screen scorer and isolates name memory from existing sticky-vault behavior. Each independent session
starts empty. A memory can span apps within a session; a test exercises that path. The measured app-grouped
sessions are same-app sessions and do not estimate cross-app task performance.

This first simulation does not infer names from an unlabeled contact-detail page, import pre-existing vault
names, persist encrypted state, or implement the new encoder. The direct core arm above measures the candidate implementation separately; encrypted persistence and device behavior remain outside this host evaluation. Changing capture timing or rules requires a new run and new hashes.

## Simulation per-app downstream results after synthetic warmup (all target contexts)

The harmless-hidden count is unchanged in every cell. The off column is also the original no-warmup replay
result because target bytes and the floor are identical.

| App | Realdev leaks off -> rule / values | Realdev harmless hidden | Devhard leaks off -> rule / values | Devhard harmless hidden |
|---|---:|---:|---:|---:|
| Contacts | 2 -> 0 / 8 | 0/21 | 80 -> 6 / 160 | 0/420 |
| Notes | 0 -> 0 / 8 | 7/27 | 40 -> 1 / 160 | 140/540 |
| Settings | 0 -> 0 / 1 | 10/74 | 20 -> 2 / 20 | 200/1480 |
| Demo Chat | 2 -> 1 / 49 | 4/138 | 168 -> 36 / 980 | 80/2760 |
| Demo Shop | 0 -> 0 / 10 | 24/83 | 40 -> 1 / 200 | 480/1660 |
| App Store | 0 -> 0 / 0 | 14/98 | 0 -> 0 / 0 | 280/1960 |
| Files | 0 -> 0 / 0 | 2/39 | 0 -> 0 / 0 | 40/780 |
| Calculator | 0 -> 0 / 0 | 2/6 | 0 -> 0 / 0 | 40/120 |
| Camera | 0 -> 0 / 0 | 0/40 | 0 -> 0 / 0 | 0/800 |
| Messaging | 0 -> 0 / 0 | 0/3 | 0 -> 0 / 0 | 0/60 |
| Permission manager | 0 -> 0 / 0 | 0/25 | 0 -> 0 / 0 | 0/500 |
| Photos | 0 -> 0 / 0 | 0/5 | 0 -> 0 / 0 | 0/100 |
| Flashlight | 0 -> 0 / 0 | 0/12 | 0 -> 0 / 0 | 0/240 |

Realdev's remaining target leak is `custody hearing`, labelled SENSITIVE. Devhard's remaining 18 name
leaks all contain `Field` or `Swift`, components excluded by the UI guard. The remaining 28 leaks have other
gold types. Those exclusions were kept; the rule was not tuned to rescue these measured names.

## LOAO and model handoff

Orch2 confirmed four held-out bundles: `org.oniroproject.oniro_appstore`, `com.ohos.settings`,
`com.ohos.filemanager`, and `com.ohos.contacts`. Other realdev apps stay in every calibration fold. This is
the mapping in E2's `ml/loao/RESULTS.md`; that owner's files were read only, with no copies or edits.

The rule has no fitted parameters. Its held-out scores are the matching app rows above, also in `loaoRule`.
These are partitions of a fixed rule, not untouched generalization evidence: the rule design and guard audit used realdev. There is no trained “unseen-app” model result here. A target app's legitimate earlier screens may populate
its session memory at inference time; the rule has no per-fold fitting. The synthetic warmup
still uses gold to construct the stimulus, so its fold numbers retain the same conditional limitation.

For a model, `--export-corpus <dir>` emits each study's exact raw screens, per-step prior remembered names,
scored-row IDs, whole-name membership spans, floor masks and rule masks. It exports no gold labels. Span
membership is included even where the floor already masks a name. ml-model must generate predictions with
its actual `m:name` encoder and the correct held-out checkpoint. Existing same-app predictions without that
token are not used as a substitute.

A prediction bundle is JSON with `study`, `encoding: "m:name"`, `model`, `corpusSha256`, optional `heldOutApp`,
and `predictions: [{id, spans: [{start, end, score}]}]`. Prediction offsets are Unicode code points, following
the repository scorer. Every exported row must appear, including explicit empty span arrays. The harness
rejects stale corpora, missing/duplicate/unknown rows, invalid offsets and scores. The model name and declared
encoding are provenance supplied by its owner; the harness cannot verify a checkpoint's training history.

With `heldOutApp`, both threshold candidates and budget calibration use only other apps. The chosen threshold
is applied unchanged to the held-out app, and any held-out over-budget outcome is reported. If rule memory
already exceeds the calibration budget, the model condition is marked infeasible instead of silently removing
memory masks. Without a holdout, the selected operating point is descriptive dev selection, not LOAO.

## Reproduce and verify

With Node 24 and eval dependencies installed, from the repository root:

```sh
cd eval
npm test -- test/replay.test.ts
npm run typecheck
cd ..
nice -n 15 eval/node_modules/.bin/tsx eval/src/replay/main.ts --devhard-dir ../hackatum26-devhard/eval/devhard
```

The devhard inputs belong to **unmerged PR #333**. The devhard rows cannot be rerun from a main-only
checkout until #333 merges. Before then, the commands use its separate `hackatum26-devhard` worktree;
after it merges, use `--devhard-dir eval/devhard` from the repository root. Recorded paths are relative
to the replay repository root; input hashes identify the exact data.

Omit `--devhard-dir` for the committed realdev and coherent sources alone. Pass repeatable
`--predictions <bundle.json>` arguments when the model owner supplies predictions. Output defaults to
`eval/src/replay/results.json` and `audit.jsonl`; `--output` changes the result path and puts an audit file named from that output beside it.

Verification: `cd eval && npm test -- test/replay.test.ts` passed **13 tests**; `cd eval && npm run typecheck` passed. They assert chronology, session isolation, capture guards, exact matching,
unchanged target labels, additive masking, prediction validation and held-out calibration isolation. No test
pins a count from the current floor. Exact measurement counts are recorded here with the floor commit.
The measurement command above completed successfully; adding `--export-corpus eval/src/replay/.cache/corpus` produced the model handoff files. Dependencies were installed locally with `npm ci --ignore-scripts --offline`. Core/device golden paths have not been run
by this worker; they remain part of the final integration decision.


## Reproduce the pinned core arm

```sh
nice -n 15 eval/node_modules/.bin/tsx eval/src/replay/main.ts --core-root ../hackatum26-vault-mem --core-commit 613bb15 --devhard-dir ../hackatum26-devhard/eval/devhard --output eval/src/replay/core-results.json --export-corpus eval/src/replay/.cache/core-corpus
```

The source checkout is only a git-object source. The committed snapshot, golden-vector check and runtime
imports are inside `eval/src/replay/.cache/core/613bb159e321cc5f2362c23609fab5ab0d4c8b7e/`.
The model handoff is `eval/src/replay/.cache/core-corpus/`: one JSON file per study, with exact corpus hashes,
raw screens, prior/current remembered names according to capture timing, and core-produced candidate keys/IDs.
Exported candidate start/end and membership spans are UTF-16 offsets; prediction-bundle offsets are Unicode
code points and must be converted against the raw node text. Both capture and the mask execute from that pinned snapshot. Masking must retain every scored floor-hidden
position or the run fails. The fixture checks encoding equality, not model accuracy.

`single-word-Will` and `single-word-Mark` are separate authored diagnostics, excluded from benchmark totals. It copies the
realdev Name input and Contacts detail row, replacing each with the private name `Will` or `Mark`, then replaces a
harmless Settings row label with the same word. Only those three nodes are scored, with explicit labels.
It measures both the common-single-name guard and a later harmless collision across apps. The raw screen
shapes come from realdev; this text/label substitution is synthetic, not an observed session.


| Authored single-word probe | Off private leaks / total | Simulation private leaks | Core private leaks | Harmless hidden off -> simulation / core |
|---|---:|---:|---:|---:|
| Will | 2/2 | 1/2 | 2/2 | 0 -> 1 / 0 |
| Mark | 0/2 | 0/2 | 0/2 | 1 -> 1 / 1 |

Core does not capture `Will`; the simulation captures it and protects its later private use, but exceeds the
budget on the harmless collision. `Mark` is not on this floor's general common-word list, so the floor already
hides both private occurrences and the harmless label. Core and simulation both capture it. These probes
illustrate the capture/over-masking tradeoff; neither policy improves their leak count at the floor budget.

The final artifact check verified both result manifests against every current harness-source hash and exported
corpus hash. Every exported core candidate has 64 keys/IDs, and `m:name` is present exactly when its core
`remembered` flag is true. No model was run during this check.
