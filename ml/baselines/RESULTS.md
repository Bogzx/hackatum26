# Baseline results (ml-base): frozen set, pairs set, dev pairs, realdev, devhard

Every number here comes from the prediction files in `preds/` (its README covers the format and re-scoring) and
the commands below. Model revisions are pinned in `systems.py` and the environment in `requirements.txt` (torch
2.9.1+cu128, transformers 5.22.2, gliner 0.2.30, gliner2 2.2.0, presidio-analyzer 2.2.366, spaCy 3.8.18,
onnxruntime 1.32.0, PrivacyGuard at 61219ad). No system was tuned on a test set. The judge prompt (judge-v2) was
fixed before any run and checked only on generated dev pairs (section 3). GPU runs are batched (the judge: 32
prompts, bf16), so the last digits of a score can vary with the GPU. Every system memoises its output per input
text, so identical texts get identical scores (`EntitySystem.cached_entities`, `LlmJudge.yes_prob`).

Systems: the PrivacyGuard rule detector (arXiv 2610.16778), GLiNER-PII edge and large (knowledgator), GLiNER2 PII
(fastino), newmean-pii nano and large (q4 ONNX), Presidio (spaCy lg), distilbert-NER, spaCy-trf, and a Qwen3-8B
judge asked per word whether it is personal data here (score = P(yes) / (P(yes) + P(no)) of the first answer
token). Modes: `span` (the node's text alone), `screen` (the window's texts, one per line, hint before value) and
`label` (the node with its field label and neighbours prepended).

## 1. Frozen test set (`eval/testset`: 308 nodes, 55 screens, 179 values, 79 free-text, 26 common-word names, 584 harmless words)

Commands (pod, RTX 4090): `baselines/run_all.sh /workspace/shared/testset <out>` and
`baselines/run_context.sh /workspace/shared/testset <out>`. Scored on dev1 from a checkout of main 0f7f713 (floor:
12/179 leaked, 87/584 hidden): `cd eval && npm run testset:board -- <out> --types free-text` (budget = the floor's
87) and the same with `--budget 93`. Boards: `preds/tables/board-floor-free.md`, `board-93-free.md` and
`board-87.md`. Columns: leaked of 179 / free-text of 79 / names of 26; hidden = harmless words of 584. CPU 1t =
one thread, first 10 screens.

| run | size | p50 ms/screen | CPU 1t p50 | alone, matched (<= 87 hidden): leaked / free / names / hidden | floor+model threshold at 87 | floor+model at 87: leaked / free / names | floor+model at 93: leaked / free / names / hidden |
|---|---|---|---|---|---|---|---|
| distilbert-ner-screen | 260.8 MB fp32 | 5.3 (cuda) | 136.1 | 126 / 26 / 4 / 47 | 0.983 | 12 / 12 / 7 | 12 / 12 / 7 / 93 |
| distilbert-ner-span | 260.8 MB fp32 | 9.9 (cuda) |  | 124 / 24 / 3 / 48 | 0.998 | 12 / 12 / 7 | 11 / 11 / 6 / 93 |
| gliner-edge-label | 180.7 MB fp32 | 22.9 (cuda) |  | 61 / 24 / 9 / 87 | 0.698 | 11 / 11 / 6 | 9 / 9 / 5 / 93 |
| gliner-edge-screen | 180.7 MB fp32 | 11.6 (cuda) | 222.7 | 69 / 22 / 11 / 87 | 0.628 | 12 / 12 / 7 | 8 / 8 / 5 / 93 |
| gliner-edge-span | 180.7 MB fp32 | 16.4 (cuda) |  | 70 / 24 / 13 / 87 | 0.743 | 12 / 12 / 7 | 12 / 12 / 7 / 93 |
| gliner-large-label | 1.76 GB fp32 | 42.6 (cuda) |  | 72 / 5 / 1 / 58 | 0.931 | 8 / 8 / 4 | 8 / 8 / 4 / 93 |
| gliner-large-screen | 1.76 GB fp32 | 34.8 (cuda) | 1723.7 | 69 / 4 / 0 / 39 | 0.819 | 10 / 10 / 6 | 8 / 8 / 4 / 93 |
| gliner-large-span | 1.76 GB fp32 | 37.1 (cuda) |  | 65 / 4 / 0 / 83 | 0.969 | 8 / 8 / 4 | 4 / 4 / 0 / 93 |
| gliner2-label | 1.23 GB fp32 | 30.9 (cuda) |  | 62 / 4 / 1 / 87 | 0.949 | 6 / 6 / 3 | 5 / 5 / 3 / 93 |
| gliner2-screen | 1.23 GB fp32 | 17.6 (cuda) | 550.6 | 67 / 4 / 2 / 74 | 0.947 | 8 / 8 / 6 | 4 / 4 / 2 / 91 |
| gliner2-span | 1.23 GB fp32 | 27.3 (cuda) |  | 57 / 5 / 2 / 84 | 0.985 | 9 / 9 / 5 | 5 / 5 / 2 / 93 |
| llm-judge-label | 16.38 GB bf16 | 580.0 (cuda) | not run | 115 / 51 / 20 / 87 | 1.000 | 12 / 12 / 7 | 12 / 12 / 7 / 93 |
| llm-judge-screen | 16.38 GB bf16 | 650.3 (cuda) | not run | 86 / 24 / 7 / 87 | 1.000 | 12 / 12 / 7 | 10 / 10 / 5 / 93 |
| llm-judge-span | 16.38 GB bf16 | 443.8 (cuda) | not run | 102 / 36 / 14 / 87 | 1.000 | 12 / 12 / 7 | 12 / 12 / 7 / 93 |
| newmean-large-screen | 20.7 MB q4 onnx | 7.1 (cpu) | 23.1 | 69 / 8 / 3 / 87 | 1.000 | 12 / 12 / 7 | 7 / 7 / 4 / 93 |
| newmean-large-span | 20.7 MB q4 onnx | 93.6 (cpu) |  | 59 / 9 / 2 / 86 | 1.000 | 10 / 10 / 6 | 4 / 4 / 1 / 93 |
| newmean-nano-screen | 2.6 MB q4 onnx | 5.3 (cpu) | 17.8 | 67 / 12 / 5 / 87 | 1.000 | 10 / 10 / 7 | 8 / 8 / 5 / 93 |
| newmean-nano-span | 2.6 MB q4 onnx | 18.5 (cpu) |  | 49 / 9 / 2 / 87 | 1.000 | 9 / 9 / 5 | 6 / 6 / 3 / 93 |
| presidio-screen | 445.1 MB (spaCy lg) | 16.7 (cpu) | 20.0 | 104 / 38 / 9 / 29 | 1.000 | 12 / 12 / 7 | 12 / 12 / 7 / 87 |
| presidio-span | 445.1 MB (spaCy lg) | 119.2 (cpu) |  | 94 / 36 / 9 / 34 | 1.000 | 12 / 12 / 7 | 12 / 12 / 7 / 87 |
| privacyguard-screen | 0.3 MB lexicons | 11.2 (cpu) | 20.8 | 137 / 65 / 22 / 14 | none | 12 / 12 / 7 | 11 / 11 / 6 / 91 |
| privacyguard-span | 0.3 MB lexicons | 15.2 (cpu) |  | 142 / 66 / 23 / 11 | none | 12 / 12 / 7 | 12 / 12 / 7 / 92 |
| spacy-trf-screen | 500.7 MB | 8.8 (cuda) | 194.8 | 89 / 34 / 8 / 47 | none | 12 / 12 / 7 | 12 / 12 / 7 / 87 |
| spacy-trf-span | 500.7 MB | 13.6 (cuda) |  | 54 / 16 / 2 / 49 | none | 12 / 12 / 7 | 12 / 12 / 7 / 87 |

