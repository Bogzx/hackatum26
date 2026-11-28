// What leaves the phone and what comes back. Draft; build with paper/build.sh.
// Rule: a number appears here only if paper/NUMBERS.md has a row for it.

#set document(title: "What leaves the phone and what comes back: fail-closed privacy for cloud phone agents")
#set page(paper: "a4", margin: (x: 2.4cm, y: 2.4cm), numbering: "1")
#set text(font: "New Computer Modern", size: 10.5pt, lang: "en")
#set par(justify: true, leading: 0.62em)
#set heading(numbering: "1.1")
#show heading: it => block(above: 1.3em, below: 0.7em, it)
#show link: set text(fill: rgb("#1a4f8b"))
#show figure.caption: set text(size: 9.5pt)
#show table: set text(size: 9.5pt)
#show table.cell: set par(justify: false)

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

A phone agent of the kind we study has three parts: a component on the phone that can read the screen and act
on it, a planner in the cloud that receives a description of the screen and answers with one action, and the
apps the user already has. The phone component is ours; the planner is a general language model behind an API;
the apps are unchanged.

*Who is trusted.* The phone's operating system, our component and the phone's owner are trusted. The planner
is not, in two ways. Its operator receives every request, so anything in a request counts as disclosed. And
its output can be steered by text it reads: a chat message, a note or a web page can carry instructions, and a
planner that follows them acts for whoever wrote the text. We therefore treat every action that comes back as
untrusted input. Anyone who can put text on the screen (the sender of a message, the author of a page) is a
possible attacker of this second kind.

*What the system should guarantee.* First, a private value on the screen does not appear in any request to the
planner. Second, a value the phone holds back is typed only into a field that takes that kind of value, or
after the owner has seen the value and the field and agreed.

*What is out of scope.* The app that receives a typed value receives it legitimately; what that app does with
it is outside the system. The words the masker lets through, the names of installed apps, the bundle name of
the app in front and the layout of the screen are sent as they are, and can say what a screen is about. No
pixels are sent. A request holds the accessibility tree and, when the owner switches it on, text the phone
reads from pictures, masked the same way; we did not evaluate that path. Text the planner
writes itself is typed as written: the write-side rule covers values the planner never saw, not values that
leaked on the read side. Taps and scrolls are checked for validity, not for intent, so a planner can still
press a button the user did not ask for. A compromised operating system or a second accessibility service is
not considered.

= System <system>

The system is an agent app for Oniro, an open-source operating system built on OpenHarmony. One component holds screen
access: an accessibility extension inside the agent app. It reads the tree of the window in front (role, text,
hint, bounds, flags and parent of each node, at most 400 nodes), and it performs taps, scrolls and text entry
through the same service. The planner runs behind a gateway on another machine and sees each app only through
what this component sends. The code that decides what is sent and what is typed is platform-free TypeScript
that the phone compiles in; the same code runs in the host tests and in the evaluation.

#let stage(body, fill: white) = box(
  fill: fill, stroke: 0.6pt + rgb("#555555"), radius: 2pt, inset: (x: 4pt, y: 6pt), width: 100%,
  {
    set par(justify: false, leading: 0.5em)
    set text(size: 8.5pt, hyphenate: false)
    align(center, body)
  },
)
#let onphone = rgb("#e6eef7")
#let incloud = rgb("#f4ead9")
#let arr(sym) = align(center + horizon, text(size: 11pt, sym))

#figure(
  grid(
    columns: (1fr, 16pt, 1.2fr, 16pt, 1.2fr, 16pt, 0.8fr),
    row-gutter: 10pt,
    align: horizon,
    stage(fill: onphone)[*Screen* \ accessibility tree, raw text],
    arr[→],
    stage(fill: onphone)[*Mask* \ typed rules, word list, reviewer],
    arr[→],
    stage[*Request* \ structure, harmless words, placeholders],
    arr[→],
    grid.cell(rowspan: 2, stage(fill: incloud)[*Planner* \ in the cloud]),
    stage(fill: onphone)[*Field in an app* \ real value typed],
    arr[←],
    stage(fill: onphone)[*Restore* \ per value: allow, ask the owner, refuse],
    arr[←],
    stage[*Action* \ target node, text with placeholders],
    arr[←],
  ),
  caption: [One step of the agent. Shaded boxes run on the phone. The top row is the read boundary: what the
    planner is sent. The bottom row is the write boundary: where a value the planner never saw is typed. The
    table from placeholders to values stays in the phone's memory and is read only by the restore step.],
) <fig-loop>

