# Huawei challenge at hackaTUM 2026: what to build, how it is judged, how to win

Written Fri 2026-11-27, about 17:25-17:40 CET, from the organisers' repo `reference/hackatum2026-challenge`
(upstream onirodeveloper/hackatum2026-challenge @ fe23fc7, still the upstream HEAD at 17:41 CET). This file
supersedes the "prediction" in `docs/research/huawei-winning-guide.md`. It holds no candidate ideas: those are
kept out of the public repo.

Source tags: **[S]** `huawei-challenge.md` · **[R]** `README.md` · **[F]** `FAQ.md` · **[G]** `glossary.md` ·
**[I]** `installation-prompt.md` · **[O]** `oniro-faq.md` · **[P n]** `presentation/Huawei Challenge Workshop.pdf`
page n · **[T]** `default_template/` · **[K]** `skills/` · **[AB]** oniro-app-builder `packages/cli/README.md`
(GitHub main, fetched today) · **[OD]** docs.oniroproject.org pages (fetched today) · **[H]** hack.tum.de home and
FAQ (fetched today 17:20 CET) · **[L]** our toolchain test note, run live on our Linux machine today (internal: `private/linux_toolchain_test.md`, not published) ·
**[HY]** `docs/research/notes/hackyeah_2026_huawei.md` · **[SDK]** files of the OpenHarmony SDK 23 installed on
our Linux machine (`~/setup-ohos-sdk/linux/23`). **Guess** marks our reasoning. Nothing was installed, built or run for this
file.

## 0. The ten-line answer

1. Build **one** "innovative system feature or mobile application for an OpenHarmony-based mobile device" [S],
   leading with one theme: Intelligence, Spatialization or Unification.
2. Hard gates: target HarmonyOS/OpenHarmony/Oniro, **API 20+**, runs on an emulator or device, ships a working
   **`.hap`**, uses or improves at least one platform capability, reproducible from the README [S].
3. Four criteria at **25% each**: innovation/usefulness, demo quality, technical execution + platform use,
   reproducibility + transparency [S][P18]. Half the score is honesty, packaging and process.
4. Mandatory paperwork: public repo, build/install/launch instructions, `.hap`, short recorded demo, architecture
   note, `AI_WORKFLOW.md`, AI-feature docs, README section on platform issues [S].
5. Prizes: 1st HUAWEI WATCH 6 Pro x4, 2nd HUAWEI WATCH D3 x4 [P19]. Two winning teams.
6. The repo states **no deadline, submission channel, pitch format or video length**. hackaTUM's agenda gives
   Sat 10:00 project registration and Sun 10:00 submission [H]. Ask at the 20:15 talk.
7. Toolchain: **our Linux machine + Oniro App Builder + Oniro Emulator** is an officially accepted path [S][R][F] and
   the only one where agents build, sign, install, test, drive and screenshot with no GUI and no Huawei account
   (verified live today [L]). Keep the Windows laptop + DevEco as the second target.
8. Agents: install the 4 **Oniro Agent Skills** (they use `oniro-app`); take the ArkUI/ArkTS reference skills
   from the challenge repo; skip `conductor-dev` and the `devecocli`-bound ones on Linux.
9. Candidate ideas are kept out of the public repo. What the organisers already saw at HackYeah is in section
   2.4; what the installed SDK says about capabilities the brief names is in section 3.6.
10. Tonight: get the Huawei mentors' answers (section 8), make the repo public, answer the open technical
    questions by spike (section 8.3), and have the first `.hap` of the real project on the emulator before
    sleep [P20].

## 1. The brief

### 1.1 Task and themes [S "Challenge", P8, P10]

> Your task is to design and build **an innovative system feature or mobile application for an
> OpenHarmony-based mobile device**.

> You are free in how you approach it, but your idea should live in one of the three areas below. Many of the
> best ideas sit across more than one.

| Theme | Verbatim definition [S] |
|---|---|
| **Intelligence** | "AI understands user intent to deliver proactive, personalized services: agents, contextual awareness, on-device AI, intent-driven and natural interaction, personalization." |
| **Spatialization** | "digital content blends with physical spaces for natural, immersive 3D interaction: spatial UI, 3D content, immersive media, sensing, positioning and interaction with the surrounding environment." |
| **Unification** | "devices share data and capabilities to deliver seamless experiences across scenarios: cross-device continuity and handoff, distributed data, shared sensors, cameras and screens, multi-device collaboration." |

- "The final solution should demonstrate clear value, a functional implementation and innovation that current
  platforms are missing." [S]
- "Pick the area your project leads with and make that choice explicit in your submission." [P8]
- Three development paths [P10-P13]: **A** native app (ArkTS + ArkUI, or C/C++), **B** cross-platform app (RNOH,
  "must ship the OpenHarmony / HarmonyOS target, not Android or iOS alone"), **C** system feature: "ready-to-install
  application or component that adds or improves a system capability without modifying the system itself".
- P13 adds for path C: "can pair an ArkTS UI layer with low-level C/C++ code via the NDK and Node-API", and in
  a highlighted box: "**Build something new** - don't recreate what already exists or simply port a solution
  from another platform".
- Framing the jury cares about [S intro, P2-P4]: digital sovereignty, an open auditable stack, Oniro as the
  European distribution. P4: "Your prototype is evidence: it shows what the open stack already delivers and
  exposes what still needs work." P3: "Context of use matters: the right information at the right moment -
  smart notifications, not noise."

### 1.2 Hard technical requirements [S "Technical Requirements"]

"The final solution must:
- target **HarmonyOS, OpenHarmony or Oniro**;
- target **API 20 or later** and, where applicable, declare API 20 as the minimum supported API level;
- use an SDK and development environment compatible with the selected platform version;
- run successfully on an OpenHarmony, HarmonyOS or Oniro emulator or a compatible physical device;
- include reproducible setup, build and launch instructions;
- demonstrate the use or improvement of at least one platform, device or system capability."

Also binding:
- Implementation may be native ArkTS/ArkUI or C/C++, a supported cross-platform framework, or "the relevant
  OpenHarmony or Oniro system development frameworks and source-level build tools" [S].
- DevEco Studio is "optional: teams may use compatible alternative tools, including the open-source options
  ..., provided that the submitted solution can be reproduced and demonstrated" [S].
- Path C: "delivered as a ready-to-install application or component ... without modifying the system itself.
  The submission must clearly explain what the component does, how it integrates with the platform, how it can
  be installed and how the improvement can be verified." [S]
- The Previewer "does not count as running the app" [R step 3, F].
- "If you use an API introduced after API 20 without a compatible fallback, raise Compatible SDK to that API
  level." [R step 3]. So a minimum above 20 is allowed when justified.

