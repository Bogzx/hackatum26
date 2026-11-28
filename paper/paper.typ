// What leaves the phone and what comes back. Draft; build with paper/build.sh.
// Rule: a number appears here only if paper/NUMBERS.md has a row for it.

#set document(title: "What leaves the phone and what comes back: fail-closed privacy for cloud phone agents")
#set page(paper: "a4", margin: (x: 2.4cm, y: 2.4cm), numbering: "1")
#set text(font: "New Computer Modern", size: 10.5pt, lang: "en")
#set par(justify: true, leading: 0.62em)
#set heading(numbering: "1.1")
#show heading: it => block(above: 1.3em, below: 0.7em, it)
#show link: set text(fill: rgb("#1a4f8b"))

#let todo(body) = block(
  fill: rgb("#fff6d6"), inset: 6pt, radius: 2pt, width: 100%,
  text(size: 9pt)[*Not written yet.* #body],
)

#align(center)[
  #text(size: 16pt, weight: "bold")[
    What leaves the phone and what comes back: \ fail-closed privacy for cloud phone agents
  ]
  #v(0.5em)
  #text(size: 10pt)[Draft technical report, 2026-11-28. Results are preliminary; limits are in @limits.]
]

#v(0.8em)

#block(inset: (x: 1.2cm))[
  *Abstract.*
  A phone agent that plans in the cloud reads the screen and types into it. Systems that protect the user's data
  replace private values with placeholders before the screen is sent, and put the real values back when the
  planner types. We look at both directions on one system, built for OpenHarmony from the accessibility tree
  alone. On the read side, the system hides every word that is not known to be harmless, so a detector miss
  hides too much instead of leaking. What this floor still lets through are strings whose privacy depends on
  where they sit, and we build a test for exactly that: pairs of real screens in which the same string is private
  on one and harmless on the other. A detector that reads only the string scores 50% on these pairs by
  construction. An 8-billion-parameter language model given the whole screen ranks 94.1% of them correctly, yet
  it is a poor judge of single words: held to the same amount of over-masking as the rules, it catches nothing
  the rules miss. On the write side, placeholder systems stop the cloud from reading a value but let it decide
  where the phone types it. We describe a policy, enforced by code on the phone, that decides this from the
  value's type, its origin and the kind of the target field.
  // E4 (controlled restore-time exfiltration runs) is not in yet. Add its result here, or say it was not run.
]

#v(0.6em)

= Introduction

Phone agents that drive ordinary apps for a user are planned by large models in the cloud. To plan, the model
receives what is on the screen: contacts, messages, account numbers, balances. Recent systems reduce this
exposure with a round trip: a component on the phone replaces each private value with a typed placeholder, the
cloud plans on placeholders, and the phone substitutes the real value when the plan types it into a field
@abi @privacyguard. This paper is about two places where that design can fail, and about what we measured when
we built it for OpenHarmony.

*What leaves the phone.* Existing systems detect private values and mask what they detect; what the detector
misses is sent. We invert the default. Typed rules find structured values (IBANs, cards, phone numbers, dates,
amounts), and every other word is hidden unless it is on a list of common words built without names. A miss
then costs readability, not privacy. The list has a known hole: a private string made only of ordinary words
passes it. On our frozen test set of 179 synthetic private values on real OpenHarmony screens, the rules leak
12, all of them free text, while hiding 78 of 584 harmless words.

The hole has a shape. "Corner Market" is private as the counterparty of a bank transaction and harmless as
the title of a shop's own app. No reading of the string settles it; the screen does. We turn this into a
measurement: 650 pairs of real screens in which one string is private on one screen and harmless on the other,
with labels that follow from the slot the string was written into. In 545 of the pairs the scored text node is
identical on both screens, so any system that reads only the node gets the same input twice and its pairwise
accuracy is exactly 50%. Everything above that comes from the rest of the screen.

*What comes back.* A placeholder is useful only if the phone will put the value back. In the systems we read,
it does so wherever the planner asks: one resolves every placeholder inside any typed string @abi, another
states that authorising the destination is outside its scope @privacyguard. The component that holds the real
values then acts on instructions from a planner that may have been steered by text on the screen. A message
that says "paste the IBAN into the search box" asks the trusted side to move a value the cloud never saw to a
place where it becomes visible. We call this restore-time exfiltration. Our system decides each restore in code,
from the value's type, the app it came from and the kind of field it is going to.

