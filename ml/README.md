# ml/: baselines for the screen-text PII leaderboard

Python, outside `make ci` (which stays Python-free). Runs on the rented GPU pod (`ssh gpu`, rules in the
orchestrator's GPU brief); the scorer is the TypeScript one in `eval/` (`eval/testset/README.md`).

- `common/`: readers and the prediction format, shared by every system.
  - `screens.py`: the frozen test set (`eval/testset/screens.jsonl` + `nodes.jsonl`) or raw emulator dumps ->
    spans (one per non-empty `text`/`hint` of a node, with role, hint, bundle, neighbours).
  - `textmap.py`: three inputs: "span" (node text alone), "screen" (the window's distinct texts, one per line,
    hint before value) and "label" (the node with its field label and neighbours prepended, from the test
    set's own `context` when it has one); and model entities back to character spans in each node's text.
  - `predictions.py`: writes `<name>.jsonl` (`{"id", "spans": [{"start", "end", "score", "label"}]}`, code-point
    offsets, one line per scored node) and `<name>.meta.json` (size, model id, licence, device, ms per screen,
    the run command), the files `npm run testset:board` reads.
- `baselines/`: the systems (`systems.py`), the runner (`run.py`), `run_all.sh`, pinned environment
  (`requirements.in` -> `requirements.txt`).
- `distill/`: soft labels from the whole-screen judge for the phone's candidates (`distill/README.md`).
- `paper/`: realdev helpers for the paper (control-label filter, per-word AUC by token kind).
- `baselines/preds/`: every baseline run's predictions on the frozen, pairs, dev-pairs and realdev sets, and the
  tables quoted in the reports (`baselines/preds/README.md` says how to re-score them).
- `tests/`: pytest for the readers, the format, the distillation labeller and the paper scripts.

## Steps

1. Environment on the pod (venv on the container disk; recreate after a pod restart):

   ```bash
   uv venv -p 3.12 /root/ml-base/venv
   VIRTUAL_ENV=/root/ml-base/venv uv pip install -r ml/baselines/requirements.txt \
     --extra-index-url https://download.pytorch.org/whl/cu128 --index-strategy unsafe-best-match
   ```

   Pinned: torch 2.9.1+cu128, transformers 5.22.2, gliner 0.2.30, gliner2 2.2.0, presidio-analyzer 2.2.366,
   spaCy 3.8.18 (+ en_core_web_lg / en_core_web_trf 3.8.0), onnxruntime 1.32.0, PrivacyGuard at commit 61219ad.
   Check: `python -c "import torch; print(torch.cuda.is_available())"`.
2. Copy code and dumps from dev1: `ml/sync.sh` (code to `/workspace/ml-base/code/ml`). The test set is already on
   the pod read-only at `/workspace/shared/testset/` (masker's copy of `eval/testset`).
3. One system: `cd /workspace/ml-base/code/ml && HF_HOME=/workspace/ml-base/hf flock /workspace/gpu.lock
   /root/ml-base/venv/bin/python -m baselines.run --system gliner-large --context screen --device cuda
   --testset /workspace/shared/testset --out /workspace/ml-base/preds`
4. All systems x {screen, span} on the GPU, then 1-thread CPU timing on 10 screens: `baselines/run_all.sh`.
   "With context" rows (GLiNER edge/large and GLiNER2 in "label" mode, the LLM judge in all three modes):
   `baselines/run_context.sh [testset dir] [out dir]`. The contextual pairs set (`eval/pairs`, on the pod at
   `/workspace/shared/pairs`), every system once:

   ```bash
   RUNS="gliner-large:span gliner-large:label gliner-large:screen gliner-edge:span gliner-edge:label \
     gliner2:span gliner2:label gliner2:screen newmean-nano:span newmean-nano:screen newmean-large:span \
     newmean-large:screen privacyguard:span privacyguard:screen presidio:screen distilbert-ner:screen \
     llm-judge:span llm-judge:screen llm-judge:label" \
     baselines/run_context.sh /workspace/shared/pairs /workspace/ml-base/preds-pairs
   ```

   Score on dev1: `cd eval && npm run pairs:score -- --pred <name>=<file> ...`.
5. Score on dev1: `rsync -rlt gpu:/workspace/ml-base/preds/ <dir>/ && cd eval && npm run testset:board -- <dir>`
   (add `--budget 87` for the allowance column).
6. Tests (dev1 or pod): `cd ml && uvx pytest -q tests`. Format and lint only `baselines common distill paper tests`
   (`ml/model/` belongs to its own owner): `uvx ruff format baselines common distill paper tests`.
7. Judge prompt variants on ml-model's dev pairs (never a frozen set): `python -m baselines.tune_judge
   --devpairs /workspace/shared/devpairs-v2 --out /workspace/ml-base/preds-dev --variants judge-v2 judge-v3
   judge-v3p`, then `python /workspace/shared/devpairs-v2/pairs_score.py --pairs .../pairs.jsonl --pred <name>=<file>`.

## Systems

| key | row | model | licence | score per span |
|---|---|---|---|---|
| `privacyguard` | 1 | betterzian/PrivacyGuard rule detector (arXiv 2610.16778) | MIT | share of its 3 protection levels that flag it |
| `gliner-edge`, `gliner-large` | 2 | knowledgator/gliner-pii-{edge,large}-v1.0 (large = AbI 2602.10139) | Apache-2.0 | span confidence (>= 0.05) |
| `gliner2` | 3 | fastino/gliner2-privacy-filter-PII-multi | Apache-2.0 | span confidence (>= 0.05) |
| `newmean-nano`, `newmean-large` | 4 | newmean-ai/pii-{nano,large} `onnx/model_q4.onnx` | Apache-2.0 | per token 1 - P(O) |
| `presidio` | 5 | Presidio default recognizers + spaCy en_core_web_lg | MIT | recognizer score |
| `distilbert-ner` | 6 | dslim/distilbert-NER | Apache-2.0 | entity probability (PER, ORG, LOC, MISC) |
| `spacy-trf` | 6b | spaCy en_core_web_trf | MIT | 1 per entity (no scores) |
| `llm-judge` | 7 | Qwen/Qwen3-8B bf16, prompt `judge-v2` | Apache-2.0 | per word P(yes) |

GLiNER label list (fixed before the first test-set run): `GLINER_LABELS` in `baselines/systems.py`. Every
system keeps all of its entity types; the scorer counts what is hidden, whatever the type.

Test-set rule: the test set is read only by `run.py --testset` (evaluation) and the format tests. Nothing in
`ml/baselines` trains.