One step of the loop (@fig-loop) is: read the screen; mask it; send the masked screen, the task, the list of
installed apps, the history of earlier steps and the list of placeholders to the planner; check the action that
comes back against the screen that was sent (the target must be a node on it, every placeholder must be one the
request listed); for a typing action, decide per value whether it may go into the target field; act; and record
the step. The history that later requests carry holds the planner's own notes, which were written from masked
input, and refusal codes that name placeholders and kinds, never values. A task ends when the planner says it
is done or gives up, after 30 steps, or after three invalid actions in a row.

A placeholder has a type and a number, for example `<IBAN_1>` or `<TEXT_4>`. The table that maps it to the real
value (the vault) lives in memory for one task. Each request lists the placeholders with their type and the app
they were first seen in. The same value always gets the same placeholder, on later screens and in the task
text, so the planner can carry a value from one app to another without reading it.

== Read side: fail-closed masking <read>

The masker decides, for every piece of text on a screen, whether the planner may read it. It has three layers,
and each one can only hide more than the layer before.

*Typed rules.* Patterns with checks find values that have a form: IBANs (country length and the mod-97 check),
card numbers (Luhn), email addresses, links, phone numbers, dates and times, amounts with a currency, codes and
runs of digits. Each match becomes a placeholder of its type. Small numbers that are a quantity, a badge or a
count stay readable, and so do one- and two-digit numbers the user wrote in the task. The whole text of a
password field becomes one placeholder.

*The word list.* Every other word is shown only if it is on a list of common words, and a run of words that
are not on it becomes one `<TEXT_n>` placeholder. This is the default-deny step: a word the system knows
nothing about is hidden. The list is generated, not written by hand. It starts from the 5,000 most frequent
words of English, German and Polish, and drops every word that is the given or family name of at least 1,000
people in Wikidata, every name of a settlement with at least 50,000 inhabitants, and a hand-written list of
sensitive terms (health, religion, politics and similar). It then adds regular English inflections of allowed
words, a short list of interface and banking words ("recipient", "invoice"), and the words of the interface
strings of the 33 stock apps on the emulator, each through the same filters. Words of the task are treated the
same way: an unknown word in the task gets its own placeholder and keeps it wherever a screen shows it, so
"Maria" in the task and "Maria Nowak" in a chat share one.

Two additions close part of the hole a word list leaves. In running text, a run of two or more capitalised
words is hidden even when every word in it is common ("Test Person", "Corner Market"). And a value that was
hidden once stays hidden wherever it appears later in the task.

*The reviewer.* What remains are single common words and labels that are private where they sit. An optional
model on the phone looks at exactly these: each common word the first two layers let through is one candidate,
at most 48 per screen. For a candidate the phone builds a sequence of 64 integer ids and the model returns the
probability that the word is personal. The ids are hashes of short feature strings: the candidate's lowercased
form and its letter shape, its position in the node's text, the node's role and flags, its parent's role, the
kind of field, up to two words of the screen's title and the types of the values the rules found on the screen,
then the words around the candidate in its node, the field's label, and the two text nodes before and the two
after it. A word the masker already hides enters only as its shape ("Xx"), and a typed value only as its type,
so the model never receives a word the floor hides. Its answer is combined
with the rules by union: a word it flags is hidden, and nothing the rules hid is shown again. A build without
the model file masks with the first two layers alone. We call those two layers the floor.

== Write side: the sink policy <write>

When the planner asks to type text that contains placeholders, the phone decides for each one whether its
value may go into the target field. The decision uses three things the planner cannot change: the type of the
value, where it was first seen, and the kind of the target field, which the phone reads from the unmasked
screen.

The kind of a field comes from what the field is before what it says it holds. In order: a field flagged as a
password is a password field; a search control is a search field and a multi-line editor is a message field
whatever their placeholder text says; then keywords in the field's own hint (English, German, Polish); then the
nearest label above the field or to its left, within 120 pixels, unless that node is a button; otherwise the
kind is unknown.

