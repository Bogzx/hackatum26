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
