// Included by paper.typ; no packages, downloads or global style changes.
// Main-code locations below are pinned to f4509c8. E6 training code is pinned to 5de6c83;
// the scored run configuration is pinned to a8fa3d9.
// Check: python3 -m unittest discover -s paper/repro -p test_theory.py -v
#let theory-source(body) = block(above: 3pt, below: 7pt)[
  #text(size: 8pt, fill: rgb("#555555"))[#body]
]

= What the word can tell us <theory>

#block(fill: rgb("#f0f3f5"), inset: 7pt, width: 100%)[
  *The same word on two screens isolates context, but its ranking does not determine a safe masking threshold.*
]

Take the synthetic string "Corner Market": on one screen it is the other side of a user's payment, on
another a public app title. Let $W$ be one candidate word and $C$ its encoded surroundings. The identities
below separate what the word says, what its use says, and the threshold needed to hide it.

#table(
  columns: (1.1fr, 4fr), inset: (x: 5pt, y: 3pt), stroke: none,
  table.hline(stroke: 0.5pt), table.header([*Symbol*], [*Meaning*]), table.hline(stroke: 0.3pt),
  [$Y, w, c$], [Private-use label $Y in {0, 1}$; observed word, context and label $y$.],
  [$q, sigma, s$], [Class base rate $P(Y=1)$; logistic function; model logit $s=op("logit") p_theta$.],
  [$pi, beta, g_theta$], [Fixed word evidence; its weight; context logit with parameters $theta$.],
  [$J, N, c^+, c^-$], [Pair identifier, number of pairs, private and harmless contexts of the same word.],
  [$a_j, hat(A), I$], [Tie-adjusted pair credit, mean pair credit, mutual information (natural logs).],
  [$epsilon, n, f, u$], [Smoothing constant; name, firm-name and ordinary-token frequency estimates.],
  [$lambda, mu, m, T$], [Pair and invariance weights, pair margin, label-preserving layout transform.],
  [$tau, cal(T), H, L, B$], [Threshold, candidate thresholds, harmless words hidden, private values leaked, budget.],
  table.hline(stroke: 0.5pt),
)

== When log-odds add

Assume $0<q<1$ and positive probabilities at the evaluated word and context. If $W$ and $C$ are
conditionally independent given $Y$, Bayes' rule gives

$ op("logit") P(Y=1 | w,c) =
  ln frac(P(w | Y=1), P(w | Y=0)) +
  ln frac(P(c | Y=1), P(c | Y=0)) + op("logit") q. $ <theory-bayes>

Without independence, the right-hand side needs an interaction term:

$ rho(w,c) = ln frac(P(w,c | Y=1), P(w | Y=1) P(c | Y=1))
  - ln frac(P(w,c | Y=0), P(w | Y=0) P(c | Y=0)). $ <theory-interaction>

#theory-source[Algebra check: `paper/repro/test_theory.py:62` verifies both the independent case and the
  identity with $rho$ on dependent distributions.]

The implemented model replaces the two likelihood ratios with a fixed table and a learned function:

$ s_theta (w,c) = beta^top pi(w) + g_theta (c), quad p_theta (w,c) = sigma(s_theta (w,c)). $ <theory-model>

The scalar form has one prior; the vector form weights name and firm evidence separately. $g_theta$'s bias
can absorb the base-rate offset. The table is a frequency ratio from other populations, not a
measured phone-screen posterior, and a fitted $beta$ does not make independence true. For example, $C$
keeps the word's shape, and business names and given names occur in different roles. *The magnitude of this
dependence is unmeasured.* The word-identity ablation tests the cost of the additive restriction; it does
not by itself estimate $rho$ or conditional mutual information.
#theory-source[E6 snapshot `5de6c83`: `ml/model/py/e6_train.py:85` (scalar/vector prior), `:218`
  (sum), `:52` (bias); `ml/model/js/src/e6-encode.ts:40` removes matching word keys while retaining shape.]

== What a matched pair measures

When both sides have the same word and the same prior, subtracting cancels the word term exactly:

$ Delta_j = s_theta (w_j,c_j^+) - s_theta (w_j,c_j^-)
  = g_theta (c_j^+) - g_theta (c_j^-). $ <theory-cancel>