## 2. Contextual pairs set (`eval/pairs`: 650 pairs, 545 node pairs), each system run once

Command: `cd eval && npm run pairs:score -- --pred <name>=<file> ... --threshold <name>=<t>` at main 0f7f713, with
the thresholds from the frozen board (`preds/tables/frozen-thresholds.json`). Pairwise accuracy (the private
member scores higher; ties count 0.5), with the 95% bootstrap interval on node pairs. L, R, S and unseen are
node-pair slices. Output: `preds/tables/pairs-score.md`.

| run | size | mode | node (545) | L (210) | R (210) | S (125) | unseen (125) | word (105) | all (650) | threshold (frozen) | acc. at threshold, node |
|---|---|---|---|---|---|---|---|---|---|---|---|
| llm-judge-screen | 16.38 GB bf16 | alone | **94.1 [92.3, 96.0]** | 93.3 | 99.5 | 86.4 | 92.8 | 88.6 | 93.2 | 1 | n/a (frozen t shown as 1.000) |
| newmean-nano-screen | 2.6 MB q4 onnx | alone | **84.2 [81.3, 87.3]** | 81.9 | 99.0 | 63.2 | 83.2 | 4.8 | 71.4 | 1 | n/a (frozen t shown as 1.000) |
| llm-judge-label | 16.38 GB bf16 | alone | **84.1 [81.4, 86.6]** | 84.3 | 100.0 | 57.2 | 85.2 | 84.8 | 84.2 | 1 | n/a (frozen t shown as 1.000) |
| newmean-large-screen | 20.7 MB q4 onnx | alone | **78.7 [75.4, 82.2]** | 95.7 | 97.6 | 18.4 | 74.4 | 83.8 | 79.5 | 1 | n/a (frozen t shown as 1.000) |
| gliner-large-screen | 1.76 GB fp32 | alone | **71.7 [68.2, 75.2]** | 79.0 | 79.5 | 46.0 | 73.2 | 79.5 | 72.9 | 0.819 | 18.0 |
| llm-judge-span + app name | 16.38 GB bf16 | alone | **65.4 [62.0, 68.8]** | 55.7 | 79.5 | 58.0 | 70.0 | 29.5 | 59.6 | 1 | n/a (frozen t shown as 1.000) |
| gliner2-screen | 1.23 GB fp32 | alone | **65.3 [61.5, 69.1]** | 73.1 | 68.8 | 46.4 | 69.2 | 29.5 | 59.5 | 0.947 | 18.3 |
| distilbert-ner-screen | 260.8 MB fp32 | alone | **60.5 [57.6, 63.6]** | 51.0 | 76.7 | 49.2 | 56.4 | 66.2 | 61.4 | 0.983 | 7.0 |
| presidio-screen | 445.1 MB (spaCy lg) | alone | **56.0 [54.3, 57.5]** | 54.5 | 60.5 | 50.8 | 54.8 | 55.7 | 55.9 | 1 | n/a (frozen t shown as 1.000) |
| gliner2-label | 1.23 GB fp32 | alone | **55.3 [51.3, 58.9]** | 62.1 | 53.6 | 46.8 | 67.2 | 53.8 | 55.1 | 0.949 | 13.4 |
| privacyguard-screen | 0.3 MB lexicons | alone | **52.5 [51.7, 53.5]** | 56.9 | 49.5 | 50.0 | 50.0 | 50.0 | 52.1 | 0.5 (default) | 5.3 |
| gliner-large-label | 1.76 GB fp32 | alone | **50.6 [46.9, 54.3]** | 54.5 | 51.7 | 42.4 | 62.8 | 60.5 | 52.2 | 0.931 | 9.0 |
| gliner-edge-span | 180.7 MB fp32 | alone | **50.0 [50.0, 50.0]** | 50.0 | 50.0 | 50.0 | 50.0 | 85.7 | 55.8 | 0.743 | 0.0 |
| gliner-large-span | 1.76 GB fp32 | alone | **50.0 [50.0, 50.0]** | 50.0 | 50.0 | 50.0 | 50.0 | 60.0 | 51.6 | 0.969 | 0.0 |
| gliner2-span | 1.23 GB fp32 | alone | **50.0 [50.0, 50.0]** | 50.0 | 50.0 | 50.0 | 50.0 | 42.9 | 48.8 | 0.985 | 0.0 |
| newmean-large-span | 20.7 MB q4 onnx | alone | **50.0 [50.0, 50.0]** | 50.0 | 50.0 | 50.0 | 50.0 | 34.3 | 47.5 | 1 | n/a (frozen t shown as 1.000) |
| newmean-nano-span | 2.6 MB q4 onnx | alone | **50.0 [50.0, 50.0]** | 50.0 | 50.0 | 50.0 | 50.0 | 30.5 | 46.8 | 1 | n/a (frozen t shown as 1.000) |
| privacyguard-span | 0.3 MB lexicons | alone | **50.0 [50.0, 50.0]** | 50.0 | 50.0 | 50.0 | 50.0 | 50.0 | 50.0 | 0.5 (default) | 0.0 |
| gliner-edge-label | 180.7 MB fp32 | alone | **49.4 [45.8, 53.4]** | 61.9 | 40.0 | 44.4 | 50.0 | 72.4 | 53.2 | 0.698 | 9.2 |
| floor (today) | rules | rules only | 49.8 [49.5, 50.0] | 49.5 | 50.0 | 50.0 | 50.0 | 65.2 | 52.3 | - | 0.0 |
| distilbert-ner-screen | 260.8 MB fp32 | floor + model | 55.0 [52.9, 57.1] | 53.1 | 59.8 | 50.4 | 50.0 | 66.7 | 56.9 | 0.983 | 0.6 |
| gliner-edge-label | 180.7 MB fp32 | floor + model | 46.1 [43.8, 48.6] | 48.1 | 44.3 | 46.0 | 48.4 | 67.1 | 49.5 | 0.698 | 1.3 |
| gliner-edge-span | 180.7 MB fp32 | floor + model | 49.8 [49.5, 50.0] | 49.5 | 50.0 | 50.0 | 50.0 | 70.0 | 53.1 | 0.743 | 0.0 |
| gliner-large-label | 1.76 GB fp32 | floor + model | 47.6 [45.0, 50.2] | 47.4 | 49.8 | 44.4 | 50.0 | 66.7 | 50.7 | 0.931 | 2.0 |
| gliner-large-screen | 1.76 GB fp32 | floor + model | 57.7 [55.1, 60.4] | 59.0 | 60.5 | 50.8 | 50.0 | 67.6 | 59.3 | 0.819 | 2.2 |
| gliner-large-span | 1.76 GB fp32 | floor + model | 49.8 [49.5, 50.0] | 49.5 | 50.0 | 50.0 | 50.0 | 65.2 | 52.3 | 0.969 | 0.0 |
| gliner2-label | 1.23 GB fp32 | floor + model | 50.7 [48.3, 53.0] | 54.0 | 48.8 | 48.4 | 50.8 | 65.7 | 53.2 | 0.949 | 2.2 |
| gliner2-screen | 1.23 GB fp32 | floor + model | 53.4 [50.7, 56.0] | 56.4 | 54.3 | 46.8 | 51.6 | 66.2 | 55.5 | 0.947 | 2.6 |
| gliner2-span | 1.23 GB fp32 | floor + model | 49.6 [49.3, 49.9] | 49.0 | 50.0 | 50.0 | 50.0 | 64.8 | 52.1 | 0.985 | 0.0 |
| llm-judge-label | 16.38 GB bf16 | floor + model | 63.4 [61.4, 65.5] | 62.4 | 69.5 | 54.8 | 52.4 | 67.1 | 64.0 | 1 | n/a (frozen t shown as 1.000) |
| llm-judge-screen | 16.38 GB bf16 | floor + model | 68.5 [66.1, 70.6] | 65.2 | 70.0 | 71.6 | 53.2 | 67.1 | 68.3 | 1 | n/a (frozen t shown as 1.000) |
| llm-judge-span | 16.38 GB bf16 | floor + model | 56.1 [53.9, 58.3] | 48.8 | 63.3 | 56.4 | 52.0 | 65.2 | 57.6 | 1 | n/a (frozen t shown as 1.000) |
| newmean-large-screen | 20.7 MB q4 onnx | floor + model | 61.9 [59.6, 64.4] | 67.1 | 69.5 | 40.4 | 51.6 | 67.1 | 62.8 | 1 | n/a (frozen t shown as 1.000) |
| newmean-large-span | 20.7 MB q4 onnx | floor + model | 49.4 [49.0, 49.8] | 48.6 | 50.0 | 50.0 | 50.0 | 66.2 | 52.2 | 1 | n/a (frozen t shown as 1.000) |
| newmean-nano-screen | 2.6 MB q4 onnx | floor + model | 64.1 [61.7, 66.6] | 61.9 | 70.0 | 58.0 | 53.2 | 60.5 | 63.5 | 1 | n/a (frozen t shown as 1.000) |
| newmean-nano-span | 2.6 MB q4 onnx | floor + model | 49.6 [49.3, 49.9] | 49.0 | 50.0 | 50.0 | 50.0 | 68.1 | 52.6 | 1 | n/a (frozen t shown as 1.000) |
| presidio-screen | 445.1 MB (spaCy lg) | floor + model | 52.3 [51.4, 53.3] | 52.4 | 53.1 | 50.8 | 50.0 | 66.2 | 54.5 | 1 | n/a (frozen t shown as 1.000) |
| privacyguard-screen | 0.3 MB lexicons | floor + model | 50.6 [50.0, 51.4] | 52.1 | 49.5 | 50.0 | 50.0 | 65.2 | 53.0 | 0.5 (default) | 1.3 |
| privacyguard-span | 0.3 MB lexicons | floor + model | 49.8 [49.5, 50.0] | 49.5 | 50.0 | 50.0 | 50.0 | 65.2 | 52.3 | 0.5 (default) | 0.0 |

