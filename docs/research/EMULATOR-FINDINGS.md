# Oniro emulator: measured platform facts

What we measured on the Oniro emulator on 2026-11-27, stated as facts about the platform. Each section says how it
was measured. For setup, build times and the edit-to-screenshot loop see [../DEV-LOOP.md](../DEV-LOOP.md); for what
the SDK and source say see [PLATFORM-2026-11.md](PLATFORM-2026-11.md).

Common setup unless a section says otherwise: Linux host, 16 cores, KVM, QEMU 10.0.13. Oniro emulator v7.0.4
(`OpenHarmony-7.0.0.39`, API 26), pool instances started with `oniro-app emulator start --instance N` (2 CPUs,
1536-2048 MB). Apps built with the public SDK API 23, command-line tools 5.1.0 (hvigor 5.18.5), `oniro-app` 0.23.0.
"Default signing" = plain `oniro-app sign` (APL `normal`). Nothing here was run on a physical device or on the
DevEco emulator.

## Summary

| Fact | Section |
|---|---|
| ArkTS timers on 7.0.4 are steady: a 100 ms `setInterval` sending UDP beats had p99 gap 102 ms, max 115 ms with every host core busy | §1 |
| The image does not suspend background apps, and the power key turns the screen off without going to sleep | §1 |
| A continuous task is refused for a default-signed app: `9800006` | §1 |
| `power-shell suspend` stops the guest completely; `hdc` hangs until a restart | §1 |
| Two stock pool instances cannot reach each other; a relay on the host at `10.0.2.2` works | §2 |
| `hdc shell` can list and execute any app's InsightIntent; the declared parameter schema is not enforced | §3 |
| A default-signed accessibility extension can read and click another app's UI tree, once something system-signed enables it | §3 |
| Shell setters for accessibility settings are refused (`1005`); a `system_basic` app with `WRITE_ACCESSIBILITY_CONFIG` can set them | §3 |
| The extension can type (after focusing), tap, long-press, swipe, go back and home, call the host over HTTP and open apps through the launcher; reinstalling the agent disables it | §3.5 |
| Two emulators with custom networking discover each other in 7-10 ms, but pairing fails (`-20001`) | §4 |

## 1. Timers, background, screen off, sleep

**How.** Two pool instances. The sender app runs `setInterval(100 ms)` on the UI thread and sends a UDP datagram
with a sequence number and `Date.now()`. The receiver app stamps each arrival. A relay process on the host forwards datagrams and
logs each one with the host's monotonic clock. A Python sender on the host ran alongside as a control. Run
2026-11-27 20:48-21:16 EET. Only `ohos.permission.INTERNET` was needed.

Gaps between beats at the receiver (ms; `Date.now()` has 1 ms resolution):

| Condition | Run | Beats | p50 | p99 | max | >300 ms |
|---|---|---|---|---|---|---|
| Both apps in the foreground, screen on | 300 s | 2990 | 100 | 102 | 102 | 0 |
| Control: sender is a host Python process | 300 s | 3000 | 100 | 101 | 101 | 0 |
| Sender app in the background (Home key), no continuous task | 90 s | 897 | 100 | 101 | 101 | 0 |
| Sender screen off by the power key, no task, no lock | 180 s | 1793 | 100 | 101 | 102 | 0 |
| Screen off, host running 40 no-op builds back to back (load 2.3) | 45 s | 455 | 100 | 101 | 102 | 0 |
| Screen off, all 16 host cores busy at nice 15 (load 6.8) | 40 s | 398 | 100 | 106 | 115 | 0 |
| Sender put to sleep with `power-shell suspend` | 120 s | 0 | - | - | - | - |

No beat was lost or reordered in any run. The guest's `setInterval(100)` runs about 0.3 % slow (2990 beats in
300 s). The emulator adds about 1 ms over the host control.

Platform behaviour seen:
- **Background**: an app sent to the background with Home kept running at full rate for 90 s. This image does not
  suspend background apps. A retail HarmonyOS phone probably does (not measured).
