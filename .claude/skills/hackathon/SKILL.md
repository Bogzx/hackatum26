---
name: hackathon
description: "Hackathon kit for agent fleets. Use when starting a hackathon or any new fast project (\"hackathon kickoff\"): hour-0 setup (CLAUDE.md rules for every agent, then a verified clean-architecture FastAPI skeleton with CI, unit/e2e/contract tests and golden-path smoke). Also use when kicking off or orchestrating a hackathon fleet, and when an agent in a hackathon repo needs the reasons behind its CLAUDE.md rules on tests, merging, LLM calls, deploy or the feature freeze."
---

# Hackathon kit

The kit is the md files in `~/Repo/hackathon-test` (local, dev1):
- `CLAUDE.md`: the rules every agent loads;
- `docs/HACKATHON.md`: the reasons behind them, hour 0 and the fleet protocol;
- `docs/HANDOFF.md`, `docs/KNOWN.md`: the empty handoff and known-issues files;
- `.claude/skills/`: the skills below.

It holds no code. The backend skeleton the rules describe (`docs/HACKATHON.md` §9) has a verified reference copy
on dev1 in `~/Repo/reports/engineering-playbook-2026-11-27/hackathon/template/`. `make ci` passes on it once
day 0 is filled in, and fails until then.

| Skill | Used by | When |
|---|---|---|
| `hackathon` (this file) | orchestrator | hour 0, fleet protocol, the reasons behind the rules |
| `hackathon-ui` | anyone touching `web/` | every frontend task; its §13 is the definition of done |
| `herdr` | orchestrator | starting, prompting and waiting on workers (needs `HERDR_ENV=1`) |
| `humanizer` | whoever writes the README, pitch or submission text | before it is published |

## Minute 0: one message to the owner
Send these as one `orch ask` (in the pane when there is no `orch`), and do steps 1-3 while you wait. The answers
go into CLAUDE.md "Event" and docs/HANDOFF.md.
- The challenge or track and its judging criteria (paste the brief). Propose 3-5 golden paths from them.
- The submission deadline and the feature freeze. Propose 4 hours before the deadline.
- GitHub: owner or org, repo name, private or public, and whether you may push.
- LLM: provider, model, spend cap (total and per hour), and where the key is. Or "no LLM".
- Public demo: which machine serves it, the hostname, open or behind an access code. The Cloudflare DNS record
  needs the owner (docs/HACKATHON.md §7).
- Who writes the pitch, the video and the submission text, and when the pitch is.

## Starting the real repo (orchestrator, about 10 minutes)
1. The owner moves the kit in: the md files (`CLAUDE.md`, `docs/*.md`, `.claude/skills/`) and the kit's `.env`
   with the Cloudflare keys. Then copy the backend skeleton from the reference copy, without its md files:
   ```bash
   cd ~/Repo/reports/engineering-playbook-2026-11-27/hackathon/template
   cp -r Makefile pyproject.toml .env.example .gitignore .pre-commit-config.yaml \
     config src tests tools .github <real repo>/
   printf '.agents/\n' >> <real repo>/.gitignore   # briefs and reports stay out of git
   ```
   The skeleton's `.gitignore` keeps `.env` out of git. `make setup` creates `uv.lock`, and `make gen` creates
   `docs/api/openapi.json`. Commit both.
2. Fill every `TODO(day0)` in `CLAUDE.md`, `docs/HANDOFF.md` and `tests/conftest.py`:
   - the "Event" lines, from the owner's answers;
   - 3-5 golden paths, taken from the judging criteria;
   - the port block (check `ss -ltn`);
   - the owners, including one owner for the hot files (docs/HACKATHON.md §3).

   `make ci` fails until all of them are filled.
3. Run `make setup && make gen && make ci`. Commit, staging files by name.
4. Create or push to the GitHub repo only as the owner answered. It stays private until the owner says
   otherwise. Required checks (`fast`, `gitleaks`) are a repo setting: ask the owner before turning them on.
   Before the repo goes public, show the owner every private name the kit carries, and remove the ones they
   point out:
   ```bash
   grep -rniE "$(cat private/SCRUB.regex)" --exclude-dir={.git,.venv,node_modules,private} .
   ```
   The name list lives in the gitignored `private/SCRUB.regex`, never in a tracked file.
5. Hand out the hour-0 items in docs/HACKATHON.md §3 to 2-3 workers, by what the golden paths need. To start
   one, where `R` is the main clone's absolute path:
   ```bash
   git -C "$R" worktree add "$R-<topic>" -b <area>/<topic>
   # write $R/.agents/briefs/<name>.md (contents: docs/HACKATHON.md §8)
   # first worker: a tab for the workers. Later ones: split a worker pane (herdr pane split <pane> --direction down)
   P=$(herdr tab create --label workers --cwd "$R-<topic>" --env DISABLE_AUTOUPDATER=1 --no-focus \
     | jq -r .result.root_pane.pane_id)
   herdr agent start <name> --kind claude --pane "$P" -- --dangerously-skip-permissions --model opus
   herdr agent prompt "$P" "Read $R/.agents/briefs/<name>.md and do it. Report to $R/.agents/reports/<name>.md."
   ```
   The `herdr` skill covers waiting and reading, and its examples use `--kind pi`, so swap in `claude`. Where
   `orch` is installed, register the run with `orch run start` and keep one `orch wait` running. `orch`,
   `waitw.sh` and the context-handoff hook come from Hour49/Junction26 `tools/setup.sh`.

## In a running hackathon repo
- `CLAUDE.md` holds the rules. `docs/HACKATHON.md` holds the reasons:
  - §1: what went wrong at Junction26 and the rule each mistake produced;
  - §3: hour 0;
  - §4: the tests to write, with real examples;
  - §5: CI and merging;
  - §6: LLM;
  - §7: deploy, freeze, demo;
  - §8: the fleet protocol.
- When the repo's files and the kit differ, the repo wins.

## Changing the kit
The md files keep their `TODO(day0)` markers on purpose. After editing the reference skeleton, check it in a
temporary directory: do steps 1-3 above. Before the placeholders are filled, `make ci` must fail on them. After,
`make gen && make ci` must pass, and `make serve PORT=<free port>` plus `make smoke URL=http://127.0.0.1:<port>`
must pass both paths.

## Not a hackathon
For the product-mode reference (DB, migrations, outbox, deploy gates, security), see
`~/Repo/reports/engineering-playbook-2026-11-27/PLAYBOOK.md`. It is on dev1 only.
