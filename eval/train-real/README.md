# train-real: unlabelled real Oniro screens for training (synthetic values)

42 whole screens from the Oniro emulator, as the device's screen reader produces them, for judge distillation and
other training. **Not labelled**: a judge or a person labels them. **All private values are synthetic**, written
for this set, and none is a value of the frozen test set (`eval/testset`) or the pairs set (`eval/pairs`).

## Files

| File | What it holds |
|---|---|
| `screens.jsonl` | One screen per line, the frozen set's format: `{"kind": "screen", "screen", "from", "note", "raw"}`, where `raw` is a `RawScreen` (every node with role, text, hint, bounds, flags, parent). |

## How it was built

1. Pool: every emulator dump the team had on 2026-11-28 (`.agents/reports/dumps`, the core and gateway test
   fixtures, the e2e test data, and the screen crawls agents made of the stock apps and the Demo Chat, Shop and
   Contacts flows): 345 files, 138 distinct screens by their set of texts.
2. Kept: screens whose texts overlap every frozen-set dump by less than half (Jaccard of the text sets < 0.5) and
   that have at least 3 texts; near-copies inside the pool (Jaccard >= 0.8) collapsed to one; our own agent app
   dropped. 64 screens. They are split by dump between the dev set (`eval/realdev`) and this set; a screen that is
   a near-copy (>= 0.8) of a dev screen is dropped from here. 34 dumps are left (in `eval/realdev/dumps`).
3. Values: every value the dump makers typed (names, phone numbers, IBANs, addresses, some of them test-set values)
   is replaced by a fresh synthetic one (`src/realdev/trainreal.ts`). The chat threads, the chat list and the saved
   contact appear three times each with different values; three empty note titles get a title a user would write.
4. `npm run realdev:build` writes the file from the spec; the test suite checks the committed file is exactly what
   the spec builds, that it holds no identifying value of either test set, and that no screen overlaps a frozen
   dump by half or more. The same test checks realdev and train-real share no dump.

Disjointness, checked on the published file:

```
$ npm run -s testset:overlap -- train-real/screens.jsonl
train-real/screens.jsonl: 0 of 95 identifying test-set values
$ npm run -s pairs:overlap -- train-real/screens.jsonl
train-real/screens.jsonl: 0 of 75 identifying pairs-set values
```

Apps: Demo Chat 9, App Store 8, Settings 7, Contacts 7, Notepad 4, permission dialogs 3, Camera 2, Demo Shop 1,
Files 1. Most stock screens are app chrome with no private value; that is what real screens look like. The
App Store's developer names are its public listings, not private values.
