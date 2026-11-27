# Win Huawei by running it live

Researched Friday 27 November 2026, around noon in Munich. Linked statements are what the source says. **Inferred** marks our reasoning, **Prediction** marks a guess about the 2026 brief, and **Unknown** means nothing was found. Nothing technical in this report was installed or run.

## The 10-line answer

1. hackaTUM runs **27-29 November in Garching**, with 11 partner tracks revealed today and teams of 2-4 ([FAQ](https://hack.tum.de/faq/)).
2. **You choose a challenge and register the team by Saturday 10:00** ([Luma](https://luma.com/hackaTUM-2026)); submission is Sunday 10:00, pitches start 10:15, finals 14:00 ([agenda](https://hack.tum.de/)).
3. Huawei is a 2026 sponsor, but **its 2026 brief is not public**. [/challenges/](https://hack.tum.de/challenges/) still shows 2025.
4. Huawei changed topic completely each time: map game with ML (2022), systems-security CTF (2024), smartwatch AI app (2025).
5. The track is small (**16, 8 and 13 submissions**) with 2 tagged winners in 2025 and 2024 ([2025](https://hackatum25.devpost.com/submissions/search?utf8=%E2%9C%93&prize_filter%5Bprizes%5D%5B%5D=92411), [2024](https://hackatum24.devpost.com/submissions/search?utf8=%E2%9C%93&prize_filter%5Bprizes%5D%5B%5D=81600), [2022](https://hackatum22.devpost.com/submissions/search?utf8=%E2%9C%93&prize_filter%5Bprizes%5D%5B%5D=60631)).
6. **Prediction:** a HarmonyOS/OpenHarmony/Oniro app with an AI or agent element is the likeliest brief; openJiuwen agents second; a research-lab systems puzzle third.
7. Today's long poles are **Huawei developer tooling**: account login, a Mac or Windows laptop with DevEco Studio, a booting emulator.
8. The product-brief winners in 2022 and 2025 (**inferred** pattern) combined a real technical core on Huawei's data or device with one clear user story.
9. Win the sponsor track first (it is the gate to the overall final), by showing **one narrow flow working live** on Huawei's platform, with measured proof.
10. Send someone to Huawei's desk right after the 20:15 talk: in 2025 there were **only 12 loaner watches**, first come, first served ([2025 slides](https://hack.tum.de/wp-content/uploads/2025/11/hackaTUM2025_huawei_challenge.pdf)).

## Today decides your platform risk

### Before 17:00, remove the slow blockers

Check-in is 15:00-17:00 and the opening is at 17:00 ([agenda](https://hack.tum.de/)) in Hörsaal 1 ([Luma](https://luma.com/hackaTUM-2026)). Prepare tools and accounts, not product code, because **no rule on pre-written code was found** for hackaTUM ([2025 rules page](https://hackatum25.devpost.com/rules) shows only a code of conduct). Priority order:

| # | Do | Done when |
|---|---|---|
| 1 | Register a HUAWEI ID with your real country; submit developer identity verification (ID or passport plus bank document, [1-2 working days](https://developer.huawei.com/consumer/en/doc/start/ibca-0000001062388135)). Ask whether anyone already has a verified account | Submitted, or a verified account found |
| 2 | Mac or Windows laptop: install DevEco Studio 26.0.0 (macOS wants [100 GB disk](https://developer.huawei.com/consumer/en/doc/harmonyos-guides/ide-software-install)), create a **Wearable** and a phone emulator, run the template | Template boots, or region error screenshotted |
| 3 | Linux laptop: check `/dev/kvm`, run the Oniro quick start below | `oniro-app doctor` clean, hello world built |
| 4 | Clone the wearable sample repos listed below for offline use | One sample builds |
| 5 | In a Python 3.11-3.13 venv, `pip install -U openjiuwen` ([PyPI](https://pypi.org/project/openjiuwen/)) and run its quickstart | One workflow runs with your model key |
| 6 | Put the team's hackathon kit on every laptop (part of it exists only on dev1) | Files local |
| 7 | Pack phone hotspot or travel router, power strip, sleeping bag and mat, warm layers | Bagged |

Item 1 will probably not clear before Sunday (**inferred**: it is Friday). Whether an unverified account can download tools and sign for a watch is **unknown**.

### At the opening and the 20:15 presentations, collect the scoring rules

At the opening, write down the team registration steps, the Discord invite, the Devpost link, judging criteria, pitch and Q&A minutes, and the rules on prior code, AI tools and IP. All are **unpublished for 2026**; in 2025, duration and judging process came [over Discord](https://hackatum25.devpost.com/). Challenge talks run 20:15-21:15; in 2025 Huawei gave its talk [twice](https://hack.tum.de/wp-content/uploads/2025/11/hackaTUM2025_huawei_challenge.pdf) (20:15 and 20:45), so a second person can cover another sponsor in the other slot.

Ask Huawei these questions and record the answers in their own words: What would make you say a team solved this? Who judges Sunday, with what weights, and for how many minutes? Which OS, API level, device or emulator is required? Do you lend hardware, and do you provide accounts, signing certificates, emulator images or model credits with which endpoint region? Does an Oniro/OpenHarmony build or open-source contribution count? Is there a starter repo? Which past submissions disappointed you? What are the prizes? When can we check in with mentors?

### Decide by Saturday 09:00, register before 10:00

Stay with Huawei if the brief is clear, mentors are reachable, and by about 09:00 Saturday **a hello-world runs on the required target** with one risky capability (sensor, agent call or model) proven. Otherwise take a backup track. This gate is **inferred**; the 10:00 deadline is not.

## Huawei rewards the hard core it asked for

### Three editions produced three unrelated challenges

No Huawei prize appears in [2021](https://hackatum21.devpost.com/) or [2023](https://hackatum23.devpost.com/), and no Huawei mention was found on the [2016-2020 project pages](https://hack.tum.de/past-events/events-2020/2020-projects/) (sponsor lists for those years were not checked).

| Year | Brief | Stated grading | Submissions | Winners |
|---|---|---|---|---|
| 2022 | "Open Digital Earth Reconstruction": mobile game where users fix OpenStreetMap issues with photos, verified by ML ([archive](https://web.archive.org/web/20221206040341/https://hack.tum.de/challenges/)) | App: innovation and UX. ML: technical quality and performance | 16 | 1st [Inspect](https://devpost.com/software/mlm-vfdnyi), 2nd [ConquerShot](https://devpost.com/software/conquershot) ([TUM](https://www.cit.tum.de/en/cit/news/article/eat-code-drink-repeat/)) |
| 2024 | "Fortified on all fronts", Huawei Munich Research Center: driver reverse engineering, compiler for a security-enhanced ISA, emulated trusted execution environment ([slides](https://hack.tum.de/wp-content/uploads/2024/11/hackatum24_huawei_pitch.pdf)) | Weighted puzzle scores plus manual grading of strategy, implementation, presentation | 8 | [-13k Pierdut Lift John Nash](https://devpost.com/software/13k-pierdut-lift-john-nash), [Chill Guys](https://devpost.com/software/chill-guys-chill-engine) |
| 2025 | "Wrist Intelligence for Training and Life": AI sport and health app, watch as the core ([slides](https://hack.tum.de/wp-content/uploads/2025/11/hackaTUM2025_huawei_challenge.pdf)) | No rubric in the slides | 13 | [Pulse](https://devpost.com/software/huawei-oxc57d), [TUMAIgotchi](https://devpost.com/software/coolgroup) |

Several submissions in these counts are [empty placeholders](https://hackatum25.devpost.com/project-gallery), so the real competition is smaller still. The 2025 count was 13 of 241 projects, against 47 for City of Munich and 45 for Optiver. The 12-watch limit may have capped it (**inferred**).

### What won in 2025: native code, real sensors, one person helped

**[Pulse](https://devpost.com/software/huawei-oxc57d)** is a standalone CPR coach on the Huawei Watch 5: a **110 BPM vibration metronome**, voice corrections, round-screen UI, and a **decision tree trained on data the four members collected on the watch**, running on-device on 50 Hz sensor data. They named a hard problem (detecting chest recoil under gravity drift) and its fix (dynamic calibration), and later [released it on AppGallery](https://devpost.com/software/huawei-oxc57d/updates/807975).

**[TUMAIgotchi](https://devpost.com/software/coolgroup)** is a companion creature whose state mirrors sleep, stress and training load: ArkTS on the watch, AWS Bedrock agents, SageMaker, DynamoDB and Terraform behind it. Its [public repo](https://github.com/Merakulax/CoolGroup) shows a planned watch, phone-bridge and cloud split with shared contracts, and a `CLAUDE.md` committed Saturday 03:35 whose header lists both the Huawei and Reply challenges. The team reported trouble with Huawei's handling of medical data.

**[Golden Rep](https://github.com/Fangoling/GoldenRep)** reports third place: record one perfect repetition, then compare later ones in real time from accelerometer, rotation vector and heart rate at 20 ms, with haptic cues, local rules in ArkTS and an OpenAI call for tips. It is the best public watch code from that year. Its last commits moved a hardcoded API key into config, so do not copy from its history.

All three used the watch's own sensors and an AI element for a specific user. Across public repos, the working split was time-critical logic on the watch and LLM reasoning over REST. [Watch.ai](https://github.com/kubajura3/Watch.ai), whose prize status is unknown, fell back to mock AI data when it could not get volunteers for a two-hour run. Pulse's code could not be inspected, and **no jury reasoning, scores or prize items** were found for any year. Which 2025 winner ranked first is unknown.

In 2022, both winners paired a measured model with an original game: Inspect fine-tuned a Vision Transformer ([README claims 99.2 validation accuracy](https://github.com/HackaTUM22/ML-IMG-classifier)) inside a detective story on Huawei phones; ConquerShot used two [ResNet-18 classifiers at about 94.4%](https://devpost.com/software/conquershot) in a territory game. In the 2024 CTF, winner write-ups run to a few hundred characters; solved tasks mattered, polish did not (**inferred**).

## Prediction: HarmonyOS with agents, verify at 20:15

### Huawei's 2026 agenda is agents on its own platforms

At HDC in June, Huawei announced [HarmonyOS 7 and Agent Framework 2.0](https://www.huawei.com/cn/news/2026/6/harmonyos7-hdc): apps expose **intents and skills** that a system agent orchestrates. In September its cloud pitch paired the commercial AgentArts with the [open-source openJiuwen](https://www.huawei.com/en/news/2026/9/hc-agentic-infra-industry-ai); AgentArts sells outside China only from **30 December**, so only openJiuwen is usable now. openJiuwen is a [Python agent runtime](https://raw.githubusercontent.com/openJiuwen-ai/agent-core/develop/README.md) with workflows, tool calling, checkpoint and resume. It is at 0.x with `legacy` import paths, so smoke-test it early. The [Europe event](https://www.huawei.com/en/news/2026/10/huaweiconnect-europe) in October pushed "Intelligent & Green Europe".

Two pitch traps follow. HarmonyOS on phones is [still released only in China](https://www.androidheadlines.com/2026/08/huawei-take-harmonyos-global-pilot-markets.html), so do not claim European users have it. Huawei's role in German networks is [politically contested](https://www.technology.org/2026/11/12/huawei-germany-5g-core-deadline-eu-cybersecurity-act/), so keep the pitch technical and stress privacy and user control.

### Other 2026 Huawei hackathons show the likely asks

| Prediction rank | Shape of brief | Evidence | Prepare |
|---|---|---|---|
| 1 | Native HarmonyOS/OpenHarmony/Oniro app, watch or phone, AI or agents inside | [HackYeah brief, October](https://mudnibfuppwadjkynscc.supabase.co/storage/v1/object/public/task-files/6f0f5e2e-246f-4078-a3f7-1aad9152e9f0/files/5c37d383-6e2a-4e33-b2f5-77e5436127c7.pdf); hackaTUM 2025; Oniro lead [mentors at hackaTUM](https://frankplus.github.io/) | DevEco, Oniro, ArkTS rules |
| 2 | openJiuwen multi-agent or real-time multimodal | [Hack the North, September](https://hackthenorth2026.devpost.com/) | openJiuwen quickstart, one MCP tool |
| 3 | Systems, security or optimisation puzzles from the Munich lab | [hackaTUM 2024](https://hack.tum.de/wp-content/uploads/2024/11/hackatum24_huawei_pitch.pdf); [Tech Arena contests](https://huawei.agorize.com/en/challenges/2026-finland-tech-arena/pages/topic-description?lang=en) | gdb, Ghidra, a benchmark harness |

The ranking is weak. The yearly changes suggest a different Huawei team owns the challenge each time (**inferred**), and the [public agenda](https://hack.tum.de/) lists no Huawei workshop, only an unannounced Saturday 17:00 slot.

**HackYeah's rubric is the best proxy for a platform brief**, though it belongs to another event: originality, usefulness, technical execution and platform capabilities at **20% each**, demo 10%, reproducibility and AI-workflow transparency 10% ([rules](https://mudnibfuppwadjkynscc.supabase.co/storage/v1/object/public/task-files/6f0f5e2e-246f-4078-a3f7-1aad9152e9f0/files/f97e834f-d47c-4acf-8228-5d894329ec91.pdf)). Its brief valued "a working, narrow solution to a real problem over a broad concept that only exists on slides", required API 20+, a `.hap`, a public repo, a demo video and `AI_WORKFLOW.md`, encouraged coding agents, and scored apps lower if they would run unchanged elsewhere.

**What won there** ([full notes on 22 public entries](../research_notes/hackaTUM%202026%20Huawei%20winning%20guide/hackyeah_2026_huawei.md)). A [third-party transcription of the organisers' finalist list](https://github.com/justAnArthur/hackyeah-review/blob/HEAD/app/web/data/results.ts) gives these places; the original announcement was not found.

| Place | Entry | What it showed |
|---|---|---|
| 1 | [Harmoniser](https://github.com/Akshaz7/capsules-harmonyos) ([winner's own claim](https://keanuc.net/)) | One sentence becomes a native mini-app as schema-checked JSON: rules, then an on-device model, then cloud |
| 2 | [SafeMesh](https://github.com/carrotly-technologies-2026/SafeMesh) | Signed alerts relayed across three emulators, a forged copy rejected, simulated parts labelled; no AI |
| 3 | [Safe'n'Sound](https://github.com/Xp4blos/safe-n-sound-hackyeah2026) ([university](https://www.polsl.pl/rau/aktualnosci/76018/sukces-studenta-wydzialu-aei-na-hackyeah-2026/); project-to-team link **inferred**) | Sounds become vibration alerts, on-device C++, tested on a real Huawei phone; no LLM |

- **Verified from the team's file:** [Huawei judges tried Harmoniser](https://github.com/Akshaz7/capsules-harmonyos/blob/HEAD/docs/JUDGES_FEEDBACK_RESEARCH.md), a "task list plus weather" request failed, and the team merged a fix overnight. It won although its [own audit](https://github.com/Akshaz7/capsules-harmonyos/blob/HEAD/docs/COMPLIANCE.md) still listed a missing recorded demo.
- No fetched entry used openJiuwen. MindSpore Lite ran in two, neither listed as a finalist. [Celia.ai](https://github.com/x2oreo/Celia.ai), with about 20 platform kits and an agent, reached the final but not the top three.
- Teams reported the same blockers: phone emulator images needing region China, no emulator vibration or radio, and [reminder APIs gated by Huawei approval](https://github.com/JustAnotherDevv/tiles-hackyeah-2026).
- **Inferred:** win with one narrow loop the judge can drive, get mentors to try it early, and treat an LLM or multiple agents as optional.

At Hack the North, Huawei demanded [genuine agent collaboration](https://hackthenorth2026.devpost.com/) rather than chained prompts. Winner [Parity](https://github.com/KenC2006/htn2026) migrated code with an agent swarm checked by hidden tests and ran ArkTS on the HarmonyOS emulator; winner [YiQun](https://devpost.com/software/project-ki3u7vwhj0x8) reported about 2.4 s latency and $0.005 per turn. Put the same kind of numbers in your demo.

## Set up two toolchains and constrain your agents

### Mac or Windows is the safe path; Linux works partly

On macOS, DevEco Studio bundles SDK, build tools and emulator ([install docs](https://developer.huawei.com/consumer/en/doc/harmonyos-guides/ide-software-install)); downloads need a Huawei login. **Get one teammate on Mac or Windows.** On Linux, the account-free route is the [Oniro CLI](https://www.npmjs.com/package/@oniroproject/oniro-app), built for scripted agent use (Node 20+, QEMU/KVM, JDK):

```bash
npm install -g @oniroproject/oniro-app
oniro-app sdk install 6.1
oniro-app cmdtools install
oniro-app emulator install
oniro-app create --name Hello --bundle com.example.hello --location ~/projects --sdk 23
cd ~/projects/Hello && oniro-app sign && oniro-app build
oniro-app emulator start --wait-for-hdc 300 && oniro-app app install && oniro-app app launch
```

This sequence is untested, including whether SDK 23 builds with the 5.1.0 tools it installs. No wearable profile is documented for the Oniro emulator, and it [lacks the sensor simulation](https://github.com/Akshaz7/capsules-harmonyos/blob/HEAD/hackathon-resources/emulator-capability-comparison.md) of DevEco's. Huawei's own Linux [command-line tools](https://developer.huawei.com/consumer/en/doc/harmonyos-guides/ide-commandline-get) (login, JDK 21 for version 26) include a HarmonyOS emulator that needs KVM and OpenGL 4.1, and [`@deveco/deveco-cli`](https://www.npmjs.com/package/@deveco/deveco-cli) (Node 22+, collects telemetry) gives agents build, run, screenshot, log, docs search and MCP.

### Emulators, signing and cloud models can each sink the demo

| Risk | What sources say | Response |
|---|---|---|
| Emulator images outside China | **Conflict.** Official docs limit CLI image download and preset emulators to [mainland China](https://developer.huawei.com/consumer/en/doc/harmonyos-guides/ide-emulator-command-line), and an [August test](https://github.com/software-mansion/argent/pull/767) agrees. The [SDL wiki](https://wiki.libsdl.org/SDL3/README-harmonyos) exempts smartwatches; one team [saw phone images only with region set to China](https://github.com/presivelab/huawei) | The official docs are the stronger source for policy; only your own download settles it. Try today |
| Emulator sensors | Oniro docs list [heart rate on DevEco wearables](https://docs.oniroproject.org/application-development/environment-setup-guide/deveco-studio/emulator/); a [sample index](https://github.com/Explore-In-HMOS/hmos-index) says sensors need hardware | Put sensors behind an interface with a replay source |
| Emulator gaps | [No Bluetooth, NFC, NPU kits or performance testing](https://developer.huawei.com/consumer/en/doc/harmonyos-guides/ide-emulator-specification) | Keep them off the critical path |
| Real device | Needs a [signed HAP; wearables deploy over Wi-Fi only](https://developer.huawei.com/consumer/en/doc/harmonyos-guides/ide-run-device). One guide says Linux signing material [needs Windows or macOS once](https://github.com/Explore-In-HMOS/hmos-index/blob/main/docs/TROUBLESHOOTING.md); the [official CLI pipeline](https://developer.huawei.com/consumer/en/doc/harmonyos-guides/ide-command-line-building-app) and Oniro CLI describe Linux signing | Sign from the Mac/Windows machine; bring your own network, since venue Wi-Fi may isolate clients |
| On-device AI | [Speech](https://developer.huawei.com/consumer/en/doc/harmonyos-guides/core-speech-introduction) and [agent kits](https://developer.huawei.com/consumer/en/doc/harmonyos-guides/hmaf-introduction) are China-only, not for watches; [MindSpore Lite](https://developer.huawei.com/consumer/en/doc/harmonyos-guides/mindspore-lite-kit-introduction) runs on wearables, CPU only | Do speech and LLMs in your backend |
| Huawei Cloud models | Outside Hong Kong registrations are [enterprise-only](https://www.huaweicloud.com/intl/en-us/declaration-sg/maas.html), and the platform is sold only in non-EU regions | Use organiser keys if offered; never register false details |

The default architecture (**inferred**) is ArkTS app → HTTPS → your Python or TypeScript agent backend, with `BASE_URL`, `API_KEY` and `MODEL` as environment switches and a cached fallback reply. State expected API cost before spending. If the brief is research-flavoured instead, [MindSpore](https://pypi.org/project/mindspore/) installs from PyPI, but real [Ascend/CANN](https://github.com/Ascend/pytorch/blob/master/COMPATIBILITY.en.md) work needs an NPU, so do not install it on a laptop in advance.

### Coding agents need ArkTS rules and a behaviour check

ArkTS rejects much ordinary TypeScript, including `any`, structural typing, untyped object literals and destructuring ([official migration cookbook](https://github.com/openharmony/docs/blob/master/en/application-dev/quick-start/typescript-to-arkts-migration-guide.md)). A [Huawei-team paper](https://arxiv.org/abs/2604.00824) traced most base-model compile failures to these rules. In [OpenHarmony Bench](https://arxiv.org/abs/2608.16022), agents got **94.8-100% of apps to build but only 48-58% to behave correctly**; no Claude model was tested. A green build proves little.

Paste this into the repo's `CLAUDE.md` (synthesised from the cookbook, [component](https://github.com/openharmony/docs/blob/master/en/application-dev/ui/state-management/arkts-create-custom-components.md), [state](https://github.com/openharmony/docs/blob/master/en/application-dev/ui/state-management/arkts-state.md), [HTTP](https://github.com/openharmony/docs/blob/master/en/application-dev/network/http-request.md) and [permission](https://github.com/openharmony/docs/blob/master/en/application-dev/security/AccessToken/declare-permissions.md) guides; the `JSON.parse` line is inferred; drop the watch lines if the target is a phone):

```markdown
## ArkTS rules (.ets files). ArkTS is NOT TypeScript.
Target: <HarmonyOS|OpenHarmony> API <NN>, device: wearable (round). Check APIs against the installed SDK .d.ts
and vendor/ samples before using them; never invent an API.

Types
- No any, unknown, @ts-ignore. Annotate function returns and generic args when not obvious.
- Every object literal needs a declared interface/class type. No inline object types.
- No structural typing: share an interface (implements) or base class.
- No destructuring, no object spread, no obj["key"], no index signatures, no delete, in, for..in, var, #private.
- Declare fields in the class body, not as constructor parameters. Initialise them; avoid x!:.
- Arrow functions only; no function expressions, nested functions, generators, bind/apply/call.
- Utility types: only Partial, Required, Readonly, Record. No intersection, conditional, mapped types, `as const`, `x is T`.
- catch (e) without a type, then (e as BusinessError). Throw only Error subclasses. Cast with `as`.
- JSON.parse results: cast to a declared interface (`JSON.parse(s) as Reply`).

ArkUI
- build(): exactly one root (container for @Entry). Only UI descriptions: no let/const, console, switch,
  loops, {} blocks, plain method calls as statements, state mutation. Use if/else, ForEach, @Builder.
- @State: initialised; only assignment and first-level property changes re-render (replace nested objects).
- @Prop: one-way deep copy. @Link: two-way, no default, same type as the parent's state variable.
- ForEach always gets a unique stable key function (never the index).
- Do not mix V1 (@Component/@State/@Prop/@Link) with V2 (@ComponentV2/@Local/@Param) decorators.

Platform
- Import from @kit.* modules.
- New http.createHttp() per request; destroy() in finally.
- Every permission goes in module.json5 requestPermissions; user_grant ones (e.g. READ_HEALTH_DATA) also need
  reason ($string resource), usedScene and requestPermissionsFromUser(); subscribe only after the grant.
- sensor.off() in aboutToDisappear().
- Smart Wearable (ArkTS) only; do not copy sportwatch-* (JS) code.

Workflow
- After editing .ets run scripts/build.sh (hvigorw assembleHap ... --no-daemon) and fix all errors before
  reporting done. One build at a time.
- A green build is not done: install, run, screenshot and read hilog.
- Project path: no hidden (dot) directories, no spaces; match import file-name case.
```

**Agent worktrees under `.claude/worktrees/` break the hidden-directory rule** (**inferred** from the [build pipeline doc](https://developer.huawei.com/consumer/en/doc/harmonyos-guides/ide-command-line-building-app)), so place worktrees as sibling folders. The build script runs `ohpm install --all`, then `hvigorw assembleHap --mode module -p product=default -p buildMode=debug --no-daemon`. For context, start with the wearable [sample index and its Claude skill](https://github.com/Explore-In-HMOS/hmos-index), plus [sensors and haptics](https://github.com/Explore-In-HMOS/how-to-use-sensorkit-in-wearable), [heart rate to phone](https://github.com/Explore-In-HMOS/how-to-get-heart-rate-with-sensorkit) and [watch HTTP](https://github.com/Explore-In-HMOS/how-to-implement-standalone-network-requests-background-tasks). Huawei publishes an [LLM docs index](https://developer.huawei.com/llms.txt) (mostly Chinese). Do not full-clone the multi-gigabyte docs repos, review any third-party skill or MCP server before enabling it, and do not copy the [heart-rate sample's flow](https://github.com/Explore-In-HMOS/how-to-show-heart-rate-with-body-sensor), which subscribes before permission is granted and unsubscribes after 500 ms.

## Two rounds reward a narrow, rehearsed, working product

### Sponsor judges first, professors second

Each sponsor names a first and second place; those teams (**24 in 2025**) then compete for overall winner before a two-professor jury, Matthes and Krcmar that year ([TUM](https://www.cit.tum.de/en/cit/news/article/ten-years-hackatum)). An audience vote is separate. Devpost used the **same four criteria in 2022-2025**, without weights ([2025](https://hackatum25.devpost.com/)):

| Criterion | What it asks |
|---|---|
| Innovation / Ambition | Unique or a new take, ambitious, executes the theme |
| UI / UX | Professional, easy, intuitive |
| Overall Quality | Works start to finish, bugs seen in the pitch, critical feature done, good scoping |
| Presentation | Prepared, communicates the idea |

Huawei's brief can add its own scoring. Its 2025 Devpost [judge list](https://hackatum25.devpost.com/) had five or six Huawei names (our notes disagree), so expect engineers (**inferred**). Pitch and Q&A minutes are **unknown**. Fitting 24 finalists plus awards into 150 minutes allows under about six minutes per team (**inferred**), so build a three-minute pitch that stretches or shrinks.

Overall winners are one-sentence human stories: [SixtCharge](https://devpost.com/software/sixtcharge) (2022), [TreeFriends](https://devpost.com/software/hackatum-23-munich) (watering city trees, 2023), [Clarity](https://devpost.com/software/clarity-t8dvrp) (journalist copilot, 2024), [Vom Platzl](https://devpost.com/software/vom-platzl) (local shops, 2025). Vom Platzl called itself "very lean", interviewed shop owners during the event, and pitched [12 slides](https://github.com/davidholzwarth/vom_platzl/blob/main/Pitch%20presentation.pdf): problem, field research, demo, one tech slide, outlook. It [replaced the deck at 13:17 Sunday](https://github.com/davidholzwarth/vom_platzl/commits/main), probably reworking it for the final. TreeFriends' commits show [mock data added Sunday morning](https://github.com/hackaTUM23/treefriends/commits/main); what they disclosed on stage is unknown. Say what is mocked.

### Work to a fixed clock

For four people (**inferred** roles; 56 of 88 winning entries in 2022-2025 [listed four](https://hackatum25.devpost.com/project-gallery)): platform and device, agent and model backend, UI, and one owner for mentors, data, pitch and video. Start with two or three coding workers, and give one person the watch or emulator.

| When (Munich) | Do | Exit test |
|---|---|---|
| Fri 21:15-23:30 | Huawei desk, hardware, 5-8 ideas scored on the four criteria, sponsor fit and demo risk; pick one | One-sentence identity, 90-second demo script, cut list |
| Fri night to Sat 02:00 | Spike the riskiest unknowns; define interfaces | Each risk proven or dropped |
| Sat 02:00-07:00 | Sleep in shifts, 4 hours minimum; agents on bounded testable tasks | |
| Sat by 09:00 | Go/no-go, then register before 10:00 | Registration confirmed |
| Sat 10:00-14:00 | Ugliest end-to-end path on the real target; mentor check at noon | Skeleton runs; cuts made |
| Sat 14:00-20:00 | The one memorable feature, real data, a few quotes from people at the venue; mentor check at 20:00 | Critical flow works repeatedly |
| Sat 20:00-24:00 | UI states, seed data, offline fallback; **feature freeze at midnight** | Screens look finished |
| Sun 00:00-02:00 | Run the demo ten times, record backup video; then sleep, presenters most | Video saved locally |
| Sun 07:00-09:00 | Devpost page (screenshots, video, tech, repo, what was built this weekend), 3-5 slides, first submission | Submitted by 09:00 |
| Sun 09:00-10:15 | Page fixes only; timed rehearsals | No code risk |
| Sun about 12:30-14:00 | If finalists, rewrite the opening for a general jury | Rehearsed again |

### Pitch the user, then prove the platform

| Time | Content |
|---|---|
| 0:00-0:15 | "Name does X for this specific person" |
| 0:15-0:35 | One moment of pain, one number or quote you collected |
| 0:35-2:05 | Live demo, one user, one flow, visible result within 90 seconds of starting; one "not possible before" moment |
| 2:05-2:30 | One diagram; the Huawei capabilities used and why the product needs them; one hard problem and your fix |
| 2:30-2:50 | Built this weekend, mocked, next |
| 2:50-3:00 | Repeat the identity sentence |

Practitioner advice matches this: [JetBrains hackathon judges](https://blog.jetbrains.com/ai/2026/06/how-to-win-a-hackathon-notes-from-the-judging-table/) want something working within about 90 seconds and one thing done well; a [judge of three 2026 events](https://dev.to/kurbaitaev/what-judges-actually-score-notes-from-a-year-of-hackathon-judging-3p4l) found a running demo the biggest differentiator and hears "Who is this for?", "What did you build this weekend?" and "What breaks first at scale?". That judge saw slides matter little, but hackaTUM scores UI and presentation explicitly, so follow its rubric. Also prepare "Why this platform and not a web app?", data privacy, who did what, and which models and why.

Demo rules: run live on the target; rehearse switching to the recorded video without apology; pre-fill data; use your own hotspot (a 2025 team found [venue internet very slow](https://devpost.com/software/vom-platzl)); keep secrets out of the repo; test screen mirroring before round one.

## Your Junction run shows proof alone is not enough

Your Junction 2026 build, Vellum, answered questions on building drawings with marked evidence and confidence levels (`~/Repo/Junction26/README.md`). It did not win the Stoa track: a [Pirto team member reports winning it](https://www.linkedin.com/posts/mityabeldii_we-made-blueprints-talk-at-junction-2026-activity-7528392427615870977-Swo-). No placement or judge verdict for Vellum was found, and why Pirto won is unknown. Several [other entries](https://github.com/henrikkvamme/plumb) pitched the same evidence-on-the-drawing idea, so **assume many teams build the obvious reading of Huawei's brief** and ask mentors what would set one apart (**inferred**).

| What happened | Rule for this weekend | Evidence |
|---|---|---|
| 93.2% on the team's golden set, 36 of 68 right on seven unseen sheets | Keep a blind test made the way a judge would try it | `~/Repo/Junction26/.agents/submission-draft.md` |
| CI off 18 hours, 495 of 666 PRs merged without it, main ended red | CI stays on and fast; merge one at a time | `~/Repo/reports/engineering-playbook-2026-11-27/evidence/junction26.md` |
| Demo ran about 40 config overrides that tests never used; non-High answers crashed | One committed demo profile, tested and smoked | same file |
| 106 PRs merged after the freeze | Freeze stops deploys; fixes only | same file |
| Up to about 21 panes, 42 orchestrator handoffs, quota pressure | Two or three workers, own worktrees | same file; `decisions.md` in the Junction handoff folder |
| Pitch core still a template while code was strong | Pitch owner and one-liner from Friday night | `~/Repo/Junction26/junction-pitch/04-pitch/core.md` |

Keep what worked: early partner talks (they stopped the team rebuilding the sponsor's own product), measured claims with stated limits, a demo that ran on fakes without keys, and a click-by-click demo script. Write that script by Saturday evening. At hour 0, copy `CLAUDE.md`, `docs/` and `.claude/skills/` from `~/Repo/hackathon-test`; the code skeleton sits in `~/Repo/reports/engineering-playbook-2026-11-27/hackathon/template/`. Put its `.gitignore` in place before any `.env`, ask whether prior code is allowed before copying it, and declare it if used. The kit has not been used at an event, and its CI never ran on GitHub. Replace its FastAPI/React skeleton if the brief demands ArkTS.

## Backups, logistics and ten earlier editions

### Switch to Reply or SIXT if Huawei disappoints

Counts and past briefs below come from 2025 or earlier. **The 2026 briefs are unknown**, and fit ratings are **inferred** for an LLM and agent team.

| Sponsor | Last seen | 2025 submissions | Fit |
|---|---|---|---|
| Reply | 2025: [autonomous health agents](https://hack.tum.de/wp-content/uploads/2025/11/hackaTUM2025_reply_challenge.pdf.pdf) | 23 | High |
| SIXT | 2025: [generative AI upsell](https://hack.tum.de/challenges/) | 27 | High |
| JetBrains | 2025: cross-platform app, Kotlin framed | 20 | Medium-high |
| Siemens | 2025: [container security CTF](https://hack.tum.de/challenges/) | 8 | Medium; high with a security person |
| Avelios (new) | Hospital software company; track details unverified | none | Medium-high guess |
| Reonic (new) | AI home-energy design at [another event](https://github.com/atahankilc/onlypanels) | none | Medium-high guess |
| City of Munich | Open civic brief; produced 2025's overall and audience winners | 47 | Medium, crowded |
| Optiver / IMC | Trading simulators | 45 / 31 | Low-medium |

Counts come from the [2025 Devpost prize filter](https://hackatum25.devpost.com/submissions/search?utf8=%E2%9C%93&prize_filter%5Bprizes%5D%5B%5D=92411) (one project can enter several). The [2026 sponsor block](https://hack.tum.de/) shows 17 logos: CHECK24, IMC, Siemens, JetBrains, City of Munich, Avelios, Optiver, Reply, Rohde & Schwarz, SIXT, Huawei, Jane Street, QuantCo, Interhyp, Reonic, manex and AWS Builder Center. At least six therefore have no track. One note lists Logitech and SAP as current; that is the 2025 list and the home page is stronger. At 20:15, split up to hear Huawei and two backups. Whether one project may enter two tracks needs asking; a [2025 team reports the rule changing mid-event](https://github.com/JamesCole809/Optiver-HackaTUM2025).

### Logistics checklist

| Item | Fact |
|---|---|
| Venue | Boltzmannstraße 3, 85748 Garching, Maths and Informatics building ([TUM](https://www.tum.de/en/news-and-events/events/details/hackatum-for-computer-science-and-innovation)) |
| Transit | U6 to Garching-Forschungszentrum, [about 25 minutes from the centre](https://www.epc.ed.tum.de/en/tfd/contact-us/transportation/) (search summary). U6 [replacement buses around Goetheplatz run through today](https://www.mvg.de/news/gopc.html); exact weekend times unchecked |
| Tickets | Zone M single €4.20, day €10.10 ([MVV 2026](https://www.mvv-muenchen.de/fileadmin/mediapool/downloads/tickets/preislisten/2026_A4_quer_MVVtarife_Web.pdf); zone column inferred) |
| Provided | Free food and drink, sleeping rooms; no accommodation or travel money ([FAQ](https://hack.tum.de/faq/)) |
| Bring | Laptop, charger, sleeping bag and mat ([FAQ](https://hack.tum.de/faq/)); suggested: ID, earplugs, toiletries, towel, power strip, hotspot |
| Weather | About −5 to 4 °C, frost and ice warnings Friday ([forecast](https://www.donnerwetter.de/wetter/garching/DE16830.html)) |
| Unknown | Showers, Wi-Fi, power, check-in ID, code of conduct for 2026 |
| Contact | hackatum.in@tum.de; team size 2-4, English |
| Saturday | Jane Street 10:30, CHECK24 14:00, unannounced 17:00, pub quiz 20:00 ([agenda](https://hack.tum.de/)) |
| Devpost | `hackatum26.devpost.com` [returned 403](https://hackatum26.devpost.com/) at noon (probably the 2026 page, inferred) |

Three of our notes treat the home-page agenda as possibly left over from 2025 because of its heading. The stronger reading is that it is current: it names new 2026 sponsor Jane Street, differs from the [August archive](https://web.archive.org/web/20260813155825/https://hack.tum.de/), and Luma confirms the Saturday deadline. Parts of the site remain stale (the FAQ still gives a 2025 notification date), so confirm times at the opening.

### History: from one-off research event to about 960 hackers

Two TUM PhD students, Anne Faber and Patrick Holl, started hackaTUM in 2016, [originally as a one-off](https://www.cit.tum.de/en/cit/news/article/ten-years-hackatum). 2025 was the tenth edition, so any "tenth anniversary" claim about 2026 is wrong. 2026 would be the eleventh (**inferred**).

| Year | Scale and format | Overall winner |
|---|---|---|
| 2016 | First edition, in Garching; [165 Devpost participants](https://hackatum.devpost.com/project-gallery) | [TUMirror](https://devpost.com/software/tumirror) |
| 2017 | [212 participants, 73 projects](https://hackatum17.devpost.com/project-gallery) | Unknown |
| 2018 | [215 participants, 83 projects](https://hackatum18.devpost.com/project-gallery) | [CARsten](https://devpost.com/software/carsten), car-sharing finder |
| 2019 | [398 participants, 121 projects](https://hackatum19.devpost.com/project-gallery) | [OD3V](https://devpost.com/software/opendrive-3d-visualizer-od3v), 3D map visualiser |
| 2020 | Online ([TUM](https://www.cit.tum.de/en/cit/news/article/eat-code-drink-repeat/) reports two online events); no Devpost found | Unknown |
| 2021 | Online; [427 participants, 139 projects](https://hackatum21.devpost.com/project-gallery) | [Fitzels](https://devpost.com/software/fitzels), waste and well-being game |
| 2022 | Back on campus, 800+ hackers, 10 challenges ([TUM](https://www.cit.tum.de/en/cit/news/article/eat-code-drink-repeat/)) | SixtCharge |
| 2023 | 900 selected from 1,750+, 20 finalists ([TUM](https://www.cit.tum.de/en/cit/news/article/hackatum-2023/)) | TreeFriends |
| 2024 | 900 selected from 2,000+, 22 finalists ([TUM](https://www.cit.tum.de/en/cit/news/article/programmierwettbewerb-fuer-helle-koepfe/)) | Clarity |
| 2025 | 960 selected, 757 finished, 247 projects, 24 finalists ([TUM](https://www.cit.tum.de/en/cit/news/article/ten-years-hackatum)) | Vom Platzl |

Sponsor prize labels on the first gallery page of 2016-2019 and 2021 include Microsoft, City of Munich, Sixt, Rohde & Schwarz, Iteratec and Zeiss, none of them in all five years. Only that first page (up to 24 projects) could be read, so these labels are a partial list. TUM's 2022 figure of 193 teams and 222 projects conflicts with 193 entries in the [Devpost gallery](https://hackatum22.devpost.com/project-gallery); the 2025 gallery likewise shows 241 against TUM's 247.

## Conclusion

The brief is unknown, so the preparation worth doing is what survives any brief: a working toolchain on two machines, a swappable model backend, ArkTS guardrails for agents, and a fixed clock. The history argues against building an idea in advance, since Huawei has not repeated a topic. What carried across its product challenges was depth on the thing Huawei brought, whether data, a watch or sensors, joined to a story a stranger grasps in one sentence. Your agent teams make a broad cloud backend cheap, which also makes it cheap for rivals. The scarce parts are a signed app behaving correctly on the target, numbers you measured there, and a human who rehearsed showing it.

Two stages pull in different directions. Huawei's judges are likely to reward platform depth; the professors have picked human and civic stories. Build for the sponsor first, and keep the Sunday gap free to retell the same product for a general jury.

## Sources

**Official and TUM:** [home and agenda](https://hack.tum.de/), [FAQ](https://hack.tum.de/faq/), [challenges (2025 content)](https://hack.tum.de/challenges/), [workshops (2025 content)](https://hack.tum.de/workshops/), [Luma 2026](https://luma.com/hackaTUM-2026), [TUM event page](https://www.tum.de/en/news-and-events/events/details/hackatum-for-computer-science-and-innovation), TUM recaps [2022](https://www.cit.tum.de/en/cit/news/article/eat-code-drink-repeat/), [2023](https://www.cit.tum.de/en/cit/news/article/hackatum-2023/), [2024](https://www.cit.tum.de/en/cit/news/article/programmierwettbewerb-fuer-helle-koepfe/), [2025](https://www.cit.tum.de/en/cit/news/article/ten-years-hackatum). Devpost [2021](https://hackatum21.devpost.com/), [2022](https://hackatum22.devpost.com/), [2023](https://hackatum23.devpost.com/), [2024](https://hackatum24.devpost.com/), [2025](https://hackatum25.devpost.com/).

**Huawei at hackaTUM:** [2022 slides](https://web.archive.org/web/2025id_/https://hack.tum.de/wp-content/uploads/2022/11/hackatum_huawei_pitch_22.pdf), [2024 slides](https://hack.tum.de/wp-content/uploads/2024/11/hackatum24_huawei_pitch.pdf), [2025 slides](https://hack.tum.de/wp-content/uploads/2025/11/hackaTUM2025_huawei_challenge.pdf); project pages and repos linked inline.

**Huawei 2026 and tooling:** linked inline (huawei.com news, developer.huawei.com guides, openharmony docs, Oniro, npm, PyPI, arXiv, hackathon rules and repos).

**Research notes** (full source lists, open questions): `~/Repo/hackatum/research_notes/hackaTUM 2026 Huawei winning guide/`. LinkedIn items seen only as search snippets were left out. The Pirto and 2019 Microsoft LinkedIn posts are cited because the notes report reading those pages.
