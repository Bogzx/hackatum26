// Included by paper.typ after theory.typ; no packages, downloads or global style changes.
// Symbols extend theory.typ's table (Y, w, c, sigma, s, pi, beta, g_theta, tau, H, L, B keep their meaning there).
// Code: ml/formula/ (fit.py fits, apply.py + prereg.sh apply the frozen constants). Constants: TBD until frozen.
// An included file does not see paper.typ's definitions, so the TBD marker is repeated here with the same look.
#let tbd(body) = highlight(fill: rgb("#ffe08a"))[*TBD* (#body)]

= The House Rules rule <formula>

#block(fill: rgb("#f0f3f5"), inset: 7pt, width: 100%)[
  *Three small corrections to the sum, each from one stated assumption, with constants fitted on development data
  only.*
]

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

The device term is the conjugate update of the word's rate on this phone. If its occurrences are exchangeable
draws with rate $theta_w tilde op("Beta")(nu sigma(pi_0), nu sigma(-pi_0))$, a prior with log-odds $pi_0$, and a
name field shows $y = 1$ while a control's label shows $y = 0$, then

$ Lambda_d (w) = ln frac(nu thin sigma(pi_0 (w)) + k_d^+(w), nu thin sigma(-pi_0 (w)) + k_d^-(w)) - pi_0 (w). $
<formula-device>

With $nu -> 0$ a single sighting in a name field gives $Lambda_d -> infinity$: the name is hidden everywhere after
it. That limit is the name memory the layer already keeps: a name typed into a name field is hidden on every later
screen.

#tbd[the derivation of each term (half a page each), the fitted constants with intervals, the ablation (each term
dropped in turn, leave-one-app-out on the development sets), and the one pre-registered score on the frozen sets]
