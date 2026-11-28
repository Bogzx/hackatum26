# B8 results: does chrome recur across an app's screens? (2026-11-28 18:40 EET)

Computed at main 3d751e5 (branch `eval/b8-recurrence` 9fce6d5); floor there: 4/76 values leaked, 63/571 harmless
hidden. $0, no model calls. Candidates: 444 on realdev at this commit, the same count as `scripts/ml/frozen_candidates.ts realdev` (the test compares the two live counts and pins neither).

```
cd eval && npx tsx src/recur/main.ts --model <v10r realdev.jsonl> --draws 20
```

The detector is v10r's realdev predictions (`hackatum26-mlmodel/ml/model/out/rd/v10r-d1-4x128-sd-s2/realdev.jsonl`,
sha256 070a15d1...f9861, same-app). "pos" means the same node text, role and 5x3 position bucket. "distinct"
leaves out earlier screens whose text set overlaps by Jaccard >= 0.5.

| measure | role | text | pos (distinct) |
|---|---|---|---|
| harmless candidates recurring, 1 earlier screen | 21.0% | 6.7% | 4.0% |
| harmless candidates recurring, whole pool | 45.1% | 14.7% | 11.5% |
| private candidates recurring (of 9) | 0 | 0 | 0 |
| unhide + v10r + veto at the floor's budget (values leaked / 76; floor + v10r is 2) | 5 | 1 | 2 |
| chat list -> Jonas thread, private words recurring (unedited dumps) | 12/12 | 12/12 | 0/12 |
| chat list -> Anna thread, private words recurring (unedited dumps) | 7/7 | 7/7 | 0/7 |

Reading: on realdev the private rate is 0 only because realdev writes fresh values into every screen. On one
coherent run, the contact comes back as the thread title and is marked as chrome. The variant that survives that
(pos, distinct) gains nothing at the budget, so it is not worth a core change.

## Setup and assumptions

- **Units.** Word = a run of letters or digits (the scorer's `words()`).
  - Candidate = a word the floor sends to the detector: core's `candidateSet` minus `controlLabels`, in scored
    nodes. That is the same 444 as `scripts/ml/frozen_candidates.ts realdev`, and a test pins it.
  - Labels come from realdev's gold spans: 435 harmless candidates, **9 private** (Penny Lord ×2, custody hearing,
    Café Morgenrot, Grant Mason, Sky Bishop, Dawn Rivers). The floor already hides most private values, so this
    is the whole leak-relevant slice. It is too small to bound anything; the counter-case section carries the
    weight instead.
- **Floor on main 3d751e5:** 4/76 values leaked, **63/571 harmless hidden**. That is the budget here (the
  README's 91 is from a927a06).
- **Rates are per unique node text.** realdev scores each (app, role, text) once, so chrome repeated on a later
  variant isn't scored again. Per-screen chrome counts in a real run would be higher.
- **History (order assumption).** For each realdev screen the pool is:
  - the same app's screens from other dumps, in realdev and train-real;
  - never a variant of its own dump (same layout, other values: reported apart in §5).

  Dump names don't encode task order (crawl-N is a crawl index), so instead of inventing an order I draw k
  screens from the pool at random: 20 seeded draws for k = 1, 2, 3, plus the whole pool, and report the mean.
  4 screens have no pool (Calculator, Gallery, Messaging, Flashlight), 2 have 1-2 screens and 27 have 3+.
- **"distinct screens"** drops pool screens whose text set overlaps the target's by Jaccard ≥ 0.5 (the dedup
  threshold the sets use), so revisiting the same screen doesn't count.
- **Rules** (`recur.ts`), loosest first:
  - `word`: anywhere on the screen;
  - `role`: same role;
  - `parent`: same role and parent role;
  - `text`: same whole node text and role;
  - `pos`: as `text`, in the same bucket of a 5×3 grid;
  - `nb`: as `text`, with at least one equal neighbour text (two before and two after, tree order).
- **Detector** for the at-budget columns: v10r's realdev predictions,
  `hackatum26-mlmodel/ml/model/out/rd/v10r-d1-4x128-sd-s2/realdev.jsonl` (sha256 `070a15d1…f9861`; same-app,
  not LOAO). The veto drops its spans on candidates that recur.
