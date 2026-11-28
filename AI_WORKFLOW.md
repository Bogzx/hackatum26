# AI workflow

How we used AI tools to build Blindfold at hackaTUM 2026 (Huawei / Oniro challenge). What the AI feature inside the
product does with data is a separate document, [docs/AI-INTEGRATION.md](docs/AI-INTEGRATION.md).

This file is updated during the build. State on 2026-11-28 05:20 EET: the research, the idea document, the repo
rules and CI are on main; the product code is being written on feature branches.

## Tools and models

| Tool or model | What we used it for |
|---|---|
| Claude Code with Claude Opus 5.5, Sonnet 5.5, Haiku 5.5 and Fable 5.2 | research, idea generation and checking, planning, code, tests, documents, review |
| Codex CLI with GPT-6 family models | a second model family for idea generation and cross-checks |
| herdr (terminal multiplexer for coding agents) | running the orchestrator and worker sessions side by side |
| arXiv MCP server | searching and reading papers for the related-work research |
| Agent Skills `hackathon`, `hackathon-ui`, `herdr`, `humanizer` | hour-0 setup and fleet rules, frontend rules, worker control, editing public prose |
| DeepSeek `deepseek-flash` | the planner inside the product only. We did not use it as a development tool |

The skills are in [.claude/skills](.claude/skills), with their origin and licenses in
[SOURCES.md](.claude/skills/SOURCES.md). The agent rules, `CLAUDE.md`, `docs/HACKATHON.md` and the skills come from
a kit written before the event.

## From idea to design

Many research agents worked in parallel, each on a different source or lens: prior entries, platform capabilities,
sponsor material, user pains, papers. Different inputs per agent was deliberate, because agents given the same
input tend to propose the same ideas. A merger combined the idea cards, checkers from two model families answered
evidence-backed yes/no questions about them, and a jury scored anonymised cards. A person made the final pick.

[IDEA-METHOD.md](docs/research/IDEA-METHOD.md) and [JUDGING-METHOD.md](docs/research/JUDGING-METHOD.md) describe
the method, and [LLM-IDEATION.md](docs/research/LLM-IDEATION.md) summarises the research behind it. The method
files record the process as written at the time and were adjusted during the run (see "What went wrong").

Some platform questions were tested on the emulator before the design was written. The runs are in
[EMULATOR-FINDINGS.md](docs/research/EMULATOR-FINDINGS.md) and [DEV-LOOP.md](docs/DEV-LOOP.md). The design is
[docs/idea/BLINDFOLD.md](docs/idea/BLINDFOLD.md).

## How the build is organised

One Claude Code session is the orchestrator. It drives worker sessions in other terminal panes with herdr. Each
worker gets:

- its own git worktree and branch;
- one owned top-level area (`core/`, `gateway/`, `device/`, `fixtures/`, or the documents), and may not edit
  another owner's files;
- a written brief.

Workers commit on their branch, push it and open a pull request. The orchestrator merges pull requests one at a
time, after CI is green. A red main stops all merges.

## Main prompts and instructions

Workers are started with a short prompt of the form "Read `<brief file>` and do it". The standing instructions are
public in this repo:

- [CLAUDE.md](CLAUDE.md): golden paths, architecture rules, which tests to write and which not to, LLM handling,
  merging, things that are never allowed.
- [docs/HACKATHON.md](docs/HACKATHON.md): the reasons for those rules.

The briefs live outside git. A brief contains:

- the mission and the deadline of its first milestone;
- the files the worker owns and the files it must not touch;
- process rules (own worktree only, no destructive git commands, memory limits, one emulator per worker);
- how to verify the work, and the instruction to report only commands that were run;
- where to write the report: what changed, how it was verified, what still needs a live test, and issues for other
  owners.

All build workers also read one binding contract before their brief. It fixes the repo layout and ownership, the
ports and adapters, the language subset that both TypeScript and ArkTS accept, the JSON wire format between phone
and gateway, the masking rules, the policy that decides where a real value may be typed, the agent loop, the
gateway's behaviour, and the four golden paths. The design requirement we gave it was that the agent be general:
it works on any app's accessibility tree and nothing may branch on a demo app's name or text.

## Review and testing

- The orchestrator reads each worker's report and diff before merging.
- Each package has its own tests. The rules ask for one end-to-end test per golden path, unit tests for decisions,
  parsers and error paths, and a failing regression test before every bug fix.
- CI runs `make ci` (install, type check, tests) and a gitleaks secret scan on every pull request and on main.
- Anything on the device counts as done only when it ran on the emulator. Otherwise it is reported as done offline.
- Cross-model review: a model from a different family or tier checks work that another produced.

Results of the build's tests and emulator runs: TODO (orchestrator), once the product code is merged.

## What went wrong and what we changed

- An equal-weight scoring rubric favoured safe, low-risk ideas. We replaced it with a ranking that looks at the
  idea first.
- Worker clocks drifted, so times written by different agents did not always agree.
- Agents relied on sources they had not fully read, such as search summaries or titles. We ask them to mark what
  they did not read, and treat evidence links as unverified until someone opens them.
- Model judges are unreliable on their own: they flip between calls and are swayed by order and length. We use
  several model families, anonymised cards, repeated pairwise comparisons and a human decision.
- Parsing agent-written tables broke when each file had its own format. A wrong merge of two ids went through
  without an error. All checkers now use one table format and a script rejects invalid files.
- Two scoring rules changed in the middle of a round, after some files had been scored under the old ones. Rule
  changes now bump a version number.

More entries will be added as the build goes.

## Known limits of this workflow

- Most research and documents were written by AI agents. Statements marked as measured were run on our machines;
  other research claims were read, and not all of them were verified.
- Prompts are summarised here. The briefs themselves are not in the repo.
- No API keys, credentials or personal data belong in prompts, fixtures or recordings; demo data is synthetic.