## 3. Judge prompt variants on generated dev pairs (`devpairs-v2`: 1058 pairs on 1200 generated screens, EN/DE/PL)

`python -m baselines.tune_judge --devpairs /workspace/shared/devpairs-v2 --out <dir> --variants judge-v2 judge-v3
judge-v3p judge-v3s --context screen`, scored with the set's own `pairs_score.py`
(`preds/tables/dev-judge-score.md`). The selection rule was fixed before the first run: node pairs first, then all.
judge-v2 was kept.

| prompt | what it adds | all (1058) | node (908) | word (150) | L (150) | R (463) | S (445) | ms/screen (dev) |
|---|---|---|---|---|---|---|---|---|
| **judge-v2** | per-word question, short list of what is not private | **92.8** [91.3, 94.2] | **92.0** [90.2, 93.8] | 98.0 | **84.0** | 95.5 | **93.0** | 101.6 |
| judge-v3 | the frozen set's labelling rules (long list) | 90.7 [88.8, 92.5] | 89.3 [87.2, 91.2] | 99.3 | 70.7 | 98.7 | 89.2 | 249.5 |
| judge-v3p | v3 + the pairs set's policy ("same words, decide from the screen") | 90.4 [88.6, 92.2] | 88.8 [86.7, 90.7] | 100.0 | 69.0 | 99.1 | 88.5 | 311.2 |
| judge-v3s | the pairs set's policy alone (added after v3/v3p lost) | 83.0 [80.6, 85.2] | 80.4 [77.8, 82.9] | 98.7 | 62.7 | 92.7 | 79.8 | 129.2 |

## 4. realdev (`eval/realdev` at main b0e5e7b: 234 nodes, 33 screens, 13 apps, 76 values, 40 free-text, 7 common-word names, 571 harmless words)

realdev is a dev set (real Oniro screens, synthetic values), so these rows may be compared as often as needed. The
runs used an RTX A5000 with the same code and revisions as sections 1 and 2:
`CPU_SYSTEMS= baselines/run_all.sh <realdev dir> <out>; baselines/run_context.sh <realdev dir> <out>` (24 runs, 0
failed). Core was at f1b50e2 (floor: 4/76 leaked, 88/571 hidden).

Spans on core's control-label nodes are removed first, because the phone never asks a detector about them.
`controlLabels` marks 180 nodes; 53 of them are scored and none holds a value. Commands:
`tsx ml/paper/control_nodes.ts eval/realdev/screens.jsonl > control.txt`, then `python -m paper.drop_control
--control control.txt --src <out> --dst <filtered>` (1357 spans dropped across the 24 files).

Score: `cd eval && npm run -s realdev:score -- --pred <name>=<file> ... --types free-text` (budget 88) and the same
with `--budget 94` (`preds/tables/realdev-score-88.txt`, `realdev-score-94.txt`). Columns: leaked of 76 /
free-text of 40 / names of 7 / harmless hidden of 571.

