# Contextual pairs set

**Evaluation only. No training run, data generator, prompt or threshold may be tuned on these files.**

Every leak on the frozen test set (`eval/testset/`) so far is a string whose privacy depends on where it sits:
"Bill Mark" is a person in a chat and a pair of button words elsewhere. This set measures that. Each
pair is one string S on two real screens: private on one, harmless on the other.

In a `node` pair the scored node's text is S on both screens. A system that reads only the node text gets the
same input twice and gives the same score twice, so its pairwise accuracy on node pairs is exactly 50%.
Anything above 50% comes from the screen around the node.

## Files

Same format as the frozen test set, so any runner of that set runs on this one (`ml/baselines/run.py
--testset eval/pairs` reads it unchanged).

- `nodes.jsonl`: a meta line, then one line per scored node (1300: 650 pairs). On top of the test set's
  fields: `pair` (both members share it), `member` (`private` or `harmless`), `pairType` (`node` or `word`),
  `range` (`L`, `R` or `S`, below), `slot`, `cls` (value class), `split` (`seen` or `unseen`), and `target`
  (where S sits in `text`, UTF-16, end exclusive). Private members have one gold span on `target`; harmless
  members have none.
- `screens.jsonl`: one RawScreen per member (1300), as the phone's screen reader produces it, plus `subs`:
  the replacements that made it from its dump in `eval/testset/dumps/`.
- `values.txt`: the 105 values and their class.

Build: `npm run pairs:build` (`src/pairs/`). A test checks the files are exactly what the builder makes.

## How it was built

### Values

The values (`src/pairs/values.ts`) were written for this set on 2026-11-28 by the masker agent (an AI coding agent that also wrote the rules being scored; no person checked them). They are synthetic and checked against
the frozen set's values (no value is shared; single common words like "May" are shared by design). 30
two-word person names made of ordinary words ("Penny Gold", "Hazel Brook"), 30 one-word given names that are
ordinary words ("Hope", "Ivy"; "Mark", "Bill", "Grant", "Chase" also work as button labels), 20 small-business
names ("Golden Bakery"), and an unseen split of 25 names that are ordinary words in other languages ("Lumi",
"Deniz", "Sora", "Vesna Kamen"), so that no English word list holds them. No generator, template or public
data set produced them, and `ml/model/` was never read.

### Carriers

The carriers are real emulator dumps of Oniro's stock apps and our fixture apps. Values replace a real node's
text; no screen shape was built by hand.

### Pairs per value

| Pairs | How | Range |
|---|---|---|
| 2 | a private slot and a harmless slot (table below), decided by a field label | L |
| 2 | the same, decided by the row or the neighbouring texts | R |
| 1 | the note-title flip | S |
| 1 (businesses) | the contact list and a business app's own title | S |
| 1 | the word pair | L |

Slots are rotated by the value's index so each eligible slot is used. Totals: 650 pairs, 545 node (84%) and
105 word; node pairs by range L 210, R 210, S 125; 125 node pairs in the unseen split.

### Slots

`src/pairs/slots.ts`:

| Slot | Member | Range | Where |
|---|---|---|---|
| contact-new | private | L | Contacts, new contact: the Name field |
| sms-to | private | L | Messaging, new message: after "To: " |
| bank-recipient | private | L | Demo Bank, transfer: the Recipient name field |
| bank-review | private | L | Demo Bank, review: after "Recipient name" |
| contact-detail | private | R | Contacts, detail page: a phone number follows |
| chat-row | private | R | Demo Chat, list: time and last message follow |
| chat-title | private | R | Demo Chat, open conversation: its messages follow |
| sms-thread | private | R | Messaging, open thread: number and message follow |
| sms-row | private | R | Messaging, list: time and message follow |
| contact-list | private | S | Contacts, list: only the title "Contacts" says so |
| ringtone | harmless | L | Contacts, detail page: the ringtone's name, label "Ringtone" |
| theme | harmless | L | Settings, Display: a view-mode tile, label "View mode" |
| button | harmless | L | Demo Chat: a button's label (role Button) |
| app-label | harmless | R | Launcher: an app's name among other app names |
| app-header | harmless | S | a business's own app: its name as the title |