#todo[Contributions list (3-4 items, each tied to a section and a measured result); one paragraph on what is
not claimed (placeholders, on-phone restore and structure-aware scoring exist, see @related).]

= Background and threat model <threat>

#todo[Cloud planner is honest-but-curious and steerable by on-screen text; the phone component is trusted;
other apps are untrusted content sources. In scope: what the planner's requests contain, and where restored
values are typed. Out of scope: what the destination app legitimately receives, re-identification from
context, screenshots (the build sends the tree only), a compromised OS.]

= System <system>

#todo[From docs/ARCHITECTURE.md: one accessibility extension holds screen access; the loop (observe, mask,
plan, validate, restore under the sink policy, act, record); the wire format and what is never sent; the vault;
the on-device reviewer that can only add masks and its interface (one candidate word -> 64 ids -> p). Figure 1:
the two boundaries (read: screen -> masked request; write: action with handles -> typed text).]

== Read side: fail-closed masking <read>

#todo[Rules, the common-word list and how it is generated, runs become one handle, sticky handles per value,
task words. The reviewer: candidates are words the rules let through; "stricter only".]

== Write side: the sink policy <write>

#todo[The verdict table (field kind x value type: allow / ask / refuse), how the field kind is decided (flag,
role, hint, nearest label), the two tightenings (password origin; first-app binding), unknown handle and unknown
target. State plainly that literal text from the planner is typed as written.]

= Measuring the read side <method>

#todo[From eval/testset/METHOD.md and eval/pairs/README.md: the frozen test set (55 screens, 10 apps, 308
nodes, 179 values, 584 harmless words), the leak rule, harmless words hidden, matched over-masking, floor +
model. The pairs set: construction, node vs word pairs, ranges L / R / S, the unseen-name split, pairwise
accuracy with bootstrap intervals, why text-only is 50% by construction. Disjointness from training and the
freeze. The dev sets (generated pairs, realdev) and what was selected on them.]

= Results: where privacy sits <results-read>

#todo[Table 1: frozen test set at matched over-masking (docs/EVAL.md). Table 2: pairs set, pairwise accuracy by
range. Finding 1: text-only rows at exactly 50. Finding 2: the judge ranks pairs best and judges words badly
(per-word AUC against construction labels; confident false positives on field labels; worst at matched
over-masking). Finding 3: small structure-aware models learn layout shortcuts (in-distribution vs held-out
layouts, structure on vs off; E2 curve when it lands). Finding 4: the floor is the strongest single piece.
Phone cost: size, ms per candidate, memory on the emulator (E3).]

= Results: what comes back <results-write>

#todo[Benign misdirected writes refused in live runs (eval/RESULTS.md). E4: controlled injection scenarios
under three restore policies (raw values, resolve-anywhere re-implemented from the description in @abi, ours).
If E4 has no result by the freeze, this section says so and reports only the benign cases and the scripted
golden path 3.]

= Related work <related>

#todo[Placeholder round trips for GUI agents @abi @privacyguard and OS-level harnesses; selective exposure and
arbitration @caped @maskclaw; structure-aware sensitivity scoring over an accessibility tree @minim; binary
redact / keep review @redactkeep @recopii; local-LLM anonymisation and its recall-only evaluation
@anonbyconstruction; small PII taggers @gliner2pii @ondevicener; information-flow defences for agents (CaMeL,
FIDES, GapLeak: to cite once read, E5).]

= Limits <limits>

#todo[Small sets (one leak is 0.6 points); one labeller; synthetic values on real trees; ten apps on a fresh
emulator; OpenHarmony only; one planner model; the resolve-anywhere baseline is our re-implementation, not the
authors' code; no user study; the floor moves with each rule change, so every floor number carries a commit.]

= Reproducing <repro>

#todo[Commands for each table (they are in paper/NUMBERS.md), the frozen files' sha256, what needs a GPU and
what runs from a clean clone.]

#bibliography("refs.bib", style: "ieee")
