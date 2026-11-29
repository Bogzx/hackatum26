# Score record: frozen, pairs and realdev baselines at freeze commit 5fd5a84

Scored by **masker** on **2026-11-29 at 00:15 EET**, Round 13 of the final numbers audit.
This record publishes the completed scoring outputs; no frozen-set or pairs scoring was rerun to prepare it.

## What was scored

| Item | Value |
|---|---|
| Freeze commit F (scorer, floor and R1b encoding) | `5fd5a8476e76f70a8775f3eb2869878ca70e232f` |
| Execution | Masker used a detached worktree at F; the log starts at 00:15:11 EET and ends at 00:15:25 EET on 2026-11-29 |
| Baseline predictions and R0 | Existing free-span baseline prediction files and R0 were re-scored as supplied. The R0 files were stale (made 2026-11-28 17:49 under older rules), not R0 at F: see Correction |
| R1b | Re-encoded at F using `pii-encode-v3`: 504 frozen, 608 pairs and 444 realdev candidates in scored nodes; scored with `--candidates` |
| Clock-time rule | The floor keeps clock-time-only DATE values readable. “All types” includes those leaks; “excl. clock” is the Gate 2 view. On the frozen set these denominators are 179 and 160 respectively. Hiding clock times can improve an all-types score without improving the clock-excluded score |
| Frozen budgets in the log | Floor's own budget 57 harmless words; comparison budgets 78 and 104, all out of 584 |
| Full scoring log | [freeze-5fd5a84.log](freeze-5fd5a84.log), 483 lines, copied byte-for-byte |
| Log SHA-256 | `a79a75809c49ab982733e17d065545f2ec5b7dcbe20f0f365da140b990a99b6f` |

## Round 13 audit table (verbatim)

The table below is copied verbatim from masker's Round 13 report. Its `NUMBERS value` column records earlier
paper claims; the `At 5fd5a84` column records the audit result, including explicitly identified historical
reruns. The new freeze F is distinct from the older dataset-freeze commit `a7216d5` mentioned in the table.

