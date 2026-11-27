# Oniro, OpenHarmony 6.x-7.0 and HarmonyOS 6/7: what changed in 2026 and what an app can use

Checked 2026-11-27. Window: roughly June to November 2026. This is a reading of release notes, SDK typings, the
OpenHarmony 7.0 source and the files inside the Oniro emulator image. Things we actually ran are in
[EMULATOR-FINDINGS.md](EMULATOR-FINDINGS.md). The build and run loop is in [../DEV-LOOP.md](../DEV-LOOP.md).

How sure each line is:
- **read**: we read the primary source (repo, release note, `.d.ts`, source file, image file).
- **ran**: we ran it on the Oniro emulator (details in EMULATOR-FINDINGS).
- **press**: press or search summary only.
- **guess**: our inference.

A file or library name inside the emulator image does not prove the feature works.

## 1. Versions and API levels

| Version | API | Date | Note |
|---|---|---|---|
| OpenHarmony 6.0 | 20 | 2025 | InsightIntent decorators arrive |
| OpenHarmony 6.1 Release | 23 | 2026-03 | what the public SDK that `oniro-app sdk install 6.1` fetches builds against |
| OpenHarmony 6.1 LTS | 23 | 2026-05-28 (press) | |
| HarmonyOS 6.1.1 | 24 | | HarmonyOS only; there is no OpenHarmony API 24 SDK |
| OpenHarmony 7.0 Release | 26 (26.0.0) | about 2026-08-28 (press) | from here versions are `X.Y.Z` |
| HarmonyOS SDK 26.0.0 | 26 | 2026-08-29 | same number as OpenHarmony 7.0 |
| API 26.0.1, 26.1.0 | | documented on docs `master` 2026-11-27 | not on the emulator image (26.0.0) |
| OpenHarmony 7.1 | | next; one blog says 2027-03-30 | |

The Oniro emulator image is `OpenHarmony-7.0.0.39`, API 26 (read and ran). It runs apps built for API 23.

**The API 26 build gate (read).** The command-line tools that `oniro-app cmdtools install` downloads on Linux are
5.1.0 (hvigor 5.18.5). They cannot build API 26 projects. Building against API 26 needs hvigor 6.26+ from Huawei's
26.0.0 command-line tools, which come from the Huawei developer portal behind a Huawei ID, installed with
`oniro-app cmdtools install --from-zip <zip> --force` (oniro-app 0.23.0 README, "API 26 and later"). Project
changes for API 26: SDK folder `26.0.0`, `compileSdkVersion: "26.0.0"` as a string, `modelVersion` 6.0.0+.
Everything marked "API 26" below therefore needs those tools. API 20-23 features build with the public setup.

## 2. Normal app versus system app

OpenHarmony apps carry an APL (ability privilege level): `normal`, `system_basic` or `system_core`.

- **normal**: what `oniro-app sign` gives by default. This is what installs on standard devices.
- **system_basic / system_core**: `oniro-app sign --apl system_basic --acls <permissions>` produces it offline. It
  installs on the Oniro emulator and on open devices, not on standard retail devices (DEV-LOOP §6).
- System APIs (`@systemapi`) are missing from the public SDK's typings. The Full SDK (OpenHarmony daily builds,
  `oniro-app sdk install --from-archive`) has them. Without it, a `.ts` file can reach a system module at run time
  with `declare function requireNapi(name: string): any;` (ran, for `accessibility.config` and `multimedia.audio`).

The pattern across all the new agent-facing APIs in 7.0 (read): **any app may offer a capability; only system apps
may drive one.** Declaring an intent, a Skill or an agent is public. Listing, connecting to or executing them is
`@systemapi` with a `system_basic` permission.

## 3. What is new, by area

### 3.1 Agent and intent plumbing (OpenHarmony 7.0, in the Oniro image)

The 7.0 release notes do not mention most of this; it shows up in the SDK and the image (read).

