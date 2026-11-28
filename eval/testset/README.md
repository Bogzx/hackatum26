# Screen-text PII test set (synthetic, labelled by an AI agent, no person checked)

A frozen test set for one question: on real Oniro screens, how many private values does a masker let through,
and how many harmless words does it hide? It is built before any model training, so no model was tuned on it.

**All data is synthetic.** Every private value was written for this set and names no real person or account.

The method behind the numbers (how the set was built, the measures, floor + model and matched over-masking) is
in `METHOD.md`, written for the technical report.

## Files

| File | What it holds |
|---|---|
| `nodes.jsonl` | The test set. Line 1 is a `meta` record (`"synthetic": true`); each other line is one text node: `id` (`<screen>:<node>`), `app`, `text`, `personal`, the gold `spans` (`start`/`end` UTF-16 offsets, `type`, `value`, `source`, `wordName`, `onWordList`) and its screen `context` (role, hint, flags, field label, parent role, two texts before and after it). |
| `screens.jsonl` | The 55 whole screens the nodes come from, as the device's screen reader produces them (`RawScreen`: every node with role, text, hint, bounds, flags, parent). The floor runs on these, and models that use the screen structure can too. |
| `values.txt` | Every private value, `TYPE<tab>value`, for the disjointness rule. |
| `dumps/` | The emulator dumps (`oniro-app dump layout`) the screens were cut from. |

Counts at the freeze: 308 nodes on 55 screens from 10 apps (Demo Chat, Demo Bank, and the stock Contacts and
dialer, Messaging, Notepad, Settings, launcher, Gallery, Files and App Store). 150 nodes hold at least one private
value; there are 179 private values: 54 names, 48 dates and times, 21 amounts, 17 phone numbers, 9 IBANs, 6
organisations, 6 IDs, 5 addresses, 4 secrets, 4 sensitive phrases, 3 emails and 2 card numbers. 26 of the names
are the common-word-name slice, and 584 harmless words are scored.

## How it was built

1. Screens: the emulator dumps from 2026-11-28, from the Demo Chat and Demo Bank fixtures and from stock apps
   (`.agents/reports/dumps` and `dumps/v2`). Keyboard keys, the status bar and single characters are left out.
   Only leaf text nodes are scored: a container's text repeats its children's, so it would count a value twice.
   A text that repeats in the same app with the same role is scored once.
2. Private values go where a real user's would be: contact names and numbers, chat and SMS bodies and previews,
   transfer form fields, the bank's transactions, note titles and bodies, a photo's file name, a folder name and
   the device name. Each screen in `src/testset/spec.ts` is a dump plus edits, and an edit replaces a text on
   every node of the screen. Values the dump makers had already typed (Ana Kovač, Maria Testerin, the demo IBAN,
   "Lindenstrasse 12") are kept on some screens and labelled as source `dump`.
3. Every scored text has a label, written per text by the masker agent (an AI coding agent that also wrote the rules being scored; no person checked the labels). A text no edit wrote is either in `LABELS` (with its private values marked)
   or in `HARMLESS`, and the build fails on a text in neither. The agent read all 308 nodes with their labels before the
   freeze.
4. `npm run testset:build` writes the files from the spec, and the test suite checks that the committed files are
   exactly what the spec builds.

## Labelling rules

A span is private when it identifies or describes a person, or it is that person's account, contact detail,
schedule or money. Each span sits on word boundaries. The types:

- `NAME`: a person's full name, given name, surname or "Mr/Mrs + surname" (only the name part when a title is
  separate, as in "Mrs Price"). Also a person's name inside a device name, file name or folder name ("Aino's
  phone"). Relationship labels the user chose ("Landlord", "Dad") and avatar initials ("AV") are not private.
- `PHONE`, `EMAIL`, `IBAN`, `CARD`: the whole value, with its separators. An IBAN-shaped string with a wrong
  check digit is still an IBAN.
- `ADDRESS`: a street address, with house number, postcode and city when they are written with it. A city or
  country on its own ("United Kingdom" in Settings) is not private.
- `AMOUNT`: a balance, transaction, invoice or debt, with its currency code when one is written right after it
  ("640 EUR", as the masker treats it); the sign stays outside. Example amounts in app text ("for example 25.50")
  are not private.