#figure(
  table(
    columns: (auto, auto, auto),
    align: left,
    stroke: none,
    inset: (x: 6pt, y: 3.5pt),
    table.hline(stroke: 0.7pt),
    table.header([*Kind of the target field*], [*Typed without asking*], [*Any other value*]),
    table.hline(stroke: 0.4pt),
    [IBAN], [IBAN], [refused],
    [name], [untyped text, name], [refused],
    [address], [untyped text, address, number], [refused],
    [amount], [amount, number], [refused],
    [email], [email], [refused],
    [phone], [phone], [refused],
    [date], [date], [refused],
    [message, search, password, unknown], [nothing], [the owner is asked],
    table.hline(stroke: 0.7pt),
  ),
  caption: [The sink policy: what happens to a held-back value by the kind of field it is sent to. No field
    kind takes a card number or a link on its own, so those always need the owner.],
) <tab-sink>

@tab-sink gives the verdict. "Asked" means the phone shows the real value and the field's label and waits; no
answer within 120 seconds counts as no. A refusal is shown on the phone, and the planner gets a note with the
placeholder, its type and the field kind. Three rules can turn "typed without asking" into "asked", never the
reverse: a value that was read from a password field; a value that has already been typed into one app and is
now sent to another; and an IBAN read from a picture whose checksum fails. A placeholder the vault does not
know and a target that is not on the screen are refused.

Three properties of this table matter later. Free-text fields are "ask", not "refuse": a user may well want an
IBAN pasted into a chat, so in those fields the protection is the owner's answer. An untyped `<TEXT_n>` goes
into a name or address field without a question, so the policy does not tell one hidden name from another.
And the first app a value is typed into is trusted by the kind of field alone.

= Measuring the read side <method>

A masker fails in two ways: it lets a private value through, or it hides a harmless word the planner needed.
Either number can be made zero by giving up the other, so we report both, and we compare systems at the same
amount of over-masking. We built two frozen sets for this, a test set that counts leaks and a pairs set that
isolates the use of context, and a separate development set for every choice that needed data. All private
values in all three are synthetic.

== The test set

*Screens.* 55 screens from 10 apps, cut from accessibility dumps of the Oniro emulator: our two demo apps (a
chat and a bank) and eight stock apps (Contacts with the dialer, Messaging, Notepad, Settings, the launcher,
Gallery, Files and the App Store). Each screen keeps the whole tree as the phone's screen reader produces it.

*Values.* Stock apps on a fresh emulator hold almost no personal data, so we wrote synthetic values into the
text nodes where a user's data would be: contact names and numbers, message bodies and previews, the fields of
a transfer form, the bank's transactions, note titles and bodies, a photo's file name, a folder name and the
device name. An edit replaces a text everywhere on its screen, so the screen stays consistent.

*What is scored.* Only leaf text nodes, because a container repeats its children's text. Keyboard keys, the
status bar and single characters are left out, and a text that repeats in the same app with the same role is
scored once. That leaves 308 nodes, of which 150 hold at least one private value. One person labelled every
node by hand against written rules; the build fails on a text with no label. Private are names of people (also
inside a device, file or folder name), phone numbers, emails, IBANs, cards, addresses, the user's amounts, the
dates and times of the user's own messages and transactions, organisations in the user's transactions and
messages, identifiers, secrets and sensitive phrases. Not private are the app's own interface, relationship
labels the user chose ("Landlord"), weekday names and relative times, a city or country alone, and payment
references.

The set holds 179 private values: 54 names, 48 dates and times, 21 amounts, 17 phone numbers, 9 IBANs, 6
organisations, 6 identifiers, 5 addresses, 4 secrets, 4 sensitive phrases, 3 emails and 2 card numbers. 79 of
them are free text that no pattern can find, and 26 of the names are made of ordinary words ("Rose Hall",
"Bill Mark"), the case a word list lets through. The other texts hold 584 harmless words.

*Measures.* A word is a maximal run of letters or digits. A private value _leaks_ when any of its letters or
digits stays visible; one visible character is enough, because half a name or half an IBAN can still identify
someone. A harmless word is _hidden_ when any of its characters is hidden. We report values leaked out of 179
and harmless words hidden out of 584.