| run | size | alone, matched (<= 88 hidden): leaked / free / names / hidden | floor+model threshold at 88 | floor+model at 88: leaked / free / names | floor+model at 0.5: leaked / hidden | floor+model at 94: leaked / free / names / hidden |
|---|---|---|---|---|---|---|
| floor (rules only) | - | 4 / 4 / 3 / 88 | - | - | - | - |
| distilbert-ner-screen | 260.8 MB fp32 | 48 / 12 / 2 / 44 | 0.996 | 4 / 4 / 3 | 3 / 115 | 4 / 4 / 3 / 93 |
| distilbert-ner-span | 260.8 MB fp32 | 46 / 10 / 0 / 51 | 0.998 | 4 / 4 / 3 | 2 / 111 | 3 / 3 / 2 / 94 |
| gliner-edge-label | 180.7 MB fp32 | 23 / 7 / 3 / 88 | 0.610 | 3 / 3 / 2 | 3 / 108 | 3 / 3 / 2 / 94 |
| gliner-edge-screen | 180.7 MB fp32 | 28 / 8 / 3 / 88 | 0.587 | 4 / 4 / 3 | 4 / 92 | 4 / 4 / 3 / 93 |
| gliner-edge-span | 180.7 MB fp32 | 31 / 12 / 4 / 87 | 0.768 | 4 / 4 / 3 | 4 / 110 | 4 / 4 / 3 / 94 |
| gliner-large-label | 1.76 GB fp32 | 29 / 4 / 0 / 44 | 0.974 | 3 / 3 / 2 | 1 / 93 | 1 / 1 / 0 / 94 |
| gliner-large-screen | 1.76 GB fp32 | 31 / 6 / 0 / 22 | 0.990 | 3 / 3 / 2 | 1 / 93 | 1 / 1 / 0 / 94 |
| gliner-large-span | 1.76 GB fp32 | 30 / 5 / 0 / 64 | 0.977 | 1 / 1 / 0 | 1 / 94 | 1 / 1 / 0 / 94 |
| gliner2-label | 1.23 GB fp32 | 24 / 1 / 0 / 78 | 0.976 | 3 / 3 / 2 | 1 / 105 | 1 / 1 / 0 / 93 |
| gliner2-screen | 1.23 GB fp32 | 27 / 2 / 0 / 52 | 0.954 | 1 / 1 / 0 | 1 / 94 | 1 / 1 / 0 / 94 |
| gliner2-span | 1.23 GB fp32 | 18 / 1 / 0 / 76 | 0.958 | 1 / 1 / 0 | 1 / 105 | 1 / 1 / 0 / 93 |
| llm-judge-label | 16.38 GB bf16 | 27 / 14 / 3 / 88 | 1.000 | 4 / 4 / 3 | 2 / 202 | 4 / 4 / 3 / 94 |
| llm-judge-screen | 16.38 GB bf16 | 13 / 4 / 0 / 88 | 1.000 | 4 / 4 / 3 | 1 / 160 | 2 / 2 / 1 / 94 |
| llm-judge-span | 16.38 GB bf16 | 21 / 2 / 1 / 88 | 1.000 | 4 / 4 / 3 | 1 / 183 | 3 / 3 / 2 / 94 |
| newmean-large-screen | 20.7 MB q4 onnx | 25 / 2 / 0 / 88 | 0.747 | 3 / 3 / 2 | 2 / 93 | 2 / 2 / 1 / 94 |
| newmean-large-span | 20.7 MB q4 onnx | 27 / 2 / 0 / 88 | 1.000 | 4 / 4 / 3 | 2 / 106 | 3 / 3 / 2 / 94 |
| newmean-nano-screen | 2.6 MB q4 onnx | 16 / 3 / 1 / 88 | 0.999 | 4 / 4 / 3 | 3 / 99 | 3 / 3 / 2 / 94 |
| newmean-nano-span | 2.6 MB q4 onnx | 18 / 3 / 1 / 88 | 1.000 | 4 / 4 / 3 | 2 / 112 | 3 / 3 / 2 / 94 |
| presidio-screen | 445.1 MB (spaCy lg) | 38 / 14 / 2 / 35 | 1.000 | 4 / 4 / 3 | 3 / 112 | 4 / 4 / 3 / 88 |
| presidio-span | 445.1 MB (spaCy lg) | 36 / 14 / 3 / 35 | 1.000 | 4 / 4 / 3 | 3 / 109 | 4 / 4 / 3 / 88 |
| privacyguard-screen | 0.3 MB lexicons | 67 / 37 / 6 / 28 | none | 4 / 4 / 3 | 3 / 93 | 3 / 3 / 2 / 93 |
| privacyguard-span | 0.3 MB lexicons | 70 / 38 / 7 / 23 | 1.000 | 4 / 4 / 3 | 4 / 90 | 4 / 4 / 3 / 92 |
| spacy-trf-screen | 500.7 MB | 36 / 13 / 2 / 77 | none | 4 / 4 / 3 | 3 / 127 | 4 / 4 / 3 / 88 |
| spacy-trf-span | 500.7 MB | 76 / 40 / 7 / 0 | none | 4 / 4 / 3 | 1 / 133 | 4 / 4 / 3 / 88 |

- At the floor's budget, three runs bring floor + model from 4/76 to 1/76 leaked: GLiNER2 screen, GLiNER2 span
  and GLiNER-large span.
- The judge adds nothing at the floor's budget (4/76 in every mode). At 0.5 it reaches 1/76 but hides 160-202
  harmless words.
- "1.000" is a threshold that rounds to 1.000; "none" means no threshold fits the budget.

## 5. Per word on realdev, by token kind (where vs which word)

`cd ml && python -m paper.word_auc --realdev ../eval/realdev --control control.txt --pred <name>=<filtered file> ...
--csv words.csv`. The table is `preds/tables/realdev-word-auc.md` and the per-word data
`preds/tables/realdev-words.csv.gz`. Words are runs of letters or digits in scored nodes outside control labels
(692 in all). Each word gets one kind:

- value: inside a gold span (194);
- neighbour: harmless, in the same node as a value (120);
- personal-field: a hand-tagged label of a private field (9 words in 6 nodes);
- other-field: a device, settings or listing field label (16);
- chrome: everything else (353).

The field labels are listed in `ml/paper/realdev-field-labels.tsv`. A word's score is the highest score of any span
that overlaps it (0 if none). AUC = P(a value word scores above a word of that kind), ties counted half, with a
bootstrap 95% interval (1000 resamples, seed 0). The last five columns give the share of each kind scoring >= 0.5.

realdev: 692 scored words outside control labels; value 194, neighbour 120, personal-field 9, other-field 16, chrome 353

