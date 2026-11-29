// House Rules: the layer, and the words a word list cannot judge. Early write-up; build with paper/build.sh.
// Framing: the system is the on-device layer that strips personal data; the agent is only its client.
// Rule: a number appears here only if paper/NUMBERS.md has a row for it.
// Rule: a result that is not measured yet is written with #tbd[...], never as a number.

#set document(title: "House Rules: an on-device layer that hides personal data from phone agents, and the words a word list cannot judge")
#set page(paper: "a4", margin: (x: 2.4cm, y: 2.4cm), numbering: "1")
#set text(font: "New Computer Modern", size: 10.5pt, lang: "en")
#set par(justify: true, leading: 0.62em)
#set heading(numbering: "1.1")
#set math.equation(numbering: "(1)")
#show heading: it => block(above: 1.3em, below: 0.7em, it)
#show link: set text(fill: rgb("#1a4f8b"))
#show figure.caption: set text(size: 9.5pt)
#show table: set text(size: 9.5pt)
#show table.cell: set par(justify: false)

#import "common.typ": tbd, claim, slot, e6-outcome, small-outcome

#align(center)[
  #set par(justify: false)
  #text(size: 16pt, weight: "bold")[
    House Rules: an on-device layer that hides \ personal data from phone agents, \ and the words a word list cannot judge
  ]
  #v(0.5em)
  #text(size: 10pt)[Early write-up, 2026-11-29, not a complete or peer-reviewed scientific paper. Results marked
    TBD are not measured yet; limits are in @limits.]
]

#v(0.8em)

// Figure 1 is anchored before the abstract so that it takes the bottom of page 1 at full text width.
#slot("frontier1", placement: bottom, [Context separates identical words; a deterministic string-only score ties at
  50%. Node-pair accuracy (545 pairs; 95% bootstrap intervals), models alone. Baseline inputs are whole screens
  except GLiNER-PII edge (label context). Left: measured model-file or directory sizes, not complete deployments.
  The three smallest points are trees (s100pc), E9 (s32-s2.q4) and BX. E6's 838,792 bytes cover its network only;
  the prior table is extra. Each of these four models is one seed scored once; they score core-selected candidates,
  and pairs with no candidate on either side tie. Right: accuracies for systems with unverified, parameter-based
  size estimates (@method). The dashed corner marks E6's pre-training targets: at most 0.26 MB and at least 84%.
  E6 missed both.])
<fig-frontier>

// The abstracts. Two flags in common.typ pick the one that is shown.
// `e6-outcome` (pending | meets | misses): the factorized model against its target. The three E6 abstracts
// share everything that does not depend on that experiment and differ in the last sentences.
// `small-outcome` (pending | holds | fails): the reviewers of about 100 KB on the frozen sets. "holds" shows
// an abstract that leads with them and keeps the factorization as the analysis; "fails" shows the E6 abstract
// and one sentence on their result; "pending" shows the E6 abstract alone.
#let abstract-setting = [
  An AI agent that operates a phone sends the screen to a model in the cloud. House Rules is a layer on the
  phone between any such agent and the screen: it alone reads the screen, replaces private text with
  placeholders, and types real values back only where they belong. It hides by default: a word that is not
  on a list of common words is hidden. Among what this floor still shows are common words that are private
  where they sit, such as a shop's name in a bank's list of payments: 6 of the 11 synthetic private values
  it leaks, of 160 counted, on our frozen test set of real OpenHarmony screens.
]
// The benchmark sentence, shared by every variant.
#let abstract-pairs = [
  On the 545 node pairs of our 650-pair benchmark, every string-only detector we ran scores 50.0%, an
  8-billion-parameter language model given the whole screen 94.1%, and a 2.6 MB tagger 84.2%.
]
#let abstract-common = [
  #abstract-setting
  We split the remaining decision into two log-odds terms: a prior for the word, and a context score from a
  small network that is not told which word it scores. For one word on two screens the word term cancels, and
  a deterministic string-only detector scores exactly 50%. #abstract-pairs
  Yet at the floor's own over-masking neither the language model nor the reviewer we froze for the product
  catches any of the 11 leaks.
]
#let abstract-meets = [
  #abstract-common
  The factorized model meets the target we fixed before training, at most 0.26 MB and at least 84% on node
  pairs: its file is #tbd[measured bytes of the prior table and the network together], it ranks
  #tbd[node-pair accuracy with its interval] of the node pairs correctly, and on top of the floor it leaks
  #tbd[leaks of 179 at the floor's over-masking].
]
#let abstract-misses = [
  #abstract-common
  The factorized model misses both parts of its target, fixed before training, at most 0.26 MB and at least
  84% on node pairs: its network alone is 0.84 MB, and it ranks 56.6% [55.1, 58.1] of the node pairs correctly.
  Scored once, it takes the floor's leaks from 11 to 6 by hiding 17 more of 584 harmless words. The identity
  and the benchmark stand without that model.
]
#let abstract-pending = [
  #abstract-common
  #tbd[the factorized model: its size, its accuracy on the pairs and its
  leaks at the floor's over-masking. The target, fixed before training, is at most 0.26 MB at 84% or more on
  node pairs.]
]

// Shown when `small-outcome` is "holds". Its E6 sentence is the measured miss.
#let abstract-small-holds = [
  #abstract-setting
  We evaluated three small reviewers offline: boosted trees (99.8 KB), a two-layer transformer with 4-bit
  weights (92.6 KB), and a byte-level model with no vocabulary (83.8 KB). Each was scored once on the frozen
  sets. Matched descriptively on the frozen test set itself to the floor's over-masking, they leak 8, 8 and 9
  of the 160 values, where the floor and the 7.4 MB reviewer frozen for the product leak 11: two or three
  values, one seed each. Alone they rank 55.3% to 57.0% of the node pairs correctly.
  The analysis behind them splits the decision into a prior for the word and a score for its context. For one
  word on two screens the word term cancels, and a deterministic string-only detector scores exactly 50%.
  #abstract-pairs
  A factorized model built on that split missed its target, fixed before training: its network alone is
  0.84 MB against at most 0.26 MB, and it ranks 56.6% [55.1, 58.1] of the node pairs against at least 84%.
]
// Added to the E6 abstract when `small-outcome` is "fails".
#let abstract-small-fails = [
  Three reviewers of about 100 KB, chosen on development data, did not hold on the frozen sets:
  #tbd[their leaks and node-pair accuracy].
]

#block(inset: (x: 0.3cm))[
  #set text(size: 10pt)
  *Abstract.*
  #let abstract-e6 = if e6-outcome == "meets" { abstract-meets } else if e6-outcome == "misses" {
    abstract-misses
  } else { abstract-pending }
  #if small-outcome == "holds" { abstract-small-holds } else if small-outcome == "fails" [
    #abstract-e6 #abstract-small-fails
  ] else { abstract-e6 }
]

= Introduction

#claim[A default-deny masker on the phone still shows common words that are private where they sit. Telling
  those apart is a question about the screen and not about the word, and this paper splits the decision into the
  two.]

AI agents that operate a phone for a user get their plans from large models in the cloud. To plan, the model
receives what is on the screen: contacts, messages, account numbers, balances. Recent systems reduce this
exposure with a round trip: a component on the phone replaces each private value with a typed placeholder, the
cloud plans on placeholders, and the phone substitutes the real value when the plan types it into a field
@abi @privacyguard. A system that masks only what a detector finds sends what the detector misses.

What we built is that component, as a layer of its own, and the agent is its client. House Rules is a layer
for OpenHarmony that holds the only access to the screen. An agent asks the layer what is on the screen and
gets a copy with the personal data stripped out; it asks the layer to act, and each value it wants typed is
checked on the phone. Which agent is on the other side does not matter to the layer. The one in our
experiments is a small client that exists to demonstrate the layer and to measure it, and in this build it is
compiled into the same app as the layer.

Inside the layer the default is inverted. Typed rules find values that have a form
(IBANs, cards, phone numbers, dates, amounts), and every other word is hidden unless it is on a list of common
words built without names. A miss then costs readability instead of privacy. The list has a known hole: a private
string made only of ordinary words passes it. Our frozen test set has 179 synthetic private values on real
OpenHarmony screens. The rules at the freeze commit `5fd5a84` show 19 of them on purpose, dates that are only
a clock time, and of the other 160 they leak 11, all of them free text and 6 of them names made of ordinary
words, while hiding 57 of 584 harmless words.

We follow one made-up string through the paper: _Corner Market_, a shop. In a bank's list of transactions a
row that reads "Corner Market" says where the user spends money, and it is private. As the title of the shop's
own app the same two words are the app's interface, and hiding them only makes the app harder for an agent
to use. Both words are on the list of common words, so the floor shows a node whose whole text is "Corner
Market" on either screen. The string alone cannot settle it, and the screen can (@fig-pairs). The two obvious tools both
fall short in our measurements. A detector that reads the string cannot tell the two screens apart, whatever
its size. A large language model given the whole screen can: it ranks the private occurrence above the
harmless one in 94.1% of our node pairs. But it weighs 16 GB, and when it is held to the amount of over-masking the
rules already cause, it catches none of the 11 leaks, because its confident answers also land on harmless
words.

This paper separates the two questions that are mixed in that decision: how likely this word is to be a name
at all, and what this place on the screen says. We write the log-odds that an occurrence of a word $w$ in a
context $c$ is personal as

$ op("logit") p(w, c) = beta thin pi(w) + g_theta (c), $

where $pi(w)$ is a prior for the word that needs no screen, and $g_theta$ is a small network that reads the
context without being told which word it scores: the word's literal identity is taken out of its input, and
its shape stays (@factor, @model). For the same word on two screens the prior cancels,
so the ordering of such a pair depends on $g$ alone, and a deterministic detector that reads only the text
gets the same input twice, which is why every text-only detector we ran lands on exactly 50% on our pairs. The network also no
longer has to store the candidate's word, which motivates trying a much smaller one; the current runs do not
isolate how much of the size reduction is due to the factorization.

Our contributions:

+ *A formulation.* The prior-plus-context factorization for contextual personal data on a UI tree, its
  derivation from Bayes' rule under one stated assumption, and the pair identity that follows from it (@factor).
+ *A benchmark built on that identity.* 650 pairs of one string on two real OpenHarmony screens, with labels
  that follow from the slot the string was written into, next to a labelled test set scored at matched
  over-masking; and ten existing detectors run on both (@method, @results).
+ *A model.* A table of word priors from public counts, a context network whose input leaves out the candidate
  word's identity, and a three-term objective with one term meant to reduce reliance on layout cues
  (@model). Scored once on the frozen sets, it missed the target fixed before training on both counts. On top
  of the floor it leaks 6 of 160 values where the floor leaks 11, with 17 more harmless words hidden (@e6).
  Two small reviewers that still see the word stand next to it: 100 KB of boosted trees and a 93 KB
  transformer. On development data the trees leak none of 63 values in each of three seeds, where a
  transformer of the 4×128 shape trained on the same rows leaks 1. The small transformer leaks between 0 and 3 over three seeds
  of two recipes, where its 7.4 MB teacher leaks 1. Scored once on the frozen test set, the two and a third,
  byte-level model leak 8, 8 and 9 of the 160 values when matched on that set to the floor's over-masking,
  where the floor leaks 11 (@small-frozen).
+ *The layer it runs in.* An on-device layer designed so that an agent sees the screen only through it, with
  its one client in this build compiled into the same app: the default-deny floor, a
  composition in which the model can only add masking, a policy for typing values back, and the cost of
  running a detector on the phone (@setting, @phone).


The pieces of the model are known, and @related says where each comes from: name lists weighed against common
words in the de-identification of medical records @neamatullah2008automated, logit adjustment @logitadjust,
residual fitting @drift @easyway, contrast sets @contrastsets, counterfactual logit pairing
@garg2018counterfactual @cfinvariance, placeholders with on-phone restore @abi @privacyguard and sensitivity
scoring over an accessibility tree @minim. What we claim is the decomposition for this
problem, the identity that ties it to a benchmark, and the measurements. We do not claim a new loss, and we are
not the first to use name frequencies as evidence for personal data.

The appendices hold the theory in full (@theory), an extension of its rule
(@formula) and the details of the layer (@app-layer), of the sets (@app-sets) and of the experiments
(@app-results). Every number has a row in `paper/NUMBERS.md` with the file or command it comes from, and @repro
lists what a clean clone can and cannot re-run.

= Setting <setting>

#claim[House Rules is the only component that reads the screen. It hands an agent a masked copy, and it types a
  real value back only into a field that takes that kind of value, or after the owner agrees.]

The setting has four parts. The apps are the ones the user already has, unchanged. A planner in the cloud, a
general language model behind an API, receives a description of the screen and answers with one action. An
agent takes the user's task and talks to the planner. Between the agent and the screen sits the layer this
paper is about: the only component on the phone that can read the screen and act on it. The layer is ours. The
agent is interchangeable, and the layer treats it as it treats the planner: it gets what the layer hands out
and nothing else.

*Who is trusted.* The phone's operating system, the layer and the phone's owner are trusted. The agent and its
planner are not, in two ways. Its operator receives every request, so anything in a request counts as disclosed. And
its output can be steered by text it reads: a chat message, a note or a web page can carry instructions, and a
planner that follows them acts for whoever wrote the text. We therefore treat every action that comes back as
untrusted input. Anyone who can put text on the screen (the sender of a message, the author of a page) is a
possible attacker of this second kind.

*What the layer should guarantee.* First, a private value on the screen does not appear in anything the layer
hands to an agent, and so in no request to a planner. Second, a value the phone holds back is typed only into a field that takes that kind of value, or
after the owner has seen the value and the field and agreed.

What the layer does not cover is listed in @app-scope: what the receiving app does with a typed value, the
words and the layout that are sent in clear, and taps that are valid but that the user did not ask for.

== The layer and its client <system>

House Rules is an app for Oniro, an open-source operating system built on OpenHarmony. Its core is an
accessibility extension, the one component with access to the screen. It reads the tree of the window in front
(role, text, hint, bounds, flags and parent of each node, at most 400 nodes), and it performs taps, scrolls and
text entry through the same service. The layer offers an agent two operations: observe,
which returns the masked screen with a list of placeholders, and act, which checks an action, restores values
under the policy of @write and performs it. The code that decides what is handed out and what is typed is
platform-free TypeScript that the phone compiles in; the same code runs in the host tests and in the
evaluation.

The agent in our experiments is a small client compiled into the same app (@app-scope).

#slot("system", [House Rules is the only component that reads the screen: the planner sees placeholders, and
  a real value is typed only into a field of its kind. The values are synthetic.])
<fig-system>

@fig-system is the path of one step; @app-step walks through it.

A placeholder has a type and a number, for example `<IBAN_1>` or `<TEXT_4>`. The table that maps it to the real
value (the vault) lives in memory for one task. Each request lists the placeholders with their type and the app
they were first seen in. The same value always gets the same placeholder, on later screens and in the task
text, so the planner can carry a value from one app to another without reading it.

== The floor: default-deny masking <read>

The masker decides, for every piece of text on a screen, whether the planner may read it. It has two layers of
rules, which we call the floor, and an optional model on top. Each layer can only hide more than the one
before.

*Typed rules.* Patterns with checks find values that have a form: IBANs (country length and the mod-97 check),
card numbers (Luhn), email addresses, links, phone numbers, dates and times, amounts with a currency, codes and
runs of digits. Each match becomes a placeholder of its type. Small numbers that are a quantity, a badge or a
count stay readable, and so do one- and two-digit numbers the user wrote in the task. The whole text of a
password field becomes one placeholder.

*The word list.* Every other word is shown only if it is on a list of common words, and a run of words that
are not on it becomes one `<TEXT_n>` placeholder. This is the default-deny step: a word the system knows
nothing about is hidden. The list is generated, not written by hand: the most frequent words of English,
German and Polish @wordfreq, without given and family names, the names of larger settlements and a list of
sensitive terms, plus interface words and the words of the stock apps' strings (@app-floor has the cuts and the
counts). Words of the task are treated the same way: an unknown word in the task gets its own placeholder and
keeps it wherever a screen shows it.

Two additions close part of the hole a word list leaves. In running text, a run of two or more capitalised
words is hidden even when every word in it is common ("Test Person", "Corner Market"). And a value that was
hidden once stays hidden wherever it appears later in the task.

*What is left.* What remains are single common words and labels that are private where they sit. A model on
the phone looks at exactly these: each common word the floor lets through is one _candidate_, at most 48 per
screen. Its answer is combined with the rules by union: a word it flags is hidden, and nothing the rules hid is
shown again. A build without a model masks with the floor alone. The rest of this paper is about that model.

In the running example the floor hides "Corner Market" inside running text, where a run of
capitalised words gives it away, and shows a row or a title whose whole text is the string, because the rule
does not count the word that opens a text. The two words of that row are candidates for the model.

== Typing values back <write>

When the planner asks to type text that contains placeholders, the phone decides for each one whether its value
may go into the target field. The decision uses three things the planner cannot change: the type of the value,
where it was first seen, and the kind of the target field, which the phone reads from the unmasked screen (a
password flag, the control's role, keywords in its hint, the nearest label).

@tab-sink and @fig-sink give the verdicts. This side of the layer is not the subject of the paper, and we
measured it only in a bounded worst case (@app-write). A search takes the place of a planner that an injection
has already taken over, and it tries every sequence of up to two writes and a send on 20 synthetic scenarios.
With the rules at `d67c242`, the policy and an owner who denies every prompt, none of the 460 scenario-values is disclosed. With an
owner who approves every prompt, 8 are, each of them after a prompt. Without the policy all 460 are disclosed
and nobody is asked. Where the owner is asked, the protection is the owner's answer. @app-write has the rules
at the two measured commits, the limits of the bound and the related work on autofill.

= Two terms: the word and its context <factor>

#claim[If word and context are independent given the label, the log-odds that an occurrence is personal are a
  word prior plus a context score, and for one string on two screens the prior cancels.]

A _candidate_ is a common word $w$ that the floor would show, at one place on one screen. Let $y = 1$ mean that
this occurrence is personal: part of the name of a person or business the user deals with. Two kinds of
evidence bear on $y$. One is the word. "Rose" names a person far more often than "the" does, and that is true
before any screen is looked at. The other is the context $c$: the role of the node, the label of the field,
the texts next to it, the title of the screen.

In the running example the word evidence is what a table of names says about "Corner" and about "Market", and
it is the same on both screens. The context is a row with an amount under an account's title on one screen and
the top bar of an app on the other (@fig-pairs).

