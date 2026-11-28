# pii-encode-v3: one PII candidate -> 64 int32 ids

v3 = v2 (merged in #134, core #137) plus a **screen gist** in the 4 slots v2 left free: `g:` up to 2
allow-listed words of the screen title and `gy:` up to 2 rule types present on the screen. Why: on the
contextual-pairs set (`.agents/briefs/v2-hard-pairs.md`) some strings are private or harmless only by the wider
screen ("range S"); v2 had no screen-level signal. Everything else is unchanged from v2. The new name makes a
stale v2 model fail the manifest check instead of reading different ids. `golden/pii-encode-v2.json` stays as it
is until core moves to v3; then it can go.

The input of the on-phone PII reviewer (design D1, and D3 on the same ids). Same model interface as v1
(`ids int32 [1,64]` -> `p float32 [1,2]`, `score = p[1]`), same hash; what changes is the token layout: the model
sees the screen the way the floor masks it, so it never receives a word the floor hides, only that word's shape.

- Executable reference: `ml/model/js/src/encode.ts` (encoder) and `ml/model/js/src/candidates.ts` (screen ->
  candidates). Both import core's own masker pieces (`CommonWords`, `findSpans`, `isLetter`, `isInvisible`,
  `classifyField`, `fieldLabel`), are written in the ArkTS-compatible subset, and are meant to move into core
  as `core/src/pii-encode.ts` (core owns the product copy).
- Golden vectors: `ml/model/golden/pii-encode-v3.json` (60 candidates from three synthetic screens, with the
  candidate, its 64 keys and its 64 ids at vocab 8192, plus raw FNV-1a values). Regenerate with
  `cd ml/model/js && npm run golden`; `npm run ci` checks the committed file. Core's encoder and the phone adapter
  test against the same file; the trainer gets its ids from this code run in Node, so Python never re-implements
  the encoder.

## Constants (go into the manifest `pii.json`)

`encoder: "pii-encode-v3"`, `seqLen: 64`, `vocab: 8192` (16384 is a possible variant; the manifest carries it).
Reserved ids: 0 PAD, 1 CLS, 2 SEP, 3 unused.

## Hash

`id(key) = 4 + fnv1a32(key) % (vocab - 4)`. `fnv1a32` runs over the **UTF-16 code units** of the key:
`h = 2166136261; for each unit u: h = (h ^ u) >>> 0; h = Math.imul(h, 16777619) >>> 0`. Checks:
`fnv1a32("") = 2166136261`, `fnv1a32("a") = 3826002220`, more in the golden file.

## Masked view of a text (`tokenize`)

The same split the floor (`core/src/masker.ts`) makes, in text order:
1. Rule spans from `findSpans(text)` -> one token `y` with the span type (`IBAN`, `CARD`, `EMAIL`, `PHONE`, `URL`,
   `DATE`, `AMOUNT`, `NUM`).
2. Between spans, words as the masker splits them: a run of letters (`isLetter`), with invisible characters
   between letters kept inside the word (`wordEnd`), compared with invisible characters removed.
   - On the allow-list (`CommonWords.has`) -> token `w`, value = the word lowercased (`toLowerCase`).
   - Not on it -> token `u`, value = its **shape**, never the word.
3. Any of the 12 marks `. , : ; ! ? ( ) / & @ #` outside spans -> token `o`, value = the mark. Other
   characters (spaces, `-`, `'`, emoji) give no token.

**Shape** of a word: each character -> `d` (ASCII digit), `X` (`ch !== ch.toLowerCase()`), else `x`; repeats
collapsed; cut at 4 (`Anna` -> `Xx`, `McKay` -> `XxXx`, `iPhone` -> `xXx`).

## Candidates (what core passes to the detector)

One candidate per **`w` token of a node's text** (an allow-listed word outside rule spans: exactly the words
the floor lets through). Nodes with an empty text or the `password` flag give none; hints give none.
Fields, as `PiiCandidate` plus four new ones (**the ask to core**):

| field | value |
|---|---|
| `text`, `nodeText`, `start` | the raw word, the node's whole text, the word's UTF-16 start in it |
| `role` | the node's role |
| `label` | input node (`isInputNode`): `fieldLabel(node, screen)`; any other node: `''` |
| `neighbours` | texts of the 2 text nodes before and the 2 after (non-blank text), in screen node order, leaving out the node's ancestors and descendants |
| **`flags`** (new) | the node's own flags |
| **`parentRole`**, **`parentFlags`** (new) | the parent node's role and flags (`''`, `[]` for a root) |
| **`fieldKind`** (new) | input node: `classifyField(node, screen)`; any other node: `''` |
| **`gist`** (new in v3) | `{title, types}` from `screenGist(screen)`, the same object for every candidate of the screen (below) |

**Screen gist** (`screenGist` in `candidates.ts`):
- `title`: the text of the topmost text node (smallest bounds y1, then x1; tree order when any node has no
  bounds) that is not `clickable`, not `editable`, not `password`, role not `button` (any case), and has no
  `clickable` ancestor. `''` when there is none.
- `types`: the rule span types (`findSpans`) found in the texts of all non-password nodes, kept in this order:
  `IBAN, CARD, AMOUNT, PHONE, EMAIL, DATE, URL, NUM`.

The cap of 48 candidates per screen is core's (unchanged from v1).

## Layout (64 ids; keys before hashing)

```
[CLS]
s:<shape of the candidate>
q:<first | sent | colon | in>        first token of the node / after . ! ? / after : / otherwise
r:<role, lowercased>
f:<flag>                             for clickable, editable, checkable, scrollable (this order, when set)
pr:<parent role, lowercased>         when there is a parent
pf:clickable                         when the parent is clickable
k:<fieldKind>                        when not ''
g:<word>                             the first 2 allow-listed words of gist.title (masked words give nothing)
gy:<type>                            the first 2 of gist.types
[SEP]
node tokens, at most 12 before the candidate, the candidate, at most 9 after:
  candidate  c:<word lowercased>
  others     t:<word> | tu:<shape> | ty:<span type> | to:<mark>
[SEP]
label tokens (no marks), at most 4:  l:<word> | lu:<shape> | ly:<type>
[SEP]
neighbour tokens (no marks), at most 5 per neighbour, the first 4 neighbours:  n:<word> | nu:<shape> | ny:<type>
[PAD] ... to 64
```

The caps add up to at most 64 ids (60 in v2 + 4 gist), so no segment is ever cut by the length. A candidate whose `start` is not
the start of a word in `nodeText` is a typed error (`kind: 'no_word'`), never an encoding.

Example (golden case "Rent" in a reference field, v3):
`[CLS] s:Xx q:first r:textinput f:clickable f:editable pr:root k:message g:recipient gy:NUM [SEP] c:rent t:december [SEP]
l:reference [SEP] nu:Xx nu:Xx n:reference n:überweisung ...`

## What v3 leaves out (vs SYNTHESIS §2)

- The sibling-share bucket `p:` (ablation A3) is not in v2; it was first in the cut order.
- Hints of the node are not tokens (they rarely hold a value; the floor still masks them).
