# Method: the screen-text test set and matched over-masking

This section is written for the technical report. `README.md` next to it is the operating manual (files,
commands); this file describes what is measured and why. Numbers are from the freeze (2026-11-28 13:50 EET,
`nodes.jsonl` sha256 `56c5c57f…dec6c`).

## The question

A masker on the phone decides, for every piece of text on the screen, whether the cloud may see it. It can fail
in two ways: it lets a private value through (a leak), or it hides a harmless word the agent needed to
read (over-masking). A masker can make either number zero by giving up the other: hide everything, or hide
nothing. So we report both, and we compare systems at the same over-masking.

## The test set

### Screens

55 screens from 10 apps, cut from accessibility dumps of the Oniro emulator (360x720) taken on
2026-11-28: the two demo apps (Demo Chat, Demo Bank) and eight stock apps (Contacts with the dialer, Messaging,
Notepad, Settings, the launcher, Gallery, Files, App Store). Each screen keeps the full tree the device's screen
reader produces: role, text, hint, bounds, flags and parent for every node.

### Inserted values

Stock apps on a fresh emulator hold almost no personal data, so we wrote synthetic values
into the text nodes where a real user's data would be: contact names and numbers, chat and SMS bodies and
previews, transfer form fields, the bank's transactions, note titles and bodies, a photo's file name, a folder
name and the device name. An edit replaces one text everywhere on its screen, including the containers whose
text repeats their children's, so the screen stays consistent. A few values typed by the people who made the
dumps were kept and labelled as such.

### What is scored

Only leaf text nodes: a container's text repeats its children's and would count one value
twice. Keyboard keys, the status bar and single characters are left out. A text that repeats in the same app
with the same role is scored once. That leaves 308 nodes: 150 hold at least one private value and 158 hold none.

### Labels

Every scored text carries a label, written per text. Texts an edit wrote are labelled in the edit itself; every
other text is listed either with its private values marked or as harmless, and the build fails on a text in
neither list. The masker agent, an AI coding agent that also wrote the rules being scored, labelled and read all 308 nodes before the freeze; no person checked the labels, and there is no agreement figure. The rules, in
short:

- Private: a person's name (also inside a device, file or folder name), phone, email, IBAN (also with a wrong
  check digit), card, street address, the user's amounts (with the currency written after them), the dates and
  times of the user's own messages, notes, photos, transactions and appointments, birth dates, organisations in
  the user's transactions and messages, IDs (bookings, flights, passports, one-time codes), secrets (passwords,
  PINs, door codes) and sensitive phrases (health, legal, relationship).
- Not private: app chrome and settings, relationship labels the user chose ("Landlord", "Dad"), avatar initials,
  weekday names and relative times ("Today"), a city or country alone, payment references and transaction
  descriptions, and the stock app's sample note texts.

The set holds 179 private values: 54 names, 48 dates and times, 21 amounts, 17 phone numbers, 9 IBANs, 6
organisations, 6 IDs, 5 addresses, 4 secrets, 4 sensitive phrases, 3 emails and 2 card numbers. 26 of the names
form the common-word-name slice: names made of ordinary words (Rose Hall, Bill Mark, May Green), which a
word-list masker lets through. The other texts hold 584 harmless words.

### Disjointness from training

A model can't be credited for values it memorised, so no value comes from a
generator (Faker, templates) or a public PII data set. The names are common given names and surnames by country,
written from memory of national name-frequency lists and combined by hand. Phone numbers use the ranges reserved
for fiction (UK 07700 900xxx, North American 555-01xx) or invented numbers. Emails use `example.*` and `.invalid`
domains. IBANs and card numbers are checksum-valid numbers made for this set. A generator can still produce the
same name by chance, so every training file is checked with `npm run testset:overlap`, which looks for the set's
identifying values (full names, phones, emails, IBANs, cards, addresses, organisations, longer IDs and secrets)
and ignores case and the separators inside numbers. The set was frozen before any training, and the copy on the
training machine is read-only and marked as never to be read by training code.

## Measures

