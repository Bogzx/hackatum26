# Session replay implementation plan

Goal: compare memory off and stricter-only name memory at the same harmless-word budget; add model predictions when supplied.
Spec: orch2's eval-replay.md and v2-memory.md (2026-11-28).

Design: ordered sessions contain raw screens and scored nodes. The delayed simulation masks from past memory, then captures; the pinned core arm uses its product capture-before-mask timing. Neither capture path receives gold labels. A fresh memory belongs to each session, spanning apps within it. Scores reuse the repository scorer. All conditions retain floor masks. Capture/matching sits behind an interface to replace the simulation with core when it lands.

- [x] Test and implement explicit-slot capture, UI guard, case-insensitive whole-word matching, chronology, cross-app carry and session reset. Tests use realdev-derived screens; no floor count pins.
- [x] Build the four allowlisted coherent realdev dump sessions with audited labels, original per-app realdev replay, and synthetic per-app warmup sessions from realdev/devhard. Synthetic warmup copies the existing Contacts Name-field screen and substitutes each target name, explicitly labelled as constructed evidence.
- [x] Score off/rule-only per session, per app and four LOAO folds. No threshold selection on held-out labels. Report an over-budget rule as failing, never silently remove its masks. Add strict prediction validation and held-out threshold selection for later m:name predictions.
- [x] Run scoped tests and generate fingerprinted initial results.
- [ ] Publish PR (GitHub authentication unavailable: git credential failure and gh HTTP 401). Direct core comparison and golden encoding verified at 613bb15; merged-core validation and actual m:name model predictions remain pending.

Review focus: future-screen leakage; memory crossing independent sessions; Unicode offsets; capture from UI/weak context; missing/mismatched model predictions. No frozen inputs, emulator use, model calls or other-owner edits.

LOAO held-out bundles (orch2 confirmed): org.oniroproject.oniro_appstore, com.ohos.settings, com.ohos.filemanager, com.ohos.contacts. All other apps stay on the calibration side. The rule has no fitted parameters.
