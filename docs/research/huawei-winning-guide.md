# Win Huawei by running it live

Researched Friday 27 November 2026, around noon in Munich, before Huawei published its brief. Linked statements are what the source says. **Inferred** marks our reasoning and **Unknown** means nothing was found. Nothing technical was installed or run for the noon version.

**Updated** the same day at about 18:00, after the organisers published the brief. The prediction was replaced by a summary of the real brief, and the statements the brief proved wrong were corrected; those places are marked **Updated**. [`docs/CHALLENGE.md`](../CHALLENGE.md) is the full analysis of the brief and wins wherever the two files differ. "Private note (not in repo)" cites our own notes that are not published: a toolchain test run on a Linux machine that afternoon, and lessons from an earlier hackathon.

## The 10-line answer

1. hackaTUM runs **27-29 November in Garching**, with 11 partner tracks revealed today and teams of 2-4 ([FAQ](https://hack.tum.de/faq/)).
2. **You choose a challenge and register the team by Saturday 10:00** ([Luma](https://luma.com/hackaTUM-2026)); submission is Sunday 10:00, pitches start 10:15, finals 14:00 ([agenda](https://hack.tum.de/)).
3. **Updated:** Huawei's 2026 brief is public in the [organisers' repo](https://github.com/onirodeveloper/hackatum2026-challenge): build "an innovative system feature or mobile application for an OpenHarmony-based mobile device". [/challenges/](https://hack.tum.de/challenges/) still showed 2025 at 17:20.
4. Huawei changed topic completely each time: map game with ML (2022), systems-security CTF (2024), smartwatch AI app (2025).
5. The track is small (**16, 8 and 13 submissions**) with 2 tagged winners in 2025 and 2024 ([2025](https://hackatum25.devpost.com/submissions/search?utf8=%E2%9C%93&prize_filter%5Bprizes%5D%5B%5D=92411), [2024](https://hackatum24.devpost.com/submissions/search?utf8=%E2%9C%93&prize_filter%5Bprizes%5D%5B%5D=81600), [2022](https://hackatum22.devpost.com/submissions/search?utf8=%E2%9C%93&prize_filter%5Bprizes%5D%5B%5D=60631)).
6. **Updated:** the brief is a native HarmonyOS/OpenHarmony/Oniro app or system feature for a phone, as we ranked first. AI is one of three themes, not a requirement. openJiuwen and systems puzzles, our second and third guesses, are not in it. Summary [below](#the-real-2026-brief-replaces-our-prediction).
7. **Updated:** tooling is a smaller risk than we thought. The organisers accept a Linux path (Oniro App Builder with the Oniro Emulator) that needs no Huawei account, and a hello-world ran on it on Friday afternoon [private note (not in repo)]. A Windows or Mac laptop with DevEco Studio, their default path, is now optional.
8. The product-brief winners in 2022 and 2025 (**inferred** pattern) combined a real technical core on Huawei's data or device with one clear user story.
9. Win the sponsor track first (it is the gate to the overall final), by showing **one narrow flow working live** on Huawei's platform, with measured proof.
10. **Updated:** 2026 is not a watch challenge, so there is no race for loaner watches (2025 had 12, [2025 slides](https://hack.tum.de/wp-content/uploads/2025/11/hackaTUM2025_huawei_challenge.pdf)). The brief says "we will have many devices available during the event: contact us to test", so book a test on a physical device early. Watches are the prize.

## Today decides your platform risk

### Before 17:00, remove the slow blockers

Check-in is 15:00-17:00 and the opening is at 17:00 ([agenda](https://hack.tum.de/)) in Hörsaal 1 ([Luma](https://luma.com/hackaTUM-2026)). Prepare tools and accounts, not product code, because **no rule on pre-written code was found** for hackaTUM ([2025 rules page](https://hackatum25.devpost.com/rules) shows only a code of conduct). Priority order:

| # | Do | Done when |
|---|---|---|
| 1 | Register a HUAWEI ID with your real country; submit developer identity verification (ID or passport plus bank document, [1-2 working days](https://developer.huawei.com/consumer/en/doc/start/ibca-0000001062388135)). Ask whether anyone already has a verified account | Submitted, or a verified account found |
| 2 | Windows or Mac (Apple Silicon) laptop: install DevEco Studio (macOS wants [100 GB disk](https://developer.huawei.com/consumer/en/doc/harmonyos-guides/ide-software-install)), set its region to China (see the risk table below), create a **phone** emulator, run the template. **Updated:** optional now, and the target is a phone, not a watch | Template boots |
| 3 | Linux laptop: check `/dev/kvm`, run the Oniro quick start below | `oniro-app doctor` clean, hello world built. **Updated:** done on one Linux machine [private note (not in repo)] |
| 4 | Clone the wearable sample repos listed below for offline use. **Updated:** only if the idea needs them; the 2026 target is a phone | One sample builds |
| 5 | **Updated, dropped:** openJiuwen quickstart ([PyPI](https://pypi.org/project/openjiuwen/)). The brief does not mention openJiuwen | |
| 6 | Put the team's hackathon kit on every laptop (part of it exists on one machine only) | Files local |
| 7 | Pack phone hotspot or travel router, power strip, sleeping bag and mat, warm layers | Bagged |

Item 1 will probably not clear before Sunday (**inferred**: it is Friday). **Updated:** the Oniro path needs no account. The organisers' README says a Huawei account is "needed to download DevEco Studio and for automatic signing" and links a fallback installer for accounts still being activated. To sign for a HarmonyOS device, the [Oniro CLI README](https://github.com/eclipse-oniro4openharmony/oniro-app-builder/blob/main/packages/cli/README.md) says real-name verification is not required, only an accepted developer agreement (not tried by us).

### At the opening and the 20:15 presentations, collect the scoring rules

At the opening, write down the team registration steps, the Discord invite, the Devpost link, judging criteria, pitch and Q&A minutes, and the rules on prior code, AI tools and IP. All are **unpublished for 2026**; in 2025, duration and judging process came [over Discord](https://hackatum25.devpost.com/). Challenge talks run 20:15-21:15; in 2025 Huawei gave its talk [twice](https://hack.tum.de/wp-content/uploads/2025/11/hackaTUM2025_huawei_challenge.pdf) (20:15 and 20:45), so a second person can cover another sponsor in the other slot.

Ask Huawei these questions and record the answers in their own words: What would make you say a team solved this? Who judges Sunday, with what weights, and for how many minutes? Which OS, API level, device or emulator is required? Do you lend hardware, and do you provide accounts, signing certificates, emulator images or model credits with which endpoint region? Does an Oniro/OpenHarmony build or open-source contribution count? Is there a starter repo? Which past submissions disappointed you? What are the prizes? When can we check in with mentors?

**Updated:** the brief already answers the platform, API level, starter repo, prize and Oniro questions (summary [below](#the-real-2026-brief-replaces-our-prediction)). It states no deadline, submission channel, video length or pitch format. The questions still open are in [CHALLENGE.md](../CHALLENGE.md) section 8.1.

### Decide by Saturday 09:00, register before 10:00

Stay with Huawei if the brief is clear, mentors are reachable, and by about 09:00 Saturday **a hello-world runs on the required target** with one risky capability (sensor, agent call or model) proven. Otherwise take a backup track. This gate is **inferred**; the 10:00 deadline is not.

**Updated:** the hello-world half of the gate is met. On Friday afternoon a hello-world was built, signed, installed and driven on the Oniro Emulator, and the app read an accelerometer value injected from the host [private note (not in repo)]. What remains is the chosen idea's own risky capability.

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

## The real 2026 brief (replaces our prediction)

Source: the organisers' repo, [onirodeveloper/hackatum2026-challenge](https://github.com/onirodeveloper/hackatum2026-challenge) at commit `fe23fc7` (`huawei-challenge.md`, `README.md`, `FAQ.md` and the workshop slides). Quotes are from it.

1. **Task:** "design and build an innovative system feature or mobile application for an OpenHarmony-based mobile device".
2. **Themes**, lead with one and say which: Intelligence (agents, context, on-device AI), Spatialization (3D content, sensing, positioning), Unification (devices sharing data and capabilities).
3. **Accepted forms:** a native app (ArkTS and ArkUI, or C/C++), a cross-platform app that ships an OpenHarmony or HarmonyOS target, or a system feature delivered as an installable app or component "without modifying the system itself".
4. **Hard requirements:** target HarmonyOS, OpenHarmony or Oniro at API 20 or later; run on an emulator or a compatible physical device (the Previewer "does not count as running the app"); use or improve at least one platform capability; give reproducible setup, build and launch instructions.
5. **Deliverables:** a public repository; build, install and launch instructions; a working `.hap`; a brief recorded demonstration; an architecture description; `AI_WORKFLOW.md` if AI tools were used; documentation of any AI feature; a README section on the platform issues you hit.
6. **Judging:** four criteria at 25% each: innovation, ambition and usefulness; quality of the demonstration; technical execution and use of the platform; reproducibility and transparency. Repositories "may undergo an automated technical pre-review".
7. **What scores:** "a working, narrow solution to a real problem over a broad concept that only exists on slides"; mocks and simulated data clearly labelled; real use of the platform, since an app that "would run unchanged on any other OS scores lower".
8. **AI:** coding agents and AI tools are "permitted and strongly encouraged", and AI inside the product is allowed. Prompts and tools must be documented, with keys and personal data removed.
9. **Tooling:** DevEco Studio on Windows or macOS is the default and is optional; "Linux: use Oniro App Builder or Oniro IDE". For hardware, "we will have many devices available during the event: contact us to test".
10. **Not in the brief:** deadline, submission channel, video length, pitch format. hackaTUM's agenda gives Saturday 10:00 for project registration and Sunday 10:00 for submission. Prizes: HUAWEI WATCH 6 Pro for first place and HUAWEI WATCH D3 for second, four each.

The criteria word for word, the toolchain decision and the open questions are in [`docs/CHALLENGE.md`](../CHALLENGE.md).

Our noon prediction ranked a native HarmonyOS/OpenHarmony/Oniro app with AI or agents first. That was right about the platform; the device is a phone, not a watch, and AI is optional. openJiuwen agents (ranked second) and systems puzzles from the Munich lab (third) are not in the brief.

### Background: Huawei's 2026 agenda is agents on its own platforms

**Updated:** the hackaTUM brief requires none of this. It names no openJiuwen, AgentArts or Agent Framework, so read this subsection as background on what Huawei cares about.

At HDC in June, Huawei announced [HarmonyOS 7 and Agent Framework 2.0](https://www.huawei.com/cn/news/2026/6/harmonyos7-hdc): apps expose **intents and skills** that a system agent orchestrates. In September its cloud pitch paired the commercial AgentArts with the [open-source openJiuwen](https://www.huawei.com/en/news/2026/9/hc-agentic-infra-industry-ai); AgentArts sells outside China only from **30 December**, so only openJiuwen is usable now. openJiuwen is a [Python agent runtime](https://raw.githubusercontent.com/openJiuwen-ai/agent-core/develop/README.md) with workflows, tool calling, checkpoint and resume. It is at 0.x with `legacy` import paths. The [Europe event](https://www.huawei.com/en/news/2026/10/huaweiconnect-europe) in October pushed "Intelligent & Green Europe".

Two pitch traps follow. HarmonyOS on phones is [still released only in China](https://www.androidheadlines.com/2026/08/huawei-take-harmonyos-global-pilot-markets.html), so do not claim European users have it. Huawei's role in German networks is [politically contested](https://www.technology.org/2026/11/12/huawei-germany-5g-core-deadline-eu-cybersecurity-act/), so keep the pitch technical and stress privacy and user control. **Updated:** the brief itself opens with digital sovereignty and an open stack that can be audited, so that framing is welcome.

### What Huawei's other 2026 hackathons rewarded

**Updated:** the hackaTUM challenge has the same title as HackYeah's Huawei challenge in October ("Imagine What's Next") and comes from the same GitHub organisation, so HackYeah is evidence about these organisers. The [public agenda](https://hack.tum.de/) lists no Huawei workshop, only an unannounced Saturday 17:00 slot.

**HackYeah's rubric had the right shape and the wrong weights.** There: originality, usefulness, technical execution and platform capabilities at 20% each, demo 10%, reproducibility and AI-workflow transparency 10% ([rules](https://mudnibfuppwadjkynscc.supabase.co/storage/v1/object/public/task-files/6f0f5e2e-246f-4078-a3f7-1aad9152e9f0/files/f97e834f-d47c-4acf-8228-5d894329ec91.pdf)). **Updated:** hackaTUM 2026 scores four criteria at **25% each**, so the demo and reproducibility with transparency each count 25% instead of 10%. The requirements carried over: HackYeah's [brief](https://mudnibfuppwadjkynscc.supabase.co/storage/v1/object/public/task-files/6f0f5e2e-246f-4078-a3f7-1aad9152e9f0/files/5c37d383-6e2a-4e33-b2f5-77e5436127c7.pdf) valued "a working, narrow solution to a real problem over a broad concept that only exists on slides", required API 20+, a `.hap`, a public repo, a demo video and `AI_WORKFLOW.md`, encouraged coding agents, and scored apps lower if they would run unchanged elsewhere. The 2026 brief adds an architecture description and a README section on platform issues.

**What won there** ([full notes on 22 public entries](notes/hackyeah_2026_huawei.md)). A [third-party transcription of the organisers' finalist list](https://github.com/justAnArthur/hackyeah-review/blob/HEAD/app/web/data/results.ts) gives these places; the original announcement was not found.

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

### Linux with Oniro needs no account; Windows or Mac adds DevEco

DevEco Studio (Windows, or macOS on Apple Silicon) bundles SDK, build tools and emulator ([install docs](https://developer.huawei.com/consumer/en/doc/harmonyos-guides/ide-software-install)); downloads need a Huawei login. **Updated:** a teammate on Windows or Mac is useful but no longer required. It gives a recording on the DevEco emulator, which the organisers call the default, and a route to a HarmonyOS device. The organisers' README says "Linux: use Oniro App Builder or Oniro IDE". That account-free route is the [Oniro CLI](https://www.npmjs.com/package/@oniroproject/oniro-app), built for scripted agent use (Node 20+, QEMU/KVM, JDK):

```bash
npm install -g @oniroproject/oniro-app
oniro-app sdk install 6.1
oniro-app cmdtools install
oniro-app emulator install
oniro-app create --name Hello --bundle com.example.hello --location ~/projects --sdk 23
cd ~/projects/Hello && oniro-app sign && oniro-app build
oniro-app emulator start --instance 1 --wait-ready 180
export ONIRO_DEVICE_SERIAL=127.0.0.1:55556
oniro-app app install && oniro-app app launch
```

**Updated:** this sequence ran on a Linux machine on Friday afternoon (Debian 13, `oniro-app` 0.23.0, JDK 17) [private note (not in repo)], with the CLI installed by `npm install --prefix <dir>` instead of `-g`. SDK 23 builds with the 5.1.0 tools it installs. The installs took about 19 GB of disk, and `sdk install 6.1` alone took 17 minutes. The noon version of the last line, `oniro-app emulator start --wait-for-hdc 300`, also worked with `--headless`, but it opened VNC and a serial console on all network interfaces; `--instance 1` kept every port on 127.0.0.1. In the generated project, change `compatibleSdkVersion` from 23 to 20 to meet the brief's API 20 minimum.

**Updated:** the Oniro Emulator has no wearable profile (a HAP that declares only `wearable` failed to install) [private note (not in repo)]. The earlier claim that it lacks sensor simulation ([HackYeah-era comparison](https://github.com/Akshaz7/capsules-harmonyos/blob/HEAD/hackathon-resources/emulator-capability-comparison.md)) is out of date: the organisers' README lists basic sensors (accelerometer, gyroscope, GPS) on both emulators, and cellular signal, calls and SMS on the Oniro Emulator only. On the Oniro Emulator all of these are set from the host with `hdc shell param set` ([Oniro Emulator guide](https://docs.oniroproject.org/device-development/developer-boards/emulator/)). It has no heart rate or step count, which DevEco's wearable emulator simulates, and neither emulator can test distributed features. Huawei's own Linux [command-line tools](https://developer.huawei.com/consumer/en/doc/harmonyos-guides/ide-commandline-get) (login, JDK 21 for version 26) include a HarmonyOS emulator that needs KVM and OpenGL 4.1, and [`@deveco/deveco-cli`](https://www.npmjs.com/package/@deveco/deveco-cli) (Node 22+, collects telemetry) gives agents build, run, screenshot, log, docs search and MCP.

### Emulators, signing and cloud models can each sink the demo

| Risk | What sources say | Response |
|---|---|---|
| Emulator images outside China | **Updated, resolved.** The organisers' README: "Outside China DevEco Studio only emulates smart watches; with the region set to China you can also emulate phones, tablets, 2-in-1 devices and TVs." The setting is `<countryregion name="CN"/>` in DevEco's `country.region.xml`. The noon sources fit this: official docs limit CLI image download and preset emulators to [mainland China](https://developer.huawei.com/consumer/en/doc/harmonyos-guides/ide-emulator-command-line), an [August test](https://github.com/software-mansion/argent/pull/767) agrees, the [SDL wiki](https://wiki.libsdl.org/SDL3/README-harmonyos) exempts smartwatches, and one team [saw phone images only with region set to China](https://github.com/presivelab/huawei) | Set the region to CN before creating a DevEco emulator (the organisers' Windows agent installer does it; on macOS by hand). The Oniro Emulator needs none of this |
| Emulator sensors | Oniro docs list [heart rate on DevEco wearables](https://docs.oniroproject.org/application-development/environment-setup-guide/deveco-studio/emulator/); a [sample index](https://github.com/Explore-In-HMOS/hmos-index) says sensors need hardware. **Updated:** both emulators simulate accelerometer, gyroscope and GPS (organisers' README); on the Oniro Emulator an accelerometer value set from the host reached our test app [private note (not in repo)] | Put sensors behind an interface with a replay source, and label simulated data in the demo |
| Emulator gaps | [No Bluetooth, NFC, NPU kits or performance testing](https://developer.huawei.com/consumer/en/doc/harmonyos-guides/ide-emulator-specification) | Keep them off the critical path |
| Real device | Needs a [signed HAP; wearables deploy over Wi-Fi only](https://developer.huawei.com/consumer/en/doc/harmonyos-guides/ide-run-device). **Updated:** one guide's claim that Linux signing material [needs Windows or macOS once](https://github.com/Explore-In-HMOS/hmos-index/blob/main/docs/TROUBLESHOOTING.md) is wrong for OpenHarmony: `oniro-app sign` signed offline on Linux [private note (not in repo)]. A HarmonyOS device rejects that OpenHarmony signature (organisers' FAQ). For one, sign a HarmonyOS product through AppGallery Connect, which the Oniro CLI does from Linux with a Huawei account (`oniro-app auth login`, `oniro-app sign --harmonyos`; from its README, not run by us). A system-signed app installs only on an emulator (organisers' FAQ) | Ask the mentors which devices they have and how to sign for them; bring your own network, since venue Wi-Fi may isolate clients |
| On-device AI | [Speech](https://developer.huawei.com/consumer/en/doc/harmonyos-guides/core-speech-introduction) and [agent kits](https://developer.huawei.com/consumer/en/doc/harmonyos-guides/hmaf-introduction) are China-only, not for watches; [MindSpore Lite](https://developer.huawei.com/consumer/en/doc/harmonyos-guides/mindspore-lite-kit-introduction) runs on wearables, CPU only | Do speech and LLMs in your backend |
| Huawei Cloud models | Outside Hong Kong registrations are [enterprise-only](https://www.huaweicloud.com/intl/en-us/declaration-sg/maas.html), and the platform is sold only in non-EU regions | Use organiser keys if offered; never register false details |

**Updated:** the noon default, ArkTS app → HTTPS → your own Python or TypeScript agent backend, is risky under the real rubric: a backend the jury cannot run costs reproducibility, which is 25% of the score. Prefer logic on the device. If a cloud model is used, keep it optional, behind `BASE_URL`, `API_KEY` and `MODEL` switches, with a fallback that the demo labels. State expected API cost before spending. The brief is not research-flavoured, so no [MindSpore](https://pypi.org/project/mindspore/) or [Ascend/CANN](https://github.com/Ascend/pytorch/blob/master/COMPATIBILITY.en.md) prep is needed.

### Coding agents need ArkTS rules and a behaviour check

ArkTS rejects much ordinary TypeScript, including `any`, structural typing, untyped object literals and destructuring ([official migration cookbook](https://github.com/openharmony/docs/blob/master/en/application-dev/quick-start/typescript-to-arkts-migration-guide.md)). A [Huawei-team paper](https://arxiv.org/abs/2604.00824) traced most base-model compile failures to these rules. In [OpenHarmony Bench](https://arxiv.org/abs/2608.16022), agents got **94.8-100% of apps to build but only 48-58% to behave correctly**; no Claude model was tested. A green build proves little.

Paste this into the repo's `CLAUDE.md` (synthesised from the cookbook, [component](https://github.com/openharmony/docs/blob/master/en/application-dev/ui/state-management/arkts-create-custom-components.md), [state](https://github.com/openharmony/docs/blob/master/en/application-dev/ui/state-management/arkts-state.md), [HTTP](https://github.com/openharmony/docs/blob/master/en/application-dev/network/http-request.md) and [permission](https://github.com/openharmony/docs/blob/master/en/application-dev/security/AccessToken/declare-permissions.md) guides; the `JSON.parse` line is inferred). **Updated:** the watch-only lines were removed because the 2026 target is a phone; the skills in the organisers' repo cover the same traps in more depth ([CHALLENGE.md](../CHALLENGE.md) section 4):

```markdown
## ArkTS rules (.ets files). ArkTS is NOT TypeScript.
Target: <HarmonyOS|OpenHarmony> API <NN>, device: phone. Check APIs against the installed SDK .d.ts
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
- Every permission goes in module.json5 requestPermissions; user_grant ones (e.g. LOCATION) also need
  reason ($string resource), usedScene and requestPermissionsFromUser(); subscribe only after the grant.
- sensor.off() in aboutToDisappear().

Workflow
- After editing .ets run scripts/build.sh (hvigorw assembleHap ... --no-daemon) and fix all errors before
  reporting done. One build at a time.
- A green build is not done: install, run, screenshot and read hilog.
- Project path: no hidden (dot) directories, no spaces; match import file-name case.
```

**Agent worktrees under `.claude/worktrees/` break the hidden-directory rule** (**inferred** from the [build pipeline doc](https://developer.huawei.com/consumer/en/doc/harmonyos-guides/ide-command-line-building-app)), so place worktrees as sibling folders. The build script runs `ohpm install --all`, then `hvigorw assembleHap --mode module -p product=default -p buildMode=debug --no-daemon`. **Updated:** on the Oniro path, `oniro-app build` replaces that `hvigorw` call [private note (not in repo)], and the samples in the next sentence are for watches, so use them only as reference. For context, start with the wearable [sample index and its Claude skill](https://github.com/Explore-In-HMOS/hmos-index), plus [sensors and haptics](https://github.com/Explore-In-HMOS/how-to-use-sensorkit-in-wearable), [heart rate to phone](https://github.com/Explore-In-HMOS/how-to-get-heart-rate-with-sensorkit) and [watch HTTP](https://github.com/Explore-In-HMOS/how-to-implement-standalone-network-requests-background-tasks). Huawei publishes an [LLM docs index](https://developer.huawei.com/llms.txt) (mostly Chinese). Do not full-clone the multi-gigabyte docs repos, review any third-party skill or MCP server before enabling it, and do not copy the [heart-rate sample's flow](https://github.com/Explore-In-HMOS/how-to-show-heart-rate-with-body-sensor), which subscribes before permission is granted and unsubscribes after 500 ms.

## Two rounds reward a narrow, rehearsed, working product

### Sponsor judges first, professors second

Each sponsor names a first and second place; those teams (**24 in 2025**) then compete for overall winner before a two-professor jury, Matthes and Krcmar that year ([TUM](https://www.cit.tum.de/en/cit/news/article/ten-years-hackatum)). An audience vote is separate. Devpost used the **same four criteria in 2022-2025**, without weights ([2025](https://hackatum25.devpost.com/)):

| Criterion | What it asks |
|---|---|
| Innovation / Ambition | Unique or a new take, ambitious, executes the theme |
| UI / UX | Professional, easy, intuitive |
| Overall Quality | Works start to finish, bugs seen in the pitch, critical feature done, good scoping |
| Presentation | Prepared, communicates the idea |

Huawei's brief can add its own scoring. **Updated:** in 2026 it does, with four criteria at 25% each ([summary above](#the-real-2026-brief-replaces-our-prediction)); whether the two-round format repeats in 2026 is not confirmed. Its 2025 Devpost [judge list](https://hackatum25.devpost.com/) had five or six Huawei names (our notes disagree), so expect engineers (**inferred**). Pitch and Q&A minutes are **unknown**. Fitting 24 finalists plus awards into 150 minutes allows under about six minutes per team (**inferred**), so build a three-minute pitch that stretches or shrinks.

Overall winners are one-sentence human stories: [SixtCharge](https://devpost.com/software/sixtcharge) (2022), [TreeFriends](https://devpost.com/software/hackatum-23-munich) (watering city trees, 2023), [Clarity](https://devpost.com/software/clarity-t8dvrp) (journalist copilot, 2024), [Vom Platzl](https://devpost.com/software/vom-platzl) (local shops, 2025). Vom Platzl called itself "very lean", interviewed shop owners during the event, and pitched [12 slides](https://github.com/davidholzwarth/vom_platzl/blob/main/Pitch%20presentation.pdf): problem, field research, demo, one tech slide, outlook. It [replaced the deck at 13:17 Sunday](https://github.com/davidholzwarth/vom_platzl/commits/main), probably reworking it for the final. TreeFriends' commits show [mock data added Sunday morning](https://github.com/hackaTUM23/treefriends/commits/main); what they disclosed on stage is unknown. Say what is mocked.

### Work to a fixed clock

For four people (**inferred** roles; 56 of 88 winning entries in 2022-2025 [listed four](https://hackatum25.devpost.com/project-gallery)): platform and device, agent and model backend, UI, and one owner for mentors, data, pitch and video. Start with two or three coding workers, and give one person the physical device or emulator.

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

This section summarises a private note (not in repo); the numbers in the table come from it. Your Junction 2026 build, Vellum, answered questions on building drawings with marked evidence and confidence levels. It did not win the Stoa track: a [Pirto team member reports winning it](https://www.linkedin.com/posts/mityabeldii_we-made-blueprints-talk-at-junction-2026-activity-7528392427615870977-Swo-). No placement or judge verdict for Vellum was found, and why Pirto won is unknown. Several [other entries](https://github.com/henrikkvamme/plumb) pitched the same evidence-on-the-drawing idea, so **assume many teams build the obvious reading of Huawei's brief** and ask mentors what would set one apart (**inferred**).

| What happened | Rule for this weekend |
|---|---|
| 93.2% on the team's golden set, 36 of 68 right on seven unseen sheets | Keep a blind test made the way a judge would try it |
| CI off 18 hours, 495 of 666 PRs merged without it, main ended red | CI stays on and fast; merge one at a time |
| Demo ran about 40 config overrides that tests never used; non-High answers crashed | One committed demo profile, tested and smoked |
| 106 PRs merged after the freeze | Freeze stops deploys; fixes only |
| Up to about 21 panes, 42 orchestrator handoffs, quota pressure | Two or three workers, own worktrees |
| Pitch core still a template while code was strong | Pitch owner and one-liner from Friday night |

Keep what worked: early partner talks (they stopped the team rebuilding the sponsor's own product), measured claims with stated limits, a demo that ran on fakes without keys, and a click-by-click demo script. Write that script by Saturday evening. At hour 0, copy `CLAUDE.md`, `docs/` and `.claude/skills/` from the team's hackathon kit (kept locally, not in this repo). Put its `.gitignore` in place before any `.env`, ask whether prior code is allowed before copying it, and declare it if used. The kit has not been used at an event, and its CI never ran on GitHub. **Updated:** the brief requires a `.hap`, so the kit's FastAPI/React skeleton does not apply; what carries over is in [CHALLENGE.md](../CHALLENGE.md) section 5.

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

**Updated:** the brief is now known ([CHALLENGE.md](../CHALLENGE.md)): one system feature or app for an OpenHarmony phone, scored 25% each on usefulness, demo, platform use and reproducibility. Of the preparation planned at noon, a working toolchain, ArkTS guardrails for agents and a fixed clock survived it; the model backend became optional and the openJiuwen prep was dropped. What carried across Huawei's earlier product challenges was depth on the thing it brought, whether data, a watch or sensors, joined to a story a stranger grasps in one sentence. Your agent teams make a broad cloud backend cheap, which also makes it cheap for rivals. The scarce parts are a signed app behaving correctly on the target, numbers you measured there, and a human who rehearsed showing it.

Two stages pull in different directions. Huawei's judges are likely to reward platform depth; the professors have picked human and civic stories. Build for the sponsor first, and keep the Sunday gap free to retell the same product for a general jury.

## Sources

**Official and TUM:** [home and agenda](https://hack.tum.de/), [FAQ](https://hack.tum.de/faq/), [challenges (2025 content)](https://hack.tum.de/challenges/), [workshops (2025 content)](https://hack.tum.de/workshops/), [Luma 2026](https://luma.com/hackaTUM-2026), [TUM event page](https://www.tum.de/en/news-and-events/events/details/hackatum-for-computer-science-and-innovation), TUM recaps [2022](https://www.cit.tum.de/en/cit/news/article/eat-code-drink-repeat/), [2023](https://www.cit.tum.de/en/cit/news/article/hackatum-2023/), [2024](https://www.cit.tum.de/en/cit/news/article/programmierwettbewerb-fuer-helle-koepfe/), [2025](https://www.cit.tum.de/en/cit/news/article/ten-years-hackatum). Devpost [2021](https://hackatum21.devpost.com/), [2022](https://hackatum22.devpost.com/), [2023](https://hackatum23.devpost.com/), [2024](https://hackatum24.devpost.com/), [2025](https://hackatum25.devpost.com/).

**Huawei at hackaTUM:** [2026 brief and starter repo](https://github.com/onirodeveloper/hackatum2026-challenge) (analysed in [`docs/CHALLENGE.md`](../CHALLENGE.md)), [2022 slides](https://web.archive.org/web/2025id_/https://hack.tum.de/wp-content/uploads/2022/11/hackatum_huawei_pitch_22.pdf), [2024 slides](https://hack.tum.de/wp-content/uploads/2024/11/hackatum24_huawei_pitch.pdf), [2025 slides](https://hack.tum.de/wp-content/uploads/2025/11/hackaTUM2025_huawei_challenge.pdf); project pages and repos linked inline.

**Huawei 2026 and tooling:** linked inline (huawei.com news, developer.huawei.com guides, openharmony docs, Oniro, npm, PyPI, arXiv, hackathon rules and repos).

**Research notes** (full source lists, open questions): the [`notes/`](notes/) folder next to this file. Two more notes, our lessons from an earlier hackathon and the Linux toolchain test, are private notes (not in repo). LinkedIn items seen only as search snippets were left out. The Pirto and 2019 Microsoft LinkedIn posts are cited because the notes report reading those pages.