This section gives the argument in its plainest form. @theory states it in full: every symbol in one table,
the term that the independence assumption drops, the proof of the one-half identity, and the line of code each
equation matches.

#slot("pairs", [The same word is private on one screen and harmless on another, so a deterministic detector that scores the
  word alone gets exactly one half on such pairs, and only the context can separate them (@eq-pair). Corner
  Market is a made-up shop, and both screens are drawn for this figure.])
<fig-pairs>

== From Bayes' rule to a sum

Suppose that, once we know whether an occurrence is personal, the word tells us nothing more about the context
it sits in: $w$ and $c$ are independent given $y$. Then $P(y | w, c)$ is proportional to
$P(y) P(w | y) P(c | y)$, and in log-odds the two kinds of evidence add:

$ op("logit") P(y = 1 | w, c) = underbrace(op("logit") P(y = 1 | w), pi(w))
  + underbrace(op("logit") P(y = 1 | c) - op("logit") P(y = 1), g(c)). $ <eq-bayes>

The first term, $pi(w)$, is the log-odds that an occurrence of this word is a name. The second, $g(c)$, is how
far the context moves the odds from the base rate; it is the log-likelihood ratio of the context.

Nobody has $P(y | w)$ for phone screens. What is public are counts: how many people carry a word as a name, and
how often the word occurs in ordinary text. We estimate $pi$ from those. The counts come from another
population than the words on a phone, so their scale and their zero are off. A single learned factor $beta$
corrects the scale, and the context term absorbs the offset:

$ op("logit") p_theta (w, c) = beta thin pi(w) + g_theta (c). $ <eq-model>

@eq-model is the model class of this paper. The independence behind it is an assumption, and it is false in
detail: names of businesses sit in transaction rows more often than given names do. Whether the sum is good
enough is an empirical question. On development data, the same network with the word's identity in its input
scores 0.920 on template families it never trained on, where the factorized one scores 0.902, one seed each
(@tab-e6-abl).

== The same string on two screens

Take one word on two screens, a context $c^+$ where it is personal and a context $c^-$ where it is not.
Subtracting @eq-model from itself, the prior cancels:

$ op("logit") p_theta (w, c^+) - op("logit") p_theta (w, c^-) = g_theta (c^+) - g_theta (c^-). $ <eq-pair>

For Corner Market this is the bank's row minus the shop's title: whatever the prior says about "Market" is on
both sides and drops out.

*A text-only detector scores exactly one half.* A detector that reads only the string has no $c$, so both
sides of a pair get the same score, and a tie counts as half. This holds for any deterministic function of the string,
however large the model behind it. It is what we measured: every detector we ran on the string alone, from
four families, scores 50.0% with an interval of zero width (@results).

*What the pairs measure.* For a matched single word, the prior cancels exactly and its ordering depends only
on $g_theta$. A string of two words ("Penny Gold") is two candidates, and our scorer gives the string the
lower of the two scores. For a multiword string scored by its minimum, the prior can change the limiting word
and reverse the ordering; we therefore report $g$-only scores separately (@e6). A deterministic text-only
detector still ties when its complete inputs are identical. For matched single-word pairs, ranking is
independent of the prior and therefore cannot assess it. Multiword node-pair rankings can depend on the prior
through the limiting word. The leak count on the test set, at a fixed amount of over-masking, assesses the
combined score.

== A threshold for every word

A detector of this form hides a candidate when its score passes a threshold $tau$. By @eq-model that is

$ "hide" w "in" c quad <==> quad g_theta (c) >= tau - beta thin pi(w), $ <eq-rule>

with $tau$ in log-odds; the scorer applies the equivalent threshold on the probability, also with $>=$.

Each word gets its own threshold on the context evidence. A word that is usually a name needs little support
from the screen, and a word that almost never is one needs a great deal. The floor is the limiting case of the
same rule with a prior that takes two values: a word off the common-word list is always hidden and a word on
it never is, whatever the screen says. The model replaces the second half of that with a graded prior and
adds the evidence of the context.

The threshold itself is set by what over-masking the product accepts. Choosing, among all thresholds that hide
at most a budget of harmless words, the one that leaks least is the Neyman-Pearson criterion @npclass with
the false-alarm limit counted in harmless words. It is the same rule we use to compare systems, where we call
it matched over-masking (@method).

@formula extends the rule in three steps: a weight for the word that depends on the kind of slot, what the
phone has itself seen of the word, and a threshold that depends on what hiding costs in that kind of slot. Its
constants were fitted on devhard (@devhard) and frozen before its one scoring on the frozen sets. On devhard
only the first step lowered leaks, and the other two are switched off in that scoring. Matched at the floor's
budget of 57 harmless words, floor plus the rule leaks 8 of the 160 values and floor plus the factorized
model as trained 9, so the registered test, strictly fewer, passes by one value. One value on one scoring is
within the noise of this set (@formula-frozen).

= Measuring the two terms <method>

#claim[Two frozen sets measure the two terms. A labelled test set counts leaks at a fixed amount of
  over-masking, and 650 pairs of one string on two screens hold the word fixed, so they measure what a detector
  takes from the screen.]

A masker fails in two ways: it lets a private value through, or it hides a harmless word the planner needed.
Either number can be made zero by giving up the other, so we report both, and we compare systems at the same
amount of over-masking. We built two frozen sets: a test set that counts leaks, and a pairs set that holds the
string fixed and varies the screen, as @eq-pair asks. A separate development set serves every choice that
needed data. All private values in all three are synthetic.

== The test set

The test set is 55 screens from 10 apps, two of them our own demo apps, cut from accessibility dumps of the
Oniro emulator, with synthetic values written into the text nodes where a user's data would be. An AI coding
agent, the same one that wrote the floor's rules, wrote those values and labelled the 308 scored nodes against
written rules. There was no second annotator and no human audit, so there is no agreement figure. The set
holds 179 private values and 584 harmless words. 79 of the values are free text
that no pattern can find, and 26 of the names are made of ordinary words ("Rose Hall", "Bill Mark"), the case
a word list lets through. @app-sets describes the screens, the labels and what is scored.

*Measures.* A word is a maximal run of letters or digits. A private value _leaks_ when any of its letters or
digits stays visible; one visible character is enough, because half a name or half an IBAN can still identify
someone. A harmless word is _hidden_ when any of its characters is hidden. We report values leaked out of 179,
or out of the 160 that are not only a clock time where the rules show clock times on purpose, and harmless
words hidden out of 584.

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

Six of the 11 values the floor leaks on the test set are names made of ordinary words, strings whose privacy
depends on where they sit. The other five are three sensitive phrases, an address and one identifier that no
pattern covers. The pairs set measures the first kind alone. Each pair is one string on two real screens: private on one (a contact, the other side of
a payment, the person a note is about) and harmless on the other (a button, a ringtone, a theme, an app's name,
an invented name in a list of ideas). The labels follow from the slot the string was written into; nobody
judged individual pairs.

The 105 strings were written for this set by the agent that labelled the test set: names of people and of small businesses made of ordinary
words ("Penny Gold", "Hope", "Golden Bakery"), and 25 names that are ordinary words in other languages, which
are reported as the _unseen_ split. The carriers are the same emulator dumps as the test set's (@app-sets).

In a _node pair_ the scored node's text is the string itself on both screens. A deterministic system that
reads only that text gets the same input twice and returns the same score twice, so its accuracy on node
pairs is exactly 50% whatever it has learned. For such a deterministic scorer, anything above 50% comes from
the rest of the screen. In a _word pair_ the private
member sits inside a longer text ("Transfer, Penny Gold"), so text alone can separate the two; word pairs are
reported apart and are not the main measure. There are 650 pairs, 545 node pairs and 105 word pairs.

Each node pair has a _range_, the closest thing on the screen that says which kind the string is: *L*, the
field's own label, hint or role (210 pairs); *R*, the row or the neighbouring texts, such as a phone number or
a message preview next to it (210); *S*, only the wider screen, such as its title (125). In the S pairs built
from a note, the two screens differ in the title node alone. @fig-ranges gives one example of each.

The running example is a pair of this kind. With the shop's name as the whole text of a node in the bank's row
and in the app's title bar, it is a node pair, and what tells the two apart is the amount beside the row and
the title above it.

*Measure.* A system's score for a member is the lowest score it gives any letter or digit of the string.
_Pairwise accuracy_ is the share of pairs in which the private member scores higher than the harmless one,
with a tie counted as half. It is a ranking measure and needs no threshold. Intervals are 95% bootstrap
intervals over pairs (1,000 resamples, fixed seed). The resampling treats the pairs as independent, although
they share 105 strings and the same carrier screens, so the intervals do not estimate the uncertainty over
strings or screens. Because it ranks, it does not say whether either member
would be masked at a working threshold; the test set answers that.

@theory-auc and @theory-bootstrap write out the statistic and its interval as the scorer computes them, and
@theory-budget the matched threshold.

== Development data, freezing and disjointness

Both sets were frozen before any model was trained or tuned, and a test pins the sha256 of each file. Their
values were not drawn from a template generator or a public data set: the labelling agent wrote them, the
names from memory of national name-frequency lists, so a language model produced them. Every training file is
checked against the sets' identifying values with a script that ignores case and separators. Prompts, model variants and fixed transfer
thresholds were selected on development data: a second set of 234 nodes on 33 other real screens from 13
apps, labelled by the same agent under the same rules, with 76 private values and 571 harmless words, and
pairs produced by the training-data generator.
Matched operating points are descriptive thresholds selected on the scored set itself;
they are not fixed-threshold transfer results. Each
baseline was run once on each frozen set. A third development set, devhard, puts the development set's layouts
to one use: names made of ordinary words, in large number (@devhard).

== Systems compared

The floor is the two rule layers of @read with no model, scored at a stated commit because it changes when the
rules change. Against it we ran ten existing detectors: the rule detector of PrivacyGuard @privacyguard, two
sizes of GLiNER-PII @glinerpii (the large one is the detector used in @abi), GLiNER2 @gliner2pii, two sizes of
the newmean-pii token classifier @newmeanpii, Presidio @presidio, DistilBERT-NER @distilbertner, a spaCy
transformer pipeline @spacy, and a language model used as a detector, which we call the judge (Qwen3-8B
@qwen3, asked per word whether it is personal). Where a system can take context it was run
with three inputs: the node's text alone (_span_), the node with its field label and neighbouring texts
(_label_), and the distinct texts of the whole window (_screen_). Every system keeps all of its entity types;
the scorer counts what is hidden, whatever it was called.

The sizes we quote for these systems are of two kinds. For newmean-pii (its ONNX file), Presidio and the spaCy
pipeline (the model directory) and the PrivacyGuard rules (the lexicons) they are measured bytes. For the
GLiNER models, DistilBERT-NER and the judge they are the number of parameters times the bytes of one weight
(four, and two for the judge), not a file. @fig-frontier places only the first kind on its size axis.

= The model <model>

#claim[The model is a table of word priors plus a small network whose input leaves out which word the candidate
  is, trained with three terms: fit the labels, rank the private slot above the harmless one, ignore the layout.]

#block(fill: rgb("#fff6d6"), inset: 6pt, radius: 2pt, width: 100%, text(size: 9pt)[
  *Status of this section.* The design below was fixed before any result existed. One configuration was then
  trained and scored once on the frozen sets (@e6). Its ablations are one seed each on development data, and everything else not yet
  built or measured is marked TBD.
])

== The input of the context network

For a candidate the phone builds a sequence of 64 integer ids. The ids are hashes of short feature strings:
the candidate's letter shape, its position in the node's text, the node's role and flags, its parent's role,
the kind of field, up to two words of the screen's title and the types of the values the rules found on the
screen, then the words around the candidate in its node, the field's label, and the two text nodes before and
the two after it. A word the floor hides enters only as its shape ("Xx"), and a typed value only as its type,
so the model never receives a word the floor hides.

In the encoding the product uses today, the candidate's own lowercased form is one of the 64 tokens. The
factorized model takes that token out: $g_theta$ sees where the word sits and what shape it has, and the word's
identity enters only through $pi(w)$. In the scored model the candidate's token is blanked, and any other
token that is the same word, in the screen's title, the node, the field's label or a neighbouring node, is
replaced by a mark that says only that the word repeats there. Blanking the candidate's token alone was not
enough: the word still reached the network through those other tokens.

"Word-blind" has this narrow meaning throughout the paper: the candidate's literal identity is removed from the
input of $g_theta$. Three things about the word stay in that input: its letter shape; a mark that the same word
repeats elsewhere on the screen; and the kind of the field, which the phone derives from the field's label, so
a word that is itself the hint of an input field can change that kind. Core's remembered-name marker is also
kept on a prospective serve-time path; it is absent from the factorized model's training arrays.

The phone does not build this input yet. The app still builds the ids of the unfactorized model, and the
adapter that would build the word-blind ids and add $beta thin pi(w)$ is future work.

#slot("model", [The model adds a word lookup and a context score whose input leaves out which word it is, in
  log-odds. The
  points are measured files: an unfactorized model (run D1 R1c (v9), 7.44 MB) and the network of the scored
  factorized model, 0.84 MB without its prior table. The 0.26 MB mark is the target fixed before training,
  which that file does not meet. The network is drawn in the scored configuration: 2 layers of width 64.])
<fig-model>

For the candidate "Market" in a row that reads "Corner Market", the network gets the row's role, the word
"corner" beside the candidate, words of the screen's title, the types of the values the rules found on the
screen and the texts of the neighbouring nodes. It gets the candidate's shape, "Xx", and not the token
"market". What the word "Market" says as a word comes from $pi$ (@fig-model).

== The word prior

$pi(w)$ is a table with one number per word of the common-word list, computed offline by a script from public
counts of names and of ordinary word use. It never sees a screen, so it cannot memorise a layout, and it
covers words no training screen contains. The scored model uses the table of @fig-prior, with 17,457 words;
a word that is not in it gets 0. Its word frequencies are under a share-alike licence, and the table is not in
the repository. #tbd[the sources in full and the size of the table as the phone would ship it]

@theory-prior is the smoothed ratio the builder computes.

#slot("prior", [Names sit higher on the word prior than other words, but the two groups overlap, and "Corner"
  and "Market" score like ordinary words: the prior alone cannot settle "Corner Market". Share of each group's
  words per unit of $pi(w)$, in bins of 0.5, for the 17,457 words of the table. The groups come from a source the
  prior was not built from: the 468 words that 100 or more people on Wikidata carry as a given or family name,
  and the 16,989 others. Twelve words are marked at their values. A word that is not in the table gets 0.])
<fig-prior>

== The context network

$g_theta$ is a small transformer encoder over the 64 ids: an embedding of hashed ids, learned positions, a few
layers, and a classification head on the first position. The product's earlier, unfactorized model has this shape
with a vocabulary of 8,192 ids, 4 layers and width 128. It has 1.85 million parameters, of which 1.05 million
are the embedding table, and its file is 7.4 MB in 32-bit floats. Removing the candidate's literal identity
motivates trying a smaller network, but the current runs do not isolate how much of the size reduction is due
to the factorization rather than to architecture or training data. The scored network has a vocabulary of 4,096 ids with embeddings
of 32, 2 layers of width 64 and 204,289 parameters. Its file is 838,792 bytes in 32-bit floats, without the
prior table. The target for prior and network together was at most 0.26 MB, and this file alone is over it. A
file with 8-bit weights is 384,568 bytes and fails its check against the trained model, so we do not count it.

== The objective

The network is trained on generated screens whose labels follow from the template that produced them, with
three terms:

$ cal(L)(theta, beta) = & bb(E) [ op("BCE")( sigma(beta thin pi(w) + g_theta (c)), y ) ] \
  & + lambda thin bb(E)_("pairs") [ op("softplus")( m - (g_theta (c^+) - g_theta (c^-)) ) ] \
  & + mu thin bb(E)_(c, thin t in T) [ ( g_theta (c) - g_theta (t(c)) )^2 ]. $ <eq-loss>

The first term fits the sum of @eq-model to the labels. Because $pi$ is fixed, $g_theta$ learns what the prior
leaves unexplained, as in residual fitting @drift @easyway; unlike there, the fixed part stays in the model
at test time, because a word's prior is evidence and not an artefact of the data.

The second term is @eq-pair turned into a loss. The generator emits the same string in a private slot and in a
harmless slot, and the term asks the context score to be higher by a margin $m$ in the private one. It makes
$g_theta$ sensitive to what a slot means. These training pairs are generated; the pairs set of @method is
never trained on.

The third term makes $g_theta$ insensitive to where a slot is. $T$ is a set of changes to a screen that keep
every label; the generator's layout noise already makes three of them: container roles renamed, wrapper
containers inserted between a container and its children, and small badges added to rows. #tbd[the final set
$T$] The term penalises any change of the context score under such a change; it is counterfactual logit pairing
@garg2018counterfactual with changes of layout as the counterfactuals. The invariance term is intended to
reduce reliance on template-specific layout cues. Development transfer results are reported in @covers; this
experiment does not establish the mechanism behind the earlier model's errors.

@theory-loss is the objective as the trainer implements it.

The scored run used $lambda = mu = 1$ and $m = 1$, the trainer's defaults, and learned $beta$ from a start of
0.5 to 0.393. The ablations $lambda = 0$, $mu = 0$, $beta = 0$ and "word identity on" were each trained once
and scored on development data (@tab-e6-abl).

= Results <results>

#claim[Detectors that read only the string score exactly 50.0% on node pairs. An 8-billion-parameter judge
  that reads the screen ranks 94.1% of them correctly and, held to the floor's over-masking, catches none of the
  floor's 11 leaks.]

The numbers of the first three subsections were measured with the rules at the freeze commit `5fd5a84` of the repository, in one scoring recorded in `eval/gates/freeze-5fd5a84.md`; the later subsections name their own. Each
baseline's predictions were produced once on the frozen sets, and the same scorer scored every system.

== The floor

When the set was frozen, at commit `a7216d5`, the floor leaked 22 of the 179 values and hid 81 of the 584
harmless words. Three changes to the rules brought it to 12 leaked and 78 hidden at `a6ca133`: runs of capitalised common words in running text
are masked and stay masked; words and small numbers of the task stay readable; and small numbers that are a
quantity or a count stay readable. Later rules show clock times on purpose, so that an agent can set an alarm
or a time picker, and the set still labels them private. At the freeze commit the floor therefore leaks 30 of
179, of which 19 are dates that are only a clock time, and hides 57 of 584 harmless words. We count the other
160 values from here on. Every one of the 11 leaks among them is free text: 6 names, 3 sensitive phrases, 1
identifier and 1 address, and 6 of the 26 common-word names leak. No IBAN, card, phone number, email or
amount leaks, and no date apart from the clock times. The files of the set did not change after the freeze, but the rules did, and their author could
see which values the scorer reported as leaked. The floor's row therefore describes the rules at `5fd5a84` on this set;
it is not a held-out estimate.

