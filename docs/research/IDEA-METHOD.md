# How we find a unique idea for the Huawei challenge (method, not ideas)

Written 2026-11-27 by worker r-ideas-method. Scope (user, 2026-11-27): "dont research on ideas, research on the best
way to find ideas". This file contains no product ideas. Labels: VERIFIED (source says so), INFERRED (my reasoning),
GUESS. Briefs for the fan-out: `.agents/briefs/ideas-COMMON.md` and `ideas-<slice>.md`.

## TL;DR: the process

1. Research slices run in parallel for 30 min. They collect inputs and produce no ideas: prior art, platform-only
   capabilities, sponsor signals, pains, and a "mode probe" of the obvious ideas. Meanwhile a human talks to the
   Huawei mentors.
2. Five generators, each with a different lens and its own input file, write ideas in two rounds: free first, then
   against the "taken" list. CoT plus verbalized sampling. About 40 cards.
3. A merger dedupes the cards. Two checkers run hard gates with evidence: emulator demo, platform-only, prior art,
   36 h build, one sentence.
4. A scorer ranks the survivors (uniqueness x criteria fit x feasibility x demo) and writes a 5-card shortlist with
   pre-mortems. The owner picks after asking a mentor about the top 2-3. A 30-min spike then kills or confirms the
   pick.
5. Time box: about 90 min wall clock, 5 workers reused across phases.

## 1. How winning teams find ideas, and what separates unique from common

Evidence:
- **hackaTUM 2025 overall winner Vom Platzl**: a teammate went into the field on Saturday to interview shop owners. The
  deck has two "Research" slides and an owner quote. "Our product is very lean"; "We braved many pessimistic
  predictions about the idea". VERIFIED: [Devpost](https://devpost.com/software/vom-platzl),
  `docs/research/notes/finals_evidence.md`.
