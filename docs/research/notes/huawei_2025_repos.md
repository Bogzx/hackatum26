# hackaTUM 2025 Huawei track: how the teams built on the watch

Researched 2026-11-27 by r-huawei-mrc (task 2). Method: Devpost gallery (Playwright), individual Devpost project pages,
GitHub READMEs/config/commit history via `gh` (read-only). No clones. No live hackathon data.

## Key findings
1. The 2025 Huawei track had hackaTUM's Huawei sponsor prize. Devpost project pages with a `WINNER Huawei` tag are
   **Pulse** (huawei-oxc57d, 4 members) and **TUMAIgotchi** (coolgroup, 4 members). Pulse's own page says it is a
   winner in the Huawei prize; TUMAIgotchi's page says the same.
2. Golden Rep (Fangoling/GoldenRep, Devpost `always-watching-you`) README says **3rd place, Huawei Track @ HackaTUM 2025**.
3. Stack seen across the Huawei-tagged entries: **ArkTS on HarmonyOS/OpenHarmony** with **DevEco Studio**, and
   usually **Oniro** in the Devpost "Built With" tags. Watch targets are **Huawei Watch 5** (Pulse, Golden Rep).
4. Build config in the public repos: `targetSdkVersion` / `compatibleSdkVersion` **5.1.0(18)** (API 18),
   `runtimeOS: HarmonyOS`, `deviceTypes: ["phone","wearable"]` (GoldenRep, Watch.ai). Watch.ai also uses the same API 18 setup.
5. Sensors used by the watch-side code: `@ohos.sensor` accelerometer and rotation vector at about 20 ms (GoldenRep),
   about 50 Hz raw accelerometer (Pulse, claimed on Devpost), plus heart rate. Haptics via `@ohos.vibrator` (GoldenRep).
6. Cloud/AI pattern in the winners and near-winners: watch does the time-critical part on-device in ArkTS (rep counting,
   form checks, fall detection, zero-latency feedback). Heavier reasoning goes to a REST LLM endpoint (OpenAI in GoldenRep,
   AWS Bedrock in TUMAIgotchi, a Llama 3 model on DigitalOcean Gradient in HuaweiAI). Pulse says its decision tree runs on-device.
7. Real watch vs emulator: Pulse says it collected its own training data "directly with the Huawei Watch 5" and runs the
   model on device. Watch.ai could not get volunteers for a 2 h run, so it **used mock data for the AI responses**.
   GoldenRep's commit history shows device-side work but nothing that proves emulator-only use. UNKNOWN for most teams.
8. Common blocker mentioned by teams (Devpost text, VERIFIED): TUMAIgotchi found Huawei's handling of medical data made
   identification and access hard. HuaweiAI lists microphone permissions and manual file access as ArkTS pain points.
   Watch.ai had trouble with persistent storage and HTTP posts from the watch to its server.
9. Repos: GoldenRep and Watch.ai are public on GitHub. Pulse and TUMAIgotchi have **no GitHub link on their Devpost
   pages**, so I could not inspect their code. HuaweiAI's linked repo (`hlee18lee46/huaweiai`) did not resolve via `gh`.
10. Commit history of GoldenRep: first commit 2025-11-21, last 2025-11-25. Its last two commits replaced a hardcoded API
    URL, key and model with `AppConfig`. That means a key was hardcoded in earlier history. Check for this before
    copying anything from the repo.
11. Not a watch project, so ignored for watch intel: ClarityPilot (Kotlin/Android, "Huawei Challenge" tag on Devpost, not
    verified as a winner).

## Project list (hackatum25.devpost.com project gallery, 241 submissions over 11 pages)

Huawei-related entries found by gallery text and project pages. "WINNER Huawei" is only shown on the Pulse and TUMAIgotchi pages.

| Project | Devpost | Watch/stack (from Devpost + repo) | Huawei prize status |
|---|---|---|---|
| Pulse | devpost.com/software/huawei-oxc57d | CPR coach. ArkTS, OpenHarmony, Deveco Studio, Oniro, Huawei Watch 5. On-device decision tree trained on own data. Published to AppGallery later (update 4 months). No GitHub link on Devpost. | WINNER Huawei (VERIFIED from page) |
| TUMAIgotchi | devpost.com/software/coolgroup | Generative AI companion. ArkTS, Oniro, Deveco, HarmonyOS. Backend: AWS Bedrock (agents), DynamoDB, SageMaker, Terraform, Python. GitHub link not on Devpost page. | WINNER Huawei (VERIFIED from page) |
| Golden Rep | devpost.com/software/always-watching-you; github.com/Fangoling/GoldenRep | Weightlifting coach. TypeScript + ArkTS, `@ohos.sensor`, `@ohos.vibrator`. Local rep counting, DTW, LLM via OpenAI REST. Huawei Watch 5, Oniro, OpenHarmony SDK. | 3rd place, Huawei Track (repo README, VERIFIED) |
| Watch.ai | devpost.com/software/watch-ai; github.com/kubajura3/Watch.ai | Heart-zone predictor for running. ArkTS (Watch app) + Python FastAPI server that tunes Kalman filter parameters. Repo description: "Project for Huawei challenge at hackaTUM-2025". | Prize not shown on Devpost (UNKNOWN) |
| HuaweiAI | devpost.com/software/huaweiai-omv0wk | Fall detection + HR streaming. HarmonyOS, ArkTS, Python Flask on Vultr (Docker), MongoDB Atlas, Llama-3.8 on DigitalOcean Gradient, ReportLab PDFs, email alerts. Repo `hlee18lee46/huaweiai` (not resolvable). | Prize not shown (UNKNOWN) |
| Bavariance Huawei | devpost.com/software/bavariance-huawei | Devpost text is "For huawei"; no description or stack. | Huawei-named, prize UNKNOWN |
| Healthy Watch | devpost.com/software/healthy-watch | "Smart watches that are your Training companion". No stack on page. | UNKNOWN |
| ClarityPilot | devpost.com/software/claritypilot; github.com/FlockiiX/ClarityPilot | Android (Kotlin) widget and backend, not a watch app. | UNKNOWN |