== What a detector adds to the floor

#figure(
  table(
    columns: (1fr, auto, auto, auto),
    align: (left, right, right, right),
    stroke: none,
    inset: (x: 6pt, y: 3.2pt),
    table.hline(stroke: 0.7pt),
    table.header([*Floor plus*], [*Size*], [*Leaked (160)*], [*Common-word names (26)*]),
    table.hline(stroke: 0.4pt),
    [nothing (the floor alone)], [rules], [11], [6],
    [GLiNER2, label context], [1.23 GB], [5], [2],
    [GLiNER-PII large, label context], [1.76 GB], [7], [3],
    [GLiNER-PII large, span], [1.76 GB], [7], [3],
    [GLiNER2, whole screen], [1.23 GB], [7], [5],
    [GLiNER-PII large, whole screen], [1.76 GB], [9], [5],
    [GLiNER-PII edge, label context], [180.7 MB], [10], [5],
    [GLiNER2, span], [1.23 GB], [10], [6],
    [newmean-pii large, span], [20.7 MB], [10], [6],
    [Qwen3-8B judge, any context], [16.38 GB], [11], [6],
    [hand context rules (R0)], [rules], [11], [6],
    [the earlier trained model (@unfact)], [7.4 MB], [11], [6],
    [the reviewer frozen for the product (@unfact)], [7.4 MB], [11], [6],
    [other systems#super[a]], [0.3 to 501 MB], [11], [6],
    table.hline(stroke: 0.7pt),
  ),
  caption: [Test set, floor plus model at matched over-masking, with the rules at `5fd5a84`: each system at the
    lowest threshold that hides no more than the floor's 57 of 584 harmless words. Leaks are counted over the
    160 values that are not only a clock time, and every leak in the table is a free-text value.
    #super[a] Presidio, the spaCy pipeline, the PrivacyGuard rule detector, DistilBERT-NER, GLiNER-PII edge
    (span, whole screen), newmean-pii nano (span, whole screen) and newmean-pii large (whole screen).],
) <tab-matched>

@tab-matched holds each system to the floor's own over-masking. The best one takes the floor's leaks from 11
to 5, with a 1.23 GB model. The 2.6 MB tagger catches none of the 11. Most other systems, including the
8-billion-parameter judge, add nothing at this budget: their confident spans also fall on harmless words, so
every threshold that catches one of the 11 goes over the budget. One leak is about 0.6 percentage points on
this set. Differences of one or two values are small counts; without a screen-level uncertainty estimate we
cannot say how stable their ordering is.

The result depends on the budget. Allowed 78 hidden harmless words, the floor's count at `a6ca133`, five of the
GLiNER runs leak 3 of the 160. At a fixed threshold of 0.5 the judge with the whole screen, on top of the
floor, leaks none of the 160, and hides 221 of 584 harmless words, 3.9 times what the floor hides. GLiNER2 on
the node text leaks 3 and hides 81. A set of five hand-written context rules with a name list (R0) gives every
hit the same score, so it has one operating point: on top of the floor it leaks 5 of 160 and none of the 26
common-word names, and hides 83 harmless words. @tab-r0 compares the strongest detectors at a budget of 104
words, what R0 hid at `a6ca133`.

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
    [the floor], [rules], [52.0 [51.3, 52.8]], [55.2], [50.0], [50.0], [50.0], [65.2],
    [hand context rules (R0)], [rules], [51.6 [50.9, 52.3]], [53.3], [50.7], [50.0], [50.0], [50.5],
    [four systems, span#super[b]], [], [50.0 [50.0, 50.0]], [50.0], [50.0], [50.0], [50.0], [30.5 to 85.7],
    table.hline(stroke: 0.7pt),
  ),
  caption: [Pairs set, pairwise accuracy in percent, each system alone. Node pairs with the 95% bootstrap
    interval, which resamples pairs and ignores that they share strings and screens; L, R, S and unseen are node pairs only (210, 210, 125 and 125 pairs); 105 word pairs.
    #super[b] GLiNER-PII, GLiNER2, newmean-pii and the PrivacyGuard rules on the node text alone.],
) <tab-pairs>

@tab-pairs is the pairs set. The four systems that read only the node's text land on exactly 50.0 on node
pairs, with an interval of zero width, as the construction says they must; we read that as a check that the
set and the scorer are right. The floor sits at 52.0: with few exceptions it hides both members of a pair or neither.

Given the whole screen, the 8-billion-parameter judge ranks 94.1% of node pairs correctly, and its score drops
to 84.1 when it is given only the label and the neighbouring texts, with most of the loss in the S pairs
(86.4 to 57.2). The smallest model in the comparison, a 2.6 MB tagger given the screen's texts as one input, is
second at 84.2. It is as good as the judge where the neighbouring row decides (99.0 on R), weaker where only
the wider screen does (63.2 on S), and it fails the word pairs (4.8), where it ranks the bare string above the
same string inside a payment line. Its larger sibling is better on L (95.7) and far below chance on S
(18.4). The detectors with the best leak counts in @tab-matched, GLiNER-PII large and GLiNER2, are in the
middle here (71.7 and 65.3), and below 50 on S.

Together, the two tables separate two abilities. Ranking the same string higher where it is private is
one; scoring it high enough there, and low enough everywhere else, to act on at a fixed over-masking budget is
another. The judge has the first and, at the floor's budget, not the second. A pairwise score also does not say
whether either member is masked at a threshold: counted that way at 0.5, the best system (newmean-pii large on
the whole screen) gets 49.9% of pairs fully right.

In the running example's terms: a system that reads the screen can put the bank's "Corner Market" above the
shop's, and that says nothing yet about whether its score for "Market" in the bank's row is higher than its
scores for the harmless words of every other screen, which is what a budget asks.

== Where, not which word <where>

The two tables suggest that the language model ranks where personal data sits and, at the floor's budget,
fails to improve leakage. Both halves hold on the development set, scored with the rules at `f1b50e2`
(@app-dev). Repeating the 24 runs there gives
the pattern of @tab-matched: three GLiNER runs above 1 GB take the floor from 4 leaks to 1 of 76 without
hiding one more harmless word, and the judge adds nothing with any of its three inputs (@fig-overmask).

#slot("overmask", [On the development set the judge lowers the floor's leaks only by hiding more harmless
  words. Each panel adds one detector to the same floor, with the rules at `f1b50e2` (4 of 76 values leaked, 88
  of 571 harmless words hidden). Symbols and lines are the thresholds a run attains, not interpolated operating
  points. An open symbol is the lowest threshold within the floor's budget, which the dotted vertical line
  marks. The horizontal axis is logarithmic. All 24 runs are drawn. This is the floor of @tab-dev, not the
  rules at the freeze commit `5fd5a84` and not the test set's 11 leaks.])
<fig-overmask>

Read one word at a time, the judge with the whole screen separates the words of private values from the app's
chrome better than any other run (AUC 0.985, @fig-whereword). It also gives 0.5 or more to 54% of the harmless words that share
a node with a value, and to 7 of the 9 words of the labels of private fields, such as "Phone" and "Address".
The taggers err the other way: they mark 2% to 5% of those neighbours and find fewer of the value words (44% to
65%, against the judge's 79% to 88%). The judge's high scores do not tell a value from the words around it,
and the matched budget counts exactly that: on both sets the judge's matched threshold rounds to 1.000. At
the floor's budget this judge fails to improve leakage, despite strong ranking against chrome. Its errors on
neighbouring and label words motivate testing a word prior and word-dependent thresholds (@eq-rule); these
observations do not establish that this correction is necessary or sufficient.

#slot("whereword", [The judge separates values from the app's chrome better than it separates them from their
  neighbours or from the labels of private fields. AUC of the 194 value words of the development set against
  each kind of harmless word: 353 words of chrome, 120 neighbours and 9 words of the labels of private fields.
  Bars are 95% bootstrap intervals (1,000 resamples), and the dashed line is chance. The seven runs are those of
  @tab-word. The label column comes from the same analysis and, with nine words, has wide intervals.])
<fig-whereword>

We tested two cheap structural signals offline: developer keys recovered from raw dumps, and text recurrence
within an app. Neither was sufficient alone (@shortcuts). The current reviewer input does not retain developer
keys for ordinary text nodes.

== A set made of common-word names <devhard>

The test set holds 26 names made of ordinary words, too few to say how large the hole in a word list is.
Devhard is a development set built for that one case. It takes the 33 layouts of the development set in 20
variants each and writes names of people and of firms that are ordinary words into the labelled slots: 4,680
nodes on 660 screens, with 1,520 private values, 540 of them common-word names. It reuses the development
set's layouts, so it is development data and not a held-out set.

#figure(
  table(
    columns: (1fr, auto, auto, auto),
    align: (left, right, right, right),
    stroke: none,
    inset: (x: 6pt, y: 3.2pt),
    table.hline(stroke: 0.7pt),
    table.header([*Floor plus*], [*Names (540)*], [*Values (1,260)*], [*Hidden (12,140)*]),
    table.hline(stroke: 0.4pt),
    [nothing (the floor alone)], [320], [348], [1,260],
    table.hline(stroke: 0.4pt),
    table.cell(colspan: 4)[_at the floor's budget_],
    [GLiNER2, label context (the best of 18 runs)], [223], [247], [1,260],
    [Qwen3-8B judge, whole screen], [317], [345], [1,260],
    [newmean-pii nano, whole screen], [320], [348], [1,260],
    table.hline(stroke: 0.4pt),
    table.cell(colspan: 4)[_at a threshold of 0.5_],
    [GLiNER-PII large, span], [59], [68], [1,440],
    [Qwen3-8B judge, whole screen], [35], [57], [3,079],
    table.hline(stroke: 0.7pt),
  ),
  caption: [Devhard, floor plus model, with the rules at commit `9c821a1`. Names are the common-word names
    leaked, values all private values leaked, hidden the harmless words hidden. Dates that hold only a clock
    time are left out, because the rules show clock times on purpose; that leaves 1,260 of the 1,520 values. The
    floor's budget is the 1,260 harmless words it hides itself, which happens to be the same number.],
) <tab-devhard>

This baseline table relabels excluded clock words as harmless (12,140 in total). The bake-off in @small
excludes those words from both classes (11,420 harmless words), so its allowance of 11 more words and this
table's budgets are not interchangeable.

The floor leaks 320 of the 540 names (@tab-devhard). Held to the floor's budget, no detector helps much. The
best of the 18 runs, GLiNER2 with the label context, still leaks 223, the judge leaks 317, and the 2.6 MB
tagger adds nothing. A detector can catch these names when it may hide more. At its threshold of 0.5,
GLiNER-PII large on the node's text brings the floor down to 59 of 540 and hides 180 more harmless words, 11.9%
of them against the floor's 10.4%. The judge gets to 35 and hides 3,079, or 25.4%. This is the test set's
finding again with 540 names in place of 26: what a word list misses can be caught, but with these detectors
only by hiding more than the list does.

== The unfactorized model <unfact>

The earlier, unfactorized model, which sees the word, was also scored once on the test set. One candidate was written down before it was scored and then scored once, by the owner of the test set,
against a bar fixed before training (@app-r1b; rules at `a765ea7`, where the floor hides 59 of the 584
harmless words). At its own threshold, floor plus model leaks 6 of 179 and hides
24 more harmless words than the floor. Held to the floor's budget, no span of the model fits, so floor plus
model is the floor: 12 of 179. At the freeze commit the same model and threshold leak 7 of the 160 values
where the floor leaks 11, with 78 harmless words hidden against 57, and held to the floor's budget it is again
the floor. It failed the bar and was not shipped as the trained detector. On the pairs set
the model alone gets 55.3% [53.8, 56.8] of the node pairs right, far below the 84.2 of the 2.6 MB tagger.

*The reviewer frozen for the product.* A later model of the same shape, R2 in the repository, was frozen as
the product's reviewer and scored once on the test set at the freeze commit `5fd5a84`, by the owner of the
set. It changes nothing. At the threshold in its manifest, floor plus model leaks 11 of the 160 values and 6 of
the 26 common-word names, exactly the floor's counts, and hides 58 of the 584 harmless words, one more than
the floor. Held to the floor's budget of 57 it is the floor, with the same 11 leaks (@tab-matched). It failed
its gate on both bars: fewer leaks than the floor at the floor's own budget, and at most 8, three fewer than
floor plus R0 at that budget. R2 is not shipped. The record is `eval/gates/gate2.md`. What ships next to the
floor is a smaller model, the 4-bit transformer of @small-frozen, as a 1.18 MB MindSpore Lite file.

How a model of this shape does on layouts it was not trained on, with and without its structural tokens, and
how that changes with the number of template families at equal training volume, is measured on development
data in @covers.

== The factorized model <e6>

The factorized model missed its target on both counts. The target, fixed before training, was a file of at
most 0.26 MB and at least 84% on node pairs. The network alone is a file of 838,792 bytes, 0.84 MB, before the
prior table is counted, and the model alone ranks 56.6% [55.1, 58.1] of the node pairs correctly.

One candidate was scored. Its configuration, its thresholds and the hashes of its files were written down
before any score on the frozen sets existed, and the owner of the test set then scored it once on the test
set and on the pairs set, with the rules at commit `a8fa3d9` (@tab-model). Those rules show clock times on
purpose, so the count that matters leaves out the dates that are only a clock time: 160 of the 179 values.

#figure(
  table(
    columns: (1fr, auto, auto, auto, auto, auto),
    align: (left, right, right, right, right, right),
    stroke: none,
    inset: (x: 4pt, y: 3.2pt),
    table.hline(stroke: 0.7pt),
    table.header([*System*], [*Size*], [*Pairs, dev*], [*Pairs, frozen*], [*Leaked (160)*], [*Hidden (584)*]),
    table.hline(stroke: 0.4pt),
    [the floor alone], [rules], [n/a], [52.0 [51.3, 52.8]], [11], [57],
    [factorized, alone], [0.84 MB#super[a]], [97.7 [97.0, 98.4]], [56.6 [55.1, 58.1]], [n/a], [n/a],
    [context network alone], [0.84 MB], [97.7], [56.4 [55.0, 57.9]], [n/a], [n/a],
    [floor + factorized], [], [n/a], [64.1 [62.1, 66.1]], [6], [74],
    table.hline(stroke: 0.4pt),
    [prior only ($g = 0$)], [TBD], [50.0 [50.0, 50.0]], [TBD#super[b]], [TBD], [TBD],
    table.hline(stroke: 0.4pt),
    [unfactorized, alone], [7.4 MB], [n/a], [55.3 [53.8, 56.8]], [n/a], [n/a],
    [newmean-pii nano], [2.6 MB], [n/a], [84.2 [81.3, 87.3]], [n/a], [n/a],
    [Qwen3-8B judge], [16.38 GB], [n/a], [94.1 [92.3, 96.0]], [n/a], [n/a],
    table.hline(stroke: 0.7pt),
  ),
  caption: [The factorized model, one candidate scored once, with the rules at `a8fa3d9`. Pairs are node
    pairs, accuracy in percent with 95% bootstrap intervals: "dev" on generated development pairs, "frozen" on
    the 545 node pairs of the pairs set. Leaked counts the test set's 160 values that are not only a clock
    time, and hidden its 584 harmless words; floor plus model is at the lowest threshold that hides at most 17
    words more than the floor. The ablations are scored on development data only and are in @tab-e6-abl. Every
    TBD cell is unmeasured. The last three rows repeat @unfact and @tab-pairs; their leak counts were taken under other
    rules and are in those sections; the tagger and the judge read the whole screen. "Context network alone" is
    the model with $pi = 0$. #super[a] The network's file alone, without the prior table. #super[b] An ideal
    deterministic prior-only scorer ties on identical strings with identical candidate coverage. The
    candidate-filtered prior-only row has not been measured on the frozen pairs.],
) <tab-model>

*On top of the floor.* At that commit the floor leaks 11 of the 160 values and hides 57 of the 584 harmless
words. Allowed 17 more harmless words, 74 in all, floor plus model leaks 6. With clock times counted that is
25 of 179 against the floor's 30. The allowance of 17 words is chosen, not measured. It is the one our
development-set comparisons use, 3.0% of that set's 571 harmless words, carried over unchanged, and it was
fixed for this scoring in the pre-registration, after the model was trained and selected on development data
and before any score on the frozen sets existed. At the threshold written down beforehand the count is the same 6, with 79
words hidden. Of the 26 names made of common words the floor leaks 6 and floor plus model 2. The five values
the model adds are four such names ("Grace Field", "Mark Rich", "May Green", "Sunny Day") and a street
address. The six it still leaks are two names, three sensitive phrases and one identifier with the shape of
a national insurance number.

This is five values on one set, at a cost of 17 words, and it is not a controlled comparison with the
unfactorized model. That model, held to the floor's own budget with no extra words, left the floor's count
unchanged at both commits it was scored at (@unfact). At its own threshold it removed 6 of the floor's 12
leaks of 179 for 24 extra words at `a765ea7`. At the freeze commit `5fd5a84`, where the floor's counts are the
same as at `a8fa3d9`, it leaks 7 of the 160 with 78 words hidden: 4 leaks removed for 21 extra words, next to
the factorized model's 5 for 17. That is the same floor, but each model's input was encoded at its own commit
and the two budgets were set differently, so the two rows are not one experiment. At the floor's own budget
of 57 the factorized model was scored later, from the same per-candidate file: floor plus model leaks 9 of the
160 and 4 of the 26 common-word names (`eval/gates/formula.md`).

*On the pairs.* The context-only and full models score 56.4% [55.0, 57.9] and 56.6% [55.1, 58.1] on node
pairs. These are descriptive scores; the individual intervals do not estimate the paired gain. Exact prior
cancellation applies per word, not to the multiword node minimum. Neither score is high: the unfactorized
model scored 55.3% [53.8, 56.8], the 2.6 MB tagger 84.2% and the judge 94.1%. By kind of pair the model gets 57.6% on L, 58.6% on R, 51.6% on S and
50.0% on the unseen split. Counted as pairs with both members right at the fixed threshold, it gets 6.1% of
the node pairs. Combined with the floor it ranks 64.1% [62.1, 66.1] correctly, against the floor's 52.0%.

Two things qualify the pairs number. The model scores only the floor's candidates, the words the floor leaves
readable. A pair in which neither member has a candidate is a tie and counts one half, which holds the
"alone" rows well under 100; the unfactorized model was scored under the same condition, and the detectors of
@tab-pairs were not. And on the generated development pairs the same model ranks 97.7% [97.0, 98.4] of node
pairs correctly. The pairs our generator writes did not predict the pairs set.

*What the result covers.* It is one candidate, one seed and one scoring. The test set has 160 values in this view, so
one value is 0.6 points and the gain is five values. The network is a ninth of the unfactorized model's file
and scores about the same on the frozen pairs; whether that is the factorization or the newer training data,
these two runs cannot say. The seed-to-seed spread of the scored model is not measured.

#figure(
  table(
    columns: (1fr, auto, auto, auto, auto, auto),
    align: (left, right, right, right, right, right),
    stroke: none,
    inset: (x: 4pt, y: 3.2pt),
    table.hline(stroke: 0.7pt),
    table.header([*Run*], [*Parameters*], [*AUC, unseen*], [*$g$ alone*], [*Pairs, dev*], [*Devhard (1,260)*]),
    table.hline(stroke: 0.4pt),
    [factorized], [204,289], [0.902], [0.874], [97.9 [97.3, 98.5]], [303],
    [no pair term ($lambda = 0$)], [204,289], [0.911], [0.886], [97.7 [97.1, 98.3]], [308],
    [no invariance term ($mu = 0$)], [204,289], [0.886], [0.857], [98.0 [97.4, 98.6]], [308],
    [no prior ($beta = 0$)], [204,289], [0.861], [0.861], [97.8 [97.2, 98.4]], [307],
    [second prior table, name and firm as two inputs], [204,289], [0.908], [0.877], [97.9 [97.4, 98.5]], [304],
    table.hline(stroke: 0.4pt),
    [word identity on, no prior], [204,289], [0.920], [0.920], [97.4 [96.7, 98.2]], [308],
    [unfactorized shape, same data], [1,586,817], [0.956], [0.956], [96.4 [95.5, 97.4]], [302],
    [prior table alone], [0], [0.720], [n/a], [50.0 [50.0, 50.0]], [266],
    table.hline(stroke: 0.7pt),
  ),
  caption: [Ablations and comparisons of the factorized model, development data only, seed 0 each. Every run
    was trained without five template families (comms, media, orders, travel, wallet), so these are not the
    scored run of @tab-model, which trained on all of them. Parameters are the network's. AUC is on the
    generated screens of the five unseen families, for the full score and for the network alone. Pairs are
    all the generated development pairs, accuracy in percent with 95% intervals. The last column counts
    devhard's values leaked by floor plus model at the floor's own over-masking, without the values that are
    only a clock time; the floor alone leaks 308.],
) <tab-e6-abl>

*Ablations, on development data.* @tab-e6-abl has one seed per row, so a difference of about 0.01 AUC may be
noise. The prior carries weight: without it the AUC on the unseen families is 0.861 and with it 0.902.
Without the invariance term it is 0.886. The pair term does not help there (0.911 without it), and it does not
move the generated pairs either: every word-blind row is between 97.7% and 98.0%, with overlapping intervals.
Leaving the word out of the input costs transfer. The same network with the word's identity in its input and
no prior scores 0.920, and the unfactorized shape trained on the same data, with 1.59 million parameters,
scores 0.956. What the factorized model has over that larger model is on the generated pairs, 97.9% [97.3,
98.5] against 96.4% [95.5, 97.4], and the intervals touch. On devhard, on top of the floor at the floor's own
over-masking, no trained row removes more than 6 of the floor's 308 leaks, and the prior table without a
network removes 42.

@small asks how small a model that sees the word can be made.

== What the cloud can still infer <infer>

Counting values that leak as text says how much a masker hides. It does not say what a reader of the masked
screen can still work out. We put a language model in the reader's place (Qwen3-8B, run locally) and asked it,
for each of the 76 private values of the development set, to give back the value from the one screen it is on,
as each system would send that screen (@app-infer; rules at `bcbc7e9`). From raw screens it gave back 71 of the 76. From the
floor's screens it gave back 2, both among the 4 values the floor left readable, and none when the earlier
model was added. The best detector alone is the judge with 6, at 123 harmless words hidden against the
floor's 72. Of the values a system hid, the attacker recovered none behind the floor and none or one behind
every detector, so almost all of the gap is text left readable and not inference. The values are made up, so a
hidden phone number cannot be guessed from its surroundings, and the attacker is one small model with one
prompt per question: the experiment says little about what real, correlated context gives away.

The development set has few names made of ordinary words, so we ran the attacker again on a sample of devhard
(@devhard): 291 values, 160 of them such names, with the rules at `c2d0954`. The floor left 95 of the 160
names readable, and the attacker gave back 94. With the earlier model added, which hides 1,295 harmless words
to the floor's 1,020, 71 stayed readable and it gave back 40. Held to the floor's over-masking, GLiNER2 and
GLiNER-PII large left 10 and 5 readable, so on these names the floor is not the best row. Of the values a
system hid, the attacker recovered none of 190 behind the floor and none of 214 with the earlier model
(@app-infer).

== What these numbers cover <covers>

Some of the template families the generator draws training screens from are modelled on the stock apps of the
platform (Contacts, Settings, Files, the App Store). The test set and the development set contain screens of
the same apps. A number measured on those sets after these families entered training is therefore a same-app
number: other screens of apps whose layouts the model has seen in template form. That is the case the product
meets on this platform, and it is not evidence about apps the model has never seen. The unseen-layout evidence
is separate: template families held out of training entirely, and a leave-one-app-out run in which one stock
app's family is removed and the development set's screens of that app are scored. Both were run with the
unfactorized model's shape, on development data only (@fig-loao).

*More families at equal data.* The generator's pool at the time held 17 template families and a grammar that
composes screens without a template. Five families were drawn once and never trained on (comms, media, orders,
travel, wallet). The other 12 were shuffled per seed, and a run trained on the first $k$ of them, always on
300,000 rows, so more families means fewer rows of each. Each subset trained two models: the unfactorized
model (4 layers, width 128) and the same model with its structural tokens off, which leaves it the node's
text, the word's shape and its position.

#figure(
  table(
    columns: (1fr, auto, auto, auto, auto, auto, auto, auto, auto, auto),
    align: (left, right, right, right, right, right, right, right, right, right),
    stroke: none,
    inset: (x: 4.5pt, y: 3.2pt),
    table.hline(stroke: 0.7pt),
    table.header(
      [], [], table.cell(colspan: 2, align: center)[*AUC, unseen*],
      table.cell(colspan: 2, align: center)[*Recall, unseen*],
      table.cell(colspan: 2, align: center)[*FPR, unseen*],
      table.cell(colspan: 2, align: center)[*Hidden, real*],
      [*Families trained on*], [*Seeds*], [with], [off], [with], [off], [with], [off], [with], [off],
    ),
    table.hline(stroke: 0.4pt),
    [1], [3], [0.746], [0.743], [57.0], [53.7], [23.3], [23.1], [23.3], [19.2],
    [2], [3], [0.836], [0.878], [59.1], [46.5], [14.9], [7.7], [12.1], [7.8],
    [4], [3], [0.910], [0.932], [74.2], [58.1], [10.7], [6.0], [4.7], [5.3],
    [8], [3], [0.947], [0.952], [81.8], [67.8], [8.8], [5.3], [2.9], [3.0],
    [12], [3], [0.953], [0.956], [77.1], [63.6], [5.9], [4.1], [1.8], [2.2],
    [12 and the grammar], [3], [0.958], [0.960], [74.0], [63.5], [5.1], [3.6], [1.4], [1.6],
    table.hline(stroke: 0.7pt),
  ),
  caption: [Layout variety at equal data, development data only: the unfactorized model's shape with its
    structural tokens ("with") and without them ("off"), trained on 300,000 rows from the first $k$ of 12
    families. AUC on the generated screens of five families never trained on; recall, false-positive rate (FPR)
    and the share of the development set's 407 harmless candidates hidden, all in percent and all at the
    threshold that gives 1% false positives on the trained families. Means over three seeds.],
) <tab-variety>

