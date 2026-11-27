# Huawei challenges at other hackathons (2021-2026)

Researched 2026-11-27. Labels: VERIFIED = the linked source says so (many are the team's own claim, noted as such); INFERRED = my reasoning; UNKNOWN = not found.

## Key findings

1. The best template is **HackYeah 2026 (Kraków, 3-4 Oct 2026), "Huawei Challenge: Imagine What's Next"**: official rules and brief are public. Weights: originality 20, usefulness 20, technical execution 20, platform capabilities 20, demo 10, reproducibility/AI-workflow transparency 10. PLN 12k / 8k / 5k. ([rules][hy-rules], [brief][hy-brief])
2. That brief required HarmonyOS/OpenHarmony/Oniro, API 20+, a run on emulator or device, a `.hap`, public repo, demo video, architecture note and `AI_WORKFLOW.md`; AI coding agents "strongly encouraged"; "Repositories may undergo an automated technical pre-review". ([brief][hy-brief])
3. Its wording: "We value a working, narrow solution to a real problem over a broad concept that only exists on slides." Judges check failure handling, tests, secrets and permissions. ([brief][hy-brief])
4. Rules allow no award if a would-be winner scores below 50% of the maximum. ([rules][hy-rules])
5. **Hack the North 2026** had two Huawei AI tracks: openJiuwen multi-agent (winners YiQun, Parity) and OMNI Live multimodal (winners Goosetriever, Octavius). Prizes were devices, office tour, internship interview. ([Devpost][htn])
6. Stack strictness varies by track: openJiuwen/WorkSwarm "encouraged, not required"; OMNI allowed any platform and named Qwen3.5-Omni; HackYeah and the 2020-2022 HMS challenges tied entries to Huawei's platform; Tech Arena contests name no Huawei stack.
7. Winners with verifiable proof: Parity ran tests on a HarmonyOS emulator and reports 800/800, 1200/1200, 146/146 hidden tests. ([repo][parity])
8. YiQun reports measured latency (about 2.4 s speech-to-first-word) and cost (about $0.005/turn), plus a test enforcing its fog-of-war claim. ([Devpost][yiqun])
9. Older student-hackathon winners were consumer or social-good apps visibly using Huawei Mobile Services: Fit Fit (HackZurich 2020), Concrete (HackZurich 2021), CarbonSee (Hack Cambridge 2022), three apps at HackUPC 2022.
10. The Oniro (Eclipse OpenHarmony) lead at Huawei's European research centres says they mentor at hackaTUM ([own site][fp]). HackYeah's challenge was published in an Oniro repo with a coding-agent starter kit (section 6). Yet hackaTUM themes varied: 2022 OSM+ML+game, 2024 security puzzles, 2025 AI smartwatch.
11. Huawei Tech Arena (research-centre contests) is different: narrow optimisation tasks, Python, hidden test set, numeric score, cash (about EUR 6k first). ([Finland 2026][fi-topic])
12. Even there the presentation counts: Ireland 2025 judged storytelling, cost-scalability analysis, flexibility and technical implementation. ([UCD][ucd])

## 1. HackYeah 2026 (Huawei Polska): the most recent full rubric

### Takeaway
An open-ended "system feature or app for a new mobile OS" challenge with a published weighted rubric that rewards a running, narrow, platform-specific and reproducible prototype.

### Cited findings (VERIFIED)
- Challenge: "design and build an innovative system feature or mobile application for an OpenHarmony-based mobile device", in one of: Intelligent Experiences (agents, context, on-device AI), Spatial Experiences (spatial UI, 3D, sensing, positioning), Human-Centric Technology (accessibility, wellbeing, inclusion). — [brief][hy-brief]
- Framing: HarmonyOS as first credible challenger to Android/iOS; OpenHarmony and Eclipse's Oniro as European digital sovereignty. — [brief][hy-brief]
- Allowed: ArkTS/ArkUI, C/C++, cross-platform such as React Native for OpenHarmony, or OpenHarmony/Oniro system frameworks. An Android/iOS/web build alone "is not sufficient". Must target API 20+, run on emulator or device, give reproducible setup, and use or improve at least one platform/device capability. — [brief][hy-brief]
- Deliverables: public repo; setup/build/install instructions; working `.hap`; short recorded demo; architecture description; `AI_WORKFLOW.md` if AI tools were used (models, agents, MCP servers, skills, main prompts, review/testing, failures); extra docs for AI features (model, data handling, limits, validation, privacy). — [brief][hy-brief]
- Rubric detail: originality (combining themes is a plus if purposeful); usefulness (who uses it; theme visible in behaviour); execution (claims backed by code, demo, logs or tests; justified architecture; error handling including wrong model output; some tests; no secrets, input validation, minimal permissions); platform use (an app that would run unchanged elsewhere "scores lower"); demo (really running, say what was built during the event; mentors have devices on site); reproducibility (README is enough, commit history shows progress). — [brief][hy-brief]
- Scoring 1-10 per criterion per juror, weighted and averaged; jury may invite selected teams to present; may withhold prizes below 50%. Teams up to 6. Pre-existing code and AI tools allowed if disclosed. — [rules][hy-rules]
- Prizes: PLN 25,000 = 12,000 / 8,000 / 5,000. Winners license the solution to Huawei for 3 years for evaluation and promotion only (non-exclusive, no commercial exploitation); teams keep IP. Full brief was published only on the opening day (rules said so in advance). — [rules][hy-rules]
- Task page also says projects in English. — [HackYeah tasks][hy-tasks]

### Entries and results
- 1st place claim: **Harmoniser** ("describe a tiny app in one sentence, get it running natively"; on-device LFM2-VL-450M emits schema-checked JSON rendered in ArkUI, cloud fallback, capability allow-list, marketplace, QR share, ESP32 companion). Self-reported "1st place Huawei HarmonyOS challenge". — [author site][keanu], [repo][harmoniser]
- 3rd place: **Safe'n'Sound** (alarms, sirens, knocks and user-taught sounds become vibration/notifications; live captions with keyword alerts; all on-device; background listening). Confirmed by a university news item; team invited by Huawei to Prague for a certificate on 12 Oct. — [Silesian Univ. of Technology][polsl], [repo][sns]
- 2nd place: UNKNOWN.
- Other public entries, placement not stated in README: [Noizy][noizy] (urban noise sensing), [FENGQUN][fengqun] (on-device agent swarm, scam shield), [Jasno][jasno] (large-type reader for low-vision seniors), [Wisp Gym][wisp] (motion-based rep counting, no AI), [CityTour][citytour] (location/heading-aware guide, `.hap` + 68 s video), [Vision Assist][vision] (offline object finding for blind users), [CompanionOS][companion], [FairWear][fairwear] (phone+watch health tiering, signed claims).

### Inferences
- Accessibility plus on-device AI plus platform sensors/background services is a crowded but rewarded space (Safe'n'Sound placed; at least Jasno and Vision Assist were similar).
- Strong teams wrote their repo against the rubric (FairWear has a "For the jury" table and a requirements check). Copy that.

### Gaps
- No official Huawei results announcement found.

## 2. Hack the North 2026 (Huawei Canada, two tracks)

### Takeaway
Huawei's newest AI-agent and multimodal asks; judged on genuine capability use, a complete end-to-end demo and scenario creativity.

### Cited findings (VERIFIED)
- **openJiuwen Multi-Agent Challenge**: functional multi-agent app for a real problem with "genuine agent collaboration — task decomposition, communication, tool use, and coordination — rather than simply chaining LLM prompts". JiuwenSwarm/WorkSwarm encouraged, not required. Judged on collaboration quality, scenario creativity, demo completeness, technical implementation, reusability (no weights shown). 2 winners: Watch GT 6 + internship interview (openJiuwen team, Toronto) / FreeClip 2 + office tour; up to $40 API credits. — [Devpost][htn]; framework: [jiuwenswarm][jiuwen]
- **OMNI Live Challenge**: real-time multimodal app for an edge scenario (phone, wearable, home, robot, vehicle); must use an OMNI model (cloud API fine, "such as Qwen3.5-Omni"), all of vision, audio and language, one end-to-end scenario; web/mobile/HarmonyOS/Android/simulated all allowed; slide decks and mockups ineligible. Weights: scenario value and creativity 30, use of OMNI 25, demo completeness 20, interaction experience 15 technical implementation 10. — [challenge repo][omni]
- Winner **YiQun** (openJiuwen): voice-commanded 512-robot search-and-rescue swarm simulator; three control tiers with a safety floor, auction allocation, LLM only sets expiring sector priorities; used the OMNI model for speech too; measured latency/cost; test guards against reading ground truth. — [Devpost][yiqun]
- Winner **Parity** (openJiuwen, also entered a Warp prize): agent swarm migrates Python→Rust, C→Rust, TypeScript→ArkTS; plain-code differential checker with hidden tests agents never see; one openJiuwen ReActAgent per role, SwarmFlow orchestration; stock worker replaced so it could not read tests; ArkTS verified on the HarmonyOS emulator. — [Devpost][parity-dp], [repo][parity]
- Winner **Goosetriever** (OMNI): voice+camera robot that finds and approaches a plush toy; Qwen-Omni via API, lidar navigation, learned grasp policy. Won although the full pickup sequence still failed on a servo fault, and the write-up says so. — [Devpost][goose]
- Winner **Octavius** (OMNI): backpack robotic arm (Raspberry Pi, Arduino, popsicle sticks), controlled by iPhone voice/photo/web. — [Devpost][octavius]

### Inferences
- For OMNI, a physical, memorable demo did well. For agents, the winners pushed Huawei's framework hard and proved results with numbers; Parity also pulled in ArkTS/HarmonyOS unprompted.

### Gaps
- Which was 1st vs 2nd per track: not shown on Devpost pages I read. A search snippet citing a teammate's LinkedIn says Parity took first (not read directly).

## 3. Student hackathons 2020-2022 (HMS era) and hackaTUM

### Takeaway
Early challenges asked for apps on Huawei Mobile Services around sustainability or daily life; winners were simple, themed apps with HMS visibly inside.

### Cited findings (VERIFIED)
| Event | Ask | Winner(s) | What it did | Prize |
|---|---|---|---|---|
| HackZurich 2020 | most innovative HMS apps ([Netzwoche][netz]); top 3 announced, Devpost track listed 1 winner | [Fit Fit][fitfit] | AR yoga-pose language game on HMS SDK | UNKNOWN |
| HackZurich 2021 | sustainable, innovative everyday app using 5G ([Moneycab][moneycab]); 12 submissions, 3 to final | [Concrete][concrete] (also won Holcim) | surplus building-material marketplace; Flutter, HMS, Python, 5G IoT tracking; team talked to Holcim and partners | UNKNOWN |
| Hack Cambridge Atlas, Jan 2022 | HMS app for climate action, UN SDG 13 ([Huawei UK][cam]) | [CarbonSee][carbon] | receipt photo → HMS text recognition + embeddings → carbon footprint | UNKNOWN |
| HackUPC 2022 | Huawei Challenge, 3 winners ([Devpost][upc22]) | [SmackUPC][smack], [Soft Eyes][softeyes], [LiuLan][liulan] | Unity sumo game with HMS; real-estate photo describer for low vision (Kotlin, HMS, also used Restb.ai API); HMS voice assistant | Watch GT2 Pro or FreeBuds Studio / FreeBuds Pro / Band 6 (which team got which: UNKNOWN) |
| hackaTUM 2022 | Huawei (OpenStreetMap issue images + app, per winners' write-ups) | [ConquerShot][conquer], [second app (mlm)][mlm] | gamified photo collection with ML classifiers (PyTorch); Vision Transformer model + Flutter game on Huawei phones + Flask backend | UNKNOWN |

- hackaTUM 2024 (Munich Research Center): security puzzle set (driver binary analysis, compiler for a security-enhanced ISA, emulated TEE); points by solve count/speed/performance plus manual grading of strategy, implementation, presentation. — [pitch PDF][ht24]
- hackaTUM 2025: "Wrist intelligence for training and life": AI smartwatch app using the hardware; AI on watch, phone or cloud; 12 loaner watches first-come; slides stress OpenHarmony/open source, "Build and prototype on your laptop... Test and refine on real device", "Build something you'd actually wear." Devpost lists 2 Huawei winners. — [slides][ht25], [challenges page][htch], [Devpost][ht25dp]
- No Huawei-tagged winner appeared among the winners my script saw in the HackUPC 2023-2026 galleries (it may have missed some; treat as UNKNOWN, not proof of no challenge). — e.g. [HackUPC 2025][upc25]

### Gaps
- HackZurich 2022-2024, Junction and START Hack: no Huawei challenge or winner found (Devpost pages tried for 2022/2023 returned errors). HackTheBurgh XII (Nov 2025) had a Huawei Challenge track per a search result ([DoraHacks][htb]); task and winner UNKNOWN.

## 4. Huawei's own competitions

### Takeaway
Research-style contests are scored on metrics and a hidden test; developer and ICT competitions reward use of Huawei Cloud/AI stack and social or business impact. They are weaker predictors for a 36-hour student hackathon.

### Cited findings (VERIFIED)
- **Munich Tech Arena 2025** (media tech; 228 applicants, 104 teams; Python only): first prizes ThinkingFace (anthropometric data extraction) and Messy Compression (video compression); five further placed teams. EUR 6k/3k/2k tiers, internships. — [results][mu25res], [brief][mu25], [FAQ][mu25faq]
- **Munich Tech Arena 2026**: 85 ear landmarks per ear from 3D meshes, hidden subjects, mean Euclidean distance; idea 20% + final 80%; EUR 18k; Python; NDA for data. Over. — [topic][mu26topic], [rules][mu26rules]
- **Finland Tech Arena 2026** (open until 1 Dec 2026): stress/activity classification from wrist physiology; macro-F1×80 + speed (1−MET/0.3 s)×20; ONNX, 1 CPU core, 4 GB, 3 uploads/day; EUR 16.5k. — [topic][fi-topic], [page][fi]
- **Nuremberg Tech Arena 2025** (battery energy-management optimisation, 93 teams): winner VCWSA-RWTH, self-described multi-scenario stochastic optimisation for revenue vs risk; EUR 6k first. — [brief][nu25], [team post][vcwsa]
- **Ireland Tech Arena 2025**: "Spend Less and Do More" LLM inference efficiency (accuracy, latency, cost); CPU-only qualifier, GPU final weekend; 19 finalists, top 8 presented; judged on storytelling, cost-scalability analysis, flexibility, technical implementation; winner Dynamo A, EUR 5k + research collaboration. — [UCD][ucd], [CRT-AI][crt]
- **Ireland Tech Arena 2026**: generative sequential recommendation under compute/runtime constraints; EUR 15.5k, first EUR 6k; final 14-15 Nov. Winner not found. — [Silicon Republic][sr]
- **Developer Competition Europe 2022**: grand winner Demeter (farm productivity, lower environmental damage), EUR 15k. — [Huawei Cloud][hdc22]. **HDC 2023**: featured projects built on ModelArts, MindSpore, Pangu; winners excel in technical expertise, innovation, business potential. — [Huawei Cloud][hdc23]
- **Cloud Spark Hackathon Singapore 2022**: DeafTalk (speech-therapy assistant for hearing-impaired children) won grand prize. — [NUS][nus]
- **Hack4Innovation Bicocca 2026** (Huawei Italy): CHEAR, lip-video-assisted speech restoration, EUR 2k. — [Bicocca][bicocca]
- **ICT Competition 2025-26**: exam/lab plus innovation tracks (Network, Cloud, Computing, Innovation); 16 European finalist teams, 4 first prizes. Not a hackathon. — [Huawei EU][ict]
- **HarmonyOS hackathon, Nov 2021**: winners "PI Intelligent Energy Scheduler" (EUR 5k), "Pure Air" (EUR 3k). Search snippet only; page fails TLS. — [listing][hos21]

## 5. Patterns, red flags, playbook

### Takeaway (all INFERRED from sections 1-4)
Huawei asks you to make its newest platform look capable. Win by using the named Huawei technology for something only it (or that capability) enables, running it live, and proving claims.

### What to expect
- Current Huawei hooks in 2025-26 student events: HarmonyOS/OpenHarmony/Oniro, wearables, openJiuwen agents, OMNI multimodal on edge devices. Prepare DevEco Studio + emulator **now** (FairWear reports that outside mainland China phone images appear only with region set to China, [repo][fairwear]).
- Typical rewards: Huawei devices or modest cash, internship interviews, office/research-centre visit, follow-up cooperation talks.
- Themes that recur among placers: accessibility, health/wellbeing, sustainability, disaster/safety, developer tooling.

### What wins
- One narrow end-to-end scenario, live on emulator or device.
- Deep platform use (sensors, background tasks, distributed features, on-device AI, Huawei's agent framework).
- Evidence: tests, latency/cost numbers, hidden-test checks, honest limitations.
- README that a juror (or automated pre-review) can follow; release artefact, short video, AI_WORKFLOW.md, steady commits.
- A clear story and scaling/cost argument when presenting.

### Red flags
- Web/Android/iOS app with no platform-specific part; only a simulator UI previewer; mockups or slides.
- Prompt chaining presented as multi-agent; modalities bolted on for completeness (both called out by Huawei, [Devpost][htn], [OMNI][omni]).
- Secrets in repo, unnecessary permissions, undisclosed pre-built code or AI use.
- Assuming HarmonyOS-only features work on the emulator or outside China; check Kit approvals (FairWear's Health Service Kit adapter stayed a stub pending Huawei approval, [repo][fairwear]).

### How strict about its own stack
- Mandatory platform: HackYeah 2026 (HarmonyOS/OpenHarmony/Oniro). HMS apps requested at HackZurich 2020 and Cambridge 2022.
- Capability required, brand framework optional: Hack the North 2026.
- No Huawei stack named: Tech Arena pages read (Munich, Finland, Nuremberg, Ireland).

## 6. The Oniro / OpenHarmony challenge thread (2025-2026)

### Takeaway
Only **one** 2026 hackathon with a confirmed Oniro/OpenHarmony Huawei challenge was found: HackYeah 2026. The claim that it is a recurring autumn "standard challenge" is **not verified**; there is no second 2026 instance in what I searched.

### Events found
| Event | OHOS/Oniro element | Evidence | Winners |
|---|---|---|---|
| HackYeah 2026, 3-4 Oct, Kraków | "Imagine What's Next" challenge (full text in section 1) | VERIFIED: [rules][hy-rules], [brief][hy-brief], many repos | 1st Harmoniser (self-reported), 3rd Safe'n'Sound (university news), 2nd UNKNOWN |
| hackaTUM 2025, Nov, Munich | smartwatch challenge; workshop "Getting Started with HarmonyOS NEXT / OpenHarmony / Oniro Wearable Apps" | VERIFIED text on [workshops page][htws]; year INFERRED from its "AI-powered smartwatch" wording matching the 2025 challenge. Re-check: the page could be reused or updated for 2026 | 2 prizes ([Devpost][ht25dp]); not pursued |

No Huawei Oniro challenge found for: Hack the North 2026 (its Huawei tracks were agents/multimodal), HackUPC 2026 (no Huawei-tagged winner seen), Junction 2026, HackZurich 2026, START Hack 2026 (search found nothing; absence is not proof).

### The organiser side (VERIFIED)
- The challenge statement was kept at `github.com/onirodeveloper/hackyeah2026-challenge/blob/main/hackathon_challenge.md`; teams' starter repo calls that copy authoritative. It returned 404 on 2026-11-27 and the account lists only `harmonyos_samples`. — [starter resources in a team repo][starter], [account][onirodev]
- Full text survives as the [HackYeah PDF][hy-brief] and a [team's text copy][syz].
- Francesco Pham: PMC Lead of Eclipse Oniro, works with Huawei European Research Centers since 2021, "I also mentor at hackathons such as HackaTUM in Munich, and demo Oniro hardware"; recent stop OpenHarmony Technical Conference Prague. — [own site][fp]. The hackaTUM 2025 Devpost lists them among people from Huawei in the judges block. — [Devpost][ht25dp]
- Huawei invited at least one HackYeah team to Prague (12 Oct) for recognition certificates. — [polsl][polsl]

### Required deliverables (HackYeah brief)
Public repo; setup/build/install/launch instructions; working `.hap`; short recorded demo; architecture + implementation description; `AI_WORKFLOW.md` (required if AI tools used or the product has AI); extra AI-integration docs for AI features. API 20+, emulator or device. — [brief][hy-brief]

### Starter kit given to teams (useful to clone the habits)
- Starter repo ships `AGENTS.md` and `hackathon-resources/` for coding agents: build a `.hap`, visibly use a platform capability, lead with one theme, label mocked services and simulated sensor data, keep the project buildable; references agent skills such as `ohos-system-app-dev` and the `deveco-cli` tool. — [AGENTS.md][starter-agents]
- Bundled emulator table: **DevEco Studio emulator** simulates multi-device profiles (incl. wearable), accelerometer/gyro/GPS, heart rate, steps, crown; the **Oniro (QEMU) emulator does not**. Neither does distributed-feature testing, real camera, NFC, real Bluetooth pairing, cellular or biometrics (rows read; table may continue). — [comparison][emu]

### What strong entries looked like (placement UNKNOWN unless listed above)
- [Oniro Agent][oniroagent]: phone agent driving other apps via accessibility, needs system-app signing ("Only possible on OpenHarmony / Oniro"), demo on Oniro 6.1 emulator, signed `.hap`.
- [The Missing App][missing] (sentence to native app, verified on emulator), [Hopin][hopin] (atomic service, widget + watch ticket), [Waypoint][waypoint] (accessibility auditor + on-device guide), [Bridge][bridge] (system input method for people with speech impairment), [Guardian][guardian] (on-device scam warnings), [Tiles][tiles] (adaptive launcher-style UI).

## Open questions / could not verify
- Whether an Oniro challenge will run at hackaTUM 2026 or ran at any other autumn-2026 event besides HackYeah.
- HackYeah 2026 2nd place; official results post. Harmoniser's 1st place rests on its author's site. A search snippet gave muddled 1st/2nd claims from another LinkedIn profile (page returned HTTP 999 to WebFetch).
- 1st/2nd order at Hack the North 2026.
- Huawei challenges at Junction, START Hack, HackZurich 2022-2024, TUM.ai Makeathon, ETH events: nothing found (not proof of absence).
- hackaTUM 2021/2023 Huawei winners; 2024/2025 winner projects (not pursued, covered by the hackaTUM-specific worker).
- Judge feedback explaining why a project won: found almost nowhere; "why" above is INFERRED unless it is a published rubric.
- Nothing here says what the hackaTUM 2026 Huawei challenge is.

## Sources
- HackYeah: [rules PDF][hy-rules] · [challenge brief PDF][hy-brief] · [tasks page][hy-tasks] · [polsl][polsl] · [keanuc.net][keanu]
- Devpost: [HTN 2026][htn] · [HackUPC 2022][upc22] · [HackUPC 2025][upc25] · [hackaTUM 2025][ht25dp]
- The remaining links are inline above.

[hy-rules]: https://mudnibfuppwadjkynscc.supabase.co/storage/v1/object/public/task-files/6f0f5e2e-246f-4078-a3f7-1aad9152e9f0/files/f97e834f-d47c-4acf-8228-5d894329ec91.pdf
[hy-brief]: https://mudnibfuppwadjkynscc.supabase.co/storage/v1/object/public/task-files/6f0f5e2e-246f-4078-a3f7-1aad9152e9f0/files/5c37d383-6e2a-4e33-b2f5-77e5436127c7.pdf
[hy-tasks]: https://hackyeah.pl/tasks-prizes
[keanu]: https://keanuc.net/
[harmoniser]: https://github.com/Akshaz7/capsules-harmonyos
[polsl]: https://www.polsl.pl/rau/aktualnosci/76018/sukces-studenta-wydzialu-aei-na-hackyeah-2026/
[sns]: https://github.com/Xp4blos/safe-n-sound-hackyeah2026
[noizy]: https://github.com/Total-Wroclaw/huawei-imagine-whats-next
[fengqun]: https://github.com/Alfiarze/hackyeah-2026-huawei
[jasno]: https://github.com/bsisduck/jasno
[wisp]: https://github.com/BOT-K4CP3R/wisp-gym
[citytour]: https://github.com/Svetoslav47/citytour
[vision]: https://github.com/Junk-debug/vision-assist
[companion]: https://github.com/llllmmmmyyyy/CompanionOS
[fairwear]: https://github.com/presivelab/huawei
[htn]: https://hackthenorth2026.devpost.com/
[jiuwen]: https://github.com/openJiuwen-ai/jiuwenswarm
[omni]: https://github.com/cari-waterloo-rc/OMNI-Live-Build-the-Next-Generation-of-Real-Time-Multimodal-AI
[yiqun]: https://devpost.com/software/project-ki3u7vwhj0x8
[parity-dp]: https://devpost.com/software/parity-8n5zbf
[parity]: https://github.com/KenC2006/htn2026
[goose]: https://devpost.com/software/robot-pickup-helper
[octavius]: https://devpost.com/software/octavius-nkl4x3
[netz]: https://www.netzwoche.ch/news/2020-09-16/huawei-schweiz-fordert-hackzurich-teilnehmer-heraus
[fitfit]: https://devpost.com/software/fit-fit-qfg1t3
[moneycab]: https://www.moneycab.com/?p=1801949
[concrete]: https://devpost.com/software/concrete
[cam]: https://www.huawei.com/uk/news/2022/cambridge-student-hackathon
[carbon]: https://devpost.com/software/carbonsee
[upc22]: https://hackupc-2022.devpost.com/
[upc25]: https://hackupc-2025.devpost.com/project-gallery
[smack]: https://devpost.com/software/smackupc
[softeyes]: https://devpost.com/software/soft-eyes
[liulan]: https://devpost.com/software/lulan
[conquer]: https://devpost.com/software/conquershot
[mlm]: https://devpost.com/software/mlm-vfdnyi
[ht24]: https://hack.tum.de/wp-content/uploads/2024/11/hackatum24_huawei_pitch.pdf
[ht25]: https://hack.tum.de/wp-content/uploads/2025/11/hackaTUM2025_huawei_challenge.pdf
[htch]: https://hack.tum.de/challenges/
[ht25dp]: https://hackatum25.devpost.com/
[htb]: https://dorahacks.io/hackathon/hacktheburgh
[mu25]: https://huawei.agorize.com/en/challenges/2025-munich-tech-arena
[mu25faq]: https://huawei.agorize.com/en/challenges/2025-munich-tech-arena/pages/faqs?lang=en
[mu25res]: https://huawei.agorize.com/en/challenges/2025-munich-tech-arena/pages/final-results?lang=en
[mu26topic]: https://huawei.agorize.com/en/challenges/2026-munich-tech-arena/pages/topic-description?lang=en
[mu26rules]: https://huawei.agorize.com/en/challenges/2026-munich-tech-arena/agreements?lang=en
[fi]: https://huawei.agorize.com/en/challenges/2026-finland-tech-arena
[fi-topic]: https://huawei.agorize.com/en/challenges/2026-finland-tech-arena/pages/topic-description?lang=en
[nu25]: https://techarena-nuremberg.hackathon.com/
[vcwsa]: https://www.vcwsa.de/en/2025/11/23/2025-huawei-nuernberg-tech-arena/index.html
[ucd]: https://www.ucd.ie/cs/news/ucdcomputersciencestudentwinshuaweitecharena2025/
[crt]: https://www.crt-ai.ie/huawei-ireland-tech-arena-2025
[sr]: https://www.siliconrepublic.com/machines/how-huaweis-tech-arena-2026-aims-to-develop-irelands-ai-talent
[hdc22]: https://huaweicloud.com/eu/news/20230307094356416.html
[hdc23]: https://huaweicloud.com/eu/news/20231120110103802.html
[nus]: https://www.comp.nus.edu.sg/news/2022-first-place-huawei-hackathon
[bicocca]: https://www.disco.unimib.it/en/news/chear-project-wins-huawei-challenge-hack4innovation-bicocca
[ict]: https://www.huawei.com/eu/news/2026/europe-ict-competition
[hos21]: https://www.hackathon.com/event/harmonyos-hackathon-615b230be81894002d3f8a76
[fp]: https://frankplus.github.io/
[htws]: https://hack.tum.de/workshops/
[onirodev]: https://github.com/onirodeveloper
[starter]: https://github.com/Akshaz7/capsules-harmonyos/blob/HEAD/hackathon-resources/README.md
[starter-agents]: https://github.com/Akshaz7/capsules-harmonyos/blob/HEAD/AGENTS.md
[emu]: https://github.com/Akshaz7/capsules-harmonyos/blob/HEAD/hackathon-resources/emulator-capability-comparison.md
[syz]: https://github.com/syzygypl/hackyeah2026/blob/HEAD/docs/tasks/imagine-whats-next.txt
[oniroagent]: https://github.com/sgol13/hackyeah2026
[missing]: https://github.com/Froxyy-dev/Lockedin-Huawei
[hopin]: https://github.com/Solvro/mobile-hopin
[waypoint]: https://github.com/SzymonTyburczy/WayPointHuwawei
[bridge]: https://github.com/rafalohaki/harmonyy
[guardian]: https://github.com/jgeb28/hackyeah2026
[tiles]: https://github.com/JustAnotherDevv/tiles-hackyeah-2026
