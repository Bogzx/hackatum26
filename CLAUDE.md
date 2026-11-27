# TODO(day0): project name

TODO(day0): two lines on the challenge, who it is for, and what the demo shows.

## Event (the owner's answers to the minute-0 questions in the `hackathon` skill)
- Submission deadline: TODO(day0). Feature freeze: TODO(day0). After the freeze, deploy only fixes.
- Judging criteria: four criteria at 25% each (innovation/usefulness, demo quality, technical execution and
  platform use, reproducibility/transparency), text in `reference/hackatum2026-challenge/huawei-challenge.md`
  "Evaluation Criteria". The judges' printed sheet (photo, 2026-11-27) is the same text word for word; the
  annotated copy for agents is `private/judges/CRITERIA.md` (gitignored). The golden paths below come from them.
- Public demo: TODO(day0): the URL, the machine that serves it, open or behind an access code.
- LLM: TODO(day0): provider, model, spend cap (total and per hour), the env var that holds the key. Delete this
  line if the project has no LLM.

Hackathon rules for every agent. The global rules (~/.claude/CLAUDE.md) apply too. The reasons behind each rule
are in docs/HACKATHON.md.

## Skills (.claude/skills, loaded by Claude Code in this repo)
- Frontend work follows `hackathon-ui`. Its §13 is the definition of done for a screen.
- Public prose (README, pitch, submission text) goes through `humanizer` before it is published.
- The orchestrator drives workers with `herdr`. Hour 0 and the fleet protocol are in `hackathon`.

## Golden paths (what the demo must do; each has an e2e test and a smoke step)
1. TODO(day0): e.g. "upload a drawing -> ask a question -> get an answer with marks on the plan"
2.
3.

## Commands
- Run `make setup` once per worktree. `make ci` is exactly what CI runs on every PR and on main.
- Workers run the test files they touched (`uv run pytest <files>`) and format only their own files
  (`uv run ruff format <files> && uv run ruff check --fix <files>`). `make fmt` rewrites the whole repo: never
  in a shared tree.
- Run `make gen` after any API change, then `cd web && npm run api:gen`. Commit docs/api/openapi.json and
  web/src/lib/api/schema.d.ts in the same PR.
- `make serve PORT=<p>` runs the demo profile (fakes, no keys). The judged build runs the live profile,
  `config/profiles/live.env` (docs/HACKATHON.md §7). `make smoke URL=<url>` checks the golden paths on a running
  build.
- Run tools as modules (`uv run python -m tools.x`).
- Run heavy jobs one at a time: `systemd-run --user --scope -p MemoryMax=8G nice -n 15 <cmd>`.

## Architecture (tests/architecture and import-linter enforce this)
- Layers: `main/composition -> {api | workers | adapters} -> core -> domain`. core and domain import no
  framework, no adapter and no settings.
- Every external system (LLM, HTTP API, files, clock, subprocess) is a Protocol in `core/<context>/ports.py` with
  ONE real adapter and ONE fake in `adapters/<system>/`. The app must run with no keys, on the fakes, under
  config/profiles/demo.env.
- Every HTTP route is under `/api`. The backend also serves the built frontend (`web/dist`) at `/`, so one port
  holds one whole build (docs/HACKATHON.md §7).
- Routers parse, call one use case and map the result, in at most 40 lines. `deps.py` hands out the use cases
  from `app.state` and imports core only.
- `settings.py` is the only env reader, and `composition.py` the only place that picks adapters. Nothing does I/O
  or reads config at import time.
- A new feature adds its own files (use case, adapter, registration). Don't grow shared files. Ask the owner (see
  docs/HANDOFF.md "Owners") before editing a hot file.
- Contexts import each other only through `app.core.<ctx>` package exports. No `_private` imports.
- One code path per use case; variants are parameters. Results are typed (`Summary | NotFound | LlmFailed`), never
  `None`, `[]` or 0 for a failure.
- Wire models are pydantic, in `api/schemas.py`. A schema may double as the domain object until the two differ.
- No database unless data must survive restarts: JSON or SQLite under DATA_DIR, written atomically (tmp file +
  os.replace).
- Times are tz-aware UTC from the injected Clock. Money is in integer micro-units.
- The `documents` feature (core/documents/, api/documents.py, tests/unit, tests/e2e) shows all of this. Delete it
  once a real feature does.

## Tests: write these, and no others
- **e2e:** one per golden path, through `create_app` under the demo profile, with fakes at the paid ports
  (tests/e2e/).
- **unit:** each decision a use case makes (every result type), parsers of real input formats (golden files cut
  from real samples), scoring, and money and time math.
- **regression:** every bug fix starts with a test that reproduces the bug through the public interface and fails
  before the fix.
- Each test's name says what would break for a user if the test were deleted. If nothing would, don't write it.
- Don't write:
  - tests that restate the code (the mock returns X, assert X; `assert_called_once` alone);
  - tests of private helpers;
  - exact user-facing sentences (assert codes instead);
  - hand-built data in shapes the app never produces;
  - sleeps or wall-clock timing.
- `make test` stays under 2 minutes. Run the files you touched; CI runs `make ci` on your PR, and the
  orchestrator merges on green.
- Report exactly what ran: "ran `<cmd>`: N passed". "Done" means it works on the deployed build (`make smoke`);
  otherwise say "done offline".

## LLM (delete if unused)
- Every call goes through `adapters/llm`:
  - a timeout, and retries only on 429/503;
  - a content-addressed reply cache (input + prompt version + model + params);
  - a cost ledger and a spend cap;
  - `finish_reason=length` counts as a failure, and a substituted model is refused.
- The LLM proposes and the code decides: numbers, IDs and actions are computed or validated by code.
- Ask for JSON with citations to tool-result IDs, and validate the IDs. Don't add regexes over the model's prose.
- A prompt change starts with the failing case added to evals/.
- If the project is scored, read the test split only through evals/gate.py, which logs every read.
- Product code never branches on a dataset name or path.
- No secrets or personal data in prompts.

## Network ports
- TODO(day0): this project's block, e.g. live blue/green 8100/8101 and 8102/8103, dev 8110+. Bind 127.0.0.1.
- Tests start servers on port 0. tests/conftest.py blocks the live ports and non-local hosts.

## Merging and deploy
- Small PRs from short-lived branches, each in its own worktree. A worker commits on its branch, pushes it and
  opens the PR (`gh pr create`) when its brief says so, then reports the PR number. The orchestrator merges one at
  a time after updating the branch. A red main stops all merges until it is fixed.
- CI is never switched off. If `make ci` gets slow, making it fast is the next task.
- To deploy, start the new build on the idle half of the blue/green pair under the live profile, run `make smoke`
  on it, then switch the tunnel to it (docs/HACKATHON.md §7). After the feature freeze (see "Event"), deploy only
  fixes.
- The public demo has a spend cap and a rate limit.

## Never
- Commit WIP to main, stack PRs, or merge a branch into another branch.
- Hand-edit generated files (docs/api/openapi.json, the frontend schema types). Run `make gen` and
  `npm run api:gen`.
- Write API docs by hand. The generated OpenAPI is the doc.
- Put review IDs or history in code comments. Git keeps the history.
- Add a setting for a value the demo never changes. Use a constant.
- Build a feature that isn't on a golden path without the orchestrator's OK.

## Docs
- docs/HANDOFF.md: the NOW block and the owners, under 150 lines, replaced rather than appended.
- docs/KNOWN.md: known issues and limits, stated plainly. The submission text is written from it.
- docs/HACKATHON.md: why these rules exist, the hour-0 setup, and the fleet protocol.