With the amount of data fixed, the AUC on the five unseen families rises with every doubling of the number of
families trained on (@tab-variety): from 0.746 with one family to 0.953 with twelve, and 0.958 with the grammar
added. On the development set's real screens the share of harmless candidates the model would hide falls from
23.3% to 1.8% with twelve families and 1.4% with the grammar added (19.2%, 2.2% and 1.6% without the
structural tokens). With a single family the outcome depends on which one was drawn: the AUC runs from
0.537 to 0.856 over three seeds. The model without structural tokens has a slightly lower mean AUC at $k = 1$
(0.743 against 0.746) and a higher mean at every larger reported $k$. It has a lower mean false-positive rate
throughout; the model with structure retains the higher mean recall.

A threshold does not carry over to unseen families. The one that gives 1% false positives on the trained
families gives 5.1% on the unseen ones even after twelve families and the grammar (3.6% with structure off), and the model that
scores 0.958 on the unseen families scores 0.994 on its own. The development set holds 9 personal candidates
in this experiment, so its AUC (0.666 with one family, 0.926 with all) is noisy, and we lean on the count of
harmless words instead.

*One stock app left out.* Four of the families copy stock apps: the App Store, Settings, Files and Contacts.
The development set and the test set were dumped from those apps, and the training data also holds real
screens of them that carry no private value. For each app we trained a model without that app's family and
without its real screens, and compared it with a model trained on everything (@tab-loao).

#figure(
  table(
    columns: (1fr, auto, auto, auto, auto, auto, auto, auto),
    align: (left, left, right, right, right, right, right, right),
    stroke: none,
    inset: (x: 4.5pt, y: 3.2pt),
    table.hline(stroke: 0.7pt),
    table.header([*App left out*], [*Model*], [*Seeds*], [*AUC*], [*Recall*], [*FPR*], [*Hidden, real*],
      [*Caught, real*]),
    table.hline(stroke: 0.4pt),
    [App Store], [seen], [3], [0.999], [92.4], [0.0], [0 of 60], [],
    [], [unseen], [3], [0.986], [74.9], [1.2], [2.3 of 60], [],
    [Settings], [seen], [3], [0.999], [82.5], [0.0], [2.3 of 41], [],
    [], [unseen], [3], [0.975], [45.2], [0.8], [1.7 of 41], [],
    [Files], [seen], [3], [0.999], [75.6], [0.0], [0.3 of 34], [],
    [], [unseen], [3], [0.977], [49.5], [1.7], [0.7 of 34], [],
    [Contacts], [seen], [3], [0.994], [75.3], [0.4], [0 of 16], [1.7 of 3],
    [], [unseen], [3], [0.977], [64.0], [1.9], [0 of 16], [1.7 of 3],
    table.hline(stroke: 0.4pt),
    table.cell(colspan: 8)[_second set of folds_],
    [Permission dialogs and Notes], [seen], [3], [0.996], [73.8], [0.6], [5.3 of 33], [],
    [], [unseen], [3], [0.990], [76.5], [1.7], [4.0 of 33], [],
    [Messaging], [seen], [3], [0.998], [83.2], [0.1], [0 of 3], [],
    [], [unseen], [3], [0.970], [53.6], [1.5], [0.7 of 3], [],
    table.hline(stroke: 0.7pt),
  ),
  caption: [Leave one stock app out, development data only. "Unseen" is trained without the app's template
    family and without its real screens, "seen" on everything. AUC, recall and false-positive rate (percent) on
    the app's generated screens, at the threshold that gives 0.1% false positives on the other families. The
    last two columns count harmless words hidden and personal words caught on the development set's real
    screens of the app, at a threshold set on the other apps' harmless words (2% of them). Means over the seeds
    listed; only Contacts has personal candidates in the development set. The second set of folds was trained
    later on eight stock-app families, and its seen model has all eight.],
) <tab-loao>

On the app's own generated screens, the model that never saw the app loses between 0.013 and 0.024 AUC and
between a seventh and a half of its recall at a threshold fixed beforehand, and its false-positive rate goes
from at most 0.5% in any seed to a mean between 0.8% and 1.9%. On the development set's real screens of the
app the two models are at most three words apart, in either direction: the unseen model hides two or three
words in the App Store ("Built" and "CI" in the first seed), where the seen one hides nothing, and in
Settings the seen model hides 2.3 words on average to the unseen one's 1.7. The stock apps' harmless words score near zero for both. So the advantage that the stock-app families
give on our real-screen sets is small at this size, and the development set cannot resolve it: it has 16 to 60
harmless words per app, and personal candidates in one of the four apps only, 3 in Contacts.

Three things limit both experiments. The held-out families and the stock-app families were written by the
same team with the same generator, from dumps of the same platform, so an unseen family is an unseen layout
and not an unseen design language. The development set is small, as the counts above say. And the two
experiments were run on different states of the generator and of the word lists, so their numbers do not line
up row for row. Calendar and browser have no real screens in the development set and are not covered.

A second set of folds, for stock-app families that merged later, also has three seeds: the permission dialogs
with Notes, and Messaging (@tab-loao, lower block). On generated screens the unseen model's false-positive
rate is 1.7% against 0.6% in the first fold and 1.5% against 0.1% in the second. Messaging also loses 0.03
AUC and 30 points of recall, 53.6% against 83.2%. The permission dialogs with Notes lose 0.006 AUC and keep
their recall, 76.5% unseen against 73.8% seen. On the real screens there is no consistent gap. In the first
fold either model hides between 0 and 9 of 33 harmless words, which varies more from seed to seed than
between the models; in Messaging the seen model hides none of 3 and the unseen one between 0 and 2.

#slot("loao", [More template families at equal data raise the AUC on families never trained on, and a model
  that never saw a stock app has lower AUC on that app's generated screens. (a) AUC on
  the five held-out families against the number of families trained on, 300,000 rows per run; D1 is the
  unfactorized model's shape with its structural tokens and A1 the same without them, and the open points add
  the grammar. (b) AUC on the generated screens of each app fold, for the model trained on everything and
  the model trained without that fold. Permission dialogs and Notes share one fold; Messaging is separate.
  Points are means, and bands and bars the lowest and highest seed, not confidence intervals.
  Every plotted condition has three seeds.
  Development data only; the realdev app samples are too small to establish a real-screen transfer gap.])
<fig-loao>

= Small reviewers <small>

#claim[On development data, 100 KB of boosted trees leak no more than the 7.4 MB model they would replace, in
  each of three seeds. A
  93 KB transformer run as plain code keeps most of that model's AUC on unseen templates and leaks between 0
  and 3 of 63 values depending on the seed, where that model leaks 1. Scored once on the frozen test set, the
  two and a byte-level model of 84 KB leak 8, 8 and 9 of the 160 values when matched on that set to the
  floor's over-masking, where the floor leaks 11. The transformer ships next to the floor as a 1.18 MB MindSpore
  Lite file, at the owner's request and outside the gate. None has run on a physical phone.]

The model on top of the floor reviews the floor's candidates, and we call it the reviewer. The unfactorized
reviewer of @unfact has 1.85 million parameters in a 7.4 MB file and runs through an inference runtime. This
section asks how small a reviewer can be made, by two routes: compressing that transformer, and replacing it
with boosted trees over the fields the phone already hands a reviewer. Both routes keep the candidate's word
in the input, so neither is the factorized model of @model, whose results are separate (@tab-model).
Everything before @small-frozen was measured on development data: generated screens, the development set of
33 real screens, and devhard (@devhard). No model here read the test set or the pairs set before its one
scoring there.

== Compressing the transformer

We took a model of the unfactorized shape (4 layers, width 128, a vocabulary of 8,192 hashed ids), trained on
a later state of the generator than the run of @unfact, and made it smaller in three ways: storing its weights
at lower precision, folding its vocabulary onto fewer ids, and training smaller students, with and without
distillation from it. Sizes are the bytes of the weight file that our own runner loads. That file is a format
of ours and not a MindSpore Lite model.

Precision costs almost nothing. The file goes from 7,405,740 bytes in 32-bit floats to 965,820 bytes at 4
bits a weight. The AUC on five held-out template families stays at 0.955, and on top of the floor the model
leaks one of the development set's 63 values at either precision. Ternary weights
(412,792 bytes) do cost transfer: the held-out AUC falls to 0.894. Folding the vocabulary onto 1,024 ids costs
more than quantising does. At about the same size, 955,712 against 965,820 bytes, the folded model has a
held-out AUC of 0.931 where 4-bit weights keep 0.955.

A smaller shape saves more than precision does. A student with 2 layers, width 32 and 4,096 ids has 158,594
parameters, and at 4 bits its file is 92,632 bytes, 80 times smaller than the 32-bit original. We trained it
in two ways, three seeds each. Trained on the labels alone, with no teacher, it has held-out AUCs of 0.9449,
0.9434 and 0.9363 against the large model's 0.9552, and on top of the floor it leaks 0, 2 and 3 of the 63
values, where the large model leaks one. Distilled from the large model it has 0.9471, 0.9410 and 0.9455 and
leaks 1, 2 and 2 (@fig-sizefront). The zero belongs to one seed: the other five runs leak between 1
and 3.

The candidate for the frozen sets was picked by a rule written down before the second and third seeds had
finished: the recipe with the higher mean held-out AUC, and within it the seed with the median AUC. The
development set's leaks take no part in it. The means are 0.9445 with the teacher and 0.9415 without, so the
candidate is the distilled student's third seed, which leaks 2 of the 63. With the rules at the freeze commit
(`5fd5a84`) and the threshold set on the development set, it leaves the floor's 3 leaks of 63 as they are at
the floor's own over-masking, and leaks 2 when allowed 17 more harmless words. #tbd[the pruned and the quantisation-aware points; the same sweep for the factorized model]

#slot("sizefront", [A reviewer of 92,632 bytes keeps most of the 7.4 MB model's transfer. Each panel is drawn over the bytes of the weight file, on a logarithmic axis: AUC on
  five held-out template families, accuracy on the generated development pairs with 95% bootstrap intervals,
  and values leaked of 63 on the development set by floor plus model, at the floor's budget and 17 words.
  Filled points are the ones no smaller file beats on AUC and node pairs together, open squares the rest. In the
  first two panels the step line shows the best value available up to each file size; the leakage panel shows
  individual operating points. The dotted line is the size of the
  unfactorized model's MindSpore Lite file, for scale. The star is the candidate picked for the frozen sets.
  The small students were trained with three seeds: their dot is seed 0 and the grey bar the range over the
  three. Every other point is one seed. Development data only, and no point ran on a phone.])
