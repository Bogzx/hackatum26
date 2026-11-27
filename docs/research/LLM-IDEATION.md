# Getting non-obvious ideas out of LLMs and agent fleets (method, not ideas)

Written 2026-11-27 by worker r-llm-ideation (30-minute web and arXiv pass). Owner (user, 2026-11-27 22:26): "Put one
fable agent to research on the web, whawt is the best way to find new creative ideas for llms." This file adds to
`IDEA-METHOD.md` §3 and repeats none of its 11 papers except to compare. It contains no product ideas.

Labels: **V** = I read the method and results in the body. **S** = abstract or search summary only. **I** = my
inference. Most studies measure research ideas, alternative-uses tasks, slogans or consumer products, not hackathon
apps, so every transfer to our case is I.

## TL;DR: what to run next time, in order

1. **Fix the selection criteria before anyone generates**, and write them into the generator brief as a constraint.
   Have the owner score 5 example cards so the judges can be calibrated to the person who decides (§4).
2. **Build two input files in parallel in the first 30 minutes**: evidence (who hurts, with numbers and sources) and
   capabilities (what only this platform does, checked against docs or a spike). Fresh retrieved input is the lever
   that holds up; closed loops of models talking to each other do not create new material (§1, §3).
3. **Stratify, don't multiply.** One planning call maps 5-8 directions; generators are spread evenly over them, work
   alone, and each writes 5-8 ideas in one pass with the instruction to stand out from what others answering the
   same brief would write. No debate and no shared chat while generating (§1, §2).
4. **Cross the two files early, as its own phase.** Each combiner gets one evidence item and one capability, picked to
   be far apart, and must name the mechanism that joins them. This step produced our two best ideas about 2.5 hours
   in; it belongs at T+35 (§3).
5. **Keep an archive and measure the pool.** Accepted, superseded and rejected ideas (with the reason) go to later
   generators as things to move away from. Count distinct clusters that pass the gates. When a new batch adds few new
   clusters, change the input, not the number of agents (§2).
6. **Converge with structure.** Gates as specific yes/no questions with evidence, then a coarse cut by a three-model
   jury using the median, then pairwise comparison of the last 5-8 in both orders with repeats. Same card format and
   length, authors hidden, disagreement shown (§4).
7. **A human picks from the top 5 and a spike tests the riskiest one.** LLM judges overrate novelty and are weakest on
   feasibility (§4).

## 0. What happened in our run, read against the literature

Facts (from the private idea handoff, 2026-11-27): about 190 cards from 27 sliced hunters (Claude Sonnet and Haiku
plus three Codex models). On the platform criterion "would any OS add this?", 81 of 124 round-2/3 cards scored 1 of 5
and none reached 4. The two ideas the owner shortlisted came from a late synthesis step that combined a user-evidence
file with a platform-capability file. A Claude worker and a Codex worker did that step separately and reached the same
two ideas.

Why (all I, each resting on a V source in the sections below):

