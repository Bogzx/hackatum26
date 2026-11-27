# Hackathon reference for agents

CLAUDE.md holds the rules. This file holds the reasons behind them, the hour-0 setup and the fleet protocol.
Sources:
- Junction 2026 (repo Hour49/Junction26): 2,438 commits in 3 days by an agent fleet.
- ccc-26: a 4-hour coding contest on 2026-10-23.
- Test and LLM lessons from five earlier private projects.

## 1. What went wrong at Junction26, and the rule each produced

1. **CI was switched off on Saturday at 14:50 "to make PRs go faster", and came back Sunday at 08:53.**
   - Cost: 495 of the 666 PRs merged without CI, and main ended red with nobody investigating.
   - Rule: CI is never off, and a slow CI gets fixed first (§4).
2. **Two PRs that were each green made main red, twice in 17 minutes.** GitHub's "CLEAN" status does not re-run CI
   on the combined code.
   - Rule: merge one at a time with the branch updated first, and a red main stops all merges.
3. **The real demo config was about 40 overrides in a bash array, while tests ran the defaults.**
   - Cost: every non-High answer crashed, and only the live smoke caught it.
   - Rule: the demo profile is a committed file, and the e2e tests run under it.
4. **A 312-line `ask()` with 21 keyword arguments reused a variable name.** It caused the same crash.
   - Rule: ruff caps functions at 50 statements, 6 arguments and complexity 10. Routers stay at 40 lines.
5. **Everyone edited the same shared files:** `docs/API.md` (13,426 hand-written lines, touched by 113 PRs),
   `composition.py` (69 PRs), `settings.py` (62), `.env.example` (61).
   - Cost: 480 "merge main into branch" commits, 126 of them with conflicts.
   - Rule: the docs are generated, a feature adds files instead of editing shared ones, and hot files have owners.
6. **Regex checks policed the model's prose, and a 175-regex parser read the questions.**
   - Cost: "refused instead of ..." fixes kept coming until after the deadline, and real visitors were refused 4
     times out of 6.
   - Rule: structured output with citations, validated in code.
7. **The test split was read for two configs, and product code branched on the dataset path.**
   - Cost: the "read once" claim no longer held, and the CLI and the API disagreed (87.2% vs 87.0%).
   - Rule: test reads are logged, and product code never branches on a dataset name or path.
8. **Duplicate and broken work:** #437 and #484 fixed one bug two ways and one was reverted, `--delete-branch`
   closed a stacked PR, 204 worktrees piled up, and the main clone got stuck with 36 dirty paths.
   - Rule: dedupe against main, no stacked PRs, a worktree per worker removed at merge, and the orchestrator never
     runs generators in the main clone.
9. **The freeze was a sentence in a doc.** 106 PRs merged after the 06:00 freeze, and 4 after the 10:00 submission.
   - Rule: the freeze pauses deploys, and only fixes go in after it.
10. **Process overhead:** 42 orchestrator handoffs, 1,518 decisions, 214 review files and 13 QA rounds.
    - Cost: 71% of one account's weekly quota by Saturday, and #2 and #3 still got through.
    - Rule: machine checks first, review only demo-critical paths, a short HANDOFF and a decision index.
11. **Every merge auto-deployed to the public URL from a gaming desktop.** The spend guard was off, and the
    access code was guessable with no rate limit.
    - Rule: blue/green with a smoke before the switch, plus a spend cap and a rate limit.
12. **One box ran the live env, the QA envs, 20 agents and games.**
    - Cost: 8 GiB memory-cap fights, and ENOSPC failed a QA run. At ccc-26, an OOM in herdr's unit killed every
      agent and the contest browser.
    - Rule: memory-capped scopes, one heavy job at a time, prune old envs.

## 2. What worked (keep it)

- **The AST import test** kept core clean for 2,400 commits (`tests/architecture/test_layers.py`).
- **34 ports with fakes and 0 mocks.** The app ran with no keys, which served as both the e2e backend and the
  demo fallback.
- **OpenAPI → TS types with a drift test on each side** (`tests/api/test_openapi_lock.py`, `make gen`). Before
  it, the hand-typed frontend types drifted.