### 1.3 Required deliverables [S "Required Deliverables", P16]

| # | Deliverable (verbatim) | Our artefact |
|---|---|---|
| 1 | "a public source code repository" | GitHub repo, public from day 1 (owner decision, section 8) |
| 2 | "reproducible setup, build, installation and launch instructions" | README + one script per step |
| 3 | "a working `.hap` package" | GitHub Release asset + SHA-256 |
| 4 | "a brief recorded demonstration" | screen recording of the emulator; "You do" record it, not the agent [F] |
| 5 | "a concise architecture and implementation description" | `docs/ARCHITECTURE.md`, one diagram |
| 6 | "an `AI_WORKFLOW.md` file when AI-assisted development tools were used" | repo root, kept current |
| 7 | "additional AI integration documentation when the submission includes AI features" | section in `AI_WORKFLOW.md` (the template has "AI feature disclosure" [T]) |
| 8 | "a short section in the README listing the issues you hit with the development platform, and what worked well" | written from `docs/KNOWN.md` as we go |

### 1.4 `AI_WORKFLOW.md` must contain [S "Use of AI", P17]

- For dev tools: "all AI models, coding agents, MCP servers, Agent Skills and other AI-assisted tools used; the
  main prompts, reusable instructions and relevant configuration; the workflow from ideation and architecture
  through implementation, testing and debugging; an explanation of how generated output was reviewed, tested and
  validated; known limitations, unsuccessful approaches and lessons learned."
- For an AI feature: "the model or service, inference flow, data handling, limitations, validation approach and
  privacy considerations".
- "Prompts and tool usage should be documented as fully as reasonably possible. API keys, credentials, personal
  data and other confidential information must be removed before publication."
- AI use is "permitted and strongly encouraged"; AI may run "locally, remotely through a service or in a hybrid
  architecture" [S].
- The template's scaffold has: tools table, important prompts, dated work log (tool, request, changed, human
  review), workflow, unsuccessful approaches, known limitations, lessons, AI feature disclosure
  [T `project scaffolds/AI_WORKFLOW.md`].

### 1.5 Judging [S "Evaluation Criteria", P18]

"Submissions are scored on four equally weighted criteria." "Repositories may undergo an automated technical
pre-review; the final assessment is made by the jury." [S]

| Criterion (25% each) | Tagline | Questions the jury asks (verbatim, shortened only by "...") |
|---|---|---|
| **Innovation, ambition and usefulness** | "A new idea that solves a real problem for real users." | "Is this a new idea, or a fresh take on a known problem? A port of an existing app can count too, if it solves something non-obvious along the way." · "Who would use it, what problem does it solve for them, and how good is the user experience?" · "Which challenge area does it lead with ...? The connection should be visible in what the solution does, not only in how it is described. Combining areas is a plus when the combination serves a purpose." · "Does it improve accessibility, inclusion or digital wellbeing? This adds to usefulness in any challenge area." · "We value a working, narrow solution to a real problem over a broad concept that only exists on slides." |
| **Quality of the demonstration** | "The solution is shown working, clearly and honestly." | "Can we see the solution actually running, not just mockups? The emulator is the expected default." · "Is it clear what we are looking at, and which parts were built during the hackathon?" · "Is the core interaction shown as realistically as possible? If part of it cannot run on the emulator (sensors, positioning, physical context), explain clearly how it would work." · "Are mocked services and simulated sensor or device data clearly labelled?" · "Does the demo fit in a short recording and focus on the core interaction?" |
| **Technical execution and use of the platform** | "Solid engineering that makes real use of HarmonyOS, OpenHarmony or Oniro." | "Does it work as described? Claims should be backed by the code, the demo, logs or test results." · "Is the architecture sensible ... justified rather than added for show? Is the code readable and modular?" · "How does it behave when things go wrong: API errors, timeouts, missing data, unexpected input or, for AI features, incorrect model output? Are there tests for the key scenarios? Full coverage is not expected." · "Basic hygiene: no secrets in the repository, input validation, no unnecessary permissions or risky dependencies." · "Does it make real use of the platform, such as system services, APIs or distributed features? ... An app that would run unchanged on any other OS scores lower; cross-platform frameworks are fine, as long as the solution also uses what the platform provides." |
| **Reproducibility and transparency** | "Anyone can build and run the project, and see how it was made." | "Can someone else build and run it from the README and the public repository alone?" · "Does the code build and run on the emulator, and does it launch and work on a physical device? We cannot hand out devices to every team, but we will have many devices available during the event: contact us to test ..." · "Are dependencies and environment setup documented (versions, SDKs, configuration)?" · "Does the commit history show how the work progressed, and does `AI_WORKFLOW.md` describe how AI tools were used?" · "Does the README report the issues you hit with the development platform? We want developer feedback ..." |

### 1.6 Times, submission channel, prizes

| Item | Fact | Source |
|---|---|---|
| Event | 27-29 November 2026, Garching | [R], [P1] |
| Huawei challenge talk | Fri 20:15-21:15 "Challenge Presentations" (all sponsors) | [H] |
| Project registration deadline | **Sat 28 Nov 10:00** | [H] |
| Project submission deadline | **Sun 29 Nov 10:00** | [H] |
| Project pitches | Sun 10:15-12:30; final pitches and awards 14:00-16:30 | [H] |
| Team size | 2 to 4; pick one of 11 tracks; teams register during the event | [H FAQ] |
| Submission channel | **Not stated** in the challenge repo. `hackatum26.devpost.com` returns 403 today. Devpost is a **guess** from 2025 | [H], own check |
| Video length, pitch length, live-demo rules | **Not stated.** Only "a brief recorded demonstration", "fit in a short recording" | [S] |
| Prizes | 1st: HUAWEI WATCH 6 Pro x4. 2nd: HUAWEI WATCH D3 x4 | [P19] |
| Help | "Grab a mentor: areas, tooling, packaging, scope. In person or on Discord." Discord invite is only a QR code on the slide | [P21-22] |
| Speaker / likely jury contact | Paweł Mandes, Huawei | [P1] |

The challenge repo says only "see the hackaTUM agenda for the event schedule" [R]. Times above carry no timezone
on the site; Europe/Berlin is assumed.

### 1.7 What can sink or disqualify a submission

The repo never uses the word "disqualify". Read these as gates (first five are "must" in [S]):
- No OpenHarmony/HarmonyOS target: "an Android, iOS, web or desktop build alone is not sufficient" [S]; "do not
  qualify" [P12].