- **hackaTUM 2025 Huawei winner Pulse**: one clear human problem; recorded its own sensor dataset on the watch;
  named one hard technical problem and its fix. VERIFIED: [Devpost](https://devpost.com/software/huawei-oxc57d).
- **HackYeah 2026 Huawei, "Imagine What's Next"**, the same brief family as ours (see §5). The three placers each have
  "one sharp sentence a judge can test". Two of the three use no LLM at runtime. The broadest entry (Celia.ai, about
  20 kits) reached the final but not the top 3. Crowded clusters: **8 accessibility entries** and 3 "sentence ->
  app" entries out of 22 public repos. Huawei judges used the winner's app themselves during the event. VERIFIED/INFERRED:
  `docs/research/notes/hackyeah_2026_huawei.md` §2, §4.
- **Our own Junction 2026**: at least 9 public repos for the same track, "several pitching the same idea". The
  obvious reading of the brief did not set teams apart. Partner research on Friday redirected our idea ("don't rebuild
  the sponsor's product"). VERIFIED: our Junction 2026 lessons (private note, not in repo).
- **Judges and sponsors**: "Figure out who's judging and what they care about. If you can talk to them before you
  build, do it." Start from "what's something I can build now that I probably couldn't have built before?"
  ([JetBrains judges](https://blog.jetbrains.com/ai/2026/06/how-to-win-a-hackathon-notes-from-the-judging-table/)).
  Sponsor tracks reward "deep integration with their platform"
  ([Cloudinary](https://dev.to/cloudinary/how-to-win-a-hackathon-1377)). Ideas come from understanding the sponsor's
  "intention, goal, and motivation" ([Agora](https://www.agora.io/en/blog/how-to-win-a-hackathon-before-it-even-starts/)).
  All are opinions from practitioners, not data.
- No systematic study of where hackathon winners' ideas come from was found. A web search turned up only raw
  "Inspiration" text datasets ([HF dataset](https://huggingface.co/datasets/jonathanli/hackathon-triplets-large/viewer)).

What separates them (INFERRED from the above plus the 2026 rubric):

| Common idea | Unique winning idea |
|---|---|
| Starts from the brief's theme keywords (the same input every team has) | Starts from an input others lack: field pain, a platform-only capability, a gap in prior art, a judge's own words |
| A general LLM wrapper; would "run unchanged on any other OS" (scores lower per the brief) | The platform capability is visible in what the demo does |
| Broad concept, many features | "A working, narrow solution to a real problem" (brief); one loop a judge can drive with their own input |
| In a crowded cluster (accessibility, sentence -> app at HackYeah) | Different user or mechanism from every known entry; any overlap is named and the difference stated |

## 2. Ideation methods that beat brainstorming under time pressure

Classic result: nominal groups (people ideating alone, then pooling) produce more and better ideas than interactive
brainstorming groups (Diehl & Stroebe 1987, *J. Personality and Social Psychology* 53(3); not re-read today). Our
fan-out is a nominal group by construction. What matters is giving each "member" a different input.

| Method | Why it gives novel output | Evidence | Fits 1-2 h? |
|---|---|---|---|
| **Capability-first**: start from what only OpenHarmony/HarmonyOS can do | The rubric penalises "would run unchanged on any other OS"; few teams map the API surface before ideating | Brief, Technical criterion; HackYeah placers each show one Huawei-only capability | Yes, if the capability list is pre-built from the bundled skills/docs (slice S2) |
| **Sponsor-goal mapping**: Huawei's stated priorities and the judges' words | The judges score "innovation that current platforms are missing"; their own phrases point at gaps | Workshop deck, slides 3, 4, 13, 20; HDC 2026 agent push (`huawei_2026_priorities.md`) | Yes (slice S3) |
| **Prior-art gap mining**: matrix of user x theme x capability over known entries, look for empty cells | Directly avoids what others did; HackYeah entries are after most models' training cutoff | HackYeah clusters above | Yes (slice S1), 20-30 min |
| **Mode probe + avoid**: write down the obvious ideas first, then forbid them | LLM and team outputs converge (§3); naming the mode first lets generators step around it | Hivemind/homogeneity papers; Junction lesson | Yes, 10 min |
| **Pain mining**: developer pain (platform gaps) and user pain from public reports | "Your prototype is evidence: it shows what the open stack already delivers and exposes what still needs work" (deck slide 4); every HackYeah README lists the platform issues the team hit (deliverable #8) | Deck; HackYeah blockers list | Yes, desk part. Fieldwork at the venue fits Saturday (validation), not Friday night |
| **Combination/analogy**: cross two inputs (capability x pain, or two themes) | "Combining areas is a plus when the combination serves a purpose" (brief) | Brief | Yes, as one generator lens |
| Free group brainstorm with one LLM | Produces the mode | §3 | Avoid |

## 3. LLM-assisted ideation without converging on the mode

Findings (all VERIFIED from the papers):
- **Duplication caps raw volume.** Si et al. generated 4,000 seed ideas per topic and found only about 200 non-duplicates
  (cosine > 0.8 with all-MiniLM-L6-v2 counted as a duplicate). The unique count plateaus.
  LLM ideas were judged more novel than experts' but slightly less feasible. [2409.04109](https://arxiv.org/abs/2409.04109) §11.1.
- **LLM judges rank ideas at about chance.** On top-vs-bottom-quartile ideas, the best LLM ranker (Claude-3.5 pairwise)
  scored 53.3% accuracy, against 50% random and 56.1% human inter-reviewer agreement. "AI Ideas + Human Rerank" scored
  higher than "AI Ideas". [2409.04109](https://arxiv.org/abs/2409.04109) §11.2.
- **Ideation-execution gap.** After 43 experts executed the ideas (100+ h each), LLM ideas lost significantly more
  score than human ideas on every metric, and some rankings flipped. [2506.20803](https://arxiv.org/abs/2506.20803).
- **LLM pools are less diverse than human pools; prompting fixes much of it.** GPT-4 pools were less diverse than human
  groups. Chain-of-thought gave the most diversity and the most unique ideas, close to human groups
  [2402.01727](https://arxiv.org/abs/2402.01727). Across 8 studies, LLM ideas had higher average quality and were
  7x more likely to land in the top 10%, but were less novel and less diverse. Diversity recovered to near human
  level by pooling vendors, CoT, "injecting heterogeneous personas or constraints", exploratory agents and scaling the
  idea count [2607.27553](https://arxiv.org/abs/2607.27553).
- **Two mechanisms: no knowledge partitioning, and fixation.** Ordinary-person personas partition knowledge but
  amplify fixation (early outputs constrain later ones). CoT counters fixation, and the two combined beat humans.
  [2602.20408](https://arxiv.org/abs/2602.20408).
- **Switching models is a weak lever.** Different LLMs' creative answers resemble each other more than humans'
  answers do [2501.19361](https://arxiv.org/abs/2501.19361). The "Artificial Hivemind" paper shows strong intra-model
  repetition and inter-model homogeneity on 26K open-ended prompts, including brainstorming
  [2510.22954](https://arxiv.org/abs/2510.22954).
- **Verbalized sampling.** Ask for k answers with their probabilities ("Generate five responses with probabilities
  below {threshold}"). This gave 1.6-2.1x diversity in creative writing; a lower threshold gives more diversity, and
  larger models gain more. [2510.01171](https://arxiv.org/abs/2510.01171) §7.1.
- **Grounding in retrieved external knowledge** gave 3.4x more unique novel ideas (Nova,
  [2410.14255](https://arxiv.org/abs/2410.14255)). Defixation prompts raise originality, but homogenisation across
  models persists (IDEAFix, [2606.00875](https://arxiv.org/abs/2606.00875)).
- **Humans homogenise too.** People ideating with ChatGPT produced less semantically distinct ideas across users
  [2402.01536](https://arxiv.org/abs/2402.01536).

Tactics we adopt (INFERRED from the findings):
1. **Partition inputs, not just personas.** Each generator reads a different research file (capabilities, pains,
   sponsor signals, prior-art gaps). This is the strongest lever (Nova, Deng et al.).
2. **Personas of ordinary people relevant to the lens, plus CoT** (reason about the user's day before naming an idea).
3. **Verbalized sampling with a tail.** Each idea carries the generator's estimate that another hackaTUM Huawei team
   builds it; round 1 asks for ideas the generator rates below 10%.
4. **Generate first, then defixate.** Round 1 is free within the lens. Round 2 reads the mode probe and the prior-art
   "taken" list, drops near-duplicates and writes replacements that differ in user or mechanism. Showing the taken
   list first would anchor the generator (fixation).
5. **Overgenerate a little, dedupe hard.** About 8 cards per generator, then cluster. More volume mostly repeats
   (Si: 5% unique).
6. **LLMs check facts; humans rank taste.** LLM workers run the gates (evidence-backed yes/no). The owner makes the
   final ranking (Si: LLM rankers near chance; human rerank helped).
7. **Feasibility discount.** Every finalist gets a build sketch and a pre-mortem, and the pick gets a 30-min spike
   (ideation-execution gap).
8. **Independent human seeds.** Before reading the shortlist, each human writes 3 ideas alone (5 min). They join the
   pool as cards (Anderson et al.; nominal groups).

## 4. Uniqueness checks

| Prior-art set | Size | How to search | Time |
|---|---|---|---|
| HackYeah 2026 Huawei entries (same brief family) | 22 in our note, plus more: `gh search code "hackyeah2026-challenge"` also returned `killerk3emstar/sprawdzam` and `llama-lovers/FastEcho` (VERIFIED, run 2026-11-27) | `hackyeah_2026_huawei.md` §3 table; the marker code search; each repo's README | 15 min |
| **Live hackaTUM 2026 competitors** | Unknown | Every team that uses the official Hackathon Template has the string `onirodeveloper/hackatum2026-challenge` in `AGENTS.md`, plus a `HACKATHON_BRIEF.md` with "User problem:" and "Lead challenge theme:" fields. `gh search code "onirodeveloper/hackatum2026-challenge"` returned only the official repo at 18:35 (VERIFIED). Code-search indexing of new repos lags (GUESS: hours), so re-run Sat morning, together with `gh search repos hackatum --created ">=2026-11-27"` | 5 min per run |
| hackaTUM Huawei 2022 / 2024 / 2025 | 16 / 8 / 13 entries | Devpost prize-filter URLs in `winners_2022_2025.md` §1 | 10 min |
| Hack the North 2026 Huawei tracks (openJiuwen, OMNI) | 4 winners and their galleries | `huawei_other_hackathons.md` §2 | 5 min |
| Shipped HarmonyOS/OpenHarmony features ("don't recreate what already exists", deck slide 13) | n/a | HDC 2026 and HarmonyOS 6/7 feature lists (`huawei_2026_priorities.md` §1); OpenHarmony docs; AppGallery search | 5 min per candidate |
| iOS/Android equivalents (a plain port needs a non-obvious twist, per the brief) | n/a | Web search "<core function> app" | 3 min per candidate |
| **The mode** (ideas most teams will reach) | about 25-40 | Slice S5: a fresh context lists the first ideas the brief suggests with no effort to be original; optionally the orchestrator adds `claude -p` runs on other models | 10 min |

Per-candidate check (Haiku is enough): nearest match in each set, with a link and a "differs in user / mechanism /
capability" verdict. Uniqueness is 5 when nothing is within one of those three axes, 1 when it matches a known entry
or the mode on all three.

## 5. Sources that yield inputs other teams won't have

| Source | What it gives | Why others won't have it |
|---|---|---|
| **Brief diff vs HackYeah 2026** (`reference/hackatum2026-challenge/huawei-challenge.md` vs `huawei_other_hackathons.md` §1) | Same title "Imagine What's NEXT", same structure. **Human-Centric was replaced by Unification**, and accessibility/wellbeing became a usefulness bonus. Weights moved to 4x25%: demo and reproducibility each went from 10% to 25%; originality plus usefulness went from 40% to 25% (VERIFIED by comparing the two) | Only teams who know the HackYeah brief can see what Huawei deliberately changed |
| **HackYeah entries and judges' behaviour** | 22+ attempts at nearly the same brief, what placed, the crowded clusters, the platform blockers | Oct 2026: after most models' training cutoff and outside most teams' research |
| **Emulator capability table** (`default_template/hackathon-resources/emulator-capability-comparison.md`) plus FAQ "What can the emulator not simulate?" | "Distributed feature testing" is unsupported on **both** emulators. Also missing: real camera, NFC, Bluetooth, biometrics. Extended privileges (e.g. notification listener), system apps, widgets, push and basic sensors do work (VERIFIED) | Most teams find these limits by failing mid-hack. Unification, the new theme, is the hardest to demo, so fewer teams will attempt it, and the FAQ says "many devices" are available on site (INFERRED: an opening with high risk) |
| **Workshop deck** (`presentation/Huawei Challenge Workshop.pdf`, 22 slides) | Judges' priorities in their own words: "smart notifications, not noise" (s3), "your prototype is evidence ... exposes what still needs work" (s4), "don't recreate what already exists or simply port" (s13), "pick one capability and make it work end to end" (s20) | The PDF is **image-only**: `pdftotext` returns 0 lines (VERIFIED), so text-only agent pipelines skip it |
| **Bundled skills and API references** (`reference/hackatum2026-challenge/skills/*/references`, `docs`) | Offline map of the ArkTS/ArkUI API surface and kits | Few teams read them before ideating; they make capability-first ideation fast and grounded |
| **Huawei 2026 priorities** (`huawei_2026_priorities.md`) | HDC 2026 "HarmonyOS enters the Agent era": Agent Framework 2.0, intents, GUI control, HarmonyOS 7 spatial computing; sovereignty framing | Mostly in Huawei/Chinese tech press, not in hacker blogs |
| **Platform pain** (HackYeah READMEs' "issues we hit", Oniro/OpenHarmony issue trackers, our toolchain test (private note, not in repo)) | Real gaps in the open stack: inputs for "system feature" ideas that improve the platform | The brief asks for this feedback; nobody mines it before ideating |
| **The judges and mentors** | Pawel Mandes presents the 2026 deck and judged in 2025. 2025 Huawei judges: Mandes, Daniel Mayer, Chen Song, Robert Radzki, Francesco Pham, Jarosław Marek (`huawei_mrc.md`). The Oniro lead at Huawei's European research centres says they mentor at hackaTUM | They are the highest-yield source (GUESS: they also saw HackYeah's entries). Ask them what they have seen too often and what would surprise them |
| **Our own edge** | Agent fleet; Oniro toolchain plus emulator loop verified on our Linux machine (private note, not in repo) | Opens ideas others cannot build in 36 h |

Questions for the human at the Huawei booth (Friday, right after the talk):
1. "What did you see too often at HackYeah or in other teams' pitches tonight?"
2. "Which platform capability do you wish more teams used? Which is underused because it is hard?"
3. "For Unification on the emulator, what do you accept as a demo? How many devices, and of which types, can teams borrow?"
4. "What would make you say 'I didn't know OpenHarmony could do that'?"
5. "Which gaps in the open stack would you most like a prototype to expose?"

## 6. Selection

**Gates** (any "no" kills the candidate; each answer cites evidence):
- G1 **Demo-able**: the core interaction runs on the DevEco or Oniro emulator per the capability table, or a device plan is confirmed with Huawei.
- G2 **Platform-only**: at least one platform capability is visible in the demo. It would not run unchanged on Android, iOS or the web.
- G3 **Not taken**: no known entry or shipped feature matches on user, mechanism and capability together.
- G4 **36 h buildable**: the API exists in the public API 20-24 SDK and is not entitlement-gated (reminders, Wear Engine and Live View failed at HackYeah). The core loop fits ArkTS plus the fleet.
- G5 **One sentence**: "X does Y for Z", and a judge can test it with their own input within 90 s.

**Scores** (1-5 each): U uniqueness (§4). C criteria fit: the mean of innovation/usefulness, demo quality,
technical/platform depth and reproducibility, per the official questions. F feasibility (inverse of the riskiest
unknown). D demo strength (wow moment in the first 30 s, honest simulation labels).
**Rank = U x C x F x D** (max 625). A product, so a 1 anywhere sinks the candidate.

Kill fast: gates take about 3 min per candidate. Score only the survivors. The top 5 get a pre-mortem ("Sunday 10:00, it failed: why?"),
and the pick gets a 30-min emulator spike on its riskiest API before the team commits.

**Shortlist format** (`private/ideas/SHORTLIST.md`): 5 cards ranked, each ≤15 lines: one sentence; user and
pain (with source); lead theme; platform capability (API, level, emulator status); the 90-s judge demo; nearest prior
art and the difference; U/C/F/D with one-line reasons; riskiest unknown and its spike; what is simulated. Close with a
one-line recommendation and the runner-up. The owner chooses.

## 7. Recommended process

> **For the human at the Huawei booth (Friday, right after the talk)**
>
> First, alone, 5 min, before you see any generated idea: write 3 ideas of your own, one line each, into
> `private/ideas/human-seeds.md` (or send them to the orchestrator). Don't discuss them with anyone first.
>
> Then ask the mentors, and note their answers word for word (`mentor-notes.md`):
> 1. What did you see too often at HackYeah or in tonight's pitches?
> 2. Which platform capability do you wish more teams used? Which is underused because it is hard?
> 3. For Unification on the emulator, what counts as a demo? Which devices can teams borrow, and how many?
> 4. What would make you say "I didn't know OpenHarmony could do that"?
> 5. Which gaps in the open stack would you most like a prototype to expose?
>
> Deadline: T+60, before the merge step.

T0 = orchestrator launch. All outputs go in `private/ideas/`; reports go in `.agents/reports/ideas-<slice>.md`.

| Phase | Time | Workers (model) | Output |
|---|---|---|---|
| 0. Launch | T0-T+5 | orchestrator | dir created, 5 panes, COMMON plus slice briefs |
| 1. Research slices (no ideas) | T+5-T+35 | S1 prior-art (Haiku), S2 capabilities (Sonnet), S3 sponsor signals (Sonnet), S4 pains (Sonnet), S5 mode probe (Haiku) | `prior-art.md`, `capabilities.md`, `sponsor-signals.md`, `pains.md`, `mode.md` |
| 1h. Human slice | in parallel, done by T+60 | owner or teammate at the talk and booth; each human writes 3 ideas alone before seeing any generated card | `mentor-notes.md` (questions in §5), `human-seeds.md` |
| 2. Generation | T+35-T+60 | 5 generators (Sonnet; the phase-1 panes after `/clear`): G-cap, G-pain, G-sponsor, G-gap, G-combo | `gen-<lens>.md`, 8 cards each |
| 3. Merge and gates | T+60-T+75 | 1 merger (Sonnet), then 2 checkers (Haiku) that split the list | `merged.md`, `checked.md` |
| 4. Score and shortlist | T+75-T+85 | 1 scorer (Sonnet); the orchestrator reviews against the evidence | `SHORTLIST.md` |
| 5. Owner decision | T+85-T+90+ | owner reads the shortlist and asks a mentor about the top 2-3 | decision logged in `docs/HANDOFF.md` |
| 6. Spike | +30 min | 1 worker (Opus or Sonnet, the orchestrator's call) | go/no-go on the riskiest API |

Generator inputs (knowledge partitioning): G-cap reads `capabilities.md`; G-pain reads `pains.md` and `mentor-notes.md`;
G-sponsor reads `sponsor-signals.md`; G-gap reads `prior-art.md` (empty cells); G-combo reads `capabilities.md` x
`pains.md` and crosses two themes. All five read `mode.md` and the taken list in round 2 only.

Briefs and prompts (send as "Read <file> and do it", after `/clear` between phases):

| Phase | Prompt |
|---|---|
| 1 | "Read .agents/briefs/ideas-COMMON.md, then .agents/briefs/ideas-<prior-art\|capabilities\|sponsor\|pains\|mode>.md and do it." |
| 2 | "Read .agents/briefs/ideas-COMMON.md, then .agents/briefs/ideas-generate.md and do it. Your lens is G-<cap\|pain\|sponsor\|gap\|combo>." |
| 3 | "... ideas-check.md and do it. Your role is M." then, once `merged.md` exists, two panes with "Your role is checker A / B." |
| 4 | "... ideas-score.md and do it." |

Orchestrator checks between phases (2 min each): every output file exists, phase-1 files contain no ideas (except
`mode.md`), and sources are present. Spot-check 2 claims per file, as in the prep run. If a phase-1 worker is late,
start phase 2 without it; its lens generator reads whatever partial file exists.

In-house candidates: `docs/CHALLENGE.md` names candidate ideas in §6, and also in §0 item 9 and §8. Phase-1
workers and round-1 generators skip those parts to avoid anchoring. From round 2 they count as known ideas, next
to the mode and the taken list. The merger adds them as cards so they are gated and scored like the rest.

Reuse from the prep run (private note, not in repo): one brief per worker plus COMMON; Haiku for lookup and
Sonnet for synthesis; `pwfetch.sh` when a page won't open; spot-check claims on finish; one writer at the end (here,
the scorer).

## Open points
- The 2026 hackaTUM agenda (talk time, Sat registration deadline) is unconfirmed; the 2025 agenda is assumed.
- The papers measured ideas for research topics and consumer products, not hackathon apps. Applying them here is INFERRED.
- Generators stay on Sonnet (owner rule), although VS gains are larger on bigger models.