| system | AUC value vs neighbour | AUC value vs personal-field | AUC value vs other-field | AUC value vs chrome | AUC value vs all harmless | >=0.5: value | >=0.5: neighbour | >=0.5: personal-field | >=0.5: other-field | >=0.5: chrome |
|---|---|---|---|---|---|---|---|---|---|---|
| distilbert-ner-screen | 0.648 [0.61, 0.68] | 0.557 [0.41, 0.68] | 0.533 [0.42, 0.63] | 0.621 [0.58, 0.66] | 0.623 [0.59, 0.66] | 30% | 2% | 22% | 31% | 9% |
| distilbert-ner-span | 0.666 [0.63, 0.70] | 0.680 [0.65, 0.71] | 0.659 [0.60, 0.71] | 0.628 [0.59, 0.67] | 0.639 [0.61, 0.68] | 35% | 3% | 0% | 6% | 12% |
| gliner-edge-label | 0.939 [0.91, 0.96] | 0.938 [0.87, 0.99] | 0.922 [0.87, 0.96] | 0.848 [0.81, 0.88] | 0.874 [0.85, 0.90] | 44% | 2% | 0% | 0% | 8% |
| gliner-edge-screen | 0.920 [0.89, 0.95] | 0.918 [0.78, 0.99] | 0.907 [0.81, 0.97] | 0.861 [0.83, 0.89] | 0.878 [0.85, 0.90] | 44% | 1% | 11% | 6% | 1% |
| gliner-edge-span | 0.915 [0.88, 0.95] | 0.782 [0.56, 0.96] | 0.871 [0.79, 0.94] | 0.800 [0.76, 0.84] | 0.830 [0.80, 0.86] | 31% | 3% | 22% | 0% | 10% |
| gliner-large-label | 0.803 [0.77, 0.84] | 0.794 [0.73, 0.84] | 0.814 [0.78, 0.85] | 0.788 [0.75, 0.83] | 0.793 [0.76, 0.83] | 54% | 2% | 0% | 0% | 2% |
| gliner-large-screen | 0.792 [0.76, 0.83] | 0.804 [0.77, 0.84] | 0.804 [0.77, 0.84] | 0.790 [0.75, 0.83] | 0.791 [0.76, 0.83] | 55% | 2% | 0% | 0% | 1% |
| gliner-large-span | 0.791 [0.75, 0.83] | 0.765 [0.69, 0.82] | 0.784 [0.73, 0.83] | 0.778 [0.74, 0.82] | 0.781 [0.74, 0.82] | 58% | 2% | 0% | 0% | 4% |
| gliner2-label | 0.838 [0.80, 0.87] | 0.851 [0.82, 0.88] | 0.807 [0.75, 0.86] | 0.812 [0.77, 0.85] | 0.819 [0.78, 0.86] | 65% | 2% | 0% | 0% | 7% |
| gliner2-screen | 0.820 [0.78, 0.86] | 0.832 [0.80, 0.86] | 0.832 [0.80, 0.86] | 0.806 [0.77, 0.84] | 0.811 [0.77, 0.85] | 63% | 2% | 0% | 0% | 4% |
| gliner2-span | 0.878 [0.85, 0.91] | 0.852 [0.79, 0.90] | 0.897 [0.87, 0.92] | 0.848 [0.81, 0.88] | 0.857 [0.82, 0.89] | 65% | 5% | 0% | 0% | 9% |
| llm-judge-label | 0.666 [0.61, 0.72] | 0.562 [0.37, 0.76] | 0.900 [0.79, 0.99] | 0.984 [0.98, 0.99] | 0.897 [0.87, 0.92] | 88% | 79% | 78% | 25% | 4% |
| llm-judge-screen | 0.767 [0.71, 0.82] | 0.533 [0.34, 0.73] | 0.961 [0.91, 0.99] | 0.985 [0.98, 0.99] | 0.924 [0.90, 0.94] | 82% | 54% | 78% | 6% | 1% |
| llm-judge-span | 0.646 [0.59, 0.71] | 0.943 [0.89, 0.98] | 0.984 [0.96, 1.00] | 0.971 [0.96, 0.98] | 0.892 [0.87, 0.92] | 79% | 79% | 0% | 0% | 1% |
| newmean-large-screen | 0.824 [0.78, 0.87] | 0.797 [0.70, 0.89] | 0.826 [0.76, 0.89] | 0.852 [0.81, 0.89] | 0.844 [0.80, 0.88] | 61% | 2% | 0% | 0% | 2% |
| newmean-large-span | 0.792 [0.74, 0.84] | 0.661 [0.59, 0.72] | 0.708 [0.64, 0.77] | 0.794 [0.75, 0.84] | 0.788 [0.74, 0.83] | 62% | 2% | 0% | 6% | 6% |
| newmean-nano-screen | 0.869 [0.83, 0.90] | 0.786 [0.69, 0.87] | 0.869 [0.82, 0.91] | 0.890 [0.86, 0.92] | 0.883 [0.85, 0.91] | 62% | 4% | 0% | 0% | 3% |
| newmean-nano-span | 0.895 [0.86, 0.92] | 0.823 [0.75, 0.89] | 0.904 [0.85, 0.95] | 0.881 [0.85, 0.91] | 0.884 [0.85, 0.91] | 75% | 3% | 11% | 0% | 10% |
| presidio-screen | 0.757 [0.72, 0.80] | 0.771 [0.73, 0.80] | 0.771 [0.73, 0.81] | 0.725 [0.69, 0.77] | 0.735 [0.70, 0.77] | 42% | 2% | 0% | 0% | 9% |
| presidio-span | 0.780 [0.74, 0.82] | 0.794 [0.76, 0.83] | 0.794 [0.76, 0.83] | 0.748 [0.71, 0.79] | 0.758 [0.72, 0.79] | 43% | 2% | 0% | 0% | 9% |
| privacyguard-screen | 0.641 [0.61, 0.67] | 0.647 [0.62, 0.68] | 0.647 [0.62, 0.68] | 0.610 [0.58, 0.65] | 0.620 [0.59, 0.65] | 28% | 0% | 0% | 0% | 7% |
| privacyguard-span | 0.630 [0.60, 0.66] | 0.637 [0.61, 0.67] | 0.637 [0.61, 0.67] | 0.607 [0.58, 0.64] | 0.614 [0.58, 0.65] | 26% | 0% | 0% | 0% | 6% |
| spacy-trf-screen | 0.737 [0.70, 0.78] | 0.771 [0.73, 0.81] | 0.739 [0.66, 0.80] | 0.674 [0.64, 0.72] | 0.693 [0.65, 0.73] | 54% | 7% | 0% | 6% | 19% |
| spacy-trf-span | 0.812 [0.77, 0.85] | 0.858 [0.83, 0.89] | 0.858 [0.83, 0.89] | 0.731 [0.69, 0.77] | 0.757 [0.72, 0.79] | 72% | 9% | 0% | 0% | 25% |

## 6. The judge as a per-word labeller on generated screens (labels by construction)

Code: `ml/distill/` (see its README). The candidates are exactly the phone's own (`ml/model/js/src/ids-cli.ts`,
every allow-listed word).

- Slice: `ml/model/py/gen.py --n 60 --seed 77` (split seed 1234, pair rate 0.25) at main 653d5c6 gives 76 screens
  and 941 candidates (151 personal). `python -m distill.label --source gen77=<screens>,<meta> --out <dir>` takes
  26 ms per candidate on an RTX 4090. Judge vs construction (`python -m distill.agreement`): **AUC 0.767** (names
  0.862, organisations 0.651). At 0.5 it agrees on 64.2% of personal and 72.5% of harmless candidates. It gives
  p ~ 1 to field labels such as "IBAN", "Date", "Owner" and "Betrag".
- Template families, 300 dev screens each (`gen.py --n 300 --seed 4242 --only <family> --allow-unseen --pair-rate 0`):

