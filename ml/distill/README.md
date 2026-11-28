# ml/distill: soft labels from the whole-screen judge (lane 3)

The Qwen3-8B judge (`baselines/systems.py` `LlmJudge`, prompt `judge-v2`, whole-screen context; node pairs
94.1 on `eval/pairs`) labels the candidates the phone's encoder scores, on screens that are in no test set:
masker's `train-real` pool and the template families. ml-model (D1) and the D2 worker train on the result.

## Recipe

1. Candidates, on dev1 (Node; product code, so they are exactly the phone's candidates):
   `cd ml/model/js && npx tsx src/ids-cli.ts <screens.jsonl> <prefix>` (default `--keep-neg 1.0`: every
   candidate). Only `<prefix>.meta.jsonl` is used here.
2. Copy `<screens.jsonl>` and `<prefix>.meta.jsonl` to the pod, then label in GPU slices (exit 3 = slice over,
   run again; exit 0 = every source done):
   ```
   cd /workspace/ml-base/code/ml && HF_HOME=/workspace/ml-base/hf flock /workspace/gpu.lock \
     /root/ml-base/venv/bin/python -m distill.label --source <name>=<screens.jsonl>,<meta.jsonl> ... \
     --out <dir> --max-minutes 14
   ```
   Screens already written are skipped, so a killed slice loses at most one group of 16 screens.

The script refuses any path with a `testset`, `pairs` or `dumps` part. Which real screens may be labelled is
masker's split, not this script's choice.

## Output: `<dir>/<source>.jsonl`, one line per candidate, in meta order

| field | meaning |
|---|---|
| `source`, `screen`, `node` | source name, screen id, node id (as in the screens file) |
| `start`, `end`, `word` | code-point offsets of the candidate in the node's text, and the word |
| `template`, `lang` | from the meta line (`''` for real screens) |
| `type` | the value type the word lies in, by construction (`''` = none or no labels) |
| `construction` | 1 / 0 when the screen record carries `values` (generated screens), `null` otherwise |
| `p` | judge P(yes) / (P(yes) + P(no)) from the first answer token, float64, not rounded |
| `target` | `construction` where it exists, else `p` (the brief: construction labels win) |
| `flags` | `low_margin`: 0.2 < p < 0.8. `value_node`: another candidate of the node has p >= 0.5, or the node's text has a digit (the judge's known weak spot: harmless words in a message that holds a value get p ~ 1). `disagree`: `construction` is set and `p >= 0.5` differs from it |

`<dir>/<source>.summary.json`: counts (screens, candidates, by construction, judge yes, flags) and, where
construction labels exist, how often the judge agrees on personal and on harmless words.

## Prompt (`judge-v2`, fixed before any dev run)

One user turn, Qwen3 chat template, thinking off. Parts joined by a blank line:
`Text from a phone screen, about to be sent to a cloud AI agent. App: <bundle>.` /
`Screen text, one element per line:` + the window's distinct texts (cut at 3000 characters at line breaks) /
`Element, with the word to judge in [[ ]]: <node text with the candidate in [[ ]]>` / the question
`baselines.systems.JUDGE_QUESTION`. The candidate is marked at its exact offsets (not by a `\w+` scan as in
the baseline runs), so a word inside a longer token is judged as the phone sees it.

## Using it

- Families: train on `target` (construction); `p` and `disagree` show where the judge and the template differ.
- Real screens: `target = p`. Downweight `value_node` and `low_margin` rows, or drop them; their counts are in
  the summary.
