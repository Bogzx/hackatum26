# HANDOFF

Replace this file, don't append to it. Keep it under 150 lines. History lives in git.

## NOW (2026-11-27 19:56 EET = 18:56 CET, event day 1)

- Goal (user, 2026-11-27): "this will be the repo for hackatum". Track: Huawei challenge (OpenHarmony /
  HarmonyOS / Oniro system feature or app; brief and rubric in `docs/CHALLENGE.md`). Current step: find a unique,
  winning idea. User: the other decisions "will be decided later after we find a good idea".
- Owner rules (user, 2026-11-27): 18:47 "the agents should not search for ideas, but the sources etc and the best
  way to find them" (done: `private/ideas/SOURCE-GUIDE.md`). Then 19:05, replacing it: "put a lot more agents to
  look on the internet now for a lot of ideas, and make sure they get new shources". Ideas stay in
  `private/ideas/` (public repo). `private/ideas/mode.md` (43 obvious ideas) is the avoid list for round 2.
- Idea work (hunt, shortlist, spikes, the pick) lives in `private/ideas/HANDOFF-ideas.md` and stays out of git:
  the repo is public. Shortlist: `private/ideas/SHORTLIST.md`. Owner picks.
- State:
  - Public repo https://github.com/Bogzx/hackatum26 (user, 2026-11-27: "repo named hackatum26 and public"),
    main = bf4d2ab: kit md files (CLAUDE.md, docs/HACKATHON.md, docs/KNOWN.md, .claude/skills/) + prep research
    (`docs/research/`). Scrub approved by the user the same day: private project names made generic.
  - `private/` (gitignored, user: "a gitignored folder called private ... info which is not on git"):
    `own_lessons.md`, `linux_toolchain_test.md`, `prep-research-handoff.md`, `SCRUB.regex` (grep before every
    push), `ideas/` (all idea work). `reference/hackatum2026-challenge` = read-only clone of the official repo
    (fe23fc7). `.env` = kit Cloudflare keys.
  - Decision (orchestrator, 2026-11-27): ideas stay in `private/ideas/` until the owner says otherwise, because
    other teams can read the public repo. CHALLENGE.md §6 (4 in-house ideas) moved to
    `private/ideas/challenge-candidates.md` (not in use).
  - Docs PR (branch `docs/challenge-analysis`): `docs/CHALLENGE.md`, `docs/research/IDEA-METHOD.md`, the winning
    guide updated to the real brief, ArkTS signing/build entries in `.gitignore`.
  - FastAPI skeleton NOT copied: ArkTS app; stack decided after the idea (CHALLENGE.md §3, §5).
- In progress (orch run until 00:30 EET):
  - Source mapping (phase 1 of `docs/research/IDEA-METHOD.md` §7, no ideas), tab "ideas":
    w18:p5Z i-prior-art (Haiku), w18:p50 i-capabilities (Sonnet), w18:p61 i-sponsor (Sonnet),
    w18:p62 i-pains (Sonnet), w18:p63 i-sources (Haiku: more sources + search recipes). Briefs
    `.agents/briefs/ideas-*.md`, outputs `private/ideas/`. Done 18:49: prior-art, sponsor-signals, sources.
  - w18:p61 i-ecosystem (Sonnet, brief `ideas-ecosystem.md`, started 18:52): cross-device ecosystem features
    (Apple Continuity, Google, Samsung, Huawei, OpenHarmony distributed APIs + emulator support). User,
    2026-11-27: "also look for coolest features which happen in this ecosystem like in apple, etc so all device
    work with each other i think this is an important part" / "or google or samsung when all devices communicate".
  - Done and parked: i-prior-art, i-pains, i-sources, i-ecosystem (`private/ideas/ecosystem-features.md`, done
    19:00). i-guide (w18:p50) is filling SOURCE-GUIDE §5 from it (`private/ideas/SOURCE-GUIDE.md`, the owner's
    one-page source guide).
  - r-oniro (w18:p5X, Fable 5.2) done 19:53: `docs/DEV-LOOP.md` (public, scrub 0) + `private/dev-loop-local.md`.
    Edit -> screenshot 5-6 s, emulator boot 8 s / 2.2 GB; no Previewer, hot reload or emulator-free unit tests on
    Linux; two stock emulators cannot see each other; HarmonyOS product cannot be built on Linux. Spike results
    for the shortlist: private (see the ideas handoff).
  - r-ideas-method (w18:p5Y, Opus 5.5): parked, on call.
- Waiting on the owner (orch ask qdb2b5245): 3 own ideas written alone before seeing generated ones
  (`private/ideas/human-seeds.md`), mentor answers from the 20:15 CET talk (`private/ideas/mentor-notes.md`).
- Next:
  1. i-ecosystem done -> i-guide fills SOURCE-GUIDE §5 -> send the guide to the owner; owner decides how ideas
     get made.
  2. Merge the docs PR (owner OK needed for main).
  3. Fill CLAUDE.md "Event" + golden paths; replace kit sections that don't fit ArkTS.
  4. Hello-world on the target by Sat 09:00 CET; project registration before Sat 10:00 CET.
  5. `AI_WORKFLOW.md` must publish our main prompts and instructions (brief): plan a redacted export of the briefs.

## Key times (CET)
- Fri 20:15 Huawei talk. Sat 10:00 project registration deadline. Sun 10:00 submission, 10:15 pitches, 14:00
  finals. Submission channel and video length: unknown, ask mentors (CHALLENGE.md §8.1).

## Owners

| Area or hot file | Owner |
|---|---|
| docs/CHALLENGE.md, docs/research/huawei-winning-guide.md | r-challenge (w18:p5X) |
| docs/research/IDEA-METHOD.md | r-ideas-method (w18:p5Y) |
| private/ideas/<slice>.md | the matching i-* worker |
| CLAUDE.md, docs/HANDOFF.md, .gitignore, briefs, merges | orchestrator (w18:p5F) |
