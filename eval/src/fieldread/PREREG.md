# Pre-registration: floor + B9 + B10 on the frozen set (round 2026-11-29 02:00 EET)

Written 2026-11-28 by r3-prior, before anyone scored this candidate on `eval/testset` or `eval/pairs`. One score,
once, after masker's R2 gate (orch1, via orch2). The rules are frozen as of this file and will not change.

## The candidate

| piece | where it is frozen | what it does |
|---|---|---|
| core floor | main **143017f** (the branch base) | today's masker, unchanged |
| B9 people lexicon | rule from eval/b9-people **cc197e1**, run by `people.ts` in **5d9c63d** | known contacts and chat partners as owner secrets of kind `name` (`Vault.setOwnerSecrets` -> `ownerSpans`); one-common-word entries dropped |
| B10 `form` | eval/b10-fieldread **ed83fa9** | the text of an editable field whose `classifyField` kind is name/phone/address/email/IBAN, unless it is the placeholder |
| B10 `clickable-prose` | **ed83fa9** | the floor's name-run rule applied to clickable non-button text of 4+ words |
| CLI + automatic lexicon | **5d9c63d** | `prereg.ts`, `people.ts` |

Not in the candidate: `labelled` and `opening-run`, which failed on dev (RESULTS.md).

## The people lexicon, built from the set alone

The frozen set has no hand table of sources, so the lexicon of each screen is built by `autoLexicon`
(`people.ts`) from that screen's own nodes, with no hand input:

- A gold `NAME` value counts as known on its screen when its node is a standalone name label: a read-only,
  non-button node of at most 4 words with no digit and no lower-case word outside parentheses ("Sky Bishop",
  "Mr Haddad", "Ingrid (neighbour)").
- The node must also have no field label next to it: no `nearestLabel` of at most 4 words, with no digit and with a
  lower-case word ("Deliver to").
- Entries are the gold values (the name without title or relation). A single common word is dropped.

The gold labels only say which words are a name, as the contacts store knows its entries are people. The layout says
which names the phone knows. Names inside a sentence, typed into a field, or shown under a field label are not
known. On realdev this gives the same 10 names as B9's hand table (test: `fieldread.test.ts`), and the candidate
scores the same as the hand version on realdev and devhard.

## The command

From `eval/` in a checkout of `eval/b10-fieldread` at the PREREG commit, with `npm ci` done:

```
npx tsx src/fieldread/prereg.ts --dir testset [--leaks]
npx tsx src/fieldread/prereg.ts --dir pairs [--leaks]   # only if the pairs folder has nodes.jsonl + screens.jsonl
```

No network and no model. devhard (660 screens) takes about 1 s on dev1.

## Expected output

```
set: <dir>: <N> nodes on <M> screens
system | values leaked | word-names leaked | harmless hidden | rate
floor | a/V | b/W | h/H | r%
floor+B9+B10 | a'/V | b'/W | h'/H | r'%
```

With `--leaks`, each row is followed by its leaked values (`TYPE "value" (node id)`). Report both rows exactly.
The test is `a' < a` at `h' = h`, i.e. fewer leaks with zero extra harmless words.

Dev numbers, which are not predictions for the frozen set (I designed the rules on these leaks):
- realdev: floor 4/76 (word-names 3/7), candidate 1/76 (0/7), harmless 63/571 both.
- devhard (70e612c): floor 348/1520 (320/540), candidate 108/1520 (80/540), harmless 1260/11420 both.