- **Unhide** shows the letter-only words the floor hides when they recur. Digits are never unhidden.

Run: `cd eval && npx tsx src/recur/main.ts --model <v10r realdev.jsonl> --draws 20` (about 2 s, $0).

## 1. P(recurs) by label, realdev

| pool | k | rule | harmless cand. recur | private cand. recur (of 9) | floor-hidden harmless | floor-hidden private |
|---|---|---|---|---|---|---|
| other dumps | 1 | role | 21.0% | 0 | 28.5% | 3.3% |
| other dumps | 1 | text | 6.7% | 0 | 11.7% | 0 |
| other dumps | 1 | pos | 4.4% | 0 | 2.9% | 0 |
| other dumps | 1 | nb | 5.0% | 0 | 9.4% | 0 |
| other dumps | 3 | role | 32.9% | 0 | 47.9% | 5.5% |
| other dumps | 3 | text | 10.3% | 0 | 22.3% | 0 |
| other dumps | 3 | pos | 7.3% | 0 | 7.5% | 0 |
| other dumps | all | role | 45.1% | 0 | 58.3% | 6.2% |
| other dumps | all | text | 14.7% | 0 | 25.0% | 0 |
| other dumps | all | pos | 12.2% | 0 | 12.5% | 0 |
| other dumps | all | nb | 13.6% | 0 | 20.8% | 0 |
| distinct screens | 1 | pos | 4.0% | 0 | 2.9% | 0 |
| distinct screens | all | pos | 11.5% | 0 | 12.5% | 0 |

- The floor-hidden private words that recur are all `EUR` inside amounts (640.00 EUR, 14.04 EUR, ...). The
  digits stay hidden, but the scorer counts any visible letter as a leak.
- **The harmless words that never recur** (whole pool, `text` rule) are mostly words inside messages and
  descriptions: the 19, you 12, to 11, for 8, notifications 5, order 5, allow 4, items 4, ... Recurrence can only
  rescue chrome, and chrome is not where most hidden-harmless words sit.

## 2. At the floor's budget (values leaked / harmless hidden, of 76 / 571; floor 4 / 63)

| pool | k | rule | hide-all + veto | floor + unhide | floor + v10r | floor + v10r + veto | unhide + v10r + veto |
|---|---|---|---|---|---|---|---|
| other dumps | 1 | role | 0 / 401 | 6.2 / 56.1 | 2 / 63 | 2 / 63 | 3.3 / 63 |
| other dumps | 1 | text | 0 / 462 | 4 / 60.2 | 2 / 63 | 2 / 63 | 1.9 / 63 |
| other dumps | 1 | pos | 0 / 471 | 4 / 62.3 | 2 / 63 | 2 / 63 | 2 / 63 |
| other dumps | 3 | text | 0 / 447 | 4 / 57.6 | 2 / 63 | 2 / 63 | 1.1 / 63 |
| other dumps | all | role | 0 / 297 | 8 / 49 | 2 / 63 | 2 / 63 | 5 / 63 |
| other dumps | all | text | 0 / 428 | 4 / 57 | 2 / 63 | 2 / 63 | 1 / 63 |
| other dumps | all | nb | 0 / 433 | 4 / 58 | 2 / 63 | 2 / 63 | 1 / 63 |
| distinct screens | all | pos | 0 / 440 | 4 / 60 | 2 / 63 | 2 / 63 | 2 / 63 |

- "hide-all" (floor + hide every candidate) is 0 / 490. The veto alone never brings that near the budget: at
  best 297 harmless hidden, and that is the `role` rule, which the coherent runs break.
- **The veto on its own never changes v10r at the budget** (2/63 in every row). The gain only comes from
  unhiding floor-hidden chrome, which frees budget: `text` and `nb` reach 1/63 with the whole pool.

## 3. Per app (whole pool, harmless candidates recurring; private 0 everywhere)

| app | screens | harmless recur (role) | harmless recur (text) |
|---|---|---|---|
| App Store | 2 | 78.1% | 54.7% |
| Contacts (+dialer) | 6 | 66.7% | 66.7% |
| Demo Chat | 6 | 60.2% | 4.5% |
| Demo Shop | 5 | 47.9% | 10.4% |
| Notepad | 4 | 30.8% | 7.7% |
| Settings | 3 | 23.6% | 1.8% |
| Permission dialog | 1 | 21.7% | 0% |
| Files | 1 | 14.7% | 5.9% |
| Camera | 1 | 11.1% | 5.6% |

