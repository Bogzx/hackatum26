# HANDOFF

Replace this file, don't append to it. Keep it under 150 lines. History lives in git.

## NOW (2026-11-27 18:30 EET = 17:30 CET, event day 1)

- Goal (user, 2026-11-27): "this will be the repo for hackatum". Track: Huawei challenge (OpenHarmony /
  HarmonyOS / Oniro app or system feature). Demo: TODO(day0) after the challenge analysis.
- State:
  - Repo created locally (`git init`, branch main, no remote yet). Kit md files copied from
    `~/Repo/hackathon-test` (CLAUDE.md, docs/HACKATHON.md, docs/KNOWN.md, .claude/skills/) plus its `.env`
    (Cloudflare keys, gitignored).
  - Prep research copied from `~/Repo/hackatum`: `docs/research/huawei-winning-guide.md` + `docs/research/notes/`.
    Its prediction of the 2026 brief predates the official repo; `docs/CHALLENGE.md` supersedes it.
  - `private/` (gitignored) holds what must not be public: `own_lessons.md`, `linux_toolchain_test.md` (dev1
    toolchain test), `prep-research-handoff.md`, `SCRUB.regex` (names to grep for before every push). Repo is
    public (user, 2026-11-27: "repo named hackatum26 and public"; scrub approved the same day).
  - Official challenge repo cloned read-only at `reference/hackatum2026-challenge` (gitignored, upstream
    onirodeveloper/hackatum2026-challenge @ fe23fc7, pushed 2026-11-26).
  - The kit's FastAPI backend skeleton (`~/Repo/reports/engineering-playbook-2026-11-27/hackathon/template/`)
    is NOT copied yet: the challenge is an ArkTS app, so the stack waits on the analysis (CHALLENGE.md §3, §5).
- In progress: r-challenge (pane w18:p5X, tab workers, Fable 5.2 xhigh) writes `docs/CHALLENGE.md` from the
  whole official repo + workshop PDF. Brief: `.agents/briefs/r-challenge.md`.
  r-ideas-method (pane w18:p5Y, Opus 5.5 xhigh) researches HOW to find unique ideas, not the ideas (user,
  2026-11-27: "dont research on ideas, research on the best way to find ideas"): `docs/research/IDEA-METHOD.md`
  + draft fan-out briefs `.agents/briefs/ideas-*.md`. orch run until 22:30 EET.
- Blocked on (owner): freeze time, LLM provider/cap, demo target, pitch/video owner, skeleton yes/no. User,
  2026-11-27: "the other things will be decided later after we find a good idea".
- Next:
  1. Review CHALLENGE.md, pick stack + idea with the owner, fill CLAUDE.md "Event" + golden paths.
  2. Replace kit sections that don't fit ArkTS (commands, tests, deploy) with the challenge's toolchain.
  3. Hello-world on the required target by Sat 09:00 CET; register the team before Sat 10:00 CET.

## Key times (CET, from docs/research; confirm against CHALLENGE.md)
- Fri 20:15 challenge talks. Sat 10:00 challenge pick + team registration (Luma). Sun 10:00 submission,
  10:15 pitches, 14:00 finals.

## Owners

| Area or hot file | Owner |
|---|---|
| docs/CHALLENGE.md | r-challenge (w18:p5X) |
| docs/research/IDEA-METHOD.md | r-ideas-method (w18:p5Y) |
| CLAUDE.md, docs/HANDOFF.md, merges | orchestrator (w18:p5F) |
