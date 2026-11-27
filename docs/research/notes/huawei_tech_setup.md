# Huawei technology primer for hackaTUM 2026 (36-hour hackathon, Linux Debian 13 / macOS)

Researched 2026-11-27. VERIFIED = the cited source says so (not run on our machines). INFERRED = reasoning.
UNKNOWN = not found. Nothing was installed or executed.

## Key findings
1. VERIFIED: Huawei's **hackaTUM 2025** challenge was a smartwatch app, "Wrist Intelligence for Training and Life" (AI sport/health companion, watch must stay the core), with only **12 development watches**, first come first served ([2025 PDF](https://hack.tum.de/wp-content/uploads/2025/11/hackaTUM2025_huawei_challenge.pdf)). hack.tum.de/challenges still showed 2025 challenges on 2026-11-27. It is not the 2026 brief.
2. VERIFIED: hackaTUM 2026 is 27-29 Nov, and a Huawei logo file was uploaded to hack.tum.de on 2026-11-26 ([home](https://hack.tum.de/), [media API](https://hack.tum.de/wp-json/wp/v2/media?search=huawei)). INFERRED: Huawei sponsors again. The 2026 challenge is UNKNOWN. HarmonyOS / OpenHarmony / Oniro is the stack to prepare first.
3. VERIFIED: Linux has no previewer in community DevEco Studio builds, but HarmonyOS **Command Line Tools 26.0.0 for Linux include the emulator** (needs KVM, OpenGL 4.1) ([oniro-app](https://www.npmjs.com/package/@oniroproject/oniro-app)). macOS with DevEco Studio is the easy path; **get one teammate on a Mac or Windows**.
4. VERIFIED: the download needs a HUAWEI ID login ([docs](https://developer.huawei.com/consumer/en/doc/harmonyos-guides/ide-software-install)); developer identity verification takes **1-2 working days** with ID/passport + bank document ([docs](https://developer.huawei.com/consumer/en/doc/start/ibca-0000001062388135)). INFERRED: started today (Friday), it may not clear before Sunday. A teammate with an already verified account is very valuable.
5. VERIFIED risk, **sources conflict**: official docs limit CLI emulator-image download and preconfigured emulators to the Chinese mainland ([CLI docs](https://developer.huawei.com/consumer/en/doc/harmonyos-guides/ide-emulator-command-line), [create docs](https://developer.huawei.com/consumer/en/doc/harmonyos-guides/ide-emulator-create)), and an Aug 2026 project saw no download outside China ([PR](https://github.com/software-mansion/argent/pull/767)). The SDL wiki says the same **"except for smartwatch emulators"** ([wiki](https://wiki.libsdl.org/SDL3/README-harmonyos)); Linux tooling says download works. Test the wearable image today.
6. VERIFIED: an account-free route exists: `npm i -g @oniroproject/oniro-app`, then public OpenHarmony SDK + emulator ([oniro-app](https://www.npmjs.com/package/@oniroproject/oniro-app)). Updated 2026-11-26.
7. VERIFIED: wearables deploy over **Wi-Fi debugging only**, and real devices need a signed HAP ([run on device](https://developer.huawei.com/consumer/en/doc/harmonyos-guides/ide-run-device)). Venue Wi-Fi client isolation could block this (INFERRED): bring a phone hotspot or travel router.
8. VERIFIED: do not plan on Huawei's on-device AI in Germany: Core Speech Kit and Agent Framework Kit are China-mainland only and not for watches ([speech](https://developer.huawei.com/consumer/en/doc/harmonyos-guides/core-speech-introduction), [agent](https://developer.huawei.com/consumer/en/doc/harmonyos-guides/hmaf-introduction)). **MindSpore Lite works on wearables (CPU only)** ([docs](https://developer.huawei.com/consumer/en/doc/harmonyos-guides/mindspore-lite-kit-introduction)).
9. INFERRED best architecture: ArkTS/ArkUI watch app → HTTPS → our Python/TypeScript agent backend (any LLM provider; Huawei MaaS only with organiser-issued keys).
10. VERIFIED: **do not count on Huawei Cloud MaaS with a personal account.** Its agreement (updated 2026-09-16): "If your registration location is outside of Hong Kong (China), this Platform only serves enterprise users" ([agreement §2.1.3](https://www.huaweicloud.com/intl/en-us/declaration-sg/maas.html)). The API is OpenAI-compatible (`https://api-ap-southeast-1.modelarts-maas.com/v2/chat/completions`, [quick start](https://support.huaweicloud.com/intl/en-us/qs-maas/qs-maas-0001.html)); use it only if Huawei hands out keys.

## 1. Last year's challenge (best available signal)
- VERIFIED ([PDF](https://hack.tum.de/wp-content/uploads/2025/11/hackaTUM2025_huawei_challenge.pdf)): example areas: performance/competition prep, runners/cyclists/gym, recovery/chronic conditions/disabilities, overtraining/sleep/rehab. "Build and prototype on your laptop, test and refine on real device". The deck leads with Huawei's open-source work, OpenHarmony and the Eclipse (Oniro) collaboration, and calls Watch 5 the first OpenHarmony-based device available in Europe. Friday presentation 20:15-21:15, Saturday workshop 10:00-11:00.
- VERIFIED ([challenges](https://hack.tum.de/challenges/)): "Use GPS, motion and heart-rate sensors, other biosensors, notifications, haptics, gestures, or voice"; AI may run on watch, paired phone or cloud.
- VERIFIED ([workshops](https://hack.tum.de/workshops/)): workshop "Getting Started with HarmonyOS NEXT / OpenHarmony / Oniro Wearable Apps" (tooling, ArkTS/ArkUI, wrist design, sensors).
- VERIFIED (media API above): earlier Huawei pitch PDFs exist for [2024](https://hack.tum.de/wp-content/uploads/2024/11/hackatum24_huawei_pitch.pdf) and [2022](https://hack.tum.de/wp-content/uploads/_pda/2022/11/hackatum_huawei_pitch_22.pdf) ; the 2024 one (read) was a different style: scored system-security puzzles (driver binary analysis, a compiler for a security-enhanced ISA, an emulated trusted execution environment), graded on points/performance plus strategy, implementation and presentation. INFERRED: Huawei Munich Research Center changes topic by year, so keep a non-HarmonyOS plan.

## 2. HarmonyOS NEXT / OpenHarmony / Oniro
### What and versions
- ArkTS (TypeScript-based) + ArkUI (declarative UI) ([workshop](https://hack.tum.de/workshops/)). HarmonyOS = Huawei's product OS; OpenHarmony = open-source base; Oniro = Eclipse distribution of OpenHarmony.
- Current line: **HarmonyOS 26.0.0 (API 26)** = OpenHarmony 7.0; previous 6.1.1 (API 24). DevEco Studio 26.0.0.851 is the build the Linux repackage tracks ([repackage](https://github.com/alex3236/devecostudio-linux), [oniro-app](https://www.npmjs.com/package/@oniroproject/oniro-app)). DevEco Studio **26.0.0 Release** shipped 2026-08-28; 6.1.1 on 2026-05-26 ([official version table](https://developer.huawei.com/consumer/en/doc/harmonyos-releases/overview-allversion)). The download center redirects to HUAWEI ID login (checked 2026-11-27, [page](https://developer.huawei.com/consumer/en/download/)).

### macOS (fastest official path)
- Download Center → log in → DevEco Studio → drag to Applications. macOS 12-26, 8 GB RAM minimum, **100 GB disk** minimum. SDK, Node, hvigor, ohpm and emulator are bundled ([docs](https://developer.huawei.com/consumer/en/doc/harmonyos-guides/ide-software-install)).
- Then: Tools > Device Manager > New Emulator > pick Wearable template > download image. Preconfigured emulators are mainland only ([docs](https://developer.huawei.com/consumer/en/doc/harmonyos-guides/ide-emulator-create)).
- INFERRED time to hello world: 1-2 h, mostly downloads and login.

### Linux (Debian 13), path A: Oniro / OpenHarmony, no Huawei account
```bash
npm install -g @oniroproject/oniro-app     # Node 20+ per README; JDK needed for signing
oniro-app sdk install 6.1
oniro-app cmdtools install                 # downloads 5.1.0 tools
oniro-app emulator install                 # QEMU/KVM
oniro-app create --name Hello --bundle com.example.hello --location ~/projects --sdk 23
cd ~/projects/Hello && oniro-app sign && oniro-app build
oniro-app emulator start --wait-for-hdc 300 && oniro-app app install && oniro-app app launch
```
- VERIFIED from the [README](https://www.npmjs.com/package/@oniroproject/oniro-app). Built for non-interactive/agent use (`--json`, exit codes, `screenshot`, `dump layout`, `input`, `check arkts`), so Claude Code agents can run the whole loop. `oniro-app doctor` checks the machine.
- QEMU (`qemu-system-x86_64`) and KVM access required; a VS Code extension "Oniro App IDE" exists ([setup docs](https://docs.oniroproject.org/application-development/environment-setup-guide/oniro/setup/), [extension](https://marketplace.visualstudio.com/items?itemName=oniro.oniro-app-ide)).
- Pitfalls: API 26 needs command-line tools 26.0.0 (hvigor ≥ 6.26) from Huawei's portal; the 5.1.0 tools cannot build it. So the SDK 23 quick start is the safe one, but whether it builds with the 5.1.0 tools is **not tested**. No wearable emulator profile is mentioned for the Oniro emulator in its README or [setup page](https://docs.oniroproject.org/application-development/environment-setup-guide/oniro/setup/) (UNKNOWN). Without KVM it falls back to much slower TCG (same page).

### Linux, path B: HarmonyOS command-line tools (login needed)
- Download `commandline-tools-linux-x64-26.0.0.xxx.zip`, unzip, add `command-line-tools/bin` to PATH ([docs](https://developer.huawei.com/consumer/en/doc/harmonyos-guides/ide-commandline-get)). JDK 21 for 26.0.0+, 17 for older ([LinuxShout guide](https://linux.how2shout.com/how-to-install-harmonyos-command-line-tools-on-linux-such-as-ubuntu/), third party).
```bash
oniro-app cmdtools install --from-zip <zip> --force
oniro-app emulator harmonyos license --accept
oniro-app emulator harmonyos images --device-type wearable   # device-type value INFERRED
oniro-app emulator harmonyos install <image> --device-type wearable
```
- Emulator on Linux needs KVM, GPU with OpenGL 4.1, Ubuntu 18.04+; a phone image is ~2 GB; boots in 35 s on a Ryzen 7 3800X / RTX 2060 ([README](https://www.npmjs.com/package/@oniroproject/oniro-app)). Examples there are phone only.
- Official agent-friendly CLI: `npm i -g @deveco/deveco-cli` (Node ≥22; `devecocli create|run|log|docs search`, includes MCP service and HarmonyOS skills; on Linux requires CLT ≥ 26.0.0). Stable 1.3.0, latest 1.3.13-alpha on 2026-11-23 ([npm](https://www.npmjs.com/package/@deveco/deveco-cli); README is Chinese, has telemetry, see its PRIVACY.md).

### Linux, path C: full DevEco Studio (unofficial)
- [alex3236/devecostudio-linux](https://github.com/alex3236/devecostudio-linux) repackages the **Mac** DMG + Linux CLT into .deb (Debian 12+), tarball etc. Needs both zips from Huawei. Everything works except the **previewer** (and `hvigorw test`). Wayland crashes some panels; the launcher forces X11. Its README says it likely breaches Huawei's licence terms (clauses 1.7f/h).

### Accounts, signing, devices
- Individual verification: ID or passport + bank document from the selected country; country cannot be changed later; 1-2 working days ([verification](https://developer.huawei.com/consumer/en/doc/start/ibca-0000001062388135), [FAQ](https://developer.huawei.com/consumer/en/doc/help/identityverfication-0000001053292680)).
- Emulator mostly needs no signing; some Kits do ([differences](https://developer.huawei.com/consumer/en/doc/harmonyos-guides/ide-emulator-specification)). Real device: signed HAP. Automatic signing in DevEco covers most debugging; manual needed for multi-device, offline, shared keys ([signing](https://developer.huawei.com/consumer/en/doc/harmonyos-guides/ide-signing)).
- Linux CLI signing: `oniro-app auth login` + `oniro-app sign --harmonyos` via AppGallery Connect; AGC debug profiles last 14 days and list device IDs. Plain `oniro-app sign` is offline OpenHarmony signing, which **a retail HarmonyOS device rejects** (OpenHarmony certificates are accepted by OpenHarmony devices only) ([README](https://www.npmjs.com/package/@oniroproject/oniro-app)).
- Watch: Settings > tap software version 7 times > Developer options > "Debug via WLAN" > connect by IP:port (DevEco: Tools > IP Connection) ([docs](https://developer.huawei.com/consumer/en/doc/harmonyos-guides/ide-run-device)). Get device UDID with `hdc shell bm get --udid` ([community gist](https://gist.github.com/megaacheyounes/4c32f4c2eb899379b1d5d52e6ac05376), old).
- Emulator region evidence, in full: (a) official CLI doc: image download "currently available only in the Chinese mainland"; (b) [argent PR](https://github.com/software-mansion/argent/pull/767), measured on DevEco 6.1 macOS, 2026-08: images served only inside mainland China; (c) [SDL wiki](https://wiki.libsdl.org/SDL3/README-harmonyos): not downloadable outside mainland China except smartwatch emulators; (d) [Linux repackage](https://github.com/alex3236/devecostudio-linux): the CLI downloads images anonymously, and the IDE is patched to report `osType` windows; its location is not stated. INFERRED: a watch image has a fair chance of working from Germany; if not, only an already-installed image, a real watch or the Oniro emulator helps.
- One user (Oct 2026) reported being unable to sign up from Canada ([issue](https://github.com/yushu-sjtu/harmonyos-watch-gallery-rtos/issues/1)); anecdotal, about a GT 6 RTOS watch.

### Wearable development facts
- Sensors: `@kit.SensorServiceKit`; sensor types include accelerometer, heart rate, wear detection; heart rate needs `ohos.permission.READ_HEALTH_DATA` (user grant) ([guide](https://developer.huawei.com/consumer/en/doc/harmonyos-guides/sensor-guidelines)). One community sample uses `ohos.permission.HEART_RATE` instead ([innerwave](https://github.com/Explore-In-HMOS/innerwave)); trust the SDK for the API level used.
- Emulator limits: no Bluetooth, NFC, NPU AI kits, secure GPS; no performance testing ([differences](https://developer.huawei.com/consumer/en/doc/harmonyos-guides/ide-emulator-specification)). Oniro docs say the DevEco emulator offers sensors incl. heart rate on wearables ([page](https://docs.oniroproject.org/application-development/environment-setup-guide/deveco-studio/emulator/)).
- "Lite Wearable" (JS, RTOS watches such as GT series) is a different target from full ArkTS wearables; check which watch is handed out ([InsightIntent sample](https://github.com/Explore-In-HMOS-Wearable/how-to-build-insight-intent)).
- Sample code to clone today: [sensors + haptics](https://github.com/Explore-In-HMOS/how-to-use-sensorkit-in-wearable), [heart rate → phone via Wear Engine](https://github.com/Explore-In-HMOS/how-to-get-heart-rate-with-sensorkit), [heart rate display](https://github.com/Explore-In-HMOS/how-to-show-heart-rate-with-body-sensor), [fitness tracking](https://github.com/Explore-In-HMOS/innerwave).

## 3. Plugging LLM/agent work in
| Target | How | Status |
|---|---|---|
| Watch/phone app → our backend | `http.createHttp().request()` from `@kit.NetworkKit`, `ohos.permission.INTERNET`; streaming via `requestInStream` ([guide](https://developer.huawei.com/consumer/en/doc/harmonyos-guides/http-request)) | VERIFIED API; names of kit import/permission INFERRED |
| Backend → Huawei MaaS | OpenAI SDK, base URL `.../v2` or `.../openai/v1`, Bearer key; region-bound key ([quick start](https://support.huaweicloud.com/intl/en-us/qs-maas/qs-maas-0001.html), [DeepSeek V4](https://support.huaweicloud.com/intl/en-us/bestpractice-maas/bestpractice_maas_0014_01.html)) | VERIFIED |
| Coding agents → MaaS | Huawei publishes OpenCode and OpenClaw guides ([OpenCode](https://support.huaweicloud.com/intl/en-us/model-call-maas/maas-modelarts-0909.html)) | VERIFIED |
| On-watch inference | MindSpore Lite Kit, CPU only on wearables | VERIFIED |
| On-device speech/agent kits | China mainland only; not watches | VERIFIED |
| Speech in a demo | Record on watch, run STT/TTS in our backend (English works there) | INFERRED |
| Agent framework Huawei pushes elsewhere | openJiuwen was a Huawei challenge at Hack the North 2026 ([repo](https://github.com/KenC2006/htn2026)) | VERIFIED event use; setup UNKNOWN |

Design advice (INFERRED): keep an LLM-provider env switch (`BASE_URL`, `API_KEY`, `MODEL`); cache a fallback response so the demo survives bad Wi-Fi; expose the backend over HTTPS with a tunnel; put sensor input behind an interface with a replay source so agents and the emulator can develop without the watch.

## 4. Cangjie
- Huawei's own statically typed language. Latest **1.2.1 (2026-11-11)**, 1.2.0 on 2026-09-22; Linux x64/aarch64 tarballs plus OHOS and Android cross builds ([download](https://cangjie-lang.cn/download/1.2.1), [1.2.0](https://cangjie-lang.cn/download/1.2.0)). Compiler is open source, hosts Linux, macOS, Windows ([repo](https://github.com/cangjielanguage/cangjie_compiler)).
- Setup (INFERRED standard flow): download tarball, extract, `source cangjie/envsetup.sh`, `cjpm init && cjpm run`. About 15 min. No account was verified as required; site is Chinese-first.
- Pitfalls (INFERRED): small ecosystem, LLMs know it poorly. Use only if the brief demands it. Download the tarball today as insurance.

## 5. MindSpore / Ascend / CANN
- MindSpore **2.11.0** (wheels 2026-10-29), Python 3.9-3.12; wheels for Linux x86_64 and macOS arm64/x86_64 ([PyPI](https://pypi.org/project/mindspore/)). Official command: `pip install mindspore==2.11.0 -i https://repo.mindspore.cn/pypi/simple --trusted-host repo.mindspore.cn --extra-index-url https://repo.huaweicloud.com/repository/pypi/simple` ([install page](https://www.mindspore.cn/install/en)). Same page: Ascend builds support **CANN 9.0.x-9.2.x**, preferred GCC 9.5.0 for source builds. Use a venv; CPU use not tested.
- PyTorch route: torch-npu 2.14.0 ([PyPI](https://pypi.org/project/torch-npu/)), recommended with CANN 9.2.x ([compatibility](https://github.com/Ascend/pytorch/blob/master/COMPATIBILITY.en.md)). vLLM-Ascend 0.30.0 (2026-10-29): CANN 9.2.1, torch_npu 2.10.0.post7 ([release notes](https://docs.vllm.ai/projects/ascend/en/latest/user_guide/release_notes.html)).
- Real acceleration needs an Ascend NPU (INFERRED): expect organiser-provided remote access or ModelArts. Do not try to install CANN on a laptop beforehand. Pitfalls: exact CANN/driver/framework version pinning; aarch64 vs x86 images.

## 6. Huawei Cloud
- Register at huaweicloud.com/intl. The [free-trials page](https://activity.huaweicloud.com/intl/en-us/free_packages/) showed "This page is no longer available" in a headless browser on 2026-11-27; search snippets of it describe 12-month free packages for accounts created since 2025-01-01, ending 2026-12-31 (snippet only, unconfirmed). Assume **no free credits** unless Huawei hands them out.
- MaaS first call: account → configure MaaS permissions → console in **CN-Hong Kong** → Real-Time Inference → Subscribe → API Keys → call; billed by use ([quick start](https://support.huaweicloud.com/intl/en-us/qs-maas/qs-maas-0001.html)). Enterprise-only outside Hong Kong registrations (agreement §2.1.3 above; third-party [mofcloud](https://mofcloud.com/tools/llm-explorer/providers/huawei) says the same). The agreement also says the platform is sold only in non-EU regions ([current agreement §2.9.5](https://www.huaweicloud.com/intl/en-us/declaration-sg/maas.html)). Do not register with false company or region details.
- MaaS price, USD per 1M tokens (input / output): GLM-5.3 1.40 / 4.40 (cache hit 0.26) ([official, updated 2026-11-23](https://support.huaweicloud.com/intl/en-us/price-maas/price-maas-0002.html)); GLM-5.2 1.40 / 4.40, DeepSeek-V4.1-Flash 0.30 / 1.20 ([mofcloud](https://mofcloud.com/tools/llm-explorer/providers/huawei), third party). Any spend needs the team's OK.
- Pangu: only reference found lists Pangu 5.5 (2025-06) ([Wikipedia](https://en.wikipedia.org/wiki/Huawei_PanGu)); availability to international accounts UNKNOWN. GLM/DeepSeek are on MaaS, subject to the account limit below.
- ModelArts (training/notebooks), OBS (S3-like object storage; S3 SDK compatibility not checked), FunctionGraph (serverless): no setup facts verified in this pass.

## 7. openEuler, openGauss / GaussDB
- openEuler: fastest is `docker run -it openeuler/openeuler:24.03-lts-sp4` (tag updated 2026-11-23, [Docker Hub](https://hub.docker.com/r/openeuler/openeuler/tags)); minutes. Current: **24.03 LTS SP4** (LTS, EOL 2027/03) and **26.09** (innovation, kernels 6.6 and 6.18, agent observability/KV-cache features, EOL 2027/03) ([download page](https://www.openeuler.org/en/download/)). RPM/dnf based.
- openGauss: 7.0.0 LTS (released 2026/09), maintained to 2029/09 ([download](https://opengauss.org/en/download/?version=all)). Docker `opengauss/opengauss-server:latest` last pushed 2026-06-11 and tags show 7.0.0-RC3 builds ([Docker Hub](https://hub.docker.com/r/opengauss/opengauss-server/tags)). PostgreSQL-derived, but Postgres drivers/extensions can differ, notably auth (SHA256) and pgvector availability (INFERRED, test). Env vars/password rules: read the image page. GaussDB = managed commercial cloud service (INFERRED).

## 8. HMS Core / AppGallery Connect
- Relevant to a hackathon mainly for **debug certificates/profiles** (AppGallery Connect) and Health/Wear kits. Health Service Kit heart-rate queries depend on the user's Huawei Health settings (continuous monitoring), per an older HMS JavaScript guide ([doc](https://developer.huawei.com/consumer/en/doc/hmscore-guides/obtain-smart-watch-data-0000001365189921)).
- INFERRED: Health Service Kit and similar data kits need per-app permission applications and review; avoid depending on them and read raw sensors instead. HMS Core (Android) is a separate, older stack from HarmonyOS NEXT kits.

## 9. Do TODAY, before the reveal (priority order)
1. Register HUAWEI ID(s) as the real country and submit developer identity verification (every member who has the documents). Ask who already has a verified account.
2. Mac/Windows teammate: install DevEco Studio 26.0.0 (100 GB free on macOS), create and boot a **Wearable** emulator, run the template. Screenshot any region error.
3. Linux (x86_64 only): `ls -l /dev/kvm`, install qemu-system-x86 and a JDK, `npm i -g @oniroproject/oniro-app`, run quick start, `oniro-app doctor`. Download CLT 26.0.0 Linux zip once logged in; try the wearable image.
4. Clone the sample repos above (offline reference); build one.
5. Write the backend skeleton (FastAPI/Node, OpenAI-compatible client, SSE or short JSON for the watch).
6. Optional: `docker pull` openEuler/openGauss; Cangjie tarball; MindSpore venv.
7. Pack a phone hotspot/travel router for watch Wi-Fi debugging; arrive early for a loaner watch.
8. At the Huawei booth ask: which watch and OS version, signing method / provided accounts or certificates, emulator images, cloud credits, whether Oniro/open-source contribution is scored.

Note: macOS arm64 laptops run the arm64 Oniro emulator through HVF; Windows Arm and VM-hosted emulators are unsupported ([requirements](https://developer.huawei.com/consumer/en/doc/harmonyos-guides/ide-emulator-requirements)). DevEco emulator on Windows wants 16 GB RAM minimum.

## Sources
- https://hack.tum.de/ , https://hack.tum.de/challenges/ , https://hack.tum.de/workshops/
- https://hack.tum.de/wp-content/uploads/2025/11/hackaTUM2025_huawei_challenge.pdf
- https://developer.huawei.com/consumer/en/doc/harmonyos-guides/ (ide-software-install, ide-commandline-get, ide-emulator-create, ide-emulator-command-line, ide-emulator-requirements, ide-emulator-specification, ide-signing, ide-run-device, core-speech-introduction, speechrecognizer-guide, hmaf-introduction, mindspore-lite-kit-introduction, sensor-guidelines, sensor-overview, http-request); page text was read through the portal's documentation JSON API
- https://developer.huawei.com/consumer/en/doc/start/ibca-0000001062388135
- https://www.npmjs.com/package/@oniroproject/oniro-app , https://www.npmjs.com/package/@deveco/deveco-cli
- https://docs.oniroproject.org/application-development/environment-setup-guide/oniro/setup/
- https://github.com/alex3236/devecostudio-linux
- https://cangjie-lang.cn/download/1.2.1 , https://github.com/cangjielanguage/cangjie_compiler
- https://developer.huawei.com/consumer/en/doc/harmonyos-releases/overview-allversion
- https://github.com/software-mansion/argent/pull/767 , https://wiki.libsdl.org/SDL3/README-harmonyos
- https://www.huaweicloud.com/intl/en-us/declaration-sg/maas.html , https://support.huaweicloud.com/intl/en-us/price-maas/price-maas-0002.html , https://mofcloud.com/tools/llm-explorer/providers/huawei
- https://www.mindspore.cn/install/en , https://www.openeuler.org/en/download/
- https://hack.tum.de/wp-content/uploads/2024/11/hackatum24_huawei_pitch.pdf
- https://pypi.org/project/mindspore/ , https://pypi.org/project/torch-npu/
- https://github.com/Ascend/pytorch/blob/master/COMPATIBILITY.en.md , https://docs.vllm.ai/projects/ascend/en/latest/user_guide/release_notes.html
- https://support.huaweicloud.com/intl/en-us/qs-maas/qs-maas-0001.html , https://activity.huaweicloud.com/intl/en-us/free_packages/
- https://hub.docker.com/r/openeuler/openeuler/tags , https://hub.docker.com/r/opengauss/opengauss-server/tags , https://opengauss.org/en/download/?version=all

## Open questions / could not verify
- The 2026 Huawei challenge, devices offered, and whether accounts/certificates are provided.
- Whether a wearable emulator image downloads from Germany, on macOS or Linux (official docs and third-party tooling conflict for CLI download).
- Whether a wearable image exists for the Linux or Oniro emulator.
- Whether an unverified (HUAWEI ID only) account can download tools and auto-sign for a watch.
- Free MaaS tokens, Pangu access, free-tier contents for ModelArts/OBS/FunctionGraph (free-trials page unavailable).
- None of the commands above were run.