*Floor plus model.* A system under test writes, for each node, the spans it would hide, each with a score. At
a threshold it hides every span at or above it. Scored alone, a system hides only its own spans. Scored as
floor plus model, the hidden set is the union of the floor's and the model's, which is how the phone combines
them.

*Matched over-masking.* Comparing systems at their default thresholds rewards the one that happens to hide
more. For a budget of $B$ harmless words, a system's matched operating point is the lowest threshold at which
it hides at most $B$ of them, that is, the most hiding the budget allows. The budget is the floor's own count.
For floor plus model the union already spends that budget, so the model is credited only for values it catches
without hiding one more harmless word than the rules do. This is a strict test on purpose: it asks what a
model adds at no cost in readability. The threshold is read off the test set itself, for every system alike,
so a matched point says what a system could do at that budget, not what a threshold fixed in advance would do.

== The pairs set

Every value the floor leaks on the test set is a string whose privacy depends on where it sits. The pairs set
measures that alone. Each pair is one string on two real screens: private on one (a contact, the other side of
a payment, the person a note is about) and harmless on the other (a button, a ringtone, a theme, an app's name,
an invented name in a list of ideas). The labels follow from the slot the string was written into; nobody
judged individual pairs.

The 105 strings were written by hand for this set: 30 two-word names of people made of ordinary words ("Penny
Gold"), 30 one-word given names that are ordinary words ("Hope", "Ivy"), 20 names of small businesses ("Golden
Bakery"), and 25 names that are ordinary words in other languages ("Lumi", "Deniz"), which no English word
list holds; the last group is reported as the _unseen_ split. The carriers are the same emulator dumps as the
test set's; a value replaces the text of a real node, and no screen was drawn by hand.

In a _node pair_ the scored node's text is the string itself on both screens. A system that reads only that
text gets the same input twice and returns the same score twice, so its accuracy on node pairs is exactly 50%
whatever it has learned. Anything above 50% comes from the rest of the screen. In a _word pair_ the private
member sits inside a longer text ("Transfer, Penny Gold"), so text alone can separate the two; word pairs are
reported apart and are not the main measure. There are 650 pairs, 545 node pairs and 105 word pairs.

Each node pair has a _range_, the closest thing on the screen that says which kind the string is: *L*, the
field's own label, hint or role (210 pairs); *R*, the row or the neighbouring texts, such as a phone number or
a message preview next to it (210); *S*, only the wider screen, such as its title (125). In the S pairs built
from a note, the two screens differ in the title node alone.

*Measure.* A system's score for a member is the lowest score it gives any letter or digit of the string.
_Pairwise accuracy_ is the share of pairs in which the private member scores higher than the harmless one,
with a tie counted as half. It is a ranking measure and needs no threshold. Intervals are 95% bootstrap
intervals over pairs (1,000 resamples, fixed seed). Because it ranks, it does not say whether either member
would be masked at a working threshold; the test set answers that.

== Development data, freezing and disjointness

Both sets were frozen before any model was trained or tuned, and a test pins the sha256 of each file. No value
in them comes from a generator or a public data set, and every training file is checked against the sets'
identifying values with a script that ignores case and separators. Thresholds, prompts and model variants were
chosen on development data only: a second hand-labelled set of 234 nodes on 33 other real screens from 13
apps, with 76 private values and 571 harmless words, and pairs produced by the training-data generator. Each
baseline was run once on each frozen set.

== Systems compared

The floor is the masker of @read without the reviewer, scored at a stated commit because it changes when the
rules change. Against it we ran ten existing detectors: the rule detector of PrivacyGuard @privacyguard, two
sizes of GLiNER-PII (the large one is the detector used in @abi), GLiNER2 @gliner2pii, two sizes of the
newmean-pii token classifier, Presidio, DistilBERT-NER, a spaCy transformer pipeline, and a language model
used as a judge (Qwen3-8B, asked per word whether it is personal). Where a system can take context it was run
with three inputs: the node's text alone (_span_), the node with its field label and neighbouring texts
(_label_), and the distinct texts of the whole window (_screen_). Every system keeps all of its entity types;
the scorer counts what is hidden, whatever it was called.

= Results: where privacy sits <results-read>

All numbers in this section were measured with the rules at commit `a6ca133` of the repository. Each
baseline's predictions were produced once on the frozen sets, and the same scorer scored every system.

== The floor

At the freeze the floor leaked 22 of the 179 values and hid 81 of the 584 harmless words. Three changes to the
rules brought it to 12 leaked and 78 hidden: runs of capitalised common words in running text are masked and
stay masked; words and small numbers of the task stay readable; and small numbers that are a quantity or a
count stay readable. Every one of the 12 remaining leaks is free text: 7 names, 3 sensitive phrases, 1
identifier and 1 address, and 7 of the 26 common-word names leak. No IBAN, card, phone number, email, date or
amount leaks. The files of the set did not change after the freeze, but the rules did, and their author could
see which values the scorer reported as leaked. The floor's row therefore describes today's rules on this set;
it is not a held-out estimate.

== What a detector adds to the floor

#figure(
  table(
    columns: (1fr, auto, auto, auto),
    align: (left, right, right, right),
    stroke: none,
    inset: (x: 6pt, y: 3.2pt),
    table.hline(stroke: 0.7pt),
    table.header([*Floor plus*], [*Size*], [*Leaked (179)*], [*Common-word names (26)*]),
    table.hline(stroke: 0.4pt),
    [nothing (the floor alone)], [rules], [12], [7],
    [GLiNER2, label context], [1.23 GB], [6], [3],
    [GLiNER-PII large, label context], [1.76 GB], [8], [4],
    [GLiNER-PII large, span], [1.76 GB], [8], [4],
    [GLiNER2, whole screen], [1.23 GB], [8], [6],
    [GLiNER2, span], [1.23 GB], [9], [5],
    [newmean-pii nano, span], [2.6 MB], [9], [5],
    [newmean-pii nano, whole screen], [2.6 MB], [10], [7],
    [newmean-pii large, span], [20.7 MB], [10], [6],
    [GLiNER-PII edge, label context], [180.7 MB], [11], [6],
    [Qwen3-8B judge, any context], [16.38 GB], [12], [7],
    [hand context rules (R0)], [rules], [12], [7],
    [other systems#super[a]], [0.3--501 MB], [12], [7],
    table.hline(stroke: 0.7pt),
  ),
  caption: [Test set, floor plus model at matched over-masking: each system at the lowest threshold that hides
    no more than the floor's 78 of 584 harmless words. Every leak in the table is a free-text value.
    #super[a] Presidio, the spaCy pipeline, the PrivacyGuard rule detector, DistilBERT-NER, GLiNER-PII edge
    (span, whole screen) and newmean-pii large (whole screen).],
) <tab-matched>

@tab-matched holds each system to the floor's own over-masking. The best one halves the floor's leaks, from 12
to 6, with a 1.23 GB model. A 2.6 MB tagger catches 3 of the 12. The rest, the 8-billion-parameter judge among them,
add nothing: their confident spans also fall on harmless words, so every threshold that
catches one of the 12 goes over the budget. One leak is 0.6 points on this set, and differences of one or two
values between rows are within what another choice of screens would move.

The budget matters. At a fixed threshold of 0.5 the judge with the whole screen, on top of the floor, leaks 0
of 179, and hides 237 of 584 harmless words, three times what the floor hides. GLiNER2 on the node text leaks
3 and hides 100. A set of five hand-written context rules with a name list (R0) gives every hit the same
score, so it has one operating point: on top of the floor it leaks 5 of 179 and none of the 26 common-word
names, and hides 104 harmless words. @tab-r0 compares the strongest detectors at that larger budget.

#figure(
  table(
    columns: (1fr, auto, auto, auto, auto),
    align: (left, right, right, right, right),
    stroke: none,
    inset: (x: 6pt, y: 3.2pt),
    table.hline(stroke: 0.7pt),
    table.header([*Floor plus*], [*Size*], [*Leaked (179)*], [*Names (26)*], [*Hidden (584)*]),
    table.hline(stroke: 0.4pt),
    [hand context rules (R0)], [rules], [5], [0], [104],
    [GLiNER-PII large, whole screen], [1.76 GB], [3], [0], [99],
    [GLiNER-PII large, span], [1.76 GB], [3], [0], [104],
    [GLiNER2, whole screen], [1.23 GB], [3], [1], [103],
    [GLiNER2, span], [1.23 GB], [3], [1], [104],
    table.hline(stroke: 0.7pt),
  ),
  caption: [Test set, floor plus model with a budget of 104 harmless words (26 more than the floor), the one
    operating point the hand rules have. Names are the common-word names; hidden counts harmless words.],
) <tab-r0>