- **Power key**: screen off (`hidumper -s 3301`: `INACTIVE`, reason `HARD_KEY`), the ability gets `onBackground`,
  and the system never went on to `SLEEP`, `DOZE` or `FREEZE` in 3 minutes. Timers and sockets kept running.
- **`power-shell suspend`**: the whole guest stops. `hdc shell` hangs; we recovered by restarting the instance
  (about 25 s).
- **Continuous task**: `backgroundTaskManager.startBackgroundRunning` with `DATA_TRANSFER`, default signing, is
  refused with `9800006 Notification verification failed for a continuous task. The title or text of the
  notification cannot be empty.` Enabling notifications with `anm setting -e <bundle>:<uid>:1` did not change it.
  Cause not found.
- **Running lock**: `runningLock.create(..., BACKGROUND)` + `hold()` with `ohos.permission.RUNNING_LOCK` creates
  the lock (listed by `hidumper -s 3301`), but `isHolding()` was false right after `hold()`, and suspend still froze
  the guest. One attempt.
- `power-shell timeout -o 3600000` prints success, but the screen still turned off after the default 600 s
  (`OverrideTimeout=10000ms` in `hidumper -s 3301`). Check the power state rather than trusting the override.

Needs a physical device: whether a locked phone keeps sending for minutes and what it takes, gaps over real Wi-Fi,
whether `9800006` is specific to this image.

## 2. Networking between emulators and the host

**How.** Pool instances and hand-started `run.sh` instances, 2026-11-27 19:01-21:48 EET.

- Stock pool instances do not see each other: each has its own QEMU user-mode NAT, the same guest IP and the same
  MAC, and no device UDID.