So a change to the prior cannot change this word's ordering. A deterministic string-only score $d(w)$
ties with itself on every pair:

$ hat(A)_d = 1/N sum_(j=1)^N
  (bb(1)[d(w_j)>d(w_j)] + 1/2 bb(1)[d(w_j)=d(w_j)]) = 1/2. $ <theory-half>

Here $bb(1)$ is an indicator. This is a finite-sample identity with half credit for a tie, not a confidence
claim. It assumes identical detector inputs; a context-dependent floor can break that premise. For
independent stochastic calls, symmetry gives one half in expectation, not necessarily in a realized run.
#theory-source[`paper/repro/test_theory.py:79` checks cancellation and string-only ties on matching word
  spans in committed `devpairs-v2` predictions and `ml/tests/data/devpairs-cut/`; scorer credit:
  `ml/model/py/pairs_score.py:34`. These numerical checks are not an E6 performance measurement.]

*A multiword node has a different score.* The scorer uses the least-covered letter or digit, which becomes
the minimum of word scores when predictions cover whole words. Adding different priors to different words
can change which word attains that minimum and reverse the node ordering. Exact cancellation applies
per word, not to the multiword node minimum. E6 reports context-only predictions separately.
#theory-source[`eval/src/pairs/score.ts:13` (character coverage); `ml/model/py/pairs_score.py:26`
  (development scorer); E6 `ml/model/py/e6_train.py:269` (context-only report).
  A numerical counterexample is checked in `paper/repro/test_theory.py:102`.]

The chain rule for mutual information states the same distinction without assuming independence:

$ I(Y; W,C) = I(Y; W) + I(Y; C | W), quad I(Y; W | J) = 0. $ <theory-information>

For the second identity, sample a pair $J$ and then either member with equal probability. Once $J$ is
known the word is fixed, so the word says nothing about which member is private. Context may say something;
the identity alone gives neither a model's accuracy nor a leakage bound.
#theory-source[`paper/repro/test_theory.py:110` evaluates the entropy identities on the development-pair
  fixture. This is a statement about the paired sampling design, not independence in natural phone use.]

Let $r_j^+$ and $r_j^-$ be the two members' scores. The reported ranking statistic is a matched-pair
concordance, or conditional AUC:

$ a_j = bb(1)[r_j^+>r_j^-] + 1/2 bb(1)[r_j^+=r_j^-], quad
  hat(A) = 1/N sum_(j=1)^N a_j. $ <theory-auc>

It compares only the two members of a pair. A pooled two-sample AUC also compares private and harmless
members of different pairs, and the two need not agree. For each bootstrap replicate $b$, sample $N$ pair indices
$J_(b,i)$ independently and uniformly with replacement, retaining both members:

$ hat(A)^(b) = 1/N sum_(i=1)^N a_(J_(b,i)), quad
  "CI" = [hat(A)^*_(26), hat(A)^*_(975)]. $ <theory-bootstrap>

The starred values are the sorted means of 1,000 resamples, indexed from one. This is the reported 95%
percentile interval. The TypeScript scorer uses seed 1; the development Python scorer uses seed 0 with a
different generator. Both resample *pairs*, not screens or templates. Shared-screen dependence is not
accounted for, so these intervals are not screen-cluster uncertainty estimates.
#theory-source[`eval/src/pairs/score.ts:63` (credit), `:98` (bootstrap);
  `ml/model/py/pairs_score.py:38` (development bootstrap);
  `paper/repro/test_theory.py:123` checks percentile indexing, tie intervals and the pooled-AUC distinction.]

== The prior the builder computes

Let $n(w)$ be the largest name-token share across the supported language sources, $f(w)$ the largest
firm-name-token share, and $u(w)$ the largest ordinary-token frequency. The name share averages given-name
and surname shares; missing evidence is zero. Both builders add the same small constant to each frequency:

$ epsilon = 10^(-7), quad
  pi_1(w) = ln frac(n(w)+epsilon, u(w)+epsilon), quad
  pi_2(w) = ln frac(max(n(w),f(w))+epsilon, u(w)+epsilon). $ <theory-prior>

