# Making coding agents write correct ArkTS / HarmonyOS apps fast

Researched 2026-11-27. VERIFIED = the linked source says so. INFERRED = our reasoning. UNKNOWN = not found.
Nothing was installed, cloned, compiled or run: **no code or command below has been tested on our machines.**
Setup, accounts and emulator access are in `huawei_tech_setup.md` and are not repeated here.

Short link prefixes:
`OH` = https://github.com/openharmony/docs/blob/master/en/application-dev
`HW` = https://developer.huawei.com/consumer/en/doc/harmonyos-guides
`EX` = https://github.com/Explore-In-HMOS

## Key findings
1. VERIFIED: ArkTS rejects much ordinary TypeScript at compile time: `any`/`unknown`, structural typing, untyped object literals, destructuring, `obj["key"]`, `for..in`, function expressions, nested functions, most utility types ([cookbook](https://github.com/openharmony/docs/blob/master/en/application-dev/quick-start/typescript-to-arkts-migration-guide.md), error codes 10605xxx).
2. VERIFIED: one paper (Huawei CodeArts team) found most base-model ArkTS compile failures are these migration rules, mainly `any`; base GLM-4.7 improved by 43.34% to a 61.31% compile pass rate after fine-tuning ([2604.00824](https://arxiv.org/abs/2604.00824)).
3. VERIFIED: with build-and-repair, agents get 94.8-100% of OpenHarmony apps to build but only 48-58% to behave correctly; spec-driven tasks ≤35% ([OpenHarmony Bench](https://arxiv.org/abs/2608.16022), Huawei, DevEco Code harness, no Claude models tested). INFERRED: budget for on-device/emulator behaviour checks, not only a green build.
4. VERIFIED: Huawei publishes an LLM docs index, https://developer.huawei.com/llms.txt, linking Markdown pages. The index and its lists are Chinese, but swapping `/cn/` for `/en/` on a page URL returned English Markdown for the sensor guide ([example](https://developer.huawei.com/consumer/en/doc/doccenter-capabilities/sensor-guidelines.md); one page tested).
5. VERIFIED: `@deveco/deveco-cli` (Huawei-scoped npm) gives agents `build`, `run`, `check lint`, `ui screenshot/click/layout`, `log`, `docs search`, MCP; Linux needs Command Line Tools ≥26.0.0 and Node 22+; has telemetry ([README](https://www.npmjs.com/package/@deveco/deveco-cli)).
6. VERIFIED: best wearable sample source: [Explore-In-HMOS/hmos-index](https://github.com/Explore-In-HMOS/hmos-index), 572 projects with a ready Claude skill (`skill/hmos-wearable-samples`) and a troubleshooting guide.
7. VERIFIED: CLI build is `ohpm install --all` then `hvigorw assembleHap --mode module -p product=default -p buildMode=debug --no-daemon`; never put the project under a hidden (dot) directory ([pipeline doc](https://developer.huawei.com/consumer/en/doc/harmonyos-guides/ide-command-line-building-app)). INFERRED: this hits agent worktrees such as `.claude/worktrees/`.
8. VERIFIED: wearables need `"deviceTypes": ["wearable"]`; round-screen list is `ArcList` from `@kit.ArkUI`, API 18+ ([ArcList](https://github.com/openharmony/docs/blob/master/en/application-dev/ui/arkts-layout-development-create-arclist.md)).
9. VERIFIED: permissions: `ohos.permission.INTERNET`, `ACCELEROMETER`, `VIBRATE`, and user-granted `READ_HEALTH_DATA` for heart rate (needs `reason` + runtime request).
10. INFERRED plan: first hour, get one hello-world HAP building from the CLI, add the CLAUDE.md block in section 5, sparse-checkout docs and 6 samples into a gitignored `vendor/` folder, and make agents run the build after every `.ets` change.

## 1. ArkTS pitfalls LLMs get wrong

### Takeaway
The failures cluster in a short list of static-typing rules plus ArkUI `build()` and state-decorator rules; both can go straight into CLAUDE.md and be enforced by the compiler loop.

### Cited findings: language (all from the [cookbook](https://github.com/openharmony/docs/blob/master/en/application-dev/quick-start/typescript-to-arkts-migration-guide.md))
| Rule id | What fails | Write instead |
|---|---|---|
| `arkts-no-any-unknown` (10605008) | `any`, `unknown` | explicit types |
| `arkts-no-untyped-obj-literals` (10605038) | literal with no declared class/interface, or typed `any`/`Object`/`object` | declare `interface`/`class`, annotate |
| `arkts-no-obj-literals-as-types` | `let p: {x: number}` | named interface |
| `arkts-no-structural-typing` (10605030) | passing a same-shaped unrelated class | `implements`/`extends` a shared type |
| `arkts-no-ctor-prop-decls` (10605025) | `constructor(private x: number)` | declare field in class body |
| `arkts-no-destruct-decls` (10605074), `-assignment`, `-params` | `const {a} = o`, `[a,b]=[b,a]` | field-by-field locals |
| `arkts-no-spread` (10605099) | object spread `{...a}` | only arrays/typed arrays into rest params or array literals |
| `arkts-no-props-by-index`, `arkts-no-indexed-signatures` | `obj["k"]`, `{[k: string]: T}` | fields, or `Record<K,V>` (value type includes `undefined`) |
| `arkts-no-types-in-catch` (10605079) | `catch (e: any)` | `catch (e)` then `e as BusinessError` |
| `arkts-limited-throw` (10605087) | throwing non-`Error` | `throw new Error(...)` |
| `arkts-no-utility-types` (10605138) | `Pick`, `Omit`, `ReturnType`... | only `Partial`, `Required`, `Readonly`, `Record` |
| `arkts-no-func-expressions`, `arkts-no-nested-funcs`, `arkts-no-standalone-this` | `function(){}`, inner `function`, `this` outside classes | arrow functions, class methods |
| `arkts-no-implicit-return-types`, `arkts-no-inferred-generic-params` | inference of some returns/generics | annotate |
| `arkts-no-intersection-types`, `-conditional-types`, `-mapped-types`, `-as-const`, `-type-query`, `-is` | advanced TS types, `x is T` | interfaces with inheritance; `instanceof`/`as` |
| `arkts-no-for-in`, `-in`, `-delete`, `-var`, `-private-identifiers`, `-definite-assignment` (warning) | `for in`, `in`, `delete`, `var`, `#x`, `x!:` | `for`, `instanceof`, nullable field, `let`, `private`, initialise |
| `arkts-strict-typing-required` | `@ts-ignore`, loose null checks | fix the type |
| `arkts-limited-stdlib` | `eval`, `__proto__` and other dynamic object APIs | static code |
| `arkts-limited-esobj` (warning) | `ESObject` beyond TS/JS interop | typed classes |

Worked before/after examples: [arkts-more-cases.md](https://github.com/openharmony/docs/blob/master/en/application-dev/quick-start/arkts-more-cases.md) (74 KB).

### Cited findings: ArkUI
- `build()` is mandatory; exactly one root; for `@Entry` the root must be a container; no top-level `ForEach` ([custom components](https://github.com/openharmony/docs/blob/master/en/application-dev/ui/state-management/arkts-create-custom-components.md)).
- Inside UI description: no local variables, no `console.info`, no local `{}` scope, no calls to non-`@Builder` methods (their return value may be passed as a parameter), no `switch`, no bare expressions, no changing state ([same page](https://github.com/openharmony/docs/blob/master/en/application-dev/ui/state-management/arkts-create-custom-components.md)).
- `@State` must be initialised; observes assignment and first-level properties only, so `this.title.name.value = x` does not re-render ([@State](https://github.com/openharmony/docs/blob/master/en/application-dev/ui/state-management/arkts-state.md)).
- `@Prop` is one-way and deep-copies; most class types lose their type in the copy except primitives, Map, Set, Date, Array ([@Prop](https://github.com/openharmony/docs/blob/master/en/application-dev/ui/state-management/arkts-prop.md)).
- `@Link` is two-way, no local initial value, type must match a state-variable source, not recommended on `@Entry` ([@Link](https://github.com/openharmony/docs/blob/master/en/application-dev/ui/state-management/arkts-link.md)).
- `ForEach` needs unique stable keys; do not key by index ([ForEach](https://github.com/openharmony/docs/blob/master/en/application-dev/ui/rendering-control/arkts-rendering-control-foreach.md)).
- Community constraint list (not official): V1 (`@Component`, `@State`...) and V2 (`@ComponentV2`, `@Local`, `@Param`...) decorators must not be mixed; `@Builder` cannot be `async` ([Kwai arkui-codegen](https://github.com/KwaiAppTeam/ks-arkts-skills/blob/HEAD/arkui-codegen/SKILL.md)).

### Cited findings: async, network, permissions
- One `http.createHttp()` object per request, never reused; call `destroy()` after ([HTTP guide](https://github.com/openharmony/docs/blob/master/en/application-dev/network/http-request.md)).
- `request()` needs `ohos.permission.INTERNET` and receives <5 MB unless `maxLimit` is raised ([http API](https://github.com/openharmony/docs/blob/master/en/application-dev/reference/apis-network-kit/js-apis-http.md)).
- Generators are unsupported; use async/await (`arkts-no-generators`, cookbook).
- Permissions go in `module.json5` `requestPermissions`; `user_grant` ones require `reason` (a `$string:` resource) and `usedScene`; `system_grant` ones need only `name` ([declare](https://github.com/openharmony/docs/blob/master/en/application-dev/security/AccessToken/declare-permissions.md)).
- `user_grant` also needs a runtime `requestPermissionsFromUser()` before use ([request](https://github.com/openharmony/docs/blob/master/en/application-dev/security/AccessToken/request-user-authorization.md)).

### Evidence on LLM performance
- Base-model failures are mostly 10605xxx migration errors, chiefly `any`, plus literal object types and `obj["key"]` ([2604.00824](https://arxiv.org/abs/2604.00824)).
- OpenHarmony Bench: first-build success 59.3-87.6%, final 94.8-100%, task completion 48.4-58.4% (best: DevEco Code + GLM-5.2) ([2608.16022](https://arxiv.org/abs/2608.16022); tasks at https://bench.matrix.openharmony.cn/).
- Related, abstracts/search summaries only: ArkEval repair benchmark, 502 issues ([2602.08866](https://arxiv.org/abs/2602.08866)).

### Inferences
- A compile loop fixes most syntax errors; runtime mistakes (permissions, state not re-rendering, sensor lifecycle) are what remain.

### Gaps
- No ArkTS measurements for Claude models found.

## 2. Context to drop into the repo

### Takeaway
Do not vendor whole docs repos (gigabytes). Use the llms.txt/Markdown endpoints or a sparse subset, one rules file, and the wearable sample index.

### Cited findings: docs
| Source | Size / date | Notes |
|---|---|---|
| [github.com/openharmony/docs](https://github.com/openharmony/docs) | ~4.0 GB; latest master commit seen 2026-05-26 | folders under `en/application-dev/`: `quick-start`, `ui`, `ui/state-management`, `network`, `device/sensor`, `notification`, `security/AccessToken`, `reference/apis-{arkui,network-kit,sensor-service-kit,notification-kit}`, `tools` |
| [gitcode openharmony/docs](https://gitcode.com/openharmony/docs/blob/master/en/application-dev/quick-start/typescript-to-arkts-migration-guide.md) | current upstream (search showed edits days old) | INFERRED fresher than the GitHub mirror |
| [openharmony-rs/openharmony-docs](https://github.com/openharmony-rs/openharmony-docs) | ~4.5 GB, pushed 2026-11-27 | third-party mirror, contents not inspected |
| https://developer.huawei.com/llms.txt | 6.8 KB index, dated 2026-09-17 | HarmonyOS docs (not OpenHarmony). Guides list [docs-capabilities.txt](https://developer.huawei.com/consumer/cn/llms/docs-capabilities.txt) is 1.08 MB, 4154 lines, links to `.md` pages; API list `docs-references.txt` |
| [liasica/harmonyos-skills](https://github.com/liasica/harmonyos-skills) | MIT, ~81 MB, synced 2026-11-27, 42★ | 16,662 official docs scraped (Chinese), `harmonyos/rules/arkts-coding-rules.md` (14 KB), MCP server, `.claude-plugin` |

### Cited findings: skills, rules, MCP (third party; READMEs read, none run)
- [summerkaze/skill-arkts-syntax-assistant](https://github.com/summerkaze/skill-arkts-syntax-assistant): MIT, 89★, ~155 KB, `SKILL.md` + official syntax/migration references; last push 2026-01-31.
- [KwaiAppTeam/ks-arkts-skills](https://github.com/KwaiAppTeam/ks-arkts-skills): 33★, no licence detected. `arkui-codegen` (build() rules), `harmony-build`, `harmony-fix` (error-code refs), `ets-lsp-check` with a PostToolUse hook that returns diagnostics after every `.ets` edit. Build skill hardcodes macOS DevEco paths and mentions a company registry.
- [CoreyLyn/harmonyos-skills](https://github.com/CoreyLyn/harmonyos-skills): MIT, 32★, `harmonyos-dev` and `harmonyos-review`.
- [openharmonyinsight/openharmony-skills](https://github.com/openharmonyinsight/openharmony-skills): 36★, mostly OS-platform skills (some ArkTS/build ones).
- MCP: [Eilgnaw/harmonyos-mcp](https://github.com/Eilgnaw/harmonyos-mcp) (25★, MIT), [Deslord319/harmonyos-dev-mcp](https://github.com/Deslord319/harmonyos-dev-mcp) (12★), [ohosvscode/mcp](https://github.com/ohosvscode/mcp) (says still developing). Functions not inspected.
- [@deveco/deveco-cli](https://www.npmjs.com/package/@deveco/deveco-cli) 1.3.0 stable: `devecocli docs search List`, `devecocli docs read <path>`, `devecocli init --mcp --agent opencode --project <dir>`, skill installation. README examples name opencode/atomcode; Claude Code support not confirmed. Telemetry: see its PRIVACY.md.

### Cited findings: samples
- [hmos-index](https://github.com/Explore-In-HMOS/hmos-index) (~0.5 MB). Skill: [SKILL.md](https://github.com/Explore-In-HMOS/hmos-index/blob/main/skill/hmos-wearable-samples/SKILL.md) + `references/` (~280 KB; copy to `.claude/skills/hmos-wearable-samples/`). Its warnings: Smart Wearable (WATCH 5/4, ArkTS) and SportWatch/Lite (GT/FIT, JavaScript) are incompatible; sensors, crown, health data need real hardware (conflicts with Oniro docs saying the DevEco wearable emulator offers heart rate, see tech setup notes); check each README's SDK version.
- [openharmony/applications_app_samples](https://github.com/openharmony/applications_app_samples): **~1.8 GB, do not full-clone**. Useful: `code/DocsSample/NetWork_Kit`, `code/DocsSample/Sensor`, `code/DocsSample/Notification`, `code/BasicFeature/Connectivity/Http`, `code/BasicFeature/DeviceManagement/Sensor`, `code/DocsSample/ArkTS` (migration examples). Phone/OpenHarmony oriented.

### Inferences
- Recommended order: (1) CLAUDE.md block; (2) hmos skill; (3) `curl` single English `.md` pages into `vendor/docs/`; (4) optionally one syntax skill. Review any third-party skill, hook or MCP server before enabling it; they run with agent privileges.
- Sparse docs (not run): `git clone --depth 1 --filter=blob:none --sparse https://github.com/openharmony/docs vendor/oh-docs && git -C vendor/oh-docs sparse-checkout set en/application-dev/quick-start en/application-dev/ui en/application-dev/network en/application-dev/device/sensor en/application-dev/notification en/application-dev/security/AccessToken`
- OpenHarmony and HarmonyOS API versions differ in places: tell agents the target and trust the installed SDK's `.d.ts` over memory or docs.

### Gaps
- No `llms.txt` at docs.openharmony.cn or docs.oniroproject.org (404). No ArkTS-specific Cursor rules repo surfaced in GitHub repo search.

## 3. Minimal sample code for a watch + phone app

### Takeaway
Official or Huawei-community samples exist for every piece; start from them.

### Cited findings: samples (SDK as listed in the index)
| Need | Repo | SDK |
|---|---|---|
| Standalone HTTP from watch | [how-to-implement-standalone-network-requests-background-tasks](https://github.com/Explore-In-HMOS/how-to-implement-standalone-network-requests-background-tasks) | 6.1.1 (24) |
| Upload/download progress | [how-to-track-http-request-progress](https://github.com/Explore-In-HMOS/how-to-track-http-request-progress) | 6.1.1 (24) |
| Sensors + haptics + permissions | [how-to-use-sensorkit-in-wearable](https://github.com/Explore-In-HMOS/how-to-use-sensorkit-in-wearable) (621 KB) | not listed |
| Heart rate display | [how-to-show-heart-rate-with-body-sensor](https://github.com/Explore-In-HMOS/how-to-show-heart-rate-with-body-sensor) | 5.1.0 (18) |
| Heart rate → phone | [how-to-get-heart-rate-with-sensorkit](https://github.com/Explore-In-HMOS/how-to-get-heart-rate-with-sensorkit), [heart-bridge](https://github.com/Explore-In-HMOS/heart-bridge) | 5.1.0 (18) |
| Haptics | [how-to-implement-adaptive-haptics](https://github.com/Explore-In-HMOS/how-to-implement-adaptive-haptics) | Stage model |
| Notifications | [how-to-use-notifications](https://github.com/Explore-In-HMOS/how-to-use-notifications), [rich-notification-center](https://github.com/Explore-In-HMOS/how-to-build-rich-notification-center), [timed](https://github.com/Explore-In-HMOS/how-to-send-timed-notification) | 6.0.1 / 5.1.0 |
| Round layout / crown | [responsive-round-layout](https://github.com/Explore-In-HMOS/how-to-build-responsive-round-layout), [use-digital-crown](https://github.com/Explore-In-HMOS/how-to-use-digital-crown), [round-form-navigator](https://github.com/Explore-In-HMOS/how-to-build-round-form-navigator-and-paste-button) | 5.1.0 |
| Official guides | [sensor](https://github.com/openharmony/docs/blob/master/en/application-dev/device/sensor/sensor-guidelines.md), [vibrator](https://github.com/openharmony/docs/blob/master/en/application-dev/device/sensor/vibrator-guidelines.md), [text notification](https://github.com/openharmony/docs/blob/master/en/application-dev/notification/text-notification.md), [enable notification](https://github.com/openharmony/docs/blob/master/en/application-dev/notification/notification-enable.md), [ArcList](https://github.com/openharmony/docs/blob/master/en/application-dev/ui/arkts-layout-development-create-arclist.md), [crown events](https://github.com/openharmony/docs/blob/master/en/application-dev/ui/arkts-common-events-crown-event.md) | |

- Imports: `sensor`, `vibrator` from `@kit.SensorServiceKit`; `http` from `@kit.NetworkKit`; `notificationManager` from `@kit.NotificationKit`; `BusinessError` from `@kit.BasicServicesKit`; `ArcList, ArcListItem, ArcListAttribute, ArcListItemAttribute, LengthMetrics` from `@kit.ArkUI` (guides above).
- `sensor.on(sensor.SensorId.ACCELEROMETER, cb, { interval: 100000000 })` (ns), stop with `sensor.off(...)`; heart rate: `sensor.SensorId.HEART_RATE`, `data.heartRate`, `ohos.permission.READ_HEALTH_DATA` ([API ref](https://github.com/openharmony/docs/blob/master/en/application-dev/reference/apis-sensor-service-kit/js-apis-sensor.md)).
- `vibrator.startVibration({type:'time', duration:1000}, {id:0, usage:'alarm'}, cb)`, permission `ohos.permission.VIBRATE`.
- Call `notificationManager.requestEnableNotification(context)` before publishing; 1600004 = user refused, and the dialog does not reappear.
- **Trap in the heart-rate sample** (read from [Index.ets](https://github.com/Explore-In-HMOS/how-to-show-heart-rate-with-body-sensor/blob/HEAD/entry/src/main/ets/pages/Index.ets)): it subscribes without waiting for the permission result and calls `sensor.off` after 500 ms. INFERRED: do not copy that flow; subscribe after the grant and unsubscribe in `aboutToDisappear`.

### Skeleton (INFERRED composite from the guides above; NOT compiled)
```ts
import { http } from '@kit.NetworkKit';
import { sensor } from '@kit.SensorServiceKit';
import { abilityAccessCtrl, common } from '@kit.AbilityKit';
import { BusinessError } from '@kit.BasicServicesKit';

interface Reading { bpm: number }

@Entry
@Component
struct Index {
  @State bpm: number = 0;
  @State status: string = 'idle';

  aboutToAppear(): void {
    const ctx = this.getUIContext().getHostContext() as common.UIAbilityContext;
    abilityAccessCtrl.createAtManager()
      .requestPermissionsFromUser(ctx, ['ohos.permission.READ_HEALTH_DATA'])
      .then((r) => {
        if (r.authResults[0] === 0) {
          sensor.on(sensor.SensorId.HEART_RATE, (d: sensor.HeartRateResponse) => {
            this.bpm = d.heartRate;
          }, { interval: 1000000000 });
        }
      })
      .catch((e: BusinessError) => { this.status = `perm ${e.code}`; });
  }

  aboutToDisappear(): void {
    sensor.off(sensor.SensorId.HEART_RATE);
  }

  async send(): Promise<void> {
    const req = http.createHttp();
    const body: Reading = { bpm: this.bpm };
    try {
      const res = await req.request('https://example.invalid/reading', {
        method: http.RequestMethod.POST,
        header: { 'Content-Type': 'application/json' },
        extraData: JSON.stringify(body),
        expectDataType: http.HttpDataType.STRING
      });
      this.status = `${res.responseCode}`;
    } catch (e) {
      this.status = `err ${(e as BusinessError).code}`;
    } finally {
      req.destroy();
    }
  }

  build() {
    Column({ space: 8 }) {
      Text(`${this.bpm} bpm`)
      Text(this.status)
      Button('Send').onClick(() => { this.send(); })
    }
    .width('100%')
    .height('100%')
    .justifyContent(FlexAlign.Center)
  }
}
```
`module.json5` (the `heart_reason` string must exist in resources):
```json5
"deviceTypes": ["wearable"],
"requestPermissions": [
  { "name": "ohos.permission.INTERNET" },
  { "name": "ohos.permission.VIBRATE" },
  { "name": "ohos.permission.ACCELEROMETER" },
  { "name": "ohos.permission.READ_HEALTH_DATA", "reason": "$string:heart_reason",
    "usedScene": { "abilities": ["EntryAbility"], "when": "inuse" } }
]
```

### Gaps
- Whether `requestEnableNotification` and each notification style behave the same on watches: not checked.
- The phone side needs `"deviceTypes": ["phone"]` as a separate module/app (INFERRED); watch-phone messaging (Wear Engine) may need account approval (not verified).

## 4. Build and run from the command line

### Takeaway
Huawei documents a Linux CLI pipeline end to end; signing for a real watch is the part that needs the account (and, per one guide, a Windows/macOS machine once).

### Cited findings: environment ([pipeline doc](https://developer.huawei.com/consumer/en/doc/harmonyos-guides/ide-command-line-building-app), updated 2026-10-19)
- 64-bit Linux, glibc ≥2.28, RAM 8 GB min / 16 GB recommended, disk 100 GB; JDK 21 for CLT 26.0.0+, 17 earlier; `libgl1-mesa-dev` for texture compression.
```bash
export CLT=/opt/command-line-tools      # unzipped command-line tools directory
export PATH=$CLT/bin:$CLT/tool/node/bin:$CLT/sdk/default/openharmony/toolchains:$PATH
npm config set registry https://repo.huaweicloud.com/repository/npm/
npm config set "@ohos:registry" https://repo.harmonyos.com/npm/
ohpm config set registry https://ohpm.openharmony.cn/ohpm/
# project root and each module:
ohpm install --all
hvigorw clean --no-daemon
hvigorw assembleHap --mode module -p product=default -p buildMode=debug --no-daemon
# output: <module>/build/<product>/outputs/<target>/*-signed.hap (and *-unsigned.hap)
hdc file send entry/build/default/outputs/default/entry-default-signed.hap data/local/tmp/app.hap
hdc shell bm install -p data/local/tmp/app.hap
hdc shell aa start -a EntryAbility -b com.example.myapplication -m entry
```
(The doc's own page also suggests `strict_ssl false` for ohpm; leave TLS checking on unless it fails, INFERRED.)
- hdc extras ([getting started](https://github.com/Explore-In-HMOS/hmos-index/blob/main/docs/GETTING_STARTED.md)): `hdc tconn <ip>:5555`, `hdc list targets`, `hdc kill && hdc start`, `hdc shell bm get --udid`, `hdc install <hap>`, `hdc uninstall <bundle>`, `hdc shell aa force-stop <bundle>`, `hdc shell hilog` (`-r` clears), `hdc shell screencap -p /data/local/tmp/shot.png` + `hdc file recv`.
- Signing: `.p12` from `keytool` (EC secp256r1), `.cer` and `.p7b` from AppGallery Connect, then `java -jar $CLT/sdk/default/openharmony/toolchains/lib/hap-sign-tool.jar sign-app ...` (full flags in pipeline doc). Unsigned HAPs do not install on real devices.
- CLI via deveco-cli: `export DEVECO_CLI_CLT_PATH=/opt/command-line-tools; devecocli build; devecocli run; devecocli log --level E` ([README](https://www.npmjs.com/package/@deveco/deveco-cli)).
- Linux: no official DevEco Studio; CLT can build and sign but "generating signing material requires Windows or macOS at least once" ([troubleshooting](https://github.com/Explore-In-HMOS/hmos-index/blob/main/docs/TROUBLESHOOTING.md)); [Servo book](https://book.servo.org/building/openharmony.html) says the same for its flow. Conflicts in part with the keytool route above and `oniro-app sign --harmonyos` (tech setup notes).

### Cited findings: known errors
| Error | Cause → fix | Source |
|---|---|---|
| ArkTS `10605xxx` | rule in section 1 → refactor | cookbook |
| `10505001 ArkTS Compiler Error ... At File: x.ets:L:C` | log format to parse | [Kwai build skill](https://github.com/KwaiAppTeam/ks-arkts-skills/blob/HEAD/harmony-build/SKILL.md) |
| builds on Mac, fails on Linux | import path case; set `buildOption.strictMode.caseSensitiveCheck: true` | pipeline doc |
| Node out of memory | `NODE_OPTS="--max-old-space-size=10240"` in `hvigor/bin/hvigorw` (no-daemon; mind RAM) | pipeline doc |
| DEVECO_SDK_HOME not found | point it at the SDK dir | community guides (search summary only) |
| `compileSdkVersion X is not supported`, unresolved `@kit.*` | SDK older than project → update tools | troubleshooting |
| odd errors after branch switch | stale cache → clean | troubleshooting |
| path errors | spaces/non-ASCII in project path → move | troubleshooting |
| `ohpm` sync hangs | registry/proxy | troubleshooting |
| 9568320 `no signature file` | unsigned HAP → sign | [bm tool](https://github.com/openharmony/docs/blob/master/en/application-dev/tools/bm-tool.md) |
| 9568322 `not trusted app source` | device UDID not in profile → add, re-sign | bm tool |
| 9568332 `install sign info inconsistent` | different signature already installed → uninstall without keeping data | bm tool |
| 9568297 `older sdk version in the device` | build SDK newer than device (`hdc shell param get const.ohos.apiversion`) → update image (or lower target, INFERRED) | bm tool |
| 9568289 `grant request permissions failed` | permission above app privilege level → remove/apply | bm tool |
| 9568286 `provision type not same` | profile type changed → uninstall first | bm tool |
| installs, rejected at launch | `bundleName` ≠ App ID → align `AppScope/app.json5` | troubleshooting |
| `hdc list targets` empty but IDE sees device | two hdc servers → `hdc kill` | troubleshooting |
| watch drops over Wi-Fi | sleep/DHCP → keep awake, static IP | troubleshooting |

### Inferences
- Add `scripts/build.sh` (build + grep `ERROR`) and `scripts/run.sh`; agents call only those. One hvigor build at a time (RAM).
- Only one owner for the watch/emulator.

### Gaps
- Nothing run; behaviour of CLT 26.0.0 on Debian 13 unknown.

## 5. Ready-to-paste CLAUDE.md section

INFERRED wording; each rule's source tag: [C] cookbook, [UI] custom components page, [S] state pages, [FE] ForEach, [N] HTTP guide/API, [P] permission pages, [B] pipeline doc, [W] hmos skill/index, [E] heart sample reading. URLs are in sections 1-4.

```markdown
## ArkTS rules (.ets files). ArkTS is NOT TypeScript.
Target: <HarmonyOS|OpenHarmony> API <NN>, device: wearable (round). Check APIs against the installed SDK .d.ts
and vendor/ samples before using them; never invent an API. [W]

Types [C]
- No any, unknown, @ts-ignore. Annotate function returns and generic args when not obvious.
- Every object literal needs a declared interface/class type. No inline object types.
- No structural typing: share an interface (implements) or base class.
- No destructuring, no object spread, no obj["key"], no index signatures, no delete, in, for..in, var, #private.
- Declare fields in the class body, not as constructor parameters. Initialise them; avoid x!:.
- Arrow functions only; no function expressions, nested functions, generators, bind/apply/call.
- Utility types: only Partial, Required, Readonly, Record. No intersection, conditional, mapped types, `as const`, `x is T`.
- catch (e) without a type, then (e as BusinessError). Throw only Error subclasses. Cast with `as`.
- JSON.parse results: cast to a declared interface (`JSON.parse(s) as Reply`).

ArkUI [UI][S][FE]
- build(): exactly one root (container for @Entry). Only UI descriptions: no let/const, console, switch,
  loops, {} blocks, plain method calls as statements, state mutation. Use if/else, ForEach, @Builder.
- @State: initialised; only assignment and first-level property changes re-render (replace nested objects).
- @Prop: one-way deep copy. @Link: two-way, no default, same type as the parent's state variable.
- ForEach always gets a unique stable key function (never the index).
- Do not mix V1 (@Component/@State/@Prop/@Link) with V2 (@ComponentV2/@Local/@Param) decorators.

Platform [N][P][E][W]
- Import from @kit.* modules.
- New http.createHttp() per request; destroy() in finally.
- Every permission goes in module.json5 requestPermissions; user_grant ones (e.g. READ_HEALTH_DATA) also need
  reason ($string resource), usedScene and requestPermissionsFromUser(); subscribe only after the grant.
- sensor.off() in aboutToDisappear().
- Smart Wearable (ArkTS) only; do not copy sportwatch-* (JS) code.

Workflow [B]
- After editing .ets run scripts/build.sh (hvigorw assembleHap ... --no-daemon) and fix all errors before
  reporting done. One build at a time.
- A green build is not done: install, run, screenshot and read hilog.
- Project path: no hidden (dot) directories, no spaces; match import file-name case.
```
- The `JSON.parse` line is INFERRED from the no-`any`/object-literal rules (see more-cases page), not separately checked. The "green build is not done" rule follows OpenHarmony Bench's build/behaviour gap.
- Optional hook: Kwai's `ets-lsp-check` PostToolUse hook gives diagnostics after each edit ([HOOK.md](https://github.com/KwaiAppTeam/ks-arkts-skills/blob/HEAD/ets-lsp-check/HOOK.md); not tested; its LSP needs a local toolchain).

## Sources
- https://github.com/openharmony/docs (cookbook, more-cases, state-management, rendering-control, network, AccessToken, sensor, vibrator, notification, ArcList, bm-tool, API refs)
- https://developer.huawei.com/llms.txt , https://developer.huawei.com/consumer/cn/llms/docs-capabilities.txt , https://developer.huawei.com/consumer/en/doc/doccenter-capabilities/sensor-guidelines.md
- https://developer.huawei.com/consumer/en/doc/harmonyos-guides/ide-command-line-building-app
- https://github.com/Explore-In-HMOS/hmos-index and the sample repos linked above
- https://github.com/openharmony/applications_app_samples
- https://github.com/liasica/harmonyos-skills , https://github.com/summerkaze/skill-arkts-syntax-assistant , https://github.com/KwaiAppTeam/ks-arkts-skills , https://github.com/CoreyLyn/harmonyos-skills , https://github.com/openharmonyinsight/openharmony-skills
- https://www.npmjs.com/package/@deveco/deveco-cli
- https://book.servo.org/building/openharmony.html
- https://arxiv.org/abs/2608.16022 , https://arxiv.org/abs/2604.00824 , https://arxiv.org/abs/2602.08866

## Open questions / could not verify
- Which OS, API level and watch the 2026 Huawei track uses.
- Whether any command or snippet here works as written (nothing run).
- Whether English `.md` URLs exist for all llms.txt pages (one tested).
- Linux-only signing for a real HarmonyOS watch: sources disagree.
- Claude Code integration of `devecocli init`; quality and safety of third-party skills/MCP servers.