- **The hunters could not have produced those ideas.** Each hunter held one kind of input, a slice of user evidence
  to research. The hunter briefs named no capability file (checked in `.agents/briefs/hunt*.md`). The files the
  synthesis used, on the newest platform features plus a spike that ran one of them, were written about two hours in,
  and those features are after the models' training cutoff, so they could not come from the weights. MOOSE-Chem
  treats a new idea as background plus an inspiration that was not previously linked to it, and its whole pipeline is
  retrieve, combine, rank ([2410.07076](https://arxiv.org/abs/2410.07076)). Our hunters had the background and no
  inspiration.
- **Need-first prompts give useful, platform-neutral ideas.** In Liu et al., the top LLM ideas written from an unmet
  user need matched the top human ideas on usefulness and feasibility, and a supplied second domain raised originality
  only when it was far from the target ([2603.19087](https://arxiv.org/abs/2603.19087)). A user's pain does not
  mention a platform. The criterion that later killed the cards was also set after the round-1 and round-2 briefs
  were written, so no hunter was aiming at it.
- **More hunters mostly resampled the same region.** Effective diversity per agent fell from 1.03 to 0.47 between 3
  and 7 agents ([2604.18005](https://arxiv.org/abs/2604.18005)). A pool spread over planned directions reached the
  spread of a 150-idea unplanned pool after about 7 ideas ([2605.30150](https://arxiv.org/abs/2605.30150)). In our
  pool the share of 1-of-5 cards rose with each added batch of the same kind of input: 13 of 33, then 58 of 81, then
  10 of 10 (the merger's scores).
- **Synthesis is the move LLMs make most readily.** Given a shared set of prior works, 47-64% of LLM research ideas
  were "bridge" ideas that connect two bodies of work, against 12% of human ideas
  ([2607.01233](https://arxiv.org/abs/2607.01233)). Hand a model two files and it bridges them, competently.
- **That is also why Claude and Codex agreed.** Both got the same brief, which asked for exactly this combination,
  and the same files. Same inputs and the same dominant move give the same output.
  Mixed-model systems converge as single-model ones do ([2605.17193](https://arxiv.org/abs/2605.17193)), and
  agreement between LLM judges can reflect shared bias rather than quality
  ([2611.00491](https://arxiv.org/abs/2611.00491)). Read the agreement as "this is the obvious idea for anyone
  holding both files", which is acceptable while other teams do not hold both files. It is not a second opinion on
  quality.

What would have found them earlier (I): the capability file ready before generation; the criterion in the brief; a
combination phase after the first 10 hunters in place of 17 more hunters. `IDEA-METHOD.md` §7 already had one
combination lens out of five. The run scaled the single-input lenses and left that one for last.

## 1. Generation: what raises novelty and diversity without losing usefulness

| Method | Source | Measured | Effect | Label |
|---|---|---|---|---|
| "Stand out from other responses that might be generated for this same task" (one sentence, no examples) | [2605.30150](https://arxiv.org/abs/2605.30150), 2026 | GPT-5.4, Claude Sonnet 4.6, Gemini 2.5 Pro; alternative uses, slogans, stories; 150 outputs per cell | Mean pairwise semantic distance +0.04 to +0.06, quality proxy +0.25 to +0.38 z, 1.1x tokens | V |
| Direction stratification: one planning call proposes 5 broad directions, generation slots are spread evenly, plus the sentence above | same | same | Distance +0.17 (GPT-5.4), +0.25 (Sonnet 4.6), +0.13 (Gemini). Matches the baseline pool's region entropy after 7.4 outputs; the baseline needs 72.6 | V |
| Show earlier outputs and ask for something different (anti-anchors) | same | same | Same top tier as stratification, slightly faster entropy growth, but needs a seed pool first | V |
| Several ideas in one pass from one agent, against parallel agents with the same role prompts | [ACL 2026 Findings 1894](https://aclanthology.org/2026.findings-acl.1894.pdf) | Divergent-thinking questions, matched prompts and output count | The single agent was more diverse in every setting; parallel agents overlap because they cannot see each other's answers | V (no effect size extracted) |
| Sequential generation with memory of accepted, superseded and rejected ideas, plus repair of near-misses | IDEAgent, [2607.22375](https://arxiv.org/abs/2607.22375), 2026 | 32 CS topics; Yield = largest mutually distinct set that passes quality thresholds | 3.89x the best baseline on Yield | V method, S number |
| Structured recombination: parse two ideas into trees, merge the trees, rank by rarity, write back to text | [2504.20643](https://arxiv.org/abs/2504.20643), 2025 | Recipes, expert raters, against GPT-4o | Novelty 3.53 vs 3.15 (p=0.0009) with 80% vs 82% judged valuable; in a second, open-ended test, 76% of the top novelty quartile | V |
| Cross-domain mapping (a random second domain as inspiration) | [2603.19087](https://arxiv.org/abs/2603.19087), 2026 | Product ideas, 7 LLMs and 140 people, about 900 human raters | No gain for LLMs over all pairs (b=0.02, n.s.). Gain for the two best models on the most distant half of pairs (b=0.12) and the most distant 10% (b=0.24) | V |
| Retrieval of inspirations not previously linked to the problem | MOOSE-Chem, [2410.07076](https://arxiv.org/abs/2410.07076) | 51 chemistry papers after the model cutoff | GPT-4o keeps the true inspiration in the top 4% of a 300-paper corpus 83.7% of the time | V partial |
| Discussion structure in a multi-agent team | [2605.17885](https://arxiv.org/abs/2605.17885), 2026 | 4,541 LLM-team ideas, 341 human-team ideas, human raters, 6 applied tasks | LLM teams beat human teams (d=1.50, from novelty). For GPT-4.1, propose-compare-select cycles lifted creativity from 0.212 to 0.308. For o3-high the structure made almost no difference (0.322-0.345). A mixed team (DeepSeek-R1, Gemini 2.5 Pro, o3) did worse with structured discussion than without | V |
| Personas | same; [2604.18005](https://arxiv.org/abs/2604.18005); [2609.30492](https://arxiv.org/abs/2609.30492) | GPT-4.1 teams; 10,000 research proposals; alternative uses | No change in creativity (0.267 vs 0.269); novelty down (0.541 to 0.480), usefulness up. Expert and leader roles cut diversity (Vendi 4.65 vs 8.08) for +0.6 quality on a 10-point scale. On alternative uses, random personas gave +8.7% diversity and a persona set evolved for spread gave +78.8% (1.42 to 2.53) at -5.1% utility | V, V, V partial |
| Multi-agent debate | [2609.00683](https://arxiv.org/abs/2609.00683), 2026 | Qwen3-8B, Gemma-3-12B; 4 creative benchmarks | Standard debate gave the lowest semantic diversity, below a single agent. Role personas did not fix it. Fixed "cognitive lenses" plus seeing only the most distant peers gave +23 to +26% diversity at about the same quality | V |
| Quality-diversity and evolutionary search | Heuresis, [2606.25198](https://arxiv.org/abs/2606.25198), 2026 | 3,222 scored ML-research runs, 6 strategies | Archive methods (MAP-Elites, Go-Explore) gave the most diverse pools. No idea was rated "Original". Only one novel-side idea reached a top-10 by quality. 40 fabricated results in 1,628 runs | V |
| Tree search guided by an "idea bank": split known methods into atomic ideas, sample from the bank to steer branches, add new ideas back | [2608.08958](https://arxiv.org/abs/2608.08958), 2026 | Scientific coding task | Mean score 0.678 to 0.697 over plain tree search; prompts that favour new ideas found the rare best solutions, while more random sampling hurt | S |
| Temperature | [2609.35706](https://arxiv.org/abs/2609.35706); [2607.26899](https://arxiv.org/abs/2607.26899) | Trained small models; simulated writer pools | Temperature alone trailed guidance on what kind of creativity to pursue by 36.5 originality points. Raising temperature from 0.5 to 2.0 approached human diversity only by losing fluency | V partial, V partial |
| Extended reasoning | [2607.01233](https://arxiv.org/abs/2607.01233), 2026 | Qwen3-8B, DeepSeek-V4-Flash | Thinking mode narrowed the range of idea types (bridge ideas 49.7% to 71.1% on Qwen3-8B) | V |

Reading (I):
- The cheap controls work on current frontier models: one sentence, a direction plan, several ideas per call. They
  cost almost nothing and should be in every generator brief.
- Verbalized sampling ([2510.01171](https://arxiv.org/abs/2510.01171), already in `IDEA-METHOD.md`) and the "stand
  out" sentence are the same idea: ask the model to reason about the population of answers. I found no 2026 study that
  overturns it.
- Originality is paid for in feasibility. Across ideas, originality and feasibility correlate at r=-0.74, and
  "worth investing in" follows usefulness (r=0.71), not originality (r=0.23) (Liu et al., V). For a judged demo, start
  from a real need and add one distant element. Don't maximise novelty.
- Debate and long discussion belong in convergence. They raise quality and lower diversity.
- Search loops spread a pool. They did not make any single idea more novel, and they need a fabrication check.
- Scaffolds can hurt. In Ideation Arena some agent frameworks scored below their own base model
  ([2608.29696](https://arxiv.org/abs/2608.29696), S for this point).
- Extended reasoning narrowing the idea types conflicts with the chain-of-thought result in `IDEA-METHOD.md` §3
  (2402.01727, GPT-4). It was measured on two small or mid-size models. Open point: don't raise generator effort and
  expect variety from it.

## 2. Mode collapse in fleets, and how to measure diversity

- **Collapse comes from the interaction structure.** In 10,000+ proposals over 20 topics, dense communication and
  authority roles sped up convergence. A blind-writing first round (nominal group technique) gave the highest starting
  diversity, and subgroups kept disagreement alive longer ([2604.18005](https://arxiv.org/abs/2604.18005), V). The same
  paper reports that stronger, more aligned models add less diversity per sample (abstract).
- **Closed loops don't recover.** Multi-LLM systems run for 200-1,000 rounds without outside information converged
  semantically across model families. Thirteen interventions were tried (decoding, prompts, mixing models, more or
  fewer agents, noise, activation steering, RL for diversity). None reliably restored within-run diversity, and the
  RL variant reached cross-run diversity through nonsense text ([2605.17193](https://arxiv.org/abs/2605.17193), V
  partial). New material has to come from outside the loop (I).
- **Simulated diversity is below human diversity.** Persona pools built from real participants' backgrounds, on
  GPT-4o mini, Claude Sonnet 4.6 and Qwen3.5-27b, were less diverse than every human pool; the best (Claude) recovered
  75.3% of the human-only pool's diversity. AI ideation compressed diversity while AI refinement of a person's own
  idea kept it ([2607.26899](https://arxiv.org/abs/2607.26899), V partial; a metaphor-writing task). This supports the
  human-seeds step in `IDEA-METHOD.md` and suggests humans write first and the model refines.
- **Vendors differ more in habits than they used to, and each model repeats itself more.** A study of 18 models, 279
  questions and 150,000+ answers found that from 2024 to 2026, 17 of 25 measures moved toward each model's answers
  resembling its own, while 14 of 21 cross-model measures moved apart ("Revisiting LLM Homogeneity Through a
  Multidimensional Lens", read through a Chinese write-up: [woshipm, 2026-11-17](https://www.woshipm.com/ai/6493015.html),
  V for the article, S for the paper). So a second vendor is worth having as an independent generator, and repeated
  calls to one model are worth less (I). It does not contradict the closed-loop result above, where the models talk
  to each other.
- **A practitioner version**: persona-conditioned agents raised judged diversity by 4.1 points on a 10-point scale in
  an agency's workflow, and the LLM judge scored the human gold set 1.32 points higher than humans did
  ([2510.15568](https://arxiv.org/abs/2510.15568), V partial).

Measures used, and what we should use:

| Measure | Used in | Note |
|---|---|---|
| Vendi score (effective number of distinct items from an embedding similarity matrix) | 2604.18005 | Agreed with human pairwise diversity judgments 87% of the time, the best of three metrics |
| Mean pairwise embedding distance; entropy over semantic regions; rarefaction curves (diversity against pool size) | 2605.30150 | Rarefaction shows when more samples stop adding regions |
| Duplicate rate at cosine > 0.8 | Si et al. (in `IDEA-METHOD.md`) | Simple; what our merger does by hand |
| Yield: largest mutually distinct set that passes quality thresholds | 2607.22375 | Closest to what we want: distinct cards that survive the gates |
| Blind human ratings of novelty and usefulness | 2605.17885, 2603.19087 | Split-half reliability .81 for originality and .56 for "worth investing in" (Liu et al.) |

Caveat (V, Heuresis): "A diverse population does not imply that any single idea is novel." Diversity tells us when to
stop sampling. It does not pick the winner.

For us (I): embed the cards, cluster them, and report per round the number of clusters, the new clusters this round,
and the clusters that pass the gates. Stop a round when new clusters fall under about a fifth of the batch (my
threshold, not from a paper).

## 3. Inputs: what kind produces the best ideas, and is a synthesis step supported?

- **Synthesis of two evidence sets is supported, with a warning.** MOOSE-Chem builds ideas as background plus
  retrieved inspiration and rediscovers published hypotheses that way (V partial). Structured recombination beat direct
  generation on novelty at similar value (V). A combinatorial-innovation search for research ideas beat two baselines
  on diversity (0.898 vs 0.867 and 0.680), novelty (0.133 vs 0.107 and 0.067) and share of high-scoring ideas (0.184
  vs 0.026 and 0.013); in its ablation, one agent with the same knowledge search scored higher on diversity and
  novelty than the multi-agent version, so the search over knowledge to combine carried the gain
  ([2604.20548](https://arxiv.org/abs/2604.20548), V partial; automatic metrics). The warning is that
  bridging is the model's default, so everyone with the same two inputs gets the same bridge
  ([2607.01233](https://arxiv.org/abs/2607.01233), V). The advantage is in holding inputs others lack.
- **Distance between the two inputs matters.** Near pairs gave nothing; the most distant pairs gave the gain, and only
  for the strongest models (Liu et al., V). Humans transferred surface features and LLMs transferred structure and
  function, so asking for the mechanism plays to the model's strength.
- **Ask for a mechanism and a specific problem.** A practitioner who built a pair-combination loop found that "what
  connects A and B?" returns vague links; restricting ideas to mechanisms and giving one concrete problem fixed it. He
  also found that filling the context with "creative" material changed nothing, that models cannot be prompted for a
  stream of random facts so the list has to be built separately, and that he could only judge ideas in a domain he
  knew ([Goedecke 2025](https://seangoedecke.com/idea-mill/), V).
- **Model-generated questions are narrow and stick to their source.** Experts preferred the authors' research
  questions to model-written ones because the model's were small tweaks of the background papers
  ([2606.12071](https://arxiv.org/abs/2606.12071), V). Cards that restate their evidence file are the same failure.
- **Capability-first ideation has a shared task.** PBIG (IJCAI 2025 workshop) asks systems to turn one patent into a
  product idea that could launch within three years, scored by experts on the six criteria in §4. The entry that
  topped the automatic leaderboard (25 of 36 tests) did not use agents in generation: it wrote prompts with several
  models, kept the best, had a model graft the good parts of weaker outputs into it, and chose between prompts with an
  Elo loop. It lagged in materials chemistry, which the authors read as a need for deeper domain grounding
  ([2507.08335](https://arxiv.org/abs/2507.08335), S: abstract and introduction). Another entry reports that agents
  with search beat a standalone model ([2507.01717](https://arxiv.org/abs/2507.01717), S). Both point the same way as
  our run: the quality of what the generator knows about the capability decides the result (I).
- **Failure data and rejected ideas are useful input** when given as an archive to move away from (IDEAgent, V).
- I found no study that compares input types (user evidence, capability lists, constraints, failure data) head to
  head. The ranking in the TL;DR is I, from the above and from our own run.

## 4. Judging creative ideas with LLMs

Findings:
- **Novelty judgments are unstable.** Across six judges, one sentence added to the prompt changed the verdict on more
  than half of identical idea pairs and moved pairwise accuracy by over 50 points; the same edit helped one judge and
  hurt another. Retrieval and larger reasoning budgets helped little, and two purpose-built novelty judges lost to the
  cheapest prompted baseline by 8-29 F1 points ([2610.02022](https://arxiv.org/abs/2610.02022), V).
- **Judges prefer model-written ideas.** LLM judges rated model-generated research questions as more novel than the
  authors' own, and more strongly in pairwise mode (one judge picked the model's 82% of the time). Two experts picked
  the authors' 78% and 56% of the time. Asked a concrete question instead ("is this bound to its source?"), the judges
  agreed with the experts up to 72-76% ([2606.12071](https://arxiv.org/abs/2606.12071), V).
- **Best measured agreement with experts is about 73%.** On 6,000+ blind pairwise votes by 105 researchers, 14 LLM
  judges reached 59.5-72.6% on overall quality (chance about 51%). Feasibility was worst: three judges passed 60%.
  Order-swap consistency ran from 45% to 92.5% by model. Judges chose the longer proposal in 50.9-62.0% of close
  calls; experts did too (52.8-58.7%). Experts agreed with each other 56.8% of the time on a scale that includes ties
  ([2608.29696](https://arxiv.org/abs/2608.29696), V).
- **Experts disagree on fine scores and agree on coarse cuts.** On 300 product ideas with about 3,000 expert scores,
  agreement on 1-5 scores was near zero and sometimes negative (Krippendorff alpha -0.40 to 0.48), while the overlap of
  each expert's "above my median" set was 0.33-0.89. A judge shown one evaluator's past scores matched that evaluator
  better than a judge shown pooled scores ([2604.22517](https://arxiv.org/abs/2604.22517), V).
- **One call is noise.** The same judge given the same pair flipped 13.6% of the time on average; one model showed
  first-position bias; equivalent prompt templates changed the majority outcome in 25% of cases; two judges agreed 76%
  of the time; 11 repeats were needed for a stable majority. Scores differed by only 0.19-0.36 on a 10-point scale
  while the pairwise call still named a winner ([2606.13685](https://arxiv.org/abs/2606.13685), V partial; two small
  OpenAI judges, general tasks).
- **Panels need robust aggregation.** Averaging a panel is unboundedly biased once one judge fails in a systematic
  way, whatever the panel size; a geometric median over a 3-judge committee of mid-size models beat a single much
  larger judge under corruption ([2606.30931](https://arxiv.org/abs/2606.30931), V partial). Agreement inside a panel
  can come from shared taste for length, formatting and fluency; rewriting items to vary only those attributes and
  down-weighting judges that react cut error by up to 26.8% ([2611.00491](https://arxiv.org/abs/2611.00491), V
  partial).
- **Authorship labels bias judges; blind judging removes it.** With ten LLMs judging material that has no stylistic
  fingerprint, self-preference disappeared under blind evaluation once quality and judge severity were controlled.
  Adding only the label "yours" or "another model's" moved scores up for self-labelled and down for other-labelled
  items, whatever the true source, and the effect reappeared on research proposals
  ([2608.18091](https://arxiv.org/abs/2608.18091), V partial).
- **Tournaments.** A knockout bracket of repeated pairwise comparisons raised correlation with expert scores by 0.07
  on exam grading and translation ([2506.03785](https://arxiv.org/abs/2506.03785), S). Google's co-scientist ranks
  hypotheses by Elo from pairwise matches run as simulated debates, and an evolution step refines and combines the
  top ones. Elo rose with compute over 203 research goals. The paper says "the Elo metric is auto-evaluated and not
  based on independent ground truth" ([2502.18864](https://arxiv.org/abs/2502.18864), V partial).

Recommendations for the judging standard (I):
1. Ask LLMs checkable questions with evidence: is it shipped, which API, who is the nearest prior art, what in the
   card is not in its source file. Do not ask "how novel is this, 1-5".
2. Use LLM juries for the coarse cut (kill list, top half). Their order of the last few is advice for the human who
   decides, shown with the disagreement, and never the decision.
3. Calibrate to the decider: the owner scores 5 cards with one line of reason each, and those go into every juror's
   prompt. Add the real judges' own words where we have them.
4. Normalise before judging: one card template, a length cap, author and model hidden. Never tell a juror which
   cards are its own, ours, or another model's.
5. Three jurors from at least two vendors. Aggregate by median. Report the spread; a split is a finding.
6. For the last 5-8, compare pairwise in both orders, at least 3 repeats per order per juror, majority wins. An even
   split is a tie that goes to a human. A full tournament is not worth it at this pool size.
7. Feasibility is settled by a spike, never by a juror.
8. Do not count two models reaching the same idea from the same inputs as confirmation.
9. Spot-check the evidence links in winning cards. Agents fabricate under pressure to score (Heuresis, V).

## 5. What practitioners do

- **Google co-scientist** (research lab): three phases. Generate: a generation agent grounded in literature plus a
  proximity agent that clusters hypotheses to keep the exploration diverse. Debate: a reviewer agent and a ranking
  agent that runs an "idea tournament" of pairwise comparisons. Evolve: an agent that refines and combines the
  top-ranked ideas, and a meta-review agent
  ([DeepMind blog, 2026-05-19](https://deepmind.google/blog/co-scientist-a-multi-agent-ai-partner-to-accelerate-research/), V).
  It has the same parts as our TL;DR: cluster while generating, combine the leaders, rank pairwise.
- **Gwern, "LLM Daydreaming"** (2025): a background loop samples pairs of concepts, a generator looks for a
  non-obvious link, a critic filters, and hits are fed back as new concepts. He expects a low hit rate and a high
  cost, which he calls a "daydreaming tax" ([essay](https://gwern.net/ai-daydreaming), V). This is the pattern of our
  synthesis step.
- **Sean Goedecke, idea-mill** (2025): built that loop; lessons in §3 ([post](https://seangoedecke.com/idea-mill/), V).
- **Karpathy, llm-council** (2025): every model answers alone, then each ranks the others' answers with identities
  hidden, then a chairman model writes the final answer ([README](https://github.com/karpathy/llm-council), V). Our
  jury matches this except that we keep the disagreement visible.
- **Anthropic hackathon winners** (2026): "Go deep in the brainstorm and push back on the model"; one winner runs
  brainstorms in parallel with the Superpowers skills framework
  ([blog](https://claude.com/blog/meet-the-winners-of-built-with-opus-4-7-claude-code-hackathon), V). The Superpowers
  brainstorming skill itself is about finding out what the person wants before building. It lays out approaches and
  the human picks ([SKILL.md](https://github.com/obra/superpowers/blob/main/skills/brainstorming/SKILL.md), V
  partial).
- **Jeremy Utley** (Stanford): dictates ideas to one chatbot and has a second chatbot critique the first "and vice
  versa"; "treat GenAI as a collaborator and sparring partner, not an oracle"
  ([Roland Berger, 2025-05-12](https://www.rolandberger.com/en/Insights/Publications/Jeremy-Utley-on-prompting-GenAI-for-new-ideas.html), V).
  From a search summary of other interviews, not opened (S): people write their own ideas before using the model, and
  teams with ChatGPT "had fewer bad ideas" and also "fewer A+ ideas".
- **Art of X** (creative agency): a library of persona agents, with the judge's optimism measured against human
  scores (§2).
- **Meta Reality Labs, "Virtual Roundtable"**: persona agents with private thoughts and public turns, a divergent
  phase and then a convergent phase ([2606.05178](https://arxiv.org/abs/2606.05178), S).
- **Chinese-language sources** (two searches): a product-manager write-up of the 18-model homogeneity study in §2,
  which opens with the practitioner's version of the problem: three assistants asked for a cafe campaign return the
  same loyalty points, check-ins and co-branding in different words
  ([woshipm](https://www.woshipm.com/ai/6493015.html), V). A tool guide gives the usual split, the model diverges and
  the person converges
  ([kuse.ai](https://www.kuse.ai/zh-cn/blog/workflows-productivity/ai-brainstorming-tools-prompts-and-techniques), S).
  Neither added a generation method beyond the papers.
- I found no hackathon winner who documents an LLM ideation method in detail. The write-ups that exist say to go
  deep, push back, and do field or mentor research. One IDEO hackathon winner reports not using AI on day one
  (LinkedIn, S).

## What we would change in IDEA-METHOD.md

1. §7 phase 0: the owner fixes the scoring criteria and scores 5 example cards before phase 1. A criterion added
   mid-run restarts generation; it is not applied only at the merge.
2. §7 phase 1: the capability file is a hard prerequisite for phase 2, with each capability checked against docs or a
   spike. Start it first.
3. §7 phase 2: replace "5 lenses, one of them combo" with two sub-phases. 2a: stratified single-input generators,
   3-4 of them, alone, 5-8 ideas per call. 2b: a combination phase over evidence x capability pairs, with distant
   pairs sampled on purpose and at least two workers on different models, each required to name the joining mechanism.
4. §3 tactic 3: add the sentence "stand out from what other agents and teams answering this brief would write" to
   every generator brief, next to the probability estimate.
5. §3 tactic 2: keep ordinary-user personas for usefulness only. No expert, lead or judge persona on a generator.
   Don't expect diversity from personas.
6. §3 tactic 5: replace "about 8 cards per generator" with a stop rule on new clusters per batch, and "more agents"
   with "new input" once the rule trips. Ten more hunters on the same input type is the pattern to avoid.
7. §3, new tactic: an archive of accepted, superseded and rejected cards with reasons, shown to round-2 generators and
   combiners as anti-anchors.
8. §3 tactic 6 and §6: replace "LLMs check facts; humans rank taste" with the nine judging rules in §4 above.
9. §6: add a note that agreement between two models on the same inputs is not evidence of quality.
10. §2 table: change the row "Free group brainstorm with one LLM: avoid" to cover debate and shared-chat generation as
    well, and allow debate in the convergence phase.
11. Open points: add the conflict on reasoning effort (chain-of-thought helped in 2402.01727; thinking mode narrowed
    idea types in 2607.01233).
12. §3 "Switching models is a weak lever": narrow it. It holds for models that read each other and for judges. A
    second vendor working alone on the same brief is supported (pooled vendors in 2607.27553; the 18-model study in
    §2 here), and repeated calls to one model are worth less than they look.

## Limits of this pass

- 30 minutes. 26 papers read in the body, 13 of them in part (marked "V partial" or "V method"). Six are known only
  through an abstract, an introduction or a summary: 2606.05178, 2608.08958, 2506.03785, 2507.08335, 2507.01717 and
  the 18-model homogeneity study. No paper was reproduced.
- Four arXiv papers have no HTML version; I read them from the PDF text: 2605.17193 (first 12 pages), 2604.20548
  (results and ablation), 2607.26899 (abstract and simulation results), 2502.18864 (tournament passages).
- For 2606.30931 and 2611.00491 I read the abstract, introduction and method. Their numbers are from the abstract.
- Every page I tried answered a plain fetch, so nothing here was read through the Playwright helper.
- No effect size was extracted from the ACL 2026 Findings paper; I read its abstract, design and discussion.
- Several results come from small open models (2609.00683, 2609.35706, 2607.01233 reasoning test, 2606.13685 judges).
  They may not hold for the frontier models we use.
- The stop rule in §2 and the repeat counts in §4 are my choices from the cited ranges, not published thresholds.
