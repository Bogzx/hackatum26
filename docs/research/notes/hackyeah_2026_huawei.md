# HackYeah 2026 Huawei challenge "Imagine What's Next": who built what, and what won

Researched 2026-11-27. Event: HackYeah, TAURON Arena Kraków, 3-4 October 2026. Rubric and brief: section 1 of [huawei_other_hackathons.md](huawei_other_hackathons.md) (originality, usefulness, technical execution, platform capabilities 20% each; demo 10%; reproducibility and AI workflow 10%).
Labels: VERIFIED = the linked source says so (a repo's own claim counts as the team's claim); INFERRED = my reasoning; UNKNOWN = not found. Counts come from the GitHub API and file greps on 2026-11-27; no app was built or run.

## Key findings

1. **Placements:** 1st "Pride of the UK v2" (Harmoniser), 2nd "Carrotly" (SafeMesh), 3rd "Dangling Pointers" (Safe'n'Sound). Other finalists: "Double Oreo" (Celia.ai) and "Foliarze in harmony" (no repo found). Source: a third-party archive that says it lists the organisers' announcement ([results.ts][results], [site][review]); I did not see the announcement itself. 1st and 3rd are corroborated by [a winner's site][keanu] and [a university][polsl].
2. I found **22 projects** with public code (one, Waypoint, only inferred to be an entry), plus an empty entry (Beltur) and one scaffold repo. The jury's total field size is UNKNOWN.
3. The winner, **Harmoniser**, turns a sentence into a native mini-app: the model emits schema-checked JSON, never code; rules and templates first, on-device LFM2-VL-450M next, cloud last; per-permission consent ([repo][harmoniser]).
4. **Huawei judges used the winner's app during the event** and its "task list + weather" request failed; the team diagnosed it and merged a fix overnight ([research doc][harm-judges], [commits][harmoniser-commits]). VERIFIED from the team's own file.
5. Harmoniser won although its own late audit listed a **missing recorded demo** and claim/code gaps (vibration advertised, not built) ([compliance audit][harm-compliance]). I found no demo video link in its repo or releases. INFERRED: live use by judges and the idea outweighed paperwork.
6. **SafeMesh (2nd)** is the "evidence" entry: 3-emulator demo in one take, signed alerts, forged-copy rejection, 177 host tests, a "For the jury" block, every simulated piece labelled; NearLink never ran on hardware ([repo][safemesh]).
7. **Safe'n'Sound (3rd)** is narrow, social-good, fully on-device, tested on a real Huawei phone, no LLM in the product ([repo][sns]).
8. The broadest entry, Celia.ai (about 20 platform kits, 592 tests claimed), reached the final but not the top 3 ([repo][celia]). Volume did not decide.
9. In the code and docs fetched, **no entry used openJiuwen**; MindSpore Lite appears as a used runtime in 2 (Vision Assist, Guardian); system-assistant intents in 1 (Celia, unverified on emulator).
10. Coding agents were universal among entries that disclose tools; Claude Code dominates. Platform knowledge was grounded with the organisers' skills, `devecocli`, Context7 and SDK `.d.ts` files.
11. Recurring blockers: phone emulator images need the DevEco region set to China; emulators lack vibration, movable GPS, Bluetooth/NearLink, some speech; Huawei-approval-gated APIs (reminders, Live View, Wear Engine) fail.
12. Jury scores or written feedback: none found. Huawei invited selected teams to Prague on 12 October for certificates ([university][polsl]).

## 1. Results and how they are sourced

| Place | Team | Project | Evidence |
|---|---|---|---|
| 1 | Pride of the UK v2 | Harmoniser | [results.ts][results] (repo match marked "likely", "pointed out on the HackYeah Discord"); contributor lists "1st place Huawei HarmonyOS challenge" ([site][keanu]) |
| 2 | Carrotly | SafeMesh | [results.ts][results]; repo owner is `carrotly-technologies-2026` ([repo][safemesh]) |
| 3 | Dangling Pointers | Safe'n'Sound | [results.ts][results] names the team, no repo; [Silesian University of Technology][polsl] confirms 3rd place for the Safe'n'Sound team. The team-name-to-project link is INFERRED from those two |
| finalist | Double Oreo | Celia.ai | [results.ts][results] |
| finalist | Foliarze in harmony | UNKNOWN | [results.ts][results]; no repo or post found |