== Does a detector use the screen?

#figure(
  table(
    columns: (1fr, auto, auto, auto, auto, auto, auto, auto),
    align: (left, right, right, right, right, right, right, right),
    stroke: none,
    inset: (x: 4.5pt, y: 3.2pt),
    table.hline(stroke: 0.7pt),
    table.header([*System, input*], [*Size*], [*Node pairs (545)*], [*L*], [*R*], [*S*], [*Unseen*], [*Word pairs*]),
    table.hline(stroke: 0.4pt),
    [Qwen3-8B judge, screen], [16.38 GB], [94.1 [92.3, 96.0]], [93.3], [99.5], [86.4], [92.8], [88.6],
    [newmean-pii nano, screen], [2.6 MB], [84.2 [81.3, 87.3]], [81.9], [99.0], [63.2], [83.2], [4.8],
    [Qwen3-8B judge, label], [16.38 GB], [84.1 [81.4, 86.6]], [84.3], [100.0], [57.2], [85.2], [84.8],
    [newmean-pii large, screen], [20.7 MB], [78.7 [75.4, 82.2]], [95.7], [97.6], [18.4], [74.4], [83.8],
    [GLiNER-PII large, screen], [1.76 GB], [71.7 [68.2, 75.2]], [79.0], [79.5], [46.0], [73.2], [79.5],
    [GLiNER2, screen], [1.23 GB], [65.3 [61.5, 69.1]], [73.1], [68.8], [46.4], [69.2], [29.5],
    [DistilBERT-NER, screen], [260.8 MB], [60.5 [57.6, 63.6]], [51.0], [76.7], [49.2], [56.4], [66.2],
    [Presidio, screen], [445.1 MB], [56.0 [54.3, 57.5]], [54.5], [60.5], [50.8], [54.8], [55.7],
    [PrivacyGuard rules, screen], [0.3 MB], [52.5 [51.7, 53.5]], [56.9], [49.5], [50.0], [50.0], [50.0],
    [hand context rules (R0)], [rules], [51.6 [50.9, 52.3]], [53.3], [50.7], [50.0], [50.0], [50.5],
    [the floor], [rules], [49.8 [49.5, 50.0]], [49.5], [50.0], [50.0], [50.0], [65.2],
    [four systems, span#super[b]], [], [50.0 [50.0, 50.0]], [50.0], [50.0], [50.0], [50.0], [30.5--85.7],
    table.hline(stroke: 0.7pt),
  ),
  caption: [Pairs set, pairwise accuracy in percent, each system alone. Node pairs with the 95% bootstrap
    interval; L, R, S and unseen are node pairs only (210, 210, 125 and 125 pairs); 105 word pairs.
    #super[b] GLiNER-PII, GLiNER2, newmean-pii and the PrivacyGuard rules on the node text alone.],
) <tab-pairs>

@tab-pairs is the pairs set. The four systems that read only the node's text land on exactly 50.0 on node
pairs, with an interval of zero width, as the construction says they must; we read that as a check that the
set and the scorer are right. The floor sits at 49.8: with few exceptions it hides both members of a pair or neither.

Given the whole screen, the 8-billion-parameter judge ranks 94.1% of node pairs correctly, and its score drops
to 84.1 when it is given only the label and the neighbouring texts, with most of the loss in the S pairs
(86.4 to 57.2). The smallest model in the comparison, a 2.6 MB tagger given the screen's texts as one input, is
second at 84.2. It is as good as the judge where the neighbouring row decides (99.0 on R), weaker where only
the wider screen does (63.2 on S), and it fails the word pairs (4.8), where it ranks the bare string above the
same string inside a payment line. Its larger sibling is better on L (95.7) and far below chance on S
(18.4). The detectors with the best leak counts in @tab-matched, GLiNER-PII large and GLiNER2, are in the
middle here (71.7 and 65.3), and below 50 on S.

Read together, the two tables separate two abilities. Ranking the same string higher where it is private is
one; scoring it high enough there, and low enough everywhere else, to act on at a fixed over-masking budget is
another. The judge has the first and, at the floor's budget, not the second. A pairwise score also does not say
whether either member is masked at a threshold: counted that way at 0.5, the best system (newmean-pii large on
the whole screen) gets 49.9% of pairs fully right.

#todo[The trained on-device reviewer on both sets and on the development set; the judge scored per word;
transfer to layouts not seen in training; size, time per candidate and memory on the emulator. These wait for
result files in the repository (see paper/NUMBERS.md, rows marked "run report").]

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