Version 1 uses English and Polish name evidence and wordfreq for $u$. Version 2 adds German given-name
and firm evidence; its default denominator uses Leipzig token counts. Its component table stores
$[ln((n+epsilon)/(u+epsilon)), ln((f+epsilon)/(u+epsilon))]$ for the vector form of @theory-model.
The written tables round each component to three decimals. An unknown word gets zero, as does a word
whose numerator and denominator estimates are both zero. This is additive smoothing of frequencies, not a
Laplace-smoothed count model with a shared population denominator. Maxima across languages need not
sum to a probability distribution over words.
#theory-source[`ml/model/py/prior/build_pi.py:122`, `:158`, `:173`;
  `ml/model/py/prior/build_pi_v2.py:264`, `:294`, `:313`.
  `paper/repro/test_theory.py:146` checks smoothing; `:154` runs the v2 builder offline on parser fixtures.]

== The implemented training loss

The E6 objective has one term for labelled candidates, one for generated same-word pairs and one for
matched layout twins:

$ cal(L) = & bb(E)_[w,c,y] [ln(1+exp(s_theta (w,c))) - y s_theta (w,c)] \
  & + lambda bb(E)_"pairs" [op("softplus")(m - (g_theta (c^+) - g_theta (c^-)))] \
  & + mu bb(E)_[c,T] [(g_theta (c)-g_theta (T(c)))^2]. $ <theory-loss>

Here $op("softplus")(x)=ln(1+exp(x))$; the code evaluates the first term with numerically stable
binary cross-entropy on logits. The pair term uses *softplus*, not a hard hinge. Pairs share word, node
and offset but have opposite labels; twins match the same candidate before and after layout augmentation.
The invariance term compares $g$ alone. The transforms rename containers, insert wrappers or add badges.
The terms use separate minibatch means, with weights $lambda$ and $mu$; the margin is $m$.
#theory-source[E6 snapshot `5de6c83`: `ml/model/py/e6_train.py:96` (matching), `:218` (BCE),
  `:221` (softplus), `:227` (squared difference); `ml/model/py/e6_gen.py:54` (layout twins);
  `ml/model/py/gen.py:382` (transforms).
  This snapshot defines the objective. The scored run uses $lambda=mu=1$ and margin $m=1$, with learned
  $beta=0.3929622769355774$; its ablations remain unmeasured.
  Scored configuration: `ml/model/e6/PREREG.md:27-30` at `a8fa3d9`.]

== Ranking under a fixed masking budget

Let $M_tau$ be the union of floor masks and predicted spans scoring at least $tau$. For this union,
$H(tau)$ counts harmless words with any character hidden, while $L(tau)$ counts private values with any
letter or digit still visible. Lowering $tau$ can only make the mask larger. The scorer searches the finite set
of distinct prediction scores, plus the no-model-spans sentinel, at budget $B=H_"floor"$:

$ cal(T) = {+infinity} union {"predicted span scores"}, quad
  tau^* = min {tau in cal(T) : H(tau) <= B}. $ <theory-budget>

When this set is nonempty, report $L(tau^*)$ together with $H(tau^*)$. The minimum is over observed
thresholds, not all real numbers. At $+infinity$ only the floor remains, so the same-floor budget always
has a feasible point. The API also accepts other budgets: if no threshold stays within one, it returns
`over_budget` without a threshold or a matched score. A strong ranking can therefore give no improvement at
the floor's budget. This operating point is descriptive, because it uses the labels of the scored set; a
transfer evaluation must pick its threshold on calibration data and then hold it fixed on the held-out data.
#theory-source[`eval/src/testset/score.ts:86` ($H$ and $L$), `:158` (mask union), `:176` (typed
  failure), `:185` (threshold set), `:195` (search); `eval/src/replay/model.ts:35` (calibration split).
  Bake-off revision `7c6c5ef`, `ml/bakeoff/rd.mts:55`, uses the same rule with a configurable budget.]

#theory-source[Source locations refer to repository revision `f4509c8`, except the explicitly pinned E6 and bake-off snapshots.
  Recheck the identities and builder with `python3 -m unittest discover -s paper/repro -p test_theory.py -v`.]