| family (commit) | candidates | personal | AUC | agree personal | agree harmless | confident value->harmless (p < 0.05) | confident harmless->personal (p > 0.95) |
|---|---|---|---|---|---|---|---|
| comms (6fc6368) | 9176 | 1148 | 0.838 | 63.2% | 84.8% | 332 | 835 |
| forms (06ac715) | 5900 | 460 | 0.877 | 77.0% | 81.0% | 81 | 815 |
| health (6596f50) | 5850 | 822 | 0.770 | 59.2% | 76.9% | 263 | 937 |
| home (f81ea4b) | 6273 | 784 | 0.804 | 55.6% | 80.9% | 292 | 852 |
| shop (6596f50) | 5915 | 645 | 0.854 | 52.4% | 88.3% | 264 | 456 |
| travel (6596f50) | 6055 | 368 | 0.898 | 69.6% | 88.3% | 84 | 551 |
| media (44ce3b5) | 6632 | 437 | 0.889 | 80.3% | 83.8% | 66 | 746 |
| work (c2a8212) | 5729 | 1035 | 0.728 | 39.3% | 83.0% | 563 | 636 |
| wallet (87cbe37) | 4953 | 698 | 0.698 | 56.6% | 68.2% | 256 | 1129 |
| grammar (d085684) | 6817 | 861 | 0.787 | 46.3% | 88.6% | 401 | 497 |

  The harmless words the judge confidently calls personal are field labels and words around values ("Policy
  number", "Amount due", "Door code", the "Dr." before a name). The values it confidently misses are generated firm
  and person names built from common words ("Garden Laden", "Star Junk", "Corner Golden Markt"). The same holds in
  all 10 families ("Card number", "Date of birth", "Tax ID", "Owner", "Dr" before a name); in the cases traced, the
  construction labels follow the labelling rules. All 10 families: 63,300 candidates.
- train-real (42 real screens, unlabelled, synthetic values; 833 candidates): the judge gives p >= 0.5 on 141 and
  p < 0.05 on 683. Every word it called personal outside value-holding nodes is harmless under the frozen set's
  labelling rules (chrome, avatar initials, relationship labels). The labels are on the pod at
  `/workspace/shared/distill-v1/`.

## 7. realdev under the clock-time rule (main 9c821a1, after #337)

Scoring rule set before R2 (orchestrator, 2026-11-28): since #337 the floor keeps clock times readable by design,
so every row reports a PRIMARY view "excluding clock-time-only DATE spans" and "all types" next to it, at the
floor's harmless budget and at floor + 17, with full-precision thresholds. The labels are not changed: the view is
a scoring copy of `nodes.jsonl` made with `ml/model/py/relabel.py`'s rule (`python -m paper.clock_view --set
../eval/realdev --out <view>`: 13 clock-time-only DATE spans removed, 5 cut to their date part; words of a removed
span count as harmless). The same 24 prediction files as section 4 (`preds/realdev-raw/`), with control labels at
core 9c821a1 left out (152 nodes, `preds/realdev/control-nodes-9c821a1.txt`; `controlLabels` changed after
f1b50e2). Scored with `cd eval && npx tsx src/testset/cli.ts --dir <view or realdev> --pred ... --budget <63|80>
--types free-text` (outputs `preds/tables/realdev-9c821a1-*.txt`), table by `python -m paper.two_view_table`.
Cells: leaked / free-text leaked / common-word names leaked / harmless hidden.

Floor, excluding clock-time-only DATE spans: 4/63 / 4/40 / 3/7 / 63 (leaked / subset / word-names / harmless hidden of 607). All types: 22/76 / 4/40 / 3/7 / 63. Budgets: the floor's 63 and 80.

| run | alone at floor budget, excl. clock: leaked / subset / names / hidden | floor+model at 63, excl. clock: leaked / subset / names / hidden | threshold | floor+model at 80, excl. clock | floor+model at 63, all types | floor+model at 80, all types |
|---|---|---|---|---|---|---|
| distilbert-ner-screen | 35/63 / 12/40 / 2/7 / 47 | 4/63 / 4/40 / 3/7 / 63 | 0.996 | 4/63 / 4/40 / 3/7 / 80 | 22/76 / 4/40 / 3/7 / 63 | 22/76 / 4/40 / 3/7 / 80 |
| distilbert-ner-span | 33/63 / 10/40 / 0/7 / 56 | 4/63 / 4/40 / 3/7 / 63 | 0.998 | 2/63 / 2/40 / 1/7 / 80 | 22/76 / 4/40 / 3/7 / 63 | 20/76 / 2/40 / 1/7 / 80 |
| gliner-edge-label | 26/63 / 15/40 / 6/7 / 59 | 4/63 / 4/40 / 3/7 / 63 | 0.687 | 3/63 / 3/40 / 2/7 / 79 | 22/76 / 4/40 / 3/7 / 63 | 18/76 / 3/40 / 2/7 / 79 |
| gliner-edge-screen | 23/63 / 11/40 / 4/7 / 63 | 4/63 / 4/40 / 3/7 / 63 | 0.756 | 4/63 / 4/40 / 3/7 / 80 | 21/76 / 4/40 / 3/7 / 63 | 20/76 / 4/40 / 3/7 / 80 |
| gliner-edge-span | 35/63 / 22/40 / 7/7 / 63 | 4/63 / 4/40 / 3/7 / 63 | 0.768 | 4/63 / 4/40 / 3/7 / 79 | 22/76 / 4/40 / 3/7 / 63 | 22/76 / 4/40 / 3/7 / 79 |
| gliner-large-label | 16/63 / 4/40 / 0/7 / 50 | 3/63 / 3/40 / 2/7 / 63 | 0.974 | 1/63 / 1/40 / 0/7 / 79 | 21/76 / 3/40 / 2/7 / 63 | 19/76 / 1/40 / 0/7 / 79 |
| gliner-large-screen | 18/63 / 6/40 / 0/7 / 27 | 3/63 / 3/40 / 2/7 / 63 | 0.990 | 1/63 / 1/40 / 0/7 / 77 | 21/76 / 3/40 / 2/7 / 63 | 19/76 / 1/40 / 0/7 / 77 |
| gliner-large-span | 17/63 / 5/40 / 0/7 / 63 | 1/63 / 1/40 / 0/7 / 63 | 0.977 | 1/63 / 1/40 / 0/7 / 80 | 19/76 / 1/40 / 0/7 / 63 | 19/76 / 1/40 / 0/7 / 80 |
| gliner2-label | 13/63 / 2/40 / 0/7 / 62 | 3/63 / 3/40 / 2/7 / 63 | 0.976 | 1/63 / 1/40 / 0/7 / 80 | 21/76 / 3/40 / 2/7 / 63 | 19/76 / 1/40 / 0/7 / 80 |
| gliner2-screen | 13/63 / 2/40 / 0/7 / 56 | 1/63 / 1/40 / 0/7 / 63 | 0.954 | 1/63 / 1/40 / 0/7 / 80 | 19/76 / 1/40 / 0/7 / 63 | 19/76 / 1/40 / 0/7 / 80 |
| gliner2-span | 12/63 / 2/40 / 0/7 / 62 | 4/63 / 4/40 / 3/7 / 63 | 0.998 | 1/63 / 1/40 / 0/7 / 80 | 22/76 / 4/40 / 3/7 / 63 | 19/76 / 1/40 / 0/7 / 80 |
| llm-judge-label | 30/63 / 20/40 / 5/7 / 63 | 4/63 / 4/40 / 3/7 / 63 | 1.000 | 4/63 / 4/40 / 3/7 / 80 | 22/76 / 4/40 / 3/7 / 63 | 21/76 / 4/40 / 3/7 / 80 |
| llm-judge-screen | 14/63 / 7/40 / 0/7 / 63 | 4/63 / 4/40 / 3/7 / 63 | 1.000 | 1/63 / 1/40 / 0/7 / 80 | 22/76 / 4/40 / 3/7 / 63 | 19/76 / 1/40 / 0/7 / 80 |
| llm-judge-span | 16/63 / 9/40 / 2/7 / 63 | 4/63 / 4/40 / 3/7 / 63 | 1.000 | 3/63 / 3/40 / 2/7 / 80 | 22/76 / 4/40 / 3/7 / 63 | 21/76 / 3/40 / 2/7 / 80 |
| newmean-large-screen | 13/63 / 2/40 / 0/7 / 63 | 4/63 / 4/40 / 3/7 / 63 | 0.999 | 2/63 / 2/40 / 1/7 / 80 | 22/76 / 4/40 / 3/7 / 63 | 20/76 / 2/40 / 1/7 / 80 |
| newmean-large-span | 15/63 / 3/40 / 1/7 / 63 | 4/63 / 4/40 / 3/7 / 63 | 1.000 | 3/63 / 3/40 / 2/7 / 80 | 22/76 / 4/40 / 3/7 / 63 | 21/76 / 3/40 / 2/7 / 80 |
| newmean-nano-screen | 12/63 / 4/40 / 2/7 / 63 | 4/63 / 4/40 / 3/7 / 63 | 0.999 | 2/63 / 2/40 / 1/7 / 80 | 22/76 / 4/40 / 3/7 / 63 | 20/76 / 2/40 / 1/7 / 80 |
| newmean-nano-span | 12/63 / 6/40 / 3/7 / 63 | 4/63 / 4/40 / 3/7 / 63 | 1.000 | 3/63 / 3/40 / 2/7 / 80 | 22/76 / 4/40 / 3/7 / 63 | 15/76 / 3/40 / 2/7 / 80 |
| presidio-screen | 25/63 / 14/40 / 2/7 / 40 | 4/63 / 4/40 / 3/7 / 63 | 1.000 | 4/63 / 4/40 / 3/7 / 63 | 22/76 / 4/40 / 3/7 / 63 | 22/76 / 4/40 / 3/7 / 63 |
| presidio-span | 26/63 / 14/40 / 3/7 / 50 | 4/63 / 4/40 / 3/7 / 63 | 1.000 | 4/63 / 4/40 / 3/7 / 63 | 22/76 / 4/40 / 3/7 / 63 | 22/76 / 4/40 / 3/7 / 63 |
| privacyguard-screen | 54/63 / 37/40 / 6/7 / 32 | 4/63 / 4/40 / 3/7 / 63 | none | 3/63 / 3/40 / 2/7 / 79 | 22/76 / 4/40 / 3/7 / 63 | 21/76 / 3/40 / 2/7 / 79 |
| privacyguard-span | 57/63 / 38/40 / 7/7 / 27 | 4/63 / 4/40 / 3/7 / 63 | none | 4/63 / 4/40 / 3/7 / 78 | 22/76 / 4/40 / 3/7 / 63 | 22/76 / 4/40 / 3/7 / 78 |
| spacy-trf-screen | 63/63 / 40/40 / 7/7 / 0 | 4/63 / 4/40 / 3/7 / 63 | none | 4/63 / 4/40 / 3/7 / 63 | 22/76 / 4/40 / 3/7 / 63 | 22/76 / 4/40 / 3/7 / 63 |
| spacy-trf-span | 63/63 / 40/40 / 7/7 / 0 | 4/63 / 4/40 / 3/7 / 63 | none | 4/63 / 4/40 / 3/7 / 63 | 22/76 / 4/40 / 3/7 / 63 | 22/76 / 4/40 / 3/7 / 63 |

- Excluding clock times, the floor leaks 4/63. At the floor's budget (63), two rows bring floor + model to 1/63:
  GLiNER2 screen and GLiNER-large span; floor + judge stays at 4/63 in every mode.
- At floor + 17 (80), seven rows reach 1/63: GLiNER-large and GLiNER2 in all three modes, and the whole-screen
  judge.

## 8. devhard (`eval/devhard`, PR #333 head 70e612c: 4680 nodes, 660 screens, 1520 values, 540 common-word names)

The question for the paper: do off-the-shelf detectors catch names and firms that are ordinary words, on real
layouts, and at what harmless cost. devhard is astra-b4's set: the 33 realdev layouts x 20 variants, with
ordinary-word names and firms in the labelled slots. Read-only from PR #333 at 70e612c (not merged when this ran);
sha256 of `nodes.jsonl` 4fc437e3ab01429df4df48de162a2af24079b0c0bdd65422f8fd6fcd4ea49ad0, `screens.jsonl`
579b391432aad6e918424e7ff2f18857287e6533ebe8eeca36b399890dec4c87, `values.txt`
98be9919ef93bf893a07179a884cf9a9f7443b4e6d064fbceabb5c294266bd9f. Scored with eval and core at main 9c821a1
(after #337). At 143017f the floor gave exactly the numbers the README measured at c127dd4 (348/1520,
word-names 320/540, harmless 1260/11420).

Runs (18, 0 failed; `preds/devhard-raw/`): 7 systems x span/screen on an RTX A5000 inside one GPU slot,
`/workspace/gpuslot env GPU_RUN= SYSTEMS="distilbert-ner gliner-edge gliner-large gliner2 newmean-nano
newmean-large presidio" CPU_SYSTEMS= RUNS="gliner-edge:label gliner-large:label gliner2:label" bash -c
"baselines/run_all.sh <devhard> <out>; baselines/run_context.sh <devhard> <out>"`, plus the judge in screen mode
on the RTX 4090 (`RUNS=llm-judge:screen GPU_RUN= baselines/run_context.sh <devhard> <out>` inside gpuslot, 408.9
ms per screen p50). Control-label spans at core 9c821a1 are left out (3040 nodes, none of them personal; 16,068
spans dropped across the 18 files; `preds/devhard/`). Clock view as in section 7 (`python -m paper.clock_view
--set ../eval/devhard --out <view>`: 260 clock-time-only DATE spans removed, 100 cut to their date part). Scored
with `cd eval && npx tsx src/testset/cli.ts --dir <view or devhard> --pred <name>=<file> ... --budget <1260|1277>
--types NAME,ORG` (outputs `preds/tables/devhard-{noclock,all}-b{1260,1277}.txt`), table by `python -m
paper.two_view_table` (`preds/tables/devhard-table.md`). Cells: leaked / NAME,ORG leaked / common-word names
leaked / harmless hidden. 1260 is the floor's own harmless count, 1277 is floor + 17.

Floor, excluding clock-time-only DATE spans: 348/1260 / 320/600 / 320/540 / 1260 (leaked / subset / word-names / harmless hidden of 12140). All types: 708/1520 / 320/600 / 320/540 / 1260. Budgets: the floor's 1260 and 1277.

| run | alone at floor budget, excl. clock: leaked / subset / names / hidden | floor+model at 1260, excl. clock: leaked / subset / names / hidden | threshold | floor+model at 1277, excl. clock | floor+model at 1260, all types | floor+model at 1277, all types |
|---|---|---|---|---|---|---|
| distilbert-ner-screen | 831/1260 / 171/600 / 171/540 / 929 | 342/1260 / 314/600 / 314/540 / 1260 | 0.995 | 335/1260 / 307/600 / 307/540 / 1276 | 702/1520 / 314/600 / 314/540 / 1260 | 695/1520 / 307/600 / 307/540 / 1276 |
| distilbert-ner-span | 763/1260 / 103/600 / 103/540 / 1130 | 347/1260 / 319/600 / 319/540 / 1260 | 0.998 | 347/1260 / 319/600 / 319/540 / 1260 | 707/1520 / 319/600 / 319/540 / 1260 | 707/1520 / 319/600 / 319/540 / 1260 |
| gliner-edge-label | 648/1260 / 292/600 / 283/540 / 1163 | 320/1260 / 292/600 / 292/540 / 1260 | 0.676 | 320/1260 / 292/600 / 292/540 / 1260 | 680/1520 / 292/600 / 292/540 / 1260 | 680/1520 / 292/600 / 292/540 / 1260 |
| gliner-edge-screen | 412/1260 / 139/600 / 133/540 / 1255 | 346/1260 / 318/600 / 318/540 / 1260 | 0.749 | 339/1260 / 311/600 / 311/540 / 1276 | 681/1520 / 304/600 / 304/540 / 1260 | 664/1520 / 289/600 / 289/540 / 1277 |
| gliner-edge-span | 638/1260 / 296/600 / 283/540 / 1260 | 346/1260 / 318/600 / 318/540 / 1260 | 0.753 | 346/1260 / 318/600 / 318/540 / 1260 | 706/1520 / 318/600 / 318/540 / 1260 | 706/1520 / 318/600 / 318/540 / 1260 |
| gliner-large-label | 273/1260 / 20/600 / 20/540 / 1050 | 336/1260 / 311/600 / 311/540 / 1260 | 0.985 | 284/1260 / 269/600 / 269/540 / 1277 | 696/1520 / 311/600 / 311/540 / 1260 | 644/1520 / 269/600 / 269/540 / 1277 |
| gliner-large-screen | 276/1260 / 25/600 / 25/540 / 533 | 332/1260 / 304/600 / 304/540 / 1260 | 0.984 | 310/1260 / 288/600 / 288/540 / 1277 | 692/1520 / 304/600 / 304/540 / 1260 | 670/1520 / 288/600 / 288/540 / 1277 |
| gliner-large-span | 263/1260 / 10/600 / 10/540 / 1252 | 322/1260 / 294/600 / 294/540 / 1260 | 0.992 | 267/1260 / 243/600 / 243/540 / 1277 | 682/1520 / 294/600 / 294/540 / 1260 | 627/1520 / 243/600 / 243/540 / 1277 |
| gliner2-label | 307/1260 / 65/600 / 65/540 / 1260 | 247/1260 / 223/600 / 223/540 / 1260 | 0.967 | 216/1260 / 193/600 / 193/540 / 1266 | 607/1520 / 223/600 / 223/540 / 1260 | 576/1520 / 193/600 / 193/540 / 1266 |
| gliner2-screen | 284/1260 / 29/600 / 29/540 / 1152 | 268/1260 / 240/600 / 240/540 / 1260 | 0.952 | 214/1260 / 194/600 / 194/540 / 1277 | 628/1520 / 240/600 / 240/540 / 1260 | 574/1520 / 194/600 / 194/540 / 1277 |
| gliner2-span | 293/1260 / 85/600 / 85/540 / 1260 | 345/1260 / 317/600 / 317/540 / 1260 | 0.996 | 345/1260 / 317/600 / 317/540 / 1260 | 705/1520 / 317/600 / 317/540 / 1260 | 705/1520 / 317/600 / 317/540 / 1260 |
| llm-judge-screen | 394/1260 / 180/600 / 120/540 / 1260 | 345/1260 / 317/600 / 317/540 / 1260 | 1.000 | 331/1260 / 303/600 / 303/540 / 1277 | 705/1520 / 317/600 / 317/540 / 1260 | 691/1520 / 303/600 / 303/540 / 1277 |
| newmean-large-screen | 294/1260 / 39/600 / 37/540 / 1260 | 337/1260 / 309/600 / 309/540 / 1260 | 0.999 | 337/1260 / 309/600 / 309/540 / 1260 | 697/1520 / 309/600 / 309/540 / 1260 | 697/1520 / 309/600 / 309/540 / 1260 |
| newmean-large-span | 343/1260 / 69/600 / 55/540 / 1249 | 340/1260 / 312/600 / 312/540 / 1260 | 1.000 | 340/1260 / 312/600 / 312/540 / 1260 | 700/1520 / 312/600 / 312/540 / 1260 | 700/1520 / 312/600 / 312/540 / 1260 |
| newmean-nano-screen | 339/1260 / 98/600 / 82/540 / 1260 | 348/1260 / 320/600 / 320/540 / 1260 | 1.000 | 343/1260 / 315/600 / 315/540 / 1271 | 705/1520 / 317/600 / 317/540 / 1260 | 703/1520 / 315/600 / 315/540 / 1270 |
| newmean-nano-span | 285/1260 / 91/600 / 79/540 / 1249 | 348/1260 / 320/600 / 320/540 / 1260 | 1.000 | 348/1260 / 320/600 / 320/540 / 1277 | 703/1520 / 320/600 / 320/540 / 1260 | 703/1520 / 320/600 / 320/540 / 1260 |
| presidio-screen | 802/1260 / 410/600 / 365/540 / 865 | 348/1260 / 320/600 / 320/540 / 1260 | 1.000 | 348/1260 / 320/600 / 320/540 / 1260 | 708/1520 / 320/600 / 320/540 / 1260 | 708/1520 / 320/600 / 320/540 / 1260 |
| presidio-span | 820/1260 / 425/600 / 380/540 / 1025 | 348/1260 / 320/600 / 320/540 / 1260 | 1.000 | 348/1260 / 320/600 / 320/540 / 1260 | 708/1520 / 320/600 / 320/540 / 1260 | 708/1520 / 320/600 / 320/540 / 1260 |

- The floor leaks 320/540 common-word names (348/1260 values excluding clock times; 708/1520 all types).
- At the floor's budget (1260 harmless words), adding a model barely helps: the floor already spends the whole
  budget, so the model only gets its most confident spans. Best is GLiNER2 label, 223/540 word-names (247/1260
  values); floor + judge is 317/540. At 1277, GLiNER2 screen and label reach 194/540 and 193/540.
- On their own, the GLiNER models do catch word-names: at a harmless count up to 1260, GLiNER-large span leaks
  10/540 word-names and GLiNER-large label 20/540. They miss other values the floor catches, though (263/1260 and
  273/1260 leaked in total).
- The harmless cost of catching them with the floor kept: floor + GLiNER-large span at its default 0.5 leaks
  59/540 word-names and 68/1260 values (all types 428/1520) and hides 1440 harmless words, 180 more than the floor
  (11.9% of 12140 vs 10.4%). Floor + judge at 0.5 gets to 35/540 but hides 3079 (25.4%).

## Large outputs

Model weights and caches stay on the pods: `/workspace/ml-base/hf` (Hugging Face cache, pinned revisions),
`/workspace/ml-base/preds*` (the same prediction files as `preds/`) and `/workspace/ml-base/distill-*` (judge
labels). Everything needed to re-score is in `preds/`.