- **A content-addressed reply cache plus a replay proxy.** Gemini's reads changed between runs even at
  temperature 0 with a seed, and the cache made demos and evals stable.
- **The live golden-path check on a blue/green pair.** It was the only gate that caught #3.
- **Frozen per-commit QA envs under `systemd-run --user --scope -p MemoryMax=8G`.**
- **The eval protocol:** a sealed 80/20 split by building, bootstrap CIs, and deviations stated in the docs.
- **A ledger for paid GPUs, with `shutdown -h +240` on every instance.**
- **Playwright with `retries: 0`,** run on desktop and phone.
- **ccc-26 rehearsed on real past tasks** and finished L1-L3 in 12:45 with 0 wrong uploads.

## 3. Hour 0 (about 45 minutes, before any feature)

The orchestrator first, about 10 minutes: follow the `hackathon` skill, "Starting the real repo". It sends the
owner the minute-0 questions in one message, copies the skeleton, fills `TODO(day0)` and gets `make ci` green.
Pushing and repo settings wait for the owner's OK.

Then split the work by what the golden paths need, not by a fixed roster. Start 2-3 workers, each on one item
in its own worktree, and give the next item to whoever finishes first. These have to exist early:
- **The app spine:** the first real context in place of the example `documents`: ports, fakes, composition
  wiring, routers mounted under `/api`, and the first golden-path e2e test (it may start red).
- **The LLM adapter** (only if there is an LLM): the real client behind `core/ports.py:Llm`, in new files under
  `adapters/llm/`.
  - A timeout, and retries only on 429/503.
  - A reply cache under DATA_DIR, keyed on input + prompt version + model + params.
  - A cost ledger, a spend cap, and refusal of a substituted model.
  - One contract test on a recorded reply.
  - If the project is scored on accuracy: `evals/`, split by the unit that can leak (building, user, source),
    plus `evals/gate.py`, which logs every read of the test split.
- **The ship path** (§7):
  - `config/profiles/live.env` (real adapters, no secrets), and a `PROFILE` variable on `make serve`, demo by
    default;
  - the backend serving `web/dist` at `/`;
  - the Cloudflare tunnel and the blue/green switch;
  - `tools/smoke.py` paths equal to the CLAUDE.md golden paths;
  - a `web` job in `ci.yml`: `npm ci`, typecheck, lint, test, build, then `npm run api:gen` and
    `git diff --exit-code web/src/lib/api/schema.d.ts`. The Playwright golden-path test joins it once it exists.
- **The frontend start:** the `hackathon-ui` §1 scaffold in `web/`, then its §0:
  - tokens and `strings.ts`;
  - the API client with fake mode and seeded demo data that match the golden paths;
  - a Vite `server.proxy` for `/api` to the dev backend port;
  - rough screens for the whole golden path before any polish.

The hot files (`main.py`, `composition.py`, `settings.py`, `config/profiles/`) have one owner at a time, named in
docs/HANDOFF.md "Owners". Anyone else who needs a change there lists it in their PR, and the owner adds it.

## 4. Tests: why only these

Left alone, agents write tests that restate the code. One past project had 121 tests that only assert a mock was awaited
and 64 that assert on source text. In Junction26:
- tests asserted exact sentences, so every copy change needed a test, a fixture and a doc regen;
- #484's tests built a data shape main no longer produced, and were merged and then reverted.

Meanwhile the bugs that escaped sat at boundaries: the demo profile, two green PRs merged together, a library
argument name, a real UI popup.

