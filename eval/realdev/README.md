# realdev: the dev set (real Oniro screens, synthetic values, labelled by an AI agent, no person checked)

A small labelled **dev set** for choosing thresholds and comparing runs. Every agent may score on it as often as
it likes. It is not a test set: final numbers come from the frozen test set (`eval/testset`) and the pairs set
(`eval/pairs`), scored once per round for one candidate written down beforehand.

**All private values are synthetic**, written for this set. No identifying value of the frozen test set, the pairs
set or train-real is in it (checks below).

## Files

Same format as the frozen test set (see `eval/testset/README.md`), so the same tools read both.

| File | What it holds |
|---|---|
| `nodes.jsonl` | Line 1: `meta`. Then one scored text node per line: `id`, `app`, `text`, `personal`, gold `spans`, `context`. |
| `screens.jsonl` | The 33 whole screens (`RawScreen`), for the floor and for models that use the structure. |
| `values.txt` | Every private value, `TYPE<tab>value`. |
| `dumps/` | The 58 emulator dumps of realdev (24) and train-real (34). Raw: some still hold the dump makers' values, which the builders replace. Not training data; use `screens.jsonl`. |

234 nodes on 33 screens from 13 apps (Demo Chat 6, Contacts 6, Demo Shop 5, Notepad 4, Settings 3, App Store 2, and
one each of Calculator, Camera, permission dialog, Files, Gallery, Messaging, Super Bright Flashlight). 56 nodes
hold 76 private values: 27 names, 20 dates and times, 9 phone numbers, 6 addresses, 5 amounts, 3 organisations,
2 IBANs, 2 sensitive phrases, 1 secret, 1 ID. 7 of the names are common-word names. 571 harmless words are scored.

## How it was built

1. Screens: the 24 dumps from the 2026-11-28 pool (see `eval/train-real/README.md`: text overlap with every frozen
   dump under half, near-copies collapsed) that carry private values (chat threads and list, shop review and
   order, saved and new contacts, notes, the device name) plus one plain screen for each other stock app.
2. Values go where a real user's would be, as in the frozen set (`src/realdev/spec.ts`): a dump plus edits; the
   value-bearing dumps appear in two or three variants with different values. Every value the dump makers had
   typed is replaced.
3. Labels follow the frozen set's rules (`eval/testset/README.md`, "Labelling rules") word for word. One rule
   that set never needed: in the Demo Shop the order or basket total is the user's transaction (`AMOUNT`); unit
   prices and line totals are the shop's price list (harmless). App Store developer names are public listings
   (harmless). Every scored text has a label, written per text by the masker agent (an AI coding agent that also wrote the rules
   being scored; no person checked the labels), and the build fails on a text with none. The agent read all 234 nodes
   with their labels.
4. `npm run realdev:build` writes the files; the test suite checks the committed files are exactly what the spec
   builds, the disjointness below, and that the floor lines up with every node.

## Scoring

`npm run realdev:score -- [--pred <name>=<file.jsonl>]... [--threshold <t>] [--budget <words>] [--leaks] [--types free-text]`

The frozen set's scorer (`testset:score --dir realdev`), with the same measures, prediction format and matched
over-masking. On another machine: `npm run testset:score -- --dir <copy of this folder>`. Floor on main a927a06
(2026-11-28 17:14 EET):

```
test set: 234 nodes on 33 screens, 76 private values
system         threshold  values leaked  free-text leaked  nodes leaked  word-names leaked  harmless hidden  rate
floor (today)  -          4/76           4/40              4/56          3/7                91/571           15.9%
```

## Disjointness

```
$ npm run -s testset:overlap -- realdev/nodes.jsonl        # and realdev/screens.jsonl
realdev/nodes.jsonl: 0 of 95 identifying test-set values
$ npm run -s pairs:overlap -- realdev/nodes.jsonl
realdev/nodes.jsonl: 0 of 75 identifying pairs-set values
$ npm run -s testset:overlap -- --dir realdev train-real/screens.jsonl
train-real/screens.jsonl: 0 of 40 identifying test-set values
```

Training data must also pass `npm run testset:overlap -- --dir realdev <file>`, or the dev numbers stop meaning
anything.