- Below API 20, or it does not run on an emulator or device (the Previewer does not count) [S][R].
- No `.hap`, no public repo, no build instructions, no recording [S deliverables].
- AI used but no `AI_WORKFLOW.md`: "is not optional" [R], "Yes, if you used AI at all" [F].
- No platform capability used: fails a "must" in [S] and the largest part of criterion 3.
- Secrets or personal data in the public repo or in `AI_WORKFLOW.md` [S]. Signing material counts: "Never commit
  signing material, and never commit its passwords" [F]. Note that `oniro-app sign` writes `signingConfigs`
  with passwords and a `signatures/` folder into the project (seen in the hello-world project built for [L]).
- Unlabelled mocks or simulated sensor data: scored down under criterion 2; P20: "Say plainly what is real and
  what is faked. Simulated sensor data is fine if you declare it."
- A system app that exists only on the emulator: "System-app identity and privileged APIs are available only on
  an emulator ... The jury still expects every submission to launch and work on a real device ... keep the
  privileged part separate and build an installable app that shows the user-facing side on a device" [F].
- hackaTUM-level rules on prior code, IP and multi-track entries: **unknown**, not on [H].

### 1.8 Inconsistencies inside the organisers' material (ask, do not assume)

| Topic | One place says | Another says |
|---|---|---|
| Default emulator | "DevEco Studio with an API 23 SDK and its emulator ... Oniro ... an option for teams who want it, not the default path" [P9]; "the DevEco Studio emulator is the practical default" [P16] | Any of the three targets is accepted [S]; Oniro path is documented in full [R][F] |
| Oniro base version | "currently based on OpenHarmony 6.1.0" [P9] | Oniro Emulator "runs Oniro (OpenHarmony 7.0)" [R][G]; our run reported `OpenHarmony-7.0.0.39`, API 26 [L] |
| API numbers | Compile 23, target 24, compatible 20 [R step 3] | "Use API 24 for the default DevEco Studio workflow; use API 23 for the Oniro Emulator workflow" [F] |
| DevEco emulator and OpenHarmony projects | Template's `market/bundle.json` has `"runtimeOS": "OpenHarmony"` [T]; README compiles with "the newest OpenHarmony SDK" | DevEco virtual devices "are HarmonyOS images ... To run a project configured with `runtimeOS: "OpenHarmony"`, use the Oniro emulator or an OpenHarmony device instead" [OD emulator]. But [AB] reports "An OpenHarmony-signed HAP also installs and runs on" the HarmonyOS 26 Linux emulator |
| Creating an emulator | "manual, GUI-only step that your agent cannot do for you" [R step 4] | `devecocli emulator create / image download` marked available [T `devecocli.md`] |
| Number of skills | "nine agent skills" + the CLI's bundled `deveco-cli` skill [R][I] | our brief said 8; the repo has 9 folders |
| Open-source tools OS support | "Available on Linux and Windows" [P15] | "Windows, Linux, macOS" [R] |

## 2. What judges reward

### 2.1 Criteria mapped to things we must show

| Criterion | The demo or repo must show | Concrete artefact |
|---|---|---|
| Innovation, usefulness | One named user and one problem in the first sentence. The lead theme visible on screen. Something the organisers have not already seen (section 2.4). Accessibility, inclusion or digital wellbeing if it is real | Identity sentence; `HACKATHON_BRIEF`-style block in README [T]; theme named in README line 1 |
| Demo quality | The real app running on an emulator, one core interaction, short. On-screen labels for "simulated sensor", "mock service". A "built this weekend / brought from before" list | 2-3 min recording; "Real vs simulated" table in README; captions in the video |
| Technical execution, platform use | Each claim tied to a test, a log line or a screenshot. Error paths handled (no network, permission denied, wrong model output). Only needed permissions. Platform APIs that other OSes lack | "How to verify each feature" table (claim -> command -> evidence file); ohosTest suite; `docs/evidence/` with screenshots and hilog; permission table with reasons |
| Reproducibility, transparency | Clean-clone build with exact versions. Runs on emulator and **launched on a physical device with a mentor**. Incremental commit history. `AI_WORKFLOW.md`. Platform-issues section | README with pinned versions and copy-paste commands; release `.hap` + SHA-256; note "launched on <device> on <date> with <mentor>"; no squashing |

### 2.2 What the PDF and FAQ say a strong submission looks like

- Scoping advice, verbatim [P20]: "**Start with what we prepared.** Check our GitHub repositories, go through the
  tutorial and study the sample app." · "**Pick one capability and make it work end to end.** Breadth reads as
  unfinished." · "**Build the install path early.** First .hap on a device or emulator within the first few
  hours." · "**Record the demo before you are out of time, not after.**" · "**Say plainly what is real and what
  is faked.**" · "**Write the README as you go.** Reproducibility is a judging criterion and it is the easiest
  one to lose."
- "Lead with one area ... and make the connection visible in what the solution does, not only in how it is
  described" [P18].