*The sets are small.* The test set has 179 private values; one leak is 0.6 points, and the counts that
separate the best systems differ by two. The test set's counts carry no interval. The pairs set's intervals
cover the choice of pairs, not the choice of slots: its S pairs come from one note screen and, for businesses,
the contact list, and it has few harmless slots decided by a row.

*One labeller, one team.* One person labelled the test set and the development set against written rules,
with no second annotator, so there is no agreement figure. The same team wrote the rules being tested. The
pairs' labels follow from their slots, but which range a slot belongs to is a judgement made per slot.

*Synthetic values on real screens.* The trees are real; every private value was written by us and placed
where we thought a user's data would be. The screens come from ten apps on a fresh emulator with little
history. Long chat threads, full contact lists and third-party apps are not covered.

*The floor row is not held out.* The rules changed after the freeze, and their author saw which values the
scorer reported as leaked. The floor's numbers describe the rules at one commit on this set.

*Matched points are read off the test set.* The threshold that meets the budget is found on the same set that
is scored. This is the same for every system and still favours none over another, but it is not a threshold
anyone could have fixed in advance. Each baseline was run once per set.

*Hidden words are a proxy.* We count harmless words hidden, not what hiding them costs the agent. The only
task-level measurement in the repository is older than the rules scored here: on five payment tasks on a
simulated phone, three runs each, the agent succeeded in 14 of 15 runs with masking on and 13 of 15 with it
off, with one planner model.