## Summary: fastest proven path to an app on the watch (INFERRED from the repos)
1. Install DevEco Studio and Oniro/OpenHarmony tooling (Devpost tags for Pulse, TUMAIgotchi, Golden Rep and Watch.ai
   list ArkTS/OpenHarmony/Oniro/DevEco; HuaweiAI lists HarmonyOS and ArkTS but not Oniro).
2. Create a project on API 18 (`5.1.0(18)`), runtimeOS HarmonyOS, deviceTypes `phone` + `wearable`, as in GoldenRep
   and Watch.ai's `build-profile.json5` and `module.json5`.
3. Request sensor permissions in `module.json5` (`ohos.permission.ACCELEROMETER`, heart rate). Golden Rep's `requestPermissions`
   list shows the pattern.
4. Use `@ohos.sensor` for the watch-side signal. Keep rep counting or thresholds on the watch.
5. Put LLM/AI calls behind a small REST backend or a direct HTTP call from ArkTS. Watch.ai and HuaweiAI used Flask or FastAPI.
6. Keep an emulator or a mock data path, since data collection with a real watch and volunteers took too long for Watch.ai.

## Common blockers (VERIFIED from Devpost/READMEs unless marked)
- Watch permissions and microphone access (HuaweiAI).
- Storage and HTTP from the watch (Watch.ai).
- Medical-data identification and access rules (TUMAIgotchi).
- Limited watch-side UI and rendering space (TUMAIgotchi, Golden Rep).
- Sensor noise and gravity drift in recoil and rep detection (Pulse).
- Hardcoded secrets in the repo history (GoldenRep commit messages; INFERRED that it was a risk).

## What the two winners did differently (INFERRED, weak evidence)
- Pulse: built a custom ML model trained on its own sensor dataset from the Huawei Watch 5. Runs on device. Shipped
  to AppGallery. This is the only entry with a real-hardware data-collection story.
- TUMAIgotchi: put a multi-agent generative AI layer on top of biometric data and turned health data into an emotional
  companion. Used AWS Bedrock plus a generative visual pipeline. Its page emphasises the product story over the sensor stack.
- Caveat: no repo for either winner was readable, so this is from Devpost text only. Golden Rep (3rd) did the most
  verifiable on-device work (sensor fusion, DTW, haptics) and is the best public code to read.

## Sources
- Devpost gallery, 2025: https://hackatum25.devpost.com/project-gallery (pages 1-11, incl. https://hackatum25.devpost.com/project-gallery?page=10)
- Pulse: https://devpost.com/software/huawei-oxc57d
- TUMAIgotchi: https://devpost.com/software/coolgroup
- Golden Rep (Devpost): https://devpost.com/software/always-watching-you
- Golden Rep (repo): https://github.com/Fangoling/GoldenRep
- Watch.ai (Devpost): https://devpost.com/software/watch-ai
- Watch.ai (repo): https://github.com/kubajura3/Watch.ai
- HuaweiAI (Devpost): https://devpost.com/software/huaweiai-omv0wk
- Bavariance Huawei: https://devpost.com/software/bavariance-huawei
- Healthy Watch: https://devpost.com/software/healthy-watch
- ClarityPilot (Devpost): https://devpost.com/software/claritypilot
- ClarityPilot (repo): https://github.com/FlockiiX/ClarityPilot

## Open questions / could not verify
- Pulse and TUMAIgotchi source code: no GitHub link on their Devpost pages. `gh search repos` found nothing for "TUMAIgotchi", "Pulse CPR HarmonyOS" or "CoolGroup". Ask the teams or check the Devpost "GitHub Repo" button manually.
- HuaweiAI repo `hlee18lee46/huaweiai` did not resolve via `gh` (private, renamed or deleted).
- Prize status for Watch.ai, HuaweiAI, Bavariance Huawei, Healthy Watch: not shown on their pages. The Huawei challenge winners list was not on the gallery page.
- Whether any team ran on a physical watch vs emulator (only Pulse's dataset claim and Watch.ai's mock data are explicit).
- Exact DevEco Studio version and Oniro release used: not stated in any repo or page read.
- Gallery pages 2-11 were only read for titles and taglines. Non-watch projects were not opened.
- I did not read the hackatum25 rules page or the Huawei challenge brief (out of scope for this task).