- The jury wants platform feedback: "We want developer feedback on what works well and what should be improved"
  [S]. The FAQ itself lists open oniro-app-builder bugs (#16, #19, #22, #24) [F]. A precise, reproducible issue
  list is a cheap way to score, and the Oniro path produces more of it.
- The "automated technical pre-review" [S] is unspecified. **Guess:** it checks for the named files, a `.hap`,
  build instructions and secrets. Use the exact names `AI_WORKFLOW.md` and `README.md` at the repo root.

### 2.3 Context: the same organisers ran HackYeah 2026 in October

- Same challenge title ("Imagine What's Next"), same organiser GitHub org, same template text [HY].
- Rubric then: originality, usefulness, technical execution, platform capabilities 20% each; demo 10%;
  reproducibility and AI-workflow transparency 10% [HY]. Now: demo 25% and reproducibility + transparency 25% [S].
  **The two weights that grew are the two that reward honest packaging.** Guess: HackYeah entries were weak there
  (its winner had no recorded demo at its own audit [HY]).
- Placed entries there were each one sentence a judge could test, and two of three used no LLM at runtime [HY].

### 2.4 What the same organisers already saw at HackYeah (avoid repeating) [HY, third-party transcription]

Sentence -> native mini-app (1st); signed emergency alerts over a mesh (2nd); sounds -> haptics for deaf users
(3rd); Long-QT patient companion; audio city tours (two); an agent that operates any app through the
accessibility tree (system app on Oniro); scam and misinformation shields (three); a keyboard that rewrites
text; noise map; rep counter; ticketing atomic service. Accessibility was the crowded theme. P13 now says:
"don't recreate what already exists or simply port a solution from another platform".

## 3. Toolchain decision

### 3.1 The paths they offer

| Path | Runs on | Target and emulator | Account | Agent tooling | Notes |
|---|---|---|---|---|---|
| **DevEco Studio** (their default) | Windows 10/11, macOS Apple Silicon [R] | HarmonyOS + OpenHarmony SDKs; DevEco Emulator runs **HarmonyOS** images [R][OD] | Huawei account to download DevEco and for automatic signing [R]; fallback installer link in [R] | `devecocli` 1.3.12 + 9 skills via the Windows-only installer prompt [I] | Region must be set to CN or only watch emulators appear [R][F]. Image ~2 GB, ~12 GB to run [OD] |
| **Oniro App Builder / Oniro IDE** | Windows, Linux, macOS [R] | OpenHarmony SDK; Oniro Emulator = QEMU, OpenHarmony 7.0 / API 26, runs API 23 apps [F][OD] | None, except to sign for HarmonyOS [R] | Oniro Agent Skills (use `oniro-app`) [R] | "Under active development, expect rough edges" [R]. "use Oniro App Builder ... DevEco Studio does not run on Linux" [R] |
| **Hackathon / Conductor templates** | DevEco Studio wizard only (FreeMarker templates) [T] | Empty Ability + `AGENTS.md`, `CLAUDE.md`, `GEMINI.md`, `AI_WORKFLOW.md`, `HACKATHON_BRIEF.md` (default only), `hackathon-resources/` [T `command.xml.ftl`] | as DevEco | Conductor variant forces the `conductor-dev` skill [T] | Code generated is "Hello World" [T `Index11.ets`]. Nothing we cannot write by hand |
| **Empty Ability** | DevEco or `devecocli create` / `oniro-app create` | bare starter | | | "`AI_WORKFLOW.md` is still required" [R] |
| **React Native for OpenHarmony** | any | needs OpenHarmony/HarmonyOS target, native container, bridge [S][R] | | none shipped | A HackYeah team needed manual Hermes workarounds [HY]. Not recommended: weaker platform-use score, no time |
| **opencode** | any | just another coding agent; calls `devecocli` [`opencode-guide.md`] | | | Irrelevant for us (we use Claude Code) |

API levels [G][R][F]: 20 = OpenHarmony 6.0 / HarmonyOS 6.0.0; 23 = OpenHarmony 6.1 (LTS, "main supported version"
[P9]) / HarmonyOS 6.1.0; 24 = HarmonyOS 6.1.1 only; 26 = OpenHarmony 7.0 (Oniro Emulator) / HarmonyOS 7.0.0.

### 3.2 Emulator capability comparison [R, identical in T `hackathon-resources/`]

| Feature | DevEco Studio Emulator | Oniro Emulator |
|---|---|---|
| Push notifications, widgets, internet, screen resolution | yes | yes |
| Granting extended app privileges (e.g. notification listener access) | yes | yes |
| **Install system apps** | yes | yes |
| Basic sensor simulation (accelerometer, gyroscope, GPS) | yes | yes |
| Advanced internet configuration | yes | no |
| Multi-device profiles (phone, tablet, 2in1, wearable, TV) | yes | **no** |
| Screen density / orientation testing | yes | no |
| Wearable simulation (heart rate, step count, crown) | yes | no |
| TV / remote control simulation | yes | no |
| **Cellular/SIM (signal, calls, SMS)** | no | **yes** (no mobile data [F]) |
| **Distributed feature testing** | **no** | **no** |
| Real camera, NFC, Bluetooth pairing with real devices, biometrics, accurate battery/thermal | no | no |

Facts that matter for agents and demos:
- Oniro Emulator inputs are set **from the host**: `hdc shell param set emulator.sensor.accelerometer "0 9.81 0"`,
  `emulator.gnss.location "48.8584 2.2945 35"`, `emulator.modem.sms "+447700900123 Hello"`,
  `emulator.modem.call +44...`, `emulator.modem.signal 2` [OD emulator]. Accelerometer injection was read by our
  own app today [L]. The camera shows a test pattern [R].
- On the DevEco side, `devecocli emulator geolocation/scene/sensor`, `shake/power/rotate`, `auth login` and
  `signature generate` are **unavailable outside mainland China** [T `devecocli.md`]. Sensor input there is GUI.
- Oniro **emulator pool**: `oniro-app emulator start --instance N` gives each instance its own `/data`, hdc port
  `55555+N`, all bound to 127.0.0.1, ~2.3 GB RAM each; two booted side by side in ~15 s on a KVM host [AB].
  So each worker can own an emulator, and a multi-device demo fits on the Linux machine.
- Distributed Soft Bus cannot be tested on either emulator: "they need physical devices" [G].
- Oniro Emulator device type is `default`; a HAP declaring only `wearable` fails to install (9568413) [L].
- Sensors present on the Oniro Emulator: 12, no heart rate, no pedometer [L].

### 3.3 Which path is headless for coding agents

| Step | our Linux machine, `oniro-app` 0.23.0 | Windows, `devecocli` 1.3.12 |
|---|---|---|
| Install SDK, tools, emulator | CLI, no account. **Done on the Linux machine** (SDK 23, cmdtools 5.1.0.840, emulator 7.0.4; 19 GB) [L] | DevEco Studio GUI install + first launch + region file + image download in Device Manager [R] |
| Create project | `oniro-app create --sdk 23` (templates EmptyAbility, HarmonyOSApp, NativeCpp). **Run** [L] | `devecocli create` (Empty Ability only) [K ohos-app-scaffold] or the wizard |
| Sign | `oniro-app sign`, offline, SDK dev cert. **Run** [L]. System identity: `sign --apl system_basic|system_core --acls ...` [AB] | GUI: Project Structure -> Signing Configs; CLI signing is region-blocked [F] |
| Type check without build | `oniro-app check arkts [--files] [--fix]`, seconds [AB] | `devecocli check lint` |
| Build | `oniro-app build --json` (9 s first, 4-5 s after) **Run** [L] | `devecocli build` |
| Install, launch | `oniro-app app install|apply|launch --smoke` **Run** [L] | `devecocli run` |
| Screenshot, UI tree, input | `screenshot`, `dump layout --flat`, `input --target`, `wait --target` **Run** [L] | `devecocli ui screenshot|layout|click|text` |
| On-device tests | `oniro-app test` (ohosTest via `aa test`, per-case PASS/FAIL, `--json`) [AB]; not yet run by us | none in the matrix; skill says ask the user for multi-step journeys [T AGENTS.md] |
| Replay a UI flow | `oniro-app replay` / `record` + flow files [AB]; not yet run by us | none |
| Logs, crashes | `logs`, `logs crash`, `watch --log` [AB]; raw hilog **Run** [L] | `devecocli log` |
| API and docs lookup | `oniro-app api search|show` (SDK typings), `docs sync|search|show` (~100 MB clone) [AB] | `devecocli docs search|read` |
| MCP | `oniro-app serve mcp` [AB] | `devecocli serve mcp` |
| Sensor / GPS / SMS injection | `hdc shell param set ...` [OD] | not available from CLI outside China |

### 3.4 Recommendation

**Primary: our Linux machine, Oniro App Builder, OpenHarmony product, Oniro Emulator.**
- Product `default`: `runtimeOS: "OpenHarmony"`, `compileSdkVersion: 23`, **`compatibleSdkVersion: 20`**
  (`oniro-app create --sdk 23` writes 23; edit it, seen in the Hello project), `deviceTypes: ["default"]`.
  The FAQ names this exact combination: "install [SDK 6.1] and create Oniro App Builder projects with `--sdk 23`".
- Reasons: every step is CLI and was run today; no Huawei account; one emulator per worker; host-scripted
  sensors, GPS, SMS and calls make golden paths deterministic; system-app signing is one flag; it is the
  open-source stack the brief is about; it yields real material for the platform-feedback section.
- Cost: the jury calls DevEco "the practical default" [P16]. Say in the README, line 2, that this is the
  Oniro/OpenHarmony path named in [S] and give the 6 commands. Ask the mentors tonight whether it is scored
  equally (section 8).

**Secondary: the Windows laptop + DevEco Studio (region CN) + DevEco Emulator**, added as a second product once the
app works:
- Product `harmonyos`: `runtimeOS: "HarmonyOS"`, `compileSdkVersion: "6.1.1(24)"`,
  `compatibleSdkVersion: "6.0.0(20)"` [F build table]. HackYeah's 2nd place shipped one codebase with both
  products [HY].
- Purpose: a recording on the emulator the jury expects, and the route to a physical Huawei device.
- A human sets it up (GUI). Agents on the Linux machine can reach it with `hdc -s <host>:<port>` (verified on localhost only
  [L]) or run `devecocli` on Windows.

**Optional third check on the Linux machine:** Huawei's HarmonyOS emulator for Linux ships in the HarmonyOS command-line tools
26.0.0 (portal login, KVM, OpenGL 4.1); `oniro-app emulator harmonyos ...` drives it, and an OpenHarmony-signed
HAP "installs and runs on it" [AB]. Not tested by us.

### 3.5 What is blocked, and what needs a human

| Blocked or gated | Detail | Source |
|---|---|---|
| HarmonyOS-only Kits on the Oniro path | "Huawei's account, push and map Kits, exist only on HarmonyOS" [G]. HackYeah teams found Core Speech/Vision absent from the public OpenHarmony SDK and reminders, Live View, Wear Engine gated by Huawei approval | [G], [HY] |
| System APIs | The public SDK "leaves out system APIs (`@systemapi`)". The Full SDK is a manual download from OpenHarmony daily builds, installed with `oniro-app sdk install --from-archive` | [AB] |
| System apps on real devices | "cannot be installed on a standard physical device" | [F] |
| Signing for a retail Huawei device | Needs a HarmonyOS product and AppGallery Connect signing: `oniro-app auth login` + `sign --harmonyos`. Works from Linux; EU accounts work; real-name verification not required but the developer agreement must be accepted; the debug profile names registered device UDIDs and lasts ~14 days | [AB], [F] |
| OpenHarmony-signed HAP on a retail HarmonyOS device | Rejected (HarmonyOS device "will reject that HAP") | [F] |
| Distributed features | Physical devices only | [G], [R] |
| Wearable, tablet, TV, 2in1 targets | DevEco Emulator only | [R] |
| Heart rate, steps, real camera, NFC, Bluetooth, biometrics | No emulator has them | [R], [L] |
| Emulator creation on DevEco, region file, template copy | Human GUI steps | [R], [I] |
| Recording the demo video | Human | [F] |
| Several devices connected | Pass `--device` on every `oniro-app` call; without it a failed hdc call can print "App installed." | [F] |
| hdc exit codes | Failures often return 0; parse the output | [L] |
| `oniro-app emulator stop` without `--instance` | Kills every QEMU on the machine | [AB], [L] |

### 3.6 Capabilities the organisers name: what the public SDK 23 says [SDK]

Read from the typings and `toolchains/lib/PermissionDefinitions.json` of the installed OpenHarmony SDK 23.
Nothing in this table was run.

| Capability, as the organisers name it | Present in the public SDK 23 | Permission and level | Consequence |
|---|---|---|---|
| "notification listener access" [R capability table] | `notificationExtensionSubscription` + `NotificationSubscriberExtensionAbility` (`onReceiveMessage`, `onCancelMessages`), since API 22. `subscribe()` is documented as "when the bluetooth addr is connected"; the only `SubscribeType` is `BLUETOOTH` | `ohos.permission.SUBSCRIBE_NOTIFICATION`: system_grant, APL system_basic, ACL-enabled, type NORMAL | Minimum API 22. **Guess:** it may not deliver on an emulator without a paired Bluetooth device |
| The same, through system APIs | The subscribe module is absent | `ohos.permission.NOTIFICATION_CONTROLLER`: system_core, type SYSTEM | Needs the Full SDK and `oniro-app sign --apl system_core --acls ...`; emulator only [F] |
| "Cellular/SIM (signal, calls, SMS)" [R capability table] | | `RECEIVE_SMS`, `READ_MESSAGES`: system_basic, type SYSTEM | Reading SMS is emulator only |
| "intent-driven and natural interaction" [S] | `@InsightIntent*` decorators, `InsightIntentExecutor`, `insightIntentProvider`. The driver side, which executes intents, is absent | `ohos.permission.EXECUTE_INSIGHT_INTENT`: system_basic, type SYSTEM | Declaring intents is public API; executing them needs the Full SDK and system signing |
| "spatial UI, 3D content" [S] | `@ohos.graphics.scene` (ArkGraphics3D). No AR or spatial Kit | | 3D rendering on the QEMU GPU is unverified; the emulator camera shows a test pattern [R] |
| Kits checked in `ets/kits` | NotificationKit, TelephonyKit, LocationKit, SensorServiceKit, MultimodalAwarenessKit, FormKit, BackgroundTasksKit, ArkData, MindSporeLiteKit | | Present in the public SDK |

## 4. The agent skills they ship

Nine folders in `skills/` (785 files) plus the `deveco-cli` skill bundled in the npm package [I]. All workflow
skills assume **Windows + `devecocli`**; grep finds `devecocli` in 7 of the 9.

| Skill | Files | What it does | Worth installing for us? |
|---|---|---|---|
| `ohos-app-scaffold` | 1 | `devecocli create` of an Empty Ability, then a mandatory stop | No. Use the Oniro version |
| `ohos-app-dev` | 6 | Inner loop through `devecocli` (lint, build, device gate, run, screenshot, logs). References: ArkTS strict rules, clean-architecture layout (domain / data / presentation), troubleshooting, ArkUI validation | Skill: no on Linux. **Read its `references/architecture.md` and `arkts-strict.md`**: they match our kit's layering |
| `ohos-system-app-dev` | 3 | Privilege preflight for apps needing `hos_system_app`, APL or ACLs; `scripts/system-app-sign.mjs` post-signs an unsigned HAP with the Full SDK's dev material; four proofs required (verify-app, install, `bm dump` shows `isSystemApp: true`, runtime call works). `references/signing.md` has the failure table (202, 9568289, 9568332) | **Yes if we go path C**, as reference. On Linux `oniro-app sign --apl ... --acls ...` does the same job [AB] |
| `ohos-system-dev` | 1 | System/persistent bundles inside an OpenHarmony source tree (systemui, launcher): install is not reload, reboot and check a fresh pid | No. Out of scope ("without modifying the system") |
| `conductor-dev` | 44 | Heavy orchestration: `SESSION_STATE.json`, product brief gate, work-plan approval, UI approval and test consent from the user before any tap, ~27 Python gate scripts | **No. Conflicts with our kit** (below) |
| `hmos-arkts-knowledge-retriever` | 572, 16 MB | `scripts/search_docs.py` (pure stdlib) over an index of 3,019 sections: 1,766 API-reference, 1,196 language-guide, 57 linter. Covers the **ArkTS language and its standard library only** (collections, taskpool, util, buffer, xml, concurrency, toolchain errors). No platform Kits. Bundled `linter-cli` is x64, needs `npm install` plus a clone of `third_party_typescript` from gitcode | **Yes, as docs** for language rules and TaskPool/Sendable. Skip `linter-cli`: `oniro-app check arkts` covers it |
| `hmos-arkui-develop-skill` | 61 | ArkUI coding rules: 23 quick-rules files, 13 common-mistakes files written as "AI often writes ...", 17 quick-API cards. Verification step uses `devecocli` | **Yes.** `common-mistakes/12-builder-params.md` is the `@Builder` by-value trap that hit two HackYeah teams [HY]. Replace its verify step with `oniro-app check arkts` + `build` |
| `hmos-arkui-scenario-development` | 68, 9 MB | Scenario routing (basic syntax, UI framework, state management, compile/runtime) with reference docs for navigation, dialogs, animation, gestures, focus, lists, state V1/V2 | **Yes, as reference** when a worker builds a screen |
| `hmos-arkui-mvvm-pattern` | 29 | MVVM layering for V1 or V2 state, anti-patterns, example assets | Optional. Take the "do not mix V1 and V2" and state-ownership rules |

**Install instead:** the 4 **Oniro Agent Skills** (github.com/eclipse-oniro4openharmony/agent-skills:
`ohos-app-scaffold`, `ohos-app-dev`, `ohos-system-dev`, `conductor-dev`). The README says they "provide the same
app-development workflows ... but use `oniro-app` instead of `devecocli`" [R]. Their `ohos-app-dev` is pinned to
`oniro-app` 0.19.0; the Linux machine has 0.23.0 (last repo commit 2026-11-06). Take the first three, not `conductor-dev`.

Conflicts with our kit:
- **Names:** none collide with `hackathon`, `hackathon-ui`, `herdr`, `humanizer`. The two `ohos-app-dev` /
  `ohos-app-scaffold` variants (challenge repo vs Oniro) collide with each other: install only the Oniro ones.
- **Process:** `conductor-dev` and the template `AGENTS.md` put the human in every loop ("The user directs the
  project", "Leave complex emulator interaction to the user", "Leave merging to main to the user" [T]). Our fleet
  has an orchestrator that merges and workers that drive the emulator. The README allows changing it:
  "`AGENTS.md` ... is just plain guidance for your coding agent, not a fixed contract: if the agent's behaviour
  does not suit you, rewrite it" [R].
- **Scope:** `hackathon-ui` is a web/React skill. Its visual rules can stay; its stack and checks do not apply.
- **Hidden directories:** our prior note says an ArkTS project path must not contain hidden (dot) folders
  (inferred, `huawei-winning-guide.md`). Skills under `.claude/skills/` are fine; app worktrees go in sibling
  folders (`../hackatum26-<topic>`), which is what the kit already does.
- **Disclosure:** every skill and MCP server we load must be listed in `AI_WORKFLOW.md` [S].
- `patches/devecocli` + `scripts/apply-devecocli-patches.mjs`: two string patches to the bundled `cli.js` of
  `@deveco/deveco-cli-common` 1.3.12, hash-checked: (1) the lint summary said "Files checked" but counted files
  with issues, renamed to "Files with issues"; (2) the process-tree memory sampler is disabled on Windows for
  performance. Irrelevant on Linux. `_deveco_screenshots/` show the wizard (Compatible SDK 6.0.0(20), device
  types Phone/Tablet/2in1/Car/Wearable/TV) and the Device Manager after the region change (Phone, Foldable,
  WideFold, TripleFold, 2in1, 2in1 Foldable, Wearable, Wearable Kids).

## 5. Fit with our kit

### 5.1 What applies as written

| Kit rule (R/CLAUDE.md, docs/HACKATHON.md) | Why it still fits |
|---|---|
| Golden paths, each with an e2e test and a smoke step | Criterion 3 asks for "tests for the key scenarios"; criterion 2 for one core interaction |
| Ports with one real adapter and one fake; the app runs with no keys | Becomes the labelled "simulated" mode the jury demands, and lets the jury run the app without our keys |
| core/domain import no framework | Same as the organisers' `architecture.md` (domain / data / presentation) [K] |
| Typed results, no `None` for failures; LLM proposes, code decides; JSON validated in code | Criterion 3: "incorrect model output" handling. ArkTS forbids `any` anyway |
| `docs/KNOWN.md` | Feeds the mandatory README platform-issues section and the real-vs-simulated table |
| Regression test first; report exactly what ran | Criterion 3: "Claims should be backed by ... logs or test results" |
| Small PRs, one worktree per worker, merge one at a time, freeze | Unchanged. "Does the commit history show how the work progressed" rewards it |
| Secrets only in `.env`, gitleaks | Criterion 3 hygiene. Add `signatures/`, `*.p12`, `*.p7b`, `*.cer`, `.ohos-system-signing/`, `oh_modules/`, `build/`, `.hvigor/`, `local.properties` to `.gitignore` |
| One owner per shared resource | Applies to the physical device and the Windows laptop's emulator. On the Linux machine each worker gets a pool instance |
| Machine-resource rules | One pool instance ~2.3 GB [AB]; default emulator 4 GB / 6 CPUs [L]. Cap builds; never run `emulator stop` without `--instance` |
| LLM adapter rules (timeout, cache, cap, refuse substituted model) | Only if the product calls a cloud model, in an optional backend |

### 5.2 What to replace

| Kit item | Replace with |
|---|---|
| FastAPI skeleton, `src/app`, routers, `deps.py`, `settings.py` | An ArkTS project created with `oniro-app create`. Layout under `entry/src/main/ets/`: `domain/` (pure ArkTS), `data/` (Kit adapters + fakes), `presentation/` (pages, components, viewmodels), `entryability/` [K architecture.md] |
| `web/`, `hackathon-ui` stack, OpenAPI gen, `npm run api:gen` | ArkUI pages. No generated contract unless a backend exists |
| `make ci` = ruff, pyright, import-linter, pytest | `oniro-app check arkts` -> `oniro-app build --json` -> `oniro-app lint` -> `oniro-app test`. Layer rule: a small script that greps `domain/` for `@kit.` / `@ohos.` imports |
| GitHub-hosted CI running the suite | **Guess:** hosted runners are impractical (SDK 2.5 GB + tools 2.15 GB + emulator 0.96 GB downloads [L]). Keep `gitleaks` hosted; run check/build/test on a self-hosted runner on the Linux machine or in the orchestrator's merge gate. The Oniro App Store has "a reusable GitHub Actions workflow [that] can build an app from source" [O]: worth 15 minutes to look at |
| Blue/green deploy, Cloudflare tunnel, port block, `make smoke URL=` | "Deploy" = a signed `.hap` attached to a GitHub Release. `make smoke` = start a `--fresh` pool instance, `app apply`, `app launch --smoke`, replay golden path 1, save screenshot + hilog |
| Tests under `tests/e2e`, `tests/unit` (pytest) | `entry/src/ohosTest/` (on-device, Hypium, run by `oniro-app test`) for golden paths and use cases; `entry/src/test/` for local unit tests (**not verified** that they run from the CLI on Linux). Host-side flow files for `oniro-app replay` |
| `config/profiles/demo.env`, `live.env` | A build-time or in-app "data source" switch (real Kit vs fake), default real; the UI shows a "simulated" badge when a fake is active |
| Public demo URL, spend cap, rate limit | None, unless a backend exists |
| CLAUDE.md "Never build a feature that isn't on a golden path" | Keep. P20 says the same |

### 5.3 Commands for the ArkTS repo (proposed; mark each verified/unverified when adopted)

```bash
# setup, once per worktree
oniro-app doctor                      # node, java, sdk, cmdtools, device, signing
oniro-app sign --bootstrap            # offline dev signing; do not commit signatures/ or the passwords
# inner loop
oniro-app check arkts --files <changed .ets>     # seconds, no build
oniro-app build --json                # hvigorw assembleHap; errors as file:line:col
oniro-app emulator start --instance <n> --wait-ready 180      # one instance per worker
export ONIRO_DEVICE_SERIAL=127.0.0.1:$((55555 + n))
oniro-app app apply --bundle <bundle> && oniro-app app launch --smoke
oniro-app test --json                 # ohosTest on the instance
oniro-app screenshot -o shot.jpeg && oniro-app dump layout --flat
oniro-app hdc shell param set emulator.gnss.location "48.2625 11.6679 480"   # simulated input, label it
oniro-app api show <Symbol> --api 23  # check an API exists before using it
```
Verified live today: `doctor`, `sign`, `build`, `emulator start --instance`, `app install`, `app launch`,
`screenshot`, `dump layout --flat`, `wait`, sensor injection [L]. Not yet run by us: `check arkts`, `test`,
`replay`, `app apply`, `lint`, `api`, `docs`, `serve mcp`.

### 5.4 How to demo

- Recording: one take of the emulator window, captions naming each simulated input, under 3 minutes (**guess**
  for "brief"). A host script drives the simulated inputs so every take is identical.
- Live: the same script on the Linux machine; the recorded video as fallback.
- Physical device: book a mentor slot on Saturday afternoon to install and launch. Write down device model, OS
  version and result. If the build is system-signed, bring the ordinary-app variant too [F].

### 5.5 `TODO(day0)` values this analysis can already fill in R/CLAUDE.md

- Submission deadline: Sun 29 Nov 10:00 CET [H]. Project registration: Sat 28 Nov 10:00 CET [H].
- Judging criteria: the four in section 1.5, 25% each [S].
- Public demo: none (emulator recording + `.hap` release). LLM: undecided; optional.
- Network ports: hdc 55555+n, VNC 5900+n, serial 4444+n per pool instance, all 127.0.0.1 [AB]. The default
  (non-instance) headless start binds VNC and serial to 0.0.0.0 [L]: do not use it on venue Wi-Fi.

## 6. Candidate ideas

Candidate ideas are kept out of the public repo.

## 7. Delta vs our prior research (`docs/research/huawei-winning-guide.md`)

| Prior claim | Verdict | Now |
|---|---|---|
| Prediction rank 1: "Native HarmonyOS/OpenHarmony/Oniro app, watch or phone, AI or agents inside" | **Right** on platform. AI is one of three themes, not required | Brief is phone-first ("mobile device"); a system feature is an equal option |
| "HackYeah's rubric is the best proxy" (20/20/20/20/10/10) | **Right shape, wrong weights** | 25/25/25/25; demo and reproducibility more than doubled |
| HackYeah-style requirements: API 20+, `.hap`, public repo, demo video, `AI_WORKFLOW.md`, "would run unchanged elsewhere scores lower", "working, narrow solution" | **Right, verbatim** | Plus a README platform-issues section and an architecture note |
| Rank 2 openJiuwen agents, rank 3 systems puzzles | **Wrong** | Not mentioned anywhere. Drop the openJiuwen prep |
| "Today's long poles are Huawei developer tooling: account login, a Mac or Windows laptop" | **Half wrong** | The organisers document the Linux/Oniro path and accept it; a fallback DevEco installer is linked [R] |
| "Get one teammate on Mac or Windows" | Still useful, now optional | Needed for the DevEco emulator recording and a HarmonyOS device |
| Emulator images outside China: "conflict" | **Resolved** | Outside CN only wearables; set `country.region.xml` to CN to get phone etc. [R][F] |
| "No wearable profile ... lacks the sensor simulation" on Oniro | Partly right | No wearable; basic sensors, GPS **and cellular** are simulated [R][OD] |
| "Send someone to Huawei's desk: only 12 loaner watches" | **Outdated** | Not a watch challenge. "many devices available ... contact us to test" [S]. Watches are the prize |
| "Linux signing material needs Windows or macOS once" | **Wrong** for OpenHarmony | Offline `oniro-app sign` [L]; HarmonyOS signing also works from Linux with an account [AB] |
| Default architecture "ArkTS app -> HTTPS -> our Python agent backend" | **Risky now** | A backend the jury cannot run costs reproducibility. Prefer on-device; keep any cloud call optional with a fallback |
| Pitch traps: do not claim European users have HarmonyOS; keep it technical | Still valid | The brief itself leads with digital sovereignty, so that framing is welcome |
| Agent rules for ArkTS (`any`, object literals, `@Builder`, V1/V2) | **Right** | The shipped skills cover the same traps in more depth [K] |
| "A green build proves little" (build 95-100%, behaviour 48-58%) | Still valid | `oniro-app test` / `replay` give the behaviour gate |
| "Stay with Huawei if ... by about 09:00 Saturday a hello-world runs on the required target" | Gate already met | Hello world built, installed, driven on the Linux machine today [L] |
| Timeline, feature freeze at midnight, record a backup video early | Matches P20 | Keep |
| Two rounds (sponsor jury, then professors) | Unchanged, from 2025 | Not confirmed for 2026 |
| hack.tum.de /challenges shows 2025 content | Still true at 17:20 CET today | The challenge repo is the only 2026 source |

## 8. Open questions and time-critical actions

### 8.1 For the Huawei mentors (ask at the 20:15 talk or on Discord; record answers verbatim)

1. **Where and how do we submit** (Devpost? a form?), is the deadline Sun 10:00, and where must the `.hap` and
   the video go? Maximum video length?
2. **How is the Sunday judging run:** live demo, recorded demo, or both? Minutes per team? Who is on the jury?
3. Is an **Oniro Emulator / OpenHarmony-only** submission scored the same as a DevEco / HarmonyOS one, given
   "the emulator is the expected default" [S] and "the DevEco Studio emulator is the practical default" [P16]?
4. **Which physical devices** do you have (HarmonyOS phones, Oniro phones such as the Volla, boards)? How do we
   sign for them: do you register UDIDs to our AppGallery team, or do the Oniro devices accept the SDK dev
   signature? When can we book a slot?
5. **Path C:** a system-signed HAP installs only on an emulator. What do you want to see on real hardware for a
   system feature, and is "privileged part on the emulator + ordinary app on the device" [F] enough?
6. May `compatibleSdkVersion` be 22 or 23 when the feature needs an API added after 20?
7. What does the **automated pre-review** check? Must the repo be public from the first commit?
8. Your capability table lists "notification listener access" as grantable on both emulators [R]: which
   mechanism did you test on the Oniro Emulator? Where do we get the Full SDK matching the emulator image?
9. Is a cloud model allowed in the judged build, and will you run our build yourselves?
10. Which ideas did you see too often at HackYeah? What disappointed you there?
11. Rules on tooling brought from before the event (our agent kit and skills): how should we declare it?

### 8.2 For the owner

- Repo name, and **permission to make it public tonight** (deliverable 1; commit history is scored).
- Team members and roles; who records the video and who pitches.
- Is a Huawei developer account available (EU region is fine [AB]) with the developer agreement accepted?
- State of the Windows laptop: DevEco Studio installed, launched once, region CN, phone image downloaded?
- The idea (the owner's choice; not recorded in this repo) and whether a cloud LLM is in scope (provider, cap).
- May the Linux machine run 2-3 emulators and builds all weekend (about 2.3 GB RAM each, no GPU needed)?
- `AI_WORKFLOW.md` must publish our main prompts and instructions. Are the briefs and a redacted CLAUDE.md
  (no names, emails, machine details) acceptable to publish?

### 8.3 Open technical questions (ours to answer by spike)

- By which of the routes in section 3.6 does a third-party or system-signed component receive other apps'
  notifications on the Oniro image?
- Does an injected SMS produce a notification from the stock Messages app?
- Do `oniro-app test`, `replay` and `check arkts` work on the Linux machine as documented? Do `src/test` local unit tests run?
- Does the HAP built for product `default` install on the DevEco Emulator, or is a HarmonyOS product required?
- How to keep `signingConfigs` and `signatures/` out of git while every worktree needs them
  (`oniro-app sign --bootstrap` per worktree is the candidate).

### 8.4 Time-critical actions (Europe/Berlin)

| When | Action | Why |
|---|---|---|
| Fri 27 Nov 20:15-21:15 | Attend the Huawei talk; ask 8.1; get the Discord invite (QR on P21) | Deadlines and channel are not in the repo |
| Fri by 22:00 | Owner decisions 8.2; create the public repo; first commit | History is scored; registration needs a project |
| Fri by 23:00 | Real project created with `oniro-app create`, `compatibleSdkVersion` 20, first `.hap` on a pool instance, screenshot committed | "First .hap ... within the first few hours" [P20] |
| Fri night | If the chosen idea needs system APIs: start the Full SDK download; run the spikes for 8.3 | Largest unknowns; downloads are slow (SDK 6.1 took 17 min for 2.5 GB [L]) |
| Fri night | Start `README.md` (setup commands, versions) and `AI_WORKFLOW.md` (tools table, first log rows) | "Write the README as you go" [P20] |
| Sat 28 Nov 09:00 | Go/no-go on the idea from spike results | Leaves an hour before registration |
| **Sat 10:00** | **Project registration deadline** | [H] |
| Sat ~12:00 | Mentor check: show the running path, ask what they would try | HackYeah judges tried the winner mid-event [HY] |
| Sat afternoon | Install and launch on a physical device with a mentor; note model and result | Criterion 4; do not leave it to Sunday |
| Sat 17:00-18:00 | "(To be announced)" agenda slot [H]: check whether it is a Huawei workshop | Unknown |
| Sat 24:00 | Feature freeze (our rule); only fixes after | Kit rule; P20 |
| Sun 29 Nov by 02:00 | Record demo v1 and save it locally | "Record the demo before you are out of time" [P20] |
| Sun by 08:00 | Tag a release with the `.hap` + SHA-256; clean-clone build on a second directory from the README alone; final `AI_WORKFLOW.md`, architecture note, platform-issues and real-vs-simulated sections | Criterion 4 |
| Sun by 09:00 | Submit | One hour of slack |
| **Sun 10:00** | **Submission deadline**; pitches 10:15-12:30; finals 14:00-16:30 | [H] |
