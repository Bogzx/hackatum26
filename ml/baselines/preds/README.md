# Baseline prediction files (ml-base), for re-scoring the paper's tables from a clone

Every baseline run on every set, in masker's scorer format: one line per scored node,
`{"id": "<screen>:<node>", "spans": [{"start", "end", "score", "label"}]}` (code-point offsets into the node's
text). Ids, offsets and scores only: no screen text. Each `<run>.jsonl.gz` has its `<run>.meta.json` (model,
revision, licence, size, device, ms per screen, the exact command). `gzip -n -9`, so `gunzip -k` restores the files
the scorers read.

| dir | set | runs | made |
|---|---|---|---|
| `frozen/` | `eval/testset` (308 nodes, 55 screens) | 24 (10 systems x span/screen/label) | 2026-11-28 ~12:00-13:30 EET, RTX 4090 |
| `frozen-cpu1t/` | first 10 frozen screens, 1 CPU thread (timing only) | 9 | same |
| `pairs/` | `eval/pairs` (650 pairs), run once per system | 19 | 2026-11-28 ~15:30 EET, RTX 4090 |
| `devpairs-v2/` | ml-model's generated dev pairs (`/workspace/shared/devpairs-v2`), judge prompt variants | 4 | 2026-11-28 16:20-16:55 EET |
| `realdev-raw/` | `eval/realdev` (234 nodes, 33 screens), as the runs wrote them | 24 | 2026-11-28 ~18:10 EET, RTX A5000 (gpu2) |
| `realdev/` | the same with every span on a control-label node removed (below) | 24 | from `realdev-raw/` |
| `devhard-raw/` | `eval/devhard` (PR #333 head 70e612c: 4680 nodes, 660 screens), as the runs wrote them | 18 | 2026-11-28 ~20:40 EET, RTX A5000 (17) + RTX 4090 (judge) |
| `devhard/` | the same with control-label spans removed (`devhard/control-nodes.txt`, core 9c821a1, 3040 nodes) | 18 | from `devhard-raw/` |

`tables/` holds the outputs the reports quote: `board-87.md`, `board-floor-free.md`, `board-93-free.md` (frozen),
`pairs-score.md`, `dev-judge-score.md`, `realdev-score-88.txt`, `realdev-score-94.txt`, `realdev-table.md`,
`realdev-word-auc.md`, `realdev-words.csv.gz` (one row per realdev word: kind, node id, offsets, a score per run;
join with `eval/realdev/nodes.jsonl` for the words), `frozen-thresholds.json`, `realdev-9c821a1-*` (the clock-time
rule, RESULTS.md section 7) and `devhard-*` (section 8).

## Re-score

```bash
d=$(mktemp -d); cp -r ml/baselines/preds/realdev "$d"/ && gunzip -k "$d"/realdev/*.gz
cd eval && npm run -s realdev:score -- $(for f in "$d"/realdev/*.jsonl; do n=$(basename "$f" .jsonl); \
  echo "--pred ${n%-cuda}=$f"; done) --types free-text            # tables/realdev-score-88.txt
#   add --budget 94 for realdev-score-94.txt
npm run testset:board -- "$d"/frozen [--budget 87] [--types free-text]   # after copying frozen/ the same way
npm run pairs:score -- --pred <name>=<file> ... --threshold <name>=<t>  # thresholds: tables/frozen-thresholds.json
```

The floor is part of every "floor + model" row and changes with core's masker: `realdev` was scored with core
at f1b50e2 (the ML lane's pin; floor 4/76 leaked, 88/571 harmless hidden), the frozen boards with core at main
0f7f713 (floor 12/179, 87/584). A clone at a later commit reproduces the "alone" rows exactly and the "floor +"
rows only at those commits.

## Control labels (realdev)

Since #257 the phone never sends the words of a control label (core's `controlLabels`: a button, tab or key text,
a lone letter) to the detector, so a model's scores there can never hide anything. `realdev/control-nodes.txt`
lists those nodes (180 on realdev, 53 of them scored, none holding a private value), made with
`ml/model/js/node_modules/.bin/tsx ml/paper/control_nodes.ts eval/realdev/screens.jsonl` at core f1b50e2;
`python -m paper.drop_control --control <it> --src realdev-raw --dst realdev` (from `ml/`) drops those spans.
The frozen and pairs runs predate #257 and keep them.

## Word kinds (realdev, `tables/realdev-word-auc.md`)

`cd ml && python -m paper.word_auc --realdev ../eval/realdev --control <control-nodes.txt> --pred
<name>=<file> ... --csv <words.csv>`. Kinds: `value` (inside a gold span), `neighbour` (harmless, same node as a
value), `personal-field` / `other-field` (hand-tagged field labels, `ml/paper/realdev-field-labels.tsv`),
`chrome` (the rest). Control-label nodes are left out.
