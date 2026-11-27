# Huawei at hackaTUM (researched 2026-11-27)

Labels: VERIFIED = the linked source says so. INFERRED = my reasoning. UNKNOWN = not found.

## Key findings

1. **VERIFIED:** Huawei is a 2026 sponsor. Its logo is under "2026 Sponsors" on [hack.tum.de](https://hack.tum.de/) ([logo file](https://hack.tum.de/wp-content/uploads/2026/11/Artboard-1-1024x319.png), checked by viewing the image; the file name does not say Huawei).
2. **UNKNOWN:** the 2026 Huawei challenge (title, text, stack, prize, judges). The [FAQ](https://hack.tum.de/faq/) says challenges are announced at the opening ceremony on Friday (today). Challenge presentations are listed for 20:15-21:15.
3. **Trap:** [hack.tum.de/challenges](https://hack.tum.de/challenges/) still shows the **2025** challenge ("Wrist Intelligence for Training and Life", slides named `hackaTUM2025_...`). Do not prepare as if it were 2026.
4. **VERIFIED:** Huawei had a challenge in 2022 (OpenStreetMap game + ML), 2024 (systems-security CTF) and 2025 (AI sport/health smartwatch app). No Huawei prize in 2021 or 2023.
5. The three challenge types are very different, so the 2026 topic cannot be predicted from history (INFERRED).
6. 2025 winners: **Pulse** (CPR coach, on-device decision tree trained on self-collected watch data) and **TUMAIgotchi** (GenAI health pet, AWS Bedrock). **GoldenRep** reports 3rd place.
7. 2024 winners: **-13k Pierdut Lift John Nash** (self-reports 1st) and **Chill Guys / Chill Engine**.
8. 2022 winners: **ConquerShot** and **Inspect** (Vision Transformer, reports 99.2 validation accuracy).
9. INFERRED pattern: winners did the sponsor's concrete technical core well (own model on the sponsor's data or device, working demo on the sponsor's platform).
10. 2025 hardware was limited: **12 watches**, first come, first served. Get to any hardware desk early.
11. 2025 stack: HarmonyOS/OpenHarmony, ArkTS, DevEco Studio / Oniro tooling, Huawei Watch 5. 2024 was run by **Huawei Munich Research Center**.
12. Prize contents for every year: **UNKNOWN** (Devpost lists only "non-cash prizes").
13. Event: 27-29 Nov 2026, Garching, team size 2-4, 11 tracks ([FAQ](https://hack.tum.de/faq/)).

## 1. What is the 2026 Huawei challenge?

### Takeaway
Huawei sponsors 2026, but nothing about its challenge was public on the pages checked on 2026-11-27.

### Cited Findings
- VERIFIED: "hackaTUM 2026 will take place on November 27-29 on-site in Garching"; 11 tracks from partners; challenges announced at the opening ceremony; teams of 2-4, registered during the event; no fees; no travel reimbursement. — [FAQ](https://hack.tum.de/faq/)
- VERIFIED: Schedule. Fri: check-in 15:00-17:00, opening 17:00-18:30, challenge presentations 20:15-21:15, team building after. Sat: project registration deadline 10:00. Sun: submission deadline 10:00, project pitches 10:15-12:30, finals and awards 14:00-16:30. Listed Saturday workshops shown on the page: Jane Street 10:30, CHECK24 14:00, one slot at 17:00 "to be announced" (no Huawei workshop listed when checked). — [hack.tum.de](https://hack.tum.de/) (read through the fetch helper)
- VERIFIED: 17 logos under "2026 Sponsors", including Huawei, Jane Street, Rohde & Schwarz, CHECK24, IMC, Siemens, JetBrains, City of Munich, avelios, Optiver, Reply, SIXT, Quantco, Interhyp, REONIC, manex, AWS Builder Center. No tiers visible in the page text. — [hack.tum.de](https://hack.tum.de/)
- VERIFIED: `hackatum26.devpost.com` returned 403 to the headless fetch (not readable). — [URL](https://hackatum26.devpost.com/)

### Inferences
- 17 sponsors against 11 tracks means some sponsors run no challenge. Huawei has had a challenge each time it appears in a Devpost prize list (2022, 2024, 2025), so a 2026 challenge is likely, not confirmed.
- Signals from Huawei challenges elsewhere in autumn 2026 (different events, not hackaTUM):
  - HackYeah 2026 (Oct): native HarmonyOS/OpenHarmony ArkTS app. Themes "Intelligent Experiences / Spatial Experiences / Human-Centric Technology"; API 20+; public repo, reproducible install, demo recording, AI-workflow documentation ([team scaffold](https://github.com/carrotly-technologies-2026/huawei-hackyeah-2026)). A team's "For the jury" table uses Originality, Usefulness, Technical execution, Platform capabilities, Demo, Reproducibility ([FairWear](https://github.com/presivelab/huawei)). The linked official [challenge statement](https://github.com/onirodeveloper/hackyeah2026-challenge/blob/main/hackathon_challenge.md) returned 404 via the GitHub API.
  - Hack the North 2026 (Sep): "openJiuwen Multi-Agent Challenge"; a self-described winner, [Parity](https://github.com/KenC2006/htn2026), is an agent swarm for code migration with deterministic verification.
  - So the plausible 2026 directions are HarmonyOS/Oniro apps, agents (openJiuwen), or a Munich-research systems challenge. This is speculation; confirm at 20:15.

### Gaps
- 2026 title, text, constraints, devices, prize, judges, workshop slot: UNKNOWN. LinkedIn/Instagram returned auth wall / 404 / "profile isn't available".

## 2. Which past years had a Huawei challenge, and what was it?

### Takeaway
2022, 2024, 2025: yes. 2021, 2023: no. 2016-2020: no trace found.

### Cited Findings
**Coverage by year**
- 2021: no Huawei in the [Devpost prize list](https://hackatum21.devpost.com/) or the [archived challenge page](https://web.archive.org/web/20211123035645/https://hack.tum.de/challenges/). 427 participants.
- 2023: no Huawei in the [Devpost prize list](https://hackatum23.devpost.com/). 642 participants.
- 2016-2020: the string "Huawei" does not occur on the past-projects pages ([2016](https://hack.tum.de/past-events/events-2016/2016-projects/), [2017](https://hack.tum.de/past-events/events-2017/2017-projects/), [2018](https://hack.tum.de/past-events/events-2018/2018-projects/), [2019](https://hack.tum.de/past-events/events-2019/2019-projects/), [2020](https://hack.tum.de/past-events/events-2020/2020-projects/)). Sponsor lists for those years were not checked.

**2022: "Open Digital Earth Reconstruction"**
- Text: build a mobile game in which users fix OpenStreetMap data issues by photographing the feature; an automatic system verifies and fixes it. Sponsor gave OSM data, the issues to fix, and a training picture set. Two parts: (1) app design and gamification, where "innovation and user experience are key points"; (2) ML verification model, where "technical quality and performance are the key points". — [archived challenge page](https://web.archive.org/web/20221206040341/https://hack.tum.de/challenges/)
- Slides frame it around Huawei Mobile Services and "an open digital earth using machine learning and gamification". — [2022 slides (Wayback)](https://web.archive.org/web/2025id_/https://hack.tum.de/wp-content/uploads/2022/11/hackatum_huawei_pitch_22.pdf)
- Devpost: Huawei, 2 winners; judges listed as Huawei include Erkin Türköz, Daniel Matos, Ana Avelar, Fernando Ropero. 597 participants. — [hackatum22](https://web.archive.org/web/20260512040404/https://hackatum22.devpost.com/)

**2024: "Fortified on all fronts" (Huawei Munich Research Center, "Towards a Trustworthy Digital World")**
- Text: "a combination of smaller problems from multiple aspects of OS Security and Engineering", pick the area your team wants; "binary and data analysis, over architectural research and emulator repurposing, to security enhanced code generation". — [archived challenge page](https://web.archive.org/web/20241122181413/https://hack.tum.de/challenges/)
- Slides: binary analysis of an unknown driver; optimizing compiler for a security-enhanced ISA; hidden features in an emulated TEE; "CTF-like". Grading: weighted puzzle grades (static points by solve count, dynamic points by speed or program performance) **plus manual grading of strategy, implementation and presentation**. 30-minute sponsor presentation. — [2024 slides](https://hack.tum.de/wp-content/uploads/2024/11/hackatum24_huawei_pitch.pdf)
- Devpost: Huawei, 2 winners. 668 participants. — [hackatum24](https://web.archive.org/web/20250610013317/https://hackatum24.devpost.com/)

**2025: "Wrist Intelligence for Training and Life"**
- Text: turn a smartwatch into an "AI-powered sport and health companion"; use AI meaningfully (data analysis, language, coaching, rapid feedback); real users (athletes, runners, cyclists, gym users, recovery, chronic conditions, disabilities); one concrete problem; use sensors, GPS, haptics, notifications, gestures, voice. AI may run on watch, phone or cloud "as long as the smartwatch remains the core". — [challenge page](https://hack.tum.de/challenges/)
- Slides: Huawei presented as an open-source supporter (OpenHarmony, Eclipse/Oniro); "Build and prototype on your laptop, test and refine on real device"; "Only 12 watches available", first come first served; Watch 5 named as "the first OpenHarmony-based device available in Europe"; presentations Fri 20:15 and 20:45, workshop Sat 10:00-11:00; "Build something you'd actually wear." No judging criteria or prize in the extracted text. — [2025 slides](https://hack.tum.de/wp-content/uploads/2025/11/hackaTUM2025_huawei_challenge.pdf)
- Devpost: Huawei, 2 winners; Huawei listed among judges: Pawel Mandes (list truncated in my extract). 757 participants. — [hackatum25](https://web.archive.org/web/20251128072037/https://hackatum25.devpost.com/)

### Inferences
- Huawei's owning team seems to differ by year (mobile/maps, security research lab, OpenHarmony/open source), which explains the very different topics.

### Gaps
- Whether 2022 and 2025 had written judging criteria beyond the above: UNKNOWN.

## 3. Who won, what did they build, why?

### Takeaway
All six Devpost Huawei winners were confirmed from the "WINNER Huawei" tag on each project page. No official jury reasoning was found.

### Cited Findings
**2025** (project gallery: 241 submissions)
- **Pulse** ([Devpost](https://devpost.com/software/huawei-oxc57d); Carlo Lubeseder, Attila Ersin, Pascal Weidner, Linus Richter): standalone watch CPR coach. 110 BPM vibration metronome, voice corrections ("Push Faster", "Release Chest Fully"), round-screen UI. ArkTS/ArkUI, OpenHarmony, DevEco, Oniro, Watch 5. Custom decision tree trained on data they collected on the watch, run on-device; 50 Hz sensor processing; calibration to detect leaning/recoil. A later update says it was released on Huawei AppGallery ([update](https://devpost.com/software/huawei-oxc57d/updates/807975)). Also featured among winning teams on the [hackaTUM homepage](https://hack.tum.de/).
- **TUMAIgotchi**, team CoolGroup ([Devpost](https://devpost.com/software/coolgroup), [GitHub](https://github.com/Merakulax/CoolGroup); Sören Rademacher, Andrii Olkhovych, Jakob Liebig, David Furtner): generative companion creature whose state mirrors sleep, stress, training load. ArkTS via Oniro, AWS Bedrock agents, SageMaker, DynamoDB, Terraform. Planned split: watch / phone bridge / cloud, with shared contracts and parallel developer streams ([team roles](https://github.com/Merakulax/CoolGroup/blob/main/docs/TEAM_ROLES.md)). Reported difficulties: Huawei's strict handling of medical data (access hurdles), rendering AI visuals on the watch. README labels it Huawei + Reply; Devpost shows only the Huawei win.
- **GoldenRep**, reports 3rd place ([GitHub](https://github.com/Fangoling/GoldenRep), [demo](https://youtu.be/kBMS_RdcD9M)): record one perfect rep, compare later reps in real time (accelerometer, rotation vector, heart rate at 20 ms; `@ohos.sensor`, `@ohos.vibrator`), zero-touch, local rules on watch plus OpenAI API for a coaching tip. A LinkedIn search snippet mentions Dynamic Time Warping and thanks Huawei for hardware ([profile](https://www.linkedin.com/in/fangxingliu/), snippet only, page behind auth wall). A second team member's snippet says 3rd place was called on stage ([profile](https://www.linkedin.com/in/jennifer-wagner-178871230/), snippet only).

**2024** (gallery: 210 submissions)
- **-13k Pierdut Lift John Nash** ([Devpost](https://devpost.com/software/13k-pierdut-lift-john-nash), [GitHub](https://github.com/solo-uhhhh/HackaTUM2024); Serban Ionescu, Solomon Stefan, Alexandru Carp): C, Python, gdb, Ghidra. Repo holds `8plus8.py`, `bytecode_translator.py`, `keystore.py`, driver/PC code zip. One member's [GitHub profile](https://github.com/alexandruCarp) lists "🥇 HackaTUM — Huawei CTF". Devpost write-up is a few lines.
- **Chill Guys / Chill Engine** ([Devpost](https://devpost.com/software/chill-guys-chill-engine)): linked repo `markbravo0312/huawei` is not accessible (404).
- Not a winner badge but relevant: [herohade/HackaTum2024](https://github.com/herohade/HackaTum2024), a C-like-language compiler built for the Huawei CTF.

**2022** (gallery: 193 submissions)
- **ConquerShot** ([Devpost](https://devpost.com/software/conquershot), [backend](https://github.com/marzi333/conquerShot-backend), [frontend](https://github.com/marzi333/conquerShot-frontend); Johannes Getzner, Mariz Awad, Melanie Maier, Zhuoling Li): territory-conquest map game (React, Leaflet, Flask); two ResNet-18 classifiers fine-tuned on sponsor data plus MS-COCO negatives, about 94.4% accuracy. They note using the sponsor's Discord channel for contact with advisors.
- **Inspect: collect data while solving detective riddles** ([Devpost](https://devpost.com/software/mlm-vfdnyi), [app](https://github.com/HackaTUM22/Inspect), [model](https://github.com/HackaTUM22/ML-IMG-classifier)): Cluedo-style story game; fine-tuned Vision Transformer (99.2 validation accuracy per README, hosted demo on Hugging Face); Flutter app on Huawei phones; Flask backend with task assignment and image integrity checks; generated avatars.
- LinkedIn search snippets report a first place in the 2022 Huawei challenge, "#1 out of 16" teams ([profile](https://www.linkedin.com/in/mauroleidi/); similar claim on [another profile](https://www.linkedin.com/in/gioele-monopoli/)). Snippet only.
- Non-winners: [Fix your hood](https://devpost.com/software/huawei-hackatum2022) (Flutter, Django, TensorFlow CNNs on Azure, no winner tag); [Pokemon Geo](https://github.com/Pokemon-Geo/pokemon_geo) (Flutter, Flask, PyTorch).

### Inferences
- Inspect is probably the 2022 first place: the HF handle in its README (`ogimgio`) appears to match one of the LinkedIn claimants. Not confirmed.
- Chill Guys is probably 2024 second place, given the other team's 🥇.
- Order between Pulse and TUMAIgotchi: UNKNOWN. Two Devpost winner slots but a third team "placed 3rd", so Huawei probably announces places 1-3 while Devpost tags two.
- Likely reasons (mine, not the jury's): Pulse = life-saving single use case, own on-device ML with own data, fully watch-centred, native stack. TUMAIgotchi = memorable demo concept, deep agentic backend. GoldenRep = real-time sensor feedback on a clear problem. 2022 winners = strong measured model plus an original game concept, matching the two stated grading axes. 2024 = solve score first, then explain strategy.

### Gaps
- Jury statements, scores, prize items: UNKNOWN for all years.
- Number of Huawei teams in 2024/2025: UNKNOWN.

## 4. Patterns, approaches, popularity, complaints

### Takeaway
Reward goes to real use of what the sponsor hands out (data, device, puzzles) and a demo that works; write-up polish is clearly not decisive in the CTF format.

### Cited Findings
- Stated criteria: 2022 UX/innovation and ML quality ([challenge page](https://web.archive.org/web/20221206040341/https://hack.tum.de/challenges/)); 2024 puzzle scores plus manual grading of strategy, implementation, presentation ([slides](https://hack.tum.de/wp-content/uploads/2024/11/hackatum24_huawei_pitch.pdf)); 2025 "real-world use", watch as core ([slides](https://hack.tum.de/wp-content/uploads/2025/11/hackaTUM2025_huawei_challenge.pdf)).
- Friction reported: medical-data access restrictions and watch rendering limits ([TUMAIgotchi](https://devpost.com/software/coolgroup)); noisy accelerometer data and gravity drift ([Pulse](https://devpost.com/software/huawei-oxc57d)); CoolGroup's plan lists DevEco Studio on Windows for the watch developer ([README](https://github.com/Merakulax/CoolGroup)).
- Popularity: one data point, 16 teams in 2022 (snippet, above).

### Inferences
- Preparation worth doing before 20:15 (cheap, covers the likely cases): install DevEco Studio on a Windows or macOS machine and create a Huawei developer account (account checks can take time; verify); run a phone and wearable emulator; skim ArkTS (TypeScript-like, suits the reader); have Ghidra/gdb ready in case of a repeat systems challenge; be ready to train a small model quickly.
- Talk to the Huawei mentors Friday night and at any Saturday workshop; ask for judging weights and hardware.
- Ship on the sponsor's platform, put the AI where it is demonstrably needed, prepare a live demo with a fallback video, and state what is real versus simulated.

### Gaps
- No participant complaints about Huawei organisation, prizes or devices found beyond the technical notes above.

## Sources
- https://hack.tum.de/ , https://hack.tum.de/faq/ , https://hack.tum.de/challenges/
- https://hack.tum.de/wp-content/uploads/2025/11/hackaTUM2025_huawei_challenge.pdf
- https://hack.tum.de/wp-content/uploads/2024/11/hackatum24_huawei_pitch.pdf
- https://web.archive.org/web/2025id_/https://hack.tum.de/wp-content/uploads/2022/11/hackatum_huawei_pitch_22.pdf
- https://web.archive.org/web/20211123035645/https://hack.tum.de/challenges/
- https://web.archive.org/web/20221206040341/https://hack.tum.de/challenges/
- https://web.archive.org/web/20241122181413/https://hack.tum.de/challenges/
- https://hackatum21.devpost.com/ , https://hackatum23.devpost.com/
- https://web.archive.org/web/20260512040404/https://hackatum22.devpost.com/
- https://web.archive.org/web/20250610013317/https://hackatum24.devpost.com/
- https://web.archive.org/web/20251128072037/https://hackatum25.devpost.com/
- https://hackatum22.devpost.com/project-gallery , https://hackatum24.devpost.com/project-gallery , https://hackatum25.devpost.com/project-gallery
- https://devpost.com/software/huawei-oxc57d , https://devpost.com/software/coolgroup , https://devpost.com/software/13k-pierdut-lift-john-nash , https://devpost.com/software/chill-guys-chill-engine , https://devpost.com/software/conquershot , https://devpost.com/software/mlm-vfdnyi , https://devpost.com/software/huawei-hackatum2022
- https://github.com/Merakulax/CoolGroup , https://github.com/Fangoling/GoldenRep , https://github.com/solo-uhhhh/HackaTUM2024 , https://github.com/alexandruCarp , https://github.com/herohade/HackaTum2024 , https://github.com/HackaTUM22/Inspect , https://github.com/HackaTUM22/ML-IMG-classifier , https://github.com/marzi333/conquerShot-backend , https://github.com/Pokemon-Geo/pokemon_geo
- https://github.com/presivelab/huawei , https://github.com/carrotly-technologies-2026/huawei-hackyeah-2026 , https://github.com/KenC2006/htn2026
- LinkedIn (search snippets only): https://www.linkedin.com/in/fangxingliu/ , https://www.linkedin.com/in/jennifer-wagner-178871230/ , https://www.linkedin.com/in/mauroleidi/ , https://www.linkedin.com/in/gioele-monopoli/

## Open questions / could not verify
- 2026 Huawei challenge text, stack, devices, prize, judges, judging weights, workshop time.
- Prize contents in 2022, 2024, 2025.
- Official ranking order within each year; jury reasoning.
- Huawei sponsorship (without a challenge) in 2016-2020, 2021 or 2023.
- Team counts per Huawei track in 2024/2025.
- Pages not readable: LinkedIn and Instagram (auth wall / 404 / unavailable), hackatum26 Devpost (403), `markbravo0312/huawei` (404). The FAQ's acceptance-notification date still says 2025, so parts of the 2026 site may be stale.
