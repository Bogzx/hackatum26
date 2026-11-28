# Pre-registration: floor + B9 + B10 on the frozen set (round 2026-11-29 02:00 EET)

Written 2026-11-28 by r3-prior, before anyone scored this candidate on `eval/testset` or `eval/pairs`. One score,
once, after masker's R2 gate (orch1, via orch2). The rules are frozen as of this file and will not change.
Frozen commit: **12a6f4b** on eval/b10-fieldread (the four-row CLI; rules unchanged since ed83fa9 and 5d9c63d).

## Read this first

The run prints four rows, each scored on its own:

- **floor+form** is the rule vault is putting into the product.
- **floor+B10** (form + clickable-prose) is the clean test. Its rules read only the screen and use no gold labels.
- **floor+B9+B10** adds the people lexicon, and that lexicon is built from the set's gold NAME labels, as a stand-in
  for the phone's contacts store. It is an upper bound on what a contacts lexicon could catch, not a measured
  result.

## The candidate

| piece | where it is frozen | what it does |
|---|---|---|
| core floor | main **143017f** (the branch base) | today's masker, unchanged |
| B9 people lexicon | rule from eval/b9-people **cc197e1**, run by `people.ts` in **5d9c63d** | known contacts and chat partners as owner secrets of kind `name` (`Vault.setOwnerSecrets` -> `ownerSpans`); one-common-word entries dropped |
| B10 `form` | eval/b10-fieldread **ed83fa9** | the text of an editable field whose `classifyField` kind is name/phone/address/email/IBAN, unless it is the placeholder |
| B10 `clickable-prose` | **ed83fa9** | the floor's name-run rule applied to clickable non-button text of 4+ words |
| automatic lexicon | **5d9c63d** | `people.ts` |
| four-row CLI | **12a6f4b** | `prereg.ts` |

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
floor+form | a1/V | b1/W | h1/H | r1%
floor+B10 | a2/V | b2/W | h2/H | r2%
floor+B9+B10 | a3/V | b3/W | h3/H | r3%
```

With `--leaks`, each row is followed by its leaked values (`TYPE "value" (node id)`). Report all four rows exactly.
Each added rule can only hide more, so `a >= a1 >= a2 >= a3` and `h <= h1 <= h2 <= h3` by construction. The test
for each row is fewer leaks than the floor with zero extra harmless words (`a_k < a` at `h_k = h`). The verdict on
the read-side rules is floor+B10; floor+B9+B10 is reported as the gold-label upper bound.

Dev numbers, which are not predictions for the frozen set (I designed the rules on these leaks):
- realdev: floor 4/76 (word-names 3/7), floor+form 3/76 (2/7), floor+B10 3/76 (2/7), floor+B9+B10 1/76 (0/7);
  harmless 63/571 in every row.
- devhard (70e612c): floor 348/1520 (320/540), floor+form 308/1520 (280/540), floor+B10 268/1520 (240/540),
  floor+B9+B10 108/1520 (80/540); harmless 1260/11420 in every row.