- The archive ([justAnArthur/hackyeah-review][review-repo]) also scores public repos with an AI council: SafeMesh 80, Celia 80, Harmoniser 65 out of 100 ([finalists.json][finalists]). **These are not jury scores.** An earlier set in the same repo has Celia 77, SafeMesh 76.5 ([scores][scores]). The council said Harmoniser had no final `.hap`, but the release [`v1.0-hackyeah`][harm-rel] holds signed and unsigned HAPs published 2026-10-04 08:10 UTC, so treat its reviews with caution. It also flagged that Celia's demo video could not be verified as a real recording (the repo has a Remotion film pipeline).
- Judging flow per the archive site: mentors review submissions, the jury picks finalists to present live, awards need at least half the points ([site][review]).

## 2. Winners in depth

### 1st: Harmoniser (Akshaz7/capsules-harmonyos)
- Pitch: "Tiny apps you don't need to download." A *capsule* is JSON under `SCHEMA.md`; no code runs; native ArkUI draws it ([README][harmoniser]).
- Pipeline: request cache → rule parser → 108 templates + marketplace → on-device LLM (Cactus v2.2.2, their own HarmonyOS port via Node-API, LFM2-VL-450M) → cloud (Claude Sonnet 5.5; Haiku 4.5 with web search for live capsules). Every result is re-validated. Modes: EU-only, on-device only ([README][harmoniser], [AI_WORKFLOW][harm-aiw]).
- Platform: Calendar, Notification, Form (home widget), Share, Scan, Core File, Core Vision OCR, Sensor (accelerometer, vibrator), battery, Network, Preferences, speech input ([compliance][harm-compliance]). Phone, API 20 min, target 24.
- Extras: web marketplace + relay ([second repo][harm-web]), QR share, ESP32 wrist companion.
- Honesty about the model: 9/15 correct on an emulator eval of the on-device path (decode 92-113 tokens/s); 10 photos on a real phone: 10/10 valid, 6/10 correct; provider eval used held-out requests ([README][harmoniser], [AI_WORKFLOW][harm-aiw]). Gemma 4 E2B rejected (0/10, 4x slower).
- Process: 366 commits, 3 Oct 14:59 to 4 Oct 10:09 CEST; started from the HackYeah template; five parallel Claude Code sessions split by file ownership (coordination, docs, UI, core, on-device inference) plus a Codex branch; PR review between people ([AI_WORKFLOW][harm-aiw]). 262 commits carry a Claude co-author trailer.
- Tests: 56 files, 420 cases per the AI council's count ([finalists.json][finalists]).
- Gaps the team recorded: no demo recording at audit time, vibration advertised but no capsule action, reminders and shake counting unverified, cloud default is outside the EU ([compliance][harm-compliance]).
- Why it won (INFERRED): strongest originality (an app generator that is safe by construction, a system-level idea), all three layers of "intelligent experience" (rules, on-device, cloud), judges could type their own request and see a native app, European-sovereignty framing that mirrors the brief, many real kits.

