# HANDOFF

Replace this file, don't append to it. Keep it under 150 lines. History lives in git.

## NOW (2026-11-28 14:05 EET)

- Goal: build House Rules (the product; "Blindfold on/off" is the masking switch, user 2026-11-28) for the Huawei
  challenge at hackaTUM 2026. Started as Blindfold; design in [idea/BLINDFOLD.md](idea/BLINDFOLD.md); rules, golden
  paths and the LLM spend cap in [CLAUDE.md](../CLAUDE.md). Code, bundle names and app and panel titles still say
  Blindfold; only titles are to change, not bundle IDs (user, 2026-11-28).
- Owner decisions, 2026-11-28 about 14:00 EET: live-test spend cap raised by $3 to $5.00 in total; the video is
  postponed ("it is not the most important one, we will present physically"). The gateway's `SPEND_CAP_USD` default is
  still 2, so set it to use the new cap.
- Today's second plan runs in parallel lanes: hybrid masker with an on-device model, more apps, text in photos, an
  encrypted vault, demo apps, pitch. Only green work merges at 21:00 EET; feature freeze Sunday 05:00 EET. Fallback
  build: draft release v0.1.0-hackatum (`1e927ab`).
- Organisation: one orchestrator drives workers, each in its own git worktree and branch with owned paths (below).
  Workers open PRs; the orchestrator merges green PRs one at a time. Phone changes need golden paths 1-3 on the
  emulator first.
- What stays private (owner rule, 2026-11-28): idea work, scores and judges' or mentors' comments stay in the
  gitignored `private/` folder. Everything tracked is public.

## State

- On main: core, gateway and panel, phone app, extension and helper, demo chat and bank, build, install, demo
  (`demo.sh --reset`) and e2e scripts, live eval, [ARCHITECTURE.md](ARCHITECTURE.md), [PITCH.md](PITCH.md).
  Prompt `plan-v5`.
- Merged 2026-11-28 afternoon: #120, only the shell (uid 0 or 2000) can start tasks, switch Blindfold off or send
  debug commands (the system overwrites a spoofed `callerUid`); #115, CI's gitleaks job needs `pull-requests: read`
  on the private repo; #123, frozen test set (308 nodes, 55 screens, 10 apps; today's masker at the freeze leaked 22
  of 179 values and hid 13.9% of harmless words); #113 and #125, core ports for a PII detector, image text and owner
  secrets, with no-op defaults; #119, an encrypted store for the owner's secrets on the phone, which nothing calls
  yet.
- Pending: #126, the launcher tap lands on the icon image (needed at 720x1440).
- Last emulator evidence for all four golden paths: independent rerun on f582a93, scripted, three rounds: paths 1-3
  passed 3 of 3, path 4 2 of 3 (screen reads timed out after Settings opened).
- Live judge version rehearsed on 15968f5 and on f582a93 (timings in [DEMO.md](DEMO.md)). A live demo needs port 8110
  free.
- Live eval ([results](../eval/RESULTS.md), read the Correction at its top): `plan-v3` payment tasks 14/15 on, 13/15
  off. Private values sent: 43 of 408 on, 379 of 408 off; invoice name, IBAN and amount never sent with Blindfold on.
  The 43 are "Test Person", "Corner Market" and "Example Studio", all common words.
- Open: flaky `SettledRead` on-device test; launcher restart after `oniro-app test` ([KNOWN.md](KNOWN.md)).

## Next

1. Merge the lanes' green PRs; update README, KNOWN, AI-INTEGRATION and PITCH with what lands.
2. Rehearse the live demo in [DEMO.md](DEMO.md) (`demo.sh --reset` between runs).
3. [KNOWN.md](KNOWN.md) lists what stays open.

## Needs a human

- Submission: Sunday 2026-11-29 10:00 CET (11:00 EET) per the hackaTUM agenda
  ([research note](research/huawei-winning-guide.md)). Confirm the deadline and the channel.
- Choose a license (there is no `LICENSE` file) and decide what to declare as pre-event work ([KNOWN.md](KNOWN.md)).
- Book the Huawei physical-device test; the result goes in the README.
- Make the repository public and publish the release (the draft predates #120).
- Record the video before submission if it is to be submitted: the challenge lists it as a required deliverable.

## Owners

| Area or hot file | Owner |
|---|---|
| `core/src`, rest of `core/` | core |
| ML runtime adapter, `composition.ets`, `A11yScreenReader` | device-a11y |
| Phone actions, app launch, `scripts/` | device-app (e2e script changes one owner at a time) |
| Gateway prompt and panel | gateway |
| Text in images | vision |
| Encrypted vault and its screen | vault, agent-ui |
| Demo apps and their golden paths | device-b |
| `eval/` | model work |
| README.md, docs/ | docs |
| CLAUDE.md, Makefile, `.github/`, briefs, merges | orchestrator |
