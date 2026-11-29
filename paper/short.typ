// Two-page summary of paper.typ (an early write-up); paper/build.sh writes it to short.pdf.
// Same rules as the paper: a number appears here only if it is in paper.typ and has a row in paper/NUMBERS.md
// (the table's last column names the row), and a result that is not measured yet is #tbd[...].

#import "common.typ": tbd, slot, e6-outcome

#set document(title: "House Rules: an on-device layer that hides personal data from phone agents, and the words a word list cannot judge: two-page summary")
#set page(paper: "a4", margin: (x: 2cm, y: 1.6cm), numbering: "1")
#set text(font: "New Computer Modern", size: 10pt, lang: "en")
#set par(justify: true, leading: 0.58em)
#show heading: it => block(above: 1em, below: 0.5em, text(size: 11pt, it))
#show figure.caption: set text(size: 9pt)
#show table: set text(size: 9pt)
#show table.cell: set par(justify: false)

#align(center)[
  #set par(justify: false)
  #text(size: 14pt, weight: "bold")[House Rules: an on-device layer that hides personal data \ from phone agents, and the words a word list cannot judge]
  #v(0.2em)
  #text(size: 9.5pt)[Two-page summary of an early write-up (`paper.pdf`), 2026-11-29, not a complete or
    peer-reviewed paper. All private values inserted into the evaluation screens are synthetic; the
    accessibility trees come from real emulator screens.]
]

= The layer

An AI agent that operates a phone sends what is on the screen to a model in the cloud. House Rules is a layer
for OpenHarmony between any such agent and the screen. It alone reads the screen, it replaces private text
with placeholders before an agent sees it, and it types a real value back only into a field that takes that
kind of value, or after the owner agrees.

#slot("system", placement: none, width: 70%, [House Rules is the only component that reads the screen: the planner sees
  placeholders, and a real value is typed only into a field of its kind. The values are synthetic.])

= The words a word list cannot judge

The layer hides text by default: patterns catch values that have a form, and every other word is hidden unless
it is on a list of common words. Among what still gets through are common words that are private where they sit.
"Corner Market", a made-up shop, is private in a bank's list of transactions and harmless as the title of the
shop's own app. The string alone cannot settle it.

#slot("pairs", placement: none, width: 62%, [The same word is private on one screen and harmless on another, so a deterministic detector
  that scores the word alone gets exactly one half on such pairs, and only the context can separate them.])

= Two terms, and what follows

We write the log-odds that an occurrence of a word $w$ in a context $c$ is personal as a prior for the word
plus a score for the context,

$ op("logit") p(w, c) = beta thin pi(w) + g_theta (c), $

which is Bayes' rule when word and context are independent given the label. For one candidate word on two
screens the prior cancels: $op("logit") p(w, c^+) - op("logit") p(w, c^-) = g_theta (c^+) - g_theta (c^-)$. A deterministic detector that
reads only the string therefore scores exactly one half on such pairs, whatever its size, and a benchmark of
such pairs measures what a detector takes from the screen.

#slot("frontier1", placement: none, width: 67%, [Context separates identical words, and a larger deterministic detector that
  reads only the string still ties at exactly 50%. Left: systems with a measured file or directory size. Right:
  systems whose reported size is a parameter estimate, so only their accuracy is drawn. The dashed corner is
  the target fixed before training for the factorized model (E6), not a result. E6 is one seed scored once:
  its x-coordinate is the network file only, with the prior table extra; it scores core-selected candidates,
  and pairs with no candidate on either side tie.])

= What we measured

#figure(
  table(
    columns: (1.5fr, 1.1fr, 1.2fr),
    align: (left, right, left),
    stroke: none,
    inset: (x: 5pt, y: 2.4pt),
    table.hline(stroke: 0.7pt),
    table.header([*Measurement*], [*Value*], [*Row in `paper/NUMBERS.md`*]),
    table.hline(stroke: 0.4pt),
    [Private values the floor leaks, frozen test set], [11 of 160], [Floor at the freeze commit `5fd5a84`],
    [Harmless words the floor hides there], [57 of 584], [same row],
    [Detectors that read only the string, node pairs], [50.0% [50.0, 50.0]], [Text-only systems on node pairs],
    [8-billion-parameter judge with the whole screen, node pairs], [94.1% [92.3, 96.0]],
      [Qwen3-8B judge, whole screen, node pairs],
    [2.6 MB tagger with the whole screen, node pairs], [84.2% [81.3, 87.3]], [Every other row of table 4],
    [The judge on top of the floor, at the floor's over-masking], [11 of 160 leak],
      [Floor + Qwen3-8B judge at matched over-masking],
    [Best detector on top of the floor at that budget (1.23 GB)], [5 of 160 leak],
      [Floor + baselines at the floor's budget],
    [Worst-case restore: disclosed with every prompt denied / approved / without the policy],
      [0 / 8 / 460 of 460], [Worst-case restore, the rules at `d67c242`],
    [The factorized model: network file, node pairs, leaks on top of the floor],
      [0.84 MB; 56.6% [55.1, 58.1]; 6 of 160 against the floor's 11, at 17 more words hidden],
      [E6: target and outcome],
    table.hline(stroke: 0.7pt),
  ),
  caption: [The numbers of this summary. Pairs are the 545 node pairs of a set of 650; intervals are 95%
    bootstrap intervals over pairs, which ignore that pairs share strings and screens. The test set has 179 synthetic private values on real OpenHarmony screens;
    leaks are counted over the 160 that are not only a clock time, which the rules show on purpose. The floor
    and baseline rows use the freeze commit `5fd5a84` and the floor's budget of 57
    (`eval/gates/freeze-5fd5a84.md`); the E6 row uses `a8fa3d9` and budget 74 = 57 + 17.],
)

Held to the amount of over-masking the rules already cause, the judge catches none of the floor's 11 leaks,
despite its strong ranking.
#if e6-outcome == "meets" [
  The factorized model meets the target we fixed before training, at most 0.26 MB and at least 84% on node
  pairs: #tbd[file bytes, node-pair accuracy, leaks of 179].
] else if e6-outcome == "misses" [
  The factorized model misses the target we fixed before training, at most 0.26 MB and at least 84% on node
  pairs, on both counts: its network alone is a 0.84 MB file, and it ranks 56.6% [55.1, 58.1] of the node pairs
  correctly. Three reviewers of about 100 KB, scored once
  each, leak 8, 8 and 9 when matched descriptively on the frozen set to the floor's own budget, where the 7.4 MB reviewer frozen for the product leaks the
  floor's 11. One of them, a transformer with 4-bit weights, ships next to the rules as a 1.18 MB MindSpore
  Lite file, at the owner's request and outside the gate: at its registered threshold it leaks 8 of 160 and
  hides 58 of 584. The identity and the benchmark do not depend on any of them.
] else [
  #tbd[the factorized model against the target fixed before training: at most 0.26 MB and at least 84% on
  node pairs]
]

= Limits, and where to check

The sets are small. An AI coding agent, the same one that wrote the floor's rules, labelled them and wrote
the inserted synthetic values; there was no second annotator and no human audit, so there is no agreement
figure. The real screens came from the
Oniro emulator, training and offline scoring ran on host machines, and there are no physical-phone
measurements. One agent, ours, was run against the layer, compiled into the same
app. The restore policy was measured inside a bounded search and not against a language model that was given
injected text. `paper/NUMBERS.md` gives the file or command behind every number, and `python3 paper/repro/check.py`
re-measures the rows a clone can re-measure.