| What | Since | App side (normal APL) | Caller side | On the emulator |
|---|---|---|---|---|
| **InsightIntent** decorators (`@InsightIntentEntry/Page/Link/Function/Form/Entity`), `llmDescription`, `keywords`, JSON Schema `parameters` and `result` | 20; `insightIntentProvider` 23; more entity types 26 | declare, no permission | `insightIntentDriver.execute` / `getAllInsightIntentInfo`: system app + `EXECUTE_INSIGHT_INTENT` / `GET_BUNDLE_INFO_PRIVILEGED` (system_basic) | ran: builds with SDK 23, `hdc shell` can list and execute |
| **CLI tool framework** ("Claw"): `/system/bin/cli_tool/executable/` holds 16 tools with JSON input/output schemas in `../configs/` (`ohos-claw-cc` for intents, `ohos-aa`, `ohos-bm`, `ohos-a11yManager`, `ohos-audioManager`, `ohos-notificationManager`, `ohos-pasteboard`, `ohos-wifiManager`, ...) | 26.0.0 | - | `cliManager` (`EXEC_CLI_TOOL`) is system only on 7.0. Third-party `EXEC_PUBLIC_CLI_TOOL` is 26.0.1, PC/2in1 only | ran from `hdc shell`; the service validates argument keys and types against the schema |
| **ArkTS Skills**: `skills/<name>/SKILL.md` + `scripts/*.ets`, `skillProfiles` in `module.json5`, answer with `scriptManager.completeArkTSScriptInApp` | 26.0.0 | declare | `skillManager` (`MANAGE_SKILL`, system_basic); the runner `ohos-arkTSScript` accepts system apps only (7.0 source) | `ohos-arkTSScript` printed nothing from the shell (ran) |
| **On-device A2A**: `AgentExtensionAbility`, AgentCard in `agent_config.json`, auth, streaming, `AgentUIExtensionAbility` (the agent's UI shown inside the caller) | 24, A2A fields 26 | declare the server side | all 13 `agentManager` entries are system (`CONNECT_AGENT`, `GET_AGENT_CARD`) | libraries present, `SystemCapability.Ability.AgentRuntime.Core` = true (ran); runtime not tested |
| `functionManager`, `abilityToolAccessCtrl` (per-tool runtime permissions) | 26 | - | system_basic | not tested |
| `agentControlMode` (a component refuses agent-injected input; `ALLOW`/`DENY`) | 26.1.0 | no permission on the attribute | `CONTROL_COMPONENT` system_basic | not on the image |
| Cross-device intent: `insightIntentDriver.execute({..., deviceId})` | 26.0.0 | - | system + `EXECUTE_DISTRIBUTED_INTENT`; the service checks for the same account | library present; needs two devices |

No assistant or system agent app ships in the image's `/system/app` (read). On a stock image, the only caller of
another app's intent we found is `hdc shell`. The 7.0 source exempts shell callers from the intent permission check
(`insight_intent_execute_manager.cpp`, "shell caller, skip permission check").

### 3.2 Distributed and connectivity

From a declaration diff of `interface_sdk-js` 6.1-Release against 7.0-Release (about 6,850 new declarations, about
5,100 without `@systemapi`; counted by a regex parser, so approximate):

- **NearLink**: the whole public ArkTS surface is new in 7.0 (scan, advertise, SSAP, data transfer, ranging with
  distance and angle). `ACCESS_NEARLINK`, normal. Needs a NearLink radio; the emulator has none.
- `distributedKVStore`: only backup/restore/rekey additions. `relationalStore` and `cloudData`: sync progress and
  conflict policy.
- `distributedDataObject`, `continueManager`, `abilityConnectionManager`, `linkEnhance`, `partnerAgent`: no new
  declarations. `distributedDeviceManager`: 5 new, all system. Continuation and app collaboration are as in 6.1.
- The organisers' capability table lists distributed features as unsupported on both emulators; our own test agrees
  past discovery (EMULATOR-FINDINGS §4).

### 3.3 Accessibility and UI

- **Senior mode** (26.0.0, public, no permission in the declaration): `accessibility.isSeniorModeEnabled()`, change
  events, and a per-app state (`getSeniorModeStateForSelf` / `setSeniorModeStateForSelf`).
- `accessibilityCustomActions`, `accessibilityNextFocusId`, `AccessibilityFocusScene` (26).
- `AccessibilityExtensionAbility` with `retrieve` and `gesture` capabilities: the older APIs
  (`getWindowRootElement`, `performAction`) are in the public SDK, deprecated since API 12. Turning an extension
  on is a system call (measured details in EMULATOR-FINDINGS §3).
- Writing accessibility settings (high contrast, magnification, mono audio, screen reader) needs a system app with
  `WRITE_ACCESSIBILITY_CONFIG` (system_basic). Reading them is open to the CLI tools.
- ArkUI V2 components, lazy layouts, system material, cross-Ability component migration; ArkWeb Chromium 144 (26).
- Float view window (`window.floatView`, `FLOAT_VIEW` + `USE_FLOAT_BALL`, system_basic) (26).
- Input controllers (`inputEventClient` touch/keyboard/mouse; `CONTROL_DEVICE`, system_basic, 2in1 only) (26).

### 3.4 Other 6.1-7.0 items

- MindSpore Lite (inference and training libraries) and NNRt are in the image; CPU only on the emulator.
- `isMockSensor` field on sensor info (23): an app can tell simulated sensor data from real.
- Health-and-fitness continuous background task type (23); background "special scenario" mode with a user banner (26).
- Notifications: banner and lock-screen switches, badge query (23). AVSession NDK casting; MIDI over USB/BLE (26).
- `ModularObjectExtensionAbility`: an app exposes native functions to other apps over IPC (26, C API).
- Live widgets (20).

## 4. Eclipse Oniro in 2026 (read)

- **Emulator** on OpenHarmony 7.0: v7.0 (2026-10-27) to v7.0.4 (2026-11-23). 7.0.2 (2026-11-11) added ArkWeb on
  x86_64, simulated GNSS, an LTE modem with SIM (signal, calls without audio, SMS both ways), a camera test pattern,
  `--wifi` (one network, "VirtWifi"), VPN/TUN, `--shared-dir` and `--instance N`. **Use 7.0.4 or later**: it fixes
  ArkTS `setTimeout`/`setInterval` stopping seconds after launch (device_board_oniro issue 13). 7.0.3 added an arm64
  build for Apple Silicon.
- **`oniro-app`** (npm `@oniroproject/oniro-app`, 0.23.0 on 2026-11-26): Full SDK from archive, `serve mcp`,
  `perf trace`, `app verify`, `store publish`, API 26 builds and Huawei's HarmonyOS 26 Linux emulator (both need the
  26.0.0 tools), replay speed-up.