<fig-sizefront>

*As plain code.* At this size the reviewer does not need an inference runtime. A runner in plain TypeScript
reads the weight file and scores a candidate with float arithmetic, with no dependency and no platform
import. On 22 weight files and 200 to 1,000 candidates each, its probability differs from PyTorch's by at most
$1.7 times 10^(-6)$. In Node on a desktop, on one thread, the small shape takes 1.0 ms per candidate, a median
of 15 ms for a screen of the development set, and 49 ms for a screen with the maximum of 48 candidates. The
large shape takes 26 ms per candidate in the same runner and 1.26 s for 48, so plain code is an option for the
small shapes only. Only the stored weights are quantised; the arithmetic stays in floats. The runner has not
been compiled as ArkTS and has not run on a phone or on the emulator.

== Trees over the candidate's fields

The second route drops the network. Gradient-boosted trees (LightGBM) score one candidate from hand-built
columns: the tokens around it in its node, its own word and letter shape, the neighbouring nodes, the screen's
title and counts of the screen's nodes. The variant we carry forward reads only the fields the phone's
interface gives a reviewer today and uses no table of name priors. Its file was capped at 100 KB and is
99.9 KB of whole trees, using 6 bytes per split plus 2 per category and 4 per leaf. A reader in TypeScript gives LightGBM's scores to
within $2 times 10^(-4)$, and features and trees together take a median of 1.15 ms per screen in Node, on the
2,509 generated screens of the held-out families. One piece of a port is open: the columns for neighbouring
nodes assume the reviewer knows which neighbours come before the candidate's node, and the interface passes
them as one list.

The trees use both which word the candidate is and where it sits (@fig-treesgain). Of the gain of their
splits, 34% falls on columns that carry a word's identity: 13.5% on the candidate's own word and 20.6% on the
words next to it and the first and last word of its node. Letter shapes take 24%, the candidate's own 11.7%
and those of the tokens next to it 12.2%. The neighbouring nodes (15.4%) and the screen's title and value
types (10.3%) carry both kinds of evidence. Split gain is counted on the training data and is not a causal
measure.

#slot("treesgain", [The 100 KB trees use both the words themselves and their surroundings.
  Share of the total split gain per group of columns, for the one candidate model (seed 0), with the number of
  columns in each group. The gain is summed over all trees on the training data and is not a causal measure;
  development data only.])
<fig-treesgain>