| §B row | NUMBERS value | At 5fd5a84 | Mark |
|---|---|---|---|
| Private values / harmless / common-word names | 179 / 584 / 26 | 179 / 584 / 26 | confirmed |
| Scored nodes with / without a value | 150 / 158 | 150 / 158 (308 nodes) | confirmed |
| Values by kind | 54 names, 48 dates, ... | NAME 54, DATE 48, AMOUNT 21, PHONE 17, IBAN 9, ID 6, ORG 6, ADDRESS 5, SECRET 4, SENSITIVE 4, EMAIL 3, CARD 2 | confirmed |
| Free-text values | 79 | 79 | confirmed |
| testset nodes.jsonl sha256 | 56c5c57f...dec6c | 56c5c57f1520ff050d7540a90e18c323b3d106b73e394e29282940778ebdec6c | confirmed |
| Floor at the freeze | 22/179, 13/26, 81/584 | re-run at the set's freeze commit a7216d5 (#123): 22/179, 13/26, 81/584 | confirmed |
| Floor on a6ca133 | 12/179, 7/26, 78/584 | re-run at a6ca133: 12/179, 7/26, 78/584; pairs node 49.8 [49.5, 50.0] | confirmed |
| Floor on b0e5e7b, "re-score at the final commit" | 12/179, 12/79, 7/26, 64/584 | 30/179 all types = 11/160 excl. clock times; free-text 11/79; names 6/26; 57/584 (9.8%) | **differs** (the floor moved: clock times readable since #337, +#361) |
| Floor on node pairs at b0e5e7b | 49.8 [49.5, 50.0] | 52.0 [51.3, 52.8] (all 54.2 [53.2, 55.2]) | **differs** (#361) |
| Kinds of the floor's leaks | 12: 7 names, 3 sensitive, 1 ID, 1 address | 11 non-clock: 6 names (Will Young, Grace Field, Mark Rich, May Green, Sunny Day, Mrs Price), 3 sensitive, 1 ID, 1 address; plus 19 clock-time-only DATE values | **differs** |
| Floor + baselines at <= 78 | best 6/179 GLiNER2 label 1.23 GB | best excl. clock 3/160: gliner-large screen and span (1.76 GB), gliner2 label/screen/span (1.23 GB); best all types 20/179 (gliner-edge label, gliner2 label). R1b at 78: 6/160 | **differs** |
| Floor + baselines at the floor's budget (57) | - | best excl. clock 5/160 gliner2 label (t = 0.9486554265022278), then 7/160 gliner-large label/span and gliner2 screen; R0, R1b, judge = floor 11/160 | new |
| Judge at 0.5 (floor + judge) | 0/179, 237/584 (3.04x) | screen context: 13/179 all, 0/160 excl. clock, 221/584 (3.88x the floor's 57); label 14/179, 2/160, 239; span 10/179, 1/160, 244 | **differs** (the 0/160 holds) |
| GLiNER2 span at 0.5 | 3/179, 100/584 | 22/179 all, 3/160 excl. clock, 81/584 | **differs** (3 holds on excl. clock) |
| Floor + judge matched | 12/179 | 30/179 = 11/160 = the floor, at 57 and at 78 (judge screen 10/160 at 78) | same as floor |
| Floor + R0 | 5/179, 0/26, 104/584 | at t = 0.5: 24/179 all, 5/160 excl. clock, 0/26, 83/584 (stale R0 file; R0 at F: 86/584, see Correction); at 104 the same 5/160 | 5 and 0/26 hold; harmless **differs** (86 with R0 at F) |
| Pairs counts | 650 / 545 / 105; 210 / 210 / 125; 125 | same (pairs:score headers) | confirmed |
| pairs nodes.jsonl sha256 | da2d13f5...bf912 | da2d13f518874b3488a89f8fabafcc893eed27fd07ad5f1c3689605da6ebf912 | confirmed |
| Text-only on node pairs | 50.0 [50.0, 50.0] | by construction; R0 alone 51.6 [50.9, 52.3] | confirmed |
| Judge whole screen (node; L / R / S / unseen) | 94.1 [92.3, 96.0]; 93.3 / 99.5 / 86.4 / 92.8 | 94.1 [92.3, 96.0]; 93.3 / 99.5 / 86.4 / 92.8 | confirmed |
| Floor on node pairs | 49.8 [49.5, 50.0] | 52.0 [51.3, 52.8] | **differs** (#361) |
| Best fully-right pairs at 0.5 | 49.9% (newmean large, screen) | 49.9 [45.9, 54.3] node pairs | confirmed |
| Table 4, other 12 rows | cell for cell | model-alone rows unchanged (files and pairs scorer unchanged); floor + model rows moved with the floor (e.g. judge screen 68.7 node); full table in the log | re-scored, not compared cell by cell |
| Strings 105; 30/30/20/25; bootstrap 1,000, seed, 95% | | eval/pairs/README.md (source only) | not re-run |
| Realdev D1 row floor (audit issue 1) | 4/76, 3/7, 105/571 | at 5fd5a84: 21/76 all = 3/63 excl. clock, 2/7, 51/571; floor + R1b @0.6233: 1/63, 0/7, 60/571; matched (51): = floor | **differs** |

## Checks against the attached log

Line numbers below refer to the unchanged 483-line log. This is a transcription and consistency check of
masker's outputs, not an independent rerun. Every table row marked **differs** or **new** was checked:

| Round 13 row | Log lines checked | Result |
|---|---|---|
| Floor on b0e5e7b, “re-score at the final commit” | 18–22 | 30/179 all, 11/160 excluding clock times, 11/79 free-text, 6/26 names, 57/584 harmless (9.8%) at F |
| Floor on node pairs at b0e5e7b | 373–375 | Node 52.0 [51.3, 52.8]; all 54.2 [53.2, 55.2] |
| Kinds of the floor's leaks | 20–22 | Counted 6 NAME, 3 SENSITIVE, 1 ID and 1 ADDRESS, plus 19 DATE entries explicitly marked clock time |
| Floor + baselines at <= 78 | 151, 167, 183, 187, 191, 195, 199, 251 | Minimum clock-excluded leakage 3/160 for the five named GLiNER rows; minimum all-types leakage 20/179 for GLiNER-edge label and GLiNER2 label; matched R1b 6/160 |
| Floor + baselines at the floor's budget (57), new row | 41, 69, 77, 81, 85, 93, 97, 101, 137, 141 | GLiNER2 label 5/160 at t = 0.9486554265022278; next three named rows 7/160; R0, R1b and all judge contexts equal floor 11/160 |
| Judge at 0.5 (floor + judge) | 92, 96, 100 | Screen: 13/179, 0/160, 221/584; label: 14/179, 2/160, 239/584; span: 10/179, 1/160, 244/584. 221/57 rounds to 3.88 |
| GLiNER2 span at 0.5 | 88 | 22/179 all, 3/160 excluding clock times, 81/584 harmless |
| Floor + R0 (harmless differs) | 38–39, 356–357 | At t = 0.5: 24/179 all, 5/160 excluding clock times, 0/26 names, 83/584 harmless; at budget 104 the matched point still hides 83/584 and leaks 5/160. These lines come from the stale R0 file; see Correction |
| Floor on node pairs (second occurrence) | 375 | Node 52.0 [51.3, 52.8] |
| Realdev D1 row floor | 467–474 | Floor 21/76 all, 3/63 excluding clock times, 2/7 names, 51/571 harmless; floor + R1b at 0.6233: 1/63, 0/7, 60/571; matched at 51 equals floor |

Also checked the testset and pairs node-file hashes (lines 5–6), 308 scored frozen nodes and 150 nodes with a
value (lines 18 and 22; 158 without follows by subtraction), the frozen denominators 179/584/26 and free-text
79 (line 22), pairs counts 650/545/105 and L/R/S/unseen counts (line 373), judge-alone node/subset accuracies
(line 396), R0-alone node accuracy (line 414), newmean-large-screen fully-right node accuracy (line 448), and
the floor + judge-screen node example 68.7 (line 397).

The “Floor + judge matched” row needs its own parenthetical qualification: at budget 57 all three judge
contexts equal the floor (lines 93, 97, 101); at budget 78 label and span remain at 11/160 (lines 203, 211),
but screen improves to 10/160 (line 207). The table's parenthesis records that exception.

R1b's additional Round 13 summary is supported by lines 30–31 and 416–417: at 0.6233, floor + R1b leaks
7/160 (26/179 all), with 5/26 names and 78/584 harmless; matched at 57 is the floor. Pair node accuracy is
55.3 [53.8, 56.8] alone and 60.8 with the floor.

The attached log does **not** print the historical a7216d5/a6ca133 reruns or the complete values-by-kind
inventory. Those “confirmed” statements are retained as masker's report, not independently verified here.
The row labelled “re-scored, not compared cell by cell” and the source-only bootstrap/README row retain
those limitations. No frozen dataset or pairs file was opened for this publication check.

## Correction (2026-11-29 02:15 EET, masker)

The floor + R0 harmless count in this record (83/584) comes from a stale R0 prediction file, not from R0 at F.
The log is left unchanged (its hash and line numbers stay exact); this section supersedes its R0 rows.

- This run scored R0 frozen `fd822c91fdb2c97b5de868cf2904c62d16de2eda218b4270aa0a2c032b25a9d9` (log line 9), a copy
  of masker's `r0d-frozen.jsonl` made on 2026-11-28 at 17:49. Core's rules changed after that (for example
  ce31708, 7133126), so it is not R0 at F.
- `gate2.md` scored ml-model's R0 frozen file made at F, `761b9f1c58139dd929ceea41d40996931feae2d986d738fd137617fb71c3a21b`.
  Running `ml/model/js/src/r0-cli.ts` from a detached worktree at F on `eval/testset` gives that file byte for byte.
- The two files differ on 5 of 308 nodes: the F file drops spans on chat-thread-b:6 and on the second span of
  chat-thread-c:8, and adds spans on bank-home-a:21, notes-list-b:17 and gallery-photo-b:24.
- With R0 at F: floor + R0 at t = 0.5 hides **86/584** harmless words (not 83); R0 alone hides 31/584 (not 28).
  Leaks are unchanged: 24/179 all, 5/160 excl. clock, 5/79 free-text, 0/26 names; matched at 57 = the floor
  (11/160); at budget 104 the same 5/160 at 86/584. `gate2.md` holds the right numbers.
- Pairs R0 alone is 51.6 [50.9, 52.3] node with either file, as both records say.

## Log content review

Reviewed all log line classes: timestamps/commit identity, SHA-256 provenance, candidate counts, synthetic
leak examples, and scorer tables. The nine absolute paths on lines 8–10 and 476–481 name scratch ONNX,
R0 prediction, R1b candidate and R1b prediction artifacts. They are not private-key paths. No credentials,
private-key material or authentication output were found. The synthetic leak examples and artifact paths
are preserved unchanged, so the log hash and line references remain exact.