- Each guest reaches the host at `10.0.2.2` (QEMU maps it to the host's `127.0.0.1`). A UDP relay on the host
  carried 100 ms beats between two guests with no loss (§1). An HTTP long poll from a guest app to a server on the
  host took 1.5-1.8 ms from post to acknowledgement (7 of 7).
- The guest shell over `hdc` is root and has no `ip`, `nc`, `awk` or `tr`. `grep -B1 "host LOCAL"
  /proc/net/fib_trie` lists the local addresses.
- `run.sh --headless` binds VNC and the serial console to `0.0.0.0`; pool instances bind to `127.0.0.1`
  (DEV-LOOP §8).

## 3. Intents, CLI tools, accessibility

### 3.1 InsightIntent from `hdc shell`

**How.** A default-signed app with one `@InsightIntentEntry` executor (`AddNote`, foreground and background modes).
Called with `/system/bin/cli_tool/executable/ohos-claw-cc get-intent` and `execute-intent` from `hdc shell`.
Run 2026-11-27 21:35-21:39 EET, pool instance with 1536 MB.

| Step | Result |
|---|---|
| Build with `resources/base/profile/insight_intent.json` | refused by hvigor: `00306007` "The runtimeOS that supports the insight intent project can only be HarmonyOS" |
| Build with the decorator, executor imported from `EntryAbility`, `useNormalizedOHMUrl: true` | works; without the flag `10111027 Failed to generate standard OHMUrl` |
| `get-intent` | lists system intents and ours with its parameter schema |
| `execute-intent`, foreground, app already in front | works, UI updates, typed JSON result; 81-84 ms wall time including `hdc` (3 runs) |
| foreground, app force-stopped first | works, 464 ms (cold start) |
| background, app process alive | works, 46 ms |
| background, app force-stopped | refused: `without startAbilityByCall permission` (`2097186`). Starting the app first with `ohos-aa start` works around it |
| missing required parameter, or wrong type (`{"text":5}` for a string) | **accepted**, `status success`. The system does not enforce the declared schema: validate in `onExecute` |
| unknown intent name / undeclared execute mode | rejected (`ERR_RESOURCE_NOT_FOUND` / `ERR_INTERNAL_ERROR`) |
| `canIUse("SystemCapability.Ability.AgentRuntime.Core")` | `true`; `deviceInfo.sdkApiVersion` = 26 |
| Settings > System > Developer options > intent debugging page | not present on this image |

The success reply nests the app's result as a JSON string in `data.result`. Error replies print the same JSON twice.

### 3.2 The image's CLI tools from `hdc shell`

All 16 tools answer `--help`. Read-only calls that worked: `ohos-bm dump`, `ohos-a11yManager` getters,
`ohos-notificationManager listAllNotification`, `ohos-avsession-manager list-sessions`, `ohos-audioManager
get-devices` / `get-volume`, `ohos-pasteboard has-data`, `ohos-storageManager get-free-size`, `ohos-queryTime`,
`ohos-bluetoothTool get-state` (off). `ohos-networkShare is-supported` returns error 201. `ohos-arkTSScript` prints
nothing and exits 0.

### 3.3 Accessibility settings: shell versus a system app

**How.** Each setter called from `hdc shell` through the CLI tools, then the same setting changed by a
`system_basic` app through its own intent, read back with the CLI getters and reverted. Run 2026-11-27
21:57-22:09 EET.

| Setting | From `hdc shell` | From a `system_basic` app |
|---|---|---|
| High contrast text | `ohos-a11yManager high-contrast-set-state`: **refused, `1005`** | works, visible in Settings |
| Magnification | refused, `1005` | works (Settings shows "On") |
| Mono audio | refused, `1005` | works |
| Click response time, ignore repeat click | refused, `1005` | works |
| Audio balance | refused, `1005` | -1, 0, 1 work; 0.5 and -0.5 give `401 Parameter error` |
| Ring volume | `ohos-audioManager set-volume --type STREAM_RING`: **works** | works |
| Screen reader | refused, `1005` | not tried |

- The deciding check is in the accessibility service: system app plus `ohos.permission.WRITE_ACCESSIBILITY_CONFIG`
  (system_basic). hilog: `IsSystemApp: Caller is not a application`, `CheckPermission: AccessTokenID denied!`. The
  tool's own message ("check if accessibility service is running") is misleading.
- The app: `oniro-app sign --apl system_basic --acls ohos.permission.WRITE_ACCESSIBILITY_CONFIG,...`, the public SDK
  23, and `requireNapi('accessibility.config')` / `requireNapi('multimedia.audio')` from a `.ts` file. No Full SDK.
- A failed set inside the app still returns `status: success` from `execute-intent`; the app's own result carries
  the error.

### 3.4 An accessibility extension reading and clicking another app

**How.** An `AccessibilityExtensionAbility` (`type: "accessibility"`, capabilities `retrieve` and `gesture`) and a
separate default-signed target app with a Checkbox, a Button and Texts. Each signing variant: uninstall, sign,
build, install, run. Run 2026-11-27 19:40-19:51 EET.

- **A default-signed extension (APL normal, no permissions declared) can read another app's UI tree and click in
  it.** It read `inspectorKey`, text, `checkable`/`checked`, `clickable`, found a node with
  `findElement('content', 'Go')` and clicked a Button and a Checkbox with `performAction('click')`. A host
  `oniro-app dump layout` confirmed both clicks. It also read 45 nodes of the preinstalled Settings app.
- **Turning it on needs a system-signed caller.** The image has no Settings page and no shell command for it
  (`accessibility: inaccessible or not found`). `config.enableAbility` from a normal app is rejected with `202`
  ("A non-system application calls a system API"). From an app signed `--apl system_basic` (or `normal` +
  `--app-feature hos_system_app` with the ACLs) holding `WRITE_ACCESSIBILITY_CONFIG`, it resolves, including for
  another app's extension. That helper can be uninstalled afterwards; the extension keeps working.
- `--app-feature hos_system_app` without the ACLs: install fails with `9568289` for
  `ACCESSIBILITY_EXTENSION_ABILITY`.
- The enabled state does not survive an emulator stop and start (one observation): apps stay installed, the
  enabled list is empty.
- The APIs used (`getWindowRootElement`, `attributeValue`, `findElement`, `performAction`) are in the public SDK,
  deprecated since API 12; the build prints 12 warnings, no errors.
- Re-reading right after a click (about 5 ms): the Checkbox state was already updated 3 of 3 times, Text values
  only 1 of 3. Read again after the next accessibility event.
- `onAccessibilityEvent` delivered `add`, `remove`, `active`, `pageClose`, `pageStateUpdate`, `click`.

### 3.5 What the Blindfold agent needs from the extension (phase 0)

**How.** The agent's own extension (`org.blindfold.agent/AgentAccessibility`, `type: "accessibility"`,
capabilities `retrieve` and `gesture`, APL normal, only INTERNET requested) enabled by a scratch `system_basic`
helper; a scratch target app with a TextInput (`onChange` echo), a Button (tap and long-press counters) and a
40-row List. Each probe was sent with `aa start -b org.blindfold.agent -a EntryAbility --ps probe <name> ...`,
the UIAbility forwarded it to the extension over a common event, and the result was checked with
`oniro-app dump layout --flat`, `aa dump -l` and screenshots. Pool instance 1 (1536 MB), 2026-11-28 05:15-05:35 EET.
The probe code is `device/entry/src/main/ets/agentext/Probes.ets`.

