# ml/model: the on-phone PII reviewer (Lane 2, design D1/D3)

Outside `make ci`. Node side in `js/` (`npm ci`; `npm run ci` = typecheck + vitest), Python in `py/`
(`uv venv py/.venv && uv pip install --python py/.venv -r py/requirements.txt`). Generated files go to `out/`
(gitignored). Input encoding: `ENCODING.md`.

## R0: floor + five context rules (the bar)

```
py/.venv/bin/python py/name_list.py out/names.txt        # Faker given names + surnames, 9436 words
cd js && npx tsx src/r0-cli.ts ../../../eval/testset/screens.jsonl ../../../eval/testset/nodes.jsonl \
  ../out/names.txt ../out/r0.jsonl
cd ../../../eval && npm run testset:score -- --pred r0=../ml/model/out/r0.jsonl
```

The rules are in `js/src/r0.ts` (header comment), fixed before the one scoring run. Every hit scores 1.0, so R0
has a single operating point. Result on the frozen set, 2026-11-28 14:10 EET (MEASURED): floor + R0 leaks
**5 of 179** values (0 of 26 common-word names) and hides **109 of 584** harmless words (floor: 22 and 81). At the
floor's budget (zero extra harmless words) it has no operating point, so it equals the floor there.

## Template registry (for template authors)

Templates live in `py/templates/<family>.py`, one file per family (the family is the file stem), each a function
`(g: Gen) -> Screen` decorated with `@template("<unique name>")`; the rules for writing one are in
`py/templates/__init__.py`. v1 families: apps, bank, chat, contacts, notes, orders, settings. New families take new
file stems (e.g. shop, travel, health, social, forms, sysui, grammar) and never edit another family's file.
`gen.py --only/--exclude` take family or template names (`--exclude notes` = leave the notes family out).
Check a family: `cd ml/model && py/.venv/bin/python -m pytest -q py/test_templates.py` (50 screens per template,
labels on word boundaries, well-formed RawScreens, and both overlap gates on the output; needs `cd eval && npm ci`).

## Training data (generator v1)

```
bash out/make_data.sh      # copy of the recipe below; ~5 min on 16 cores, writes out/
```
- `py/gen.py`: 21 screen templates shaped like the device's `RawScreen` (chat, contacts, bank, settings, notes,
  mail, calendar, files, dialogs, launcher, store, dialer, ...), EN/DE/PL; Faker (MIT) values plus residue names
  and firms built from allow-listed words; policy negatives (relationship labels, payment references, cities);
  decoys (name- and firm-like strings unlabelled in app, folder and product slots); 25% of steps emit a
  same-string pair from `py/pairs.py` (S private on screen A, harmless on screen B). Labels by construction.
- Unseen-word split: `--split-seed 1234` holds out half of the residue words as positives in training files;
  dev files (`--allow-unseen`) use them, so dev reports seen vs unseen words.
- Disjointness (orchestrator, 2026-11-28): every generated value is checked against all values in
  `eval/testset/values.txt` and `eval/pairs/values.txt` (case-insensitive whole word), every screen text against
  the identifying ones; `js/src/drop-overlap-cli.ts` then drops any screen either overlap module still finds.
  Gate: `cd eval && npm run testset:overlap -- <files>` and `npm run pairs:overlap -- <files>`: 0 hits.
- `js/src/ids-cli.ts`: screens -> candidates -> pii-encode-v3 ids (`.ids.bin` int32 N x 64), labels, meta.
- `py/pairs.py --out-dir out/devpairs-v2`: generated dev pairs (ranges L/R/S, kinds node/word) and
  `py/pairs_score.py` (pairwise accuracy, 95% bootstrap).

## Train, export, convert, predict (pod: `ssh gpu`, venv per `py/requirements-gpu.txt`)

```
flock /workspace/gpu.lock python train.py --data <data dir> --run <run dir> --arch d1 --layers 4 --width 128 --seed 0
#   --arch d3 (bag of ids), --ablate structure (A1: node text only)
python export.py --run <run dir> --data <data dir>          # pii.onnx + golden-io.json, ONNX vs torch <= 1e-4
ml/model/convert.sh <run dir>                                # on dev1: converter_lite 2.3.1 -> pii.ms, host check
python predict.py --onnx <run>/pii.onnx --ids <prefix> --out <pred.jsonl> [--nodes eval/testset/nodes.jsonl]
```
