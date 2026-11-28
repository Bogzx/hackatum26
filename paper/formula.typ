// Included by paper.typ after theory.typ; no packages, downloads or global style changes.
// Symbols extend theory.typ's table (Y, w, c, sigma, s, pi, beta, g_theta, tau, H, L, B keep their meaning there).
// Code and data: ml/formula/ (fit.py, curve.py, costs.py, apply.py + prereg.sh); every number is a row of
// NUMBERS.md, section "The House Rules rule". Pre-registered: ml/formula/PREREG.md, constants sha256 59669e01...
#import "common.typ": tbd, claim

= The House Rules rule <formula>

#claim[Three small corrections to the sum, each derived from one stated assumption and fitted on development
data only. One survives: the word's weight should depend on the kind of slot it sits in. The other two add
nothing on our data and are dropped.]

The model of @theory-model adds a word term and a context term and hides a candidate when the sum passes one
threshold. We change it in three steps. The word's weight may depend on the kind of slot it sits in; the phone may
add what it has itself seen of the word; and the threshold may depend on what hiding costs in that kind of slot.
The decision becomes

$ s^star (w, c, d) = beta_(kappa(c)) thin beta^top pi(w) + alpha thin g_theta (c) + b
  + Lambda_d (w) - ln(1 + eta thin r_(kappa(c))), quad "hide" <==> s^star > tau. $ <formula-rule>

With $beta_kappa = 1$ for every kind, $alpha = 1$, $b = 0$, $Lambda_d = 0$ and $eta = 0$ it is the model of
@theory-model again, and $tau$ is still the one threshold that matched over-masking sets.

#table(
  columns: (1.1fr, 4fr), inset: (x: 5pt, y: 3pt), stroke: none,
  table.hline(stroke: 0.5pt), table.header([*Symbol*], [*Meaning*]), table.hline(stroke: 0.3pt),
  [$kappa(c)$], [Slot kind of the candidate's node, read from its role, flags and number of words and never from
    the word: _input_ (an editable field), _prose_ (four or more words), _row_ (clickable), _static_ (the rest).],
  [$beta_kappa, macron(beta), delta_kappa$], [Weight of the word evidence $beta^top pi(w)$ in slot kind $kappa$;
    $beta_kappa = macron(beta) + delta_kappa$, pooled towards the common weight $macron(beta)$.],
  [$omega$], [Prior scale of the deviations, $delta_kappa tilde cal(N)(0, omega^2)$; $omega = 0$ gives one
    weight for every kind.],
  [$alpha, b$], [Scale of the context logit and offset, fitted with the $beta_kappa$.],
  [$d$], [The phone: the screens it showed earlier in the same app.],
  [$k_d^+(w), k_d^-(w)$], [Number of those screens on which $w$ was part of a name typed into a name field, and
    part of a control's label.],
  [$nu, pi_0$], [Strength of the word's prior on the phone, in pseudo-observations; its prior log-odds
    $pi_0(w) = macron(beta) thin beta^top pi(w) + b$.],
  [$Lambda_d (w)$], [Log Bayes factor of the phone's own observations of $w$; zero when it has none.],
  [$r_kappa$], [Chance that the planner acts on a node of kind $kappa$ in a step, from recorded sessions.],
  [$C_"hide", C_"leak", eta$], [Cost of hiding a harmless word and of leaking a private one;
    $C_"hide" (kappa) = C_0 (1 + eta thin r_kappa)$, so $eta$ prices a needed node in hidden words.],
  [$s^star$], [Logit of the rule; @formula-rule.],
  table.hline(stroke: 0.5pt),
)

== Term 1: a weight per slot kind

@theory-model needs $W$ and $C$ independent given $Y$; @theory-interaction names what is left over when they are
not. Our running example is such a case: "Corner Market" as the other side of a payment is a business name in a
transaction row, and a business name is far more likely there than in a message. The assumption we put in its
place is weaker. Let the context act on the word evidence only through a finite partition $kappa(c)$ of slots, and
let it change the evidence's strength, not its direction:

$ ln frac(P(w | Y=1, kappa), P(w | Y=0, kappa)) = beta_kappa thin beta^top pi(w), quad
  W perp C | (Y, kappa). $ <formula-kind>

Bayes' rule then gives @formula-rule with $Lambda_d = 0$ and $eta = 0$: the context term is unchanged, and the word
term gets one weight per kind. This is the first-order interaction term on that partition. With four kinds and
devhard's 1,125 personal candidates among 9,685, two of the kinds hold a single label (every _row_ candidate is
harmless, every _input_ candidate personal), so each weight gets a Gaussian prior around a shared one,
$delta_kappa tilde cal(N)(0, omega^2)$, and the fit is the maximum a posteriori of a logistic regression on
$beta^top pi(w)$ per kind and $g_theta (c)$, with an intercept $b$.

The pair identity changes in a way that can be checked. Within a pair the word is the same, so

$ Delta = (beta_(kappa(c^+)) - beta_(kappa(c^-))) thin beta^top pi(w) + alpha (g_theta (c^+) - g_theta (c^-)). $
<formula-pair>

When both screens put the word in the same kind of slot, the prior still cancels. When they do not, a strong name
prior now helps the private side if its slot weighs words more. A detector that reads only the string still has
$Delta = 0$ and scores exactly one half (@theory-half).

== Term 2: what the phone has seen

The rate at which a word is private differs between phones: on one, "Rose" is a contact; on another, a colour. Let
the occurrences of $w$ on phone $d$ be exchangeable draws with rate $theta_w$, and take as prior
$theta_w tilde op("Beta")(nu sigma(pi_0), nu sigma(-pi_0))$, whose mean has log-odds $pi_0$. A name typed into a
name field is an observed $y = 1$, the word in a control's label an observed $y = 0$. The posterior predictive in
log-odds, minus the prior's, is the device term:

