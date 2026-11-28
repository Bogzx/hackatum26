# B9: a lexicon of the people the phone already knows

Development-only measurement (2026-11-28, r3-prior). Question: if the device kept a local list of the people it
knows (saved contacts, chat partners) and masked them wherever they appear, how many of the floor's leaks would go,
and what would it cost in harmless words and time? $0, no model.

The lexicon goes through core's existing owner-secret path: each name becomes an `OwnerSecret` of kind `name`,
`Vault.setOwnerSecrets` takes the list, and `ownerSpans` (core/src/owner.ts) masks every whole, case-insensitive
occurrence as `NAME`. So these numbers come from the code that would ship, not from a model of it.

## Where the phone knows a name from

`analyze.ts` `SOURCES` gives each named source node of realdev a source (devhard variants reuse the base screen's
node ids):

- **contact**: the stock Contacts app shows the name as a saved contact (`contact-1..3:17`).
- **partner**: a chat's title or a chat-list row, i.e. someone the user talks to (`chat-thread-*:3`,
  `chat-short-1/2:3`, `chat-list:11/16/21`). Counting these assumes the people a user messages are saved contacts.
- **owner**: the owner's own name (device name, the shop's delivery name). The owner vault already handles this
  when the owner has saved their name, so this tier is not part of B9's upside.

Anything else is unknown to the phone: a third party named inside a message or a note, or a name being typed into
a new contact. Each realdev screen, and each devhard variant, counts as its own phone. A lexicon entry is the
person's name without title or relation ("Greta Wolff" of "Dr Greta Wolff", "Ingrid" of "Ingrid (neighbour)"),
because `@ohos.contact`'s `Name` keeps `givenName`/`familyName` apart from `namePrefix`. Taking the whole display
text instead hid 4 extra harmless words on realdev ("Dr", "Mr", "neighbour", "sister"). The **guard** drops an
entry that is a single common word ("Mobile", "Landlord").

## Results

`npx tsx src/people/main.ts realdev ../../hackatum26-devhard/eval/devhard` (devhard: the uncommitted copy in the
eval/devhard worktree, 2026-11-28 18:49; floor on main c5c711a):

**realdev** (234 nodes, 33 screens). Floor leaks by source: partner 1, contact 1, unknown 1 (contact-new-2), not a
person 1 (SENSITIVE).

| system | values leaked | harmless hidden |
|---|---|---|
| floor | 4/76 | 63/571 |
| + contacts | 3/76 | 63/571 |
| + contacts + chat partners | 2/76 | 63/571 |
| + contacts + partners + owner vault | 2/76 | 63/571 |
| stress: 10 names + 18 chrome-like, every screen, no guard | 2/76 | 70/571 |
| stress: same, guarded | 2/76 | 63/571 |

Still leaking with contacts and partners: SENSITIVE "custody hearing" and NAME "Dawn Rivers" (being typed into a new
contact; within a real session the value came from a screen the vault already masked, so stickiness covers it).

**devhard** (4680 nodes, 660 screens: realdev's 33 screens in 20 value variants, so it multiplies templates, not
apps). Floor leaks by source: partner 120, owner 60, contact 40, unknown 100 (chat-short-3 20, contact-new 40,
note 40), not a person 28 (SENSITIVE).

| system | values leaked | harmless hidden |
|---|---|---|
| floor | 348/1520 | 1260/11420 |
| + contacts | 308/1520 | 1260/11420 |
| + contacts + chat partners | 188/1520 | 1260/11420 |
| + contacts + partners + owner vault | 128/1520 | 1260/11420 |
| stress: 200 names + 18 chrome-like, every screen, no guard | 188/1520 | 1400/11420 |
| stress: same, guarded | 188/1520 | 1260/11420 |

The stress rows put every contact and partner name of the set (200 two-word names made of common words on devhard)
on every screen. With the guard they hide no harmless word the floor shows. Every extra word in the unguarded rows
comes from the 18 single-word chrome-like entries ("Contacts", "Mobile", "Default", "Landlord", "Bank").

**Time.** Core's masker on realdev's 33 screens, vault holding n two-word names, best of 5, Node on dev1 (not the
phone):

| lexicon names | ms per screen |
|---|---|
| 0 | 0.53 |
| 100 | 2.79 |
| 500 | 12.66 |
| 2000 | 54.22 |

The cost grows linearly because `ownerSpans` folds each node's text again for every needle. Folding once per node
and looking needles up by their first word would remove most of that; not measured here.

## Tests

`npx vitest run test/people.test.ts` (7 tests). They pin behaviour, not the floor's counts: a known contact or partner
is hidden, titles stay out of entries, the guard drops one-word chrome-like names, realdev's whole phone book hides
no extra harmless word, and the source table only names realdev nodes that hold a name.
