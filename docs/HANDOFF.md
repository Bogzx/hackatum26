# HANDOFF

Replace this file, don't append to it. Keep it under 150 lines. History lives in git.

## NOW (2026-11-28 00:05 EET = 23:05 CET, end of event day 1)

- Goal (user, 2026-11-27): "this will be the repo for hackatum". Track: Huawei challenge (OpenHarmony /
  HarmonyOS / Oniro system feature or app; brief and rubric in `docs/CHALLENGE.md`). Current step: pick the idea.
  User: the other decisions "will be decided later after we find a good idea".
- What is public and what is not (user, 2026-11-28 00:00: "keep everything private in private, and uncommiteed,
  and only put PUBLIC things in the md's so mada has acces like hte research we did etc."): idea work, shortlists,
  scores and the judges' and mentors' comments stay in the gitignored `private/` folder on Bogdan's machine.
  Ask Bogdan for them. Everything in `docs/` is public and safe for other teams to read.
- State:
  - Idea search: five rounds of research and idea generation with Claude (Opus, Sonnet, Haiku, Fable) and Codex
    (GPT-6 family) agents, checked by both model families, then a blind jury and pairwise finals. The owner has a
    shortlist and is choosing; the mentors and judges have seen the lead idea. Round 5 runs until about 01:15 EET.
  - Public research for the team (all in `docs/research/`):
    - `PLATFORM-2026-11.md`: what changed in Oniro / OpenHarmony 6.x-7.0 (API 20-26) and HarmonyOS 6/7 in 2026,
      and what a normal vs system-signed app can use.
    - `EMULATOR-FINDINGS.md`: what we measured on the Oniro emulator (timers, background, two emulators, intents,
      accessibility, settings, permissions), with how each was measured.
    - `JUDGING-METHOD.md`: how we judge ideas (cross-model checks, blind cards, coarse cut, pairwise finals).
    - `LLM-IDEATION.md`: the literature on getting new ideas from LLMs and on LLM judges.
    - `IDEA-METHOD.md`, `huawei-winning-guide.md`, `../CHALLENGE.md`, `../DEV-LOOP.md` (build and run loop).
  - Main = 343cd4a (PR #1). This file, CLAUDE.md "Event" (judging criteria) and the research files above arrive in
    the docs PR opened 2026-11-28 ~00:15 EET.
  - FastAPI skeleton NOT copied: ArkTS app; stack decided after the idea (CHALLENGE.md §3, §5).
  - Challenge rule to remember: the submission is "a ready-to-install application or component that adds a new
    capability to the system or improves an existing one without modifying the system itself"
    (`reference/hackatum2026-challenge/huawei-challenge.md:48`); any AI feature needs an `AI_WORKFLOW.md`.
- Waiting on the owner: the idea pick; LLM provider and spend cap (if the idea uses one); whether to download the
  API 26 command-line tools (needs a Huawei ID, a human step).
- Next:
  1. Owner picks the idea (Sat morning CET at the latest).
  2. Fill CLAUDE.md "Event" + golden paths; replace kit sections that don't fit ArkTS.
  3. Hello-world on the target by Sat 09:00 CET; project registration before Sat 10:00 CET.
  4. `AI_WORKFLOW.md` must publish our main prompts and instructions (brief): plan a redacted export of the briefs.

## Key times (CET)
- Sat 10:00 project registration deadline. Sun 10:00 submission, 10:15 pitches, 14:00 finals. Submission channel
  and video length: unknown, ask mentors (CHALLENGE.md §8.1).

## Owners

| Area or hot file | Owner |
|---|---|
| docs/CHALLENGE.md, docs/research/huawei-winning-guide.md | r-challenge |
| docs/research/IDEA-METHOD.md, LLM-IDEATION.md, JUDGING-METHOD.md | methods worker (w18:p5Y) |
| docs/research/PLATFORM-2026-11.md, EMULATOR-FINDINGS.md, docs/DEV-LOOP.md | platform worker |
| CLAUDE.md, docs/HANDOFF.md, .gitignore, briefs, merges | orchestrator (w18:p5F) |