| Test | What it caught or prevents | Model to copy |
|---|---|---|
| e2e per golden path: real app, fakes at paid ports, demo profile | would have caught the demo-config crash | Junction26 `backend/tests/api/test_api_end_to_end.py`; template `tests/e2e/` |
| Live smoke on the deployed build | caught the crash 3,255 tests missed | Junction26 live check; template `tools/smoke.py` |
| Architecture import test | core clean for 2,400 commits | template `tests/architecture/test_layers.py` |
| OpenAPI lock on both sides | hand-typed frontend types drifted before it existed | template `tests/api/test_openapi_lock.py` |
| Regression from the real failing item | a past project: 51 tests from 14 wrong DMs, fixtures named by prod id | (private repo) |
| Golden files from real inputs for parsers and extractors | live drift in a past project's LLM extraction | (private repo) |
| An independent parser for a format you write | found a DST bug in hand-written ICS | (private repo) |
| Signature check on the kwargs passed to a library | a past project passed `proxy=` where the library expects `proxies=`, so tunnels were never used | (private repo) |
| Deterministic race test with a hook, no sleeps | a cache write race | Junction26 `backend/tests/test_cache_write_race.py` |
| Eval and grader validity: the oracle passes, a near-miss fails, do-nothing fails | graders that couldn't fail | (private repo) |

More test rules:
- **A flake is a bug.** No retries. Inject a clock instead of sleeping, and keep the failed run's traces.
- **Revert-check demo-critical fixes:** undo the fix, watch the test fail, and say so in the PR. Junction26
  reviewers did this and caught "11/12 mutations".
- **Tools that change process state run in a child process.** One past project's rlimits applied to the pytest process
  hung a 24-core runner.
- **The conftest guard stays on.** One past project's tests reached the live system 5 times before it had one.

## 5. CI and merging

- **`fast` runs `make ci`:** ruff, the format check, import-linter, pyright, the `TODO(day0)` check and pytest.
  `gitleaks` runs next to it. Target under 5 minutes.
- **If CI gets slow, fix it in this order:** move slow tests behind `live`, split the job, run touched-module
  tests first, then use a self-hosted runner on dev1. Never switch CI off.
- **Merge one PR at a time:** `gh pr update-branch <n>`, wait for green, merge. When main goes red, stop merging
  and fix it first.
- **Merge queue:** `ci.yml` already listens to `merge_group`, so you can turn on a merge queue if the org's plan
  has one.

## 6. LLM

- **One client with a timeout and a retry budget.** The SDK default of 600 s × 2 retries stalled a sync for more
  than 10 minutes (a past project).
- **The cache from hour 0.** Replies change between runs even at temperature 0.
- **Refuse a substituted model.** A CLI once served Opus when asked for another model (a past project).
- **The LLM proposes and the code decides.** One past project has 84 commits about values the model invented.
  Server-side computation and validation held where prompt edits didn't.