- `DATE`: when the user's own things happened or will happen: message, note, photo and transaction dates and
  times, appointments, birth dates. Weekday names, "Today", "Just now" and relative words are not. Durations and
  settings values ("After 10 minutes") are not.
- `ORG`: a merchant, employer, school, clinic or firm in the user's transactions or messages.
- `ID`: booking references, flight numbers, passport and national insurance numbers, order numbers, one-time codes.
- `SECRET`: passwords, PINs, door codes.
- `SENSITIVE`: words that reveal health, legal or relationship matters ("chemotherapy", "HIV test", "parole
  officer", "couples therapy").

Not private: app chrome, settings, the stock app's preinstalled sample notes (their dates are private, as dates of
the user's notes), message text around the values, the payment references ("Rent Dec", "Birthday gift") and the
transaction descriptions ("Groceries", "Refund").

## Scoring

`npm run testset:score -- [--pred <name>=<file.jsonl>]... [--threshold <t>] [--budget <words>] [--leaks]`

- A private value **leaks** when any of its letters or digits stays visible. A partly hidden name ("Faith
  `<TEXT_3>`") leaks.
- A **harmless word** (a run of letters or digits outside every private value) is **hidden** when any of its
  characters is hidden.
- The **floor** is today's masker (`core/src/masker.ts`, `maskScreen`) run on each whole screen. Its output is
  placed back on the text by the vault value of each handle, so the score counts exactly what it hid.
- A prediction file has one line per node: `{"id": "<screen>:<node>", "spans": [{"start": 0, "end": 5, "score":
  0.93}]}`. Offsets are Unicode code points (Python's `str` indices), end exclusive. A node with no line hides
  nothing.
- Each prediction file is scored alone and as **floor + model** (the product: the model only adds hiding), at
  `--threshold` (default 0.5) and at **matched over-masking**: the lowest threshold at which the system hides at
  most as many harmless words as the floor (or `--budget` words). For floor + model, the floor's budget means
  "what the model catches without hiding one more harmless word"; pass `--budget` to give it an allowance.
- The word-name column is the common-word-name slice: names made of ordinary words (Rose Hall, Bill Mark, Will
  Young, May Green, ...). `onWordList` marks the values whose every word is on today's common-word list; at the
  freeze only 2 values were (Hope Banks, Summer Lake), because the list is smaller than ordinary English.

For the report's table, `npm run testset:board -- <dir> [--threshold <t>] [--budget <words>]` scores every
`<name>.jsonl` in a directory and prints one markdown table: the floor, then each system alone and as floor +
model, at the fixed threshold and at matched over-masking, with values leaked, common-word names leaked and
harmless words hidden. A `<name>.meta.json` holding `{"size": "4.1 MB"}` next to a file fills its size column.

The floor at the freeze: 22 of 179 values leaked (13 of the 26 common-word names), 81 of 584 harmless words hidden.

## Disjointness

The training data must not hold the test set's values, so a model can't have memorised them:

- No value here comes from a generator (Faker or templates) or a public PII data set. The names are common
  given names and surnames by country written from memory of national name-frequency lists and combined by hand;
  the phone numbers use reserved fiction ranges (UK 07700 900xxx, North American 555-01xx) or invented numbers;
  emails use `example.*` and `.invalid` domains; IBANs and cards are checksum-valid numbers made for this set.
  The lists, with their source names, are in `src/testset/sources.ts`.
- A generator can still produce the same common name by chance, so every training file must pass
  `npm run testset:overlap -- <file>...`, which lists the identifying test values a file holds (full names,
  phones, emails, IBANs, cards, addresses, organisations, longer IDs and secrets; matching ignores case and the
  separators inside numbers) and exits 1 when it finds one. Drop those training examples.

## Freeze

Frozen 2026-11-28 13:50 EET by the masker agent, before any Phase B training, in commit `093bd29` (branch
`eval/l2-testset`). The sha256 of `nodes.jsonl` is
`56c5c57f1520ff050d7540a90e18c323b3d106b73e394e29282940778ebdec6c`; the same value is in
`eval/test/testset.test.ts` (`FROZEN_NODES_SHA256`), so any change after the freeze fails CI until that line is
changed on purpose.