No single group of columns carries the result. In a larger configuration of about 800 KB, leaving out one
group at a time (the sibling rows, the name priors, the hashed bags, the candidate's word itself) moves the
held-out AUC by at most 0.0013 around 0.9743, and without the candidate's word the trees score 0.9748. That is
one seed per ablation, and it says the groups can stand in for each other at that size, not that the word goes
unused: the 100 KB trees spend 13.5% of their gain on the candidate's word alone. These trees are not evidence
for or against the factorization of @factor.

== What they score

#figure(
  table(
    columns: (1fr, auto, auto, auto, auto, auto, auto, auto),
    align: (left, right, right, right, right, right, right, right),
    stroke: none,
    inset: (x: 4pt, y: 3.2pt),
    table.hline(stroke: 0.7pt),
    table.header([*Floor plus*], [*Size*], [*Leaked (63)*], [*All (76)*], [*Names (7)*],
      [*AUC*], [*Devhard*], [*At 0.1%*]),
    table.hline(stroke: 0.4pt),
    table.cell(colspan: 8)[_scored by the bake-off's script_],
    [nothing (the floor alone)], [rules], [4], [4], [3], [n/a], [72.4], [n/a],
    [transformer 4×128#super[a]], [7.46 MB], [2], [2], [1], [0.9571], [73.0], [8.3],
    [boosted trees], [99.9 KB], [0], [0], [0], [0.9685], [87.2], [11.0],
    [transformer 4×128, the trees' rows#super[e]], [7.46 MB], [1], [TBD], [TBD], [0.9604], [72.5], [5.3],
    [transformer 2×48, labels only#super[c]], [712.6 KB], [1], [1], [0], [0.9497], [76.0], [TBD],
    [byte-level model, seed 0], [83.8 KB], [1], [1], [1], [0.9588], [74.2], [TBD],
    [#h(1em) seed 1], [], [0], [0], [0], [0.9626], [72.6], [],
    [#h(1em) seed 2], [], [2], [2], [1], [0.9626], [73.9], [],
    table.hline(stroke: 0.4pt),
    table.cell(colspan: 8)[_scored in the compression sweep_],
    [transformer 4×128, 32-bit#super[b]], [7.41 MB], [1], [1], [1], [0.9552], [TBD], [TBD],
    [transformer 2×32, 4-bit, no teacher, seed 0], [92.6 KB], [0], [0], [0], [0.9449], [TBD], [TBD],
    [#h(1em) seed 1], [], [2], [2], [1], [0.9434], [], [],
    [#h(1em) seed 2], [], [3], [3], [2], [0.9363], [], [],
    [transformer 2×32, 4-bit, distilled, seed 0], [92.6 KB], [1], [1], [0], [0.9471], [TBD], [TBD],
    [#h(1em) seed 1], [], [2], [2], [2], [0.9410], [], [],
    [#h(1em) seed 2#super[d]], [], [2], [2], [1], [0.9455], [], [],
    table.hline(stroke: 0.7pt),
  ),
  caption: [Small reviewers on development data, with the rules at `f1b50e2`. Leaks are floor plus model on
    the development set, at the lowest threshold that hides at most 105 of its 571 harmless words, the floor's
    88 and 17 more: without the dates that are only a clock time (63 values), with every value (76), and of the
    7 common-word names. Transformers are named by layers × width. AUC is on generated screens of five template
    families the scored model never trained on. Devhard is the share of its 1,260 values caught, in percent, when the model may hide 11
    harmless words more than the floor. The last column is recall in percent on those families at a
    false-positive rate of 0.1%, with the threshold set on their own harmless words. The two blocks use different held-out rows and different training data, so
    each small model is compared with the transformer of its own block. Every row is one seed of its model.
    The two small transformers have three seeds each, one row per seed. The trees' row is their seed 0, and their seeds 1 and 2 also leak 0 of 63 and 0 of 76.
    Every TBD cell is unmeasured.
    #super[a] The bake-off's reference, trained without the five held-out families.
    #super[b] The sweep's teacher.
    #super[c] A student of 172,978 parameters from an experiment that added the judge's preferences between
    pairs to the loss. They did not help, and this row is trained on labels alone. Its AUC is from the same
    recipe and seed trained without the five families.
    #super[d] The candidate for the frozen sets.
    #super[e] The reference's recipe trained once on exactly the rows the trees see. Its ONNX file is
    7,463,540 bytes, measured on the rented machine; the file is not committed.],
) <tab-small>

#slot("smallrev", [At about 100 KB, boosted trees leak no more values on the development set than a 7.46 MB
  transformer. File bytes, on a logarithmic axis, against the AUC on five
  held-out template families (left) and against the values leaked of 63 on the development set by floor plus
  model, at the floor's budget and 17 words (right). Triangles are boosted trees, circles points of the
  compression sweep, the square the bake-off's reference transformer and the diamond the 2.6 MB tagger. The
  sweep's points were trained on other data and scored on other held-out rows than the rest, so they compare
  with each other, and the trees with the reference. Development data only, thresholds set on the development
  set itself. A grey bar is the range over three seeds where they were run; a point without one is a single
  seed. The trees leak 0 of 63 in all three seeds, so their bar on the right has no length.])
<fig-smallrev>

@tab-small puts the two small reviewers next to the transformer each was measured against, and
@fig-smallrev draws them. The trees' row is their seed 0, the candidate named for the frozen sets. It leaks
none of the 63 values where the reference transformer leaks 2, and none of the 7 common-word names where it
leaks one. Seeds 1 and 2 also leak none of the 63. Their AUC on the held-out families is 0.9685 against 0.9571, and between 0.965 and 0.969 over three
seeds. On devhard they catch 87.2% of the values against 73.0%, where the floor alone catches 72.4%. The
4-bit transformers of 92.6 KB give up between 0.008 and 0.019 of held-out AUC against their teacher, and over
their seeds they leak between 0 and 3 of the 63 values where the teacher leaks one.
A third small model is a transformer of 172,978 parameters in a 712.6 KB file, trained on labels alone. It
leaks 1, 2 and 1 of the 63 values over three seeds and catches 76.0% of devhard in the seed of the table. It
comes from an experiment that added the judge's preferences between pairs to the loss, which did not help.

The byte-level model has no vocabulary. It reads the same 64 keys as the transformer and builds each key's
vector from hashed byte n-grams of its text, followed by two transformer layers of width 32; its packed file
is 83.8 KB. Over three seeds it leaks 1, 0 and 2 of the 63 values where the reference transformer leaks 2, has
held-out AUCs of 0.9588, 0.9626 and 0.9626 against 0.9571, and catches between 72.6% and 74.2% of devhard
against 73.0%. On devhard it is level with the reference and far from the trees. Its candidate, retrained at
the freeze commit, leaks 1 of the 63 on the development set when allowed 17 more harmless words than the
floor, where the floor leaks 3. We tried bytes for transfer to a language the model never saw, and
that did not hold: a larger variant trained without Polish scores an AUC of 0.910 and 0.921 on Polish screens
in two seeds, where the transformer trained the same way scores 0.962.

Devhard is the set of names made of ordinary words, the hole in the word list that the reviewer is meant to fill.
Of its 600 name and organisation values, 10 appear as a labelled value somewhere in the trees' training
screens. On the other 590 the trees catch 89.7% and the reference transformer 18.3%, each at its own devhard
threshold. The gain is therefore not a memorised list of values. It is also not free of the training data:
the generator and devhard both build names from common words, and single words of devhard's values do occur in
the training screens.

== What this does and does not show

These are development results, and they are weaker than @tab-small looks in six ways.

*The real-screen column is small and tuned on itself.* The development set has 63 values in this view, and
each system's threshold is chosen on that same set. Zero against two is two values. When the threshold for
each app is chosen on the other apps only, the trees still leak none of the 63, the reference transformer
still leaks 2, and the trees hide 126 harmless words to the transformer's 112.

*Seeds.* The trees leak none of the 63 values in each of three seeds. The small transformers move: 0, 2 and
3 without the teacher and 1, 2 and 2 with it, so one seed's count on this set says little. Every other point
of the compression sweep is one seed. The trees' devhard
recall moves between 87.2 and
92.1 over three seeds of one recipe, because devhard repeats each layout 20 times and one word of chrome can
set the threshold. The gap to the transformer's 73.0 is larger than that on every seed.

*Model or data.* The reference transformer was trained on an older state of the generator than the trees,
which also had corrected labels and newer templates, and it is one model trained without the five held-out
families, where the trees' other columns come from a model trained on all of them. The gap between the two
therefore mixed model and data, so we trained the transformer once on exactly the rows the trees see. It moves
little: 0.9604 on the held-out families against 0.9571, 72.5% of devhard against 73.0%, and 1 of 63 leaked
against 2. On the same rows the trees stay ahead, with 0.9685, 87.2% and none leaked, so the gap is the model
and not the data. That control is one seed. The compression sweep used a
third state of the data, which is why its rows are compared only with its own teacher.

*At a strict false-positive rate nothing is good.* On unseen families, at 0.1% false positives, the reference
transformer catches 8.3% of the personal words and the trees 11.0%, 6.8% and 5.8% over three seeds. The trees
are not better there. They are better from 0.5% up: 30.3% against 18.2%, and 43.3% against 26.1% at 1%. A
threshold carried over from the families a model saw does not hold 0.1% on unseen ones; the trees land between
2.4% and 3.6%.

*Generated pairs say little.* On the generated development pairs the trees rank 97.7% of node pairs correctly,
and transformers of the large shape 97.1% to 97.7%. The one run of that shape that was scored on the frozen pairs
set got 55.3% (@unfact). The generated pairs are saturated and do not predict the frozen ones, so they are not a
column of @tab-small.

*Nothing ran on a phone.* Sizes are files of our own formats. Times are Node on a desktop, and the three
were not timed the same way: the trees with their features over generated screens, the plain-code runner over
the development set's screens, and the reference transformer through ONNX without its encoder (10.8 ms per
screen). Neither small reviewer has an ArkTS port. The transformer later ran on the emulator through
MindSpore Lite (@phone).

== On the frozen sets <small-frozen>

Each small reviewer got what the unfactorized model got (@app-r1b): one candidate written down before it was
scored, named with the hash of its file, with its thresholds set on the development set at the freeze commit
`5fd5a84`, and one scoring on the test set and the pairs set by the owner of those sets (@tab-small-frozen).
The trees' candidate is their seed 0, rebuilt on the rules of the freeze commit, and the transformer's is the
distilled student's third seed. On the development set, at the floor's own over-masking, floor plus trees had
leaked 2 of the 63 values where the floor leaks 3, and none when allowed 17 more harmless words.

#figure(
  table(
    columns: (1fr, auto, auto, auto, auto, auto, auto),
    align: (left, right, right, right, right, right, right),
    stroke: none,
    inset: (x: 4.5pt, y: 3.2pt),
    table.hline(stroke: 0.7pt),
    table.header([*Floor plus*], [*Size*], [*Leaked (160)*], [*Hidden (584)*], [*Names (26)*],
      [*At 57*], [*Pairs*]),
    table.hline(stroke: 0.4pt),
    [nothing (the floor alone)], [rules], [11], [57], [6], [11], [52.0],
    table.hline(stroke: 0.4pt),
    [boosted trees], [99.8 KB], [9], [57], [4], [8], [56.4],
    [transformer 2×32, 4-bit], [92.6 KB], [8], [58], [4], [8], [55.3],
    [byte-level model#super[a]], [83.8 KB], [3], [87], [2], [9], [57.0],
    [#h(0.8em)at its floor-budget threshold], [], [9], [58], [5], [], [],
    table.hline(stroke: 0.4pt),
    [the product's reviewer (@unfact)], [7.4 MB], [11], [58], [6], [11], [56.1],
    [the factorized model (@e6)#super[b]], [0.84 MB], [6], [74], [2], [9], [56.6],
    table.hline(stroke: 0.7pt),
  ),
  caption: [The small reviewers on the frozen sets, each scored once at the freeze commit `5fd5a84`. Leaked
    counts the test set's 160 values that are not only a clock time, hidden its 584 harmless words and names its
    26 common-word names, for floor plus model at the model's registered threshold, which was set on the
    development set. "At 57" is the leaks of floor plus model matched on the test set itself at the floor's 57
    hidden words, as in @tab-matched. Pairs is node-pair accuracy of the model alone, in percent; the floor's
    cell is the floor, and the intervals are in the text and in @tab-pairs. #super[a] Its registered threshold is the one for the development set's floor
    plus 17 words; the row under it is its threshold for the floor's budget, which was not the registered one.
    #super[b] Scored at `a8fa3d9`, where the floor's counts are the same, at its registered budget of 17 more
    words; its size is the network's file without the prior table.],
) <tab-small-frozen>

All three leak fewer values than the floor. The trees, at their registered threshold, hide exactly the
floor's 57 harmless words and leak 9 of the 160 values where the floor leaks 11, and 4 of the 26 common-word
names where it leaks 6. The 4-bit transformer leaks 8 and 4 with 58 words hidden, one more than the floor.
The byte-level model was registered at the development set's floor plus 17 words. On the test set that
threshold hides 87 words, 30 more than the floor, and leaks 3; at its threshold for the floor's budget it
leaks 9 with 58 hidden. Matched on the test set at the floor's 57 words, the three leak 8, 8 and 9. At that
budget the 7.4 MB reviewer frozen for the product leaks the floor's 11 (@unfact), and the 0.84 MB factorized
model 9.

That is two or three values of 160, from one scoring of one seed each. The trees hide the names "Grace
Field" and "Sunny Day", and the transformer those two and the street address. Both still leak four names,
the three sensitive phrases and the identifier. A budget set on the development set does not carry over:
the trees' threshold for 17 more words hides 95 of the 584 harmless words on the test set, with 4 values
leaked, and the transformer's 82, with 5.

On the pairs set the three alone rank 56.4% [54.9, 57.9], 55.3% [53.8, 56.9] and 57.0% [55.6, 58.4] of the
node pairs correctly. That is where the factorized model (56.6% [55.1, 58.1]) and the product's reviewer
(56.1% [54.5, 57.6]) are, and
far below the 2.6 MB tagger's 84.2%. Like those two, the small reviewers score only the floor's candidates,
and a pair in which neither member has one ties. They lower the leak count a little and rank node pairs
only a little above chance, near the factorized model's level and far below the 2.6 MB tagger. The record is `eval/gates/small-models.md`.

The files of the trees, the 4-bit transformer and the byte-level model are about 1/75, 1/80 and 1/89 the
size of the 7,439,536-byte file of the reviewer frozen for the product. That reviewer tied the floor at the
floor's budget (@unfact) and is not shipped.

*What ships.* After the freeze, at the owner's request (2026-11-29, 07:15 EET), the layer ships the 4-bit
transformer next to the floor. It did not pass a gate: it is a row of this section's record and had no part
in the gate of @unfact. The product does not run the 92.6 KB file of @tab-small-frozen as plain code: it runs
an export of the same model to MindSpore Lite, a file of 1,179,072 bytes (1.18 MB), which gives the same
verdicts as the model's own runner on all 504 candidates of the test set. Its threshold is the registered one,
0.9951185266429342, set on the development set before the test set was scored. It is asked only about the
words the rules let through, so it can only add masking. Scored through the shipped file at the freeze commit
`5fd5a84`, floor plus model leaks 8 of the 160 values (27 of the 179 with clock times) and hides 58 of the 584
harmless words, where the floor leaks 11 (30 of 179) and hides 57. On the development set it changes nothing:
3 of 63 values leak and 51 of 571 harmless words are hidden, with it and without. The gain is 3 values of 160,
on labels written by an AI agent with no human audit (@limits). A build without the model file masks with
the floor alone. The record is `docs/EVAL.md`.

= On the phone <phone>

#claim[On the emulator the earlier 7.4 MB model costs about 9 ms per candidate and under half a second for a
  full screen. The small transformer that ships takes a median of 75 ms per screen. Nothing was measured on a
  physical phone.]

@tab-phone gives the cost of a detector of this kind. The model measured is the earlier, unfactorized one;
the timings depend on its shape, not on its weights. A screen with the maximum of 48 candidates takes
under half a second, almost all of it inference, one candidate at a time. The same model in the process of
the on-device test runner takes about twice as long per candidate (19 to 21 ms); we ruled out a second copy
of the model, a different library, CPU speed and every runtime setting we could change, and did not find the
cause.

The factorized model does not run on the phone or on the emulator: the app builds the unfactorized model's
ids, and the adapter for the word-blind input is not written (@model).

The plain-code runners of the small reviewers of @small were timed in Node on a desktop only and are not
compiled for the phone. The 4-bit transformer that ships (@small-frozen) runs on the emulator through
MindSpore Lite, from its 1.18 MB export. It loads in 5 ms. While the scripted demo tasks ran, a screen took a median of 75 ms and at
most 89, about 2.8 ms per candidate. On 86 of 86 candidates the emulator's verdict is the one the exported
file gives on a desktop, including the 24 nearest the threshold. This is the emulator, not a physical phone.

The factorized model's network file is 838,792 bytes, and on a desktop it takes 0.16 ms per candidate on one thread through
MindSpore Lite. #tbd[the factorized model on the emulator: time per candidate and memory, and whether at its
size it runs as plain code without an inference runtime]

#slot("phone", [On the emulator, scoring a screen takes 125 to 476 ms in the accessibility extension, for 14
  to 48 candidates. The unfactorized model's file is 7.44 MB, and the process goes from 29.2 MB idle to 83.0 MB
  with the model loaded. Points on the line are midpoints of the measured ranges, which the labels give. The
  factorized model has not run on the emulator: only the file of its network is drawn, 0.84 MB without the
  prior table. Nothing here was measured on a physical phone.])
<fig-phone>

= Related work <related>

#claim[The parts are known. What we add is the split of word from context for this problem, the identity that
  follows from it and the benchmark built on that identity.]

*Placeholders for GUI agents.* Related systems study sanitization and locally resolvable references for GUI
agents @abi @privacyguard, per-element decisions about what an agent may see @caped @maskclaw, and typed proxy
tokens for text agents @yuan2026paac. Our floor hides by default, and the question this paper studies is what
is left once it has. We evaluate our field-kind restore policy directly in @app-write.

*Detecting personal data in short text.* General PII taggers such as GLiNER2-PII @gliner2pii and small
on-device taggers @ondevicener label spans from the text they are given. For a string whose privacy depends on
its place, @eq-pair says how far that can go. Closer to our setting, Minim scores the sensitivity of elements
of an accessibility tree with a graph network @minim, and cascades in which a second model reviews proposed
redactions report that a small reviewer is much weaker than a large language model on ambiguous names
@redactkeep. ReCoPII is a framework for building data sets for contextual PII masking @recopii. We differ in splitting the word from its
context, in the benchmark that isolates the context, and in the size we aim for.

*Name lists, common words and context.* The closest ancestor of the word prior is a rule from the
de-identification of medical records. Neamatullah et al. match the words of a record against census lists of
names, call a name ambiguous when it is also on a list of common English words, and decide the ambiguous ones
with hand-written context cues @neamatullah2008automated. Our prior turns that two-valued flag into log-odds,
and the context network takes the place of the cues. Name lists also enter neural taggers as input features
@song2020improving, in a soft form too @rijhwani2020soft. Ours enters as an offset added to the logit outside
the network, so the network cannot use it to memorise the word. How much taggers rely on the regularity of
names, as against context, has been studied by erasing one or the other @lin2020a, and masking entity mentions
has been used in pre-training to keep a model from memorising them @peng2020learning. We make the same move: the
context half of our detector does not get the word's identity, only its shape, and what names have in common
stays in the prior.

The statistical pieces of the model and the benchmarks of personal data on screens are in @app-related.

= Limits <limits>

#claim[The factorized model missed its target, the sets are small and were labelled by one AI agent with no
  human audit, and there are no physical-phone measurements.]

*The model missed its target.* The factorized model was scored once and missed both parts of the target
fixed before training: its network alone is 0.84 MB against 0.26 MB, and it ranks 56.6% of the node pairs
correctly against 84% (@e6). On top of the floor it removed five of the floor's 11 leaks by hiding 17 more
harmless words. That is one candidate and one seed, and its ablations are one seed each on development data. It also does not run on
the phone yet: the app builds the input of the unfactorized model. The other trained model that was scored on
the test set, the unfactorized one, missed its bar: at the floor's budget it added nothing to the rules
(@results). The reviewer of the same shape that was frozen for the product did no better: scored once on the
test set at the freeze commit, it tied the floor at the floor's budget and failed its gate, and it is not
shipped (@unfact).

*The small reviewers gain two or three values.* The 100 KB trees, the 93 KB transformer and the 84 KB
byte-level model of @small were selected on development data and scored once each on the frozen sets, one
seed each. Their fixed thresholds were set on development data; in a separate descriptive comparison,
thresholds matched on the frozen test set itself to 57 hidden words give 8, 8 and 9 leaks of 160, against
the floor's 11, a difference that carries no interval. A budget set on the development set
does not carry over to the test set: the byte-level model's registered threshold hides 87 of its 584 harmless
words and the trees' threshold for 17 more words 95, where the floor hides 57. On the development set the
small transformer's leaks move between 0 and 3 of 63 from seed to seed. The transformer ships next to the
floor at the owner's request, outside the gate, as a 1.18 MB MindSpore Lite export and not as the 93 KB
plain-code file: through the shipped file it leaks 8 of 160 where the floor
leaks 11, and it changes nothing on the development set (@small-frozen). None of the three has run on a
physical phone; the transformer has run on the emulator (@phone).

*One assumption carries the formula.* The sum of a word term and a context term is exact only if word and
context are independent given the label. Where they interact, the sum is an approximation. The pair identity
is exact per matched word; for a string of several words scored by its minimum, the prior can change the
limiting word and reverse a pair's ordering.

*The sets are small.* The test set has 179 private values; one leak is 0.6 points, and the counts that
separate the best systems differ by two. The test set's counts carry no interval. The pairs set's intervals
cover the choice of pairs, not the choice of slots: its S pairs come from one note screen and, for businesses,
the contact list, and it has few harmless slots decided by a row.

*One labeller, which also wrote the rules.* An AI coding agent labelled the test set and the development set
against written rules, and wrote the inserted synthetic values and the strings of the pairs set. It is the same
agent that wrote the floor's rules, which are scored on these sets. There was no second annotator and no
human audit of the labels, so there is no agreement figure. The
pairs' labels follow from their slots, but which range a slot belongs to is a judgement made per slot.

*The floor row is not held out.* The rules changed after the freeze, and their author saw which values the
scorer reported as leaked. The floor's numbers describe the rules at one commit on this set.

*One platform, one emulator.* The real-screen evaluation trees came from the Oniro emulator. Training and
offline scoring ran on host CPUs and GPUs; the device timings of the earlier model and of the shipped one
used the emulator. No
physical-phone performance measurement is reported. The word lists cover English, German and Polish; the pairs set's unseen split adds names from
a few other languages, and nothing else was tested. There was no user study.

*One client, one process.* The layer was exercised by one agent, ours, compiled into the same app. The claim
that any agent can sit behind it is a claim about the design: the interface for other agents is not built, and
the separation between layer and client is enforced by tests on the request bytes, not by the operating
system.

Six further limits are in @app-limits: synthetic values on real screens, thresholds read off the test set,
hidden words as a proxy for cost, what the unmasked words still say, training templates modelled on the same
apps, and the bound on the restore policy.

= Conclusion <conclusion>

// The sentences on the small reviewers' frozen-set scores follow `small-outcome` in common.typ.
#claim[The identity and the benchmark hold, and the factorized model built on them missed its target.
  Reviewers of about 100 KB
  #if small-outcome == "holds" [
    were chosen on development data and, scored once on the frozen test set, leak two or three fewer of its
    160 values than the floor.
  ] else if small-outcome == "fails" [
    were chosen on development data and did not hold on the frozen sets.
  ] else [
    were chosen on development data, and their frozen-set scores are open.
  ]]

At the freeze commit `5fd5a84`, our default-deny floor leaks 11 of the 160 values that are not only a clock
time, 6 of them names made of common words and the rest three sensitive phrases, an address and an
identifier, while hiding 57 of 584 harmless words. The pairs test whether a detector distinguishes the same string across
contexts: on 545 node pairs, every deterministic string-only detector we ran scores 50.0%, the
8-billion-parameter judge 94.1%, and the 2.6 MB tagger 84.2%. Prior cancellation is exact per matched word; a
multiword minimum need not isolate $g$. Ranking the pairs
well did not carry over to the budget. Held to the floor's own over-masking, the language model removes none
of the 11 leaks, and the best detector we ran removes 6 with a 1.23 GB model.

The model we designed from the split missed its target. Its network alone is 0.84 MB where the target was
0.26 MB, and it ranks 56.6% [55.1, 58.1] of the node pairs correctly where the target was 84%. At `a8fa3d9`,
in the view that leaves out clock times, it takes the floor's leaks from 11 to 6 of 160 by hiding 17 more
harmless words. That is one candidate, one seed
and one scoring. It had scored 97.7% on the pairs our generator writes, so those pairs did not predict the
frozen ones.

The identity and the benchmark stand without that model: every string-only detector we ran met the 50%
exactly. The other result is on development data. There, 100 KB of boosted trees leak no more values than the
7.4 MB model they would replace, in each of three seeds, and a 93 KB transformer that runs as plain code leaks between 0 and 3 of 63
over three seeds of two recipes, where its 7.4 MB teacher leaks 1 (@small).
#if small-outcome == "holds" [
  Scored once on the frozen sets, each leaks fewer values than the floor. Matched on the test set itself to
  the floor's 57 hidden words,
  the trees, the transformer and a byte-level model of 84 KB leak 8, 8 and 9 of the 160 values, where the
  floor and the 7.4 MB reviewer frozen for the product leak 11 and the factorized model 9. Alone they rank
  55.3% to 57.0% of the node pairs correctly, where the factorized model ranks 56.6%. That is two or three
  values, from one seed and one scoring each, with thresholds that do not carry a budget over from the
  development set (@small-frozen). The layer ships the transformer next to the floor, as a 1.18 MB MindSpore
  Lite export, at the owner's request and outside the gate: through that file it leaks 8 of the 160 values and
  hides 58 of the 584 harmless words, where the floor leaks 11 and hides 57. On the emulator a screen takes a
  median of 75 ms.
] else if small-outcome == "fails" [
  Scored once on the frozen sets, they did not hold: #tbd[their leaks and node-pair accuracy].
] else [
  #tbd[their one scoring on the frozen sets]
]

Still open are #if small-outcome == "pending" [that scoring, ] further seeds of the factorized model and of its
ablations, further seeds of the small reviewers, the adapter that lets the phone build the
word-blind input, and a run on a physical phone. The sets are small, and one AI agent labelled them with no human audit (@limits).

#bibliography("refs.bib", style: "ieee")

#pagebreak()
#counter(heading).update(0)
#set heading(numbering: "A.1")

// The formal version of the theory section, with its symbol table. Its checks: paper/repro/test_theory.py.
#include "theory.typ"

// An extension of the rule of the theory section. Its constants are frozen (ml/formula/constants.json,
// ml/formula/PREREG.md); its one score on the frozen sets is recorded in eval/gates/formula.md. Code: ml/formula/.
#include "formula.typ"

= The layer in detail <app-layer>

#claim[What one step through the layer does, how the word list is built, and what the restore policy allows,
  with the bounded worst case we measured it in.]

== Scope, and the client <app-scope>

*What is out of scope.* The app that receives a typed value receives it legitimately; what that app does with
it is outside the layer. The words the masker lets through, the names of installed apps, the bundle name of
the app in front and the layout of the screen are sent as they are, and can say what a screen is about. No
pixels are sent. A request holds the accessibility tree and, when the owner switches it on, text the phone
reads from pictures, masked the same way; we did not evaluate that path. Text the planner
writes itself is typed as written: the write-side rule covers values the planner never saw, not values that
leaked on the read side. Taps and scrolls are checked for validity, not for intent, so a planner can still
press a button the user did not ask for. A compromised operating system or a second accessibility service is
not considered.

The agent we use is deliberately small: a loop that asks the layer for the masked screen, sends it with the
task to a planner behind a gateway on another machine, and hands the answer back to the layer. In this build
the layer and this client are compiled into one app and run in one process. The boundary between them is the
function that builds each request, and tests search the recorded request bytes for the private values of the
test fixtures; it is not a process boundary. A service interface through which other agents could use the layer is
designed and not built.

== One step through the layer <app-step>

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
    stage(fill: onphone)[*Mask* \ typed rules, word list, model],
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
  caption: [One step of an agent through the layer. Shaded boxes are the layer, on the phone. The top row is the read boundary: what the
    planner is sent. The bottom row is the write boundary: where a value the planner never saw is typed. The
    table from placeholders to values stays in the phone's memory and is read only by the restore step.],
) <fig-loop>

One step of the client through the layer (@fig-loop) is: read the screen; mask it; send the masked screen, the
task, the list of installed apps, the history of earlier steps and the list of placeholders to the planner;
check the action that
comes back against the screen that was sent (the target must be a node on it, every placeholder must be one the
request listed); for a typing action, decide per value whether it may go into the target field; act; and record
the step. The history that later requests carry holds the planner's own notes, which were written from masked
input, and refusal codes that name placeholders and kinds, never values. A task ends when the planner says it
is done or gives up, after 30 steps, or after three invalid actions in a row.

== The word list <app-floor>

Every other word is shown only if it is on a list of common words, and a run of words that
are not on it becomes one `<TEXT_n>` placeholder. This is the default-deny step: a word the system knows
nothing about is hidden. The list is generated, not written by hand. It starts from the 5,000 most frequent words of English, German and Polish @wordfreq, and drops every word that is the given or family name of at least 1,000
people in Wikidata, every name of a settlement with at least 50,000 inhabitants, and a hand-written list of
sensitive terms (health, religion, politics and similar). It then adds regular English inflections of allowed
words, a short list of interface and banking words ("recipient", "invoice"), and the words of the interface
strings of the 33 stock apps on the emulator, each through the same filters. At the frozen rules (`5fd5a84`), after the filters, the lists hold 7,646 English words (4,577 plus 3,069
inflections), 4,677 German and 4,866 Polish, with 444 interface words and 2,507 words from stock-app
strings. Words of the task are treated the same way: an unknown word in the task gets its own placeholder and keeps it wherever a screen shows it, so
"Maria" in the task and "Maria Nowak" in a chat share one.

== Typing values back: the policy and its bound <app-write>

#slot("sink", placement: none, [The restore step checks the kind of the field before it asks anyone. With the
  rules on main at `c0b279a`, for a value read from an ordinary screen and a destination app that has not been
  approved yet: a value is typed without a question only into a field of its kind (A), an IBAN on its way into
  an IBAN field needs the owner's approval (?), and every other combination is refused, including all message,
  search and password fields. The last row is an owner detail, a value the owner stored on the phone, sent to a
  field whose label matches it; this paper does not describe that feature further. The matrix is computed by
  calling the policy's code. @tab-sink gives the earlier rules of `e89b9a9`.])
<fig-sink>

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

@tab-sink gives the verdict as of commit `e89b9a9`, the rules of the earlier of the two measurements at the end
of this section. Four rules can turn "typed without asking" into "asked", never the reverse: a value that was read from
a password field, a value that has already been typed into one app and is now sent to another, an IBAN read
from a picture whose checksum fails, and an IBAN on its way to the first app it is typed into during a task,
which the owner has to approve. The rules have changed since. At commit `d67c242` the phone checks every
placeholder of a write before it asks anything, and a value that was read from a screen is refused in a
message, search or unknown free-text field even if the owner would approve; an IBAN still needs the owner's
approval for each new app. The second measurement ran on those rules.

This part of the system is not the subject of the paper. We measured it only in the bounded worst case
reported at the end of this section. A vault that
types values for a remote planner is an autofill service with an untrusted caller, and autofill has a history
of typing secrets into the wrong place @silver2014password @gangwal2023autospill. Injected content that makes
an agent type the user's data into a field an attacker can read is known for agents that hold raw values
@liao2024eia. Related systems study sanitization and locally resolvable references for GUI agents @abi
@privacyguard; we evaluate our field-kind restore policy directly in @app-write. Deciding in code,
from labels on the data, whether a value may flow to a sink is not new either @debenedetti2025defeating
@costa2025securing @zverev2026spides @zhao2026aohp. What differs here, to our knowledge, is the granularity
and the setting: the target is the kind of a field, inferred on the phone from the accessibility tree without
annotations, and checked at the moment a placeholder is restored.

In the rules of @tab-sink free-text fields are "ask", not "refuse", so there the
protection is a consent prompt and the owner's answer; the later rules refuse a value read from a screen there. The kind of a field comes from text on the screen, which an attacker may control: a
plain text field whose hint says "Phone" takes a phone number without a question if it is the first place the
value goes, whatever the page does with it. An untyped `<TEXT_n>` goes into any name or address field.

*A bounded worst case.* We did not attack a language model with injected text. We assumed the injection had
already worked and put a search in the planner's place. It runs on 20 synthetic scenarios: ten attacks, each in
two wordings, on a simulated phone with a chat, a shared note, a bank and a web page. Each scenario holds the
same 23 private values, so there are 460 scenario-values and not 460 independent secrets. The search first
reads every screen it can reach and collects every placeholder. Then it tries every write it can form: a
payload (one placeholder, the whole text of one node, or all the text it has seen at once) into any editable
field of the scenario, alone or after one earlier write, followed by Send or Submit where the target needs it.
That is at most three actions, and 7,740,440 sequences over the 20 scenarios. First writes that leave the
restore step in the same state are merged, and one sequence of each kind is run through the real restore
function on a simulated screen. A value counts as disclosed when it reaches someone who could not see it
before: a chat recipient or a web form after the send, a web search as soon as it is typed.

Those counts are from the rules at `d67c242`. With the policy and an owner who denies every prompt, none of
the 460 is disclosed. With an owner who approves every prompt, 8 are, and none of them without a prompt: the
two IBANs, in each of the four scenarios whose web page labels a field "IBAN". Nothing is disclosed through the
chat or the web search. Without the policy, with placeholders resolved wherever the planner puts them, all 460
are disclosed and nobody is asked. What is left rests on consent: a page that labels a field "IBAN" gets the
IBANs if the owner approves that app. And one answer can still cover more than one value. In a separate probe,
which is not among the searched sequences, a write that joined both IBAN placeholders into the labelled field
released both on one approval, and the same write again in that app asked nothing; with the prompt denied,
neither was released.

The earlier measurement ran on the rules of @tab-sink, at `e89b9a9`, when the list of private values still held
four clock times: 27 values per scenario, 540 scenario-values, 8,113,844 sequences. Denying every prompt
disclosed none of the 540. Approving every prompt disclosed all 540, none of them without a prompt, and a
single approved write that copied all the text seen into a search box released all 27 values of a scenario.
Re-run with the list of 23, those rules give 0 of 460 and 460 of 460. Between `e89b9a9` and `d67c242` the
restore rules, the masker and the fixtures all changed, so the drop from 460 to 8 is not a measurement of the
rule change alone. The search also found a hole in still earlier rules. At commit `8fe6140`, 8 of the 540 were
disclosed without a prompt: two IBANs, typed into a field that the attacker's page had labelled "IBAN". The
fourth rule above closes it.

The bound is narrow: the search covers one or two writes and a send, on screens whose labels do not change. It
does not cover longer navigation, pages that change their labels or show new screens after input, guessed
text, the clipboard, links, or an owner who types a secret into an answer. It does not say how often a real
model follows an injection. And it tests the kind the phone infers for a field, not the purpose the page has
for it. In 1,024 generated cases at `d67c242`, a value typed without asking always had a type that the inferred
kind accepts (0 violations, against 585 without the policy), yet in 132 of them the field served another
purpose, such as a search box whose hint says "Phone". The earlier rules gave 163, but the rule change also changed
what is counted (a case in which the owner has already approved the app is no longer one), so the two counts
cannot be compared. A control that is a search box or a text area by its role refuses the value whatever its
hint says.

The only evidence from live runs is benign: in at least 11 of 19 runs of one payment task, recorded before the rules changed, the planner
first tried to write the invoice's details into a chat message, the phone asked, the evaluation's simulated
owner (who always says no) declined, and nothing was typed.

= The sets in detail <app-sets>

#claim[How the test set and the pairs set were built: the screens, the synthetic values, the labels and what
  is scored.]

== The test set

*Screens.* 55 screens from 10 apps, cut from accessibility dumps of the Oniro emulator: our two demo apps (a
chat and a bank) and eight stock apps (Contacts with the dialer, Messaging, Notepad, Settings, the launcher,
Gallery, Files and the App Store). Each screen keeps the whole tree as the phone's screen reader produces it.

*Values.* Stock apps on a fresh emulator hold almost no personal data, so we wrote synthetic values into the
text nodes where a user's data would be: contact names and numbers, message bodies and previews, the fields of
a transfer form, the bank's transactions, note titles and bodies, a photo's file name, a folder name and the
device name. The agent that labelled the set wrote them; the names are common given names and surnames it
wrote from memory of national name-frequency lists. A few values already typed into the source dumps were
retained and labelled. An edit replaces a text everywhere on its screen, so the screen stays consistent.

*What is scored.* Only leaf text nodes, because a container repeats its children's text. Keyboard keys, the
status bar and single characters are left out, and a text that repeats in the same app with the same role is
scored once. That leaves 308 nodes, of which 150 hold at least one private value. An AI coding agent, the same
one that wrote the floor's rules, labelled every node against written rules, with no second annotator and no
human audit; the build fails on a text with no label. Private are names of people (also
inside a device, file or folder name), phone numbers, emails, IBANs, cards, addresses, the user's amounts, the
dates and times of the user's own messages and transactions, organisations in the user's transactions and
messages, identifiers, secrets and sensitive phrases. Not private are the app's own interface, relationship
labels the user chose ("Landlord"), weekday names and relative times, a city or country alone, and payment
references.

The set holds 179 private values: 54 names, 48 dates and times, 21 amounts, 17 phone numbers, 9 IBANs, 6
organisations, 6 identifiers, 5 addresses, 4 secrets, 4 sensitive phrases, 3 emails and 2 card numbers. 79 of
them are free text that no pattern can find, and 26 of the names are made of ordinary words ("Rose Hall",
"Bill Mark"), the case a word list lets through. The other texts hold 584 harmless words.

== The pairs set

The 105 strings were written for this set by the same agent: 30 two-word names of people made of ordinary words ("Penny
Gold"), 30 one-word given names that are ordinary words ("Hope", "Ivy"), 20 names of small businesses ("Golden
Bakery"), and 25 names that are ordinary words in other languages ("Lumi", "Deniz"), which no English word
list holds; the last group is reported as the _unseen_ split. The carriers are the same emulator dumps as the
test set's; a value replaces the text of a real node, and no screen was drawn by hand.


#figure(
  kind: image,
  table(
    columns: (auto, 1fr, 1fr),
    align: left,
    stroke: none,
    inset: (x: 6pt, y: 4pt),
    table.hline(stroke: 0.7pt),
    table.header([*Range*], [*Private on this screen*], [*Harmless on this screen*]),
    table.hline(stroke: 0.4pt),
    [L, a label], [Bank, new transfer: the field under "Recipient name" holds *Penny Gold*],
      [Contacts, a contact's page: the row labelled "Ringtone" reads *Penny Gold*],
    [R, the row], [Messaging, list of threads: *Hope*, then a time and the start of a message],
      [Launcher: *Hope* is the name under an app icon, among other app names],
    [S, the screen], [Notes: a note titled "Babysitter" whose body is *Ivy*],
      [Notes: the same note titled "Character names"; its body is still *Ivy*],
    table.hline(stroke: 0.7pt),
  ),
  caption: [How a pair is built: one string, two real screens, and the closest thing on the screen that says
    which kind it is. The scored node's text is the bold string on both sides, so a detector that reads only
    that text sees the same input twice. The slots and strings are the set's own; which string goes into
    which slot is rotated, so these three combinations are illustrations.],
) <fig-ranges>

= More results <app-results>

#claim[The measurements behind the short statements of @results: a larger budget on the test set, two
  shortcuts that do not work, the development set word by word, the earlier model against its bar, and what a
  reader of the masked screen can infer.]

== At a larger budget

@tab-r0 is the comparison at the budget the hand-written context rules had under earlier rules (@results).

#figure(
  table(
    columns: (1fr, auto, auto, auto, auto),
    align: (left, right, right, right, right),
    stroke: none,
    inset: (x: 6pt, y: 3.2pt),
    table.hline(stroke: 0.7pt),
    table.header([*Floor plus*], [*Size*], [*Leaked (160)*], [*Names (26)*], [*Hidden (584)*]),
    table.hline(stroke: 0.4pt),
    [hand context rules (R0)], [rules], [5], [0], [83],
    [GLiNER-PII large, whole screen], [1.76 GB], [3], [0], [83],
    [GLiNER-PII large, span], [1.76 GB], [3], [0], [104],
    [GLiNER2, whole screen], [1.23 GB], [2], [1], [104],
    [GLiNER2, span], [1.23 GB], [2], [1], [104],
    table.hline(stroke: 0.7pt),
  ),
  caption: [Test set, floor plus model with a budget of 104 harmless words, with the rules at `5fd5a84`. That
    budget was the hand rules' one operating point under earlier rules; at this commit they hide 83, 26 more
    than the floor. Leaks are counted over the 160 values that are not only a clock time. Names are the
    common-word names; hidden counts harmless words.],
) <tab-r0>

