# AI workflow

How we used AI coding agents to build House Rules, the on-device protection layer for Oniro (the code and bundles
still say Blindfold), at hackaTUM 2026 (Huawei / Oniro challenge). The owner ran a fleet of Claude Code and Codex
agents for about 37.5 hours. This file says how the fleet was organised, what kept it safe, what went wrong, and gives
the numbers with the command behind each one.

What the AI feature inside the product does with data is a separate document,
[docs/AI-INTEGRATION.md](docs/AI-INTEGRATION.md).

State on 2026-11-29 08:30 EET.

## At a glance

| What | Number | Source |
|---|---|---|
| Build time | 2026-11-27 18:37 to 2026-11-29 08:02 EET, about 37.5 h | first and last commit on main [1] |
| Pull requests | 574 opened, 549 merged | `gh pr list` [2] |
| Commits on main | 1,452, of which 812 are not merge commits | `git log` [3] |
| Tests in `make ci` | 850, all passing: core 330, gateway 173, eval 189, e2e driver 158 | `make ci` at 7e1a210, run 2026-11-29 [4] |
| Orchestrators | 2: orch1 (product) and orch2 (model and paper) | decision logs [5] |
| Orchestrator generations | orch1 24, orch2 8 (a fresh agent took over at each context handoff) | decision logs [5] |
| Decisions logged | orch1 738 (135 of them the owner's), orch2 260 | decision logs [5] |
| Agent takeovers by the handoff hook | 137, across 49 terminal panes (91 Opus, 35 Sonnet, 11 Fable) | handoff hook log [6] |
| Agent sessions | 504 Claude Code transcripts, 86 Codex CLI sessions | session files [7] |
| Briefs written | 282 (one per task) | `.agents/briefs/` [8] |
| Reviewer verdicts | 234 verdicts on 176 PRs (#258 to #575): 177 MERGE, 46 FIX, 11 HOLD | reviewer reports [9] |
| PRs sent back before merge | 40 PRs got at least one FIX; 28 of those later got a MERGE verdict | reviewer reports [9] |
| Cross-model code reviews (Codex) | 2 passes: 13 findings (8 critical), then 11 more plus 1 still open | `.agents/reports/review-codex*.md` |
| Live LLM spend in the product | about $3.02 of the $5.00 cap by 05:55 EET on 2026-11-29 (the orchestrator's running count of the gateway ledgers); the ledgers still on disk hold only $0.85 + $0.31 | decision log, gateway ledgers [10] |

The reports, briefs and decision logs are working files and are not in git (`.agents/` is gitignored, the logs live
in the handoff directory). The run evidence a judge needs is in the repo:
[docs/RUNS.md](docs/RUNS.md), [eval/RESULTS.md](eval/RESULTS.md), [docs/EVAL.md](docs/EVAL.md).

## Tools and models

| Tool or model | What we used it for |
|---|---|
| Claude Code with Opus 5.5 | both orchestrators, most implementers, the reviewers, most research |
| Claude Code with Sonnet 5.5 | simpler or read-only work: most idea hunters, the screen-template workers, docs, agent-ui |
| Claude Code with Fable 5.2 | platform research (the challenge, the Oniro dev loop), one of the three idea jurors, a paper worker |
| Claude Code with Haiku 5.5 | a few idea hunters early on |
| Codex CLI with GPT-6 family models (gpt-6-astra and others) | a second model family: idea hunters, checkers and a juror, and the two cross-model code reviews |
| herdr (terminal multiplexer for coding agents) | one pane per agent; the orchestrator starts, prompts and reads workers through its CLI |
| `orch` | the run loop around herdr: goal and end time, wait, park, questions to the owner, watchdog |
| context-handoff hook ([claude-context-handoff](https://github.com/Bogzx/claude-context-handoff)) | at 400K tokens an agent writes a handoff, and a fresh agent with the same pane, name, model and flags takes over |
| A phone app for the owner | shows every orchestrator's fleet, decisions and questions; the owner answers and steers from it |
| arXiv MCP server | searching and reading papers for the related-work research and the paper |
| Agent Skills `hackathon`, `hackathon-ui`, `herdr`, `humanizer` | hour-0 setup and fleet rules, frontend rules, worker control, editing public prose |
| DeepSeek `deepseek-flash` | the planner inside the product only. We did not use it as a development tool |

The skills are in [.claude/skills](.claude/skills), with their origin and licenses in
[SOURCES.md](.claude/skills/SOURCES.md).

## How the fleet ran

```mermaid
flowchart TD
    O["Owner<br/>goals, product decisions,<br/>answers to batched questions"]
    O1["orch1: orchestrator<br/>(Claude Code, Opus)<br/>product lanes"]
    O2["orch2: orchestrator<br/>(Claude Code, Opus)<br/>model and paper lanes, GPU pods"]
    W["Workers in herdr panes<br/>each: a brief, owned files,<br/>own worktree and branch"]
    PR["Pull request"]
    R["Reviewer<br/>(separate agent, not the author)<br/>MERGE or FIX with file:line"]
    CI["CI: make ci + gitleaks"]
    M["Merge, one PR at a time:<br/>orchestrator, or a reviewer in its lane"]
    S["Device sweeps on emulators<br/>and the Mate"]
    ST["Stage: emulator + panel"]
    O -->|goal, end time| O1
    O -->|goal, end time| O2
    O1 <-->|lane boundaries| O2
    O1 -->|"Read brief and do it"| W
    O2 -->|"Read brief and do it"| W
    W --> PR
    PR --> R
    PR --> CI
    R -->|FIX| W
    R -->|MERGE| M
    CI -->|green| M
    M --> S
    S -->|failures as a batch per owner| W
    S --> ST
```

Rendered: [docs/img/ai-workflow.png](docs/img/ai-workflow.png).

The owner set goals and end times, made the product decisions and answered questions. The agents wrote
the code, tests and documents.

The orchestrator is one Claude Code session that supervises and does not implement. It splits the work by file
ownership, writes one brief per task, starts workers in herdr panes, reads every result and every diff, sends
corrections, runs the full suite and merges. From 20:12 EET on 2026-11-28 (the owner: "put one more reviewer to merge
the prs so we go faster") reviewer3 also merged its own MERGE verdicts on green CI in the eval, docs, video, paper,
scripts and gateway lanes; core, device and masking PRs stayed with the orchestrator. A second orchestrator (orch2)
joined on the evening of 2026-11-28 for the model and paper lanes, with its own workers (15 at its peak), its own GPU
pods and its own merge scope (PRs that touch only `ml/`, `paper/` and the eval gates). The two talked through herdr and
stayed out of each other's files.

Workers each got a brief file in `.agents/briefs/<name>.md` with:

- the mission and a deadline;
- the files it owns and the files it must not touch;
- process rules: own worktree and branch, no `git stash`/`reset`/`checkout --` in a shared tree, one emulator
  instance with a fixed number, memory caps, never the team board, never ask the owner directly;
- how to verify the work, and the rule to report only commands that ran ("ran `<cmd>`: N passed");
- where to write the report: what changed (file:line), how it was verified, what still needs a live test, issues
  for other owners.

The prompt to start a worker was always the same short line, "Read `<brief>` and do it", because long inline
prompts had been garbled by shell quoting before.

The loop that kept it moving is `orch`:

- `orch run start --until <end> --goal "<owner's words>" --workers ...` registers the run. It survives handoffs.
- One `orch wait` runs in the background. It returns when a worker finishes, gets blocked, loses its agent or
  waits too long on its own job, and prints the fleet. The orchestrator reads the result (`orch last <pane>`),
  reviews it, sends the next task and re-arms the wait. Nobody polls.
- `orch park <pane> --reason "..."` is the only way a worker may stand idle. A watchdog timer pings the
  orchestrator when workers sit idle while it is idle too.
- `orch ask "<question>"` logs a question for the owner and pushes it to the phone app. The run does not stop for
  the answer; approvals such as deploys are batched so one answer unblocks several items.
- The context-handoff hook replaces any agent that reaches 400K tokens with a fresh one in the same pane, which reads
  the handoff and continues. For the orchestrators this happened 23 and 7 times (24 and 8 generations). An append-only
  decision log (one line per decision, with who decided and the owner's words verbatim) is what lets generation 24 know
  what generation 3 agreed with the owner.

### Review and device sweeps

From PR #258 (opened 17:27 EET on 2026-11-28) a reviewer agent that had not written the code read each PR
before merge and wrote a verdict with file:line evidence; by the end there were three reviewers. Before that the
orchestrator reviewed every diff itself, and two Codex passes reviewed the code from a different model family.
CI (`make ci` and a gitleaks secret scan) ran on every PR and on main. A red main stopped all merges.

After a batch of merges one worker ran the golden paths on an emulator instance (`scripts/e2e-emulator.sh`) and, for
paths 7, 3 and 1, on the Huawei Mate. Failures went back to their owners as one batch per owner.

## Roles

| Role | Model | What it did |
|---|---|---|
| orch1, orch2 | Opus | supervised, reviewed, merged |
| core, gateway | Opus | the platform-free agent loop, masker, sink policy, wire format; the planner API, LLM client, recorder, panel |
| device-app, device-a11y, device-b | Opus | the ArkTS agent app, the accessibility extension, stock-app paths on the emulator and the Mate |
| vault, masker, vision, idcard | Opus | the on-device vault, the masking rules, OCR of photos, ID-card scanning |
| agent-ui | Sonnet | the phone UI |
| `tpl-*` workers | Sonnet | screen templates of app categories for the masker's test sets |
| eval and ML workers (masker, ml-base, ml-model, d2, e4-exfil, grammar) | Opus | the evaluation sets and gates, the small on-device model (E9), the exfiltration tests |
| paper workers (r3-prior, r5-arch, astra) | Opus, Fable, Codex | the early write-up in [paper/](paper/) and its claims audits |
| docs, video | Sonnet; Opus and Sonnet | README, pitch, KNOWN, DEMO; the demo video |
| reviewer, reviewer2, reviewer3 | Opus | PR verdicts, rubric ratings, a fresh-clone reproduction; reviewer3 also merged in its lanes |
| Codex reviewers | GPT-6 family | two cross-model code reviews; rigour checks on the paper |

The idea phase (2026-11-27 19:00 EET to the early hours of 2026-11-28) used a different shape: many agents on different
inputs, most of them Sonnet, with some Haiku, Opus and Codex. 34 idea hunter reports each searched a different family of
sources (prior entries, platform APIs, sponsor material, user complaints, papers, patents, app-store one-star reviews
and more), because agents given the same input propose the same ideas. Mergers combined the cards. 42 checker reports
from two model families answered evidence-backed yes/no questions about them. Three jurors on three model families
(Codex gpt-6-astra, Opus, Fable) scored anonymised cards without seeing each other's scores, and repeated pairwise
rounds (180, 504 and 648 model calls, none failed) checked position bias and order consistency. The jurors disagreed and
were not averaged into one ranking. The owner made the pick: House Rules was second on a late jury round's subpoint
means (3.41 against 3.53 for the top card). The method is in [IDEA-METHOD.md](docs/research/IDEA-METHOD.md) and
[JUDGING-METHOD.md](docs/research/JUDGING-METHOD.md), the research behind it in
[LLM-IDEATION.md](docs/research/LLM-IDEATION.md).

## The guardrails that made many agents safe

- File ownership: each worker owns a set of files and asks the orchestrator for changes elsewhere. Two agents
  never edit one file at the same time.
- Own worktree per worker: no `git stash`, `reset`, `checkout --`, `clean` or branch switches in a shared tree,
  and no repo-wide formatting.
- Tests first for bugs: every fix starts with a test that reproduces the bug and fails before the fix. The
  reviewers check that it does.
- Report only what ran: "ran `<cmd>`: N passed" or "not run". On the device, "done" means it ran on the
  emulator; otherwise it is "done offline".
- Reviewers are not authors: a demo-critical fix is verified by a different worker from the one that wrote it.
- The LLM proposes, the code decides: in the product, every model action is validated against the masked
  screen, and only the phone's sink policy decides where a real value may be typed.
- Money: the product's planner calls go through one client with a reply cache and a spend cap that the code
  enforces per gateway data directory (`SPEND_CAP_USD`, default $2). The owner's $5.00 cap across all gateways was
  tracked by the orchestrator.
- Secrets live only in gitignored `.env` files; gitleaks runs in CI; no key is on the phone.
- RAM: one heavy job at a time (full suite, device build, browser tests, local models), each under a memory cap
  and at low priority, with one emulator instance per worker.
- The public repo: idea outputs, judging notes and personal material stay in a gitignored `private/` folder.

## Examples from the logs

- A reviewer stops a bug before the stage: #575 made "+" in the task box open "Add from photo". reviewer2's FIX
  found that the "Choose another photo" retry button still used the shared picker, which after the change belonged
  to the first screen started. On the stage that is the agent app, in the background, so a judge's photo that is not
  an ID card would have opened the retry picker behind House Rules (`PhotoImportScreen.ets:294`,
  `composition.ets:41-45`).
- A reviewer finds two numbers that were both right: on #530 orch2 flagged that `docs/EVAL.md` and the paper said
  83 of 584 hidden for one row and the gate record said 86. reviewer3 re-scored every number in the five records and
  found the cause: two different baseline prediction files, each scored correctly. The FIX was one note saying which
  file each record used.
- A live run finds a safety bug: #65 brought the agent app to the front at the end of a task. In a live run the
  launcher tap meant for the agent app landed on the demo bank, which the test driver had brought forward in between,
  and pressed "Confirm transfer". #73 removed the bring-forward at task end and checks the launcher window before every
  tap.
- A second model family finds leaks: the first Codex pass over code written by Claude workers
  found 13 issues, 8 of them critical leaks or wrong restores (for example, approval prompts writing the raw IBAN to
  the device log). #53, #54, #56, #57, #65 and #69 fixed twelve; the thirteenth is narrowed and listed in
  [docs/KNOWN.md](docs/KNOWN.md).
- A rubric self-rating changes the docs: two reviewers rated the build on the judges' four criteria
  independently, one told to act as a sceptical judge. The sceptic found that eleven citations in the docs pointed
  into the gitignored `.agents/` folder, which a judge cannot open. #558 moved the run evidence into
  [docs/RUNS.md](docs/RUNS.md).

Earlier results, still true:

- The live evaluation changed the product. Its first run had the payment tasks at 10 of 15 with Blindfold on against
  13 of 15 off. A masker change (#37) and two new planner prompt versions (#35, #45) followed, and the final run had
  14 of 15 against 13 of 15 ([eval/RESULTS.md](eval/RESULTS.md)).
- The evaluation first measured privacy with the masker's own output, so a value the masker missed could not count,
  and it reported 0 of 426 sent. A worker's audit of the recordings found this. #89 switched to a hand-written list
  and re-scored the runs offline: 43 of 408 in that run, all three values made of common words.
- The emulator found what host tests could not: a tap on a Settings tile that reported success and did nothing
  (#33), and a soft keyboard that took the tap meant for the bank's Review button (#50). Both fixes came with
  on-device tests that failed before them.
- A fresh clone, followed by an agent from an empty home directory, showed that the README alone was not enough to
  build the demo: the JDK step and the demo script were missing.

## What went wrong and what we changed

- Stale park reasons: three times on the night of 2026-11-28 a worker finished while its status still showed a
  park reason from an older task, so `orch wait` reported nothing and a finished result sat unread for up to 45
  minutes. The orchestrator refreshed the stale reasons by hand after the first miss, and it happened twice more:
  `orch` should clear a park reason when a worker gets a new prompt, and that is not fixed yet.
- Clock drift: agents stamped times from a few minutes to about two hours off the machine clock, and one worker thought
  its time was nearly up when it was not. Decision lines now say "machine clock" and correct earlier stamps.
- A fleet reset: at 04:53 on 2026-11-28 the owner asked to clear unused agents, then to close all panes; 31
  worker panes closed at once. Work survived because it was in briefs, reports, git and the decision log, and a new
  worker tab was running a minute later.
- A stage window change: on the last morning the orchestrator resized the stage emulator's window to make the
  phone bigger. The emulator's display did not map clicks correctly after the resize and the owner could not switch
  apps. It was reverted; the rule now is to test input mapping before touching a live stage window.
- Scoring: an equal-weight rubric favoured safe, low-risk ideas, so we replaced it with a ranking that looks at
  the idea first. Two scoring rules changed in the middle of a round; rule changes now bump a version number.
- Unread sources: agents relied on search summaries and titles. They now mark what they did not read, and
  evidence links count as unverified until someone opens them.
- Model judges flip between calls and are swayed by order and length. We used several model families,
  anonymised cards, repeated pairwise comparisons and a human decision.
- Agent-written tables broke parsers when each file had its own format, and a wrong merge of two ids went through
  without an error. All checkers moved to one table format and a script rejects invalid files.

## Known limits of this workflow

- Most code, research, tests and documents were written by AI agents. The evaluation labels were too: the masker
  agent labelled the test, pairs and realdev sets, and no person checked them (no agreement figure).
- Reviewers are agents of the same families as the authors. They caught real bugs (46 FIX verdicts), but a review by
  a model is not a proof, and PRs before #258 had no separate reviewer.
- The briefs, worker reports and decision logs are not in the repo. This file summarises them, and the numbers above
  say where they come from.
- The product's spend figure (about $3.02 of $5.00) is the orchestrator's running count of the gateway ledgers,
  last logged at 05:55 EET on 2026-11-29. Many test data directories were cleared during the build, so the ledgers
  still on disk hold only $0.85 + $0.31. The cap was never reached. Agent token usage (Claude and Codex
  subscriptions) is not in it.
- No API keys, credentials or personal data belong in prompts, fixtures or recordings; demo data is synthetic.

## Built before the event

The following were written before hackaTUM and reused here (declared as pre-existing work):

- the agent rules kit: [CLAUDE.md](CLAUDE.md)'s general sections, [docs/HACKATHON.md](docs/HACKATHON.md) and the
  skills `hackathon`, `hackathon-ui`, `herdr`, `humanizer` ([.claude/skills](.claude/skills));
- herdr, the `orch` run loop and its MCP `report` tool, the context-handoff hook, and the owner's phone app for the
  fleet.

Everything in `core/`, `gateway/`, `device/`, `fixtures/`, `eval/`, `ml/` and `paper/` was written during the event.

## How the numbers were measured

Run from a clone of this repo on 2026-11-29 at about 08:30 EET.

1. `git log origin/main --reverse --format='%ci %s' | head -1` and `git log origin/main -1 --format=%ci`.
2. `gh pr list --state merged --limit 2000 --json number | jq length` (549) and the same with `--state all` (574).
3. `git log origin/main --oneline | wc -l` (1,452) and `git log origin/main --no-merges --oneline | wc -l` (812).
4. `systemd-run --user --scope -p MemoryMax=8G nice -n 15 make ci`: vitest "Tests 330 passed", "173 passed",
   "189 passed" and node's "tests 158, pass 158, fail 0"; exit 0.
5. The orchestrators' decision logs (`decisions-index.md` in each one's handoff directory): `grep -c '^D[0-9]'`
   (738 and 260), `grep -c '^## Generation'` (24 and 8), `grep -c ', user'` (135).
6. The hook's `respawn.log`: lines for this repo (137), distinct panes (49), `--model` per line.
7. Distinct top-level `*.jsonl` session files in the Claude Code project directories for this repo, each file
   counted once (504 at 08:34 EET; the other config directories link to the same files), and Codex session files
   from 2026-11-27 to 29 that mention the repo (86).
8. `ls .agents/briefs | wc -l` (282).
9. Each `## #<PR>` heading in `.agents/reports/reviewer.md`, `reviewer2.md` and `reviewer3.md`; its verdict is the
   first MERGE, FIX or HOLD before the heading's first colon (8 headings carry none and are not counted).
   Re-reviews count as separate verdicts. Counted by reviewer3, who checked this file.
10. The orchestrator's decision log kept a running total of the gateway ledgers: about $2.82 of $5.00 at 02:53 EET
    and about $3.02 at 05:55 EET on 2026-11-29. What is still on disk: the sum of `spentMicroUsd` and `calls` over
    the 29 gateway `ledger.json` files left on the build laptop (853,272 micro-USD, 740 calls), and $0.31 for the
    Mate rehearsals from the device-app worker's report. The rest of the data directories were cleared during the
    build.
