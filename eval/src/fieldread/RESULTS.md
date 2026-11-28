# B10: the field or the container says what the word is

Development-only measurement (2026-11-28, r3-prior), $0, no model. Four read-side rules, each layered on today's
floor through `maskScreenWith`'s `personal` input (which only adds masking). They read role, flags, hint, bounds and
the nearest label (`core/src/fieldkind.ts`), never an app's name or bundle. Core at main 143017f; devhard is the
copy in the eval/devhard worktree at 70e612c (read-only, until #333 merges).

| rule | what it masks |
|---|---|
| `form` | the text of an editable field whose kind (`classifyField`) is name, phone, address, email or IBAN, unless it is the field's placeholder |
| `labelled` | a read-only value whose nearest label (`nearestLabel`, 120 px) is short and has such a kind |
| `clickable-prose` | the floor's name-run rule (2+ title-case words with a common word, not counting a sentence's first word), applied to clickable non-button text of 4+ words, which the floor treats as a control and skips |
| `opening-run` | 2+ title-case words with a common word that open a sentence of 4+ words and are followed by a lower-case word ("Sky Moon says ...") |

## Results

`cd eval && npx tsx src/fieldread/main.ts realdev /home/bogdan/Repo/hackatum26-devhard/eval/devhard`

| rules | realdev leaked | word-names | harmless hidden | devhard leaked | word-names | harmless hidden |
|---|---|---|---|---|---|---|
| floor | 4/76 | 3/7 | 63/571 | 348/1520 | 320/540 | 1260/11420 |
| form | 3/76 | 2/7 | 63/571 | 308/1520 | 280/540 | 1260/11420 |
| labelled | 4/76 | 3/7 | 74/571 | 348/1520 | 320/540 | 1420/11420 |
| clickable-prose | 4/76 | 3/7 | 63/571 | 308/1520 | 280/540 | 1260/11420 |
| opening-run | 4/76 | 3/7 | 68/571 | 288/1520 | 260/540 | 1360/11420 |
| all four | 3/76 | 2/7 | 79/571 | 248/1520 | 220/540 | 1520/11420 |
| **form + clickable-prose** | 3/76 | 2/7 | 63/571 | 268/1520 | 240/540 | 1260/11420 |

- **form** catches every name in a filled name field (realdev "Dawn Rivers", devhard's 40 new-contact names) at zero
  harmless cost.
- **clickable-prose** catches devhard's 40 note titles ("Ask Peace Lake about the spare key") at zero cost. On
  realdev's note titles the names are not common words, so the floor already hides them.
- **labelled fails.** It catches nothing and hides 11 (realdev) / 160 (devhard) harmless words. The label kinds
  are loose for reading: "Device name" and "Model name" read as name labels, "Mobile - Unknown" as a phone label, so
  "Model number", "Default", "All", "Missed", "Recently deleted" get hidden. The shop's delivery name sits under
  "Deliver to", which names no kind. Fixing it means tuning label word lists on these screens.
- **opening-run fails at the zero-harmless budget.** It catches devhard's 20 chat-short-3 names ("Sky Moon says") but
  also hides "Ask" and "Pay" (imperative verbs opening a note), and "Allow Gallery" / "Eclipse Oniro" (an app name
  opening a sentence). Telling a name from a verb that opens a sentence needs word knowledge.
- **train-real** (42 unlabelled screens, `eval/train-real/screens.jsonl`): `form` adds nothing; `clickable-prose` hides
  one more word, "Dr" in "Ask Dr Kowalczyk about the thyroid results" (a title joining the name run).

## Leave-one-app-out

All 16 subsets of the four rules, picked on the other apps at zero extra harmless words (fewest rules on a tie),
scored on the held-out app: **realdev 4 -> 4, devhard 348 -> 348, extra harmless 0.** The rules don't hurt an
unseen app, but none of them can be validated on one: in both sets each working rule fires on a single app (`form`
only in Contacts, `clickable-prose` only in Notes). When that app is held out, the other apps give no evidence for
the rule and the selection falls back to the floor. Also, I designed both rules after looking at devhard's
unknown-tier leak nodes, so the in-set gains are fitted to those templates, not out-of-sample results.

## With B9's lexicon

`npx tsx <scratchpad>/b9b10.ts realdev <devhard>` imports B9's `screenLexicons`/`guarded` from the unmerged
eval/b9-people branch. Leak tiers use B9's source tags:

| system | realdev leaked | harmless | devhard leaked | word-names | harmless | devhard leaks left |
|---|---|---|---|---|---|---|
| floor | 4/76 | 63/571 | 348/1520 | 320/540 | 1260/11420 | partner 120, owner 60, contact 40, unknown 100, SENSITIVE 28 |
| B9 (contacts + partners) | 2/76 | 63/571 | 188/1520 | 160/540 | 1260/11420 | owner 60, unknown 100, SENSITIVE 28 |
| B10 (form + clickable-prose) | 3/76 | 63/571 | 268/1520 | 240/540 | 1260/11420 | partner 120, owner 60, contact 40, chat-short-3 20, SENSITIVE 28 |
| **B9 + B10** | **1/76** | 63/571 | **108/1520** | 80/540 | 1260/11420 | owner 60, chat-short-3 20, SENSITIVE 28 |
| B9 + all four rules | 1/76 | 79/571 | 88/1520 | 60/540 | 1520/11420 | owner 60, SENSITIVE 28 |

What is left after B9 + B10 on devhard: 60 owner names (the shop's delivery name and the device name, which the
owner vault catches once the owner has saved their name), 20 names opening a sentence inside a message, and 28
SENSITIVE phrases ("panic attacks", "custody hearing"). On realdev only "custody hearing" is left.

## Tests

`cd eval && npx vitest run test/fieldread.test.ts`: 7 tests. They pin relations, not floor counts:
- a filled name field is hidden;
- a field of no personal kind is not;
- clickable-prose masks the name but not the opening verb, and never treats a button as prose;
- form + clickable-prose hide no harmless word the floor shows;
- the failure modes of opening-run ("Ask") and labelled (more harmless words) are pinned.