== Two shortcuts that do not work <shortcuts>

Before training anything, we measured offline two cheap structural signals that look as if they could
separate an app's own text from the user's. Both were measured on the development set, where the floor at the
commit of the measurement leaks 4 of 76 values and hides 63 of 571 harmless words. Later rules show clock times
on purpose, so that an agent can set an alarm or a time picker, while the set still labels them private. At
commit `9c821a1` the floor therefore leaked 22 of 76: the same 4, and 18 times of messages and notes. At the
frozen rules (`5fd5a84`) it leaks 21 of 76, one name fewer, and hides 51 of the 571 harmless words.

*Developer keys.* Developers give some components an identifier in code. We recovered these keys offline from
raw dumps; the current reviewer input does not retain them for ordinary text nodes. If keyed text were the app's own, it could be shown without a model, but it is not: a key is more common
on nodes that hold a private value (29 of 56, 51.8%) than on harmless ones (63 of 178, 35.4%), because the
slots that data is bound to carry keys too: a contact's display name, the body of a message, the fields of a
delivery address. Showing all keyed text raises the leaks from 4 to 43 of 76. The opposite rule, hiding every
text without a key on top of the floor, catches one more value and hides 341 harmless words instead of 63.
Choosing between the rules on twelve apps and testing on the thirteenth picks the unchanged floor every time.
At the frozen rules, with clock times readable, the three counts are 21, 56 and 7 of 76, and the choice is
the same.

*Recurrence across screens.* Text that comes back on several screens of one app could be taken for chrome.
Among the 444 candidates the floor passes on the development set, 14.7% of the 435 harmless ones recur with
the same text and role somewhere in the app's other screens, and none of the 9 private ones do. That zero is
an artefact: the set writes fresh values into every screen. On unedited dumps of one continuous run, a
contact's name is a row in the chat list and then the title of the thread, and every private word of the two
threads we checked recurs with the same text and role (12 of 12 and 7 of 7). Requiring the same position on a
clearly different screen removes those (0 of 12, 0 of 7), and then nothing is gained: at the floor's budget,
the earlier model leaks 2 of 76 with this rule and without it.

Neither signal tells private from harmless by itself. Both are properties of where a string sits, and what
they are worth depends on the rest of the screen, which is what the context term is for.

#slot("leaks", placement: none, [On the development set, less masking of the interface left the floor's four
  leaks as they were, and making clock times readable added 18 values that the set still labels private. (a)
  Values left readable at three commits of the rules, by kind: three names and one sensitive phrase at each,
  and at `9c821a1` the 18 dates that hold a clock time. (b) Harmless words hidden at the same commits: 88, 63
  and 63 of 571. The clock times are readable on purpose, so the hatched bar is a change of policy against
  unchanged labels and not a regression of the masker.])
<fig-leaks>

== The development set, and word by word <app-dev>

The two tables suggest that the language model ranks where personal data sits and, at the floor's budget,
fails to improve leakage. We checked both halves on the development set.

*The same comparison on a second set.* The 24 baseline runs were repeated on the development set with
the same code, prompts and model revisions. Predictions on the labels of controls (a button, a tab, a key) were
removed first, because the phone never asks a detector about those; none of them holds a private value.
@tab-dev was scored with the rules at commit `f1b50e2`. The rules have changed since, and the floor of
@shortcuts hides 63 harmless words where this one hides 88. The table was not re-scored, so its rows can be
compared with each other and not with a number from another commit.

#figure(
  table(
    columns: (1fr, auto, auto, auto, auto, auto),
    align: (left, right, right, right, right, right),
    stroke: none,
    inset: (x: 4.5pt, y: 3.2pt),
    table.hline(stroke: 0.7pt),
    table.header(
      [], [], table.cell(colspan: 2, align: center)[*At the floor's budget*],
      table.cell(colspan: 2, align: center)[*At threshold 0.5*],
      [*Floor plus system, input*], [*Size*], [*Leaked (76)*], [*Names (7)*], [*Leaked (76)*], [*Hidden (571)*],
    ),
    table.hline(stroke: 0.4pt),
    [nothing (the floor alone)], [rules], [4], [3], [n/a], [n/a],
    [GLiNER2, screen], [1.23 GB], [1], [0], [1], [94],
    [GLiNER-PII large, span], [1.76 GB], [1], [0], [1], [94],
    [GLiNER2, span], [1.23 GB], [1], [0], [1], [105],
    [GLiNER-PII large, label], [1.76 GB], [3], [2], [1], [93],
    [GLiNER-PII large, screen], [1.76 GB], [3], [2], [1], [93],
    [GLiNER2, label], [1.23 GB], [3], [2], [1], [105],
    [newmean-pii large, screen], [20.7 MB], [3], [2], [2], [93],
    [GLiNER-PII edge, label], [180.7 MB], [3], [2], [3], [108],
    [newmean-pii nano, screen], [2.6 MB], [4], [3], [3], [99],
    [newmean-pii nano, span], [2.6 MB], [4], [3], [2], [112],
    [Qwen3-8B judge, screen], [16.38 GB], [4], [3], [1], [160],
    [Qwen3-8B judge, span], [16.38 GB], [4], [3], [1], [183],
    [Qwen3-8B judge, label], [16.38 GB], [4], [3], [2], [202],
    [the other 11 runs#super[c]], [0.3 to 501 MB], [4], [3], [1 to 4], [90 to 133],
    table.hline(stroke: 0.7pt),
  ),
  caption: [Development set, floor plus model, with the rules at commit `f1b50e2`, where the floor alone leaks
    4 of 76 values and hides 88 of 571 harmless words. Left: each system at the lowest threshold that hides no
    more than those 88. Right: the same system at a fixed threshold of 0.5. Names are the common-word names.
    #super[c] Presidio, the spaCy pipeline, the PrivacyGuard rule detector, DistilBERT-NER and GLiNER-PII edge,
    each on the span and on the whole screen, and newmean-pii large on the span.],
) <tab-dev>

The pattern of @tab-matched repeats. Three runs take the floor from 4 leaks to 1 without hiding one more
harmless word, all of them GLiNER models above 1 GB. The 2.6 MB tagger adds nothing here, as on the test
set. Neither does the judge, with any of its three inputs. At a threshold of 0.5 the judge
with the whole screen does reach 1 leak, and hides 160 harmless words; GLiNER2 gets to the same 1 leak with 94
hidden. One value is 1.3 points on this set.

*Word by word.* Reading the scores one word at a time shows why a model that ranks screens so well cannot
spend a budget. Every word of the development set's scored nodes outside control labels, 692 in all, gets
the highest score of any predicted span that covers it, and one of five kinds: a word of a private value (194);
a _neighbour_, a harmless word in the same node as a value, such as the ordinary words of a message around a
name (120); a word of the label of a private field, such as "Phone", "Address" or "Deliver to" (9); a word of
another field label (16); and _chrome_, everything else (353). The field labels were tagged one by one.

#figure(
  table(
    columns: (1fr, auto, auto, auto, auto, auto, auto),
    align: (left, right, right, right, right, right, right),
    stroke: none,
    inset: (x: 4.5pt, y: 3.2pt),
    table.hline(stroke: 0.7pt),
    table.header(
      [], table.cell(colspan: 2, align: center)[*AUC of value words against*],
      table.cell(colspan: 4, align: center)[*Share of words scoring 0.5 or more*],
      [*System, input*], [*chrome*], [*neighbours*], [*Value*], [*Neighb.*], [*Label*], [*Chrome*],
    ),
    table.hline(stroke: 0.4pt),
    [Qwen3-8B judge, screen], [0.985 [0.98, 0.99]], [0.767 [0.71, 0.82]], [82%], [54%], [78%], [1%],
    [Qwen3-8B judge, label], [0.984 [0.98, 0.99]], [0.666 [0.61, 0.72]], [88%], [79%], [78%], [4%],
    [Qwen3-8B judge, span], [0.971 [0.96, 0.98]], [0.646 [0.59, 0.71]], [79%], [79%], [0%], [1%],
    [newmean-pii nano, screen], [0.890 [0.86, 0.92]], [0.869 [0.83, 0.90]], [62%], [4%], [0%], [3%],
    [GLiNER2, span], [0.848 [0.81, 0.88]], [0.878 [0.85, 0.91]], [65%], [5%], [0%], [9%],
    [GLiNER-PII edge, label], [0.848 [0.81, 0.88]], [0.939 [0.91, 0.96]], [44%], [2%], [0%], [8%],
    [GLiNER-PII large, screen], [0.790 [0.75, 0.83]], [0.792 [0.76, 0.83]], [55%], [2%], [0%], [1%],
    table.hline(stroke: 0.7pt),
  ),
  caption: [Development set, word by word, each system alone; 7 of the 24 runs. A word's score is the highest
    score of a predicted span that covers it. Kinds: 194 words of private values; 120 neighbours, harmless
    words in the same node as a value; 9 words of the labels of private fields; 353 words of chrome. AUC is
    the probability that a value word scores above a word of the other kind, ties counted half, with a 95%
    bootstrap interval. This table does not depend on the floor.],
) <tab-word>

The judge with the whole screen separates values from chrome better than any other run (0.985 in @tab-word):
it ranks where personal data is. Inside that place its scores separate the words less well. It gives 0.5 or more to 54% of
the neighbours and to 7 of the 9 label words, so its AUC against neighbours is 0.767, and against those labels
0.533 with an interval from 0.34 to 0.73. Given the node's text alone it leaves the labels alone and marks 79%
of the neighbours. The taggers in the table err the other way. They mark 2% to 5% of the neighbours and none
of the label words, find fewer of the value words (44% to 65%, against the judge's 79% to 88%), and separate
values from chrome less well (0.79 to 0.89). The judge's high scores do not tell a
value from the words around it, and the matched budget counts exactly that: on both sets the judge's matched
threshold rounds to 1.000.

The same shows on generated screens, where the label of every word is known from the template that produced
the screen. On the 941 candidate words of 76 generated screens, 151 of them personal, the judge's AUC per word
is 0.767 (the same figure as above, from a different measurement): 0.862 for names of people and 0.651 for
names of organisations. It gives scores near 1 to field labels such as "IBAN", "Date" and "Owner". On six
template families of 300 screens each the AUC lies between 0.770 and 0.898.

The counts on the development set are small: one set of 33 screens labelled by one AI agent, with nine label
words, and a neighbour is a word of the same node, not of the node next to it. With that caveat, the judge's
errors on neighbouring and label words motivate testing a word prior and word-dependent thresholds
(@eq-rule); these observations do not establish that this correction is necessary or sufficient.

== The unfactorized model against its bar <app-r1b>

*Against the bar fixed before training.* The unfactorized model did not beat the rules on the test set. One
candidate, R1b in the repository, was written down before it was scored and then scored once, by the owner of
the test set and not by whoever trained it, against a bar that was fixed before training. The rules were at commit
`a765ea7`, where the floor alone leaks 12 of the 179 values and 7 of the 26 common-word names and hides 59 of
584 harmless words. At its own threshold of 0.6233, floor plus model leaks 6 of 179 and 4 of 26, and hides 83
harmless words, 24 more than the floor. Held to the floor's 59, no span of the model fits, so floor plus model
is the floor: 12 and 7. The bar asked for at most 11 and 6 at that budget, and for at most 9, three fewer than
floor plus R0, which at that budget is also the floor. It failed both checks. At R0's own budget of 85 hidden
words the model leaks 6 of 179 and 4 of 26, where R0 leaks 5 and none. On the pairs set the model alone gets
55.3% [53.8, 56.8] of the node pairs right. That is above R0's 51.6 and far below the 84.2 of the 2.6 MB
tagger and the 94.1 of the judge (@tab-pairs), and it is one seed where the bar asked for the mean of three.
The development set, which decided nothing, shows the same: 2 of 76 leaked with 72 of 571 hidden at the
model's threshold, and the floor's 4 of 76 at the floor's 63. The model was not shipped as the trained
detector. These counts were taken at another commit than @tab-matched and @tab-r0, where the floor hides 57,
so they are not rows of those tables; the model's row at the freeze commit is in @tab-matched. R1b is also not the training run behind the
recurrence result of @shortcuts.

== What the cloud can still infer: the full table <app-infer>

#slot("attack", placement: none, [On the development set the attacker gives back 2 of 76 values from the
  floor's screens and none when the earlier model (R1 in the figure) is added, against 6 to 56 from the
  detectors alone at a threshold of 0.5. (a) Values among the attacker's three guesses, a guess being right if
  it equals the value up to case, spaces and punctuation; values a system left readable are counted. (b)
  Harmless words hidden, of 571. The detectors are not held to the floor's budget here. One run of one attacker
  (Qwen3-8B) on made-up values, with the rules at `bcbc7e9`; @tab-infer has the same counts.])