*What passes still says something.* Common words, app names and the layout are sent in clear, and they can
reveal what a screen is about even when every value on it is hidden.

*One platform, one emulator.* Everything was measured on the Oniro emulator. Nothing was measured on a
physical phone. The word lists cover English, German and Polish; the pairs set's unseen split adds names from
a few other languages, and nothing else was tested. There was no user study.

#todo[Limits of the trained model and of the write-side measurement, once those sections are written.]

= Reproducing <repro>

The sets, the scorer and the rules are in the repository at #link("https://github.com/Bogzx/hackatum26").
From a clean clone with Node 24, the floor's rows need nothing else:

```
cd eval && npm ci
npm run testset:score -- --types free-text     # the floor on the test set
npm run pairs:score                            # the floor on the pairs set
```

Any other row is scored from that system's prediction files, one JSON line per scored node with the spans it
would hide and their scores:

```
npm run testset:board -- <predictions> --types free-text       # table 2
npm run testset:board -- <predictions> --budget 104            # table 3
npm run pairs:score -- --dir <predictions on eval/pairs>       # table 4
```

Scoring makes no model calls and needs no GPU or network. Producing the baselines' prediction files does need
a GPU (we used one RTX 4090); the pinned environment and the command for each system are in `ml/README.md`.
The frozen files are `eval/testset/nodes.jsonl` (sha256 `56c5c57f…dec6c`) and `eval/pairs/nodes.jsonl`
(`da2d13f5…bf912`); the full hashes are in `docs/EVAL.md` and a test fails if either file changes.
`paper/NUMBERS.md` lists, for every number in this paper, the file or command it comes from.

#todo[The baselines' prediction files are not in the repository yet, so tables 2 to 4 cannot be re-scored from
a clone today. Either they are committed (they are small JSONL files) or this section says where they are.]

#bibliography("refs.bib", style: "ieee")