$ Lambda_d (w) = ln frac(nu thin sigma(pi_0 (w)) + k_d^+(w), nu thin sigma(-pi_0 (w)) + k_d^-(w)) - pi_0 (w). $
<formula-device>

It is zero without observations, and it grows as observations accumulate, at a speed set by $nu$. With
$nu -> 0$ a single sighting in a name field gives $Lambda_d -> infinity$, so the name is hidden on every later
screen. That limit is the name memory the layer already keeps.

*Dropped.* On devhard, with the earlier screens of the same app taken from the training dumps of
`eval/train-real`, $k_d^+$ never fires: those screens carry other synthetic names. $k_d^-$ fires on 320
candidates, none of them personal, and all of them were already scored low. No value of $nu$ moved the mean
leak count at the chosen $omega$. The frozen sets have no sessions, so the term is off there as well.

== Term 3: what hiding costs

Bayes' decision rule with asymmetric costs hides a candidate when its posterior odds exceed
$C_"hide" \/ C_"leak"$. Hiding a harmless word costs readability everywhere, and more where the planner needs the
node to act. With $C_"hide" (kappa) = C_0 (1 + eta thin r_kappa)$ and $C_"leak"$ the same for every kind, the
rule is @formula-rule with a per-kind shift $-ln(1 + eta thin r_kappa)$. The constant $C_0 \/ C_"leak"$ is what
matched over-masking sets through $tau$, so $eta = 0$ is matched over-masking itself. We measured $r_kappa$ from
376 recorded agent sessions (2,035 steps, no model calls): the planner acts on row text in 0.118 of the steps that
show a row, on static text in 0.063, on prose in 0.049, and never on the text of a filled input.

*Dropped.* On devhard every $eta > 0$ at the chosen $omega$ leaked more: the mean rose from 229.6 at $eta = 0$ to
231.2, 235.8 and 237.6 at $eta = 10, 100, 1000$. Its gain, if there is one, would be in task success, and nothing
offline measures that.

== Fitting and selection

All constants were fitted on development data; the frozen sets were not read. The selection rule was written down
before E6's development scores existed. Each of devhard's five apps is scored by the fit on the other four, with
the repository's own scorer, at five over-masking budgets, from the floor's own (1020 harmless words hidden) up
to 1420. The criterion is the mean number of values leaked (of 1,260). A term stays only if it lowers the mean against
the rule without it, and ties go to the simpler rule. The grid was $omega in {0, 0.25, 0.5, 1, 2}$,
$eta in {0, 10, 100, 1000}$ and $nu$ off or in ${0.1, 1, 10}$.

#figure(
  image("figs/out/formula.svg", width: 100%),
  caption: [The prior should count about twice what E6 gave it; with a weight per slot kind, devhard leaks fewer
    values at the larger budgets. Left: the weight of the word evidence per slot kind, fitted on all of
    devhard, with 95% intervals from 1,000 resamples of its 33 layouts; E6 as trained is 1, and one weight for all
    kinds fits 2.05. Right: values leaked (of 1,260) at five budgets, each app scored by a fit on the other four.],
) <fig-formula>

#block(breakable: false, table(
  columns: (2.6fr, 1fr, 1fr, 1fr, 1fr, 1fr, 1fr), inset: (x: 4pt, y: 3pt), stroke: none,
  align: (left, right, right, right, right, right, right),
  table.hline(stroke: 0.5pt),
  table.header([*Values leaked at budget*], [*1020*], [*1070*], [*1120*], [*1220*], [*1420*], [*mean*]),
  table.hline(stroke: 0.3pt),
  [floor alone], [308], [308], [308], [308], [308], [308.0],
  [floor + E6 as trained], [306], [291], [265], [203], [176], [248.2],
  [floor + E6, one weight refitted], [295], [244], [244], [230], [169], [236.4],
  [*floor + the rule*], [*295*], [*245*], [*244*], [*210*], [*154*], [*229.6*],
  table.hline(stroke: 0.5pt),
))

Dropping each term in turn from the full rule ($omega = 2$, $eta = 10$, $nu = 1$; mean 231.2) gives 236.0 without
term 1, 231.2 without term 2, and 229.6 without term 3. Term 1 stays, and the other two go. The fitted constants,
relative to E6's own prior term: $beta_"input" = 0.77$ $[-0.48, 3.82]$, $beta_"prose" = 2.01$ $[1.51, 2.89]$,
$beta_"row" = 5.89$ $[2.57, 8.17]$, $beta_"static" = 2.10$ $[1.72, 2.64]$, and $alpha = 0.90$. On realdev, at
the floor's budget, floor + the rule leaks 1 of 63 values, floor + E6 2 and the floor 3; with 9 personal
candidates on that set, one value is within noise.

== What the result can and cannot carry

These points were written down before the frozen-set score.

- *Most of the gain is a reweighting.* At the floor's own budget, one refitted weight gives the same 295 leaks as
  the rule. The prior should count about twice what E6 gave it, relative to the context network. Term 1 adds its
  gain at larger budgets (230 to 210 at 1220, 169 to 154 at 1420).
- *Two weights are set by one-label kinds.* The row and input weights are fitted on kinds where devhard has only
  harmless or only personal candidates, which is why their intervals are wide.
- *The chosen $omega$ is the edge of the grid.* The grid was fixed in advance, so the edge was kept.
- *devhard is small.* It has 33 layouts, each in 20 variants, and the intervals resample layouts.

#tbd[the one pre-registered score on the frozen sets: floor + the rule against floor + E6 at matched over-masking,
and on the pairs set]
