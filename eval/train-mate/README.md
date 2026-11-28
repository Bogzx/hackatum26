# train-mate: unlabelled screens from a real Huawei Mate (synthetic values)

34 whole screens from a real Huawei Mate phone, as the device's screen reader produces them, for judge distillation
and other training, like `eval/train-real` (same format, same rules). **Not labelled.** **All private values are
synthetic**: the phone ran a clean test account (device-b, 2026-11-28) and every value typed on it is replaced by
a fresh one written for this set. None is an identifying value of the frozen test set, the pairs set or realdev.

## Files

| File | What it holds |
|---|---|
| `screens.jsonl` | One screen per line: `{"kind": "screen", "screen", "from", "note", "raw"}`, `raw` a `RawScreen`. |
| `dumps/` | The 18 `uitest dumpLayout` files device-b took (Calendar 8, Contacts 5, Messaging 4, Phone 1). Raw: they still hold the typed values. Not training data; use `screens.jsonl`. |

Apps in `screens.jsonl`: Contacts 13 (incl. Phone), Calendar 12, Messaging 8, one notification dialog.

## How it was built

1. `src/realdev/mate.ts` reads each dumpLayout file as the emulator's `oniro-app dump layout`: only the focused
   app's window (the status bar and the keyboard are separate windows the screen reader does not read), bounds as
   fractions of the display, the clickable, scrollable, checkable, checked and selected states.
2. Values device-b typed (a contact "Marek Zielinski" with two forms of his number, "TestPlumber" with a number,
   an event "PlumberVisit" at "Lindenweg") are replaced by fresh synthetic names, numbers, event titles and
   places. The value-bearing screens appear in two or three variants with different values.
3. `npm run realdev:build` writes the file; the test suite checks it is what the spec builds, that the reader keeps
   exactly the app window's nodes and flags, and that it holds no identifying value of the three labelled sets.

```
$ npm run -s testset:overlap -- train-mate/screens.jsonl
train-mate/screens.jsonl: 0 of 95 identifying test-set values
$ npm run -s pairs:overlap -- train-mate/screens.jsonl
train-mate/screens.jsonl: 0 of 75 identifying pairs-set values
$ npm run -s testset:overlap -- --dir realdev train-mate/screens.jsonl
train-mate/screens.jsonl: 0 of 40 identifying test-set values
```

These are a phone's stock HarmonyOS apps, not Oniro: the layouts differ from the emulator's, which is the point.