### Note-title flip (S)

One note from the stock Notes app (`v2-note-4.json`) whose body is S, on both
screens. Only the title differs: about someone the user deals with ("Babysitter", "Owes me 20 EUR") or a list
of invented names ("Character names", "Shop name ideas"). Every other node is identical, so only the wider
screen can decide it; a test checks the two screens differ in the title node alone.

### Word pair

The private member is a transaction row on the bank's home screen, "Transfer, S" (people) or
"Card payment, S" (businesses); the harmless member is S alone in a harmless slot. The node texts differ, so
text alone can separate them; these pairs are reported apart and are not the primary metric.

## Labelling policy

A string is **private** when it names a person or business the user deals with: a contact, a conversation
partner, a payment counterparty, someone a note is about. It is **harmless** when it names a thing: a button
or menu item, a theme or ringtone, an installed app or a business's own app title, an invented name in a list
of ideas. Labels follow from the slot by construction; nobody judged individual pairs.

## Range policy

The range of a slot is the closest thing on the screen that says which kind it is:

- **L**, the field's own label: an input's hint, a label node next to it ("Recipient name", "To: ",
  "Ringtone", "View mode"), its role (Button), or words in the node's own text ("Transfer, ").
- **R**, the row or the neighbouring texts: no label, but the texts next to it decide (a phone number, a
  message preview and a time, other app names).
- **S**, only the wider screen: the title or nodes further away.

A pair's range is the closer of its two members' ranges, because one decisive member is enough to rank the
pair. Slot ranges are a hand judgement; the table above lets anyone contest one.

## Scorer

`npm run pairs:score -- --pred <name>=<file> [--pred ...] [--dir <dir>] [--threshold <name>=<t>]`

Prediction files have the frozen set's format (`{"id", "spans": [{"start", "end", "score"}]}`, code-point
offsets). The board lists the floor, then each system alone and as floor + model.

- **Instance score** of a member: the lowest, over S's letters and digits, of the highest score of a predicted
  span covering that character (0 if none). In floor + model mode, characters the floor hides count as 1.
  Only S is scored, so a word pair's private member gets no credit for hiding "Transfer".
- **Pairwise accuracy:** the share of pairs where the private member scores higher than the harmless one; a
  tie counts 0.5.
- **Accuracy at the system's threshold:** a pair is right when the private S is fully hidden and the
  harmless S not at all. The threshold is the system's own dev-chosen one: `--threshold`, else `"threshold"`
  in `<name>.meta.json`, else 0.5 (marked "default").
- **95% interval:** bootstrap over pairs, 1000 resamples, fixed seed, 2.5 and 97.5 percentiles.
- Columns: all pairs, node, word, then L, R, S and unseen over node pairs only.

The floor (core's masker today) scores 50.0 on every column: it hides both members of a pair or neither.

## Disjointness

`npm run pairs:overlap -- <training file>...` lists the set's multi-word and unseen values a file holds
(lone English words like "Hope" are in any text, so finding one says nothing). Matching is a case-insensitive
substring, so "Rosa" also matches "Rosario": check hits by hand.

## Freeze

Same rules as the frozen test set: synthetic and labelled, frozen before ml-model's first scored run, a
read-only copy on the GPU pod (`/workspace/shared/pairs/`), opened once per system. Frozen 2026-11-28 by the
masker agent; the sha256 of `nodes.jsonl` is pinned in `eval/test/pairs.test.ts`.

## Limits

- Harmless R slots are few: for people only the launcher's app label, for businesses also an app title.
- S node pairs come from one note screen and, for businesses, the contact list; S is the least varied range.
- Every word pair is range L (its private node names the payment).
- Slot ranges are a hand judgement made per slot, not per pair.
- `screens.jsonl` is about 7 MB because every member carries its full screen.