Settings is the app the brief worried about, and there `text` recurrence is 1.8%: every Settings page has its
own rows. Its chrome is per-page, not per-app.

## 4. Counter-cases

**Measured, on the unedited dumps of one run** (`sessions.ts`, synthetic dump-maker values). Each cell is the
private · harmless words on the last screen that recur:

| run | role | text | pos | nb | pos, distinct screens |
|---|---|---|---|---|---|
| chat list -> Jonas thread | 12/12 · 45/59 | 12/12 · 31/59 | 0/12 · 4/59 | 10/12 · 27/59 | 0/12 · 4/59 |
| chat list -> Anna thread | 7/7 · 16/19 | 7/7 · 16/19 | 0/7 · 4/19 | 7/7 · 12/19 | 0/7 · 4/19 |
| shop review -> order placed | 2/2 · 8/17 | 0/2 · 4/17 | 0/2 · 4/17 | 0/2 · 0/17 | 0/2 · 4/17 |
| saved contact, twice | 3/5 · 4/4 | 2/5 · 4/4 | 2/5 · 4/4 | 2/5 · 4/4 | 0/5 · 0/4 |

- **List row -> detail title.** "Jonas Weber" is a list row and then the thread's title: same text, same role
  (`Text`).
- **Message preview = message.** "Hi! Could you order the party food ... Lindenstraße 12, 80331 München, phone
  +49 151 2345 6789" is the list preview and then the thread message. Address and phone recur as the whole node
  text.
- **Same detail page twice.** "Marek Zielinski" is in the same place on both saved-contact dumps. Only the
  distinct-screen gate stops it.
- **train-real shows it too.** The builder wrote the same synthetic landlord message into the list, the thread
  and the photo thread. 43.4% of written-in candidates recur under `text`, against 56.9% of the dumps' own text,
  so `text` barely separates them. `nb` does here (3.6% vs 51.2%), but not on the coherent runs above.

**Not in the data. Synthetic examples, and `pos` + distinct gate would leak each one:**

- **The owner's name in a header on every screen.** "Signed in as Rose Hall" in a mail app's drawer, or "Hi,
  Bill Mark" on a banking home: same text, role and place on distinct screens.
- **A list item that stays put.** A two-pane layout, or a detail sheet over a list where the selected row keeps
  its position and the screen still changes enough to pass the Jaccard gate.
- **A frequent contact pinned at the top of a chat list,** seen from several different screens of the app.

## 5. Same layout, other values (history = the other variants of the same dump)

Harmless candidates recur 53.8% by role and 34.6% by text, pos or nb; private 0/9. This only says that the
builder's value swap changes every value word. It is not evidence about real use.

## 6. If it were built (proposal only; core is orch1's, no core edits made)

The only shape the data supports is a per-app, per-task memory next to the sticky masking in
`core/src/masker.ts`.
- **What it keys and records.** It keys on the app bundle and records (normalised node text, role, 5×3 bucket)
  per screen.
- **When it counts.** An entry counts as chrome only after it has been seen on ≥ 2 earlier screens whose text
  sets each overlap the current one by < 0.5. The memory is cleared at task end.
- **What it may do.** It may only veto a detector's hide on an allow-listed candidate. It never unhides a floor
  hide.

At the budget it buys 0 values on realdev, and it has the owner-name hole, so I recommend against building it.
B3 (variation across siblings within one screen) targets the same chrome and needs no history. The cross-screen
leak above can't happen to it.

## Files

- `eval/src/recur/recur.ts`: occurrences, rules, recurrence, seeded draws.
- `eval/src/recur/measure.ts`: realdev word records, pools, rates, systems (uses the scorer's `atBudget`).
- `eval/src/recur/sessions.ts`: the four coherent runs on the unedited realdev dumps, and their synthetic values.
- `eval/src/recur/main.ts`: prints every table above.
- `eval/test/recur.test.ts`: 4 tests:
  - the candidate count equals the phone's;
  - a stock row label recurs across contact pages;
  - the thread-title counter-case;
  - the distinct-screen gate.
