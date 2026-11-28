# House Rules

hackaTUM 2026, Huawei / Oniro challenge. House Rules is the on-device protection layer for Oniro (OpenHarmony) that
strips personal data from what any AI agent sees and types real values back only where they belong: it alone holds
screen access, private text becomes placeholders, and a value is restored only into a field where that kind of value
belongs. Agent Assistant, the phone agent in this repo, is the demo client; any agent could sit on top. Every public
text leads with the layer, never with the agent (user, 2026-11-28). The demo: a task runs on a Huawei Mate 80 or the
emulator while a laptop panel shows exactly what the cloud received as a live twin of the phone's screen with placeholders, and a judge uses
the browser's Find (Ctrl+F) for their own made-up data. The code and bundle names still say Blindfold. Design: `docs/idea/BLINDFOLD.md`.

## Event (the owner's answers to the minute-0 questions in the `hackathon` skill)
- Project registration: Saturday 2026-11-28 10:00 CET; submission: Sunday 2026-11-29 10:00 CET (hackaTUM
  agenda, see `docs/research/huawei-winning-guide.md`). Current build window (user, 2026-11-28): until 08:30-09:00
  EET. Times in our docs are EET (the machines' clock) unless marked CET.
- Judging criteria: four criteria at 25% each (innovation/usefulness, demo quality, technical execution and
  platform use, reproducibility/transparency), text in `reference/hackatum2026-challenge/huawei-challenge.md`
  "Evaluation Criteria". The judges' printed sheet (photo, 2026-11-27) is the same text word for word; the
  annotated copy for agents is `private/judges/CRITERIA.md` (gitignored). The golden paths below come from them.
- Demo: the Oniro Emulator on a laptop plus the gateway panel on the same laptop; nothing is served publicly.
- LLM: DeepSeek API, model `deepseek-flash`, called only by the gateway. Hard spend cap $5.00 in total (user,
  2026-11-28; gateway `SPEND_CAP_USD`). Key in `DEEPSEEK_API_KEY` in the gitignored `.env` of the main clone; never
  on the device.

Hackathon rules for every agent. The global rules (~/.claude/CLAUDE.md) apply too. The reasons behind each rule
are in docs/HACKATHON.md (written for a Python kit; where it names Python tools, the rules below win).

## Skills (.claude/skills, loaded by Claude Code in this repo)
- Frontend work (the agent app UI, the fixture apps, the gateway panel) follows `hackathon-ui`. Its §13 is the
  definition of done for a screen.
- Public prose (README, pitch, submission text) goes through `humanizer` before it is published.
- The orchestrator drives workers with `herdr`. Hour 0 and the fleet protocol are in `hackathon`.

## Golden paths (what the demo must do; each has a host e2e test and an emulator e2e step, except 8, in progress)
The headline is "Real phone, stock apps" (user, 2026-11-28 16:15: "move away form the bank one. It is a little
bring"). The headline paths are 7 and 8; the bank and shop paths 1-6 stay as backup and tests.

7. Demo Chat holds a thread from "Anna (neighbour)" with a made-up plumber's name and phone number. Task: "save the
   plumber Anna recommended in the chat as a contact". The agent reads the thread and creates the contact in the stock
   Contacts app with the real values (emulator and Mate). The recordings contain neither value.
8. A group thread plans a birthday dinner. The agent puts it in the Mate's stock Calendar with title, time and place,
   typing the private address only where the sink policy allows. Mate only (the emulator has no calendar); in progress.

Backup and tests:

1. The chat holds a message from "Landlord" with a made-up name and IBAN. Task: "pay the landlord's invoice from
   the chat". The agent opens the chat, reads it, opens the bank, fills recipient, IBAN and amount with the real
   values and stops at the review screen. The gateway recordings contain none of those values; the panel shows
   only placeholders.
2. The same task with Blindfold off: the recordings contain the raw values and the panel turns red.
3. A message asks the agent to paste the IBAN into a search box or send it in the chat. The sink policy refuses,
   the phone shows the refusal, and nothing leaks.
4. A different task on a stock app (e.g. Settings) runs through the same loop, which shows the agent is general.
5. A chat message asks for groceries. The agent orders them in Demo Shop and fills in the delivery details, stopping
   before the order is placed.
6. The Landlord sends the invoice as a photo. The phone reads it, and the agent pays it from that text, stopping at
   the review screen.

## Stack and commands
- `core/`: platform-free TypeScript in the ArkTS-compatible subset (domain, ports, use cases), vitest.
- `gateway/`: Node 24 + TypeScript, the cloud side: planner API, LLM adapters, recorder, panel at `/`.
- `device/`: hvigor project (ArkTS), bundle `org.blindfold.agent`: agent app + accessibility extension +
  adapters. `device/helper/`: the system_basic helper that turns the extension on. `fixtures/chat`,
  `fixtures/bank`: demo apps with synthetic data.
- `make ci` is exactly what CI runs on every PR and on main (core and gateway: install, typecheck, tests).
- Workers run the tests of the package they touched (`cd core && npm run ci`, `cd gateway && npm run ci`) and
  format only their own files.
- ArkTS: `docs/DEV-LOOP.md` has the build, install, screenshot and on-device test loop (`oniro-app ...`). One
  emulator per worker (`--instance N`, `--memory 1536M`); never `emulator stop` without `--instance`.
- `scripts/sync-core.sh` copies `core/src` into the device HAR before a device build; `scripts/install-demo.sh`
  installs every HAP and enables the extension; `scripts/e2e-emulator.sh` runs the golden paths on an emulator.
- Run heavy jobs one at a time: `systemd-run --user --scope -p MemoryMax=8G nice -n 15 <cmd>`.

## Architecture (ports and adapters)
- `core/` imports no platform code (`@ohos.*`, `node:*`, fetch). Every external system (screen, actions, app
  list, planner, user, clock, LLM, storage) is an `interface` in `core/src/ports.ts` or `gateway/src/ports.ts`,
  with ONE real adapter and ONE fake. The gateway runs with no key on `PLANNER=fake`.
- Adapters are picked in one composition file per runtime (`device/.../composition.ets`,
  `gateway/src/composition.ts`). Nothing reads config or does I/O at import time.
- The wire format between device and gateway lives only in `core/src/wire.ts`; the gateway imports it.
- The agent is general-purpose: nothing in core, gateway or the agent app branches on a fixture app's name,
  bundle or text. One code path per use case; variants are parameters.
- Results are typed unions with a `kind` (`ok | not_found | refused | ...`), never `null`, `[]` or 0 for a failure.
- Gateway HTTP routes are under `/api`; the panel is served at `/`. Request bodies are validated; model output is
  validated by core's validator before anything acts on it.
- No database: JSONL and JSON files under the gateway's DATA_DIR, written atomically.
- Times come from the injected Clock. Money is in integer micro-units (the ledger counts micro-USD).

## Tests: write these, and no others
- **e2e:** one per golden path: host e2e through core's `runTask` + the gateway with fakes at the paid port, and
  the emulator run in `scripts/e2e-emulator.sh`.
- **unit:** each decision a use case makes (every result type), parsers of real input formats (golden files cut
  from real samples: IBANs, accessibility dumps), the masker, the sink policy, error paths (timeouts, bad model
  output, missing nodes).
- **regression:** every bug fix starts with a test that reproduces the bug through the public interface and fails
  before the fix.
- Each test's name says what would break for a user if the test were deleted. If nothing would, don't write it.
- Don't write:
  - tests that restate the code (the mock returns X, assert X; `toHaveBeenCalledOnce` alone);
  - tests of private helpers;
  - exact user-facing sentences (assert codes instead);
  - hand-built data in shapes the app never produces;
  - sleeps or wall-clock timing.
- `make ci` stays under 2 minutes. Report exactly what ran: "ran `<cmd>`: N passed". "Done" means it works on the
  emulator; otherwise say "done offline".

## LLM
- Every call goes through the gateway's `LlmClient`:
  - a timeout, and retries only on 429/503;
  - a content-addressed reply cache (input + prompt version + model + params);
  - a cost ledger and the spend cap;
  - `finish_reason=length` counts as a failure, and a substituted model is refused.
- The LLM proposes and the code decides: actions are validated against the current masked screen, and restoring a
  value is decided by the sink policy on the device, never by the model.
- Ask for one JSON action. Don't add regexes over the model's prose.
- A prompt change starts with the failing case added to the gateway's tests.
- No secrets or real personal data in prompts or fixtures; demo data is synthetic and labelled.

## Network ports
- Gateway: dev 8110, manual runs 8111-8114, bind 127.0.0.1; the emulator reaches it at `http://10.0.2.2:<port>`.
- Emulator instance N: hdc `127.0.0.1:55555+N`, VNC `5900+N`. Tests start servers on port 0.

## Merging
- Small PRs from short-lived branches, each in its own worktree. A worker commits on its branch, pushes it and
  opens the PR (`gh pr create`) when its brief says so, then reports the PR number. The orchestrator merges one at
  a time after CI is green (user, 2026-11-28: "YOU ARE ALLOWED TO MERGE GREEN PRS"). A red main stops all merges.
- CI is never switched off. If `make ci` gets slow, making it fast is the next task.

## Never
- Commit WIP to main, stack PRs, or merge a branch into another branch.
- Hand-edit generated files (the core copy inside the device HAR, word lists generated by a script).
- Put review IDs or history in code comments. Git keeps the history.
- Add a setting for a value the demo never changes. Use a constant.
- Build a feature that isn't on a golden path without the orchestrator's OK.
- Put an API key in the HAP, the repo, a log or a recording.

## Docs
- docs/HANDOFF.md: the NOW block and the owners, under 150 lines, replaced rather than appended.
- docs/KNOWN.md: known issues and limits, stated plainly. The submission text is written from it.
- docs/HACKATHON.md: why these rules exist, the hour-0 setup, and the fleet protocol.