| Need | Result |
|---|---|
| Enable | `requireNapi('accessibility.config').enableAbility('org.blindfold.agent/AgentAccessibility', ['retrieve','gesture'])` from the helper; `onConnect` 0.5 s later |
| Stay enabled | **reinstalling the agent HAP disables it** (`hidumper -s AccessibilityManagerService -a '-c'` -> `client num: 0`), or leaves it connected with **empty capabilities** (`capabilities:` blank, reads fail with `9300003`, `enableAbility` answers `9300002 already enabled`). `disableAbility` then `enableAbility` fixes both (`capabilities: retrieve/gesture/`) |
| Read a window | `getWindowRootElement()` + `children` walk: 27 nodes in 16 ms (target app), 95 nodes in 113 ms (launcher); `inspectorKey`, `componentType`, `text`, `hintText`, `rect`, `clickable`, `editable`, `scrollable`, `longClickable` all readable |
| Type into another app | `performAction('setText', {setText: v})` **does nothing until the field has focus**; after `performAction('click')` on it, the value lands and the app's `onChange` fires. The attribute read right after still returns the old text |
| Tap, long press | `performAction('click' / 'longClick')` works on app Buttons; so do `injectGestureSync` paths of 100 ms and 1200 ms at the node centre |
| Scroll | an `injectGestureSync` swipe (400 ms) scrolled a List by 7 rows; `performAction('scrollForward')` failed (`9300000`) on a TextInput, which also reports `scrollable` |
| Back, home | `performAction('back')` / `performAction('home')` on the window root work |
| Open an app | context `startAbility` exists at runtime but is a system API (`202`); `wantAgent.trigger` gives `16000151` from the extension and from the UI; our UI's `startAbility` from the background gives `201`. **What works:** `home`, find the launcher icon node, `injectGestureSync` tap at its centre (`performAction('click')` on the icon is ignored by the launcher) |
| List apps | `getAllBundleInfo` / `getAllLauncherAbilityInfo` give `202`, `getBundleInfo(<other bundle>)` gives `201`. **What works:** the launcher window (`com.ohos.sceneboard`) exposes each icon as a node keyed `AppIconCommonView_<bundle>.<ability>` with the label in a child Text |
| UI <-> extension messages | common events restricted to our bundle both ways (publish with `bundleName`, subscribe with `publisherBundleName`) |
| HTTP to the host | `@ohos.net.http` from the extension to `http://10.0.2.2:8119/`: 200 in 25 ms |
| core in a HAR | `core/src` copied as `.ets` into a HAR module (`scripts/sync-core.sh`) builds with 0 ArkTS errors and runs in the extension |