### 2nd: SafeMesh (carrotly-technologies-2026/SafeMesh)
- Idea: signed emergency warnings relayed phone to phone when networks fail, plus an offline map of 40 State Fire Service protective points in Kraków ([README][safemesh]).
- Platform: NearLink Kit adapter, on-device ECDSA P-256 verification, Network, Location, ArkData, Accessibility, Localization, vibrator. One codebase, two products: HarmonyOS (min 20, validated on 24) and Eclipse Oniro (API 23, NearLink stubbed). PL and EN UI. No AI in the product.
- Demo: A publishes, B verifies, stores, ACKs, relays; C gets it at hop 2; forged copy rejected; one synchronized take of three emulators, narrated with a synthetic voice (Kokoro), [YouTube][safemesh-video] (README says 2:58; YouTube showed 2:29), 16-slide deck, 68 gallery captures, SHA-256 release manifest.
- "Real or simulated" paragraph: radio link is a labelled local WebSocket hub; issuer is an exercise service; NearLink "not tested" on phones.
- AI_WORKFLOW: OpenAI Codex (main agent, delegated agents by file ownership), Claude Code Opus 5.5 reviewing against the rules and rubric then doing the final pass, ChatGPT "Astra" for parts; organiser skills; Context of official docs ([AI_WORKFLOW][safemesh-aiw]).
- Size: 41 commits by 2 authors (3 Oct 18:07 to 4 Oct 10:57 CEST; the AI council notes a 5.7k-line first drop), 33 `.ets`, 177 host tests claimed.
- Why it placed (INFERRED): rare Huawei-only radio in the story, a spatial + human-centric fit, a demo that visibly proves distributed behaviour, Oniro support (the brief's open-source angle), jury-first packaging.

### 3rd: Safe'n'Sound (Xp4blos/safe-n-sound-hackyeah2026; history in Xp4blos/safe-n-sound)
- For deaf and hard-of-hearing people: alarms, sirens, crying, knocks, doorbells and user-taught sounds become vibration, notifications and cards; captions with keyword alerts; background listening ([README][sns], [university][polsl]).
- Tech: AudioCapturer → C++ DSP engine over N-API (FFT, templates, similarity; no ML model), BackgroundTasks continuous audio task, Core Speech Kit on device. The speech recogniser reported only `zh-CN` on their device but returned Latin text for some English words ([technical overview][sns-tech]).
- Proof: tested on a physical Huawei phone (PLR-AL00, API 26) with a PC speaker; signed HAP in the repo; demo video of the app under test; 46/50 two-take teachings after tuning, 50/50 with three takes; AI_WORKFLOW lists many phone-found bugs and what was not verified ([AI_WORKFLOW][sns-aiw]).
- Process: Claude Code Sonnet 5.5 with "superpowers" skills (brainstorm, plan, TDD, fresh-context reviewer). The C++ engine came from a teammate's separate repo and is disclosed. Submission repo is 1 squashed commit (4 Oct 08:39 CEST); the 34-commit [dev repo][sns-dev] is linked from the README.
- Why it placed (INFERRED): one clear user, works live on real hardware, privacy by design, uses background + native C++.

### Finalist: Celia.ai (x2oreo/Celia.ai)
- Long QT syndrome companion: drug checks by name, barcode (about 68k Polish packs) or box photo; watch heart monitor; SOS; 13-language emergency card; doctor-visit brief. "Verdicts come from fixed medical data. The AI only explains them." ([README][celia])
- Platform: phone + wearable apps, 7 Intents Kit intents for the Celia assistant, 7 widgets, Live View, OCR, Scan, NFC, speech, push, Wear Engine; several built but unverified on emulator. Phone-watch link via Supabase.
- AI: OpenAI (`gpt-6.1-sol`, `gpt-realtime-2.1`, transcription, TTS) behind Supabase Edge Functions with validators, offline rule agent and a paid live eval ([AI_WORKFLOW][celia-aiw]). Dev: Claude Code Opus 5.5, parallel worktree sessions with one integrator, 9 project skills, Context7 MCP.
- Size: 389 commits during the event (390 now), 352 `.ets` files, 418 phone + 99 watch ArkTS tests and 75 Deno tests per AI_WORKFLOW.
- Why not top 3 (INFERRED, weak): very wide scope with headline features unverified, demo possibly rendered, no real device; no jury comment exists.

## 3. All entries

Times are first to last commit before the Sunday ~11:00 CEST deadline (INFERRED deadline, from [Harmoniser's "fix first for 11:00"][harm-judges]). "Emu" = DevEco emulator unless noted. Commits via GitHub API.

| Project (repo) | Idea; user | Device, runtime | On-device AI / agent / LLM | Platform highlights | Demo | Dev agents | Commits, `.ets`, window | Place |
|---|---|---|---|---|---|---|---|---|
| [Harmoniser][harmoniser] | sentence → native mini-app; anyone | phone emu + real phones; HarmonyOS 20/24 | LFM2-VL-450M (Cactus); Claude cloud | see above | none found in repo | Claude Code Opus 5.5, Codex | 366, 142, 3d 14:59-4d 10:09 | 1st |
| [SafeMesh][safemesh] | offline signed alerts; public in emergencies | 3 phone emu; HarmonyOS + Oniro | none | NearLink, crypto, location | [YouTube][safemesh-video] | Codex, Claude Code | 41, 33, 18:07-10:57 | 2nd |
| [Safe'n'Sound][sns] | sound → haptics; deaf users | real phone; HarmonyOS 20 | DSP + Core Speech, no LLM | C++/NAPI, background task | mp4 in repo | Claude Code Sonnet 5.5 | 34 dev + 1, 45, 20:00-01:16 (dev repo) | 3rd |
| [Celia.ai][celia] | Long QT safety; patients | phone + watch emu | OpenAI agent; intents | ~20 kits | mp4 in repo | Claude Code Opus 5.5 | 389, 352, 11:48-11:00 | finalist |
| [CityTour][citytour] | location/heading audio tour; walkers | phone + watch emu | ElevenLabs TTS, course server | Location, background, Live View, widget | [68 s mp4][citytour] | Claude Code Opus 5.5, 373 co-authored commits | 442, 202, 13:07-10:02 | - |
| [tour][tour] | grounded audio guide in Polish; walkers | phone emu | Claude Haiku 4.5 or Bielik-4.5B (Modal), source-checked; ElevenLabs | Location, background, widget | `skibidi.mp4` in tree (content not checked) | Claude Code Opus 5.5 | 48, 91, 09:45-10:44 | - |
| [Oniro Agent][oniroagent] | text command operates any app; accessibility | Oniro 6.1 emu, system app | Claude/OpenAI/Grok/Gemini tool loop over accessibility tree | AccessibilityExtension, privileged permissions, 106 on-device tests | [YouTube short][oniroagent-video] | Claude Code, superpowers, grill-me, Context7 | 38, 61, 17:25-05:15 | - |
| [The Missing App][missing] | sentence → real installed app; anyone | phone emu | planner (`gpt-6.1-sol` default) + Claude Code or Codex workers on a build server | generated native apps, ElevenLabs voice | 2:21 mp4 in repo | Codex, Claude Code | 38, 20, 11:11-10:32 | - |
| [Tiles][tiles] | adaptive phone for seniors/kids, scam shield | phone emu | rule-based "assistant" (README: no ML model) | Form widgets, calls, reminders, notifications | mp4 in repo | Claude Code Opus 5.5 sub-agent fleet | 43, 60, 15:39-11:00; repo also holds a Goldman entry | - |
| [FairWear][fairwear] | signed health tier, raw data stays; insurance wellbeing users | phone + watch emu | none (open scoring rules) | Health data, Wear Engine (stub on device), widgets | 1:13 mp4 | Claude Code Opus 5.5 | 236, 234, 23:21-10:56 | - |
| [Vision Assist][vision] | find objects by voice/vibration; blind users | Kirin 9000S phone + emu | **MindSpore Lite** YOLOv8s + PP-OCR (55-190 ms/frame, CPU); SAM 3 cloud | Camera, speech, accessibility | [YouTube][vision-video] | Claude Code Opus 5.5 | 71, 101, 20:44-10:35 | - |
| [Guardian][guardian] | scam/misinformation overlay on screen text | phone (real or emulator: UNKNOWN) | **MindSpore Lite** OCR + "LAY A" classifier; optional DeepSeek | screen capture, floating window | UNKNOWN | OpenCode + DeepSeek V4.1 Flash, one agent per dev | 97, 56, 13:43-09:57 | - |
| [Noizy][noizy] | urban noise map; city residents | phone emu | own small MLP on log-mel | AudioCapturer, location | [Drive][noizy] links in README | Codex | 13, 34, 11:19-10:22 | - |
| [Hopin][hopin] | ticketing as atomic service; venues | phone/watch emu, API server | none | atomic service, NFC permission, widget, Calendar | UNKNOWN | Claude Code Opus 5.5 | 32, 44, 14:55-10:07 | - |
| [Self Scan][selfscan] | health self-screening port; older adults | phone emu | none new | React Native for OpenHarmony + ArkTS | UNKNOWN | Claude Code Opus 5.5 | 41, 11, 16:59-05:35 | - |
| [Wisp Gym][wisp] | motion rep counter + creature; gym users | emu; OpenHarmony | none ("No AI model") | accelerometer, vibrator, widget | mp4 in release, deck | Claude Code Sonnet then Opus | 36, 50, 12:28-07:23 | - |
| [CompanionOS][companion] | child tablet + parent phone | 2 emu, API 21 | Codex-built; live cloud generation unverified | distributed-data permission, own relay | videos in app assets | Codex | 21, 43, 13:16-10:26 | - |
| [FENGQUN][fengqun] | on-device "swarm", scam shield | emu; OpenHarmony | llama.cpp GGUF; multi-device **designed, not wired** | NAPI, distributedKVStore | mp4 in repo | GLM/OpenCode + unnamed agent | 33, 20, 11:49-10:53 | - |
| [Bridge][bridge] | system keyboard that rewrites text; aphasia/AAC users | phone emu | DeepSeek-family cloud with offline fallback, redaction | input method extension | mp4 in repo | DeepSeek Harness | 45, 12, 12:32-22:36 | - |
| [Waypoint][waypoint] (entry INFERRED) | accessibility auditor + guide for RN apps | **no emulator run recorded** | llama.cpp Qwen3, model run still "to run" | C++ core, React Native | 36 s mp4 (web) | Claude Code cloud | 19, 8, 21:09-04:17 | - |
| [ContextAgent][contextagent] | voice accessibility agent | emu | "local" Gemma via Ollama **on the host PC** | accelerometer, light sensor | .mov in repo | Antigravity | 32, 7, 13:33-04:02 | - |
| [Jasno][jasno] | large-print reader; low-vision seniors | **never run** (no DevEco installed) | OCR/speech not available in public OHOS SDK | camera picker | none | Claude Code Opus 5.5 | 9, 12, 16:26-18:09 | - |
| [Beltur][beltur] | no idea yet | - | - | empty README | none | - | 2, 0 | - |
| [scaffold][scaffold] | SafeMesh team's first, unused scaffold | - | - | - | - | - | 1, 35 | - |

Also seen: [syzygypl/hackyeah2026][syz] holds a copy of the task text; it has no `.ets` files, so not an entry.

Backends: Harmoniser (Vercel + relay), Celia (Supabase + Vercel), CityTour and tour (own course/LLM servers), Missing App (build server), Hopin (web API), Guardian (optional), Vision Assist (cloud SAM 3). SafeMesh uses a local hub and issuer; Safe'n'Sound has none.

## 4. Patterns

### Winners vs the rest
- All three placed projects are **one sharp sentence** a judge can test: type a request; watch an alert hop and a forgery fail; play an alarm and feel the phone. INFERRED.
- 2 of 3 placers use **no LLM at runtime** (SafeMesh, Safe'n'Sound). Having AI was not required. VERIFIED from their docs.
- Real hardware helped but was not required: 1st and 3rd tested on phones; 2nd on emulators only. Vision Assist had a real phone and MindSpore Lite and is not listed as a finalist, so hardware plus Huawei AI did not guarantee placing.
- All placers state what is simulated or unverified. So did many non-placers (CityTour, Tiles, FairWear, Jasno), so honesty is table stakes. INFERRED.
- Commit count did not predict placing (41 and 34 for 2nd/3rd against 442 for CityTour).
- Crowded theme: accessibility (Safe'n'Sound, Vision Assist, Jasno, Bridge, Waypoint, ContextAgent, Oniro Agent, Tiles). Two entries generate apps from sentences (Harmoniser, Missing App) plus Tiles' tiles: the on-phone JSON renderer won over the remote build server. INFERRED reason: instant, safe, runs without a build machine.

### How "agents" showed up
- In the product: Oniro Agent (real tool loop with validation, step limits, 3/3 SMS runs at about 31 s each); Celia (in-app agent with tools, intents); The Missing App (planner + coding worker); Waypoint and ContextAgent (guidance agents, weakly verified); FENGQUN ("swarm", single device). Only Celia reached the final among these. Harmoniser is generation with a deterministic validator and router, not a multi-agent system.
- Not seen: openJiuwen, working A2A or multi-device agent collaboration (Celia dropped A2A; [AI_WORKFLOW][celia-aiw]).
- In development: parallel sessions with file ownership (Harmoniser, SafeMesh, Celia, Tiles, FairWear), usually one integrator and a shared-emulator lock.

### What reproducibility looked like
- Release with unsigned emulator `.hap` + checksums; exact DevEco/SDK versions; one-command scripts (build, install, screenshot); "How to verify each feature" tables; "real vs simulated" section; append-only AI session log with prompts, review method, failures (Celia, CityTour, FairWear AI_WORKFLOW files are 50-170 KB).
- `AGENTS.md`/`CLAUDE.md` from the organisers' Hackathon Template appear across many repos (same "Branch for new work ... branch that judges will see" rule).

### Common blockers (team claims)
- Phone emulator images require DevEco region = China; outside it only watch images ([CityTour][citytour], [Tiles][tiles], [Vision Assist][vision], [scaffold][scaffold]). Teams cite an organiser FAQ; that [challenge repo][faq] returns 404 on 2026-11-27.
- Emulator: no vibration motor (error 14600101), GPS not scriptable (needs Emulator 7.0), NearLink unsupported and no Bluetooth pairing between emulators, no biometrics, no accelerometer injection (some teams), English TTS voice download fails, WebGL fails in ArkWeb, first launch slow in software rendering ([CityTour AI_WORKFLOW][citytour-aiw], [tour][tour], [Tiles][tiles], [Celia][celia], [SafeMesh][safemesh], [Missing App][missing]).
- Entitlement-gated APIs: agent reminders return 1700002 (quota 0); atomic services cannot publish notifications; Wear Engine and Live View need approval ([Tiles][tiles], [Self Scan][selfscan], [Harmoniser][harmoniser], [Hopin][hopin], [Celia][celia]).
- Public OpenHarmony SDK lacks Core Speech/Vision (HMS) and uses `default` instead of `phone` device type ([Jasno][jasno], [Wisp][wisp], [Tiles][tiles]).
- Speech: recogniser reports only `zh-CN` ([Safe'n'Sound][sns-tech]).
- ArkUI traps hit repeatedly: `@Builder` by-value arguments leave stale UI (Celia, Safe'n'Sound); two `bindSheet` on one node (Harmoniser).
- React Native/OHOS and Hermes needed manual workarounds ([Self Scan][selfscan]).
- On-device models: MindSpore Lite conversion needed graph patches and NNRt failed on Kirin 9000S ([Vision Assist][vision]); int8 weights crashed the x86 kernel ([Guardian][guardian]); QEMU too slow on Apple Silicon for Oniro ([Oniro Agent][oniroagent]).

## 5. Takeaways for hackaTUM (all INFERRED)

| Takeaway | Evidence |
|---|---|
| Ask Huawei mentors to try your build early and fix what breaks that night | Judges' failed request on the winner, fixed overnight |
| Build one judge-testable loop where the judge supplies the input | Harmoniser, Safe'n'Sound, SafeMesh demos |
| Put the model behind a schema/validator with rules first, then on-device, then cloud; say where data goes | Harmoniser 1st; Celia's deterministic verdicts reached the final |
| Do not force an LLM or "multi-agent"; if asked for agents, make one verifiable tool loop with numbers | 2nd and 3rd use no runtime LLM; agent entries mostly did not place |
| Use one Huawei-only capability that appears in the demo (NearLink, C++/NAPI background audio, on-device model) and also check it runs on your hardware | Placers; "runs unchanged elsewhere scores lower" in the brief |
| Get one real Huawei device; keep a labelled replay/simulation path for the emulator | 1st/3rd on phones; blockers list |
| Day 0: DevEco region, emulator image, signing, `devecocli`, speech language, entitlement-gated APIs | Blockers list |
| Reserve the last 3 hours for release HAP, video, "For the jury" block, real-vs-simulated table, AI_WORKFLOW | SafeMesh packaging; Harmoniser's audit found its gaps late |
| Run agent teams by file ownership with a single integrator and an emulator lock | Harmoniser, Celia, SafeMesh, FairWear |
| Do not copy HackYeah blindly: hackaTUM's brief is unknown until announced and earlier hackaTUM themes varied | section 6 of [huawei_other_hackathons.md](huawei_other_hackathons.md) |

## Sources
- Results and archive: [review site][review], [repo][review-repo], [results.ts][results], [finalists.json][finalists], [early scores][scores]
- [Winner's site][keanu]; [Silesian University of Technology, 2026-10-12][polsl]
- Repos and files linked in the tables; official brief and rules linked in section 1 of the sibling note

[review]: https://hackyeah-review.justadomainname.dev/
[review-repo]: https://github.com/justAnArthur/hackyeah-review
[results]: https://github.com/justAnArthur/hackyeah-review/blob/HEAD/app/web/data/results.ts
[finalists]: https://github.com/justAnArthur/hackyeah-review/blob/HEAD/app/web/data/archive/finalists.json
[scores]: https://github.com/justAnArthur/hackyeah-review/blob/HEAD/app/web/data/scores/huawei.json
[keanu]: https://keanuc.net/
[polsl]: https://www.polsl.pl/rau/aktualnosci/76018/sukces-studenta-wydzialu-aei-na-hackyeah-2026/
[harmoniser]: https://github.com/Akshaz7/capsules-harmonyos
[harmoniser-commits]: https://github.com/Akshaz7/capsules-harmonyos/commits/HEAD
[harm-judges]: https://github.com/Akshaz7/capsules-harmonyos/blob/HEAD/docs/JUDGES_FEEDBACK_RESEARCH.md
[harm-compliance]: https://github.com/Akshaz7/capsules-harmonyos/blob/HEAD/docs/COMPLIANCE.md
[harm-aiw]: https://github.com/Akshaz7/capsules-harmonyos/blob/HEAD/AI_WORKFLOW.md
[harm-rel]: https://github.com/Akshaz7/capsules-harmonyos/releases/tag/v1.0-hackyeah
[harm-web]: https://github.com/SimpsonLWH/harmoniser-web
[safemesh]: https://github.com/carrotly-technologies-2026/SafeMesh
[safemesh-aiw]: https://github.com/carrotly-technologies-2026/SafeMesh/blob/HEAD/AI_WORKFLOW.md
[safemesh-video]: https://youtu.be/oJHTDktnwL4
[sns]: https://github.com/Xp4blos/safe-n-sound-hackyeah2026
[sns-dev]: https://github.com/Xp4blos/safe-n-sound
[sns-aiw]: https://github.com/Xp4blos/safe-n-sound-hackyeah2026/blob/HEAD/AI_WORKFLOW.md
[sns-tech]: https://github.com/Xp4blos/safe-n-sound-hackyeah2026/blob/HEAD/docs/TECHNICAL_OVERVIEW.md
[celia]: https://github.com/x2oreo/Celia.ai
[celia-aiw]: https://github.com/x2oreo/Celia.ai/blob/HEAD/AI_WORKFLOW.md
[citytour]: https://github.com/Svetoslav47/citytour
[citytour-aiw]: https://github.com/Svetoslav47/citytour/blob/HEAD/AI_WORKFLOW.md
[tour]: https://github.com/UmarlyPoeta/hack-yeah-2026
[oniroagent]: https://github.com/sgol13/hackyeah2026
[oniroagent-video]: https://www.youtube.com/shorts/yb8SysyHY5I
[missing]: https://github.com/Froxyy-dev/Lockedin-Huawei
[tiles]: https://github.com/JustAnotherDevv/tiles-hackyeah-2026
[fairwear]: https://github.com/presivelab/huawei
[vision]: https://github.com/Junk-debug/vision-assist
[vision-video]: https://youtu.be/c6YDpCh5tAw
[guardian]: https://github.com/jgeb28/hackyeah2026
[noizy]: https://github.com/Total-Wroclaw/huawei-imagine-whats-next
[hopin]: https://github.com/Solvro/mobile-hopin
[selfscan]: https://github.com/InfoTCube/harmony-self-scan
[wisp]: https://github.com/BOT-K4CP3R/wisp-gym
[companion]: https://github.com/llllmmmmyyyy/CompanionOS
[fengqun]: https://github.com/Alfiarze/hackyeah-2026-huawei
[bridge]: https://github.com/rafalohaki/harmonyy
[waypoint]: https://github.com/SzymonTyburczy/WayPointHuwawei
[contextagent]: https://github.com/thoufeeque22/ContextAgent-OpenHarmony
[jasno]: https://github.com/bsisduck/jasno
[beltur]: https://github.com/sedatsan/Beltur
[scaffold]: https://github.com/carrotly-technologies-2026/huawei-hackyeah-2026
[syz]: https://github.com/syzygypl/hackyeah2026
[faq]: https://github.com/onirodeveloper/hackyeah2026-challenge

## Open questions / could not verify
- The organisers' or Huawei's own results announcement (only a third-party transcription found); web searches for it returned nothing usable.
- "Foliarze in harmony": project, repo, anything. Non-public entries may exist; the full submission count is unknown.
- Jury scores, per-criterion feedback, what finalists showed on stage, whether Harmoniser had a video outside GitHub.
- Which Harmoniser build the judges tried, and whether "judges" were jurors or mentors (the team's file says "Huawei judges"; I read the research doc's opening, written by an AI sub-agent).
- Demo videos were not watched; nothing was built or run. Test counts and latency numbers are the teams' (or the AI council's) claims.
- Whether repos changed after the deadline (Celia, CityTour, Bridge, Vision Assist received later pushes).
- Waypoint's HackYeah participation (inferred from timing and Huawei/HarmonyOS target).