A **word** is a maximal run of letters or digits (Unicode categories L and N). A **harmless word** is a word
that overlaps no private value. Each system's output is turned into a set of hidden character positions per node.

- A private value **leaks** when any of its letters or digits is not hidden. This is strict on purpose: "Faith
  ▒▒▒▒" leaks the given name, and "▒▒▒▒▒▒ & Sons ▒▒▒▒▒▒▒▒" leaks part of the firm. Punctuation and spaces inside
  a value don't count, so an IBAN with its spaces shown is protected.
- A harmless word is **hidden** when any of its characters is hidden.
- We report values leaked out of 179, the same count on the common-word-name slice, and harmless words hidden out
  of 584. Leaks are counted per value occurrence: a name on two screens counts twice.

Text without spaces (Chinese) forms one word per run, so hiding a Chinese phrase counts as one harmless word.

## The floor

The floor is today's masker: the rule and word-list masker in `core/src/masker.ts`. Typed rules hide IBANs,
cards, emails, phone numbers, dates, amounts, URLs and digit runs. Every other word is shown only if it is on a
common-word list, and runs of other words become one `<TEXT_n>` handle. The floor runs on each whole screen
because field kinds and password flags depend on the screen. Its output is text with handles in place of the
hidden pieces. To get hidden positions, the scorer walks the masked text against the raw text: literal text must
match exactly, and each handle covers the shortest piece of the raw text that spells the handle's vault value
(compared ignoring case and separators) and is followed by the next literal. A node that cannot be aligned this
way is an error, not a guess; at the freeze, all 308 align.

At the freeze the floor leaks 22 of 179 values (13 of the 26 common-word names) and hides 81 of 584 harmless
words (13.9%). Its leaks are names made partly or fully of ordinary words, three organisations, three sensitive
phrases, two addresses and the letters of one national insurance number.

## Systems and floor + model

A model under test writes one prediction per node: the spans it would hide, each with a score in [0, 1], with
offsets in Unicode code points. At threshold *t*, the model hides the characters of every span with score ≥ *t*.

A model alone hides only its own spans. Floor + model, the product, hides the union of the floor's positions and
the model's. The model can add hiding but never remove it, which is how the product works: a model answer can
make masking stricter and never unmasks what the rules hid.

## Matched over-masking

Comparing systems at their default thresholds rewards whichever one happens to hide more. We compare them at the
same over-masking instead. For a system *S* and a budget *B* harmless words, the matched operating point is
the lowest threshold at which *S* hides at most *B* harmless words. The candidate thresholds are every distinct
score in the prediction file, plus "none" (the model hides nothing of its own). Hiding only grows as the threshold
falls, so the scorer tries the candidates from the highest down and stops at the first that goes over the budget.
The operating point is the most hiding the budget allows, and so the fewest leaks.

The default budget is the floor's own: 81 harmless words.

For a model alone, this asks how many values it leaks with no more over-masking than today's rules. For floor +
model, the union already hides the floor's 81, so at this budget the model may add only spans that hide no
further harmless word: the result is what the model catches at no cost in readability. A larger budget
(`--budget`) gives the model an allowance, and the table should state it.

The leaderboard (`npm run testset:board`) prints, for each system, model alone and floor + model, each at the
fixed threshold (0.5) and at the matched point, with the threshold chosen.

## Limits

- The values are synthetic and were placed by hand, so their contexts are the ones we thought of. Real users
  write more varied text.
- One labeller and no second annotator, so there is no agreement figure. The rules are written down, and the
  build forces a label on every text.
- 308 nodes and 179 values are small: one leak is 0.6 points. Differences of a few values are within what a
  different choice of screens would move.
- The screens come from a fresh emulator with few apps and little history. Busy real screens (long chat threads,
  a full contact list) are not covered.
- The strict leak rule counts a partly hidden value as fully leaked. That suits privacy, but it does not credit
  a system that hides most of a value.
- The floor changes when the rules change. The test set is frozen, so a floor row always comes with the commit
  of the masker it was scored on.