- An action on the window root taken while our own UI was still starting failed once with `9300000 The target
  application failed to connect to the accessibility service`: re-read the root before acting.
- The emulator clock (hilog) is UTC; hilog cuts a line at about 4 KB, so long payloads are logged in chunks.
- A task started by `aa start` on our own UIAbility begins while our window is still connecting: reads and
  global actions on it fail with `9300000` for a few hundred ms, so the adapters retry the root up to 5 x 300 ms.
- The OpenHarmony launcher keys each icon cell `SwiperPage_GridItem_[<bundle>___<id>___...]`; the agent's
  AppCatalog reads those cells (16 apps on the first page here) and opens an app with a gesture tap on its cell.

## 4. Distributed features between two emulators

**How.** Two `run.sh` instances with custom QEMU networking, a public distributed demo app
(https://github.com/frankplus/DistroDemo: discovery, PIN `bindTarget`, `SINGLE_VERSION` KV store),
`ohos.permission.DISTRIBUTED_DATASYNC` granted with `atm perm -g`. Run 2026-11-27 19:01-19:45 and 21:17-21:48 EET.

| Feature | Result |
|---|---|
| Soft bus discovery (CoAP) | works on any shared network segment |
| `distributedDeviceManager.startDiscovering` | finds the peer in 7-10 ms (3 of 3), but only with Wi-Fi on in both guests, one shared segment with different soft bus addresses, and the default network left up |
| `bindTarget` (PIN) | **fails 3 of 3**: the peer resets the auth session 44-48 ms after it opens (`errno=104`), then `OnBindResult result:-20001` after 15 s. No dialog on either screen; the app callback is never called |
| KV store sync, `distributedDataObject`, remote `startAbility` | not reached (no trusted peer). The local KV store opens |

What each network setup did:
- **Shared ethernet, no Wi-Fi**: stable, but the device manager only advertises while Wi-Fi or Bluetooth is on
  (`PublishCommonEventCallback: ... wifiState: 1` then `StopPublishSoftbusLNN`). Faking the Wi-Fi event with `cem
  publish` had no effect.
- **Shared Wi-Fi with the NAT interface down**: discovery packets arrive, but normal traffic over `wlan0` stops and
  `hdc` hangs for 30 s or more.
- **Wi-Fi on plus shared ethernet**: works for discovery after three manual fixes on the second guest: the image
  rewrites `eth0` to `10.0.3.15` at every boot (so both guests had it), and `softbus_server` and `netmanager` had
  to be restarted. Whether those restarts cause the pairing reset is not known.

Useful checks: `hidumper -s 4700 -a "buscenter -l local_device_info"` (soft bus address),
`hilog -x | grep -E "DiscFound|OpenAuthSession|reset by peer|OnBindResult"`. The serial console and VNC keep working
when the guest network is broken.

Needs physical devices: pairing, KV sync latency, continuation, cross-device intents.

## 5. Smaller facts

- `"deviceTypes": ["wearable"]` HAPs fail to install: `9568413 check syscap filed and device type is not supported`.
  The emulator is `default` only; `--resolution 466x466` gives a square phone UI.
- `hdc shell hidumper -s 3601 -a -l` lists 12 sensors (no heart rate, no pedometer).
  `param set emulator.sensor.accelerometer "1 2 3"` reaches an app subscribed with `sensor.on`.
- `hdc` exit codes are 0 for failed shell commands, failed `aa start` and `Connect server failed`: parse the output.
- `hdc -s <ip>:<port>` makes the client talk to a server elsewhere; files stay on the client side. No
  authentication between client and server, so never bind it to a public interface.
- Hot reload: `hvigorw assembleDevHqf` plus `bm quickfix -a -f <hqf> -d` reports success, but the patch carried only
  `patch.json`. The Linux Previewer is missing libraries and `hvigorw test` hangs (DEV-LOOP §3.3).
- `oniro-app --device X hdc ...` fails; `ONIRO_DEVICE_SERIAL=X` works.