- **Oniro App Store** (store.iparo.app) with a public API, and a CI action (`oniro-app-store-actions@v1`) that builds
  from a tag, proves repo and commit with GitHub OIDC and marks the listing "Built from source". It can build with
  the Full SDK and sign at a system APL, held for review.
- Agent skills for coding agents rewritten around `oniro-app` (2026-11). VS Code extension 0.7.0; its open issues
  (2026-11-18) list previewer, hot reload, inspector, debugging and local tests as missing.
- Hardware: Volla X23 and Plinius on the 7.0 branch (Plinius docs mark Bluetooth, GNSS, video and dual SIM as
  working; NFC, fingerprint, VoLTE not). DAYU200 and Raspberry Pi 4 on 6.1. Android apps in OHOS windows through
  Waydroid on Plinius (beta). No watch or TV product in the Oniro vendor repos.
- Frameworks: Capacitor adapter and Tauri port (2026-03/04), React Native example (old version), Flutter embedder
  on a Linaro roadmap, Lynx under evaluation.
- Announced, nothing to run: evaluating AI agents integrated in the OS (2026 goal), an agent-centric security
  architecture talk (Paris, 2026-05), YanLink / NearLink edge devices.
- Core Vision Kit (OCR) is HarmonyOS only; an Oniro port moved OCR to a server for that reason (app-MediClear
  issue 5).

## 5. HarmonyOS 6/7 only: do not claim these on Oniro (read)

None of these kits exists in the OpenHarmony 7.0 `kits/` folder: AgentFrameworkKit (`createA2AServer`, Xiaoyi),
IntentsKit, ShareKit, LiveViewKit, CoreSpeechKit, CoreVisionKit, AREngine, SpatialReconKit, UIDesignKit,
ServiceCollaborationKit, PushKit, MapKit, AccountKit, OnlineAuthenticationKit.

- HMAF 2.0 (HDC 2026-06-12) and the Huawei Connect agent numbers are HarmonyOS. The same AgentCard and Skill
  formats exist in OpenHarmony, but Xiaoyi needs a published app and a real HarmonyOS API 26+ device.
- Intents Kit / Xiaoyi: mainland China, enterprise developers, no emulator.
- A retail HarmonyOS phone needs a HarmonyOS project, a HarmonyOS SDK (API 20+) and AppGallery Connect signing; the
  offline OpenHarmony signature is rejected there (DEV-LOOP §6).
- The DevEco emulator (2026-11-11 spec) has no Bluetooth, NearLink, NFC, TEE, biometrics, calls/SMS, video or
  screen recording.

## 6. Sources

- OpenHarmony docs: https://gitcode.com/openharmony/docs (`master` @ 46385b9 and `OpenHarmony-v7.0-Release`);
  release notes under `zh-cn/release-notes/`. The GitHub mirror stops in April 2026.
- SDK typings: https://gitcode.com/openharmony/interface_sdk-js, branches `OpenHarmony-6.1-Release`,
  `OpenHarmony-7.0-Release`, `master` @ 15713cf.
- Runtime source: https://gitcode.com/openharmony/ability_ability_runtime (`OpenHarmony-7.0-Release`):
  `services/abilitymgr/src/insight_intent/`, `cli_tool_framework/`, `agent_runtime_framework/`.
- Permissions: `openharmony/security_access_token` `permission_definitions.json` (7.0-Release).
- Oniro: https://github.com/eclipse-oniro4openharmony (device_board_oniro releases, oniro-app-builder README and
  CHANGELOG, oniro-app-store-actions, eclipse-oniro4openharmony.github.io docs).
- HarmonyOS: developer.huawei.com release notes for 26.0.0 and 26.0.1 Beta1; huawei.com HDC 2026 and Huawei
  Connect 2026 news.
- Emulator image: `system.img` of Oniro emulator v7.0.4, read-only with `debugfs` and `grep -a`
  (e.g. `debugfs -R "ls -p /system/bin/cli_tool/configs" system.img`).