- **Structured output with citations to tool-result IDs,** validated in code. No regex lists over prose (§1 #6).
- **A label's meaning is a measured threshold.** Junction26 renamed agreed-Medium (97.2%) to "High" by fiat, and
  every quoted number then had to change.
- **Evals:** split by the leak unit, read the test split once and log it, measure the noise floor (two seeds),
  report n and the CI with each choice. Junction26 picked its chat model on 14/18 vs 11/18. Swapping a past project's
  judge moved scores from 72.5% to 92.5%.
- **Privacy can't be done by prompt wording.** House numbers leaked despite a prompt plus regex (Junction26 K11).
  Don't send personal data at all.
- **The spend cap stays on in the public demo** (Junction26 D818 turned it off).

## 7. Deploy, freeze, demo

- **One build per port.** The backend serves the API under `/api` and the built frontend at `/`. The
  blue/green pair is two ports from the CLAUDE.md port block.
- **Two profiles.** `demo.env` uses the fakes and no keys: tests, `make serve` and the offline fallback.
  `live.env` uses the real adapters for the judged build. Keys come from the gitignored `.env`.
- **Public URL through a Cloudflare Tunnel.** Run `cloudflared` on the demo machine. The tunnel is remotely
  managed and is created through the API, using `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` from `.env`.
  - That token covers tunnels, Access and Workers, but not DNS.
  - The hostname's CNAME (`<host>` → `<tunnel id>.cfargotunnel.com`, proxied) needs DNS rights, so ask the owner
    once.
  - Every command was run at Junction26 and is written down in `~/Repo/Junction26/.agents/deploy/RUNBOOK.md` §2
    (dev1, local): the tunnel, its ingress, start and stop by pid file, Access, DNS, and a Worker gate.
- **Deploy:**
  1. Start the new build on the idle port under `live.env`.
  2. Run `make smoke URL=http://127.0.0.1:<idle port>`.
  3. Switch the tunnel's ingress to the idle port with one
     `PUT /accounts/<account>/cfd_tunnel/<id>/configurations`.
  4. Run `make smoke` against the public URL.
  5. Rollback is the same PUT with the old port.
- **Freeze:** deploys pause, and only PRs labelled `fix` merge after the freeze time.
- **The last 2 hours:**
  - merge only demo-breaking fixes;
  - run the final smoke;
  - take frontend screenshots at both widths and look at them;
  - write the submission's limits from `docs/KNOWN.md`.
- **After a reboot, check that the tunnel and the env came back.** At Junction26 they didn't.
- **Close lock fds in long-lived children** (`9>&-`). Junction26's deployer stopped silently for 15 minutes when a
  child inherited lock fd 9.
- **Paid compute goes in a ledger, with auto-shutdown on every instance.**

## 8. Fleet protocol (adds to the global orchestrator rules)

- **Start with 2-3 workers (§3).** Add more only once each module has an owner.
- **Each worker gets its own worktree:** `git worktree add ../<repo>-<topic> -b <area>/<topic>`. After the merge,
  `git worktree remove ../<repo>-<topic>` and `git branch -d <area>/<topic>`.
- **A brief contains:**
  - the golden path or bug it serves;
  - the worktree path and the owned files;
  - the tests to write (§4);
  - "run `make setup` in your worktree first";
  - "commit on your branch, push it, open the PR with `gh pr create`, and report its number";
  - "never the board";
  - the report path.

  Briefs and reports live in the main clone's `.agents/`, addressed by absolute path. `.agents/` stays out of git.
- **Dedupe every bug against main and the open PRs before assigning it.**
- **The orchestrator never runs generators or formatters in the main clone,** and never uses `--delete-branch`
  while other PRs depend on that branch.
- **Machine checks cover everything.** Agent review covers only demo-critical paths, with a revert check.
- **HANDOFF holds the NOW block. Decisions get dated IDs and a one-line index,** and nobody reads the whole log.
- **One owner per shared resource** (deploy, GPU, demo device). The rest of the fleet works on items that don't
  need it.
- **Long runs set `DISABLE_AUTOUPDATER=1` in the pane env** (`--env DISABLE_AUTOUPDATER=1` when creating the
  pane). Claude Code updated itself twice in 17 hours during
  ccc-26.
- **Heavy jobs run one at a time in capped scopes.** herdr's unit uses `OOMPolicy=continue`.

## 9. Template contents

| File | Purpose |
|---|---|
| `CLAUDE.md` | the rules every agent loads |
| `.claude/skills/` | `hackathon` (hour 0, fleet), `hackathon-ui` (frontend), `herdr` (workers), `humanizer` (public prose); sources in `.claude/skills/SOURCES.md` |
| `Makefile` | setup, ci, test, fmt, gen, serve, smoke |
| `pyproject.toml` | ruff caps, pyright, pytest (strict, random order, timeout, warnings as errors), import-linter layers |
| `.github/workflows/ci.yml` | `fast` (make ci) and `gitleaks` (pinned binary, checksum checked) |
| `.pre-commit-config.yaml`, `.gitignore`, `.env.example` | secrets never reach git |
| `config/profiles/demo.env` | the demo / no-keys profile that the tests and the demo both run |
| `src/app/` | clean-architecture skeleton with one example feature (`documents`) |
| `tests/architecture/` | layer, context and private-import rules, size budgets, and the guard's own tests |
| `tests/conftest.py` | blocks live ports and non-local hosts, forces tmp data dirs |
| `tests/unit/`, `tests/e2e/`, `tests/api/` | example unit test, golden-path e2e test, OpenAPI lock |
| `tools/smoke.py`, `tools/dump_openapi.py` | golden-path smoke against a URL; contract generator |
| `docs/HANDOFF.md`, `docs/KNOWN.md`, `docs/api/openapi.json` | NOW block and owners; known limits; the contract |