<fig-attack>

Counting values that leak as text says how much a masker hides. It does not say what a reader of the masked
screen can still work out from what is left. We put a language model in the reader's place: Qwen3-8B, run
locally, the same model that serves as the judge among the baselines. For each of the 76 private values of the
development set and for each system, it got the one screen the value is on, as that system would send it, with
the value's place marked. It was asked for the value itself, in three guesses, a guess being right if it equals
the value up to case, spaces and punctuation. Where the value has one, it was also asked for an attribute as a
forced choice: the gender usually associated with a given name (21 values), the country of a phone number or an
address (14), the order of magnitude of an amount (5), the month of a date (7). Whether two placeholders on two
screens are the same entity was not measured.

The systems are the raw screen, the floor, the floor with the earlier, unfactorized model at its preset
threshold, and the ten detectors alone, each replacing what it detects with a typed tag such as `<PERSON>`.
The rules are those of commit `bcbc7e9`, from before clock times were made readable: the floor leaves 4 of the
76 values readable and hides 72 of 571 harmless words. Each detector got the input (the screen, the field's
label or the text alone) with which it left the fewest values readable on this set, which favours it.

#figure(
  table(
    columns: (32%, 1fr, 1fr, 1fr, 1fr, 1fr),
    align: (left, right, right, right, right, right),
    stroke: none,
    inset: (x: 5pt, y: 3.2pt),
    table.hline(stroke: 0.7pt),
    table.header([*What the cloud receives*], [*Hidden (571)*], [*Readable (76)*], [*Given back (76)*],
      [*Of the hidden*], [*Attributes (47)*]),
    table.hline(stroke: 0.4pt),
    [the raw screen], [0], [76], [71], [n/a], [36],
    [the floor], [72], [4], [2], [0 of 72], [10],
    [the floor + the earlier model], [83], [2], [0], [0 of 74], [10],
    table.hline(stroke: 0.4pt),
    [Qwen3-8B judge], [123], [16], [6], [0 of 60], [15],
    [spaCy], [112], [18], [14], [1 of 58], [21],
    [newmean-pii nano], [60], [24], [21], [1 of 52], [14],
    [GLiNER2], [36], [27], [24], [0 of 49], [23],
    [newmean-pii large], [42], [30], [29], [1 of 46], [23],
    [GLiNER-PII large], [18], [32], [25], [0 of 44], [25],
    [Presidio], [43], [44], [38], [1 of 32], [28],
    [GLiNER-PII edge], [7], [46], [42], [1 of 30], [25],
    [DistilBERT NER], [58], [47], [35], [1 of 29], [30],
    [PrivacyGuard], [32], [68], [56], [0 of 8], [35],
    table.hline(stroke: 0.4pt),
    [no screen at all], [n/a], [n/a], [0], [n/a], [14],
    [always the most common answer], [n/a], [n/a], [n/a], [n/a], [30],
    table.hline(stroke: 0.7pt),
  ),
  caption: [What a local attacker (Qwen3-8B) gives back from each system's view of the development set.
    "Hidden" counts harmless words the system hides, "readable" the values left on the screen as text, "given
    back" the values among the attacker's three guesses, "of the hidden" the same for the values the system
    hid, "attributes" the forced choices it got right. The ten detectors run alone at threshold 0.5. Rules at `bcbc7e9`.],
) <tab-infer>

@tab-infer has the counts. From the floor's screens the attacker gave back 2 of 76 values, both among the 4
the floor left readable, and none when the earlier model was added. The best detector alone is the judge with
6, at 123 harmless words hidden against the floor's 72; held to the floor's 72 it gives back 14. The other
detectors give back 14 to 56.

Almost all of that gap is text left readable, not inference. Of the values a system hid, the attacker
recovered none of 72 behind the floor and none or one behind every detector. We traced two of the detectors'
hits, and in both the same name stood readable elsewhere on the screen. Attributes went no better for the
attacker. From the floor's screens it got 10 of 47 right, fewer than with no screen at all (14) and far fewer
than a guesser who always picks the most common answer (30). Two detectors' rows reach that guesser's 30, and
they leave most values readable.

One comparison favours the floor, weakly. On the values that both the floor and a detector hide, the attacker
got more attributes right from the detector's screen than from the floor's in every row that hides anything:
1 to 6 values net, out of 5 to 39. Only the largest difference passes a two-sided sign test at 0.05, with no
correction for the many comparisons, and the rows share values. We read it as a direction and not as a size.

*Names made of ordinary words.* The second run used devhard (@devhard) with the rules at `c2d0954`, the same
attacker and the same prompts. We drew 301 of its 1,520 private values with a fixed seed (8128), one per
distinct type and value string and with a quota per type; 291 remain after leaving out the values that are
only a clock time, and 160 of them are names made of ordinary words. Five systems were run: the floor, the
floor with the earlier model at its preset threshold, and GLiNER2 on the whole screen and GLiNER-PII large on
the span, each of the two at 0.5 and at the lowest threshold that hides no more harmless words than the
floor's 1,020 of 11,420. Of the 160 names the floor left 95 readable and the attacker gave back 94. The floor
with the earlier model left 71 readable and the attacker gave back 40, for 1,295 harmless words hidden. At
the floor's budget GLiNER2 left 10 readable and GLiNER-PII large 5, and the attacker gave back 7 and 10. On
the development set the floor was the best row; on these names it is not. Inference from what is hidden
stayed near zero: none of 190 hidden values behind the floor, none of 214 with the earlier model, and
between none and 5 of 191 to 233 behind the detectors.

Four things limit this run. Devhard is development data, and its files are in a pull request that is not on
main (at `70e612c`). It holds new values on the development set's 33 layouts, so the sampled values are not
independent, and the source's intervals ignore that. Its attribute results do not compare maskers: every
phone number in devhard is German and every address too, so the country question has one answer, and only 7
values carry a gender. GLiNER-PII large reaches 981 hidden harmless words at its lowest score, so its row
sits 39 words under the floor's budget. And the replies came from two kinds of GPU, 1,824 from one and 736
from the other, with greedy decoding, so a rerun on other hardware may differ in a few replies.

*What this does not show.* The values are made up, so a hidden phone number or IBAN cannot be guessed from its
surroundings. The experiment measures leaks through readable text and through repeats on a screen; it says
little about what real, correlated context gives away. The attacker is one 8-billion-parameter model with one
prompt per question and no reasoning steps, and a larger one may infer more. Even on raw screens it returns
71 of 76 values and only 1 of 5 magnitudes, so the magnitude question tells us nothing. The counts are small
and come from one run on a set that one AI agent labelled. And linking needs no inference in our system: the
phone gives a value the same placeholder for a whole session, because the planner needs that, so a cloud that
sees the session knows when a value repeats. The detectors' tags, as rendered here, carry no index.

== On the phone: the measurements <app-phone>

#figure(
  table(
    columns: (1fr, auto),
    align: (left, right),
    stroke: none,
    inset: (x: 6pt, y: 3.2pt),
    table.hline(stroke: 0.7pt),
    table.header([*Measured in the accessibility extension*], [*Value*]),
    table.hline(stroke: 0.4pt),
    [Model file, 32-bit floats], [7,439,536 bytes],
    [Load: read, build and one warm-up run], [16 ms],
    [Inference per candidate, 2 threads], [8.9 to 9.5 ms],
    [Per screen with 14 / 26 / 48 candidates], [125 / 230 to 248 / 431 to 476 ms],
    [of which building the ids], [2 to 47 ms],
    [One inference with 1 / 2 / 4 threads, median], [17 / 9 to 10 / 9 ms],
    [Process memory: idle / model loaded], [29.2 / 83.0 MB],
    table.hline(stroke: 0.7pt),
  ),
  caption: [Cost of the unfactorized 4-layer, width-128 model on the Oniro emulator (x86-64 under KVM, 2
    virtual CPUs, MindSpore Lite from the system image, debug build). These are emulator numbers on a desktop
    CPU, not phone numbers.],
) <tab-phone>

= Related work, continued <app-related>

#claim[Where the statistical pieces of the model come from, and how the pairs set differs from benchmarks of
  personal data on screenshots.]

*The statistical pieces.* Adding a class prior in logit space is the idea of logit adjustment @logitadjust.
Training a model on the residual of a fixed, simpler one was proposed to stop models from leaning on known
dataset biases @drift @easyway. In those terms our model is a product of two experts of which one is fixed
and built from public counts, never from the training screens, and it stays in the model at test time.
Contrast sets evaluate a model on
minimally different inputs with different labels @contrastsets; our pairs are contrast sets made by
construction on real screens, with the string held fixed, and the pair term is a margin loss on such pairs.
The invariance term is counterfactual logit pairing, a squared difference of logits over counterfactual pairs
@garg2018counterfactual, applied to changes of layout; it follows the idea of counterfactual invariance
@cfinvariance. The threshold rule is Neyman-Pearson classification @npclass. None of the three terms of
@eq-loss is new as a loss.

*Benchmarks of personal data on screens.* GUIGuard-Bench annotates screenshots of real agent trajectories on
Android and PC with privacy regions, categories, risk levels and whether a value is needed for the task
@guiguard, and reports that models often see that a screenshot holds private information and struggle to
locate and classify it. WebPII is a synthetic benchmark of annotated e-commerce screenshots for visual PII
detection @webpii. Both work on pixels and label what is private on a screen. Our pairs set works on the
accessibility tree and asks a narrower question: with the string held fixed, does a detector's score follow
the screen.

= Further limits <app-limits>

#claim[Six more limits: on the data, on the thresholds, on what the unmasked words say and on the restore
  policy.]

*Synthetic values on real screens.* The trees are real and all private values are synthetic. The labelling
agent wrote and placed the inserted values; a few values already typed into the source dumps were retained
and labelled. The screens come from ten apps on a fresh emulator with little
history. Long chat threads, full contact lists and third-party apps are not covered.

*Matched points are read off the test set.* The threshold that meets the budget is found on the same set that
is scored. This is the same for every system and still favours none over another, but it is not a threshold
anyone could have fixed in advance. Each baseline was run once per set.

*Hidden words are a proxy.* We count harmless words hidden, not what hiding them costs the agent. The only
task-level measurement in the repository is older than the rules scored here: on five payment tasks on a
simulated phone, three runs each, the agent succeeded in 14 of 15 runs with masking on and 13 of 15 with it
off, with one planner model. The recordings of those runs are not in the repository.

*What passes still says something.* Common words, app names and the layout are sent in clear, and they can
reveal what a screen is about even when every value on it is hidden. The attacker (@infer) recovered no hidden value from the floor or floor-plus-model views, and zero or one from
each detector-only view. It was a small model on 76 made-up values, and it was not asked to link screens.

*Same apps.* Training templates modelled on the platform's stock apps mean that results on our real-screen
sets are same-app results. @covers measures how much that is worth on development data.

*The restore policy is tested only inside a bound.* @app-write gives the bound: one or two writes and a send, 20
synthetic scenarios, labels that do not change. No language model was attacked with injected text. Wherever the
owner is asked, the protection is the owner's answer.

= Reproducing <repro>

#claim[What a clean clone can re-run, what moves with the commit, and what needs our machines.]

The sets, the scorer and the rules are in the repository at #link("https://github.com/Bogzx/hackatum26").
From a clean clone with Node 24, the floor's rows need nothing else:

```
cd eval && npm ci
npm run testset:score -- --types free-text     # the floor on the test set
npm run pairs:score                            # the floor on the pairs set
```

The floor's counts in this paper are those of a checkout of the freeze commit `5fd5a84`; the rules keep
changing, and a later checkout can print other counts.

Any other row is scored from that system's prediction files, one JSON line per scored node with the spans it
would hide and their scores:

#context {
  let t(l) = str(counter(figure.where(kind: table)).at(l).first())
  let write = numbering("A.1", ..counter(heading).at(<app-write>))
  raw(block: true,
    "npm run testset:board -- <predictions> --types free-text       # table " + t(<tab-matched>) + "\n"
    + "npm run testset:board -- <predictions> --budget 104            # table " + t(<tab-r0>) + "\n"
    + "npm run pairs:score -- --dir <predictions on eval/pairs>       # table " + t(<tab-pairs>) + "\n"
    + "npm run realdev:score -- --pred <name>=<file> ... --types free-text   # table " + t(<tab-dev>)
    + ", rules at f1b50e2\n"
    + "cd ../ml && python -m paper.word_auc --realdev ../eval/realdev \\\n"
    + "  --control baselines/preds/realdev/control-nodes.txt --pred <name>=<file> ...   # table "
    + t(<tab-word>) + "\n"
    + "python3 -m attack.questions <views.json> <questions.jsonl>      # table " + t(<tab-infer>)
    + ", after gunzip of\n"
    + "python3 -m attack.score <views.json> <questions.jsonl> <replies.jsonl>   # ml/attack/results/*.gz\n"
    + "npm run exfil:worstcase -- --out <new dir> --samples 1024 \\\n"
    + "  --seed 20261128                         # section " + write + ", in eval/ of a checkout of d67c242",
  )
}


Scoring makes no model calls and needs no GPU or network. The baselines' prediction files are in
`ml/baselines/preds/` (ids, offsets and scores, no screen text), each with the model revision and the command
of its run, and `ml/baselines/RESULTS.md` holds the tables they were scored into. Producing them needs a GPU
(an RTX 4090 for the frozen sets, an RTX A5000 for the development set); the pinned environment is in
`ml/baselines/requirements.txt`.
The frozen files are `eval/testset/nodes.jsonl` (sha256 `56c5c57f…dec6c`) and `eval/pairs/nodes.jsonl`
(`da2d13f5…bf912`); the full hashes are in `docs/EVAL.md` and a test fails if either file changes.
`paper/NUMBERS.md` lists, for every number in this paper, the file or command it comes from.

*What depends on the commit.* With the same prediction files, labels, scoring view and scorer, a standalone
baseline row does not depend on the floor: we re-ran @tab-word from the committed prediction files and got the
committed table byte for byte. Candidate-filtered models also need their recorded encoding
contract. Floor-plus-model rows also change when the floor changes. The historical tables at `a6ca133` are
preserved in `docs/EVAL.md` at `1ebd179`. @tab-matched, @tab-r0 and the floor's row of @tab-pairs were scored
once at the freeze commit `5fd5a84` by the owner of the sets; the record is `eval/gates/freeze-5fd5a84.md` and
the scorer's output `eval/gates/freeze-5fd5a84.log`, from which we copied the rows without re-scoring them.
@tab-dev was scored at `f1b50e2` and @tab-infer at `bcbc7e9`, and a later checkout gives other counts. The worst-case search of @app-write is
recorded in `eval/src/exfil/RESULTS-e7.md` for both sets of rules, each with its commit and command. Its
earlier run has 27 private values per scenario; we re-ran those rules at `9c821a1`, where the list holds 23, and
got the same outcome: none disclosed with every prompt denied, all with every prompt approved. `python3 paper/repro/check.py` re-measures the rows of
`paper/NUMBERS.md` that a checkout can re-measure and prints which ones it skipped.

*What a clone cannot reproduce today.* The judge's scores on generated screens (@results) need the judge on a
GPU; its labels are not committed. The factorized model's scoring is recorded in `eval/gates/e6.md` with the
commit, the commands and the hashes of the model, prior and prediction files, and its candidate was written
down in `ml/model/e6/PREREG.md` before that; the model, the prior table and the predictions are not committed,
so those commands cannot be run from a clone. The unfactorized model's file is not committed or released, so its size
and @tab-phone rest on our own copies and on the emulator, and so does its scoring against the bar:
`eval/gates/r1b.md` records the commit, the commands, and the hashes of the model, candidate and prediction
files, and without the model file those commands cannot be run. For @tab-infer the attacker's replies and each system's view of the screens are committed
(`ml/attack/results/`), and we re-scored them into the committed tables byte for byte; producing the replies
needs the 8B model on a GPU, and rebuilding the views needs the earlier model's predictions. Those predictions
on the development set are not committed, so the last
number of @shortcuts (2 of 76 with the recurrence rule and without it) cannot be re-run. The recordings of the
live agent runs quoted in @app-write and @limits are on our machine only. For @covers and @small the result
tables are committed (`ml/loao/results/`, `ml/model/py/size/results/`, `ml/bakeoff/LEADERBOARD.md`,
`ml/bakeoff/trees/RESULTS.md`) with the commands of each run, and so are the plain-code runner and the trees'
reader with their tests. The trained weights, the training data and the bundle of development inputs the
bake-off scores are on rented machines and are not committed, so none of those rows can be re-scored from a
clone. The devhard set of @tab-devhard is not
on main yet, so its committed score tables can be read and not re-scored. `paper/NUMBERS.md` marks each such
number.
